# GitScribe: a Scrivener-style game-writing app backed by git

## Context
Our game writer needs a writing tool in the spirit of Scrivener (binder, corkboard, outliner, snapshots, compile) that also covers game-specific writing: concept docs, narrative design, lore, characters, branching dialogue, quests, environmental storytelling, in-game text, narrative docs, iteration and review. Everything must be stored as plain **Markdown + image files in a git repo on GitHub**, so the work is diffable, backed up and readable outside the app. It must run on **macOS, Windows and Linux**.

The `GitScribe` folder is empty, so this is a new project.

Decisions made with you:
- **Electron + Astro** desktop app (Node throughout, npm).
- **Git is hidden:** autosave and auto-commit, one **Sync** button, conflicts handled without git jargon.
- **GitHub, images committed normally** (no LFS).
- **Dialogue exports to Yarn Spinner, Ink and engine-agnostic JSON.**

## Stack
| Layer | Choice | Why |
|---|---|---|
| Shell | Electron + electron-builder | Cross-platform installers (dmg / nsis exe / AppImage+deb) |
| UI build | Astro (static output) with React islands (`client:only="react"`) | Astro was your pick. The app is one `index.astro` page that hosts the React app. Astro also powers **Compile → Lore Wiki site** (below). |
| Editor | TipTap (ProseMirror) + `tiptap-markdown` | WYSIWYG for the writer, Markdown on disk. Paste and drop images. |
| Git | `isomorphic-git` (pure JS) | No system git install needed on Windows. HTTPS + GitHub token. |
| Graph views | React Flow | Dialogue graph, quest flow, relationship map |
| Front matter | `gray-matter` + `yaml` | Per-document metadata |
| Search | MiniSearch (in-memory index) | Fast project-wide search |
| State | Zustand | Simple |
| Tests | Vitest (parsers/exporters/project format), Playwright-Electron (smoke e2e) | |
| CI builds | GitHub Actions matrix (mac/win/linux) producing installers | Building Windows/Linux installers from a Mac is unreliable |

Security: `contextIsolation: true`, `nodeIntegration: false`. A preload exposes a typed `window.gitscribe` API (fs, git, images, export) over IPC. The renderer loads through a custom `app://` protocol. The GitHub token is stored with Electron `safeStorage`, never written in plain text.

## Repo layout (the app)
```
GitScribe/
  run.sh / run.bat            # one-command dev launch (npm install if needed, then dev)
  package.json
  electron/                   # main.ts, preload.ts, ipc/ (project, git, images, export)
  src/                        # Astro + React UI
    pages/index.astro
    app/ (binder, editor, inspector, corkboard, outliner, views/, dialogue/, quest/, strings/)
  core/                       # pure TS, no Electron: project model, parsers, exporters, linters (unit-tested)
  templates/                  # document-type templates (md with front matter)
  wiki-template/              # Astro site template for "Compile → Lore Wiki"
  docs/ plan.md progress.md devblog.md
  CLAUDE.md
```

## Writing-project format on disk (the writer's repo)
Everything is human-readable and merge-friendly:
```
my-game/
  gitscribe.json              # project settings, labels, statuses, custom fields, word targets
  Manuscript/                 # Scrivener-style binder = real folders
    _folder.md                # folder metadata + `order:` list (binder order lives per folder, which avoids one big merge-conflict file)
    01-intro.md
  Characters/ Lore/ Locations/ Quests/ Dialogue/ Strings/ Research/ Concept/
  assets/                     # images, stored next to the folder or global; slugged, de-duplicated filenames
  .gitscribe/                 # trash, comments sidecars (committed); local cache (gitignored)
```
Each document is `.md` with YAML front matter: `id` (stable ULID, so links survive renames), `type`, `title`, `status`, `label`, `synopsis`, `tags`, plus type-specific fields. Links use `[[Title]]` / `[[id|Title]]` wiki syntax, which gives backlinks.

## Features, mapped to your list

**Scrivener core**
- **Binder** tree: drag to reorder or nest, icons per document type, Trash, Collections (saved searches).
- **Editor:** split view, focus/composition mode, typewriter scrolling, built-in spellcheck, word and character counts, session and document targets.
- **Inspector:** synopsis, metadata, notes, references (images and links), backlinks, document history.
- **Corkboard:** synopsis cards, coloured by label, drag to reorder.
- **Outliner:** sortable table of custom fields.
- **Scrivenings:** edit a whole folder as one continuous document.
- **Snapshots:** "Take snapshot" creates a named git commit for the doc. History shows past versions with a word diff, and any version can be restored.
- **Compile:** Markdown / HTML / DOCX / PDF of chosen folders, plus the **Lore Wiki**, a static Astro site for the team (double-click `index.html`, no server).

**Game-writing document types** (each is a template plus a typed inspector panel plus a view)
| Need | What the app gives |
|---|---|
| Game concept development | Pitch, Pillars, Core Loop, Tone/Mood board (image grid) |
| Narrative design | Story Arc / Beat sheet with an act timeline view; beats link to quests and dialogue |
| Worldbuilding & lore | Location, Faction, Item, Lore Entry, Timeline Event; a codex view and a world timeline |
| Characters | Character sheet (bio, voice and speech notes, arc, portrait). A relationship graph is built from front-matter relations. |
| Dialogue & scripts | Screenplay-style editor with branching nodes, choices, conditions and variables. Graph view (React Flow). **Export to Yarn / Ink / JSON.** Barks / ambient lines. |
| Quests & missions | Quest doc (giver, prerequisites, objectives, steps, fail states, rewards, linked dialogue and locations) with a flow graph |
| Environmental storytelling | Scene/Environment doc with **pinned annotations on images** (numbered pins on concept art or maps, stored in front matter), listing what the player should infer |
| In-game text | String tables (`Strings/*.md`): one entry per `### STRING_ID` with text, context, character limit and localisation notes. Over-limit entries are flagged. Export to CSV/JSON. |
| Narrative documentation | Narrative bible compile, glossary, style guide doc, Lore Wiki |
| Creative development & iteration | Ideas inbox, alternate versions per doc ("Versions" = snapshots), comparing two versions side by side |
| Review & refinement | Status workflow (Idea → Draft → In Review → Approved → Locked); inline comments (sidecar JSON keyed by text anchors, so the Markdown stays clean); a **Lint panel** for broken links, unknown speakers, over-limit strings, unreachable dialogue nodes and missing portraits |

**Dialogue file syntax** (Markdown-native, close to Yarn so the exporters stay simple):
```md
---
type: dialogue
start: intro
characters: [mira, player]
---
## intro
MIRA: You're late. #mood:annoyed
<<set $met_mira = true>>
- "I got lost." -> lost
- "None of your business." -> rude <<if $reputation > 2>>
## lost
...
```
`core/dialogue/` holds parse → AST → `toYarn()`, `toInk()` and `toJSON()`, each with golden-file tests.

**Images:** drag and drop, paste, or file picker. Each image is copied into `assets/` with a slugged, de-duplicated name and gets a relative Markdown link. The app also has an image gallery and mood-board views, portraits on characters, and pins on environment images. Large images trigger a warning, because there is no LFS.

**Git (hidden):**
- First run: a "Connect GitHub" screen. The writer pastes a fine-grained token (with a short guide); device-flow OAuth comes later. She then clones an existing repo or creates a new one.
- Autosave goes to disk after ~1s of idle time. An auto-commit is made every few minutes or on window blur, with readable messages ("Edited Mira, Quest: Lost Lantern").
- **Sync** fetches, then fast-forwards or merges, then pushes. If both sides changed the same file, the app never shows conflict markers. It keeps her version and saves the other as `Title (from teammate, date).md`, flagged in a "Needs attention" list. A status dot shows synced / unsynced / offline.

## Build phases (each one leaves a usable app)
1. **Foundation:** scaffold Electron + Astro + React, preload API, open/create/clone project, binder, TipTap Markdown editor, front-matter inspector, image paste/drop, autosave, git auto-commit plus Sync, `run.sh`/`run.bat`.
2. **Scrivener views:** corkboard, outliner, scrivenings, snapshots/history/restore, search and collections, targets, focus mode, labels and status.
3. **Game types:** templates and typed inspectors for concept, narrative, lore, character, location, quest, environment (image pins), wiki links and backlinks, relationship graph, timeline.
4. **Dialogue:** editor, graph view, Yarn/Ink/JSON exporters with tests; string tables with CSV/JSON export.
5. **Review & ship:** comments, status workflow, lint panel, compile (MD/HTML/DOCX/PDF plus the Lore Wiki), electron-builder configs, GitHub Actions installers for all three OSes.

Durable state lives in `docs/plan.md` + `docs/progress.md`. I'll also write the project `CLAUDE.md` and devblog.

**Who does what** (per your model rubric): Opus does the architecture, `core/` formats, and all UI/UX (it's user-facing, so it needs taste). Clear-spec bulk work (exporters, lint rules, IPC plumbing, electron-builder/CI config) goes to gpt-6-sol via Codex. An Opus reviewer checks each phase.

## Verification
- `npm test`: Vitest over `core/` (project read/write round-trip, front-matter, binder order, dialogue parse plus Yarn/Ink/JSON golden files, string-table limits, lint rules, conflict-copy logic run against a temp git repo with isomorphic-git).
- `./run.sh` launches the app on the Mac. A Playwright-Electron smoke test covers creating a project, writing a doc, pasting an image, taking a snapshot, and checking that the files and commit exist on disk.
- Sync tested against a throwaway GitHub repo (the token is entered by you, not by me): two clones edit the same file, and the result is a conflict copy plus a clean push.
- Exported `.yarn`/`.ink` validated with the official Yarn Spinner and inklecate compilers in CI, if they're available.
- GitHub Actions builds dmg / exe / AppImage, which get a quick launch check on Windows and Linux machines (yours or a VM).

---

# Video tutorials + companion site (started 2026-12-01)

**Goal:** a lynda.com-style course, *GitScribe Essentials*: one full overview video (~12–15
min) and one ~5-minute narrated lesson per feature area (15 lessons), plus a companion
share site (`tutorials/site/`, fal house template, works from `file://`) with every video,
chapters, transcript, takeaways and shortcuts, all cross-linked.

**How:** `tutorials/` (see `tutorials/README.md`). Lesson scripts drive the real Electron
app with Playwright against a seeded demo project (Lanternfall). Narration is ElevenLabs
v4 on fal with word timings so actions land on spoken words. Footage is a clean 2× CDP
screencast; HyperFrames draws all graphics (title card, cursor, click ripples, callouts,
zooms, chapter chips, keycaps, up-next card) and renders the final mp4.

**Lessons:** 00 overview · 01 getting started · 02 binder & doc types · 03 editor ·
04 inspector · 05 corkboard/outliner/Scrivenings · 06 search & collections · 07 snapshots &
history · 08 wiki links · 09 boards · 10 pins & mood boards · 11 dialogue · 12 string
tables · 13 comments/review/problems · 14 compile · 15 git & GitHub sync.

**Steps:** pipeline + pilot → demo project seeder → lesson scripts (parallel authors) →
record/render all → companion site → independent review → fixes.
