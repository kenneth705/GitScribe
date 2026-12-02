// In-app replacement for window.prompt(), which Electron does not support.
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';

type Req = { title: string; value: string; placeholder?: string; okLabel?: string; resolve: (v: string | null) => void };
const usePrompt = create<{ req: Req | null }>(() => ({ req: null }));

export function ask(title: string, value = '', opts: { placeholder?: string; okLabel?: string } = {}): Promise<string | null> {
  return new Promise((resolve) => usePrompt.setState({ req: { title, value, ...opts, resolve } }));
}

export function PromptDialog() {
  const req = usePrompt((s) => s.req);
  const [value, setValue] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (req) {
      setValue(req.value);
      setTimeout(() => input.current?.select(), 0);
    }
  }, [req]);
  if (!req) return null;
  const done = (v: string | null) => {
    usePrompt.setState({ req: null });
    req.resolve(v);
  };
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && done(null)}>
      <form
        className="modal"
        style={{ width: 'min(420px, 92vw)' }}
        onSubmit={(e) => {
          e.preventDefault();
          done(value);
        }}
      >
        <div className="body">
          <label className="label">{req.title}</label>
          <input ref={input} className="field" autoFocus value={value} placeholder={req.placeholder} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && done(null)} />
        </div>
        <footer>
          <button type="button" className="btn ghost" onClick={() => done(null)}>
            Cancel
          </button>
          <button className="btn primary">{req.okLabel ?? 'OK'}</button>
        </footer>
      </form>
    </div>
  );
}
