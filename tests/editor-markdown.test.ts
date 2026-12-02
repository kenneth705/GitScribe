import { it, expect } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { JSDOM } from 'jsdom';
import { unescapeWikiLinks } from '../core/links';
it('wiki links survive an editor round-trip', () => {
  const dom = new JSDOM('<!doctype html><div id=e></div>');
  (globalThis as any).window = dom.window; (globalThis as any).document = dom.window.document;
  const src = 'See [[Mira Vale]] and [[Lost Lantern|the quest]].\n\n- a [[Old_Tobin]]';
  const ed = new Editor({ element: dom.window.document.getElementById('e')!, extensions: [StarterKit, Markdown], content: src, contentType: 'markdown' } as any);
  expect(unescapeWikiLinks(ed.getMarkdown())).toBe(src);
});
