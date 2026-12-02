// Compile: turn chosen binder folders into one deliverable (Markdown, single-file HTML, Word,
// PDF via HTML), a static Lore Wiki website, or a game-data bundle for the engine.
import fs from 'node:fs/promises';
import path from 'node:path';
import { Marked } from 'marked';
import { readBinder, readDoc, readSettings, abs } from './project';
import { docType, DOC_TYPE_MAP } from './doctypes';
import { slugify } from './doc';
import { LinkIndex, WIKI_LINK, parseRelationship } from './links';
import { parseDialogue, type Stmt } from './dialogue/parse';
import { toInk, toJSON, toYarn } from './dialogue/export';
import { parseStrings, stringsToCSV, stringsToJSON } from './strings';
import { resolveFromDocPosix } from './pathsPosix';
import type { BinderNode, Doc } from './types';

export type CompileFormat = 'markdown' | 'html' | 'docx' | 'pdf' | 'wiki' | 'gamedata';
export type CompileOptions = {
  format: CompileFormat;
  /** Top-level binder folders to include, e.g. ["Narrative", "Characters"]. */
  folders: string[];
  titlePage: boolean;
  /** Show each document's synopsis under its title. */
  synopsis: boolean;
  /** New page before each top-level folder (Word / PDF). */
  pageBreaks: boolean;
};

export type Item = { kind: 'folder'; title: string; depth: number; path: string } | { kind: 'doc'; doc: Doc; depth: number };

export async function collect(root: string, folders: string[]): Promise<Item[]> {
  const tree = await readBinder(root);
  const out: Item[] = [];
  const walk = async (n: BinderNode, depth: number) => {
    for (const c of n.children ?? []) {
      if (c.kind === 'folder') {
        out.push({ kind: 'folder', title: c.title, depth, path: c.path });
        await walk(c, depth + 1);
      } else out.push({ kind: 'doc', doc: await readDoc(root, c.path), depth });
    }
  };
  for (const top of tree.children ?? []) {
    if (top.kind !== 'folder' || !folders.includes(top.path)) continue;
    out.push({ kind: 'folder', title: top.title, depth: 0, path: top.path });
    await walk(top, 1);
  }
  return out.filter((it, i, all) => {
    // Drop empty folders (no documents below them).
    if (it.kind === 'doc') return true;
    for (let j = i + 1; j < all.length; j++) {
      const n = all[j];
      if (n.kind === 'folder' && n.depth <= it.depth) return false;
      if (n.kind === 'doc') return true;
    }
    return false;
  });
}

const anchor = (d: Doc) => `doc-${String(d.meta.id).replace(/[^\w-]/g, '')}`;

// ---------- per-type Markdown ----------

function dialogueMarkdown(body: string, start?: string): string {
  const script = parseDialogue(body, start);
  const out: string[] = [];
  const stmts = (list: Stmt[], ind: string) => {
    for (const s of list) {
      if (s.kind === 'line') out.push(s.speaker ? `${ind}**${s.speaker.toUpperCase()}:** ${s.text}\n` : `${ind}*${s.text}*\n`);
      if (s.kind === 'jump') out.push(`${ind}→ *go to ${s.target}*\n`);
      if (s.kind === 'command' && !s.set) out.push(`${ind}\`<<${s.name}${s.args ? ' ' + s.args : ''}>>\`\n`);
      if (s.kind === 'if') {
        s.branches.forEach((b, i) => {
          out.push(`${ind}*${i ? 'Otherwise if' : 'If'} ${b.cond}:*\n`);
          stmts(b.body, ind + '> ');
        });
        if (s.else) {
          out.push(`${ind}*Otherwise:*\n`);
          stmts(s.else, ind + '> ');
        }
      }
      if (s.kind === 'choices') {
        for (const o of s.options) {
          out.push(`${ind}- **▸ ${o.text}**${o.cond ? ` *(if ${o.cond})*` : ''}${o.target ? ` → *${o.target}*` : ''}`);
          const before = out.length;
          stmts(o.body, ind + '    ');
          if (out.length === before) out.push('');
        }
        out.push('');
      }
    }
  };
  for (const n of script.nodes) {
    out.push(`**[${n.title}]**\n`);
    stmts(n.body, '');
  }
  return out.join('\n');
}

function stringsMarkdown(body: string): string {
  const t = parseStrings(body);
  const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, '<br>');
  const rows = t.entries.map((e) => `| \`${e.id}\` | ${cell(e.text)} | ${cell(e.fields.context ?? '')} |`);
  return [t.preamble, '| ID | Text | Context |', '|---|---|---|', ...rows].filter(Boolean).join('\n');
}

/**
 * Drop template scaffolding the writer never filled in: unchanged prompt lines from the
 * document type's template, then headings whose section ended up empty.
 */
export function stripTemplate(d: Doc, body: string): string {
  const tpl = new Set(
    docType(d.meta.type)
      .body.split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#')),
  );
  const isPrompt = (l: string) => {
    const t = l.trim();
    return tpl.has(t) || /^(\d+\.|[-*]|>)\s*$/.test(t) || /^\*\*[^*]+:\*\*\s*$/.test(t) || (t.startsWith('>') && tpl.has(t) );
  };
  const lines = body.split('\n').filter((l) => !isPrompt(l));
  // Remove headings with nothing under them before the next heading of the same or higher level.
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const h = /^(#{1,6})\s/.exec(lines[i]);
    if (h) {
      let j = i + 1;
      let empty = true;
      for (; j < lines.length; j++) {
        const h2 = /^(#{1,6})\s/.exec(lines[j]);
        if (h2 && h2[1].length <= h[1].length) break;
        if (!h2 && lines[j].trim()) {
          empty = false;
          break;
        }
        if (h2) {
          empty = false; // has a sub-heading; decide when we reach it
          break;
        }
      }
      if (empty) continue;
    }
    out.push(lines[i]);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function bodyMarkdown(d: Doc): string {
  if (d.meta.type === 'dialogue') return dialogueMarkdown(d.body, typeof d.meta.start === 'string' ? d.meta.start : undefined);
  if (d.meta.type === 'strings') return stringsMarkdown(d.body);
  return stripTemplate(d, d.body);
}

/** [[Title|label]] → a link to the compiled section when it's included, plain text otherwise. */
function resolveWikiLinks(md: string, index: LinkIndex, href: (d: Doc) => string | null): string {
  return md.replace(WIKI_LINK, (_m, target: string, label?: string) => {
    const hit = index.resolve(target);
    const text = (label ?? target).trim();
    const h = hit ? href(hit as Doc) : null;
    return h ? `[${text}](${h})` : text;
  });
}

// ---------- Markdown (single file + copied images) ----------

export type Built = { files: { path: string; data: string | Buffer }[] };

const IMG = /(!\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g;
const EXTERNAL = /^[a-z][a-z0-9+.-]*:|^\/\//i;

export async function buildMarkdown(root: string, items: Item[], opts: CompileOptions, projectTitle: string): Promise<Built> {
  const index = new LinkIndex(items.filter((i) => i.kind === 'doc').map((i) => (i as { doc: Doc }).doc));
  const files: Built['files'] = [];
  const used = new Set<string>();
  const parts: string[] = [];
  if (opts.titlePage) parts.push(`# ${projectTitle}\n\n*Compiled ${new Date().toLocaleDateString()}*\n`);
  for (const it of items) {
    if (it.kind === 'folder') {
      parts.push(`${'#'.repeat(Math.min(6, it.depth + 2))} ${it.title}\n`);
      continue;
    }
    const d = it.doc;
    let md = bodyMarkdown(d).replace(IMG, (_m, a, src, b) => {
      if (EXTERNAL.test(src)) return a + src + b;
      const rel = resolveFromDocPosix(d.path, src);
      used.add(rel);
      return a + encodeURI(rel) + b;
    });
    md = resolveWikiLinks(md, index, (t) => (items.some((x) => x.kind === 'doc' && x.doc.path === t.path) ? `#${slugify(t.meta.title)}` : null));
    parts.push(`${'#'.repeat(Math.min(6, it.depth + 2))} ${d.meta.title}\n`);
    if (opts.synopsis && d.meta.synopsis) parts.push(`*${String(d.meta.synopsis)}*\n`);
    parts.push(md.trim() + '\n');
  }
  files.push({ path: `${slugify(projectTitle)}.md`, data: parts.join('\n') });
  for (const rel of used) {
    try {
      files.push({ path: rel, data: await fs.readFile(abs(root, rel)) });
    } catch {
      /* missing image: skip */
    }
  }
  return { files };
}

// ---------- HTML (single file, images inlined) ----------

const MIME: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.bmp': 'image/bmp' };

async function dataUri(root: string, rel: string): Promise<string | null> {
  try {
    const buf = await fs.readFile(abs(root, rel));
    return `data:${MIME[path.extname(rel).toLowerCase()] ?? 'application/octet-stream'};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const BOOK_CSS = `
:root{--bg:#fffdf9;--text:#22201c;--muted:#6f6a61;--accent:#b7791f;--rule:#e3ddd2}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.7 'Iowan Old Style','Palatino Linotype',Palatino,Charter,Georgia,serif}
main{max-width:720px;margin:0 auto;padding:56px 28px 120px}
h1,h2,h3,h4,h5,h6{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;line-height:1.25;letter-spacing:-.01em}
.title-page{min-height:70vh;display:flex;flex-direction:column;justify-content:center;text-align:center;border-bottom:1px solid var(--rule);margin-bottom:48px}
.title-page h1{font-family:inherit;font-size:48px;margin:0 0 10px}
.title-page p{color:var(--muted);margin:0}
.folder{color:var(--accent);margin-top:64px}
.doc{margin-top:40px}
.synopsis{color:var(--muted);font-style:italic}
img{max-width:100%;border-radius:6px;display:block;margin:18px auto}
blockquote{margin:1em 0;padding-left:1em;border-left:3px solid var(--accent);color:var(--muted)}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid var(--rule);padding:6px 8px;text-align:left;vertical-align:top}
code{font:.85em ui-monospace,Menlo,Consolas,monospace}
a{color:var(--accent)}
nav.toc{border:1px solid var(--rule);border-radius:10px;padding:14px 20px;margin-bottom:40px;font-family:-apple-system,'Segoe UI',sans-serif;font-size:14px}
nav.toc ol{margin:6px 0;padding-left:20px}
@media print{body{font-size:12pt}main{max-width:none;padding:0}.page-break{break-before:page}.title-page{min-height:90vh;border:0}nav.toc{break-after:page}img{max-height:60vh}}
`;

export async function buildHtml(root: string, items: Item[], opts: CompileOptions, projectTitle: string): Promise<string> {
  const docs = items.filter((i): i is Extract<Item, { kind: 'doc' }> => i.kind === 'doc').map((i) => i.doc);
  const index = new LinkIndex(docs);
  const included = new Set(docs.map((d) => d.path));
  const marked = new Marked({ gfm: true, breaks: false });
  const toc: string[] = [];
  const parts: string[] = [];
  const titleHtml = opts.titlePage ? `<section class="title-page"><h1>${esc(projectTitle)}</h1><p>Compiled ${esc(new Date().toLocaleDateString())}</p></section>` : '';
  let firstFolder = true;
  for (const it of items) {
    const h = Math.min(6, it.depth + 2);
    if (it.kind === 'folder') {
      const brk = opts.pageBreaks && it.depth === 0 && !firstFolder ? ' page-break' : '';
      firstFolder = false;
      if (it.depth === 0) toc.push(`<li><a href="#f-${slugify(it.path)}">${esc(it.title)}</a></li>`);
      parts.push(`<h${h} class="folder${brk}" id="f-${slugify(it.path)}">${esc(it.title)}</h${h}>`);
      continue;
    }
    const d = it.doc;
    let md = resolveWikiLinks(bodyMarkdown(d), index, (t) => (included.has(t.path) ? `#${anchor(t as Doc)}` : null));
    const imgs: [string, string][] = [];
    md = md.replace(IMG, (m, a, src, b) => {
      if (EXTERNAL.test(src)) return m;
      const key = `gsimg${imgs.length}`;
      imgs.push([key, resolveFromDocPosix(d.path, src)]);
      return a + key + b;
    });
    let html = await marked.parse(md);
    for (const [key, rel] of imgs) html = html.replace(`src="${key}"`, `src="${(await dataUri(root, rel)) ?? ''}"`);
    parts.push(
      `<section class="doc" id="${anchor(d)}"><h${h}>${esc(d.meta.title)}</h${h}>${opts.synopsis && d.meta.synopsis ? `<p class="synopsis">${esc(String(d.meta.synopsis))}</p>` : ''}${html}</section>`,
    );
  }
  const tocHtml = toc.length > 1 ? `<nav class="toc"><b>Contents</b><ol>${toc.join('')}</ol></nav>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(projectTitle)}</title><style>${BOOK_CSS}</style></head><body><main>${titleHtml}${tocHtml}${parts.join('\n')}</main></body></html>`;
}

// ---------- Lore Wiki (static, opens from file://) ----------

const WIKI_GROUPS: { types: string[]; name: string }[] = [
  { types: ['character'], name: 'Characters' },
  { types: ['location', 'environment'], name: 'Places' },
  { types: ['faction'], name: 'Factions' },
  { types: ['item'], name: 'Items & artifacts' },
  { types: ['lore', 'codex', 'glossary'], name: 'Lore' },
  { types: ['event'], name: 'Timeline' },
  { types: ['quest'], name: 'Quests' },
  { types: ['arc', 'beat', 'scene'], name: 'Story' },
  { types: ['dialogue', 'barks'], name: 'Dialogue' },
  { types: ['pitch', 'pillars', 'moodboard', 'bible', 'styleguide'], name: 'Concept & docs' },
];

const WIKI_CSS = `
:root{--bg:#141416;--panel:#1b1b1f;--card:#222226;--text:#ececef;--muted:#9d9da6;--accent:#e8b14a;--rule:#2f2f35;color-scheme:dark}
:root[data-theme=light]{--bg:#f4f2ee;--panel:#faf8f4;--card:#fffdf9;--text:#22201c;--muted:#6f6a61;--accent:#b7791f;--rule:#e0dbd2;color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Ubuntu,sans-serif}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
.layout{display:grid;grid-template-columns:270px 1fr;min-height:100vh}
aside{background:var(--panel);border-right:1px solid var(--rule);padding:20px 16px;position:sticky;top:0;height:100vh;overflow:auto}
aside h1{font:700 20px/1.2 'Iowan Old Style','Palatino Linotype',Georgia,serif;margin:0 0 14px}
aside h1 a{color:var(--text)}
aside input{width:100%;padding:7px 10px;border-radius:8px;border:1px solid var(--rule);background:var(--bg);color:var(--text);font:inherit;margin-bottom:12px}
aside h4{margin:16px 0 4px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
aside ul{list-style:none;margin:0;padding:0}aside li a{display:block;padding:3px 8px;border-radius:6px;color:var(--text);font-size:14px}aside li a:hover,aside li a.on{background:var(--card);text-decoration:none}
main{padding:40px 48px 100px;max-width:1100px}
.page{display:grid;grid-template-columns:1fr 280px;gap:36px;align-items:start}
.page h1{font:700 34px/1.15 'Iowan Old Style','Palatino Linotype',Georgia,serif;margin:0 0 4px}
.kind{color:var(--muted);font-size:13px;margin-bottom:24px}
.body{font:17px/1.7 'Iowan Old Style','Palatino Linotype',Palatino,Charter,Georgia,serif}
.body h2,.body h3{font-family:-apple-system,'Segoe UI',sans-serif}
.body img{max-width:100%;border-radius:8px}
.body blockquote{border-left:3px solid var(--accent);margin:1em 0;padding-left:1em;color:var(--muted)}
.body table{border-collapse:collapse;width:100%;font-size:14px}.body th,.body td{border:1px solid var(--rule);padding:6px 8px;text-align:left}
.infobox{background:var(--card);border:1px solid var(--rule);border-radius:12px;overflow:hidden;font-size:13.5px}
.infobox img{width:100%;display:block}
.infobox dl{margin:0;padding:12px 14px;display:grid;grid-template-columns:auto 1fr;gap:6px 12px}
.infobox dt{color:var(--muted)}.infobox dd{margin:0}
.backlinks{margin-top:40px;padding-top:16px;border-top:1px solid var(--rule)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;margin-bottom:30px}
.card{display:block;background:var(--card);border:1px solid var(--rule);border-radius:12px;overflow:hidden;color:var(--text)}
.card:hover{border-color:var(--accent);text-decoration:none}
.card img,.card .ph{width:100%;height:120px;object-fit:cover;display:grid;place-items:center;font-size:34px;background:var(--panel)}
.card b{display:block;padding:10px 12px 2px}.card span{display:block;padding:0 12px 12px;color:var(--muted);font-size:13px}
.theme{float:right;border:1px solid var(--rule);background:var(--card);color:var(--text);border-radius:20px;width:30px;height:30px;cursor:pointer;font:inherit;font-size:14px}
.hits a{display:block;padding:4px 8px}
@media(max-width:820px){.layout{grid-template-columns:1fr}aside{position:static;height:auto}.page{grid-template-columns:1fr}main{padding:24px 16px}}
`;

const WIKI_JS = `
(function(){
  try{var t=localStorage.getItem('wiki-theme');if(t)document.documentElement.dataset.theme=t;}catch(e){}
  window.toggleTheme=function(){var r=document.documentElement;var n=r.dataset.theme==='light'?'dark':'light';r.dataset.theme=n;try{localStorage.setItem('wiki-theme',n);}catch(e){}};
  document.addEventListener('DOMContentLoaded',function(){
    var q=document.getElementById('q'),nav=document.getElementById('nav'),hits=document.getElementById('hits');
    if(!q)return;
    q.addEventListener('input',function(){
      var v=q.value.trim().toLowerCase();
      if(!v){nav.style.display='';hits.innerHTML='';return;}
      nav.style.display='none';
      var base=document.body.dataset.base||'';
      var out=(window.WIKI||[]).filter(function(p){return (p.t+' '+p.s).toLowerCase().indexOf(v)>=0;}).slice(0,40);
      hits.innerHTML=out.length?out.map(function(p){return '<a href="'+base+p.u+'">'+p.i+' '+p.t.replace(/</g,'&lt;')+'</a>';}).join(''):'<p>No matches</p>';
    });
  });
})();
`;

export async function buildWiki(root: string, items: Item[], projectTitle: string): Promise<Built> {
  const docs = items.filter((i): i is Extract<Item, { kind: 'doc' }> => i.kind === 'doc').map((i) => i.doc);
  const index = new LinkIndex(docs);
  const marked = new Marked({ gfm: true });
  const files: Built['files'] = [];
  const pageOf = new Map<string, string>();
  const used = new Set<string>();
  const taken = new Set<string>();
  for (const d of docs) {
    let s = slugify(d.meta.title);
    for (let i = 2; taken.has(s); i++) s = `${slugify(d.meta.title)}-${i}`;
    taken.add(s);
    pageOf.set(d.path, `pages/${s}.html`);
  }
  const groupOf = (type: string) => WIKI_GROUPS.find((g) => g.types.includes(type))?.name ?? 'Writing';
  const groups = [...WIKI_GROUPS.map((g) => g.name), 'Writing'].filter((name) => docs.some((d) => groupOf(d.meta.type) === name));
  const asset = (fromPage: string, rel: string) => {
    used.add(rel);
    return (fromPage.includes('/') ? '../' : '') + rel.split('/').map(encodeURIComponent).join('/');
  };
  const imageOf = (d: Doc): string | null => {
    for (const f of docType(d.meta.type).fields) {
      const v = d.meta[f.key];
      if (f.kind === 'image' && typeof v === 'string' && v && !EXTERNAL.test(v)) return resolveFromDocPosix(d.path, v);
    }
    const m = /!\[[^\]]*\]\(([^)\s]+)/.exec(d.body);
    return m && !EXTERNAL.test(m[1]) ? resolveFromDocPosix(d.path, m[1]) : null;
  };
  const link = (fromPage: string, target: string, label?: string) => {
    const hit = index.resolve(target);
    const text = esc(label ?? target);
    if (!hit) return text;
    const p = pageOf.get(hit.path)!;
    return `<a href="${fromPage.includes('/') ? p.replace('pages/', '') : p}">${text}</a>`;
  };
  const summary = (d: Doc): string => {
    if (d.meta.synopsis) return String(d.meta.synopsis);
    const line = d.body
      .split('\n')
      .find((l) => l.trim() && !/^(#|!\[|<<|-|\*|>)/.test(l.trim()) && !docType(d.meta.type).body.includes(l.trim()));
    return (line ?? '').replace(WIKI_LINK, (_m, t: string, l?: string) => l ?? t).slice(0, 140);
  };

  const nav = (fromPage: string, current?: string) => {
    const pre = fromPage.includes('/') ? '' : 'pages/';
    return groups
      .map((g) => {
        const list = docs.filter((d) => groupOf(d.meta.type) === g).sort((a, b) => a.meta.title.localeCompare(b.meta.title));
        return `<h4>${esc(g)}</h4><ul>${list
          .map((d) => {
            const p = pageOf.get(d.path)!.replace('pages/', '');
            return `<li><a class="${d.path === current ? 'on' : ''}" href="${pre}${p}">${esc(d.meta.title)}</a></li>`;
          })
          .join('')}</ul>`;
      })
      .join('');
  };
  const shell = (fromPage: string, title: string, inner: string, current?: string) =>
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="${fromPage.includes('/') ? '../' : ''}wiki.css"><script src="${fromPage.includes('/') ? '../' : ''}search-index.js"></script><script src="${fromPage.includes('/') ? '../' : ''}wiki.js"></script></head><body data-base="${fromPage.includes('/') ? '../' : ''}"><div class="layout"><aside><button class="theme" onclick="toggleTheme()" title="Light / dark">◐</button><h1><a href="${fromPage.includes('/') ? '../' : ''}index.html">${esc(projectTitle)}</a></h1><input id="q" placeholder="Search the wiki…" autocomplete="off"><div id="hits" class="hits"></div><div id="nav">${nav(fromPage, current)}</div></aside><main>${inner}</main></div></body></html>`;

  for (const d of docs) {
    const page = pageOf.get(d.path)!;
    let md = bodyMarkdown(d);
    md = md.replace(IMG, (m, a, src, b) => (EXTERNAL.test(src) ? m : a + asset(page, resolveFromDocPosix(d.path, src)) + b));
    // Wiki links become real links between pages (marked leaves inline HTML alone).
    md = md.replace(WIKI_LINK, (_m, t: string, l?: string) => link(page, t.trim(), l?.trim()));
    const html = await marked.parse(md);
    const t = docType(d.meta.type);
    const rows: string[] = [];
    if (d.meta.status) rows.push(`<dt>Status</dt><dd>${esc(String(d.meta.status))}</dd>`);
    for (const f of t.fields) {
      const v = d.meta[f.key];
      if (f.kind === 'image' || v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
      const val = Array.isArray(v)
        ? v.map((x) => {
            if (f.key === 'relationships') {
              const { name, label } = parseRelationship(String(x));
              return `${link(page, name)}${label ? `: ${esc(label)}` : ''}`;
            }
            return f.kind === 'links' ? link(page, String(x)) : esc(String(x));
          }).join(', ')
        : f.kind === 'link'
          ? link(page, String(v))
          : esc(String(v));
      rows.push(`<dt>${esc(f.label)}</dt><dd>${val}</dd>`);
    }
    if (Array.isArray(d.meta.tags) && d.meta.tags.length) rows.push(`<dt>Tags</dt><dd>${d.meta.tags.map((x) => esc(String(x))).join(', ')}</dd>`);
    const img = imageOf(d);
    const infobox = img || rows.length ? `<div class="infobox">${img ? `<img src="${asset(page, img)}" alt="">` : ''}${rows.length ? `<dl>${rows.join('')}</dl>` : ''}</div>` : '';
    const back = index.backlinks(d.path).filter((l, i, a) => a.findIndex((x) => x.from === l.from) === i);
    const backHtml = back.length
      ? `<div class="backlinks"><h3>Mentioned in</h3><ul>${back
          .map((l) => {
            const from = docs.find((x) => x.path === l.from)!;
            return `<li>${link(page, from.meta.title)}</li>`;
          })
          .join('')}</ul></div>`
      : '';
    const inner = `<div class="page"><article><h1>${esc(d.meta.title)}</h1><div class="kind">${t.icon} ${esc(t.name)}</div>${d.meta.synopsis ? `<p><i>${esc(String(d.meta.synopsis))}</i></p>` : ''}<div class="body">${html}</div>${backHtml}</article>${infobox}</div>`;
    files.push({ path: page, data: shell(page, `${d.meta.title} · ${projectTitle}`, inner, d.path) });
  }

  // Home page: a card grid per group.
  const home = groups
    .map((g) => {
      const list = docs.filter((d) => groupOf(d.meta.type) === g).sort((a, b) => a.meta.title.localeCompare(b.meta.title));
      return `<h2>${esc(g)}</h2><div class="grid">${list
        .map((d) => {
          const img = imageOf(d);
          return `<a class="card" href="${pageOf.get(d.path)}">${img ? `<img src="${asset('index.html', img)}" alt="">` : `<div class="ph">${DOC_TYPE_MAP[d.meta.type]?.icon ?? '📄'}</div>`}<b>${esc(d.meta.title)}</b><span>${esc(summary(d))}</span></a>`;
        })
        .join('')}</div>`;
    })
    .join('');
  files.push({ path: 'index.html', data: shell('index.html', projectTitle, `<h1 style="font:700 40px/1.1 'Iowan Old Style',Georgia,serif;margin:0 0 6px">${esc(projectTitle)}</h1><p class="kind">Lore wiki · ${docs.length} pages · generated ${esc(new Date().toLocaleDateString())}</p>${home}`) });
  files.push({ path: 'wiki.css', data: WIKI_CSS });
  files.push({ path: 'wiki.js', data: WIKI_JS });
  const searchIndex = docs.map((d) => ({ t: d.meta.title, u: pageOf.get(d.path), i: DOC_TYPE_MAP[d.meta.type]?.icon ?? '📄', s: `${summary(d)} ${(Array.isArray(d.meta.tags) ? d.meta.tags : []).join(' ')}` }));
  files.push({ path: 'search-index.js', data: `window.WIKI=${JSON.stringify(searchIndex)};\n` });
  for (const rel of used) {
    try {
      files.push({ path: rel, data: await fs.readFile(abs(root, rel)) });
    } catch {
      /* missing image */
    }
  }
  return { files };
}

// ---------- game data bundle ----------

export async function buildGameData(items: Item[], projectTitle: string): Promise<Built> {
  const files: Built['files'] = [];
  const names = new Set<string>();
  const unique = (s: string) => {
    let n = s;
    for (let i = 2; names.has(n); i++) n = `${s}-${i}`;
    names.add(n);
    return n;
  };
  let dialogues = 0;
  let tables = 0;
  for (const it of items) {
    if (it.kind !== 'doc') continue;
    const d = it.doc;
    if (d.meta.type === 'dialogue') {
      const script = parseDialogue(d.body, typeof d.meta.start === 'string' ? d.meta.start : undefined);
      const meta = { title: d.meta.title, characters: Array.isArray(d.meta.characters) ? (d.meta.characters as string[]) : [], source: d.path };
      const n = unique(slugify(d.meta.title));
      files.push({ path: `dialogue/yarn/${n}.yarn`, data: toYarn(script, meta) });
      files.push({ path: `dialogue/ink/${n}.ink`, data: toInk(script, meta) });
      files.push({ path: `dialogue/json/${n}.json`, data: JSON.stringify(toJSON(script, meta), null, 2) + '\n' });
      dialogues++;
    }
    if (d.meta.type === 'strings') {
      const t = parseStrings(d.body);
      const n = unique(slugify(d.meta.title));
      files.push({ path: `strings/${n}.csv`, data: stringsToCSV(t) });
      files.push({ path: `strings/${n}.json`, data: JSON.stringify(stringsToJSON(t), null, 2) + '\n' });
      tables++;
    }
  }
  files.push({
    path: 'README.txt',
    data: `${projectTitle}: game data exported by GitScribe on ${new Date().toISOString()}\n\n${dialogues} dialogue(s): dialogue/yarn (Yarn Spinner 2), dialogue/ink (Ink), dialogue/json (engine-agnostic).\n${tables} string table(s): strings/*.csv (localisation sheet) and strings/*.json (ID → text).\n\nGenerated files: edit the GitScribe project, not these.\n`,
  });
  return { files };
}

export async function projectTitle(root: string) {
  return (await readSettings(root)).name;
}
