import { describe, it, expect } from 'vitest';
import { ProjectSearch, parseQuery, plainSearchText } from '../core/search';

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
  it('shows wiki labels and removes dialogue commands from snippets', () => {
    const text = 'Meet [[The Warden|her guard]] at [[The Vault]]. <<set $key = true>> The Warden\'s Key. <<if $key >= 1>> Enter. <<endif>>';
    expect(plainSearchText(text)).toBe("Meet her guard at The Vault. The Warden's Key. Enter.");
    const [hit] = new ProjectSearch([{ path: 'Dialogue/warden.md', meta: { id: '4', type: 'text', title: 'A meeting' }, body: text }]).search('Warden');
    expect(hit.snippet).toContain("Warden's Key");
    expect(hit.snippet).not.toMatch(/\[\[|<<|\$key/);
  });
  it('cleans filtered search synopsis, including escaped wiki links', () => {
    const [hit] = new ProjectSearch([{ path: 'Quests/key.md', meta: { id: '5', type: 'quest', title: 'Key', synopsis: 'Find \\[\\[The Warden|the guard\\]\\]. <<if $ready>>' }, body: '' }]).search('type:quest');
    expect(hit.snippet).toBe('Find the guard.');
  });
});

describe('dialogue commands in search', () => {
  it('finds variable names inside <<…>> but hides the command in snippets', () => {
    const s = new ProjectSearch([{ path: 'Dialogue/a.md', meta: { id: '9', title: 'A', type: 'dialogue' }, body: 'Mira: Hello.\n<<set $trust = 0>>\nOren: Hm.' }]);
    const hits = s.search("trust");
    expect(hits.length).toBe(1);
    expect(hits[0].snippet).not.toContain('<<');
  });
});
