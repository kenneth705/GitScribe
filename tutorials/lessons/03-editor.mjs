// Lesson 3: Writing in the editor. Toolbar + Markdown shortcuts, headings/lists/quotes,
// images (paste + drop), autosave, spellcheck, focus mode, split editor, light/dark.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'demo', 'images');
const SCENE = 'Manuscript/Act One/the-inn-that-waited.md';
const ED = '.editor-row .ProseMirror';
const tree = (name) => `.binder-tree .node:has(.name:text-is("${name}"))`;
async function expand(r, name) {
  const tw = r.page.locator(`${tree(name)} .twisty`).first();
  if (await tw.evaluate((el) => el.classList.contains('open'))) { await r.hover(tree(name), 250); return; }
  await r.click(`${tree(name)} .twisty`);
}
/** Screen point at the centre of the nth occurrence of `word` in the main editor. */
async function wordAt(r, word, nth = 0, scope = '') {
  const p = await r.page.evaluate(([w, n, sc]) => {
    const root = document.querySelector('.editor-row .ProseMirror' + (sc ? ' ' + sc : ''));
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let k = 0;
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const re = new RegExp(`\\b${w}\\b`, 'g');
      let m;
      while ((m = re.exec(t.textContent))) {
        if (k++ < n) continue;
        const range = document.createRange();
        range.setStart(t, m.index); range.setEnd(t, m.index + w.length);
        range.startContainer.parentElement.scrollIntoView({ block: 'center' });
        const b = range.getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      }
    }
    return null;
  }, [word, nth, scope]);
  if (!p) throw new Error(`word not found: ${word}`);
  return p;
}
/** Keep the caret area in view after typing at the end of the doc. */
const scrollEnd = (r) => r.page.evaluate(() => { const s = document.querySelector('.editor-row .editor-scroll') || document.querySelector('.editor-scroll'); s.scrollTo({ top: s.scrollHeight, behavior: 'smooth' }); });

export default {
  number: 3,
  title: 'Writing in the editor',
  summary: 'Format text, use Markdown shortcuts, add images, and let autosave handle the rest.',
  before: async (r) => {
    await r.wait(1200); // the app opens its own first document after load; open ours after that
    await r.open(SCENE);
    await r.page.waitForFunction(() => document.querySelector('.editor-row .ProseMirror')?.textContent.includes('Greywater'), null, { timeout: 15000 });
  },
  takeaways: [
    'Select text and use the toolbar or the usual shortcuts (command B, command I) to format it.',
    'Markdown shortcuts work as you type: pound-space for a heading, dash-space for a list, greater-than-space for a quote.',
    'Paste or drag images straight into a document; GitScribe copies them into the project\'s assets folder.',
    'Everything saves itself as you type; the status bar shows Saving and Saved.',
    'Focus mode hides everything but the page; Open in split puts a reference document beside you.',
  ],
  shortcuts: [
    { keys: 'Meta+b', does: 'Bold' },
    { keys: 'Meta+i', does: 'Italic' },
    { keys: 'Meta+u', does: 'Underline' },
    { keys: 'Meta+s', does: 'Save now' },
    { keys: 'Meta+z', does: 'Undo' },
    { keys: 'Meta+Shift+f', does: 'Focus mode (Esc exits)' },
  ],
  related: ['02-binder', '04-inspector', '08-wiki-links'],
  segments: [
    // ---------------------------------------------------------------- formatting
    { chapter: 'Formatting text',
      say: 'The editor is where the writing happens. In this lesson you will format text, add images, and see how GitScribe keeps your work safe while you type. Every scene, character and quest uses this same editor. I have opened a scene from act one, The Inn That Waited.',
      do: async (r) => {
        await r.atWord('editor');
        await r.move(ED, { offset: { x: 300, y: 60 } });
        await r.atWord('images');
        await r.hover('.toolbar .icon-btn[title^="Add image"]', 300);
        await r.atWord('inn');
        await r.hover('.doc-title', 400);
      } },
    { say: 'It works like any word processor. Double-click a word, then use the toolbar to make it bold.',
      do: async (r) => {
        await r.atWord('double');
        await r.dblclick(await wordAt(r, 'stone'));
        await r.atWord('toolbar');
        await r.highlight('.toolbar', 'Toolbar', { hold: 1.4, wait: false });
        await r.atWord('bold');
        await r.click('.toolbar .icon-btn[title^="Bold"]');
      } },
    { say: 'Or use the shortcuts you already know. Command I for italic, command U for underline.',
      do: async (r) => {
        await r.atWord('shortcuts');
        await r.dblclick(await wordAt(r, 'silt'));
        await r.atWord('italic');
        await r.shortcut('Meta+i', 'Italic');
        await r.atWord('underline');
        await r.move(await wordAt(r, 'silt'));
      } },
    { say: 'The toolbar also has headings, lists, quotes, links and dividers, plus undo and redo at the end.',
      do: async (r) => {
        await r.atWord('headings');
        await r.zoom('.toolbar', { scale: 1.5 });
        await r.hover('.toolbar .icon-btn[title="Heading 2"]', 150);
        await r.atWord('lists');
        await r.hover('.toolbar .icon-btn[title="Bulleted list"]', 150);
        await r.atWord('quotes');
        await r.hover('.toolbar .icon-btn[title="Quote"]', 150);
        await r.atWord('links');
        await r.hover('.toolbar .icon-btn[title="Link"]', 150);
        await r.atWord('dividers');
        await r.hover('.toolbar .icon-btn[title="Divider"]', 150);
        await r.atWord('undo');
        await r.hover('.toolbar .icon-btn[title="Undo"]', 300);
        await r.zoomOut();
      } },
    { say: 'And the paragraph button, at the far left, turns any heading or list back into plain text.',
      do: async (r) => {
        await r.atWord('paragraph');
        await r.zoom('.toolbar', { scale: 1.5 });
        await r.hover('.toolbar .icon-btn[title="Paragraph"]', 700);
        await r.atWord('plain');
        await r.zoomOut();
      } },
    { say: 'The code block keeps text exactly as typed, like a line of game data for the engine team. I will undo that for now.',
      do: async (r) => {
        await r.atWord('code');
        await r.editorEnd();
        await scrollEnd(r);
        await r.press('Enter');
        await r.click('.toolbar .icon-btn[title="Code block"]');
        await r.waitFor(`${ED} pre`);
        await r.type('set_flag("inn_supper_seen", true)');
        await scrollEnd(r);
        await r.move(`${ED} pre`);
        await r.atWord('undo');
        await r.shortcut('Meta+z', 'Undo');
        for (let i = 0; i < 4 && (await r.page.locator(`${ED} pre`).count()); i++) await r.press('Meta+z');
        // make sure no empty paragraph or code block is left behind
        await r.page.evaluate(() => { const e = (globalThis).__gitscribe.getState().activeEditor.editor; const d = e.state.doc; const last = d.lastChild; if (last && (last.type.name === 'codeBlock' || (last.type.name === 'paragraph' && !last.textContent))) e.commands.deleteRange({ from: d.content.size - last.nodeSize, to: d.content.size }); });
      } },
    { say: 'The link button links to a web page. To link to another document in your project, like a character or a location, you type two square brackets instead. That gets its own lesson.',
      do: async (r) => {
        await r.atWord('link');
        await r.hover('.toolbar .icon-btn[title="Link"]', 400);
        await r.atWord('another');
        await r.move(await wordAt(r, 'Lantern'));
        await r.atWord('own');
        await r.hover(await wordAt(r, 'Lantern'), 300);
      } },
    { say: 'Undo works on anything you change in the text. Say I bold a word by accident. Command Z undoes it, and shift command Z puts it back.',
      do: async (r) => {
        await r.atWord('bold');
        await r.dblclick(await wordAt(r, 'bread'));
        await r.shortcut('Meta+b', 'Bold');
        await r.atWord('command');
        await r.shortcut('Meta+z', 'Undo');
        await r.atWord('shift');
        await r.shortcut('Meta+Shift+z', 'Redo');
        await r.move(await wordAt(r, 'bread'));
      } },
    // ---------------------------------------------------------------- markdown
    { chapter: 'Markdown shortcuts',
      say: 'Faster still, you can type Markdown and the editor formats it as you go. At the end of the scene, I will add notes for the level designer.',
      do: async (r) => {
        await r.atWord('markdown');
        await r.editorEnd();
        await scrollEnd(r);
        await r.atWord('notes');
        await r.press('Enter');
        await r.move(`${ED} p >> nth=-1`);
      } },
    { say: 'Two pound signs and a space start a heading.',
      do: async (r) => {
        await r.atWord('pound');
        await r.type('## ');
        await r.type('Level notes\n');
        await scrollEnd(r);
      } },
    { say: 'A dash and a space start a bulleted list. Press Enter twice to leave it.',
      do: async (r) => {
        await r.atWord('dash');
        await r.type('- ');
        await r.type('Four bowls, one untouched\nCradle on its side by the hearth\n');
        await r.atWord('twice');
        await r.press('Enter');
        await scrollEnd(r);
      } },
    { say: 'And a greater-than sign makes a quote, handy for a line you want to stand out.',
      do: async (r) => {
        await r.atWord('greater');
        await r.type('> ');
        await r.type('It isn\'t calling for help.');
        await scrollEnd(r);
        await r.atWord('stand');
        await r.move(`${ED} blockquote`);
      } },
    { say: 'Behind the scenes, all of this is saved as plain Markdown, so it reads cleanly in any text editor, or on GitHub.',
      do: async (r) => {
        await r.atWord('markdown');
        r.note('## Level notes\n- Four bowls, one untouched\n> It isn\'t calling for help.', 4);
        await r.hover(`${ED} h2:has-text("Level notes")`, 500);
      } },
    // ---------------------------------------------------------------- images
    { chapter: 'Images',
      say: 'Images go straight into the text. Copy a picture from anywhere, and paste it.',
      do: async (r) => {
        await r.atWord('copy');
        await r.page.evaluate(() => { const e = (globalThis).__gitscribe.getState().activeEditor.editor; e.chain().insertContentAt(e.state.doc.content.size, { type: 'paragraph' }).focus('end').run(); });
        await r.atWord('paste');
        await r.pasteFile(path.join(IMAGES, 'greywater-inn.jpg'));
        await r.waitFor(`${ED} img`);
        await r.wait(300);
        await scrollEnd(r);
      } },
    { say: 'Or drag one in from your desktop. Drop it below the text, and it is added at the end.',
      do: async (r) => {
        await r.atWord('drag');
        await r.dropFile('.editor-row .editor-scroll', path.join(IMAGES, 'mood-lantern-water.jpg'));
        await r.wait(600);
        await scrollEnd(r);
        await r.atWord('end');
        await r.move(`${ED} img >> nth=-1`);
      } },
    { say: 'Either way, GitScribe copies the file into the project\'s assets folder and links to it, so the image travels with your writing when you sync.',
      do: async (r) => {
        await r.atWord('copies');
        r.note('Saved as assets/mood-lantern-water.jpg', 3.5);
        await r.atWord('travels');
        await r.hover(`${ED} img >> nth=-1`, 400);
      } },
    { say: 'Images work this way in every kind of document: concept art in a pitch, a map in a location, reference shots in your research folder.',
      do: async (r) => {
        await r.atWord('concept');
        await r.hover(`${ED} img >> nth=-1`, 300);
        await r.atWord('location');
        await r.hover('.binder-tree .node:has(.name:text-is("World"))', 300);
        await r.atWord('research');
        await r.hover('.binder-tree .node:has(.name:text-is("Research"))', 400);
      } },
    { say: 'One tip: very large images, over five megabytes, make a project slow to sync, so GitScribe reminds you to shrink them.',
      do: async (r) => {
        await r.atWord('large');
        r.note('Images over 5 MB: resize before adding', 3.5);
        await r.hover(`${ED} img >> nth=-1`, 400);
      } },
    // ---------------------------------------------------------------- saving
    { chapter: 'Saving and spelling',
      say: 'Notice there is no save button. Watch the status bar while I add a word. It says Unsaved, then Saved a moment after I stop typing.',
      do: async (r) => {
        await r.atWord('notice');
        await r.click(await wordAt(r, 'hearth', 0, 'ul'));
        await r.page.evaluate(() => { const e = (globalThis).__gitscribe.getState().activeEditor.editor; e.commands.setTextSelection(e.state.selection.$from.end()); e.commands.focus(); });
        await r.atWord('watch');
        await r.zoom('.statusbar span:has-text("Saved")', { scale: 1.6 });
        await r.atWord('add');
        await r.type(', still warm', { delay: 70 });
        await r.move('.statusbar span:has-text("aved")');
        await r.atWord('saved');
        await r.hover('.statusbar span:has-text("aved")', 600);
      } },
    { say: 'If you like the reassurance, command S saves right away. A version is also recorded every few minutes, and whenever you switch to another app, so you can always go back.',
      do: async (r) => {
        await r.atWord('command');
        await r.shortcut('Meta+s', 'Save now');
        await r.atWord('version');
        await r.hover('.statusbar span:has-text("Saved")', 400);
        await r.zoomOut();
      } },
    { say: 'Next to that, the session counter has been adding up the words I typed in this lesson, a small reward for every sitting.',
      do: async (r) => {
        await r.atWord('session');
        await r.zoom('.statusbar .session', { scale: 1.6 });
        await r.hover('.statusbar .session', 800);
        await r.atWord('reward');
        await r.zoomOut();
      } },
    { say: 'Spelling is checked as you write. A misspelled word gets a red underline. Right-click it, and your system\'s spelling menu offers suggestions.',
      do: async (r) => {
        await r.atWord('spelling');
        await r.click(await wordAt(r, 'help', 0, 'blockquote'));
        // caret to the end of the quote line (End scrolls on mac; set it through TipTap)
        await r.page.evaluate(() => { const e = (globalThis).__gitscribe.getState().activeEditor.editor; e.commands.setTextSelection(e.state.selection.$from.end()); e.commands.focus(); });
        await r.type(' The lanturn knows.');
        await r.atWord('red');
        await r.zoom(`${ED} blockquote`, { scale: 1.6 });
        await r.move(await wordAt(r, 'lanturn', 0, 'blockquote'));
        await r.atWord('suggestions');
        await r.wait(600);
      } },
    { say: 'I will just fix it by hand.',
      do: async (r) => {
        await r.atWord('fix');
        await r.dblclick(await wordAt(r, 'lanturn', 0, 'blockquote'));
        await r.type('lantern');
        await r.zoomOut();
      } },
    // ---------------------------------------------------------------- focus + split
    { chapter: 'Focus, split and theme',
      say: 'When you just want to write, press shift command F for focus mode. The binder, inspector and toolbar disappear, and only the page is left. Press Escape to come back, or use the circle button in the top bar.',
      do: async (r) => {
        await r.atWord('shift');
        await r.shortcut('Meta+Shift+f', 'Focus mode');
        await r.atWord('page');
        await r.move(ED, { offset: { x: 300, y: 120 } });
        await r.atWord('escape');
        await r.shortcut('Escape', 'Exit focus');
        await r.atWord('circle');
        await r.hover('.topbar .icon-btn[title^="Focus mode"]', 500);
      } },
    { say: 'To write with a reference beside you, right-click another document in the binder, like Mira Vale, and choose Open in split.',
      do: async (r) => {
        await expand(r, 'Characters');
        await r.atWord('right');
        await r.rightClick(tree('Mira Vale'));
        await r.atWord('open');
        await r.click('.menu button:has-text("Open in split")');
        await r.waitFor('.split-pane');
      } },
    { say: 'Now her voice notes sit next to your scene, and both sides are fully editable. The toolbar follows your cursor, so it formats whichever side you clicked last. Close the split when you are done.',
      do: async (r) => {
        await r.atWord('voice');
        await r.page.evaluate(() => { const h = [...document.querySelectorAll('.split-pane h2')].find((e) => e.textContent.includes('Voice')); h?.scrollIntoView({ block: 'start' }); });
        await r.highlight('.split-pane', 'Split', { hold: 1.8, wait: false });
        await r.move('.split-pane .ProseMirror');
        await r.atWord('toolbar');
        await r.hover('.toolbar', 500);
        await r.atWord('close');
        await r.click('.split-pane [title="Close split"]');
      } },
    { say: 'And if you prefer writing on a light page, the sun button switches the whole app to a light theme. GitScribe remembers your choice. I will switch back to dark.',
      do: async (r) => {
        await r.atWord('sun');
        await r.click('.topbar .icon-btn[title="Light theme"]');
        await r.atWord('light');
        await r.move('.doc-title', { offset: { x: 300, y: 160 } });
        await r.atWord('dark');
        await r.click('.topbar .icon-btn[title="Dark theme"]');
      } },
    { say: 'That is the editor: formatting, Markdown shortcuts, images, and saving you never have to think about. Next, we will look at the inspector and the details behind each document.',
      do: async (r) => {
        await r.atWord('formatting');
        await r.hover('.toolbar', 300);
        await r.atWord('inspector');
        await r.move('aside.inspector', { offset: { x: 150, y: 120 } });
      } },
  ],
};
