// Lesson 1: Getting started. Welcome screen, new project, what's on disk, workspace tour,
// theme, settings. Starts on the Welcome screen with Lanternfall in the recent list.
const tree = (name) => `.binder-tree .node:has(.name:text-is("${name}"))`;
/** Expand a binder folder (only clicks the twisty if it is still closed). */
async function expand(r, name) {
  const tw = r.page.locator(`${tree(name)} .twisty`).first();
  if (await tw.evaluate((el) => el.classList.contains('open'))) { await r.hover(tree(name), 250); return; }
  await r.click(`${tree(name)} .twisty`);
}

export default {
  number: 1,
  title: 'Getting started',
  summary: 'Create a project, see what GitScribe keeps on disk, and find your way around the workspace.',
  setup: { project: 'demo', openProject: false },
  takeaways: [
    'Start from the welcome screen: New project, Download from GitHub, or Open a folder.',
    'A project is an ordinary folder: binder folders are real folders, documents are Markdown files, images live in assets.',
    'Every project is also a git repository, so GitScribe keeps a full history and can back it up to GitHub.',
    'The workspace has five parts: top bar, binder, editor, inspector and status bar.',
    'Put your name in Settings so your teammates can see who wrote what.',
  ],
  shortcuts: [
    { keys: 'Meta+k', does: 'Search the project' },
    { keys: 'Meta+Shift+f', does: 'Focus mode' },
    { keys: 'Meta+s', does: 'Save now' },
  ],
  related: ['02-binder', '03-editor', '15-sync'],
  segments: [
    // ---------------------------------------------------------------- welcome
    { chapter: 'The welcome screen',
      say: 'In this lesson you will create your first GitScribe project, see what it looks like on your disk, and take a tour of the workspace.',
      do: async (r) => {
        await r.atWord('create');
        await r.move('.welcome-hero h1');
        await r.atWord('tour');
        await r.move('.welcome-card', { offset: { x: 0, y: 40 } });
      } },
    { say: 'This is the welcome screen. On the left are three ways in. Start a new project, download one your team already keeps on GitHub, or open a project folder that is already on this computer.',
      do: async (r) => {
        await r.atWord('three');
        await r.atWord('start');
        await r.highlight('.big-action:has-text("New project")', 'New project', { hold: 1.4, wait: false });
        await r.hover('.big-action:has-text("New project")', 300);
        await r.atWord('download');
        await r.highlight('.big-action:has-text("Download from GitHub")', 'Download from GitHub', { hold: 1.6, wait: false });
        await r.hover('.big-action:has-text("Download from GitHub")', 300);
        await r.atWord('open');
        await r.highlight('.big-action:has-text("Open a folder")', 'Open a folder', { hold: 1.6, wait: false });
        await r.hover('.big-action:has-text("Open a folder")', 300);
      } },
    { say: 'On the right is your list of recent projects. One click reopens any of them, and the gear opens your settings.',
      do: async (r) => {
        await r.atWord('recent');
        { const b = await r.box('.welcome-recent'); await r.zoom([b.x, b.y, b.width, 110], { scale: 1.5 }); }
        await r.hover('.recent-item', 600);
        await r.atWord('gear');
        await r.hover('.welcome-recent .icon-btn[title="Settings"]', 700);
        await r.zoomOut();
      } },
    // ---------------------------------------------------------------- download
    { say: 'If your studio already has a writing project on GitHub, choose Download from GitHub and paste the address of the repository.',
      do: async (r) => {
        await r.atWord('choose');
        await r.click('.big-action:has-text("Download from GitHub")');
        await r.atWord('paste');
        await r.click('#purl');
        await r.type('https://github.com/lanternfall-studio/writing');
      } },
    { say: 'For a private repository, add your GitHub access token in Settings first. This link takes you straight there.',
      do: async (r) => {
        await r.atWord('private');
        await r.zoom('.welcome .hint', { scale: 1.6 });
        await r.atWord('link');
        await r.hover('.welcome .hint a:has-text("Settings")', 700);
        await r.zoomOut();
      } },
    { say: 'Then click Choose folder and download. GitScribe downloads the project and its history into a folder you pick, and opens it. We will just go back for now.',
      do: async (r) => {
        await r.atWord('choose');
        await r.highlight('.welcome .btn.primary', 'Pick a folder, then it downloads', { hold: 2.2, wait: false });
        await r.hover('.welcome .btn.primary', 600);
        await r.atWord('back');
        await r.click('.welcome button:has-text("Back")');
      } },
    // ---------------------------------------------------------------- new project
    { chapter: 'Creating a project',
      say: 'To start fresh, click New project and give it a name. I will call mine Tidewater.',
      do: async (r) => {
        await r.atWord('click');
        await r.click('.big-action:has-text("New project")');
        await r.atWord('name');
        await r.click('#pname');
        await r.atWord('call');
        await r.type('Tidewater');
      } },
    { say: 'Click Choose folder and create, then pick a folder in the window that opens, such as Documents. GitScribe creates a Tidewater folder inside it.',
      do: async (r) => {
        await r.stubDialog([r.base]);
        await r.atWord('choose');
        await r.click('.welcome .btn.primary:has-text("Choose folder")');
        await r.waitFor('.binder-tree .node');
        await r.atWord('inside');
        await r.move('.topbar .project-name');
      } },
    { say: 'And here is the new project. The binder is already filled with folders for the writing a game needs: concept, narrative, the manuscript, characters, the world, dialogue, quests, and the strings your engine displays.',
      do: async (r) => {
        await r.atWord('binder');
        await r.highlight('.binder-tree', 'Starter folders', { hold: 2.0, wait: false });
        await r.atWord('concept');
        await r.hover(tree('Concept'), 200);
        await r.atWord('manuscript');
        await r.hover(tree('Manuscript'), 200);
        await r.atWord('characters');
        await r.hover(tree('Characters'), 200);
        await r.atWord('world');
        await r.hover(tree('World'), 200);
        await r.atWord('dialogue');
        await r.hover(tree('Dialogue'), 200);
        await r.atWord('quests');
        await r.hover(tree('Quests'), 200);
        await r.atWord('strings');
        await r.hover(tree('Strings'), 200);
      } },
    { say: 'There is even a Start here document inside the manuscript, so you have somewhere to begin typing.',
      do: async (r) => {
        await r.atWord('start');
        await expand(r, 'Manuscript');
        await r.atWord('document');
        await r.click(tree('Start here'));
        await r.atWord('typing');
        await r.move('.editor-row .ProseMirror');
      } },
    // ---------------------------------------------------------------- on disk
    { chapter: 'What a project is on disk',
      say: 'Here is what makes GitScribe different. Every folder in the binder is a real folder on your disk, and every document is a plain Markdown file.',
      do: async (r) => {
        await r.atWord('folder');
        await r.hover(tree('Manuscript'), 400);
        await r.atWord('document');
        await r.hover(tree('Start here'), 300);
        r.note('Tidewater/Manuscript/start-here.md', 4);
        await r.atWord('markdown');
        await r.move('.editor-row .ProseMirror');
      } },
    { say: 'The details you fill in, like status and tags, are stored at the top of that same file. Pictures you add are copied into an assets folder next to your writing.',
      do: async (r) => {
        await r.atWord('details');
        await r.move('aside.inspector select >> nth=0');
        await r.atWord('pictures');
        r.note('Images are copied to Tidewater/assets/', 3.5);
        await r.move('.editor-row .ProseMirror');
      } },
    { say: 'The whole project is also a git repository, the version control that programmers use. GitScribe saves as you type, records a version every few minutes, and can back everything up to GitHub. You never have to touch git yourself.',
      do: async (r) => {
        await r.atWord('repository');
        await r.zoom('.statusbar span:has-text("Not connected to GitHub")', { scale: 1.6 });
        await r.atWord('saves');
        await r.hover('.statusbar span:has-text("Saved")', 600);
        await r.atWord('github');
        await r.hover('.statusbar span:has-text("Not connected to GitHub")', 600);
        await r.atWord('never');
        await r.zoomOut();
      } },
    { say: 'Because it is all plain text, nothing is locked inside the app. Any text editor can open your files, and your engine tools can read them too.',
      do: async (r) => {
        await r.atWord('plain');
        await r.move('.editor-row .ProseMirror');
        await r.atWord('engine');
        await r.move(tree('Strings'));
      } },
    // ---------------------------------------------------------------- tour
    { chapter: 'A tour of the workspace',
      say: 'To see a project with real writing in it, I will close this one with the house button, and open Lanternfall, the demo project we use throughout this course.',
      do: async (r) => {
        await r.atWord('close');
        await r.click('.topbar .icon-btn[title="Close project"]');
        await r.atWord('open');
        await r.click('.recent-item:has-text("Lanternfall")');
        await r.waitFor('.binder-tree .node');
      } },
    { say: 'I will open a scene from act one, Lanterns on the Water.',
      do: async (r) => {
        await r.atWord('open');
        await expand(r, 'Manuscript');
        await r.atWord('act');
        await expand(r, 'Act One');
        await r.atWord('lanterns');
        await r.click(tree('Lanterns on the Water'));
      } },
    { say: 'Across the top is the top bar. It holds the project name, a switch for folder views, and buttons for focus mode, the inspector, the theme, compile, and settings.',
      do: async (r) => {
        const tip = async (sel, label) => { await r.highlight(sel, label, { hold: 1.0, pad: 3, wait: false }); await r.hover(sel, 150); };
        await r.atWord('top');
        await r.move('.topbar .project-name');
        await r.atWord('name');
        await tip('.topbar .project-name', 'Project name');
        await r.atWord('switch');
        await tip('.topbar .segmented', 'Folder views');
        await r.atWord('focus');
        await tip('.topbar .icon-btn[title^="Focus mode"]', 'Focus');
        await r.atWord('inspector');
        await tip('.topbar .icon-btn[title^="Inspector"]', 'Inspector');
        await r.atWord('theme');
        await tip('.topbar .icon-btn[title="Light theme"]', 'Theme');
        await r.atWord('compile');
        await tip('.topbar button:has-text("Compile")', 'Compile');
        await r.atWord('settings');
        await tip('.topbar .icon-btn[title="Settings"]', 'Settings');
      } },
    { say: 'At the far right is Connect GitHub. Once your project is linked to a GitHub repository, it becomes the Sync button.',
      do: async (r) => {
        await r.atWord('connect');
        await r.highlight('.topbar .sync-btn', 'Becomes Sync', { hold: 2.0, pad: 3, wait: false });
        await r.hover('.topbar .sync-btn', 500);
      } },
    { say: 'On the left, the binder holds every document in the project. In the middle is the editor, where you write.',
      do: async (r) => {
        await r.atWord('binder');
        await r.highlight('aside.binder', 'Binder', { hold: 1.8, wait: false });
        await r.move('aside.binder', { offset: { x: 0, y: 60 } });
        await r.atWord('editor');
        await r.page.evaluate(() => document.querySelector('.editor-row .editor-scroll')?.scrollTo({ top: 0 }));
        await r.highlight('.editor-scroll', 'Editor', { hold: 1.8, wait: false });
        await r.move('.doc-title');
      } },
    { say: 'On the right, the inspector shows the details of the open document: its synopsis, status, tags, and fields that depend on what kind of document it is.',
      do: async (r) => {
        await r.atWord('inspector');
        await r.highlight('aside.inspector', 'Inspector', { hold: 1.8, wait: false });
        await r.atWord('synopsis');
        await r.hover('aside.inspector textarea', 300);
        await r.atWord('status');
        await r.hover('aside.inspector select >> nth=0', 300);
        await r.atWord('fields');
        await r.move('aside.inspector input.field >> nth=0');
      } },
    { say: 'And the status bar along the bottom counts your words, tracks this writing session, and tells you whether everything is saved.',
      do: async (r) => {
        await r.atWord('status');
        await r.zoom('.statusbar .session', { scale: 1.6 });
        await r.atWord('counts');
        await r.hover('.statusbar span >> nth=0', 400);
        await r.atWord('session');
        await r.hover('.statusbar .session', 400);
        await r.atWord('saved');
        await r.zoom('.statusbar span:has-text("Saved")', { scale: 1.6 });
        await r.hover('.statusbar span:has-text("Saved")', 600);
        await r.zoomOut();
      } },
    { say: 'When you want more room to write, the inspector button hides that right-hand panel. Click it again to bring it back.',
      do: async (r) => {
        await r.atWord('inspector');
        await r.click('.topbar .icon-btn[title^="Inspector"]');
        await r.atWord('again');
        await r.click('.topbar .icon-btn[title^="Inspector"]');
      } },
    // ---------------------------------------------------------------- theme + settings
    { chapter: 'Theme and settings',
      say: 'GitScribe opens in a dark theme. If you prefer a light page, click the sun, and the whole app switches to a light theme. Click the moon to switch back.',
      do: async (r) => {
        await r.atWord('sun');
        await r.click('.topbar .icon-btn[title="Light theme"]');
        await r.move('.doc-title', { offset: { x: 300, y: 160 } });
        await r.atWord('moon');
        await r.click('.topbar .icon-btn[title="Dark theme"]');
      } },
    { say: 'Now open Settings with the gear. Put your name and email here. They label every version you save, so your team can see who wrote what.',
      do: async (r) => {
        await r.atWord('gear');
        await r.click('.topbar .icon-btn[title="Settings"]');
        await r.atWord('name');
        await r.click('.modal input[placeholder="Name"]', { count: 3 });
        await r.type('Alex Morgan');
        await r.atWord('label');
        await r.highlight('.modal input[placeholder="Email (optional)"]', 'Shown in the history', { hold: 1.8, wait: false });
      } },
    { say: 'Below that are GitHub access and this project\'s repository address, for backing up and syncing. We will set those up in the sync lesson, so leave them empty for now.',
      do: async (r) => {
        await r.atWord('github');
        await r.hover('.modal input[type=password]', 500);
        await r.atWord('repository');
        await r.hover('.modal input[placeholder^="https://github.com"]', 500);
      } },
    { say: 'Click Save, and you are ready to write.',
      do: async (r) => {
        await r.atWord('save');
        await r.click('.modal footer .btn.primary');
      } },
    { say: 'That is the basics: a project is a folder of plain text with a history behind it, and the workspace has five parts. Next, we will dig into the binder and the document types built for game writing.',
      do: async (r) => {
        await r.atWord('folder');
        await r.move('aside.binder', { offset: { x: 0, y: 40 } });
        await r.atWord('binder');
        await r.hover(tree('Characters'), 500);
      } },
  ],
};
