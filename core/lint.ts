// Project-wide checks for the Problems board.
import { LinkIndex, type LinkDoc } from './links';
import { parseDialogue } from './dialogue/parse';
import { parseStrings, checkStrings } from './strings';
import { docType } from './doctypes';
import { resolveFromDocPosix } from './pathsPosix';

export type Problem = {
  path: string;
  title: string;
  severity: 'error' | 'warning' | 'info';
  kind: 'link' | 'dialogue' | 'strings' | 'image' | 'conflict' | 'comments';
  message: string;
  line?: number;
};

const EXTERNAL = /^[a-z][a-z0-9+.-]*:|^\/\//i;

/** Every image a document points at (in text or image fields), as project-relative paths. */
export function referencedImages(d: LinkDoc): string[] {
  const out = new Set<string>();
  for (const m of d.body.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) if (!EXTERNAL.test(m[1])) out.add(resolveFromDocPosix(d.path, m[1]));
  for (const f of docType(d.meta.type).fields) {
    const v = d.meta[f.key];
    if (f.kind === 'image' && typeof v === 'string' && v && !EXTERNAL.test(v)) out.add(resolveFromDocPosix(d.path, v));
  }
  return [...out];
}

/** Speaker names that resolve to a character (speaker ID, full title, first name), upper-cased. */
export function knownSpeakers(docs: LinkDoc[]): Set<string> {
  const s = new Set<string>(['PLAYER', 'NARRATOR', 'YOU']);
  for (const d of docs) {
    if (d.meta.type !== 'character') continue;
    if (d.meta.speaker_id) s.add(String(d.meta.speaker_id).trim().toUpperCase());
    s.add(d.meta.title.trim().toUpperCase());
    s.add(d.meta.title.trim().split(/\s+/)[0].toUpperCase());
  }
  return s;
}

export function lintProject(
  docs: LinkDoc[],
  opts: { existingFiles?: Set<string>; openComments?: Record<string, number> } = {},
): Problem[] {
  const index = new LinkIndex(docs);
  const byPath = new Map(docs.map((d) => [d.path, d]));
  const out: Problem[] = [];
  const add = (d: LinkDoc, p: Omit<Problem, 'path' | 'title'>) => out.push({ path: d.path, title: d.meta.title, ...p });

  for (const l of index.broken()) {
    const d = byPath.get(l.from)!;
    const where = l.kind === 'text' ? 'in the text' : l.kind === 'field' ? `in “${l.field}”` : 'in Relationships';
    add(d, { severity: 'warning', kind: 'link', message: `Links to “${l.target}” ${where}, but no document has that title` });
  }

  const speakers = knownSpeakers(docs);
  const hasCharacters = docs.some((d) => d.meta.type === 'character');
  for (const d of docs) {
    if (d.meta.type === 'dialogue') {
      const script = parseDialogue(d.body, typeof d.meta.start === 'string' ? d.meta.start : undefined);
      for (const x of script.diagnostics) add(d, { severity: x.severity, kind: 'dialogue', message: x.message, line: x.line });
      if (hasCharacters)
        for (const sp of script.speakers)
          if (!speakers.has(sp.toUpperCase())) add(d, { severity: 'warning', kind: 'dialogue', message: `Speaker “${sp}” isn't a character's name or Speaker ID` });
    }
    if (d.meta.type === 'strings') {
      for (const x of checkStrings(parseStrings(d.body), Number(d.meta.default_limit) || undefined))
        add(d, { severity: x.severity, kind: 'strings', message: `${x.id}: ${x.message}` });
    }
    if (opts.existingFiles) {
      for (const img of referencedImages(d)) if (!opts.existingFiles.has(img)) add(d, { severity: 'error', kind: 'image', message: `Image “${img}” is missing` });
    }
    if (d.meta.needs_attention || d.meta.title.includes("(teammate's version)")) {
      add(d, { severity: 'warning', kind: 'conflict', message: "You and a teammate both edited this. Compare it with the original, merge by hand, then delete this copy." });
    }
    const open = opts.openComments?.[String(d.meta.id).replace(/[^\w-]/g, '_')];
    if (open) add(d, { severity: 'info', kind: 'comments', message: `${open} open comment${open > 1 ? 's' : ''}` });
  }

  const rank = { error: 0, warning: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.severity] - rank[b.severity] || a.title.localeCompare(b.title) || (a.line ?? 0) - (b.line ?? 0));
}
