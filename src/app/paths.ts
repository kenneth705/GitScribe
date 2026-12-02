import { unescapeWikiLinks } from '../../core/links';
// Browser-side path helpers for image links (no Node `path` in the renderer).

export function dirname(p: string) {
  const i = p.lastIndexOf('/');
  return i === -1 ? '' : p.slice(0, i);
}

export function normalize(p: string) {
  const out: string[] = [];
  for (const part of p.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

export function relative(fromDir: string, to: string) {
  const a = fromDir ? fromDir.split('/') : [];
  const b = to.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}

const PROJECT_URL = 'project://p/';
const isExternal = (src: string) => /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//');

/** Relative image path inside a doc → project:// URL the app can display. */
export function toDisplaySrc(docPath: string, src: string) {
  if (isExternal(src)) return src;
  const projectRel = normalize(`${dirname(docPath)}/${decodeURI(src)}`);
  return PROJECT_URL + projectRel.split('/').map(encodeURIComponent).join('/');
}

/** project:// URL → path relative to the doc, as stored in Markdown. */
export function fromDisplaySrc(docPath: string, src: string) {
  if (!src.startsWith(PROJECT_URL)) return src;
  const projectRel = decodeURIComponent(src.slice(PROJECT_URL.length));
  return encodeURI(relative(dirname(docPath), projectRel));
}

export function assetUrl(projectRel: string) {
  return PROJECT_URL + projectRel.split('/').map(encodeURIComponent).join('/');
}

const IMG_MD = /(!\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g;

export function markdownToDisplay(docPath: string, md: string) {
  return md.replace(IMG_MD, (_m, a, src, b) => a + toDisplaySrc(docPath, src) + b);
}

export function markdownFromDisplay(docPath: string, md: string) {
  return unescapeWikiLinks(md.replace(IMG_MD, (_m, a, src, b) => a + fromDisplaySrc(docPath, src) + b));
}
