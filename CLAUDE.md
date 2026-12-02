# GitScribe

Scrivener-style desktop writing app for a **game writer**. Every document is a Markdown file
with YAML front matter; images live in `assets/`; the whole writing project is a git repo
synced to GitHub. Runs on macOS, Windows and Linux (Electron).

Repo: https://github.com/kenneth705/GitScribe (public since 2026-12-02, work account kenneth705; commits use
the kenneth705 noreply email set repo-locally).
Full plan: `docs/plan.md` · status: `docs/progress.md` · log: `docs/devblog.md`.

## Run
- `./run.sh` (mac/linux) or `run.bat` (Windows): installs deps if needed, then `npm run dev`
  (Astro dev server with UI hot reload + Electron). Restart after editing `electron/` or `core/`.
- `./run.sh --built`: production build + launch.
- `npm test`: Vitest unit tests for `core/` (project format, images, git incl. conflict merge).
- `npm run test:e2e`: builds, then drives the real Electron app with Playwright against a temp
  project (`tests/e2e/app.e2e.ts`); screenshots land in `test-results/`.
- `npm run test:github`: real GitHub sync test (push to empty repo, clone, two writers editing
  the same doc, bad token, offline). Opt-in: `GITSCRIBE_TEST_REPO=<empty repo .git url>
  GITSCRIBE_TEST_TOKEN=$(gh auth token)`. Needs a fresh EMPTY repo each run.
- `npm run dist`: installers via electron-builder into `release/` (use
  `CSC_IDENTITY_AUTO_DISCOVERY=false` on Mac without a signing cert). `--win nsis --x64` and
  `--linux AppImage --x64` also build from the Mac. CI: `.github/workflows/build.yml`.
- Icon: edit `build/icon.svg`, then `node scripts/make-icon.mjs` → `build/icon.png`.
- `scripts/dev-tools/probe*.mjs`: quick Playwright probes (window errors, packaged app).
- Try it on the demo project: copy `tutorials/.cache/demo-template/Lanternfall` somewhere, write a
  `gitscribe-config.json` (`recent`, `lastProject`, `author`) in a settings folder, then
  `GITSCRIBE_USER_DATA=<that folder> ./run.sh`. Kenneth's copy: `~/Documents/GitScribe Test/`.

## Stack
Electron 45 · Astro 7 (static, one page hosting a React 19 island `client:only`) · TipTap 3 +
`@tiptap/markdown` · isomorphic-git (no system git needed) · zustand · yaml · ulid · Vitest ·
Playwright (Electron). esbuild bundles `electron/*.ts` → `dist-electron/*.cjs`. All deps are
devDependencies on purpose (everything is bundled; keeps installers small).

## Architecture
- `core/` — pure Node/TS, unit-tested, no Electron:
  - `doc.ts` front matter parse/serialize (stable key order), slugify, word count.
  - `doctypes.ts` **document types** (character, quest, dialogue, location, string table…):
    inspector fields + starter body. Add new game doc types here.
  - `project.ts` binder = real folders; order per folder in `_folder.md` front matter
    (`order:` list) to keep merges small. create/move/rename/trash, `safeRel` path guard.
  - `images.ts` copy into `assets/`, content-hash de-dup, relative links from the doc.
  - `links.ts` LinkIndex: `[[Title|label]]` text links + link/links fields + character
    `relationships` ("Name: label"); resolve by title (case-insens.), id or speaker_id;
    `unescapeWikiLinks` (TipTap escapes `[[` as `\[\[` on save; applied in `paths.ts`).
  - `dialogue/` parse.ts (script → AST + diagnostics, `dialogueEdges`), expr.ts (safe
    expression parser/evaluator/printer), runtime.ts (`DialoguePlayer` for play-test),
    export.ts (`toYarn`/`toInk`/`toJSON`, `defaultVars`). Format documented at top of parse.ts.
  - `strings.ts` string tables (`### ID` + text + `- key: value`), checks, CSV/JSON export.
  - `comments.ts` sidecar comments; `lint.ts` project problems; `compile.ts` (collect,
    stripTemplate, buildMarkdown/Html/Wiki/GameData) + `docx.ts` (Word); `pathsPosix.ts`.
  - `search.ts` ProjectSearch (MiniSearch) + `parseQuery` filters (type/status/tag/label/in).
  - `git.ts` commitAll (readable messages), snapshot (commit prefixed `Snapshot: `),
    fileHistory/readFileAt, `sync` = commit → fetch → `mergeFetched` → push.
    Conflicts never show markers: custom mergeDriver keeps ours and writes the teammate's
    version as `Title (from teammate DATE).md` (title suffixed "(teammate's version)").
    `_folder.md` order lists are union-merged.
- `electron/` — `main.ts` (window, `app://` serves `dist/`, `project://p/<rel>` serves files
  from the open project only, spellcheck menu, auto-commit every 3 min + on blur/quit),
  `handlers.ts` (every IPC call; `Api` type flows to the UI), `config.ts` (per-machine
  settings in userData; GitHub token encrypted with `safeStorage`), `preload.ts`.
  `GITSCRIBE_USER_DATA` env var isolates settings (used by tests).
- `src/` — `pages/index.astro` + `app/*.tsx`. `api.ts` typed proxy to IPC. `store.ts` zustand:
  doc state, debounced autosave (800 ms), rename-while-typing guard (`pendingRename`),
  immutable binder patching. `paths.ts` rewrites relative image links ↔ `project://` URLs.
  `useMarkdownEditor.ts` = one TipTap editor per doc (image paste/drop, focus → becomes the
  toolbar's `activeEditor`); `useStandaloneSave` for docs edited outside the store (Scrivenings
  sections, split pane), registered in `standaloneSaves` so `select()` waits for them.
  `useProjectDocs.ts` caches all docs + LinkIndex (refreshes on `contentStamp`); used by
  search, Links tab, wiki-link colouring and Boards. `wikiLinks.ts` = TipTap extension
  (decorations, ⌘-click, `[[` autocomplete → `WikiSuggest.tsx`). `Boards.tsx` = project boards
  (store `board`): relationships/quests (React Flow + d3-force / layered), beats, timeline,
  codex. `DocExtras.tsx` = PinBoard (environment/location `pins:`) and MoodGrid.
  `window.__gitscribe` exposes the zustand store (tests/debug).
  `comments.ts` (renderer) = comments store + CommentMarks TipTap extension (main editor only).
  `Compile.tsx` dialog → `compile` handler (PDF via hidden BrowserWindow.printToPDF).
  Boards also include Review (kanban by status) and Problems (lint).
  Dialogue and string-table docs bypass TipTap: `EditorPane` renders `dialogue/DialogueView`
  (CodeMirror `ScriptEditor`, graph, play test, export) or `StringTableView` (grid editing a
  local copy, serialised to Markdown). `exportFile` handler = save dialog
  (`GITSCRIBE_EXPORT_DIR` skips it in tests).
  Components: Welcome, TopBar (views incl. Scrivenings, focus, theme, Sync), Binder (tree,
  drag/drop, context menu incl. "Open in split", New menu, ⌘K search, Collections), Editor
  (shared Toolbar, DropZone, target badge), SplitPane, Scrivenings, Search, Inspector (Details
  + word target, Notes, History with word diff), FolderView (Corkboard, Outliner,
  Scrivenings), StatusBar (session goal), Settings, Prompt (`ask()`).

## Writing-project format (the writer's repo)
`gitscribe.json` (name, statuses, labels) · top folders Concept, Narrative, Manuscript,
Characters, World, Dialogue, Quests, Strings, Docs, Ideas, Research · `assets/` ·
`.gitscribe/trash/`. Docs: `id` (ulid), `type`, `title`, `status`, `label`, `synopsis`,
`tags`, `notes`, plus type fields.

## Video tutorials (`tutorials/`)
Course "GitScribe Essentials": 16 narrated videos plus a static companion site. Read
`tutorials/README.md` (pipeline + lesson authoring) and `tutorials/FEATURES.md` (UI selectors).
- `node tutorials/make.mjs <id|all> [--only voice,record,build,render] [--draft] [--fast]`
  runs the pipeline. Needs `FAL_KEY` and a built app (`npm run build`).
  - voice: `lib/voice.mjs`, eleven-v4 "Brian" `[calm]` at 0.92×.
  - record: `lib/recorder.mjs`, Playwright + CDP screencast at 2× of a 1280×720 window.
  - build: `lib/build-hf.mjs`, a HyperFrames project.
  - render: `npx hyperframes@0.9.13`.
- `node tutorials/site/build.mjs` regenerates `tutorials/site/` and copies in the videos.
- Lessons live in `tutorials/lessons/NN-slug.mjs`. The demo project is `tutorials/demo/seed.ts`.
- Gitignored: `.cache/`, `out/`, `site/videos/`, `site/posters/`. The mp4s exist only locally.
- Recordings use `/Users/Shared/GitScribe Demo`, locked so only one recording runs at a
  time. Each render gets its own TMPDIR, because the HyperFrames cache can fill the disk.
- `node tutorials/site/publish.mjs` pushes the built site to `gh-pages` (worktree at
  `tutorials/.cache/gh-pages`). Live at https://kenneth705.github.io/GitScribe/.
- Disk: a full `make.mjs all` needs about 30 GB free. HyperFrames leaves
  `$TMPDIR/hyperframes-extract-cache-501` behind (16 GB once), so delete it if it's there.

## Current state
All five planned phases are done (see `docs/progress.md`): foundation; Scrivener views;
game views (links, boards, pins, mood grid); dialogue + string tables; review (comments,
Review/Problems boards, Locked) and shipping (compile to 6 formats, icon, installers, CI).
Tutorial course + site done and live; repo is **public** (no LICENSE yet).
2026-12-02 evening: 20 s LinkedIn trailer (`tutorials/trailer/hf/`, HyperFrames; assets and
renders gitignored, local only) and fixes from an outside tester (+ New leak, drag/drop,
Esc on Settings, fresh-clone tsc, home-folder rule for new docs). 63 unit + 31 e2e green.
v0.1.0 is published as an early-access GitHub pre-release (unsigned installers for mac
arm64/x64, win x64, linux x86_64). Next release: bump `version`, `npm run dist` with
`CSC_IDENTITY_AUTO_DISCOVERY=false` (`--mac --win nsis --x64 --linux AppImage --x64`), then
`gh release create vX.Y.Z --prerelease --target <full sha> <files>` (short SHAs are rejected).
Open items: LICENSE; the tester's unreproduced
"reading 'replace'" toast (main now logs failing IPC calls with stacks); GitHub device-flow
sign-in (needs an OAuth App client ID); Linux .deb (needs `homepage` in package.json);
launch-testing Windows/Linux builds. CI ("Build installers", on `v*` tags or manual) is green
on all three OSes since 2026-12-02.

## Gotchas
- TypeScript 7 (native) — `npx tsc --noEmit` is fast; it does check src/core/electron.
- `@tiptap/markdown` (official) not `tiptap-markdown` (v2-only). StarterKit v3 already
  includes Link/Underline — don't add them again.
- isomorphic-git can't fetch from file paths; tests fetch with system git then call
  `mergeFetched`. Real GitHub sync verified 2026-12-01 via `npm run test:github`.
- `isRepo` checks `.git/HEAD`, and `setRemote` calls `ensureRepo` first (addRemote alone
  leaves a half-made `.git` → "Could not find HEAD").
- Folder `_folder.md` must be read with raw YAML (`splitRaw`), not `parseDoc` — parseDoc
  injects id/type/title defaults ("Untitled" bug).
- Electron has no `window.prompt()`: use `ask()` from `src/app/Prompt.tsx`. `confirm()` works.
- e2e `Meta+End` in TipTap doesn't jump to doc end on mac Electron (moves to line end); tests
  that need doc end should use the editor API rather than the key.
- Ink export is validated by compiling with `inkjs/full` in `tests/dialogue.test.ts`; keep
  that test when changing the exporter. Golden files: delete one to regenerate, then review it.
- Never route dialogue/strings through TipTap: it escapes `<<`, `[`, `-` etc.
- React Flow v13 has no `colorMode` prop; it follows CSS `color-scheme` (set per theme).
- Folder nodes in the binder select on click; they only expand via the ▶ twisty.
- Sync merge is our own (`mergeFetched` in core/git.ts), not isomorphic-git's `merge`; keep
  `tests/sync-scenarios.test.ts` green when touching it. All git ops go through `gitLocked`
  in handlers.ts.
- Binder rename/move/trash must use `store.relocate()` (keeps open docs pointed at the new
  path). Saves are serialised (`saveChain`); `select()` of the already-open doc is a no-op.
- TipTap `commands.focus()` focuses on the next animation frame: in e2e tests wait for
  `.ProseMirror` to be `document.activeElement` before typing (`focusEditorEnd`).
- Renaming a doc renames the file on title blur; saves wait for it (`pendingRename`).
- `Popup` (NewMenu.tsx) keeps onClose in a ref and registers listeners once; don't put
  onClose back in the effect deps (that leaked a mousedown listener and killed + New).
- e2e: Playwright `dragTo` an off-screen binder row scrolls first and drags the wrong row;
  keep both rows on screen.
- Node scripts that run only when invoked directly must compare `import.meta.url` with
  `pathToFileURL(process.argv[1]).href`; a hand-built `file://` string breaks on Windows.
- `tsc` relies on `src/env.d.ts` (astro/client) for CSS imports; `.astro/` is gitignored.
