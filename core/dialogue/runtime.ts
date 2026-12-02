// Play-through runtime: step a parsed dialogue line by line, offering choices and
// tracking variables, so writers can test branches without an engine.
import { evaluate, isTrue, type Value } from './expr';
import { nodeId, type Script, type Stmt } from './parse';

export type Event =
  | { type: 'line'; speaker?: string; text: string; tags: string[]; node: string; line: number }
  | { type: 'command'; name: string; args: string; node: string; line: number }
  | { type: 'choices'; options: { index: number; text: string; available: boolean; cond?: string }[]; node: string; line: number }
  | { type: 'end'; reason: string };

type Frame = { stmts: Stmt[]; pc: number; node: string };

export class DialoguePlayer {
  vars: Record<string, Value>;
  visited = new Set<string>();
  private stack: Frame[] = [];
  private pending: { stmts: Stmt[]; target?: string; node: string }[] | null = null;
  private steps = 0;

  constructor(
    private script: Script,
    vars: Record<string, Value> = {},
    start = script.start,
  ) {
    this.vars = { ...vars };
    this.enter(start);
  }

  private enter(id: string) {
    const n = this.script.nodes.find((x) => x.id === nodeId(id));
    this.stack = n ? [{ stmts: n.body, pc: 0, node: n.id }] : [];
    if (n) this.visited.add(n.id);
  }

  /** Advance to the next thing to show. */
  next(): Event {
    if (this.pending) throw new Error('Pick a choice first');
    while (this.stack.length) {
      if (++this.steps > 10_000) return { type: 'end', reason: 'Stopped: the dialogue seems to loop forever.' };
      const f = this.stack[this.stack.length - 1];
      if (f.pc >= f.stmts.length) {
        this.stack.pop();
        continue;
      }
      const s = f.stmts[f.pc++];
      switch (s.kind) {
        case 'line':
          return { type: 'line', speaker: s.speaker, text: s.text, tags: s.tags, node: f.node, line: s.line };
        case 'command':
          if (s.set) {
            this.vars[s.set.variable] = evaluate(s.set.value, this.vars);
            continue;
          }
          return { type: 'command', name: s.name, args: s.args, node: f.node, line: s.line };
        case 'jump':
          this.enter(s.target);
          if (!this.stack.length) return { type: 'end', reason: `Jumped to a missing node “${s.target}”.` };
          continue;
        case 'if': {
          const hit = s.branches.find((b) => b.expr && isTrue(b.expr, this.vars));
          const body = hit ? hit.body : s.else;
          if (body?.length) this.stack.push({ stmts: body, pc: 0, node: f.node });
          continue;
        }
        case 'choices': {
          const options = s.options.map((o, index) => ({ index, text: o.text, cond: o.cond, available: !o.expr || isTrue(o.expr, this.vars) }));
          this.pending = s.options.map((o) => ({ stmts: o.body, target: o.target, node: f.node }));
          if (!options.some((o) => o.available)) {
            this.pending = null;
            continue; // nothing to pick: carry on after the choices
          }
          return { type: 'choices', options, node: f.node, line: s.line };
        }
      }
    }
    return { type: 'end', reason: 'End of conversation.' };
  }

  choose(index: number) {
    const p = this.pending?.[index];
    if (!p) throw new Error('No such choice');
    this.pending = null;
    if (p.target) {
      // Run the body, then jump.
      const body: Stmt[] = [...p.stmts, { kind: 'jump', target: p.target, line: 0 }];
      this.stack.push({ stmts: body, pc: 0, node: p.node });
    } else if (p.stmts.length) this.stack.push({ stmts: p.stmts, pc: 0, node: p.node });
  }
}
