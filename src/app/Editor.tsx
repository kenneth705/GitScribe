import { useEffect, useState } from 'react';
import { EditorContent, type Editor } from '@tiptap/react';
import { useStore } from './store';
import { docType } from '../../core/doctypes';
import { countWords } from '../../core/doc';
import { IMAGE_TYPES, insertImageFiles, pickImagesInto, useMarkdownEditor } from './useMarkdownEditor';
import { SplitPane } from './SplitPane';
import { ask } from './Prompt';
import { MoodGrid, PinBoard } from './DocExtras';
import { DialogueView } from './dialogue/DialogueView';
import { StringTableView } from './StringTableView';
import { addCommentFromSelection } from './comments';

export function EditorPane() {
  const doc = useStore((s) => s.doc);
  const selected = useStore((s) => s.selected);
  const focus = useStore((s) => s.focusMode);
  const split = useStore((s) => s.split);
  if (!doc || selected?.kind !== 'doc') {
    return (
      <main className="main">
        <div className="empty">
          <div>
            <div style={{ fontSize: 34 }}>🪶</div>
            <h3>Nothing open</h3>
            <p>Pick a document in the binder, or press “+ New” to start writing.</p>
          </div>
        </div>
      </main>
    );
  }
  // Dialogue scripts and string tables get purpose-built editors instead of rich text.
  if (doc.meta.type === 'dialogue' || doc.meta.type === 'strings') {
    const t = docType(doc.meta.type);
    return (
      <main className="main">
        {doc.meta.status === 'Locked' && (
          <div style={{ padding: '10px 20px 0', background: 'var(--paper)' }}>
            <LockedBanner />
          </div>
        )}
        <div className="special-head">
          <TitleInput key={doc.path} />
          <span className="doc-type">
            {t.icon} {t.name}
            {doc.meta.status ? <> · {String(doc.meta.status)}</> : null}
          </span>
        </div>
        {doc.meta.type === 'dialogue' ? <DialogueView key={doc.path} /> : <StringTableView key={doc.path} />}
      </main>
    );
  }
  return (
    <main className={`main ${focus ? 'focus' : ''}`}>
      {!focus && <Toolbar />}
      <div className={`editor-row ${split && !focus ? 'split' : ''}`}>
        <DocEditor key={String(doc.meta.id)} />
        {split && !focus && <SplitPane key={split} path={split} />}
      </div>
    </main>
  );
}

/** Wraps an editor's scroll area so image files dropped anywhere on the page are accepted. */
export function DropZone({ editor, docPath, children, className = '' }: { editor: Editor | null; docPath: string; children: React.ReactNode; className?: string }) {
  const [dragging, setDragging] = useState(false);
  return (
    <div
      className={`editor-scroll ${className} ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        if ([...e.dataTransfer.items].some((i) => i.kind === 'file')) {
          e.preventDefault();
          if (!dragging) setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        setDragging(false);
        const files = [...e.dataTransfer.files].filter((f) => IMAGE_TYPES.test(f.type));
        if (files.length && editor && !(e.target as HTMLElement).closest('.ProseMirror, .mood')) {
          e.preventDefault();
          void insertImageFiles(editor, docPath, files, editor.state.doc.content.size);
        }
      }}
    >
      {children}
    </div>
  );
}

function DocEditor() {
  const doc = useStore((s) => s.doc)!;
  const docVersion = useStore((s) => s.docVersion);
  const editor = useMarkdownEditor({
    docPath: doc.path,
    body: doc.body,
    version: docVersion,
    onChange: (md) => useStore.getState().setBody(md),
  });

  // The main editor is the toolbar's default target.
  useEffect(() => {
    if (editor && !useStore.getState().activeEditor) useStore.getState().set({ activeEditor: { editor, docPath: doc.path } });
  }, [editor, doc.path, docVersion]);

  const locked = doc.meta.status === 'Locked';
  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.setEditable(!locked);
  }, [editor, locked]);

  const t = docType(doc.meta.type);
  const isMood = t.id === 'moodboard';
  const [moodMode, setMoodMode] = useState<'grid' | 'text'>('grid');
  const showPins = t.id === 'environment' || (t.id === 'location' && !!doc.meta.image);
  return (
    <DropZone editor={editor} docPath={doc.path}>
      <div className="page">
        {locked && <LockedBanner />}
        <TitleInput key={doc.path} />
        <div className="doc-type">
          <span>{t.icon}</span>
          {t.name}
          {doc.meta.status ? <> · {String(doc.meta.status)}</> : null}
          <TargetBadge body={doc.body} target={Number(doc.meta.target) || 0} />
          {isMood && (
            <span className="segmented" style={{ marginLeft: 'auto' }}>
              <button className={moodMode === 'grid' ? 'on' : ''} onClick={() => setMoodMode('grid')}>
                Grid
              </button>
              <button className={moodMode === 'text' ? 'on' : ''} onClick={() => setMoodMode('text')}>
                Text
              </button>
            </span>
          )}
        </div>
        {showPins && <PinBoard doc={doc} />}
        {isMood && moodMode === 'grid' && <MoodGrid doc={doc} onEdit={() => setMoodMode('text')} />}
        <div style={isMood && moodMode === 'grid' ? { display: 'none' } : undefined}>
          <EditorContent editor={editor} />
        </div>
      </div>
    </DropZone>
  );
}

export function LockedBanner() {
  return (
    <div className="locked-banner">
      🔒 This document is <b>Locked</b>, so it can't be edited. Change its status in Details to edit it again.
      <button className="btn ghost" onClick={() => useStore.getState().setMeta({ status: 'Approved' })}>
        Unlock
      </button>
    </div>
  );
}

export function TargetBadge({ body, target }: { body: string; target: number }) {
  if (!target) return null;
  const words = countWords(body);
  const pct = Math.min(100, Math.round((words / target) * 100));
  return (
    <span className="target-badge" title={`${words} of ${target} words`}>
      <span className="bar">
        <span style={{ width: `${pct}%` }} className={pct >= 100 ? 'done' : ''} />
      </span>
      {words}/{target}
    </span>
  );
}

function TitleInput() {
  const doc = useStore((s) => s.doc)!;
  const [value, setValue] = useState(doc.meta.title);
  useEffect(() => setValue(doc.meta.title), [doc.meta.title]);
  return (
    <input
      className="doc-title"
      value={value}
      placeholder="Untitled"
      onChange={(e) => {
        setValue(e.target.value);
        useStore.getState().setMeta({ title: e.target.value });
      }}
      onBlur={() => {
        // Renaming the file happens once, when the writer leaves the title field.
        if (value.trim()) void useStore.getState().renameSelected(value);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          (e.currentTarget.closest('.page')?.querySelector('.ProseMirror') as HTMLElement | null)?.focus();
        }
      }}
    />
  );
}

/** One toolbar that formats whichever editor last had focus (main, split pane or a Scrivenings section). */
export function Toolbar() {
  const active = useStore((s) => s.activeEditor);
  const editor = active?.editor ?? null;
  const [, force] = useState(0);
  useEffect(() => {
    if (!editor) return;
    const f = () => force((n) => n + 1);
    editor.on('selectionUpdate', f);
    editor.on('transaction', f);
    return () => {
      editor.off('selectionUpdate', f);
      editor.off('transaction', f);
    };
  }, [editor]);
  if (!editor || editor.isDestroyed) return <div className="toolbar" />;
  const b = (label: React.ReactNode, title: string, isOn: boolean, run: () => void) => (
    <button className={`icon-btn ${isOn ? 'on' : ''}`} title={title} onMouseDown={(e) => e.preventDefault()} onClick={run}>
      {label}
    </button>
  );
  const c = () => editor.chain().focus();
  return (
    <div className="toolbar">
      {b('¶', 'Paragraph', editor.isActive('paragraph'), () => c().setParagraph().run())}
      {b('H1', 'Heading 1', editor.isActive('heading', { level: 1 }), () => c().toggleHeading({ level: 1 }).run())}
      {b('H2', 'Heading 2', editor.isActive('heading', { level: 2 }), () => c().toggleHeading({ level: 2 }).run())}
      {b('H3', 'Heading 3', editor.isActive('heading', { level: 3 }), () => c().toggleHeading({ level: 3 }).run())}
      <span className="sep" />
      {b(<b>B</b>, 'Bold (⌘B)', editor.isActive('bold'), () => c().toggleBold().run())}
      {b(<i>I</i>, 'Italic (⌘I)', editor.isActive('italic'), () => c().toggleItalic().run())}
      {b(<u>U</u>, 'Underline (⌘U)', editor.isActive('underline'), () => c().toggleUnderline().run())}
      {b(<s>S</s>, 'Strikethrough', editor.isActive('strike'), () => c().toggleStrike().run())}
      <span className="sep" />
      {b('•', 'Bulleted list', editor.isActive('bulletList'), () => c().toggleBulletList().run())}
      {b('1.', 'Numbered list', editor.isActive('orderedList'), () => c().toggleOrderedList().run())}
      {b('❝', 'Quote', editor.isActive('blockquote'), () => c().toggleBlockquote().run())}
      {b('</>', 'Code block', editor.isActive('codeBlock'), () => c().toggleCodeBlock().run())}
      {b('—', 'Divider', false, () => c().setHorizontalRule().run())}
      <span className="sep" />
      {b('🔗', 'Link', editor.isActive('link'), async () => {
        const prev = editor.getAttributes('link').href as string | undefined;
        const url = await ask('Link address (leave empty to remove the link)', prev ?? 'https://');
        if (url === null) return;
        if (!url) c().unsetLink().run();
        else c().extendMarkRange('link').setLink({ href: url }).run();
      })}
      {b('🖼 Image', 'Add image (or paste / drag one in)', false, () => void pickImagesInto(editor, active!.docPath))}
      <span className="sep" />
      {b('↶', 'Undo', false, () => c().undo().run())}
      {b('↷', 'Redo', false, () => c().redo().run())}
      <span className="sep" />
      {b('💬', 'Comment on the selected text (⌥⌘M)', false, () => void addCommentFromSelection(editor))}
      <span style={{ flex: 1 }} />
      <SplitButton />
    </div>
  );
}

function SplitButton() {
  const split = useStore((s) => s.split);
  const selected = useStore((s) => s.selected);
  if (selected?.kind !== 'doc') return null;
  return (
    <button
      className={`icon-btn ${split ? 'on' : ''}`}
      style={{ width: 'auto', padding: '0 8px' }}
      title={split ? 'Close the split' : 'Split: right-click any document in the binder and choose “Open in split”'}
      onClick={() => {
        if (split) useStore.getState().set({ split: null });
        else useStore.getState().toast('Right-click a document in the binder and choose “Open in split”.', 'info');
      }}
    >
      ◫ {split ? 'Close split' : 'Split'}
    </button>
  );
}
