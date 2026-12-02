// Lesson 8: Wiki links. Demo has one broken link: Ledger of the Drowned → [[The Sunken Archive]].
const ED = '.editor-row .ProseMirror';
const node = (t) => `.binder-tree .node:has(.name:text-is("${t}"))`;
const tab = (t) => `.inspector-tabs button:has-text("${t}")`;
const field = (l) => `.inspector div:has(> label.label:text-is("${l}"))`;
const SUGGEST = '.menu.wiki-suggest';

/** The app opens its own start document shortly after launch; keep selecting ours until it sticks. */
async function openDoc(r, rel, kind = 'doc') {
  await r.wait(800);
  for (let i = 0; i < 20; i++) {
    await r.open(rel, kind);
    const ok = await r.page.evaluate(([p]) => globalThis.__gitscribe.getState().selected?.path === p, [rel]);
    if (ok) { await r.wait(600); if (await r.page.evaluate(([p]) => globalThis.__gitscribe.getState().selected?.path === p, [rel])) return; }
    await r.wait(300);
  }
  console.warn('  ! openDoc: selection did not stick for ' + rel);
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

/** Caret to the end of paragraph n (0-based) of the main editor. */
async function caretEndOf(r, n) {
  await r.page.evaluate((n) => {
    const e = globalThis.__gitscribe.getState().activeEditor.editor;
    let pos = 0;
    for (let i = 0; i <= n; i++) pos += e.state.doc.child(i).nodeSize;
    e.commands.focus(pos - 1);
  }, n);
  await r.wait(150);
}
/** Park the pointer just left of the suggestion list so its hover doesn't add a second highlight. */
async function parkBeside(r, sel) {
  const b = await r.box(sel);
  await r.move({ x: Math.max(10, b.x - 40), y: b.y + b.height / 2 });
}

export default {
  number: 8,
  title: 'Wiki links',
  summary: 'Link characters, places and quests with double square brackets, and see every connection.',
  setup: { project: 'demo' },
  before: async (r) => {
    await ensureViewport(r);
    await openDoc(r, 'Manuscript/Act One/the-inn-that-waited.md');
    await r.store((s) => s.set({ inspectorTab: 'info' }));
  },
  takeaways: [
    'Type two opening square brackets to link to another document; pick from the list with the arrow keys and Return.',
    'Write [[Title|label]] to show different words in the text while still linking to the document.',
    'Command-click (Ctrl-click on Windows) a link to open it. Red links point to documents that do not exist yet; command-click one to create it in Ideas.',
    'Fields like Faction, POV character or Quest giver, and character relationships written as "Name: relationship", count as links too.',
    'The Links tab in the inspector shows what links here, what this document links to, and anything broken.',
  ],
  shortcuts: [
    { keys: '[ [', does: 'Start a wiki link (opens the suggestions)' },
    { keys: 'ArrowDown', does: 'Move through link suggestions; Return or Tab picks one' },
    { keys: 'Meta+click', does: 'Open (or create) the linked document' },
  ],
  related: ['04-inspector', '09-boards', '13-review'],
  segments: [
    // ---------------------------------------------------------------- intro
    { chapter: 'Connecting your world',
      say: 'A game world is a web: characters belong to factions, quests send you to places, scenes mention items. Wiki links let you write those connections straight into your text.',
      do: async (r) => {
        await r.atWord('characters');
        await r.hover(node('Characters'), 200);
        await r.atWord('quests');
        await r.hover(node('Quests'), 200);
        await r.atWord('items');
        await r.hover(`${ED} .wikilink:has-text("Tide Lantern")`, 300);
        await r.atWord('connections');
        await r.highlight(`${ED} .wikilink:has-text("Tide Lantern")`, null, { hold: 1.6, wait: false });
      } },
    { say: 'Here in The Inn That Waited, Tide Lantern is a link. It is just the title in double square brackets, so it still reads fine anywhere, even on GitHub.',
      do: async (r) => {
        await r.atWord('Tide');
        await r.zoom(`${ED} .wikilink:has-text("Tide Lantern")`, { scale: 1.9 });
        await r.move(`${ED} .wikilink:has-text("Tide Lantern")`);
        await r.atWord('brackets');
        await r.wait(1000);
        await r.zoomOut();
      } },

    // ---------------------------------------------------------------- typing
    { chapter: 'Typing a link',
      say: 'Let\'s add some. Open the rough notes for Bells Beneath, and click at the end of the paragraph where Mira sleeps in the boat.',
      do: async (r) => {
        await r.atWord('Bells');
        await r.click(node('Bells Beneath'));
        await r.waitFor(`${ED}`);
        await r.page.evaluate(() => document.querySelector('.editor-row .editor-scroll')?.scrollTo({ top: 0 }));
        await r.atWord('end');
        await r.click(`${ED} p >> nth=1`, { offset: { x: 300, y: 50 } });
        await caretEndOf(r, 1);
      } },
    { say: 'Type two opening square brackets, and a list of documents pops up.',
      do: async (r) => {
        await r.atWord('Type');
        await r.type(' She should ask ', { delay: 45 });
        await r.atWord('brackets');
        await r.type('[[', { delay: 120 });
        await r.waitFor(SUGGEST);
        await r.atWord('list');
        await r.highlight(SUGGEST, 'Link to…', { hold: 2, wait: false });
        await parkBeside(r, SUGGEST);
      } },
    { say: 'Keep typing to narrow it down. Three letters of Oren leave a short list: his dialogue, his character sheet, and a story beat. Press the down arrow to reach Oren Hask, and return to pick it.',
      do: async (r) => {
        await r.atWord('typing');
        await r.type('Ore', { delay: 140 });
        await r.waitFor(`${SUGGEST} button:has-text("Oren Hask")`);
        await r.zoom(SUGGEST, { scale: 1.6 });
        await parkBeside(r, SUGGEST);
        await r.atWord('dialogue');
        await r.highlight(`${SUGGEST} button:has-text("Oren at the Lodge")`, null, { hold: 1, wait: false });
        await r.atWord('sheet');
        await r.highlight(`${SUGGEST} button:has-text("Oren Hask")`, null, { hold: 1, wait: false });
        await r.atWord('down');
        await r.shortcut('ArrowDown', '↓');
        await r.atWord('return');
        await r.shortcut('Enter', 'Return');
        await r.zoomOut();
      } },
    { say: 'GitScribe finishes the title and closes the brackets for you.',
      do: async (r) => {
        await r.atWord('finishes');
        await r.type(' what the procession means.', { delay: 45 });
        await r.highlight(`${ED} .wikilink:has-text("Oren Hask")`, null, { hold: 1.6, wait: false });
        await r.move(`${ED} .wikilink:has-text("Oren Hask")`);
      } },
    { say: 'Sometimes the sentence needs different words than the title. Add a bar after the title, then the words to show. This links to Sela Marrow. The editor shows the whole thing, but compiled pages and the Lore Wiki show just the ferrywoman.',
      do: async (r) => {
        await r.atWord('different');
        await r.type(' Or go back to ', { delay: 45 });
        await r.atWord('bar');
        await r.type('[[Sela', { delay: 90 });
        await r.press('Enter');
        await r.press('ArrowLeft'); await r.press('ArrowLeft');
        await r.type('|the ferrywoman', { delay: 70 });
        await r.press('ArrowRight'); await r.press('ArrowRight');
        await r.type('.', { delay: 45 });
        await r.atWord('ferrywoman');
        await r.zoom(`${ED} .wikilink:has-text("ferrywoman")`, { scale: 1.8 });
        await r.move(`${ED} .wikilink:has-text("ferrywoman")`);
        await r.wait(900);
        await r.zoomOut();
      } },

    { say: 'If nothing matches, the list says so. Finish with two closing brackets anyway, and you have a link to a document you have not written yet.',
      do: async (r) => {
        await r.atWord('nothing');
        await r.type(' Then follow the [[Choir', { delay: 70 });
        await r.waitFor(`${SUGGEST}:has-text("No match")`);
        await parkBeside(r, SUGGEST);
        await r.zoom(SUGGEST, { scale: 1.6 });
        await r.atWord('Finish');
        await r.type(' Below]]', { delay: 80 });
        await r.zoomOut();
        await r.atWord('written');
        await r.type('.', { delay: 45 });
        await r.move(`${ED} .wikilink.broken:has-text("Choir Below")`);
      } },

    // ---------------------------------------------------------------- following
    { chapter: 'Following links',
      say: 'To follow a link, hold command and click it.',
      do: async (r) => {
        // App bug workaround: near the bottom of the window, the mousedown puts the caret inside the
        // link, the [[ suggestion list opens upward under the pointer, and the click lands on it.
        await r.page.evaluate(() => [...document.querySelectorAll('.editor-row .ProseMirror .wikilink')].find((e) => e.textContent.includes('Oren Hask'))?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
        await r.wait(500);
        await r.hover(`${ED} .wikilink:has-text("Oren Hask")`, 300);
        await r.atWord('command');
        await r.click(`${ED} .wikilink:has-text("Oren Hask")`, { modifiers: ['Meta'] });
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'Oren Hask');
      } },
    { say: 'That opens Oren\'s character sheet. On Windows and Linux, it is control-click.',
      do: async (r) => {
        await r.atWord('opens');
        await r.highlight('.doc-title', null, { hold: 1.6, wait: false });
        await r.move('.doc-title');
        await r.atWord('Windows');
        await r.note('Windows and Linux: Ctrl-click a link', 3);
      } },

    // ---------------------------------------------------------------- missing links
    { chapter: 'Missing links',
      say: 'Links can point at documents that do not exist yet. Open Ledger of the Drowned, and look for the red one.',
      do: async (r) => {
        await r.atWord('Ledger');
        await r.click(node('Ledger of the Drowned'));
        await r.waitFor(`${ED} .wikilink.broken`);
        await r.atWord('red');
        await r.move(`${ED} .wikilink.broken`);
      } },
    { say: 'The Sunken Archive is red with a dotted underline, because there is no document with that title. Maybe you have not written it yet, or maybe it is a typo.',
      do: async (r) => {
        await r.atWord('Sunken');
        await r.zoom(`${ED} .wikilink.broken`, { scale: 1.9 });
        await r.atWord('typo');
        await r.zoomOut();
      } },
    { say: 'To find every broken link at once, open the Problems board. It lists both of them: the archive, and the Choir Below we typed a minute ago. Click one to open the document that contains it.',
      do: async (r) => {
        await r.atWord('Problems');
        await r.click('.boards-nav .node:has-text("Problems")');
        await r.waitFor('button.problem');
        await r.atWord('both');
        await r.highlight('button.problem:has-text("Sunken Archive")', null, { hold: 1.4, wait: false });
        await r.move('button.problem:has-text("Sunken Archive")');
        await r.atWord('Choir');
        await r.highlight('button.problem:has-text("Choir Below")', null, { hold: 1.4, wait: false });
        await r.move('button.problem:has-text("Choir Below")');
        await r.atWord('Click');
        await r.click('button.problem:has-text("Sunken Archive")');
        await r.waitFor(`${ED} .wikilink.broken`);
        await r.page.evaluate(() => document.querySelector('.editor-row .ProseMirror .wikilink.broken')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      } },
    { say: 'If it is a place you meant to write up, command-click it. GitScribe offers to create it in your Ideas folder, and opens it, ready to fill in.',
      do: async (r) => {
        await r.atWord('command');
        await r.click(`${ED} .wikilink.broken`, { modifiers: ['Meta'] });
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'The Sunken Archive');
        await r.atWord('Ideas');
        await r.highlight(node('The Sunken Archive'), 'Created in Ideas', { hold: 2.4, wait: false });
        await r.move(node('The Sunken Archive'));
        await r.atWord('fill');
        await r.move('.doc-title');
      } },
    { say: 'Go back to the ledger, and the link has turned gold. One problem fixed.',
      do: async (r) => {
        await r.atWord('back');
        await r.click(node('Ledger of the Drowned'));
        await r.waitFor(`${ED} .wikilink:has-text("Sunken Archive"):not(.broken)`);
        await r.atWord('gold');
        await r.highlight(`${ED} .wikilink:has-text("Sunken Archive")`, null, { hold: 1.6, wait: false });
        await r.move(`${ED} .wikilink:has-text("Sunken Archive")`);
        await r.atWord('fixed');
        await r.hover('.boards-nav .node:has-text("Problems")', 300);
      } },

    // ---------------------------------------------------------------- fields & relationships
    { chapter: 'Fields and relationships',
      say: 'Not every link lives in the text. Open Mira Vale. In the inspector, her Faction field names The Lamplighters, and that counts as a link too, just like the POV character of a scene, or the giver of a quest.',
      do: async (r) => {
        await r.atWord('Mira');
        await r.click(node('Mira Vale'));
        await r.waitFor(field('Faction'));
        await r.atWord('Faction');
        await r.highlight(field('Faction'), 'Link field', { hold: 2.4, wait: false });
        await r.move(field('Faction') + ' input');
      } },
    { say: 'Links ignore capital letters, and they also match a character\'s speaker ID, so a link to MIRA in a dialogue note still finds her.',
      do: async (r) => {
        await r.atWord('capital');
        await r.hover(field('Faction') + ' input', 300);
        await r.atWord('speaker');
        await r.highlight(field('Speaker ID'), 'Speaker ID', { hold: 2.4, wait: false });
        await r.move(field('Speaker ID') + ' input');
      } },
    { say: 'Characters also have relationships, written as a name, a colon, and how they are related. Let\'s add one: Sister Ilse, rival.',
      do: async (r) => {
        await r.atWord('relationships');
        await r.highlight(field('Relationships'), 'Relationships', { hold: 2.4, wait: false });
        await r.move(field('Relationships'));
        await r.atWord('add');
        await r.click(field('Relationships') + ' .chips input');
        await r.type('Sister Ilse: rival', { delay: 60 });
        await r.atWord('rival');
        await r.press('Enter');
      } },

    // ---------------------------------------------------------------- links tab
    { chapter: 'The Links tab',
      say: 'Now open the Links tab. It shows every connection for this document, in both directions.',
      do: async (r) => {
        await r.wait(900);
        await r.atWord('Links');
        await r.click(tab('Links'));
        await r.waitFor('.inspector .link-row');
        await r.atWord('both');
        await r.highlight('.inspector-body', null, { hold: 2, wait: false });
        await r.move({ x: 1130, y: 300 });
      } },
    { say: 'Linked from lists every document that points at Mira: scenes that mention her, and characters who name her in their relationships. Writers call these backlinks, and they answer questions like: which scenes is Mira actually in?',
      do: async (r) => {
        await r.atWord('Linked');
        await r.zoom('.inspector-body', { scale: 1.5 });
        await r.move('.inspector label.label:has-text("Linked from")');
        await r.atWord('scenes');
        await r.hover('.inspector .link-row:has-text("mentioned in text") >> nth=0', 400);
        await r.atWord('relationships');
        await r.hover('.inspector .link-row:has-text("relationship") >> nth=0', 400);
      } },
    { say: 'Links to lists where Mira points: her faction, her brother, and the rival we just added. A broken link would show here in red, with a click to create it.',
      do: async (r) => {
        await r.zoomOut();
        await r.atWord('Links');
        await r.page.locator('.inspector label.label:has-text("Links to")').scrollIntoViewIfNeeded();
        await r.move('.inspector label.label:has-text("Links to")');
        await r.atWord('faction');
        await r.hover('.inspector .link-row:has-text("The Lamplighters"):has-text("faction")', 300);
        await r.atWord('brother');
        await r.hover('.inspector .link-row:has-text("Tam Vale"):has-text("brother")', 300);
        await r.atWord('rival');
        await r.highlight('.inspector .link-row:has-text("Sister Ilse"):has-text("rival")', null, { hold: 1.6, wait: false });
        await r.move('.inspector .link-row:has-text("Sister Ilse"):has-text("rival")');
        await r.atWord('broken');
        await r.move({ x: 1130, y: 640 });
      } },
    { say: 'And any row takes you there. Click Tam Vale, and you are on his page.',
      do: async (r) => {
        await r.atWord('Click');
        await r.click('.inspector .link-row:has-text("Tam Vale"):has-text("brother")');
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'Tam Vale');
        await r.atWord('page');
        await r.highlight('.doc-title', null, { hold: 1.4, wait: false });
        await r.move('.doc-title');
      } },

    // ---------------------------------------------------------------- recap
    { chapter: 'Recap',
      say: 'To recap: two square brackets to link, a bar for a label, command-click to follow or to create, and the Links tab to see every connection.',
      do: async (r) => {
        await r.atWord('square');
        await r.hover('.inspector .link-row >> nth=0', 300);
        await r.atWord('Links');
        await r.hover(tab('Links'), 300);
      } },
    { say: 'Next, you will see all of these links come together on the boards: a relationship map, a quest flow, and more.',
      do: async (r) => {
        await r.atWord('boards');
        await r.hover('.boards-nav .node:has-text("Relationships")', 600);
      } },
  ],
};
