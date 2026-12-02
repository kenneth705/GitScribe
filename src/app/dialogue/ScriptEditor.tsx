// Plain-text dialogue script editor (CodeMirror 6) with screenplay-style highlighting,
// autocomplete for speakers / node names / commands, and inline problem markers.
import { useEffect, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, syntaxHighlighting, HighlightStyle, indentUnit } from '@codemirror/language';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { linter, lintGutter, type Diagnostic as CMDiag } from '@codemirror/lint';
import { tags as t } from '@lezer/highlight';
import type { Diag } from '../../../core/dialogue/parse';

const lang = StreamLanguage.define<{ lineStart: boolean }>({
  startState: () => ({ lineStart: true }),
  token(stream, state) {
    if (stream.sol()) state.lineStart = true;
    if (stream.eatSpace()) return null;
    if (state.lineStart) {
      state.lineStart = false;
      if (stream.match(/^\/\/.*/)) return 'comment';
      if (stream.match(/^#{1,3}\s+.*/)) return 'heading';
      if (stream.match(/^->/)) return 'keyword';
      if (stream.match(/^[-*+](?=\s)/)) return 'keyword';
      if (stream.match(/^[A-Za-z][\w .'’-]{0,39}?:(?=\s)/)) return 'typeName';
    }
    if (stream.match(/^<<[^>]*>>/)) return 'meta';
    if (stream.match(/^->\s*\S+/)) return 'keyword';
    if (stream.match(/^#[^\s#]+/)) return 'tagName';
    if (stream.match(/^"[^"]*"/)) return 'string';
    if (stream.match(/^\$\w+/)) return 'variableName';
    stream.next();
    return null;
  },
});

const style = HighlightStyle.define([
  { tag: t.heading, color: 'var(--accent)', fontWeight: '700' },
  { tag: t.typeName, color: '#7cc4ff', fontWeight: '650' },
  { tag: t.keyword, color: '#c792ea', fontWeight: '600' },
  { tag: t.meta, color: '#4cc38a' },
  { tag: t.tagName, color: 'var(--text-3)', fontStyle: 'italic' },
  { tag: t.string, color: 'var(--text)' },
  { tag: t.variableName, color: '#f5a97f' },
  { tag: t.comment, color: 'var(--text-3)', fontStyle: 'italic' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '14.5px', background: 'transparent', color: 'var(--text)' },
  '.cm-scroller': { fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace", lineHeight: '1.75' },
  '.cm-content': { caretColor: 'var(--accent)', padding: '18px 0 40vh' },
  '.cm-gutters': { background: 'transparent', border: 'none', color: 'var(--text-3)' },
  '.cm-activeLine': { background: 'var(--accent-soft)' },
  '.cm-activeLineGutter': { background: 'transparent', color: 'var(--text)' },
  '&.cm-focused .cm-cursor': { borderLeftColor: 'var(--accent)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { background: 'var(--accent-soft) !important' },
  '.cm-tooltip': { background: 'var(--panel-2)', border: '1px solid var(--border-strong)', color: 'var(--text)', borderRadius: '8px' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { background: 'var(--accent)', color: 'var(--accent-ink)' },
  '.cm-placeholder': { color: 'var(--text-3)' },
});

export type Hints = { speakers: string[]; nodes: string[]; variables: string[] };

const COMMANDS = ['set $', 'if ', 'elseif ', 'else', 'endif', 'jump ', 'wait 1'];

function completions(getHints: () => Hints) {
  return (ctx: CompletionContext) => {
    const line = ctx.state.doc.lineAt(ctx.pos);
    const before = line.text.slice(0, ctx.pos - line.from);
    const h = getHints();
    let m: RegExpExecArray | null;
    if ((m = /->\s*(\w*)$/.exec(before)) || (m = /<<\s*jump\s+(\w*)$/.exec(before)))
      return { from: ctx.pos - m[1].length, options: h.nodes.map((n) => ({ label: n, type: 'class', detail: 'node' })) };
    if ((m = /<<\s*(\w*)$/.exec(before))) return { from: ctx.pos - m[1].length, options: COMMANDS.map((c) => ({ label: c, type: 'keyword' })) };
    if ((m = /\$(\w*)$/.exec(before))) return { from: ctx.pos - m[1].length, options: h.variables.map((v) => ({ label: v, type: 'variable' })) };
    if ((m = /^\s*([A-Za-z][\w .'’-]*)$/.exec(before)) && m[1].length >= 1)
      return { from: ctx.pos - m[1].length, options: h.speakers.map((s) => ({ label: `${s}: `, displayLabel: s, type: 'type', detail: 'speaker' })) };
    return null;
  };
}

export function ScriptEditor({
  value,
  onChange,
  diagnostics,
  hints,
  version,
  gotoLine,
  readOnly = false,
}: {
  readOnly?: boolean;
  value: string;
  onChange: (v: string) => void;
  diagnostics: Diag[];
  hints: Hints;
  version: number;
  gotoLine?: { line: number; n: number } | null;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const diagsRef = useRef(diagnostics);
  diagsRef.current = diagnostics;
  const hintsRef = useRef(hints);
  hintsRef.current = hints;
  const lintComp = useRef(new Compartment());
  const roComp = useRef(new Compartment());

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          indentUnit.of('    '),
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
          lang,
          syntaxHighlighting(style),
          theme,
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ spellcheck: 'true', autocorrect: 'off', autocapitalize: 'off' }),
          placeholder('## start\nMIRA: Hello there.\n- "Hi!" -> next'),
          autocompletion({ override: [completions(() => hintsRef.current)], activateOnTyping: true }),
          lintGutter(),
          lintComp.current.of([]),
          roComp.current.of(EditorView.editable.of(!readOnly)),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Outside changes (doc switched, restored from history).
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  useEffect(() => {
    view.current?.dispatch({ effects: roComp.current.reconfigure(EditorView.editable.of(!readOnly)) });
  }, [readOnly]);

  // Problems from the parser shown inline.
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({
      effects: lintComp.current.reconfigure(
        linter(
          (ev): CMDiag[] =>
            diagsRef.current
              .filter((d) => d.line <= ev.state.doc.lines)
              .map((d) => {
                const l = ev.state.doc.line(d.line);
                return { from: l.from, to: l.to, severity: d.severity, message: d.message };
              }),
          { delay: 200 },
        ),
      ),
    });
  }, [diagnostics]);

  useEffect(() => {
    const v = view.current;
    if (!v || !gotoLine) return;
    const l = v.state.doc.line(Math.min(gotoLine.line, v.state.doc.lines));
    v.dispatch({ selection: { anchor: l.from }, effects: EditorView.scrollIntoView(l.from, { y: 'center' }) });
    v.focus();
  }, [gotoLine]);

  return <div ref={host} className="script-editor" />;
}
