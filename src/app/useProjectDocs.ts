// Every document in the project (meta + body), cached and refreshed when content changes.
// Shared by search, links/backlinks, graphs and boards.
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { api } from './api';
import { useStore } from './store';
import { LinkIndex, type LinkDoc } from '../../core/links';

type Cache = { stamp: number; docs: LinkDoc[] | null; loading: boolean; index: LinkIndex | null };
export const useDocsCache = create<Cache>(() => ({ stamp: -1, docs: null, loading: false, index: null }));

let timer: ReturnType<typeof setTimeout> | null = null;

export function refreshDocs(delay = 300) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(async () => {
    const stamp = useStore.getState().contentStamp;
    if (!useStore.getState().project) return;
    useDocsCache.setState({ loading: true });
    try {
      const docs = await api.allDocs();
      useDocsCache.setState({ docs, stamp, loading: false, index: new LinkIndex(docs) });
    } catch {
      useDocsCache.setState({ loading: false });
    }
  }, delay);
}

/** Subscribe to the project's documents. Pass false to avoid loading while hidden. */
export function useProjectDocs(active = true) {
  const stamp = useStore((s) => s.contentStamp);
  const project = useStore((s) => s.project?.root);
  const cache = useDocsCache();
  useEffect(() => {
    if (!active || !project) return;
    if (cache.stamp !== stamp) refreshDocs(cache.docs ? 400 : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stamp, project]);
  return cache;
}

/** The link index, with the open document's unsaved text taken into account. */
export function useLinkIndex(active = true) {
  const { index, docs } = useProjectDocs(active);
  return useMemo(() => index, [index, docs]);
}
