// Records one lesson: launches the real GitScribe Electron app against a fresh copy of the
// demo project, plays each segment's actions while its narration would be playing, and
// captures the window at 2x via the CDP screencast. Writes:
//   out/<id>/footage.mp4   (2880x1620, 30 fps, silent)
//   out/<id>/timeline.json (segment starts, cursor path, clicks, callouts, zooms, chapters)
// The cursor, click ripples, callouts and zooms are NOT burned in: HyperFrames draws them
// from timeline.json (see build-hf.mjs).
import { _electron as electron } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { REPO, TUT, CACHE, OUT } from './paths.mjs';

export const VIEW = { width: 1280, height: 720, scale: 2 };
const AUTHOR = { name: 'Alex Morgan', email: 'alex@lanternfall.example' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

/** A seeded demo project, built once and copied for each recording. */
function demoTemplate() {
  const dir = path.join(CACHE, 'demo-template', 'Lanternfall');
  const stamp = path.join(CACHE, 'demo-template', '.stamp');
  const seed = path.join(TUT, 'demo', 'seed.ts');
  const seedM = fs.statSync(seed).mtimeMs;
  if (fs.existsSync(stamp) && +fs.readFileSync(stamp, 'utf8') === seedM) return dir;
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const r = spawnSync('node', [path.join(TUT, 'run.mjs'), seed, dir], { cwd: REPO, stdio: 'inherit' });
  if (r.status !== 0) throw new Error('demo seed failed');
  fs.writeFileSync(stamp, String(seedM));
  return dir;
}

export class Recorder {
  constructor(page, ctx) {
    this.page = page;
    Object.assign(this, ctx); // root, base, exportDir, remoteDir, app
    this.t0 = null; // wall-clock seconds of video t=0
    this.cursor = [];
    this.events = [];
    this.pos = { x: VIEW.width * 0.62, y: VIEW.height * 0.55 };
    this.seg = null;
  }
  now() { return Date.now() / 1000 - (this.t0 ?? Date.now() / 1000); }
  log(ev) { if (this.t0 != null) this.events.push({ t: +this.now().toFixed(3), ...ev }); }
  logCursor() { if (this.t0 != null) this.cursor.push([+this.now().toFixed(3), Math.round(this.pos.x * 10) / 10, Math.round(this.pos.y * 10) / 10]); }

  loc(target) { return typeof target === 'string' ? this.page.locator(target).first() : target; }
  async box(target) {
    const l = this.loc(target);
    await l.waitFor({ state: 'visible', timeout: 15000 });
    await l.scrollIntoViewIfNeeded().catch(() => {});
    const b = await l.boundingBox();
    if (!b) throw new Error('No box for ' + target);
    return b;
  }

  /** Smooth, slightly curved cursor move (also moves the real mouse, so hovers happen). */
  async move(target, { duration, offset } = {}) {
    let x, y;
    if (target && typeof target === 'object' && typeof target.x === 'number' && typeof target.y === 'number') { ({ x, y } = target); }
    else {
      const b = await this.box(target);
      x = b.x + (offset?.x ?? b.width / 2); y = b.y + (offset?.y ?? b.height / 2);
    }
    const from = { ...this.pos };
    const dist = Math.hypot(x - from.x, y - from.y);
    const dur = duration ?? Math.min(0.9, 0.28 + dist / 1800);
    const steps = Math.max(6, Math.round(dur * 50));
    const bend = Math.min(60, dist * 0.08);
    const nx = -(y - from.y) / (dist || 1), ny = (x - from.x) / (dist || 1);
    for (let i = 1; i <= steps; i++) {
      const s = i / steps;
      const e = s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2; // easeInOutCubic
      const arc = Math.sin(Math.PI * e) * bend;
      this.pos = { x: from.x + (x - from.x) * e + nx * arc, y: from.y + (y - from.y) * e + ny * arc };
      await this.page.mouse.move(this.pos.x, this.pos.y);
      this.logCursor();
      await sleep((dur * 1000) / steps);
    }
    this.pos = { x, y };
    this.logCursor();
    return { x, y };
  }

  async click(target, { button = 'left', count = 1, modifiers = [], offset, pause = 120 } = {}) {
    if (target) await this.move(target, { offset });
    await sleep(pause);
    for (const m of modifiers) await this.page.keyboard.down(m);
    this.log({ type: 'click', x: this.pos.x, y: this.pos.y, button, count });
    await this.page.mouse.click(this.pos.x, this.pos.y, { button, clickCount: count });
    for (const m of modifiers) await this.page.keyboard.up(m);
    await sleep(180);
  }
  dblclick(target, o = {}) { return this.click(target, { ...o, count: 2 }); }
  rightClick(target, o = {}) { return this.click(target, { ...o, button: 'right' }); }
  async hover(target, ms = 400) { await this.move(target); await sleep(ms); }

  /** Drag with real mouse events (HTML5 DnD works in Chromium via Playwright's mouse). */
  async drag(from, to, { toOffset } = {}) {
    await this.move(from);
    await sleep(150);
    this.log({ type: 'press', x: this.pos.x, y: this.pos.y });
    await this.page.mouse.down();
    await this.move({ x: this.pos.x + 12, y: this.pos.y + 6 }, { duration: 0.15 });
    await this.move(to, { duration: 0.8, offset: toOffset });
    await sleep(200);
    await this.page.mouse.up();
    this.log({ type: 'release', x: this.pos.x, y: this.pos.y });
    await sleep(250);
  }

  async type(text, { delay = 38 } = {}) {
    this.log({ type: 'typing', chars: text.length, dur: +(text.length * delay / 1000).toFixed(2) });
    for (const ch of text) {
      if (ch === '\n') await this.page.keyboard.press('Enter');
      else await this.page.keyboard.type(ch);
      await sleep(delay * (0.6 + ((ch.charCodeAt(0) * 7) % 10) / 12));
    }
  }
  async press(keys) { this.log({ type: 'key', keys }); await this.page.keyboard.press(keys); await sleep(200); }
  /** Show a keyboard-shortcut badge on screen while pressing it. */
  async shortcut(keys, label) { this.log({ type: 'shortcut', keys, label: label ?? keys }); await sleep(250); await this.page.keyboard.press(keys); await sleep(350); }

  /** Draw a callout ring (with optional label) around an element, for `hold` seconds. */
  async highlight(target, label, { hold = 2.4, pad = 6, wait = true } = {}) {
    const b = await this.box(target);
    this.log({ type: 'callout', rect: [b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2], label: label ?? null, dur: hold });
    if (wait) await sleep(hold * 1000);
  }
  /** Camera punch-in on an element/rect (scale ~1.4-2). zoomOut() returns to full frame. */
  async zoom(target, { scale = 1.6 } = {}) {
    const b = Array.isArray(target) ? { x: target[0], y: target[1], width: target[2], height: target[3] } : await this.box(target);
    this.log({ type: 'zoom', cx: b.x + b.width / 2, cy: b.y + b.height / 2, scale });
    await sleep(700);
  }
  async zoomOut() { this.log({ type: 'zoom', cx: VIEW.width / 2, cy: VIEW.height / 2, scale: 1 }); await sleep(700); }
  /** On-screen caption chip that is not narration (e.g. "Tip: …"). */
  note(text, hold = 3) { this.log({ type: 'note', text, dur: hold }); }

  async wait(ms) { await sleep(ms); }
  waitFor(sel, o) { return this.page.waitForSelector(sel, { timeout: 15000, ...o }); }
  /** Wait until the narrator says `word` (nth match from the last matched word). */
  async atWord(word, { offset = 0 } = {}) {
    if (!this.seg) return;
    const want = norm(word).split(' ').filter(Boolean)[0];
    const ws = this.seg.words;
    for (let i = this.seg.wi; i < ws.length; i++) {
      if (norm(ws[i].text).startsWith(want)) {
        this.seg.wi = i + 1;
        const target = this.seg.start + ws[i].start + offset;
        const d = target - this.now();
        if (d > 0) await sleep(d * 1000);
        return;
      }
    }
    console.warn(`  ! atWord("${word}") not found in segment ${this.seg.index}`);
  }
  /** Run app store actions directly (escape hatch). */
  store(fn, arg) { return this.page.evaluate(([f, a]) => new Function('s', 'a', `return (${f})(s, a)`)((globalThis).__gitscribe.getState(), a), [fn.toString(), arg]); }
  /** Native open/save dialogs can't be driven: make the next ones return `paths` (array of
   *  absolute paths) or a save path (string). Call before the click that opens the dialog. */
  async stubDialog(result) {
    await this.app.evaluate(({ dialog }, res) => {
      const r = Array.isArray(res) ? { canceled: false, filePaths: res } : { canceled: false, filePath: res };
      dialog.showOpenDialog = async () => r;
      dialog.showSaveDialog = async () => r;
    }, result);
  }
  /** Simulate dropping a file from Finder onto an element (synthetic DragEvent with a File).
   *  The cursor first travels to the drop point so it reads as a drag-in from off screen. */
  async dropFile(target, filePath, { mime } = {}) {
    const b = await this.box(target);
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    this.pos = { x: VIEW.width + 20, y: y };
    this.logCursor();
    this.log({ type: 'ghost', file: filePath, dur: 1.05 });
    await this.move({ x, y }, { duration: 0.9 });
    const name = path.basename(filePath);
    const type = mime ?? ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(name).toLowerCase()] || 'application/octet-stream');
    const b64 = fs.readFileSync(filePath).toString('base64');
    await this.loc(target).evaluate((el, [data, name, type, x, y]) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], name, { type }));
      for (const t of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(t, { dataTransfer: dt, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    }, [b64, name, type, x, y]);
    this.log({ type: 'click', x, y, button: 'left', count: 1 });
    await sleep(500);
  }
  /** Called while a native confirm()/alert() blocks the page: log it so HyperFrames draws it,
   *  and move the (drawn) cursor to its OK button and click. The footage holds still meanwhile. */
  async fakeDialog(message, kind) {
    const t = this.now();
    const dur = 2.3;
    this.log({ type: 'dialog', message, kind, dur });
    const ok = { x: VIEW.width / 2 + 130, y: VIEW.height / 2 + 55 };
    await sleep(500);
    const from = { ...this.pos };
    for (let i = 1; i <= 30; i++) {
      const s = i / 30, e = s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2;
      this.pos = { x: from.x + (ok.x - from.x) * e, y: from.y + (ok.y - from.y) * e };
      this.logCursor();
      await sleep(22);
    }
    await sleep(Math.max(0, (t + 1.75 - this.now()) * 1000));
    this.log({ type: 'click', x: ok.x, y: ok.y, button: 'left', count: 1 });
    await sleep(Math.max(0, (t + dur - 0.15 - this.now()) * 1000));
  }
  /** Paste an image file into the focused editor. */
  async pasteFile(filePath) {
    const name = path.basename(filePath);
    const type = name.endsWith('.png') ? 'image/png' : 'image/jpeg';
    const b64 = fs.readFileSync(filePath).toString('base64');
    this.log({ type: 'shortcut', keys: 'Meta+v', label: 'Paste' });
    await this.page.evaluate(([data, name, type]) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], name, { type }));
      (document.activeElement || document.querySelector('.ProseMirror')).dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, [b64, name, type]);
    await sleep(600);
  }
  /** Put the TipTap caret at the end of the open doc (Meta+End doesn't on mac Electron). */
  async editorEnd() {
    await this.page.evaluate(() => (globalThis).__gitscribe.getState().activeEditor.editor.commands.focus('end'));
    await this.page.waitForFunction(() => document.activeElement?.classList.contains('ProseMirror'));
  }
  /** Open a doc or folder without clicking (for `before`, or off-camera jumps). */
  async open(rel, kind = 'doc') { await this.page.evaluate(([r, k]) => (globalThis).__gitscribe.getState().select(r, k), [rel, kind]); await sleep(500); }
  file(rel) { return path.join(this.root, rel); }
  git(args, cwd = this.root) { return execFileSync('git', args, { cwd }).toString(); }
}

export const DEMO_BASE = '/Users/Shared/GitScribe Demo';
const LOCK = DEMO_BASE + '.lock';
async function acquireDemoBase(id) {
  for (let warned = false; ; ) {
    try { fs.mkdirSync(LOCK); fs.writeFileSync(path.join(LOCK, 'pid'), `${process.pid} ${id}`); break; }
    catch {
      const [pid, who] = (() => { try { return fs.readFileSync(path.join(LOCK, 'pid'), 'utf8').split(' '); } catch { return []; } })();
      let alive = false; try { if (pid) { process.kill(+pid, 0); alive = true; } } catch {}
      if (pid && !alive) { fs.rmSync(LOCK, { recursive: true, force: true }); continue; }
      if (!warned) { console.log(`  waiting for ${who ?? 'another recording'} to finish with ${DEMO_BASE}…`); warned = true; }
      await sleep(3000);
    }
  }
  fs.rmSync(DEMO_BASE, { recursive: true, force: true });
  fs.mkdirSync(DEMO_BASE, { recursive: true });
  return DEMO_BASE;
}
function holdsDemoBase() {
  try { return fs.readFileSync(path.join(LOCK, 'pid'), 'utf8').startsWith(`${process.pid} `); } catch { return false; }
}
function releaseDemoBase() {
  try { if (fs.readFileSync(path.join(LOCK, 'pid'), 'utf8').startsWith(`${process.pid} `)) fs.rmSync(LOCK, { recursive: true, force: true }); } catch {}
}

export async function recordLesson(lesson, voice, { keepFrames = false, fast = false } = {}) {
  const outDir = path.join(OUT, lesson.id);
  fs.mkdirSync(outDir, { recursive: true });
  // A tidy, fixed location (it shows up in toasts, the Compile dialog and Recent projects).
  // One recording at a time owns it; others wait on the lock.
  const base = await acquireDemoBase(lesson.id);
  const setup = { project: 'demo', ...lesson.setup };
  const root = path.join(base, 'Lanternfall');
  if (setup.project === 'demo') execFileSync('cp', ['-R', demoTemplate(), root]);
  const userData = path.join(base, 'userdata');
  const exportDir = path.join(base, 'Exports');
  fs.mkdirSync(userData); fs.mkdirSync(exportDir);
  const config = { author: AUTHOR, recent: setup.project === 'demo' ? [root] : [], ...(setup.project === 'demo' && setup.openProject !== false ? { lastProject: root } : {}) };
  fs.writeFileSync(path.join(userData, 'gitscribe-config.json'), JSON.stringify(config));
  const ctx = { root, base, exportDir, userData };
  if (lesson.prepare) await lesson.prepare(ctx);

  // Remove this run's temp dir even if the recording fails.
  // Only ever delete the folder while we still hold the lock (another run may own it next).
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return; cleaned = true;
    process.removeListener('exit', cleanup);
    if (holdsDemoBase()) fs.rmSync(base, { recursive: true, force: true });
    releaseDemoBase();
  };
  process.once('exit', cleanup);
  const app = await electron.launch({
    args: ['--force-device-scale-factor=2', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '.'],
    cwd: REPO,
    env: { ...process.env, GITSCRIBE_USER_DATA: userData, GITSCRIBE_EXPORT_DIR: exportDir, ...(lesson.env || {}) },
  });
  const page = await app.firstWindow();
  let rec = null;
  page.on('dialog', async (d) => {
    try { if (rec && rec.t0 != null) await rec.fakeDialog(d.message(), d.type()); } catch {}
    d.accept().catch(() => {});
  });
  page.on('pageerror', (e) => console.warn('  ! page error:', e.message));
  // The BrowserWindow defaults to 1440x900; size the window itself, not only the viewport,
  // or the screencast sometimes captures the app in the top-left of a larger frame.
  await app.evaluate(({ BrowserWindow }, v) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(v.width, v.height); w.center(); }, VIEW);
  await page.setViewportSize({ width: VIEW.width, height: VIEW.height });
  await page.waitForLoadState('domcontentloaded');
  if (setup.project === 'demo' && setup.openProject !== false) {
    await page.waitForSelector('.binder .node', { timeout: 20000 });
    await sleep(1500); // the app selects its own start document ~1 s after load; let it, so before() wins
  }
  else await page.waitForTimeout(1200);
  const r = new Recorder(page, { ...ctx, app });
  rec = r;
  if (setup.theme === 'light') await page.evaluate(() => (globalThis).__gitscribe?.getState?.().setTheme?.('light')).catch(() => {});
  if (lesson.before) await lesson.before(r);
  await page.mouse.move(r.pos.x, r.pos.y);
  await sleep(600);

  // ---- capture
  const framesDir = path.join(base, 'frames');
  fs.mkdirSync(framesDir);
  const frames = [];
  const cdp = await page.context().newCDPSession(page);
  let writing = Promise.resolve();
  cdp.on('Page.screencastFrame', (f) => {
    const t = Date.now() / 1000; // arrival time, same clock as event logs
    const file = path.join(framesDir, `f${String(frames.length).padStart(6, '0')}.jpg`);
    frames.push({ t, file });
    const buf = Buffer.from(f.data, 'base64');
    writing = writing.then(() => fs.promises.writeFile(file, buf));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
  // Force a first frame so t=0 has a picture.
  await page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01;z-index:99999'; document.body.appendChild(d); requestAnimationFrame(() => requestAnimationFrame(() => d.remove())); });
  while (!frames.length) await sleep(10);
  await writing;
  const dims = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', frames[0].file]).toString().trim();
  if (dims !== `${VIEW.width * VIEW.scale},${VIEW.height * VIEW.scale}`) throw new Error(`Captured frames are ${dims}, expected ${VIEW.width * VIEW.scale}x${VIEW.height * VIEW.scale}: window not sized`);
  r.t0 = frames[0].t;
  r.logCursor();
  await sleep(1000); // pre-roll under the title-card dissolve

  const segments = [];
  for (let i = 0; i < lesson.segments.length; i++) {
    const seg = lesson.segments[i];
    const v = voice[i];
    const start = r.now();
    r.seg = fast ? null : { index: i, start, words: v.words, wi: 0 };
    if (seg.chapter) r.log({ type: 'chapter', title: seg.chapter, dur: 3.2 });
    process.stdout.write(`  [${lesson.id}] seg ${i + 1}/${lesson.segments.length} ${seg.chapter ? '«' + seg.chapter + '» ' : ''}\n`);
    try { if (seg.do) await seg.do(r); }
    catch (e) { console.error(`  ✗ segment ${i + 1} failed:`, e.message); throw e; }
    const minEnd = fast ? start : start + v.duration + (seg.pad ?? 0.8);
    const d = minEnd - r.now();
    if (d > 0) await sleep(d * 1000);
    segments.push({ index: i, start: +start.toFixed(3), end: +r.now().toFixed(3), voiceStart: +(start + (seg.voiceDelay ?? 0)).toFixed(3), chapter: seg.chapter ?? null });
  }
  await sleep(800);
  const end = r.now();
  await cdp.send('Page.stopScreencast').catch(() => {});
  await writing;
  if (lesson.after) await lesson.after(r).catch(() => {});
  await app.close().catch(() => {});

  // ---- encode
  const list = [];
  for (let i = 0; i < frames.length; i++) {
    const dur = (i + 1 < frames.length ? frames[i + 1].t : r.t0 + end) - frames[i].t;
    list.push(`file '${frames[i].file}'`, `duration ${Math.max(0.001, dur).toFixed(4)}`);
  }
  list.push(`file '${frames[frames.length - 1].file}'`);
  const listFile = path.join(base, 'frames.txt');
  fs.writeFileSync(listFile, list.join('\n'));
  const footage = path.join(outDir, 'footage.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
    '-vf', `fps=30,scale=${VIEW.width * VIEW.scale}:${VIEW.height * VIEW.scale}:flags=lanczos,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-tune', 'stillimage', '-movflags', '+faststart', '-t', end.toFixed(3), footage]);
  if (!keepFrames) fs.rmSync(framesDir, { recursive: true, force: true });

  const timeline = { id: lesson.id, view: VIEW, duration: +end.toFixed(3), segments, cursor: r.cursor, events: r.events,
    voice: voice.map((v) => ({ file: v.file, duration: v.duration })) };
  fs.writeFileSync(path.join(outDir, 'timeline.json'), JSON.stringify(timeline));
  cleanup();
  return timeline;
}
