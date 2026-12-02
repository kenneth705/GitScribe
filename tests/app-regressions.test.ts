import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BinderNode, Doc } from '../core/types';
import { useStore } from '../src/app/store';
import { unfinishedWikiQuery } from '../src/app/wikiLinks';

const first: BinderNode = { kind: 'doc', path: 'Manuscript/start.md', name: 'start.md', title: 'Start here', type: 'text' };
const binder: BinderNode = { kind: 'folder', path: '', name: 'Project', title: 'Project', type: 'folder', children: [first] };

afterEach(() => {
  vi.unstubAllGlobals();
  useStore.getState().set({ project: null, binder: null, selected: null, doc: null, board: null, dirty: false });
});

describe('startup selection', () => {
  it('preserves a selection made while the binder is loading', async () => {
    let resolveBinder!: (value: BinderNode) => void;
    const loading = new Promise<BinderNode>((resolve) => { resolveBinder = resolve; });
    let binderStarted!: () => void;
    const started = new Promise<void>((resolve) => { binderStarted = resolve; });
    const readDoc = vi.fn();
    vi.stubGlobal('document', { title: '' });
    vi.stubGlobal('window', { gitscribe: { invoke: (name: string) => {
      if (name === 'binder') { binderStarted(); return loading; }
      if (name === 'syncState') return Promise.resolve({ state: 'no-remote' });
      if (name === 'readDoc') return readDoc();
      throw new Error(`Unexpected IPC call: ${name}`);
    } } });

    const project = useStore.getState().setProject({ root: '/tmp/project', settings: { name: 'Project', version: 1, statuses: [], labels: [] } });
    await started;
    useStore.getState().set({ selected: { path: 'Characters/mira.md', kind: 'doc' } });
    resolveBinder(binder);
    await project;

    expect(useStore.getState().selected?.path).toBe('Characters/mira.md');
    expect(readDoc).not.toHaveBeenCalled();
  });
});

describe('binder relocation', () => {
  it('keeps an open document and selection at the renamed path', async () => {
    const doc: Doc = { path: first.path, meta: { id: 'start', type: 'text', title: first.title }, body: 'Draft' };
    vi.stubGlobal('window', { gitscribe: { invoke: (name: string) => {
      if (name === 'binder') return Promise.resolve(binder);
      throw new Error(`Unexpected IPC call: ${name}`);
    } } });
    useStore.getState().set({ doc, selected: { path: doc.path, kind: 'doc' } });

    const next = 'Manuscript/opening.md';
    await useStore.getState().relocate(doc.path, async () => next);

    expect(useStore.getState().doc?.path).toBe(next);
    expect(useStore.getState().selected?.path).toBe(next);
  });
});

describe('wiki autocomplete', () => {
  it('matches an unfinished link and ignores completed links', () => {
    expect(unfinishedWikiQuery('See [[Mi', '')).toBe('Mi');
    expect(unfinishedWikiQuery('See [[Mira', ']] and more')).toBeNull();
    expect(unfinishedWikiQuery('See [[Mira]] and ', '')).toBeNull();
    expect(unfinishedWikiQuery('See [[Mi', ' [[Other]]')).toBe('Mi');
  });
});
