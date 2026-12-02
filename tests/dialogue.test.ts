import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Compiler } from 'inkjs/full';
import { parseExpr, evaluate, printExpr } from '../core/dialogue/expr';
import { parseDialogue, dialogueEdges } from '../core/dialogue/parse';
import { DialoguePlayer } from '../core/dialogue/runtime';
import { toYarn, toInk, toJSON } from '../core/dialogue/export';

const src = fs.readFileSync(path.join(__dirname, 'fixtures/meeting-mira.md'), 'utf8');
const meta = { title: 'Meeting Mira', characters: ['Mira Vale'], source: 'Dialogue/meeting-mira.md' };

function play(script: ReturnType<typeof parseDialogue>, picks: number[], vars = {}) {
  const p = new DialoguePlayer(script, vars);
  const seen: string[] = [];
  for (let guard = 0; guard < 100; guard++) {
    const e = p.next();
    if (e.type === 'end') break;
    if (e.type === 'line') seen.push(`${e.speaker ?? ''}: ${e.text}`);
    if (e.type === 'command') seen.push(`<<${e.name} ${e.args}>>`);
    if (e.type === 'choices') {
      const pick = picks.shift()!;
      seen.push(`[${e.options[pick].text}]`);
      p.choose(pick);
    }
  }
  return { seen, vars: p.vars };
}

describe('expressions', () => {
  it('parses, evaluates and prints', () => {
    const e = parseExpr('$rep > 2 and not $met || $name == "Mira"');
    expect(evaluate(e, { rep: 3, met: false })).toBe(true);
    expect(evaluate(e, { rep: 1, met: false, name: 'Mira' })).toBe(true);
    expect(evaluate(e, { rep: 1 })).toBe(false);
    expect(printExpr(e, 'ink')).toBe('rep > 2 and not met or name == "Mira"');
    expect(printExpr(parseExpr('($a + 1) * 2'), 'yarn')).toBe('($a + 1) * 2');
    expect(() => parseExpr('$a >')).toThrow();
    expect(() => parseExpr('reputation > 2')).toThrow(/Variables start with \$/);
  });
});

describe('dialogue parser', () => {
  const script = parseDialogue(src);
  it('parses nodes, speakers, variables with no problems', () => {
    expect(script.diagnostics).toEqual([]);
    expect(script.nodes.map((n) => n.id)).toEqual(['intro', 'lost', 'rude', 'vault']);
    expect(script.speakers.sort()).toEqual(['MIRA', 'PLAYER']);
    expect(script.variables.sort()).toEqual(['met_mira', 'reputation']);
    const choices = script.nodes[0].body.find((s) => s.kind === 'choices')!;
    expect(choices.kind === 'choices' && choices.options.map((o) => [o.text, o.target ?? null, o.cond ?? null, o.tags])).toEqual([
      ["I got lost.", 'lost', null, []],
      ['None of your business.', null, '$reputation > 2', ['rude']],
      ["Let's just go.", null, null, []],
    ]);
  });
  it('builds graph edges', () => {
    expect(dialogueEdges(script).map((e) => `${e.from}>${e.to}`)).toEqual(['intro>lost', 'intro>rude', 'intro>vault', 'lost>vault', 'rude>vault']);
  });
  it('reports mistakes with line numbers', () => {
    const bad = parseDialogue('## a\nX: hi\n-> nowhere\n<<if $x > >>\nY: y\n## b\nZ: orphan\n<<endif>>');
    expect(bad.diagnostics.map((d) => `${d.line}:${d.severity}:${d.message}`)).toEqual([
      "3:error:There's no node called “nowhere”",
      '4:error:Condition “$x >”: Expression ends too early',
      '4:error:<<if>> is missing its <<endif>>',
      "6:warning:Node “b” can't be reached from the start",
      '8:error:<<endif>> without a matching <<if>>',
    ]);
  });
  it('survives markdown escaping from the rich-text editor', () => {
    const s = parseDialogue('## a\n**MIRA:** Hi\\!\n\\- "Go" \\-> b\n## b\nok');
    expect(s.diagnostics).toEqual([]);
    expect(s.nodes[0].body[0]).toMatchObject({ kind: 'line', speaker: 'MIRA', text: 'Hi!' });
  });
});

describe('play-through', () => {
  const script = parseDialogue(src);
  it('follows choices, conditions and variables', () => {
    const a = play(script, [0]);
    expect(a.seen).toEqual([
      ': The rain hammers the harbour roof.',
      "MIRA: You're late.",
      "MIRA: Don't make a habit of it.",
      '[I got lost.]',
      "MIRA: In the drowned city? Everyone's lost.",
      'MIRA: Here it is. The vault.',
    ]);
    expect(a.vars.met_mira).toBe(true);
    const b = play(script, [1], { reputation: 3 });
    expect(b.seen).toContain("MIRA: Still, I'm glad it's you.");
    expect(b.seen).toContain('MIRA: Charming.');
    expect(b.vars.reputation).toBe(2);
    const c = play(script, [2]);
    expect(c.seen.slice(3)).toEqual(["[Let's just go.]", "PLAYER: Let's just go.", 'MIRA: Fine. Follow me.', '<<shake_camera 0.5>>', 'MIRA: Here it is. The vault.']);
  });
});

describe('exporters', () => {
  const script = parseDialogue(src);
  it('Yarn matches the golden file', async () => {
    await expect(toYarn(script, meta)).toMatchFileSnapshot('fixtures/meeting-mira.yarn');
  });
  it('JSON matches the golden file', async () => {
    await expect(JSON.stringify(toJSON(script, meta), null, 2) + '\n').toMatchFileSnapshot('fixtures/meeting-mira.json');
  });
  it('Ink matches the golden file, compiles, and plays the same way', async () => {
    const ink = toInk(script, meta);
    await expect(ink).toMatchFileSnapshot('fixtures/meeting-mira.ink');
    const compiler = new Compiler(ink);
    const story = compiler.Compile();
    expect(compiler.errors).toEqual([]);
    const run = (picks: number[], rep = 0) => {
      const st = compiler.Compile();
      st.variablesState['reputation'] = rep;
      const out: string[] = [];
      for (let g = 0; g < 50; g++) {
        while (st.canContinue) {
          const t = st.Continue()!.trim();
          if (t) out.push(t);
        }
        if (!st.currentChoices.length) break;
        const pick = picks.shift()!;
        out.push(`[${st.currentChoices[pick].text}]`);
        st.ChooseChoiceIndex(pick);
      }
      return out;
    };
    expect(story).toBeTruthy();
    expect(run([0])).toEqual([
      'The rain hammers the harbour roof.',
      "MIRA: You're late.",
      "MIRA: Don't make a habit of it.",
      '[I got lost.]',
      "MIRA: In the drowned city? Everyone's lost.",
      'MIRA: Here it is. The vault.',
    ]);
    // With reputation 3 the second choice is offered and leads to "rude".
    const r = run([1], 3);
    expect(r).toContain('MIRA: Charming.');
    // Fall-through choice continues after the choice group.
    expect(run([1], 0)).toEqual(expect.arrayContaining(["PLAYER: Let's just go.", 'MIRA: Fine. Follow me.', 'MIRA: Here it is. The vault.']));
  });
});
