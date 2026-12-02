import { useMemo, useState } from 'react';
import { api } from './api';
import { findNode, useStore } from './store';
import { DOC_TYPE_MAP } from '../../core/doctypes';
import type { BinderNode } from '../../core/types';
import { Scrivenings } from './Scrivenings';

const baseName = (p: string) => p.slice(p.lastIndexOf('/') + 1);

export function FolderView() {
  const selected = useStore((s) => s.selected)!;
  const binder = useStore((s) => s.binder);
  const view = useStore((s) => s.view);
  const folder = findNode(binder, selected.path);
  if (!folder) return <main className="main" />;
  return (
    <main className="main">
      <div className="doc-head">
        <div className="crumbs">
          {selected.path.split('/').slice(0, -1).join(' › ')}
          {selected.path.includes('/') ? ' › ' : ''}
          <b>{folder.title}</b> · {folder.children?.length ?? 0} item(s)
        </div>
      </div>
      {view === 'outliner' ? <Outliner folder={folder} /> : view === 'scrivenings' ? <Scrivenings key={folder.path} folder={folder} /> : <Corkboard folder={folder} />}
    </main>
  );
}

function useLabelColors() {
  const labels = useStore((s) => s.project?.settings.labels);
  return useMemo(() => Object.fromEntries((labels ?? []).map((l) => [l.name, l.color])), [labels]);
}

function Corkboard({ folder }: { folder: BinderNode }) {
  const colors = useLabelColors();
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const items = folder.children ?? [];
  const s = useStore.getState;

  const drop = async (target: BinderNode) => {
    const src = drag;
    setDrag(null);
    setOver(null);
    if (!src || src === target.path) return;
    try {
      await s().relocate(src, () => api.moveNode(src, folder.path, baseName(target.path)));
    } catch (e) {
      s().toast((e as Error).message, 'error');
    }
  };

  if (!items.length) {
    return (
      <div className="board">
        <div className="empty">
          <div>
            <h3>This folder is empty</h3>
            <p>Use “+ New” in the binder to add documents here.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="board">
      <div className="cards">
        {items.map((n) => {
          const t = n.kind === 'folder' ? null : DOC_TYPE_MAP[n.type];
          return (
            <div
              key={n.path}
              className={`card ${drag === n.path ? 'dragging' : ''} ${over === n.path ? 'drop-target' : ''}`}
              draggable
              onDragStart={() => setDrag(n.path)}
              onDragEnd={() => (setDrag(null), setOver(null))}
              onDragOver={(e) => {
                if (drag && drag !== n.path) {
                  e.preventDefault();
                  setOver(n.path);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                void drop(n);
              }}
              onClick={() => void s().select(n.path, n.kind)}
              title={n.kind === 'folder' ? 'Open folder' : 'Open document'}
            >
              {n.label && <span className="stripe" style={{ background: colors[n.label] ?? 'var(--text-3)' }} />}
              <h4>
                <span>{n.kind === 'folder' ? '📁' : (t?.icon ?? '📄')}</span>
                {n.title}
              </h4>
              <p>{n.kind === 'folder' ? `${n.children?.length ?? 0} item(s)` : n.synopsis || <i style={{ opacity: 0.6 }}>No synopsis yet</i>}</p>
              <div className="foot">
                <span>{n.kind === 'folder' ? 'Folder' : (t?.name ?? 'Text')}</span>
                <span>{n.status ?? ''}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type SortKey = 'title' | 'type' | 'status' | 'label';

export function compareOutlinerStatus(a: string | undefined, b: string | undefined, statuses: string[]): number {
  const ai = statuses.indexOf(a ?? '');
  const bi = statuses.indexOf(b ?? '');
  if (ai !== -1 && bi !== -1) return ai - bi;
  if (ai !== -1) return -1;
  if (bi !== -1) return 1;
  return String(a ?? '').localeCompare(String(b ?? ''));
}

function Outliner({ folder }: { folder: BinderNode }) {
  const colors = useLabelColors();
  const statuses = useStore((s) => s.project?.settings.statuses ?? []);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null);
  const rows = useMemo(() => {
    const flat: (BinderNode & { depth: number })[] = [];
    const walk = (n: BinderNode, depth: number) => {
      for (const c of n.children ?? []) {
        flat.push({ ...c, depth });
        if (c.kind === 'folder' && !sort) walk(c, depth + 1);
      }
    };
    walk(folder, 0);
    if (sort) flat.sort((a, b) => (sort.key === 'status'
      ? compareOutlinerStatus(a.status, b.status, statuses)
      : String(a[sort.key] ?? '').localeCompare(String(b[sort.key] ?? ''))) * sort.dir);
    return flat;
  }, [folder, sort, statuses]);

  const th = (key: SortKey, label: string) => (
    <th onClick={() => setSort((s) => (s?.key === key ? (s.dir === 1 ? { key, dir: -1 } : null) : { key, dir: 1 }))}>
      {label} {sort?.key === key ? (sort.dir === 1 ? '▲' : '▼') : ''}
    </th>
  );

  return (
    <div className="board" style={{ padding: 0 }}>
      <table className="outline-table">
        <thead>
          <tr>
            {th('title', 'Title')}
            <th>Synopsis</th>
            {th('type', 'Type')}
            {th('status', 'Status')}
            {th('label', 'Label')}
          </tr>
        </thead>
        <tbody>
          {rows.map((n) => (
            <tr key={n.path} onClick={() => void useStore.getState().select(n.path, n.kind)}>
              <td style={{ paddingLeft: 10 + n.depth * 18, whiteSpace: 'nowrap' }}>
                {n.kind === 'folder' ? '📁' : (DOC_TYPE_MAP[n.type]?.icon ?? '📄')} {n.title}
              </td>
              <td className="syn">{n.synopsis}</td>
              <td>{n.kind === 'folder' ? 'Folder' : (DOC_TYPE_MAP[n.type]?.name ?? n.type)}</td>
              <td>{n.status}</td>
              <td>
                {n.label && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span className="dot" style={{ background: colors[n.label] }} />
                    {n.label}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
