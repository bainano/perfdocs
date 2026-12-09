//! Thin GitHub REST client for the broker.

use serde::Deserialize;

use crate::models::StoredToken;
use crate::Error;

#[derive(Deserialize)]
struct User {
    login: String,
}

pub struct Client {
    http: reqwest::Client,
}

impl Client {
    pub fn new() -> Self {
        Self {
            http: reqwest::Client::new(),
        }
    }

    fn base(host: &str) -> String {
        if host == "github.com" {
            "https://api.github.com".into()
        } else {
            format!("https://{host}/api/v3")
        }
    }

    /// Resolve the login for a token (also validates it).
    pub async fn whoami(&self, token: &StoredToken) -> Result<String, Error> {
        let url = format!("{}/user", Self::base(&token.hostname));
        let resp = self
            .http
            .get(url)
            .bearer_auth(&token.access_token)
            .header("Accept", "application/vnd.github+json")
            .header("User-Agent", "github-broker/0.1")
            .send()
            .await
            .map_err(|e| Error::Net(e.to_string()))?;
        if resp.status() == reqwest::StatusCode::UNAUTHORIZED {
            return Err(Error::Auth("token invalid or expired".into()));
        }
        let user: User = resp
            .error_for_status()
            .map_err(|e| Error::Net(e.to_string()))?
            .json()
            .await
            .map_err(|e| Error::Net(e.to_string()))?;
        Ok(user.login)
    }
}

impl Default for Client {
    fn default() -> Self {
        Self::new()
    }
}
