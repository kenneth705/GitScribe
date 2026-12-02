# GitScribe dev blog

## 2026-12-02 (night): v0.1.0 release, CI green on all three platforms

**What changed:**
- Published **v0.1.0 (Early Access)** as a GitHub pre-release with rebuilt installers (mac
  arm64/x64 dmg, win x64 exe, linux x86_64 AppImage) and first-launch notes for unsigned builds.
- The tag triggered the "Build installers" workflow for the first time; Windows failed because
  `scripts/build-electron.mjs` compared `import.meta.url` with a hand-built `file://` URL that
  never matches Windows paths (or paths with spaces), so nothing was bundled. Now uses
  `pathToFileURL(argv[1]).href`. Manual re-run on main passed on macOS, Windows and Ubuntu,
  with all three installer artifacts uploaded.
- Test launch on the demo project: a copy of `tutorials/.cache/demo-template/Lanternfall` lives
  at `~/Documents/GitScribe Test/Lanternfall` with its own settings folder (see CLAUDE.md Run).
**State:** release live, CI green, 63 unit + 31 e2e green. Kenneth is trying the app on the demo.
**Where we left off:** hands-on testing by Kenneth; act on whatever he finds.
**Open / TODO:** LICENSE; launch-test the Windows/Linux installers on real machines; the
tester's unreproduced "reading 'replace'" toast; Kirby bundle for the trailer is still pending
(`.kirby/bundles/trailer-2026-12-02`, server import returned 400 though it validates locally).

## 2026-12-02 (evening): LinkedIn trailer, tester bug fixes

**What changed:**
- Removed the pushed media from this Mac (`tutorials/out/`, site videos/posters, the
  gh-pages worktree; ~2.5 GB). `publish.mjs` recreates the worktree when needed.
- 20 s 16:9 LinkedIn trailer as a HyperFrames project in `tutorials/trailer/hf/` (hook with
  the GitHub/Markdown pitch, 8-shot feature montage, Early Access end card with the download
  and course URLs). Music/SFX from fal (`elevenlabs/music/v2.5`, `elevenlabs/sound-effects/v3`).
  Assets, music and renders are gitignored, so the MP4 (`tutorials/trailer/out/`) and its
  clips exist only on this Mac.
- Fixed the issues from an outside tester's report:
  - **+ New silently failing** after a rename (for the rest of the session): `Popup`
    re-registered its outside-click listener every render and could leak one, which then
    closed every later menu on mousedown. Listeners now register once (`NewMenu.tsx`).
  - Binder drag into a folder: drop position is computed from the drop event, not hover
    state that could be cleared a render earlier; dragleave ignores child elements.
  - Review board drag: preventDefault on drop, fallback to the dragged path, child-safe
    dragleave.
  - Esc closes Settings.
  - `src/env.d.ts` references `astro/client`, so `tsc` passes on a fresh clone (before
    `.astro/` exists).
  - "+ New" files a doc in its type's home folder unless a folder is selected or the open
    doc already sits inside that home folder.
  - Null-safety: `safeRel` throws a clear "No … path" error, `serializeDoc` tolerates a null
    body, comment file names use `String(docId)`. Main logs `[gitscribe] <call> failed:` with
    the stack for every failed IPC call.
  - 3 new e2e tests (+ New after renames for 4 types, binder drag, Esc on Settings).
**State:** 63 unit + 31 e2e pass (e2e run twice, both green); `tsc` clean.
**Where we left off:** tester's "Cannot read properties of null (reading 'replace')" toast
was not reproduced; if it shows again, the main-process console now names the failing call.
**Open / TODO:**
- ~~Publish a release~~ Done: **v0.1.0 early-access pre-release** is live at
  https://github.com/kenneth705/GitScribe/releases/tag/v0.1.0 (installers rebuilt from
  318b6f5: mac arm64/x64 dmg, win x64 exe, linux x86_64 AppImage; unsigned, notes explain
  the first-launch prompts). Mac build launch-checked; Windows/Linux not launch-tested.
- Still no LICENSE.
- Playwright `dragTo` to an off-screen binder target drags the wrong row (test artifact);
  keep source and target on screen in tests.

## 2026-12-02 (later): fixed the 16 app bugs, re-recorded the course, went public

**What changed:**
- Fixed all 16 bugs in `tutorials/app-bugs-found.md`. Codex did the fixes in three parallel
  worktrees, and an Opus reviewer checked each one in the running app. The reviewer also
  finished two fixes that were only partial and fixed a `fileHistory` regression.
  - Binder rename updates the editor title.
  - Startup no longer overrides a selection (`select()` sequence numbers).
  - ⌘-click on wiki links no longer opens the suggest popup, and the popup shows only one
    highlighted row.
  - Comment highlights render when a doc opens.
  - Search: no gap in highlights, clean snippets, and `<<…>>` command words stay searchable.
  - History: the word diff keeps words apart, and snapshots of unchanged docs show up.
  - Boards: Story beats acts are in story order; relationship labels and quest-flow layers
    no longer overlap.
  - The outliner sorts statuses in workflow order.
  - A mood board drop adds one image, not two.
  - Sync: offline stays offline; AggregateError counts as Offline; plurals are fixed.
  - Lore Wiki relationship names are links.
- Removed the lesson workarounds and re-recorded and re-rendered all 16 videos.
- `tutorials/site/publish.mjs` pushes the built site to the `gh-pages` branch. The repo is
  now **public**, and the site is live at https://kenneth705.github.io/GitScribe/.
- Added `.claude/worktrees/` to .gitignore and removed absolute home paths.
**State:** 63 unit tests and 28 e2e steps pass. The videos were spot-checked at each fixed
spot.
**Where we left off:** have the writer try the app and the course; then the older open items.
**Open / TODO:**
- No LICENSE yet. The public repo is all-rights-reserved by default; pick one.
- On the busy Relationships board a few labels sit away from their edge.
- An offline state now clears only on the next sync or a Remote change.
- Search strips `_` (`$oren_trust` is indexed as `orentrust`).
- Older items: device-flow sign-in, Linux .deb, CI run.

## 2026-12-02: video tutorial course + companion site

**What changed:** added `tutorials/`, a pipeline that scripts the real app with Playwright,
narrates with ElevenLabs v4 (voice "Brian", calm) on fal, and assembles each video in
HyperFrames 0.9.13. 16 lessons in `tutorials/lessons/` (00 overview 12:28, 01–15 about 4–5 min
each, 83 min total) against the demo project Lanternfall (`tutorials/demo/seed.ts`, 22
nano-banana-pro images). Companion static site `tutorials/site/` (house template, works from
file://): lessons, chapters, synced transcripts, captions, full-text search, shortcuts page.
**State:** all 16 videos rendered at 1920×1080, −19 LUFS. They passed visual reviews and a
Codex fact-check of the narration, then were re-rendered. The site was checked in Chrome.
Videos, `.cache/` and `out/` are gitignored. Rebuild with `node tutorials/make.mjs <id|all>`,
then `node tutorials/site/build.mjs` (needs FAL_KEY and `npm run build`).
**Where we left off:** Kenneth watches the course; then fix the app bugs logged in
`tutorials/app-bugs-found.md` (16, none fixed; lessons work around them) and re-record the
affected lessons.
**Open / TODO:** the app bugs above, plus the earlier open items (device-flow sign-in, Linux
.deb, CI run).

## 2026-12-01: close-out, first push

**What changed:** the whole app, phases 1–5, plus the data-safety fixes (see the entries
below). Created the private repo kenneth705/GitScribe and made the first commit.
**State:** 49 unit tests and 28 e2e steps pass. Mac/Windows/Linux installers build (the Mac
one is launch-tested). Real-GitHub sync was tested before the merge rewrite.
**Where we left off:** run the "Build installers" GitHub Action once and try the Windows/Linux
builds on real machines; re-run `npm run test:github` against a fresh empty repo; have the
writer try it.
**Open / TODO:** GitHub device-flow sign-in (needs an OAuth App), Linux .deb (needs
`homepage` in package.json; the repo URL works now), delete the two psdwizzard
gitscribe-sync-test repos.

## 2026-12-01 (late): data-safety review and fixes

An independent review (Opus, fresh context) looked for ways the writer could lose work. All
nine findings are fixed, and each has a test:
- **Sync merge rewritten** (`mergeFetched`): a file-by-file three-way merge instead of
  isomorphic-git's merge. Before the rewrite, renaming, moving or trashing a doc while a
  teammate edited it made sync fail for good. Images were corrupted (decoded as text), and
  teammate copies landed in the project root because the merge driver only gets the base
  name. Now:
  - renames, moves and deletes merge;
  - binary files are kept byte for byte;
  - copies land next to the original;
  - comments and saved searches are combined.
  Files changed on disk after the last commit are never overwritten. 8 scenario tests in
  `tests/sync-scenarios.test.ts`.
- **One git lock**: auto-commit, snapshots and sync never overlap.
- **Autosave**: keystrokes typed while a save is running stay marked unsaved, saves run one
  at a time, and temp files get unique names that git ignores. Clicking the doc that's
  already open no longer reloads it from disk.
- **Binder rename, move and trash** go through `relocate()`. Saves wait, then every open view
  (including docs inside a moved folder) points at the new path. The editor is keyed by doc
  ID, so a rename doesn't rebuild it.
- **Quit** asks the window to save everything pending before the final commit.
- **Locked** docs are read-only in the split pane and in Scrivenings too.
- `_folder.md` is written atomically, so a planted symlink is replaced, not followed.
- Tests: 49 unit tests and 28 e2e steps, with two clean e2e runs in a row. Installers rebuilt.

## 2026-12-01: Phase 5, review and shipping (all planned phases done)

- **Comments**: select text → 💬 (⌥⌘M). Stored in `.gitscribe/comments/<doc id>.json` so the
  Markdown stays clean and comments survive renames. Each comment is anchored to its quoted
  text (and which occurrence) and highlighted in the editor; the Comments tab handles
  replies and resolving. Only the main editor shows them, not split or Scrivenings panes.
- **Review board**: a kanban of every document by status; drag a card to change its status.
  **Locked** makes a document read-only (rich text, dialogue and string tables) but still
  exportable.
- **Problems board** (`core/lint.ts`): broken links, dialogue errors and unknown speakers,
  string-table issues, missing images, teammate conflict copies and open comments.
- **Compile** (📦 in the top bar): PDF (HTML printed by a hidden Electron window), Word
  (`docx`, built from marked's token stream, with images embedded), single-file HTML (images
  inlined), Markdown (folder with images), **Lore Wiki** (static site: an index of cards,
  a page per doc with infobox and "Mentioned in", search, light/dark; opens from file://),
  and **Game data** (every dialogue as Yarn/Ink/JSON, every string table as CSV/JSON).
  Template headings and prompts the writer never filled in are stripped from compiled output.
- Deviation from the plan: the Lore Wiki is generated directly rather than through Astro.
  Running Astro's build inside the packaged app would mean shipping its compiler and Vite.
  The result is the same kind of static site.
- **Shipping**: app icon (a page with a git branch and a gold quill; SVG source plus
  `scripts/make-icon.mjs`), electron-builder config (DMG for arm64/x64, NSIS .exe, AppImage),
  and `.github/workflows/build.yml`. All three installers build on this Mac. The .deb is off
  until there's a homepage URL.
- Not done: GitHub device-flow sign-in (needs an OAuth App registered on GitHub).
- Docs: README.md and docs/writer-guide.md.
- Tests: 41 unit tests and 27 e2e steps, including compiling every format and opening the
  generated wiki in a window.

## 2026-12-01: Phase 4, dialogue and in-game text

- **Dialogue format** (`core/dialogue/`): a plain-text script that reads like a screenplay.
  `## node`, `SPEAKER: line #tags`, narration, `- "choice" -> node <<if $x>>` with indented
  bodies, `-> jump`, `<<set $x = …>>`, `<<if>>/<<elseif>>/<<else>>/<<endif>>`, and custom
  `<<commands>>`. The parser reports problems by line number. `expr.ts` is a small, safe
  expression language (no eval) used to evaluate, check and translate conditions.
- **Exporters**: Yarn Spinner 2, Ink and JSON. Golden files live in `tests/fixtures/`. The Ink
  output is compiled with inkjs in the tests and played through, and the results match
  GitScribe's own runtime. This caught a bug where a gather (`- <>`) glued two lines together.
- **Dialogue editor**: CodeMirror 6 (not TipTap, so the script is never rewritten as Markdown).
  It has highlighting, autocomplete, a problems list with jump-to-line, a node list and a cheat
  sheet. **Graph** tab: nodes laid out from the start node, with choice labels and 🔒 on
  conditional choices. **Play test** tab: click through the dialogue, see locked choices, set
  the starting variables, and restart from any node.
- **String tables**: a spreadsheet-style editor stored as readable Markdown (`### ID`, text,
  `- key: value`). Each row has a character count against its limit (or the table's default),
  and duplicate IDs are flagged. Exports to CSV (all columns, UTF-8 BOM so Excel reads it
  correctly) and JSON (ID → text).
- Fixed from the e2e run: you couldn't type spaces in the string table (the Markdown round-trip
  trimmed them), and pressing Space after "Add string" added another row (focus stayed on the
  button).
- Tests: 32 unit tests and 22 e2e steps. `GITSCRIBE_EXPORT_DIR` skips the save dialog in tests.

## 2026-12-01: Phase 3, game-writing views

- **Wiki links**: type `[[` anywhere to get a list of document titles. Links are highlighted, and
  a link to a doc that doesn't exist yet shows in red. ⌘/Ctrl-click a link to open its doc, or
  to create it in Ideas. Links stay plain `[[Title]]` text in the Markdown. The editor's
  serializer escapes them as `\[\[`, so `unescapeWikiLinks` undoes that on save (there's a
  regression test that runs a real TipTap round-trip in jsdom).
- `core/links.ts` LinkIndex: links from text, from link-type fields (faction, quest giver,
  prerequisites…) and from character relationships ("Name: how they're related"). Titles are
  matched case-insensitively, and a character's speaker ID also resolves. The inspector's new
  **Links** tab shows backlinks, outgoing links and missing targets.
- **Boards** (top of the binder): Relationships graph (React Flow + d3-force; edges attach to
  the facing sides), Quest flow (layered by prerequisites), Story beats (columns by act),
  World timeline, Codex (image cards). All of them are views over the Markdown; nothing is
  stored separately.
- **Image pins** for environmental storytelling: click the image to drop a numbered pin, drag
  to move it, and write a note for each clue. Pins are stored as `pins:` in front matter.
  Locations with an image get pins too (maps).
- **Mood boards** open as an image grid, with a lightbox and drag-to-add.
- Fixed: reopening the doc that was already open left the toolbar with no editor attached.
- Tests: 19 unit tests and 17 e2e steps. `window.__gitscribe` (the store) is exposed for tests.

## 2026-12-01: Phase 2, Scrivener views

- **Search (⌘K)**: full-text search across titles, synopses, bodies, tags and notes
  (MiniSearch; prefix and light fuzzy matching). It understands filters such as
  `type:quest status:draft tag:act1 label:"Main story" in:World`. Any search can be saved as a
  **collection**, which is stored in `gitscribe.json` so the team shares it.
- **Scrivenings**: a folder and its sub-folders open as one continuous page. Each section is
  still its own file and saves on its own.
- **Split editor**: right-click a doc and choose "Open in split" to edit two docs side by side.
  There is one toolbar, and it formats whichever editor last had focus.
- **Targets**: a word target per document (progress bar under the title) and a session goal in
  the status bar.
- **Compare versions**: History now shows a word diff between any old version and the current
  text, with Markdown symbols stripped so it reads like prose.
- Refactor: `useMarkdownEditor` (one TipTap editor per doc) and `useStandaloneSave` (debounced
  saves for sections outside the main store). Loading a doc waits for those saves
  (`standaloneSaves`) so it never shows stale text.
- Electron doesn't support `window.prompt()`, so I added an in-app `ask()` dialog (`Prompt.tsx`).
- Tests: 15 unit tests (4 new for search) and 11 Electron e2e steps covering every new feature.

## 2026-12-01: Phase 1 foundation

Planned the app (Electron + Astro, hidden git with one Sync button, GitHub with plain images,
dialogue export to Yarn/Ink/JSON later) and built the foundation.

- `core/` project format: Markdown + YAML front matter, binder order in per-folder
  `_folder.md`, 22 game-writing document types with inspector fields and starter templates.
- Git via isomorphic-git: auto-commits with readable messages, named snapshots, per-doc
  history and restore. Sync merges with a custom driver that never shows conflict markers:
  the teammate's version is saved next to the writer's as a separate doc.
- UI: welcome screen, binder (drag/drop, context menu, typed New menu), TipTap editor with
  image paste/drop, inspector (details, notes, history), corkboard, outliner, focus mode,
  dark/light themes, settings with an encrypted GitHub token.
- Tests: 11 unit tests (including a two-writer conflict merge) and a 7-step Playwright test
  that drives the real Electron app. The Mac DMG builds, and the packaged app launches.
- Bugs found through screenshots and fixed: folders displayed as "Untitled", a rename/save
  race that dropped synopsis edits, and corkboard cards showing stale synopses.

**Later the same day: real GitHub sync test.** Added `tests/github/sync.gh.ts`, which runs
against a throwaway private repo on psdwizzard. It covers pushing a new project, a second
writer downloading it, both writers editing the same doc (the teammate's copy is kept and both
clones end up identical), and friendly messages for a bad token and for being offline. All 5 pass.
It caught one bug: connecting a remote before the repo existed left a broken `.git`.

Where we left off: Next up is the rest of
Phase 2 (scrivenings, search, targets), then wiki links/backlinks and the dialogue editor.
