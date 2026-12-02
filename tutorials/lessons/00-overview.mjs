import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
// Course overview: one continuous working session on Lanternfall, one chapter per course area.
const STAIR = 'Manuscript/Act One/the-flooded-stair.md';
const node = (title) => `.binder-tree .node:has(.name:text-is("${title}"))`;

/** Select a run of text in the open TipTap doc (cursor moves to its paragraph first). */
async function selectText(r, text) {
  await r.move(`.editor-row .ProseMirror p:has-text("${text}")`, { offset: { x: 80, y: 12 } });
  await r.page.evaluate((t) => {
    const ed = globalThis.__gitscribe.getState().activeEditor.editor;
    let from = -1;
    ed.state.doc.descendants((n, pos) => {
      if (from < 0 && n.isText) { const i = n.text.indexOf(t); if (i >= 0) from = pos + i; }
    });
    if (from >= 0) ed.chain().focus().setTextSelection({ from, to: from + t.length }).run();
  }, text);
  await r.wait(250);
}

/** Open a doc the way a user would: command K, type, click the hit, clear the search. */
async function searchOpen(r, query, hitText) {
  await r.shortcut('Meta+k', 'Search');
  await r.type(query, { delay: 45 });
  await r.click(`.search-results button.hit:has-text("${hitText}")`);
  await r.page.locator('#project-search').press('Escape').catch(() => {});
  await r.wait(300);
}

/** Load a local HTML file into the app window for a moment (the capture is per window). */
async function showPage(r, abs) {
  await r.app.evaluate(({ BrowserWindow }, url) => BrowserWindow.getAllWindows()[0].loadURL(url).catch(() => {}), pathToFileURL(abs).href);
  await r.page.waitForLoadState('domcontentloaded');
  await r.wait(400);
}
/** Load the app again (it reopens the last project) and select `rel`. */
async function backToApp(r, rel = STAIR) {
  await r.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].loadURL('app://ui/'));
  await r.page.waitForSelector('.binder .node', { timeout: 20000 });
  await r.open(rel);
  await r.wait(300);
}

export default {
  number: 0,
  title: 'GitScribe in 12 minutes',
  summary: 'A guided tour of the whole app, from your first project to syncing with your team.',
  setup: { project: 'demo' },
  before: async (r) => {
    await r.open('Characters/mira-vale.md');
    await r.open(STAIR);
    await r.store((s) => s.setMeta({ notes: 'Check the bell count against the quest script. Priya wants brine and lamp oil in the next pass.' }));
    await r.wait(1500);
  },
  takeaways: [
    'A GitScribe project is a folder of Markdown files with front matter, so your story bible and scripts stay readable and yours.',
    'Game document types (characters, quests, dialogue, string tables and more) give every document the right fields, and boards draw the whole project from them.',
    'Work is saved as you type and committed to git automatically; snapshots and history let you compare and restore any version.',
    'Dialogue scripts can be checked, graphed, play-tested and exported to Yarn Spinner, Ink or JSON; string tables export to CSV or JSON.',
    'Sync commits, merges and pushes to GitHub, and never shows conflict markers: a teammate\'s clashing version is saved alongside yours.',
  ],
  shortcuts: [
    { keys: 'Meta+k', does: 'Search the project' },
    { keys: 'Meta+s', does: 'Save now' },
    { keys: 'Meta+Shift+f', does: 'Focus mode (Esc to leave)' },
    { keys: 'Alt+Meta+m', does: 'Comment on the selected text' },
    { keys: 'Meta+click', does: 'Open a wiki link' },
  ],
  related: ['01-getting-started', '02-binder', '09-boards', '11-dialogue', '15-sync'],
  segments: [
    // ---------------------------------------------------------------- 1. Getting started
    { chapter: 'Getting started',
      say: 'GitScribe is a writing studio for game writers. Your whole story bible and every script live in one project, as plain files that are safely versioned and easy to share with your team.',
      do: async (r) => {
        await r.atWord('story');
        await r.hover('aside.binder', 600);
        await r.atWord('script');
        await r.hover('.editor-row .ProseMirror p >> nth=1', 500);
        await r.atWord('versioned');
        await r.hover('.topbar .sync-btn', 400);
      } },
    { say: 'Throughout this course we\'ll work in Lanternfall, a dark fantasy game where a cartographer named Mira maps a drowned city to find her missing brother.',
      do: async (r) => {
        await r.atWord('Lanternfall');
        await r.highlight('.topbar .project-name', 'The demo project', { hold: 1.8 });
        await r.atWord('Mira');
        await r.hover(node('Mira Vale'), 600);
      } },
    { say: 'Under the hood, every document is a Markdown file with a few lines of details at the top. Any text editor can open it, and it will still be readable long after this game ships.',
      do: async (r) => {
        await r.atWord('Markdown');
        await r.hover('.editor-row .ProseMirror p >> nth=0', 500);
        await r.atWord('details');
        await r.hover('aside.inspector .inspector-body', 500);
      } },
    { say: 'The first time you open GitScribe, you land on the welcome screen. From here you create a new project, download one from GitHub, or open a folder you already have.',
      do: async (r) => {
        await r.click('.topbar .icon-btn[title="Close project"]');
        await r.waitFor('.welcome .big-action');
        await r.atWord('create');
        await r.hover('.big-action:has-text("New project")', 300);
        await r.atWord('download');
        await r.hover('.big-action:has-text("Download from GitHub")', 300);
        await r.atWord('open');
        await r.hover('.big-action:has-text("Open a folder")', 300);
      } },
    { say: 'Recent projects are listed on the right. Click Lanternfall to jump back in.',
      do: async (r) => {
        await r.atWord('recent');
        await r.hover('.recent-item', 300);
        await r.atWord('click');
        await r.click('.recent-item');
        await r.waitFor('.binder .node');
      } },
    { say: 'The workspace has three columns: the binder on the left, the editor in the middle, and the inspector on the right. The status bar counts your words and confirms that everything is saved.',
      do: async (r) => {
        await r.click(node('Mira Vale'));
        await r.waitFor('aside.inspector');
        await r.atWord('binder');
        await r.highlight('aside.binder', 'Binder', { hold: 1.4, wait: false });
        await r.atWord('editor');
        await r.highlight('main.main', 'Editor', { hold: 1.4, wait: false });
        await r.atWord('inspector');
        await r.highlight('aside.inspector', 'Inspector', { hold: 1.4, wait: false });
        await r.atWord('status');
        await r.highlight('.statusbar', 'Status bar', { hold: 2 });
      } },
    { say: 'Dark is the default. The sun button switches to a light theme, and GitScribe remembers your choice.',
      do: async (r) => {
        await r.atWord('sun');
        await r.click('.topbar .icon-btn[title="Light theme"]');
        await r.wait(1400);
        await r.click('.topbar .icon-btn[title="Dark theme"]');
      } },
    { say: 'Lesson one walks through setting up a project and the workspace in detail.',
      do: async (r) => { await r.hover('.statusbar .session', 400); } },

    // ---------------------------------------------------------------- 2. Binder & document types
    { chapter: 'The binder and document types',
      say: 'The binder is your table of contents, and every folder in it is a real folder on disk. Characters, World, Dialogue, Quests: the structure a game team expects is already there.',
      do: async (r) => {
        await r.atWord('folder');
        await r.hover(node('Characters'), 300);
        await r.atWord('Characters');
        await r.hover(node('Characters'), 200);
        await r.atWord('World');
        await r.hover(node('World'), 200);
        await r.atWord('Dialogue');
        await r.hover(node('Dialogue'), 200);
        await r.atWord('Quests');
        await r.hover(node('Quests'), 200);
      } },
    { say: 'Select a folder and click New. GitScribe knows over twenty game document types, from scenes and characters to quests, factions, barks and string tables.',
      do: async (r) => {
        await r.click(node('Characters'));
        await r.atWord('New');
        await r.click('.binder-head .btn.primary');
        await r.waitFor('.menu.cols');
        await r.atWord('twenty');
        await r.highlight('.menu.cols', 'Game document types', { hold: 2.6 });
      } },
    { say: 'Pick Character, and you get a character sheet with the right fields and a starter outline. Type a name, and the file is named for you.',
      do: async (r) => {
        await r.atWord('Character');
        await r.click('.menu button:has-text("Character")');
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'New Character');
        await r.atWord('fields');
        await r.hover('aside.inspector .inspector-body', 500);
        await r.atWord('outline');
        await r.hover('.editor-row .ProseMirror', 300);
        await r.atWord('name');
        await r.click('.doc-title');
        await r.page.locator('.doc-title').selectText();
        await r.type('Harbourmaster Quill');
        await r.press('Enter');
      } },
    { say: 'Fill in fields like the role, speaker ID and relationships, and the boards and the dialogue checks pick them up on their own.',
      do: async (r) => {
        await r.atWord('role');
        await r.click('.inspector div:has(> label.label:text-is("Role")) input');
        await r.type('Harbourmaster', { delay: 45 });
        await r.atWord('speaker');
        await r.click('.inspector div:has(> label.label:text-is("Speaker ID")) input');
        await r.type('QUILL', { delay: 60 });
        await r.atWord('relationships');
        await r.click('.inspector div:has(> label.label:text-is("Relationships")) .chips input');
        await r.type('Mira Vale: old friend\n', { delay: 40 });
      } },
    { say: 'Right-click any document for rename, split view and the trash. Lesson two covers the binder, drag and drop, and every document type.',
      do: async (r) => {
        await r.atWord('right');
        await r.rightClick(node('Oren Hask'));
        await r.waitFor('.menu');
        await r.hover('.menu button:has-text("Open in split")', 500);
        await r.atWord('trash');
        await r.hover('.menu button:has-text("Move to trash")', 600);
        await r.press('Escape');
      } },

    // ---------------------------------------------------------------- 3. Editor
    { chapter: 'Writing in the editor',
      say: 'Click a scene to open it. This is The Flooded Stair, Mira\'s first night in the drowned quarter.',
      do: async (r) => {
        await r.atWord('click');
        await r.click(node('The Flooded Stair'));
        await r.waitFor('.editor-row .ProseMirror');
        await r.atWord('Flooded');
        await r.hover('.doc-title', 400);
      } },
    { say: 'The toolbar handles headings, bold, lists, quotes and images, and the usual Markdown shortcuts work as you type.',
      do: async (r) => {
        await r.atWord('toolbar');
        await r.highlight('main.main .toolbar', 'Toolbar', { hold: 2.2 });
      } },
    { say: 'Writing is just typing. Let\'s add a line at the end of the scene.',
      do: async (r) => {
        await r.atWord('typing');
        await r.move('.editor-row .ProseMirror p >> nth=-1');
        await r.editorEnd();
        await r.press('Enter');
        await r.type('Mira counted the rings. Eleven, like the steps.');
      } },
    { say: 'Paste or drop an image, and GitScribe copies it into the project\'s assets folder, so the picture travels with the project wherever it goes.',
      do: async (r) => {
        await r.atWord('Paste');
        await r.editorEnd();
        await r.press('Enter');
        await r.pasteFile('/Users/kennethloebenberg/MetalMoon/GitScribe/tutorials/demo/images/tide-lantern.jpg');
        await r.waitFor('.editor-row .ProseMirror img');
        await r.atWord('assets');
        await r.page.locator('.editor-row .ProseMirror img').last().scrollIntoViewIfNeeded();
        await r.hover('.editor-row .ProseMirror img >> nth=-1', 600);
      } },
    { say: 'There\'s no save button. GitScribe saves as you type, and command S saves right away if you like the habit.',
      do: async (r) => {
        await r.atWord('saves');
        await r.zoom([780, 692, 500, 28], { scale: 1.6 });
        await r.hover('.statusbar', 200);
        await r.atWord('command');
        await r.shortcut('Meta+s', 'Save now');
        await r.wait(900);
        await r.zoomOut();
      } },
    { say: 'Press shift command F for focus mode when you only want the page, and escape to bring everything back. Lesson three covers the editor, images and split view.',
      do: async (r) => {
        await r.atWord('shift');
        await r.shortcut('Meta+Shift+f', 'Focus mode');
        await r.atWord('escape');
        await r.shortcut('Escape', 'Leave focus mode');
      } },

    // ---------------------------------------------------------------- 4. Inspector
    { chapter: 'The inspector',
      say: 'The inspector shows everything about the open document. Details holds the synopsis, status and label that feed the corkboard and the review board.',
      do: async (r) => {
        await r.atWord('Details');
        await r.click('.inspector-tabs button:has-text("Details")');
        await r.atWord('synopsis');
        await r.highlight('.inspector textarea >> nth=0', 'Synopsis', { hold: 1.4, wait: false });
        await r.atWord('status');
        await r.highlight('.inspector select >> nth=0', 'Status', { hold: 1.4, wait: false });
        await r.atWord('label');
        await r.highlight('.inspector select >> nth=1', 'Label', { hold: 1.6 });
      } },
    { say: 'Below them are fields for this document type. A scene records its point of view character, its location and who appears in it.',
      do: async (r) => {
        await r.atWord('fields');
        await r.page.locator('.inspector div:has(> label.label:text-is("POV character"))').scrollIntoViewIfNeeded();
        await r.zoom('.inspector div:has(> label.label:text-is("Location"))', { scale: 1.5 });
        await r.atWord('point');
        await r.hover('.inspector div:has(> label.label:text-is("POV character")) input', 300);
        await r.atWord('location');
        await r.hover('.inspector div:has(> label.label:text-is("Location")) input', 300);
        await r.atWord('appears');
        await r.hover('.inspector div:has(> label.label:text-is("Characters")) .chips', 500);
        await r.zoomOut();
      } },
    { say: 'This scene also has a word target, and the badge above the text tracks your progress toward it.',
      do: async (r) => {
        await r.atWord('target');
        await r.page.locator('.inspector input[type=number] >> nth=0').scrollIntoViewIfNeeded();
        await r.hover('.inspector input[type=number] >> nth=0', 300);
        await r.atWord('badge');
        await r.highlight('.page .target-badge', 'Word target', { hold: 1.8 });
      } },
    { say: 'The tabs along the top hold links, comments, notes and history. Lesson four goes deeper into the inspector.',
      do: async (r) => {
        await r.atWord('tabs');
        await r.highlight('.inspector-tabs', 'Inspector tabs', { hold: 2.2 });
      } },
    { say: 'Notes is a scratchpad saved with the document, for research and reminders. It stays out of the text, so it never ends up in a compiled script.',
      do: async (r) => {
        await r.atWord('Notes');
        await r.click('.inspector-tabs button:has-text("Notes")');
        await r.atWord('scratchpad');
        await r.hover('.inspector textarea', 600);
      } },

    // ---------------------------------------------------------------- 5. Folder views
    { chapter: 'Corkboard, outliner and Scrivenings',
      say: 'Select a folder, and it opens as a corkboard: one index card per document, showing its synopsis.',
      do: async (r) => {
        await r.atWord('folder');
        await r.click(node('Act One'));
        await r.waitFor('.board .cards .card');
        await r.atWord('card');
        await r.hover('.board .cards .card >> nth=1', 500);
      } },
    { say: 'The coloured stripe on each card is its label, so main story and side content stand out at a glance.',
      do: async (r) => {
        await r.atWord('stripe');
        await r.zoom('.board .cards', { scale: 1.3 });
        await r.hover('.board .cards .card >> nth=0 >> .stripe', 600);
        await r.atWord('side');
        await r.hover('.board .cards .card:has-text("Bells Beneath") .stripe', 600);
        await r.zoomOut();
      } },
    { say: 'Drag a card to reorder your scenes, and the binder follows.',
      do: async (r) => {
        await r.atWord('drag');
        await r.drag('.board .cards .card:has-text("Ledger of the Drowned")', '.board .cards .card:has-text("The Inn That Waited")');
        await r.atWord('binder');
        await r.hover(node('Ledger of the Drowned'), 500);
      } },
    { say: 'The outliner shows the same folder as a table you can sort by title, type, status or label.',
      do: async (r) => {
        await r.atWord('outliner');
        await r.click('.topbar .segmented button:has-text("Outliner")');
        await r.waitFor('table.outline-table');
        await r.atWord('sort');
        await r.click('table.outline-table th:has-text("Status")');
        await r.wait(700);
        await r.click('table.outline-table th:has-text("Status")');
        await r.click('table.outline-table th:has-text("Status")');
      } },
    { say: 'And Scrivenings stitches every scene into one continuous page, so you can read Act One straight through and edit as you go. Lesson five covers all three views.',
      do: async (r) => {
        await r.atWord('Scrivenings');
        await r.click('.topbar .segmented button:has-text("Scrivenings")');
        await r.waitFor('.scriv-section');
        await r.atWord('read');
        await r.move('.editor-scroll .scriv');
        await r.page.mouse.wheel(0, 900);
        await r.wait(900);
        await r.page.mouse.wheel(0, 900);
      } },

    // ---------------------------------------------------------------- 6. Search & collections
    { chapter: 'Search and collections',
      say: 'Press {{command K|⌘K}} to search the whole project. It looks through titles, synopses, tags, notes and the text itself, and results update as you type.',
      do: async (r) => {
        await r.atWord('command');
        await r.shortcut('Meta+k', 'Search');
        await r.atWord('type');
        await r.type('bell', { delay: 70 });
        await r.waitFor('.search-results button.hit');
      } },
    { say: 'Filters narrow it down. {{Type colon quest|type:quest}} lists every quest in the project.',
      do: async (r) => {
        await r.atWord('Filters');
        await r.page.locator('#project-search').selectText();
        await r.atWord('Type');
        await r.type('type:quest', { delay: 55 });
        await r.waitFor('.search-meta:has-text("result")');
        await r.hover('.search-results button.hit >> nth=0', 300);
      } },
    { say: 'Save any search as a collection, and it waits under the binder, always up to date. Lesson six covers the full search syntax.',
      do: async (r) => {
        await r.atWord('Save');
        await r.click('.link-btn:has-text("Save as collection")');
        await r.waitFor('.modal input');
        await r.type('All quests', { delay: 50 });
        await r.click('.modal button:has-text("Save")');
        await r.page.locator('#project-search').press('Escape').catch(() => {});
        await r.atWord('binder');
        await r.highlight('.collections', 'Collections', { hold: 2 });
      } },
    { say: 'Lanternfall already has a few, like Act One drafts. Click one, and its search runs again with the latest results.',
      do: async (r) => {
        await r.atWord('Act');
        await r.click('.collections .node:has-text("Act One drafts")');
        await r.waitFor('.search-results button.hit');
        await r.atWord('latest');
        await r.hover('.search-results button.hit >> nth=0', 600);
        await r.page.locator('#project-search').press('Escape').catch(() => {});
      } },

    // ---------------------------------------------------------------- 7. Snapshots & history
    { chapter: 'Snapshots and history',
      say: 'Everything you write is committed to git in the background, so nothing is ever really lost. Before a big rewrite, take a snapshot.',
      do: async (r) => {
        await r.click(node('The Flooded Stair'));
        await r.waitFor('.editor-row .ProseMirror');
        await r.atWord('snapshot');
        await r.click('.inspector-tabs button:has-text("History")');
        // App bug workaround: a snapshot of a doc with no uncommitted changes (e.g. right after the
        // 3-minute auto-commit) is an empty commit for that file, so it never shows in History.
        // Make the doc dirty with a harmless private note first (off camera, front matter only).
        await r.store((s) => s.setMeta({ notes: 'Check the bell count against the quest script. Priya wants brine and lamp oil in the next pass. Rewrite the bell section after the VO pass.' }));
        await r.click('.inspector input.field');
        await r.type('Before the bell rewrite\n');
        await r.waitFor('.history-item.snap:has-text("Before the bell rewrite")');
      } },
    { say: 'History lists the saved versions, including your teammate\'s snapshots. Click one to see exactly what changed since then, word by word.',
      do: async (r) => {
        await r.atWord('teammate');
        await r.hover('.history-item:has-text("First draft")', 400);
        await r.atWord('Click');
        await r.click('.history-item:has-text("First draft")');
        await r.waitFor('.field.diff');
        await r.atWord('word');
        await r.zoom('.field.diff', { scale: 1.4 });
        await r.wait(1200);
        await r.zoomOut();
      } },
    { say: 'Bringing an old version back is a single button, and GitScribe snapshots your current text first. Lesson seven walks through restoring, step by step.',
      do: async (r) => {
        await r.atWord('button');
        await r.highlight('.inspector button:has-text("Restore this version")', 'Restore', { hold: 2 });
        await r.atWord('Lesson');
        await r.click('.inspector button:has-text("Close")');
      } },

    // ---------------------------------------------------------------- 8. Wiki links
    { chapter: 'Wiki links',
      say: 'Type two square brackets to link to any document in the project. Pick a title from the list, and it becomes a link.',
      do: async (r) => {
        await r.move('.editor-row .ProseMirror p >> nth=-1');
        await r.editorEnd();
        await r.atWord('two');
        await r.type(' She wished [[Ore', { delay: 60 });
        await r.waitFor('.wiki-suggest button:has-text("Oren Hask")');
        await r.atWord('Pick');
        await r.click('.wiki-suggest button:has-text("Oren Hask")');
        await r.type(' were here.');
      } },
    { say: 'Command click a link to open that document. Links to documents that don\'t exist yet turn red, so you can see the gaps in your story bible.',
      do: async (r) => {
        await r.atWord('Command');
        await r.click('.editor-row .ProseMirror .wikilink:has-text("Oren Hask") >> nth=-1', { modifiers: ['Meta'] });
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'Oren Hask');
        await r.atWord('red');
        await r.hover('.doc-title', 300);
      } },
    { say: 'The links tab shows every document that mentions Oren, and why: a link in the text, a relationship, or a field like faction.',
      do: async (r) => {
        await r.atWord('links');
        await r.click('.inspector-tabs button:has-text("Links")');
        await r.waitFor('.link-row');
        await r.atWord('why');
        await r.highlight('.inspector-body', 'Linked from, links to', { hold: 2 });
      } },
    { say: 'Here\'s a red one. In Ledger of the Drowned, Oren mentions The Sunken Archive, but nobody has written it yet. Lesson eight covers links and relationships.',
      do: async (r) => {
        await r.atWord('red');
        await searchOpen(r, 'ledger', 'Ledger of the Drowned');
        await r.waitFor('.editor-row .ProseMirror .wikilink.broken');
        await r.atWord('Sunken');
        await r.page.locator('.editor-row .ProseMirror .wikilink.broken').first().scrollIntoViewIfNeeded();
        await r.highlight('.editor-row .ProseMirror .wikilink.broken', 'Not written yet', { hold: 2 });
      } },

    // ---------------------------------------------------------------- 9. Boards
    { chapter: 'Boards',
      say: 'Boards read the whole project and draw it for you. The relationships board maps who is who, straight from the relationship fields on each character.',
      do: async (r) => {
        await r.atWord('Boards');
        await r.hover('.boards-nav', 300);
        await r.atWord('relationships');
        await r.click('.boards-nav .node:has-text("Relationships")');
        await r.waitFor('.gnode:has-text("Mira Vale")');
        await r.atWord('fields');
        await r.hover('.gnode:has-text("Mira Vale")', 600);
      } },
    { say: 'The labels on the lines, like mentor or brother, come from those fields. Change a relationship on the character sheet, and the board redraws.',
      do: async (r) => {
        await r.zoom('.gnode:has-text("Mira Vale")', { scale: 1.7 });
        await r.atWord('mentor');
        await r.hover('.react-flow__edge-text:has-text("mentor")', 500);
        await r.atWord('brother');
        await r.hover('.react-flow__edge-text:text-is("brother")', 600);
        await r.atWord('redraws');
        await r.zoomOut();
      } },
    { say: 'Quest flow lays out the quests by their prerequisites, so your quest designer can see what unlocks what.',
      do: async (r) => {
        await r.atWord('Quest');
        await r.click('.boards-nav .node:has-text("Quest flow")');
        await r.waitFor('.graph .gnode');
        await r.atWord('unlocks');
        await r.hover('.graph .gnode >> nth=0', 500);
      } },
    { say: 'The world timeline puts every event in your history in in-world order, so the backstory stays consistent from scene to scene.',
      do: async (r) => {
        await r.atWord('timeline');
        await r.click('.boards-nav .node:has-text("World timeline")');
        await r.waitFor('ol.timeline li');
        await r.atWord('order');
        await r.hover('ol.timeline li >> nth=0', 400);
        await r.atWord('backstory');
        await r.hover('ol.timeline li >> nth=2', 500);
      } },
    { say: 'And the codex gathers every place, faction, item and piece of lore into one illustrated reference. Lesson nine tours every board, including story beats.',
      do: async (r) => {
        await r.atWord('codex');
        await r.click('.boards-nav .node:has-text("Codex")');
        await r.waitFor('.codex-card');
        await r.atWord('illustrated');
        await r.hover('.codex-card >> nth=0', 600);
      } },

    // ---------------------------------------------------------------- 10. Pins & mood boards
    { chapter: 'Pins and mood boards',
      say: 'Environmental stories get an image you can pin clues on. Here\'s the Greywater Inn, a tavern that flooded in the middle of supper.',
      do: async (r) => {
        await searchOpen(r, 'greywater', 'The Greywater Inn');
        await r.waitFor('.pinboard .pin-image img');
        await r.atWord('Greywater');
        await r.hover('.pinboard button.pin >> nth=0', 600);
      } },
    { say: 'Click the image to drop a pin, and describe what the player should notice.',
      do: async (r) => {
        await r.atWord('Click');
        const b = await r.box('.pinboard .pin-image');
        await r.click({ x: b.x + b.width * 0.18, y: b.y + b.height * 0.8 });
        await r.waitFor('.modal input');
        await r.atWord('describe');
        await r.type('Wet footprints on the stairs, small ones', { delay: 40 });
        await r.click('.modal button:has-text("Add pin")');
        await r.waitFor('.pinboard button.pin >> nth=4');
      } },
    { say: 'Every pin\'s note is listed under the image, so your level designer knows exactly what goes where.',
      do: async (r) => {
        await r.atWord('listed');
        await r.page.locator('ol.pin-list li').last().scrollIntoViewIfNeeded();
        await r.hover('ol.pin-list li >> nth=-1', 500);
        await r.atWord('designer');
        await r.hover('ol.pin-list li >> nth=0', 500);
      } },
    { say: 'Mood boards turn a document\'s images into a grid that sets the tone for the team. Lesson ten covers pins and mood boards.',
      do: async (r) => {
        await r.atWord('Mood');
        await searchOpen(r, 'mood board', 'Mood Board');
        await r.waitFor('.mood-grid figure');
        await r.hover('.mood-grid figure >> nth=1', 600);
      } },

    // ---------------------------------------------------------------- 11. Dialogue
    { chapter: 'Dialogue',
      say: 'Dialogue scripts get their own editor. Each node starts with a heading, each line starts with its speaker, and choices are list items that jump to other nodes.',
      do: async (r) => {
        await searchOpen(r, 'oren at', 'Oren at the Lodge');
        await r.waitFor('.script-editor .cm-content');
        await r.atWord('node');
        await r.hover('.script-editor .cm-line:has-text("## arrival")', 400);
        await r.atWord('speaker');
        await r.hover('.script-editor .cm-line:has-text("OREN: You came back")', 400);
        await r.atWord('choices');
        await r.hover('.script-editor .cm-line:has-text("I found Tam")', 500);
      } },
    { say: 'Mistakes are flagged as you type. Jump to a node that doesn\'t exist, and the problem shows up straight away. Undo, and it\'s gone.',
      do: async (r) => {
        await r.atWord('Jump');
        await r.click('.script-editor .cm-line:has-text("$trust = $trust + 1") >> nth=0');
        await r.press('End');
        await r.press('Enter');
        await r.type('-> nowhere', { delay: 60 });
        await r.press('Escape');
        await r.waitFor('.dialogue-bar .problems.bad');
        await r.atWord('problem');
        await r.highlight('.dialogue-bar .problems', 'Live checks', { hold: 1.4, wait: false });
        await r.wait(600);
        await r.atWord('Undo');
        for (let k = 0; k < 8; k++) {
          if (await r.page.locator('.dialogue-bar .problems.ok').count()) break;
          await r.shortcut('Meta+z', 'Undo');
        }
        await r.waitFor('.dialogue-bar .problems.ok');
      } },
    { say: 'The graph view shows how the conversation branches.',
      do: async (r) => {
        await r.atWord('graph');
        await r.click('.dialogue-bar .segmented button:has-text("Graph")');
        await r.waitFor('.dnode');
        await r.hover('.dnode >> nth=2', 500);
      } },
    { say: 'Play test runs the scene the way the game would, with choices and variables.',
      do: async (r) => {
        await r.atWord('Play');
        await r.click('.dialogue-bar .segmented button:has-text("Play test")');
        await r.waitFor('.pl-choices button.btn');
        await r.atWord('choices');
        await r.click('.pl-choices button.btn:not([disabled]) >> nth=0');
      } },
    { say: 'Starting variables let you test every branch. Set knows lantern to true and restart, and the locked question about the lantern opens up.',
      do: async (r) => {
        await r.atWord('variables');
        const row = '.play-side .var-row:has(code:text-is("$knows_lantern")) input';
        await r.click(row);
        await r.atWord('true');
        await r.page.locator(row).selectText();
        await r.type('true', { delay: 70 });
        await r.atWord('restart');
        await r.click('.play-side button:has-text("Restart")');
        await r.atWord('locked');
        await r.hover('.pl-choices button.btn:has-text("lantern")', 600);
      } },
    { say: 'When it\'s ready, export it to Yarn Spinner, Ink or JSON for your engine. Lesson eleven goes deeper into dialogue.',
      do: async (r) => {
        await r.atWord('export');
        await r.click('.dialogue-bar button:has-text("Export")');
        await r.waitFor('.menu button:has-text("Yarn")');
        await r.atWord('Yarn');
        await r.hover('.menu button:has-text("Yarn")', 300);
        await r.atWord('Ink');
        await r.hover('.menu button:has-text("Ink")', 300);
        await r.atWord('JSON');
        await r.hover('.menu button:has-text("JSON")', 400);
        await r.press('Escape');
      } },

    // ---------------------------------------------------------------- 12. String tables
    { chapter: 'String tables',
      say: 'String tables hold the text the player actually sees: menu labels, item names and barks, each with an ID your engine can look up.',
      do: async (r) => {
        await searchOpen(r, 'ui and item', 'UI and Item Strings');
        await r.waitFor('.strings tbody tr');
        await r.atWord('menu');
        await r.hover('.strings tbody tr:has(input[value="UI_NEW_GAME"]) textarea.text', 300);
        await r.atWord('ID');
        await r.hover('.strings tbody tr:has(input[value="UI_NEW_GAME"]) input.cell.mono', 400);
      } },
    { say: 'Each string can have a character limit. Anything that runs long turns red, long before it breaks your interface.',
      do: async (r) => {
        await r.atWord('limit');
        const row = '.strings tbody tr:has(input[value="BARK_ILSE_SPOTTED"])';
        await r.page.locator(row).scrollIntoViewIfNeeded();
        await r.atWord('red');
        await r.highlight(`${row} .len`, 'Over the limit', { hold: 2 });
      } },
    { say: 'You edit right in the grid. Add a string, and it gets the next free ID, ready for its text.',
      do: async (r) => {
        await r.atWord('Add');
        await r.click('.strings .dialogue-bar button:has-text("Add string")');
        await r.page.waitForFunction(() => document.activeElement?.matches('.strings tbody tr:last-child textarea.text'));
        await r.atWord('text');
        await r.type('The water remembers.', { delay: 45 });
      } },
    { say: 'Export to CSV for your localisation team, or JSON for the game. Lesson twelve covers string tables.',
      do: async (r) => {
        await r.atWord('Export');
        await r.click('.strings .dialogue-bar button:has-text("Export")');
        await r.waitFor('.menu button:has-text("CSV")');
        await r.atWord('CSV');
        await r.hover('.menu button:has-text("CSV")', 300);
        await r.atWord('JSON');
        await r.hover('.menu button:has-text("JSON")', 400);
        await r.press('Escape');
      } },

    // ---------------------------------------------------------------- 13. Review
    { chapter: 'Comments, review and problems',
      say: 'Back in The Flooded Stair, your teammates have left comments. Open the comments tab and click one to jump to the words it\'s about.',
      do: async (r) => {
        await r.atWord('Flooded');
        await r.click(node('The Flooded Stair'));
        await r.waitFor('.editor-row .ProseMirror');
        await r.atWord('comments');
        await r.click('.inspector-tabs button:has-text("Comments")');
        await r.waitFor('.inspector .comment');
        await r.atWord('click');
        // Clicking a card also works around an intermittent app bug where comment highlights
        // don't render after opening a doc (activating a comment re-decorates the editor).
        await r.click('.inspector .comment >> nth=0');
        await r.waitFor('.editor-row .ProseMirror .comment-mark');
        await r.atWord('words');
        await r.hover('.editor-row .ProseMirror .comment-mark.active', 500);
      } },
    { say: 'To add your own, select some words and press {{option command M|⌥⌘M}}.',
      do: async (r) => {
        await r.atWord('select');
        await selectText(r, 'Eleven dry steps');
        await r.atWord('option');
        await r.shortcut('Alt+Meta+m', 'Comment');
        await r.waitFor('.modal input');
        await r.type('Could the count echo the bell later?', { delay: 35 });
        await r.click('.modal button:has-text("Comment")');
      } },
    { say: 'Teammates reply right in the thread, and once it\'s handled, anyone can resolve it.',
      do: async (r) => {
        await r.atWord('reply');
        await r.click('.inspector .comment.active input[placeholder="Reply…"]');
        await r.type('Yes, eleven rings at the end of act one.\n', { delay: 32 });
        await r.atWord('resolve');
        await r.click('.inspector .comment.active button:has-text("Resolve")');
      } },
    { say: 'The review board sorts every document by status. Drag a card from Draft to In Review to pass it on.',
      do: async (r) => {
        await r.atWord('review');
        await r.click('.boards-nav .node:has-text("Review")');
        await r.waitFor('.acts.review .act .card');
        await r.atWord('Drag');
        await r.drag('.act:has(h3:has-text("Draft")) .card:has-text("Ledger of the Drowned")', '.act:has(h3:has-text("In Review"))');
      } },
    { say: 'And the problems board collects everything that still needs fixing: broken links, strings over their limit and open comments. Lesson thirteen covers the whole review workflow.',
      do: async (r) => {
        await r.atWord('problems');
        await r.click('.boards-nav .node:has-text("Problems")');
        await r.waitFor('button.problem');
        await r.atWord('broken');
        await r.hover('button.problem:has-text("Sunken Archive")', 400);
        await r.atWord('strings');
        await r.hover('button.problem:has-text("BARK_ILSE_SPOTTED")', 400);
        await r.atWord('comments');
        await r.hover('button.problem:has-text("open comment")', 400);
      } },

    // ---------------------------------------------------------------- 14. Compile
    { chapter: 'Compile',
      say: 'When it\'s time to share, Compile turns your project into a PDF, a Word document, a web page, a browsable lore wiki, or data files for the game.',
      do: async (r) => {
        await r.atWord('Compile');
        await r.click('.topbar button:has-text("Compile")');
        await r.waitFor('.modal.compile .formats');
        await r.atWord('PDF');
        await r.highlight('.modal.compile .formats', 'Six formats', { hold: 3 });
      } },
    { say: 'Choose a format and the folders to include, then compile. Lesson fourteen walks through every format.',
      do: async (r) => {
        await r.atWord('format');
        await r.click('.format:has(b:text-is("Lore Wiki"))');
        await r.atWord('folders');
        await r.hover('.folder-picks', 500);
        await r.atWord('compile');
        await r.click('.modal footer .btn.primary');
        await r.waitFor('.compile-done', { timeout: 60000 });
        await r.wait(400);
      } },
    { say: 'The lore wiki is a small website the whole team can browse, built from the same documents you write in. Compile it again after big changes, and everyone sees the latest lore.',
      pad: 1.0,
      do: async (r) => {
        await r.atWord('website');
        const wiki = (await r.page.locator('.compile-done code').innerText()).trim();
        await showPage(r, wiki);
        await r.move({ x: 640, y: 380 });
        await r.wait(1500);
        await r.page.mouse.wheel(0, 500);
        await r.atWord('Compile');
        await r.wait(800);
        await backToApp(r);
      } },

    // ---------------------------------------------------------------- 15. Sync
    { chapter: 'GitHub sync',
      say: 'Your project is a git repository. GitScribe commits your work every few minutes, and whenever you switch to another app.',
      do: async (r) => {
        await r.atWord('git');
        await r.hover(node('The Flooded Stair'), 400);
        await r.atWord('commits');
        await r.click('.inspector-tabs button:has-text("History")');
        await r.waitFor('.history-item');
      } },
    { say: 'Every commit, whether automatic, a snapshot or a sync, shows up in the history tab, so you can always see who changed what, and when.',
      do: async (r) => {
        await r.atWord('commit');
        await r.hover('.history-item >> nth=0', 500);
        await r.atWord('snapshot');
        await r.hover('.history-item.snap >> nth=0', 500);
        await r.atWord('who');
        await r.hover('.history-item >> nth=3', 400);
        await r.atWord('when');
        await r.hover('.history-item >> nth=4', 400);
      } },
    { say: 'Right now Lanternfall only lives on this computer. The status bar says it isn\'t connected, and the button at the top reads Connect GitHub.',
      do: async (r) => {
        await r.atWord('status');
        await r.zoom([880, 692, 400, 28], { scale: 1.8 });
        await r.hover('.statusbar >> text=Not connected to GitHub', 600);
        await r.zoomOut();
        await r.atWord('Connect');
        await r.hover('.topbar .sync-btn', 500);
      } },
    { say: 'To share it with your team, open Settings. Enter your name, paste a GitHub access token, and give this project its repository address.',
      do: async (r) => {
        await r.atWord('Settings');
        await r.click('.topbar .icon-btn[title="Settings"]');
        await r.waitFor('.modal[aria-label="Settings"]');
        // Behind the modal: stage what a sync conflict leaves behind (a teammate copy), to show it
        // in the binder below without a real remote.
        const src = fs.readFileSync(r.file(STAIR), 'utf8')
          .replace(/^id: .*$/m, 'id: 01m8tbqzzteammatecopy00000')
          .replace(/^title: .*$/m, "title: The Flooded Stair (teammate's version)");
        fs.writeFileSync(r.file('Manuscript/Act One/the-flooded-stair (from teammate 2026-12-02).md'), src);
        await r.store((s) => s.refreshBinder());
        await r.atWord('name');
        await r.highlight('.modal input[placeholder="Name"]', 'You', { hold: 1.2, wait: false });
        await r.atWord('token');
        await r.highlight('.modal input[type=password]', 'Token, stored encrypted', { hold: 1.6, wait: false });
        await r.atWord('repository');
        await r.highlight('.modal input[placeholder^="https://github.com"]', 'Repository address', { hold: 1.8 });
      } },
    { say: 'Once it\'s connected, that button becomes Sync. One click pulls in your teammates\' work and pushes yours.',
      do: async (r) => {
        await r.click('.modal footer button:has-text("Cancel")');
        await r.atWord('button');
        await r.zoom('.topbar .sync-btn', { scale: 1.8 });
        await r.hover('.topbar .sync-btn', 1200);
        await r.atWord('pulls');
        await r.zoomOut();
        await r.hover(node('The Flooded Stair'), 400);
      } },
    { say: 'If you both edited the same scene, nothing is lost: their version is saved right alongside yours, marked with a warning sign in the binder, so you can merge the two by hand.',
      do: async (r) => {
        await r.atWord('scene');
        await r.hover(node('The Flooded Stair'), 500);
        await r.atWord('alongside');
        await r.highlight('.binder-tree .node:has(.attn)', "Teammate's version", { hold: 2.6, wait: false });
        await r.hover('.binder-tree .node:has(.attn) .attn', 600);
        await r.atWord('merge');
        await r.hover('.binder-tree .node:has(.attn)', 500);
      } },
    { say: 'You never need to type a git command or untangle a conflict marker. Lesson fifteen sets up sync step by step, with a real repository.',
      do: async (r) => {
        await r.atWord('git');
        await r.hover('.inspector .history-item >> nth=0', 500);
        await r.atWord('fifteen');
        await r.hover('.topbar .sync-btn', 500);
      } },

    // ---------------------------------------------------------------- Close
    { chapter: 'Using this course',
      say: 'That\'s GitScribe in one sitting. Each lesson that follows takes one of these areas and goes deeper, in about five minutes.',
      do: async (r) => {
        await r.click(node('Mira Vale'));
        await r.waitFor('.editor-row .ProseMirror');
      } },
    { say: 'Every lesson uses this same Lanternfall project, so the characters, quests and scripts you saw today will feel familiar as you go.',
      do: async (r) => {
        await r.atWord('characters');
        await r.hover(node('Characters'), 300);
        await r.atWord('quests');
        await r.hover(node('Quests'), 300);
        await r.atWord('scripts');
        await r.hover(node('Dialogue'), 400);
      } },
    { say: 'The companion site has every video with chapters, a searchable transcript, key takeaways and a shortcut reference. Keep it open next to the app while you write.',
      do: async (r) => {
        await r.atWord('site');
        await showPage(r, '/Users/kennethloebenberg/MetalMoon/GitScribe/tutorials/site/index.html');
        await r.move({ x: 640, y: 360 });
        await r.atWord('takeaways');
        await r.page.mouse.wheel(0, 500);
        await r.wait(600);
        await r.atWord('Keep');
        await r.move({ x: 520, y: 300 });
      } },
    { say: 'Next up: getting started, where you\'ll set up a project of your own.',
      do: async (r) => {
        await backToApp(r, 'Characters/mira-vale.md');
        await r.hover('.topbar .project-name', 400);
      } },
  ],
};
