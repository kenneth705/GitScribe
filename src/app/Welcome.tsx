import { useState } from 'react';
import { api } from './api';
import { useStore } from './store';

export function Welcome() {
  const app = useStore((s) => s.app)!;
  const setProject = useStore((s) => s.setProject);
  const toast = useStore((s) => s.toast);
  const [mode, setMode] = useState<'home' | 'create' | 'clone'>('home');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<Awaited<ReturnType<typeof api.openProject>> | null>) => {
    setBusy(true);
    try {
      const p = await fn();
      if (p) await setProject(p);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const forget = async (dir: string) => {
    await api.forgetRecent(dir);
    useStore.getState().set({ app: await api.appState() });
  };

  return (
    <div className="welcome">
      <div className="welcome-card">
        <div className="welcome-hero">
          <h1>GitScribe</h1>
          <p className="tag">Write your game's story: lore, characters, quests and dialogue. Saved as plain text and backed up to GitHub.</p>

          {mode === 'home' && (
            <div className="welcome-actions">
              <button className="big-action" onClick={() => setMode('create')}>
                <div className="ic">✨</div>
                <div>
                  <b>New project</b>
                  <span>Start a fresh game-writing project on this computer</span>
                </div>
              </button>
              <button className="big-action" onClick={() => setMode('clone')}>
                <div className="ic">☁️</div>
                <div>
                  <b>Download from GitHub</b>
                  <span>Get a project your team already started</span>
                </div>
              </button>
              <button className="big-action" disabled={busy} onClick={() => run(() => api.openProjectDialog())}>
                <div className="ic">📂</div>
                <div>
                  <b>Open a folder</b>
                  <span>Open a GitScribe project that's already on this computer</span>
                </div>
              </button>
            </div>
          )}

          {mode === 'create' && (
            <form
              className="welcome-actions"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) void run(() => api.createProject(name.trim()));
              }}
            >
              <label className="label" htmlFor="pname">
                Project name
              </label>
              <input id="pname" className="field" autoFocus placeholder="e.g. Lanternfall" value={name} onChange={(e) => setName(e.target.value)} />
              <p className="hint">Next you'll choose a folder to keep it in. You can connect it to GitHub later in Settings.</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn ghost" onClick={() => setMode('home')}>
                  Back
                </button>
                <button className="btn primary" disabled={!name.trim() || busy}>
                  Choose folder & create
                </button>
              </div>
            </form>
          )}

          {mode === 'clone' && (
            <form
              className="welcome-actions"
              onSubmit={(e) => {
                e.preventDefault();
                if (url.trim()) void run(() => api.cloneProject(url.trim()));
              }}
            >
              <label className="label" htmlFor="purl">
                GitHub repository address
              </label>
              <input id="purl" className="field" autoFocus placeholder="https://github.com/studio/game-writing" value={url} onChange={(e) => setUrl(e.target.value)} />
              {!app.hasToken && (
                <p className="hint">
                  Private repository? Add your GitHub access token in{' '}
                  <a href="#" onClick={(e) => (e.preventDefault(), useStore.getState().set({ settingsOpen: true }))}>
                    Settings
                  </a>{' '}
                  first.
                </p>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn ghost" onClick={() => setMode('home')}>
                  Back
                </button>
                <button className="btn primary" disabled={!/^https:\/\//.test(url.trim()) || busy}>
                  {busy ? 'Downloading…' : 'Choose folder & download'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="welcome-recent">
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
            <span className="label" style={{ flex: 1, margin: 0 }}>
              Recent projects
            </span>
            <button className="icon-btn" title="Settings" onClick={() => useStore.getState().set({ settingsOpen: true })}>
              ⚙︎
            </button>
          </div>
          {app.recent.length === 0 && <p className="hint">Nothing yet. Your projects will show up here.</p>}
          {app.recent.map((dir) => (
            <button key={dir} className="recent-item" onClick={() => run(() => api.openProject(dir))}>
              <span>📘</span>
              <span style={{ minWidth: 0 }}>
                <div>{dir.split(/[\\/]/).pop()}</div>
                <div className="p">{dir}</div>
              </span>
              <span
                className="x icon-btn"
                title="Remove from list"
                onClick={(e) => {
                  e.stopPropagation();
                  void forget(dir);
                }}
              >
                ✕
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
