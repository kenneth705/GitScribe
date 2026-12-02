// String tables for in-game text (UI, item descriptions, tutorials, barks…), stored as
// readable Markdown:
//
//   ### UI_MAIN_TITLE
//   Lanternfall
//
//   - context: Main menu title
//   - limit: 24
//
// Each `### ID` starts an entry. The text is everything up to the `- key: value` lines.
export type StringEntry = { id: string; text: string; fields: Record<string, string> };
export type StringTable = { preamble: string; entries: StringEntry[] };
export type StringIssue = { id: string; index: number; severity: 'error' | 'warning'; message: string };

const FIELD = /^\s*[-*]\s+([A-Za-z_][\w ]*?)\s*:\s*(.*)$/;

export function parseStrings(md: string): StringTable {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const entries: StringEntry[] = [];
  const pre: string[] = [];
  let cur: { id: string; body: string[] } | null = null;
  const flush = () => {
    if (!cur) return;
    // Trailing "- key: value" lines are fields; everything before is the text.
    const body = [...cur.body];
    while (body.length && !body[body.length - 1].trim()) body.pop();
    const fields: Record<string, string> = {};
    let end = body.length;
    while (end > 0 && FIELD.test(body[end - 1])) end--;
    for (const l of body.slice(end)) {
      const m = FIELD.exec(l)!;
      fields[m[1].trim().toLowerCase()] = m[2].trim();
    }
    const text = body.slice(0, end).join('\n').trim();
    entries.push({ id: cur.id, text, fields });
  };
  for (const l of lines) {
    const m = /^###\s+(.+?)\s*$/.exec(l);
    if (m) {
      flush();
      cur = { id: m[1].replace(/\\_/g, '_'), body: [] };
    } else if (cur) cur.body.push(l);
    else pre.push(l);
  }
  flush();
  return { preamble: pre.join('\n').trim(), entries };
}

const FIELD_ORDER = ['context', 'speaker', 'limit', 'notes'];

export function serializeStrings(t: StringTable): string {
  const parts: string[] = [];
  if (t.preamble.trim()) parts.push(t.preamble.trim());
  for (const e of t.entries) {
    const keys = Object.keys(e.fields)
      .filter((k) => e.fields[k] !== '' && e.fields[k] != null)
      .sort((a, b) => {
        const ia = FIELD_ORDER.indexOf(a);
        const ib = FIELD_ORDER.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
      });
    const block = [`### ${e.id}`, e.text.trim() || ''];
    if (keys.length) block.push('', ...keys.map((k) => `- ${k}: ${e.fields[k].replace(/\n/g, ' ')}`));
    parts.push(block.join('\n'));
  }
  return parts.join('\n\n') + '\n';
}

export const charCount = (s: string) => [...s].length;

export function limitOf(e: StringEntry, defaultLimit?: number): number | null {
  const n = Number(e.fields.limit);
  if (e.fields.limit && n > 0) return n;
  return defaultLimit && defaultLimit > 0 ? defaultLimit : null;
}

export function checkStrings(t: StringTable, defaultLimit?: number): StringIssue[] {
  const out: StringIssue[] = [];
  const seen = new Map<string, number>();
  t.entries.forEach((e, index) => {
    if (!/^[A-Za-z][A-Za-z0-9_.-]*$/.test(e.id)) out.push({ id: e.id, index, severity: 'warning', message: 'IDs should be letters, digits, _ . - (no spaces)' });
    if (seen.has(e.id)) out.push({ id: e.id, index, severity: 'error', message: `Duplicate ID (also row ${seen.get(e.id)! + 1})` });
    else seen.set(e.id, index);
    if (!e.text.trim()) out.push({ id: e.id, index, severity: 'warning', message: 'No text yet' });
    const lim = limitOf(e, defaultLimit);
    const n = charCount(e.text);
    if (lim && n > lim) out.push({ id: e.id, index, severity: 'error', message: `${n - lim} character${n - lim > 1 ? 's' : ''} over the ${lim} limit` });
  });
  return out;
}

const csvCell = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** One row per string: id, text, then every field used in the table. */
export function stringsToCSV(t: StringTable): string {
  const keys = [...new Set(t.entries.flatMap((e) => Object.keys(e.fields)))].sort((a, b) => {
    const ia = FIELD_ORDER.indexOf(a);
    const ib = FIELD_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  const rows = [['id', 'text', ...keys], ...t.entries.map((e) => [e.id, e.text, ...keys.map((k) => e.fields[k] ?? '')])];
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** `{ "UI_MAIN_TITLE": "Lanternfall", … }`, the shape most localisation loaders want. */
export function stringsToJSON(t: StringTable): Record<string, string> {
  return Object.fromEntries(t.entries.map((e) => [e.id, e.text]));
}
