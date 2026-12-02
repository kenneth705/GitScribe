// Lesson 7: Snapshots and history, on Manuscript/Act One/the-flooded-stair.md (4 versions).
const STAIR = 'Manuscript/Act One/the-flooded-stair.md';
const TAB = '.inspector-tabs button:has-text("History")';
const item = (t) => `.inspector .history-item:has-text("${t}")`;
const snap = (t) => `.inspector .history-item.snap:has-text("${t}")`;
const NAME = '.inspector input.field[placeholder^="Name"]';
const ED = '.editor-row .ProseMirror';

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

/** Ring a piece of the word diff and park the pointer in the gutter beside it, off the text. */
async function pointAt(r, sel, hold = 1.4) {
  const b = await r.box(sel);
  await r.highlight(sel, null, { hold, wait: false });
  await r.move({ x: 974, y: b.y + b.height / 2 });
}

/** Drag-select `text` inside the element `sel` (scrolling it into view first). */
async function dragSelect(r, sel, text) {
  const pts = await r.page.evaluate(([sel, text]) => {
    const box = document.querySelector(sel);
    const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.textContent.indexOf(text);
      if (i < 0) continue;
      const rg = document.createRange();
      rg.setStart(n, i); rg.setEnd(n, i + text.length);
      let rr = rg.getBoundingClientRect();
      const bb = box.getBoundingClientRect();
      box.scrollTop += rr.top - bb.top - bb.height / 3;
      const rects = [...rg.getClientRects()];
      const a = rects[0], z = rects[rects.length - 1];
      return [a.left + 1, a.top + a.height / 2, z.right - 1, z.top + z.height / 2];
    }
    return null;
  }, [sel, text]);
  if (!pts) throw new Error('text not found: ' + text);
  await r.move({ x: pts[0], y: pts[1] });
  await r.wait(150);
  r.log({ type: 'press', x: pts[0], y: pts[1] });
  await r.page.mouse.down();
  await r.move({ x: pts[2], y: pts[3] }, { duration: 0.9 });
  await r.page.mouse.up();
  r.log({ type: 'release', x: pts[2], y: pts[3] });
  await r.wait(200);
}

export default {
  number: 7,
  title: 'Snapshots and history',
  summary: 'Every version of every document is kept. Name the important ones, compare, and roll back.',
  setup: { project: 'demo' },
  before: async (r) => {
    await ensureViewport(r);
    // Other recordings run at the same time and can steal window focus; a blur auto-commit
    // in the middle of this lesson would swallow the edits we snapshot. Keep the 3-minute
    // timer and quit commits; only drop the on-blur commit for this recording.
    await r.app.evaluate(({ BrowserWindow, ipcMain }) => {
      const w = BrowserWindow.getAllWindows()[0];
      for (const l of w.listeners('blur')) if (/ommit/.test(String(l))) w.removeListener('blur', l);
      ipcMain.removeAllListeners('gs:blur');
    });
    await openDoc(r, STAIR);
    await r.store((s) => s.set({ inspectorTab: 'info' }));
  },
  takeaways: [
    'GitScribe saves as you type, and records a version of your project every few minutes, when you switch to another app, and when you quit. You never have to think about it.',
    'The History tab in the inspector lists every version of the open document, newest first, with who saved it and when.',
    'A snapshot is a named version. Take one before a big rewrite so it is easy to find later.',
    'Click any version to see what changed since then (green added, red removed), or read the old text in full.',
    'Restore this version brings old text back, and takes a safety snapshot first, so a restore can always be undone.',
  ],
  shortcuts: [
    { keys: 'Meta+s', does: 'Save now (normally not needed)' },
    { keys: 'Enter', does: 'Save the snapshot name you typed' },
  ],
  related: ['04-inspector', '13-review', '15-sync'],
  segments: [
    // ---------------------------------------------------------------- intro
    { chapter: 'Every version, kept',
      say: 'Every writer has deleted a paragraph and wanted it back a week later. In GitScribe, you can always get it back. This lesson shows you where your old versions live, how to name the important ones, and how to bring one back.',
      do: async (r) => {
        await r.atWord('deleted');
        await r.hover(`${ED} p >> nth=3`, 400);
        await r.atWord('always');
        await r.highlight(TAB, null, { hold: 1.6, wait: false });
        await r.move(TAB);
        await r.atWord('name');
        await r.move({ x: 640, y: 360 });
      } },
    { say: 'We will use The Flooded Stair, a scene that has been through a few drafts already.',
      do: async (r) => {
        await r.atWord('Flooded');
        await r.highlight('.doc-title', null, { hold: 1.6, wait: false });
        await r.move('.doc-title');
        await r.atWord('drafts');
        await r.hover('.binder-tree .node.sel', 300);
      } },

    // ---------------------------------------------------------------- automatic
    { chapter: 'Automatic saves',
      say: 'First, the part you never have to do. Everything you type is saved to disk about a second after you pause. Look at the status bar: Saved.',
      do: async (r) => {
        await r.click(`${ED} p >> nth=0`);
        await caretEndOf(r, 0);
        await r.atWord('type');
        await r.type(' Rain needled the slates.', { delay: 45 });
        await r.page.waitForFunction(() => /Saved/.test(document.querySelector('.statusbar')?.textContent || ''), null, { timeout: 8000 });
        await r.atWord('status');
        await r.zoom('.statusbar span:text-is("Saved")', { scale: 1.8 });
        await r.move('.statusbar span:text-is("Saved")');
        await r.atWord('Saved');
        await r.wait(900);
        await r.zoomOut();
      } },
    { say: 'If you like to be sure, {{command S|⌘S}} saves right away, but you never need it.',
      do: async (r) => {
        await r.atWord('command');
        await r.shortcut('Meta+s', 'Save now');
        await r.atWord('never');
        await r.hover('.statusbar span:text-is("Saved")', 300);
      } },
    { say: 'On top of that, GitScribe records a version of the whole project every few minutes, whenever you switch to another app, and when you quit. No buttons, and no need to know anything about git.',
      do: async (r) => {
        await r.atWord('version');
        await r.click(TAB);
        await r.waitFor('.inspector .history-item');
        await r.atWord('minutes');
        await r.highlight('.inspector .hint >> nth=0', 'Automatic', { hold: 2.6, wait: false });
        await r.move('.inspector .hint >> nth=0');
        await r.atWord('quit');
        await r.hover('.inspector .history-item >> nth=0', 300);
      } },
    { say: 'Those versions are listed here, newest first. Each one shows what was saved, when, and who saved it. This scene has four versions so far.',
      do: async (r) => {
        await r.atWord('listed');
        await r.waitFor(item('Polish'));
        await r.zoom('.inspector-body', { scale: 1.5 });
        await r.move(item('Polish'));
        await r.atWord('when');
        await r.hover(item('Polish') + ' .when', 400);
        await r.atWord('four');
        await r.hover(item('First drafts'), 400);
        await r.zoomOut();
      } },

    // ---------------------------------------------------------------- snapshots
    { chapter: 'Named snapshots',
      say: 'The camera icon marks a snapshot: a version with a name you chose, like First draft. Snapshots are save points that are easy to find again.',
      do: async (r) => {
        await r.atWord('camera');
        await r.zoom(snap('First draft'), { scale: 1.9 });
        await r.move(snap('First draft'));
        await r.atWord('First');
        await r.wait(1200);
        await r.zoomOut();
      } },
    { say: 'Let\'s make a change worth naming. Priya asked for one more sense in the second paragraph, so let\'s add a smell.',
      do: async (r) => {
        await r.atWord('second');
        await r.click(`${ED} p >> nth=1`);
        await caretEndOf(r, 1);
        await r.atWord('smell');
        await r.type(' It smelled of brine and old lamp oil.', { delay: 45 });
      } },
    { say: 'Now type a name in the snapshot box, something your future self will understand, and press return.',
      do: async (r) => {
        await r.atWord('name');
        await r.click(NAME);
        await r.type('Added brine and lamp oil', { delay: 50 });
        await r.atWord('return');
        await r.press('Enter');
        await r.waitFor(snap('Added brine'));
      } },
    { say: 'The new snapshot goes to the top of the list. A good habit is to take one before any big rewrite, or before you send a scene out for review.',
      do: async (r) => {
        await r.wait(500); // let the list settle after the new item lands
        await r.atWord('top');
        await r.highlight(snap('Added brine'), 'Your snapshot', { hold: 2.2, wait: false });
        await r.move(snap('Added brine'));
        await r.atWord('rewrite');
        await r.hover(`${ED} p >> nth=4`, 300);
      } },

    { say: 'One detail: a snapshot saves the whole project, not just this scene. Each document\'s History tab simply lists the versions in which that document changed.',
      do: async (r) => {
        await r.atWord('whole');
        await r.hover('.binder-tree', 400);
        await r.atWord('History');
        await r.hover(TAB, 400);
        await r.atWord('changed');
        await r.hover(item('First drafts'), 300);
      } },

    // ---------------------------------------------------------------- compare
    { chapter: 'Comparing versions',
      say: 'Click any version to compare it with the text you have now. Here is the first draft.',
      do: async (r) => {
        await r.atWord('Click');
        await r.hover(snap('First draft'), 300);
        await r.atWord('first');
        await r.click(snap('First draft'));
        await r.waitFor('.inspector .field.diff');
      } },
    { say: 'Changes since shows every word that is different. Green is what you have added since then, and red, struck through, is what you have taken out.',
      do: async (r) => {
        await r.atWord('Changes');
        await r.zoom('.inspector .field.diff', { scale: 1.7 });
        await r.move('.inspector .segmented button:has-text("Changes since")');
        await r.atWord('Green');
        await pointAt(r, '.inspector .field.diff ins >> nth=0');
        await r.atWord('red');
        await pointAt(r, '.inspector .field.diff del >> nth=0');
      } },
    { say: 'You can see the whole revision at a glance: the ferry now leaves without waiting, the dark feels like cloth, and the last line has its bell.',
      do: async (r) => {
        await r.atWord('ferry');
        await pointAt(r, '.inspector .field.diff ins >> nth=0', 1.2);
        await r.atWord('cloth');
        await pointAt(r, '.inspector .field.diff ins:has-text("cloth")', 1.2);
        await r.atWord('bell');
        await r.page.evaluate(() => { const d = document.querySelector('.inspector .field.diff'); d.scrollTo({ top: d.scrollHeight, behavior: 'smooth' }); });
        await r.wait(500);
        await pointAt(r, '.inspector .field.diff ins:has-text("bell") >> nth=-1', 1.2).catch(() => {});
      } },
    { say: 'Switch to Old text to read that version as it was, without the markup.',
      do: async (r) => {
        await r.atWord('Old');
        await r.click('.inspector .segmented button:has-text("Old text")');
        await r.atWord('read');
        await r.move({ x: 974, y: 520 });
        await r.zoomOut();
      } },
    { say: 'You can compare against any version, not just snapshots. Click After Priya\'s notes to see exactly what the last polish pass changed: a couple of lines, and the smell we just added.',
      do: async (r) => {
        await r.atWord('any');
        await r.hover(item('Polish'), 300);
        await r.atWord('After');
        await r.click(snap("Priya's notes"));
        await r.click('.inspector .segmented button:has-text("Changes since")');
        await r.waitFor('.inspector .field.diff ins');
        await r.atWord('lines');
        await r.zoom('.inspector .field.diff', { scale: 1.7 });
        await pointAt(r, '.inspector .field.diff ins >> nth=0');
        await r.atWord('smell');
        await pointAt(r, '.inspector .field.diff ins:has-text("brine")').catch(() => {});
      } },
    { say: 'Back on the first draft, switch to Old text again and you can pick out a single line.',
      do: async (r) => {
        await r.zoomOut();
        await r.atWord('first');
        await r.click(snap('First draft'));
        await r.atWord('Old');
        await r.click('.inspector .segmented button:has-text("Old text")');
        await r.zoom('.inspector .field.diff', { scale: 1.7 });
      } },
    { say: 'This is handy when you only want one line back. Say you miss the moment where Mira counts the steps. Select that sentence here, and copy it with {{command C|⌘C}}.',
      do: async (r) => {
        await r.atWord('counts');
        await r.atWord('Select');
        await dragSelect(r, '.inspector .field.diff', 'She counted the steps she could see.');
        await r.atWord('command');
        await r.shortcut('Meta+c', 'Copy');
      } },
    { say: 'Then click where it belongs in the scene, and paste with {{command V|⌘V}}. No restore needed.',
      do: async (r) => {
        await r.zoomOut();
        await r.atWord('click');
        await r.click(`${ED} p:has-text("Eleven dry steps")`, { offset: { x: 4, y: 12 } });
        await r.page.evaluate(() => {
          const e = globalThis.__gitscribe.getState().activeEditor.editor;
          let pos = 0, found = -1;
          e.state.doc.forEach((node, offset) => { if (found < 0 && node.textContent.startsWith('Eleven dry steps')) found = offset; });
          e.commands.focus(found + 1);
        });
        await r.atWord('command');
        await r.shortcut('Meta+v', 'Paste');
        await r.type(' ', { delay: 40 });
        await r.wait(300);
        await r.highlight(`${ED} p:has-text("She counted the steps")`, null, { hold: 1.8, wait: false });
        await r.move({ x: 960, y: (await r.box(`${ED} p:has-text("She counted the steps")`)).y + 10 });
      } },

    // ---------------------------------------------------------------- restore
    { chapter: 'Restoring',
      say: 'Now the rescue. Say you get carried away and cut the whole last paragraph.',
      do: async (r) => {
        await r.click('.inspector button:has-text("Close")');
        await r.atWord('cut');
        await r.click(`${ED} p >> nth=-1`, { count: 3 });
        await r.wait(400);
        await r.press('Backspace');
        await r.press('Backspace');
      } },
    { say: 'A day later, you miss it. Click your snapshot, and the comparison shows the missing paragraph in red.',
      do: async (r) => {
        await r.wait(900); // autosave
        await r.atWord('snapshot');
        await r.click(snap('Added brine'));
        await r.waitFor('.inspector .field.diff del');
        await r.atWord('red');
        await r.zoom('.inspector .field.diff', { scale: 1.6 });
        await r.page.evaluate(() => { const d = document.querySelector('.inspector .field.diff'); d.scrollTo({ top: d.scrollHeight, behavior: 'smooth' }); });
        await r.hover('.inspector .field.diff del >> nth=-1', 600);
      } },
    { say: 'Restore this version puts that text back in the editor. GitScribe asks you to confirm first.',
      do: async (r) => {
        await r.zoomOut();
        await r.atWord('Restore');
        await r.highlight('.inspector button:has-text("Restore this version")', 'Restore', { hold: 1.4 });
        await r.atWord('confirm');
        await r.click('.inspector button:has-text("Restore this version")');
        await r.waitFor(item('Before restoring'));
        await r.hover(`${ED} p >> nth=-1`, 300);
      } },
    { say: 'The last paragraph is back, and the smell you added is still there, because that is the version you saved. The sentence we pasted afterwards is gone, but the safety snapshot you are about to meet still has it.',
      do: async (r) => {
        await r.atWord('paragraph');
        await r.highlight(`${ED} p >> nth=-1`, null, { hold: 1.6, wait: false });
        await r.move(`${ED} p >> nth=-1`);
        await r.atWord('smell');
        await r.move(`${ED} p:has-text("brine and old lamp oil")`);
      } },
    { say: 'Look at the list. Before restoring, GitScribe quietly took a safety snapshot of the text you had. So even a restore can be undone: click that snapshot and restore it.',
      do: async (r) => {
        await r.atWord('list');
        await r.move(item('Before restoring'));
        await r.atWord('safety');
        await r.highlight(item('Before restoring'), 'Safety snapshot', { hold: 2.6, wait: false });
        await r.atWord('undone');
        await r.zoom(item('Before restoring'), { scale: 1.8 });
        await r.wait(1200);
        await r.zoomOut();
      } },
    { say: 'Nothing in history is ever thrown away, and it all travels with the project when you sync, so your teammates see the same history.',
      do: async (r) => {
        await r.atWord('history');
        await r.hover('.inspector .history-item >> nth=-1', 300);
        await r.atWord('sync');
        await r.hover('.topbar .sync-btn', 500);
      } },

    // ---------------------------------------------------------------- recap
    { chapter: 'Recap',
      say: 'So: GitScribe saves and records versions for you. Name the moments that matter with a snapshot, click any version to compare, and restore without fear.',
      do: async (r) => {
        await r.atWord('saves');
        await r.hover('.statusbar span:text-is("Saved")', 300);
        await r.atWord('snapshot');
        await r.hover(NAME, 300);
        await r.atWord('compare');
        await r.hover(snap('First draft'), 300);
        await r.atWord('restore');
        await r.hover(item('Before restoring'), 300);
      } },
    { say: 'In the next lesson, you will connect your documents with wiki links, so characters, places and quests point to each other.',
      do: async (r) => {
        await r.atWord('wiki');
        await r.hover(`${ED} .wikilink >> nth=0`, 600);
      } },
  ],
};
