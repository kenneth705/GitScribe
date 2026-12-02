// Scrivener's "Scrivenings": every document in a folder (and its sub-folders) shown as one
// continuous page. Each section is still its own Markdown file and saves on its own.
import { useEffect, useState } from 'react';
import { EditorContent } from '@tiptap/react';
import { api } from './api';
import { useStore } from './store';
import { DOC_TYPE_MAP } from '../../core/doctypes';
import { useMarkdownEditor, useStandaloneSave } from './useMarkdownEditor';
import { Toolbar } from './Editor';
import type { BinderNode, Doc } from '../../core/types';

type Item = { kind: 'heading'; node: BinderNode; depth: number } | { kind: 'doc'; node: BinderNode };

function flatten(folder: BinderNode, depth = 0, out: Item[] = []): Item[] {
  for (const c of folder.children ?? []) {
    if (c.kind === 'folder') {
      out.push({ kind: 'heading', node: c, depth });
      flatten(c, depth + 1, out);
    } else out.push({ kind: 'doc', node: c });
  }
  return out;
}

export function Scrivenings({ folder }: { folder: BinderNode }) {
  const items = flatten(folder);
  const docCount = items.filter((i) => i.kind === 'doc').length;
  return (
    <>
      <Toolbar />
      <div className="editor-scroll">
        <div className="scriv">
          {docCount === 0 && <p className="hint">No documents in this folder yet.</p>}
          {items.map((it) =>
            it.kind === 'heading' ? (
              <div key={it.node.path} className="scriv-folder" style={{ fontSize: Math.max(16, 22 - it.depth * 3) }}>
                📁 {it.node.title}
              </div>
            ) : (
              <Section key={it.node.path} node={it.node} />
            ),
          )}
        </div>
      </div>
    </>
  );
}

function Section({ node }: { node: BinderNode }) {
  const [doc, setDoc] = useState<Doc | null>(null);
  useEffect(() => {
    void api.readDoc(node.path).then(setDoc, () => setDoc(null));
  }, [node.path]);
  return (
    <section className="scriv-section">
      <div className="scriv-divider">
        <span>{DOC_TYPE_MAP[node.type]?.icon ?? '📄'}</span>
        <button title="Open on its own" onClick={() => void useStore.getState().select(node.path, 'doc')}>
          {node.title}
        </button>
        {node.status === 'Locked' && <span title="Locked: can't be edited">🔒</span>}
      </div>
      {doc && <SectionEditor doc={doc} />}
    </section>
  );
}

function SectionEditor({ doc }: { doc: Doc }) {
  const saver = useStandaloneSave(doc.path);
  const locked = doc.meta.status === 'Locked';
  const editor = useMarkdownEditor({ docPath: doc.path, body: doc.body, version: 1, onChange: locked ? () => {} : saver.change, onBlur: () => void saver.flush(), placeholder: 'Empty. Click to write…' });
  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.setEditable(!locked);
  }, [editor, locked]);
  return <EditorContent editor={editor} />;
}
