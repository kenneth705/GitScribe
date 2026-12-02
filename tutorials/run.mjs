#!/usr/bin/env node
// Run a TypeScript entry (e.g. tutorials/demo/seed.ts) without a build step:
//   node tutorials/run.mjs tutorials/demo/seed.ts /some/dir
// Bundles it with esbuild into tutorials/.cache/<name>.mjs (npm packages stay external),
// then runs that file with the remaining arguments.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const [entry, ...args] = process.argv.slice(2);
if (!entry) {
  console.error('Usage: node tutorials/run.mjs <entry.ts> [args…]');
  process.exit(2);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const outfile = path.join(here, '.cache', `${path.basename(entry).replace(/\.[cm]?tsx?$/, '')}.mjs`);
await build({
  entryPoints: [path.resolve(entry)],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  target: 'node20',
  sourcemap: 'inline',
  logLevel: 'warning',
});
const r = spawnSync(process.execPath, ['--enable-source-maps', outfile, ...args], { stdio: 'inherit' });
process.exit(r.status ?? 1);
