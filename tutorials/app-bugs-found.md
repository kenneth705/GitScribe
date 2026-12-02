# App bugs found while recording the tutorials (2026-12-02)

All 16 were fixed on 2026-12-02 (unit/e2e tests plus a check in the running app), and the
lesson workarounds were removed.

| Area | Bug | Where to look |
| --- | --- | --- |
| Binder | Renaming the **open** doc from the binder leaves the editor title showing the old name | `Binder.tsx`, `store.relocate()` |
| Startup | The app selects its own start document ~1 s after load, overriding an earlier selection | `store.ts` init |
| Wiki links | ⌘-click on a link near the bottom of the window lands on the link-suggestion list (it opens upward under the pointer) | `wikiLinks.ts`, `WikiSuggest.tsx` |
| Wiki links | Suggestion list can show two gold rows (hover + keyboard selection) | `WikiSuggest.tsx` |
| Search | Result highlight leaves a gap inside words ("The Warden 's Key"); snippets show raw `[[…]]` / `<<…>>` markup | `Search.tsx` |
| History | Word diff runs deleted and inserted words together ("waited forlet") | `Inspector.tsx` history diff |
| History | A snapshot taken with nothing uncommitted for that doc never appears in its History (commit doesn't touch the file) | `core/git.ts` fileHistory, `Inspector.tsx` take |
| Comments | Existing comment highlights don't render when a doc opens, until the first edit/comment change | `src/app/comments.ts` (load vs. editor subscribe race) |
| Boards | Story beats sorts act columns by name ("Act Three" before "Act Two") | `Boards.tsx` beats |
| Boards | Relationship edge labels overlap; quest flow layered layout stacks cards in one line, hiding a second incoming arrow | `Boards.tsx` |
| Outliner | Sorting by status is alphabetical, not workflow order | `FolderView.tsx` |
| Mood board | A dropped image is added twice (editor drop zone also handles the drop) | `DocExtras.tsx` MoodGrid + `Editor.tsx` DropZone |
| Sync | After an Offline sync, the 30 s status refresh flips the button back to green "Synced" while the remote is still unreachable | sync status in `TopBar.tsx` / `handlers.ts` |
| Sync | A refused connection to a dual-stack host (`localhost`) shows "Sync problem: AggregateError" instead of Offline | `core/git.ts` error mapping |
| Copy | Toast "1 document(s) were edited" | sync toast text |
| Wiki (compile) | Relationship names in the Lore Wiki infobox are plain text; only Faction links | `core/compile.ts` wiki |
