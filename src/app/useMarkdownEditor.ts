// One TipTap editor bound to one Markdown document. Used by the main editor, each section of
// Scrivenings, and the split pane. Handles image paste/drop and image-path rewriting.
import { useEffect, useRef } from 'react';
import { useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { Markdown } from '@tiptap/markdown';
import { WikiLinks } from './wikiLinks';
import { CommentMarks } from './comments';
import { api } from './api';
import { standaloneSaves, useStore } from './store';
import { markdownFromDisplay, markdownToDisplay, toDisplaySrc } from './paths';

export const IMAGE_TYPES = /^image\/(png|jpe?g|gif|webp|svg\+xml|avif|bmp)$/;

export async function insertImageFiles(editor: Editor, docPath: string, files: File[], pos?: number) {
  const s = useStore.getState();
  for (const f of files) {
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      const img = await api.importImage(docPath, data, f.name || 'image.png');
      if (img.large) s.toast(`“${f.name}” is ${(img.bytes / 1048576).toFixed(1)} MB. Large images make the project slow to sync; consider resizing.`, 'info');
      const node = { type: 'image', attrs: { src: toDisplaySrc(docPath, img.link), alt: f.name.replace(/\.[^.]+$/, '') } };
      if (pos != null) editor.chain().focus().insertContentAt(pos, node).run();
      else editor.chain().focus().insertContent(node).run();
    } catch (e) {
      s.toast(`Couldn't add image: ${(e as Error).message}`, 'error');
    }
  }
}

export async function pickImagesInto(editor: Editor | null, docPath: string) {
  const imgs = await api.pickImages(docPath);
  for (const img of imgs) editor?.chain().focus().insertContent({ type: 'image', attrs: { src: toDisplaySrc(docPath, img.link) } }).run();
}

type Opts = {
  docPath: string;
  body: string;
  /** Change this to force-reload `body` into the editor (doc switched or restored). */
  version: number;
  onChange: (markdown: string) => void;
  /** Called when the editor loses focus (standalone sections save right away). */
  onBlur?: () => void;
  placeholder?: string;
};

export function useMarkdownEditor({ docPath, body, version, onChange, onBlur, placeholder = 'Start writing…' }: Opts) {
  const pathRef = useRef(docPath);
  pathRef.current = docPath;
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const blurRef = useRef(onBlur);
  blurRef.current = onBlur;
  const loading = useRef(false);
  const editorRef = useRef<Editor | null>(null);

  const editor = useEditor(
    {
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
        Image.configure({ allowBase64: false }),
        Placeholder.configure({ placeholder }),
        Markdown,
        WikiLinks,
        CommentMarks.configure({ docPath: () => pathRef.current }),
      ],
      editorProps: {
        attributes: { spellcheck: 'true' },
        handlePaste: (_view, event) => {
          const files = [...(event.clipboardData?.files ?? [])].filter((f) => IMAGE_TYPES.test(f.type));
          if (!files.length || !editorRef.current) return false;
          event.preventDefault();
          void insertImageFiles(editorRef.current, pathRef.current, files);
          return true;
        },
        handleDrop: (view, event) => {
          const files = [...(event.dataTransfer?.files ?? [])].filter((f) => IMAGE_TYPES.test(f.type));
          if (!files.length || !editorRef.current) return false;
          event.preventDefault();
          const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
          void insertImageFiles(editorRef.current, pathRef.current, files, pos);
          return true;
        },
      },
      onUpdate: ({ editor }) => {
        if (loading.current) return;
        changeRef.current(markdownFromDisplay(pathRef.current, editor.getMarkdown()));
      },
      onBlur: () => blurRef.current?.(),
      onFocus: ({ editor }) => {
        useStore.getState().set({ activeEditor: { editor, docPath: pathRef.current } });
      },
    },
    [],
  );
  editorRef.current = editor;

  useEffect(() => {
    if (!editor) return;
    loading.current = true;
    editor.commands.setContent(markdownToDisplay(docPath, body), { contentType: 'markdown', emitUpdate: false });
    loading.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, version]);

  useEffect(
    () => () => {
      const a = useStore.getState().activeEditor;
      if (a && a.editor === editorRef.current) useStore.getState().set({ activeEditor: null });
    },
    [],
  );

  return editor;
}

/**
 * A document edited outside the main store (Scrivenings sections, the split pane).
 * Loads it, saves changes after a short pause, and saves immediately on unmount.
 */
export function useStandaloneSave(docPath: string) {
  const pending = useRef<{ body: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const p = pending.current;
    pending.current = null;
    if (!p) return Promise.resolve();
    const job = (async () => {
      try {
        const doc = await api.readDoc(docPath);
        await api.saveDoc({ ...doc, body: p.body });
        useStore.getState().noteWords(doc.body, p.body);
        useStore.getState().set({ contentStamp: useStore.getState().contentStamp + 1 });
      } catch (e) {
        useStore.getState().toast(`Couldn't save: ${(e as Error).message}`, 'error');
      }
    })();
    standaloneSaves.add(job);
    void job.finally(() => standaloneSaves.delete(job));
    return job;
  };

  useEffect(
    () => () => {
      void flush();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [docPath],
  );

  return {
    change(body: string) {
      pending.current = { body };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 800);
    },
    flush,
  };
}
