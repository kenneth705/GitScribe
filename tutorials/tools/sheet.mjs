// Contact sheet of a rendered lesson (or its raw footage): node tutorials/tools/sheet.mjs <id> [count=12] [--footage]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { OUT } from '../lib/paths.mjs';
const [id, n = '12'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const footage = process.argv.includes('--footage');
const src = path.join(OUT, id, footage ? 'footage.mp4' : `${id}.mp4`);
const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).toString());
const k = +n, cols = 4;
const tmp = fs.mkdtempSync(path.join(OUT, id, '.sheet-'));
const files = [];
for (let i = 0; i < k; i++) {
  const t = (dur * (i + 0.5)) / k; const f = path.join(tmp, `${i}.png`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', t.toFixed(2), '-i', src, '-frames:v', '1', '-vf', 'scale=640:-1', f]);
  files.push(f);
}
const out = path.join(OUT, id, footage ? 'sheet-footage.png' : 'sheet.png');
const rows = Math.ceil(k / cols);
const inputs = files.flatMap((f) => ['-i', f]);
const filt = [];
for (let r = 0; r < rows; r++) { const ins = files.slice(r * cols, r * cols + cols).map((_, j) => `[${r * cols + j}]`).join(''); const c = Math.min(cols, k - r * cols); filt.push(c > 1 ? `${ins}hstack=${c}[r${r}]` : `${ins}copy[r${r}]`); }
filt.push(rows > 1 ? `${Array.from({ length: rows }, (_, r) => `[r${r}]`).join('')}vstack=${rows}` : '[r0]copy');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', filt.join(';'), out]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(out + '  (frames at ' + Array.from({ length: k }, (_, i) => ((dur * (i + 0.5)) / k).toFixed(1) + 's').join(', ') + ')');
