// Project-wide boards: relationship graph, quest flow, world timeline, story beats, codex.
// All of them are views over the Markdown files; nothing here is stored separately.
import { useEffect, useMemo, useState } from 'react';
import { lintProject, referencedImages, type Problem } from '../../core/lint';
import { ReactFlow, Background, Controls, MarkerType, Handle, Position, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide, type SimulationNodeDatum } from 'd3-force';
import { api } from './api';
import { useStore, type BoardId } from './store';
import { useProjectDocs, refreshDocs } from './useProjectDocs';
import { DOC_TYPE_MAP, docType } from '../../core/doctypes';
import { toDisplaySrc } from './paths';
import type { LinkDoc, LinkIndex } from '../../core/links';

export const BOARDS: { id: BoardId; name: string; icon: string; hint: string }[] = [
  { id: 'review', name: 'Review', icon: '✅', hint: 'Every document by status. Drag a card to change its status' },
  { id: 'problems', name: 'Problems', icon: '🩺', hint: 'Broken links, dialogue errors, text over its limit, missing images' },
  { id: 'relationships', name: 'Relationships', icon: '🕸️', hint: 'Characters, factions and places, and how they connect' },
  { id: 'quests', name: 'Quest flow', icon: '🧭', hint: 'Quests in the order their prerequisites allow' },
  { id: 'beats', name: 'Story beats', icon: '🥁', hint: 'Story beats arranged by act' },
  { id: 'timeline', name: 'World timeline', icon: '⏳', hint: 'Timeline events in in-world order' },
  { id: 'codex', name: 'Codex', icon: '📘', hint: 'Every place, faction, item and lore entry' },
];

const open = (path: string) => void useStore.getState().select(path, 'doc');

async function newDoc(type: string, title: string, extra: Record<string, unknown> = {}) {
  const s = useStore.getState();
  try {
    const t = docType(type);
    const d = await api.createDoc(t.folder, type, title);
    if (Object.keys(extra).length) await api.saveDoc({ ...d, meta: { ...d.meta, ...extra } });
    await s.refreshBinder();
    refreshDocs(0);
    await s.select(d.path, 'doc');
  } catch (e) {
    s.toast((e as Error).message, 'error');
  }
}

function imageOf(d: LinkDoc): string | null {
  for (const f of docType(d.meta.type).fields) {
    const v = d.meta[f.key];
    if (f.kind === 'image' && typeof v === 'string' && v) return toDisplaySrc(d.path, v);
  }
  const m = /!\[[^\]]*\]\(([^)\s]+)/.exec(d.body);
  return m ? toDisplaySrc(d.path, m[1]) : null;
}

/** The synopsis, or else the first real prose in the body (headings and empty template lines skipped). */
const synopsis = (d: LinkDoc) => {
  if (d.meta.synopsis) return String(d.meta.synopsis);
  const t = docType(d.meta.type).body;
  const prose = d.body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('![') && !t.includes(l) && !/^[-*\d.]+\s*$/.test(l))
    .join(' ')
    .replace(/[*_`>]|\[\[|\]\]/g, '');
  return prose.slice(0, 160);
};

export function Board() {
  const board = useStore((s) => s.board)!;
  const { index, docs } = useProjectDocs(true);
  const meta = BOARDS.find((b) => b.id === board)!;
  return (
    <main className="main">
      <div className="doc-head">
        <div className="crumbs">
          <b>
            {meta.icon} {meta.name}
          </b>{' '}
          · {meta.hint}
        </div>
      </div>
      {!index || !docs ? (
        <div className="empty">Reading the project…</div>
      ) : board === 'review' ? (
        <ReviewBoard docs={docs} />
      ) : board === 'problems' ? (
        <ProblemsBoard docs={docs} />
      ) : board === 'relationships' ? (
        <RelationshipsBoard index={index} />
      ) : board === 'quests' ? (
        <QuestBoard index={index} />
      ) : board === 'timeline' ? (
        <TimelineBoard docs={docs} />
      ) : board === 'beats' ? (
        <BeatsBoard docs={docs} />
      ) : (
        <CodexBoard docs={docs} />
      )}
    </main>
  );
}

// ---------- graphs ----------

type GNode = { id: string; doc: LinkDoc };
type GEdge = { source: string; target: string; label?: string; kind: string };

function DocNode({ data }: NodeProps<Node<{ doc: LinkDoc }>>) {
  const d = data.doc;
  const img = imageOf(d);
  const t = DOC_TYPE_MAP[d.meta.type];
  return (
    <div className={`gnode t-${d.meta.type}`} title={`${d.meta.title}: double-click to open`}>
      {SIDES.map(([id, pos]) => (
        <Handle key={'t' + id} id={'t' + id} type="target" position={pos} />
      ))}
      {img ? <img src={img} alt="" /> : <span className="gico">{t?.icon ?? '📄'}</span>}
      <div>
        <div className="gt">{d.meta.title}</div>
        <div className="gs">{t?.name}</div>
      </div>
      {SIDES.map(([id, pos]) => (
        <Handle key={'s' + id} id={'s' + id} type="source" position={pos} />
      ))}
    </div>
  );
}
const nodeTypes = { doc: DocNode };
const SIDES: [string, Position][] = [
  ['l', Position.Left],
  ['r', Position.Right],
  ['t', Position.Top],
  ['b', Position.Bottom],
];

/** Attach an edge to the sides of the two nodes that face each other. */
function sides(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = (b.y - a.y) * 2.2; // nodes are wide, so prefer left/right
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ['r', 'l'] : ['l', 'r'];
  return dy >= 0 ? ['b', 't'] : ['t', 'b'];
}

function forceLayout(nodes: GNode[], edges: GEdge[]) {
  type N = SimulationNodeDatum & { id: string };
  const sim: N[] = nodes.map((n, i) => ({ id: n.id, x: Math.cos(i) * 200, y: Math.sin(i) * 200 }));
  const s = forceSimulation(sim)
    .force('charge', forceManyBody().strength(-900))
    .force('link', forceLink(edges.map((e) => ({ ...e }))).id((d) => (d as N).id).distance(210))
    .force('center', forceCenter(0, 0))
    .force('collide', forceCollide(110))
    .stop();
  for (let i = 0; i < 300; i++) s.tick();
  return new Map(sim.map((n) => [n.id, { x: n.x ?? 0, y: n.y ?? 0 }]));
}

function layeredLayout(nodes: GNode[], edges: GEdge[]) {
  const depth = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  // Longest-path layering (prerequisite → quest). Bounded so cycles can't loop forever.
  for (let pass = 0; pass < nodes.length; pass++) {
    let changed = false;
    for (const e of edges) {
      const d = (depth.get(e.source) ?? 0) + 1;
      if (d > (depth.get(e.target) ?? 0) && d < nodes.length) {
        depth.set(e.target, d);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const rows = new Map<number, number>();
  const pos = new Map<string, { x: number; y: number }>();
  for (const n of [...nodes].sort((a, b) => a.doc.meta.title.localeCompare(b.doc.meta.title))) {
    const d = depth.get(n.id) ?? 0;
    const r = rows.get(d) ?? 0;
    rows.set(d, r + 1);
    pos.set(n.id, { x: d * 300, y: r * 110 });
  }
  return pos;
}

function Graph({ nodes, edges, layout, empty }: { nodes: GNode[]; edges: GEdge[]; layout: 'force' | 'layered'; empty: React.ReactNode }) {
  const flow = useMemo(() => {
    const pos = layout === 'force' ? forceLayout(nodes, edges) : layeredLayout(nodes, edges);
    const n: Node[] = nodes.map((g) => ({ id: g.id, type: 'doc', position: pos.get(g.id)!, data: { doc: g.doc } }));
    const e: Edge[] = edges.map((g, i) => {
      const [sh, th] = sides(pos.get(g.source)!, pos.get(g.target)!);
      return {
      id: `e${i}`,
      source: g.source,
      target: g.target,
      sourceHandle: 's' + sh,
      targetHandle: 't' + th,
      label: g.label,
      animated: g.kind === 'text',
      className: `ge-${g.kind}`,
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      };
    });
    return { n, e };
  }, [nodes, edges, layout]);
  if (!nodes.length) return <div className="empty">{empty}</div>;
  return (
    <div className="graph">
      <ReactFlow
        key={`${layout}-${nodes.length}-${edges.length}`}
        defaultNodes={flow.n}
        defaultEdges={flow.e}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ maxZoom: 1, padding: 0.25 }}
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
        onNodeDoubleClick={(_e, n) => open(n.id)}
        nodesConnectable={false}
      >
        <Background gap={24} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

const REL_TYPES = ['character', 'faction', 'location', 'item', 'lore', 'event', 'quest'];

function RelationshipsBoard({ index }: { index: LinkIndex }) {
  const [types, setTypes] = useState<Set<string>>(new Set(['character', 'faction', 'location']));
  const [mentions, setMentions] = useState(false);
  const { nodes, edges } = useMemo(() => {
    const docs = index.docs.filter((d) => types.has(d.meta.type) && !d.meta.title.includes("(teammate's version)"));
    const ids = new Set(docs.map((d) => d.path));
    const seen = new Set<string>();
    const edges: GEdge[] = [];
    for (const l of index.links) {
      if (!l.to || !ids.has(l.from) || !ids.has(l.to)) continue;
      if (l.kind === 'text' && !mentions) continue;
      const key = `${l.from}>${l.to}>${l.kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ source: l.from, target: l.to, kind: l.kind, label: l.kind === 'relationship' ? l.label : l.kind === 'field' ? l.field?.toLowerCase() : undefined });
    }
    return { nodes: docs.map((d) => ({ id: d.path, doc: d })), edges };
  }, [index, types, mentions]);
  return (
    <>
      <div className="board-bar">
        {REL_TYPES.map((t) => (
          <label key={t} className="check">
            <input
              type="checkbox"
              checked={types.has(t)}
              onChange={() =>
                setTypes((s) => {
                  const n = new Set(s);
                  if (n.has(t)) n.delete(t);
                  else n.add(t);
                  return n;
                })
              }
            />
            {DOC_TYPE_MAP[t].icon} {DOC_TYPE_MAP[t].name}
          </label>
        ))}
        <span className="sep" />
        <label className="check" title="Also connect documents that mention each other with [[links]] in their text">
          <input type="checkbox" checked={mentions} onChange={() => setMentions(!mentions)} /> Mentions in text
        </label>
        <span style={{ flex: 1 }} />
        <span className="hint">Relationships come from each character's Relationships field (“Name: how they're related”).</span>
      </div>
      <Graph
        nodes={nodes}
        edges={edges}
        layout="force"
        empty={
          <div>
            <h3>No characters yet</h3>
            <p>Create a few characters, factions or locations to see how they connect.</p>
            <button className="btn primary" onClick={() => void newDoc('character', 'New Character')}>
              + New character
            </button>
          </div>
        }
      />
    </>
  );
}

function QuestBoard({ index }: { index: LinkIndex }) {
  const { nodes, edges } = useMemo(() => {
    const quests = index.docs.filter((d) => d.meta.type === 'quest');
    const ids = new Set(quests.map((d) => d.path));
    const edges: GEdge[] = index.links
      .filter((l) => l.kind === 'field' && l.field === 'Prerequisites' && l.to && ids.has(l.from) && ids.has(l.to))
      // prerequisite → quest that needs it
      .map((l) => ({ source: l.to!, target: l.from, kind: 'field' }));
    return { nodes: quests.map((d) => ({ id: d.path, doc: d })), edges };
  }, [index]);
  return (
    <>
      <div className="board-bar">
        <span className="hint">Arrows point from a quest to the quests it unlocks. Set them with each quest's Prerequisites field.</span>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => void newDoc('quest', 'New Quest')}>
          + New quest
        </button>
      </div>
      <Graph
        nodes={nodes}
        edges={edges}
        layout="layered"
        empty={
          <div>
            <h3>No quests yet</h3>
            <button className="btn primary" onClick={() => void newDoc('quest', 'New Quest')}>
              + New quest
            </button>
          </div>
        }
      />
    </>
  );
}

// ---------- timeline & beats ----------

function TimelineBoard({ docs }: { docs: LinkDoc[] }) {
  const events = docs
    .filter((d) => d.meta.type === 'event')
    .sort((a, b) => (Number(a.meta.sort) || 0) - (Number(b.meta.sort) || 0) || String(a.meta.date ?? '').localeCompare(String(b.meta.date ?? ''), undefined, { numeric: true }));
  return (
    <div className="board">
      <div className="board-bar flat">
        <span className="hint">Order events with their “Sort key” field (any number; years work well).</span>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => void newDoc('event', 'New Event', { sort: (Number(events.at(-1)?.meta.sort) || 0) + 10 })}>
          + New event
        </button>
      </div>
      {events.length === 0 ? (
        <div className="empty">
          <div>
            <h3>No timeline events yet</h3>
            <p>Add events for your world's history; they appear here in order.</p>
          </div>
        </div>
      ) : (
        <ol className="timeline">
          {events.map((e) => (
            <li key={e.path} onClick={() => open(e.path)}>
              <div className="when">{String(e.meta.date ?? '') || <span className="hint">no date</span>}</div>
              <div className="what">
                <h4>{e.meta.title}</h4>
                <p>{synopsis(e)}</p>
                {Array.isArray(e.meta.involved) && e.meta.involved.length > 0 && (
                  <div className="mini-chips">
                    {(e.meta.involved as string[]).map((x) => (
                      <span key={x}>{x}</span>
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function BeatsBoard({ docs }: { docs: LinkDoc[] }) {
  const beats = docs.filter((d) => d.meta.type === 'beat');
  const acts = [...new Set(beats.map((b) => String(b.meta.act ?? '').trim() || 'No act'))].sort((a, b) =>
    a === 'No act' ? 1 : b === 'No act' ? -1 : a.localeCompare(b, undefined, { numeric: true }),
  );
  const inAct = (act: string) =>
    beats.filter((b) => (String(b.meta.act ?? '').trim() || 'No act') === act).sort((a, b) => (Number(a.meta.order) || 0) - (Number(b.meta.order) || 0));
  return (
    <div className="board">
      <div className="board-bar flat">
        <span className="hint">Beats are grouped by their Act field and sorted by Order.</span>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => void newDoc('beat', 'New Beat', { act: acts.find((a) => a !== 'No act') ?? 'Act 1', order: beats.length + 1 })}>
          + New beat
        </button>
      </div>
      {beats.length === 0 ? (
        <div className="empty">
          <div>
            <h3>No story beats yet</h3>
            <p>Create Story Beat documents and give each an Act to lay out your plot.</p>
          </div>
        </div>
      ) : (
        <div className="acts">
          {acts.map((act) => (
            <div className="act" key={act}>
              <h3>{act}</h3>
              {inAct(act).map((b) => (
                <div key={b.path} className="card" onClick={() => open(b.path)}>
                  <h4>
                    <span className="num">{String(b.meta.order ?? '')}</span>
                    {b.meta.title}
                  </h4>
                  <p>{synopsis(b)}</p>
                  {[...((b.meta.quests as string[]) ?? []), ...((b.meta.dialogue as string[]) ?? [])].length > 0 && (
                    <div className="mini-chips">
                      {[...((b.meta.quests as string[]) ?? []), ...((b.meta.dialogue as string[]) ?? [])].map((x) => (
                        <span key={x}>{x}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- codex ----------

const CODEX_GROUPS = [
  { type: 'location', name: 'Locations' },
  { type: 'faction', name: 'Factions' },
  { type: 'character', name: 'Characters' },
  { type: 'item', name: 'Items & artifacts' },
  { type: 'lore', name: 'Lore' },
  { type: 'environment', name: 'Environmental stories' },
  { type: 'codex', name: 'In-game codex entries' },
];

function CodexBoard({ docs }: { docs: LinkDoc[] }) {
  const [q, setQ] = useState('');
  const match = (d: LinkDoc) => !q || d.meta.title.toLowerCase().includes(q.toLowerCase()) || synopsis(d).toLowerCase().includes(q.toLowerCase());
  return (
    <div className="board">
      <div className="board-bar flat">
        <input className="field" style={{ maxWidth: 280 }} placeholder="Filter the codex…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {CODEX_GROUPS.map((g) => {
        const items = docs.filter((d) => d.meta.type === g.type && match(d)).sort((a, b) => a.meta.title.localeCompare(b.meta.title));
        if (!items.length) return null;
        return (
          <section key={g.type} className="codex-group">
            <h3>
              {DOC_TYPE_MAP[g.type].icon} {g.name} <span className="hint">{items.length}</span>
            </h3>
            <div className="cards">
              {items.map((d) => {
                const img = imageOf(d);
                return (
                  <div key={d.path} className="card codex-card" onClick={() => open(d.path)}>
                    {img ? <img src={img} alt="" /> : <div className="ph">{DOC_TYPE_MAP[d.meta.type]?.icon}</div>}
                    <h4>{d.meta.title}</h4>
                    <p>{synopsis(d)}</p>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      {!docs.some((d) => CODEX_GROUPS.some((g) => g.type === d.meta.type)) && (
        <div className="empty">
          <div>
            <h3>Your codex is empty</h3>
            <p>Locations, factions, items and lore entries show up here as you write them.</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- review & problems ----------

function useCommentCounts() {
  const stamp = useStore((s) => s.contentStamp);
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    void api.commentCounts().then(setCounts, () => setCounts({}));
  }, [stamp]);
  return counts;
}

const idKey = (id: unknown) => String(id).replace(/[^\w-]/g, '_');

async function setStatus(path: string, status: string) {
  const s = useStore.getState();
  try {
    if (s.doc?.path === path) {
      s.setMeta({ status });
      await s.flush();
    } else {
      const d = await api.readDoc(path);
      await api.saveDoc({ ...d, meta: { ...d.meta, status } });
    }
    await s.refreshBinder();
    refreshDocs(0);
  } catch (e) {
    s.toast((e as Error).message, 'error');
  }
}

function ReviewBoard({ docs }: { docs: LinkDoc[] }) {
  const statuses = useStore((s) => s.project?.settings.statuses ?? []);
  const counts = useCommentCounts();
  const [type, setType] = useState('');
  const [over, setOver] = useState<string | null>(null);
  const cols = [...statuses, 'No status'];
  const visible = docs.filter((d) => !type || d.meta.type === type);
  const colOf = (d: LinkDoc) => (statuses.includes(String(d.meta.status ?? '')) ? String(d.meta.status) : 'No status');
  const types = [...new Set(docs.map((d) => d.meta.type))].sort();
  return (
    <div className="board">
      <div className="board-bar flat">
        <select className="field" style={{ maxWidth: 220 }} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All document types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {DOC_TYPE_MAP[t]?.icon} {DOC_TYPE_MAP[t]?.name ?? t}
            </option>
          ))}
        </select>
        <span className="hint">Drag a card to another column to change its status. 💬 = open comments.</span>
      </div>
      <div className="acts review">
        {cols.map((col) => {
          const items = visible.filter((d) => colOf(d) === col).sort((a, b) => a.meta.title.localeCompare(b.meta.title));
          return (
            <div
              key={col}
              className={`act ${over === col ? 'drop' : ''}`}
              onDragOver={(e) => {
                if (col === 'No status') return;
                e.preventDefault();
                setOver(col);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                setOver(null);
                const p = e.dataTransfer.getData('text/x-gitscribe-doc');
                if (p && col !== 'No status') void setStatus(p, col);
              }}
            >
              <h3>
                {col} <span className="hint">{items.length}</span>
              </h3>
              {items.map((d) => {
                const n = counts[idKey(d.meta.id)];
                return (
                  <div
                    key={d.path}
                    className="card mini"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/x-gitscribe-doc', d.path)}
                    onClick={() => open(d.path)}
                    title={d.path}
                  >
                    <h4>
                      <span>{DOC_TYPE_MAP[d.meta.type]?.icon ?? '📄'}</span>
                      {d.meta.title}
                      {n ? <span className="badge">💬 {n}</span> : null}
                    </h4>
                    <div className="foot">
                      <span>{d.path.split('/').slice(0, -1).join(' › ')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const KIND_LABEL: Record<Problem['kind'], string> = {
  link: '🔗 Link',
  dialogue: '💬 Dialogue',
  strings: '🔤 Text',
  image: '🖼️ Image',
  conflict: '⚠︎ Edit conflict',
  comments: '🗨 Comments',
};

function ProblemsBoard({ docs }: { docs: LinkDoc[] }) {
  const counts = useCommentCounts();
  const [existing, setExisting] = useState<Set<string> | null>(null);
  const [sev, setSev] = useState<Set<Problem['severity']>>(new Set(['error', 'warning', 'info']));
  useEffect(() => {
    const imgs = [...new Set(docs.flatMap(referencedImages))];
    void api.filesExist(imgs).then((ok) => setExisting(new Set(ok)), () => setExisting(new Set(imgs)));
  }, [docs]);
  const problems = useMemo(() => (existing ? lintProject(docs, { existingFiles: existing, openComments: counts }) : []), [docs, existing, counts]);
  const shown = problems.filter((p) => sev.has(p.severity));
  const n = (s: Problem['severity']) => problems.filter((p) => p.severity === s).length;
  const toggle = (s: Problem['severity']) =>
    setSev((x) => {
      const y = new Set(x);
      if (y.has(s)) y.delete(s);
      else y.add(s);
      return y;
    });
  return (
    <div className="board">
      <div className="board-bar flat">
        {(['error', 'warning', 'info'] as const).map((s) => (
          <label key={s} className={`check sev-${s}`}>
            <input type="checkbox" checked={sev.has(s)} onChange={() => toggle(s)} />
            {s === 'error' ? '⛔ Errors' : s === 'warning' ? '⚠︎ Warnings' : 'ℹ︎ Notes'} ({n(s)})
          </label>
        ))}
      </div>
      {!existing ? (
        <div className="empty">Checking the project…</div>
      ) : problems.length === 0 ? (
        <div className="empty">
          <div>
            <div style={{ fontSize: 34 }}>✨</div>
            <h3>No problems found</h3>
            <p>Links, dialogue, string tables and images all check out.</p>
          </div>
        </div>
      ) : (
        <div className="problem-list">
          {shown.map((p, i) => (
            <button key={i} className={`problem ${p.severity}`} onClick={() => open(p.path)}>
              <span className="sev">{p.severity === 'error' ? '⛔' : p.severity === 'warning' ? '⚠︎' : 'ℹ︎'}</span>
              <span className="kind">{KIND_LABEL[p.kind]}</span>
              <span className="msg">
                <b>{p.title}</b>
                {p.line ? <span className="hint"> · line {p.line}</span> : null}
                <br />
                {p.message}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
