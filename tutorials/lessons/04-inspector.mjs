// Lesson 4: The inspector. Synopsis, status, label, type, tags, typed fields (character,
// link, list, portrait image), notes, word targets and the session goal.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'demo', 'images');
const SCENE = 'Manuscript/Act One/bells-beneath.md';
const tree = (name) => `.binder-tree .node:has(.name:text-is("${name}"))`;
const field = (label) => `.inspector div:has(> label.label:text-is("${label}"))`;
async function expand(r, name) {
  const tw = r.page.locator(`${tree(name)} .twisty`).first();
  if (await tw.evaluate((el) => el.classList.contains('open'))) { await r.hover(tree(name), 250); return; }
  await r.click(`${tree(name)} .twisty`);
}
/** Pick a <select> option without opening the native popup (it can't be recorded). */
async function choose(r, sel, value) {
  await r.move(sel);
  r.log({ type: 'click', x: r.pos.x, y: r.pos.y, button: 'left', count: 1 });
  await r.wait(250);
  await r.page.locator(sel).first().selectOption(value);
  await r.wait(300);
}
const STATUS = '.inspector select >> nth=0';
const LABEL = '.inspector select >> nth=1';
const TYPE = '.inspector select >> nth=2';

export default {
  number: 4,
  title: 'The inspector',
  summary: 'Give every document a synopsis, status, tags and the fields its type needs, and track your word counts.',
  before: async (r) => {
    await r.wait(1200); // the app opens its own first document after load; open ours after that
    await r.open(SCENE);
    await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'Bells Beneath', null, { timeout: 15000 });
  },
  takeaways: [
    'The synopsis is the one-line summary shown on corkboard cards and in tooltips.',
    'Status and label track where a document is and what it is for; labels add a colour dot in the binder.',
    'Each document type adds its own fields, such as a character\'s portrait, faction, speaker ID and relationships.',
    'Link fields take another document\'s title, so GitScribe can connect your characters, places and quests.',
    'Set a word target per document, and a session goal by clicking the session counter in the status bar.',
  ],
  shortcuts: [
    { keys: 'Enter', does: 'Add a tag or list item' },
    { keys: 'Backspace', does: 'Remove the last tag (in an empty tag box)' },
  ],
  related: ['02-binder', '05-folder-views', '07-history', '08-wiki-links', '13-review'],
  segments: [
    // ---------------------------------------------------------------- basics
    { chapter: 'Details at a glance',
      say: 'The inspector on the right holds everything about a document that is not the text itself. In this lesson, we will fill it in for a rough scene, Bells Beneath, and then for a character.',
      do: async (r) => {
        await r.atWord('inspector');
        await r.highlight('aside.inspector', 'Inspector', { hold: 2.0, wait: false });
        await r.move('aside.inspector', { offset: { x: 150, y: 140 } });
        await r.atWord('bells');
        await r.hover('.doc-title', 400);
      } },
    { say: 'Start with the synopsis: a sentence or two on what happens. It shows on the corkboard cards, so you can scan a whole act without opening a single scene.',
      do: async (r) => {
        await r.atWord('synopsis');
        await r.click('.inspector textarea');
        await r.press('Meta+End');
        await r.type(' The bell answers back.');
        await r.atWord('corkboard');
        await r.highlight('.inspector textarea', 'Shown on corkboard cards', { hold: 2.0, wait: false });
      } },
    { say: 'Status tracks where the document is in your process, from idea, through draft and review, to approved and locked. These are rough notes, so I will set it to Draft.',
      do: async (r) => {
        await r.atWord('status');
        await r.zoom('.inspector .row2', { scale: 1.6 });
        await r.hover(STATUS, 300);
        await r.atWord('draft');
        await r.atWord('draft');
        await choose(r, STATUS, 'Draft');
      } },
    { say: 'One status is special. Locked marks the text as final: it becomes read-only until someone unlocks it, while the inspector fields stay editable. The review lesson covers that.',
      do: async (r) => {
        await r.atWord('locked');
        await r.highlight(STATUS, 'Locked = text is read-only', { hold: 2.0, wait: false });
        await r.hover(STATUS, 500);
        await r.atWord('review');
        await r.move(LABEL);
      } },
    { say: 'The label says what kind of content it is: main story, side content, world, a placeholder, or cut. Each label has a colour, shown as a dot in the binder.',
      do: async (r) => {
        await r.atWord('label');
        await r.hover(LABEL, 300);
        await r.atWord('main');
        await r.hover(LABEL, 200);
        await r.atWord('colour');
        await r.zoomOut();
        await r.atWord('dot');
        await r.zoom(`${tree('Bells Beneath')} .lbl`, { scale: 1.8 });
        await r.hover(`${tree('Bells Beneath')} .lbl`, 600);
      } },
    { say: 'Watch the dot as I switch this scene to Main story. It is really optional, though, so I will set it back to Side content.',
      do: async (r) => {
        await r.atWord('switch');
        await choose(r, LABEL, 'Main story');
        await r.move(`${tree('Bells Beneath')} .lbl`);
        await r.atWord('back');
        await choose(r, LABEL, 'Side content');
        await r.move(`${tree('Bells Beneath')} .lbl`);
        await r.wait(500);
        await r.zoomOut();
      } },
    // ---------------------------------------------------------------- tags + type
    { chapter: 'Tags and types',
      say: 'Tags are free-form keywords. Type one and press Enter. They are useful for searches, like every scene tagged with the bell.',
      do: async (r) => {
        await r.atWord('type');
        await r.click(`${field('Tags')} .chips input`);
        await r.type('bell');
        await r.atWord('enter');
        await r.shortcut('Enter', 'Add tag');
        await r.atWord('useful');
        await r.highlight(`${field('Tags')} .chips`, 'Tags', { hold: 1.6, wait: false });
      } },
    { say: 'To remove one, click its little cross, or press backspace in the empty box.',
      do: async (r) => {
        await r.atWord('cross');
        await r.zoom(`${field('Tags')} .chips`, { scale: 1.8 });
        await r.hover(`${field('Tags')} .chip:has-text("bell") button`, 500);
        await r.atWord('backspace');
        await r.wait(400);
        await r.zoomOut();
      } },
    { say: 'The type says what kind of document this is. If you started something as a note and it grew into a scene, change it here, and the fields below change to match.',
      do: async (r) => {
        await r.atWord('type');
        await r.highlight(TYPE, 'Document type', { hold: 1.8, wait: false });
        await r.hover(TYPE, 300);
        await r.atWord('fields');
        await r.move(`${field('POV character')} input`);
      } },
    { say: 'A scene, for example, asks for a point of view character, a location, and the characters who appear in it.',
      do: async (r) => {
        await r.atWord('point');
        await r.hover(`${field('POV character')} input`, 300);
        await r.atWord('location');
        await r.hover(`${field('Location')} input`, 300);
        await r.atWord('characters');
        await r.hover(`${field('Characters')} .chips`, 400);
      } },
    // ---------------------------------------------------------------- typed fields
    { chapter: 'Fields for each type',
      say: 'Let\'s look at a character. I will open Mira Vale.',
      do: async (r) => {
        await expand(r, 'Characters');
        await r.atWord('mira');
        await r.click(tree('Mira Vale'));
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'Mira Vale');
      } },
    { say: 'Characters get a portrait. To replace it, click Remove, then click the empty box and pick a picture in the window that opens.',
      do: async (r) => {
        await r.page.locator(`${field('Portrait')}`).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await r.wait(400);
        await r.atWord('portrait');
        await r.highlight('.inspector .img-field', 'Portrait', { hold: 1.6, wait: false });
        await r.hover('.inspector .img-field', 300);
        await r.atWord('remove');
        await r.click(`${field('Portrait')} button:has-text("Remove")`);
        await r.waitFor('.inspector .img-field:has-text("Add image")');
        await r.stubDialog([path.join(IMAGES, 'mira-vale.jpg')]);
        await r.atWord('empty');
        await r.hover('.inspector .img-field', 600);
        await r.atWord('pick');
        await r.click('.inspector .img-field');
        await r.waitFor('.inspector .img-field img');
      } },
    { say: 'Role and speaker ID are plain text. The speaker ID is the name used in dialogue scripts, so lines written for Mira find their way back to this page.',
      do: async (r) => {
        await r.atWord('role');
        await r.page.evaluate(() => document.querySelector('.inspector-body')?.scrollTo({ top: 400, behavior: 'smooth' }));
        await r.wait(400);
        await r.hover(`${field('Role')} input`, 300);
        await r.atWord('speaker');
        await r.zoom(`${field('Speaker ID')} input`, { scale: 1.7 });
        await r.hover(`${field('Speaker ID')} input`, 600);
        await r.atWord('dialogue');
        await r.zoomOut();
      } },
    { say: 'Faction is a link field. You type the title of another document, here The Lamplighters, and GitScribe connects the two.',
      do: async (r) => {
        await r.atWord('faction');
        await r.hover(`${field('Faction')} input`, 300);
        await r.atWord('title');
        await r.highlight(`${field('Faction')} input`, 'Links to a faction document', { hold: 2.0, wait: false });
      } },
    { say: 'Relationships are a list. Each one is a name, a colon, and how they relate. I will add Sister Ilse, who Mira does not trust.',
      do: async (r) => {
        await r.atWord('relationships');
        await r.hover(`${field('Relationships')} .chips`, 300);
        await r.atWord('add');
        await r.click(`${field('Relationships')} .chips input`);
        await r.type('Sister Ilse: distrusts');
        await r.atWord('trust');
        await r.press('Enter');
      } },
    { say: 'These connections feed the relationship map and the Links tab, which you will meet in later lessons.',
      do: async (r) => {
        await r.atWord('connections');
        await r.highlight(`${field('Relationships')} .chips`, 'Feeds the relationship map', { hold: 1.8, wait: false });
        await r.atWord('links');
        await r.hover('.inspector-tabs button:has-text("Links")', 500);
      } },
    { say: 'Quests work the same way. In The Bell of Saint Aurel, the quest giver is Sister Ilse, and the prerequisites list the two quests the player must finish first.',
      do: async (r) => {
        await expand(r, 'Quests');
        await r.atWord('bell');
        await r.click(tree('The Bell of Saint Aurel'));
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'The Bell of Saint Aurel');
        await r.atWord('giver');
        await r.hover(`${field('Quest giver')} input`, 400);
        await r.atWord('prerequisites');
        await r.highlight(`${field('Prerequisites')} .chips`, 'Prerequisites', { hold: 2.2, wait: false });
        await r.hover(`${field('Prerequisites')} .chips`, 400);
      } },
    { say: 'Fill those in, and the quest flow board can draw your quests in the order the player unlocks them. Rewards, like The Warden\'s Key, are a simple list.',
      do: async (r) => {
        await r.atWord('quest');
        await r.hover(`${field('Prerequisites')} .chips`, 300);
        await r.atWord('rewards');
        await r.hover(`${field('Rewards')} .chips`, 500);
      } },
    { say: 'Every one of these fields is saved as plain text at the top of the document\'s Markdown file, so nothing is hidden in a database.',
      do: async (r) => {
        await r.atWord('fields');
        r.note('In the file: giver: Sister Ilse', 4);
        await r.move(`${field('Quest giver')} input`);
        await r.atWord('markdown');
        await r.move('.editor-row .ProseMirror', { offset: { x: 300, y: 40 } });
      } },
    // ---------------------------------------------------------------- notes + teasers
    { chapter: 'Notes and the other tabs',
      say: 'The Notes tab is a scratch pad for the document: research, reminders, ideas you are not ready to use. It is saved with the document, but it is not part of the text you compile.',
      do: async (r) => {
        await r.atWord('notes');
        await r.click('.inspector-tabs button:has-text("Notes")');
        await r.atWord('research');
        await r.click('.inspector textarea');
        await r.type('Ask design: can the player refuse Ilse\'s price?');
      } },
    { say: 'The other tabs get their own lessons. Links shows what connects to this document, Comments holds your team\'s review notes, and History lets you compare and restore older versions.',
      do: async (r) => {
        await r.atWord('links');
        await r.hover('.inspector-tabs button:has-text("Links")', 250);
        await r.atWord('comments');
        await r.hover('.inspector-tabs button:has-text("Comments")', 250);
        await r.atWord('history');
        await r.hover('.inspector-tabs button:has-text("History")', 400);
      } },
    // ---------------------------------------------------------------- targets
    { chapter: 'Word targets',
      say: 'Back to our scene, and the Details tab. Writing to a length? Put a word target here. I will aim for six hundred words.',
      do: async (r) => {
        await r.atWord('back');
        await r.click(tree('Bells Beneath'));
        await r.page.waitForFunction(() => document.querySelector('.doc-title')?.value === 'Bells Beneath');
        await r.atWord('details');
        await r.click('.inspector-tabs button:has-text("Details")');
        await r.atWord('target');
        await r.click('.inspector input[type=number]');
        await r.atWord('six');
        await r.type('600');
      } },
    { say: 'Right next to it, Words shows how many you have now.',
      do: async (r) => {
        await r.atWord('words');
        await r.zoom(`${field('Words')}`, { scale: 1.8 });
        await r.hover(`${field('Words')} .field`, 700);
        await r.zoomOut();
      } },
    { say: 'A progress bar appears under the title, and fills as you write.',
      do: async (r) => {
        await r.atWord('progress');
        await r.zoom('.page .target-badge', { scale: 1.8 });
        await r.hover('.page .target-badge', 900);
        await r.atWord('fills');
        await r.zoomOut();
      } },
    { say: 'For a goal across everything you write today, click the session counter in the status bar, and enter a number. I will set five hundred.',
      do: async (r) => {
        await r.atWord('session');
        await r.click('.statusbar .session');
        await r.waitFor('.modal input');
        await r.highlight('.modal', 'Session goal', { hold: 1.6, wait: false });
        await r.atWord('five');
        await r.page.keyboard.press('Meta+a');
        await r.press('Backspace');
        await r.wait(400);
        await r.type('500', { delay: 160 });
        await r.wait(600);
        await r.press('Enter');
      } },
    { say: 'Now the status bar shows your progress toward that goal as you work.',
      do: async (r) => {
        await r.atWord('status');
        await r.zoom('.statusbar .session', { scale: 1.8 });
        await r.hover('.statusbar .session', 900);
        await r.atWord('work');
        await r.zoomOut();
      } },
    { say: 'That is the inspector: a synopsis, status and tags for every document, fields shaped to each type, notes, and targets to keep you moving. Next, we will see all that come together in the corkboard and outliner.',
      do: async (r) => {
        await r.atWord('synopsis');
        await r.hover('.inspector textarea', 300);
        await r.atWord('fields');
        await r.move(`${field('POV character')} input`);
        await r.atWord('corkboard');
        await r.hover('.topbar .segmented', 400);
      } },
  ],
};
