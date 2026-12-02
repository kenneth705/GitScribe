# GitScribe UI map for Playwright tutorial scripts

Every claim below comes from reading the source. Line refs are `file:line`; paths are relative to `/Users/kennethloebenberg/MetalMoon/GitScribe/`. The proven e2e selectors are from `tests/e2e/app.e2e.ts`, cited as "e2e:NN".

## 0. Cross-cutting setup and gotchas (read first)

**Launching the app** (e2e:25-40):
- Use `electron.launch({ args: ['.'], env: { GITSCRIBE_USER_DATA, GITSCRIBE_EXPORT_DIR } })`.
- Pre-write `<userData>/gitscribe-config.json` as `{recent:[root], lastProject: root, author:{name,email}}`.
  - The config may also hold `theme: 'dark'|'light'` (`electron/config.ts:8-12`).
  - To start on the Welcome screen, leave out `lastProject`.
- Viewport is 1400x860 in the e2e test. Wait for `.binder .node`.

**Store handle**: `window.__gitscribe` is the zustand store (`App.tsx:17`).
- Useful calls: `getState().select(path,'doc'|'folder')`, `refreshBinder()`, `openBoard(id)`, and `activeEditor.editor` (the TipTap editor).
- After you create files on disk, call `refreshBinder()` (e2e:201).

**`ask()` prompt** (`Prompt.tsx:27-48`):
- Container: `.modal-back > form.modal`.
- Title: `.modal label.label`. Input: `.modal input` (autofocused, text pre-selected).
- Cancel: `.modal button:has-text("Cancel")`.
- OK: `.modal footer .btn.primary`. Its text is `okLabel`, default "OK".
- Enter submits. Esc or a click on the backdrop cancels.
- The e2e test uses `.modal input` + `.modal button:has-text("<okLabel>")`.

**`confirm()`** is a native dialog. Playwright dismisses dialogs automatically, so `confirm()` returns false unless you register `page.once('dialog', d => d.accept())` before the click. The e2e test never exercises a confirm.

**Native file dialogs** cannot be driven by Playwright. These all call `dialog.showOpenDialog` in the main process:
- New project, Download from GitHub, Open a folder
- 🖼 Image, the Details image field, PinBoard "Choose image…" / "Change image"
- Compile when `GITSCRIBE_EXPORT_DIR` is not set

Stub it from the test with `app.evaluate(({dialog}) => { dialog.showOpenDialog = async () => ({canceled:false, filePaths:['/abs/...']}) })`. This should work: `handlers.ts:1` does `import { dialog } from 'electron'` and reads the property at call time. I have not tried it.

**Toasts**: `.toasts .toast` with `.success`, `.error` or `.info` (`App.tsx:100-110`). They stay 4.5 s, or 8 s for errors (`store.ts:267`).

**Autosave**: 800 ms debounce (`store.ts schedule()`). The e2e test waits 1000–1500 ms before reading files. A title rename happens on blur of `.doc-title`.

**Focusing TipTap**: focus lands on the next animation frame. Before typing, wait for `document.activeElement` to have class `ProseMirror` (helper `focusEditorEnd`, e2e:13-16). `Meta+End` does not go to the end of the document on mac.

**Text locators**: `:has-text` is a case-insensitive substring match.
- `.binder .node` also matches rows in Boards nav and Collections, which live inside `.binder`. Prefer `.binder-tree .node:has(.name:text-is("X"))` (e2e:491 uses `.binder .node:has(.name:text-is("Characters"))`).
- `.segmented` is reused in the TopBar, History preview, Mood board and Dialogue. Scope it, e.g. `.topbar .segmented`.
- `.toolbar.dialogue-bar` is used by both DialogueView and StringTableView.

**Popups (`.menu`)**: Esc or a mousedown outside closes them. The outside-click listener is attached after `setTimeout 0` (`NewMenu.tsx:16-21`).

**No custom app menu**: `setApplicationMenu` is never called, so Electron's default menu applies. Its accelerators include ⌘R reload, ⌥⌘I DevTools, zoom, etc.

## 1. Welcome screen (`src/app/Welcome.tsx`)

How to reach it:
- Launch with no `lastProject`, or
- click ⌂ `.topbar .icon-btn[title="Close project"]` (`TopBar.tsx:41`). This also clears `lastProject` (`handlers.ts:136`).

What the user sees: `.welcome > .welcome-card`, with `h1` "GitScribe" and a tagline (`:32-36`).

Home mode has three `.big-action` buttons (`:39-61`):
- `.big-action:has-text("New project")`
- `.big-action:has-text("Download from GitHub")`
- `.big-action:has-text("Open a folder")` opens a native dialog straight away. It is disabled while busy.

**New project form** (`:64-86`):
- Name input `#pname` (placeholder "e.g. Lanternfall").
- `button:has-text("Back")` (`.btn.ghost`).
- `.btn.primary:has-text("Choose folder & create")`, disabled until a name is entered. It opens a native dialog (button label "Create here", `handlers.ts:100-117`).
- It errors if the folder already exists. The new project gets 11 top folders plus `Manuscript/Start here` (`core/project.ts:63-86`).

**Download from GitHub form** (`:88-117`):
- URL input `#purl`.
- `.btn.primary`, labelled "Choose folder & download" (or "Downloading…" while busy). It stays disabled until the URL matches `^https://`.
- With no token saved, a hint link `.welcome .hint a:has-text("Settings")` opens Settings.
- Native dialog button: "Download here". An empty repo is turned into a project (`handlers.ts:118-133`).

**Recent list** (`:121-149`):
- Header `.welcome-recent .label` "Recent projects".
- Settings gear: `.welcome-recent .icon-btn[title="Settings"]`.
- Rows: `.recent-item`. Each shows the folder name plus the full path in `.p`. Clicking opens the project.
- Remove: `.recent-item .x[title="Remove from list"]` (uses stopPropagation).
- Empty list shows "Nothing yet…". The list keeps at most 10 entries (`config.ts:37`).

## 2. Workspace layout (`App.tsx:78-98`, `TopBar.tsx`, `StatusBar.tsx`)

**Grid**: `.shell > .topbar`, then `.workspace`, then `.statusbar`.
- `.workspace` has class `focus` in focus mode, or `no-inspector` when no doc is selected or the inspector is closed.
- Columns: 260px binder, 1fr main, 300px inspector (`app.css:282-292`).
- The main area shows `<Board>` if a board is open; otherwise FolderView if a folder is selected and the view is not editor; otherwise EditorPane.
- The Inspector renders only when a doc is selected, the inspector is open, and focus mode is off.

**TopBar** (`TopBar.tsx`), all under `.topbar` (class `mac` on macOS):

| Control | Selector | Notes |
|---|---|---|
| Close project | `.icon-btn[title="Close project"]` ⌂ | `:41` |
| Project name | `.project-name` | |
| View switch | `.topbar .segmented button:has-text("Editor"\|"Corkboard"\|"Outliner"\|"Scrivenings")` | `:46-64`. Active one has `.on`. Editor is disabled when a folder is selected; the other three are disabled unless a folder is selected. Scrivenings title: "Edit every document in this folder as one continuous page". |
| Focus | `.icon-btn[title="Focus mode (⇧⌘F)"]` ◎ | `.on` when active (`:66`) |
| Inspector | `.icon-btn[title="Inspector (⌥⌘I)"]` ▤ | `.on` when open (`:69`) |
| Theme | `.icon-btn[title="Light theme"]` (shown in dark, ☀︎) or `[title="Dark theme"]` (shown in light, ☾) | `:72`. Sets `html[data-theme]` and persists to config. |
| Compile | `.topbar button:has-text("Compile")` "📦 Compile" | title "Compile to PDF, Word, a Lore Wiki, game data…" (`:75`) |
| Settings | `.topbar .icon-btn[title="Settings"]` ⚙︎ | `:79` |
| Sync | `.topbar .sync-btn` containing `.dot.<state>` | see §15 (`:82-90`) |

**Binder**: `aside.binder`. See §3.

**Editor**: `main.main`. See §4.

**Inspector**: `aside.inspector`. See §5.

**StatusBar** (`StatusBar.tsx`, `.statusbar`):
- Word/character count: "N words · M characters".
- Session button `.statusbar .session`, title "Words written this session. Click to set a session goal."
  - Shows "Session: N words", or "Session: N / goal" with a `.target-badge .bar`.
  - Clicking calls `ask("Session goal in words (leave empty for none)", placeholder "e.g. 500")`. The goal is saved to `gitscribe.json` `targets.session` (`:19-43`).
  - e2e:189 checks `.statusbar .session` innerText matches `/Session: [1-9]/`.
- Save state: "Saving…", "Unsaved" or "Saved".
- Remote: short repo name, or "Not connected to GitHub". Its title is the project root.

## 3. Binder (`src/app/Binder.tsx`, `NewMenu.tsx`)

**Header** `.binder-head`: title "Binder", plus the `+ New` button `.binder-head .btn.primary` (e2e:82). It opens the New menu just below the cursor.

**Search box** (`:246-260`):
- `#project-search` (`.binder-search`), placeholder "Search project…  ⌘K".
- Esc clears it and blurs.
- Clear button: `.binder-search-wrap .clear[title="Clear search"]`.
- When the query is non-empty, `.search-results` replaces both Boards nav and the tree (§7).

**Boards nav** `.boards-nav` (`:329-360`):
- Toggle: `.boards-nav .collections-head`, persisted in localStorage key `gitscribe.boardsOpen`.
- Items: `.boards-nav .node:has-text("<Board name>")`. See §9.

**Tree** `.binder-tree`. Each row is `.node`; the selected row has `.sel`. A row contains:
- `.twisty` (▶ on folders; `.open` when expanded)
- `.ico` (📁 or 📂 for folders, otherwise the type icon)
- `.name` (its title attribute is the synopsis or title)
- optional `.attn` ⚠︎ for a teammate conflict copy
- optional `.lbl` colour dot

Children render as sibling rows inside a wrapper `div`, indented `paddingLeft: 4 + depth*14`.

Behaviour:
- **Select**: click a row. Folders select on click and **do not expand** (CLAUDE.md gotcha). Selecting a folder switches the view to Corkboard, or keeps the current folder view (`store.ts:150`).
- **Expand**: click `.twisty`, e.g. `.binder-tree .node:has(.name:text-is("World")) .twisty` (`:192-206`). Expansion state is saved in localStorage `gitscribe.expanded`. Selecting a doc auto-expands its ancestors (`:46-60`).
- **Rename**: double-click a row, or context menu → Rename. An input `.binder input.rename` appears; Enter commits, Esc cancels, blur commits (`:208-220`, e2e:491-494).

**New menu** (`NewDocMenu`, `NewMenu.tsx:35-57`) is a `.menu.cols` with group headers `.menu .group`. Items are `<button><span>icon</span>Name</button>`, so match with `.menu button:has-text("Character")` (e2e:83). For ambiguous names use a regex, e.g. `hasText: /Story Beat$/`.

| Group | Types (icon Name) |
|---|---|
| Writing | 📄 Text, 🎬 Scene, 💡 Note / Idea |
| Concept | 🚀 Game Pitch, 🏛️ Design Pillars, 🖼️ Mood Board |
| Narrative | 📈 Story Arc, 🥁 Story Beat |
| Characters | 🧑 Character |
| World | 🗺️ Location, ⚔️ Faction, 🗝️ Item / Artifact, 📜 Lore Entry, ⏳ Timeline Event, 🏚️ Environmental Story |
| Dialogue | 💬 Dialogue, 📢 Barks |
| Quests | 🧭 Quest |
| Text | 🔤 String Table, 📘 Codex Entry |
| Docs | 📚 Narrative Doc, ✒️ Style Guide, 🔎 Glossary |
| Organise | 📁 Folder |

Types are defined in `core/doctypes.ts:19-140`.

What a new doc does:
- It goes into the selected folder, or the selected doc's parent. If nothing is selected, it goes to the type's default folder (e.g. Location → `World/Locations`).
- It is titled "New <Type>". The `.doc-title` is focused and selected after 50 ms (`Binder.tsx:71-87`).
- Wait for it with `waitForFunction(() => document.querySelector('.doc-title').value === 'New Character')` (e2e:84).
- Type over the title, then press Enter. The file is renamed on blur, e.g. to `characters/mira-vale.md` (e2e:85-88).

**New folder** (New menu → Folder, or context menu): creates "New Folder" in the target folder, selects it, and opens inline rename straight away (`:89-100`).

**Context menu**: right-click a row (`{button:'right'}`) to get a `.menu` (`:289-324`):
- `➕ New document here…` opens the New menu for that folder.
- `📁 New folder`.
- `◫ Open in split`, docs only (`:301-313`). You must already have a *different* doc open, otherwise you get a toast: "Open a document first…" or "That document is already open…".
- `✏️ Rename`.
- `🔍 Show in file manager`. This is native; avoid it in videos.
- `🗑️ Move to trash`. It triggers **confirm** "Move “X” to the trash?\n\nIt stays in the project history…" (`:102-110`). Files go to `.gitscribe/trash/`.

Right-clicking empty tree space gives only the first two items. Selector pattern: `.menu button:has-text("Open in split")` (e2e:165).

**Drag to reorder or nest** uses **HTML5 DnD** (`draggable`, plus `onDragStart/Over/Drop` and `dataTransfer.setData('text/plain', path)`, `:159-184`). Where the drop lands depends on the pointer's Y position within the target row:
- Doc rows: top half = `before`, bottom half = `after`.
- Folder rows: y < 25% = `before`; y > 75% and collapsed = `after`; otherwise `into`.

Visual classes while dragging: `.node.drop-before`, `.drop-after`, `.drop-into` (`app.css:390-406`). Dropping onto itself or a descendant is ignored. A drop `into` auto-expands the folder.

Playwright `dragTo` should work: Chromium HTML5 DnD is driven by mouse events, and the same mechanism is proven on the Review board (e2e:433). Use `targetPosition`:
- `{x:30, y:3}` → before
- `{x:30, y:h-3}` → after
- the default centre → into (folder) or after (doc, since 0.5 is not < 0.5)

The move goes through `store.relocate()`; afterwards wait for the row in its new place.

**Collections** `.collections` sit below the tree when any exist (`Search.tsx:77-108`):
- Header `.collections .collections-head` toggles the list.
- Items: `.collections .node:has-text("All characters")` (e2e:134). Clicking one sets the search query; `.sel` marks the active one.
- Remove: `.collections .icon-btn.mini[title="Remove collection"]` → **confirm** "Remove the collection “X”? (No documents are deleted.)".

**⌘K** focuses and selects `#project-search` from anywhere (`App.tsx:38-42`).

## 4. Editor (`src/app/Editor.tsx`, `useMarkdownEditor.ts`)

**Empty state**: `.main .empty h3` "Nothing open" (`:19-31`).

**Structure**: `main.main` (`.focus` in focus mode) contains:
- `.toolbar`
- `.editor-row` (`.split` when a split is open)
- `.editor-scroll` (the DropZone; `.dragging` during a file drag)
- `.page` containing the locked banner, title, type line, pins/mood panel and `.ProseMirror`

The main editor body is `.editor-row .ProseMirror` (e2e:174). Plain `.ProseMirror` is ambiguous when a split is open.

**Title**: `.doc-title`, placeholder "Untitled" (`:173-197`). Enter moves focus to the body; blur renames the file (`renameSelected`). Fill it with `page.fill('.doc-title', ...)` (e2e:85).

**Type line** `.page .doc-type`: "icon Type · Status", then the target badge, then for Mood Boards the Grid/Text segmented control (`:122-137`).

**Target badge** `.page .target-badge` (`:159-171`):
- Shown only when Details → Word target > 0.
- Title "N of M words", text "N/M", with a fill bar `.bar > span` (`.done` at ≥100%).
- e2e:186 waits for `.page .target-badge`.

**Toolbar** (`:200-256`). Each button is `.toolbar .icon-btn[title="..."]`; active formatting adds `.on`. All use `onMouseDown preventDefault`, so the selection is kept.

| Title attr | Label | Action |
|---|---|---|
| `Paragraph` | ¶ | |
| `Heading 1`, `Heading 2`, `Heading 3` | H1, H2, H3 | |
| `Bold (⌘B)`, `Italic (⌘I)`, `Underline (⌘U)`, `Strikethrough` | B, I, U, S | |
| `Bulleted list`, `Numbered list`, `Quote`, `Code block`, `Divider` | •, 1., ❝, </>, — | |
| `Link` | 🔗 | `ask("Link address (leave empty to remove the link)", default "https://")` |
| `Add image (or paste / drag one in)` | 🖼 Image | native file dialog |
| `Undo`, `Redo` | ↶, ↷ | |
| `Comment on the selected text (⌥⌘M)` | 💬 | e2e:400 uses `[title^="Comment on the selected text"]` |
| Split button (right end) | "◫ Split" or "◫ Close split" | locate with `.toolbar button:has-text("Split")`. With no split open it only shows a toast telling you to right-click a doc → Open in split. Titles: "Close the split", or "Split: right-click any document in the binder and choose “Open in split”". |

The toolbar acts on whichever editor last had focus (main, split or a Scrivenings section): `activeEditor` is set on focus (`useMarkdownEditor.ts:93-95`).

**Markdown shortcuts**: these come from TipTap StarterKit v3 defaults, not repo code (`useMarkdownEditor.ts:63`). Links autolink, and `openOnClick` is false.
- Input rules: `# ` through `###### ` for headings, `- `/`* `/`+ ` bullets, `1. ` numbered list, `> ` quote, ```` ``` ```` code block, `---` divider, `**b**`, `*i*`/`_i_`, `~~s~~`, `` `code` ``.
- Keys: ⌘B/I/U, ⇧⌘S strike, ⌘E inline code, ⌥⌘0 paragraph, ⌥⌘1–6 headings, ⇧⌘7 and ⇧⌘8 lists, ⇧⌘B quote, ⌥⌘C code block, ⇧Enter line break, ⌘Z / ⇧⌘Z / ⌘Y.

**Images** (`useMarkdownEditor.ts:15-36, 72-86`; DropZone `Editor.tsx:65-91`):
- Accepted types: png, jpg, gif, webp, svg, avif, bmp.
- **Paste**: dispatch a synthetic `ClipboardEvent('paste', {clipboardData: DataTransfer})` on `.ProseMirror` (e2e:64-71). Then wait for `.ProseMirror img`. The file lands in `assets/<slug>.png` with a relative link.
- **Drop**: playwright cannot drag OS files. Dispatch a synthetic `DragEvent('drop', {dataTransfer, clientX, clientY})`:
  - on `.ProseMirror`, the image goes in at those coordinates;
  - on `.editor-scroll` outside ProseMirror, it is appended at the end.
- **Pick**: the 🖼 button opens a native dialog; stub it.
- Images over the size threshold trigger an info toast about large files.

**Locked docs**: `.locked-banner` reads "🔒 This document is Locked…" and has `.locked-banner button:has-text("Unlock")`, which sets the status to Approved (`:148-157`). The editor becomes `contenteditable="false"` (e2e:419-427).

**Focus mode**: ⇧⌘F or ◎ (§16).
- Hides Binder, Inspector, Toolbar and the split pane. Gives `.workspace.focus` and `main.main.focus`; the TopBar stays visible.
- Esc exits (`App.tsx:46-50`).

**Theme toggle**: see §2.

**Split pane** (`SplitPane.tsx`):
- Open via the context menu "Open in split" (e2e:163-166).
- `.split-pane` contains `.split-head` (icon and **title**), then `[title="Open this document in the main editor"]` ⤢, then `[title="Close split"]` ✕ (e2e:180).
- The body is `.split-pane .page.compact .ProseMirror` and is fully editable, saving with an 800 ms debounce and on blur.
- Selecting the split doc in the binder closes the split (`store.ts:174`). The split also closes when you select a folder or board.

## 5. Inspector (`src/app/Inspector.tsx`)

**Tabs** `.inspector-tabs button`, in this order: "Details", "Links", "Comments" (with `.badge` showing the open count), "Notes", "History". The active tab has `.on`. Example: `.inspector-tabs button:has-text("History")` (e2e:99).

The tab is stored in `store.inspectorTab` ('info'|'links'|'comments'|'notes'|'history'). Body: `.inspector-body`.

**Details** (`:58-142`). Generic recipe for any field: `.inspector div:has(> label.label:text-is("Faction")) input`.

Fixed fields:

| Field | Selector | Notes |
|---|---|---|
| Synopsis | `.inspector textarea` (first one; e2e:89) | placeholder "A short summary. Shown on the corkboard." |
| Status | `.inspector select >> nth=0` (e2e:421) | options "—" plus the statuses Idea, Draft, In Review, Revised, Approved, Locked |
| Label | `select >> nth=1` | — Main story, Side content, World, Placeholder, Cut |
| Type | `select >> nth=2` | every doc type |
| Word target | `.inspector input[type=number]` (first; e2e:185) | placeholder "None" |
| Words | — | read-only count |
| Tags | `.chips` → `.chips input` | Enter or "," adds; Backspace on empty removes the last; ✕ `.chip button[title="Remove"]` removes one |

Type fields by kind (`:146-214`):
- `text`: `input.field` with the hint as placeholder.
- `longtext`: textarea.
- `number`: `input[type=number]`.
- `list`: Chips (e.g. Relationships "Name: relationship", Rewards, Platforms).
- `links`: Chips with `list="doc-titles"` datalist suggestions (e.g. Prerequisites, Characters, Allies). The native datalist popup is hard to drive, so type the full title and press Enter.
- `link`: `input.field[list=doc-titles]`, placeholder "Document title" (e.g. Faction, Quest giver, POV character, Location, Region, Leader).
- `image`: `.img-field[title="Click to choose an image"]` shows "＋ Add image" or a thumbnail. Clicking opens a native dialog. A "Remove" `.btn.ghost` appears below when set. Image fields: Character Portrait, Location "Key art / map", Item Image, Environmental Story "Concept / screenshot".

The full field list per type is in `core/doctypes.ts:19-140`. Highlights:
- character: role, faction, speaker_id, relationships
- quest: giver, quest_type, prerequisites, locations, dialogue, rewards
- event: date, sort, involved
- beat: act, order, quests, dialogue
- dialogue: start, characters, location, quest
- strings: "Default char limit"

**Notes** (`:250-265`): a single `.inspector textarea` labelled "Document notes", placeholder "Private notes, research, reminders…". Saved to front matter `notes`.

**History** (`:276-350`):
- Snapshot name: `.inspector input.field` (placeholder "Name, e.g. “Before rewrite”"). Enter or `.inspector button:has-text("Save")` saves (e2e:100-101).
- Saving commits "Snapshot: <name> — <title>" and toasts "Snapshot saved…".
- Version list: `.history-item` (`.snap` marks snapshots, prefixed 📸). Each shows the message and `.when` ("just now · Author").
- Clicking an item opens VersionPreview (`:366-412`):
  - Segmented `button:has-text("Changes since")` / `button:has-text("Old text")`.
  - Diff box `.field.diff` with `ins` (added since) and `del` (removed). e2e:196 waits for `.diff ins:has-text("hums")`.
  - `button:has-text("Restore this version")` is disabled when identical. It asks **confirm** "Replace the current text with this version?…", then auto-snapshots "Before restoring an older version" and toasts "Older version restored.".
  - `button:has-text("Close")`.
- The empty state appears before the first commit.

**Links** (`:414-451`):
- Hint about `[[`. Sections "Linked from (n)" and "Links to (n)".
- Rows `.link-row` with `.t` (title) and `.why` ("mentioned in text", "relationship: mentor", a field name). Clicking selects that doc.
- Broken rows `.link-row.broken` show ＋ and "missing: click to create", leading to **confirm** + creation in Ideas (§8).
- e2e:225 uses `.link-row:has-text("Mira Vale"):has-text("mentioned in text")`.

**Comments**: see §13.

## 6. Folder views (`src/app/FolderView.tsx`, `Scrivenings.tsx`)

Select a folder in the binder (auto-switches to Corkboard), then use `.topbar .segmented button:has-text("Corkboard"|"Outliner"|"Scrivenings")` (e2e:112, 149). Header: `.doc-head .crumbs` showing "Parent › **Folder** · N item(s)".

**Corkboard** `.board .cards .card` (`:35-108`):
- A card contains: `.stripe` (label colour), `h4` (icon + title), `p` (synopsis, or "No synopsis yet"), `.foot` (type and status). Its title attr is "Open document" or "Open folder".
- Clicking selects. e2e:110 uses `.card:has-text("Mira Vale"):has-text("A scout who maps")`.
- Drag to reorder uses **HTML5 DnD** (`.card.dragging`, `.card.drop-target`). Dropping onto a card moves the dragged item **before** that card in the same folder. `dragTo` should work (same mechanism as Review).
- Empty state: "This folder is empty".

**Outliner** `table.outline-table` (`:112-169`):
- Columns Title, Synopsis, Type, Status, Label.
- Clicking `th` cycles sorting on Title, Type, Status or Label: ▲ ascending, ▼ descending, then off. While sorted, the list is flat and does not recurse into subfolders.
- Rows `tbody tr` are indented by depth; clicking selects. Synopsis cells are `td.syn`.

**Scrivenings** (`Scrivenings.tsx`):
- The shared Toolbar sits on top, then `.editor-scroll .scriv`.
- Subfolders appear as headings `.scriv-folder` "📁 Name".
- Each doc is `section.scriv-section` with `.scriv-divider` (icon, `button[title="Open on its own"]` showing the title, and 🔒 if locked), followed by its own `.ProseMirror` (placeholder "Empty. Click to write…").
- e2e:150-157 waits for `.scriv-divider:has-text("Old Tobin")`, then `.scriv-section >> nth=1 >> .ProseMirror`.
- Each section saves on its own (800 ms or blur).
- Comments do not work here; comment marks are main-doc only (`comments.ts:130-132`).

## 7. Search (`Search.tsx`, `core/search.ts`)

- ⌘K (Ctrl+K) focuses `#project-search`. Typing replaces the tree with `.search-results` (e2e:126-130).
- Meta line `.search-meta`: "Searching…" or "N result(s)" (e2e:130 `.search-meta:has-text("1 result")`).
- Hits `button.hit` (`.sel` if open), containing `.hit-title` (icon + highlighted title), `.hit-snip` (with `mark` highlights) and `.hit-path`. Clicking opens the doc.
- No results shows a hint listing example filters.

**Query syntax** (`core/search.ts:12-23, 34-44, 62-106`):
- Filter keys are `type:`, `status:`, `tag:`, `label:` and `in:`. Values can be quoted: `status:"In Review"`.
- Filters are case-insensitive. Repeating a key ORs its values; different keys AND together.
- `type` takes the type id (`character`, `quest`, `event`…). `in:` is a path prefix (`in:Characters`, `in:World/Factions`).
- Free words are AND-combined, with prefix matching and fuzzy 0.15. Boosts: title ×4, synopsis ×2, tags ×2. Searched fields include notes.
- A filters-only query lists every match sorted by title. Results are capped at 200.

**Saving a collection**: `.link-btn:has-text("Save as collection")` "☆ Save as collection" (hidden if this query is already saved). It calls `ask("Name this collection", okLabel "Save")`, so use `.modal input` then `.modal button:has-text("Save")` (e2e:131-133). The collection is stored in `gitscribe.json` `collections`.

**Where collections show**: `.collections` under the binder tree (§3). Clicking one re-runs its query. Clear with ✕ `.binder-search-wrap .clear` or Esc in the box.

## 8. Wiki links (`wikiLinks.ts`, `WikiSuggest.tsx`)

- Syntax: `[[Title]]` or `[[Title|label]]`. Stored as plain text.
- Matching is case-insensitive on title, id or speaker_id. TipTap escapes `[[` on save and `paths.ts` un-escapes it.

**Autocomplete**:
- Typing `[[` opens `.menu.wiki-suggest` at the caret. Header `.group` "Link to…".
- Up to 8 `button`s (`.active` = highlighted). Prefix matches rank first. Teammate copies are excluded.
- ArrowUp/ArrowDown move the highlight; Enter or Tab picks; Esc closes. Clicking picks too.
- Picking inserts `Title]]`, or just the title if `]]` already follows (`wikiLinks.ts:66-76, 116-135`).
- No match shows "No match. Finish with ]] to link to a new doc.".
- Type slowly (e2e:214 `delay:30`), then wait for `.wiki-suggest button:has-text("Old Tobin")`.

**Styling**:
- Existing target: `.ProseMirror .wikilink` (accent pill). Title attr "X: ⌘/Ctrl-click to open".
- Missing target: `.wikilink.broken` (red, dotted underline). Title attr "No document called “X” yet. ⌘/Ctrl-click to create it."
- Both carry `data-target`. Colours update when docs change (`app.css:1318-1330`).

**⌘-click** (`page.click('.ProseMirror .wikilink:has-text("Old Tobin")', {modifiers:['Meta']})`, e2e:222):
- An existing target opens that doc.
- A broken one triggers **confirm** "There's no document called “X” yet.\n\nCreate it in the Ideas folder?". Accepting creates a `note` in Ideas and opens it (`:51-64`).
- A plain click does nothing special. This works in the main editor, the split and Scrivenings.

## 9. Boards (`src/app/Boards.tsx`)

**Opening a board**: binder `.boards-nav .node:has-text("<name>")` (e2e:235). This calls `openBoard`, which clears selected/doc/split, so the Inspector is hidden. Each node's title attr is its hint. Header: `.doc-head .crumbs` showing "icon Name · hint". "Reading the project…" shows while loading.

Board order and names (`:15-23`): ✅ Review, 🩺 Problems, 🕸️ Relationships, 🧭 Quest flow, 🥁 Story beats, ⏳ World timeline, 📘 Codex.

**Shared graph controls** (Relationships, Quest flow; React Flow):
- Container `.graph`. Nodes `.react-flow__node` wrapping `.gnode.t-<type>` (`.gt` title, `.gs` type name, image or `.gico`).
- Edges `.react-flow__edge` (class `ge-relationship`, `ge-field` or `ge-text`; text edges are animated). Labels `.react-flow__edge-text`.
- Double-click a node (`page.dblclick('.gnode:has-text("X")')`) to open the doc.
- Nodes can be dragged with the mouse (uncontrolled `defaultNodes`; positions are not saved). Wheel zooms; dragging the background pans.
- Controls: `.react-flow__controls-zoomin`, `-zoomout`, `-fitview` (no lock button) (`:177-217`).

**Relationships** (`:221-282`):
- Bar `.board-bar` with type checkboxes `label.check:has-text("Character") input`. Types: Character, Faction, Location, Item / Artifact, Lore Entry, Timeline Event, Quest; the first three are on by default.
- `label.check:has-text("Mentions in text") input` adds `[[link]]` edges.
- Uses a force layout. Edge labels come from the relationship label ("mentor") or the lower-cased field name ("faction").
- Empty state: `button:has-text("+ New character")`.
- e2e:236-239 waits for `.gnode:has-text("Tide Wardens")` and `.react-flow__edge-text:has-text("mentor")`.

**Quest flow** (`:284-318`):
- Layered layout, left to right. Edges are Prerequisites, pointing from the prerequisite to the quest it unlocks.
- `.board-bar button:has-text("+ New quest")`.
- e2e:250 compares `.react-flow__node:has(.gnode:has-text("X"))` x-positions.

**World timeline** (`:322-364`):
- `.board-bar.flat` with a hint about "Sort key" and `button:has-text("+ New event")`. The new event gets sort = last + 10.
- List `ol.timeline li`, each with `.when` (date or "no date") and `.what` (`h4`, `p`, `.mini-chips` for Involved). Clicking opens the event.
- Sorted by `sort`, then by date (numeric).

**Story beats** (`:366-416`):
- `button:has-text("+ New beat")`.
- `.acts .act` columns with `h3` (act name; beats without an act go in "No act", placed last).
- `.card` contains `h4 .num` (order) and the title, `p`, and `.mini-chips` (quests and dialogue). Clicking opens.

**Codex** (`:420-471`):
- Filter `input[placeholder="Filter the codex…"]`.
- Sections `section.codex-group` with `h3` (icon, group name, count) for Locations, Factions, Characters, Items & artifacts, Lore, Environmental stories, In-game codex entries.
- Cards `.card.codex-card` (img or `.ph`, `h4`, `p`). Clicking opens.

**Review**: see §13.

**Problems**: see §13.

## 10. DocExtras (`src/app/DocExtras.tsx`)

**PinBoard** (`:22-127`): shown above the text for `environment` docs always, and for `location` docs only once `image` is set (`Editor.tsx:116`).

- **No image yet**: `.pin-empty` "📍 Pin clues on an image" with a `span.btn` "Choose image…". Clicking opens a native dialog. Alternatively set front matter `image:` directly (e2e:283).
- **With an image**: `.pinboard` contains:
  - `.pinboard-head`: "📍 N pins", a hint, `button:has-text("Change image")` (native), and `button:has-text("Hide")`/`"Show"`.
  - `.pin-image` wrapping an `img` (draggable=false).
- **Add a pin**: click anywhere on `.pin-image` (`page.mouse.click(box.x+w*0.3, box.y+h*0.4)`). This calls `ask("What's at pin N?", placeholder "e.g. Overturned cot…", okLabel "Add pin")`. Use `.modal input` then `.modal button:has-text("Add pin")` (e2e:288-292).
  - Coordinates are stored as percentages rounded to 0.1 in front matter `pins: [{x,y,note}]`.
- **Pins**: `button.pin` numbered 1..N (`.pin.on` = active), title = note.
- **Dragging pins** uses **pointer events** with `setPointerCapture`, not HTML5 DnD. The move handler requires `e.buttons & 1`. Use `page.mouse.move(pinCenter)`, `mouse.down()`, `mouse.move(x, y, {steps:10})`, `mouse.up()`; the position is saved on pointerup. `dragTo` (mouse-based) will probably work too but is untested; manual mouse steps are safer.
  - A click without movement toggles the active state.
- **Notes list** `ol.pin-list li` (`.on` = active; hovering sets it active):
  - `.n` number
  - `input.field` (placeholder "Describe this clue…"), editable
  - `.icon-btn[title="Remove pin"]` ✕, with no confirm

**MoodGrid** (`:131-177`): for `moodboard` docs. Type-line segmented control: `.page .doc-type .segmented button:has-text("Grid")` / `"Text"`. Grid is the default; in Grid mode the TipTap editor is hidden with display:none.

- `.mood` contains `.mood-grid figure` (`img`, plus `figcaption` = alt text) (e2e:304-305).
- Empty state: `.mood .pin-empty` "🖼️ Empty mood board". Clicking switches to Text.
- **Lightbox**: clicking a figure shows `.modal-back img.lightbox`; clicking the backdrop closes it.
- **Dropping images** on `.mood` uses HTML5 file drop. Only files with an `image/` type are accepted. Each is imported to `assets/` and appended as `![name](link)`.
  - Playwright cannot drag OS files; dispatch a synthetic `drop` `DragEvent` with a `DataTransfer` holding a `File`.
  - **Possible double-insert bug (not verified)**: MoodGrid's onDrop never calls `stopPropagation`. The event bubbles to the parent DropZone (`Editor.tsx:79-85`), which also inserts the files because the target is not inside `.ProseMirror`. Check for duplicate images before filming, or add images in Text mode (paste) instead.

## 11. Dialogue docs (`dialogue/DialogueView.tsx`, `ScriptEditor.tsx`)

- Dialogue docs bypass TipTap. The main area shows an optional locked banner, then `.special-head` (`.doc-title` and `.doc-type`), then `.dialogue`.
- There is no rich-text toolbar. The Inspector still shows (Details fields: Start node, Characters, Location, Quest).

**Bar** `.dialogue .toolbar.dialogue-bar`:
- Mode buttons `.dialogue-bar .segmented button`: "✍︎ Script", "🕸 Graph", "▶ Play test". e2e:331/339 use `:has-text("Graph")` and `:has-text("Play test")`.
- `.hint` "N nodes · M speakers".
- Problems pill `.problems.ok` ("✓ No problems"), `.problems.warn` ("⚠︎ N warnings") or `.problems.bad` ("⛔ N problems").
- `button:has-text("Export")` "Export ▾".

**Script mode**:
- **Editor**: `.script-editor` (CodeMirror 6).
  - Type into `.cm-content` after clicking it (e2e:318-320). Editing is ordinary key presses; ⌘Z undoes (e2e:326).
  - Has line numbers, a lint gutter (`.cm-lint-marker`) and inline diagnostics.
  - Autocomplete `.cm-tooltip-autocomplete` offers: speakers at line start, node names after `->` or `<<jump `, commands after `<<` (set, if, elseif, else, endif, jump, wait), variables after `$`. It activates on typing.
  - Tab indents (4 spaces).
  - Read-only when the status is Locked.
- **Side panel** `aside.dialogue-side`:
  - "Problems": `button.diag.error` or `.diag.warning`, each with `.ln` (line number) and the message. Clicking jumps to that line. e2e:322 waits for `.diag.error:has-text("no node called “nowhere”")`.
  - "Nodes": `button.diag.node-link` (`.start` shows ▶, others #). Clicking jumps to the node.
  - Cheat sheet: `details.cheatsheet[open]`, summary "How to write dialogue", with a `pre` of the syntax (`:153-171`).
- Extra warning: when the project has characters, any speaker that isn't a character's name, first name or Speaker ID gets a warning. PLAYER, NARRATOR and YOU are exempt.

**Graph mode** (`:206-259`):
- `.graph` containing `.dnode` (`.start`, `.dead` = unreachable/faded), `.dn-title`, and up to 3 `.dn-line` rows.
- Edges: `.de-choice` (labelled with the choice text; 🔒 if conditional) or `.de-jump`.
- `.graph-hint` reads "Double-click a node to edit it · 🔒 = has a condition · faded = unreachable".
- Double-clicking a `.dnode` switches to Script mode at that line.
- e2e:332-334: 4 `.dnode` and `.react-flow__edge-text:has-text("I got lost.")`.

**Play test** (`:267-393`):
- Log `.play-log`:
  - `.pl-line` (`.narr` = no speaker) with `.who` and `.tags`
  - `.pl-pick` "→ choice"
  - `.pl-cmd` `<<cmd>>`
  - `.pl-end`
- Choices `.pl-choices button.btn`. Locked ones are `:disabled`, show "🔒 text (cond)" and have title "Condition: …".
- Side `.play-side`:
  - `button:has-text("Restart")` "↺ Restart"
  - "Start at" `.play-side select`
  - "Starting variables" `.var-row` (`code $var`, `input.field`, `.now`). Blurring an input restarts.
  - `label.check:has-text("Show locked choices") input`
  - `.hint` "Visited: a → b".
- e2e:340-349: fill `.var-row:has-text("reputation") input` with "3", then click `.play-side button:has-text("Restart")`.
- Play test remounts whenever the body changes (`key={doc.body}`).

**Export** (`:67-82, 108-115`):
- "Export ▾" opens a `.menu` with group "Export for your engine" and buttons "🧶 Yarn Spinner (.yarn)", "🖋️ Ink (.ink)", "{ } JSON (.json)". Use `.menu button:has-text("Yarn"|"Ink"|"JSON")` (e2e:354-356).
- If the script has errors you get **confirm** "This dialogue has N problem(s)… Export anyway?".
- Writes `<slug>.<ext>` and toasts "Exported <Label>: <path>". With `GITSCRIBE_EXPORT_DIR` set it writes there with no dialog (`handlers.ts:219-234`).

Test fixture for demos: `tests/fixtures/meeting-mira.md`. It has 4 nodes (intro, lost, rude, vault), the variables `$met_mira` and `$reputation`, and a locked choice.

## 12. String table (`src/app/StringTableView.tsx`)

The main area shows `.special-head`, then `.strings`.

**Bar** `.strings .dialogue-bar`:
- Filter `input[placeholder="Filter strings…"]` (matches ID, text or any field).
- `.hint` "N strings · default limit L".
- `.problems.ok|warn|bad`.
- `button:has-text("Add string")` "+ Add string" (disabled when Locked).
- `button:has-text("Export")` "Export ▾".

**Grid** `fieldset.strings-scroll.lock-wrap` (disabled when Locked) contains a `table` with columns ID | Text | Context | Length | Notes | ✕. Rows are `.strings tbody tr` (`tr.bad` on error; the title attr lists the issue messages). Cells:
- ID: `input.cell.mono` (`.err` on an ID problem). Spaces turn into `_`.
- Text: `textarea.cell.text`, placeholder "Text the player sees…" (e2e:369 `tr >> textarea.text`).
- Context: textarea, placeholder "Where it appears".
- Length: `.len` (`.len.over` when over the limit) showing count `/` and `input.cell.lim[title="Character limit"]` (digits only; placeholder = default limit or "—"), plus a `.lenbar` fill.
- Notes: textarea, placeholder "Notes for translators…".
- Delete: `.icon-btn[title="Delete this string"]` → **confirm** "Delete <ID>?".

**Add row** (`:43-51`):
- The new ID is the last ID's prefix (up to the final `_`) plus the next free number, e.g. `UI_3`.
- The filter is cleared and the new row's text textarea is autofocused. e2e:374 waits for `document.activeElement.matches('.strings tbody tr:last-child textarea.text')`, then types.
- Empty table: `button:has-text("+ Add the first string")`.

**Char limit**:
- Each row can set its own limit. Otherwise the doc's `default_limit` applies (Inspector Details "Default char limit").
- Going over gives an error: "N characters over the L limit".

**Warnings** (`core/strings.ts:81-87`):
- "IDs should be letters, digits, _ . - (no spaces)" (warning)
- "Duplicate ID (also row N)" (error)
- "No text yet" (warning)

**Export menu**: group "Export for the game" with "📊 CSV (all columns, for localisation)" and "{ } JSON (ID → text)". Use `.menu button:has-text("CSV"|"JSON")`. The toast reads "Exported N strings: <path>" (e2e:382-385).

Edits go to a local copy that is serialised to Markdown (`### ID`, text, `- key: value`).

## 13. Comments, Review board, Locked, Problems

**Adding a comment** (`comments.ts:87-100`):
1. Select text in the main editor. In a script, use the editor API (e2e:392-399: `ed.chain().focus().setTextSelection({from,to}).run()`).
2. Click `.toolbar .icon-btn[title^="Comment on the selected text"]` 💬, or press ⌥⌘M (TipTap `Mod-Alt-m`, `comments.ts:183`), or use the Comments tab button `.inspector button:has-text("Comment on selection")` "💬 Comment on selection". That tab button is disabled when Locked; the toolbar and shortcut do not check the lock.
3. With an empty selection you get the toast "Select some text first, then add a comment.".
4. The prompt is `ask('Comment on “<quote>”', placeholder "What should change?", okLabel "Comment")`. Use `.modal input` then `.modal button:has-text("Comment")` (e2e:401-402).
5. The inspector opens on the Comments tab, with the new comment active.

Result:
- In the editor: `.ProseMirror .comment-mark` (yellow; `.active`, `.resolved`; `data-comment`). Clicking a mark activates it and opens the Comments tab.
- Stored in the sidecar `.gitscribe/comments/<docId>.json`, never in the Markdown.
- Main doc only; comments do not work in the split pane or Scrivenings.

**Comments tab** (`Inspector.tsx:453-516`):
- Cards `.inspector .comment` (`.active`, `.resolved`) contain `.quote` (“…”), `.c-body` (bold author, `.when`, text) and replies `.c-body.reply`.
- Actions `.c-actions`:
  - Reply: `input.field[placeholder="Reply…"]`; Enter sends (e2e:405-407).
  - `button:has-text("Resolve")` "✓ Resolve", or "Reopen" when resolved (e2e:415). Resolving removes the mark (e2e:416 waits for `.comment-mark` detached).
  - `.icon-btn[title="Delete comment"]` 🗑 → **confirm** "Delete this comment and its replies?".
- Clicking a card scrolls to and selects the quoted text (or toasts "The commented text was changed or removed.").
- `label.check:has-text("resolved") input` "Show N resolved" appears when any are resolved.
- The tab badge `.inspector-tabs .badge` shows the open count.

**Review board** (`Boards.tsx:503-575`):
- `.boards-nav .node:has-text("Review")`.
- Bar: type filter `.board-bar select` ("All document types" plus the types in use) and a hint.
- Columns `.acts.review .act` (`.drop` while hovered) with `h3` "Status <span.hint>count</span>". Columns: Idea, Draft, In Review, Revised, Approved, Locked, No status.
- Cards `.card.mini` (title attr = path) with `h4` (icon, title, `.badge` "💬 N" for open comments) and `.foot` (folder path). Clicking opens the doc.
- **Drag uses HTML5 DnD** with custom MIME `text/x-gitscribe-doc`. **Playwright `dragTo` works** (e2e:432-435: `.act:has(h3:has-text("Draft")) .card:has-text("High Tide")` dragged to `.act:has(h3:has-text("In Review"))`).
- You cannot drop into "No status".
- Dropping writes `status:` to the file, through `setMeta` + `flush` if the doc is open.

**Locked status** (Status = "Locked"):
- Main editor: `.locked-banner` appears and `.ProseMirror[contenteditable=false]`.
- Dialogue: CodeMirror becomes read-only.
- Strings: the fieldset is disabled and "+ Add string" is disabled.
- Split and Scrivenings sections stop saving; Scrivenings dividers show 🔒.
- The Comments tab button is disabled.
- Unlock: `.locked-banner button:has-text("Unlock")` sets Approved (e2e:419-427), or change Status in Details.

**Problems board** (`Boards.tsx:577-642`, rules in `core/lint.ts`):
- Severity toggles: `label.check.sev-error input` "⛔ Errors (n)", `.sev-warning` "⚠︎ Warnings (n)", `.sev-info` "ℹ︎ Notes (n)".
- "Checking the project…" shows first. The empty state is "No problems found" ✨.
- Rows `button.problem.<severity>` contain `.sev`, `.kind` and `.msg` (bold title, optional "· line N", message). Clicking opens the doc.
- Kinds and messages (`lint.ts:54-78`):

| Kind label | Severity | Message |
|---|---|---|
| 🔗 Link | warning | "Links to “X” … but no document has that title" |
| 💬 Dialogue | parser severity | parser diagnostics, plus a speaker warning |
| 🔤 Text | from string check | "ID: message" |
| 🖼️ Image | error | "Image “…” is missing" |
| ⚠︎ Edit conflict | warning | teammate copy |
| 🗨 Comments | info | "N open comments" |

- e2e:441-443: `.problem:has-text("Drowned Library")` and `.problem:has-text("UI_TITLE")`.

## 14. Compile dialog (`src/app/Compile.tsx`, `handlers.ts:249-339`)

- Open with `.topbar button:has-text("Compile")`. You get `.modal.compile[aria-label="Compile"]` with header `h2` "Compile" and close ✕ `.modal header .icon-btn` (e2e:463).
- **Format**: `.formats button.format` (`.on` = selected). Select with `.format:has(b:text-is("PDF"))` (e2e:458).

| Format | Description | Output |
|---|---|---|
| PDF | print-ready book | `<slug>.pdf` (A4, via hidden window) |
| Word | .docx | `<slug>.docx` |
| Web page | one self-contained .html | `<slug>.html` |
| Markdown | one .md file + images | folder `<slug>-markdown/<slug>.md` |
| Lore Wiki | browsable website | folder `<slug>-wiki/index.html` |
| Game data | Yarn/Ink/JSON + CSV/JSON | folder `<slug>-game-data/` |

  Folder outputs get `-2`, `-3`… if the folder already exists.
- **Include**: `.folder-picks label.check` checkboxes, one per top-level folder, "📁 Name (count)". All are checked by default except Ideas and Research.
- **Options**: PDF, Word, Web page and Markdown only.
  - "Title page and contents" (default on)
  - "Show synopses" (default off)
  - "New page for each top folder" (default on; PDF, Word, Web page only)
- **Footer**: `button:has-text("Cancel")`, and the primary button `.modal footer .btn.primary` "Compile <Format>" ("Compiling…" while busy). The primary button is disabled if no folders are chosen.
- **Done view** `.compile-done` (e2e:461, 60 s timeout): ✅, "Compiled N documents", `code` with the path, then `button:has-text("Open")` (opens in the OS), "Show in folder", "Compile something else".
- Errors appear as toasts, e.g. "Nothing to compile: the chosen folders have no documents.".
- **`GITSCRIBE_EXPORT_DIR`**: when set, compile writes `<dir>/<slug>.<ext>` or `<dir>/<slug>-<suffix>/` with no save/open dialogs (`handlers.ts:257-270`). It does the same for dialogue and string exports (`handlers.ts:219-225`). Without it, native save dialogs appear (defaulting to Documents), or an open-folder dialog with button label "Compile here" for folder outputs.
- Avoid "Open" and "Show in folder" in videos; they launch external apps.

## 15. Settings and Sync

**Settings** (`src/app/Settings.tsx`): open from the TopBar ⚙︎, the Welcome gear, the Welcome hint link, or the Sync button when no remote is set. It is `.modal[aria-label="Settings"]` with header ✕ `.modal header .icon-btn`; clicking the backdrop closes it.

Sections:
1. "You": `input[placeholder="Name"]` and `input[placeholder="Email (optional)"]`. Fallbacks if blank: "Writer" / `writer@gitscribe.local`.
2. "GitHub access" (shows "· connected" when a token is saved): `input[type=password]`. Placeholder is "Paste your GitHub access token", or "Paste a new token to replace the saved one" when one exists.
   - A steps list links to "GitHub → New fine-grained token", which opens an external browser.
   - `button:has-text("Forget saved token")` (`.danger`), shown only when a token exists.
   - The token is encrypted with safeStorage.
3. "This project's GitHub repository" (only with a project open): `input[placeholder="https://github.com/studio/game-writing.git"]`. It must start with `https://`, otherwise you get the error toast "The repository address should start with https://".

Footer: Cancel, and Save `.modal footer .btn.primary`. Saving toasts "Settings saved." and refreshes the sync state.

**Never type a real token in a recorded video.**

**Sync button** `.topbar .sync-btn` (`TopBar.tsx:6-37, 82-90`). Dot `.sync-btn .dot.<state>` colours (`app.css:254-276`):

| State | Label | Title attr | Dot |
|---|---|---|---|
| no-remote | "Connect GitHub" (click opens Settings) | "Connect this project to a GitHub repository" | grey |
| dirty | "Sync" | "You have changes that are not on GitHub yet" | accent |
| ahead | "Sync" | "N change(s) not yet on GitHub" | accent |
| synced | "Synced" | "Everything is backed up on GitHub" | green |
| syncing | "Syncing…" (button disabled) | — | pulsing |
| offline | "Offline" | the error message | red |
| error | "Sync" | the error message | red |

- The state refreshes on project open, every 30 s (`App.tsx:58`), after a snapshot, and after Settings save.
- `runSync` flushes saves, then commit → fetch → merge → push. It toasts the result message (success, info when there were conflicts, or error). It reloads the open doc only if the doc was not edited during the sync (`store.ts:242-265`).

**Conflict copies** (`core/git.ts:144-150, 195, 263`):
- When both sides edited the same file, the teammate's version is saved as `<stem> (from teammate YYYY-MM-DD).md`. Repeats on the same day get `… YYYY-MM-DD 2`, etc.
- Its front matter title is suffixed " (teammate's version)". In the binder it shows `.attn` ⚠︎ (title "A teammate edited this at the same time as you…"), and it is listed on the Problems board as ⚠︎ Edit conflict.
- It is excluded from wiki suggestions and the Relationships graph.
- Toast: "Synced. N document(s) were edited by both of you; the teammate's version was saved alongside yours."
- `_folder.md` order lists are union-merged. Saved collections from both sides are kept.

**Auto-commit triggers**:
- Every 3 minutes (`electron/main.ts:10, 112`).
- On window blur (`main.ts:104`; the renderer also flushes, then sends `gs:blur`, `App.tsx:32-34, handlers.ts registerIpc`).
- Before quit, after flushing renderers (`main.ts:140-146`).
- Snapshot and Restore commit explicitly.

Auto-commit messages look like "Edited A, B, C (+n more) · N images", or "Organised binder" (`core/git.ts:73-82`).

**Gotcha**: moving focus to DevTools or another window during recording triggers a commit.

## 16. Keyboard shortcuts (from code)

**Global** (`App.tsx:35-55`; Ctrl on Windows/Linux):
- ⌘K: focus and select project search.
- ⌘S: save now (flush). Only matches lowercase `s`.
- ⇧⌘F: toggle focus mode.
- Esc: exit focus mode, when it is on.
- ⌥⌘I: toggle Inspector. **This probably conflicts with Electron's default-menu "Toggle Developer Tools" (⌥⌘I on mac)**, and on mac Option can change `e.key`. Not verified; click `[title="Inspector (⌥⌘I)"]` instead.

**Editor (TipTap)**:
- ⌥⌘M: comment on selection (`comments.ts:183`).
- StarterKit defaults (§4): ⌘B/I/U, ⇧⌘S, ⌘E, ⌥⌘0–6, ⇧⌘7/8, ⇧⌘B, ⌥⌘C, ⌘Z/⇧⌘Z/⌘Y, ⇧Enter.
- Wiki suggest: ↑/↓, Enter or Tab to pick, Esc to close (`wikiLinks.ts:116-135`).
- ⌘-click or Ctrl-click a wiki link to open or create it.
- Spell-check suggestions appear in the right-click menu inside editable fields (`main.ts:85-102`).

**Fields and dialogs**:
- Doc title: Enter jumps to the body; blur renames the file (`Editor.tsx:185-194`).
- Binder rename: double-click to start; Enter commits, Esc cancels (`Binder.tsx:186, 216-219`).
- Search box: Esc clears and blurs.
- Chips: Enter or `,` adds; Backspace on empty removes the last (`Inspector.tsx:239-244`).
- History snapshot field: Enter saves. Comment reply: Enter sends.
- `ask()` prompt: Enter = OK, Esc or backdrop = cancel.
- Popup menus: Esc closes.

**Dialogue script (CodeMirror)**:
- defaultKeymap, history (⌘Z/⇧⌘Z), Tab / ⇧Tab indent (`ScriptEditor.tsx:120`).
- Autocomplete: Ctrl-Space to open, ↑/↓ to move, Enter to accept.

**Electron default menu** (no custom menu is set): ⌘Q, ⌘W, ⌘R / ⇧⌘R reload, ⌥⌘I DevTools, ⌘+ / ⌘- / ⌘0 zoom, ⌃⌘F fullscreen, and the standard edit roles. Avoid ⌘R in scripts; it reloads the renderer.

## Files referenced (all under /Users/kennethloebenberg/MetalMoon/GitScribe/)
- `src/app/`: App.tsx, Welcome.tsx, TopBar.tsx, Binder.tsx, NewMenu.tsx, Editor.tsx, SplitPane.tsx, Scrivenings.tsx, FolderView.tsx, Inspector.tsx, Search.tsx, WikiSuggest.tsx, wikiLinks.ts, comments.ts, Boards.tsx, DocExtras.tsx, Compile.tsx, Settings.tsx, StatusBar.tsx, Prompt.tsx, StringTableView.tsx, store.ts, useMarkdownEditor.ts, dialogue/DialogueView.tsx, dialogue/ScriptEditor.tsx
- `core/`: doctypes.ts, search.ts, git.ts, strings.ts, lint.ts, project.ts
- `electron/`: main.ts, handlers.ts, config.ts
- `src/styles/app.css`, `tests/e2e/app.e2e.ts`, `tests/fixtures/meeting-mira.md`, `docs/writer-guide.md`
