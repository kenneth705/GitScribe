import { useMemo, useState } from 'react';
import { useProjectDocs } from './useProjectDocs';
import { useStore } from './store';
import { ProjectSearch } from '../../core/search';
import { DOC_TYPE_MAP } from '../../core/doctypes';
import { ask } from './Prompt';

/** Builds the search index while a search is showing; rebuilds when content changes. */
function useSearchIndex(active: boolean) {
  const { docs } = useProjectDocs(active);
  return useMemo(() => (docs ? new ProjectSearch(docs) : null), [docs]);
}

function Highlight({ text, query }: { text: string; query: string }) {
  const words = query
    .replace(/\b\w+:("[^"]+"|\S+)/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return <>{text}</>;
  const re = new RegExp(`(${words.join('|')})`, 'gi');
  return (
    <>
      {text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>))}
    </>
  );
}

export function SearchResults() {
  const query = useStore((s) => s.search);
  const selected = useStore((s) => s.selected);
  const collections = useStore((s) => s.project?.settings.collections ?? []);
  const index = useSearchIndex(!!query.trim());
  const hits = useMemo(() => (index && query.trim() ? index.search(query) : null), [index, query]);
  const saved = collections.some((c) => c.query === query.trim());

  return (
    <div className="search-results">
      <div className="search-meta">
        <span>{hits == null ? 'Searching…' : `${hits.length} result${hits.length === 1 ? '' : 's'}`}</span>
        {!saved && hits && (
          <button
            className="link-btn"
            onClick={async () => {
              const name = await ask('Name this collection', query.trim(), { okLabel: 'Save' });
              if (!name?.trim()) return;
              void useStore.getState().saveSettings({ collections: [...collections, { name: name.trim(), query: query.trim() }] });
            }}
          >
            ☆ Save as collection
          </button>
        )}
      </div>
      {hits?.length === 0 && (
        <p className="hint" style={{ padding: '4px 10px' }}>
          Nothing found. Try fewer words, or filters like <code>type:quest</code>, <code>status:draft</code>, <code>tag:act1</code>, <code>in:Characters</code>.
        </p>
      )}
      {hits?.map((h) => (
        <button key={h.path} className={`hit ${selected?.path === h.path ? 'sel' : ''}`} onClick={() => void useStore.getState().select(h.path, 'doc')}>
          <div className="hit-title">
            <span>{DOC_TYPE_MAP[h.type]?.icon ?? '📄'}</span>
            <Highlight text={h.title} query={query} />
          </div>
          {h.snippet && (
            <div className="hit-snip">
              <Highlight text={h.snippet} query={query} />
            </div>
          )}
          <div className="hit-path">{h.path.replace(/\.md$/, '')}</div>
        </button>
      ))}
    </div>
  );
}

export function Collections() {
  const collections = useStore((s) => s.project?.settings.collections ?? []);
  const query = useStore((s) => s.search);
  const [open, setOpen] = useState(true);
  if (!collections.length) return null;
  return (
    <div className="collections">
      <button className="collections-head" onClick={() => setOpen(!open)}>
        <span className={`twisty ${open ? 'open' : ''}`}>▶</span> Collections
      </button>
      {open &&
        collections.map((c) => (
          <div key={c.name + c.query} className={`node ${query === c.query ? 'sel' : ''}`} style={{ paddingLeft: 18 }} onClick={() => useStore.getState().set({ search: c.query })} title={c.query}>
            <span className="ico">☆</span>
            <span className="name">{c.name}</span>
            <span
              className="icon-btn mini"
              title="Remove collection"
              onClick={(e) => {
                e.stopPropagation();
                if (!confirm(`Remove the collection “${c.name}”? (No documents are deleted.)`)) return;
                void useStore.getState().saveSettings({ collections: collections.filter((x) => x !== c) });
                if (query === c.query) useStore.getState().set({ search: '' });
              }}
            >
              ✕
            </span>
          </div>
        ))}
    </div>
  );
}
