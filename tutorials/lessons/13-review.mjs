// Lesson 13: comments, the Review board, Locked status and the Problems board.
const STAIR = 'Manuscript/Act One/the-flooded-stair.md';
const tab = (name) => `.inspector-tabs button:has-text("${name}")`;
const card = (text) => `.inspector .comment:has-text("${text}")`;
const col = (status) => `.acts.review .act:has(h3:text-matches("^${status}"))`;

/** Screen points of the start and end of a phrase in the open TipTap doc. */
async function phrase(r, text) {
  const p = await r.page.evaluate((ph) => {
    const root = document.querySelector('.ProseMirror');
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.data.indexOf(ph);
      if (i < 0) continue;
      const rg = document.createRange();
      rg.setStart(n, i); rg.setEnd(n, i + ph.length);
      n.parentElement.scrollIntoView({ block: 'center' });
      const rs = rg.getClientRects();
      const a = rs[0], b = rs[rs.length - 1];
      return { from: { x: a.left + 1, y: a.top + a.height / 2 }, to: { x: b.right - 1, y: b.top + b.height / 2 } };
    }
    return null;
  }, text);
  if (!p) throw new Error('phrase not found: ' + text);
  return p;
}

/** Workaround: existing comment highlights only render after the first edit, so nudge the
 *  comment-marks plugin with a no-op transaction (plugin key 'commentMarks$'). */
async function showMarks(r) {
  await r.page.waitForFunction(() => (globalThis).__gitscribe.getState().activeEditor?.editor);
  await r.wait(600);
  await r.page.evaluate(() => { const ed = (globalThis).__gitscribe.getState().activeEditor.editor; ed.view.dispatch(ed.state.tr.setMeta('commentMarks$', true)); });
  await r.waitFor('.ProseMirror .comment-mark');
}

export default {
  number: 13,
  title: 'Comments, review and problems',
  summary: 'Comment on scenes, track review status, lock final work, and fix problems.',
  before: async (r) => {
    await r.open(STAIR);
    await r.page.evaluate(() => (globalThis).__gitscribe.getState().set({ inspectorTab: 'info' }));
    await showMarks(r);
  },
  takeaways: [
    'Select text and press option command M (or the speech-bubble button) to leave a comment; replies and resolving happen in the Comments tab.',
    'Comments live beside the document, never inside the Markdown, so your text stays clean.',
    'The Review board shows every document by status; drag a card to another column to change it.',
    'Locked makes a document read-only until someone unlocks it.',
    'The Problems board lists broken links, over-limit strings, missing images, edit conflicts and open comments.',
  ],
  shortcuts: [
    { keys: 'Alt+Meta+m', does: 'Comment on the selected text' },
    { keys: 'Enter', does: 'Send a reply in the Comments tab' },
  ],
  related: ['04-inspector', '09-boards', '15-sync'],
  segments: [
    { chapter: 'Comments on the text',
      say: 'Writing for a game is a team sport. Your lead, your quest designers and your voice director all need to give notes on the same pages. In this lesson you will leave and answer comments, move scenes through review, lock finished work, and let GitScribe point out problems before anyone else finds them.',
      do: async (r) => {
        await r.atWord('comments');
        await r.hover('.ProseMirror .comment-mark >> nth=0', 300);
        await r.atWord('review');
        await r.hover('.boards-nav .node:has-text("Review")', 300);
        await r.atWord('problems');
        await r.hover('.boards-nav .node:has-text("Problems")', 300);
      } },
    { say: 'Here is The Flooded Stair. The yellow highlights are comments from Priya, our narrative lead.',
      do: async (r) => {
        await r.atWord('flooded');
        await r.move('.doc-title');
        await r.atWord('yellow');
        await r.move('.ProseMirror .comment-mark >> nth=0');
        await r.highlight('.ProseMirror .comment-mark >> nth=0', 'Comment', { hold: 1.6 });
        await r.hover('.ProseMirror .comment-mark >> nth=1', 400);
      } },
    { say: 'Click a highlight, and the inspector jumps to the Comments tab with that note picked out.',
      do: async (r) => {
        await r.atWord('click');
        await r.click('.ProseMirror .comment-mark >> nth=1');
        await r.atWord('comments');
        await r.highlight(tab('Comments'), 'Comments tab', { hold: 1.6 });
      } },
    { say: 'Each card shows the quoted text, who wrote it, and when. Priya thinks the word home gives the ending away, which is exactly the kind of note you want before the scene goes to voice recording.',
      do: async (r) => {
        await r.atWord('home');
        await r.zoom(card('knew the way home'), { scale: 1.7 });
        await r.wait(2200);
        await r.zoomOut();
      } },
    { say: 'Type a reply underneath, and press Enter to send it.',
      do: async (r) => {
        await r.click(`${card('knew the way home')} input[placeholder="Reply…"]`);
        await r.type('Agreed. I will cut "home" and keep the lean.');
        await r.atWord('enter');
        await r.press('Enter');
      } },
    { say: 'Once a note has been dealt with, press Resolve. The highlight disappears from the text, but the conversation is kept. Tick Show resolved at the bottom to bring old notes back, like this one from Jordan, our voice director.',
      do: async (r) => {
        await r.atWord('resolve');
        await r.click(`${card('knew the way home')} button:has-text("Resolve")`);
        await r.atWord('tick');
        await r.click('.inspector label.check:has-text("resolved") input');
        await r.atWord('jordan');
        await r.highlight(card('Flag for VO'), 'Resolved', { hold: 1.8 });
        await r.click('.inspector label.check:has-text("resolved") input');
      } },
    { say: 'To start a comment of your own, select some text,',
      do: async (r) => {
        const p = await phrase(r, 'green and still and clear as window glass');
        await r.atWord('select');
        await r.drag(p.from, p.to);
      } },
    { say: 'then press {{option command M|⌥⌘M}}, or click the speech bubble in the toolbar.',
      do: async (r) => {
        await r.atWord('option');
        await r.shortcut('Alt+Meta+m', 'Comment');
        await r.waitFor('.modal input');
        await r.atWord('speech');
        await r.highlight('.toolbar .icon-btn[title^="Comment on the selected text"]', null, { hold: 1.4, wait: false });
      } },
    { say: 'Write the note and press Enter. Comments are kept in the project\'s own comments folder, linked to the document, never in the Markdown. Your scene stays clean, and notes survive a rename.',
      do: async (r) => {
        await r.type('Can the lamp light show through the water here?');
        await r.atWord('enter');
        await r.press('Enter');
        await r.atWord('kept');
        await r.highlight('.inspector .comment.active', 'Kept out of the Markdown', { hold: 2.2 });
      } },
    { say: 'One thing to know: comments belong to the main editor. They do not show in the split pane or in the Scrivenings view.',
      do: async (r) => {
        await r.atWord('main');
        await r.hover('.ProseMirror .comment-mark.active', 600);
        r.note('Comments work in the main editor only', 3);
      } },

    { chapter: 'The Review board',
      say: 'Now step back to the whole project. Open the Review board from the Boards list.',
      do: async (r) => {
        await r.atWord('review');
        await r.click('.boards-nav .node:has-text("Review")');
        await r.waitFor('.acts.review .act');
      } },
    { say: 'Every document sits in a column for its status, from Idea through Draft, In Review and Revised, to Approved and Locked.',
      do: async (r) => {
        await r.atWord('idea');
        await r.hover(`${col('Idea')} h3`, 200);
        await r.atWord('review');
        await r.hover(`${col('In Review')} h3`, 200);
        await r.atWord('approved');
        await r.hover(`${col('Approved')} h3`, 200);
        await r.atWord('locked');
        await r.hover(`${col('Locked')} h3`, 200);
      } },
    { say: 'The speech-bubble badge counts open comments, so you can see at a glance which scenes still have notes.',
      do: async (r) => {
        await r.atWord('badge');
        await r.zoom(`${col('Revised')} .card:has-text("The Flooded Stair")`, { scale: 1.8 });
        await r.wait(1600);
        await r.zoomOut();
      } },
    { say: 'To change a status, drag the card. The Flooded Stair goes back to In Review for Priya to read again.',
      do: async (r) => {
        await r.atWord('drag');
        await r.drag(`${col('Revised')} .card:has-text("The Flooded Stair")`, col('In Review'));
        await r.waitFor(`${col('In Review')} .card:has-text("The Flooded Stair")`);
      } },
    { say: 'Click the card to check. In the Details tab, its Status now says In Review. It is the same field, saved straight into the scene file.',
      do: async (r) => {
        await r.atWord('click');
        await r.click(`${col('In Review')} .card:has-text("The Flooded Stair")`);
        await r.waitFor('.inspector-tabs');
        await r.click(tab('Details'));
        await r.waitFor('.inspector select');
        await r.atWord('status');
        await r.highlight('.inspector select >> nth=0', 'In Review', { hold: 1.8 });
      } },
    { say: 'Back on the board, the menu at the top narrows it to one document type, such as just your quests.',
      do: async (r) => {
        await r.atWord('back');
        await r.click('.boards-nav .node:has-text("Review")');
        await r.waitFor('.acts.review .act');
        await r.atWord('menu');
        await r.move('.board-bar select');
        const v = await r.page.$eval('.board-bar select', (s) => [...s.options].find((o) => /quest/i.test(o.textContent))?.value);
        await r.atWord('quests');
        if (v) await r.page.selectOption('.board-bar select', v, { timeout: 2000 }).catch(() => {});
        await r.wait(1400);
        await r.page.selectOption('.board-bar select', '', { timeout: 2000 }).catch(() => {});
      } },

    { chapter: 'Locking finished work',
      say: 'When a scene is final, for example because it has gone to voice recording, lock it.',
      do: async (r) => {
        await r.atWord('lock');
        await r.click(`.acts.review .card:has-text("Lanterns on the Water")`);
        await r.waitFor('.ProseMirror');
      } },
    { say: 'Set its status to Locked in the Details tab.',
      do: async (r) => {
        await r.atWord('status');
        await r.click(tab('Details'));
        await r.move('.inspector select >> nth=0');
        await r.atWord('locked');
        await r.page.selectOption('.inspector select >> nth=0', 'Locked');
        await r.waitFor('.locked-banner');
      } },
    { say: 'A banner appears, and the text can no longer be changed, even by accident.',
      do: async (r) => {
        await r.atWord('banner');
        await r.highlight('.locked-banner', 'Read-only', { hold: 1.8 });
        await r.atWord('changed');
        await r.click('.ProseMirror p >> nth=0');
        await r.page.keyboard.type('xx');
      } },
    { say: 'The comment button is switched off too. Locking works the same way for dialogue scripts and string tables.',
      do: async (r) => {
        await r.atWord('comment');
        await r.click(tab('Comments'));
        await r.highlight('.inspector button:has-text("Comment on selection")', 'Disabled while locked', { hold: 1.8 });
      } },
    { say: 'To edit it again, press Unlock, which sets the status back to Approved.',
      do: async (r) => {
        await r.atWord('unlock');
        await r.click('.locked-banner button:has-text("Unlock")');
        await r.waitFor('.locked-banner', { state: 'detached' });
      } },

    { chapter: 'The Problems board',
      say: 'The Problems board reads the whole project and lists anything that needs a fix.',
      do: async (r) => {
        await r.atWord('problems');
        await r.click('.boards-nav .node:has-text("Problems")');
        await r.waitFor('button.problem');
      } },
    { say: 'Here it found a link to a document that does not exist, a line of text that is too long for its string limit, and the scene with open comments. The string is the original demo copy; the string tables lesson fixes it.',
      do: async (r) => {
        await r.atWord('link');
        await r.hover('button.problem:has-text("Sunken Archive")', 300);
        await r.atWord('long');
        await r.hover('button.problem:has-text("BARK_ILSE_SPOTTED")', 300);
        await r.atWord('comments');
        await r.hover('button.problem:has-text("open comment")', 300);
      } },
    { say: 'It also catches missing images, errors in dialogue scripts, and documents that a teammate edited at the same time as you.',
      do: async (r) => {
        await r.atWord('images');
        await r.move('.doc-head .crumbs');
        await r.wait(600);
        await r.move('button.problem >> nth=0');
      } },
    { say: 'The toggles at the top show or hide errors, warnings, and notes.',
      do: async (r) => {
        await r.atWord('toggles');
        await r.zoom('label.check.sev-warning', { scale: 1.6 });
        await r.wait(1400);
        await r.zoomOut();
      } },
    { say: 'Click a problem to open the document. The Ledger of the Drowned mentions The Sunken Archive, which nobody has written yet.',
      do: async (r) => {
        await r.atWord('click');
        await r.click('button.problem:has-text("Sunken Archive")');
        await r.waitFor('.ProseMirror');
        await r.atWord('mentions');
        await r.click(tab('Links'));
      } },
    { say: 'In the Links tab, missing links are marked with a plus. Click it to create the document, and GitScribe files it in your Ideas folder for later.',
      do: async (r) => {
        await r.atWord('plus');
        await r.hover('.link-row.broken:has-text("Sunken Archive")', 300);
        await r.atWord('click');
        await r.click('.link-row.broken:has-text("Sunken Archive")');
        await r.wait(900);
      } },
    { say: 'Back on the Problems board, that warning is gone.',
      do: async (r) => {
        await r.atWord('problems');
        await r.click('.boards-nav .node:has-text("Problems")');
        await r.waitFor('button.problem');
        await r.atWord('gone');
        await r.hover('button.problem >> nth=0', 400);
      } },
    { say: 'Make a habit of opening this board before you compile or sync. It takes a second, and it saves your team from chasing broken links later.',
      do: async (r) => {
        await r.atWord('compile');
        await r.hover('.topbar button:has-text("Compile")', 300);
        await r.atWord('sync');
        await r.hover('.topbar .sync-btn', 300);
        await r.atWord('broken');
        await r.move('button.problem >> nth=0');
      } },

    { chapter: 'Recap',
      say: 'So: comment on selected text, reply and resolve in the Comments tab, drag cards on the Review board, lock final work, and check the Problems board before you share. Next, you will compile the project into PDFs, a lore wiki and game data.',
      do: async (r) => {
        await r.atWord('comment');
        await r.hover('.boards-nav .node:has-text("Review")', 300);
        await r.atWord('compile');
        await r.hover('.topbar button:has-text("Compile")', 400);
      } },
  ],
};
