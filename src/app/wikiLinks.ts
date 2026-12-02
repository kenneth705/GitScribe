// [[Wiki links]] inside the editor: highlighted (red when the target doesn't exist),
// ⌘/Ctrl-click to open, and an autocomplete list while typing after "[[".
// Links stay plain text in the Markdown, so they read fine in any editor or on GitHub.
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { create } from 'zustand';
import { api } from './api';
import { useStore } from './store';
import { useDocsCache, refreshDocs } from './useProjectDocs';

const LINK = /\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g;
const OPEN = /\[\[([^\]\n|]*)$/;
export const wikiKey = new PluginKey('wikiLinks');

/** A query is active only when the caret is inside a link that has no closing brackets. */
export function unfinishedWikiQuery(before: string, after: string): string | null {
  const m = OPEN.exec(before);
  return m && !after.split('[[')[0].includes(']]') ? m[1] : null;
}

export type Suggest = { query: string; from: number; to: number; left: number; top: number; index: number; view: EditorView };
export const useWikiSuggest = create<{ s: Suggest | null }>(() => ({ s: null }));

const exists = (t: string) => !!useDocsCache.getState().index?.resolve(t);

export function suggestions(query: string): string[] {
  const titles = useDocsCache.getState().index?.titles() ?? [];
  const q = query.trim().toLowerCase();
  const scored = titles
    .filter((t) => !t.includes("(teammate's version)"))
    .map((t) => ({ t, i: t.toLowerCase().indexOf(q) }))
    .filter((x) => !q || x.i >= 0)
    .sort((a, b) => (a.i === 0 ? 0 : 1) - (b.i === 0 ? 0 : 1) || a.t.localeCompare(b.t));
  return scored.slice(0, 8).map((x) => x.t);
}

function decorate(state: EditorState): DecorationSet {
  const decos: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    for (const m of node.text.matchAll(LINK)) {
      const from = pos + m.index!;
      const ok = exists(m[1]);
      decos.push(
        Decoration.inline(from, from + m[0].length, {
          class: ok ? 'wikilink' : 'wikilink broken',
          'data-target': m[1].trim(),
          title: ok ? `${m[1].trim()}: ⌘/Ctrl-click to open` : `No document called “${m[1].trim()}” yet. ⌘/Ctrl-click to create it.`,
        }),
      );
    }
  });
  return DecorationSet.create(state.doc, decos);
}

export async function openWikiTarget(target: string) {
  const s = useStore.getState();
  const hit = useDocsCache.getState().index?.resolve(target);
  if (hit) return s.select(hit.path, 'doc');
  if (!confirm(`There's no document called “${target}” yet.\n\nCreate it in the Ideas folder?`)) return;
  try {
    const doc = await api.createDoc('Ideas', 'note', target);
    await s.refreshBinder();
    refreshDocs(0);
    await s.select(doc.path, 'doc');
  } catch (e) {
    s.toast((e as Error).message, 'error');
  }
}

export function chooseSuggestion(title: string) {
  const s = useWikiSuggest.getState().s;
  if (!s) return;
  const { view, from, to } = s;
  const after = view.state.doc.textBetween(to, Math.min(to + 2, view.state.doc.content.size), '\n', '\n');
  const text = after === ']]' ? title : `${title}]]`;
  const tr = view.state.tr.insertText(text, from, to);
  view.dispatch(tr);
  view.focus();
  useWikiSuggest.setState({ s: null });
}

function updateSuggest(view: EditorView, previous: EditorState) {
  const { state } = view;
  const sel = state.selection;
  if (!sel.empty || !view.hasFocus()) return useWikiSuggest.setState({ s: null });
  const $pos = sel.$from;
  const before = $pos.parent.textBetween(0, $pos.parentOffset, undefined, '￼');
  const after = $pos.parent.textBetween($pos.parentOffset, $pos.parent.content.size, undefined, '￼');
  // A closing pair later in this text block means the cursor is inside a completed link.
  const query = unfinishedWikiQuery(before, after);
  if (query === null) {
    if (useWikiSuggest.getState().s) useWikiSuggest.setState({ s: null });
    return;
  }
  // Selection changes (including a mouse down on a link) must not create a popup.
  // Once typing has opened it, moving the caret can still update or close it.
  const prev = useWikiSuggest.getState().s;
  if ((!prev || prev.view !== view) && state.doc === previous.doc) return;
  const coords = view.coordsAtPos(sel.from);
  useWikiSuggest.setState({
    s: { query, from: sel.from - query.length, to: sel.from, left: coords.left, top: coords.bottom + 4, index: prev?.query === query ? prev.index : 0, view },
  });
}

export const WikiLinks = Extension.create({
  name: 'wikiLinks',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: wikiKey,
        state: {
          init: (_, state) => decorate(state),
          apply: (tr, old, _o, state) => (tr.docChanged || tr.getMeta(wikiKey) ? decorate(state) : old.map(tr.mapping, tr.doc)),
        },
        props: {
          decorations: (state) => wikiKey.getState(state),
          handleClick: (_view, _pos, event) => {
            const el = (event.target as HTMLElement).closest?.('.wikilink') as HTMLElement | null;
            if (!el || !(event.metaKey || event.ctrlKey)) return false;
            event.preventDefault();
            useWikiSuggest.setState({ s: null });
            void openWikiTarget(el.dataset.target!);
            return true;
          },
          handleKeyDown: (_view, event) => {
            const s = useWikiSuggest.getState().s;
            if (!s) return false;
            const items = suggestions(s.query);
            if (event.key === 'Escape') {
              useWikiSuggest.setState({ s: null });
              return true;
            }
            if (!items.length) return false;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              const d = event.key === 'ArrowDown' ? 1 : -1;
              useWikiSuggest.setState({ s: { ...s, index: (s.index + d + items.length) % items.length } });
              return true;
            }
            if (event.key === 'Enter' || event.key === 'Tab') {
              chooseSuggestion(items[Math.min(s.index, items.length - 1)]);
              return true;
            }
            return false;
          },
        },
        view: () => ({
          update: (view, previous) => updateSuggest(view, previous),
          destroy: () => useWikiSuggest.setState({ s: null }),
        }),
      }),
    ];
  },

  onCreate() {
    // Re-colour links when documents are added, renamed or removed.
    const unsub = useDocsCache.subscribe((now, before) => {
      if (now.index !== before.index && !this.editor.isDestroyed) this.editor.view.dispatch(this.editor.state.tr.setMeta(wikiKey, true));
    });
    this.storage.unsub = unsub;
  },

  onBlur() {
    setTimeout(() => {
      if (!document.activeElement?.closest('.wiki-suggest')) useWikiSuggest.setState({ s: null });
    }, 120);
  },

  onDestroy() {
    (this.storage.unsub as (() => void) | undefined)?.();
  },

  addStorage() {
    return { unsub: undefined as undefined | (() => void) };
  },
});
