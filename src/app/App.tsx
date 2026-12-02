import { useEffect } from 'react';
import { standaloneSaves, useStore } from './store';
import { Welcome } from './Welcome';
import { TopBar } from './TopBar';
import { Binder } from './Binder';
import { EditorPane } from './Editor';
import { Inspector } from './Inspector';
import { FolderView } from './FolderView';
import { Settings } from './Settings';
import { StatusBar } from './StatusBar';
import { PromptDialog } from './Prompt';
import { WikiSuggest } from './WikiSuggest';
import { useProjectDocs } from './useProjectDocs';
import { Board } from './Boards';

// Exposed for end-to-end tests and debugging from DevTools.
(globalThis as unknown as { __gitscribe: typeof useStore }).__gitscribe = useStore;

export default function App() {
  const project = useStore((s) => s.project);
  const app = useStore((s) => s.app);
  const settingsOpen = useStore((s) => s.settingsOpen);

  useEffect(() => {
    void useStore.getState().boot();
    // Save everything (main editor, split pane, Scrivenings sections) before the app quits.
    window.gitscribe?.onFlushRequest?.(async () => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      await useStore.getState().flush();
      await Promise.all([...standaloneSaves]);
    });
    const onBlur = () => {
      void useStore.getState().flush().then(() => window.gitscribe?.blur());
    };
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const s = useStore.getState();
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const el = document.getElementById('project-search') as HTMLInputElement | null;
        el?.focus();
        el?.select();
      } else if (mod && e.key === 's') {
        e.preventDefault();
        void s.flush();
      } else if (mod && e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        s.set({ focusMode: !s.focusMode });
      } else if (e.key === 'Escape' && s.focusMode) {
        s.set({ focusMode: false });
      } else if (mod && e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        s.set({ inspectorOpen: !s.inspectorOpen });
      }
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKey);
    const t = setInterval(() => void useStore.getState().refreshSync(), 30_000);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKey);
      clearInterval(t);
    };
  }, []);

  if (!app) return null;
  return (
    <>
      {project ? <Workspace /> : <Welcome />}
      {settingsOpen && <Settings />}
      <PromptDialog />
      <WikiSuggest />
      <Toasts />
    </>
  );
}

function Workspace() {
  useProjectDocs(true); // keeps the link index warm for [[links]], backlinks and boards
  const selected = useStore((s) => s.selected);
  const view = useStore((s) => s.view);
  const focus = useStore((s) => s.focusMode);
  const inspectorOpen = useStore((s) => s.inspectorOpen);
  const board = useStore((s) => s.board);
  const showFolder = selected?.kind === 'folder' && view !== 'editor';
  const cls = focus ? 'workspace focus' : inspectorOpen && selected?.kind === 'doc' ? 'workspace' : 'workspace no-inspector';
  return (
    <div className="shell">
      <TopBar />
      <div className={cls}>
        {!focus && <Binder />}
        {board ? <Board /> : showFolder ? <FolderView /> : <EditorPane />}
        {!focus && inspectorOpen && selected?.kind === 'doc' && <Inspector />}
      </div>
      <StatusBar />
    </div>
  );
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="toasts" role="status">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
