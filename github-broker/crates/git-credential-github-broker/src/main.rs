//! `git-credential-github-broker` — a git credential helper.
//!
//! This is the single highest-leverage piece of the broker: once registered as
//! a global credential helper, ANY tool that ultimately runs `git push/clone`
//! against GitHub is authenticated automatically, with no per-tool config.
//!
//! Protocol (per `man gitcredentials`): git calls
//! `git-credential-<name> get|store|erase` and writes `key=value` lines to
//! stdin, terminated by a blank line. On `get` we write back `username=` and
//! `password=` (the token) and a trailing blank line.
//!
//! Registered with:
//!   git config --global credential.https://github.com.helper \
//!       "!path/to/git-credential-github-broker"

use std::collections::HashMap;
use std::io::{self, BufRead, Write};

use ghcore::{models::DEFAULT_HOST, Vault};

fn main() {
    let op = std::env::args().nth(1).unwrap_or_else(|| "get".to_string());
    let input = read_input();

    match op.as_str() {
        "get" => handle_get(&input),
        // We manage credentials centrally via the broker; git-driven
        // store/erase are accepted as no-ops so we never clobber the vault.
        "store" | "erase" => {
            let _ = input;
            std::process::exit(0);
        }
        _ => std::process::exit(0),
    }
}

fn read_input() -> HashMap<String, String> {
    let mut map = HashMap::new();
    let stdin = io::stdin();
    for line in stdin.lock().lines() {
        let line = match line {
            Ok(l) => l,
            Err(_) => break,
        };
        if line.trim().is_empty() {
            break; // end of credential attribute block
        }
        if let Some((k, v)) = line.split_once('=') {
            map.insert(k.to_string(), v.to_string());
        }
    }
    map
}

fn is_github_host(host: &str) -> bool {
    let host = host.split('@').next_back().unwrap_or(host);
    host == DEFAULT_HOST || host.ends_with(".ghe.com") || host.ends_with("github.com")
}

fn handle_get(input: &HashMap<String, String>) {
    let host = input
        .get("host")
        .map(|s| s.as_str())
        .unwrap_or(DEFAULT_HOST);

    if !is_github_host(host) {
        return; // not ours; let other helpers / git decide
    }

    let vault = Vault::auto();
    let token = match vault.load(DEFAULT_HOST).or_else(|_| vault.load(host)).unwrap_or(None) {
        Some(t) => t,
        None => {
            eprintln!("github-broker: no stored credential; open the app to log in");
            return;
        }
    };

    if token.is_expired() {
        eprintln!("github-broker: token expired — re-authenticate in the app");
        // Still not fatal: fall through so git can prompt / use another helper.
    }

    let username = token
        .account
        .clone()
        .unwrap_or_else(|| "x-access-token".to_string());

    let mut out = io::stdout();
    let _ = writeln!(out, "protocol=https");
    let _ = writeln!(out, "host={host}");
    let _ = writeln!(out, "username={username}");
    let _ = writeln!(out, "password={}", token.access_token);
    let _ = writeln!(out); // terminating blank line
    let _ = out.flush();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn host_detection() {
        assert!(is_github_host("github.com"));
        assert!(is_github_host("x-access-token@github.com"));
        assert!(is_github_host("acme.ghe.com"));
        assert!(!is_github_host("gitlab.com"));
        assert!(!is_github_host("bitbucket.org"));
    }
}
