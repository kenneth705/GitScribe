# GitScribe

A Scrivener-style writing studio for game writers. Every document is a Markdown file and
every image a plain file in a git repository, synced to GitHub. It runs on macOS, Windows
and Linux.

- **Write**: binder, rich-text editor, corkboard, outliner, scrivenings, split editor,
  search and collections, word targets, focus mode, snapshots and version compare.
- **Game writing**: 22 document types (characters, locations, factions, quests, lore,
  timeline, environmental stories with image pins, mood boards…), `[[wiki links]]` with
  backlinks, and boards for relationships, quest flow, story beats, timeline and codex.
- **Dialogue**: a script editor with a conversation graph, play-testing, and export to
  **Yarn Spinner, Ink and JSON**.
- **In-game text**: string tables with character limits; CSV and JSON export.
- **Review**: comments, statuses with a review board, locked documents, a problems board.
- **Compile**: PDF, Word, HTML, Markdown, a static **Lore Wiki** site, or a game-data bundle.

**Video course:** [GitScribe Essentials](https://kenneth705.github.io/GitScribe/): a 12-minute
overview plus fifteen 5-minute lessons, with chapters, transcripts and a shortcuts page.

Writers: see [docs/writer-guide.md](docs/writer-guide.md).

## Run from source
Needs Node.js 20+.

```bash
./run.sh            # macOS / Linux (run.bat on Windows): installs, then starts dev mode
./run.sh --built    # production build
npm test            # unit tests
npm run test:e2e    # drives the real app with Playwright
npm run dist        # installers into release/
```

Installers for all three platforms are built by `.github/workflows/build.yml` (Actions tab
→ "Build installers" → Run workflow). They are unsigned.
