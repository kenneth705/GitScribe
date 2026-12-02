// Launch the packaged macOS app with a throwaway settings folder and check the welcome screen renders.
import { _electron as electron } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-ud-'));
const app = await electron.launch({ executablePath: process.argv[2], env: { ...process.env, GITSCRIBE_USER_DATA: ud } });
const page = await app.firstWindow();
await page.waitForSelector('.welcome-card', { timeout: 20000 });
console.log('welcome rendered:', await page.locator('.welcome-hero h1').innerText());
await app.close();
