// Project search: full text over title / synopsis / body / tags / notes, plus filters like
// `type:quest status:draft tag:act1 label:"main story"`. Pure, runs in the renderer.
import MiniSearch from 'minisearch';
import type { DocMeta } from './types';

export type SearchDoc = { path: string; meta: DocMeta; body: string };
export type SearchHit = { path: string; title: string; type: string; status?: string; snippet: string; score: number };

const FILTER_KEYS = ['type', 'status', 'tag', 'label', 'in'] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

export function parseQuery(q: string): { text: string; filters: Partial<Record<FilterKey, string[]>> } {
  const filters: Partial<Record<FilterKey, string[]>> = {};
  const text = q
    .replace(/\b(type|status|tag|label|in):(?:"([^"]+)"|(\S+))/gi, (_m, k: string, quoted: string, bare: string) => {
      const key = k.toLowerCase() as FilterKey;
      (filters[key] ??= []).push((quoted ?? bare).toLowerCase());
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
  return { text, filters };
}

const lc = (v: unknown) => String(v ?? '').toLowerCase();
/** Plain text for search. Snippets drop dialogue commands (`<<set …>>`); the index keeps their
 *  words (only the brackets go) so variable names stay searchable. */
export const plainSearchText = (md: string, { keepCommands = false } = {}) =>
  md
    .replace(/<<([\s\S]*?)>>/g, (_m, inner: string) => (keepCommands ? ` ${inner} ` : ' '))
    .replace(/\\?\[\\?\[([^\]\n]+?)\\?\]\\?\]/g, (_match, target: string) => {
      const [title, ...label] = target.split('|');
      return (label.join('|').trim() || title.trim());
    })
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function passes(d: SearchDoc, f: Partial<Record<FilterKey, string[]>>) {
  const any = (vals: string[] | undefined, test: (v: string) => boolean) => !vals || vals.some(test);
  const tags = (Array.isArray(d.meta.tags) ? d.meta.tags : []).map(lc);
  return (
    any(f.type, (v) => lc(d.meta.type) === v) &&
    any(f.status, (v) => lc(d.meta.status) === v) &&
    any(f.label, (v) => lc(d.meta.label) === v) &&
    any(f.tag, (v) => tags.includes(v)) &&
    any(f.in, (v) => d.path.toLowerCase().startsWith(v.replace(/\/$/, '') + '/'))
  );
}

function snippet(body: string, terms: string[]): string {
  const text = plainSearchText(body);
  if (!text) return '';
  const lower = text.toLowerCase();
  let at = -1;
  for (const t of terms) {
    at = lower.indexOf(t.toLowerCase());
    if (at >= 0) break;
  }
  if (at < 0) return text.slice(0, 140) + (text.length > 140 ? '…' : '');
  const start = Math.max(0, at - 50);
  return (start ? '…' : '') + text.slice(start, start + 150) + (start + 150 < text.length ? '…' : '');
}

export class ProjectSearch {
  private docs = new Map<string, SearchDoc>();
  private mini = new MiniSearch<{ id: string; title: string; synopsis: string; body: string; tags: string; notes: string }>({
    fields: ['title', 'synopsis', 'body', 'tags', 'notes'],
    storeFields: [],
    searchOptions: { boost: { title: 4, synopsis: 2, tags: 2 }, prefix: true, fuzzy: 0.15, combineWith: 'AND' },
  });

  constructor(docs: SearchDoc[]) {
    for (const d of docs) this.docs.set(d.path, d);
    this.mini.addAll(
      docs.map((d) => ({
        id: d.path,
        title: d.meta.title,
        synopsis: String(d.meta.synopsis ?? ''),
        body: plainSearchText(d.body, { keepCommands: true }),
        tags: (Array.isArray(d.meta.tags) ? d.meta.tags : []).join(' '),
        notes: String(d.meta.notes ?? ''),
      })),
    );
  }

  search(q: string, limit = 200): SearchHit[] {
    const { text, filters } = parseQuery(q);
    const hit = (d: SearchDoc, score: number, terms: string[]): SearchHit => ({
      path: d.path,
      title: d.meta.title,
      type: d.meta.type,
      status: d.meta.status as string | undefined,
      snippet: String(d.meta.synopsis ?? '') && !terms.length ? plainSearchText(String(d.meta.synopsis)) : snippet(d.body, terms),
      score,
    });
    if (!text) {
      if (!Object.keys(filters).length) return [];
      return [...this.docs.values()]
        .filter((d) => passes(d, filters))
        .sort((a, b) => a.meta.title.localeCompare(b.meta.title))
        .slice(0, limit)
        .map((d) => hit(d, 0, []));
    }
    return this.mini
      .search(text)
      .map((r) => ({ r, d: this.docs.get(r.id as string)! }))
      .filter(({ d }) => d && passes(d, filters))
      .slice(0, limit)
      .map(({ r, d }) => hit(d, r.score, r.terms));
  }
}
