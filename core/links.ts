// Links between documents: [[Title]] / [[Title|label]] in the text, plus link-type front
// matter fields (a quest's giver, a character's faction, …) and character relationships.
import { docType } from './doctypes';
import type { DocMeta } from './types';

export type LinkDoc = { path: string; meta: DocMeta; body: string };
export type LinkKind = 'text' | 'field' | 'relationship';
export type Link = { from: string; to: string | null; target: string; kind: LinkKind; field?: string; label?: string };

export const WIKI_LINK = /\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g;

/** Undo the Markdown escaping the editor applies to [[links]]. */
export function unescapeWikiLinks(md: string): string {
  return md.replace(/\\\[\\\[((?:[^\]\n]|\\\])+?)\\\]\\\]/g, (_m, inner: string) => `[[${inner.replace(/\\([\\[\]|_*])/g, '$1')}]]`);
}

export function wikiTargets(body: string): { target: string; label?: string }[] {
  const out: { target: string; label?: string }[] = [];
  for (const m of body.matchAll(WIKI_LINK)) out.push({ target: m[1].trim(), label: m[2]?.trim() });
  return out;
}

const norm = (s: string) => s.trim().toLowerCase();

/** "Mira: sister" / "Mira — rival" → { name: "Mira", label: "sister" } */
export function parseRelationship(entry: string): { name: string; label?: string } {
  const m = /^\s*(?:\[\[)?([^\]:—–\-]+?)(?:\]\])?\s*(?:[:—–]|\s-\s)\s*(.+)$/.exec(entry);
  if (m) return { name: m[1].trim(), label: m[2].trim() };
  return { name: entry.replace(/^\[\[|\]\]$/g, '').trim() };
}

export class LinkIndex {
  readonly docs: LinkDoc[];
  private byTitle = new Map<string, LinkDoc>();
  private byId = new Map<string, LinkDoc>();
  readonly links: Link[] = [];

  constructor(docs: LinkDoc[]) {
    this.docs = docs;
    for (const d of docs) {
      this.byId.set(d.meta.id, d);
      const key = norm(d.meta.title);
      // First doc with a title wins; teammate conflict copies never shadow the original.
      if (!this.byTitle.has(key)) this.byTitle.set(key, d);
      if (d.meta.speaker_id) {
        const sk = norm(String(d.meta.speaker_id));
        if (!this.byTitle.has(sk)) this.byTitle.set(sk, d);
      }
    }
    for (const d of docs) this.collect(d);
  }

  resolve(target: string): LinkDoc | null {
    return this.byTitle.get(norm(target)) ?? this.byId.get(target.trim()) ?? null;
  }

  private add(from: LinkDoc, target: string, kind: LinkKind, extra: Partial<Link> = {}) {
    if (!target.trim()) return;
    const to = this.resolve(target);
    if (to?.path === from.path) return;
    this.links.push({ from: from.path, to: to?.path ?? null, target: target.trim(), kind, ...extra });
  }

  private collect(d: LinkDoc) {
    for (const w of wikiTargets(d.body)) this.add(d, w.target, 'text', { label: w.label });
    for (const f of docType(d.meta.type).fields) {
      const v = d.meta[f.key];
      if (f.kind === 'link' && typeof v === 'string') this.add(d, v.replace(/^\[\[|\]\]$/g, ''), 'field', { field: f.label });
      if (f.kind === 'links' && Array.isArray(v)) for (const x of v) this.add(d, String(x).replace(/^\[\[|\]\]$/g, ''), 'field', { field: f.label });
    }
    if (Array.isArray(d.meta.relationships)) {
      for (const r of d.meta.relationships) {
        const { name, label } = parseRelationship(String(r));
        this.add(d, name, 'relationship', { label });
      }
    }
  }

  outgoing(path: string) {
    return this.links.filter((l) => l.from === path);
  }

  backlinks(path: string) {
    return this.links.filter((l) => l.to === path);
  }

  broken() {
    return this.links.filter((l) => l.to === null);
  }

  titles(): string[] {
    return [...new Set(this.docs.map((d) => d.meta.title))].sort((a, b) => a.localeCompare(b));
  }
}
