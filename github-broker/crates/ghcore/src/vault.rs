//! Token vault: secure persistence for GitHub credentials.
//!
//! Two backends:
//! - `KeyringVault` (default, behind the `keyring-vault` feature) writes to the
//!   OS keychain: macOS Keychain, Windows Credential Manager (DPAPI), Linux
//!   Secret Service.
//! - `FileVault` (dev / headless fallback) writes JSON to the user config dir.
//!   It is NOT secure (plaintext) and exists so the tool can run and be tested
//!   on machines without a keychain service.
//!
//! `Vault::auto()` picks keyring when available and degrades to file otherwise.

use std::path::PathBuf;

use crate::models::StoredToken;
use crate::Error;

/// The service name (keyring "service" / namespace).
pub const SERVICE: &str = "github-broker";

/// Abstraction over a credential store keyed by hostname.
pub trait VaultBackend {
    fn get(&self, hostname: &str) -> Result<Option<StoredToken>, Error>;
    fn set(&self, hostname: &str, token: &StoredToken) -> Result<(), Error>;
    fn remove(&self, hostname: &str) -> Result<(), Error>;
    fn name(&self) -> &'static str;
}

#[cfg(feature = "keyring-vault")]
pub struct KeyringVault;

#[cfg(feature = "keyring-vault")]
impl VaultBackend for KeyringVault {
    fn get(&self, hostname: &str) -> Result<Option<StoredToken>, Error> {
        let entry = keyring::Entry::new(SERVICE, hostname)
            .map_err(|e| Error::Vault(e.to_string()))?;
        match entry.get_password() {
            Ok(json) => {
                let t: StoredToken =
                    serde_json::from_str(&json).map_err(|e| Error::Vault(e.to_string()))?;
                Ok(Some(t))
            }
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(Error::Vault(e.to_string())),
        }
    }

    fn set(&self, hostname: &str, token: &StoredToken) -> Result<(), Error> {
        let json = serde_json::to_string(token).map_err(|e| Error::Vault(e.to_string()))?;
        let entry = keyring::Entry::new(SERVICE, hostname)
            .map_err(|e| Error::Vault(e.to_string()))?;
        entry
            .set_password(&json)
            .map_err(|e| Error::Vault(e.to_string()))
    }

    fn remove(&self, hostname: &str) -> Result<(), Error> {
        let entry = keyring::Entry::new(SERVICE, hostname)
            .map_err(|e| Error::Vault(e.to_string()))?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(Error::Vault(e.to_string())),
        }
    }

    fn name(&self) -> &'static str {
        "keyring"
    }
}

/// Dev-only plaintext fallback. Prefer keyring for anything real.
pub struct FileVault {
    path: PathBuf,
}

impl FileVault {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    fn default_path() -> PathBuf {
        let base = dirs::config_dir()
            .or_else(|| dirs::home_dir().map(|h| h.join(".config")))
            .unwrap_or_else(|| PathBuf::from("."));
        base.join("github-broker").join("tokens.json")
    }

    fn read_all(&self) -> Result<std::collections::HashMap<String, StoredToken>, Error> {
        if !self.path.exists() {
            return Ok(Default::default());
        }
        let raw = std::fs::read_to_string(&self.path).map_err(|e| Error::Vault(e.to_string()))?;
        if raw.trim().is_empty() {
            return Ok(Default::default());
        }
        serde_json::from_str(&raw).map_err(|e| Error::Vault(e.to_string()))
    }

    fn write_all(
        &self,
        map: &std::collections::HashMap<String, StoredToken>,
    ) -> Result<(), Error> {
        if let Some(parent) = self.path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| Error::Vault(e.to_string()))?;
        }
        let json = serde_json::to_string_pretty(map).map_err(|e| Error::Vault(e.to_string()))?;
        std::fs::write(&self.path, json).map_err(|e| Error::Vault(e.to_string()))?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&self.path, std::fs::Permissions::from_mode(0o600));
        }
        Ok(())
    }
}

impl VaultBackend for FileVault {
    fn get(&self, hostname: &str) -> Result<Option<StoredToken>, Error> {
        Ok(self.read_all()?.get(hostname).cloned())
    }
    fn set(&self, hostname: &str, token: &StoredToken) -> Result<(), Error> {
        let mut map = self.read_all()?;
        map.insert(hostname.to_string(), token.clone());
        self.write_all(&map)
    }
    fn remove(&self, hostname: &str) -> Result<(), Error> {
        let mut map = self.read_all()?;
        map.remove(hostname);
        self.write_all(&map)
    }
    fn name(&self) -> &'static str {
        "file(dev)"
    }
}

/// High-level vault facade used by the broker and the credential helper.
pub struct Vault {
    backend: Box<dyn VaultBackend + Send + Sync>,
}

impl Vault {
    /// Pick the best available backend.
    pub fn auto() -> Self {
        #[cfg(feature = "keyring-vault")]
        {
            // Probe: can we create/lookup an entry? If the keychain service is
            // missing (e.g. headless Linux), fall back to file.
            let probe = keyring::Entry::new(SERVICE, "__probe__");
            if let Ok(entry) = probe {
                if !matches!(
                    entry.get_password(),
                    Err(keyring::Error::NoEntry) | Ok(_)
                ) {
                    return Self {
                        backend: Box::new(FileVault::new(FileVault::default_path())),
                    };
                }
                return Self {
                    backend: Box::new(KeyringVault),
                };
            }
        }
        Self {
            backend: Box::new(FileVault::new(FileVault::default_path())),
        }
    }

    pub fn file(path: PathBuf) -> Self {
        Self {
            backend: Box::new(FileVault::new(path)),
        }
    }

    #[cfg(feature = "keyring-vault")]
    pub fn keyring() -> Self {
        Self {
            backend: Box::new(KeyringVault),
        }
    }

    pub fn backend_name(&self) -> &'static str {
        self.backend.name()
    }

    pub fn load(&self, hostname: &str) -> Result<Option<StoredToken>, Error> {
        self.backend.get(hostname)
    }

    pub fn save(&self, hostname: &str, token: &StoredToken) -> Result<(), Error> {
        self.backend.set(hostname, token)
    }

    pub fn delete(&self, hostname: &str) -> Result<(), Error> {
        self.backend.remove(hostname)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::DEFAULT_HOST;
    use std::env::temp_dir;

    fn sample(token: &str) -> StoredToken {
        StoredToken {
            access_token: token.into(),
            refresh_token: None,
            hostname: DEFAULT_HOST.into(),
            account: Some("octocat".into()),
            scopes: Some("repo".into()),
            expires_at: None,
            refresh_expires_at: None,
        }
    }

    #[test]
    fn file_roundtrip() {
        let path = temp_dir().join(format!("ghb-test-{}.json", std::process::id()));
        let vault = Vault::file(path.clone());
        assert!(vault.load(DEFAULT_HOST).unwrap().is_none());

        vault.save(DEFAULT_HOST, &sample("ghp_a")).unwrap();
        let got = vault.load(DEFAULT_HOST).unwrap().unwrap();
        assert_eq!(got.access_token, "ghp_a");

        vault.save(DEFAULT_HOST, &sample("ghp_b")).unwrap();
        let got = vault.load(DEFAULT_HOST).unwrap().unwrap();
        assert_eq!(got.access_token, "ghp_b");

        vault.delete(DEFAULT_HOST).unwrap();
        assert!(vault.load(DEFAULT_HOST).unwrap().is_none());

        let _ = std::fs::remove_file(&path);
    }
}
