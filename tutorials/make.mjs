#!/usr/bin/env node
// Tutorial pipeline:  node tutorials/make.mjs <lesson-id|all> [--only voice,record,build,render] [--draft]
//   voice  : narration clips (fal ElevenLabs v4), cached in tutorials/.cache/voice
//   record : drive the real app with Playwright, capture footage + timeline
//   build  : write the HyperFrames project (out/<id>/hf) + captions.vtt + lesson.json
//   render : HyperFrames render → out/<id>/<id>.mp4
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { course } from './course.mjs';
import { LESSONS, OUT, REPO } from './lib/paths.mjs';
import { voiceLesson } from './lib/voice.mjs';
import { recordLesson } from './lib/recorder.mjs';
import { buildHF } from './lib/build-hf.mjs';

const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith('--'));
const onlyArg = args.find((a) => a.startsWith('--only'));
const only = onlyArg ? (onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1]).split(',') : ['voice', 'record', 'build', 'render'];
const draft = args.includes('--draft');
const fast = args.includes('--fast');
const workersArg = args.find((a) => a.startsWith('--workers=')); // dry-run actions without narration timing (debugging)
if (!target) { console.log('usage: node tutorials/make.mjs <lesson-id|all> [--only voice,record,build,render] [--draft]'); process.exit(1); }

async function load(id) {
  const file = path.join(LESSONS, `${id}.mjs`);
  return (await import(pathToFileURL(file).href + `?t=${Date.now()}`)).default;
}
const ids = target === 'all' ? course.lessons.filter((id) => fs.existsSync(path.join(LESSONS, `${id}.mjs`))) : [target];

for (const id of ids) {
  const lesson = await load(id);
  lesson.id = id;
  const idx = course.lessons.indexOf(id);
  const nextId = course.lessons[idx + 1];
  const next = nextId && fs.existsSync(path.join(LESSONS, `${nextId}.mjs`)) ? await load(nextId) : null;
  console.log(`\n== ${id}: ${lesson.title}`);
  let voice;
  if (only.includes('voice') || only.includes('record')) {
    voice = fast ? lesson.segments.map(() => ({ file: null, duration: 0, words: [] })) : await voiceLesson(lesson);
    const total = voice.reduce((a, v) => a + v.duration, 0);
    console.log(`  voice: ${voice.length} clips, ${total.toFixed(1)}s of narration`);
  }
  if (only.includes('record')) {
    const tl = await recordLesson(lesson, voice, { fast });
    console.log(`  recorded ${tl.duration.toFixed(1)}s, ${tl.events.length} events`);
  }
  if (only.includes('build')) {
    const { hf, duration } = buildHF(lesson, next, course);
    console.log(`  built ${path.relative(REPO, hf)} (${duration.toFixed(1)}s)`);
  }
  if (only.includes('render')) {
    const hf = path.join(OUT, id, 'hf');
    const out = path.join(OUT, id, `${id}.mp4`);
    // Own TMPDIR per render: HyperFrames' extract cache (2-3 GB per render) is never cleaned up otherwise.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `gs-render-${id}-`));
    try {
      execFileSync('npx', ['hyperframes@0.9.13', 'render', '--quality', draft ? 'draft' : 'delivery', ...(workersArg ? ['--workers', workersArg.split('=')[1]] : []), '--output', out], { cwd: hf, stdio: 'inherit', env: { ...process.env, TMPDIR: tmp } });
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    console.log(`  rendered ${path.relative(REPO, out)}`);
  }
}
