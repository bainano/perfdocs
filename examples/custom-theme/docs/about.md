# About

Another route proving navigation is generated automatically. This page was discovered by the
engine, routed at `/about`, and linked from the top nav — with zero manual configuration.

## Why a custom theme lives in config

| approach                    | edit core? | reusable | publishable                             |
| --------------------------- | ---------- | -------- | --------------------------------------- |
| token override (`basic`)    | no         | yes      | —                                       |
| extra CSS file (`basic`)    | no         | yes      | —                                       |
| inline `themeModule` (here) | no         | yes      | can be extracted to `@perfdocs/theme-*` |
| separate theme package      | no         | yes      | ✅ (Stage 3 gallery)                    |

The next step beyond this inline theme is to move `minimalist` into its own
`@perfdocs/theme-minimal` package — the exact same `ThemeModule` shape, just packaged. That is a
Stage 3 deliverable.
