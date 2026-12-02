# Progress

Plan: `docs/plan.md`. Updated 2026-12-01 (all phases done).

## Phase 1: Foundation ✅
- [x] Electron + Astro + React scaffold, typed preload API, `app://` + `project://` protocols
- [x] Create / open / clone project (welcome screen, recent list)
- [x] Binder: tree, drag to reorder/nest, rename, trash, context menu, typed "+ New" menu
- [x] TipTap Markdown editor, toolbar, spellcheck menu, autosave (800 ms)
- [x] Image paste / drop / pick → `assets/` (hash de-dup, large-image warning)
- [x] Inspector: synopsis, status, label, type, tags, typed fields (incl. image fields), notes
- [x] Git: auto-commit (3 min, blur, quit), readable messages, Sync with conflict copies
- [x] Settings: name/email, GitHub token (safeStorage), repo address
- [x] Real GitHub sync verified (`npm run test:github`, 5 scenarios)
- [x] `run.sh` / `run.bat`, unit tests (49), Electron e2e (28 steps), Mac DMG builds + launches

## Phase 2: Scrivener views ✅
- [x] Corkboard (synopsis cards, label stripe, drag reorder)
- [x] Outliner (sortable)
- [x] Snapshots, history, restore (with auto-snapshot before restore)
- [x] Focus mode (⇧⌘F), inspector toggle (⌥⌘I), light/dark theme
- [x] Scrivenings (folder + sub-folders as one page; each section saves to its own file)
- [x] Project search (⌘K) with filters `type: status: tag: label: in:` + saved collections
- [x] Word targets per document (inspector + progress bar) and session goal (status bar)
- [x] Split editor (right-click → Open in split; both sides editable)
- [x] Version compare: word diff of readable text vs. current, plus old text view

## Phase 3: Game types ✅
- [x] Doc types + templates + typed inspector fields (pitch, pillars, mood board, arc, beat,
      character, location, faction, item, lore, timeline event, environment, dialogue, barks,
      quest, string table, codex, narrative doc, style guide, glossary)
- [x] `[[wiki links]]`: highlight (red if missing), `[[` autocomplete, ⌘/Ctrl-click opens or
      creates; Links tab with backlinks / outgoing / broken (text, link fields, relationships)
- [x] Boards: Relationships graph (force layout, type filters), Quest flow (prerequisites,
      layered), Story beats (by act/order), World timeline (sort key), Codex (image cards)
- [x] Image pins on environment docs (and locations with an image): click to add, drag to move,
      notes list; stored as `pins:` in front matter
- [x] Mood board grid view (drop images to add, click for lightbox)

## Phase 4: Dialogue & in-game text ✅
- [x] Dialogue script format + parser with line-numbered problems (missing nodes, unclosed
      <<if>>, bad conditions, unreachable nodes, unknown speakers)
- [x] CodeMirror script editor: highlighting, autocomplete (speakers, nodes, commands, $vars),
      inline problem markers, node list, cheat sheet
- [x] Conversation graph (React Flow, layered from start) and Play test (choices, locked
      choices, variables, restart from any node)
- [x] Yarn / Ink / JSON exporters with golden files; Ink output compiled + played by inkjs in tests
- [x] String tables: grid editor, char limits (per row / default), duplicate-ID check,
      CSV (localisation, all columns) + JSON (ID → text) export

## Phase 5: Review & ship ✅
- [x] Comments on selected text (sidecar `.gitscribe/comments/<doc id>.json`), replies,
      resolve, highlight in editor, ⌥⌘M; Comments tab with badge
- [x] Review board (kanban by status, drag to change), Locked status = read-only
- [x] Problems board (`core/lint.ts`): broken links, dialogue errors + unknown speakers,
      string issues, missing images, teammate conflict copies, open comments
- [x] Compile: PDF, Word (.docx), single-file HTML, Markdown folder, Lore Wiki (static
      site, opens from file://, search, light/dark), Game data (Yarn+Ink+JSON, CSV+JSON).
      Unfilled template headings/prompts are stripped
- [x] App icon (`build/icon.svg` → `scripts/make-icon.mjs`), installer config, GitHub
      Actions workflow; DMG, Windows .exe and Linux AppImage all build from the Mac
- [ ] GitHub device-flow sign-in: needs a GitHub OAuth App (client ID) registered by Kenneth
- [ ] Linux .deb: needs a project homepage URL in package.json (AppImage ships instead)

## Hardening ✅
- [x] Independent data-safety review: 9 findings fixed (sync merge rewrite, git lock,
      autosave races, folder rename/move, quit flush, locked panes, atomic folder meta)

## Not yet verified
- Real-GitHub sync after the merge rewrite (the merge is covered by 8 local scenario tests;
  `npm run test:github` needs a fresh empty repo)
- Windows .exe and Linux AppImage build, but haven't been launched on those OSes
- The GitHub Actions workflow hasn't run yet (needs the repo pushed to GitHub)
- The app icon awaits Kenneth's review
- Yarn output isn't compiled by the real Yarn Spinner compiler (no JS compiler available);
  checked against the Yarn 2 syntax by hand + golden file
- Windows and Linux builds / launch

## Video tutorials (plan: bottom of `docs/plan.md`)
- [x] Pipeline: voice (fal ElevenLabs v4 + word timings), recorder (Playwright + CDP 2× screencast), HyperFrames builder, render; pilot passes `hyperframes check`
- [x] Demo project seeder (`tutorials/demo/seed.ts`) + 22 generated images (fal-ai/nano-banana-pro)
- [x] Lesson scripts 00–15 (00 overview 12:28; 01–15 4:12–4:58; 83 min total)
- [x] Record + render all lessons (calm narration: ElevenLabs v4 "Brian", [calm], 0.92x)
- [x] Companion site (`tutorials/site/`, rebuild with `node tutorials/site/build.mjs`)
- [x] Review pass + fixes (3 Opus visual reviews + overview review + Codex narration fact-check; all re-recorded)
- [ ] Not yet: the writer/Kenneth watching them; fixing the app bugs in `tutorials/app-bugs-found.md`
