import { describe, it, expect } from 'vitest';
import { LinkIndex, parseRelationship, wikiTargets } from '../core/links';

const docs = [
  { path: 'Characters/mira.md', meta: { id: 'm', type: 'character', title: 'Mira Vale', speaker_id: 'MIRA', faction: 'Tide Wardens', relationships: ['Old Tobin: mentor', 'Nobody Real — rival'] }, body: 'Mira grew up in [[The Drowned City]].' },
  { path: 'Characters/tobin.md', meta: { id: 't', type: 'character', title: 'Old Tobin' }, body: 'Taught [[mira vale|Mira]] everything.' },
  { path: 'World/Factions/wardens.md', meta: { id: 'w', type: 'faction', title: 'Tide Wardens' }, body: '' },
  { path: 'Quests/lantern.md', meta: { id: 'q', type: 'quest', title: 'Lost Lantern', giver: 'MIRA', prerequisites: [] }, body: '' },
];

describe('links', () => {
  const idx = new LinkIndex(docs);
  it('extracts wiki links with labels', () => {
    expect(wikiTargets('a [[X]] b [[Y|why]]')).toEqual([{ target: 'X', label: undefined }, { target: 'Y', label: 'why' }]);
  });
  it('parses relationship entries', () => {
    expect(parseRelationship('Old Tobin: mentor')).toEqual({ name: 'Old Tobin', label: 'mentor' });
    expect(parseRelationship('[[Sana]] — sister')).toEqual({ name: 'Sana', label: 'sister' });
    expect(parseRelationship('Sana')).toEqual({ name: 'Sana' });
  });
  it('resolves by title (case-insensitive) and speaker id, finds backlinks and broken links', () => {
    expect(idx.backlinks('Characters/mira.md').map((l) => l.from).sort()).toEqual(['Characters/tobin.md', 'Quests/lantern.md']);
    expect(idx.outgoing('Characters/mira.md').map((l) => [l.kind, l.to])).toEqual([
      ['text', null],
      ['field', 'World/Factions/wardens.md'],
      ['relationship', 'Characters/tobin.md'],
      ['relationship', null],
    ]);
    expect(idx.broken().map((l) => l.target).sort()).toEqual(['Nobody Real', 'The Drowned City']);
  });
});
