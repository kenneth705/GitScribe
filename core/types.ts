// Shared types between the Electron main process, the UI and tests.

export type DocMeta = {
  id: string;
  type: string;
  title: string;
  status?: string;
  label?: string;
  synopsis?: string;
  tags?: string[];
  [key: string]: unknown;
};

export type Doc = {
  /** Path relative to the project root, always with forward slashes. */
  path: string;
  meta: DocMeta;
  body: string;
};

export type BinderNode = {
  kind: 'folder' | 'doc';
  /** Relative path ("Characters" or "Characters/mira.md"). Root folder is "". */
  path: string;
  name: string;
  title: string;
  type: string;
  status?: string;
  label?: string;
  synopsis?: string;
  children?: BinderNode[];
};

export type ProjectSettings = {
  name: string;
  version: 1;
  statuses: string[];
  labels: { name: string; color: string }[];
  author?: { name: string; email: string };
  remote?: string;
  /** Saved searches shown in the binder. */
  collections?: { name: string; query: string }[];
  /** Word goals. `session` = words per writing session, `project` = whole manuscript. */
  targets?: { session?: number; project?: number };
};

export type SyncState =
  | { state: 'no-remote' }
  | { state: 'synced' }
  | { state: 'ahead'; commits: number }
  | { state: 'dirty' }
  | { state: 'offline'; message: string }
  | { state: 'error'; message: string };

export type SyncResult = {
  ok: boolean;
  message: string;
  pulled: number;
  pushed: boolean;
  /** Files where a teammate's version was kept as a separate copy. */
  conflictCopies: string[];
};

export type HistoryEntry = {
  oid: string;
  message: string;
  author: string;
  timestamp: number;
  snapshot: boolean;
};
