// Review comments in the editor: a store for the open document's comments and a TipTap
// extension that highlights the commented text.
import { create } from 'zustand';
import { Extension, type Editor } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { api } from './api';
import { useStore } from './store';
import { makeComment, makeReply, type Comment } from '../../core/comments';
import { ask } from './Prompt';

type CState = {
  docId: string | null;
  list: Comment[];
  active: string | null;
  showResolved: boolean;
  load(docId: string | null): Promise<void>;
  save(list: Comment[]): Promise<void>;
};

export const useComments = create<CState>((set, get) => ({
  docId: null,
  list: [],
  active: null,
  showResolved: false,
  async load(docId) {
    set({ docId, list: [], active: null });
    if (!docId) return;
    try {
      const list = await api.getComments(docId);
      if (get().docId === docId) set({ list });
    } catch {
      /* no comments */
    }
  },
  async save(list) {
    const id = get().docId;
    set({ list });
    if (!id) return;
    try {
      await api.saveComments(id, list);
      useStore.getState().set({ contentStamp: useStore.getState().contentStamp + 1 });
    } catch (e) {
      useStore.getState().toast(`Couldn't save comment: ${(e as Error).message}`, 'error');
    }
  },
}));

// Keep comments in step with whichever document is open.
useStore.subscribe((s, prev) => {
  const id = s.doc?.meta.id ?? null;
  if (id !== (prev.doc?.meta.id ?? null)) void useComments.getState().load(id);
});

const me = () => useStore.getState().app?.author?.name || 'Writer';

/** Find every occurrence of `quote` in the document, across bold/italic boundaries within a paragraph. */
export function findText(doc: PMNode, quote: string): { from: number; to: number }[] {
  const hits: { from: number; to: number }[] = [];
  if (!quote) return hits;
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = '';
    const map: number[] = []; // text index → doc position
    node.forEach((child, offset) => {
      if (child.isText) {
        for (let i = 0; i < child.text!.length; i++) map.push(pos + 1 + offset + i);
        text += child.text;
      } else {
        map.push(-1);
        text += '￼';
      }
    });
    let at = text.indexOf(quote);
    while (at >= 0) {
      const from = map[at];
      const to = map[at + quote.length - 1] + 1;
      if (from >= 0 && to > from) hits.push({ from, to });
      at = text.indexOf(quote, at + 1);
    }
    return false;
  });
  return hits;
}

export async function addCommentFromSelection(editor: Editor) {
  const { from, to, empty } = editor.state.selection;
  if (empty) return useStore.getState().toast('Select some text first, then add a comment.', 'info');
  const quote = editor.state.doc.textBetween(from, to, ' ', ' ').trim();
  if (!quote) return;
  const occurrence = Math.max(0, findText(editor.state.doc, quote).findIndex((h) => h.from >= from - 1));
  const text = await ask(`Comment on “${quote.length > 50 ? quote.slice(0, 48) + '…' : quote}”`, '', { placeholder: 'What should change?', okLabel: 'Comment' });
  if (!text?.trim()) return;
  const c = makeComment(quote, occurrence, me(), text.trim());
  const st = useComments.getState();
  await st.save([...st.list, c]);
  useComments.setState({ active: c.id });
  useStore.getState().set({ inspectorOpen: true, inspectorTab: 'comments' });
}

export async function replyTo(id: string, text: string) {
  const st = useComments.getState();
  await st.save(st.list.map((c) => (c.id === id ? { ...c, replies: [...c.replies, makeReply(me(), text)] } : c)));
}

export async function setResolved(id: string, resolved: boolean) {
  const st = useComments.getState();
  await st.save(st.list.map((c) => (c.id === id ? { ...c, resolved } : c)));
}

export async function deleteComment(id: string) {
  const st = useComments.getState();
  await st.save(st.list.filter((c) => c.id !== id));
}

/** Scroll the main editor to a comment's text and select it. */
export function revealComment(c: Comment) {
  const ed = useStore.getState().activeEditor?.editor;
  useComments.setState({ active: c.id });
  if (!ed || ed.isDestroyed) return;
  const hits = findText(ed.state.doc, c.quote);
  const h = hits[c.occurrence] ?? hits[0];
  if (!h) return useStore.getState().toast('The commented text was changed or removed.', 'info');
  ed.chain().focus().setTextSelection(h).scrollIntoView().run();
}

const key = new PluginKey('commentMarks');

function decorate(doc: PMNode, docPath: string): DecorationSet {
  // Comments belong to the main document only (not Scrivenings sections or the split pane).
  if (docPath !== useStore.getState().doc?.path) return DecorationSet.empty;
  const { list, active, showResolved } = useComments.getState();
  const decos: Decoration[] = [];
  for (const c of list) {
    if (c.resolved && !showResolved) continue;
    const hits = findText(doc, c.quote);
    const h = hits[c.occurrence] ?? hits[0];
    if (!h) continue;
    decos.push(Decoration.inline(h.from, h.to, { class: `comment-mark${c.id === active ? ' active' : ''}${c.resolved ? ' resolved' : ''}`, 'data-comment': c.id }));
  }
  return DecorationSet.create(doc, decos);
}

export const CommentMarks = Extension.create<{ docPath: () => string }>({
  name: 'commentMarks',
  addOptions() {
    return { docPath: () => '' };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: (_, s) => decorate(s.doc, this.options.docPath()),
          apply: (tr, old, _o, s) => (tr.docChanged || tr.getMeta(key) ? decorate(s.doc, this.options.docPath()) : old.map(tr.mapping, tr.doc)),
        },
        props: {
          decorations: (s) => key.getState(s),
          handleClick: (_v, _p, ev) => {
            const el = (ev.target as HTMLElement).closest?.('[data-comment]') as HTMLElement | null;
            if (!el) return false;
            useComments.setState({ active: el.dataset.comment! });
            useStore.getState().set({ inspectorOpen: true, inspectorTab: 'comments' });
            return false;
          },
        },
      }),
    ];
  },
  onCreate() {
    this.storage.unsub = useComments.subscribe(() => {
      if (!this.editor.isDestroyed) this.editor.view.dispatch(this.editor.state.tr.setMeta(key, true));
    });
    // Comments may have loaded between plugin state initialization and this subscription.
    this.editor.view.dispatch(this.editor.state.tr.setMeta(key, true));
  },
  onDestroy() {
    (this.storage.unsub as (() => void) | undefined)?.();
  },
  addStorage() {
    return { unsub: undefined as undefined | (() => void) };
  },
  addKeyboardShortcuts() {
    return { 'Mod-Alt-m': () => (void addCommentFromSelection(this.editor), true) };
  },
});
