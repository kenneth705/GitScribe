import YAML from 'yaml';
import { ulid } from 'ulid';
import type { DocMeta } from './types';

const FM = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/** Split a Markdown file into YAML front matter and body. Never throws on bad YAML. */
export function parseDoc(text: string, fallbackTitle = 'Untitled'): { meta: DocMeta; body: string } {
  let data: Record<string, unknown> = {};
  let body = text;
  const m = FM.exec(text);
  if (m) {
    try {
      const parsed = YAML.parse(m[1]);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed as Record<string, unknown>;
    } catch {
      // Keep the broken YAML visible in the body rather than losing it.
      return { meta: normalizeMeta({}, fallbackTitle), body: text };
    }
    body = text.slice(m[0].length);
  }
  return { meta: normalizeMeta(data, fallbackTitle), body: body.replace(/^\r?\n/, '') };
}

export function normalizeMeta(data: Record<string, unknown>, fallbackTitle: string): DocMeta {
  return {
    ...data,
    id: typeof data.id === 'string' && data.id ? data.id : newId(),
    type: typeof data.type === 'string' && data.type ? data.type : 'text',
    title: data.title != null && String(data.title).trim() ? String(data.title) : fallbackTitle,
  };
}

/** Serialize meta + body. Keys come out in a stable, human-friendly order so diffs stay small. */
export function serializeDoc(meta: DocMeta, body: string): string {
  const head = ['id', 'type', 'title', 'status', 'label', 'synopsis', 'tags'];
  const ordered: Record<string, unknown> = {};
  for (const k of head) if (meta[k] !== undefined && meta[k] !== '' ) ordered[k] = meta[k];
  for (const k of Object.keys(meta).sort()) {
    if (head.includes(k)) continue;
    const v = meta[k];
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    ordered[k] = v;
  }
  const yaml = YAML.stringify(ordered, { lineWidth: 0 }).trimEnd();
  const cleanBody = (body ?? '').replace(/\s+$/, '');
  return `---\n${yaml}\n---\n\n${cleanBody}\n`;
}

export function newId(): string {
  return ulid().toLowerCase();
}

/** Turn a title into a safe, cross-platform file name stem (no extension). */
export function slugify(title: string): string {
  const s = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return s || 'untitled';
}

export function countWords(md: string): number {
  const text = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~\-]/g, ' ');
  const words = text.match(/[\p{L}\p{N}'’]+/gu);
  return words ? words.length : 0;
}
