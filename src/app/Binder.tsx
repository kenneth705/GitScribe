import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { findNode, useStore } from './store';
import { docType, DOC_TYPE_MAP } from '../../core/doctypes';
import { NewDocMenu, Popup } from './NewMenu';
import { SearchResults, Collections } from './Search';
import { BOARDS } from './Boards';
import type { BinderNode } from '../../core/types';

const EXPANDED_KEY = 'gitscribe.expanded';

function loadExpanded(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? '[]'));
  } catch {
    return new Set();
  }
}

const parentOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const baseName = (p: string) => p.slice(p.lastIndexOf('/') + 1);

type Drop = { path: string; where: 'before' | 'after' | 'into' } | null;

/** Where a drag over a binder row would land: above it, below it, or (folders) inside it. */
function dropWhere(e: React.DragEvent<HTMLElement>, isFolder: boolean, open: boolean): 'before' | 'after' | 'into' {
  const r = e.currentTarget.getBoundingClientRect();
  const y = (e.clientY - r.top) / r.height;
  if (isFolder) return y < 0.25 ? 'before' : y > 0.75 && !open ? 'after' : 'into';
  return y < 0.5 ? 'before' : 'after';
}

export function Binder() {
  const binder = useStore((s) => s.binder);
  const selected = useStore((s) => s.selected);
  const settings = useStore((s) => s.project?.settings);
  const [expanded, setExpanded] = useState<Set<string>>(loadExpanded);
  const search = useStore((s) => s.search);
  const [menu, setMenu] = useState<{ x: number; y: number; node: BinderNode | null } | null>(null);
  const [newMenu, setNewMenu] = useState<{ x: number; y: number; folder?: string } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop>(null);

  useEffect(() => {
    try {
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...expanded]));
    } catch {
      /* ignore */
    }
  }, [expanded]);

  // Reveal the selected document by expanding its ancestors.
  useEffect(() => {
    if (!selected) return;
    const parts = selected.path.split('/');
    let changed = false;
    const next = new Set(expanded);
    for (let i = 1; i < parts.length; i++) {
      const a = parts.slice(0, i).join('/');
      if (!next.has(a)) {
        next.add(a);
        changed = true;
      }
    }
    if (changed) setExpanded(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.path]);

  const labelColor = useMemo(() => Object.fromEntries((settings?.labels ?? []).map((l) => [l.name, l.color])), [settings]);

  const s = useStore.getState;
  const targetFolder = (fallback?: string) => {
    const sel = s().selected;
    if (!sel) return fallback ?? '';
    return sel.kind === 'folder' ? sel.path : parentOf(sel.path);
  };

  const newDoc = async (type: string, folder?: string) => {
    const t = docType(type);
    // A selected folder wins. With a document open, stay beside it only when it already lives in
    // this type's home folder (e.g. a Scene next to Manuscript/Act 2); otherwise use the home
    // folder, so a new Character goes to Characters rather than wherever the writer happens to be.
    const sel = s().selected;
    const here = targetFolder();
    const inHome = here === t.folder || here.startsWith(t.folder + '/');
    const into = folder ?? (sel?.kind === 'folder' || inHome ? here : t.folder);
    try {
      const doc = await api.createDoc(into, type, `New ${t.name}`);
      await s().refreshBinder();
      setExpanded((e) => new Set(e).add(into));
      await s().select(doc.path, 'doc');
      setTimeout(() => {
        const el = document.querySelector<HTMLInputElement>('.doc-title');
        el?.focus();
        el?.select();
      }, 50);
    } catch (e) {
      s().toast((e as Error).message, 'error');
    }
  };

  const newFolder = async (parent?: string) => {
    const into = parent ?? targetFolder();
    try {
      const p = await api.createFolder(into, 'New Folder');
      await s().refreshBinder();
      setExpanded((e) => new Set(e).add(into));
      await s().select(p, 'folder');
      setRenaming(p);
    } catch (e) {
      s().toast((e as Error).message, 'error');
    }
  };

  const trash = async (node: BinderNode) => {
    const what = node.kind === 'folder' ? `the folder “${node.title}” and everything in it` : `“${node.title}”`;
    if (!confirm(`Move ${what} to the trash?\n\nIt stays in the project history, so it can be recovered.`)) return;
    try {
      await s().relocate(node.path, async () => (await api.trashNode(node.path), null));
    } catch (e) {
      s().toast((e as Error).message, 'error');
    }
  };

  const commitRename = async (node: BinderNode, title: string) => {
    setRenaming(null);
    if (!title.trim() || title === node.title) return;
    try {
      const newPath = await s().relocate(node.path, () => api.renameNode(node.path, title.trim()));
      // renameNode also changed the title inside the file; keep the open copy in step.
      const d = s().doc;
      if (node.kind === 'doc' && d && d.path === newPath) s().set({ doc: { ...d, meta: { ...d.meta, title: title.trim() } } });
    } catch (e) {
      s().toast((e as Error).message, 'error');
    }
  };

  const doDrop = async (target: BinderNode, where: 'before' | 'after' | 'into') => {
    const src = dragging;
    setDragging(null);
    setDrop(null);
    if (!src || src === target.path) return;
    let folder: string;
    let before: string | null = null;
    if (where === 'into') folder = target.path;
    else {
      folder = parentOf(target.path);
      if (where === 'before') before = baseName(target.path);
      else {
        const parent = findNode(s().binder, folder);
        const sibs = parent?.children ?? [];
        const i = sibs.findIndex((c) => c.path === target.path);
        before = sibs[i + 1] ? baseName(sibs[i + 1].path) : null;
        if (before === baseName(src) && parentOf(src) === folder) before = sibs[i + 2] ? baseName(sibs[i + 2].path) : null;
      }
    }
    try {
      await s().relocate(src, () => api.moveNode(src, folder, before));
      if (where === 'into') setExpanded((e) => new Set(e).add(folder));
    } catch (e) {
      s().toast((e as Error).message, 'error');
    }
  };

  const renderNode = (n: BinderNode, depth: number): React.ReactNode => {
    const isFolder = n.kind === 'folder';
    const open = expanded.has(n.path);
    const t = isFolder ? null : DOC_TYPE_MAP[n.type];
    const dropCls = drop?.path === n.path ? `drop-${drop.where}` : '';
    return (
      <div key={n.path}>
        <div
          className={`node ${selected?.path === n.path ? 'sel' : ''} ${dropCls}`}
          style={{ paddingLeft: 4 + depth * 14 }}
          draggable={renaming !== n.path}
          onDragStart={(e) => {
            setDragging(n.path);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', n.path);
          }}
          onDragEnd={() => {
            setDragging(null);
            setDrop(null);
          }}
          onDragOver={(e) => {
            if (!dragging || dragging === n.path || n.path.startsWith(dragging + '/')) return;
            e.preventDefault();
            const where = dropWhere(e, isFolder, open);
            setDrop((d) => (d?.path === n.path && d.where === where ? d : { path: n.path, where }));
          }}
          onDragLeave={(e) => {
            // Moving onto the row's own icon or name fires dragleave too; only clear on a real exit.
            if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
            setDrop((d) => (d?.path === n.path ? null : d));
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (!dragging || dragging === n.path || n.path.startsWith(dragging + '/')) return;
            // Work out the spot from the drop itself, not from the hover state, which can lag a render.
            void doDrop(n, dropWhere(e, isFolder, open));
          }}
          onClick={() => void useStore.getState().select(n.path, n.kind)}
          onDoubleClick={() => setRenaming(n.path)}
          onContextMenu={(e) => {
            e.preventDefault();
            setMenu({ x: e.clientX, y: e.clientY, node: n });
          }}
        >
          <span
            className={`twisty ${open ? 'open' : ''}`}
            onClick={(e) => {
              if (!isFolder) return;
              e.stopPropagation();
              setExpanded((ex) => {
                const nx = new Set(ex);
                if (nx.has(n.path)) nx.delete(n.path);
                else nx.add(n.path);
                return nx;
              });
            }}
          >
            {isFolder ? '▶' : ''}
          </span>
          <span className="ico">{isFolder ? (open ? '📂' : '📁') : (t?.icon ?? '📄')}</span>
          {renaming === n.path ? (
            <input
              className="rename"
              autoFocus
              defaultValue={n.title}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.stopPropagation()}
              onBlur={(e) => void commitRename(n, e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') setRenaming(null);
              }}
            />
          ) : (
            <span className="name" title={n.synopsis || n.title}>
              {n.title}
            </span>
          )}
          {n.title.includes("(teammate's version)") && (
            <span className="attn" title="A teammate edited this at the same time as you. Compare and merge by hand, then delete this copy.">
              ⚠︎
            </span>
          )}
          {n.label && <span className="lbl" style={{ background: labelColor[n.label] ?? 'var(--text-3)' }} title={n.label} />}
        </div>
        {isFolder && open && n.children?.map((c) => renderNode(c, depth + 1))}
      </div>
    );
  };

  return (
    <aside className="binder">
      <div className="binder-head">
        <span className="title">Binder</span>
        <button className="btn primary" style={{ height: 26 }} onClick={(e) => setNewMenu({ x: e.clientX, y: e.clientY + 12 })}>
          + New
        </button>
      </div>
      <div className="binder-search-wrap">
        <input
          id="project-search"
          className="field binder-search"
          placeholder="Search project…  ⌘K"
          value={search}
          onChange={(e) => useStore.getState().set({ search: e.target.value })}
          onKeyDown={(e) => e.key === 'Escape' && (useStore.getState().set({ search: '' }), e.currentTarget.blur())}
        />
        {search && (
          <button className="icon-btn mini clear" title="Clear search" onClick={() => useStore.getState().set({ search: '' })}>
            ✕
          </button>
        )}
      </div>
      {!search.trim() && <BoardsNav />}
      {search.trim() ? (
        <SearchResults />
      ) : (
      <div
        className="binder-tree"
        onContextMenu={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            setMenu({ x: e.clientX, y: e.clientY, node: null });
          }
        }}
      >
        {binder?.children?.map((c) => renderNode(c, 0))}
      </div>
      )}
      <Collections />

      {newMenu && (
        <NewDocMenu
          x={newMenu.x}
          y={newMenu.y}
          onClose={() => setNewMenu(null)}
          onPick={(type) => void newDoc(type, newMenu.folder)}
          onFolder={() => void newFolder(newMenu.folder)}
        />
      )}

      {menu && (
        <Popup x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          {(() => {
            const n = menu.node;
            const folder = !n ? '' : n.kind === 'folder' ? n.path : parentOf(n.path);
            return (
              <>
                <button onClick={() => (setNewMenu({ x: menu.x, y: menu.y, folder }), setMenu(null))}>➕ New document here…</button>
                <button onClick={() => (void newFolder(folder), setMenu(null))}>📁 New folder</button>
                {n && (
                  <>
                    <hr />
                    {n.kind === 'doc' && (
                      <button
                        onClick={() => {
                          setMenu(null);
                          const st = useStore.getState();
                          if (st.selected?.kind !== 'doc') return st.toast('Open a document first, then add a second one beside it.', 'info');
                          if (st.selected.path === n.path) return st.toast('That document is already open. Pick a different one for the split.', 'info');
                          st.set({ split: n.path });
                        }}
                      >
                        ◫ Open in split
                      </button>
                    )}
                    <button onClick={() => (setRenaming(n.path), setMenu(null))}>✏️ Rename</button>
                    <button onClick={() => (void api.revealInFolder(n.path), setMenu(null))}>🔍 Show in file manager</button>
                    <hr />
                    <button onClick={() => (void trash(n), setMenu(null))}>🗑️ Move to trash</button>
                  </>
                )}
              </>
            );
          })()}
        </Popup>
      )}
    </aside>
  );
}

function BoardsNav() {
  const board = useStore((s) => s.board);
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem('gitscribe.boardsOpen') !== '0';
    } catch {
      return true;
    }
  });
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem('gitscribe.boardsOpen', open ? '0' : '1');
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="boards-nav">
      <button className="collections-head" onClick={toggle}>
        <span className={`twisty ${open ? 'open' : ''}`}>▶</span> Boards
      </button>
      {open &&
        BOARDS.map((b) => (
          <div key={b.id} className={`node ${board === b.id ? 'sel' : ''}`} style={{ paddingLeft: 18 }} title={b.hint} onClick={() => void useStore.getState().openBoard(b.id)}>
            <span className="ico">{b.icon}</span>
            <span className="name">{b.name}</span>
          </div>
        ))}
    </div>
  );
}
