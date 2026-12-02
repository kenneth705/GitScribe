# GitScribe video tutorials

A narrated course, **GitScribe Essentials**: one full overview video plus one ~5-minute
lesson per feature area, and a companion site (`tutorials/site/`) that links them.

Every video is generated from a script in `lessons/`. The pipeline drives the **real app**
with Playwright, records it, narrates it, and assembles it in **HyperFrames**.

```
node tutorials/make.mjs <id|all>                       # voice → record → build → render
node tutorials/make.mjs 03-editor --only record,build  # re-record + rebuild only
node tutorials/make.mjs 03-editor --only record --fast # dry-run the actions, no narration timing
node tutorials/make.mjs 03-editor --only render --draft
node tutorials/tools/sheet.mjs 03-editor               # 12-frame contact sheet → out/<id>/sheet.png
node tutorials/site/build.mjs                          # regenerate the companion site data + copy videos
node tutorials/site/publish.mjs                        # push the built site to gh-pages (GitHub Pages)
```

Needs `FAL_KEY` (narration) and a built app (`npm run build`; the recorder launches `dist/`).

The public site is https://kenneth705.github.io/GitScribe/ (GitHub Pages from the `gh-pages`
branch; `publish.mjs` keeps it in a worktree at `.cache/gh-pages`).

## Pipeline

| stage | file | output |
| --- | --- | --- |
| voice | `lib/voice.mjs` | one clip per segment, `elevenlabs/tts/eleven-v4` voice "Brian" read calm (`[calm]` tag, stability 0.75, slowed to 0.92×), with word timings; cached in `.cache/voice/` by text hash |
| record | `lib/recorder.mjs` | `out/<id>/footage.mp4` (clean 2560×1440 capture via CDP screencast at 2× scale) + `timeline.json` (segment starts, cursor path, clicks, callouts, zooms, chapters, shortcuts) |
| build | `lib/build-hf.mjs` | `out/<id>/hf/` HyperFrames project: `intro` title card, `screen` (footage + animated cursor, click ripples, callout rings, camera zooms), `chrome` (chapter chips, shortcut keycaps, tips), `outro` (up-next card), voice + click sfx + music sting. Also `captions.vtt` and `lesson.json` for the site |
| render | HyperFrames CLI | `out/<id>/<id>.mp4`, 1920×1080 30 fps |

Each recording runs against a fresh copy of the demo project **Lanternfall**
(`demo/seed.ts`, built once into `.cache/demo-template/`). The demo images come from
`demo/images/` (generated once by `demo/gen-images.mjs`).

The music sting (`media/sting.mp3`) is `fal-ai/elevenlabs/music`, 7 s, prompt: "Short warm
cinematic intro sting for an educational software course: soft felt piano motif, gentle
plucked strings, light airy pad…".

## Writing a lesson

A lesson is `lessons/NN-slug.mjs` exporting:

```js
export default {
  number: 3,
  title: 'Writing in the editor',             // title card + site
  summary: 'Format text, add images, and let autosave handle the rest.',  // one line
  setup: { project: 'demo' },                 // 'demo' (default) | 'none' (welcome screen, no project)
  prepare: async (ctx) => {},                 // optional: edit files in ctx.root BEFORE the app launches
  before: async (r) => { await r.open('Manuscript/act-one/the-flooded-gate.md'); }, // off camera
  takeaways: ['…', '…', '…'],                 // 3–5 bullets for the site
  shortcuts: [{ keys: 'Meta+Shift+f', does: 'Focus mode' }],  // for the site's shortcut table
  related: ['04-inspector', '05-folder-views'],
  segments: [
    { chapter: 'Formatting text',             // starts a chapter: on-screen chip + site chapter marker
      say: 'Select a few words, and the toolbar formats them, just like a word processor.',
      do: async (r) => {
        await r.atWord('select');             // wait until the narrator says "select"
        await r.dblclick('.ProseMirror p >> nth=1');
        await r.atWord('toolbar');
        await r.highlight('.toolbar', 'Toolbar');
      } },
    // …
  ],
};
```

Each segment's actions run while its narration plays; the segment lasts at least as long as
its narration (+0.8 s, or `pad`). If the actions take longer, the video simply continues
without narration until they finish, so keep actions inside what the line describes.

### The `r` recorder API

| call | does |
| --- | --- |
| `r.atWord('word')` | wait until the narrator says that word (searches forward from the last match; first word of a phrase) |
| `r.click(sel)`, `r.dblclick(sel)`, `r.rightClick(sel)` | smooth cursor move, then click (ripple + click sound in the video) |
| `r.click(sel, { modifiers: ['Meta'] })` | ⌘-click |
| `r.hover(sel, ms)` / `r.move(sel \| {x,y})` | move the cursor |
| `r.drag(fromSel, toSel, { toOffset: {x,y} })` | mouse-down drag (HTML5 DnD and pointer drags both work) |
| `r.type('text')` | human-speed typing; `\n` presses Enter |
| `r.press('Enter')` | key press, no badge |
| `r.shortcut('Meta+k', 'Search')` | key press with an on-screen keycap badge — use for every shortcut you teach |
| `r.highlight(sel, 'Label', { hold: 2.4 })` | gold ring + label around an element (dims the rest slightly). Blocks for `hold` s unless `wait: false` |
| `r.zoom(sel, { scale: 1.6 })` / `r.zoomOut()` | camera punch-in on small UI. **Always zoom out again** before the lesson moves elsewhere |
| `r.note('text', 3)` | "Tip" card top-right (not narrated) |
| `r.stubDialog(['/abs/path'])` or `r.stubDialog('/abs/save.pdf')` | the next native open/save dialog returns this (they can't be shown or driven) |
| `r.dropFile(sel, file)` / `r.pasteFile(file)` | simulate dropping / pasting an image file |
| `r.editorEnd()` | caret to the end of the open TipTap doc |
| `r.open(rel, 'doc' \| 'folder')` | select without clicking (use in `before`, or for an off-camera jump) |
| `r.wait(ms)`, `r.waitFor(sel)` | waits |
| `r.page`, `r.app`, `r.root`, `r.exportDir`, `r.file(rel)`, `r.git([...])` | raw access |

UI selectors and gotchas for every feature are in **`FEATURES.md`** (read the relevant
section first). Demo-project paths are in `demo/README.md`.

### Style (think lynda.com)

- **Length:** a lesson is ~5 minutes: about 600–750 spoken words in 25–40 segments.
  The overview is ~12–15 minutes.
- **Shape:** open with what this lesson covers and why it matters to a game writer
  (one segment, while showing the area). 3–6 chapters. Close with a short recap segment that
  names the next lesson's topic.
- **Voice:** second person, warm, plain, concrete. Explain *why* as well as *how* ("so your
  quest designer can see what unlocks what"). No hype words ("powerful", "seamless",
  "effortlessly"), no reading every label aloud. One idea per segment, 1–3 sentences.
- **Every segment shows something.** The cursor should move to the thing as it's named.
  Use `atWord` so clicks land on the spoken word. Highlight important controls the first
  time; zoom into small UI (inspector fields, keycaps, status bar) and zoom back out.
- **Shortcuts:** teach them with `r.shortcut()` so a keycap appears.
- **Pronunciation:** write numbers and symbols the way they should be spoken. Inline hints
  `{{spoken|shown}}` (e.g. `{{command K|⌘K}}`) speak the first and show the second in captions.
- Don't show secrets. The sync lesson uses a local git server, never a real token.
- Keep everything inside the 1280×720 window; the app is recorded at 2× (2560×1440).

### Checking your lesson

1. `--only record --fast` until every action works (fast, no narration waits).
2. `--only voice,record,build`, then `--only render --draft` and look at
   `tools/sheet.mjs` (and spot-check the mp4). Check: actions land on their words, callouts
   frame the right control, zooms frame the right area and return, nothing errors.
