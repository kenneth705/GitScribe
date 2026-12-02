import { describe, it, expect } from 'vitest';
import { parseStrings, serializeStrings, checkStrings, stringsToCSV, stringsToJSON } from '../core/strings';

const md = `Strings for the main menu.

### UI_MAIN_TITLE
Lanternfall

- context: Main menu title
- limit: 12

### ITEM_LANTERN_DESC
A brass lantern, dented, still warm.
It never quite goes out.

- context: Item tooltip, "Lantern"
- notes: Two lines max

### UI_MAIN_TITLE
Duplicate!
`;

describe('string tables', () => {
  const t = parseStrings(md);
  it('parses entries, multi-line text and fields', () => {
    expect(t.preamble).toBe('Strings for the main menu.');
    expect(t.entries.map((e) => e.id)).toEqual(['UI_MAIN_TITLE', 'ITEM_LANTERN_DESC', 'UI_MAIN_TITLE']);
    expect(t.entries[1].text).toBe('A brass lantern, dented, still warm.\nIt never quite goes out.');
    expect(t.entries[1].fields).toEqual({ context: 'Item tooltip, "Lantern"', notes: 'Two lines max' });
  });
  it('round-trips', () => {
    expect(parseStrings(serializeStrings(t))).toEqual(t);
  });
  it('checks limits and duplicates', () => {
    const issues = checkStrings(t, 20);
    expect(issues.map((i) => `${i.index}:${i.severity}:${i.message}`)).toEqual([
      '1:error:41 characters over the 20 limit',
      '2:error:Duplicate ID (also row 1)',
    ]);
  });
  it('exports CSV with quoting and JSON', () => {
    const csv = stringsToCSV(t);
    expect(csv.split('\r\n')[0]).toBe('﻿id,text,context,limit,notes');
    expect(csv).toContain('ITEM_LANTERN_DESC,"A brass lantern, dented, still warm.\nIt never quite goes out.","Item tooltip, ""Lantern""",,Two lines max');
    expect(stringsToJSON(t).ITEM_LANTERN_DESC).toContain('brass');
  });
});
