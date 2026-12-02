import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseDoc, serializeDoc, slugify, countWords } from '../core/doc';
import { createProject, readBinder, createDoc, readDoc, saveDoc, moveNode, renameNode, trashNode, createFolder, listDocs } from '../core/project';
import { importImage, resolveFromDoc } from '../core/images';
import { mergeFolderOrder, commitAll, mergeFetched, fileHistory, snapshot, readFileAt, friendlyError } from '../core/git';

const author = { name: 'Test Writer', email: 'writer@example.com' };
let root: string;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gitscribe-'));
const sh = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, stdio: 'pipe' }).toString();

beforeEach(async () => {
  root = path.join(tmp(), 'proj');
  await createProject(root, 'Test Game');
});

describe('doc format', () => {
  it('round-trips front matter and body', () => {
    const text = serializeDoc({ id: 'a1', type: 'character', title: 'Mira', tags: ['ally'], role: 'Scout' }, '## Voice\n\nDry.');
    const { meta, body } = parseDoc(text);
    expect(meta).toMatchObject({ id: 'a1', type: 'character', title: 'Mira', tags: ['ally'], role: 'Scout' });
    expect(body.trim()).toBe('## Voice\n\nDry.');
  });
  it('survives a file with no front matter', () => {
    const { meta, body } = parseDoc('Just text', 'fallback');
    expect(meta.title).toBe('fallback');
    expect(meta.id).toBeTruthy();
    expect(body).toBe('Just text');
  });
  it('slugifies and counts words', () => {
    expect(slugify("Mira's Lantern: Act II!")).toBe('miras-lantern-act-ii');
    expect(countWords('Hello **brave** world ![img](a.png)')).toBe(3);
  });
});

describe('project & binder', () => {
  it('creates the default structure', async () => {
    const tree = await readBinder(root);
    expect(tree.children!.map((c) => c.name).slice(0, 4)).toEqual(['Concept', 'Narrative', 'Manuscript', 'Characters']);
    const ms = tree.children!.find((c) => c.name === 'Manuscript')!;
    expect(ms.children![0].title).toBe('Start here');
    await createDoc(root, 'Characters', 'character', 'Mira');
    const again = await readBinder(root);
    expect(again.children!.map((c) => c.title)).toEqual(again.children!.map((c) => c.name));
    expect(fs.readFileSync(path.join(root, 'Characters', '_folder.md'), 'utf8')).not.toContain('title:');
  });
  it('creates typed docs with template fields', async () => {
    const d = await createDoc(root, 'Characters', 'character', 'Mira Vale');
    expect(d.path).toBe('Characters/mira-vale.md');
    const back = await readDoc(root, d.path);
    expect(back.meta.type).toBe('character');
    expect(back.body).toContain('## Voice');
  });
  it('orders, moves, renames and trashes', async () => {
    const a = await createDoc(root, 'Quests', 'quest', 'Alpha');
    const b = await createDoc(root, 'Quests', 'quest', 'Beta');
    await moveNode(root, b.path, 'Quests', 'alpha.md');
    let q = (await readBinder(root)).children!.find((c) => c.name === 'Quests')!;
    expect(q.children!.map((c) => c.title)).toEqual(['Beta', 'Alpha']);

    const sub = await createFolder(root, 'Quests', 'Act 1');
    const moved = await moveNode(root, a.path, sub);
    expect(moved).toBe('Quests/Act 1/alpha.md');

    const renamed = await renameNode(root, moved, 'The Lost Lantern');
    expect(renamed).toBe('Quests/Act 1/the-lost-lantern.md');
    expect((await readDoc(root, renamed)).meta.title).toBe('The Lost Lantern');

    await trashNode(root, renamed);
    expect(await listDocs(root)).not.toContain(renamed);
  });
  it('refuses paths outside the project', async () => {
    await expect(readDoc(root, '../../etc/passwd')).rejects.toThrow(/escapes/);
  });
});

describe('images', () => {
  it('copies into assets, links relative to the doc and de-duplicates', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const one = await importImage(root, 'Characters/mira.md', bytes, 'Mira Portrait.PNG');
    expect(one.assetPath).toBe('assets/mira-portrait.png');
    expect(one.link).toBe('../assets/mira-portrait.png');
    expect(resolveFromDoc('Characters/mira.md', one.link)).toBe('assets/mira-portrait.png');
    const two = await importImage(root, 'README.md', bytes, 'other.png');
    expect(two.reused).toBe(true);
    expect(two.assetPath).toBe(one.assetPath);
  });
});

describe('git', () => {
  it('merges binder order lists from both sides', () => {
    const out = mergeFolderOrder('---\norder:\n  - a.md\n  - b.md\n---\n', '---\norder:\n  - b.md\n  - c.md\n---\n');
    expect(out).toContain('- a.md\n  - b.md\n  - c.md');
  });

  it('auto-commits with readable messages and records snapshots', async () => {
    expect(await commitAll(root, author)).toBeTruthy();
    expect(await commitAll(root, author)).toBeNull();
    const d = await createDoc(root, 'Characters', 'character', 'Mira');
    const first = await commitAll(root, author);
    expect(first).toBeTruthy();
    expect(sh(root, 'log', '-1', '--format=%s')).toContain('Edited Mira');
    await saveDoc(root, { ...d, body: 'New body' });
    await snapshot(root, author, d.path, 'Before rewrite');
    const hist = await fileHistory(root, d.path);
    expect(hist[0].snapshot).toBe(true);
    expect(await readFileAt(root, hist[0].oid, d.path)).toContain('New body');
  });

  it('shows unchanged document snapshots only in that document history', async () => {
    const mira = await createDoc(root, 'Characters', 'character', 'Mira');
    const other = await createDoc(root, 'Characters', 'character', 'Other');
    await commitAll(root, author);
    const oid = await snapshot(root, author, mira.path, 'Before revision');
    expect((await fileHistory(root, mira.path)).filter((entry) => entry.oid === oid)).toEqual([
      expect.objectContaining({ oid, snapshot: true, message: 'Snapshot: Before revision — Mira' }),
    ]);
    expect((await fileHistory(root, other.path)).some((entry) => entry.oid === oid)).toBe(false);
    expect(await readFileAt(root, oid, mira.path)).toBeTruthy();
  });

  it('classifies nested dual-stack connection failures as offline', () => {
    const error = new AggregateError([
      Object.assign(new Error('connect failed'), { code: 'ECONNREFUSED' }),
      Object.assign(new Error('host unreachable'), { code: 'EHOSTUNREACH' }),
    ]);
    expect(friendlyError(error)).toMatch(/offline/i);
  });

  it('keeps both versions when two writers edit the same doc', async () => {
    const d = await createDoc(root, 'Characters', 'character', 'Mira');
    await commitAll(root, author);
    // "Remote" = a second clone made with system git.
    const other = path.join(tmp(), 'other');
    sh(path.dirname(other), 'clone', '-q', root, other);
    sh(other, 'config', 'user.email', 't@e.com');
    sh(other, 'config', 'user.name', 'Teammate');
    fs.writeFileSync(path.join(other, d.path), fs.readFileSync(path.join(other, d.path), 'utf8').replace('## Overview', '## Overview\n\nTeammate wrote this.'));
    fs.writeFileSync(path.join(other, 'Characters', 'new-from-teammate.md'), '---\nid: zz\ntype: text\ntitle: Theirs\n---\n\nHi\n');
    sh(other, 'add', '-A');
    sh(other, 'commit', '-qm', 'teammate edit');

    await saveDoc(root, { ...(await readDoc(root, d.path)), body: 'Writer rewrote everything.' });
    await commitAll(root, author);

    sh(root, 'remote', 'add', 'origin', other);
    sh(root, 'fetch', '-q', 'origin', 'main');
    const res = await mergeFetched(root, author);
    expect(res.pulled).toBeGreaterThan(0);
    expect(res.conflictCopies).toHaveLength(1);
    expect((await readDoc(root, d.path)).body).toContain('Writer rewrote everything.');
    const copy = await readDoc(root, res.conflictCopies[0]);
    expect(copy.body).toContain('Teammate wrote this.');
    expect(copy.meta.title).toContain("teammate's version");
    expect(fs.existsSync(path.join(root, 'Characters', 'new-from-teammate.md'))).toBe(true);
    expect(sh(root, 'status', '--porcelain').trim()).toBe('');
  });
});
