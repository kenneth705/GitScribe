import { describe, it, expect } from 'vitest';
import { lintProject, referencedImages } from '../core/lint';

const docs = [
  { path: 'Characters/mira.md', meta: { id: 'm1', type: 'character', title: 'Mira Vale', speaker_id: 'MIRA', portrait: '../assets/mira.png' }, body: 'See [[Nowhere]]. ![x](../assets/gone.png)' },
  { path: 'Dialogue/d.md', meta: { id: 'd1', type: 'dialogue', title: 'Talk' }, body: '## a\nMIRA: hi\nGHOST: boo\n-> b' },
  { path: 'Strings/s.md', meta: { id: 's1', type: 'strings', title: 'UI', default_limit: 5 }, body: '### A\nToo long text\n' },
  { path: 'Characters/mira (from teammate).md', meta: { id: 'c1', type: 'character', title: "Mira Vale (teammate's version)", needs_attention: true }, body: '' },
];

describe('project lint', () => {
  it('collects image references', () => {
    expect(referencedImages(docs[0] as any).sort()).toEqual(['assets/gone.png', 'assets/mira.png']);
  });
  it('finds every kind of problem', () => {
    const p = lintProject(docs as any, { existingFiles: new Set(['assets/mira.png']), openComments: { d1: 2 } });
    const s = p.map((x) => `${x.severity}|${x.kind}|${x.title}|${x.message}`);
    expect(s).toEqual([
      'error|image|Mira Vale|Image “assets/gone.png” is missing',
      "error|dialogue|Talk|There's no node called “b”",
      "error|strings|UI|A: 8 characters over the 5 limit",
      "warning|link|Mira Vale|Links to “Nowhere” in the text, but no document has that title",
      "warning|conflict|Mira Vale (teammate's version)|You and a teammate both edited this. Compare it with the original, merge by hand, then delete this copy.",
      "warning|dialogue|Talk|Speaker “GHOST” isn't a character's name or Speaker ID",
      'info|comments|Talk|2 open comments',
    ]);
  });
});
