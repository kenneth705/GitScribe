import { chooseSuggestion, suggestions, useWikiSuggest } from './wikiLinks';
import { useDocsCache } from './useProjectDocs';
import { DOC_TYPE_MAP } from '../../core/doctypes';

/** The pop-up list shown while typing a [[link. */
export function WikiSuggest() {
  const s = useWikiSuggest((x) => x.s);
  const index = useDocsCache((c) => c.index);
  if (!s) return null;
  const items = suggestions(s.query);
  const top = Math.min(s.top, window.innerHeight - 40 - Math.max(1, items.length) * 30);
  return (
    <div className="menu wiki-suggest" style={{ left: Math.min(s.left, window.innerWidth - 280), top }} onMouseDown={(e) => e.preventDefault()}>
      <div className="group">Link to…</div>
      {items.length === 0 && (
        <div className="hint" style={{ padding: '4px 9px 6px' }}>
          {s.query ? <>No match. Finish with ]] to link to a new doc.</> : <>Start typing a title…</>}
        </div>
      )}
      {items.map((t, i) => {
        const type = index?.resolve(t)?.meta.type;
        return (
          <button
            key={t}
            className={i === s.index ? 'active' : ''}
            style={i === s.index ? undefined : { background: 'transparent', color: 'inherit' }}
            onMouseEnter={() => {
              const current = useWikiSuggest.getState().s;
              if (current && current.index !== i) useWikiSuggest.setState({ s: { ...current, index: i } });
            }}
            onClick={() => chooseSuggestion(t)}
          >
            <span>{DOC_TYPE_MAP[type ?? 'text']?.icon ?? '📄'}</span>
            {t}
          </button>
        );
      })}
    </div>
  );
}
