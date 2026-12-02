import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { slugify } from './doc';
import { abs, IMAGE_EXT } from './project';

export const ASSETS_DIR = 'assets';
/** Images above this size get a warning in the UI (plain git, no LFS). */
export const LARGE_IMAGE_BYTES = 5 * 1024 * 1024;

export type ImportedImage = {
  /** Path of the image relative to the project root, e.g. "assets/mira-portrait.png". */
  assetPath: string;
  /** Path to use inside the Markdown of `docRel`, e.g. "../assets/mira-portrait.png". */
  link: string;
  bytes: number;
  large: boolean;
  reused: boolean;
};

const sha = (b: Uint8Array) => crypto.createHash('sha256').update(b).digest('hex');

export function linkFromDoc(docRel: string, assetPath: string): string {
  const docDir = path.posix.dirname(docRel);
  const rel = path.posix.relative(docDir === '.' ? '' : docDir, assetPath);
  return rel.split(' ').join('%20');
}

/** Resolve an image link found inside `docRel` to a project-relative path. */
export function resolveFromDoc(docRel: string, link: string): string {
  const docDir = path.posix.dirname(docRel);
  return path.posix.normalize(path.posix.join(docDir === '.' ? '' : docDir, decodeURI(link)));
}

/**
 * Copy image bytes into the project's assets folder. Identical images are stored once
 * (matched by content hash) so pasting the same picture twice doesn't bloat the repo.
 */
export async function importImage(root: string, docRel: string, data: Uint8Array, originalName: string): Promise<ImportedImage> {
  let ext = path.extname(originalName).toLowerCase();
  if (ext === '.jpeg') ext = '.jpg';
  if (!IMAGE_EXT.has(ext)) ext = '.png';
  const dir = abs(root, ASSETS_DIR);
  await fs.mkdir(dir, { recursive: true });

  const hash = sha(data);
  for (const name of await fs.readdir(dir)) {
    if (path.extname(name).toLowerCase() !== ext) continue;
    const p = path.join(dir, name);
    const st = await fs.stat(p);
    if (st.size !== data.byteLength) continue;
    if (sha(await fs.readFile(p)) === hash) {
      const assetPath = `${ASSETS_DIR}/${name}`;
      return { assetPath, link: linkFromDoc(docRel, assetPath), bytes: st.size, large: st.size > LARGE_IMAGE_BYTES, reused: true };
    }
  }

  const base = path.basename(originalName, path.extname(originalName));
  const stem = slugify(base === 'image' || !base ? `image-${new Date().toISOString().slice(0, 10)}` : base);
  let name = `${stem}${ext}`;
  for (let i = 2; await fs.access(path.join(dir, name)).then(() => true, () => false); i++) name = `${stem}-${i}${ext}`;
  await fs.writeFile(path.join(dir, name), data);
  const assetPath = `${ASSETS_DIR}/${name}`;
  return { assetPath, link: linkFromDoc(docRel, assetPath), bytes: data.byteLength, large: data.byteLength > LARGE_IMAGE_BYTES, reused: false };
}
