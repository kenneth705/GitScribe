import { useEffect, useState } from 'react';
import { api } from './api';
import { useStore } from './store';

const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

export function Settings() {
  const app = useStore((s) => s.app)!;
  const project = useStore((s) => s.project);
  const close = () => useStore.getState().set({ settingsOpen: false });
  const [name, setName] = useState(app.author?.name ?? '');
  const [email, setEmail] = useState(app.author?.email ?? '');
  const [token, setToken] = useState('');
  const [remote, setRemote] = useState(project?.remote ?? '');
  const [busy, setBusy] = useState(false);
  const s = useStore.getState;

  // Esc closes the dialog like Cancel (nothing is saved).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      if (name.trim() || email.trim()) await api.setAuthor({ name: name.trim() || 'Writer', email: email.trim() || 'writer@gitscribe.local' });
      if (token.trim()) await api.setToken(token.trim());
      if (project && remote.trim() !== (project.remote ?? '')) {
        if (remote.trim() && !/^https:\/\//.test(remote.trim())) throw new Error('The repository address should start with https://');
        await api.setRemote(remote.trim());
        s().set({ project: await api.projectInfo() });
      }
      s().set({ app: await api.appState(), settingsOpen: false });
      void s().refreshSync();
      s().toast('Settings saved.', 'success');
    } catch (e) {
      s().toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal" role="dialog" aria-label="Settings">
        <header>
          <h2>Settings</h2>
          <button className="icon-btn" onClick={close}>
            ✕
          </button>
        </header>
        <div className="body">
          <section>
            <h3>You</h3>
            <p className="hint" style={{ marginTop: 0 }}>
              Your name appears next to your changes in the history.
            </p>
            <div className="row2">
              <input className="field" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
              <input className="field" placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </section>

          <section>
            <h3>
              GitHub access {app.hasToken && <span className="ok-text">· connected</span>}
            </h3>
            <input
              className="field"
              type="password"
              autoComplete="off"
              placeholder={app.hasToken ? 'Paste a new token to replace the saved one' : 'Paste your GitHub access token'}
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
            <ol className="steps">
              <li>
                Open{' '}
                <a href="#" onClick={(e) => (e.preventDefault(), void api.openExternal(TOKEN_URL))}>
                  GitHub → New fine-grained token
                </a>
                .
              </li>
              <li>Under “Repository access”, choose only your writing repository.</li>
              <li>
                Under “Permissions → Contents”, choose <b>Read and write</b>.
              </li>
              <li>Generate it, copy it, and paste it above.</li>
            </ol>
            <p className="hint">The token is stored encrypted by your computer's keychain and never written to the project.</p>
            {app.hasToken && (
              <button className="btn ghost danger" onClick={async () => (await api.setToken(null), s().set({ app: await api.appState() }))}>
                Forget saved token
              </button>
            )}
          </section>

          {project && (
            <section>
              <h3>This project's GitHub repository</h3>
              <input className="field" placeholder="https://github.com/studio/game-writing.git" value={remote} onChange={(e) => setRemote(e.target.value)} />
              <p className="hint">Create an empty repository on GitHub, paste its address here, then press Sync.</p>
            </section>
          )}
        </div>
        <footer>
          <button className="btn ghost" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy} onClick={() => void save()}>
            Save
          </button>
        </footer>
      </div>
    </div>
  );
}
