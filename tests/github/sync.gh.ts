// Real GitHub sync test. Opt-in: needs an EMPTY throwaway repo and a token with push access.
//   GITSCRIBE_TEST_REPO=https://github.com/<owner>/<repo>.git GITSCRIBE_TEST_TOKEN=... npm run test:github
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createProject, createDoc, readDoc, saveDoc, listDocs } from '../../core/project';
import { commitAll, setRemote, sync, cloneRepo, syncState } from '../../core/git';

const url = process.env.GITSCRIBE_TEST_REPO;
const token = process.env.GITSCRIBE_TEST_TOKEN;
const alice = { name: 'Alice Writer', email: 'alice@example.com' };
const bob = { name: 'Bob Writer', email: 'bob@example.com' };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gs-gh-'));

const tree = (root: string) =>
  listDocs(root).then(async (ps) => Object.fromEntries(await Promise.all(ps.sort().map(async (p) => [p, (await readDoc(root, p)).body]))));

describe.skipIf(!url || !token)('GitHub sync (real remote)', () => {
  const a = path.join(tmp(), 'alice');
  const b = path.join(tmp(), 'bob');

  it('pushes a new project to an empty repo', async () => {
    await createProject(a, 'Sync Test');
    await commitAll(a, alice, 'Created project');
    await setRemote(a, url!);
    const res = await sync(a, alice, token);
    expect(res.message).toMatch(/Synced/);
    expect(res.ok).toBe(true);
    expect(res.pushed).toBe(true);
    expect((await syncState(a)).state).toBe('synced');
  });

  it('a second writer can download it', async () => {
    await cloneRepo(url!, b, token);
    expect(fs.existsSync(path.join(b, 'gitscribe.json'))).toBe(true);
    expect(await tree(b)).toEqual(await tree(a));
  });

  it('both edit the same doc; nothing is lost and both end up identical', async () => {
    const welcome = 'Manuscript/start-here.md';
    const da = await readDoc(a, welcome);
    await saveDoc(a, { ...da, body: 'Alice rewrote the opening.' });
    await createDoc(a, 'Characters', 'character', 'Mira');

    const db = await readDoc(b, welcome);
    await saveDoc(b, { ...db, body: 'Bob rewrote the opening differently.' });
    await createDoc(b, 'Quests', 'quest', 'Lost Lantern');

    const ra = await sync(a, alice, token);
    expect(ra.ok).toBe(true);

    const rb = await sync(b, bob, token);
    expect(rb.ok).toBe(true);
    expect(rb.pulled).toBeGreaterThan(0);
    expect(rb.conflictCopies).toHaveLength(1);
    expect((await readDoc(b, welcome)).body).toContain('Bob rewrote');
    expect((await readDoc(b, rb.conflictCopies[0])).body).toContain('Alice rewrote');
    expect(fs.existsSync(path.join(b, 'Characters', 'mira.md'))).toBe(true);

    const ra2 = await sync(a, alice, token);
    expect(ra2.ok).toBe(true);
    expect(ra2.pulled).toBeGreaterThan(0);
    expect(await tree(a)).toEqual(await tree(b));
    expect((await syncState(a)).state).toBe('synced');
    expect((await syncState(b)).state).toBe('synced');
  });

  it('a bad token gives a friendly message', async () => {
    const res = await sync(a, alice, 'ghp_definitely_not_valid');
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/GitHub rejected the sign-in|couldn't find/i);
  });

  it('an unreachable host gives an offline message', async () => {
    const c = path.join(tmp(), 'carol');
    await createProject(c, 'Offline');
    await setRemote(c, 'https://nonexistent.invalid/x/y.git');
    const res = await sync(c, alice, token);
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/offline/i);
  });
});
