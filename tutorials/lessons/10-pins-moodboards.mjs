import path from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'demo', 'images');
const field = (label) => `.inspector div:has(> label.label:text-is("${label}"))`;
const pin = (n) => `.pin-image button.pin >> nth=${n - 1}`;
const note = (n) => `ol.pin-list li >> nth=${n - 1}`;
const binderDoc = (title) => `.binder-tree .node:has(.name:text-is("${title}"))`;

/** Point inside the pin image, as fractions of its width and height. */
async function at(r, fx, fy) {
  const b = await r.box('.pin-image');
  return { x: b.x + b.width * fx, y: b.y + b.height * fy };
}

export default {
  number: 10,
  title: 'Image pins and mood boards',
  summary: 'Pin clues on environment art and location maps, and collect visual references in a mood board.',
  setup: { project: 'demo' },
  before: async (r) => {
    await r.open('World/Locations/the-drowned-quarter.md'); // expands Locations in the binder
    for (let i = 0; i < 3; i++) {
      await r.open('World/Environments/the-greywater-inn.md');
      const ok = await r.page.waitForFunction(() => document.querySelector('.page .doc-title')?.value === 'The Greywater Inn' && document.querySelector('.pin-image img')?.complete, null, { timeout: 8000 }).then(() => true, () => false);
      if (ok) break;
    }
    await r.page.evaluate(() => document.querySelector('.pinboard').scrollIntoView({ block: 'start' }));
    await r.wait(300);
  },
  takeaways: [
    'Environmental stories always show a pin board; locations show one once they have key art.',
    'Click the image to drop a numbered pin, then describe the clue. Pins are saved with the document.',
    'Drag a pin to move it; click a pin to highlight it, and edit its note in the list below the image.',
    'Mood boards show their images as a grid: click for a full-size view, drop image files to add more.',
    'Dropped images are copied into the project’s assets folder, so they sync with everything else.',
  ],
  shortcuts: [],
  related: ['03-editor', '04-inspector', '09-boards'],
  segments: [
    { chapter: 'Pins on an image',
      say: 'Some stories are told by a room, not a character. In GitScribe you can pin those clues right onto the concept art, so writers, artists and level designers all point at the same spot.',
      do: async (r) => {
        await r.atWord('room');
        await r.highlight('.pin-image', null, { hold: 2.2, wait: false });
        await r.atWord('pin');
        await r.hover(pin(1), 300);
      } },
    { say: 'The writer decides what a room should say, the artist paints it, and the level designer builds it. Pins give all three of you one shared, numbered list of clues.',
      do: async (r) => {
        await r.atWord('artist');
        await r.hover(pin(2), 300);
        await r.atWord('numbered');
        await r.highlight('ol.pin-list', null, { hold: 2, wait: false });
      } },
    { say: 'This is the Greywater Inn, an environmental story. Its picture comes from the {{Concept slash screenshot|Concept / screenshot}} field in the inspector.',
      do: async (r) => {
        await r.atWord('greywater');
        await r.hover('.pinboard-head', 300);
        await r.atWord('concept');
        await r.highlight(field('Concept / screenshot'), 'Concept image', { hold: 2 });
      } },
    { say: 'Each numbered pin marks a clue the player should find: the supper still on the table, an empty cradle, a drawing, a bricked-up door.',
      do: async (r) => {
        await r.atWord('supper'); await r.hover(pin(1), 100);
        await r.atWord('cradle'); await r.hover(pin(2), 100);
        await r.atWord('drawing'); await r.hover(pin(3), 100);
        await r.atWord('bricked'); await r.hover(pin(4), 100);
      } },
    { say: 'Below the image, every pin has a note. Hover a note, and its pin lights up, so you always know which clue is which.',
      do: async (r) => {
        await r.atWord('note');
        await r.hover(note(2), 900);
        await r.atWord('lights');
        await r.hover(note(4), 900);
      } },

    { chapter: 'Adding a pin',
      say: "To add a clue, click the image where it belongs. Let's mark the lantern hanging by the fireplace.",
      do: async (r) => {
        await r.move(await at(r, 0.5, 0.2));
        await r.atWord('lantern');
        await r.click(await at(r, 0.252, 0.33));
        await r.waitFor('.modal input');
      } },
    { say: "GitScribe asks what's at pin five. Type a short note, and press Add pin.",
      do: async (r) => {
        await r.atWord('type');
        await r.type('Lantern still burning after twenty-three years');
        await r.atWord('add');
        await r.click('.modal button:has-text("Add pin")');
        await r.wait(400);
      } },
    { say: 'The pin keeps its place on the picture however wide the window is, and it\'s saved with the document, so it travels with your project.',
      do: async (r) => {
        await r.atWord('pin');
        await r.highlight(pin(5), 'Pin 5', { hold: 2.2 });
        await r.atWord('saved');
        await r.highlight('.pinboard-head', null, { hold: 1.6, wait: false });
      } },

    { say: 'Pins are numbered in the order you add them. Remove one, and the rest renumber, so in notes and meetings, call a clue by name, not just by its number.',
      do: async (r) => {
        await r.atWord('numbered');
        await r.highlight('ol.pin-list', null, { hold: 1.8, wait: false });
        await r.atWord('renumber');
        await r.hover(note(4), 300);
        await r.atWord('name');
        await r.hover(`${note(4)} >> input.field`, 300);
      } },

    { chapter: 'Moving and editing pins',
      say: "Pin three is the child's drawing, but in the art it hangs on the post at the far left. So drag the pin over to it.",
      do: async (r) => {
        await r.atWord('three');
        await r.hover(pin(3), 200);
        await r.atWord('post');
        await r.drag(pin(3), await at(r, 0.1, 0.33));
      } },
    { say: 'Click a pin to highlight it, then edit its note in the list. Be specific: what the player sees, and what it should tell them.',
      do: async (r) => {
        await r.atWord('click');
        await r.click(pin(1));
        await r.atWord('edit');
        await r.click(`${note(1)} >> input.field`);
        await r.press('Meta+ArrowRight');
        await r.type(", the child's place");
      } },
    { say: 'The cross removes a pin straight away, with no undo, so use it with care.',
      do: async (r) => {
        await r.atWord('cross');
        await r.highlight(`${note(5)} >> .icon-btn[title="Remove pin"]`, 'Remove pin', { hold: 2 });
      } },
    { say: "When the art is updated, Change image swaps the picture and keeps your pins, so you can check that every clue still lands in the right place.",
      do: async (r) => {
        await r.atWord('change');
        await r.highlight('.pinboard-head button:has-text("Change image")', 'Change image', { hold: 2.4 });
      } },
    { say: 'And Hide folds the picture away when you just want to write the scene.',
      do: async (r) => {
        await r.atWord('hide');
        await r.click('.pinboard-head button:has-text("Hide")');
      } },
    { say: 'Underneath is an ordinary document. Its headings prompt you for what happened here, and what the player should work out, which is the heart of any environmental story.',
      do: async (r) => {
        await r.atWord('happened');
        await r.highlight('.ProseMirror h2 >> nth=0', null, { hold: 1.6, wait: false });
        await r.atWord('player');
        await r.highlight('.ProseMirror h2 >> nth=1', null, { hold: 2, wait: false });
        await r.hover('.ProseMirror ul li >> nth=1', 300);
      } },
    { say: 'Show brings the picture back.',
      do: async (r) => {
        await r.atWord('show');
        await r.click('.pinboard-head button:has-text("Show")');
      } },

    { chapter: 'Maps for locations',
      say: 'Locations work the same way, once they have key art. The Drowned Quarter uses its key art to mark the ferry landing, the inn and the bell tower.',
      do: async (r) => {
        await r.atWord('drowned');
        await r.click(binderDoc('The Drowned Quarter'));
        await r.waitFor('.pin-image img');
        await r.atWord('ferry'); await r.hover(pin(1), 100);
        await r.atWord('inn'); await r.hover(pin(2), 100);
        await r.atWord('tower'); await r.hover(pin(3), 100);
      } },
    { say: "Let's add a fourth: the canal where the Tidebound hold their candle processions.",
      do: async (r) => {
        await r.atWord('fourth');
        await r.move(await at(r, 0.5, 0.6));
        await r.atWord('canal');
        await r.click(await at(r, 0.46, 0.8));
        await r.waitFor('.modal input');
        await r.type('Candle procession route (night only)');
        await r.click('.modal button:has-text("Add pin")');
        await r.wait(300);
      } },
    { say: 'On a location, pins become a route plan: where the player lands, what they see first, and what pulls them onward.',
      do: async (r) => {
        await r.atWord('lands'); await r.hover(pin(1), 100);
        await r.atWord('first'); await r.hover(pin(2), 100);
        await r.atWord('onward'); await r.hover(pin(3), 100);
      } },
    { say: "A location without a picture won't show the pin board. Add one with the {{Key art slash map|Key art / map}} field in the inspector first.",
      do: async (r) => {
        await r.atWord('key');
        await r.highlight(field('Key art / map'), 'Key art / map', { hold: 2.4 });
      } },

    { chapter: 'Mood boards',
      say: 'Mood boards collect reference images for the look and feel of your game. Open Mood Board, in the Concept folder.',
      do: async (r) => {
        await r.atWord('open');
        await r.click(binderDoc('Mood Board'));
        await r.waitFor('.mood-grid figure');
      } },
    { say: 'Share it with your concept artists before they start, so everyone paints toward the same palette: cold teal water, warm amber flame, and fog.',
      do: async (r) => {
        await r.atWord('teal');
        await r.hover('.mood-grid figure >> nth=0', 200);
        await r.atWord('amber');
        await r.hover('.mood-grid figure >> nth=1', 200);
        await r.atWord('fog');
        await r.hover('.mood-grid figure >> nth=2', 200);
      } },
    { say: 'The images are laid out as a grid. Click one to see it full size, and click anywhere to close it.',
      do: async (r) => {
        await r.atWord('grid');
        await r.highlight('.mood-grid', null, { hold: 1.4, wait: false });
        await r.atWord('click');
        await r.click('.mood-grid figure >> nth=0');
        await r.waitFor('img.lightbox');
        await r.atWord('anywhere', { offset: 0.4 });
        await r.click({ x: 1230, y: 660 });
      } },
    { say: 'To add a reference, drag an image file from your desktop onto the board.',
      do: async (r) => {
        await r.atWord('drag');
        // Workaround for an app bug: MoodGrid's drop also bubbles to the editor DropZone, which
        // inserts the image a second time. The DropZone ignores drops whose target is inside
        // .ProseMirror, so drop onto an invisible overlay carrying that class instead.
        await r.page.evaluate(() => {
          const m = document.querySelector('.mood');
          m.style.position = 'relative';
          const s = document.createElement('span');
          s.className = 'ProseMirror drop-shim';
          s.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:transparent;padding:0;margin:0;border:0;outline:0';
          m.appendChild(s);
        });
        await r.dropFile('.mood > .drop-shim', path.join(IMAGES, 'lanternfall-harbour.jpg'));
        await r.page.evaluate(() => document.querySelector('.drop-shim')?.remove());
        await r.wait(800);
      } },
    { say: 'GitScribe copies it into the project\'s assets folder, so it\'s saved and shared like everything else. Its file name, without the extension, becomes the caption.',
      do: async (r) => {
        await r.atWord('copies');
        await r.highlight('.mood-grid figure >> nth=-1', 'Added', { hold: 2.2 });
        await r.atWord('caption');
        await r.zoom('.mood-grid figure >> nth=-1 >> figcaption', { scale: 1.6 });
        await r.wait(1200);
        await r.zoomOut();
      } },
    { say: 'Switch to Text, and the board becomes an ordinary document, where you can write notes between the pictures, reorder them, or rename captions.',
      do: async (r) => {
        await r.atWord('switch');
        await r.click('.page .doc-type .segmented button:has-text("Text")');
        await r.wait(600);
        await r.atWord('notes');
        await r.editorEnd();
        await r.type('\nShadows stay teal, never pure black.');
      } },
    { say: 'Switch back to Grid, and the pictures are laid out again, with your notes kept safely in the text.',
      do: async (r) => {
        await r.atWord('grid');
        await r.click('.page .doc-type .segmented button:has-text("Grid")');
        await r.wait(500);
      } },
    { say: 'One last tip: write each pin note as what the player sees, then what it means. That way the artist knows what to paint, and the designer knows why it matters.',
      do: async (r) => {
        await r.atWord('note');
        await r.hover('.mood-grid figure >> nth=0', 200);
        r.note('Pin note = what the player sees + what it means', 4);
      } },
    { say: 'So: pin clues on environment art and location maps, move and edit them as the room changes, and keep your visual references on a mood board where the whole team can see them. Next, we\'ll write branching dialogue.',
      do: async (r) => {
        await r.atWord('pin');
        await r.hover(binderDoc('The Greywater Inn'), 400);
        await r.atWord('mood');
        await r.hover('.mood-grid figure >> nth=1', 400);
      } },
  ],
};
