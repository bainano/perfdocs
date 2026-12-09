//! # ghcore
//!
//! Core of a desktop GitHub credential broker for AI development tools.
//! Log in to GitHub once (device flow), store the token in the OS keychain,
//! and distribute it to every tool that ultimately shells out to `git`, reads
//! `GITHUB_TOKEN`, or speaks MCP.
//!
//! See the top-level report and README for the architecture.

pub mod client;
pub mod device_flow;
pub mod models;
pub mod vault;

pub use client::Client;
pub use device_flow::DeviceFlow;
pub use models::{OAuthApp, StoredToken, DEFAULT_HOST};
pub use vault::Vault;

/// Unified error type for the core.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("configuration error: {0}")]
    Config(String),
    #[error("network error: {0}")]
    Net(String),
    #[error("authentication error: {0}")]
    Auth(String),
    #[error("vault error: {0}")]
    Vault(String),
    #[error("cancelled")]
    Cancelled,
}

/// Convenience: perform a full device-flow login and persist the token.
///
/// `on_prompt` receives the code + URL so the caller can display it (Tauri
/// frontend prints it, a CLI shows it in the terminal). Returns the stored
/// token with the `account` field filled from `whoami`.
pub async fn login_and_store(
    vault: &Vault,
    app: &OAuthApp,
    scopes: Vec<String>,
    on_prompt: impl FnOnce(&device_flow::UserPrompt),
) -> Result<StoredToken, Error> {
    let flow = DeviceFlow::new(app, scopes);
    let prompt = flow.start().await?;
    on_prompt(&prompt);
    let mut token = flow.poll(&prompt, || false).await?;

    // Enrich with the login so downstream tooling can display it.
    let client = Client::new();
    match client.whoami(&token).await {
        Ok(login) => token.account = Some(login),
        Err(_) => {}
    }
    vault.save(&token.hostname, &token)?;
    Ok(token)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_host_is_github_com() {
        assert_eq!(DEFAULT_HOST, "github.com");
    }
}
