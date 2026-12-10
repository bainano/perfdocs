/**
 * `@perfdocs/plugin-search` — local, dependency-free full-text search.
 *
 * Two halves, both delivered through hooks (the core stays search-agnostic):
 *   • `build:end`  → serializes a static **inverted index** (`search.json`) from the collection.
 *   • `slot:fill`  → injects a search box, a results list, and a ~1 KB client that fetches the
 *                    index and ranks matches (TF scoring + title bonus). Works on any static host
 *                    and in the dev/preview servers — no backend, no MiniSearch/Lunr dependency.
 *
 * Index format is intentionally boring and inspectable:
 *   { docs:[{route,title,excerpt}], postings:{ term:[[docId, tf], …] } }
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin, PageMeta } from '@perfdocs/types';

export interface SearchOptions {
  /** Filename (in the build dir) the client fetches. Default `search.json`. */
  filename?: string;
  /** Which theme slot hosts the input. Default `header:end`. */
  slot?: string;
  /** Placeholder text. */
  placeholder?: string;
  /** Max results shown. Default 8. */
  limit?: number;
  /** Max excerpt length in chars. Default 180. */
  excerptLength?: number;
  /** Stopwords excluded from the index for size. Extended set kept tiny on purpose. */
  stopwords?: Set<string>;
}

export interface SearchDoc {
  route: string;
  title: string;
  excerpt: string;
}
export interface SearchIndex {
  docs: SearchDoc[];
  postings: Record<string, Array<[number, number]>>;
}

const DEFAULT_STOP = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'to',
  'in',
  'is',
  'it',
  'for',
  'on',
  'with',
  'that',
  'this',
]);

/** Strip HTML to searchable text and decode the few entities the generator emits. */
export function toText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text: string, stopwords: Set<string>): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 && !stopwords.has(w));
}

/** Pure index builder — the heart of the plugin and trivially unit-testable. */
export function buildIndex(pages: PageMeta[], opts: SearchOptions = {}): SearchIndex {
  const stopwords = opts.stopwords ?? DEFAULT_STOP;
  const excerptLength = opts.excerptLength ?? 180;
  const docs: SearchDoc[] = [];
  const postings: Record<string, Array<[number, number]>> = {};

  for (const p of pages) {
    const bodyText = toText(p.html);
    const excerpt = bodyText.slice(0, excerptLength);
    const id = docs.length;
    docs.push({ route: p.route, title: p.title, excerpt });

    // Title tokens weigh extra (appended to the term stream).
    const counts = new Map<string, number>();
    for (const w of tokenize(`${p.title} ${p.title} ${bodyText}`, stopwords)) {
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
    for (const [term, tf] of counts) {
      (postings[term] ??= []).push([id, tf]);
    }
  }
  return { docs, postings };
}

/** Self-contained client (runs after DOMContentLoaded). `base` already ends with `/`. */
export function searchClient(base: string, filename: string, limit: number): string {
  return `(function(){
  var base=${JSON.stringify(base)}, file=${JSON.stringify(filename)}, LIMIT=${limit}, idx=null;
  function ready(fn){ if(document.readyState!=='loading')fn(); else document.addEventListener('DOMContentLoaded',fn); }
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function load(){ if(idx)return Promise.resolve(idx); return fetch(base+file).then(function(r){return r.json();}).then(function(j){idx=j;return j;}); }
  function query(q){
    var toks=q.toLowerCase().split(/[^\\p{L}\\p{N}]+/u).filter(function(w){return w.length>1;});
    if(!toks.length)return [];
    var scores={},docs=idx.docs,matched=0;
    toks.forEach(function(t){
      // exact then prefix match against the postings dictionary.
      var keys=[]; for(var k in idx.postings){ if(k===t||k.indexOf(t)===0) keys.push(k); }
      if(!keys.length)return; matched++;
      keys.forEach(function(k){ (idx.postings[k]||[]).forEach(function(pair){ scores[pair[0]]=(scores[pair[0]]||0)+pair[1]; }); });
    });
    return Object.keys(scores).map(function(id){return [id,scores[id]];})
      .sort(function(a,b){return b[1]-a[1];}).slice(0,LIMIT)
      .map(function(e){var d=docs[e[0]];return {route:d.route,title:d.title,excerpt:d.excerpt};});
  }
  function render(box,list,q){
    if(!q){list.innerHTML='';list.hidden=true;return;}
    load().then(function(){
      var res=query(q);
      list.hidden=false;
      list.innerHTML=res.length?res.map(function(r){
        return '<a class="pd-search-hit" href="'+esc(r.route)+'"><span>'+esc(r.title)+'</span><em>'+esc(r.excerpt)+'</em></a>';
      }).join(''):'<div class="pd-search-empty">No results for “'+esc(q)+'”</div>';
    });
  }
  ready(function(){
    var input=document.querySelector('.pd-search-input');
    var list=document.querySelector('.pd-search-results');
    if(!input||!list)return;
    input.addEventListener('input',function(){render(input,list,input.value.trim());});
    document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();input.focus();}});
  });
})();`;
}

export function searchMarkup(base: string, opts: SearchOptions): string {
  const ph = opts.placeholder ?? 'Search docs';
  return (
    '<div class="pd-search" role="search">' +
    `<input class="pd-search-input" type="search" placeholder="${ph}" aria-label="${ph}" autocomplete="off">` +
    '<div class="pd-search-results" hidden></div>' +
    '</div>'
  );
}

const SEARCH_CSS = `
.pd-search{position:relative;display:flex;align-items:center}
.pd-search-input{font:inherit;padding:.4rem .7rem;border:1px solid var(--pd-border,#ccc);border-radius:.5rem;background:var(--pd-surface,#fff);color:inherit;min-width:10rem}
.pd-search-results{position:absolute;top:100%;right:0;margin-top:.35rem;min-width:18rem;max-width:28rem;max-height:60vh;overflow:auto;background:var(--pd-surface,#fff);border:1px solid var(--pd-border,#ccc);border-radius:.5rem;box-shadow:0 8px 24px rgba(0,0,0,.12);z-index:50;padding:.25rem}
.pd-search-hit{display:block;padding:.5rem .6rem;border-radius:.35rem;text-decoration:none;color:inherit}
.pd-search-hit:hover,.pd-search-hit:focus{background:var(--pd-accent-soft,#eef2ff)}
.pd-search-hit span{display:block;font-weight:600}
.pd-search-hit em{display:block;font-style:normal;font-size:.8rem;opacity:.7;margin-top:.15rem}
.pd-search-empty{padding:.6rem;opacity:.7;font-size:.85rem}
`;

export function search(options: SearchOptions = {}): Plugin {
  const filename = options.filename ?? 'search.json';
  const slot = options.slot ?? 'header:end';
  const limit = options.limit ?? 8;

  return {
    name: 'perfdocs:search',
    setup({ hooks, config }) {
      const base = config.site.base || '/';

      hooks.on('slot:fill', ({ slot: name }) => {
        if (name !== slot) return;
        return searchMarkup(base, options);
      });

      // Styles + client ride in <head>; the client defers to DOMContentLoaded so body exists.
      hooks.on('html:head', () => `<style>${SEARCH_CSS}</style>`);
      hooks.on('slot:fill', ({ slot: name }) => {
        if (name !== 'body:end') return;
        return `<script defer>${searchClient(base, filename, limit)}</script>`;
      });

      hooks.on('build:end', async ({ pages, outDir }) => {
        const index = buildIndex(pages, options);
        await writeFile(path.join(outDir, filename), JSON.stringify(index), 'utf8');
      });
    },
  };
}

export default search;
