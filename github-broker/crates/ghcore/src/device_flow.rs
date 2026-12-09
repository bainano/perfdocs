//! GitHub OAuth Device Authorization Grant (device flow).
//!
//! Reference: https://docs.github.com/en/apps/sharing-github-apps/... and the
//! `cli/oauth` Go library behaviour. The broker is a desktop app, so device
//! flow (one-time code typed into a browser) gives the best cross-platform UX
//! and avoids a localhost redirect server.

use std::time::Duration as StdDuration;

use chrono::{Duration as ChronoDuration, Utc};
use serde::Deserialize;

use crate::models::{OAuthApp, StoredToken};
use crate::Error;

#[derive(Deserialize)]
struct DeviceCodeResponse {
    device_code: String,
    user_code: String,
    verification_uri: String,
    expires_in: i64,
    interval: i64,
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
    refresh_token: Option<String>,
    token_type: Option<String>,
    scope: Option<String>,
    expires_in: Option<i64>,
    refresh_token_expires_in: Option<i64>,
    // present on error responses
    error: Option<String>,
    error_description: Option<String>,
}

/// The data a user needs in order to authorise in their browser.
pub struct UserPrompt {
    pub user_code: String,
    pub verification_uri: String,
    pub interval: i64,
    pub device_code: String,
    pub expires_at: i64,
}

pub struct DeviceFlow<'a> {
    http: reqwest::Client,
    app: &'a OAuthApp,
    scopes: Vec<String>,
}

impl<'a> DeviceFlow<'a> {
    pub fn new(app: &'a OAuthApp, scopes: Vec<String>) -> Self {
        Self {
            http: reqwest::Client::new(),
            app,
            scopes,
        }
    }

    fn base(&self) -> String {
        format!("https://{}", self.app.host)
    }

    /// Step 1: request a device code the user will type into GitHub.
    pub async fn start(&self) -> Result<UserPrompt, Error> {
        if self.app.client_id.is_empty() {
            return Err(Error::Config(
                "missing OAuth client_id (set GH_BROKER_CLIENT_ID)".into(),
            ));
        }
        let resp: DeviceCodeResponse = self
            .http
            .post(format!("{}/login/device/code", self.base()))
            .header("Accept", "application/json")
            .form(&[
                ("client_id", self.app.client_id.as_str()),
                ("scope", &self.scopes.join(" ")),
            ])
            .send()
            .await
            .map_err(|e| Error::Net(e.to_string()))?
            .json()
            .await
            .map_err(|e| Error::Net(e.to_string()))?;

        Ok(UserPrompt {
            user_code: resp.user_code,
            verification_uri: resp.verification_uri,
            interval: resp.interval.max(1),
            device_code: resp.device_code,
            expires_at: Utc::now().timestamp() + resp.expires_in,
        })
    }

    /// Step 2: poll until the user authorises (or we time out). Returns the
    /// stored token. `should_cancel` lets the caller abort.
    pub async fn poll(
        &self,
        prompt: &UserPrompt,
        mut should_cancel: impl FnMut() -> bool,
    ) -> Result<StoredToken, Error> {
        let interval_secs = prompt.interval.max(1) as u64;
        let final_resp = loop {
            if should_cancel() {
                return Err(Error::Cancelled);
            }
            if Utc::now().timestamp() >= prompt.expires_at {
                return Err(Error::Auth("device code expired".into()));
            }
            tokio::time::sleep(StdDuration::from_secs(interval_secs)).await;

            let resp: TokenResponse = self
                .http
                .post(format!("{}/login/oauth/access_token", self.base()))
                .header("Accept", "application/json")
                .form(&[
                    ("client_id", self.app.client_id.as_str()),
                    ("device_code", prompt.device_code.as_str()),
                    (
                        "grant_type",
                        "urn:ietf:params:oauth:grant-type:device_code",
                    ),
                ])
                .send()
                .await
                .map_err(|e| Error::Net(e.to_string()))?
                .json()
                .await
                .map_err(|e| Error::Net(e.to_string()))?;

            match resp.error.as_deref() {
                // keep polling
                Some("authorization_pending") => continue,
                Some("slow_down") => {
                    // GitHub asks us to increase the interval a bit
                    tokio::time::sleep(StdDuration::from_secs(5)).await;
                    continue;
                }
                Some(other) => {
                    return Err(Error::Auth(format!(
                        "{other}: {}",
                        resp.error_description.unwrap_or_default()
                    )))
                }
                None => break resp,
            }
        };

        self.into_token(resp).await
    }

    /// Exchange a refresh token for a fresh access token.
    pub async fn refresh(&self, token: &StoredToken) -> Result<StoredToken, Error> {
        let refresh = token
            .refresh_token
            .as_deref()
            .ok_or_else(|| Error::Auth("no refresh token stored".into()))?;
        let mut form = vec![
            ("client_id", self.app.client_id.as_str()),
            ("refresh_token", refresh),
            ("grant_type", "refresh_token".as_ref()),
        ];
        if let Some(secret) = self.app.client_secret.as_deref() {
            form.push(("client_secret", secret));
        }
        let resp: TokenResponse = self
            .http
            .post(format!("{}/login/oauth/access_token", self.base()))
            .header("Accept", "application/json")
            .form(&form)
            .send()
            .await
            .map_err(|e| Error::Net(e.to_string()))?
            .json()
            .await
            .map_err(|e| Error::Net(e.to_string()))?;
        if let Some(err) = resp.error {
            return Err(Error::Auth(format!(
                "refresh failed: {err}: {}",
                resp.error_description.unwrap_or_default()
            )));
        }
        self.into_token(resp).await
    }

    async fn into_token(&self, resp: TokenResponse) -> Result<StoredToken, Error> {
        let access = resp
            .access_token
            .ok_or_else(|| Error::Auth("response had no access_token".into()))?;
        let now = Utc::now();
        Ok(StoredToken {
            access_token: access,
            refresh_token: resp.refresh_token,
            hostname: self.app.host.clone(),
            account: None,
            scopes: resp.scope,
            expires_at: resp
                .expires_in
                .map(|s| now + Duration::seconds(s))
                .filter(|_| resp.expires_in.map(|s| s > 0).unwrap_or(false)),
            refresh_expires_at: resp
                .refresh_token_expires_in
                .filter(|s| *s > 0)
                .map(|s| now + Duration::seconds(s)),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_client_id_is_config_error() {
        let app = OAuthApp {
            client_id: String::new(),
            client_secret: None,
            host: "github.com".into(),
        };
        let rt = tokio::runtime::Builder::new_current_thread()
            .build()
            .unwrap();
        let err = rt
            .block_on(DeviceFlow::new(&app, vec!["repo".into()]).start())
            .unwrap_err();
        assert!(matches!(err, Error::Config(_)));
    }
}
