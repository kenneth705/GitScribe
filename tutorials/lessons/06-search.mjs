// Lesson 6: Search and collections.
const BOX = '#project-search';
const hit = (t) => `.search-results button.hit:has(.hit-title:has-text("${t}"))`;
const coll = (t) => `.collections .node:has(.name:text-is("${t}"))`;

/** Replace the search text the way a user would: command K selects it, then type over it. */
async function query(r, text, { badge = false } = {}) {
  if (badge) await r.shortcut('Meta+k', 'Search');
  else await r.press('Meta+k');
  await r.type(text, { delay: 55 });
  await r.wait(350);
}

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
  number: 6,
  title: 'Search and collections',
  summary: 'Find any document in seconds, narrow it down with filters, and keep your best searches.',
  setup: { project: 'demo' },
  before: async (r) => {
    await ensureViewport(r);
    await openDoc(r, 'Characters/mira-vale.md');
  },
  takeaways: [
    'Press Command K whenever the binder is showing to jump to the search box; typing replaces the binder with results.',
    'Search looks at titles, synopses, text, tags and notes, matches the start of words, and forgives small typos.',
    'Filters narrow results: type:, status:, tag:, label: and in: (a folder). Quote values with spaces, like label:"side content".',
    'Different filters combine (all must match); the same filter twice means either one.',
    'Save as collection keeps a search under the binder, and it re-runs live every time you click it.',
  ],
  shortcuts: [
    { keys: 'Meta+k', does: 'Focus and select project search' },
    { keys: 'Escape', does: 'Clear the search and show the binder again' },
  ],
  related: ['02-binder', '05-folder-views', '13-review'],
  segments: [
    // ---------------------------------------------------------------- intro
    { chapter: 'Finding anything',
      say: 'A game script grows fast. Characters, quests, lore, barks, dozens of scenes. In this lesson you will learn to find any of it in a couple of seconds, and to keep the searches you use every day.',
      do: async (r) => {
        await r.atWord('Characters');
        await r.hover('.binder-tree .node:has(.name:text-is("Characters"))', 200);
        await r.atWord('quests');
        await r.hover('.binder-tree .node:has(.name:text-is("Quests"))', 200);
        await r.atWord('lore');
        await r.hover('.binder-tree .node:has(.name:text-is("World"))', 200);
        await r.atWord('find');
        await r.highlight(BOX, null, { hold: 1.6, wait: false });
        await r.move(BOX);
        await r.atWord('keep');
        await r.move({ x: 640, y: 360 });
      } },
    { say: 'Search lives at the top of the binder. You can click it, but the quickest way is {{command K|⌘K}}, which works whenever the binder is showing, even while you are typing in a scene.',
      do: async (r) => {
        await r.atWord('top');
        await r.highlight(BOX, 'Project search', { hold: 1.8, wait: false });
        await r.move(BOX);
        await r.atWord('command');
        await r.click('.editor-row .ProseMirror p >> nth=1');
        await r.shortcut('Meta+k', 'Search');
        await r.atWord('showing');
        await r.zoom(BOX, { scale: 1.8 });
        await r.wait(1000);
        await r.zoomOut();
      } },

    // ---------------------------------------------------------------- plain search
    { chapter: 'Searching the project',
      say: 'Just start typing. Let\'s look for everything about the Warden, the villain of Lanternfall.',
      do: async (r) => {
        await r.atWord('typing');
        await r.type('warden', { delay: 70 });
        await r.waitFor('.search-results button.hit');
      } },
    { say: 'The binder turns into a list of results. Thirteen documents mention the Warden: his character sheet, his key, quests, story beats, even a line of dialogue.',
      do: async (r) => {
        await r.atWord('results');
        await r.zoom('.search-meta', { scale: 1.8 });
        await r.wait(900);
        await r.zoomOut();
        await r.atWord('character');
        await r.hover(hit('The Drowned Warden'), 300);
        await r.atWord('key');
        await r.hover(hit("The Warden's Key"), 300);
        await r.atWord('dialogue');
        await r.hover(hit('Oren at the Lodge'), 300);
      } },
    { say: 'Each result shows the title, a snippet with your words highlighted, and the folder it lives in, so you can pick the right one without opening them all.',
      do: async (r) => {
        await r.atWord('title');
        await r.zoom(hit('Into the Tower'), { scale: 2 });
        await r.hover(hit('Into the Tower') + ' .hit-title', 200);
        await r.atWord('snippet');
        await r.hover(hit('Into the Tower') + ' .hit-snip', 300);
        await r.atWord('folder');
        await r.hover(hit('Into the Tower') + ' .hit-path', 300);
        await r.atWord('opening');
        await r.zoomOut();
      } },
    { say: 'Results are ranked. A match in the title counts most, then the synopsis and tags, then the text. That is why the Warden\'s key and his character sheet sit at the top.',
      do: async (r) => {
        await r.atWord('ranked');
        await r.hover('.search-results button.hit >> nth=0', 300);
        await r.atWord('title');
        await r.hover('.search-results button.hit >> nth=0 >> .hit-title', 300);
        await r.atWord('key');
        await r.highlight('.search-results button.hit >> nth=0', null, { hold: 1.2, wait: false });
        await r.atWord('sheet');
        await r.highlight('.search-results button.hit >> nth=1', null, { hold: 1.2, wait: false });
        await r.move('.search-results button.hit >> nth=1');
      } },
    { say: 'Click a result to open it. The results stay put, so you can step through them one by one, and the document you have open stays highlighted in the list.',
      do: async (r) => {
        await r.atWord('Click');
        await r.click(hit('The Drowned Warden'));
        await r.waitFor('.doc-title');
        await r.atWord('step');
        await r.click(hit("The Warden's Key"));
        await r.atWord('highlighted');
        await r.highlight('.search-results button.hit.sel', null, { hold: 1.6, wait: false });
        await r.wait(300);
      } },
    { say: 'Search reads more than the text. It also looks at synopses, tags and document notes. It matches the start of words, so a few letters are enough, and it forgives small typos.',
      do: async (r) => {
        await r.atWord('synopses');
        await r.hover('.inspector textarea >> nth=0', 300);
        await r.atWord('letters');
        await query(r, 'lamp');
        await r.atWord('typos');
        await query(r, 'lanturn');
        await r.hover('.search-results button.hit >> nth=0', 300);
      } },

    // ---------------------------------------------------------------- filters
    { chapter: 'Filters',
      say: 'Words find things. Filters narrow them down. Type the word type, a colon, and a document type, like character.',
      do: async (r) => {
        await r.atWord('colon');
        await query(r, 'type:character');
        await r.atWord('character');
        await r.waitFor('.search-meta:has-text("6 results")');
      } },
    { say: 'That lists all six characters, and nothing else, sorted by title. Add a word, and both must match: only the characters who have something to do with the Warden.',
      do: async (r) => {
        await r.atWord('six');
        await r.highlight('.search-results', 'Every character', { hold: 2, wait: false });
        await r.move(hit('Sela Marrow'));
        await r.atWord('word');
        await r.click(BOX); await r.press('End');
        await r.type(' warden', { delay: 60 });
        await r.atWord('Warden');
        await r.hover(hit('Oren Hask'), 300);
      } },
    { say: 'Status works the same way. Status draft, in Manuscript, shows only the scenes that are still drafts. In takes a folder path from the top of the project.',
      do: async (r) => {
        await r.atWord('Status');
        await query(r, 'status:draft');
        await r.atWord('Manuscript');
        await r.type(' in:Manuscript', { delay: 55 });
        await r.wait(300);
        await r.atWord('drafts');
        await r.highlight(hit('Ledger of the Drowned'), null, { hold: 1.6, wait: false });
        await r.move(hit('Ledger of the Drowned'));
        await r.atWord('folder');
        await r.zoom(BOX, { scale: 1.8 });
        await r.wait(900);
        await r.zoomOut();
      } },
    { say: 'So for a folder inside a folder, write the whole path: in World slash Locations lists just the four places.',
      do: async (r) => {
        await r.atWord('path');
        await query(r, 'in:World/Locations');
        await r.atWord('four');
        await r.waitFor('.search-meta:has-text("4 results")');
        await r.highlight('.search-results', 'World › Locations', { hold: 1.8, wait: false });
        await r.move(hit('Lanternfall'));
      } },
    { say: 'There are filters for tags and labels too. If a value has a space in it, put it in quotes, like label, side content.',
      do: async (r) => {
        await r.atWord('tags');
        await query(r, 'tag:needs-pass');
        await r.atWord('quotes');
        await query(r, 'label:"side content"');
        await r.atWord('side');
        await r.zoom(BOX, { scale: 1.8 });
        await r.wait(1000);
        await r.zoomOut();
      } },
    { say: 'Tags are the filters you make yourself. Open Bells Beneath, add the tag needs-pass in the inspector, and press return.',
      do: async (r) => {
        await r.atWord('Open');
        await r.click(hit('Bells Beneath'));
        await r.waitFor('.inspector .chips input');
        await r.atWord('needs');
        await r.click('.inspector .chips input');
        await r.type('needs-pass', { delay: 60 });
        await r.atWord('return');
        await r.press('Enter');
        await r.highlight('.inspector .chips', 'Tags', { hold: 1.4, wait: false });
      } },
    { say: 'Now tag needs-pass finds two scenes. That is a quick way to mark work for later, without moving anything.',
      do: async (r) => {
        await r.wait(900); // autosave so the index picks the tag up
        await r.atWord('tag');
        await query(r, 'tag:needs-pass');
        await r.waitFor('.search-meta:has-text("2 results")');
        await r.atWord('two');
        await r.highlight('.search-results', null, { hold: 1.6, wait: false });
        await r.move(hit('Bells Beneath'));
      } },
    { say: 'One last rule. Different filters must all match, but the same filter twice means either one. So status draft, status idea, finds both.',
      do: async (r) => {
        await r.atWord('twice');
        await query(r, 'status:draft status:idea');
        await r.waitFor('.search-meta:has-text("14 results")');
        await r.atWord('both');
        await r.highlight('.search-results', 'Draft or Idea', { hold: 2.2, wait: false });
        await r.hover(hit('Bells Beneath'), 400);
      } },
    { say: 'That is a real to-do list: fourteen documents across the project that are still rough, from story beats to scenes.',
      do: async (r) => {
        await r.atWord('fourteen');
        await r.zoom('.search-meta', { scale: 1.8 });
        await r.wait(700);
        await r.zoomOut();
        await r.atWord('beats');
        await r.hover(hit('Into the Tower'), 300);
        await r.atWord('scenes');
        await r.hover(hit('Ledger of the Drowned'), 300);
      } },

    // ---------------------------------------------------------------- collections
    { chapter: 'Collections',
      say: 'You will want this list again tomorrow. Click Save as collection, and give it a name.',
      do: async (r) => {
        await r.atWord('Save');
        await r.click('.search-meta .link-btn:has-text("Save as collection")');
        await r.waitFor('.modal input');
        await r.atWord('name');
        await r.press('Meta+a');
        await r.type('Still rough', { delay: 55 });
      } },
    { say: 'It appears under Collections, at the bottom of the binder, next to two the team already made.',
      do: async (r) => {
        await r.click('.modal footer .btn.primary');
        await r.waitFor(coll('Still rough'));
        await r.atWord('Collections');
        await r.highlight(coll('Still rough'), 'New collection', { hold: 2, wait: false });
        await r.move(coll('Still rough'));
        await r.atWord('two');
        await r.highlight('.collections', null, { hold: 1.8, wait: false });
        await r.hover(coll('Main quests'), 300);
      } },
    { say: 'Press escape to clear the search, and the binder comes back.',
      do: async (r) => {
        await r.atWord('escape');
        await r.page.focus(BOX);
        await r.shortcut('Escape', 'Clear search');
        await r.waitFor('.binder-tree');
      } },
    { say: 'Click a collection any time, and it runs the search again, live. A collection is a saved question, not a copy, so as scenes move from draft to revised, they drop off the list on their own.',
      do: async (r) => {
        await r.atWord('Click');
        await r.click(coll('Still rough'));
        await r.waitFor('.search-results button.hit');
        await r.atWord('saved');
        await r.hover(BOX, 300);
        await r.atWord('drop');
        await r.hover('.search-results', 300);
      } },
    { say: 'Clicking a collection also puts its search in the box, so you can see what it really does. The team\'s collection called Act One drafts is simply type scene, in Manuscript: every scene, whatever its status. The name is only a label, so pick names that say what the search finds.',
      do: async (r) => {
        await r.atWord('Clicking');
        await r.click(coll('Act One drafts'));
        await r.atWord('box');
        await r.zoom(BOX, { scale: 1.8 });
        await r.atWord('simply');
        await r.wait(1400);
        await r.zoomOut();
        await r.atWord('whatever');
        await r.hover('.search-results', 300);
        await r.atWord('label');
        await r.hover(coll('Act One drafts'), 300);
      } },
    { say: 'Collections are stored in the project, so everyone who syncs gets them. The small cross removes one; your documents are never touched.',
      do: async (r) => {
        await r.atWord('everyone');
        await r.hover(coll('Still rough'), 400);
        await r.atWord('cross');
        await r.zoom(coll('Still rough'), { scale: 2 });
        await r.hover(coll('Still rough') + ' .icon-btn.mini', 500);
        await r.atWord('documents');
        await r.zoomOut();
      } },

    // ---------------------------------------------------------------- recap
    { chapter: 'Recap',
      say: 'To recap: {{command K|⌘K}} to search, words to find, filters like type, status, tag, label and in to narrow it down, and Save as collection for the searches you use every day.',
      do: async (r) => {
        await r.atWord('command');
        await r.shortcut('Meta+k', 'Search');
        await r.atWord('filters');
        await r.type('type:quest', { delay: 55 });
        await r.atWord('Save');
        await r.hover('.search-meta .link-btn:has-text("Save as collection")', 400);
      } },
    { say: 'Next up: snapshots and history, and how GitScribe keeps every version of your work without you ever thinking about it.',
      do: async (r) => {
        await r.page.focus(BOX);
        await r.press('Escape');
        await r.atWord('history');
        await r.click('.binder-tree .node:has(.name:text-is("Mira Vale"))');
        await r.hover('.inspector-tabs button:has-text("History")', 400);
      } },
  ],
};
