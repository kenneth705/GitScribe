// Git, hidden behind writer-friendly verbs: save history, take snapshot, sync.
// Uses isomorphic-git so no system git install is needed on any OS.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import git from 'isomorphic-git';
import http from 'isomorphic-git/http/node';
import YAML from 'yaml';
import { parseDoc, serializeDoc, newId } from './doc';
import type { HistoryEntry, SyncResult, SyncState } from './types';

export type Author = { name: string; email: string };
export const BRANCH = 'main';
export const SNAPSHOT_PREFIX = 'Snapshot: ';

const auth = (token?: string) => (token ? () => ({ username: 'x-access-token', password: token }) : undefined);

export async function isRepo(dir: string) {
  // HEAD, not just the folder: a bare `.git/config` (e.g. from addRemote) isn't a usable repo.
  return fs.existsSync(path.join(dir, '.git', 'HEAD'));
}

export async function ensureRepo(dir: string) {
  if (!(await isRepo(dir))) await git.init({ fs, dir, defaultBranch: BRANCH });
}

export async function setRemote(dir: string, url: string) {
  await ensureRepo(dir);
  if (!url) {
    await git.deleteRemote({ fs, dir, remote: 'origin' }).catch(() => {});
    return;
  }
  await git.addRemote({ fs, dir, remote: 'origin', url, force: true });
}

export async function getRemote(dir: string): Promise<string | undefined> {
  const remotes = await git.listRemotes({ fs, dir });
  return remotes.find((r) => r.remote === 'origin')?.url;
}

/** Stage everything that changed. Returns the list of changed paths. */
export async function stageAll(dir: string): Promise<string[]> {
  const matrix = await git.statusMatrix({ fs, dir });
  const changed: string[] = [];
  for (const [filepath, head, work, stage] of matrix) {
    if (head === 1 && work === 1 && stage === 1) continue;
    if (filepath.endsWith('.tmp') && head === 0) continue; // a save in progress
    if (work === 0) {
      if (head === 1 || stage !== 0) await git.remove({ fs, dir, filepath });
    } else if (work !== stage || head !== work) {
      await git.add({ fs, dir, filepath });
    }
    changed.push(filepath);
  }
  return changed;
}

export async function hasChanges(dir: string): Promise<boolean> {
  const matrix = await git.statusMatrix({ fs, dir });
  return matrix.some(([, h, w, s]) => !(h === 1 && w === 1 && s === 1));
}

function titleOf(dir: string, filepath: string): string {
  try {
    const { meta } = parseDoc(fs.readFileSync(path.join(dir, filepath), 'utf8'), path.basename(filepath, '.md'));
    return meta.title;
  } catch {
    return path.basename(filepath, path.extname(filepath));
  }
}

/** A readable commit message like "Edited Mira, Quest: Lost Lantern (+2 more)". */
export function describeChanges(dir: string, changed: string[]): string {
  const docs = changed.filter((f) => f.endsWith('.md') && !f.endsWith('_folder.md'));
  const images = changed.filter((f) => f.startsWith('assets/') && !f.endsWith('.gitkeep'));
  const parts: string[] = [];
  const names = docs.map((f) => (fs.existsSync(path.join(dir, f)) ? titleOf(dir, f) : `${path.basename(f, '.md')} (removed)`));
  if (names.length) parts.push(`Edited ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` (+${names.length - 3} more)` : ''}`);
  if (images.length) parts.push(`${images.length} image${images.length > 1 ? 's' : ''}`);
  if (!parts.length) parts.push('Organised binder');
  return parts.join(' · ');
}

/** Commit every change. Returns the new commit id, or null if there was nothing to commit. */
export async function commitAll(dir: string, author: Author, message?: string): Promise<string | null> {
  await ensureRepo(dir);
  const changed = await stageAll(dir);
  if (!changed.length && !message?.startsWith(SNAPSHOT_PREFIX)) return null;
  return git.commit({ fs, dir, author, message: message ?? describeChanges(dir, changed) });
}

/** A named save point. Commits even when nothing changed so the name is recorded. */
export async function snapshot(dir: string, author: Author, docRel: string, name: string): Promise<string> {
  await ensureRepo(dir);
  await stageAll(dir);
  const title = fs.existsSync(path.join(dir, docRel)) ? titleOf(dir, docRel) : docRel;
  return git.commit({ fs, dir, author, message: `${SNAPSHOT_PREFIX}${name || 'Untitled'} — ${title}\n\nfile: ${docRel}` });
}

/** Versions of one document, newest first. */
export async function fileHistory(dir: string, filepath: string, depth = 200): Promise<HistoryEntry[]> {
  if (!(await isRepo(dir))) return [];
  try {
    const changed = await git.log({ fs, dir, filepath, depth, force: true });
    const changedOids = new Set(changed.map((c) => c.oid));
    // Snapshots taken with no edit to this file don't touch it, so `changed` misses them.
    // Look for them among recent commits, keeping commit order; older file changes
    // (beyond that window) are appended so long projects never lose their history.
    const recent = await git.log({ fs, dir, depth: Math.max(depth, 1000) });
    const recentOids = new Set(recent.map((c) => c.oid));
    const picked = [];
    for (const c of recent) {
      if (!changedOids.has(c.oid)) {
        if (!c.commit.message.startsWith(SNAPSHOT_PREFIX) || !c.commit.message.split('\n').includes(`file: ${filepath}`)) continue;
        if (await readFileAt(dir, c.oid, filepath) === null) continue;
      }
      picked.push(c);
    }
    for (const c of changed) if (!recentOids.has(c.oid)) picked.push(c);
    const history = [];
    for (const c of picked) {
      history.push({
        oid: c.oid,
        message: c.commit.message.split('\n')[0],
        author: c.commit.author.name,
        timestamp: c.commit.author.timestamp * 1000,
        snapshot: c.commit.message.startsWith(SNAPSHOT_PREFIX),
      });
      if (history.length === depth) break;
    }
    return history;
  } catch {
    return [];
  }
}

export async function readFileAt(dir: string, oid: string, filepath: string): Promise<string | null> {
  try {
    const { blob } = await git.readBlob({ fs, dir, oid, filepath });
    return new TextDecoder().decode(blob);
  } catch {
    return null;
  }
}

async function aheadCount(dir: string): Promise<number> {
  const local = await git.resolveRef({ fs, dir, ref: BRANCH }).catch(() => null);
  if (!local) return 0;
  const remote = await git.resolveRef({ fs, dir, ref: `refs/remotes/origin/${BRANCH}` }).catch(() => null);
  const commits = await git.log({ fs, dir, ref: BRANCH, depth: 500 });
  if (!remote) return commits.length;
  const idx = commits.findIndex((c) => c.oid === remote);
  return idx === -1 ? commits.length : idx;
}

export async function syncState(dir: string): Promise<SyncState> {
  if (!(await isRepo(dir))) return { state: 'no-remote' };
  if (!(await getRemote(dir))) return { state: 'no-remote' };
  if (await hasChanges(dir)) return { state: 'dirty' };
  const ahead = await aheadCount(dir);
  return ahead > 0 ? { state: 'ahead', commits: ahead } : { state: 'synced' };
}

function conflictCopyPath(dir: string, filepath: string): string {
  const date = new Date().toISOString().slice(0, 10);
  const ext = path.posix.extname(filepath);
  const stem = filepath.slice(0, filepath.length - ext.length);
  let candidate = `${stem} (from teammate ${date})${ext}`;
  for (let i = 2; fs.existsSync(path.join(dir, candidate)); i++) candidate = `${stem} (from teammate ${date} ${i})${ext}`;
  return candidate;
}

/**
 * Sync with GitHub: save local work, fetch, merge, push.
 * When both sides edited the same document we keep the writer's version in place and write the
 * teammate's version next to it as a separate document, so nothing is ever lost and no
 * conflict markers ever appear.
 */
export async function sync(dir: string, author: Author, token?: string): Promise<SyncResult> {
  const result: SyncResult = { ok: false, message: '', pulled: 0, pushed: false, conflictCopies: [] };
  const url = await getRemote(dir);
  if (!url) return { ...result, message: 'This project is not connected to GitHub yet.' };

  await commitAll(dir, author);
  const onAuth = auth(token);

  try {
    await git.fetch({ fs, http, dir, remote: 'origin', ref: BRANCH, singleBranch: true, onAuth });
  } catch (e) {
    const msg = String((e as Error).message || e);
    // An empty remote has no main branch yet; that's fine, we'll just push.
    if (!/could not find|not found|NotFoundError|empty/i.test(msg) || /401|403|auth/i.test(msg)) {
      return { ...result, message: friendlyError(e) };
    }
  }

  try {
    const merged = await mergeFetched(dir, author);
    result.pulled = merged.pulled;
    result.conflictCopies = merged.conflictCopies;
  } catch (e) {
    return { ...result, message: friendlyError(e) };
  }

  try {
    const res = await git.push({ fs, http, dir, remote: 'origin', ref: BRANCH, onAuth });
    result.pushed = res.ok;
    if (!res.ok) return { ...result, message: friendlyError(res.error ?? 'Push failed') };
  } catch (e) {
    return { ...result, message: friendlyError(e) };
  }

  result.ok = true;
  result.message = result.conflictCopies.length
    ? `Synced. ${result.conflictCopies.length} ${result.conflictCopies.length === 1 ? 'document was' : 'documents were'} edited by both of you; the teammate's version was saved alongside yours.`
    : result.pulled
      ? `Synced. Got ${result.pulled} ${result.pulled === 1 ? 'update' : 'updates'} from your team.`
      : 'Synced. Everything is backed up.';
  return result;
}

/** Binder order files: keep our order, then append anything only the teammate added. */
export function mergeFolderOrder(ours: string, theirs: string): string {
  const split = (t: string) => {
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(t);
    if (!m) return { data: {} as Record<string, unknown>, body: t };
    try {
      return { data: (YAML.parse(m[1]) ?? {}) as Record<string, unknown>, body: t.slice(m[0].length) };
    } catch {
      return { data: {} as Record<string, unknown>, body: t.slice(m[0].length) };
    }
  };
  const a = split(ours);
  const b = split(theirs);
  const oa = Array.isArray(a.data.order) ? (a.data.order as string[]) : [];
  const ob = Array.isArray(b.data.order) ? (b.data.order as string[]) : [];
  const merged = { ...b.data, ...a.data, order: [...oa, ...ob.filter((n) => !oa.includes(n))] };
  return `---\n${YAML.stringify(merged, { lineWidth: 0 }).trimEnd()}\n---\n${a.body}`;
}

/**
 * Merge the already-fetched origin/main into main, file by file, so nothing is ever lost:
 * - a file only one side changed takes that side (including deletions);
 * - a file both sides changed keeps ours, and theirs is saved next to it as
 *   "Title (from teammate DATE).ext" (binary-safe: images are copied byte for byte);
 * - edited on one side but deleted/renamed on the other: the edited version is kept;
 * - binder order (_folder.md) and comments (.gitscribe/comments) are combined;
 * - a file the writer changed on disk after the last commit (e.g. typing during a sync) is
 *   never overwritten; the incoming version becomes a teammate copy instead.
 * Exported separately so tests can drive it after a plain-git fetch.
 */
export async function mergeFetched(dir: string, author: Author): Promise<{ pulled: number; conflictCopies: string[] }> {
  const conflictCopies: string[] = [];
  const oursOid = await git.resolveRef({ fs, dir, ref: BRANCH }).catch(() => null);
  const theirsOid = await git.resolveRef({ fs, dir, ref: `refs/remotes/origin/${BRANCH}` }).catch(() => null);
  if (!oursOid || !theirsOid || oursOid === theirsOid) return { pulled: 0, conflictCopies };
  const [baseOid] = await git.findMergeBase({ fs, dir, oids: [oursOid, theirsOid] });
  if (baseOid === theirsOid) return { pulled: 0, conflictCopies }; // we're simply ahead

  const trees = await treeOids(dir, baseOid ?? null, oursOid, theirsOid);
  const blob = async (oid: string) => Buffer.from((await git.readBlob({ fs, dir, oid })).blob);
  const sha = (b: Buffer) => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
  // What's on disk right now (git blob id), or null if the file is gone.
  const diskOid = (p: string) => {
    try {
      return sha(fs.readFileSync(path.join(dir, p)));
    } catch {
      return null;
    }
  };
  const write = (p: string, data: Buffer | string) => {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), data);
  };
  const changed: string[] = []; // paths to stage
  const removed: string[] = [];
  const copyTheirs = async (p: string, theirs: string) => {
    const copy = conflictCopyPath(dir, p);
    let data: Buffer | string = await blob(theirs);
    if (p.endsWith('.md') && !p.endsWith('_folder.md')) {
      const parsed = parseDoc(data.toString('utf8'), path.basename(p, '.md'));
      parsed.meta.id = newId();
      parsed.meta.title = `${parsed.meta.title} (teammate's version)`;
      parsed.meta.needs_attention = true;
      data = serializeDoc(parsed.meta, parsed.body);
    }
    write(copy, data);
    changed.push(copy);
    conflictCopies.push(copy);
  };

  for (const [p, { base, ours, theirs }] of trees) {
    if (ours === theirs || theirs === base) continue; // nothing new from the teammate
    const onDisk = diskOid(p);
    const editedLocally = (onDisk ?? undefined) !== ours; // changed since our last commit (e.g. during sync)
    if (ours === base && !editedLocally) {
      // Only the teammate changed it: take theirs (or delete).
      if (theirs) {
        write(p, await blob(theirs));
        changed.push(p);
      } else if (onDisk) {
        fs.rmSync(path.join(dir, p), { force: true });
        removed.push(p);
      }
      continue;
    }
    // Both sides touched it.
    if (!theirs) continue; // teammate deleted, we edited: keep ours
    const mine = onDisk ? fs.readFileSync(path.join(dir, p)) : null;
    if (!mine) {
      // We deleted/renamed it, teammate edited it: keep their edit as a separate copy.
      await copyTheirs(p, theirs);
      continue;
    }
    const theirsBuf = await blob(theirs);
    if (p.endsWith('_folder.md')) {
      write(p, mergeFolderOrder(mine.toString('utf8'), theirsBuf.toString('utf8')));
      changed.push(p);
    } else if (p.startsWith('.gitscribe/comments/') && p.endsWith('.json')) {
      write(p, mergeComments(mine.toString('utf8'), theirsBuf.toString('utf8')));
      changed.push(p);
    } else if (p === 'gitscribe.json') {
      // Keep our settings, but don't lose the teammate's saved searches.
      write(p, mergeSettings(mine.toString('utf8'), theirsBuf.toString('utf8')));
      changed.push(p);
    } else if (!mine.equals(theirsBuf)) {
      await copyTheirs(p, theirs);
    }
  }

  // Record the merge. Paths the writer edited during the sync are not staged here; the next
  // auto-commit picks them up.
  for (const p of changed) await git.add({ fs, dir, filepath: p });
  for (const p of removed) await git.remove({ fs, dir, filepath: p });
  if (baseOid === oursOid && !conflictCopies.length) {
    // Fast-forward: our branch had nothing new.
    await git.writeRef({ fs, dir, ref: `refs/heads/${BRANCH}`, value: theirsOid, force: true });
  } else {
    await git.commit({
      fs,
      dir,
      author,
      message: conflictCopies.length ? `Sync: merged teammate changes (kept both versions of ${conflictCopies.length} ${conflictCopies.length === 1 ? 'file' : 'files'})` : 'Sync: merged teammate changes',
      parent: [oursOid, theirsOid],
    });
  }
  const log = await git.log({ fs, dir, ref: theirsOid, depth: 500 });
  const idx = baseOid ? log.findIndex((c) => c.oid === baseOid) : -1;
  return { pulled: idx === -1 ? log.length : idx, conflictCopies };
}

/** path → blob id in base / ours / theirs (undefined = not present). */
async function treeOids(dir: string, base: string | null, ours: string, theirs: string) {
  const out = new Map<string, { base?: string; ours?: string; theirs?: string }>();
  const refs = [base, ours, theirs];
  await git.walk({
    fs,
    dir,
    trees: refs.map((r) => (r ? git.TREE({ ref: r }) : git.TREE({ ref: ours }))),
    map: async (filepath, entries) => {
      if (filepath === '.') return true;
      const kinds = await Promise.all(entries.map((e) => (e ? e.type() : Promise.resolve(undefined))));
      if (kinds.some((k) => k === 'tree')) return true; // descend
      const oids = await Promise.all(entries.map((e, i) => (e && kinds[i] === 'blob' ? e.oid() : Promise.resolve(undefined))));
      out.set(filepath, { base: base ? oids[0] : undefined, ours: oids[1], theirs: oids[2] });
      return true;
    },
  });
  return out;
}

/** Comment threads from both sides, joined by comment id (replies combined too). */
export function mergeComments(ours: string, theirs: string): string {
  type C = { id: string; replies?: { id: string }[]; resolved?: boolean };
  const parse = (s: string): C[] => {
    try {
      const v = JSON.parse(s);
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  const a = parse(ours);
  const b = parse(theirs);
  const byId = new Map(a.map((c) => [c.id, { ...c }]));
  for (const c of b) {
    const mine = byId.get(c.id);
    if (!mine) byId.set(c.id, c);
    else {
      const ids = new Set((mine.replies ?? []).map((r) => r.id));
      mine.replies = [...(mine.replies ?? []), ...(c.replies ?? []).filter((r) => !ids.has(r.id))];
      mine.resolved = !!(mine.resolved || c.resolved);
    }
  }
  return JSON.stringify([...byId.values()], null, 2) + '\n';
}

function mergeSettings(ours: string, theirs: string): string {
  try {
    const a = JSON.parse(ours);
    const b = JSON.parse(theirs);
    const seen = new Set((a.collections ?? []).map((c: { name: string; query: string }) => c.name + '\u0000' + c.query));
    a.collections = [...(a.collections ?? []), ...(b.collections ?? []).filter((c: { name: string; query: string }) => !seen.has(c.name + '\u0000' + c.query))];
    return JSON.stringify(a, null, 2) + '\n';
  } catch {
    return ours;
  }
}

export function friendlyError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  const nested = error instanceof AggregateError ? error.errors.map((e: unknown) => e instanceof Error ? `${e.message} ${(e as NodeJS.ErrnoException).code ?? ''}` : String(e)).join(' ') : '';
  if (/401|403|auth|credential/i.test(msg)) return 'GitHub rejected the sign-in. Check your access token in Settings.';
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|EAI_AGAIN|network|getaddrinfo/i.test(`${msg} ${nested}`)) return "Can't reach GitHub. You're probably offline; your work is saved locally.";
  if (/404|not found/i.test(msg)) return "GitHub couldn't find that repository. Check the address in Settings.";
  return `Sync problem: ${msg}`;
}

export async function cloneRepo(url: string, dir: string, token?: string) {
  await git.clone({ fs, http, dir, url, ref: BRANCH, singleBranch: true, onAuth: auth(token) }).catch(async (e) => {
    // Brand-new empty repo: initialise locally and point at it.
    if (/could not find|not found|empty/i.test(String(e?.message)) && !/401|403/.test(String(e?.message))) {
      fs.mkdirSync(dir, { recursive: true });
      await git.init({ fs, dir, defaultBranch: BRANCH });
      await setRemote(dir, url);
      return;
    }
    throw new Error(friendlyError(e));
  });
}
