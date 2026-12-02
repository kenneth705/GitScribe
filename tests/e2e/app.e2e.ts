// End-to-end smoke test: launches the real Electron app against a temp project.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { _electron as electron, type ElectronApplication, type Page } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createProject, createDoc, readDoc, saveDoc } from '../../core/project';
import { commitAll } from '../../core/git';

const SHOTS = path.resolve('test-results');
/** TipTap focuses on the next animation frame; wait for it before typing. */
async function focusEditorEnd(p: Page) {
  await p.evaluate(() => (globalThis as any).__gitscribe.getState().activeEditor.editor.commands.focus('end'));
  await p.waitForFunction(() => document.activeElement?.classList.contains('ProseMirror'));
}
let app: ElectronApplication;
let page: Page;
let root: string;
let exportDir: string;
const author = { name: 'E2E Writer', email: 'e2e@example.com' };
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const shot = (name: string) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

beforeAll(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'gitscribe-e2e-'));
  root = path.join(base, 'Lanternfall');
  await createProject(root, 'Lanternfall');
  await commitAll(root, author, 'Created project');
  exportDir = path.join(base, 'exports');
  fs.mkdirSync(exportDir);
  const userData = path.join(base, 'userdata');
  fs.mkdirSync(userData);
  fs.writeFileSync(path.join(userData, 'gitscribe-config.json'), JSON.stringify({ recent: [root], lastProject: root, author }));
  app = await electron.launch({ args: ['.'], env: { ...process.env, GITSCRIBE_USER_DATA: userData, GITSCRIBE_EXPORT_DIR: exportDir } });
  page = await app.firstWindow();
  await page.setViewportSize({ width: 1400, height: 860 });
  await page.waitForSelector('.binder .node');
});

afterAll(async () => {
  await app?.close();
});

describe('GitScribe app', () => {
  it('opens the last project with the binder and the welcome doc', async () => {
    await page.waitForSelector('.ProseMirror');
    expect(await page.locator('.doc-title').inputValue()).toBe('Start here');
    await shot('01-workspace');
  });

  it('autosaves edits to Markdown on disk', async () => {
    await page.click('.ProseMirror');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+End' : 'Control+End');
    await page.keyboard.type('\nThe lantern flickered as Mira stepped into the vault.');
    await page.waitForTimeout(1500);
    expect(read('Manuscript/start-here.md')).toContain('The lantern flickered as Mira stepped into the vault.');
  });

  it('pastes an image into assets/ and links it relatively', async () => {
    // 1x1 PNG
    const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    await page.evaluate(async (data) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const file = new File([bytes], 'vault concept.png', { type: 'image/png' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      document.querySelector('.ProseMirror')!.dispatchEvent(ev);
    }, b64);
    await page.waitForSelector('.ProseMirror img');
    await page.waitForTimeout(1500);
    expect(fs.existsSync(path.join(root, 'assets', 'vault-concept.png'))).toBe(true);
    expect(read('Manuscript/start-here.md')).toContain('](../assets/vault-concept.png)');
    const natural = await page.locator('.ProseMirror img').evaluate((img: HTMLImageElement) => img.naturalWidth);
    expect(natural).toBe(1);
  });

  it('creates a typed Character doc from the New menu and edits its details', async () => {
    await page.click('.binder .node:has-text("Characters")');
    await page.click('.binder-head .btn.primary');
    await page.click('.menu button:has-text("Character")');
    await page.waitForFunction(() => (document.querySelector('.doc-title') as HTMLInputElement)?.value === 'New Character');
    await page.fill('.doc-title', 'Mira Vale');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    expect(fs.existsSync(path.join(root, 'Characters', 'mira-vale.md'))).toBe(true);
    await page.fill('.inspector textarea', 'A scout who maps the drowned city.');
    await page.waitForTimeout(1200);
    const md = read('Characters/mira-vale.md');
    expect(md).toContain('type: character');
    expect(md).toContain('synopsis: A scout who maps the drowned city.');
    expect(md).toContain('## Voice');
    await shot('02-character');
  });

  it('takes a named snapshot (git commit)', async () => {
    await page.click('.inspector-tabs button:has-text("History")');
    await page.fill('.inspector input.field', 'First pass');
    await page.click('.inspector button:has-text("Save")');
    await page.waitForSelector('.history-item.snap');
    const log = execFileSync('git', ['log', '--format=%s'], { cwd: root }).toString();
    expect(log).toContain('Snapshot: First pass — Mira Vale');
    await shot('03-history');
  });

  it('shows the corkboard and outliner for a folder', async () => {
    await page.click('.binder .node:has-text("Characters")');
    await page.waitForSelector('.card:has-text("Mira Vale"):has-text("A scout who maps")');
    await shot('04-corkboard');
    await page.click('.segmented button:has-text("Outliner")');
    await page.waitForSelector('.outline-table');
    await shot('05-outliner');
  });

  it('renders in light theme', async () => {
    await page.click('.binder .node:has-text("Start here")');
    await page.click('.topbar .icon-btn[title="Light theme"]');
    await page.waitForTimeout(300);
    await shot('06-light');
  });

  it('searches the project with filters and saves a collection', async () => {
    await page.click('.topbar .icon-btn[title="Dark theme"]');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
    await page.keyboard.type('drowned');
    await page.waitForSelector('.hit:has-text("Mira Vale")');
    await page.fill('#project-search', 'type:character');
    await page.waitForSelector('.search-meta:has-text("1 result")');
    await page.click('.link-btn:has-text("Save as collection")');
    await page.fill('.modal input', 'All characters');
    await page.click('.modal button:has-text("Save")');
    await page.waitForSelector('.collections .node:has-text("All characters")');
    expect(JSON.parse(read('gitscribe.json')).collections).toEqual([{ name: 'All characters', query: 'type:character' }]);
    await shot('07-search');
    await page.fill('#project-search', '');
  });

  it('edits a folder as one page in Scrivenings', async () => {
    await page.click('.binder .node:has-text("Characters")');
    await page.click('.binder-head .btn.primary');
    await page.click('.menu button:has-text("Character")');
    await page.waitForFunction(() => (document.querySelector('.doc-title') as HTMLInputElement)?.value === 'New Character');
    await page.fill('.doc-title', 'Old Tobin');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    await page.click('.binder .node:has-text("Characters")');
    await page.click('.segmented button:has-text("Scrivenings")');
    await page.waitForSelector('.scriv-divider:has-text("Old Tobin")');
    expect(await page.locator('.scriv-section').count()).toBe(2);
    const second = page.locator('.scriv-section').nth(1).locator('.ProseMirror');
    await second.click();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+End' : 'Control+End');
    await page.keyboard.type('Tobin keeps the lighthouse.');
    await page.waitForTimeout(1300);
    expect(read('Characters/old-tobin.md')).toContain('Tobin keeps the lighthouse.');
    expect(read('Characters/mira-vale.md')).toContain('synopsis: A scout');
    await shot('08-scrivenings');
  });

  it('opens a second document in a split and edits both', async () => {
    await page.click('.binder .node:has-text("Mira Vale")');
    await page.click('.binder .node:has-text("Old Tobin")', { button: 'right' });
    await page.click('.menu button:has-text("Open in split")');
    await page.waitForSelector('.split-pane .ProseMirror');
    await page.locator('.split-pane .ProseMirror').click();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+End' : 'Control+End');
    await page.keyboard.type('He never sleeps.');
    await page.waitForTimeout(1300);
    expect(read('Characters/old-tobin.md')).toContain('He never sleeps.');
    // Clicking the split doc in the binder must show the just-typed text.
    await page.click('.binder .node:has-text("Old Tobin")');
    await page.waitForFunction(() => document.querySelector('.editor-row .ProseMirror')?.textContent?.includes('He never sleeps.'));
    await page.click('.binder .node:has-text("Mira Vale")');
    await page.click('.binder .node:has-text("Old Tobin")', { button: 'right' });
    await page.click('.menu button:has-text("Open in split")');
    await page.waitForSelector('.split-pane .ProseMirror');
    await shot('09-split');
    await page.click('.split-head .icon-btn[title="Close split"]');
  });

  it('tracks a word target, the session count, and shows a word diff of an old version', async () => {
    await page.click('.inspector-tabs button:has-text("Details")');
    await page.fill('.inspector input[type=number]', '100');
    await page.waitForSelector('.page .target-badge');
    await page.waitForTimeout(1000);
    expect(read('Characters/mira-vale.md')).toContain('target: 100');
    expect(await page.locator('.statusbar .session').innerText()).toMatch(/Session: [1-9]/);
    await page.click('.ProseMirror');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+End' : 'Control+End');
    await page.keyboard.type(' Mira hums when she is nervous.');
    await page.waitForTimeout(1000);
    await page.click('.inspector-tabs button:has-text("History")');
    await page.click('.history-item.snap');
    await page.waitForSelector('.diff ins:has-text("hums")');
    await shot('10-diff');
  });

  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  const refresh = () => page.evaluate(() => (globalThis as any).__gitscribe.getState().refreshBinder());
  const addDoc = async (folder: string, type: string, title: string, meta: Record<string, unknown> = {}, body?: string) => {
    const d = await createDoc(root, folder, type, title);
    await saveDoc(root, { ...d, meta: { ...d.meta, ...meta }, body: body ?? d.body });
    return d.path;
  };

  it('links documents with [[ autocomplete, ⌘-click and backlinks', async () => {
    await page.click('.binder .node:has-text("Mira Vale")');
    await page.waitForSelector('.ProseMirror');
    await focusEditorEnd(page);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !!(globalThis as any).__gitscribe && document.querySelectorAll('.binder .node').length > 0);
    await page.keyboard.type('Trained by [[Old', { delay: 30 });
    await page.waitForSelector('.wiki-suggest button:has-text("Old Tobin")');
    await shot('11-wiki-suggest');
    await page.keyboard.press('Enter');
    await page.keyboard.type(' in the [[Drowned Library]].', { delay: 20 });
    await expect.poll(() => read('Characters/mira-vale.md'), { timeout: 8000 }).toContain('Trained by [[Old Tobin]] in the [[Drowned Library]].');
    await page.waitForSelector('.ProseMirror .wikilink:not(.broken):has-text("Old Tobin")');
    await page.waitForSelector('.ProseMirror .wikilink.broken:has-text("Drowned Library")');
    await page.click('.ProseMirror .wikilink:has-text("Old Tobin")', { modifiers: [mod as 'Meta'] });
    await page.waitForFunction(() => (document.querySelector('.doc-title') as HTMLInputElement)?.value === 'Old Tobin');
    await page.click('.inspector-tabs button:has-text("Links")');
    await page.waitForSelector('.link-row:has-text("Mira Vale"):has-text("mentioned in text")');
    await shot('12-links-tab');
  });

  it('draws the relationship graph from relationship and link fields', async () => {
    await addDoc('World/Factions', 'faction', 'Tide Wardens', { synopsis: 'Keepers of the sea walls.' });
    const mira = await readDoc(root, 'Characters/mira-vale.md');
    await saveDoc(root, { ...mira, meta: { ...mira.meta, faction: 'Tide Wardens', relationships: ['Old Tobin: mentor'] } });
    await page.click('.binder .node:has-text("Start here")');
    await refresh();
    await page.click('.boards-nav .node:has-text("Relationships")');
    await page.waitForSelector('.gnode:has-text("Tide Wardens")');
    await page.waitForSelector('.react-flow__edge-text:has-text("mentor")');
    expect(await page.locator('.gnode').count()).toBe(3);
    expect(await page.locator('.react-flow__edge').count()).toBe(2);
    await shot('13-relationships');
  });

  it('lays out quests by prerequisites', async () => {
    await addDoc('Quests', 'quest', 'Into the Vault', { synopsis: 'Open the sea vault.' });
    await addDoc('Quests', 'quest', 'Lost Lantern', { prerequisites: ['Into the Vault'], giver: 'Mira Vale' });
    await addDoc('Quests', 'quest', 'High Tide', { prerequisites: ['Lost Lantern'] });
    await refresh();
    await page.click('.boards-nav .node:has-text("Quest flow")');
    await page.waitForSelector('.gnode:has-text("High Tide")');
    const x = async (t: string) => (await page.locator(`.react-flow__node:has(.gnode:has-text("${t}"))`).boundingBox())!.x;
    expect(await x('Into the Vault')).toBeLessThan(await x('Lost Lantern'));
    expect(await x('Lost Lantern')).toBeLessThan(await x('High Tide'));
    await shot('14-quest-flow');
  });

  it('shows the world timeline, story beats and codex', async () => {
    await addDoc('World/Timeline', 'event', 'The Flood', { date: 'Year 212', sort: 212, synopsis: 'The sea walls fail.' });
    await addDoc('World/Timeline', 'event', 'Founding', { date: 'Year 1', sort: 1, synopsis: 'The city is built on stilts.' });
    await addDoc('Narrative', 'beat', 'Mira finds the lantern', { act: 'Act 1', order: 2 });
    await addDoc('Narrative', 'beat', 'Opening storm', { act: 'Act 1', order: 1 });
    await addDoc('Narrative', 'beat', 'Betrayal', { act: 'Act 2', order: 1 });
    await refresh();
    await page.click('.boards-nav .node:has-text("World timeline")');
    await page.waitForSelector('.timeline li');
    expect(await page.locator('.timeline h4').allInnerTexts()).toEqual(['Founding', 'The Flood']);
    await shot('15-timeline');
    await page.click('.boards-nav .node:has-text("Story beats")');
    await page.waitForSelector('.act h3:has-text("Act 2")');
    expect((await page.locator('.act').first().locator('h4').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))).toEqual(['1 Opening storm', '2 Mira finds the lantern']);
    await shot('16-beats');
    await page.click('.boards-nav .node:has-text("Codex")');
    await page.waitForSelector('.codex-card:has-text("Tide Wardens")');
    await shot('17-codex');
  });

  it('pins clues on an environment image', async () => {
    // A 40x30 PNG so there is something to click.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQ0AAAgDsAlDCUqQjww4mvRvqudExGKxWCwWi8VisVj8N14YIPHd0qq8iwAAAABJRU5ErkJggg==',
      'base64',
    );
    fs.writeFileSync(path.join(root, 'assets', 'guard-room.png'), png);
    await addDoc('World/Environments', 'environment', 'Abandoned Guard Room', { image: '../../assets/guard-room.png' });
    await refresh();
    await page.evaluate(() => (globalThis as any).__gitscribe.getState().select('World/Environments/abandoned-guard-room.md', 'doc'));
    await page.waitForSelector('.binder .node.sel:has-text("Abandoned Guard Room")');
    await page.waitForSelector('.pin-image img');
    const box = (await page.locator('.pin-image').boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.fill('.modal input', 'Overturned cot: the guard left in a hurry');
    await page.click('.modal button:has-text("Add pin")');
    await page.waitForSelector('.pin');
    await page.waitForTimeout(1200);
    const md = read('World/Environments/abandoned-guard-room.md');
    expect(md).toContain('note: "Overturned cot: the guard left in a hurry"');
    expect(md).toMatch(/x: 3\d/);
    await shot('18-pins');
  });

  it('shows a mood board as an image grid', async () => {
    await addDoc('Concept', 'moodboard', 'Drowned City Mood', {}, '![Guard room](../assets/guard-room.png)\n\n![Vault](../assets/vault-concept.png)\n');
    await refresh();
    await page.evaluate(() => (globalThis as any).__gitscribe.getState().select('Concept/drowned-city-mood.md', 'doc'));
    await page.waitForSelector('.mood-grid figure');
    expect(await page.locator('.mood-grid figure').count()).toBe(2);
    await shot('19-mood');
  });

  it('writes dialogue in the script editor and flags problems', async () => {
    const body = fs.readFileSync(path.join(__dirname, '../fixtures/meeting-mira.md'), 'utf8');
    await addDoc('Dialogue', 'dialogue', 'Meeting Mira', { start: 'intro', characters: ['Mira Vale'] }, body);
    const mira = await readDoc(root, 'Characters/mira-vale.md');
    await saveDoc(root, { ...mira, meta: { ...mira.meta, speaker_id: 'MIRA' } });
    await refresh();
    await page.evaluate(() => (globalThis as any).__gitscribe.getState().select('Dialogue/meeting-mira.md', 'doc'));
    await page.waitForSelector('.cm-content:has-text("You\'re late.")');
    await page.waitForSelector('.problems.ok');
    await page.click('.cm-content');
    await page.keyboard.press(`${mod}+End`);
    await page.keyboard.type('\n-> nowhere');
    await page.waitForSelector('.problems.bad:has-text("1 problem")');
    await page.waitForSelector('.diag.error:has-text("no node called “nowhere”")');
    await page.waitForTimeout(1200);
    expect(read('Dialogue/meeting-mira.md')).toContain('-> nowhere');
    await shot('20-dialogue-script');
    await page.keyboard.press(`${mod}+z`);
    await page.waitForSelector('.problems.ok');
  });

  it('shows the conversation graph', async () => {
    await page.click('.dialogue-bar button:has-text("Graph")');
    await page.waitForSelector('.dnode');
    expect(await page.locator('.dnode').count()).toBe(4);
    await page.waitForSelector('.react-flow__edge-text:has-text("I got lost.")');
    await shot('21-dialogue-graph');
  });

  it('play-tests the dialogue with choices and variables', async () => {
    await page.click('.dialogue-bar button:has-text("Play test")');
    await page.waitForSelector('.pl-choices');
    expect(await page.locator('.pl-choices button:disabled').count()).toBe(1); // locked: reputation is 0
    await page.click('.pl-choices button:has-text("I got lost.")');
    await page.waitForSelector('.pl-line:has-text("Everyone\'s lost")');
    await page.waitForSelector('.pl-end');
    await shot('22-play-test');
    await page.fill('.var-row:has-text("reputation") input', '3');
    await page.click('.play-side button:has-text("Restart")');
    await page.waitForSelector('.pl-line:has-text("glad it\'s you")');
    expect(await page.locator('.pl-choices button:disabled').count()).toBe(0);
  });

  it('exports Yarn, Ink and JSON', async () => {
    for (const [label, ext] of [['Yarn', 'yarn'], ['Ink', 'ink'], ['JSON', 'json']]) {
      await page.click('.dialogue-bar button:has-text("Export")');
      await page.click(`.menu button:has-text("${label}")`);
      await page.waitForSelector(`.toast:has-text("meeting-mira.${ext}")`);
    }
    expect(fs.readFileSync(path.join(exportDir, 'meeting-mira.ink'), 'utf8')).toContain('=== intro ===');
    expect(fs.readFileSync(path.join(exportDir, 'meeting-mira.yarn'), 'utf8')).toContain('title: intro');
    expect(JSON.parse(fs.readFileSync(path.join(exportDir, 'meeting-mira.json'), 'utf8')).start).toBe('intro');
  });

  it('edits a string table with limits and exports CSV', async () => {
    await addDoc('Strings', 'strings', 'Main Menu', { default_limit: 30 }, '### UI_TITLE\nLanternfall\n\n- context: Main menu title\n- limit: 12\n\n### UI_START\nBegin your journey\n\n- context: Button\n');
    await refresh();
    await page.evaluate(() => (globalThis as any).__gitscribe.getState().select('Strings/main-menu.md', 'doc'));
    await page.waitForSelector('.strings tbody tr');
    expect(await page.locator('.strings tbody tr').count()).toBe(2);
    const title = page.locator('.strings tbody tr').first().locator('textarea.text');
    await title.fill('Lanternfall: The Drowned City');
    await page.waitForSelector('.strings .len.over');
    await page.waitForSelector('.problems.bad');
    await page.click('.strings button:has-text("Add string")');
    await page.waitForFunction(() => document.activeElement?.matches('.strings tbody tr:last-child textarea.text'));
    await page.keyboard.type('Quit to desktop');
    await page.waitForTimeout(1200);
    const md = read('Strings/main-menu.md');
    expect(md).toContain('### UI_TITLE\nLanternfall: The Drowned City');
    expect(md).toMatch(/### UI_3\nQuit to desktop/);
    expect(md).not.toContain('UI_4');
    await shot('23-strings');
    await page.click('.strings button:has-text("Export")');
    await page.click('.menu button:has-text("CSV")');
    await page.waitForSelector('.toast:has-text("main-menu.csv")');
    expect(fs.readFileSync(path.join(exportDir, 'main-menu.csv'), 'utf8')).toContain('UI_START,Begin your journey,Button');
  });

  it('comments on selected text, replies and resolves', async () => {
    await page.evaluate(() => (globalThis as any).__gitscribe.getState().select('Characters/old-tobin.md', 'doc'));
    await page.waitForFunction(() => (document.querySelector('.doc-title') as HTMLInputElement)?.value === 'Old Tobin');
    // Select the words "never sleeps" and comment on them.
    await page.evaluate(() => {
      const ed = (globalThis as any).__gitscribe.getState().activeEditor.editor;
      let from = -1;
      ed.state.doc.descendants((n: any, pos: number) => {
        if (from < 0 && n.isText && n.text.includes('never sleeps')) from = pos + n.text.indexOf('never sleeps');
      });
      ed.chain().focus().setTextSelection({ from, to: from + 'never sleeps'.length }).run();
    });
    await page.click('.toolbar .icon-btn[title^="Comment on the selected text"]');
    await page.fill('.modal input', 'Is this literal? Clarify.');
    await page.click('.modal button:has-text("Comment")');
    await page.waitForSelector('.ProseMirror .comment-mark:has-text("never sleeps")');
    await page.waitForSelector('.inspector .comment:has-text("Is this literal?")');
    await page.fill('.inspector .comment input', 'Figurative: he keeps watch.');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.inspector .c-body.reply:has-text("Figurative")');
    const id = (await readDoc(root, 'Characters/old-tobin.md')).meta.id;
    await expect.poll(() => fs.existsSync(path.join(root, '.gitscribe/comments', `${id}.json`))).toBe(true);
    const saved = JSON.parse(fs.readFileSync(path.join(root, '.gitscribe/comments', `${id}.json`), 'utf8'));
    expect(saved[0]).toMatchObject({ quote: 'never sleeps', text: 'Is this literal? Clarify.', resolved: false });
    expect(saved[0].replies[0].text).toBe('Figurative: he keeps watch.');
    expect(read('Characters/old-tobin.md')).not.toContain('Is this literal');
    await shot('24-comments');
    await page.click('.inspector .comment button:has-text("Resolve")');
    await page.waitForSelector('.ProseMirror .comment-mark', { state: 'detached' });
  });

  it('locks a document so it cannot be edited', async () => {
    await page.click('.inspector-tabs button:has-text("Details")');
    await page.selectOption('.inspector select >> nth=0', 'Locked');
    await page.waitForSelector('.locked-banner');
    expect(await page.locator('.ProseMirror').getAttribute('contenteditable')).toBe('false');
    await page.click('.locked-banner button:has-text("Unlock")');
    await page.waitForSelector('.locked-banner', { state: 'detached' });
    expect(await page.locator('.ProseMirror').getAttribute('contenteditable')).toBe('true');
  });

  it('moves documents between statuses on the Review board', async () => {
    await page.click('.boards-nav .node:has-text("Review")');
    await page.waitForSelector('.act h3:has-text("In Review")');
    const card = page.locator('.act:has(h3:has-text("Draft")) .card:has-text("High Tide")');
    await card.dragTo(page.locator('.act:has(h3:has-text("In Review"))'));
    await page.waitForSelector('.act:has(h3:has-text("In Review")) .card:has-text("High Tide")');
    await expect.poll(() => read('Quests/high-tide.md')).toContain('status: In Review');
    await shot('25-review');
  });

  it('lists project problems', async () => {
    await page.click('.boards-nav .node:has-text("Problems")');
    await page.waitForSelector('.problem');
    await page.waitForSelector('.problem:has-text("Drowned Library")');
    await page.waitForSelector('.problem:has-text("UI_TITLE")');
    await shot('26-problems');
  });

  it('compiles PDF, Word, HTML, Markdown, a Lore Wiki and game data', async () => {
    const formats: [string, string][] = [
      ['PDF', 'lanternfall.pdf'],
      ['Word', 'lanternfall.docx'],
      ['Web page', 'lanternfall.html'],
      ['Markdown', 'lanternfall-markdown/lanternfall.md'],
      ['Lore Wiki', 'lanternfall-wiki/index.html'],
      ['Game data', 'lanternfall-game-data/README.txt'],
    ];
    for (const [name, out] of formats) {
      await page.click('.topbar button:has-text("Compile")');
      await page.click(`.format:has(b:text-is("${name}"))`);
      if (name === 'PDF') await shot('27-compile-dialog');
      await page.click('.modal footer .btn.primary');
      await page.waitForSelector('.compile-done', { timeout: 60000 });
      expect(fs.existsSync(path.join(exportDir, out))).toBe(true);
      await page.click('.modal header .icon-btn');
    }
    expect(fs.readFileSync(path.join(exportDir, 'lanternfall.pdf')).subarray(0, 4).toString()).toBe('%PDF');
    expect(fs.readFileSync(path.join(exportDir, 'lanternfall.docx')).subarray(0, 2).toString()).toBe('PK');
    expect(fs.existsSync(path.join(exportDir, 'lanternfall-game-data/dialogue/ink/meeting-mira.ink'))).toBe(true);
    // Open the wiki like a reader would (file://, no server) and screenshot it.
    const wikiIndex = path.join(exportDir, 'lanternfall-wiki/index.html');
    await app.evaluate(async ({ BrowserWindow }, file) => {
      const w = new BrowserWindow({ width: 1300, height: 850, show: false });
      await w.loadFile(file);
    }, wikiIndex);
    const wiki = app.windows().find((w) => w.url().startsWith('file://') && w.url().endsWith('index.html'))!;
    await wiki.setViewportSize({ width: 1300, height: 850 });
    await wiki.waitForSelector('.card');
    await wiki.screenshot({ path: path.join(SHOTS, '28-wiki-home.png') });
    await wiki.click('.card:has-text("Mira Vale")');
    await wiki.waitForSelector('.infobox');
    expect(await wiki.locator('a:has-text("Tide Wardens")').count()).toBeGreaterThan(0);
    await wiki.screenshot({ path: path.join(SHOTS, '29-wiki-page.png') });
    await wiki.fill('#q', 'tobin');
    await wiki.waitForSelector('#hits a:has-text("Old Tobin")');
    await wiki.close();
  });

  it("keeps editing safely when the open document's folder is renamed", async () => {
    await page.evaluate(() => (globalThis as any).__gitscribe.getState().select('Characters/mira-vale.md', 'doc'));
    await page.waitForFunction(() => (document.querySelector('.doc-title') as HTMLInputElement)?.value === 'Mira Vale');
    // Right-click → Rename keeps the document open (a click would select the folder).
    await page.click('.binder .node:has(.name:text-is("Characters"))', { button: 'right' });
    await page.click('.menu button:has-text("Rename")');
    await page.fill('.binder input.rename', 'Cast');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.binder .node.sel:has-text("Mira Vale")');
    await page.waitForSelector('.binder .node:has(.name:text-is("Cast"))');
    await focusEditorEnd(page);
    await page.keyboard.type(' Written after the folder moved.');
    await expect.poll(() => fs.existsSync(path.join(root, 'Cast/mira-vale.md')) && read('Cast/mira-vale.md')).toContain('Written after the folder moved.');
    expect(fs.existsSync(path.join(root, 'Characters'))).toBe(false);
    expect(await page.evaluate(() => (globalThis as any).__gitscribe.getState().doc.path)).toBe('Cast/mira-vale.md');
  });
  it('keeps + New working after renames and files each type in its home folder', async () => {
    // Regression: a re-render while the menu opened leaked a listener that closed every later
    // menu on mousedown, so + New silently stopped working for the rest of the session.
    const made: [string, string, string][] = [
      ['Quest', 'Sunken Bell', 'Quests/sunken-bell.md'],
      ['Lore Entry', 'Tide Calendar', 'World/Lore/tide-calendar.md'],
      ['Story Beat', 'The Bell Rings', 'Narrative/the-bell-rings.md'],
      ['Faction', 'Bellkeepers', 'World/Factions/bellkeepers.md'],
    ];
    for (const [type, title, file] of made) {
      await page.click('.binder-head .btn.primary');
      await page.click(`.menu button:has-text("${type}")`);
      await page.waitForFunction((t) => (document.querySelector('.doc-title') as HTMLInputElement)?.value === `New ${t}`, type);
      await page.fill('.doc-title', title);
      await page.keyboard.press('Enter');
      await expect.poll(() => fs.existsSync(path.join(root, file))).toBe(true);
    }
  });

  it('drags a document into another folder in the binder', async () => {
    const src = page.locator('.binder .node:has(.name:text-is("Tide Calendar"))');
    const dst = page.locator('.binder .node:has(.name:text-is("Factions"))');
    await dst.scrollIntoViewIfNeeded();
    await src.scrollIntoViewIfNeeded();
    await src.dragTo(dst);
    await expect.poll(() => fs.existsSync(path.join(root, 'World/Factions/tide-calendar.md'))).toBe(true);
  });

  it('closes Settings with Escape', async () => {
    await page.click('button[title="Settings"]');
    await page.waitForSelector('.modal[aria-label="Settings"]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.modal[aria-label="Settings"]', { state: 'detached' });
  });
});

