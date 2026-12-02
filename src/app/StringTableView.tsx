// Spreadsheet-style editor for in-game text. Edits are written back as readable Markdown.
import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useStore } from './store';
import { parseStrings, serializeStrings, checkStrings, stringsToCSV, stringsToJSON, limitOf, charCount, type StringEntry, type StringTable } from '../../core/strings';
import { slugify } from '../../core/doc';
import { Popup } from './NewMenu';

function AutoText({ value, onChange, className, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; className?: string; placeholder?: string; autoFocus?: boolean }) {
  return (
    <textarea
      autoFocus={autoFocus}
      className={`cell ${className ?? ''}`}
      rows={Math.max(1, value.split('\n').length)}
      value={value}
      placeholder={placeholder}
      spellCheck
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function StringTableView() {
  const doc = useStore((s) => s.doc)!;
  const docVersion = useStore((s) => s.docVersion);
  // Edit a local copy so half-typed text (trailing spaces, empty lines) isn't normalised away
  // by the Markdown round-trip; reload only when the doc is replaced from outside.
  const [table, setTable] = useState<StringTable>(() => parseStrings(doc.body));
  useEffect(() => setTable(parseStrings(useStore.getState().doc!.body)), [docVersion]);
  const defaultLimit = Number(doc.meta.default_limit) || undefined;
  const issues = useMemo(() => checkStrings(table, defaultLimit), [table, defaultLimit]);
  const [filter, setFilter] = useState('');
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [focusRow, setFocusRow] = useState<number | null>(null);

  const write = (t: StringTable) => {
    setTable(t);
    useStore.getState().setBody(serializeStrings(t));
  };
  const update = (i: number, patch: Partial<StringEntry>) => write({ ...table, entries: table.entries.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  const setField = (i: number, key: string, v: string) => update(i, { fields: { ...table.entries[i].fields, [key]: v } });

  const addRow = () => {
    const prefix = table.entries.at(-1)?.id.replace(/[^_]*$/, '') || 'STRING_';
    let n = table.entries.length + 1;
    const ids = new Set(table.entries.map((e) => e.id));
    while (ids.has(`${prefix}${n}`)) n++;
    write({ ...table, entries: [...table.entries, { id: `${prefix}${n}`, text: '', fields: { context: '' } }] });
    setFilter('');
    setFocusRow(table.entries.length);
  };

  const exp = async (kind: 'csv' | 'json') => {
    setMenu(null);
    const s = useStore.getState();
    const content = kind === 'csv' ? stringsToCSV(table) : JSON.stringify(stringsToJSON(table), null, 2) + '\n';
    try {
      const saved = await api.exportFile(`${slugify(doc.meta.title)}.${kind}`, content, kind.toUpperCase(), [kind]);
      if (saved) s.toast(`Exported ${table.entries.length} strings: ${saved}`, 'success');
    } catch (e) {
      s.toast((e as Error).message, 'error');
    }
  };

  const q = filter.trim().toLowerCase();
  const rows = table.entries.map((e, i) => ({ e, i })).filter(({ e }) => !q || e.id.toLowerCase().includes(q) || e.text.toLowerCase().includes(q) || Object.values(e.fields).some((v) => v.toLowerCase().includes(q)));
  const errors = issues.filter((x) => x.severity === 'error').length;

  return (
    <div className="strings">
      <div className="toolbar dialogue-bar">
        <input className="field" style={{ maxWidth: 240 }} placeholder="Filter strings…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <span className="hint" style={{ marginLeft: 8 }}>
          {table.entries.length} strings{defaultLimit ? ` · default limit ${defaultLimit}` : ''}
        </span>
        <span style={{ flex: 1 }} />
        <span className={`problems ${errors ? 'bad' : issues.length ? 'warn' : 'ok'}`}>
          {errors ? `⛔ ${errors} problem${errors > 1 ? 's' : ''}` : issues.length ? `⚠︎ ${issues.length} warning${issues.length > 1 ? 's' : ''}` : '✓ No problems'}
        </span>
        <button className="btn" disabled={doc.meta.status === 'Locked'} onClick={addRow}>
          + Add string
        </button>
        <button className="btn" onClick={(e) => setMenu({ x: e.clientX - 150, y: e.clientY + 14 })}>
          Export ▾
        </button>
      </div>
      {menu && (
        <Popup x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <div className="group">Export for the game</div>
          <button onClick={() => void exp('csv')}>📊 CSV (all columns, for localisation)</button>
          <button onClick={() => void exp('json')}>{'{ }'} JSON (ID → text)</button>
        </Popup>
      )}
      <fieldset className="strings-scroll lock-wrap" disabled={doc.meta.status === 'Locked'}>
        <table>
          <thead>
            <tr>
              <th style={{ width: '22%' }}>ID</th>
              <th>Text</th>
              <th style={{ width: '18%' }}>Context</th>
              <th style={{ width: 92 }}>Length</th>
              <th style={{ width: '16%' }}>Notes</th>
              <th style={{ width: 34 }} />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ e, i }) => {
              const lim = limitOf(e, defaultLimit);
              const n = charCount(e.text);
              const mine = issues.filter((x) => x.index === i);
              return (
                <tr key={i} className={mine.some((x) => x.severity === 'error') ? 'bad' : ''} title={mine.map((x) => x.message).join('\n') || undefined}>
                  <td>
                    <input className={`cell mono ${mine.some((x) => /ID/.test(x.message)) ? 'err' : ''}`} value={e.id} onChange={(ev) => update(i, { id: ev.target.value.replace(/\s+/g, '_') })} />
                  </td>
                  <td>
                    <AutoText className="text" autoFocus={focusRow === i} value={e.text} placeholder="Text the player sees…" onChange={(v) => update(i, { text: v })} />
                  </td>
                  <td>
                    <AutoText value={e.fields.context ?? ''} placeholder="Where it appears" onChange={(v) => setField(i, 'context', v)} />
                  </td>
                  <td>
                    <div className={`len ${lim && n > lim ? 'over' : ''}`}>
                      <span>{n}</span>
                      <span className="sl">/</span>
                      <input
                        className="cell lim"
                        value={e.fields.limit ?? ''}
                        placeholder={defaultLimit ? String(defaultLimit) : '—'}
                        title="Character limit"
                        onChange={(ev) => setField(i, 'limit', ev.target.value.replace(/\D/g, ''))}
                      />
                    </div>
                    {lim ? (
                      <div className="lenbar">
                        <span style={{ width: `${Math.min(100, (n / lim) * 100)}%` }} />
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <AutoText value={e.fields.notes ?? ''} placeholder="Notes for translators…" onChange={(v) => setField(i, 'notes', v)} />
                  </td>
                  <td>
                    <button
                      className="icon-btn"
                      title="Delete this string"
                      onClick={() => confirm(`Delete ${e.id}?`) && write({ ...table, entries: table.entries.filter((_, j) => j !== i) })}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {table.entries.length === 0 && (
          <div className="empty">
            <div>
              <h3>No strings yet</h3>
              <button className="btn primary" onClick={addRow}>
                + Add the first string
              </button>
            </div>
          </div>
        )}
      </fieldset>
    </div>
  );
}
