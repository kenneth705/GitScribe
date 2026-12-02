// Exporters: GitScribe dialogue → Yarn Spinner 2, Ink, and engine-agnostic JSON.
import { inkIdent, printExpr, parseExpr, type Expr, type Value } from './expr';
import { nodeId, type Script, type Stmt, type Command } from './parse';

export type ExportMeta = { title: string; characters?: string[]; source?: string };

const tagStr = (tags: string[]) => tags.map((t) => ` #${t}`).join('');
const header = (m: ExportMeta, comment: string) => `${comment} ${m.title}: exported by GitScribe${m.source ? ` from ${m.source}` : ''}. Edit the source, not this file.`;

// ---------- Yarn Spinner 2 ----------

export function toYarn(script: Script, meta: ExportMeta): string {
  const out: string[] = [header(meta, '//')];
  // Start node first so engines that default to the first node behave.
  const ordered = [...script.nodes].sort((a, b) => (a.id === script.start ? -1 : b.id === script.start ? 1 : 0));
  for (const n of ordered) {
    out.push(`title: ${n.id}`);
    if (meta.characters?.length) out.push(`tags: ${meta.characters.map((c) => c.replace(/\s+/g, '_')).join(' ')}`);
    out.push('---');
    yarnStmts(n.body, 0, out);
    out.push('===', '');
  }
  return out.join('\n').trimEnd() + '\n';
}

const yarnCond = (src: string, e?: Expr) => (e ? printExpr(e, 'yarn') : src);

function yarnCmd(c: Command): string {
  if (c.set) return `<<set $${c.set.variable} to ${printExpr(c.set.value, 'yarn')}>>`;
  return `<<${c.name}${c.args ? ' ' + c.args : ''}>>`;
}

function yarnStmts(stmts: Stmt[], depth: number, out: string[]) {
  const ind = '    '.repeat(depth);
  for (const s of stmts) {
    switch (s.kind) {
      case 'line':
        out.push(`${ind}${s.speaker ? `${s.speaker}: ` : ''}${s.text}${tagStr(s.tags)}`);
        break;
      case 'command':
        out.push(ind + yarnCmd(s));
        break;
      case 'jump':
        out.push(`${ind}<<jump ${nodeId(s.target)}>>`);
        break;
      case 'if':
        s.branches.forEach((b, i) => {
          out.push(`${ind}<<${i ? 'elseif' : 'if'} ${yarnCond(b.cond, b.expr)}>>`);
          yarnStmts(b.body, depth + 1, out);
        });
        if (s.else) {
          out.push(`${ind}<<else>>`);
          yarnStmts(s.else, depth + 1, out);
        }
        out.push(`${ind}<<endif>>`);
        break;
      case 'choices':
        for (const o of s.options) {
          out.push(`${ind}-> ${o.text}${o.cond ? ` <<if ${yarnCond(o.cond, o.expr)}>>` : ''}${tagStr(o.tags)}`);
          yarnStmts(o.body, depth + 1, out);
          if (o.target) out.push(`${ind}    <<jump ${nodeId(o.target)}>>`);
        }
        break;
    }
  }
}

// ---------- Ink ----------

const inkEsc = (s: string) => s.replace(/([{}[\]#|\\])/g, '\\$1').replace(/^([*+\-=~>])/, '\\$1').replace(/<>/g, '<\\>');
const inkTags = (tags: string[]) => tags.map((t) => ` #${t}`).join('');

function initialValue(e: Expr): Value {
  if (e.t === 'bool') return false;
  if (e.t === 'str') return '';
  return 0;
}

/** Starting value per variable, guessed from the first value assigned (bool → false, number → 0, text → ""). */
export function defaultVars(script: Script): Record<string, Value> {
  const init = new Map<string, Value>();
  const walk = (stmts: Stmt[]) => {
    for (const s of stmts) {
      if (s.kind === 'command' && s.set && !init.has(s.set.variable)) init.set(s.set.variable, initialValue(s.set.value));
      if (s.kind === 'if') (s.branches.forEach((b) => walk(b.body)), s.else && walk(s.else));
      if (s.kind === 'choices') s.options.forEach((o) => walk(o.body));
    }
  };
  script.nodes.forEach((n) => walk(n.body));
  for (const v of script.variables) if (!init.has(v)) init.set(v, 0);
  return Object.fromEntries([...init].sort(([a], [b]) => a.localeCompare(b)));
}

/** Variables need a VAR declaration in Ink. */
function inkVars(script: Script): string[] {
  return Object.entries(defaultVars(script)).map(([k, v]) => `VAR ${inkIdent(k)} = ${typeof v === 'string' ? '""' : String(v)}`);
}

const inkCond = (src: string, e?: Expr) => printExpr(e ?? parseExpr(src), 'ink');

/** Does this statement list always leave via a divert (so nothing runs after it)? */
function diverts(stmts: Stmt[]): boolean {
  const last = stmts[stmts.length - 1];
  if (!last) return false;
  if (last.kind === 'jump') return true;
  if (last.kind === 'choices') return last.options.every((o) => o.target || diverts(o.body));
  if (last.kind === 'if') return !!last.else && last.branches.every((b) => diverts(b.body)) && diverts(last.else);
  return false;
}

export function toInk(script: Script, meta: ExportMeta): string {
  const out: string[] = [header(meta, '//'), ...inkVars(script), '', `-> ${inkIdent(script.start)}`, ''];
  for (const n of script.nodes) {
    out.push(`=== ${inkIdent(n.id)} ===`);
    inkStmts(n.body, 1, out, '');
    if (!diverts(n.body)) out.push('-> END');
    out.push('');
  }
  return out.join('\n').trimEnd() + '\n';
}

/**
 * `weave` is the choice nesting depth (1 = top level). Choice bodies are nested weaves; when a
 * choice falls through we add a gather so play continues after the whole group, as in Yarn.
 */
function inkStmts(stmts: Stmt[], weave: number, out: string[], ind: string) {
  for (const s of stmts) {
    switch (s.kind) {
      case 'line':
        out.push(`${ind}${inkEsc(`${s.speaker ? `${s.speaker}: ` : ''}${s.text}`)}${inkTags(s.tags)}`);
        break;
      case 'command':
        if (s.set) out.push(`${ind}~ ${inkIdent(s.set.variable)} = ${printExpr(s.set.value, 'ink')}`);
        else out.push(`${ind}#${s.name}${s.args ? ': ' + s.args.replace(/#/g, '') : ''}`);
        break;
      case 'jump':
        out.push(`${ind}-> ${inkIdent(nodeId(s.target))}`);
        break;
      case 'if':
        out.push(`${ind}{`);
        for (const b of s.branches) {
          out.push(`${ind}- ${inkCond(b.cond, b.expr)}:`);
          inkStmts(b.body, weave, out, ind + '    ');
        }
        if (s.else) {
          out.push(`${ind}- else:`);
          inkStmts(s.else, weave, out, ind + '    ');
        }
        out.push(`${ind}}`);
        break;
      case 'choices': {
        const bullet = Array(weave).fill('+').join(' ');
        for (const o of s.options) {
          const cond = o.cond ? `{${inkCond(o.cond, o.expr)}} ` : '';
          out.push(`${ind}${bullet} ${cond}[${inkEsc(o.text)}]${inkTags(o.tags)}`);
          inkStmts(o.body, weave + 1, out, ind + '    ');
          if (o.target) out.push(`${ind}    -> ${inkIdent(nodeId(o.target))}`);
        }
        if (!s.options.every((o) => o.target || diverts(o.body))) out.push(`${ind}${Array(weave).fill('-').join(' ')}`);
        break;
      }
    }
  }
}

// ---------- JSON ----------

export type JsonStmt =
  | { type: 'line'; id: string; speaker: string | null; text: string; tags: string[] }
  | { type: 'set'; variable: string; value: string }
  | { type: 'command'; name: string; args: string }
  | { type: 'jump'; target: string }
  | { type: 'if'; branches: { condition: string; body: JsonStmt[] }[]; else: JsonStmt[] | null }
  | { type: 'choices'; options: { id: string; text: string; condition: string | null; target: string | null; tags: string[]; body: JsonStmt[] }[] };

export function toJSON(script: Script, meta: ExportMeta) {
  const nodes = script.nodes.map((n) => {
    let k = 0;
    const id = () => `${n.id}.${++k}`;
    const conv = (stmts: Stmt[]): JsonStmt[] =>
      stmts.map((s): JsonStmt => {
        switch (s.kind) {
          case 'line':
            return { type: 'line', id: id(), speaker: s.speaker ?? null, text: s.text, tags: s.tags };
          case 'command':
            return s.set ? { type: 'set', variable: s.set.variable, value: printExpr(s.set.value) } : { type: 'command', name: s.name, args: s.args };
          case 'jump':
            return { type: 'jump', target: nodeId(s.target) };
          case 'if':
            return {
              type: 'if',
              branches: s.branches.map((b) => ({ condition: b.expr ? printExpr(b.expr) : b.cond, body: conv(b.body) })),
              else: s.else ? conv(s.else) : null,
            };
          case 'choices':
            return {
              type: 'choices',
              options: s.options.map((o) => ({
                id: id(),
                text: o.text,
                condition: o.expr ? printExpr(o.expr) : (o.cond ?? null),
                target: o.target ? nodeId(o.target) : null,
                tags: o.tags,
                body: conv(o.body),
              })),
            };
        }
      });
    return { id: n.id, title: n.title, body: conv(n.body) };
  });
  return {
    format: 'gitscribe-dialogue',
    version: 1,
    title: meta.title,
    source: meta.source ?? null,
    start: script.start,
    characters: meta.characters ?? [],
    speakers: script.speakers,
    variables: script.variables,
    nodes,
  };
}
