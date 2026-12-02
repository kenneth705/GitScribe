// Narration: one TTS clip per lesson segment (ElevenLabs v4 on fal), cached by text hash.
// Each clip gets word timings (from the model's character timestamps) so the recorder can
// land actions on spoken words and the site can show a synced transcript.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { CACHE } from './paths.mjs';

// Relaxed read: v4 "Brian" (deep, warm), a [calm] delivery tag, high stability (steady, not
// performed), then slowed to 0.92x (~165 wpm) with ffmpeg atempo; word timings are rescaled.
export const VOICE = { endpoint: 'elevenlabs/tts/eleven-v4', voice: 'Brian', stability: 0.75, similarity_boost: 0.75, tag: '[calm]', tempo: 0.92 };
const DIR = path.join(CACHE, 'voice');

/** Text sent to TTS: allows inline pronunciation hints like {{say|display}} in scripts. */
export const spoken = (s) => s.replace(/\{\{([^|}]+)\|([^}]+)\}\}/g, '$1');
export const shown = (s) => s.replace(/\{\{([^|}]+)\|([^}]+)\}\}/g, '$2');

async function falRun(endpoint, input) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('FAL_KEY is not set (see CLAUDE.work.md: op run).');
  const h = { Authorization: `Key ${key}`, 'Content-Type': 'application/json' };
  const sub = await (await fetch(`https://queue.fal.run/${endpoint}`, { method: 'POST', headers: h, body: JSON.stringify(input) })).json();
  if (!sub.status_url) throw new Error('fal submit failed: ' + JSON.stringify(sub).slice(0, 300));
  for (let i = 0; i < 300; i++) {
    const st = await (await fetch(sub.status_url, { headers: h })).json();
    if (st.status === 'COMPLETED') break;
    if (st.status === 'FAILED' || st.error) throw new Error('fal job failed: ' + JSON.stringify(st).slice(0, 300));
    await new Promise((r) => setTimeout(r, 700));
  }
  const res = await (await fetch(sub.response_url, { headers: h })).json();
  if (res.detail) throw new Error('fal result error: ' + JSON.stringify(res.detail).slice(0, 300));
  return res;
}

function wordsFromChars(chunks) {
  const chars = [];
  for (const c of chunks || []) c.characters.forEach((ch, i) => chars.push({ ch, s: c.character_start_times_seconds[i], e: c.character_end_times_seconds[i] }));
  const words = [];
  let cur = null;
  for (const c of chars) {
    if (/\s/.test(c.ch)) { if (cur) words.push(cur); cur = null; continue; }
    if (!cur) cur = { text: '', start: c.s, end: c.e };
    cur.text += c.ch; cur.end = c.e;
  }
  if (cur) words.push(cur);
  return words.map((w) => ({ text: w.text, start: +w.start.toFixed(3), end: +w.end.toFixed(3) }));
}

export function probeDuration(file) {
  return parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString());
}

/** Returns { file, duration, words } for a narration line (cached). */
export async function synth(text) {
  fs.mkdirSync(DIR, { recursive: true });
  const say = spoken(text).trim();
  const hash = crypto.createHash('sha1').update(JSON.stringify([VOICE, say])).digest('hex').slice(0, 16);
  const mp3 = path.join(DIR, `${hash}.mp3`);
  const meta = path.join(DIR, `${hash}.json`);
  if (fs.existsSync(mp3) && fs.existsSync(meta)) return { file: mp3, ...JSON.parse(fs.readFileSync(meta, 'utf8')) };
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await falRun(VOICE.endpoint, { text: `${VOICE.tag} ${say}`, voice: VOICE.voice, stability: VOICE.stability, similarity_boost: VOICE.similarity_boost, timestamps: true, output_format: 'mp3_44100_192' });
      break;
    } catch (e) { if (attempt >= 3) throw e; await new Promise((r) => setTimeout(r, 2000 * attempt)); }
  }
  const audio = Buffer.from(await (await fetch(res.audio.url)).arrayBuffer());
  const raw = mp3.replace(/\.mp3$/, '.raw.mp3');
  fs.writeFileSync(raw, audio);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af', `atempo=${VOICE.tempo}`, '-c:a', 'libmp3lame', '-b:a', '192k', mp3]);
  fs.rmSync(raw, { force: true });
  const k = 1 / VOICE.tempo;
  const words = wordsFromChars(res.timestamps).filter((w) => !/^\[.*\]$/.test(w.text))
    .map((w) => ({ text: w.text, start: +(w.start * k).toFixed(3), end: +(w.end * k).toFixed(3) }));
  const duration = probeDuration(mp3);
  fs.writeFileSync(meta, JSON.stringify({ text: say, duration, words }));
  return { file: mp3, text: say, duration, words };
}

/** Synthesize every segment of a lesson, a few at a time. */
export async function voiceLesson(lesson, concurrency = 4) {
  const out = new Array(lesson.segments.length);
  let next = 0;
  async function worker() {
    while (next < lesson.segments.length) {
      const i = next++;
      const seg = lesson.segments[i];
      out[i] = seg.say ? await synth(seg.say) : { file: null, duration: 0, words: [] };
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return out;
}
