// Extra panels shown above the text for some document types:
// - PinBoard: numbered pins on an image (environmental storytelling, location maps).
// - MoodGrid: the images in a mood board laid out as a grid.
import { useRef, useState } from 'react';
import { api } from './api';
import { useStore } from './store';
import { toDisplaySrc } from './paths';
import { ask } from './Prompt';
import type { Doc } from '../../core/types';

export type Pin = { x: number; y: number; note: string };

const asPins = (v: unknown): Pin[] =>
  Array.isArray(v)
    ? v
        .filter((p) => p && typeof p === 'object')
        .map((p) => ({ x: Number((p as Pin).x) || 0, y: Number((p as Pin).y) || 0, note: String((p as Pin).note ?? '') }))
    : [];

const round = (n: number) => Math.round(n * 10) / 10;

export function PinBoard({ doc }: { doc: Doc }) {
  const image = typeof doc.meta.image === 'string' ? doc.meta.image : '';
  const pins = asPins(doc.meta.pins);
  const [active, setActive] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; moved: boolean } | null>(null);
  const setMeta = useStore((s) => s.setMeta);
  const setPins = (next: Pin[]) => setMeta({ pins: next });

  const pick = async () => {
    const [img] = await api.pickImages(doc.path);
    if (img) setMeta({ image: img.link });
  };

  if (!image) {
    return (
      <div className="pin-empty" onClick={() => void pick()}>
        <b>📍 Pin clues on an image</b>
        <span>Add concept art, a screenshot or a map, then click on it to drop numbered pins for props, clues and story beats.</span>
        <span className="btn">Choose image…</span>
      </div>
    );
  }

  const posFrom = (e: React.PointerEvent | React.MouseEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: round(((e.clientX - r.left) / r.width) * 100), y: round(((e.clientY - r.top) / r.height) * 100) };
  };

  return (
    <div className="pinboard">
      <div className="pinboard-head">
        <span>📍 {pins.length} pin{pins.length === 1 ? '' : 's'}</span>
        <span className="hint">Click the image to add a pin · drag pins to move them</span>
        <span style={{ flex: 1 }} />
        <button className="btn ghost" onClick={() => void pick()}>
          Change image
        </button>
        <button className="btn ghost" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? 'Show' : 'Hide'}
        </button>
      </div>
      {!collapsed && (
        <>
          <div
            ref={wrap}
            className="pin-image"
            onClick={async (e) => {
              if ((e.target as HTMLElement).closest('.pin')) return;
              const p = posFrom(e);
              const note = await ask(`What's at pin ${pins.length + 1}?`, '', { placeholder: 'e.g. Overturned cot: the guard left in a hurry', okLabel: 'Add pin' });
              if (note === null) return;
              setPins([...pins, { ...p, note: note.trim() }]);
              setActive(pins.length);
            }}
          >
            <img src={toDisplaySrc(doc.path, image)} alt="" draggable={false} />
            {pins.map((p, i) => (
              <button
                key={i}
                className={`pin ${active === i ? 'on' : ''}`}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                title={p.note || `Pin ${i + 1}`}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { i, moved: false };
                }}
                onPointerMove={(e) => {
                  if (drag.current?.i !== i || !(e.buttons & 1)) return;
                  drag.current.moved = true;
                  const pos = posFrom(e);
                  e.currentTarget.style.left = `${Math.min(100, Math.max(0, pos.x))}%`;
                  e.currentTarget.style.top = `${Math.min(100, Math.max(0, pos.y))}%`;
                }}
                onPointerUp={(e) => {
                  const d = drag.current;
                  drag.current = null;
                  if (d?.moved) {
                    const pos = posFrom(e);
                    setPins(pins.map((q, j) => (j === i ? { ...q, x: Math.min(100, Math.max(0, pos.x)), y: Math.min(100, Math.max(0, pos.y)) } : q)));
                  } else setActive(active === i ? null : i);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          {pins.length > 0 && (
            <ol className="pin-list">
              {pins.map((p, i) => (
                <li key={i} className={active === i ? 'on' : ''} onMouseEnter={() => setActive(i)}>
                  <span className="n">{i + 1}</span>
                  <input className="field" value={p.note} placeholder="Describe this clue…" onChange={(e) => setPins(pins.map((q, j) => (j === i ? { ...q, note: e.target.value } : q)))} />
                  <button className="icon-btn" title="Remove pin" onClick={() => setPins(pins.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}

const IMG = /!\[([^\]]*)\]\(([^)\s]+)/g;

export function MoodGrid({ doc, onEdit }: { doc: Doc; onEdit: () => void }) {
  const images = [...doc.body.matchAll(IMG)].map((m) => ({ alt: m[1], src: toDisplaySrc(doc.path, m[2]) }));
  const [big, setBig] = useState<string | null>(null);
  const add = async (files: File[]) => {
    const s = useStore.getState();
    let body = s.doc!.body.replace(/\s+$/, '');
    for (const f of files) {
      const img = await api.importImage(doc.path, new Uint8Array(await f.arrayBuffer()), f.name);
      body += `\n\n![${f.name.replace(/\.[^.]+$/, '')}](${img.link})`;
    }
    s.replaceDoc({ ...s.doc!, body: body + '\n' });
  };
  return (
    <div
      className="mood"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'));
        if (files.length) {
          e.preventDefault();
          e.stopPropagation();
          void add(files);
        }
      }}
    >
      {images.length === 0 ? (
        <div className="pin-empty" onClick={onEdit}>
          <b>🖼️ Empty mood board</b>
          <span>Drag reference images here, or switch to Text and paste them in.</span>
        </div>
      ) : (
        <div className="mood-grid">
          {images.map((im, i) => (
            <figure key={i} onClick={() => setBig(im.src)}>
              <img src={im.src} alt={im.alt} />
              {im.alt && <figcaption>{im.alt}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      {big && (
        <div className="modal-back" onClick={() => setBig(null)}>
          <img src={big} alt="" className="lightbox" />
        </div>
      )}
    </div>
  );
}
