import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useStore } from './store';
import { DOC_TYPES, docType, type FieldDef } from '../../core/doctypes';
import { toDisplaySrc } from './paths';
import { countWords } from '../../core/doc';
import { diffWordsWithSpace } from 'diff';
import { useLinkIndex } from './useProjectDocs';
import { useComments, replyTo, setResolved, deleteComment, revealComment, addCommentFromSelection } from './comments';
import { openWikiTarget } from './wikiLinks';
import { DOC_TYPE_MAP } from '../../core/doctypes';
import type { Link } from '../../core/links';
import type { BinderNode, HistoryEntry } from '../../core/types';

type Tab = 'info' | 'links' | 'comments' | 'notes' | 'history';

export function Inspector() {
  const tab = useStore((s) => s.inspectorTab);
  const setTab = (t: Tab) => useStore.getState().set({ inspectorTab: t });
  const openComments = useComments((c) => c.list.filter((x) => !x.resolved).length);
  return (
    <aside className="inspector">
      <div className="inspector-tabs">
        <button className={tab === 'info' ? 'on' : ''} onClick={() => setTab('info')}>
          Details
        </button>
        <button className={tab === 'links' ? 'on' : ''} onClick={() => setTab('links')}>
          Links
        </button>
        <button className={tab === 'comments' ? 'on' : ''} onClick={() => setTab('comments')}>
          Comments{openComments ? <span className="badge">{openComments}</span> : null}
        </button>
        <button className={tab === 'notes' ? 'on' : ''} onClick={() => setTab('notes')}>
          Notes
        </button>
        <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
          History
        </button>
      </div>
      <div className="inspector-body">
        {tab === 'info' && <Details />}
        {tab === 'links' && <LinksTab />}
        {tab === 'comments' && <CommentsTab />}
        {tab === 'notes' && <Notes />}
        {tab === 'history' && <History />}
      </div>
    </aside>
  );
}

function allTitles(n: BinderNode | null, out: string[] = []): string[] {
  if (!n) return out;
  if (n.kind === 'doc') out.push(n.title);
  for (const c of n.children ?? []) allTitles(c, out);
  return out;
}

function Details() {
  const doc = useStore((s) => s.doc)!;
  const settings = useStore((s) => s.project!.settings);
  const binder = useStore((s) => s.binder);
  const setMeta = useStore((s) => s.setMeta);
  const t = docType(doc.meta.type);
  const titles = useMemo(() => [...new Set(allTitles(binder))].sort(), [binder]);
  const m = doc.meta;

  return (
    <>
      <datalist id="doc-titles">
        {titles.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <div>
        <label className="label">Synopsis</label>
        <textarea
          className="field"
          rows={4}
          placeholder="A short summary. Shown on the corkboard."
          value={String(m.synopsis ?? '')}
          onChange={(e) => setMeta({ synopsis: e.target.value })}
        />
      </div>
      <div className="row2">
        <div>
          <label className="label">Status</label>
          <select className="field" value={String(m.status ?? '')} onChange={(e) => setMeta({ status: e.target.value })}>
            <option value="">—</option>
            {settings.statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Label</label>
          <select className="field" value={String(m.label ?? '')} onChange={(e) => setMeta({ label: e.target.value })}>
            <option value="">—</option>
            {settings.labels.map((l) => (
              <option key={l.name}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label">Type</label>
        <select className="field" value={t.id} onChange={(e) => setMeta({ type: e.target.value })}>
          {DOC_TYPES.map((d) => (
            <option key={d.id} value={d.id}>
              {d.icon} {d.name}
            </option>
          ))}
        </select>
      </div>
      <div className="row2">
        <div>
          <label className="label">Word target</label>
          <input
            className="field"
            type="number"
            min={0}
            placeholder="None"
            value={m.target ? Number(m.target) : ''}
            onChange={(e) => setMeta({ target: e.target.value ? Math.max(0, Number(e.target.value)) : undefined })}
          />
        </div>
        <div>
          <label className="label">Words</label>
          <div className="field" style={{ background: 'transparent', borderColor: 'transparent', paddingLeft: 0 }}>
            {countWords(doc.body).toLocaleString()}
          </div>
        </div>
      </div>
      <div>
        <label className="label">Tags</label>
        <Chips value={asList(m.tags)} onChange={(tags) => setMeta({ tags })} placeholder="Add tag…" />
      </div>
      {t.fields.map((f) => (
        <FieldInput key={f.key} field={f} value={m[f.key]} onChange={(v) => setMeta({ [f.key]: v })} />
      ))}
    </>
  );
}

const asList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []);

function FieldInput({ field, value, onChange }: { field: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const docPath = useStore((s) => s.doc!.path);
  const label = (
    <label className="label" title={field.hint}>
      {field.label}
    </label>
  );
  switch (field.kind) {
    case 'longtext':
      return (
        <div>
          {label}
          <textarea className="field" rows={3} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case 'number':
      return (
        <div>
          {label}
          <input className="field" type="number" value={value == null || value === '' ? '' : Number(value)} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
        </div>
      );
    case 'list':
    case 'links':
      return (
        <div>
          {label}
          <Chips value={asList(value)} onChange={onChange} placeholder={field.hint ?? 'Add…'} suggest={field.kind === 'links'} />
        </div>
      );
    case 'link':
      return (
        <div>
          {label}
          <input className="field" list="doc-titles" placeholder={field.hint ?? 'Document title'} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case 'image': {
      const src = typeof value === 'string' && value ? value : '';
      return (
        <div>
          {label}
          <div
            className="img-field"
            title="Click to choose an image"
            onClick={async () => {
              const [img] = await api.pickImages(docPath);
              if (img) onChange(img.link);
            }}
          >
            {src ? <img src={toDisplaySrc(docPath, src)} alt={field.label} /> : <span>＋ Add image</span>}
          </div>
          {src && (
            <button className="btn ghost" style={{ marginTop: 4 }} onClick={() => onChange('')}>
              Remove
            </button>
          )}
        </div>
      );
    }
    default:
      return (
        <div>
          {label}
          <input className="field" placeholder={field.hint} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
  }
}

function Chips({ value, onChange, placeholder, suggest }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; suggest?: boolean }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const v = draft.trim().replace(/,$/, '');
    if (v && !value.includes(v)) onChange([...value, v]);
    setDraft('');
  };
  return (
    <div className="chips">
      {value.map((v) => (
        <span className="chip" key={v}>
          {v}
          <button title="Remove" onClick={() => onChange(value.filter((x) => x !== v))}>
            ✕
          </button>
        </span>
      ))}
      <input
        value={draft}
        list={suggest ? 'doc-titles' : undefined}
        placeholder={value.length ? '' : placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add();
          } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
      />
    </div>
  );
}

function Notes() {
  const doc = useStore((s) => s.doc)!;
  const setMeta = useStore((s) => s.setMeta);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <label className="label">Document notes</label>
      <textarea
        className="field"
        style={{ flex: 1, minHeight: 300 }}
        placeholder="Private notes, research, reminders… Saved with the document but not part of its text."
        value={String(doc.meta.notes ?? '')}
        onChange={(e) => setMeta({ notes: e.target.value })}
      />
    </div>
  );
}

function when(ts: number) {
  const d = new Date(ts);
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.round(diff / 60_000)} min ago`;
  if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)} h ago`;
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function History() {
  const doc = useStore((s) => s.doc)!;
  const [items, setItems] = useState<HistoryEntry[] | null>(null);
  const [name, setName] = useState('');
  const [preview, setPreview] = useState<{ entry: HistoryEntry; body: string } | null>(null);
  const s = useStore.getState;

  const load = async () => setItems(await api.history(doc.path));
  useEffect(() => {
    void load();
    setPreview(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.path]);

  const take = async () => {
    await s().flush();
    await api.snapshot(doc.path, name.trim() || 'Snapshot');
    setName('');
    s().toast('Snapshot saved. You can always come back to this version.', 'success');
    void s().refreshSync();
    await load();
  };

  const open = async (entry: HistoryEntry) => {
    const v = await api.readAt(entry.oid, doc.path);
    setPreview(v ? { entry, body: v.body } : null);
  };

  const restore = async () => {
    if (!preview) return;
    if (!confirm('Replace the current text with this version?\n\nYour current text is kept in the history, so you can switch back.')) return;
    await s().flush();
    await api.snapshot(doc.path, 'Before restoring an older version');
    s().replaceDoc({ ...s().doc!, body: preview.body });
    setPreview(null);
    s().toast('Older version restored.', 'success');
    await load();
  };

  return (
    <>
      <div>
        <label className="label">Take a snapshot</label>
        <div style={{ display: 'flex', gap: 6 }}>
          <input className="field" placeholder="Name, e.g. “Before rewrite”" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void take()} />
          <button className="btn primary" onClick={() => void take()}>
            Save
          </button>
        </div>
        <p className="hint" style={{ marginTop: 6 }}>
          Your work is also saved automatically every few minutes. Snapshots are named save points you can find easily later.
        </p>
      </div>

      {preview && <VersionPreview entry={preview.entry} oldBody={preview.body} currentBody={doc.body} onRestore={() => void restore()} onClose={() => setPreview(null)} />}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label className="label">Versions</label>
        {items === null && <span className="hint">Loading…</span>}
        {items?.length === 0 && <span className="hint">No saved versions yet. They appear after the first automatic save.</span>}
        {items?.map((h) => (
          <div key={h.oid} className={`history-item ${h.snapshot ? 'snap' : ''}`} onClick={() => void open(h)}>
            <span>
              {h.snapshot ? '📸 ' : ''}
              {h.message.replace(/^Snapshot: /, '').replace(/ — .*$/, '')}
            </span>
            <span className="when">
              {when(h.timestamp)} · {h.author}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/** Markdown → readable text for comparing versions (keeps line breaks, drops syntax). */
function readable(md: string) {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '[image: $1]')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^(\s*)[-*+]\s+/gm, '$1• ')
    .replace(/(\*\*|__|~~|`)/g, '')
    .replace(/(^|[^*\w])[*_]([^*_\n]+)[*_]/g, '$1$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function VersionPreview({ entry, oldBody, currentBody, onRestore, onClose }: { entry: HistoryEntry; oldBody: string; currentBody: string; onRestore: () => void; onClose: () => void }) {
  const [mode, setMode] = useState<'changes' | 'text'>('changes');
  const oldText = useMemo(() => readable(oldBody), [oldBody]);
  const curText = useMemo(() => readable(currentBody), [currentBody]);
  const parts = useMemo(() => (mode === 'changes' ? diffWordsWithSpace(oldText, curText) : []), [mode, oldText, curText]);
  const same = oldBody === currentBody;
  return (
    <div>
      <label className="label">Version from {when(entry.timestamp)}</label>
      <div className="segmented" style={{ marginBottom: 6 }}>
        <button className={mode === 'changes' ? 'on' : ''} onClick={() => setMode('changes')}>
          Changes since
        </button>
        <button className={mode === 'text' ? 'on' : ''} onClick={() => setMode('text')}>
          Old text
        </button>
      </div>
      {mode === 'changes' && !same && (
        <div className="diff-legend">
          <span>
            <del>removed</del> since then
          </span>
          <span>
            <ins style={{ textDecoration: 'none', background: 'rgba(76,195,138,.22)' }}>added</ins> since then
          </span>
        </div>
      )}
      <div className="field diff">
        {mode === 'text' ? (
          oldText || <i className="hint">(empty)</i>
        ) : same ? (
          <i className="hint">Identical to the current text.</i>
        ) : (
          parts.map((p, i) => {
            const previous = parts[i - 1];
            const separator = previous?.removed && p.added && !/\s$/.test(previous.value) && !/^\s/.test(p.value) ? ' ' : '';
            return <span key={i}>{separator}{p.added ? <ins>{p.value}</ins> : p.removed ? <del>{p.value}</del> : p.value}</span>;
          })
        )}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
        <button className="btn primary" disabled={same} onClick={onRestore}>
          Restore this version
        </button>
        <button className="btn ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

function LinksTab() {
  const doc = useStore((s) => s.doc)!;
  const index = useLinkIndex(true);
  if (!index) return <span className="hint">Reading the project…</span>;
  const out = index.outgoing(doc.path);
  const back = index.backlinks(doc.path);
  const titleOf = (p: string | null) => (p ? (index.docs.find((d) => d.path === p)?.meta.title ?? p) : '');
  const typeOf = (p: string | null) => (p ? index.docs.find((d) => d.path === p)?.meta.type : undefined);
  const why = (l: Link) => (l.kind === 'field' ? l.field : l.kind === 'relationship' ? (l.label ? `relationship: ${l.label}` : 'relationship') : 'mentioned in text');
  const Row = ({ path, target, l }: { path: string | null; target: string; l: Link }) => (
    <button className={`link-row ${path ? '' : 'broken'}`} onClick={() => void (path ? useStore.getState().select(path, 'doc') : openWikiTarget(target))}>
      <span>{path ? (DOC_TYPE_MAP[typeOf(path) ?? 'text']?.icon ?? '📄') : '＋'}</span>
      <span className="t">{path ? titleOf(path) : target}</span>
      <span className="why">{path ? why(l) : 'missing: click to create'}</span>
    </button>
  );
  return (
    <>
      <p className="hint" style={{ margin: 0 }}>
        Type <code>[[</code> in the text to link to another document. Fields like Faction or Quest giver also count as links.
      </p>
      <div>
        <label className="label">Linked from ({back.length})</label>
        {back.length === 0 && <span className="hint">Nothing links here yet.</span>}
        {back.map((l, i) => (
          <Row key={i} path={l.from} target={l.from} l={l} />
        ))}
      </div>
      <div>
        <label className="label">Links to ({out.length})</label>
        {out.length === 0 && <span className="hint">This document doesn't link anywhere yet.</span>}
        {out.map((l, i) => (
          <Row key={i} path={l.to} target={l.target} l={l} />
        ))}
      </div>
    </>
  );
}

function CommentsTab() {
  const { list, active, showResolved } = useComments();
  const locked = useStore((s) => s.doc?.meta.status === 'Locked');
  const shown = list.filter((c) => showResolved || !c.resolved).sort((a, b) => Number(a.resolved) - Number(b.resolved) || a.created - b.created);
  const resolvedCount = list.filter((c) => c.resolved).length;
  return (
    <>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <button
          className="btn primary"
          disabled={locked}
          onClick={() => {
            const ed = useStore.getState().activeEditor?.editor;
            if (ed) void addCommentFromSelection(ed);
          }}
        >
          💬 Comment on selection
        </button>
        <span className="hint">⌥⌘M</span>
      </div>
      {list.length === 0 && <p className="hint">No comments yet. Select some text and add one, for a review note, a question or a suggestion.</p>}
      {shown.map((c) => (
        <div key={c.id} className={`comment ${c.id === active ? 'active' : ''} ${c.resolved ? 'resolved' : ''}`} onClick={() => revealComment(c)}>
          <div className="quote">“{c.quote.length > 120 ? c.quote.slice(0, 118) + '…' : c.quote}”</div>
          <div className="c-body">
            <b>{c.author}</b> <span className="when">{when(c.created)}</span>
            <div>{c.text}</div>
          </div>
          {c.replies.map((r) => (
            <div key={r.id} className="c-body reply">
              <b>{r.author}</b> <span className="when">{when(r.created)}</span>
              <div>{r.text}</div>
            </div>
          ))}
          <div className="c-actions" onClick={(e) => e.stopPropagation()}>
            {!c.resolved && (
              <input
                className="field"
                placeholder="Reply…"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                    void replyTo(c.id, e.currentTarget.value.trim());
                    e.currentTarget.value = '';
                  }
                }}
              />
            )}
            <button className="btn ghost" onClick={() => void setResolved(c.id, !c.resolved)}>
              {c.resolved ? 'Reopen' : '✓ Resolve'}
            </button>
            <button className="icon-btn" title="Delete comment" onClick={() => confirm('Delete this comment and its replies?') && void deleteComment(c.id)}>
              🗑
            </button>
          </div>
        </div>
      ))}
      {resolvedCount > 0 && (
        <label className="check">
          <input type="checkbox" checked={showResolved} onChange={() => useComments.setState({ showResolved: !showResolved })} /> Show {resolvedCount} resolved
        </label>
      )}
    </>
  );
}
