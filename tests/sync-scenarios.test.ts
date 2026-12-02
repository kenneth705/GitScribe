// Two writers diverge; we fetch the teammate's work with system git and merge with mergeFetched.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createProject, createDoc, readDoc, saveDoc, renameNode, trashNode } from '../core/project';
import { commitAll, mergeFetched, mergeComments } from '../core/git';

const author = { name: 'Me', email: 'me@example.com' };
const sh = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, stdio: 'pipe' }).toString();
let root: string;
let other: string;

async function teammate(fn: (dir: string) => void) {
  fn(other);
  sh(other, 'add', '-A');
  sh(other, 'commit', '-qm', 'teammate');
}
async function pull() {
  sh(root, 'fetch', '-q', 'origin', 'main');
  return mergeFetched(root, author);
}
const md = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

beforeEach(async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-sync-'));
  root = path.join(base, 'me');
  await createProject(root, 'Sync');
  await createDoc(root, 'Characters', 'character', 'Mira');
  await createDoc(root, 'Characters', 'text', 'Notes');
  await createDoc(root, 'Quests', 'text', 'Notes');
  await commitAll(root, author, 'start');
  other = path.join(base, 'them');
  sh(base, 'clone', '-q', root, other);
  sh(other, 'config', 'user.email', 't@e.com');
  sh(other, 'config', 'user.name', 'Teammate');
  sh(root, 'remote', 'add', 'origin', other);
});

describe('sync merge scenarios', () => {
  it('we rename a doc while the teammate edits it: no error, both kept', async () => {
    await renameNode(root, 'Characters/mira.md', 'Mira Vale');
    await commitAll(root, author);
    await teammate((d) => fs.appendFileSync(path.join(d, 'Characters/mira.md'), '\nTeammate line.\n'));
    const r = await pull();
    expect(md('Characters/mira-vale.md')).toContain('title: Mira Vale');
    expect(r.conflictCopies).toHaveLength(1);
    expect(md(r.conflictCopies[0])).toContain('Teammate line.');
    expect(sh(root, 'status', '--porcelain').trim()).toBe('');
  });

  it('teammate trashes a doc we edited: ours is kept', async () => {
    const d = await readDoc(root, 'Characters/mira.md');
    await saveDoc(root, { ...d, body: 'Mine.' });
    await commitAll(root, author);
    await teammate((dir) => fs.rmSync(path.join(dir, 'Characters/mira.md')));
    await pull();
    expect(md('Characters/mira.md')).toContain('Mine.');
  });

  it('both add an image with the same name: bytes intact, copy beside it', async () => {
    const mine = Buffer.from([137, 80, 78, 71, 0, 1, 2, 255, 254, 253]);
    const theirs = Buffer.from([137, 80, 78, 71, 9, 9, 9, 128, 129, 130, 131]);
    fs.writeFileSync(path.join(root, 'assets/image-2026-12-01.png'), mine);
    await commitAll(root, author);
    await teammate((d) => fs.writeFileSync(path.join(d, 'assets/image-2026-12-01.png'), theirs));
    const r = await pull();
    expect(fs.readFileSync(path.join(root, 'assets/image-2026-12-01.png')).equals(mine)).toBe(true);
    expect(r.conflictCopies).toHaveLength(1);
    expect(r.conflictCopies[0]).toMatch(/^assets\/image-2026-12-01 \(from teammate .*\)\.png$/);
    expect(fs.readFileSync(path.join(root, r.conflictCopies[0])).equals(theirs)).toBe(true);
  });

  it('same file name in two folders: each copy lands in its own folder', async () => {
    for (const p of ['Characters/notes.md', 'Quests/notes.md']) {
      const d = await readDoc(root, p);
      await saveDoc(root, { ...d, body: `mine ${p}` });
    }
    await commitAll(root, author);
    await teammate((d) => {
      fs.appendFileSync(path.join(d, 'Characters/notes.md'), '\ntheirs C\n');
      fs.appendFileSync(path.join(d, 'Quests/notes.md'), '\ntheirs Q\n');
    });
    const r = await pull();
    expect(r.conflictCopies.map((c) => c.split('/')[0]).sort()).toEqual(['Characters', 'Quests']);
    expect(md(r.conflictCopies.find((c) => c.startsWith('Quests'))!)).toContain('theirs Q');
  });

  it('comments from both writers are combined', async () => {
    const f = '.gitscribe/comments/doc1.json';
    fs.mkdirSync(path.join(root, '.gitscribe/comments'), { recursive: true });
    fs.writeFileSync(path.join(root, f), JSON.stringify([{ id: 'a', replies: [] }]));
    await commitAll(root, author);
    sh(other, 'pull', '-q', 'origin', 'main');
    fs.writeFileSync(path.join(root, f), JSON.stringify([{ id: 'a', replies: [{ id: 'r1' }] }]));
    await commitAll(root, author);
    await teammate((d) => fs.writeFileSync(path.join(d, f), JSON.stringify([{ id: 'a', replies: [] }, { id: 'b', replies: [] }])));
    await pull();
    const merged = JSON.parse(md(f));
    expect(merged.map((c: { id: string }) => c.id)).toEqual(['a', 'b']);
    expect(merged[0].replies).toHaveLength(1);
    expect(JSON.parse(mergeComments('[{"id":"x","resolved":false}]', '[{"id":"x","resolved":true}]'))[0].resolved).toBe(true);
  });

  it('text typed during the sync (not yet committed) is never overwritten', async () => {
    await teammate((d) => {
      fs.appendFileSync(path.join(d, 'Characters/mira.md'), '\nTeammate edit.\n');
      fs.writeFileSync(path.join(d, 'Quests/new.md'), '---\nid: n\ntype: text\ntitle: New\n---\n\nhi\n');
    });
    // We have no new commits, but the file on disk changed after the last commit.
    const d = await readDoc(root, 'Characters/mira.md');
    await saveDoc(root, { ...d, body: 'Typed during sync.' });
    const r = await pull();
    expect(md('Characters/mira.md')).toContain('Typed during sync.');
    expect(r.conflictCopies.some((c) => md(c).includes('Teammate edit.'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'Quests/new.md'))).toBe(true);
  });

  it('fast-forwards cleanly when we have nothing new', async () => {
    await teammate((d) => fs.appendFileSync(path.join(d, 'Characters/mira.md'), '\nOnly theirs.\n'));
    const r = await pull();
    expect(r.conflictCopies).toEqual([]);
    expect(md('Characters/mira.md')).toContain('Only theirs.');
    expect(sh(root, 'rev-parse', 'main').trim()).toBe(sh(root, 'rev-parse', 'origin/main').trim());
    expect(sh(root, 'status', '--porcelain').trim()).toBe('');
  });

  it('teammate trashes a doc we did not touch: it goes away', async () => {
    await trashNode(root, 'Quests/notes.md');
    await commitAll(root, author);
    await teammate((d) => fs.rmSync(path.join(d, 'Characters/notes.md')));
    await pull();
    expect(fs.existsSync(path.join(root, 'Characters/notes.md'))).toBe(false);
    expect(sh(root, 'status', '--porcelain').trim()).toBe('');
  });
});
