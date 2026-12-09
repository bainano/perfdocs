# Hook reference

The full `HookMap` lives in `@perfdocs/types`. Composition modes:

- **waterfall** — your return value replaces the carried value. Return `void` to leave it.
- **collect** — returns are concatenated in plugin order (great for `<head>` snippets).
- **merge** — returned objects shallow-merge, later plugins win (e.g. `<html>` attributes).

## Minimal skeleton

```ts
import type { Plugin } from '@perfdocs/core';

export function myPlugin(): Plugin {
  return {
    name: 'my-plugin',
    setup({ hooks, config, info }) {
      hooks.on('markdown:transform', ({ raw }) => raw.replaceAll('TODO', '✅ done'));
      hooks.on('html:head', () => '<meta name="theme-color" content="#111">');
      info('my-plugin ready for', config.site.title);
    },
  };
}
```

## Rules

1. **Never edit core to add a feature** — if you can't express it with a hook, request a new one
   (hooks are purely additive).
2. Order matters within a hook; register plugins in the order you want them applied.
3. Side effects (files, network) belong in `build:end` so all pages exist first.
