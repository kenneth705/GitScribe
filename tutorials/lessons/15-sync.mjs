// Lesson 15: sync with GitHub and teammates. There is no real network or GitHub account here:
// a local HTTPS git server (see _git-server.mjs) stands in for GitHub, and the narration says
// so. The teammate is simulated with system git working on the same bare repository.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startGitServer } from './_git-server.mjs';

const STAIR = 'Manuscript/Act One/the-flooded-stair.md';
const COPY = '.binder-tree .node:has(.attn)';
let srv = null;
let remoteUrl = '';
let teammateDir = '';

function teammateEdits(base) {
  const bare = srv.repoDir('lanternfall.git');
  teammateDir = path.join(base, 'priya');
  const git = (args) => execFileSync('git', args, { cwd: teammateDir, stdio: 'pipe' });
  execFileSync('git', ['clone', '-q', bare, teammateDir]);
  git(['config', 'user.name', 'Priya Shah']);
  git(['config', 'user.email', 'priya@lanternfall.example']);
  const f = path.join(teammateDir, STAIR);
  const txt = fs.readFileSync(f, 'utf8').replace(
    'It did not let go. Somewhere far below, a bell began to ring.',
    'It did not let go. Somewhere below her, in a house that had been underwater for twenty years, someone rang a bell for dinner.',
  );
  fs.writeFileSync(f, txt);
  git(['commit', '-qam', 'Rework the last line of The Flooded Stair']);
  git(['push', '-q', 'origin', 'main']);
}

const lesson = {
  number: 15,
  title: 'Working with GitHub and your team',
  summary: 'Back up on GitHub, sync with your team, and handle shared edits.',
  prepare: async (ctx) => {
    srv = await startGitServer(ctx.base);
    remoteUrl = srv.createRepo('lanternfall.git');
    lesson.env = { NODE_EXTRA_CA_CERTS: srv.cert }; // the app trusts the test server's certificate
  },
  before: async (r) => {
    await r.open(STAIR);
    await r.page.evaluate(() => (globalThis).__gitscribe.getState().set({ inspectorTab: 'info' }));
  },
  after: async () => { await srv?.close(); },
  takeaways: [
    'Sync sends your saved versions to GitHub and brings back your teammates\' work, in one click.',
    'Set your name, a GitHub access token and the repository address once, in Settings.',
    'The token is stored encrypted on your computer, never in the project.',
    'When you and a teammate edit the same document, your version stays and theirs is saved beside it as "(from teammate DATE)", flagged in the binder and on the Problems board.',
    'Compare, copy what you want to keep, move the copy to the trash, and sync again.',
  ],
  shortcuts: [{ keys: 'Meta+s', does: 'Save now (sync also saves first)' }],
  related: ['07-history', '13-review', '01-getting-started'],
  segments: [
    { chapter: 'What sync does',
      say: 'Until now, everything you have written lives on this one computer. In this lesson you will connect the project to GitHub, so your work is backed up and your whole team can write in the same project.',
      do: async (r) => {
        await r.atWord('computer');
        await r.zoom('.statusbar > span:last-child', { scale: 1.8 });
        await r.wait(1500);
        await r.zoomOut();
        await r.atWord('github');
        await r.hover('.topbar .sync-btn', 400);
      } },
    { say: 'GitScribe already keeps a history for you. Every few minutes, and whenever you switch to another app, it quietly saves a version of the project.',
      do: async (r) => {
        await r.atWord('history');
        await r.click('.inspector-tabs button:has-text("History")');
        await r.atWord('version');
        await r.hover('.history-item >> nth=0', 400);
      } },
    { say: 'Sync takes those saved versions, sends them up to GitHub, and brings back whatever your teammates have written. One button does both.',
      do: async (r) => {
        await r.atWord('sync');
        await r.move('.topbar .sync-btn');
        await r.atWord('button');
        await r.highlight('.topbar .sync-btn', 'Sync', { hold: 1.6 });
      } },
    { say: 'Right now it says Connect GitHub, and the grey dot means this project is not connected yet.',
      do: async (r) => {
        await r.atWord('grey');
        await r.zoom('.topbar .sync-btn', { scale: 2 });
        await r.wait(1600);
        await r.zoomOut();
      } },

    { chapter: 'Settings',
      say: 'Click it, and Settings opens.',
      do: async (r) => {
        await r.atWord('click');
        await r.click('.topbar .sync-btn');
        await r.waitFor('.modal[aria-label="Settings"]');
      } },
    { say: 'First, your name and email. Your name appears next to each version in History, so your team can see who wrote what.',
      do: async (r) => {
        await r.atWord('name');
        await r.highlight('.modal .row2', 'You', { hold: 2 });
      } },
    { say: 'Next, GitHub access. GitHub asks for a token, which is like a password made just for this app. The steps underneath walk you through making one.',
      do: async (r) => {
        await r.atWord('token');
        await r.highlight('.modal input[type=password]', 'Access token', { hold: 1.8 });
        await r.atWord('steps');
        await r.zoom('.modal ol.steps', { scale: 1.6 });
      } },
    { say: 'Open the link, give the token access to only your writing repository, set Contents to read and write, then paste it here.',
      do: async (r) => {
        await r.atWord('link');
        await r.hover('.modal ol.steps a', 300);
        await r.atWord('only');
        await r.hover('.modal ol.steps li >> nth=1', 300);
        await r.atWord('contents');
        await r.hover('.modal ol.steps li >> nth=2', 300);
        await r.atWord('paste');
        await r.zoomOut();
        await r.move('.modal input[type=password]');
      } },
    { say: 'It is stored encrypted on your computer and never written into the project. Our test server does not need a token, so we will leave this empty.',
      do: async (r) => {
        await r.atWord('encrypted');
        await r.highlight('.modal section:has(input[type=password]) p.hint', null, { hold: 1.6 });
      } },
    { say: 'Last, the repository address. On GitHub you would create an empty repository and copy its address. For this video, a test server on this computer stands in for GitHub, so the address points at this computer.',
      do: async (r) => {
        await r.atWord('address');
        await r.click('.modal input[placeholder^="https://github.com"]');
        await r.atWord('points');
        await r.type(remoteUrl, { delay: 28 });
      } },
    { say: 'Press Save.',
      do: async (r) => {
        await r.atWord('save');
        await r.click('.modal footer .btn.primary');
        await r.waitFor('.modal[aria-label="Settings"]', { state: 'detached' });
      } },

    { chapter: 'Your first sync',
      say: 'The button now says Sync, and its tooltip tells you how many saved versions are not on GitHub yet.',
      do: async (r) => {
        await r.page.waitForSelector('.topbar .sync-btn:has-text("Sync")');
        await r.atWord('sync');
        await r.hover('.topbar .sync-btn', 300);
        const title = await r.page.getAttribute('.topbar .sync-btn', 'title');
        await r.atWord('tooltip');
        r.note(`Tooltip: “${title}”`, 3);
      } },
    { say: 'Click Sync. The first time, it sends the whole project, so give it a moment.',
      do: async (r) => {
        await r.atWord('click');
        await r.click('.topbar .sync-btn');
        await r.waitFor('.toast:has-text("Synced")', { timeout: 30000 });
        await r.highlight('.toast:has-text("Synced")', null, { hold: 2.5, wait: false });
      } },
    { say: 'Synced. Everything is backed up. The dot turns green, and the status bar shows which repository you are connected to.',
      do: async (r) => {
        await r.atWord('green');
        await r.zoom('.topbar .sync-btn', { scale: 2 });
        await r.wait(900);
        await r.atWord('status');
        await r.zoom('.statusbar > span:last-child', { scale: 1.8 });
        await r.wait(1200);
        await r.zoomOut();
      } },
    { say: 'Make it a habit: sync when you sit down to write, so you start with your team\'s latest work, and sync again when you stop.',
      do: async (r) => {
        await r.atWord('sync');
        await r.hover('.topbar .sync-btn', 500);
      } },

    { say: 'What if you are offline, on a train, say? To show you, we will switch our test server off.',
      do: async (r) => {
        await r.atWord('offline');
        await srv.pause();
        await r.hover('.topbar .sync-btn', 400);
      } },
    { say: 'Your writing keeps saving on your computer as usual. Press Sync, and the button turns red and says Offline.',
      do: async (r) => {
        await r.atWord('press');
        await r.click('.topbar .sync-btn');
        await r.waitFor('.topbar .sync-btn:has-text("Offline")', { timeout: 30000 });
        await r.zoom('.topbar .sync-btn', { scale: 2 });
        await r.wait(1600);
        await r.zoomOut();
      } },
    { say: 'Nothing is lost. When you are back online, press Sync again.',
      do: async (r) => {
        await srv.resume();
        await r.atWord('sync');
        await r.click('.topbar .sync-btn');
        await r.waitFor('.topbar .sync-btn:has-text("Synced")', { timeout: 30000 });
      } },

    { chapter: 'When a teammate edits the same scene',
      say: 'Now, on her own computer, Priya rewrites the last line of The Flooded Stair, and syncs.',
      do: async (r) => {
        teammateEdits(r.base);
        r.note('Meanwhile, on Priya\'s computer…', 3);
        await r.click('.inspector-tabs button:has-text("Details")');
        await r.atWord('last');
        await r.page.evaluate(() => document.querySelector('.ProseMirror p:last-of-type')?.scrollIntoView({ block: 'center' }));
        await r.hover('.ProseMirror p:last-of-type', 500);
      } },
    { say: 'You have not synced yet, and you change the same line yourself.',
      do: async (r) => {
        await r.atWord('change');
        await r.editorEnd();
        await r.type(' It sounded like her name.');
      } },
    { say: 'Press Sync.',
      do: async (r) => {
        await r.atWord('sync');
        await r.click('.topbar .sync-btn');
        await r.waitFor('.toast:has-text("edited by both")', { timeout: 30000 });
        await r.highlight('.toast:has-text("edited by both")', null, { hold: 3, wait: false });
      } },
    { say: 'GitScribe tells you that one document was edited by both of you. It never mixes two versions together, and it never fills your scene with confusing conflict markers.',
      do: async (r) => {
        await r.atWord('both');
        await r.hover('.topbar .sync-btn', 300);
      } },
    { say: 'Your version stays where it was. Priya\'s is saved right beside it, marked with a warning sign.',
      do: async (r) => {
        await r.atWord('your');
        await r.hover('.binder-tree .node.sel', 400);
        await r.atWord('beside');
        await r.highlight(COPY, 'From teammate', { hold: 2 });
      } },
    { say: 'Open it. The title says it is the teammate\'s version, and the last line is Priya\'s.',
      do: async (r) => {
        await r.atWord('open');
        await r.click(COPY);
        await r.waitFor('.ProseMirror');
        await r.atWord('title');
        await r.highlight('.doc-title', null, { hold: 1.4, wait: false });
        await r.atWord('line');
        await r.page.evaluate(() => document.querySelector('.ProseMirror p:last-of-type')?.scrollIntoView({ block: 'center' }));
        await r.hover('.ProseMirror p:last-of-type', 400);
      } },
    { say: 'The Problems board lists it as an edit conflict too, so nobody forgets about it.',
      do: async (r) => {
        await r.atWord('problems');
        await r.click('.boards-nav .node:has-text("Problems")');
        await r.waitFor('button.problem');
        await r.atWord('conflict');
        await r.highlight('button.problem:has-text("conflict")', 'Edit conflict', { hold: 1.8 });
      } },
    {
      say: 'To compare, open your version, then right-click the copy and choose Open in split. Now the two endings sit side by side.',
      do: async (r) => {
        await r.atWord('open');
        await r.click('.binder-tree .node:has(.name:text-is("The Flooded Stair"))');
        await r.waitFor('.editor-row .ProseMirror');
        await r.atWord('right');
        await r.rightClick(COPY);
        await r.atWord('split');
        await r.click('.menu button:has-text("Open in split")');
        await r.waitFor('.split-pane .ProseMirror');
        await r.atWord('side');
        await r.page.evaluate(() => document.querySelectorAll('.ProseMirror').forEach((pm) => pm.querySelector('p:last-of-type')?.scrollIntoView({ block: 'center' })));
        await r.hover('.editor-row .ProseMirror p:last-of-type', 600);
        await r.hover('.split-pane .ProseMirror p:last-of-type', 600);
      } },
    { say: 'Copy anything you want to keep into your version, close the split, then move the copy to the trash. It stays in the history, so nothing is ever lost.',
      do: async (r) => {
        await r.atWord('close');
        await r.click('.split-pane [title="Close split"]');
        await r.atWord('trash');
        await r.rightClick(COPY);
        await r.click('.menu button:has-text("Move to trash")');
        await r.waitFor(COPY, { state: 'detached' });
      } },
    { say: 'Sync once more, and you are both up to date.',
      do: async (r) => {
        await r.atWord('sync');
        await r.click('.topbar .sync-btn');
        await r.waitFor('.topbar .sync-btn:has-text("Synced")', { timeout: 30000 });
        await r.atWord('date');
        await r.zoom('.topbar .sync-btn', { scale: 2 });
        await r.wait(800);
        await r.zoomOut();
      } },

    { chapter: 'Bringing in a teammate',
      say: 'How does a new teammate get the project in the first place? They open GitScribe, and on the welcome screen they choose Download from GitHub.',
      do: async (r) => {
        await r.atWord('welcome');
        await r.click('.topbar .icon-btn[title="Close project"]');
        await r.waitFor('.welcome');
        await r.atWord('download');
        await r.click('.big-action:has-text("Download from GitHub")');
        await r.waitFor('#purl');
      } },
    { say: 'They paste the same repository address, pick a folder, and they have the whole project, history included. They will need their own token in Settings, too.',
      do: async (r) => {
        await r.atWord('paste');
        await r.click('#purl');
        await r.type(remoteUrl, { delay: 22 });
        await r.atWord('folder');
        await r.hover('.welcome .btn.primary', 500);
        await r.atWord('token');
        await r.move('.welcome .hint a:has-text("Settings")').catch(() => {});
      } },
    { say: 'We already have the project, so back we go.',
      do: async (r) => {
        await r.atWord('back');
        await r.click('.welcome button:has-text("Back")');
        await r.click('.recent-item >> nth=0');
        await r.waitFor('.binder .node');
      } },

    { chapter: 'Recap',
      say: 'To recap: connect once in Settings with your name, a token and the repository address. Press Sync when you start and when you stop. And when a teammate\'s version appears, compare, merge by hand, and trash the copy. That wraps up GitScribe Essentials. Happy writing.',
      do: async (r) => {
        await r.atWord('settings');
        await r.hover('.topbar .icon-btn[title="Settings"]', 300);
        await r.atWord('sync');
        await r.hover('.topbar .sync-btn', 300);
        await r.atWord('version');
        await r.hover('.binder-tree .node:has(.name:text-is("The Flooded Stair"))', 300);
      } },
  ],
};
export default lesson;
