import { useEffect, useState } from 'react';
import { EditorContent } from '@tiptap/react';
import { api } from './api';
import { useStore } from './store';
import { docType } from '../../core/doctypes';
import { useMarkdownEditor, useStandaloneSave } from './useMarkdownEditor';
import { DropZone } from './Editor';
import type { Doc } from '../../core/types';

/** A second, fully editable document beside the main one (Scrivener's split editor). */
export function SplitPane({ path }: { path: string }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  useEffect(() => {
    api
      .readDoc(path)
      .then(setDoc)
      .catch((e) => {
        useStore.getState().toast((e as Error).message, 'error');
        useStore.getState().set({ split: null });
      });
  }, [path]);
  if (!doc) return <div className="split-pane" />;
  return <SplitEditor doc={doc} />;
}

function SplitEditor({ doc }: { doc: Doc }) {
  const saver = useStandaloneSave(doc.path);
  const locked = doc.meta.status === 'Locked';
  const editor = useMarkdownEditor({ docPath: doc.path, body: doc.body, version: 1, onChange: locked ? () => {} : saver.change, onBlur: () => void saver.flush() });
  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.setEditable(!locked);
  }, [editor, locked]);
  const t = docType(doc.meta.type);
  return (
    <div className="split-pane">
      <div className="split-head">
        <span>
          {t.icon} <b>{doc.meta.title}</b>
        </span>
        <span style={{ flex: 1 }} />
        <button
          className="icon-btn"
          title="Open this document in the main editor"
          onClick={async () => {
            await saver.flush();
            useStore.getState().set({ split: null });
            await useStore.getState().select(doc.path, 'doc');
          }}
        >
          ⤢
        </button>
        <button className="icon-btn" title="Close split" onClick={() => useStore.getState().set({ split: null })}>
          ✕
        </button>
      </div>
      <DropZone editor={editor} docPath={doc.path}>
        <div className="page compact">
          <EditorContent editor={editor} />
        </div>
      </DropZone>
    </div>
  );
}
