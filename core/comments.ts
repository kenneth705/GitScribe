// Review comments, stored next to the project (not inside the Markdown) so documents stay
// clean: .gitscribe/comments/<doc id>.json. Keyed by the document's stable id, so renames and
// moves keep their comments. Comments are anchored to a quoted piece of text.
import fs from 'node:fs/promises';
import path from 'node:path';
import { newId } from './doc';

export type Reply = { id: string; author: string; text: string; created: number };
export type Comment = {
  id: string;
  quote: string;
  /** Which occurrence of `quote` in the document (0 = first). */
  occurrence: number;
  author: string;
  text: string;
  created: number;
  resolved: boolean;
  replies: Reply[];
};

export const COMMENTS_DIR = '.gitscribe/comments';
const file = (root: string, docId: string) => path.join(root, COMMENTS_DIR, `${String(docId).replace(/[^\w-]/g, '_')}.json`);

export async function readComments(root: string, docId: string): Promise<Comment[]> {
  try {
    const list = JSON.parse(await fs.readFile(file(root, docId), 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function writeComments(root: string, docId: string, comments: Comment[]) {
  const p = file(root, docId);
  if (!comments.length) {
    await fs.rm(p, { force: true });
    return;
  }
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(comments, null, 2) + '\n');
}

/** Open (unresolved) comment counts per document id. */
export async function openCommentCounts(root: string): Promise<Record<string, number>> {
  const dir = path.join(root, COMMENTS_DIR);
  const out: Record<string, number> = {};
  let names: string[] = [];
  try {
    names = await fs.readdir(dir);
  } catch {
    return out;
  }
  for (const n of names.filter((x) => x.endsWith('.json'))) {
    try {
      const list = JSON.parse(await fs.readFile(path.join(dir, n), 'utf8')) as Comment[];
      const open = list.filter((c) => !c.resolved).length;
      if (open) out[n.replace(/\.json$/, '')] = open;
    } catch {
      /* skip a broken file */
    }
  }
  return out;
}

export function makeComment(quote: string, occurrence: number, author: string, text: string): Comment {
  return { id: newId(), quote, occurrence, author, text, created: Date.now(), resolved: false, replies: [] };
}

export function makeReply(author: string, text: string): Reply {
  return { id: newId(), author, text, created: Date.now() };
}
