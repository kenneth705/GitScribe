const row = (n) => `.strings tbody tr >> nth=${n}`;
const cell = (n, what) => `${row(n)} >> ${what}`;
const TEXT = 'textarea.text';
const NOTES = 'textarea[placeholder="Notes for translators…"]';
const ID = 'input.cell.mono';
const LEN = '.len';
const field = (label) => `.inspector div:has(> label.label:text-is("${label}"))`;
// Row indexes in Strings/ui-and-item-strings.md
const NEW_GAME = 1, MAIN_TITLE = 0, SELA = 9, ILSE = 10, NEW_ROW = 11;

async function replaceIn(r, sel, text) {
  await r.click(sel);
  await r.press('Meta+a');
  await r.type(text);
}

export default {
  number: 12,
  title: 'String tables and localisation',
  summary: 'Keep menu text, item names and barks in a spreadsheet-style table with character limits, then export it for translators and the engine.',
  setup: { project: 'demo' },
  before: async (r) => {
    for (let i = 0; i < 3; i++) {
      await r.open('Strings/ui-and-item-strings.md');
      if (await r.waitFor('.strings tbody tr', { timeout: 8000 }).then(() => true, () => false)) break;
    }
    await r.page.click('.topbar .icon-btn[title="Inspector (⌥⌘I)"]'); // close the inspector so the ID column has room
    await r.wait(400);
  },
  takeaways: [
    'A string table holds UI text, item names, tutorial prompts and barks: one row per string, with an ID the engine looks up.',
    'Set a default character limit in the inspector, and override it per row in the Length column.',
    'Rows over their limit, duplicate IDs and empty text are flagged as problems straight away.',
    'Add string numbers the new ID after the last one; spaces in IDs become underscores.',
    'Export CSV (every column) for the localisation team, or JSON (ID to text) for the engine.',
  ],
  shortcuts: [],
  related: ['11-dialogue', '13-review', '14-compile'],
  segments: [
    { chapter: 'What a string table is',
      say: "Not all game text lives in scenes and dialogue. Menu labels, item names, tutorial prompts and barks all need writing, checking, and handing to translators. That's what string tables are for.",
      do: async (r) => {
        await r.atWord('menu'); await r.hover(cell(NEW_GAME, TEXT), 100);
        await r.atWord('item'); await r.hover(cell(4, TEXT), 100);
        await r.atWord('tutorial'); await r.hover(cell(8, TEXT), 100);
        await r.atWord('barks'); await r.hover(cell(SELA, TEXT), 100);
        await r.atWord('string');
        await r.highlight('.strings-scroll', null, { hold: 1.8, wait: false });
      } },
    { say: "Keeping them next to your story keeps the voice consistent, and you decide what a label says, not whoever happens to be wiring up the menu.",
      do: async (r) => {
        await r.atWord('voice');
        await r.hover(cell(SELA, TEXT), 300);
        await r.atWord('label');
        await r.hover(cell(3, TEXT), 300);
      } },
    { say: 'Each row is one string: an ID the game engine looks up, the text the player sees, a note on where it appears, and its length.',
      do: async (r) => {
        await r.atWord('ID'); await r.highlight('.strings thead th >> nth=0', null, { hold: 1, wait: false });
        await r.atWord('text'); await r.highlight('.strings thead th >> nth=1', null, { hold: 1, wait: false });
        await r.atWord('where'); await r.highlight('.strings thead th >> nth=2', null, { hold: 1, wait: false });
        await r.atWord('length'); await r.highlight('.strings thead th >> nth=3', null, { hold: 1.2 });
      } },
    { say: "Like every document in GitScribe, it's saved in your project, so every change is tracked and synced with the rest of your writing.",
      do: async (r) => {
        await r.atWord('saved');
        await r.hover('.special-head .doc-title', 300);
        await r.atWord('tracked');
        await r.hover('.statusbar', 300);
      } },

    { chapter: 'Editing strings',
      say: "Click any cell to edit it, like a spreadsheet. Let's give the New Game button a stronger line: Cross the Water.",
      do: async (r) => {
        await r.atWord('click');
        await r.hover(cell(NEW_GAME, TEXT), 200);
        await r.atWord('cross', { offset: -0.3 });
        await replaceIn(r, cell(NEW_GAME, TEXT), 'Cross the Water');
      } },
    { say: 'The length updates as you type, counting every character the player sees, spaces and punctuation included. The little bar shows how close you are to the limit.',
      do: async (r) => {
        await r.atWord('length');
        await r.zoom(cell(NEW_GAME, LEN), { scale: 1.8 });
        await r.wait(1800);
        await r.zoomOut();
      } },
    { say: 'Context and Notes are for translators. A note like "verb phrase, keep it short" saves them a guess.',
      do: async (r) => {
        await r.atWord('notes');
        await r.click(cell(NEW_GAME, NOTES));
        await r.atWord('verb');
        await r.type('Verb phrase on a button; keep it short');
      } },

    { chapter: 'Character limits',
      say: "Limits matter because menus and speech bubbles don't stretch, and translations often run longer than English.",
      do: async (r) => {
        await r.atWord('limits');
        await r.highlight('.strings thead th >> nth=3', null, { hold: 2.2, wait: false });
      } },
    { say: "Open the inspector. This table's default limit is forty characters, set in the Default char limit field.",
      do: async (r) => {
        await r.atWord('open');
        await r.click('.topbar .icon-btn[title="Inspector (⌥⌘I)"]');
        await r.waitFor('.inspector');
        await r.atWord('default');
        await r.highlight(field('Default char limit'), 'Default limit', { hold: 2.6 });
      } },
    { say: 'The table also has a status, In Review here, just like any other document, so it shows up on the Review board with the rest.',
      do: async (r) => {
        await r.atWord('status');
        await r.highlight('.inspector select >> nth=0', 'Status', { hold: 2.2 });
      } },
    { say: 'Close the inspector again for room. Any row can set its own limit in the Length column. The main title, for example, is capped at twenty-four.',
      do: async (r) => {
        await r.atWord('close');
        await r.click('.topbar .icon-btn[title="Inspector (⌥⌘I)"]');
        await r.wait(300);
        await r.atWord('own');
        await r.zoom(cell(MAIN_TITLE, LEN), { scale: 1.8 });
        await r.atWord('title');
        await r.highlight(cell(MAIN_TITLE, 'input.cell.lim'), null, { hold: 1.6 });
        await r.zoomOut();
      } },
    { say: "Now look at Ilse's bark at the bottom. It's sixty-seven characters against a limit of forty-eight, so the row turns red.",
      do: async (r) => {
        await r.atWord('bark');
        await r.hover(cell(ILSE, TEXT), 200);
        await r.atWord('sixty');
        await r.zoom(cell(ILSE, LEN), { scale: 1.7 });
        await r.wait(900);
        await r.zoomOut();
        await r.atWord('red');
        await r.highlight(row(ILSE), null, { hold: 1.4 });
      } },
    { say: 'The problem count at the top flags it too. And the Problems board lists it alongside every other issue in the project. Click it to jump straight back.',
      do: async (r) => {
        await r.atWord('problem');
        await r.highlight('.strings .dialogue-bar .problems', null, { hold: 1.4, wait: false });
        await r.atWord('board');
        await r.click('.boards-nav .node:has-text("Problems")');
        await r.waitFor('.problem:has-text("BARK_ILSE_SPOTTED")');
        await r.highlight('.problem:has-text("BARK_ILSE_SPOTTED")', null, { hold: 1.6, wait: false });
        await r.atWord('click');
        await r.click('.problem:has-text("BARK_ILSE_SPOTTED")');
        await r.waitFor('.strings tbody tr');
        await r.wait(300);
      } },
    { say: 'Fix it the way a writer would: cut the line. The bell hears you, little lamp. Come down.',
      do: async (r) => {
        await r.atWord('cut', { offset: 0.2 });
        await replaceIn(r, cell(ILSE, TEXT), 'The bell hears you, little lamp. Come down.');
      } },
    { say: "Forty-three characters. It fits, and the problem is gone.",
      do: async (r) => {
        await r.atWord('forty');
        await r.zoom(cell(ILSE, LEN), { scale: 1.7 });
        await r.wait(700);
        await r.zoomOut();
        await r.atWord('gone');
        await r.highlight('.strings .dialogue-bar .problems', 'No problems', { hold: 1.6 });
      } },

    { chapter: 'Adding strings and IDs',
      say: "Now let's add a bark. Add string puts a new row at the bottom, with the cursor ready.",
      do: async (r) => {
        await r.atWord('add');
        await r.click('.strings .dialogue-bar button:has-text("Add string")');
        await r.waitFor(cell(NEW_ROW, TEXT));
      } },
    { say: 'An empty row is flagged with a warning, so a stubbed-out string never slips through. Type the line.',
      do: async (r) => {
        await r.atWord('warning');
        await r.highlight('.strings .dialogue-bar .problems', null, { hold: 1.6 });
        await r.atWord('type');
        await r.type('Mind the water, Mira. It remembers.');
      } },
    { say: 'Its ID is numbered after the last one. Give it a proper name instead. Spaces turn into underscores as you type.',
      do: async (r) => {
        await r.atWord('numbered');
        await r.highlight(cell(NEW_ROW, ID), null, { hold: 1.4 });
        await r.atWord('name');
        await replaceIn(r, cell(NEW_ROW, ID), 'BARK OREN WARNING');
      } },
    { say: 'Fill in the context too: who says it, and when it plays.',
      do: async (r) => {
        await r.atWord('context');
        await r.click(cell(NEW_ROW, 'textarea[placeholder="Where it appears"]'));
        await r.type('Oren, as Mira leaves the Lodge at night');
      } },
    { say: "IDs must be unique. Watch what happens if this one clashes with Sela's bark.",
      do: async (r) => {
        await r.atWord('watch');
        await replaceIn(r, cell(NEW_ROW, ID), 'BARK_SELA_WAIT');
        await r.wait(300);
      } },
    { say: 'Both rows clash, and the new one turns red with a duplicate ID problem. In the engine, one would silently replace the other.',
      do: async (r) => {
        await r.atWord('both');
        await r.highlight(cell(SELA, ID), null, { hold: 1.2, wait: false });
        await r.atWord('red');
        await r.highlight(row(NEW_ROW), 'Duplicate ID', { hold: 2 });
      } },
    { say: 'Change it back, and the table is clean again.',
      do: async (r) => {
        await r.atWord('change');
        await replaceIn(r, cell(NEW_ROW, ID), 'BARK_OREN_WARNING');
        await r.atWord('clean');
        await r.highlight('.strings .dialogue-bar .problems', null, { hold: 1.2 });
      } },
    { say: 'The filter finds strings by ID, text or context, which helps once a table grows to hundreds of rows. The cross at the end of a row deletes it.',
      do: async (r) => {
        await r.atWord('filter');
        await r.click('input[placeholder="Filter strings…"]');
        await r.type('bark');
        await r.wait(900);
        await r.atWord('cross');
        await r.hover(`${row(0)} >> .icon-btn[title="Delete this string"]`, 100);
        await r.highlight(`${row(0)} >> .icon-btn[title="Delete this string"]`, null, { hold: 1.4 });
        await r.click('input[placeholder="Filter strings…"]');
        await r.press('Meta+a');
        await r.press('Backspace');
      } },

    { chapter: 'Exporting for localisation',
      say: 'When it\'s time to hand off, open Export. CSV includes every column, for your localisation team\'s spreadsheet or translation tool.',
      do: async (r) => {
        await r.atWord('export');
        await r.click('.strings .dialogue-bar button:has-text("Export")');
        await r.waitFor('.menu');
        await r.atWord('CSV');
        await r.hover('.menu button:has-text("CSV")', 600);
        await r.atWord('translation');
        await r.click('.menu button:has-text("CSV")');
      } },
    { say: 'GitScribe tells you where it saved the file. The CSV keeps the context and notes columns, so translators see everything you wrote for them.',
      do: async (r) => {
        await r.waitFor('.toasts .toast.success');
        await r.highlight('.toasts .toast.success >> nth=-1', null, { hold: 2.4 });
      } },
    { say: 'JSON maps each ID to its text, ready for the engine to load. Export again whenever the text changes; the table stays the source of truth.',
      do: async (r) => {
        await r.atWord('JSON');
        await r.click('.strings .dialogue-bar button:has-text("Export")');
        await r.waitFor('.menu');
        await r.click('.menu button:has-text("JSON")');
        await r.waitFor('.toasts .toast.success:has-text("json")');
        await r.highlight('.toasts .toast.success:has-text("json")', null, { hold: 2.4 });
      } },
    { say: 'A tip: start each ID with its area, like UI, ITEM or BARK, then a short name. Related strings sit together, and the engine team can find any line by its ID.',
      do: async (r) => {
        await r.highlight('.strings thead th >> nth=0', 'ID', { hold: 1.4, wait: false });
        await r.atWord('UI'); await r.hover(cell(MAIN_TITLE, ID), 100);
        await r.atWord('ITEM'); await r.hover(cell(4, ID), 100);
        await r.atWord('BARK'); await r.hover(cell(SELA, ID), 100);
      } },
    { say: 'So: keep your game\'s short text in string tables, set limits so it fits on screen, keep IDs unique, and export whenever the team needs it. Next, we\'ll look at comments, review and problems.',
      do: async (r) => {
        await r.atWord('limits');
        await r.hover(cell(MAIN_TITLE, LEN), 200);
        await r.atWord('IDs');
        await r.hover(cell(NEW_ROW, ID), 200);
        await r.atWord('export');
        await r.hover('.strings .dialogue-bar button:has-text("Export")', 200);
      } },
  ],
};
