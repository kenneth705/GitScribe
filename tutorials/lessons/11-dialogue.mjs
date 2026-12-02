const line = (text) => `.script-editor .cm-line:has-text("${text}")`;
const mode = (name) => `.dialogue-bar .segmented button:has-text("${name}")`;
const choice = (text) => `.pl-choices button:has-text("${text}")`;

/** Type one script line, dismiss any autocomplete popup, then press Enter. */
async function typeLine(r, text, { enter = true } = {}) {
  await r.type(text);
  await r.press('Escape');
  if (enter) await r.press('Enter');
}

export default {
  number: 11,
  title: 'Writing dialogue',
  summary: 'Write branching conversations as a script, see them as a graph, play-test them and export them for your engine.',
  setup: { project: 'demo' },
  before: async (r) => {
    for (let i = 0; i < 3; i++) {
      await r.open('Dialogue/oren-at-the-lodge.md');
      if (await r.waitFor('.script-editor .cm-content', { timeout: 8000 }).then(() => true, () => false)) break;
    }
    await r.page.click('.topbar .icon-btn[title="Inspector (⌥⌘I)"]'); // more room for the script
    await r.wait(400);
  },
  takeaways: [
    'Dialogue is plain text: ## starts a node, SPEAKER: text is a line, - "Choice" -> node is a choice, -> node jumps.',
    'Variables and conditions use <<set $x = 1>> and <<if $x > 0>>; a condition after a choice locks it until it is true.',
    'Autocomplete offers speakers, node names, commands and variables; the Problems list catches broken jumps as you type.',
    'Graph shows the whole conversation; Play test lets you click through it with any starting variables.',
    'Export writes Yarn Spinner, Ink or JSON files for your game engine.',
  ],
  shortcuts: [
    { keys: 'Control+Space', does: 'Open autocomplete in the script editor' },
    { keys: 'Tab', does: 'Indent the lines under a choice or condition' },
    { keys: 'Meta+z', does: 'Undo in the script editor' },
  ],
  related: ['12-string-tables', '09-boards', '14-compile'],
  segments: [
    { chapter: 'A script that reads like a screenplay',
      say: 'Dialogue documents open in a script editor built for branching conversations. You write plain text that reads like a screenplay, and GitScribe turns it into something you can see, play and export.',
      do: async (r) => {
        await r.atWord('script');
        await r.highlight('.script-editor', null, { hold: 2.4, wait: false });
        await r.atWord('see');
        await r.hover(mode('Graph'), 200);
        await r.atWord('play', { offset: 0.1 });
        await r.hover(mode('Play test'), 200);
        await r.atWord('export');
        await r.hover('.dialogue-bar button:has-text("Export")', 200);
      } },
    { say: 'This is Oren at the Lodge. A line starting with two hash signs begins a node, one passage of the conversation. This one is called arrival.',
      do: async (r) => {
        await r.atWord('hash');
        await r.hover(line('## arrival'), 100);
        await r.highlight(line('## arrival'), 'Node', { hold: 2.4 });
      } },
    { say: 'Plain sentences are narration. A name in capitals, then a colon, is a spoken line, and words after a hash sign at the end are tags, like the mood for the voice actor.',
      do: async (r) => {
        await r.atWord('narration');
        await r.hover(line('The Lodge smells'), 100);
        await r.highlight(line('The Lodge smells'), null, { hold: 1.4, wait: false });
        await r.atWord('spoken');
        await r.hover(line('OREN: You came back'), 100);
        await r.highlight(line('OREN: You came back'), null, { hold: 1.6, wait: false });
        await r.atWord('tags');
        await r.zoom(line('OREN: You came back'), { scale: 1.7 });
        await r.wait(1400);
        await r.zoomOut();
      } },
    { say: 'Double angle brackets hold commands. Set stores a variable, here Oren\'s trust in Mira, starting at zero.',
      do: async (r) => {
        await r.atWord('commands');
        await r.hover(line('<<set $trust = 0>>'), 100);
        await r.highlight(line('<<set $trust = 0>>'), 'Variable', { hold: 2.2 });
      } },
    { say: 'A dash and quotes make a choice for the player, and the arrow says which node it leads to. Add an if after a choice, and it stays locked until the condition is true.',
      do: async (r) => {
        await r.atWord('choice');
        await r.highlight(line("I found Tam's map."), 'Choice', { hold: 1.8, wait: false });
        await r.atWord('arrow');
        await r.hover(line("I found Tam's map."), 200);
        await r.atWord('if');
        await r.hover(line('Where\'s the lantern, Oren?'), 100);
        await r.highlight(line('Where\'s the lantern, Oren?'), 'Locked choice', { hold: 2.4 });
      } },

    { say: 'If blocks work the same way inside a node. The indented lines between if and endif only play when the condition is true. Use Tab to indent a line, and Shift Tab to take it back out.',
      do: async (r) => {
        await r.atWord('if');
        await r.hover(line('<<if $trust > 0>>'), 100);
        await r.highlight(line('<<if $trust > 0>>'), null, { hold: 1.4, wait: false });
        await r.atWord('indented');
        await r.hover(line('Bring him home'), 100);
        await r.highlight(line('Bring him home'), null, { hold: 1.6, wait: false });
        await r.atWord('endif');
        await r.hover(line('<<endif>>'), 200);
        await r.atWord('tab');
        await r.click(line('Bring him home'));
        await r.shortcut('Tab', 'Indent');
        await r.atWord('shift');
        await r.shortcut('Shift+Tab', 'Outdent');
      } },

    { chapter: 'Writing a new branch',
      say: "Let's write a new branch. Further down, in the lantern node, Mira can ask about the Warden, or leave. We'll add a third option.",
      do: async (r) => {
        await r.atWord('lantern');
        await r.highlight(line('## lantern'), null, { hold: 1.4, wait: false });
        await r.atWord('leave');
        await r.click(line("I'll be back by dawn."));
        await r.press('End');
      } },
    { say: 'Press Enter and type the choice. As soon as you type a dollar sign, autocomplete offers the variables this script already uses.',
      do: async (r) => {
        await r.atWord('enter');
        await r.press('Enter');
        await r.type('- "What did Tam tell you?" <<if $');
        await r.atWord('autocomplete', { offset: 0.2 });
        await r.wait(900);
        await r.type('trust > 0>> -> tam');
        await r.press('Escape');
      } },
    { say: 'Only Mira can ask this if Oren trusts her. But there is no node called tam yet, and GitScribe notices straight away.',
      do: async (r) => {
        await r.atWord('trusts');
        await r.hover(line('What did Tam tell you?'), 200);
        await r.atWord('notices');
        await r.highlight('.dialogue-bar .problems', null, { hold: 1.8 });
      } },
    { say: 'A red marker appears beside the line, and the Problems list on the right explains it. Click a problem to jump straight to its line.',
      do: async (r) => {
        await r.atWord('marker');
        await r.zoom('.script-editor .cm-lint-marker-error', { scale: 1.6 });
        await r.wait(900);
        await r.zoomOut();
        await r.atWord('problems');
        await r.highlight('.dialogue-side .diag.error', null, { hold: 1.4, wait: false });
        await r.atWord('click');
        await r.click('.dialogue-side .diag.error');
      } },
    { say: "So let's write the node. At the end of the script, type two hash signs and the name, tam.",
      do: async (r) => {
        await r.atWord('end');
        await r.press('Meta+End');
        await r.atWord('type');
        await typeLine(r, '\n## tam');
      } },
    { say: 'Start typing a name, and autocomplete offers your speakers, taken from the character documents. Pick Oren.',
      do: async (r) => {
        await r.atWord('typing');
        await r.type('OREN', { delay: 80 });
        await r.waitFor('.cm-tooltip-autocomplete');
        await r.atWord('speakers', { offset: 0.2 });
        await r.highlight('.cm-tooltip-autocomplete', 'Speakers', { hold: 1.4, wait: false });
        await r.atWord('pick');
        await r.click('.cm-tooltip-autocomplete li:has(.cm-completionLabel:text-is("OREN"))');
        await r.wait(200);
        await typeLine(r, "He said the bell isn't calling for help. It's answering. #mood:haunted");
      } },
    { say: 'Set a variable the game can check later, then jump on to farewell. Autocomplete finishes node names for you, too.',
      do: async (r) => {
        await r.atWord('set');
        await typeLine(r, '<<set $knows_tower = true>>');
        await r.atWord('jump');
        await r.type('-> fa');
        await r.atWord('finishes');
        await r.wait(500);
        await r.press('Enter');
      } },
    { say: 'The node exists now, so the problem is gone.',
      do: async (r) => {
        await r.atWord('problem');
        await r.highlight('.dialogue-bar .problems', 'No problems', { hold: 2 });
      } },

    { say: 'Speakers are checked too. Misspell Oren as OREM, and you get a warning, long before the recording session.',
      do: async (r) => {
        await r.atWord('misspell');
        await r.click(line("He said the bell"));
        await r.press('Home');
        await r.press('Shift+ArrowRight'); await r.press('Shift+ArrowRight'); await r.press('Shift+ArrowRight'); await r.press('Shift+ArrowRight');
        await r.type('OREM', { delay: 90 });
        await r.press('Escape');
        await r.atWord('warning');
        await r.highlight('.dialogue-side .diag.warning', null, { hold: 1.8 });
      } },
    { say: 'Press {{command Z|⌘Z}} to undo, and it\'s fixed.',
      do: async (r) => {
        await r.atWord('command');
        await r.shortcut('Meta+z', 'Undo');
        await r.wait(400);
        await r.highlight('.dialogue-bar .problems', null, { hold: 1.2 });
      } },

    { chapter: 'Nodes and the cheat sheet',
      say: 'The Nodes list shows every node in the script. The play arrow marks where the conversation starts, and clicking a name jumps there.',
      do: async (r) => {
        await r.atWord('nodes');
        await r.highlight('.dialogue-side > div:has(.node-link)', null, { hold: 1.6, wait: false });
        await r.atWord('arrow');
        await r.hover('.dialogue-side .node-link.start', 300);
        await r.atWord('clicking');
        await r.click('.dialogue-side .node-link:has-text("warden")');
      } },
    { say: "Can't remember the syntax? The cheat sheet underneath has every rule on one card.",
      do: async (r) => {
        await r.atWord('cheat');
        await r.highlight('details.cheatsheet', 'Cheat sheet', { hold: 2.4 });
      } },

    { chapter: 'The conversation graph',
      say: 'Switch to Graph to see the whole conversation at once. Each box is a node, showing its first few lines.',
      do: async (r) => {
        await r.atWord('graph');
        await r.click(mode('Graph'));
        await r.waitFor('.dnode');
        await r.atWord('box');
        await r.highlight('.dnode:has(.dn-title:text-is("▶ arrival"))', null, { hold: 1.6, wait: false });
      } },
    { say: 'Arrows are labelled with the choice that leads there. A padlock means the choice has a condition, and a faded box would be a node nothing ever reaches.',
      do: async (r) => {
        await r.atWord('arrows');
        await r.highlight('.react-flow__edge-text:has-text("I found Tam")', null, { hold: 1.4, wait: false });
        await r.atWord('padlock');
        await r.highlight('.react-flow__edge-text:has-text("What did Tam")', null, { hold: 2, wait: false });
        await r.atWord('faded');
        await r.zoom('.graph-hint', { scale: 1.6 });
        await r.wait(1200);
        await r.zoomOut();
      } },
    { say: 'There is our new tam node, wired in. Double-click any box to jump back to it in the script.',
      do: async (r) => {
        await r.atWord('tam');
        await r.highlight('.dnode:has(.dn-title:text-is("tam"))', 'New node', { hold: 1.6 });
        await r.atWord('double');
        await r.dblclick('.dnode:has(.dn-title:text-is("tam"))');
        await r.waitFor('.script-editor');
        await r.wait(600);
      } },

    { chapter: 'Play-testing',
      say: 'Now the fun part. Play test previews the branches and variables the way the game would, so you can read it as a player. Your own game commands show up as text.',
      do: async (r) => {
        await r.atWord('play');
        await r.click(mode('Play test'));
        await r.waitFor('.play-log');
        await r.atWord('player');
        await r.hover('.play-log .pl-line >> nth=1', 300);
      } },
    { say: "Pick I found Tam's map. Oren's trust goes up to one, so he gives Mira the lantern with a warmer line.",
      do: async (r) => {
        await r.atWord('pick');
        await r.click(choice("I found Tam's map."));
        await r.atWord('trust');
        await r.zoom('.var-row:has-text("trust")', { scale: 1.6 });
        await r.wait(1200);
        await r.zoomOut();
        await r.atWord('warmer');
        await r.hover('.play-log .pl-line:has-text("Bring him home")', 300);
      } },
    { say: 'And because Oren trusts her, our new question is open. Click it to read the new node, which runs straight on to the farewell.',
      do: async (r) => {
        await r.atWord('question');
        await r.click(choice('What did Tam tell you?'));
        await r.atWord('farewell');
        await r.hover('.play-log .pl-end', 300);
      } },
    { say: 'Restart, and look at the third choice. It\'s locked, because knows lantern starts at zero, which counts as false.',
      do: async (r) => {
        await r.atWord('restart');
        await r.click('.play-side button:has-text("Restart")');
        await r.atWord('third');
        await r.highlight(choice("Where's the lantern, Oren?"), 'Locked', { hold: 2 });
      } },
    { say: "Starting variables let you test any situation. Set knows lantern to true, restart, and the choice opens up.",
      do: async (r) => {
        await r.atWord('starting');
        await r.highlight('.play-side > div:has(.var-row)', null, { hold: 1.4, wait: false });
        await r.atWord('set');
        await r.click('.var-row:has-text("knows_lantern") input');
        await r.press('Meta+a');
        await r.type('true');
        await r.atWord('restart');
        await r.click('.play-side button:has-text("Restart")');
        await r.atWord('opens');
        await r.highlight(choice("Where's the lantern, Oren?"), 'Unlocked', { hold: 1.6 });
      } },
    { say: 'The Visited line traces your path, so you can check every branch gets played.',
      do: async (r) => {
        await r.atWord('visited');
        await r.zoom('.play-side .hint >> nth=-1', { scale: 1.6 });
        await r.wait(1400);
        await r.zoomOut();
      } },

    { chapter: 'Exporting for your engine',
      say: 'When the scene is ready, Export saves it for your engine: Yarn Spinner, Ink, or plain JSON for a custom system.',
      do: async (r) => {
        await r.atWord('export');
        await r.click('.dialogue-bar button:has-text("Export")');
        await r.waitFor('.menu');
        await r.atWord('yarn'); await r.hover('.menu button:has-text("Yarn")', 100);
        await r.atWord('ink'); await r.hover('.menu button:has-text("Ink")', 100);
        await r.atWord('JSON'); await r.hover('.menu button:has-text("JSON")', 100);
      } },
    { say: "Let's pick Yarn Spinner. GitScribe writes the file and tells you where it went. Your script stays the source, so export again whenever it changes.",
      do: async (r) => {
        await r.atWord('yarn');
        await r.click('.menu button:has-text("Yarn")');
        await r.waitFor('.toasts .toast.success');
        await r.highlight('.toasts .toast.success', null, { hold: 2.6 });
      } },
    { say: 'So: write dialogue as a script, let the Problems list catch broken jumps, check the shape in Graph, and play every branch before you export. Next, string tables for all the other text in your game.',
      do: async (r) => {
        await r.atWord('script');
        await r.click(mode('Script'));
        await r.atWord('problems');
        await r.hover('.dialogue-bar .problems', 200);
        await r.atWord('graph');
        await r.hover(mode('Graph'), 200);
        await r.atWord('play');
        await r.hover(mode('Play test'), 200);
      } },
  ],
};
