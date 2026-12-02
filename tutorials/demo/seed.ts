// Seeds "Lanternfall", the demo writing project used to record the GitScribe video tutorials.
// Uses the real core APIs, so every file is exactly what the app itself would write.
//
//   node tutorials/run.mjs tutorials/demo/seed.ts /tmp/lanternfall        (CLI)
//   import { seedDemo } from './seed'; await seedDemo(dir)                 (from a script)
//
// Images come from tutorials/demo/images/ (made once by gen-images.mjs); no network here.
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProject, createDoc, createFolder, saveDoc, readDoc, readSettings, writeSettings, moveNode } from '../../core/project';
import { importImage } from '../../core/images';
import { writeComments, makeComment, makeReply, type Comment } from '../../core/comments';
import { commitAll, snapshot, type Author } from '../../core/git';
import { slugify } from '../../core/doc';
import type { Doc, DocMeta } from '../../core/types';

export type SeedOptions = { author?: Author; teammate?: Author; imagesDir?: string; quiet?: boolean };

export const DEFAULT_AUTHOR: Author = { name: 'Alex Morgan', email: 'alex@lanternfall.example' };
export const DEFAULT_TEAMMATE: Author = { name: 'Priya Shah', email: 'priya@lanternfall.example' };

/** Paths worth knowing when recording tutorials. */
export const DEMO_PATHS = {
  protagonist: 'Characters/mira-vale.md',
  commentedScene: 'Manuscript/Act One/the-flooded-stair.md',
  dialogueShowcase: 'Dialogue/oren-at-the-lodge.md',
  stringTable: 'Strings/ui-and-item-strings.md',
  brokenLinkDoc: 'Manuscript/Act One/ledger-of-the-drowned.md',
  environment: 'World/Environments/the-greywater-inn.md',
};

function findImagesDir(explicit?: string): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [explicit, path.join(here, 'images'), path.join(here, '..', 'demo', 'images'), path.resolve('tutorials/demo/images')].filter(Boolean) as string[];
  for (const c of candidates) if (fsSync.existsSync(path.join(c, 'mira-vale.jpg'))) return c;
  throw new Error(`Demo images not found (looked in ${candidates.join(', ')}). Run: node tutorials/demo/gen-images.mjs`);
}

export async function seedDemo(root: string, opts: SeedOptions = {}): Promise<{ root: string; paths: typeof DEMO_PATHS }> {
  const me = opts.author ?? DEFAULT_AUTHOR;
  const mate = opts.teammate ?? DEFAULT_TEAMMATE;
  const imagesDir = findImagesDir(opts.imagesDir);
  const log = (s: string) => opts.quiet || console.log(s);

  root = path.resolve(root);
  if (fsSync.existsSync(root) && (await fs.readdir(root)).length) throw new Error(`Target folder is not empty: ${root}`);

  // History spread over the last ~9 days so the History tab reads like real work.
  const start = Date.now() - 9 * 86400_000;
  const at = (day: number, hour: number) => Math.floor((start + day * 86400_000 + hour * 3600_000) / 1000);
  const who = (a: Author, day: number, hour: number): Author => ({ ...a, timestamp: at(day, hour) }) as Author;
  const commit = async (a: Author, day: number, hour: number, message?: string) => {
    await commitAll(root, who(a, day, hour), message);
    log(`  commit: ${message ?? '(auto message)'}`);
  };

  // ---- helpers ---------------------------------------------------------------------------
  const titles = new Set<string>();
  async function make(folder: string, type: string, title: string, meta: Partial<DocMeta>, body: string): Promise<Doc> {
    if (titles.has(title.toLowerCase())) throw new Error(`Duplicate title: ${title}`);
    titles.add(title.toLowerCase());
    const doc = await createDoc(root, folder, type, title);
    const next: Doc = { ...doc, meta: { ...doc.meta, ...meta } as DocMeta, body: body.trim() + '\n' };
    await saveDoc(root, next);
    return next;
  }
  async function update(rel: string, patch: Partial<DocMeta>, body?: string) {
    const d = await readDoc(root, rel);
    await saveDoc(root, { ...d, meta: { ...d.meta, ...patch } as DocMeta, body: body !== undefined ? body.trim() + '\n' : d.body });
  }
  /** Import a demo image into assets/ and return the link to use inside `docRel`. */
  async function img(docRel: string, name: string): Promise<string> {
    const data = await fs.readFile(path.join(imagesDir, `${name}.jpg`));
    return (await importImage(root, docRel, new Uint8Array(data), `${name}.jpg`)).link;
  }
  /** The path a doc will get (createDoc slugifies the title). */
  const rel = (folder: string, slug: string) => `${folder}/${slug}.md`;

  // ---- 1. project skeleton ----------------------------------------------------------------
  log(`Seeding Lanternfall into ${root}`);
  await createProject(root, 'Lanternfall');
  await fs.rm(path.join(root, 'Manuscript', 'start-here.md'));
  const settings = await readSettings(root);
  await writeSettings(root, {
    ...settings,
    collections: [
      { name: 'Act One drafts', query: 'type:scene in:Manuscript' },
      { name: 'Main quests', query: 'type:quest main' },
    ],
    targets: { session: 750, project: 90000 },
  });
  // Sub-folders first so their binder order is deliberate.
  const ACT1 = await createFolder(root, 'Manuscript', 'Act One');
  await moveNode(root, ACT1, 'Manuscript', null); // also drops the deleted "Start here" from the order
  await createFolder(root, 'Narrative', 'Story Beats');
  for (const f of ['Locations', 'Environments', 'Factions', 'Items', 'Lore', 'Timeline']) await createFolder(root, 'World', f);
  await createFolder(root, 'Strings', 'Codex');
  await commit(me, 0, 9, 'Set up Lanternfall project');

  // ---- 2. concept --------------------------------------------------------------------------
  await make('Concept', 'pitch', 'Lanternfall Pitch', {
    status: 'Approved', label: 'Main story',
    synopsis: 'A scout maps a drowned city to find her missing brother, and learns what the water keeps.',
    genre: 'Narrative exploration adventure, dark fantasy',
    platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S'],
    audience: 'Adults who love atmospheric, story-first games; 10–14 hour campaign',
    comparables: ['Hollow Knight', 'Return of the Obra Dinn', 'Pentiment', 'Dredge'],
  }, `
## Logline

When her brother vanishes into the drowned city below Lanternfall, scout-cartographer [[Mira Vale]] must chart its flooded streets by lantern light before the [[The Drowned Warden|Warden]] adds him to the things the water keeps.

## The fantasy

You are the only person brave enough to map the dead. Every street you chart becomes safe for the town above; every secret you uncover makes the city a little less silent.

## Core loop

Scout a district by boat and on foot → light the way with the [[Tide Lantern]] → record landmarks on your map → trade maps for supplies and favours in [[Lanternfall]] → push deeper.

## Hook

A map is the save system, the quest log and the story. What you choose to draw, and what you leave off, changes who trusts you.

## Tone

Quiet dread, warm light. Grief that is handled gently. Folk horror without gore.
`);

  await make('Concept', 'pillars', 'Design Pillars', { status: 'Approved', synopsis: 'Light is safety, maps are memory, the city is a character.' }, `
## 1. Light is safety

**We do:** make every lantern, wick and candle matter. Darkness is pressure, never a cheap jump scare.

**We don't:** hand out unlimited light or flashlight-style cones.

## 2. Maps are memory

**We do:** let the player's own map carry the story. Landmarks hold notes, names and lies.

**We don't:** use a waypoint arrow. If it isn't on your map, you have to remember it.

## 3. The city is a character

**We do:** tell the story of [[The Drowned Quarter]] through rooms like [[The Greywater Inn]]: things left behind, in the order they were left.

**We don't:** explain the past in long audio logs.
`);

  const mood = rel('Concept', 'mood-board');
  const moodImgs: [string, string][] = [
    ['mood-lantern-water', 'Lantern on black water'],
    ['mood-sunken-street', 'Sunken street'],
    ['mood-rope-bridges', 'Rope bridges in fog'],
    ['mood-cartographer-desk', "Cartographer's desk"],
    ['mood-bell-underwater', 'The bell on the sea floor'],
    ['mood-procession', 'Tidebound procession'],
  ];
  const moodBody = ['Reference for palette and light: cold teal water, warm amber flame, fog that swallows the horizon.', ''];
  for (const [file, alt] of moodImgs) moodBody.push(`![${alt}](${await img(mood, file)})`, '');
  await make('Concept', 'moodboard', 'Mood Board', { status: 'Revised', synopsis: 'Cold water, warm flame, fog.' }, moodBody.join('\n'));
  await commit(me, 0, 14, 'Pitch, pillars and mood board');

  // ---- 3. characters -----------------------------------------------------------------------
  const C = 'Characters';
  await make(C, 'character', 'Mira Vale', {
    status: 'Approved', label: 'Main story', tags: ['protagonist', 'act1'],
    synopsis: 'Scout-cartographer. Maps the drowned city to bring her brother home.',
    portrait: await img(rel(C, 'mira-vale'), 'mira-vale'),
    role: 'Protagonist', faction: 'The Lamplighters', speaker_id: 'MIRA',
    relationships: ['Tam Vale: brother', 'Oren Hask: mentor', 'Sela Marrow: uneasy ally', 'The Drowned Warden: hunted by'],
  }, `
## Overview

Twenty-eight, sharp-eyed and short on patience. Mira draws faster than she talks. Since [[Tam Vale|Tam]] vanished she has stopped sleeping in the Lodge and started sleeping in her boat.

## Want vs. need

**Wants:** to find Tam and drag him home.

**Needs:** to accept that some places should stay off the map, and that Tam left by choice.

## Voice

Clipped, practical, dry. She names things to make them less frightening.

> Sample line: "Every street gets a name. Even this one. Especially this one."

## Backstory

Raised in [[Lanternfall]] by the [[The Lamplighters|Lamplighters]] after the flood took her parents. [[Oren Hask]] taught her to read tides and to draw by feel in the dark.

## Arc

From mapping the city to understanding it. She ends the game choosing what to leave undrawn.

## Gameplay role

Player character. Carries the [[Tide Lantern]] and the map.
`);
  await make(C, 'character', 'Oren Hask', {
    status: 'Revised', label: 'Main story', tags: ['mentor'],
    synopsis: 'Old lamplighter and Lodge master. Knows more about the Warden than he admits.',
    portrait: await img(rel(C, 'oren-hask'), 'oren-hask'),
    role: 'Mentor, quest giver', faction: 'The Lamplighters', speaker_id: 'OREN',
    relationships: ['Mira Vale: apprentice', 'Sister Ilse: old friend', 'The Drowned Warden: former oath-brother'],
  }, `
## Overview

Founder of [[The Lamplighters' Lodge]]. Burn-scarred hands, a laugh like a cough, and a guilty conscience he keeps lit like a wick.

## Want vs. need

**Wants:** to keep Mira safe, above the water.

**Needs:** to confess that he swore the same oath as [[The Drowned Warden]], and broke it.

## Voice

Slow, warm, full of old sayings. Never answers a question directly the first time.

> Sample line: "A lamp's no use to the man holding it. It's for the one who's lost."

## Backstory

Kept the bell of [[Bell Tower of Saint Aurel|Saint Aurel]] with the Warden until the Night of Bells. He ran; the Warden stayed.

## Arc

Secret kept → secret told → takes Mira's place at the tower.

## Gameplay role

Hub character. Upgrades lanterns, buys maps.
`);
  await make(C, 'character', 'Sela Marrow', {
    status: 'Revised', label: 'Side content', tags: ['ally', 'vendor'],
    synopsis: 'Smuggler who ferries people across the black water, for a price.',
    portrait: await img(rel(C, 'sela-marrow'), 'sela-marrow'),
    role: 'Ferry pilot, companion', speaker_id: 'SELA',
    relationships: ['Mira Vale: paying passenger', 'Oren Hask: owed a debt by'],
  }, `
## Overview

The only pilot who crosses to [[The Drowned Quarter]] after dark. She wears her fees in silver rings and never takes them off.

## Want vs. need

**Wants:** enough silver to leave Lanternfall for good.

**Needs:** a reason to stay.

## Voice

Teasing, transactional, quick. Calls Mira "lodge girl".

> Sample line: "Three to go. Five if you want to come back."

## Gameplay role

Fast travel between districts. Her trust unlocks smuggler routes.
`);
  await make(C, 'character', 'The Drowned Warden', {
    status: 'In Review', label: 'Main story', tags: ['antagonist'],
    synopsis: 'Once keeper of the bell. Now he keeps everything that sinks.',
    portrait: await img(rel(C, 'the-drowned-warden'), 'the-drowned-warden'),
    role: 'Antagonist', faction: 'The Tidebound', speaker_id: 'WARDEN',
    relationships: ['Sister Ilse: devoted servant', 'Tam Vale: keeps captive'],
  }, `
## Overview

A knight who swore to ring the bell of Saint Aurel until the end of the world, and took the oath literally when the sea came.

## Want vs. need

**Wants:** to keep the drowned city exactly as it was on the Night of Bells.

**Needs:** to be released from his oath.

## Voice

Formal, archaic, patient. Speaks in the plural, as if the whole city speaks through him.

> Sample line: "We do not take. We keep."

## Gameplay role

Never fought directly. He reshapes the city: streets flood, doors seal, bells ring.
`);
  await make(C, 'character', 'Tam Vale', {
    status: 'Draft', label: 'Main story', tags: ['missing'],
    synopsis: "Mira's younger brother. Went into the Quarter on purpose.",
    portrait: await img(rel(C, 'tam-vale'), 'tam-vale'),
    role: 'Missing person, late companion', faction: 'The Lamplighters', speaker_id: 'TAM',
    relationships: ['Mira Vale: sister', 'Sister Ilse: confessor'],
  }, `
## Overview

Sixteen, a gifted sketch artist, and the reason the game starts. He heard the bell under the water and wanted to know who was ringing it.

## Voice

Earnest and dreamy. Writes notes in the margins of his sketches, which the player finds as collectibles.

> Sample line: "It isn't calling for help, Mira. It's calling us home."

## Gameplay role

Absent for most of the game; present through sketches left at landmarks.
`);
  await make(C, 'character', 'Sister Ilse', {
    status: 'Draft', label: 'Main story', tags: ['tidebound'],
    synopsis: 'Tidebound priestess. Kind, certain, and very dangerous.',
    portrait: await img(rel(C, 'sister-ilse'), 'sister-ilse'),
    role: 'Antagonist (sympathetic)', faction: 'The Tidebound', speaker_id: 'ILSE',
    relationships: ['The Drowned Warden: serves', 'Oren Hask: old friend'],
  }, `
## Overview

Leads the Tidebound's candle processions through the flooded nave. She believes the drowned are at peace, and that the living should join them.

## Voice

Soft, unhurried, never raises her voice. Rings a small bell before she speaks.

> Sample line: "Come down to the quiet, little lamp."
`);
  await commit(me, 1, 10, 'Main cast with portraits');

  // ---- 4. world ----------------------------------------------------------------------------
  const LOC = 'World/Locations';
  await make(LOC, 'location', 'Lanternfall', {
    status: 'Approved', label: 'World',
    synopsis: 'A stilt town of rope bridges and lanterns on the edge of the drowned city.',
    image: await img(rel(LOC, 'lanternfall'), 'lanternfall-harbour'), factions: ['The Lamplighters'],
  }, `
## Description

Built from the masts and roofs of what floated. Every house hangs a lantern at dusk so the boats can find their way home.

## Sights, sounds, smells

Creaking rope, gulls, tar, frying fish. Bells from somewhere under the water, faint on still nights.

## Gameplay notes

Hub. Safe at all hours. Vendors: [[Sela Marrow]] at the ferry steps, [[Oren Hask]] at the Lodge.
`);
  const dq = rel(LOC, 'the-drowned-quarter');
  await make(LOC, 'location', 'The Drowned Quarter', {
    status: 'Revised', label: 'World',
    synopsis: 'The old city, sunk to its rooftops. Spires, canals and silence.',
    image: await img(dq, 'drowned-quarter'), factions: ['The Tidebound'],
    pins: [
      { x: 22.5, y: 61, note: 'Ferry landing: Sela waits one hour, then leaves' },
      { x: 48, y: 38, note: 'Greywater Inn rooftop, entrance through the dormer' },
      { x: 76.5, y: 24, note: 'Bell tower of Saint Aurel on the skyline (always visible)' },
    ],
  }, `
## Description

Once the richest district of the old capital. Now only the rooftops and spires break the surface; the streets below are lit by drowned lamps that should not still burn.

## History

Sank in a single night, the Night of Bells. See [[The Night the Bells Rang]].

## Gameplay notes

Explored by boat between rooftops, and on foot inside buildings with air pockets. The [[Bell Tower of Saint Aurel]] is the landmark players navigate by.
`);
  await make(LOC, 'location', 'Bell Tower of Saint Aurel', {
    status: 'Draft', label: 'Main story',
    synopsis: 'The tower where the Warden still rings the drowned bell.',
    image: await img(rel(LOC, 'bell-tower-of-saint-aurel'), 'bell-tower-saint-aurel'),
    region: 'The Drowned Quarter', factions: ['The Tidebound'],
  }, `
## Description

The only building in the Quarter that stands clear of the water. Green light pulses through its arches each time the bell rings.

## Gameplay notes

Final act location. Climb from the flooded crypt to the belfry.
`);
  await make(LOC, 'location', "The Lamplighters' Lodge", {
    status: 'Revised', label: 'World',
    synopsis: 'Oren\'s lodge: maps, lanterns and the smell of lamp oil.',
    image: await img(rel(LOC, 'the-lamplighters-lodge'), 'lamplighters-lodge'),
    region: 'Lanternfall', factions: ['The Lamplighters'],
  }, `
## Description

A long timber hall hung with every lantern the Lamplighters have ever carried. The map wall is where the player pins finished charts.

## Gameplay notes

Save point and upgrade bench. Mira's bunk is here, unslept in.
`);

  const ENV = 'World/Environments';
  const inn = rel(ENV, 'the-greywater-inn');
  await make(ENV, 'environment', 'The Greywater Inn', {
    status: 'Revised', label: 'Main story',
    synopsis: 'A tavern that flooded mid-supper. The family never left.',
    image: await img(inn, 'greywater-inn'), location: 'The Drowned Quarter',
    pins: [
      { x: 34, y: 58, note: 'Supper still laid out: four bowls, one untouched' },
      { x: 71, y: 66, note: 'Overturned cradle by the hearth, empty' },
      { x: 55, y: 22, note: "Child's drawing nailed to the beam: a bell with a face" },
      { x: 88, y: 44, note: 'Doorway bricked shut from the inside' },
    ],
  }, `
## What happened here

On the Night of Bells the innkeeper bricked up the door to keep the water out. It came up through the floor instead.

## What the player should infer

- The family chose to stay rather than flee to the tower.
- Someone survived: the cradle is empty and the drawing is recent.
- [[Tam Vale|Tam]] was here; the drawing is in his style.

## Props & clues

1. Four bowls, one untouched (the child wasn't at the table).
2. Ledger floating behind the bar; last entry dated the Night of Bells.
3. Fresh charcoal smudges on the beam.

## Audio / lighting cues

Muffled bell every 40 seconds. The [[Tide Lantern]] flame leans toward the cradle.
`);

  await make('World/Factions', 'faction', 'The Lamplighters', {
    status: 'Approved', label: 'World', synopsis: 'Keepers of the lights of Lanternfall, and the only ones who map the Quarter.',
    leader: 'Oren Hask', allies: [], enemies: ['The Tidebound'],
  }, `
## Who they are

Survivors of the flood who swore to keep a light burning for every house that sank.

## Symbols & look

A lantern inside a compass rose. Grey coats, brass wicks.

## Relationship with the player

Home. Mira's standing with the Lodge unlocks better lanterns and longer expeditions.
`);
  await make('World/Factions', 'faction', 'The Tidebound', {
    status: 'Revised', label: 'World', synopsis: 'A drowned-tide cult who believe the sunken city is paradise.',
    leader: 'The Drowned Warden', allies: [], enemies: ['The Lamplighters'],
  }, `
## Who they are

Pilgrims who wade into the Quarter by candlelight to "keep company with the drowned". Led in prayer by [[Sister Ilse]].

## What they want

To ring the bell one final time and bring the town down to join the city.

## Symbols & look

Grey veils sewn with shells. Small bronze hand bells.
`);

  await make('World/Items', 'item', 'Tide Lantern', {
    status: 'Approved', label: 'Main story', synopsis: 'Its flame leans toward whatever the water has taken.',
    image: await img(rel('World/Items', 'tide-lantern'), 'tide-lantern'), rarity: 'Unique',
  }, `
## Description

Brass and sea glass. Burns blue-white and tilts toward drowned things like a compass needle.

## In-game text

"Its flame leans toward whatever the water has taken."
`);
  await make('World/Items', 'item', "The Warden's Key", {
    status: 'Draft', label: 'Main story', synopsis: 'Opens the belfry of Saint Aurel. Cold enough to burn.',
    image: await img(rel('World/Items', 'the-wardens-key'), 'warden-key'), rarity: 'Legendary',
  }, `
## Description

A corroded iron key with a bell-shaped bow. Its teeth glow faintly near the tower.

## Lore

The Warden wears it on a chain. Taking it is the climax of [[The Bell of Saint Aurel]].
`);

  await make('World/Lore', 'lore', 'The Night the Bells Rang', {
    status: 'Approved', label: 'World', era: 'The Drowning', synopsis: 'How the old city sank in a single night.',
  }, `
Every bell in the old capital rang at once, though no one was in the towers to ring them. By dawn the sea stood forty feet deep in the market square.

The survivors who climbed onto the roofs founded [[Lanternfall]]. Those who sheltered in the [[Bell Tower of Saint Aurel]] were never seen again, except one: the knight who kept the bell.
`);
  await make('World/Lore', 'lore', "The Lamplighters' Oath", {
    status: 'Revised', label: 'World', era: 'After the Flood', synopsis: 'The vow every Lamplighter speaks on their first night.',
  }, `
> I keep a light for those below,
> a map for those who follow,
> and a promise to come back.

Spoken at the Lodge with a lit wick in the palm. [[Oren Hask]] wrote it; he has never said it aloud himself.
`);

  const TL = 'World/Timeline';
  const events: [string, string, number, string[], string, string][] = [
    ["Saint Aurel's Bell Is Cast", 'Year 212 of the Crown', 10, ['Bell Tower of Saint Aurel'], 'The great bell is cast from melted temple offerings and hung in the tower.', 'The city grows rich around the cathedral district.'],
    ['The Drowning', 'Year 640, the Night of Bells', 20, ['The Drowned Warden', 'Bell Tower of Saint Aurel'], 'Every bell rings at once and the sea rises over the old city in one night.', 'The Warden keeps his oath and stays with the bell.'],
    ['The Lamplighters Are Founded', 'Year 641', 30, ['Oren Hask', 'The Lamplighters'], 'Oren lights the first lantern on the rooftops and swears the oath.', 'Lanternfall grows from the wreckage.'],
    ['Tam Vale Disappears', 'Year 662, late autumn', 40, ['Tam Vale', 'Sister Ilse'], 'Tam takes a skiff into the Quarter at night and does not return.', 'Mira leaves the Lodge and starts mapping alone.'],
    ['Mira Charts the Quarter', 'Year 663, first frost', 50, ['Mira Vale', 'The Drowned Quarter'], 'The game begins.', 'The city starts to change around her.'],
  ];
  for (const [title, date, sort, involved, what, cons] of events)
    await make(TL, 'event', title, { status: 'Approved', label: 'World', date, sort, involved, synopsis: what }, `## What happened\n\n${what}\n\n## Consequences\n\n${cons}\n`);

  const CX = 'Strings/Codex';
  const codex: [string, string, string, string, string][] = [
    ["Cartographer's Compass", 'cartographers-compass', 'Found in the Greywater Inn', 'The needle is fish bone. It points at regret.', 'A Lamplighter heirloom. It ignores north entirely and swings toward the last place its owner was happy. Tam carried it the night he left.'],
    ['The Drowned Bell', 'drowned-bell-relic', 'Bell tower crypt', 'A hand bell from the Tidebound processions.', 'Its clapper is a pearl, so it rings without sound above water. Below the surface it can be heard for miles.'],
    ["The Lamplighters' Seal", 'lodge-seal', 'Complete "The Last Lantern"', 'A lantern within a compass rose.', 'Pressed into the wax of every map the Lodge accepts. A sealed map is a promise that the streets on it are safe.'],
  ];
  for (const [title, file, unlock, syn, text] of codex) {
    const r = rel(CX, slugify(title));
    await make(CX, 'codex', title, { status: 'Revised', label: 'World', unlock, synopsis: syn }, `![${title}](${await img(r, file)})\n\n${text}\n`);
  }
  await commit(me, 2, 11, 'World: locations, factions, items, lore, timeline and codex');

  // ---- 5. narrative ------------------------------------------------------------------------
  await make('Narrative', 'arc', 'Lantern and Tide', {
    status: 'Revised', label: 'Main story', act: 'One–Three', characters: ['Mira Vale', 'Tam Vale', 'Oren Hask'],
    synopsis: "Mira's arc: from mapping the city to understanding it.",
  }, `
## Premise

A sister goes into the drowned city to bring her brother home, and has to decide whether he wants to come.

## Beats

1. Tam's map leads Mira to the Quarter.
2. The Greywater Inn shows her that people chose to stay.
3. Oren's secret: he swore the Warden's oath and ran.
4. In the tower, Tam asks to stay. Mira chooses what to draw.

## Theme

What we keep, and what keeps us.

## Player agency

What the player puts on the map decides which districts survive the final bell.
`);
  const SB = 'Narrative/Story Beats';
  const beats: [string, string, number, string[], string[], string][] = [
    ["The Brother's Map", 'Act One', 1, ['The Last Lantern'], ['Oren at the Lodge'], 'Mira finds Tam\'s map under his bunk, the bell tower circled three times.'],
    ['Crossing the Black Water', 'Act One', 2, ['Passage Across'], ["Sela's Ferry"], 'Sela ferries Mira across for the first time. The bells ring under the hull.'],
    ['Supper Left Waiting', 'Act One', 3, ['What the Inn Remembers'], [], 'The Greywater Inn: a family that chose to stay, and a fresh drawing by Tam.'],
    ['The Bell Speaks', 'Act Two', 1, ['The Bell of Saint Aurel'], [], 'The Warden speaks through the bell for the first time and the Quarter shifts.'],
    ["Ilse's Offer", 'Act Two', 2, [], [], 'Sister Ilse offers to take Mira to Tam, if she leaves the lantern behind.'],
    ["Oren's Secret", 'Act Two', 3, [], [], 'Oren admits he kept the bell with the Warden, and ran.'],
    ['Into the Tower', 'Act Three', 1, [], [], 'Mira climbs the tower with the Warden\'s key.'],
    ['What the Water Keeps', 'Act Three', 2, [], [], 'Tam asks to stay. Mira decides what goes on the final map.'],
  ];
  for (const [title, act, order, quests, dialogue, what] of beats)
    await make(SB, 'beat', title, {
      status: act === 'Act One' ? 'Revised' : 'Draft', label: 'Main story', act, order, quests, dialogue, synopsis: what,
    }, `## What happens\n\n${what}\n\n## What the player learns\n\n${act === 'Act One' ? 'The city is not empty, and Tam went in on purpose.' : 'The past was a choice, not an accident.'}\n\n## Emotional target\n\n${order === 1 ? 'Dread with a pull of curiosity.' : 'Unease turning into resolve.'}\n`);
  await commit(me, 3, 15);

  // ---- 6. quests (by the teammate) ---------------------------------------------------------
  const Q = 'Quests';
  await make(Q, 'quest', 'The Last Lantern', {
    status: 'Approved', label: 'Main story', synopsis: 'Oren gives Mira the Tide Lantern.', giver: 'Oren Hask', quest_type: 'Main',
    prerequisites: [], locations: ["The Lamplighters' Lodge"], dialogue: ['Oren at the Lodge'], rewards: ['Tide Lantern', "The Lamplighters' Seal"],
  }, `
## Summary

Mira returns to the Lodge with Tam's map. [[Oren Hask|Oren]] tries to talk her out of going, then gives her the [[Tide Lantern]].

## Objectives

1. Return to the Lodge.
2. Show Oren the map (optional).
3. Receive the Tide Lantern.

## Outcomes

Trust with Oren goes up if Mira shows him the map.
`);
  await make(Q, 'quest', 'Passage Across', {
    status: 'Revised', label: 'Main story', synopsis: 'Find a way across the black water.', giver: 'Sela Marrow', quest_type: 'Main',
    prerequisites: ['The Last Lantern'], locations: ['Lanternfall', 'The Drowned Quarter'], dialogue: ["Sela's Ferry"], rewards: ['Ferry route unlocked'],
  }, `
## Summary

Convince [[Sela Marrow]] to take Mira to [[The Drowned Quarter]] after dark.

## Objectives

1. Find Sela at the ferry steps.
2. Pay the fare, or mention Oren.
3. Survive the crossing.

## Fail states

Refuse every offer and the ferry leaves without you (retry next night).
`);
  await make(Q, 'quest', 'What the Inn Remembers', {
    status: 'In Review', label: 'Side content', synopsis: 'Search the flooded Greywater Inn for signs of Tam.', giver: '', quest_type: 'Side',
    prerequisites: ['Passage Across'], locations: ['The Greywater Inn'], dialogue: [], rewards: ["Cartographer's Compass", "Tam's sketch (key item)"],
  }, `
## Summary

The inn on the Quarter map has a light in its window. Inside: a meal never eaten and a drawing that could only be Tam's.

## Objectives

1. Enter the inn through the dormer window.
2. Find three clues to what happened on the Night of Bells.
3. Take Tam's drawing.

## Outcomes

Unlocks the compass, which points the way to the tower crypt.
`);
  await make(Q, 'quest', 'The Bell of Saint Aurel', {
    status: 'Draft', label: 'Main story', synopsis: 'Reach the belfry and face the Warden.', giver: 'Sister Ilse', quest_type: 'Main',
    prerequisites: ['Passage Across', 'What the Inn Remembers'], locations: ['Bell Tower of Saint Aurel'], dialogue: [], rewards: ["The Warden's Key"],
  }, `
## Summary

[[Sister Ilse]] offers safe passage into the [[Bell Tower of Saint Aurel]]. The price is the lantern.

## Objectives

1. Accept or refuse Ilse's offer.
2. Climb through the flooded crypt.
3. Take [[The Warden's Key]].
`);
  await commit(mate, 4, 10, 'Quest flow for Act One and the tower');

  // ---- 7. manuscript: Act One, first drafts -------------------------------------------------
  await make(ACT1, 'scene', 'Lanterns on the Water', {
    status: 'Approved', label: 'Main story', target: 350, tags: ['act1'],
    synopsis: 'Dusk in Lanternfall. Mira comes home with Tam\'s map and the town lights its lanterns.',
    pov: 'Mira Vale', location: 'Lanternfall', characters: ['Mira Vale', 'Oren Hask'],
  }, `
At dusk, Lanternfall lit itself one window at a time.

Mira watched it happen from the bottom of the ferry steps, the way she had every night for six weeks: a match flaring in the chandler's loft, then the net-mender's, then the long string of paper lamps along the rope bridge that the children were supposed to light and usually forgot. Each flame doubled in the black water. From here the town looked like it was standing on its own reflection.

Out past the last mooring post, nothing was lit at all. That was [[The Drowned Quarter]]: rooftops like the backs of sleeping animals, spires with gulls on them, and somewhere beneath, the bell.

She had Tam's map rolled inside her coat, dry against her ribs. She had not unrolled it since she found it. She did not need to. She could see it with her eyes shut: the careful lines of the old canals, the street names he had copied from a guild ledger, and the bell tower circled three times in charcoal so hard it had torn the paper.

"You'll catch your death," said a voice above her.

[[Oren Hask]] leaned on the rail with his lamp pole, a lit wick at the end of it, the light making the burn scars on his hands look new. He had lit every lantern in Lanternfall for twenty years. He had never once lit one for himself.

"Then I'll be in good company," Mira said.

He didn't laugh. He looked out at the dark where the city was, and for a moment he looked very old.

"Come up to the Lodge," he said. "Whatever you found, show me there. Not out here. The water listens."
`);
  const stair = rel(ACT1, 'the-flooded-stair');
  const stairV1 = `
The ferry left her on a rooftop.

Mira stood on the slates and waited for her eyes to adjust. They didn't. The Quarter was a dark so complete it felt like a texture, and the only thing in it was the light from the Tide Lantern, which leaned to the left, towards a hole in the roof.

There was a stair under the hole. It went down into the house, and then it went down into the water, and it kept going.

She counted the steps she could see. Eleven dry, then the water, green and still and very clear. Under the surface the stair carried on, and at the bottom there was a door, and the door was open, and there was a lamp burning behind it.

"That's not possible," she said out loud, because it helped.

Behind her, [[Sela Marrow|Sela]] was already pushing off from the gutter with her pole. "Lots of things down here aren't possible, lodge girl. They happen anyway. One hour."

"You said you'd wait."

"I said one hour. That's me waiting."

Mira went down the eleven dry steps. On the twelfth she stopped with her boot over the water and held the lantern out. The flame leaned harder, towards the door, towards the lamp, as if it wanted to go home.

She thought about Tam. She thought about the map in her coat with the bell tower circled three times. Then she took the first wet step, and the water was so cold it felt like a hand.
`;
  // Committed half-written; the "First draft" snapshot below finishes it, so both show in History.
  const stairV0 = stairV1.split('"You said you\'d wait."')[0].trimEnd() + '\n\nTODO: Sela leaves. Mira goes down the stair. End on the cold.\n';
  await make(ACT1, 'scene', 'The Flooded Stair', {
    status: 'Draft', label: 'Main story', target: 500, tags: ['act1'],
    synopsis: 'First night in the Quarter. A stair leads down into the water, and a lamp burns at the bottom.',
    pov: 'Mira Vale', location: 'The Drowned Quarter', characters: ['Mira Vale', 'Sela Marrow'],
  }, stairV0);
  await make(ACT1, 'scene', 'The Inn That Waited', {
    status: 'Revised', label: 'Main story', target: 400, tags: ['act1'],
    synopsis: 'Inside the Greywater Inn: a supper left waiting, and a drawing in Tam\'s hand.',
    pov: 'Mira Vale', location: 'The Greywater Inn', characters: ['Mira Vale', 'Tam Vale'],
  }, `
The Greywater Inn had kept supper warm for twenty-three years.

That was how it looked, anyway. Four bowls on the long table, four spoons laid beside them, a loaf on a board with the knife still in it. The water came up to the edge of the table and no further, as if it had been asked politely and agreed. The bread was stone. The bowls were full of silt.

Mira waded in slowly, lantern high. Her boots found the floor, then a chair leg, then something soft she decided not to think about.

Three of the bowls had spoons in them. The fourth was untouched. Small hands, she thought, a child sent to bed early, or a child who wasn't hungry, or a child who wasn't there.

By the hearth a cradle lay on its side, empty. The flame of the [[Tide Lantern]] leaned towards it so hard the glass rattled.

"All right," Mira said. "I see it."

The door to the street had been bricked up from the inside. The mortar was rough, done in a hurry by someone who had never laid a brick before. They had kept the sea out of the door. It had come up through the floor instead.

She found the drawing last. It was nailed to the beam above the bar, high and dry, a charcoal sketch of a bell with a face in it. The face was smiling. The lines were quick and sure and a little too dark, the way they always were when he was excited.

Underneath, in small neat letters, Tam had written: *It isn't calling for help.*

Mira stood in the cold water for a long time. Then she took the drawing down, folded it once, and put it inside her coat with his map, where it would stay dry.
`);
  await make(ACT1, 'scene', 'Ledger of the Drowned', {
    status: 'Draft', label: 'Main story', tags: ['act1', 'needs-pass'],
    synopsis: 'Back at the Lodge, Oren reads the inn\'s ledger and goes very quiet.',
    pov: 'Mira Vale', location: "The Lamplighters' Lodge", characters: ['Mira Vale', 'Oren Hask'],
  }, `
The ledger dried on the Lodge table overnight, pages fanned out like the gills of a fish.

Oren read it with his spectacles pushed up on his forehead, which meant he wasn't reading it at all. Mira watched him turn the same page three times.

"The last entry," she said. "The night it sank. Someone paid for a room with a bell."

"A hand bell. Bronze. Tidebound." He closed the book. "They were already there, Mira. Before the water. They knew."

"How could they know?"

He didn't answer. He went to the map wall and stood in front of the empty space where the Quarter should be, and she understood that he had been looking at that empty space for twenty years.

"The Lodge kept records of every house that sank," he said. "Names, families, who got out. Most of them were moved to [[The Sunken Archive]] when the old guildhall went under. If the innkeeper's family is anywhere, they're in there."

"Then I'll find it."

"You'll find water and dark and very bad stairs." He sighed, the long sigh of a man giving up an argument he had never expected to win. "Take Sela. Take the compass. And take this."

He pressed something into her palm: a wax seal, a lantern inside a compass rose. [[The Lamplighters' Seal]]. It was still warm from his pocket.

"A sealed map is a promise," he said. "Don't make one you can't keep."

TODO: this scene runs long in the middle; cut the guildhall exposition or move it to a codex entry.
`);
  await make(ACT1, 'scene', 'Bells Beneath', {
    status: 'Idea', label: 'Side content', tags: ['act1'],
    synopsis: 'Optional night scene: Mira hears the bell from her boat and answers it with her own.',
    pov: 'Mira Vale', location: 'The Drowned Quarter', characters: ['Mira Vale', 'Sister Ilse'],
  }, `
Rough notes, not prose yet.

Mira sleeps in the boat, tied to a chimney in the Quarter. Wakes to the bell. Not the great bell: a small one, close. Candles on the water. A Tidebound procession wading through the nave of a sunken chapel, singing.

[[Sister Ilse]] at the front, veil wet to the shoulders, ringing a hand bell with no sound.

She sees Mira. She doesn't raise the alarm. She smiles and lifts the bell, like a toast, and the procession walks on into deeper water until the candles go out one by one.

Beat for the player: do you follow? (Optional route to the tower crypt, cuts a day off Act Two but costs trust with Oren.)

Possible line for Ilse: "Your brother sings with us now. He has a lovely voice."

Mood: [[The Drowned Bell]] codex unlock happens here if the player follows.
`);
  await commit(me, 5, 16, 'First drafts of Act One scenes');
  await update(stair, {}, stairV1);
  await snapshot(root, who(me, 5, 17), stair, 'First draft');
  log('  snapshot: First draft — The Flooded Stair');

  // ---- 8. dialogue + strings ---------------------------------------------------------------
  await make('Dialogue', 'dialogue', 'Oren at the Lodge', {
    status: 'Revised', label: 'Main story', synopsis: 'Oren hands Mira the Tide Lantern. Trust branches.',
    start: 'arrival', characters: ['Oren Hask', 'Mira Vale'], location: "The Lamplighters' Lodge", quest: 'The Last Lantern',
  }, `
## arrival
The Lodge smells of lamp oil and wet wool. Rain needles the windows.
OREN: You came back. I'd half hoped you wouldn't. #mood:weary
<<set $trust = 0>>
<<set $has_lantern = false>>
- "I found Tam's map." -> the_map
- "I need a boat, not a lecture." -> boat
- "Where's the lantern, Oren?" <<if $knows_lantern>> -> lantern

## the_map
MIRA: It was under his bunk. He circled the bell tower three times.
OREN: Three times. Saints. He went looking for the Warden. #mood:afraid
<<set $trust = $trust + 1>>
-> lantern

## boat
MIRA: Sela Marrow runs the black water. I just need you to vouch for me.
OREN: Sela vouches for no one, and no one vouches for Sela.
<<set $trust = $trust - 1>>
- "Then vouch for me anyway." -> lantern
- "Forget it. I'll swim." -> farewell

## lantern
OREN: Take this. The Tide Lantern. Its flame leans toward drowned things.
<<set $has_lantern = true>>
<<if $trust > 0>>
    OREN: Tam was my apprentice too. Bring him home. #mood:tender
<<else>>
    OREN: Don't make me light a wick for you as well.
<<endif>>
- "Tell me about the Warden." -> warden
- "I'll be back by dawn." -> farewell

## warden
OREN: He kept the tower once. Swore an oath to the bell. When the sea came, he kept the oath and lost himself. #mood:haunted
MIRA: And now?
OREN: Now he keeps everything that sinks.
-> farewell

## farewell
<<if $has_lantern>>
    MIRA: Keep a light in the window.
<<else>>
    MIRA: I'll manage without your lamps.
<<endif>>
<<set $visited_lodge = true>>
`);
  await make('Dialogue', 'dialogue', "Sela's Ferry", {
    status: 'Draft', label: 'Main story', synopsis: 'Haggling for passage across the black water.',
    start: 'dock', characters: ['Sela Marrow', 'Mira Vale'], location: 'Lanternfall', quest: 'Passage Across',
  }, `
## dock
The ferry is a narrow black hull with no name painted on it.
SELA: Lodge girl. You've the look of someone about to overpay. #mood:amused
<<set $fare = 3>>
- "Three silver to the Quarter." -> haggle
- "Oren sent me." <<if $visited_lodge>> -> oren_sent
- "I'll find another boat." -> no_boat

## haggle
SELA: Three to go. Five if you want to come back.
<<set $fare = 5>>
-> crossing

## oren_sent
SELA: Did he. Then the old man still owes me, and you ride free.
<<set $fare = 0>>
-> crossing

## no_boat
SELA: There is no other boat.
-> dock

## crossing
Bells toll somewhere beneath the hull.
SELA: Don't look down. The Quarter looks back. #sfx:bell_underwater
<<jump arrival_quarter>>

## arrival_quarter
SELA: Off you go. One hour, then I'm gone.
`);
  await make('Strings', 'strings', 'UI and Item Strings', {
    status: 'In Review', label: 'Main story', synopsis: 'Menu text, item names and barks for the vertical slice.', default_limit: 40,
  }, `
### UI_MAIN_TITLE
Lanternfall

- context: Main menu title
- limit: 24

### UI_NEW_GAME
Begin the Crossing

- context: Main menu button

### UI_CONTINUE
Continue

- context: Main menu button

### UI_MAP_TITLE
Mira's Map

- context: Map screen header

### ITEM_TIDE_LANTERN_NAME
Tide Lantern

- context: Inventory item name

### ITEM_TIDE_LANTERN_DESC
Its flame leans toward whatever the water has taken.

- context: Inventory item description
- limit: 64

### ITEM_WARDEN_KEY_NAME
The Warden's Key

- context: Inventory item name

### ITEM_COMPASS_DESC
The needle is fish bone. It points at regret.

- context: Inventory item description
- limit: 64

### TUTORIAL_LANTERN
Raise the lantern (Q) to reveal drowned paths.

- context: First-time tutorial prompt
- limit: 64

### BARK_SELA_WAIT
One hour, lodge girl. Then I'm gone.

- context: Sela waiting at the ferry landing
- speaker: SELA

### BARK_ILSE_SPOTTED
The bell hears you, little lamp. Come down, come down to the quiet.

- context: Ilse spots the player during a procession
- speaker: ILSE
- limit: 48
`);
  await commit(me, 6, 11, 'Dialogue scripts and UI strings');

  // ---- 9. revision of The Flooded Stair -> second snapshot ---------------------------------
  const stairV2 = `
The ferry left her on a rooftop and did not wait to see if she would fall.

Mira stood on the wet slates and let her eyes adjust. They didn't. The Quarter was a dark so complete it felt like cloth against her face, and the only thing in it was the [[Tide Lantern]], whose flame leaned left, towards a hole in the roof.

Under the hole there was a stair. It went down into the house, and then down into the water, and then it kept going.

Eleven dry steps. Then the water, green and still and clear as window glass. Below the surface the stair carried on to a door, and the door stood open, and behind it a lamp was burning.

"That's not possible," she said out loud, because naming things helped.

Behind her, [[Sela Marrow|Sela]] was already pushing off from the gutter. "Lots of things down here aren't possible, lodge girl. They happen anyway. One hour."

"You said you'd wait."

"I said one hour. That's me waiting."

Mira went down the eleven dry steps. On the twelfth she stopped, boot hovering over the water, and held the lantern out. The flame leaned harder, towards the door, towards the drowned lamp, as if it knew the way home.

She thought of Tam, sixteen and certain, copying street names by candlelight. She thought of the bell tower circled three times on his map. Then she stepped down into the water, and it was so cold it felt like a hand closing around her ankle.

It did not let go.
`;
  await update(stair, { status: 'In Review' }, stairV2);
  await snapshot(root, who(me, 7, 10), stair, "After Priya's notes");
  log("  snapshot: After Priya's notes — The Flooded Stair");

  // ---- 10. final polish, comments, statuses ------------------------------------------------
  const stairV3 = stairV2
    .replace('"That\'s not possible," she said out loud, because naming things helped.', '"That\'s not possible," she said out loud. Naming things helped. It always had.')
    .replace('It did not let go.', 'It did not let go. Somewhere far below, a bell began to ring.');
  await update(stair, { status: 'Revised' }, stairV3);
  const stairDoc = await readDoc(root, stair);
  const t0 = at(8, 9) * 1000;
  const c1: Comment = { ...makeComment('a dark so complete it felt like cloth against her face', 0, mate.name, 'Love this image. Can we get one more sense in here? Smell of the water, maybe?'), created: t0 };
  c1.replies = [{ ...makeReply(me.name, 'Good call. I\'ll try brine and lamp oil in the next pass so it echoes the Lodge.'), created: t0 + 3600_000 }];
  const c2: Comment = { ...makeComment('as if it knew the way home', 0, mate.name, 'Is "home" too on the nose? It foreshadows the ending pretty hard.'), created: t0 + 1800_000 };
  const c3: Comment = { ...makeComment('Lots of things down here aren\'t possible', 0, 'Jordan Lee (VO director)', 'Flag for VO: Sela should sound amused, not menacing.'), created: t0 + 7200_000, resolved: true };
  for (const c of [c1, c2, c3]) if (!stairDoc.body.includes(c.quote)) throw new Error(`Comment quote not in scene: ${c.quote}`);
  await writeComments(root, String(stairDoc.meta.id), [c1, c2, c3]);

  // A couple of supporting docs so Docs / Ideas aren't empty.
  await make('Docs', 'styleguide', 'Voice and Style Guide', { status: 'Approved', synopsis: 'How Lanternfall sounds on the page.' }, `
## Voice & tone

Quiet, concrete, warm. Dread comes from what is left out.

## Naming conventions

Places are named for what they were, not what they are: the Greywater Inn, not the Flooded Inn.

## Words we use / avoid

**Use:** drowned, kept, lantern, tide, wick. **Avoid:** zombie, undead, cursed.

## Formatting rules

Speaker IDs in dialogue are upper case and match the character's Speaker ID (MIRA, OREN, SELA).
`);
  await make('Ideas', 'note', 'Bell-Rhythm Puzzles', { status: 'Idea', label: 'Placeholder', synopsis: 'Doors that open to the rhythm of the drowned bell.' }, `
What if sealed doors in the Quarter only open on a bell stroke? The player times their lantern to the rhythm. Ties into [[The Bell Speaks]].
`);
  await commit(me, 8, 14, 'Polish The Flooded Stair, review comments, style guide');

  log('Done.');
  return { root, paths: DEMO_PATHS };
}

// CLI: node tutorials/run.mjs tutorials/demo/seed.ts <dir> [--author "Name <email>"]
const self = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === self && /seed\.[cm]?[jt]s$/.test(self)) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--'));
  const ai = args.indexOf('--author');
  let author: Author | undefined;
  if (ai >= 0) {
    const m = /^(.*?)\s*<(.+)>$/.exec(args[ai + 1] ?? '');
    if (!m) throw new Error('--author must look like "Name <email>"');
    author = { name: m[1], email: m[2] };
  }
  if (!dir) {
    console.error('Usage: node tutorials/run.mjs tutorials/demo/seed.ts <empty target dir> [--author "Name <email>"]');
    process.exit(2);
  }
  seedDemo(dir, { author }).catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
