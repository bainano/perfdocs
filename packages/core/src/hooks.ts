import type { HookMap, HookHandler, HookRegistrar } from './types.ts';

/**
 * Minimal, synchronous-order, async-capable hook runtime.
 *
 * Semantics are derived directly from the `mode` declared per-hook in HookMap, so the
 * engine and plugins never disagree about how a hook composes. Adding hooks (Stage 2+)
 * only means adding an entry to HookMap + calling `run()` with that key.
 */
export class HookRegistry implements HookRegistrar {
  private handlers = new Map<keyof HookMap, Set<(p: unknown) => unknown>>();

  on<K extends keyof HookMap>(hook: K, fn: HookHandler<K>): () => void {
    let set = this.handlers.get(hook);
    if (!set) {
      set = new Set();
      this.handlers.set(hook, set);
    }
    const bound = fn as (p: unknown) => unknown;
    set.add(bound);
    return () => set!.delete(bound);
  }

  private mode<K extends keyof HookMap>(hook: K): HookMap[K]['mode'] {
    return HOOK_MODE[hook] as HookMap[K]['mode'];
  }

  /**
   * Execute every handler for `hook`.
   *  - waterfall: threads `seed` through handlers; a non-void return replaces it.
   *  - collect:   concatenates string/array results (and ignores void).
   *  - merge:     shallow-merges returned records, later wins.
   */
  async run<K extends keyof HookMap>(
    hook: K,
    payload: HookMap[K]['payload'],
    seed?: unknown,
  ): Promise<unknown> {
    const set = this.handlers.get(hook);
    const mode = this.mode(hook);

    if (mode === 'collect') {
      const acc: string[] = [];
      if (set) {
        for (const fn of set) {
          const out = await fn(payload);
          if (out == null) continue;
          if (Array.isArray(out)) acc.push(...(out as string[]));
          else acc.push(out as string);
        }
      }
      return acc.join('\n');
    }

    if (mode === 'merge') {
      const merged: Record<string, string> = {};
      if (set) {
        for (const fn of set) {
          const out = await fn(payload);
          if (out && typeof out === 'object') Object.assign(merged, out as Record<string, string>);
        }
      }
      return merged;
    }

    // waterfall
    let value = seed as HookMap[K]['result'];
    if (set) {
      for (const fn of set) {
        const out = await fn(payload);
        if (out !== undefined && out !== null && out !== (value as unknown)) {
          value = out as HookMap[K]['result'];
        }
      }
    }
    return value;
  }
}

/**
 * Single source of truth for hook composition mode. Kept separate from HookMap
 * (types-only) so it is erasable-free and runtime-readable.
 */
const HOOK_MODE = {
  'build:start': 'collect',
  'build:end': 'collect',
  'markdown:transform': 'waterfall',
  'markdown:render': 'waterfall',
  'html:transform': 'waterfall',
  'html:head': 'collect',
  'html:attrs': 'merge',
  'body:prepend': 'collect',
  'slot:fill': 'collect',
} as const satisfies Record<keyof HookMap, HookMap[keyof HookMap]['mode']>;
