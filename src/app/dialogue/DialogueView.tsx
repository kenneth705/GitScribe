// The dialogue document: write the script, see the conversation as a graph, play-test it,
// and export to Yarn Spinner / Ink / JSON.
import { useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, MarkerType, Handle, Position, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { api } from '../api';
import { useStore } from '../store';
import { useProjectDocs } from '../useProjectDocs';
import { parseDialogue, dialogueEdges, nodeId, type Script, type Diag } from '../../../core/dialogue/parse';
import { defaultVars, toInk, toJSON, toYarn } from '../../../core/dialogue/export';
import { DialoguePlayer, type Event } from '../../../core/dialogue/runtime';
import type { Value } from '../../../core/dialogue/expr';
import { slugify } from '../../../core/doc';
import { ScriptEditor } from './ScriptEditor';
import { Popup } from '../NewMenu';

type Mode = 'script' | 'graph' | 'play';

/** Names a speaker can go by: a character's speaker ID, title, and first name. */
function useKnownSpeakers() {
  const { docs } = useProjectDocs(true);
  return useMemo(() => {
    const names = new Map<string, string>(); // UPPER → display
    for (const d of docs ?? []) {
      if (d.meta.type !== 'character') continue;
      const add = (n: unknown) => n && names.set(String(n).trim().toUpperCase(), String(n).trim());
      add(d.meta.speaker_id);
      add(d.meta.title);
      add(d.meta.title.split(/\s+/)[0]);
    }
    return names;
  }, [docs]);
}

export function DialogueView() {
  const doc = useStore((s) => s.doc)!;
  const docVersion = useStore((s) => s.docVersion);
  const [mode, setMode] = useState<Mode>('script');
  const [goto, setGoto] = useState<{ line: number; n: number } | null>(null);
  const [exportMenu, setExportMenu] = useState<{ x: number; y: number } | null>(null);
  const known = useKnownSpeakers();
  const start = typeof doc.meta.start === 'string' ? doc.meta.start : undefined;
  const script = useMemo(() => parseDialogue(doc.body, start), [doc.body, start]);

  const diagnostics: Diag[] = useMemo(() => {
    const extra: Diag[] = [];
    if (known.size) {
      const lines = doc.body.split('\n');
      for (const sp of script.speakers) {
        if (known.has(sp.toUpperCase()) || /^(PLAYER|NARRATOR|YOU)$/i.test(sp)) continue;
        const line = lines.findIndex((l) => l.trim().replace(/^\*+/, '').startsWith(sp + ':') || l.trim().replace(/^\*+/, '').startsWith(sp + '**:')) + 1;
        extra.push({ line: line || 1, severity: 'warning', message: `“${sp}” isn't a character's name or Speaker ID` });
      }
    }
    return [...script.diagnostics, ...extra].sort((a, b) => a.line - b.line);
  }, [script, known, doc.body]);

  const hints = useMemo(
    () => ({
      speakers: [...new Set([...script.speakers, ...[...known.values()].map((n) => n.toUpperCase()), 'PLAYER'])].sort(),
      nodes: script.nodes.map((n) => n.id),
      variables: script.variables,
    }),
    [script, known],
  );

  const doExport = async (kind: 'yarn' | 'ink' | 'json') => {
    setExportMenu(null);
    const s = useStore.getState();
    const errors = diagnostics.filter((d) => d.severity === 'error');
    if (errors.length && !confirm(`This dialogue has ${errors.length} problem(s), so the export may not work in the engine. Export anyway?`)) return;
    const meta = { title: doc.meta.title, characters: Array.isArray(doc.meta.characters) ? (doc.meta.characters as string[]) : [], source: doc.path };
    const content = kind === 'yarn' ? toYarn(script, meta) : kind === 'ink' ? toInk(script, meta) : JSON.stringify(toJSON(script, meta), null, 2) + '\n';
    const name = `${slugify(doc.meta.title)}.${kind}`;
    const label = { yarn: 'Yarn Spinner', ink: 'Ink', json: 'JSON' }[kind];
    try {
      const saved = await api.exportFile(name, content, label, [kind]);
      if (saved) s.toast(`Exported ${label}: ${saved}`, 'success');
    } catch (e) {
      s.toast((e as Error).message, 'error');
    }
  };

  const errors = diagnostics.filter((d) => d.severity === 'error').length;
  const warnings = diagnostics.length - errors;

  return (
    <div className="dialogue">
      <div className="toolbar dialogue-bar">
        <div className="segmented">
          {(['script', 'graph', 'play'] as Mode[]).map((m) => (
            <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
              {m === 'script' ? '✍︎ Script' : m === 'graph' ? '🕸 Graph' : '▶ Play test'}
            </button>
          ))}
        </div>
        <span className="hint" style={{ marginLeft: 8 }}>
          {script.nodes.length} node{script.nodes.length === 1 ? '' : 's'} · {script.speakers.length} speaker{script.speakers.length === 1 ? '' : 's'}
        </span>
        <span style={{ flex: 1 }} />
        <span className={`problems ${errors ? 'bad' : warnings ? 'warn' : 'ok'}`}>
          {errors ? `⛔ ${errors} problem${errors > 1 ? 's' : ''}` : warnings ? `⚠︎ ${warnings} warning${warnings > 1 ? 's' : ''}` : '✓ No problems'}
        </span>
        <button className="btn" onClick={(e) => setExportMenu({ x: e.clientX - 160, y: e.clientY + 14 })}>
          Export ▾
        </button>
      </div>
      {exportMenu && (
        <Popup x={exportMenu.x} y={exportMenu.y} onClose={() => setExportMenu(null)}>
          <div className="group">Export for your engine</div>
          <button onClick={() => void doExport('yarn')}>🧶 Yarn Spinner (.yarn)</button>
          <button onClick={() => void doExport('ink')}>🖋️ Ink (.ink)</button>
          <button onClick={() => void doExport('json')}>{'{ }'} JSON (.json)</button>
        </Popup>
      )}

      <div className="dialogue-body">
        <div className="dialogue-main" style={{ display: mode === 'script' ? undefined : 'none' }}>
          <ScriptEditor readOnly={doc.meta.status === 'Locked'} value={doc.body} version={docVersion} onChange={(v) => useStore.getState().setBody(v)} diagnostics={diagnostics} hints={hints} gotoLine={goto} />
        </div>
        {mode === 'graph' && <DialogueGraph script={script} onOpen={(line) => (setMode('script'), setGoto({ line, n: Date.now() }))} />}
        {mode === 'play' && <PlayTest key={doc.body} script={script} />}
        {mode === 'script' && (
          <aside className="dialogue-side">
            {diagnostics.length > 0 && (
              <div>
                <label className="label">Problems</label>
                {diagnostics.map((d, i) => (
                  <button key={i} className={`diag ${d.severity}`} onClick={() => setGoto({ line: d.line, n: Date.now() })}>
                    <span className="ln">{d.line}</span>
                    {d.message}
                  </button>
                ))}
              </div>
            )}
            <div>
              <label className="label">Nodes</label>
              {script.nodes.map((n) => (
                <button key={n.id} className={`diag node-link ${n.id === script.start ? 'start' : ''}`} onClick={() => setGoto({ line: n.line, n: Date.now() })}>
                  <span className="ln">{n.id === script.start ? '▶' : '#'}</span>
                  {n.title}
                </button>
              ))}
            </div>
            <Cheatsheet />
          </aside>
        )}
      </div>
    </div>
  );
}

function Cheatsheet() {
  return (
    <details className="cheatsheet" open>
      <summary className="label">How to write dialogue</summary>
      <pre>{`## node_name        start a node
MIRA: Hello.        a line (SPEAKER: text)
The door creaks.    narration
... #mood:angry     tags at line end
- "Choice" -> node  a choice
- "Shh" <<if $x>>   a choice with condition
    PLAYER: ...     (indent = what happens)
-> node             jump
<<set $gold = 10>>  set a variable
<<if $gold > 5>>    … <<else>> … <<endif>>
<<anything>>        a game command
// note             comment`}</pre>
    </details>
  );
}

// ---------- graph ----------

type DData = { title: string; lines: string[]; start: boolean; line: number; dead: boolean };

function DNodeBox({ data }: NodeProps<Node<DData>>) {
  return (
    <div className={`dnode ${data.start ? 'start' : ''} ${data.dead ? 'dead' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <div className="dn-title">
        {data.start ? '▶ ' : ''}
        {data.title}
      </div>
      {data.lines.map((l, i) => (
        <div key={i} className="dn-line">
          {l}
        </div>
      ))}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const dTypes = { d: DNodeBox };

function preview(script: Script, id: string): string[] {
  const n = script.nodes.find((x) => x.id === id)!;
  const lines: string[] = [];
  for (const s of n.body) {
    if (s.kind === 'line') lines.push(`${s.speaker ? s.speaker + ': ' : ''}${s.text}`);
    if (lines.length >= 3) break;
  }
  return lines.map((l) => (l.length > 70 ? l.slice(0, 68) + '…' : l));
}

function DialogueGraph({ script, onOpen }: { script: Script; onOpen: (line: number) => void }) {
  const { nodes, edges } = useMemo(() => {
    const es = dialogueEdges(script);
    // Depth by breadth-first search from the start node.
    const depth = new Map<string, number>([[script.start, 0]]);
    const q = [script.start];
    while (q.length) {
      const c = q.shift()!;
      for (const e of es.filter((x) => x.from === c))
        if (!depth.has(e.to)) {
          depth.set(e.to, depth.get(c)! + 1);
          q.push(e.to);
        }
    }
    const maxD = Math.max(0, ...depth.values());
    const rows = new Map<number, number>();
    const nodes: Node<DData>[] = script.nodes.map((n) => {
      const d = depth.get(n.id) ?? maxD + 1;
      const r = rows.get(d) ?? 0;
      rows.set(d, r + 1);
      return { id: n.id, type: 'd', position: { x: d * 320, y: r * 170 }, data: { title: n.title, lines: preview(script, n.id), start: n.id === script.start, line: n.line, dead: !depth.has(n.id) } };
    });
    const edges: Edge[] = es.map((e, i) => ({
      id: `e${i}`,
      source: e.from,
      target: e.to,
      label: e.label ? (e.label.length > 28 ? e.label.slice(0, 26) + '…' : e.label) + (e.cond ? ' 🔒' : '') : e.cond ? '🔒' : undefined,
      markerEnd: { type: MarkerType.ArrowClosed },
      className: e.label ? 'de-choice' : 'de-jump',
    }));
    return { nodes, edges };
  }, [script]);
  if (!script.nodes.length) return <div className="empty">No nodes yet. Start one with “## name” in the script.</div>;
  return (
    <div className="graph">
      <ReactFlow
        key={nodes.map((n) => n.id).join() + edges.length}
        defaultNodes={nodes}
        defaultEdges={edges}
        nodeTypes={dTypes}
        fitView
        fitViewOptions={{ maxZoom: 1, padding: 0.2 }}
        minZoom={0.15}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
        onNodeDoubleClick={(_e, n) => onOpen((n.data as DData).line)}
      >
        <Background gap={24} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
      <div className="graph-hint">Double-click a node to edit it · 🔒 = has a condition · faded = unreachable</div>
    </div>
  );
}

// ---------- play test ----------

type Shown = { kind: 'line'; speaker?: string; text: string; tags: string[] } | { kind: 'cmd'; text: string } | { kind: 'pick'; text: string } | { kind: 'end'; text: string };

const initialVars = (script: Script): Record<string, Value> => defaultVars(script);

function PlayTest({ script }: { script: Script }) {
  const [vars, setVars] = useState<Record<string, Value>>(() => initialVars(script));
  const [startAt, setStartAt] = useState(script.start);
  const [run, setRun] = useState(0);
  const [showLocked, setShowLocked] = useState(true);
  const session = useMemo(() => {
    const player = new DialoguePlayer(script, vars, startAt);
    const shown: Shown[] = [];
    let choices: Extract<Event, { type: 'choices' }> | null = null;
    const advance = () => {
      for (let g = 0; g < 500; g++) {
        const e = player.next();
        if (e.type === 'line') shown.push({ kind: 'line', speaker: e.speaker, text: e.text, tags: e.tags });
        else if (e.type === 'command') shown.push({ kind: 'cmd', text: `<<${e.name}${e.args ? ' ' + e.args : ''}>>` });
        else if (e.type === 'choices') {
          choices = e;
          return;
        } else {
          shown.push({ kind: 'end', text: e.reason });
          choices = null;
          return;
        }
      }
    };
    advance();
    return { player, shown, get choices() { return choices; }, pick(i: number, text: string) {
      shown.push({ kind: 'pick', text });
      choices = null;
      player.choose(i);
      advance();
    } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, run, startAt]);
  const [, force] = useState(0);
  const c = session.choices as Extract<Event, { type: 'choices' }> | null;

  return (
    <div className="play">
      <div className="play-log">
        {session.shown.map((s, i) =>
          s.kind === 'line' ? (
            <div key={i} className={`pl-line ${s.speaker ? '' : 'narr'}`}>
              {s.speaker && <span className="who">{s.speaker}</span>}
              <span>{s.text}</span>
              {s.tags.length > 0 && <span className="tags">{s.tags.map((t) => '#' + t).join(' ')}</span>}
            </div>
          ) : s.kind === 'pick' ? (
            <div key={i} className="pl-pick">
              → {s.text}
            </div>
          ) : s.kind === 'cmd' ? (
            <div key={i} className="pl-cmd">
              {s.text}
            </div>
          ) : (
            <div key={i} className="pl-end">
              {s.text}
            </div>
          ),
        )}
        {c && (
          <div className="pl-choices">
            {c.options
              .filter((o) => o.available || showLocked)
              .map((o) => (
                <button
                  key={o.index}
                  className="btn"
                  disabled={!o.available}
                  title={o.cond ? `Condition: ${o.cond}` : undefined}
                  onClick={() => {
                    session.pick(o.index, o.text);
                    force((n) => n + 1);
                    setTimeout(() => document.querySelector('.play-log')?.scrollTo({ top: 1e6, behavior: 'smooth' }), 0);
                  }}
                >
                  {o.available ? '' : '🔒 '}
                  {o.text}
                  {!o.available && <span className="hint"> ({o.cond})</span>}
                </button>
              ))}
          </div>
        )}
      </div>
      <aside className="play-side">
        <button className="btn primary" onClick={() => setRun((r) => r + 1)}>
          ↺ Restart
        </button>
        <div>
          <label className="label">Start at</label>
          <select className="field" value={startAt} onChange={(e) => setStartAt(e.target.value)}>
            {script.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Starting variables</label>
          {script.variables.length === 0 && <span className="hint">This dialogue uses no variables.</span>}
          {script.variables.map((v) => (
            <div key={v} className="var-row">
              <code>${v}</code>
              <input
                className="field"
                value={String(vars[v] ?? '')}
                onChange={(e) => {
                  const raw = e.target.value;
                  const val: Value = raw === 'true' ? true : raw === 'false' ? false : raw !== '' && !isNaN(Number(raw)) ? Number(raw) : raw;
                  setVars({ ...vars, [v]: val });
                }}
                onBlur={() => setRun((r) => r + 1)}
              />
              <span className="now">now: {String(session.player.vars[v] ?? '—')}</span>
            </div>
          ))}
          {script.variables.length > 0 && <p className="hint">Change a value, then Restart.</p>}
        </div>
        <label className="check">
          <input type="checkbox" checked={showLocked} onChange={() => setShowLocked(!showLocked)} /> Show locked choices
        </label>
        <div className="hint">Visited: {[...session.player.visited].map((id) => script.nodes.find((n) => n.id === nodeId(id))?.title ?? id).join(' → ')}</div>
      </aside>
    </div>
  );
}
