/**
 * `@perfdocs/plugin-tabs` — interactive tab groups, defined out-of-tree.
 *
 * This is the counter-example to "the core has to ship every syntax": a genuinely stateful
 * content primitive (client-switchable tabs) is built with three hooks and zero core edits.
 *
 *   :::tabs
 *   :::tab npm
 *   `npm i @perfdocs/cli`
 *   :::tab pnpm
 *   `pnpm add @perfdocs/cli`
 *   :::
 *
 * Mechanism: a fence-aware `markdown:transform` rewrites each group into accessible HTML whose
 * bodies are rendered through the *core* markdown renderer (so inner Markdown/links still work),
 * then a `<style>` and a ~400-byte enhancement script ride in via `html:head` / `slot:fill`.
 * Because the output is plain HTML it survives both the built-in `marked` and the remark/rehype
 * (`plugin-mdx`) renderers.
 */
import { renderMarkdown, type Plugin, type ResolvedConfig } from '@perfdocs/core';

const OPEN = /^:{3,}tabs[ \t]*$/;
const TAB = /^:{3,}tab[ \t]+(\S.*?)[ \t]*$/;
const CLOSE = /^:{3,}[ \t]*$/;
const FENCE = /^\s*(`{3,}|~{3,})/;

const escapeHtml = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

interface ParsedTab {
  label: string;
  body: string;
}

/**
 * Parse one `:::tabs` group starting after its opener. Returns the tabs and the index of the
 * line AFTER the closing delimiter. Fence-aware so a `:::` inside a code block never ends the
 * group. (Deliberate limitation: don't nest other `:::` directives inside a tab body.)
 */
export function parseTabsGroup(
  lines: string[],
  start: number,
): { tabs: ParsedTab[]; next: number } {
  const tabs: ParsedTab[] = [];
  let current: ParsedTab | null = null;
  let fence: string | null = null;
  let i = start;

  for (; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (fence) {
      if (current) current.body += (current.body ? '\n' : '') + line;
      if (trimmed.startsWith(fence)) fence = null;
      continue;
    }
    const fm = FENCE.exec(line);
    if (fm) {
      fence = (fm[1] ?? '```').slice(0, 3);
      if (current) current.body += (current.body ? '\n' : '') + line;
      continue;
    }

    if (CLOSE.test(trimmed)) {
      return { tabs, next: i + 1 };
    }
    const tm = TAB.exec(trimmed);
    if (tm) {
      current = { label: tm[1] ?? 'Tab', body: '' };
      tabs.push(current);
      continue;
    }
    if (current) current.body += (current.body ? '\n' : '') + line;
  }
  return { tabs, next: i };
}

/** Rewrite a whole document, rendering each tab body via `renderBody`. */
export async function transformTabs(
  src: string,
  renderBody: (md: string) => Promise<string>,
): Promise<string> {
  const lines = src.split(/\r?\n/);
  const out: string[] = [];
  let fence: string | null = null;
  let groupId = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';

    if (fence) {
      out.push(line);
      if (line.trim().startsWith(fence)) fence = null;
      continue;
    }
    const fm = FENCE.exec(line);
    if (fm) {
      fence = (fm[1] ?? '```').slice(0, 3);
      out.push(line);
      continue;
    }

    if (OPEN.test(line.trim())) {
      const { tabs, next } = parseTabsGroup(lines, i + 1);
      const rendered: { label: string; html: string }[] = [];
      for (const t of tabs)
        rendered.push({ label: t.label, html: await renderBody(t.body.trim()) });
      out.push(groupHtml(rendered, groupId++));
      i = next - 1; // loop will ++i
      continue;
    }

    out.push(line);
  }
  return out.join('\n');
}

function groupHtml(tabs: { label: string; html: string }[], gid: number): string {
  if (tabs.length === 0) return '';
  const buttons = tabs
    .map(
      (t, idx) =>
        `<button class="pd-tab${idx === 0 ? ' is-active' : ''}" role="tab" data-tab="${idx}"` +
        ` aria-selected="${idx === 0}" tabindex="${idx === 0 ? 0 : -1}">${escapeHtml(t.label)}</button>`,
    )
    .join('');
  const panels = tabs
    .map(
      (t, idx) =>
        `<div class="pd-tabpanel${idx === 0 ? ' is-active' : ''}" role="tabpanel" data-panel="${idx}"${
          idx === 0 ? '' : ' hidden'
        }>${t.html}</div>`,
    )
    .join('');
  return `<div class="pd-tabs" data-pd-tabs data-gid="${gid}"><div class="pd-tabs-bar" role="tablist">${buttons}</div>${panels}</div>`;
}

const CSS = `
.pd-tabs{margin:1rem 0;border:1px solid var(--pd-border,#ddd);border-radius:.6rem;overflow:hidden}
.pd-tabs-bar{display:flex;gap:.15rem;background:var(--pd-surface-2,#f5f6f8);padding:.3rem .3rem 0;flex-wrap:wrap}
.pd-tab{font:inherit;border:1px solid transparent;border-bottom:none;background:none;padding:.5rem .9rem;cursor:pointer;border-radius:.5rem .5rem 0 0;color:inherit;opacity:.7}
.pd-tab.is-active{background:var(--pd-surface,#fff);border-color:var(--pd-border,#ddd);opacity:1;font-weight:600}
.pd-tabpanel{padding:.9rem 1.1rem;border-top:1px solid var(--pd-border,#ddd)}
.pd-tabpanel[hidden]{display:none}
`;

const CLIENT = `(function(){
  function ready(fn){if(document.readyState!=='loading')fn();else document.addEventListener('DOMContentLoaded',fn);}
  function activate(group,idx){
    group.querySelectorAll('.pd-tab').forEach(function(b){var on=+b.dataset.tab===idx;b.classList.toggle('is-active',on);b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;});
    group.querySelectorAll('.pd-tabpanel').forEach(function(p){var on=+p.dataset.panel===idx;p.classList.toggle('is-active',on);if(on)p.removeAttribute('hidden');else p.setAttribute('hidden','');});
  }
  ready(function(){
    document.querySelectorAll('[data-pd-tabs]').forEach(function(group){
      group.addEventListener('click',function(e){var t=e.target.closest('.pd-tab');if(t)activate(group,+t.dataset.tab);});
      group.addEventListener('keydown',function(e){
        if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
        var tabs=[].slice.call(group.querySelectorAll('.pd-tab'));
        var cur=tabs.findIndex(function(b){return b.getAttribute('aria-selected')==='true';});
        var nx=(cur+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length;
        activate(group,+tabs[nx].dataset.tab);tabs[nx].focus();
      });
    });
  });
})();`;

export function tabs(): Plugin {
  let markdownCfg: ResolvedConfig['markdown'];
  return {
    name: 'perfdocs:tabs',
    setup({ hooks, config }) {
      markdownCfg = config.markdown;

      hooks.on('markdown:transform', async ({ raw }) => {
        if (!/:{3,}tabs/.test(raw)) return; // fast path: no groups → untouched
        return transformTabs(raw, (md) => renderMarkdown(md, markdownCfg));
      });

      hooks.on('html:head', () => `<style>${CSS}</style>`);
      hooks.on('slot:fill', ({ slot }) =>
        slot === 'body:end' ? `<script defer>${CLIENT}</script>` : undefined,
      );
    },
  };
}

export default tabs;
