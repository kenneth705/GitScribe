#!/usr/bin/env node
// Generates the Lanternfall demo images with fal (queue REST API) into tutorials/demo/images/.
// Existing files are skipped, so re-running only fills gaps. Needs FAL_KEY in the environment.
//
//   node tutorials/demo/gen-images.mjs            # generate everything missing
//   node tutorials/demo/gen-images.mjs mira-vale  # only the named image(s)
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ENDPOINT = 'fal-ai/nano-banana-pro';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'images');
const STYLE =
  'Painterly dark-fantasy video game concept art, visible brush strokes, muted teal and slate palette with warm amber lantern light, misty, atmospheric, cinematic lighting, high detail, no text, no watermark, no border.';

const P = (prompt) => ({ ratio: '3:4', prompt: `Character portrait, waist-up. ${prompt}` });
const L = (prompt) => ({ ratio: '16:9', prompt: `Environment keyframe, wide establishing shot. ${prompt}` });
const M = (prompt) => ({ ratio: '4:3', prompt: `Mood reference painting. ${prompt}` });
const I = (prompt) => ({ ratio: '1:1', prompt: `Item concept, single object centred on a dark painted background. ${prompt}` });

export const IMAGES = {
  // Characters (3:4)
  'mira-vale': P('Mira Vale, a wiry scout-cartographer in her late twenties, cropped dark hair under a waxed hood, a brass tide lantern on her belt, map tubes on her back, ink-stained fingers, determined guarded eyes, rain-slick oilskin coat.'),
  'oren-hask': P('Oren Hask, an elderly lamplighter with a white beard and burn-scarred hands, long hooked lamp pole, patched grey greatcoat with rows of brass wicks, kind tired eyes lit by a candle.'),
  'sela-marrow': P('Sela Marrow, a sharp-featured smuggler and ferry pilot in her forties, braided copper hair, rope coils over her shoulder, a gaff hook, sly half smile, standing at the tiller of a narrow black boat.'),
  'the-drowned-warden': P('The Drowned Warden, a tall gaunt figure in barnacle-crusted ceremonial armour, seaweed hanging from a corroded helm, pale glow inside the visor, holding a great iron key, water dripping, menacing and sorrowful.'),
  'tam-vale': P('Tam Vale, a thin teenage boy with messy dark hair and a too-large scout coat, holding a charcoal sketchbook, freckled, haunted wide eyes, faint blue water light on his face.'),
  'sister-ilse': P('Sister Ilse, a serene priestess of a drowned-tide cult, grey veil embroidered with shells, pale eyes, a small bronze bell in her hands, candles behind her, ambiguous kindness.'),
  // Locations & environment (16:9)
  'lanternfall-harbour': L('Lanternfall, a ramshackle harbour town of stilt houses and rope bridges at dusk, hundreds of lanterns strung between masts, the flooded city skyline half visible across black water.'),
  'drowned-quarter': L('The Drowned Quarter, a vast sunken gothic city, cathedral spires and rooftops poking out of still dark water, boats threading between towers, mist, a single lantern in a window.'),
  'bell-tower-saint-aurel': L('The bell tower of Saint Aurel rising from a flooded square, huge cracked bronze bell visible through broken arches, green tidal light, birds circling.'),
  'lamplighters-lodge': L('Interior of the Lamplighters\' Lodge, a cosy cluttered timber hall full of hanging lanterns, maps pinned on the walls, a long table with charts and candles, rain on the windows.'),
  'greywater-inn': L('Interior of a half-flooded tavern, the Greywater Inn: tables and chairs standing in knee-deep water, a meal still laid out on a table, an overturned cradle near the hearth, a child\'s drawing nailed to a beam, a ledger floating, a doorway bricked shut from the inside.'),
  // Mood board (4:3)
  'mood-lantern-water': M('A single paper lantern floating on black water reflecting warm light, ripples, darkness all around.'),
  'mood-sunken-street': M('Looking down through clear green water at a drowned cobbled street with lamp posts and shop signs.'),
  'mood-rope-bridges': M('Rope bridges and walkways strung between leaning stilt houses in fog, silhouettes carrying lanterns.'),
  'mood-cartographer-desk': M('A cartographer\'s desk by candlelight: hand-drawn maps of a flooded city, brass compass, ink pots, wet footprints.'),
  'mood-bell-underwater': M('A giant bronze bell lying on the sea floor, shafts of light from above, small fish, eerie and sacred.'),
  'mood-procession': M('A procession of veiled figures with candles wading through a flooded nave at night.'),
  // Items / codex (1:1)
  'tide-lantern': I('The Tide Lantern, an ornate brass and sea-glass lantern whose flame burns blue-white and leans toward water.'),
  'cartographers-compass': I('A battered cartographer\'s compass with a cracked glass face and a needle made of a fish bone, engraved with tide marks.'),
  'warden-key': I('A huge corroded iron key with barnacles and a bell-shaped bow, faint pale glow from the teeth.'),
  'drowned-bell-relic': I('A small bronze hand bell green with verdigris, its clapper replaced by a pearl, a scrap of prayer ribbon tied to the handle.'),
  'lodge-seal': I('A wax seal stamp and a red wax impression showing a lantern inside a compass rose, the emblem of the Lamplighters.'),
};

const key = process.env.FAL_KEY;
const headers = () => ({ Authorization: `Key ${key}`, 'Content-Type': 'application/json' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function generate(name, spec) {
  const res = await fetch(`https://queue.fal.run/${ENDPOINT}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ prompt: `${spec.prompt} ${STYLE}`, aspect_ratio: spec.ratio, resolution: '2K', output_format: 'jpeg', num_images: 1 }),
  });
  if (!res.ok) throw new Error(`${name}: submit ${res.status} ${await res.text()}`);
  const { status_url, response_url } = await res.json();
  for (let i = 0; i < 180; i++) {
    await sleep(3000);
    const s = await (await fetch(status_url, { headers: headers() })).json();
    if (s.status === 'COMPLETED') break;
    if (s.status === 'FAILED' || s.error) throw new Error(`${name}: ${JSON.stringify(s).slice(0, 300)}`);
  }
  const out = await (await fetch(response_url, { headers: headers() })).json();
  const url = out.images?.[0]?.url;
  if (!url) throw new Error(`${name}: no image in response ${JSON.stringify(out).slice(0, 300)}`);
  const raw = Buffer.from(await (await fetch(url)).arrayBuffer());
  const tmp = path.join(os.tmpdir(), `lanternfall-${name}-${process.pid}.img`);
  await fs.writeFile(tmp, raw);
  // Compress: 1600px long edge, JPEG quality ~80.
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '1600', tmp, '--out', path.join(OUT, `${name}.jpg`)], { stdio: 'ignore' });
  await fs.rm(tmp, { force: true });
  console.log(`✓ ${name}`);
}

async function main() {
  if (!key) throw new Error('FAL_KEY is not set');
  await fs.mkdir(OUT, { recursive: true });
  const only = process.argv.slice(2);
  const todo = [];
  for (const [name, spec] of Object.entries(IMAGES)) {
    if (only.length && !only.includes(name)) continue;
    if (await fs.access(path.join(OUT, `${name}.jpg`)).then(() => true, () => false)) continue;
    todo.push([name, spec]);
  }
  console.log(`${todo.length} image(s) to generate with ${ENDPOINT}`);
  // A few at a time.
  const failures = [];
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const [name, spec] = queue.shift();
        try {
          await generate(name, spec);
        } catch (e) {
          failures.push(name);
          console.error(`✗ ${e.message}`);
        }
      }
    }),
  );
  if (failures.length) {
    console.error(`Failed: ${failures.join(', ')}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
