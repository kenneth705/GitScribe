// POSIX path helpers that work the same in Node and the browser.
export function resolveFromDocPosix(docPath: string, link: string): string {
  const dir = docPath.includes('/') ? docPath.slice(0, docPath.lastIndexOf('/')) : '';
  let decoded = link;
  try {
    decoded = decodeURI(link);
  } catch {
    /* keep as-is */
  }
  const out: string[] = [];
  for (const part of `${dir}/${decoded}`.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}
