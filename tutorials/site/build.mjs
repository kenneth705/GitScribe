#!/usr/bin/env node
// Regenerates the GitScribe Essentials companion site from the tutorial pipeline outputs.
//
//   node tutorials/site/build.mjs                  # course lessons only
//   INCLUDE_PILOT=1 node tutorials/site/build.mjs  # also include zz-* test lessons
//
// Reads  tutorials/course.mjs, tutorials/lessons/<id>.mjs, tutorials/out/<id>/{lesson.json,captions.vtt,timeline.json,<id>.mp4}
// Writes site/assets/data.js, site/index.html, site/shortcuts.html, site/lessons/<id>.html,
//        site/videos/<id>.mp4 (copied), site/posters/<id>.jpg (ffmpeg frame at 2.6 s, 960 px wide).
// No dependencies beyond Node and ffmpeg. The output opens from file:// (no server).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = path.dirname(fileURLToPath(import.meta.url));
const TUT = path.resolve(SITE, '..');
const OUT = path.join(TUT, 'out');
const LESSONS = path.join(TUT, 'lessons');
const TPL = path.join(SITE, 'templates');
const INCLUDE_PILOT = /^(1|true|yes)$/i.test(process.env.INCLUDE_PILOT || '');
const POSTER_AT = 2.6;           // the title card
const SCREEN_OFFSET = 4.5;       // fallback: INTRO (5.2) − XFADE (0.7) in lib/build-hf.mjs

const COURSE_NAME_DEFAULT = 'GitScribe Essentials';
const PITCH = 'Learn GitScribe, the Scrivener-style writing studio for game writers, from your first project to syncing with your team: one overview and short, focused lessons you can watch in any order.';

const warn = (...a) => console.warn('  ! ' + a.join(' '));
const r3 = (n) => Math.round(n * 1000) / 1000;
const shown = (s) => String(s).replace(/\{\{([^|}]+)\|([^}]+)\}\}/g, '$2'); // same as lib/voice.mjs
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

function titleFromId(id) {
  const slug = id.replace(/^(zz-|\d+-)/, '');
  const t = slug.replace(/-/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function numberFromId(id) { const m = /^(\d+)-/.exec(id); return m ? parseInt(m[1], 10) : null; }

async function loadLessonModule(id) {
  const file = path.join(LESSONS, `${id}.mjs`);
  if (!fs.existsSync(file)) return null;
  try {
    const url = pathToFileURL(file).href + `?t=${fs.statSync(file).mtimeMs}`;
    const mod = await import(url);
    return mod.default ?? null;
  } catch (e) {
    warn(`${id}: could not import lessons/${id}.mjs (${e.message.split('\n')[0]}); using fallbacks`);
    return null;
  }
}

function parseVTT(file) {
  if (!fs.existsSync(file)) return [];
  const toSec = (s) => { const p = s.trim().split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
  const cues = [];
  for (const block of fs.readFileSync(file, 'utf8').replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter(Boolean);
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->');
    const text = lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (text) cues.push({ s: r3(toSec(a)), e: r3(toSec(b.trim().split(/\s+/)[0])), text });
  }
  return cues.sort((x, y) => x.s - y.s);
}

// Times of on-screen shortcut badges (timeline.json, footage time) → final-video time.
function shortcutTimes(id, json) {
  if (Array.isArray(json?.shortcutTimes)) { // exact final-video times written by lib/build-hf.mjs
    const m = new Map();
    for (const s of json.shortcutTimes) { const k = s.keys.toLowerCase(); if (!m.has(k)) m.set(k, s.t); }
    return m;
  }
  const tl = readJSON(path.join(OUT, id, 'timeline.json'));
  if (!tl?.events) return new Map();
  let offset = SCREEN_OFFSET;
  const firstCh = tl.segments?.find((s) => s.chapter);
  if (firstCh && json?.chapters?.length) offset = json.chapters[0].t - firstCh.start;
  const map = new Map();
  for (const e of tl.events) {
    if (e.type !== 'shortcut' || !e.keys) continue;
    const k = e.keys.toLowerCase();
    if (!map.has(k)) map.set(k, r3(e.t + offset));
  }
  return map;
}

function copyIfChanged(src, dst) {
  const s = fs.statSync(src);
  if (fs.existsSync(dst)) {
    const d = fs.statSync(dst);
    if (d.size === s.size && Math.abs(d.mtimeMs - s.mtimeMs) < 1000) return false;
  }
  fs.copyFileSync(src, dst);
  fs.utimesSync(dst, s.atime, s.mtime);
  return true;
}

function makePoster(mp4, jpg, duration) {
  if (fs.existsSync(jpg) && fs.statSync(jpg).mtimeMs >= fs.statSync(mp4).mtimeMs) return 'kept';
  const at = duration && duration < POSTER_AT + 0.2 ? 0 : POSTER_AT;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(at), '-i', mp4, '-frames:v', '1', '-vf', 'scale=960:-2', '-q:v', '3', jpg], { encoding: 'utf8' });
  if (r.error || r.status !== 0) { warn(`poster failed for ${path.basename(mp4)}: ${r.error?.message || r.stderr}`); return null; }
  return 'made';
}

async function main() {
  const { course } = await import(pathToFileURL(path.join(TUT, 'course.mjs')).href + `?t=${Date.now()}`);
  let ids = [...course.lessons].filter((id) => !id.startsWith('zz-'));
  if (INCLUDE_PILOT) {
    const extra = new Set();
    for (const dir of [LESSONS, OUT]) {
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) if (f.startsWith('zz-')) extra.add(f.replace(/\.mjs$/, ''));
    }
    ids = ids.concat([...extra].sort());
  }

  for (const d of ['assets', 'lessons', 'videos', 'posters']) fs.mkdirSync(path.join(SITE, d), { recursive: true });
  const known = new Set(ids);
  const lessons = [];
  const stats = { rendered: 0, pending: 0, copied: 0, posters: 0 };

  for (const id of ids) {
    const meta = (await loadLessonModule(id)) ?? {};
    const json = readJSON(path.join(OUT, id, 'lesson.json'));
    const mp4 = path.join(OUT, id, `${id}.mp4`);
    const rendered = !!json && fs.existsSync(mp4);

    // Chapters + transcript: from the render when present, else from the script (untimed).
    let chapters = [], transcript = [];
    if (json) {
      chapters = (json.chapters || []).map((c) => ({ t: r3(c.t), title: c.title }));
      let ch = null;
      transcript = (json.transcript || []).map((s) => { if (s.chapter) ch = s.chapter; return { t: r3(s.t), chapter: ch, text: s.text }; });
    } else if (Array.isArray(meta.segments)) {
      let ch = null;
      for (const s of meta.segments) {
        if (s && s.chapter) { ch = s.chapter; chapters.push({ t: null, title: s.chapter }); }
        if (s && typeof s.say === 'string' && s.say.trim()) transcript.push({ t: null, chapter: ch, text: shown(s.say) });
      }
    }

    const times = rendered ? shortcutTimes(id, json) : new Map();
    const shortcuts = (Array.isArray(meta.shortcuts) ? meta.shortcuts : [])
      .filter((s) => s && s.keys)
      .map((s) => ({ keys: s.keys, does: s.does || '', t: times.get(String(s.keys).toLowerCase()) ?? null }));

    const entry = {
      id,
      number: meta.number ?? json?.number ?? numberFromId(id),
      title: meta.title ?? json?.title ?? titleFromId(id),
      summary: meta.summary ?? json?.summary ?? 'This lesson is being written.',
      takeaways: Array.isArray(meta.takeaways) ? meta.takeaways : [],
      shortcuts,
      related: (Array.isArray(meta.related) ? meta.related : []).filter((r) => known.has(r) && r !== id),
      duration: rendered ? r3(json.duration) : null,
      chapters,
      transcript,
      cues: rendered ? parseVTT(path.join(OUT, id, 'captions.vtt')) : [],
      rendered,
      video: null,
      poster: null,
      written: !!meta.segments,
    };

    if (rendered) {
      stats.rendered++;
      if (copyIfChanged(mp4, path.join(SITE, 'videos', `${id}.mp4`))) stats.copied++;
      entry.video = `videos/${id}.mp4`;
      const p = makePoster(mp4, path.join(SITE, 'posters', `${id}.jpg`), entry.duration);
      if (p) { entry.poster = `posters/${id}.jpg`; if (p === 'made') stats.posters++; }
    } else stats.pending++;
    lessons.push(entry);
  }

  const data = {
    name: course.name || COURSE_NAME_DEFAULT,
    pitch: PITCH,
    generated: new Date().toISOString(),
    lessons,
  };
  fs.writeFileSync(path.join(SITE, 'assets', 'data.js'),
    '// Generated by build.mjs; do not edit by hand.\nwindow.COURSE = ' + JSON.stringify(data, null, 1) + ';\n');

  // ── pages ──
  const shell = fs.readFileSync(path.join(TPL, 'shell.html'), 'utf8');
  const tpl = (name) => fs.readFileSync(path.join(TPL, name), 'utf8');
  const fill = (s, vars) => s.replace(/\{([A-Z_]+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const page = ({ root, title, desc, main, scripts, nav }) => {
    let html = fill(shell, { ROOT: root, TITLE: esc(title), DESC: esc(desc), MAIN: main, SCRIPTS: scripts });
    if (nav) html = html.replace(`data-nav="${nav}"`, `data-nav="${nav}" aria-current="page"`);
    return html;
  };
  const name = data.name;

  fs.writeFileSync(path.join(SITE, 'index.html'), page({
    root: '', nav: 'home', title: name, desc: PITCH,
    main: fill(tpl('index.main.html'), { COURSE_NAME: esc(name), PITCH: esc(PITCH) }),
    scripts: '  <script src="assets/index.js"></script>',
  }));
  fs.writeFileSync(path.join(SITE, 'shortcuts.html'), page({
    root: '', nav: 'shortcuts', title: `Shortcuts · ${name}`, desc: `Every keyboard shortcut taught in ${name}.`,
    main: fill(tpl('shortcuts.main.html'), { COURSE_NAME: esc(name) }),
    scripts: '  <script src="assets/shortcuts.js"></script>',
  }));
  const lessonMain = tpl('lesson.main.html');
  for (const l of lessons) {
    fs.writeFileSync(path.join(SITE, 'lessons', `${l.id}.html`), page({
      root: '../', nav: 'lessons', title: `${l.title} · ${name}`, desc: l.summary,
      main: fill(lessonMain, { LESSON_TITLE: esc(l.title), LESSON_SUMMARY: esc(l.summary) }),
      scripts: `  <script>window.LESSON_ID = ${JSON.stringify(l.id)};</script>\n  <script src="../assets/lesson.js"></script>`,
    }));
  }
  // remove pages for lessons no longer in the build (e.g. the pilot after a normal build)
  for (const [dir, ext] of [['lessons', '.html'], ['videos', '.mp4'], ['posters', '.jpg']]) {
    for (const f of fs.readdirSync(path.join(SITE, dir))) {
      if (f.endsWith(ext) && !known.has(f.slice(0, -ext.length))) fs.unlinkSync(path.join(SITE, dir, f));
    }
  }

  const missing = lessons.filter((l) => !l.written).map((l) => l.id);
  console.log(`site: ${lessons.length} lessons (${stats.rendered} with video, ${stats.pending} coming soon)` +
    `, ${stats.copied} video(s) copied, ${stats.posters} poster(s) made → ${path.relative(process.cwd(), SITE) || '.'}/index.html`);
  if (missing.length) console.log(`  no lesson script yet: ${missing.join(', ')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
