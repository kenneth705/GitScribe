import { api, isMac } from './api';
import { useState } from 'react';
import { useStore } from './store';
import { CompileDialog } from './Compile';

const SYNC_LABEL: Record<string, string> = {
  'no-remote': 'Connect GitHub',
  synced: 'Synced',
  ahead: 'Sync',
  dirty: 'Sync',
  offline: 'Offline',
  error: 'Sync',
  syncing: 'Syncing…',
};

export function TopBar() {
  const project = useStore((s) => s.project)!;
  const selected = useStore((s) => s.selected);
  const view = useStore((s) => s.view);
  const sync = useStore((s) => s.sync);
  const theme = useStore((s) => s.theme);
  const focus = useStore((s) => s.focusMode);
  const inspectorOpen = useStore((s) => s.inspectorOpen);
  const set = useStore((s) => s.set);

  const isFolder = selected?.kind === 'folder';
  const [compiling, setCompiling] = useState(false);
  const syncTitle =
    sync.state === 'no-remote'
      ? 'Connect this project to a GitHub repository'
      : sync.state === 'ahead'
        ? `${sync.commits} ${sync.commits === 1 ? 'change' : 'changes'} not yet on GitHub`
        : sync.state === 'error' || sync.state === 'offline'
          ? sync.message
          : sync.state === 'dirty'
            ? 'You have changes that are not on GitHub yet'
            : 'Everything is backed up on GitHub';

  return (
    <div className={`topbar ${isMac() ? 'mac' : ''}`}>
      <button className="icon-btn" title="Close project" onClick={() => void useStore.getState().setProject(null).then(() => api.closeProject())}>
        ⌂
      </button>
      <span className="project-name">{project.settings.name}</span>
      <div className="spacer" />
      <div className="segmented" role="tablist" aria-label="View">
        <button className={view === 'editor' ? 'on' : ''} disabled={isFolder} onClick={() => set({ view: 'editor' })}>
          Editor
        </button>
        <button className={view === 'corkboard' ? 'on' : ''} disabled={!isFolder} onClick={() => set({ view: 'corkboard' })}>
          Corkboard
        </button>
        <button className={view === 'outliner' ? 'on' : ''} disabled={!isFolder} onClick={() => set({ view: 'outliner' })}>
          Outliner
        </button>
        <button
          className={view === 'scrivenings' ? 'on' : ''}
          disabled={!isFolder}
          title="Edit every document in this folder as one continuous page"
          onClick={() => set({ view: 'scrivenings' })}
        >
          Scrivenings
        </button>
      </div>
      <div className="spacer" />
      <button className={`icon-btn ${focus ? 'on' : ''}`} title="Focus mode (⇧⌘F)" onClick={() => set({ focusMode: !focus })}>
        ◎
      </button>
      <button className={`icon-btn ${inspectorOpen ? 'on' : ''}`} title="Inspector (⌥⌘I)" onClick={() => set({ inspectorOpen: !inspectorOpen })}>
        ▤
      </button>
      <button className="icon-btn" title={theme === 'dark' ? 'Light theme' : 'Dark theme'} onClick={() => useStore.getState().setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? '☀︎' : '☾'}
      </button>
      <button className="btn ghost" title="Compile to PDF, Word, a Lore Wiki, game data…" onClick={() => setCompiling(true)}>
        📦 Compile
      </button>
      {compiling && <CompileDialog onClose={() => setCompiling(false)} />}
      <button className="icon-btn" title="Settings" onClick={() => set({ settingsOpen: true })}>
        ⚙︎
      </button>
      <button
        className="btn sync-btn"
        title={syncTitle}
        disabled={sync.state === 'syncing'}
        onClick={() => (sync.state === 'no-remote' ? set({ settingsOpen: true }) : void useStore.getState().runSync())}
      >
        <span className={`dot ${sync.state}`} />
        {SYNC_LABEL[sync.state]}
      </button>
    </div>
  );
}
