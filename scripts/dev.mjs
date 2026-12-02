// Dev mode: Astro dev server (hot reload for the UI) + Electron pointed at it.
// Restart the app (Ctrl+C, run again) after changing files in electron/ or core/.
import { dev } from 'astro';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { buildElectron } from './build-electron.mjs';

const require = createRequire(import.meta.url);
const electronBin = require('electron');

await buildElectron();
const server = await dev({ root: process.cwd(), logLevel: 'warn', server: { port: 4321 } });
const addr = server.address;
const url = `http://localhost:${addr.port}/`;
console.log(`UI dev server: ${url}`);

const child = spawn(electronBin, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, GITSCRIBE_DEV_URL: url },
});
child.on('exit', async (code) => {
  await server.stop();
  process.exit(code ?? 0);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill());
