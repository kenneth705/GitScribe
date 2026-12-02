// Compile dialog: pick a format and the folders to include, then build the output.
import { useState } from 'react';
import { api } from './api';
import { useStore } from './store';
import type { CompileFormat } from '../../core/compile';

const FORMATS: { id: CompileFormat; icon: string; name: string; desc: string }[] = [
  { id: 'pdf', icon: '📕', name: 'PDF', desc: 'A print-ready book of the chosen folders.' },
  { id: 'docx', icon: '📘', name: 'Word', desc: 'Editable .docx for producers, editors and VO scripts.' },
  { id: 'html', icon: '🌐', name: 'Web page', desc: 'One self-contained .html file, images included.' },
  { id: 'markdown', icon: '📝', name: 'Markdown', desc: 'One .md file plus its images, in a folder.' },
  { id: 'wiki', icon: '🗺️', name: 'Lore Wiki', desc: 'A browsable website of your world. Open index.html, no server needed.' },
  { id: 'gamedata', icon: '🎮', name: 'Game data', desc: 'Every dialogue as Yarn, Ink and JSON, plus string tables as CSV and JSON.' },
];

const NOT_BY_DEFAULT = ['Ideas', 'Research'];

export function CompileDialog({ onClose }: { onClose: () => void }) {
  const binder = useStore((s) => s.binder);
  const folders = (binder?.children ?? []).filter((c) => c.kind === 'folder');
  const [format, setFormat] = useState<CompileFormat>('pdf');
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(folders.map((f) => f.path).filter((p) => !NOT_BY_DEFAULT.includes(p))));
  const [titlePage, setTitlePage] = useState(true);
  const [synopsis, setSynopsis] = useState(false);
  const [pageBreaks, setPageBreaks] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ path: string; docs: number } | null>(null);
  const bookish = format !== 'wiki' && format !== 'gamedata';

  const run = async () => {
    setBusy(true);
    try {
      await useStore.getState().flush();
      const order = folders.map((f) => f.path).filter((p) => chosen.has(p));
      const res = await api.compile({ format, folders: order, titlePage, synopsis, pageBreaks });
      if (res) setDone(res);
    } catch (e) {
      useStore.getState().toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const count = (path: string) => {
    let n = 0;
    const walk = (x: (typeof folders)[number]) => {
      for (const c of x.children ?? []) c.kind === 'doc' ? n++ : walk(c);
    };
    const f = folders.find((x) => x.path === path);
    if (f) walk(f);
    return n;
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal compile" role="dialog" aria-label="Compile">
        <header>
          <h2>Compile</h2>
          <button className="icon-btn" onClick={onClose} disabled={busy}>
            ✕
          </button>
        </header>
        {done ? (
          <div className="body compile-done">
            <div style={{ fontSize: 40 }}>✅</div>
            <h3>Compiled {done.docs} documents</h3>
            <code>{done.path}</code>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button className="btn primary" onClick={() => void api.openFile(done.path)}>
                Open
              </button>
              <button className="btn" onClick={() => void api.showFile(done.path)}>
                Show in folder
              </button>
              <button className="btn ghost" onClick={() => setDone(null)}>
                Compile something else
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="body">
              <section>
                <h3>Format</h3>
                <div className="formats">
                  {FORMATS.map((f) => (
                    <button key={f.id} className={`format ${format === f.id ? 'on' : ''}`} onClick={() => setFormat(f.id)}>
                      <span className="fi">{f.icon}</span>
                      <b>{f.name}</b>
                      <span>{f.desc}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <h3>Include</h3>
                <div className="folder-picks">
                  {folders.map((f) => (
                    <label key={f.path} className="check">
                      <input
                        type="checkbox"
                        checked={chosen.has(f.path)}
                        onChange={() =>
                          setChosen((s) => {
                            const n = new Set(s);
                            if (n.has(f.path)) n.delete(f.path);
                            else n.add(f.path);
                            return n;
                          })
                        }
                      />
                      📁 {f.title} <span className="hint">({count(f.path)})</span>
                    </label>
                  ))}
                </div>
              </section>
              {bookish && (
                <section>
                  <h3>Options</h3>
                  <div className="folder-picks">
                    <label className="check">
                      <input type="checkbox" checked={titlePage} onChange={() => setTitlePage(!titlePage)} /> Title page and contents
                    </label>
                    <label className="check">
                      <input type="checkbox" checked={synopsis} onChange={() => setSynopsis(!synopsis)} /> Show synopses
                    </label>
                    {(format === 'pdf' || format === 'docx' || format === 'html') && (
                      <label className="check">
                        <input type="checkbox" checked={pageBreaks} onChange={() => setPageBreaks(!pageBreaks)} /> New page for each top folder
                      </label>
                    )}
                  </div>
                </section>
              )}
            </div>
            <footer>
              <button className="btn ghost" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy || chosen.size === 0} onClick={() => void run()}>
                {busy ? 'Compiling…' : `Compile ${FORMATS.find((f) => f.id === format)!.name}`}
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
