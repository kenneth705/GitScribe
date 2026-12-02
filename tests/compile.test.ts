import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { createProject, createDoc, saveDoc } from '../core/project';
import { collect, buildMarkdown, buildHtml, buildWiki, buildGameData, type CompileOptions } from '../core/compile';
import { buildDocx } from '../core/docx';

let root: string;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const opts = (format: CompileOptions['format']): CompileOptions => ({ format, folders: ['Characters', 'Dialogue', 'Strings', 'World'], titlePage: true, synopsis: true, pageBreaks: true });

beforeAll(async () => {
  root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gs-compile-')), 'proj');
  await createProject(root, 'Lanternfall');
  fs.writeFileSync(path.join(root, 'assets', 'mira.png'), png);
  const mira = await createDoc(root, 'Characters', 'character', 'Mira Vale');
  await saveDoc(root, { ...mira, meta: { ...mira.meta, synopsis: 'A scout.', portrait: '../assets/mira.png', faction: 'Tide Wardens', relationships: ['Tide Wardens: ally', 'Unknown Wanderer: rival'] }, body: 'Mira serves the [[Tide Wardens]].\n\n![Mira](../assets/mira.png)\n\n- **brave**\n- *quiet*' });
  const w = await createDoc(root, 'World/Factions', 'faction', 'Tide Wardens');
  await saveDoc(root, { ...w, body: 'Keepers of the sea walls.' });
  const d = await createDoc(root, 'Dialogue', 'dialogue', 'Meeting Mira');
  await saveDoc(root, { ...d, meta: { ...d.meta, start: 'intro' }, body: '## intro\nMIRA: Hi.\n- "Hello" -> end\n## end\nMIRA: Bye.' });
  const s = await createDoc(root, 'Strings', 'strings', 'Menu');
  await saveDoc(root, { ...s, body: '### UI_TITLE\nLanternfall\n\n- context: Title\n' });
});

describe('compile', () => {
  it('collects folders in binder order, skipping empty ones', async () => {
    const items = await collect(root, opts('markdown').folders);
    expect(items.map((i) => (i.kind === 'folder' ? `[${i.title}]` : i.doc.meta.title))).toEqual([
      '[Characters]', 'Mira Vale', '[World]', '[Factions]', 'Tide Wardens', '[Dialogue]', 'Meeting Mira', '[Strings]', 'Menu',
    ]);
  });
  it('Markdown: one file, links resolved, images copied, dialogue as screenplay', async () => {
    const { files } = await buildMarkdown(root, await collect(root, opts('markdown').folders), opts('markdown'), 'Lanternfall');
    const md = files[0].data as string;
    expect(md).toContain('# Lanternfall');
    expect(md).toContain('[Tide Wardens](#tide-wardens)');
    expect(md).toContain('![Mira](assets/mira.png)');
    expect(md).toContain('**MIRA:** Hi.');
    expect(md).toContain('| `UI_TITLE` | Lanternfall | Title |');
    expect(files.map((f) => f.path)).toContain('assets/mira.png');
  });
  it('HTML: single file with inlined image and internal anchors', async () => {
    const html = await buildHtml(root, await collect(root, opts('html').folders), opts('html'), 'Lanternfall');
    expect(html).toContain('src="data:image/png;base64,');
    expect(html).toMatch(/<a href="#doc-[a-z0-9]+">Tide Wardens<\/a>/);
    expect(html).toContain('class="title-page"');
    expect(html).toContain('<nav class="toc">');
  });
  it('Lore Wiki: pages, infobox, backlinks, search index, relative links', async () => {
    const { files } = await buildWiki(root, await collect(root, opts('wiki').folders), 'Lanternfall');
    const byPath = Object.fromEntries(files.map((f) => [f.path, f.data]));
    expect(Object.keys(byPath)).toEqual(expect.arrayContaining(['index.html', 'wiki.css', 'wiki.js', 'search-index.js', 'pages/mira-vale.html', 'pages/tide-wardens.html', 'assets/mira.png']));
    const mira = byPath['pages/mira-vale.html'] as string;
    expect(mira).toContain('<a href="tide-wardens.html">Tide Wardens</a>');
    expect(mira).toContain('src="../assets/mira.png"');
    expect(mira).toContain('<dt>Faction</dt>');
    expect(mira).toContain('<dt>Relationships</dt><dd><a href="tide-wardens.html">Tide Wardens</a>: ally, Unknown Wanderer: rival</dd>');
    expect(byPath['pages/tide-wardens.html']).toContain('Mentioned in');
    expect(byPath['index.html']).toContain('href="pages/mira-vale.html"');
    expect(byPath['search-index.js']).toContain('"t":"Mira Vale"');
  });
  it('Game data: dialogue in three formats and string tables', async () => {
    const { files } = await buildGameData(await collect(root, opts('gamedata').folders), 'Lanternfall');
    expect(files.map((f) => f.path).sort()).toEqual([
      'README.txt', 'dialogue/ink/meeting-mira.ink', 'dialogue/json/meeting-mira.json', 'dialogue/yarn/meeting-mira.yarn', 'strings/menu.csv', 'strings/menu.json',
    ]);
  });
  it('Word: a valid .docx with headings, image and text', async () => {
    const buf = await buildDocx(root, await collect(root, opts('docx').folders), opts('docx'), 'Lanternfall');
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('Lanternfall');
    expect(xml).toContain('Mira serves the ');
    expect(xml).toContain('Heading2');
    expect(Object.keys(zip.files).some((f) => f.startsWith('word/media/'))).toBe(true);
  });
});

describe('template stripping', () => {
  it('drops unfilled template headings and prompts but keeps real writing', async () => {
    const { stripTemplate } = await import('../core/compile');
    const d = { path: 'x.md', meta: { id: '1', type: 'character', title: 'X' }, body: '' };
    const body = '## Overview\n\nA real paragraph.\n\n## Want vs. need\n\n**Wants:** \n\n**Needs:** \n\n## Voice\n\nHow do they talk? Pet phrases, vocabulary, rhythm.\n\n> Sample line: \n\n## Backstory\n\n\n## Arc\n\nShe learns to trust.';
    expect(stripTemplate(d as any, body)).toBe('## Overview\n\nA real paragraph.\n\n## Arc\n\nShe learns to trust.');
  });
});
