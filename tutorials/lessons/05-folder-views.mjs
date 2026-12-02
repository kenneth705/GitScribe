// Lesson 5: Corkboard, Outliner and Scrivenings, on Manuscript/Act One.
const ACT = '.binder-tree .node:has(.name:text-is("Act One"))';
const card = (t) => `.board .card:has(h4:has-text("${t}"))`;
const view = (v) => `.topbar .segmented button:has-text("${v}")`;
const th = (t) => `table.outline-table th:has-text("${t}")`;
const row = (t) => `table.outline-table tbody tr:has-text("${t}")`;
const section = (t) => `section.scriv-section:has(.scriv-divider button:text-is("${t}"))`;

/** The app opens its own start document shortly after launch; keep selecting ours until it sticks. */
async function openDoc(r, rel, kind = 'doc') {
  await r.wait(800);
  for (let i = 0; i < 20; i++) {
    await r.open(rel, kind);
    const ok = await r.page.evaluate(([p]) => globalThis.__gitscribe.getState().selected?.path === p, [rel]);
    if (ok) { await r.wait(600); if (await r.page.evaluate(([p]) => globalThis.__gitscribe.getState().selected?.path === p, [rel])) return; }
    await r.wait(300);
  }
  throw new Error('could not open ' + rel);
}

/** Guard: if the window came up smaller than 1280x720 (screen crowded by other recordings), the
 *  capture is shrunk and every overlay is misplaced. Force the content size, or fail loudly. */
async function ensureViewport(r) {
  for (let i = 0; i < 5; i++) {
    const [w, h] = await r.page.evaluate(() => [window.innerWidth, window.innerHeight]);
    if (w === 1280 && h === 720) return;
    await r.app.evaluate(({ BrowserWindow }) => { const win = BrowserWindow.getAllWindows()[0]; win.setPosition(0, 0); win.setContentSize(1280, 720); });
    await r.page.setViewportSize({ width: 1280, height: 720 });
    await r.wait(500);
  }
  const [w, h] = await r.page.evaluate(() => [window.innerWidth, window.innerHeight]);
  if (w !== 1280 || h !== 720) throw new Error(`viewport is ${w}x${h}, not 1280x720`);
}

export default {
  number: 5,
  title: 'Corkboard, outliner and Scrivenings',
  summary: 'Step back from a single page and see, sort and write a whole folder at once.',
  setup: { project: 'demo' },
  before: async (r) => {
    await ensureViewport(r);
    // Expand Manuscript › Act One in the binder, then park on the Manuscript folder.
    await openDoc(r, 'Manuscript/Act One/lanterns-on-the-water.md');
    await openDoc(r, 'Manuscript', 'folder');
    await r.wait(400);
  },
  takeaways: [
    'Click a folder in the binder to see it as a corkboard of index cards: title, synopsis, a label stripe, type and status.',
    'Drag cards to reorder them; the binder and the files follow, so the whole team sees the new order.',
    'The outliner is a table of the folder. Click Title, Type, Status or Label to sort; click a third time to go back to binder order.',
    'Scrivenings shows every document in the folder as one long page, but each section still saves to its own file.',
    'Write synopses in the inspector: they are what the corkboard and outliner show.',
  ],
  shortcuts: [
    { keys: 'Meta+k', does: 'Jump to project search' },
    { keys: 'Meta+Shift+f', does: 'Focus mode (works in Scrivenings too)' },
  ],
  related: ['02-binder', '04-inspector', '09-boards'],
  segments: [
    // ---------------------------------------------------------------- intro
    { chapter: 'A folder at a glance',
      say: 'Writing one scene at a time is great, until you need to see how the scenes fit together. In this lesson you will look at a whole folder three ways: as a corkboard, as an outliner, and as one long Scrivenings page.',
      do: async (r) => {
        await r.atWord('scene');
        await r.hover('.binder-tree .node:has(.name:text-is("Lanterns on the Water"))', 300);
        await r.atWord('whole');
        await r.hover(ACT, 300);
        await r.atWord('corkboard');
        await r.highlight(view('Corkboard'), null, { hold: 0.9, wait: false });
        await r.atWord('outliner');
        await r.hover(view('Outliner'), 300);
        await r.atWord('Scrivenings');
        await r.hover(view('Scrivenings'), 300);
      } },
    { say: 'To get there, just click a folder in the binder. Manuscript is selected right now. Its only item is a subfolder, Act One, so it shows up as a card with its item count.',
      do: async (r) => {
        await r.atWord('click');
        await r.hover('.binder-tree .node:has(.name:text-is("Manuscript"))', 300);
        await r.atWord('subfolder');
        await r.highlight('.board .card:has(h4:has-text("Act One"))', 'Folder card', { hold: 2.2, wait: false });
        await r.move('.board .card:has(h4:has-text("Act One"))');
      } },
    { say: 'Click a folder card to step inside. Here is Act One of Lanternfall, with five scenes.',
      do: async (r) => {
        await r.atWord('Click');
        await r.click('.board .card:has(h4:has-text("Act One"))');
        await r.page.waitForFunction(() => document.querySelectorAll('.board .card').length >= 5);
        await r.atWord('five');
        await r.zoom('.doc-head .crumbs', { scale: 1.6 });
        await r.wait(1200);
        await r.zoomOut();
      } },

    // ---------------------------------------------------------------- corkboard
    { chapter: 'The corkboard',
      say: 'GitScribe opens a folder on the corkboard. Every document becomes an index card, like the ones you might pin above your desk.',
      do: async (r) => {
        await r.atWord('corkboard');
        await r.highlight(view('Corkboard'), 'Corkboard', { hold: 1.6 });
        await r.atWord('index');
        await r.hover(card('Lanterns on the Water'), 600);
      } },
    { say: 'The card shows the title, then the synopsis, the one-line summary you wrote in the inspector. That is often all you need to remember what a scene does.',
      do: async (r) => {
        await r.atWord('title');
        await r.zoom(card('The Flooded Stair'), { scale: 1.9 });
        await r.hover(card('The Flooded Stair') + ' h4', 300);
        await r.atWord('synopsis');
        await r.hover(card('The Flooded Stair') + ' p', 300);
        await r.atWord('remember');
        await r.wait(400);
        await r.zoomOut();
      } },
    { say: 'Along the bottom you get the document type and its status, so you can tell at a glance which scenes are approved and which are still drafts.',
      do: async (r) => {
        await r.atWord('bottom');
        await r.highlight(card('Lanterns on the Water') + ' .foot', 'Approved', { hold: 1.6, wait: false });
        await r.move(card('Lanterns on the Water') + ' .foot');
        await r.atWord('drafts');
        await r.highlight(card('Ledger of the Drowned') + ' .foot', 'Draft', { hold: 1.6, wait: false });
        await r.move(card('Ledger of the Drowned') + ' .foot');
      } },
    { say: 'The coloured stripe is the label. Red marks the main story; blue marks side content, like this optional night scene, Bells Beneath.',
      do: async (r) => {
        await r.atWord('stripe');
        await r.hover(card('Lanterns on the Water') + ' .stripe', 300);
        await r.atWord('Red');
        await r.highlight(card('The Flooded Stair') + ' .stripe', null, { hold: 1.2, wait: false });
        await r.atWord('blue');
        await r.highlight(card('Bells Beneath'), 'Side content', { hold: 2.2, wait: false });
        await r.hover(card('Bells Beneath') + ' .stripe', 300);
      } },
    { say: 'Now the useful part. Say you want that night scene to happen right after the first trip into the Quarter. Drag its card and drop it on the scene it should come before.',
      do: async (r) => {
        await r.atWord('after');
        await r.hover(card('The Flooded Stair'), 300);
        await r.atWord('Drag');
        await r.drag(card('Bells Beneath'), card('The Inn That Waited'), { toOffset: { x: 40, y: 30 } });
        await r.page.waitForFunction(() => [...document.querySelectorAll('.board .card h4')].map((h) => h.textContent).findIndex((t) => t.includes('Bells Beneath')) === 2, null, { timeout: 8000 });
      } },
    { say: 'The cards rearrange, and so does the binder. The order is saved in the project, so when you sync, your teammates see Act One in the same order you do.',
      do: async (r) => {
        await r.atWord('rearrange');
        await r.highlight(card('Bells Beneath'), null, { hold: 1.2, wait: false });
        await r.page.evaluate(() => { const el = [...document.querySelectorAll('.binder-tree .node')].find((n) => n.querySelector('.name')?.textContent === 'Act One'); el?.scrollIntoView({ block: 'start' }); });
        await r.wait(300);
        await r.atWord('binder');
        await r.highlight('.binder-tree .node:has(.name:text-is("Bells Beneath"))', 'Binder order', { hold: 2.2, wait: false });
        await r.hover('.binder-tree .node:has(.name:text-is("Bells Beneath"))', 400);
        await r.atWord('teammates');
        await r.move(card('The Flooded Stair'));
      } },
    { say: 'Click any card to open that scene in the editor. Click the folder again to come back to the board.',
      do: async (r) => {
        await r.atWord('Click');
        await r.click(card('The Inn That Waited'));
        await r.waitFor('.editor-row .ProseMirror');
        await r.atWord('folder');
        await r.hover(ACT, 300);
      } },
    { say: 'Notice the synopsis field here in the inspector. That is where the card text comes from, so if you change it, the card changes too.',
      do: async (r) => {
        await r.atWord('synopsis');
        await r.highlight('.inspector textarea >> nth=0', 'Synopsis', { hold: 2.4, wait: false });
        await r.move('.inspector textarea >> nth=0');
        await r.atWord('card');
        await r.click(ACT);
        await r.waitFor('.board .card');
        await r.hover(card('The Inn That Waited') + ' p', 300);
      } },

    // ---------------------------------------------------------------- outliner
    { chapter: 'The outliner',
      say: 'When you want details instead of cards, switch to the outliner. It is the same folder as a table: title, synopsis, type, status and label, one row per document.',
      do: async (r) => {
        await r.atWord('outliner');
        await r.click(view('Outliner'));
        await r.waitFor('table.outline-table');
        await r.atWord('table');
        await r.highlight('table.outline-table thead', null, { hold: 2.8, wait: false });
        await r.move(th('Title'));
        await r.atWord('status');
        await r.move(th('Status'));
        await r.atWord('row');
        await r.hover(row('The Flooded Stair'), 300);
      } },
    { say: 'Click a column heading to sort. Sorting by status puts every draft together, so you can see what still needs work before a review.',
      do: async (r) => {
        await r.atWord('heading');
        await r.click(th('Status'));
        await r.atWord('draft');
        await r.highlight(row('Ledger of the Drowned'), 'Still a draft', { hold: 2.2, wait: false });
        await r.hover(row('Ledger of the Drowned'), 400);
      } },
    { say: 'Sort by label to separate the main story from side content. Click the same heading again to reverse the order, and a third time to go back to your binder order.',
      do: async (r) => {
        await r.atWord('label');
        await r.click(th('Label'));
        await r.atWord('again');
        await r.click(th('Label'));
        await r.atWord('third');
        await r.click(th('Label'));
        await r.zoom('table.outline-table', { scale: 1.25 });
        await r.wait(900);
        await r.zoomOut();
      } },
    { say: 'The synopsis column is worth a second look. Reading it top to bottom gives you the plot of the whole act in a few seconds, which is handy before a pitch or a review meeting.',
      do: async (r) => {
        await r.atWord('synopsis');
        await r.highlight('table.outline-table td.syn >> nth=0', null, { hold: 1.4, wait: false });
        await r.move('table.outline-table td.syn >> nth=0');
        await r.atWord('top');
        await r.move('table.outline-table td.syn >> nth=2', { duration: 0.9 });
        await r.atWord('plot');
        await r.move('table.outline-table td.syn >> nth=4', { duration: 0.9 });
      } },
    { say: 'One thing to know: while a column is sorted, the outliner shows a flat list and skips subfolders. Here on Manuscript, the scenes sit inside Act One. Sort by title, and only the folder is left.',
      do: async (r) => {
        await r.atWord('sorted');
        await r.hover(th('Title'), 300);
        await r.atWord('Manuscript');
        await r.click('.binder-tree .node:has(.name:text-is("Manuscript"))');
        await r.waitFor(row('Lanterns on the Water'));
        await r.atWord('inside');
        await r.highlight('table.outline-table tbody', null, { hold: 1.6, wait: false });
        await r.move(row('The Flooded Stair'));
        await r.atWord('Sort');
        await r.click(th('Title'));
        await r.atWord('folder');
        await r.highlight(row('Act One'), 'Flat list', { hold: 1.8, wait: false });
        await r.move(row('Act One'));
      } },
    { say: 'Click Title twice more to turn sorting off, and the full tree is back.',
      do: async (r) => {
        await r.atWord('twice');
        await r.click(th('Title'));
        await r.wait(250);
        await r.click(th('Title'), { pause: 450 });
        await r.atWord('tree');
        await r.waitFor(row('Lanterns on the Water'));
        await r.hover(row('Lanterns on the Water'), 300);
      } },
    { say: 'Like the corkboard, clicking a row opens that document. Click Act One in the binder to come back to the folder.',
      do: async (r) => {
        await r.atWord('clicking');
        await r.click(row('Lanterns on the Water'));
        await r.waitFor('.editor-row .ProseMirror');
        await r.atWord('Act');
        await r.click(ACT);
        await r.waitFor('.board');
      } },

    // ---------------------------------------------------------------- scrivenings
    { chapter: 'Scrivenings',
      say: 'The third view is Scrivenings, a name borrowed from Scrivener. It shows every document in the folder as one continuous page.',
      do: async (r) => {
        await r.atWord('Scrivenings');
        await r.click(view('Scrivenings'));
        await r.waitFor('section.scriv-section .ProseMirror');
        await r.atWord('continuous');
        await r.highlight('.editor-scroll .scriv', null, { hold: 1.8, wait: false });
        await r.move({ x: 760, y: 420 });
      } },
    { say: 'This is how you read Act One straight through, the way a player would experience it, and catch the seams between scenes.',
      do: async (r) => {
        await r.atWord('straight');
        await r.page.mouse.wheel(0, 900);
        await r.wait(900);
        await r.page.mouse.wheel(0, 900);
        await r.atWord('seams');
        await r.hover(section('Bells Beneath') + ' .scriv-divider', 500);
      } },
    { say: 'Each scene starts with a divider showing its title. Click the title to open just that scene on its own.',
      do: async (r) => {
        await r.atWord('divider');
        await r.highlight(section('Bells Beneath') + ' .scriv-divider', 'Section divider', { hold: 2.0, wait: false });
        await r.atWord('Click');
        await r.hover(section('Bells Beneath') + ' .scriv-divider button', 500);
      } },
    { say: 'And you can write right here. Click into any section and type, with the same toolbar as the normal editor.',
      do: async (r) => {
        await r.page.evaluate(() => document.querySelector('.editor-scroll').scrollTo({ top: 0, behavior: 'smooth' }));
        await r.wait(700);
        await r.atWord('Click');
        await r.click(section('Lanterns on the Water') + ' .ProseMirror p >> nth=-1');
        await r.editorEnd();
        await r.atWord('type');
        await r.type('\nBehind them, the last lantern on the bridge went out.');
        await r.atWord('toolbar');
        await r.hover('main.main .toolbar', 300);
      } },
    { say: 'For a distraction-free read, press shift command F for focus mode. The binder slides away and Act One reads like a manuscript. Press escape to come back.',
      do: async (r) => {
        await r.atWord('shift');
        await r.shortcut('Meta+Shift+f', 'Focus mode');
        await r.atWord('manuscript');
        await r.move({ x: 640, y: 400 });
        await r.atWord('escape');
        await r.shortcut('Escape', 'Exit focus');
        await r.waitFor('.binder-tree');
      } },
    { say: 'Behind the scenes, nothing is merged. Each section still saves to its own Markdown file, so the history, the comments and the binder stay exactly as they were.',
      do: async (r) => {
        await r.atWord('nothing');
        await r.wait(900); // let the section autosave
        await r.atWord('own');
        await r.hover(section('Lanterns on the Water') + ' .scriv-divider button', 400);
        await r.atWord('binder');
        await r.hover('.binder-tree .node:has(.name:text-is("Lanterns on the Water"))', 400);
      } },
    { say: 'Open the scene on its own, and there is the new line, saved in that file.',
      do: async (r) => {
        await r.atWord('Open');
        await r.click(section('Lanterns on the Water') + ' .scriv-divider button');
        await r.waitFor('.editor-row .ProseMirror');
        await r.atWord('line');
        await r.move('.editor-row .ProseMirror p:has-text("last lantern on the bridge")');
        await r.highlight('.editor-row .ProseMirror p:has-text("last lantern on the bridge")', 'Saved to its own file', { hold: 2.4, wait: false });
      } },
    { say: 'A small tip: comments only work in the single-document editor, so open a scene on its own when you want to leave a note on a line.',
      do: async (r) => {
        await r.atWord('comments');
        await r.hover('.inspector-tabs button:has-text("Comments")', 500);
        await r.atWord('open');
        await r.move({ x: 640, y: 380 });
      } },

    // ---------------------------------------------------------------- recap
    { chapter: 'Recap',
      say: 'So: click a folder for the corkboard and drag cards to reorder, switch to the outliner to sort, and use Scrivenings to read and write the whole folder as one page.',
      do: async (r) => {
        await r.click(ACT);
        await r.waitFor('.board');
        await r.atWord('corkboard');
        await r.click(view('Corkboard'));
        await r.atWord('outliner');
        await r.hover(view('Outliner'), 200);
        await r.atWord('Scrivenings');
        await r.hover(view('Scrivenings'), 200);
      } },
    { say: 'Next, you will learn to find anything in your project with search, and save the searches you use most as collections.',
      do: async (r) => {
        await r.atWord('search');
        await r.hover('#project-search', 600);
      } },
  ],
};
