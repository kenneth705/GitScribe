import { describe, it, expect } from 'vitest';
import { ProjectSearch, parseQuery } from '../core/search';

const docs = [
  { path: 'Characters/mira.md', meta: { id: '1', type: 'character', title: 'Mira Vale', status: 'Draft', tags: ['act1', 'ally'], synopsis: 'A scout who maps the drowned city.' }, body: 'Mira carries a brass lantern everywhere.' },
  { path: 'Quests/lantern.md', meta: { id: '2', type: 'quest', title: 'The Lost Lantern', status: 'In Review', label: 'Main story' }, body: 'Find the lantern in the flooded vault before the tide.' },
  { path: 'World/Lore/tides.md', meta: { id: '3', type: 'lore', title: 'The Tides', status: 'Draft' }, body: 'Twice a day the sea swallows the lower city.' },
];

describe('search', () => {
  const s = new ProjectSearch(docs);
  it('parses filters with quotes', () => {
    expect(parseQuery('lantern type:quest label:"Main story"')).toEqual({ text: 'lantern', filters: { type: ['quest'], label: ['main story'] } });
  });
  it('finds text, title boosted first, with a snippet', () => {
    const hits = s.search('lantern');
    expect(hits[0].title).toBe('The Lost Lantern');
    expect(hits.map((h) => h.title)).toContain('Mira Vale');
    expect(hits.find((h) => h.title === 'Mira Vale')!.snippet).toMatch(/lantern/i);
  });
  it('combines text and filters', () => {
    expect(s.search('lantern type:character').map((h) => h.title)).toEqual(['Mira Vale']);
    expect(s.search('status:draft').map((h) => h.title)).toEqual(['Mira Vale', 'The Tides']);
    expect(s.search('tag:act1').map((h) => h.title)).toEqual(['Mira Vale']);
    expect(s.search('in:World').map((h) => h.title)).toEqual(['The Tides']);
  });
  it('prefix matches while typing', () => {
    expect(s.search('drown').map((h) => h.title)).toEqual(['Mira Vale']);
  });
});
