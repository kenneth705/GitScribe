// GitScribe dialogue scripts: plain text that reads like a screenplay and maps cleanly onto
// Yarn Spinner, Ink and JSON.
//
//   ## intro                              ← a node (a passage of conversation)
//   MIRA: You're late. #mood:annoyed      ← a line: SPEAKER: text, optional #tags
//   The rain doesn't stop.                ← narration (no speaker)
//   <<set $met_mira = true>>              ← set a variable (also any other <<command>>)
//   <<if $reputation > 2>> … <<elseif …>> … <<else>> … <<endif>>
//   - "I got lost." -> lost               ← a choice that jumps to a node
//   - "Shh." <<if $sneaky>> #quiet        ← a choice with a condition; indented lines under it
//       PLAYER: (whispers) Shh.              are what happens when it's picked
//   -> next                               ← jump to another node
//   // comment                            ← ignored
import { parseExpr, parseSet, variablesIn, type Expr } from './expr';

export type Diag = { line: number; severity: 'error' | 'warning'; message: string };
export type Line = { kind: 'line'; speaker?: string; text: string; tags: string[]; line: number };
export type Command = { kind: 'command'; name: string; args: string; line: number; set?: { variable: string; value: Expr } };
export type If = { kind: 'if'; branches: { cond: string; expr?: Expr; body: Stmt[] }[]; else?: Stmt[]; line: number };
export type Choice = { text: string; target?: string; cond?: string; expr?: Expr; tags: string[]; body: Stmt[]; line: number };
export type Choices = { kind: 'choices'; options: Choice[]; line: number };
export type Jump = { kind: 'jump'; target: string; line: number };
export type Stmt = Line | Command | If | Choices | Jump;
export type DNode = { id: string; title: string; body: Stmt[]; line: number };
export type Script = { nodes: DNode[]; start: string; diagnostics: Diag[]; speakers: string[]; variables: string[] };

/** Node titles become identifiers: "The Vault Door" → "The_Vault_Door". */
export function nodeId(title: string): string {
  const s = title.trim().replace(/\s+/g, '_').replace(/[^\w]/g, '');
  return (/^\d/.test(s) ? `n_${s}` : s) || 'node';
}

type Tok =
  | { k: 'node'; title: string }
  | { k: 'line'; speaker?: string; text: string; tags: string[] }
  | { k: 'cmd'; name: string; args: string }
  | { k: 'if' | 'elseif'; cond: string }
  | { k: 'else' | 'endif' }
  | { k: 'choice'; text: string; target?: string; cond?: string; tags: string[] }
  | { k: 'jump'; target: string };
type T = Tok & { indent: number; line: number };

const TAGS = /((?:\s+#[^\s#]+)+)\s*$/;

function splitTags(s: string): { text: string; tags: string[] } {
  const m = TAGS.exec(s);
  if (!m) return { text: s.trim(), tags: [] };
  return {
    text: s.slice(0, m.index).trim(),
    tags: m[1]
      .trim()
      .split(/\s+/)
      .map((t) => t.slice(1)),
  };
}

const unquote = (s: string) => {
  const t = s.trim();
  return /^".*"$/.test(t) || /^“.*”$/.test(t) ? t.slice(1, -1) : t;
};

function tokenize(src: string): T[] {
  const out: T[] = [];
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((raw, i) => {
    const line = i + 1;
    // Markdown that may sneak in from the editor or GitHub: escaped chars, bold speakers.
    const unesc = raw.replace(/\\([\\[\]<>*_#\-+.!`])/g, '$1').replace(/\t/g, '    ');
    const indent = /^ */.exec(unesc)![0].length;
    const s = unesc.trim();
    if (!s || s.startsWith('//')) return;
    let m: RegExpExecArray | null;
    if ((m = /^#{1,3}\s+(.+)$/.exec(s)) && indent === 0) return out.push({ k: 'node', title: m[1].replace(/^node:\s*/i, '').trim(), indent, line });
    if ((m = /^<<\s*(if|elseif)\s+(.+?)\s*>>$/i.exec(s))) return out.push({ k: m[1].toLowerCase() as 'if' | 'elseif', cond: m[2], indent, line });
    if (/^<<\s*else\s*>>$/i.test(s)) return out.push({ k: 'else', indent, line });
    if (/^<<\s*endif\s*>>$/i.test(s)) return out.push({ k: 'endif', indent, line });
    if ((m = /^<<\s*jump\s+(.+?)\s*>>$/i.exec(s))) return out.push({ k: 'jump', target: m[1], indent, line });
    if ((m = /^<<\s*(\w+)\s*(.*?)\s*>>$/.exec(s))) return out.push({ k: 'cmd', name: m[1], args: m[2], indent, line });
    if ((m = /^->\s*(.+)$/.exec(s))) return out.push({ k: 'jump', target: m[1].trim(), indent, line });
    if ((m = /^[-*+]\s+(.*)$/.exec(s))) {
      let rest = m[1];
      let cond: string | undefined;
      const c = /<<\s*if\s+(.+?)\s*>>/i.exec(rest);
      if (c) {
        cond = c[1];
        rest = rest.replace(c[0], ' ');
      }
      const { text: beforeTags, tags } = splitTags(rest);
      let text = beforeTags;
      let target: string | undefined;
      const j = /^(.*?)\s*->\s*([^\s]+)\s*$/.exec(beforeTags);
      if (j) {
        text = j[1];
        target = j[2];
      }
      return out.push({ k: 'choice', text: unquote(text), target, cond, tags, indent, line });
    }
    const { text, tags } = splitTags(s);
    const sp = /^\**([A-Za-z][\w .'’-]{0,39}?)\**\s*:\s*\**\s*(.+)$/.exec(text);
    if (sp && !/^https?$/i.test(sp[1])) return out.push({ k: 'line', speaker: sp[1].trim(), text: sp[2].trim(), tags, indent, line });
    out.push({ k: 'line', text, tags, indent, line });
  });
  return out;
}

export function parseDialogue(src: string, startHint?: string): Script {
  const diagnostics: Diag[] = [];
  const toks = tokenize(src);
  const err = (line: number, message: string, severity: Diag['severity'] = 'error') => diagnostics.push({ line, severity, message });

  const expr = (src: string, line: number): Expr | undefined => {
    try {
      return parseExpr(src);
    } catch (e) {
      err(line, `Condition “${src}”: ${(e as Error).message}`);
      return undefined;
    }
  };

  // Parse statements until a token is indented less than `minIndent` or is one of `stop`.
  const block = (i: number, minIndent: number, stop: string[]): [Stmt[], number] => {
    const out: Stmt[] = [];
    while (i < toks.length) {
      const t = toks[i];
      if (t.k === 'node') break;
      if (t.indent < minIndent) break;
      if (stop.includes(t.k)) break;
      switch (t.k) {
        case 'line':
          out.push({ kind: 'line', speaker: t.speaker, text: t.text, tags: t.tags, line: t.line });
          i++;
          break;
        case 'cmd': {
          const c: Command = { kind: 'command', name: t.name, args: t.args, line: t.line };
          if (t.name.toLowerCase() === 'set') {
            try {
              c.set = parseSet(t.args);
            } catch (e) {
              err(t.line, (e as Error).message);
            }
          }
          out.push(c);
          i++;
          break;
        }
        case 'jump':
          out.push({ kind: 'jump', target: t.target, line: t.line });
          i++;
          break;
        case 'if': {
          const node: If = { kind: 'if', branches: [], line: t.line };
          let cond = t.cond;
          let condLine = t.line;
          i++;
          for (;;) {
            const [body, j] = block(i, minIndent, ['elseif', 'else', 'endif']);
            node.branches.push({ cond, expr: expr(cond, condLine), body });
            i = j;
            const nx = toks[i];
            if (nx?.k === 'elseif') {
              cond = nx.cond;
              condLine = nx.line;
              i++;
              continue;
            }
            if (nx?.k === 'else') {
              const [eb, j2] = block(i + 1, minIndent, ['elseif', 'else', 'endif']);
              node.else = eb;
              i = j2;
            }
            if (toks[i]?.k === 'endif') i++;
            else err(t.line, '<<if>> is missing its <<endif>>');
            break;
          }
          out.push(node);
          break;
        }
        case 'choice': {
          const group: Choices = { kind: 'choices', options: [], line: t.line };
          while (i < toks.length && toks[i].k === 'choice' && toks[i].indent === t.indent) {
            const c = toks[i] as Extract<T, { k: 'choice' }>;
            if (!c.text) err(c.line, 'This choice has no text');
            const [body, j] = block(i + 1, c.indent + 1, []);
            group.options.push({ text: c.text, target: c.target, cond: c.cond, expr: c.cond ? expr(c.cond, c.line) : undefined, tags: c.tags, body, line: c.line });
            i = j;
          }
          out.push(group);
          break;
        }
        case 'elseif':
        case 'else':
        case 'endif':
          err(t.line, `<<${t.k}>> without a matching <<if>>`);
          i++;
          break;
      }
    }
    return [out, i];
  };

  const nodes: DNode[] = [];
  let i = 0;
  // Content before the first heading becomes a node called "start".
  if (toks.length && toks[0].k !== 'node') {
    const [body, j] = block(0, 0, []);
    nodes.push({ id: 'start', title: 'start', body, line: toks[0].line });
    i = j;
  }
  while (i < toks.length) {
    const t = toks[i];
    if (t.k !== 'node') {
      i++;
      continue;
    }
    const [body, j] = block(i + 1, 0, []);
    nodes.push({ id: nodeId(t.title), title: t.title, body, line: t.line });
    i = j;
  }

  // ---- checks
  const ids = new Map<string, DNode>();
  for (const n of nodes) {
    if (ids.has(n.id)) err(n.line, `Two nodes are called “${n.title}”`);
    else ids.set(n.id, n);
  }
  const start = startHint && ids.has(nodeId(startHint)) ? nodeId(startHint) : nodes[0]?.id ?? 'start';
  if (startHint && !ids.has(nodeId(startHint)) && nodes.length) err(nodes[0].line, `Start node “${startHint}” doesn't exist; starting at “${nodes[0].title}”`, 'warning');
  if (!nodes.length) err(1, 'No dialogue yet. Start a node with “## name”.', 'warning');

  const speakers = new Set<string>();
  const variables = new Set<string>();
  const edges = new Map<string, Set<string>>();
  const walk = (stmts: Stmt[], from: string) => {
    for (const s of stmts) {
      if (s.kind === 'line' && s.speaker) speakers.add(s.speaker);
      if (s.kind === 'command' && s.set) {
        variables.add(s.set.variable);
        variablesIn(s.set.value, variables);
      }
      const link = (target: string, line: number) => {
        const id = nodeId(target);
        if (!ids.has(id)) err(line, `There's no node called “${target}”`);
        else edges.get(from)!.add(id);
      };
      if (s.kind === 'jump') link(s.target, s.line);
      if (s.kind === 'if') {
        for (const b of s.branches) {
          if (b.expr) variablesIn(b.expr, variables);
          walk(b.body, from);
        }
        if (s.else) walk(s.else, from);
      }
      if (s.kind === 'choices')
        for (const o of s.options) {
          if (o.expr) variablesIn(o.expr, variables);
          if (o.target) link(o.target, o.line);
          walk(o.body, from);
        }
    }
  };
  for (const n of nodes) {
    edges.set(n.id, new Set());
    walk(n.body, n.id);
  }
  // Unreachable nodes.
  const seen = new Set<string>();
  const stack = ids.has(start) ? [start] : [];
  while (stack.length) {
    const n = stack.pop()!;
    if (seen.has(n)) continue;
    seen.add(n);
    for (const m of edges.get(n) ?? []) stack.push(m);
  }
  for (const n of nodes) if (!seen.has(n.id)) err(n.line, `Node “${n.title}” can't be reached from the start`, 'warning');

  diagnostics.sort((a, b) => a.line - b.line);
  return { nodes, start, diagnostics, speakers: [...speakers], variables: [...variables] };
}

/** Node-to-node connections, for drawing the conversation graph. */
export function dialogueEdges(script: Script): { from: string; to: string; label?: string; cond?: string }[] {
  const out: { from: string; to: string; label?: string; cond?: string }[] = [];
  const walk = (stmts: Stmt[], from: string, cond?: string) => {
    for (const s of stmts) {
      if (s.kind === 'jump') out.push({ from, to: nodeId(s.target), cond });
      if (s.kind === 'if') {
        for (const b of s.branches) walk(b.body, from, b.cond);
        if (s.else) walk(s.else, from, 'else');
      }
      if (s.kind === 'choices')
        for (const o of s.options) {
          const before = out.length;
          walk(o.body, from, o.cond ?? cond);
          // A jump inside the choice body is labelled with the choice text too.
          for (let k = before; k < out.length; k++) out[k].label ??= o.text;
          if (o.target) out.push({ from, to: nodeId(o.target), label: o.text, cond: o.cond });
        }
    }
  };
  for (const n of script.nodes) walk(n.body, n.id);
  const ids = new Set(script.nodes.map((n) => n.id));
  return out.filter((e) => ids.has(e.to));
}
