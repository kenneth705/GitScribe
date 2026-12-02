import { create } from 'zustand';
import { api } from './api';
import type { Editor } from '@tiptap/react';
import { countWords } from '../../core/doc';
import type { BinderNode, Doc, DocMeta, ProjectSettings, SyncState } from '../../core/types';

type ProjectInfo = { root: string; settings: ProjectSettings; remote?: string };
type AppState = Awaited<ReturnType<typeof api.appState>>;
export type Toast = { id: number; text: string; kind: 'info' | 'error' | 'success' };
export type BoardId = 'review' | 'problems' | 'relationships' | 'quests' | 'timeline' | 'beats' | 'codex';
export type ViewMode = 'editor' | 'corkboard' | 'outliner' | 'scrivenings';

type Store = {
  app: AppState | null;
  project: ProjectInfo | null;
  binder: BinderNode | null;
  selected: { path: string; kind: 'doc' | 'folder' } | null;
  doc: Doc | null;
  /** Bumped when the doc is replaced from outside the editor (load, restore) so the editor reloads. */
  docVersion: number;
  dirty: boolean;
  saving: boolean;
  sync: SyncState | { state: 'syncing' };
  toasts: Toast[];
  settingsOpen: boolean;
  view: ViewMode;
  focusMode: boolean;
  inspectorOpen: boolean;
  theme: 'dark' | 'light';
  /** The editor the toolbar formats: main, split pane or a Scrivenings section. */
  activeEditor: { editor: Editor; docPath: string } | null;
  /** Path of the document shown in the split pane. */
  split: string | null;
  /** Net words written since the app opened. */
  sessionWords: number;
  /** Project search query; when set the binder shows results. */
  search: string;
  /** A project-wide board (graph, timeline…) shown instead of a document. */
  board: BoardId | null;
  inspectorTab: 'info' | 'links' | 'comments' | 'notes' | 'history';
  openBoard(b: BoardId): Promise<void>;
  /** Bumped whenever document content on disk changes (search re-indexes on change). */
  contentStamp: number;

  boot(): Promise<void>;
  setProject(p: ProjectInfo | null): Promise<void>;
  refreshBinder(): Promise<void>;
  select(path: string, kind: 'doc' | 'folder'): Promise<void>;
  setBody(body: string): void;
  setMeta(patch: Partial<DocMeta>): void;
  flush(): Promise<void>;
  replaceDoc(doc: Doc): void;
  renameSelected(title: string): Promise<void>;
  refreshSync(): Promise<void>;
  runSync(): Promise<void>;
  toast(text: string, kind?: Toast['kind']): void;
  set(p: Partial<Store>): void;
  setTheme(t: 'dark' | 'light'): void;
  noteWords(before: string, after: string): void;
  /**
   * Run a binder operation that moves/renames/trashes `oldPath` (a doc or a whole folder).
   * Saves wait until it finishes, then every open view is pointed at the new path
   * (null = it went to the trash).
   */
  relocate(oldPath: string, op: () => Promise<string | null>): Promise<string | null>;
  saveSettings(patch: Partial<ProjectSettings>): Promise<void>;
};

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saveChain: Promise<unknown> = Promise.resolve();
/** While a file rename is in flight, saves wait for it so they land at the new path. */
let pendingRename: Promise<void> | null = null;
let toastId = 0;
/** Bumped by every select(); a slower, older select must never override a newer one. */
let selectSeq = 0;
/** Saves in flight from Scrivenings sections / the split pane; loads wait for them. */
export const standaloneSaves = new Set<Promise<void>>();
const settleSaves = () => Promise.all([...standaloneSaves]);

export function findNode(node: BinderNode | null, path: string): BinderNode | null {
  if (!node) return null;
  if (node.path === path) return node;
  for (const c of node.children ?? []) {
    const f = findNode(c, path);
    if (f) return f;
  }
  return null;
}

export const useStore = create<Store>((set, get) => ({
  app: null,
  project: null,
  binder: null,
  selected: null,
  doc: null,
  docVersion: 0,
  dirty: false,
  saving: false,
  sync: { state: 'no-remote' },
  toasts: [],
  settingsOpen: false,
  view: 'editor',
  focusMode: false,
  inspectorOpen: true,
  theme: 'dark',
  activeEditor: null,
  split: null,
  sessionWords: 0,
  search: '',
  board: null,
  inspectorTab: 'info',
  contentStamp: 0,

  async openBoard(board) {
    selectSeq++; // a document still loading must not replace the board
    await get().flush();
    set({ board, selected: null, doc: null, split: null, activeEditor: null });
  },

  async boot() {
    const app = await api.appState();
    set({ app, theme: app.theme });
    document.documentElement.dataset.theme = app.theme;
    if (app.lastProject) {
      try {
        await get().setProject(await api.openProject(app.lastProject));
      } catch {
        /* project moved or deleted: show the welcome screen */
      }
    }
  },

  async setProject(p) {
    await get().flush();
    selectSeq++; // drop any document still loading from the previous project
    set({ project: p, binder: null, selected: null, doc: null, view: 'editor', split: null, search: '', activeEditor: null, board: null });
    if (!p) return;
    document.title = `${p.settings.name} — GitScribe`;
    const seq = selectSeq;
    await get().refreshBinder();
    const first = firstDoc(get().binder);
    // Only open the start document if nothing was selected (or a board opened) meanwhile.
    if (first && seq === selectSeq && !get().selected && !get().board) await get().select(first.path, 'doc');
    void get().refreshSync();
  },

  async refreshBinder() {
    set({ binder: await api.binder(), contentStamp: get().contentStamp + 1 });
  },

  async select(path, kind) {
    const seq = ++selectSeq;
    await get().flush();
    await settleSaves();
    if (seq !== selectSeq) return;
    set({ board: null });
    if (kind === 'folder') {
      set({ selected: { path, kind }, doc: null, activeEditor: null, split: null, view: get().view === 'editor' ? 'corkboard' : get().view });
      return;
    }
    // Clicking the document that's already open just brings the editor back; never reload it
    // (that could drop the last keystrokes).
    if (get().doc?.path === path && get().selected?.path === path) {
      set({ view: 'editor' });
      return;
    }
    try {
      let doc = await api.readDoc(path);
      // Anything typed while the new document was loading gets saved first, then re-read so
      // the editor never shows an older copy.
      if (get().dirty) {
        for (let i = 0; i < 3 && get().dirty; i++) await get().flush();
        doc = await api.readDoc(path);
      }
      if (seq !== selectSeq) return;
      set({
        selected: { path, kind },
        doc,
        docVersion: get().docVersion + 1,
        dirty: false,
        view: 'editor',
        activeEditor: null,
        split: get().split === path ? null : get().split,
      });
    } catch (e) {
      get().toast((e as Error).message, 'error');
    }
  },

  setBody(body) {
    const doc = get().doc;
    if (!doc || doc.body === body) return;
    get().noteWords(doc.body, body);
    set({ doc: { ...doc, body }, dirty: true });
    schedule(get);
  },

  setMeta(patch) {
    const doc = get().doc;
    if (!doc) return;
    set({ doc: { ...doc, meta: { ...doc.meta, ...patch } }, dirty: true });
    schedule(get);
    if ('status' in patch || 'label' in patch || 'synopsis' in patch || 'type' in patch || 'title' in patch) {
      set({ binder: patchNode(get().binder, doc.path, patch) });
    }
  },

  flush() {
    // Saves run one at a time, so two saves of the same file can never interleave.
    const run = saveChain.then(() => flushOnce(get, set));
    saveChain = run.catch(() => undefined);
    return run;
  },

  replaceDoc(doc) {
    set({ doc, docVersion: get().docVersion + 1, dirty: true });
    schedule(get);
  },

  async renameSelected(title) {
    const sel = get().selected;
    if (!sel || !title.trim() || pendingRename) return;
    await get().flush();
    let done!: () => void;
    pendingRename = new Promise((r) => (done = r));
    try {
      const newPath = await api.renameNode(sel.path, title.trim());
      // Keep whatever the writer typed meanwhile; only the path changes.
      const cur = get().doc;
      if (sel.kind === 'doc' && cur && cur.path === sel.path) set({ doc: { ...cur, path: newPath } });
      if (get().selected?.path === sel.path) set({ selected: { path: newPath, kind: sel.kind } });
    } catch (e) {
      get().toast((e as Error).message, 'error');
    } finally {
      pendingRename = null;
      done();
    }
    await get().refreshBinder();
    if (get().dirty) schedule(get);
  },

  async refreshSync() {
    if (get().sync.state === 'syncing') return;
    try {
      set({ sync: await api.syncState() });
    } catch {
      /* ignore */
    }
  },

  async runSync() {
    await get().flush();
    await settleSaves();
    const docBefore = get().doc;
    set({ sync: { state: 'syncing' } });
    try {
      const res = await api.sync();
      get().toast(res.message, res.ok ? (res.conflictCopies.length ? 'info' : 'success') : 'error');
      set({ sync: res.ok ? { state: 'synced' } : /offline|reach/i.test(res.message) ? { state: 'offline', message: res.message } : { state: 'error', message: res.message } });
      if (res.ok && (res.pulled || res.conflictCopies.length)) {
        await get().refreshBinder();
        // Reload the open document only if the writer hasn't touched it since Sync started;
        // otherwise their newer text stays (sync never overwrites edits made meanwhile).
        const sel = get().selected;
        if (sel?.kind === 'doc' && get().doc === docBefore && !get().dirty) {
          const doc = await api.readDoc(sel.path).catch(() => null);
          if (doc && get().doc === docBefore && !get().dirty) set({ doc, docVersion: get().docVersion + 1, dirty: false });
        }
      }
    } catch (e) {
      set({ sync: { state: 'error', message: (e as Error).message } });
      get().toast((e as Error).message, 'error');
    }
  },

  toast(text, kind = 'info') {
    const id = ++toastId;
    set({ toasts: [...get().toasts, { id, text, kind }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), kind === 'error' ? 8000 : 4500);
  },

  set(p) {
    set(p);
  },

  async relocate(oldPath, op) {
    await get().flush();
    await settleSaves();
    let done!: () => void;
    while (pendingRename) await pendingRename;
    pendingRename = new Promise((r) => (done = r));
    let newPath: string | null = null;
    try {
      newPath = await op();
      const map = (p: string | null | undefined): string | null | undefined => {
        if (!p) return p;
        if (p !== oldPath && !p.startsWith(oldPath + '/')) return p;
        return newPath === null ? null : newPath + p.slice(oldPath.length);
      };
      const st = get();
      const docPath = map(st.doc?.path);
      const selPath = map(st.selected?.path);
      set({
        doc: st.doc ? (docPath ? { ...st.doc, path: docPath } : null) : null,
        selected: st.selected ? (selPath ? { ...st.selected, path: selPath } : null) : null,
        split: map(st.split) ?? null,
        activeEditor: st.activeEditor && map(st.activeEditor.docPath) !== st.activeEditor.docPath ? null : st.activeEditor,
        ...(st.doc && !docPath ? { dirty: false } : {}),
      });
    } finally {
      pendingRename = null;
      done();
    }
    await get().refreshBinder();
    if (get().dirty) schedule(get);
    return newPath;
  },

  noteWords(before, after) {
    const delta = countWords(after) - countWords(before);
    if (delta) set({ sessionWords: get().sessionWords + delta });
  },

  async saveSettings(patch) {
    const p = get().project;
    if (!p) return;
    try {
      const settings = await api.saveSettings(patch);
      set({ project: { ...p, settings } });
    } catch (e) {
      get().toast((e as Error).message, 'error');
    }
  },

  setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    set({ theme });
    void api.setTheme(theme);
  },
}));

function schedule(get: () => Store) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void get().flush(), 800);
}

export function firstDoc(node: BinderNode | null): BinderNode | null {
  if (!node) return null;
  for (const c of node.children ?? []) {
    if (c.kind === 'doc') return c;
    const f = firstDoc(c);
    if (f) return f;
  }
  return null;
}

/** Immutable update of one binder node's display fields. */
function patchNode(node: BinderNode | null, path: string, patch: Partial<DocMeta>): BinderNode | null {
  if (!node) return node;
  if (node.path === path) {
    const next = { ...node };
    for (const k of ['status', 'label', 'synopsis', 'type', 'title'] as const) {
      if (k in patch) (next as Record<string, unknown>)[k] = patch[k] == null ? undefined : String(patch[k]);
    }
    return next;
  }
  if (!node.children || !path.startsWith(node.path)) return node;
  return { ...node, children: node.children.map((c) => patchNode(c, path, patch)!) };
}

async function flushOnce(get: () => Store, set: (p: Partial<Store>) => void) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (pendingRename) await pendingRename;
  const { doc, dirty } = get();
  if (!doc || !dirty) return;
  set({ saving: true });
  try {
    await api.saveDoc(doc);
    // Only mark clean if nothing changed while saving (typing makes a new doc object).
    if (get().doc === doc) set({ dirty: false });
    else if (get().dirty) schedule(get);
    set({ contentStamp: get().contentStamp + 1 });
    const { status, label, synopsis, type, title } = doc.meta;
    set({ binder: patchNode(get().binder, doc.path, { status, label, synopsis, type, title }) });
    if (get().sync.state === 'synced') set({ sync: { state: 'dirty' } });
  } catch (e) {
    get().toast(`Couldn't save: ${(e as Error).message}`, 'error');
  } finally {
    set({ saving: false });
  }
}
