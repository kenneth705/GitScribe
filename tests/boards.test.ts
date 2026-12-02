import { describe, expect, it } from 'vitest';
import { orderActs } from '../src/app/Boards';
import type { LinkDoc } from '../core/links';
import type { BinderNode } from '../core/types';

const beat = (act: string, path: string): LinkDoc => ({ path, meta: { id: path, type: 'beat', title: path, act }, body: '' });
const folder = (name: string, children: BinderNode[] = []): BinderNode => ({ kind: 'folder', name, title: name, path: name, type: 'folder', children });
const doc = (path: string): BinderNode => ({ kind: 'doc', path, name: path, title: path, type: 'beat' });

describe('story beat act order', () => {
  it('recognizes number words, numerals and Roman numerals without a binder', () => {
    expect(orderActs([
      beat('Act Three', 'three'), beat('Act One', 'one'), beat('Act Two', 'two'), beat('Act IV', 'four'), beat('No act', 'none'),
    ], null)).toEqual(['Act One', 'Act Two', 'Act Three', 'Act IV', 'No act']);
    expect(orderActs([beat('Act 3', 'three'), beat('Act II', 'two'), beat('Act I', 'one')], null)).toEqual(['Act I', 'Act II', 'Act 3']);
  });

  it('uses binder folder order ahead of numbered names', () => {
    const binder = folder('', [folder('Act Three', [doc('three')]), folder('Act One', [doc('one')]), folder('Act Two', [doc('two')])]);
    expect(orderActs([beat('Act One', 'one'), beat('Act Two', 'two'), beat('Act Three', 'three')], binder))
      .toEqual(['Act Three', 'Act One', 'Act Two']);
  });

  it('uses the first beat of each act in binder document order', () => {
    const binder = folder('', [folder('Story Beats', [doc('two'), doc('one'), doc('three')])]);
    expect(orderActs([beat('Act One', 'one'), beat('Act Two', 'two'), beat('Act Three', 'three')], binder))
      .toEqual(['Act Two', 'Act One', 'Act Three']);
  });

  it('sorts unnumbered acts alphabetically', () => {
    expect(orderActs([beat('Epilogue', 'e'), beat('Prologue', 'p'), beat('Coda', 'c')], null))
      .toEqual(['Coda', 'Epilogue', 'Prologue']);
  });
});
