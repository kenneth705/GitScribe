// Lesson 2: The binder and document types. Selecting/expanding, the New menu and its
// type groups (character + quest), folders, drag to reorder and nest, rename, trash,
// context menu, collections teaser.
const tree = (name) => `.binder-tree .node:has(.name:text-is("${name}"))`;
async function expand(r, name) {
  const tw = r.page.locator(`${tree(name)} .twisty`).first();
  if (await tw.evaluate((el) => el.classList.contains('open'))) { await r.hover(tree(name), 250); return; }
  await r.click(`${tree(name)} .twisty`);
}
async function collapse(page, name) {
  const tw = page.locator(`${tree(name)} .twisty`).first();
  if (await tw.evaluate((el) => el.classList.contains('open'))) await tw.click();
}
const titleIs = (r, t) => r.page.waitForFunction((t) => document.querySelector('.doc-title')?.value === t, t, { timeout: 10000 });

export default {
  number: 2,
  title: 'The binder and document types',
  summary: 'Organise your project in the binder and create characters, quests and more from game-ready templates.',
  before: async (r) => {
    // More room for the tree: fold the Boards list (it gets its own lesson).
    const open = await r.page.locator('.boards-nav .collections-head .twisty.open').count();
    if (open) await r.page.click('.boards-nav .collections-head');
    for (const f of ['Manuscript', 'Characters', 'Quests', 'World']) await collapse(r.page, f).catch(() => {});
    await r.open('Characters/mira-vale.md');
    await collapse(r.page, 'Characters');
  },
  takeaways: [
    'Click a folder to see its contents as cards; click the arrow beside it to expand it in the binder.',
    'The New menu groups more than twenty game document types, and each starts from a template with its own inspector fields.',
    'New documents go into the folder you have selected; drag rows to reorder them or drop them on a folder to nest them.',
    'Double-click to rename. Renaming a document also renames its file.',
    'Trash moves a document to a hidden trash folder; it stays in the project history.',
  ],
  shortcuts: [
    { keys: 'Meta+k', does: 'Search the project' },
    { keys: 'Enter', does: 'Confirm a rename (Esc cancels)' },
  ],
  related: ['01-getting-started', '04-inspector', '05-folder-views', '06-search'],
  segments: [
    // ---------------------------------------------------------------- finding your way
    { chapter: 'Finding your way',
      say: 'The binder is where your whole project lives. In this lesson you will learn to move around it, create game documents from templates, and keep everything organised.',
      do: async (r) => {
        await r.atWord('binder');
        await r.highlight('.binder-tree', 'Binder', { hold: 2.0, wait: false });
        await r.move('.binder-tree', { offset: { x: 120, y: 80 } });
        await r.atWord('create');
        await r.hover('.binder-head .btn.primary', 500);
      } },
    { say: 'Click a folder to select it. The main area shows everything inside it as cards, which is great for getting an overview.',
      do: async (r) => {
        await r.atWord('click');
        await r.click(tree('Characters'));
        await r.atWord('cards');
        await r.move('main.main', { offset: { x: 380, y: 260 } });
      } },
    { say: 'To open a folder in the binder itself, click the small arrow beside it. Folders only expand from the arrow, so clicking a name never reshuffles your tree.',
      do: async (r) => {
        await r.atWord('arrow');
        await r.zoom(tree('Characters'), { scale: 1.6 });
        await r.click(`${tree('Characters')} .twisty`);
        await r.atWord('only');
        await r.zoomOut();
      } },
    { say: 'Click a document to open it in the editor. Each one has an icon showing what kind of document it is: Mira Vale is a character.',
      do: async (r) => {
        await r.atWord('click');
        await r.click(tree('Mira Vale'));
        await r.atWord('icon');
        await r.zoom(`${tree('Mira Vale')} .ico`, { scale: 1.8 });
        await r.hover(`${tree('Mira Vale')} .ico`, 500);
        await r.atWord('character');
        await r.zoomOut();
      } },
    { say: 'The coloured dot at the end of a row is the document\'s label, like main story or side content. You will set those in the inspector.',
      do: async (r) => {
        await r.atWord('dot');
        await r.zoom(`${tree('Mira Vale')} .lbl`, { scale: 1.8 });
        await r.hover(`${tree('Mira Vale')} .lbl`, 500);
        await r.atWord('side');
        await r.hover(`${tree('Sela Marrow')} .lbl`, 400);
        await r.atWord('inspector');
        await r.zoomOut();
      } },
    { say: 'Above the tree are the search box and the Boards list, which open visual views like the quest flow and the relationship map. Both have lessons of their own.',
      do: async (r) => {
        await r.atWord('search');
        await r.hover('#project-search', 400);
        await r.atWord('boards');
        await r.hover('.boards-nav .collections-head', 500);
        await r.atWord('both');
        await r.move(tree('Mira Vale'));
      } },
    // ---------------------------------------------------------------- document types
    { chapter: 'Game document types',
      say: 'Now let\'s add someone new. With the Characters folder selected, click New.',
      do: async (r) => {
        await r.atWord('characters');
        await r.click(tree('Characters'));
        await r.atWord('new');
        await r.click('.binder-head .btn.primary');
        await r.waitFor('.menu .group');
      } },
    { say: 'This menu is grouped the way a game\'s writing is: concept, narrative, characters, the world, dialogue, quests, and text for the engine, like string tables and codex entries.',
      do: async (r) => {
        await r.atWord('grouped');
        await r.highlight('.menu.cols', 'Document types', { hold: 2.0, wait: false });
        await r.atWord('concept');
        await r.hover('.menu .group:has-text("Concept")', 150);
        await r.atWord('narrative');
        await r.hover('.menu .group:has-text("Narrative")', 150);
        await r.atWord('world');
        await r.hover('.menu .group:has-text("World")', 150);
        await r.atWord('dialogue');
        await r.hover('.menu button:has-text("Dialogue")', 150);
        await r.atWord('quests');
        await r.hover('.menu button:has-text("Quest")', 150);
        await r.atWord('string');
        await r.hover('.menu button:has-text("String Table")', 200);
      } },
    { say: 'Pick Character, and type a name. This is Wick Tallow, a lamplighter\'s apprentice.',
      do: async (r) => {
        await r.atWord('character');
        await r.click('.menu button:has-text("Character")');
        await titleIs(r, 'New Character');
        await r.atWord('name');
        await r.type('Wick Tallow\n');
      } },
    { say: 'The new document arrives with a template: headings for want versus need, voice, backstory and arc, so you never start from a blank page.',
      do: async (r) => {
        await r.atWord('template');
        await r.move('.editor-row .ProseMirror h2 >> nth=0');
        await r.atWord('want');
        await r.hover('.editor-row .ProseMirror h2 >> nth=1', 300);
        await r.atWord('voice');
        await r.hover('.editor-row .ProseMirror h2 >> nth=2', 300);
        await r.atWord('backstory');
        await r.hover('.editor-row .ProseMirror h2 >> nth=3', 300);
      } },
    { say: 'And the inspector shows fields made for characters: a portrait, a role, a faction, the speaker ID used in dialogue scripts, and relationships.',
      do: async (r) => {
        await r.atWord('inspector');
        await r.zoom('aside.inspector', { scale: 1.3 });
        await r.atWord('portrait');
        await r.hover('.inspector .img-field', 250);
        await r.atWord('role');
        await r.hover('.inspector div:has(> label.label:text-is("Role")) input', 200);
        await r.atWord('faction');
        await r.hover('.inspector div:has(> label.label:text-is("Faction")) input', 200);
        await r.atWord('speaker');
        await r.hover('.inspector div:has(> label.label:text-is("Speaker ID")) input', 250);
        await r.atWord('relationships');
        await r.hover('.inspector div:has(> label.label:text-is("Relationships")) input', 400);
        await r.zoomOut();
      } },
    { say: 'Every type works this way. Select the Quests folder, choose New, then Quest. I will call it Light the Harbour.',
      do: async (r) => {
        await r.atWord('quests');
        await r.click(tree('Quests'));
        await r.atWord('new');
        await r.click('.binder-head .btn.primary');
        await r.waitFor('.menu .group');
        await r.atWord('quest');
        await r.click('.menu button:has-text("Quest")');
        await titleIs(r, 'New Quest');
        await r.atWord('call');
        await r.type('Light the Harbour\n');
      } },
    { say: 'This time the template has a hook, objectives and fail states, and the inspector asks for the quest giver, prerequisites and rewards.',
      do: async (r) => {
        await r.atWord('hook');
        await r.hover('.editor-row .ProseMirror h2:has-text("Hook")', 300);
        await r.atWord('objectives');
        await r.hover('.editor-row .ProseMirror h2:has-text("Objectives")', 300);
        await r.atWord('giver');
        await r.hover('.inspector div:has(> label.label:text-is("Quest giver")) input', 300);
        await r.atWord('prerequisites');
        await r.hover('.inspector div:has(> label.label:text-is("Prerequisites")) input', 300);
        await r.atWord('rewards');
        await r.hover('.inspector div:has(> label.label:text-is("Rewards")) input', 300);
      } },
    { say: 'Not sure which type to pick? Start with a note or plain text. You can change the type at any time in the inspector.',
      do: async (r) => {
        await r.atWord('note');
        r.note('Writing → Note / Idea, or Text', 3);
        await r.atWord('inspector');
        await r.highlight('.inspector select >> nth=2', 'Type', { hold: 1.8, wait: false });
        await r.hover('.inspector select >> nth=2', 400);
      } },
    { say: 'A new document always goes into the folder you have selected. If nothing is selected, it goes to its type\'s home folder, so a new location lands in World, under Locations.',
      do: async (r) => {
        await r.atWord('folder');
        await r.highlight(tree('Quests'), 'Selected folder', { hold: 1.8, wait: false });
        await r.hover(tree('Quests'), 300);
        await r.atWord('location');
        r.note('New Location  →  World / Locations', 3);
        await r.hover(tree('World'), 400);
      } },
    // ---------------------------------------------------------------- folders + order
    { chapter: 'Folders and order',
      say: 'Folders keep big projects manageable. Right-click the Quests folder and choose New folder. It opens ready to rename, so I will type Side Quests.',
      do: async (r) => {
        await r.atWord('right');
        await r.rightClick(tree('Quests'));
        await r.atWord('new');
        await r.click('.menu button:has-text("New folder")');
        await r.waitFor('.binder input.rename');
        await r.atWord('type');
        await r.page.keyboard.press('Meta+a');
        await r.type('Side Quests\n');
        await r.waitFor(tree('Side Quests'));
      } },
    { say: 'Folders can nest as deep as you like. The demo keeps its scenes in an Act One folder, inside the manuscript, so each act stays tidy.',
      do: async (r) => {
        await r.atWord('nest');
        await expand(r, 'Manuscript');
        await r.atWord('act');
        await r.highlight(tree('Act One'), 'Folder inside a folder', { hold: 2.2, wait: false });
        await r.hover(tree('Act One'), 500);
        await r.atWord('tidy');
        await r.wait(400);
        await r.click(`${tree('Manuscript')} .twisty`);
      } },
    { say: 'Now drag Light the Harbour onto the new folder to file it inside.',
      do: async (r) => {
        await r.atWord('drag');
        await r.drag(tree('Light the Harbour'), tree('Side Quests'));
        await r.waitFor(tree('Side Quests') + ' .twisty.open').catch(() => {});
        await r.atWord('inside');
        await r.hover(tree('Light the Harbour'), 300);
      } },
    { say: 'Dragging also sets the order. Drop near the top edge of a row to place a document before it. I will move Wick up, just under his mentor Oren Hask.',
      do: async (r) => {
        await r.atWord('order');
        await r.move(tree('Wick Tallow'));
        await r.atWord('move');
        await r.drag(tree('Wick Tallow'), tree('Sela Marrow'), { toOffset: { x: 60, y: 3 } });
        await r.atWord('oren');
        await r.hover(tree('Oren Hask'), 300);
      } },
    { say: 'That order is saved in the project, so your whole team sees the same binder.',
      do: async (r) => {
        await r.atWord('order');
        await r.highlight(tree('Wick Tallow'), 'Saved order', { hold: 1.8 });
      } },
    // ---------------------------------------------------------------- rename + trash
    { chapter: 'Rename, trash and the context menu',
      say: 'To rename anything, double-click it, or right-click and choose Rename. I will rename the new folder to Optional Quests. The folder on disk is renamed to match.',
      do: async (r) => {
        await r.atWord('double');
        await r.hover(tree('Side Quests'), 300);
        await r.atWord('right');
        await r.rightClick(tree('Side Quests'));
        await r.atWord('choose');
        await r.click('.menu button:has-text("Rename")');
        await r.waitFor('.binder input.rename');
        await r.atWord('optional');
        await r.page.keyboard.press('Meta+a');
        await r.type('Optional Quests');
        await r.shortcut('Enter', 'Rename');
        await r.waitFor(tree('Optional Quests'));
        await r.atWord('disk');
        await expand(r, 'Optional Quests');
      } },
    { say: 'Right-click a document for everything else. You can add a document or folder right here, open it in a split beside the one you are writing, or rename it.',
      do: async (r) => {
        await r.atWord('right');
        await r.rightClick(tree('Light the Harbour'));
        await r.atWord('document');
        await r.hover('.menu button:has-text("New document here")', 250);
        await r.atWord('folder');
        await r.hover('.menu button:has-text("New folder")', 250);
        await r.atWord('split');
        await r.hover('.menu button:has-text("Open in split")', 300);
        await r.atWord('rename');
        await r.hover('.menu button:has-text("Rename")', 300);
      } },
    { say: 'And at the bottom, Move to trash. GitScribe asks you to confirm, then moves the file into the project\'s hidden trash folder. It is kept there, and in the project history, so nothing is lost and it can be recovered.',
      do: async (r) => {
        await r.atWord('trash');
        await r.hover('.menu button:has-text("Move to trash")', 1000);
        await r.atWord('confirm');
        await r.click('.menu button:has-text("Move to trash")');
        await r.atWord('hidden');
        r.note('Trash folder: Lanternfall/.gitscribe/trash/', 4);
        await r.atWord('history');
        await r.move(tree('Optional Quests'));
      } },
    // ---------------------------------------------------------------- collections
    { chapter: 'Collections',
      say: 'Below the tree are your collections: saved searches that gather documents from across the project.',
      do: async (r) => {
        await r.atWord('collections');
        await r.highlight('.collections', 'Collections', { hold: 2.0 });
      } },
    { say: 'Click Act One drafts, and the binder lists every scene in the manuscript. Clear the search to get your tree back. You will learn to build your own in the search lesson.',
      do: async (r) => {
        await r.atWord('act');
        await r.click('.collections .node:has-text("Act One drafts")');
        await r.waitFor('.search-results');
        await r.atWord('scene');
        await r.move('.search-results', { offset: { x: 110, y: 60 } });
        await r.atWord('clear');
        await r.click('.binder-search-wrap .clear');
        await r.atWord('search');
        await r.hover('#project-search', 300);
      } },
    { say: 'So that is the binder: folders you can click into or expand, templates for every kind of game document, and drag and drop to keep it all in order. Next, we will start writing in the editor.',
      do: async (r) => {
        await r.atWord('folders');
        await r.hover(tree('Characters'), 300);
        await r.atWord('templates');
        await r.hover('.binder-head .btn.primary', 300);
        await r.atWord('editor');
        await r.move('main.main', { offset: { x: 380, y: 300 } });
      } },
  ],
};
