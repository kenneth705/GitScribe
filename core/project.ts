// Reading and writing a GitScribe project on disk. Pure Node (fs/promises + path),
// no Electron, so it can be unit-tested directly.
import fs from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import { parseDoc, serializeDoc, slugify, newId } from './doc';
import { DEFAULT_FOLDERS, DEFAULT_LABELS, DEFAULT_STATUSES, docType } from './doctypes';
import type { BinderNode, Doc, DocMeta, ProjectSettings } from './types';

export const SETTINGS_FILE = 'gitscribe.json';
export const FOLDER_META = '_folder.md';
export const TRASH_DIR = '.gitscribe/trash';
const IGNORED = new Set(['.git', '.gitscribe', 'node_modules', 'assets', '.DS_Store']);
export const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif', '.bmp']);

/** Normalise any relative path to forward slashes and refuse paths that escape the project. */
export function safeRel(root: string, rel: string): string {
  if (typeof rel !== 'string') throw new Error('No document or folder path was given.');
  const clean = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  const abs = path.resolve(root, clean);
  const rootAbs = path.resolve(root);
  if (abs !== rootAbs && !abs.startsWith(rootAbs + path.sep)) throw new Error(`Path escapes project: ${rel}`);
  return clean;
}

export function abs(root: string, rel: string): string {
  return path.join(root, safeRel(root, rel));
}

const toPosix = (p: string) => p.split(path.sep).join('/');

async function exists(p: string) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function isProject(root: string) {
  return exists(path.join(root, SETTINGS_FILE));
}

export async function readSettings(root: string): Promise<ProjectSettings> {
  const raw = JSON.parse(await fs.readFile(path.join(root, SETTINGS_FILE), 'utf8'));
  return {
    name: raw.name ?? path.basename(root),
    version: 1,
    statuses: raw.statuses ?? DEFAULT_STATUSES,
    labels: raw.labels ?? DEFAULT_LABELS,
    author: raw.author,
    remote: raw.remote,
    collections: raw.collections ?? [],
    targets: raw.targets ?? {},
  };
}

export async function writeSettings(root: string, s: ProjectSettings) {
  await fs.writeFile(path.join(root, SETTINGS_FILE), JSON.stringify(s, null, 2) + '\n');
}

/** Create the skeleton of a new project in an empty (or new) folder. */
export async function createProject(root: string, name: string): Promise<ProjectSettings> {
  await fs.mkdir(root, { recursive: true });
  const settings: ProjectSettings = { name, version: 1, statuses: DEFAULT_STATUSES, labels: DEFAULT_LABELS };
  await writeSettings(root, settings);
  for (const f of DEFAULT_FOLDERS) await fs.mkdir(path.join(root, f), { recursive: true });
  await fs.mkdir(path.join(root, 'assets'), { recursive: true });
  await fs.writeFile(path.join(root, 'assets', '.gitkeep'), '');
  await writeFolderMeta(root, '', { order: DEFAULT_FOLDERS });
  await fs.writeFile(
    path.join(root, '.gitignore'),
    '.DS_Store\nThumbs.db\n.gitscribe/cache/\n*.tmp\n',
  );
  await fs.writeFile(
    path.join(root, 'README.md'),
    `# ${name}\n\nGame writing project managed with GitScribe. Every document is a Markdown file;\nimages live in \`assets/\`. You can read and edit these files with any text editor.\n`,
  );
  const welcome = await createDoc(root, 'Manuscript', 'text', 'Start here');
  await saveDoc(root, {
    ...welcome,
    body: 'Welcome to your project. Use **+ New** in the binder to add characters, quests, dialogue and more.\n\nImages can be dragged or pasted straight into any document.',
  });
  return settings;
}

type FolderMeta = { title?: string; order?: string[]; [k: string]: unknown };

async function readFolderMeta(root: string, rel: string): Promise<FolderMeta> {
  const p = path.join(abs(root, rel), FOLDER_META);
  if (!(await exists(p))) return {};
  return splitRaw(await fs.readFile(p, 'utf8')).data as FolderMeta;
}

/** Raw front matter split for folder files (no id/type/title defaults). */
function splitRaw(text: string): { data: Record<string, unknown>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { data: {}, body: text };
  let data: Record<string, unknown> = {};
  try {
    const parsed = YAML.parse(m[1]);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed;
  } catch {
    /* treat as empty */
  }
  return { data, body: text.slice(m[0].length).replace(/^\r?\n/, '') };
}

async function writeFolderMeta(root: string, rel: string, patch: FolderMeta) {
  const p = path.join(abs(root, rel), FOLDER_META);
  const { data, body } = (await exists(p)) ? splitRaw(await fs.readFile(p, 'utf8')) : { data: {}, body: '' };
  const merged: Record<string, unknown> = { ...data, ...patch };
  if (!merged.title || merged.title === path.basename(rel)) delete merged.title;
  const yaml = YAML.stringify(merged, { lineWidth: 0 }).trimEnd();
  // atomicWrite renames over the path, so a symlink planted in a cloned repo is replaced, not followed.
  await atomicWrite(p, `---\n${yaml}\n---\n${body.trim() ? '\n' + body.trimEnd() + '\n' : ''}`);
}

function sortByOrder(names: string[], order: string[] | undefined): string[] {
  const idx = new Map((order ?? []).map((n, i) => [n, i]));
  return [...names].sort((a, b) => {
    const ia = idx.get(a);
    const ib = idx.get(b);
    if (ia != null && ib != null) return ia - ib;
    if (ia != null) return -1;
    if (ib != null) return 1;
    return a.localeCompare(b, undefined, { numeric: true });
  });
}

/** Build the binder tree from the folder structure. */
export async function readBinder(root: string, rel = ''): Promise<BinderNode> {
  const dir = abs(root, rel);
  const fmeta = await readFolderMeta(root, rel);
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const names = entries
    .filter((e) => !e.name.startsWith('.') && !IGNORED.has(e.name))
    .filter((e) => e.isDirectory() || (e.name.endsWith('.md') && e.name !== FOLDER_META && !(rel === '' && e.name === 'README.md')))
    .map((e) => e.name);
  const children: BinderNode[] = [];
  for (const name of sortByOrder(names, fmeta.order)) {
    const childRel = rel ? `${rel}/${name}` : name;
    const ent = entries.find((e) => e.name === name)!;
    if (ent.isDirectory()) {
      children.push(await readBinder(root, childRel));
    } else {
      const text = await fs.readFile(path.join(dir, name), 'utf8');
      const { meta } = parseDoc(text, name.replace(/\.md$/, ''));
      children.push({
        kind: 'doc',
        path: childRel,
        name,
        title: meta.title,
        type: meta.type,
        status: meta.status as string | undefined,
        label: meta.label as string | undefined,
        synopsis: meta.synopsis as string | undefined,
      });
    }
  }
  return {
    kind: 'folder',
    path: rel,
    name: path.basename(rel) || '',
    title: (fmeta.title as string) || path.basename(rel) || 'Project',
    type: 'folder',
    children,
  };
}

export async function readDoc(root: string, rel: string): Promise<Doc> {
  const text = await fs.readFile(abs(root, rel), 'utf8');
  const parsed = parseDoc(text, path.basename(rel, '.md'));
  return { path: safeRel(root, rel), ...parsed };
}

export async function saveDoc(root: string, doc: Doc): Promise<void> {
  const p = abs(root, doc.path);
  const text = serializeDoc(doc.meta, doc.body);
  // Skip the write when nothing changed so git and file watchers stay quiet.
  if ((await exists(p)) && (await fs.readFile(p, 'utf8')) === text) return;
  await atomicWrite(p, text);
}

/** Write via a uniquely named temp file + rename, so a crash or overlapping save never leaves a half-written file. */
export async function atomicWrite(p: string, data: string) {
  const tmp = `${p}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    await fs.writeFile(tmp, data);
    await fs.rename(tmp, p);
  } catch (e) {
    await fs.rm(tmp, { force: true });
    throw e;
  }
}

async function uniqueName(dir: string, stem: string, ext: string): Promise<string> {
  let name = `${stem}${ext}`;
  for (let i = 2; await exists(path.join(dir, name)); i++) name = `${stem}-${i}${ext}`;
  return name;
}

/** Create a document of a given type inside `folderRel`, appended to the folder's order. */
export async function createDoc(root: string, folderRel: string, typeId: string, title: string, extra: Partial<DocMeta> = {}): Promise<Doc> {
  const t = docType(typeId);
  const dir = abs(root, folderRel);
  await fs.mkdir(dir, { recursive: true });
  const name = await uniqueName(dir, slugify(title), '.md');
  const rel = toPosix(path.join(safeRel(root, folderRel), name));
  const meta: DocMeta = { id: newId(), type: t.id, title, status: 'Draft', ...extra };
  for (const f of t.fields) if (meta[f.key] === undefined) meta[f.key] = f.kind === 'list' || f.kind === 'links' ? [] : '';
  const doc: Doc = { path: rel, meta, body: t.body };
  await fs.writeFile(abs(root, rel), serializeDoc(meta, t.body));
  await appendToOrder(root, folderRel, name);
  return doc;
}

export async function createFolder(root: string, parentRel: string, title: string): Promise<string> {
  const parent = abs(root, parentRel);
  const name = await uniqueName(parent, title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'New Folder', '');
  await fs.mkdir(path.join(parent, name), { recursive: true });
  await writeFolderMeta(root, parentRel ? `${parentRel}/${name}` : name, { order: [] });
  await appendToOrder(root, parentRel, name);
  return parentRel ? `${parentRel}/${name}` : name;
}

async function appendToOrder(root: string, folderRel: string, name: string) {
  const fm = await readFolderMeta(root, folderRel);
  const order = (fm.order ?? []).filter((n) => n !== name);
  order.push(name);
  await writeFolderMeta(root, folderRel, { order });
}

async function removeFromOrder(root: string, folderRel: string, name: string) {
  const fm = await readFolderMeta(root, folderRel);
  if (!fm.order) return;
  await writeFolderMeta(root, folderRel, { order: fm.order.filter((n) => n !== name) });
}

/**
 * Move a doc or folder to `targetFolder`, inserted before `beforeName` (or at the end).
 * Returns the new relative path.
 */
export async function moveNode(root: string, rel: string, targetFolder: string, beforeName?: string | null): Promise<string> {
  rel = safeRel(root, rel);
  targetFolder = safeRel(root, targetFolder);
  const name = path.posix.basename(rel);
  const fromFolder = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
  if (targetFolder === rel || targetFolder.startsWith(rel + '/')) throw new Error('Cannot move a folder into itself');
  let newName = name;
  if (fromFolder !== targetFolder) {
    const ext = name.endsWith('.md') ? '.md' : '';
    newName = await uniqueName(abs(root, targetFolder), name.slice(0, name.length - ext.length), ext);
    await fs.rename(abs(root, rel), path.join(abs(root, targetFolder), newName));
    await removeFromOrder(root, fromFolder, name);
  }
  const fm = await readFolderMeta(root, targetFolder);
  // Make sure every existing sibling is in the order list so the insert position is meaningful.
  const entries = await fs.readdir(abs(root, targetFolder), { withFileTypes: true });
  const siblings = entries
    .filter((e) => !e.name.startsWith('.') && !IGNORED.has(e.name) && e.name !== FOLDER_META)
    .filter((e) => e.isDirectory() || e.name.endsWith('.md'))
    .filter((e) => !(targetFolder === '' && e.name === 'README.md'))
    .map((e) => e.name);
  const order = sortByOrder(siblings, fm.order).filter((n) => n !== newName);
  const at = beforeName ? order.indexOf(beforeName) : -1;
  if (at >= 0) order.splice(at, 0, newName);
  else order.push(newName);
  await writeFolderMeta(root, targetFolder, { order });
  return targetFolder ? `${targetFolder}/${newName}` : newName;
}

/** Rename the title of a doc (or folder) and its file name to match. Returns the new path. */
export async function renameNode(root: string, rel: string, title: string): Promise<string> {
  rel = safeRel(root, rel);
  const folder = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
  const oldName = path.posix.basename(rel);
  const stat = await fs.stat(abs(root, rel));
  let newName: string;
  if (stat.isDirectory()) {
    const desired = title.replace(/[\\/:*?"<>|]/g, '-').trim() || oldName;
    newName = desired === oldName ? oldName : await uniqueName(abs(root, folder), desired, '');
  } else {
    const doc = await readDoc(root, rel);
    doc.meta.title = title;
    await saveDoc(root, doc);
    const stem = slugify(title);
    newName = `${stem}.md` === oldName ? oldName : await uniqueName(abs(root, folder), stem, '.md');
  }
  if (newName === oldName) return rel;
  await fs.rename(abs(root, rel), path.join(abs(root, folder), newName));
  const fm = await readFolderMeta(root, folder);
  if (fm.order) await writeFolderMeta(root, folder, { order: fm.order.map((n) => (n === oldName ? newName : n)) });
  return folder ? `${folder}/${newName}` : newName;
}

/** Move a node into the project trash (recoverable, still committed). */
export async function trashNode(root: string, rel: string): Promise<string> {
  rel = safeRel(root, rel);
  const folder = path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel);
  const name = path.posix.basename(rel);
  const trash = path.join(root, TRASH_DIR);
  await fs.mkdir(trash, { recursive: true });
  const ext = name.endsWith('.md') ? '.md' : '';
  const target = await uniqueName(trash, name.slice(0, name.length - ext.length), ext);
  await fs.rename(abs(root, rel), path.join(trash, target));
  await removeFromOrder(root, folder, name);
  return `${TRASH_DIR}/${target}`;
}

/** List every Markdown doc in the project (excluding folder meta and trash). */
export async function listDocs(root: string, rel = ''): Promise<string[]> {
  const out: string[] = [];
  const entries = await fs.readdir(abs(root, rel), { withFileTypes: true });
  for (const e of entries) {
    if (e.name.startsWith('.') || IGNORED.has(e.name)) continue;
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listDocs(root, childRel)));
    else if (e.name.endsWith('.md') && e.name !== FOLDER_META && !(rel === '' && e.name === 'README.md')) out.push(childRel);
  }
  return out;
}
