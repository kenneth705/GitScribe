import fs from 'node:fs';
import path from 'node:path';

const board = (name) => `.boards-nav .node:has-text("${name}")`;
const gnode = (title) => `.react-flow__node:has(.gt:text-is("${title}"))`;
const edge = (label) => `.react-flow__edge-text:text-is("${label}")`;
const field = (label) => `.inspector div:has(> label.label:text-is("${label}"))`;

export default {
  number: 9,
  title: 'Boards',
  summary: 'See relationships, quest order, story beats, the world timeline and the codex drawn live from your documents.',
  setup: { project: 'demo' },
  // Acts are sorted by name ("Act Three" lands before "Act Two"), so the demo's acts are numbered,
  // which is what the lesson recommends.
  prepare: async (ctx) => {
    const dir = path.join(ctx.root, 'Narrative', 'Story Beats');
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.md') || f === '_folder.md') continue;
      const p = path.join(dir, f);
      const s = fs.readFileSync(p, 'utf8').replace(/^act: Act One$/m, 'act: Act 1').replace(/^act: Act Two$/m, 'act: Act 2').replace(/^act: Act Three$/m, 'act: Act 3');
      fs.writeFileSync(p, s);
    }
  },
  before: async (r) => {
    await r.open('Characters/mira-vale.md');
  },
  takeaways: [
    'Boards are live views of your documents: nothing is stored separately, so they never go out of date.',
    "Relationship lines come from each character's Relationships field, written as “Name: how they're related”.",
    "Quest flow arrows come from each quest's Prerequisites field and point to what a quest unlocks.",
    'Story beats are grouped by their Act field and sorted by Order; number your acts so they sort correctly.',
    'The world timeline sorts by Sort key, so the date can be any text; leave gaps of ten between keys.',
  ],
  shortcuts: [],
  related: ['04-inspector', '08-wiki-links', '13-review'],
  segments: [
    { chapter: 'Boards at a glance',
      say: "Boards give you a bird's-eye view of your whole game. They sit at the top of the binder, and each one draws a picture from documents you've already written.",
      do: async (r) => {
        await r.atWord('top');
        await r.highlight('.boards-nav', 'Boards', { hold: 2.6 });
      } },
    { say: 'Nothing on a board is stored separately. Change a character or a quest, and the board redraws itself, so it never goes out of date.',
      do: async (r) => {
        await r.atWord('character');
        await r.hover('.binder-tree .node:has(.name:text-is("Characters"))', 500);
        await r.atWord('board');
        await r.hover(board('Relationships'), 300);
      } },
    { say: "In this lesson we'll tour five of them: relationships, quest flow, story beats, the world timeline and the codex.",
      do: async (r) => {
        await r.atWord('relationships'); await r.hover(board('Relationships'), 100);
        await r.atWord('quest'); await r.hover(board('Quest flow'), 100);
        await r.atWord('beats'); await r.hover(board('Story beats'), 100);
        await r.atWord('timeline'); await r.hover(board('World timeline'), 100);
        await r.atWord('codex'); await r.hover(board('Codex'), 100);
      } },

    { chapter: 'Relationships',
      say: 'Open Relationships. Every character, faction and location becomes a card, and the labelled lines show how they connect.',
      do: async (r) => {
        await r.atWord('open');
        await r.click(board('Relationships'));
        await r.waitFor('.react-flow__node');
        await r.atWord('lines');
        await r.highlight(edge('apprentice'), null, { hold: 1.8 });
      } },
    { say: "That's a lot at once. Use the checkboxes to choose what's shown. Turn off factions and locations, and you're left with just the cast.",
      do: async (r) => {
        await r.atWord('checkboxes');
        await r.highlight('.board-bar', null, { hold: 1.4, wait: false });
        await r.atWord('factions');
        await r.click('.board-bar label.check:has-text("Faction")');
        await r.atWord('locations');
        await r.click('.board-bar label.check:has-text("Location")');
        await r.wait(900);
        await r.page.click('.react-flow__controls-fitview');
        await r.wait(700);
      } },
    { say: 'Now the lines are easier to follow. Sister Ilse is Tam\'s confessor, and the Drowned Warden keeps Tam captive.',
      do: async (r) => {
        await r.zoom('.graph', { scale: 1.35 });
        await r.atWord('ilse');
        await r.hover(gnode('Sister Ilse'), 200);
        await r.atWord('confessor');
        await r.hover(edge('confessor'), 100);
        await r.highlight(edge('confessor'), 'confessor', { hold: 1.4 });
        await r.atWord('keeps');
        await r.hover(edge('keeps captive'), 100);
        await r.highlight(edge('keeps captive'), 'keeps captive', { hold: 1.4 });
      } },
    { say: 'Where cards or labels overlap, drag the cards wherever you like. Scroll to zoom, and the fit view button brings everything back into frame.',
      do: async (r) => {
        await r.atWord('drag');
        const b = await r.box(gnode('Sister Ilse'));
        await r.drag(gnode('Sister Ilse'), { x: b.x + b.width / 2 + 140, y: b.y + b.height / 2 + 60 });
        await r.zoomOut();
        await r.atWord('fit');
        await r.click('.react-flow__controls-fitview');
        r.note('Card positions are not saved: rearrange freely while you think.', 3);
      } },
    { say: 'So where do these lines come from? Double-click a card to open its document. Let\'s open Sela Marrow.',
      do: async (r) => {
        await r.atWord('double');
        await r.hover(gnode('Sela Marrow'), 200);
        await r.atWord('open', { offset: 0.2 });
        await r.dblclick(gnode('Sela Marrow'));
        await r.waitFor('.inspector');
      } },
    { say: "In the inspector, Sela's Relationships field holds one entry per person: their name, a colon, and how they're related.",
      do: async (r) => {
        await r.atWord('relationships');
        await r.highlight(field('Relationships'), 'Relationships', { hold: 3 });
      } },
    { say: "Let's add one. Type {{Sister Ilse, colon, distrusts|Sister Ilse: distrusts}}, and press Enter.",
      do: async (r) => {
        await r.atWord('add');
        await r.click(`${field('Relationships')} .chips input`);
        await r.atWord('type');
        await r.type('Sister Ilse: distrusts');
        await r.press('Enter');
      } },
    { say: 'Back on the board, the new line is already there.',
      do: async (r) => {
        await r.atWord('board');
        await r.click(board('Relationships'));
        await r.waitFor(edge('distrusts'));
        await r.wait(400);
        await r.highlight(edge('distrusts'), 'New relationship', { hold: 2 });
      } },
    { say: 'Fields like Faction and Region draw lines too. And Mentions in text adds a moving line wherever one document links to another.',
      do: async (r) => {
        await r.atWord('faction');
        await r.highlight(edge('faction'), null, { hold: 1.4, wait: false });
        await r.atWord('mentions');
        await r.click('.board-bar label.check:has-text("Mentions in text")');
        await r.wait(2200);
        await r.click('.board-bar label.check:has-text("Mentions in text")');
      } },

    { chapter: 'Quest flow',
      say: 'Quest flow lays out your quests from left to right, in the order the player can do them.',
      do: async (r) => {
        await r.atWord('quest');
        await r.click(board('Quest flow'));
        await r.waitFor('.react-flow__node');
        await r.wait(400);
        await r.page.click('.react-flow__controls-fitview');
        await r.wait(500);
        await r.atWord('left');
        await r.move(gnode('The Last Lantern'));
        await r.atWord('right');
        await r.move(gnode('The Bell of Saint Aurel'));
      } },
    { say: 'Each arrow points from a quest to the quests it unlocks. The Bell of Saint Aurel needs two. One arrow hides behind the inn card, so drag the card down to see it.',
      do: async (r) => {
        await r.atWord('bell');
        await r.highlight(gnode('The Bell of Saint Aurel'), 'Needs two quests', { hold: 1.6, wait: false });
        await r.atWord('hides');
        await r.hover(gnode('What the Inn Remembers'), 200);
        await r.atWord('drag');
        const b = await r.box(gnode('What the Inn Remembers'));
        await r.drag(gnode('What the Inn Remembers'), { x: b.x + b.width / 2, y: b.y + b.height / 2 + 150 });
      } },
    { say: 'Now both are clear: Passage Across, and What the Inn Remembers, each lead to the bell.',
      do: async (r) => {
        await r.atWord('passage');
        await r.highlight(gnode('Passage Across'), null, { hold: 1.2, wait: false });
        await r.hover(gnode('Passage Across'), 100);
        await r.atWord('inn');
        await r.highlight(gnode('What the Inn Remembers'), null, { hold: 1.2, wait: false });
        await r.hover(gnode('What the Inn Remembers'), 100);
        await r.atWord('bell');
        await r.hover(gnode('The Bell of Saint Aurel'), 200);
      } },
    { say: "Those arrows come from each quest's Prerequisites field. Double-click a quest to check them.",
      do: async (r) => {
        await r.atWord('double');
        await r.dblclick(gnode('The Bell of Saint Aurel'));
        await r.waitFor('.inspector');
        await r.highlight(field('Prerequisites'), 'Prerequisites', { hold: 2.4 });
      } },
    { say: 'Share this view with your quest designer, so you can both see what unlocks what, and spot a quest that nothing leads to.',
      do: async (r) => {
        await r.atWord('share');
        await r.click(board('Quest flow'));
        await r.waitFor('.react-flow__node');
        await r.atWord('unlocks');
        await r.hover(gnode('Passage Across'), 300);
      } },

    { say: 'There\'s also a New quest button for adding one straight from the board. Fill in its prerequisites, and it slots into place.',
      do: async (r) => {
        await r.atWord('new');
        await r.highlight('.board-bar button:has-text("New quest")', 'New quest', { hold: 2.2 });
      } },

    { chapter: 'Story beats',
      say: 'Story beats is your plot on a wall: one column per act, with the beats in order.',
      do: async (r) => {
        await r.atWord('story');
        await r.click(board('Story beats'));
        await r.waitFor('.acts .act');
        await r.atWord('column');
        await r.hover('.acts .act >> nth=0 >> h3', 100);
        await r.highlight('.acts .act >> nth=0', null, { hold: 1.6 });
      } },
    { say: 'The chips on a card show the quests and dialogue tied to that beat, so you can see where each moment happens in the game.',
      do: async (r) => {
        await r.atWord('chips');
        await r.hover('.card:has-text("The Brother\'s Map") .mini-chips', 100);
        await r.highlight('.card:has-text("The Brother\'s Map") .mini-chips', null, { hold: 1.6 });
        await r.hover('.card:has-text("Crossing the Black Water") .mini-chips', 300);
      } },
    { say: "Columns come from each beat's Act field, and the order comes from its Order field. Let's open Ilse's Offer.",
      do: async (r) => {
        await r.atWord('open');
        await r.click('.card:has-text("Ilse\'s Offer")');
        await r.waitFor('.inspector');
        await r.zoom(field('Act'), { scale: 1.6 });
        await r.highlight(field('Order'), null, { hold: 1.2 });
      } },
    { say: "Say Oren's secret should come out before Ilse makes her offer. Change the Order to four.",
      do: async (r) => {
        await r.atWord('change');
        await r.click(`${field('Order')} input`);
        await r.press('Meta+a');
        await r.type('4');
        await r.wait(400);
        await r.zoomOut();
      } },
    { say: 'Back on the board, the two cards have swapped places.',
      do: async (r) => {
        await r.atWord('board');
        await r.click(board('Story beats'));
        await r.waitFor('.acts .act');
        await r.atWord('swapped');
        await r.hover('.card:has-text("Ilse\'s Offer")', 100);
        await r.highlight('.acts .act >> nth=1', null, { hold: 2 });
      } },
    { say: 'A tip: acts are sorted by name, so number them, Act 1, Act 2, Act 3, and the columns will always line up.',
      do: async (r) => {
        await r.atWord('acts');
        await r.zoom('.acts', { scale: 1.3 });
        await r.atWord('number');
        await r.hover('.acts .act >> nth=0 >> h3', 100);
        await r.highlight('.acts .act >> nth=0 >> h3', null, { hold: 1, wait: false });
        await r.hover('.acts .act >> nth=1 >> h3', 300);
        await r.wait(1500);
        await r.zoomOut();
      } },

    { chapter: 'World timeline',
      say: 'The world timeline puts your history in order, from the casting of the bell to the night the game begins.',
      do: async (r) => {
        await r.atWord('timeline');
        await r.click(board('World timeline'));
        await r.waitFor('ol.timeline li');
        await r.atWord('casting');
        await r.hover('ol.timeline li >> nth=0', 200);
        await r.atWord('game');
        await r.hover('ol.timeline li >> nth=4', 200);
      } },
    { say: 'The chips under each event show who and what was involved, so you can check where a character was at any point in your history.',
      do: async (r) => {
        await r.atWord('chips');
        await r.highlight('ol.timeline li >> nth=3 >> .mini-chips', null, { hold: 2.4 });
      } },
    { say: 'The date can be any text, like "the Night of Bells". The order comes from a separate number, the Sort key.',
      do: async (r) => {
        await r.atWord('date');
        await r.highlight('ol.timeline li >> nth=1 >> .when', null, { hold: 1.6, wait: false });
        await r.atWord('order');
        await r.click('ol.timeline li:has-text("Tam Vale Disappears")');
        await r.waitFor('.inspector');
        await r.highlight(field('Sort key'), 'Sort key', { hold: 1.6 });
      } },
    { say: 'Leave gaps of ten between keys, so you can slip a new event in later. Events you add with the New event button get a gap of ten for you.',
      do: async (r) => {
        await r.atWord('gaps');
        await r.zoom(field('Sort key'), { scale: 1.6 });
        await r.wait(900);
        await r.zoomOut();
        await r.atWord('new');
        await r.click(board('World timeline'));
        await r.waitFor('ol.timeline li');
        await r.highlight('.board-bar button:has-text("New event")', null, { hold: 1.4 });
      } },

    { chapter: 'Codex',
      say: 'Finally, the codex gathers every place, faction, character, item and lore entry into one illustrated reference.',
      do: async (r) => {
        await r.atWord('codex');
        await r.click(board('Codex'));
        await r.waitFor('.codex-card');
        await r.atWord('illustrated');
        await r.hover('.codex-card >> nth=1', 300);
      } },
    { say: 'Cards use each document\'s image, or the first picture in its text. Type in the filter, and only the matching cards stay.',
      do: async (r) => {
        await r.atWord('type');
        await r.click('input[placeholder="Filter the codex…"]');
        await r.type('bell');
        await r.wait(300);
        await r.hover('.codex-card >> nth=-1', 300);
      } },
    { say: 'Click a card to open it. It\'s a quick way to check a detail mid-scene, without hunting through folders.',
      do: async (r) => {
        await r.atWord('click');
        await r.click('.codex-card:has(h4:text-is("The Drowned Bell"))');
        await r.waitFor('.inspector');
      } },
    { say: "The Review and Problems boards live here too. We'll cover them in the lesson on reviewing your work.",
      do: async (r) => {
        await r.atWord('review');
        await r.hover(board('Review'), 200);
        await r.atWord('problems');
        await r.hover(board('Problems'), 200);
      } },
    { say: 'So: boards are live views of your documents, drawn from fields you already fill in. Next, we\'ll pin clues on images and build a mood board.',
      do: async (r) => {
        await r.atWord('boards');
        await r.highlight('.boards-nav', null, { hold: 2.2 });
      } },
  ],
};
