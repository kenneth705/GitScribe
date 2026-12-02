// Tiny expression language for dialogue conditions and <<set>> commands.
//   $reputation > 2 and not $met_mira       $gold >= 10 || $name == "Mira"
// Parsed to an AST so we can evaluate it (play-test), check it, and translate it to Ink.

export type Expr =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'bool'; v: boolean }
  | { t: 'var'; name: string }
  | { t: 'not'; e: Expr }
  | { t: 'neg'; e: Expr }
  | { t: 'bin'; op: BinOp; a: Expr; b: Expr };

export type BinOp = 'or' | 'and' | '==' | '!=' | '<' | '>' | '<=' | '>=' | '+' | '-' | '*' | '/' | '%';
export type Value = number | string | boolean;

type Tok = { k: 'num' | 'str' | 'var' | 'id' | 'op' | 'lp' | 'rp'; v: string };

const WORD_OPS: Record<string, string> = { and: 'and', or: 'or', not: 'not', is: '==', eq: '==', neq: '!=', lt: '<', gt: '>', lte: '<=', gte: '>=' };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === '(') (out.push({ k: 'lp', v: c }), i++);
    else if (c === ')') (out.push({ k: 'rp', v: c }), i++);
    else if (c === '"' || c === "'") {
      let j = i + 1;
      let s = '';
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\' && j + 1 < src.length) j++;
        s += src[j++];
      }
      if (j >= src.length) throw new Error('Unclosed quote');
      out.push({ k: 'str', v: s });
      i = j + 1;
    } else if (/[0-9.]/.test(c)) {
      const m = /^\d*\.?\d+/.exec(src.slice(i))!;
      out.push({ k: 'num', v: m[0] });
      i += m[0].length;
    } else if (c === '$') {
      const m = /^\$[A-Za-z_][\w.]*/.exec(src.slice(i));
      if (!m) throw new Error('A variable needs a name after $');
      out.push({ k: 'var', v: m[0].slice(1) });
      i += m[0].length;
    } else if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_]\w*/.exec(src.slice(i))!;
      const w = m[0];
      if (WORD_OPS[w.toLowerCase()]) out.push({ k: 'op', v: WORD_OPS[w.toLowerCase()] });
      else out.push({ k: 'id', v: w });
      i += w.length;
    } else {
      const two = src.slice(i, i + 2);
      if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
        out.push({ k: 'op', v: two === '&&' ? 'and' : two === '||' ? 'or' : two });
        i += 2;
      } else if ('<>+-*/%!='.includes(c)) {
        out.push({ k: 'op', v: c === '!' ? 'not' : c === '=' ? '==' : c });
        i++;
      } else throw new Error(`Unexpected “${c}”`);
    }
  }
  return out;
}

const PREC: Record<string, number> = { or: 1, and: 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

export function parseExpr(src: string): Expr {
  const toks = lex(src);
  let p = 0;
  const peek = () => toks[p];

  const primary = (): Expr => {
    const t = toks[p++];
    if (!t) throw new Error('Expression ends too early');
    if (t.k === 'num') return { t: 'num', v: Number(t.v) };
    if (t.k === 'str') return { t: 'str', v: t.v };
    if (t.k === 'var') return { t: 'var', name: t.v };
    if (t.k === 'id') {
      const w = t.v.toLowerCase();
      if (w === 'true' || w === 'false') return { t: 'bool', v: w === 'true' };
      throw new Error(`Unknown word “${t.v}”. Variables start with $`);
    }
    if (t.k === 'op' && t.v === 'not') return { t: 'not', e: unary() };
    if (t.k === 'op' && t.v === '-') return { t: 'neg', e: unary() };
    if (t.k === 'lp') {
      const e = binary(0);
      if (toks[p++]?.k !== 'rp') throw new Error('Missing “)”');
      return e;
    }
    throw new Error(`Unexpected “${t.v}”`);
  };
  const unary = (): Expr => primary();
  const binary = (min: number): Expr => {
    let left = unary();
    for (;;) {
      const t = peek();
      if (!t || t.k !== 'op' || PREC[t.v] == null || PREC[t.v] <= min - 1 || PREC[t.v] < min) break;
      p++;
      const right = binary(PREC[t.v] + 1);
      left = { t: 'bin', op: t.v as BinOp, a: left, b: right };
    }
    return left;
  };
  if (!toks.length) throw new Error('Empty expression');
  const e = binary(0);
  if (p < toks.length) throw new Error(`Unexpected “${toks[p].v}”`);
  return e;
}

export function variablesIn(e: Expr, out = new Set<string>()): Set<string> {
  if (e.t === 'var') out.add(e.name);
  else if (e.t === 'not' || e.t === 'neg') variablesIn(e.e, out);
  else if (e.t === 'bin') (variablesIn(e.a, out), variablesIn(e.b, out));
  return out;
}

const truthy = (v: Value | undefined) => !!v && v !== 'false';

export function evaluate(e: Expr, vars: Record<string, Value>): Value {
  switch (e.t) {
    case 'num':
    case 'str':
    case 'bool':
      return e.v;
    case 'var':
      return vars[e.name] ?? false;
    case 'not':
      return !truthy(evaluate(e.e, vars));
    case 'neg':
      return -Number(evaluate(e.e, vars));
    case 'bin': {
      if (e.op === 'and') return truthy(evaluate(e.a, vars)) && truthy(evaluate(e.b, vars));
      if (e.op === 'or') return truthy(evaluate(e.a, vars)) || truthy(evaluate(e.b, vars));
      const a = evaluate(e.a, vars);
      const b = evaluate(e.b, vars);
      switch (e.op) {
        case '==':
          return a === b;
        case '!=':
          return a !== b;
        case '<':
          return Number(a) < Number(b);
        case '>':
          return Number(a) > Number(b);
        case '<=':
          return Number(a) <= Number(b);
        case '>=':
          return Number(a) >= Number(b);
        case '+':
          return typeof a === 'string' || typeof b === 'string' ? `${a}${b}` : Number(a) + Number(b);
        case '-':
          return Number(a) - Number(b);
        case '*':
          return Number(a) * Number(b);
        case '/':
          return Number(b) === 0 ? 0 : Number(a) / Number(b);
        case '%':
          return Number(b) === 0 ? 0 : Number(a) % Number(b);
      }
    }
  }
}

export const isTrue = (e: Expr, vars: Record<string, Value>) => truthy(evaluate(e, vars));

/** Render back to text. `style` picks variable/operator spelling for each engine. */
export function printExpr(e: Expr, style: 'yarn' | 'ink' | 'plain' = 'plain', parentPrec = 0): string {
  const v = (n: string) => (style === 'ink' ? inkIdent(n) : `$${n}`);
  switch (e.t) {
    case 'num':
      return String(e.v);
    case 'str':
      return JSON.stringify(e.v);
    case 'bool':
      return e.v ? 'true' : 'false';
    case 'var':
      return v(e.name);
    case 'not':
      return `not ${printExpr(e.e, style, 7)}`;
    case 'neg':
      return `-${printExpr(e.e, style, 7)}`;
    case 'bin': {
      const prec = PREC[e.op];
      const s = `${printExpr(e.a, style, prec)} ${e.op} ${printExpr(e.b, style, prec + 1)}`;
      return prec < parentPrec ? `(${s})` : s;
    }
  }
}

export function inkIdent(name: string): string {
  const s = name.replace(/[^\w]/g, '_');
  return /^\d/.test(s) ? `_${s}` : s;
}

/** `$x = 5`, `$x to 5`, `$x += 1` → { variable, value } (+= / -= expanded). */
export function parseSet(args: string): { variable: string; value: Expr } {
  const m = /^\s*\$([A-Za-z_][\w.]*)\s*(=|to|\+=|-=)\s*(.+)$/i.exec(args);
  if (!m) throw new Error('Write it as <<set $name = value>>');
  const value = parseExpr(m[3]);
  const op = m[2].toLowerCase();
  if (op === '+=' || op === '-=') return { variable: m[1], value: { t: 'bin', op: op[0] as BinOp, a: { t: 'var', name: m[1] }, b: value } };
  return { variable: m[1], value };
}
