# Lanternfall demo project

`seed.ts` builds **Lanternfall**, a believable dark-fantasy game-writing project (Mira Vale maps
a drowned city to find her brother) used to record the GitScribe video tutorials. It goes
through the real `core/` APIs, so the files match what the app writes.

## Run

```sh
node tutorials/run.mjs tutorials/demo/seed.ts /tmp/lanternfall            # target must be empty/new
node tutorials/run.mjs tutorials/demo/seed.ts /tmp/lanternfall --author "Name <email>"
```

From code: `import { seedDemo, DEMO_PATHS } from './demo/seed'` → `await seedDemo(dir, { author })`.
Seeding uses no network. Images are copied from `images/`.

## What it creates

- 51 docs covering every document type the boards use: pitch, pillars, mood board (6 images), 6 characters with
  portraits, speaker IDs and relationships, 4 locations, 1 environment, 2 factions, 2 items, 2 lore entries,
  5 timeline events, 3 codex entries, an arc, 8 story beats, 5 Act One scenes, 4 linked quests,
  2 dialogue scripts (no parser diagnostics), a string table and a style guide.
- Problems board shows exactly three items: the broken link `[[The Sunken Archive]]` in *Ledger of the Drowned*,
  `BARK_ILSE_SPOTTED` over its 48-character limit, and 2 open comments on *The Flooded Stair* (plus one resolved comment and a reply).
- 11 commits spread over the past 9 days by two authors (Alex Morgan, Priya Shah), including
  2 snapshots of *The Flooded Stair* with different text in each. The working tree is clean at the end.

Key paths are listed in `DEMO_PATHS` in `seed.ts`.

## Images

`gen-images.mjs` makes the 22 images through the fal queue REST API with **`fal-ai/nano-banana-pro`**
(2K JPEG, then resized with `sips` to a 1600 px long edge at quality 80). It needs `FAL_KEY` in the
environment and skips images that already exist:

```sh
node tutorials/demo/gen-images.mjs              # fill in missing images
node tutorials/demo/gen-images.mjs mira-vale    # regenerate one (delete the file first)
```
