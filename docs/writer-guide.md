# GitScribe: quick guide for writers

GitScribe works like Scrivener: a **binder** of folders and documents on the left, the
**editor** in the middle, and the **inspector** on the right. Everything you write is saved
as plain text (Markdown) and backed up to GitHub, so nothing is ever locked inside the app.

## Getting started
1. **New project** on the start screen, or **Download from GitHub** to join your team's project.
2. **Settings (⚙︎)**: enter your name (it appears in the history). To sync, paste a GitHub
   token (the steps are in the dialog) and the repository address.
3. Press **+ New** in the binder to create a document. Pick the kind of document you need:
   Character, Location, Quest, Dialogue, String Table, and so on. Each one starts from a template.

## Writing
- Your work saves itself as you type, and a version is kept every few minutes.
- **Images**: drag them in, paste them, or use 🖼 Image. They're copied into the project.
- **Links**: type `[[` and pick a document. ⌘-click (Ctrl-click on Windows) a link to jump to
  it. A red link means that document doesn't exist yet; ⌘-click it to create it.
- **Focus mode**: ⇧⌘F. **Search everything**: ⌘K. Filters work too: `type:quest`,
  `status:draft`, `tag:act1`, `in:Characters`. ☆ saves a search as a Collection.
- **Split**: right-click a document → Open in split, to write with a reference beside you.
- **Word targets**: set one in Details; the session goal is in the status bar (click it).

## Folders
Select a folder and use the top switch: **Corkboard** (cards, drag to reorder), **Outliner**
(a sortable table), or **Scrivenings** (every document in the folder as one long page).

## Game writing
- **Dialogue** documents open in a script editor:
  ```
  ## intro
  MIRA: You're late. #mood:annoyed
  <<set $met_mira = true>>
  - "I got lost." -> lost
  - "None of your business." <<if $reputation > 2>>
      PLAYER: None of your business.
      -> rude
  ```
  The cheat sheet on the right shows the full syntax. **Graph** draws the conversation, and
  **Play test** lets you click through it. **Export** saves it for Yarn Spinner, Ink or JSON.
- **String tables** (UI text, item descriptions…) open as a spreadsheet with character
  limits. Export to CSV for localisation, or to JSON.
- **Environmental stories** and locations with a map: click the image to drop numbered pins
  for clues.
- **Boards** (top of the binder): Review (drag documents between statuses), Problems,
  Relationships, Quest flow, Story beats, World timeline and Codex.

## Reviewing
- Select text and press 💬 (or ⌥⌘M) to leave a comment. Reply and resolve in the
  **Comments** tab.
- Set a document's status to **Locked** when it's final; it can't be edited until it's unlocked.
- **History** (inspector): take named snapshots, compare any old version with the current
  text, and restore it.
- **Problems** board: broken links, dialogue errors, text over its limit, missing images.

## Sharing
- **Sync** (top right) sends your work to GitHub and gets your team's. If you both edited the
  same document, nothing is lost: their version appears next to yours marked ⚠︎. Merge the
  two by hand, then delete the copy.
- **📦 Compile** makes a PDF, a Word file, a web page, Markdown, a **Lore Wiki** website
  for the team, or a **Game data** folder with every dialogue and string table ready for
  the engine.
