//! Core data models for the GitHub credential broker.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// A GitHub host account. MVP targets github.com but GHE instances share the
/// same device-flow protocol, so the hostname is part of the identity.
pub const DEFAULT_HOST: &str = "github.com";

/// A persisted GitHub credential obtained via OAuth device flow (or imported
/// as a PAT). The access token may be long-lived or short-lived depending on
/// whether the OAuth app has expiring tokens enabled.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoredToken {
    /// OAuth access token (ghp_/github_pat_ or user-to-server token).
    pub access_token: String,
    /// Refresh token, if the app issues expiring tokens.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub refresh_token: Option<String>,
    /// GitHub hostname this credential is valid for (e.g. "github.com").
    pub hostname: String,
    /// Login of the authenticated user, if known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub account: Option<String>,
    /// Space-separated OAuth scopes returned by GitHub.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub scopes: Option<String>,
    /// Absolute expiry time for the access token (computed at fetch time).
    /// `None` means non-expiring.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub expires_at: Option<DateTime<Utc>>,
    /// Absolute expiry time for the refresh token, if any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub refresh_expires_at: Option<DateTime<Utc>>,
}

impl StoredToken {
    /// True if the access token is expired (with a 60s safety margin).
    pub fn is_expired(&self) -> bool {
        match self.expires_at {
            Some(t) => Utc::now() + chrono::Duration::seconds(60) >= t,
            None => false,
        }
    }
}

/// Registration parameters for the OAuth app used by the broker.
#[derive(Debug, Clone)]
pub struct OAuthApp {
    pub client_id: String,
    /// Optional; required only for refresh on some setups.
    pub client_secret: Option<String>,
    pub host: String,
}

impl OAuthApp {
    pub fn from_env() -> Self {
        let client_id = std::env::var("GH_BROKER_CLIENT_ID").unwrap_or_default();
        let client_secret = std::env::var("GH_BROKER_CLIENT_SECRET").ok();
        let host =
            std::env::var("GH_BROKER_HOST").unwrap_or_else(|_| DEFAULT_HOST.to_string());
        Self {
            client_id,
            client_secret,
            host,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn expiry_margin() {
        let mut t = StoredToken {
            access_token: "x".into(),
            refresh_token: None,
            hostname: DEFAULT_HOST.into(),
            account: None,
            scopes: None,
            expires_at: None,
            refresh_expires_at: None,
        };
        assert!(!t.is_expired(), "non-expiring token is never expired");

        t.expires_at = Some(Utc::now() - chrono::Duration::seconds(1));
        assert!(t.is_expired(), "past expiry is expired");

        t.expires_at = Some(Utc::now() + chrono::Duration::seconds(10));
        assert!(t.is_expired(), "within 60s margin counts as expired");
    }
}
