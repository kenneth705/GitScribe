import { useEffect, useRef } from 'react';
import { DOC_TYPES } from '../../core/doctypes';

const GROUPS = ['Writing', 'Concept', 'Narrative', 'Characters', 'World', 'Dialogue', 'Quests', 'Text', 'Docs'] as const;

export function Popup({ x, y, onClose, className = '', children }: { x: number; y: number; onClose: () => void; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Parents pass a new onClose on every render; keep the latest in a ref so the listeners below
  // are registered once per menu. (Re-registering on each render used to leak a mousedown
  // listener when a render landed before the deferred add ran, and that stray listener then
  // closed every later menu on mousedown, so its buttons never got their click.)
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const el = ref.current;
    if (el) {
      // Keep the menu on screen.
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth - 8) el.style.left = `${Math.max(8, window.innerWidth - r.width - 8)}px`;
      if (r.bottom > window.innerHeight - 8) el.style.top = `${Math.max(8, window.innerHeight - r.height - 8)}px`;
    }
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) closeRef.current();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    // Deferred so the click that opened the menu doesn't immediately close it.
    const timer = setTimeout(() => window.addEventListener('mousedown', close), 0);
    window.addEventListener('keydown', esc);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, []);
  return (
    <div ref={ref} className={`menu ${className}`} style={{ left: x, top: y }}>
      {children}
    </div>
  );
}

/** The "+ New" menu: every document type, grouped the way a game writer thinks about them. */
export function NewDocMenu({ x, y, onPick, onFolder, onClose }: { x: number; y: number; onPick: (type: string) => void; onFolder: () => void; onClose: () => void }) {
  return (
    <Popup x={x} y={y} onClose={onClose} className="cols">
      {GROUPS.map((g) => (
        <div key={g}>
          <div className="group">{g}</div>
          {DOC_TYPES.filter((t) => t.group === g).map((t) => (
            <button key={t.id} onClick={() => (onPick(t.id), onClose())}>
              <span>{t.icon}</span>
              {t.name}
            </button>
          ))}
        </div>
      ))}
      <div>
        <div className="group">Organise</div>
        <button onClick={() => (onFolder(), onClose())}>
          <span>📁</span>Folder
        </button>
      </div>
    </Popup>
  );
}
