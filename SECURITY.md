# Security Policy

PerfDocs is a **static documentation generator**. Its security surface is small, but not zero.

## Threat model (what we care about)

- **Supply chain** — the engine is deliberately dependency-light; adding any runtime dep to
  `@perfdocs/core` requires an ADR so the audit surface stays legible.
- **Untrusted content** — Markdown/MDX is authored by the site owner, treated as trusted. We do
  **not** promise safety for untrusted user-supplied Markdown. If you render untrusted input,
  run our output through a sanitizer; we provide an opt-in `html:transform` hook for this.
- **Generated output** — static HTML/CSS with no server runtime and no telemetry.

## Reporting a vulnerability

Please do **not** open a public issue for security problems.

- Email: `security@perfdocs.example` _(replace before the first public GitHub release)_
- Or use GitHub **Private Security Advisories** once the repo is public.

We aim to acknowledge within 5 business days and will coordinate disclosure timing with you.

## Supported versions

| Version         | Supported           |
| --------------- | ------------------- |
| 0.x (pre-alpha) | ✅ best-effort      |
| ≥ 1.0           | ✅ security updates |

## Hardening guidance for users

1. Pin PerfDocs and plugin versions in production builds.
2. Only build sites from repositories you trust.
3. Serve built sites with a strict `Content-Security-Policy`; PerfDocs output is compatible with
   `'unsafe-inline'`-free CSP for CSS/JS once you externalize the inlined assets (Stage 4 adds an
   option to emit them as separate files).
