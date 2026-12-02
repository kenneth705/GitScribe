// Lesson 14: the Compile dialog and its six outputs. Compiled files land in r.exportDir
// (GITSCRIBE_EXPORT_DIR), and we show results by loading them into the app window itself
// (the capture is per window), then load the app again.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const STAIR = 'Manuscript/Act One/the-flooded-stair.md';
const fmt = (name) => `.formats .format:has(b:text-is("${name}"))`;
const pick = (folder) => `.folder-picks label.check:has-text("📁 ${folder}")`;
const primary = '.modal footer .btn.primary';

async function openCompile(r) {
  await r.click('.topbar button:has-text("Compile")');
  await r.waitFor('.modal.compile');
}
/** Show a compiled file in the app window (main-process loadURL, so the app's navigation guard
 *  isn't involved). `allowLinks` lifts the guard so links inside the page can be clicked. */
async function showFile(r, abs, { allowLinks = false } = {}) {
  await r.app.evaluate(({ BrowserWindow }, [url, allow]) => {
    const w = BrowserWindow.getAllWindows()[0];
    if (allow) w.webContents.removeAllListeners('will-navigate');
    return w.loadURL(url).catch(() => {});
  }, [pathToFileURL(abs).href, allowLinks]);
  await r.page.waitForLoadState('domcontentloaded');
  await r.wait(400);
}
async function backToApp(r) {
  await r.app.evaluate(({ BrowserWindow, shell }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.webContents.removeAllListeners('will-navigate');
    w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:\/\//.test(url)) void shell.openExternal(url); } });
    return w.loadURL('app://ui/');
  });
  await r.page.waitForSelector('.binder .node', { timeout: 20000 });
  await r.open(STAIR); // keep the same document open as before the detour
  await r.wait(300);
}
/** The file:// directory listing freezes the screencast, so draw our own plain listing of a
 *  compiled folder (real file names and sizes), with a table preview of the first CSV. */
function writeListing(r, dir) {
  const rows = [];
  const walk = (d, depth) => {
    for (const n of fs.readdirSync(d).sort()) {
      const f = path.join(d, n);
      const st = fs.statSync(f);
      rows.push(`<div class="row" style="padding-left:${16 + depth * 22}px" data-name="${n}">${st.isDirectory() ? '📁' : '📄'} <span>${n}${st.isDirectory() ? '/' : ''}</span>${st.isDirectory() ? '' : `<em>${(st.size / 1024).toFixed(1)} KB</em>`}</div>`);
      if (st.isDirectory()) walk(f, depth + 1);
    }
  };
  walk(dir, 0);
  const csvDir = path.join(dir, 'strings');
  const csvName = fs.existsSync(csvDir) ? fs.readdirSync(csvDir).find((n) => n.endsWith('.csv')) : null;
  let table = '';
  if (csvName) {
    const lines = fs.readFileSync(path.join(csvDir, csvName), 'utf8').trim().split(/\r?\n/).slice(0, 9);
    const cells = (l) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).slice(0, -1).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    table = `<h2 id="csv">strings/${csvName}</h2><table>${lines.map((l, i) => `<tr>${cells(l).slice(0, 4).map((c) => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table>`;
  }
  const html = `<!doctype html><meta charset="utf-8"><title>${path.basename(dir)}</title><style>
body{margin:0;background:#16171a;color:#e8e6e1;font:15px -apple-system,system-ui,sans-serif;padding:28px 40px}
h1{font-size:20px;margin:0 0 14px}h2{font-size:15px;margin:26px 0 10px;color:#c9a75a}
.row{padding:6px 16px;border-bottom:1px solid #2a2b30;display:flex;gap:8px;align-items:center}.row em{margin-left:auto;color:#8a8a8a;font-style:normal;font-size:13px}
table{border-collapse:collapse;font-size:13px;width:100%}td,th{border:1px solid #33343a;padding:5px 8px;text-align:left;max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}th{background:#24252a}
</style><h1>📁 ${path.basename(dir)}</h1>${rows.join('')}${table}`;
  const file = path.join(r.base, 'game-data-listing.html');
  fs.writeFileSync(file, html);
  return file;
}
const out = (r, re) => {
  const hit = fs.readdirSync(r.exportDir).filter((f) => re.test(f)).sort().pop();
  if (!hit) throw new Error('no export matching ' + re);
  return path.join(r.exportDir, hit);
};

export default {
  number: 14,
  title: 'Compile and export',
  summary: 'Turn your project into a PDF, Word file, lore wiki or game data.',
  before: async (r) => {
    await r.open(STAIR);
  },
  takeaways: [
    'Compile builds one output from the folders you tick; Ideas and Research are left out by default.',
    'PDF, Word, Web page and Markdown are book-style outputs with a title page, contents and optional synopses.',
    'Lore Wiki makes a browsable website of your world that opens from index.html with no server.',
    'Game data exports every dialogue as Yarn, Ink and JSON, and every string table as CSV and JSON.',
    'Compiling never changes your project; run it as often as you like.',
  ],
  shortcuts: [],
  related: ['11-dialogue', '12-string-tables', '13-review'],
  segments: [
    { chapter: 'The Compile dialog',
      say: 'Sooner or later your writing has to leave GitScribe: a script for the voice actors, a world bible for the art team, or data for the game itself. That is what Compile is for.',
      do: async (r) => {
        await r.atWord('compile');
        await r.highlight('.topbar button:has-text("Compile")', 'Compile', { hold: 1.6 });
      } },
    { say: 'Click Compile in the top bar. At the top, you choose a format. There are six.',
      do: async (r) => {
        await r.atWord('click');
        await openCompile(r);
        await r.atWord('format');
        await r.highlight('.formats', 'Formats', { hold: 2 });
      } },
    { say: 'Below that, you choose which top-level folders to include. Everything is ticked except Ideas and Research, since those are usually notes for yourself.',
      do: async (r) => {
        await r.atWord('folders');
        await r.move('.folder-picks >> nth=0');
        await r.atWord('ideas');
        await r.zoom(pick('Ideas'), { scale: 1.6 });
        await r.wait(1400);
        await r.zoomOut();
      } },
    { say: 'The number after each folder tells you how many documents it holds, so you can see how big the result will be.',
      do: async (r) => {
        await r.atWord('number');
        await r.zoom(pick('World'), { scale: 1.8 });
        await r.wait(1600);
        await r.zoomOut();
      } },
    { say: 'Compiling saves any pending edits and writes a new export. It never rewrites your documents, so try things freely.',
      do: async (r) => {
        await r.atWord('never');
        await r.hover(primary, 600);
      } },

    { chapter: 'PDF and Word',
      say: 'Say the voice director wants the Act One scenes. Untick everything except Manuscript.',
      do: async (r) => {
        await r.atWord('untick');
        for (const f of ['Concept', 'Narrative', 'Characters', 'World', 'Dialogue', 'Quests', 'Strings', 'Docs']) await r.click(`${pick(f)} input`, { pause: 40 });
      } },
    { say: 'The options add a title page and contents, show each scene\'s synopsis, and start each top folder on a new page.',
      do: async (r) => {
        await r.atWord('title');
        await r.hover('label.check:has-text("Title page and contents")', 200);
        await r.atWord('synopsis');
        await r.click('label.check:has-text("Show synopses") input');
        await r.atWord('new');
        await r.hover('label.check:has-text("New page for each top folder")', 200);
      } },
    { say: 'PDF is already selected, so press Compile PDF.',
      do: async (r) => {
        await r.atWord('compile');
        await r.click(primary);
        await r.waitFor('.compile-done', { timeout: 60000 });
      } },
    { say: 'Done. It tells you how many documents went in and where the file is. Open shows it in your PDF reader. Here is the book.',
      do: async (r) => {
        await r.atWord('documents');
        await r.highlight('.compile-done h3', null, { hold: 1.2, wait: false });
        await r.atWord('open');
        await r.hover('.compile-done button:has-text("Open")', 300);
        await r.atWord('book');
        await showFile(r, out(r, /\.pdf$/));
      } },
    { say: 'A title page and contents, then your folders become chapter headings, and each scene starts with its synopsis in italics. It is ready to print or send.',
      pad: 1.2,
      do: async (r) => {
        await r.move({ x: 640, y: 400 });
        await r.wait(1500);
        await r.page.mouse.wheel(0, 900);
        await r.wait(1200);
      } },
    { say: 'Back in the dialog, Word makes the same kind of book as an editable file, for producers who like tracked changes.',
      do: async (r) => {
        await backToApp(r);
        await openCompile(r);
        await r.atWord('word');
        await r.click(fmt('Word'));
      } },

    { chapter: 'Web page and Markdown',
      say: 'Markdown gives you one plain text file plus its images, handy if your studio keeps docs in a wiki or a code repository.',
      do: async (r) => {
        await r.atWord('markdown');
        await r.click(fmt('Markdown'));
      } },
    { say: 'Web page puts everything into a single HTML file, with the images built in, so it opens in any browser and survives being emailed. Let\'s compile the selected folders that way.',
      do: async (r) => {
        await r.atWord('web');
        await r.click(fmt('Web page'));
        await r.atWord('compile');
        await r.click(primary);
        await r.waitFor('.compile-done', { timeout: 60000 });
      } },
    { say: 'It is one long page with the images built in, like the mood board here. Below come the characters, the world, and the scenes, all in one file.',
      pad: 0.8,
      do: async (r) => {
        await showFile(r, out(r, /\.html$/));
        await r.move({ x: 640, y: 360 });
        await r.atWord('images');
        await r.page.evaluate(() => { const i = [...document.querySelectorAll('img')].find((x) => x.naturalWidth > 0); i?.scrollIntoView({ block: 'center' }); });
        await r.move({ x: 640, y: 380 });
        await r.atWord('characters');
        await r.page.evaluate(() => { const h = [...document.querySelectorAll('h1,h2')].find((e) => /^\s*characters/i.test(e.textContent)); h?.scrollIntoView({ behavior: 'smooth' }); });
        await r.wait(1200);
      } },

    { chapter: 'The Lore Wiki',
      say: 'The Lore Wiki is a favourite. It turns your characters, places and lore into a small website, with every link between documents working.',
      do: async (r) => {
        await backToApp(r);
        await openCompile(r);
        await r.atWord('lore');
        await r.click(fmt('Lore Wiki'));
      } },
    { say: 'Keep the default folders and press Compile.',
      do: async (r) => {
        await r.atWord('compile');
        await r.click(primary);
        await r.waitFor('.compile-done', { timeout: 60000 });
      } },
    { say: 'It is a folder with an index page that opens straight from disk, with no server. Let\'s open it.',
      do: async (r) => {
        await r.atWord('index');
        await r.zoom('.compile-done code', { scale: 1.5 });
        await r.wait(900);
        await r.zoomOut();
        await r.atWord('open');
        await showFile(r, path.join(out(r, /-wiki/), 'index.html'), { allowLinks: true });
      } },
    { say: 'Every document is listed on the left, grouped by type, like characters and places, and there is a search box at the top.',
      do: async (r) => {
        await r.atWord('listed');
        await r.move('#nav');
        await r.atWord('search');
        await r.click('#q');
        await r.type('Mira');
        await r.wait(400);
      } },
    { say: 'Pick a result, and you get Mira\'s page. The details from the inspector, like her role and relationships, sit in a box on the right, and her faction links to its own page.',
      do: async (r) => {
        await r.atWord('pick');
        await r.click('#hits a:has-text("Mira Vale")');
        await r.page.waitForLoadState('domcontentloaded');
        await r.atWord('details');
        await r.highlight('.infobox dl', null, { hold: 1.6, wait: false });
        await r.move('.infobox dl');
        await r.atWord('faction');
        await r.hover('.infobox a:has-text("Lamplighters")', 300);
      } },
    { say: 'The round button at the top of the sidebar switches the wiki between light and dark.',
      do: async (r) => {
        await r.atWord('round');
        await r.click('aside button.theme');
        await r.atWord('dark');
        await r.click('aside button.theme');
      } },
    { say: 'Zip the folder and share it with your art team. They can browse your world without installing anything.',
      pad: 0.8,
      do: async (r) => {
        await r.atWord('browse');
        await r.page.mouse.wheel(0, 500);
        await r.wait(600);
      } },

    { chapter: 'Game data',
      say: 'Last, the format your programmers care about. Back in the Compile dialog, choose Game data.',
      do: async (r) => {
        await backToApp(r);
        await r.atWord('compile');
        await openCompile(r);
        await r.atWord('game');
        await r.click(fmt('Game data'));
      } },
    { say: 'It writes every dialogue script three ways: Yarn for Yarn Spinner, Ink for Inkle\'s Ink, and plain JSON for a custom engine. String tables come out as CSV and JSON, ready for localization.',
      do: async (r) => {
        await r.atWord('yarn');
        await r.highlight(fmt('Game data'), null, { hold: 1.4, wait: false });
        await r.click(primary);
        await r.waitFor('.compile-done', { timeout: 60000 });
      } },
    { say: 'Everything lands in one game data folder. Inside, a dialogue folder holds the Yarn, Ink and JSON files, and a strings folder holds the CSV and JSON.',
      do: async (r) => {
        await r.atWord('folder');
        await r.zoom('.compile-done code', { scale: 1.8 });
        await r.wait(1200);
        await r.zoomOut();
        await showFile(r, writeListing(r, out(r, /-game-data/)));
        await r.atWord('dialogue');
        await r.hover('.row[data-name="dialogue"]', 200);
        await r.atWord('strings');
        await r.hover('.row[data-name="strings"]', 200);
      } },
    { say: 'The CSV opens in any spreadsheet, one row per line of text, so your translators can work on the strings directly and send them back.',
      do: async (r) => {
        await r.atWord('csv');
        await r.page.evaluate(() => document.querySelector('#csv')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        await r.wait(700);
        await r.atWord('row');
        await r.highlight('table', null, { hold: 2.2, wait: false });
        await r.move('table tr >> nth=2');
      } },
    { say: 'And this is the Oren scene as JSON: every line, speaker and choice, so the game reads the exact words you wrote.',
      pad: 1,
      do: async (r) => {
        const dir = path.join(out(r, /-game-data/), 'dialogue', 'json');
        const f = fs.readdirSync(dir).find((n) => n.includes('oren')) ?? fs.readdirSync(dir)[0];
        await r.atWord('json');
        await showFile(r, path.join(dir, f));
        // Chromium's raw JSON view renders dim grey on black here; make the text legible on video.
        await r.page.addStyleTag({ content: 'html,body{background:#111 !important} pre{color:#e6e6e6 !important;font-size:15px !important}' }).catch(() => {});
        await r.move({ x: 300, y: 180 });
        await r.zoom([0, 40, 640, 330], { scale: 1.8 });
        await r.atWord('speaker');
        await r.move({ x: 260, y: 300 });
        await r.wait(1600);
        await r.zoomOut();
      } },

    { chapter: 'Recap',
      say: 'Compile as often as you like. Folder outputs never overwrite an earlier export; each new one gets a number on the end. To recap: pick a format, tick the folders, and compile. Use PDF or Word for people who read, the Lore Wiki for people who browse, and Game data for the engine. Next, you will share all of this with your team through GitHub.',
      do: async (r) => {
        await backToApp(r);
        await r.atWord('format');
        await openCompile(r);
        await r.hover('.formats', 300);
        await r.atWord('github');
        await r.click('.modal header .icon-btn');
        await r.hover('.topbar .sync-btn', 300);
      } },
  ],
};
