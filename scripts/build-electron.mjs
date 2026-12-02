// Bundle the Electron main + preload scripts (TypeScript) into dist-electron/*.cjs.
import { build, context } from 'esbuild';
import { pathToFileURL } from 'node:url';

const watch = process.argv.includes('--watch');
const common = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  sourcemap: true,
  logLevel: 'warning',
};
const entries = [
  { entryPoints: ['electron/main.ts'], outfile: 'dist-electron/main.cjs' },
  { entryPoints: ['electron/preload.ts'], outfile: 'dist-electron/preload.cjs' },
];

export async function buildElectron() {
  for (const e of entries) await build({ ...common, ...e });
}

if (watch) {
  for (const e of entries) await (await context({ ...common, ...e })).watch();
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // pathToFileURL, not `file://${argv[1]}`: that never matched on Windows (D:\...) or for paths
  // with spaces, so the build silently wrote nothing and packaging failed.
  await buildElectron();
  console.log('electron bundles written to dist-electron/');
}
