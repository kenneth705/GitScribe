// Builds the HyperFrames project for one lesson from its recording (timeline.json) and
// narration. All graphics (title card, cursor, click ripples, callouts, camera zooms,
// chapter chips, shortcut badges, up-next card) are HyperFrames compositions; the app
// footage is a plain clean screen capture underneath.
//   out/<id>/hf/index.html + compositions/{intro,screen,chrome,outro}.html + assets/
import fs from 'node:fs';
import path from 'node:path';
import { OUT, REPO, TUT } from './paths.mjs';
import { shown } from './voice.mjs';

const W = 1920, H = 1080;
export const INTRO = 5.2;      // title card length
const XFADE = 0.7;             // intro → screen dissolve
const OUTRO = 5.0;
const SFX_DIR = path.join(process.env.HOME, '.claude/skills/media-use/audio/assets/sfx');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r3 = (n) => Math.round(n * 1000) / 1000;
const pad2 = (n) => String(n).padStart(2, '0');

const KEY_GLYPHS = { Meta: '⌘', Control: 'Ctrl', Alt: '⌥', Shift: '⇧', Enter: '↩', Escape: 'Esc', Backspace: '⌫', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Tab: '⇥' };
const keycaps = (keys) => keys.split('+').map((k) => `<span class="kc">${esc(KEY_GLYPHS[k] ?? (k.length === 1 ? k.toUpperCase() : k))}</span>`).join('');

const FONTS_CSS = `
  --bg:#141416; --bg2:#0d0d0f; --panel:#1a1a1d; --text:#ececef; --muted:#9a9aa3; --gold:#e8b14a; --gold-ink:#1b1406;
  --serif:'Playfair Display', serif; --sans:'Inter', sans-serif;`;

function intro(lesson, course) {
  const kicker = lesson.number === 0 ? `${course.name} · Course overview` : `${course.name} · Lesson ${pad2(lesson.number)}`;
  return `<template>
  <style>
    #root { position:absolute; inset:0; background:var(--bg); overflow:hidden; font-family:var(--sans); }
    #in-glow { position:absolute; left:-10%; top:-30%; width:120%; height:120%; background: radial-gradient(ellipse at 30% 30%, rgba(232,177,74,.16), transparent 55%), radial-gradient(ellipse at 80% 90%, rgba(232,177,74,.07), transparent 50%); }
    #in-wrap { position:absolute; left:216px; top:0; bottom:0; width:1488px; display:flex; flex-direction:column; justify-content:center; }
    #in-logo { width:118px; height:118px; margin-bottom:46px; }
    #in-logo img { width:100%; height:100%; display:block; }
    #in-kicker { color:var(--gold); font-size:28px; font-weight:600; letter-spacing:.16em; text-transform:uppercase; margin-bottom:26px; }
    #in-title { color:var(--text); font-family:var(--serif); font-weight:700; font-size:112px; line-height:1.02; letter-spacing:-.01em; max-width:1480px; }
    #in-rule { height:4px; width:220px; background:var(--gold); margin:42px 0 34px; transform-origin:0 50%; }
    #in-sub { color:var(--muted); font-size:38px; line-height:1.35; max-width:1300px; }
  </style>
  <div id="root" data-composition-id="intro" data-width="${W}" data-height="${H}">
    <div id="in-glow" data-layout-allow-overflow></div>
    <div id="in-wrap">
      <div id="in-logo"><img src="assets/icon.png" alt="" /></div>
      <div id="in-kicker">${esc(kicker)}</div>
      <div id="in-title">${esc(lesson.title)}</div>
      <div id="in-rule"></div>
      <div id="in-sub">${esc(lesson.summary)}</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#in-glow', { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 2.4, ease: 'power2.out' }, 0);
    tl.fromTo('#in-logo', { opacity: 0, y: 24, scale: .9 }, { opacity: 1, y: 0, scale: 1, duration: .7, ease: 'back.out(1.6)' }, .25);
    tl.fromTo('#in-kicker', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: .55, ease: 'power3.out' }, .55);
    tl.fromTo('#in-title', { opacity: 0, y: 40, filter: 'blur(10px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .8, ease: 'power4.out' }, .75);
    tl.fromTo('#in-rule', { scaleX: 0 }, { scaleX: 1, duration: .7, ease: 'power3.inOut' }, 1.2);
    tl.fromTo('#in-sub', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .6, ease: 'power3.out' }, 1.45);
    tl.to('#in-wrap', { opacity: 0, y: -20, duration: ${XFADE}, ease: 'power2.in' }, ${r3(INTRO - XFADE)});
    tl.to('#root', { opacity: 0, duration: ${XFADE}, ease: 'none' }, ${r3(INTRO - XFADE)});
    window.__timelines['intro'] = tl;
  </script>
</template>`;
}

function outro(lesson, next, course) {
  const head = next ? 'Up next' : 'Course complete';
  const title = next ? next.title : `You've finished ${course.name}`;
  const sub = next ? (next.number === 0 ? 'Course overview' : `Lesson ${pad2(next.number)} · ${next.summary}`) : 'Keep the companion site open while you write: every lesson, shortcut and step is there.';
  return `<template>
  <style>
    #root { position:absolute; inset:0; background:var(--bg); overflow:hidden; font-family:var(--sans); }
    #out-glow { position:absolute; inset:0; background: radial-gradient(ellipse at 70% 40%, rgba(232,177,74,.14), transparent 55%); }
    #out-wrap { position:absolute; left:216px; top:0; bottom:0; width:1488px; display:flex; flex-direction:column; justify-content:center; }
    #out-done { color:var(--muted); font-size:30px; margin-bottom:60px; display:flex; align-items:center; gap:18px; }
    #out-done b { color:var(--text); font-weight:600; }
    #out-check { width:44px; height:44px; border-radius:50%; background:var(--gold); color:var(--gold-ink); display:flex; align-items:center; justify-content:center; font-size:26px; font-weight:800; }
    #out-head { color:var(--gold); font-size:28px; font-weight:600; letter-spacing:.16em; text-transform:uppercase; margin-bottom:22px; }
    #out-title { color:var(--text); font-family:var(--serif); font-weight:700; font-size:96px; line-height:1.04; max-width:1480px; }
    #out-sub { color:var(--muted); font-size:36px; line-height:1.35; margin-top:30px; max-width:1300px; }
  </style>
  <div id="root" data-composition-id="outro" data-width="${W}" data-height="${H}">
    <div id="out-glow"></div>
    <div id="out-wrap">
      <div id="out-done"><span id="out-check">✓</span><span>Finished: <b>${esc(lesson.title)}</b></span></div>
      <div id="out-head">${esc(head)}</div>
      <div id="out-title">${esc(title)}</div>
      <div id="out-sub">${esc(sub)}</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#root', { opacity: 0 }, { opacity: 1, duration: .6, ease: 'none' }, 0);
    tl.fromTo('#out-check', { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: .5, ease: 'back.out(2)' }, .45);
    tl.fromTo('#out-done span:last-child', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: .45, ease: 'power3.out' }, .6);
    tl.fromTo('#out-head', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .5, ease: 'power3.out' }, 1.0);
    tl.fromTo('#out-title', { opacity: 0, y: 36, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .8, ease: 'power4.out' }, 1.15);
    tl.fromTo('#out-sub', { opacity: 0 }, { opacity: 1, duration: .6, ease: 'power2.out' }, 1.6);
    tl.to('#out-wrap', { opacity: 0, duration: .5, ease: 'power2.in' }, ${r3(OUTRO - 0.55)});
    window.__timelines['outro'] = tl;
  </script>
</template>`;
}

/** Cursor path → sparse keyframes (drop samples that don't move; cap ~25 Hz). */
function cursorKeys(cursor, sx) {
  const keys = [];
  let last = null;
  for (const [t, x, y] of cursor) {
    const p = [r3(t), Math.round(x * sx * 10) / 10, Math.round(y * sx * 10) / 10];
    if (last && Math.hypot(p[1] - last[1], p[2] - last[2]) < 0.8) continue;
    if (last && p[0] - last[0] < 0.04 && keys.length) { keys[keys.length - 1] = p; last = p; continue; }
    keys.push(p); last = p;
  }
  return keys;
}

function screen(tl, D) {
  const sx = W / tl.view.width;
  const ev = tl.events;
  const parts = [];
  const tweens = [];
  // Callouts
  ev.filter((e) => e.type === 'callout').forEach((e, i) => {
    const [x, y, w, h] = e.rect.map((v) => v * sx);
    const dur = Math.max(1.2, e.dur);
    const lw = e.label ? 34 + e.label.length * 14 : 0;
    const place = !e.label ? 'above'
      : (x + w + 14 + lw < W - 40 && h < 200) ? 'right'
      : (x - 14 - lw > 40 && h < 200) ? 'left'
      : y > 80 ? 'above' : (y + h < H - 80 ? 'below' : 'inside');
    const labelAbove = place === 'above';
    const labTop = place === 'right' || place === 'left' ? ` style="top:${r3(h / 2 - 22)}px"` : '';
    parts.push(`<div id="co-${i}" class="clip callout" data-start="${r3(e.t)}" data-duration="${r3(dur)}" data-track-index="3" style="left:${r3(x)}px;top:${r3(y)}px;width:${r3(w)}px;height:${r3(h)}px" data-layout-allow-overflow>
        <div id="co-${i}-ring" class="ring"></div>${e.label ? `<div id="co-${i}-lab" class="lab ${place}"${labTop}>${esc(e.label)}</div>` : ''}
      </div>`);
    tweens.push(`tl.fromTo('#co-${i}-ring', { opacity: 0, scale: 1.18 }, { opacity: 1, scale: 1, duration: .35, ease: 'back.out(1.7)' }, ${r3(e.t)});`);
    if (e.label) tweens.push(`tl.fromTo('#co-${i}-lab', { opacity: 0, y: ${labelAbove ? 10 : -10} }, { opacity: 1, y: 0, duration: .3, ease: 'power3.out' }, ${r3(e.t + 0.12)});`);
    tweens.push(`tl.to('#co-${i} > *', { opacity: 0, duration: .25, ease: 'power2.in' }, ${r3(e.t + dur - 0.27)});`);
  });
  // Click ripples
  ev.filter((e) => e.type === 'click' || e.type === 'press').forEach((e, i) => {
    const x = e.x * sx, y = e.y * sx;
    parts.push(`<div id="rp-${i}" class="clip ripple" data-start="${r3(e.t)}" data-duration="0.6" data-track-index="4" style="left:${r3(x - 40)}px;top:${r3(y - 40)}px" data-layout-ignore><div id="rp-${i}-c" class="rc"></div></div>`);
    tweens.push(`tl.fromTo('#rp-${i}-c', { scale: .2, opacity: .9 }, { scale: 1, opacity: 0, duration: .55, ease: 'power2.out' }, ${r3(e.t)});`);
    tweens.push(`tl.fromTo('#sc-arrow', { scale: 1 }, { scale: .82, duration: .08, ease: 'power2.out', yoyo: true, repeat: 1 }, ${r3(e.t)});`);
  });
  // Native confirm()/alert() can't be captured: draw them (the recorder froze the app meanwhile)
  ev.filter((e) => e.type === 'dialog').forEach((e, i) => {
    const cw = 630, ch = 255, cx = (tl.view.width / 2) * sx, cy = (tl.view.height / 2) * sx;
    parts.push(`<div id="dl-${i}" class="clip dlg" data-start="${r3(e.t)}" data-duration="${r3(e.dur)}" data-track-index="6" style="left:${r3(cx - cw / 2)}px;top:${r3(cy - ch / 2)}px">
        <div id="dl-${i}-in" class="dlg-in"><div class="dlg-msg">${esc(e.message)}</div><div class="dlg-btns">${e.kind === 'alert' ? '' : '<span class="dlg-b">Cancel</span>'}<span id="dl-${i}-ok" class="dlg-b ok">OK</span></div></div>
      </div>`);
    tweens.push(`tl.fromTo('#dl-${i}-in', { opacity: 0, scale: .94 }, { opacity: 1, scale: 1, duration: .22, ease: 'power3.out' }, ${r3(e.t)});`);
    tweens.push(`tl.to('#dl-${i}-in', { opacity: 0, scale: .97, duration: .18, ease: 'power2.in' }, ${r3(e.t + e.dur - 0.2)});`);
  });
  const ghosts = [];
  ev.filter((e) => e.type === 'ghost').forEach((e, i) => {
    ghosts.push(`<img id="gh-${i}" class="clip ghost" data-start="${r3(e.t)}" data-duration="${r3(e.dur)}" data-track-index="5" src="assets/${e.asset}" alt="" />`);
  });
  // Cursor
  const keys = cursorKeys(tl.cursor, sx);
  const k0 = keys[0] || [0, W * 0.6, H * 0.55];
  // Zooms on the stage wrapper (transform-origin 0 0)
  let z = { s: 1, x: 0, y: 0 };
  ev.filter((e) => e.type === 'zoom').forEach((e) => {
    const s = e.scale;
    const cx = e.cx * sx, cy = e.cy * sx;
    const x = Math.min(0, Math.max(W - W * s, W / 2 - cx * s));
    const y = Math.min(0, Math.max(H - H * s, H / 2 - cy * s));
    z = { s, x, y };
    tweens.push(`tl.to('#stage', { scale: ${s}, x: ${r3(x)}, y: ${r3(y)}, duration: .9, ease: 'power2.inOut' }, ${r3(e.t)});`);
  });
  return `<template>
  <style>
    #root { position:absolute; inset:0; background:#000; overflow:hidden; }
    #stage { position:absolute; left:0; top:0; width:${W}px; height:${H}px; transform-origin:0 0; }
    #sc-video { position:absolute; left:0; top:0; width:${W}px; height:${H}px; object-fit:cover; }
    .callout { position:absolute; z-index:5; }
    .callout .ring { position:absolute; inset:0; border:4px solid var(--gold); border-radius:12px; box-shadow:0 0 0 9999px rgba(0,0,0,.28), 0 0 24px rgba(232,177,74,.55); }
    .callout .lab { position:absolute; left:0; white-space:nowrap; background:var(--gold); color:var(--gold-ink); font:700 24px/1 var(--sans); padding:10px 16px; border-radius:9px; box-shadow:0 8px 24px rgba(0,0,0,.4); }
    .callout .lab.above { bottom:calc(100% + 12px); }
    .callout .lab.below { top:calc(100% + 12px); }
    .callout .lab.inside { top:16px; left:16px; }
    .callout .lab.right { left:calc(100% + 14px); }
    .callout .lab.left { left:auto; right:calc(100% + 14px); }
    .ripple { position:absolute; width:80px; height:80px; z-index:7; pointer-events:none; }
    .ripple .rc { width:80px; height:80px; border-radius:50%; border:4px solid var(--gold); background:rgba(232,177,74,.25); }
    #sc-cursor { position:absolute; left:0; top:0; width:${W}px; height:${H}px; z-index:9; pointer-events:none; }
    #sc-arrow { position:absolute; left:0; top:0; width:34px; height:46px; transform-origin:4px 4px; filter: drop-shadow(0 3px 5px rgba(0,0,0,.45)); }
    #sc-arrow svg { position:absolute; left:0; top:0; width:34px; height:46px; }
    .ghost { position:absolute; left:20px; top:26px; width:170px; height:auto; border-radius:8px; opacity:.85; box-shadow:0 10px 26px rgba(0,0,0,.5); border:2px solid rgba(255,255,255,.7); }
    .dlg { position:absolute; width:630px; height:255px; z-index:8; }
    .dlg-in { width:100%; height:100%; background:#2b2b30; border:1px solid #4a4a52; border-radius:18px; box-shadow:0 30px 80px rgba(0,0,0,.6); padding:34px 36px; display:flex; flex-direction:column; justify-content:space-between; font-family:var(--sans); }
    .dlg-msg { color:#f2f2f4; font:500 28px/1.35 var(--sans); }
    .dlg-btns { display:flex; justify-content:flex-end; gap:16px; }
    .dlg-b { min-width:130px; text-align:center; padding:12px 22px; border-radius:10px; background:#3d3d44; color:#f2f2f4; font:600 26px/1 var(--sans); }
    .dlg-b.ok { background:#2f6fdf; color:#fff; }
  </style>
  <div id="root" data-composition-id="screen" data-width="${W}" data-height="${H}">
    <div id="stage" data-layout-allow-overflow>
      <video id="sc-video" class="clip" data-start="0" data-duration="${r3(D)}" data-track-index="1" src="assets/footage.mp4" muted playsinline></video>
      ${parts.join('\n      ')}
      <div id="sc-cursor" class="clip" data-start="0" data-duration="${r3(D)}" data-track-index="5" data-layout-ignore>
        <div id="sc-arrow">${ghosts.join('')}<svg viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M2 2 L2 26 L8.2 20.4 L12.4 30 L16.6 28.2 L12.5 18.8 L21 18.8 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg></div>
      </div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    const K = ${JSON.stringify(keys)};
    tl.set('#sc-arrow', { x: ${k0[1]}, y: ${k0[2]} }, 0);
    for (let i = 1; i < K.length; i++) {
      const [t, x, y] = K[i], pt = K[i - 1][0];
      const gap = t - pt;
      // long still gaps: the move happens in the last 0.04s of the gap, not across it
      if (gap > 0.12) tl.set('#sc-arrow', { x: K[i - 1][1], y: K[i - 1][2] }, t - 0.04);
      tl.to('#sc-arrow', { x, y, duration: Math.min(gap, 0.04), ease: 'none' }, Math.max(pt, t - 0.04));
    }
    ${tweens.join('\n    ')}
    window.__timelines['screen'] = tl;
  </script>
</template>`;
}

function chrome(tl, D, lesson) {
  const ev = tl.events;
  const parts = [], tweens = [];
  let ch = 0;
  const sx = W / tl.view.width;
  const busy = (t0, t1) => {
    const pts = tl.cursor.filter(([t]) => t >= t0 - 0.5 && t <= t1 + 0.5).map(([, x, y]) => [x * sx, y * sx]);
    for (const e of ev) {
      if (e.t > t1 + 0.5) break;
      if (e.type === 'callout' && e.t + e.dur >= t0 && e.t <= t1) { const [x, y, w, h] = e.rect.map((v) => v * sx); for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) pts.push([x + (w * a) / 4, y + (h * b) / 4]); }
      if ((e.type === 'click' || e.type === 'press') && e.t >= t0 - 0.5) pts.push([e.x * sx, e.y * sx]);
    }
    return pts;
  };
  ev.filter((e) => e.type === 'chapter').forEach((e, i) => {
    ch++;
    const dur = e.dur ?? 3.2;
    const t0 = e.t + 0.2;
    const cw = 150 + e.title.length * 19, chh = 80;
    const spots = [
      { k: 'bl', css: 'left:120px;bottom:110px', box: [120, H - 110 - chh, cw, chh], dx: -40 },
      { k: 'br', css: 'right:120px;bottom:110px', box: [W - 120 - cw, H - 110 - chh, cw, chh], dx: 40 },
      { k: 'tr', css: 'right:120px;top:120px', box: [W - 120 - cw, 120, cw, chh], dx: 40 },
      { k: 'tl', css: 'left:120px;top:120px', box: [120, 120, cw, chh], dx: -40 },
    ];
    const pts = busy(t0, t0 + dur);
    const score = (b) => pts.filter(([x, y]) => x > b[0] - 70 && x < b[0] + b[2] + 70 && y > b[1] - 70 && y < b[1] + b[3] + 70).length;
    const best = spots.reduce((a, c) => (score(c.box) < score(a.box) ? c : a), spots[0]);
    parts.push(`<div id="ch-${i}" class="clip chip" data-start="${r3(t0)}" data-duration="${r3(dur)}" data-track-index="6" style="${best.css}"><div id="ch-${i}-in" class="chip-in"><span class="chip-n">${pad2(ch)}</span><span class="chip-t">${esc(e.title)}</span></div></div>`);
    tweens.push(`tl.fromTo('#ch-${i}-in', { opacity: 0, x: ${best.dx} }, { opacity: 1, x: 0, duration: .45, ease: 'power3.out' }, ${r3(t0)});`);
    tweens.push(`tl.to('#ch-${i}-in', { opacity: 0, x: ${best.dx / 2}, duration: .3, ease: 'power2.in' }, ${r3(t0 + dur - 0.32)});`);
  });
  ev.filter((e) => e.type === 'shortcut').forEach((e, i) => {
    parts.push(`<div id="kb-${i}" class="clip kb" data-start="${r3(e.t)}" data-duration="1.9" data-track-index="7"><div id="kb-${i}-in" class="kb-in">${keycaps(e.keys)}${e.label && e.label !== e.keys ? `<span class="kb-l">${esc(e.label)}</span>` : ''}</div></div>`);
    tweens.push(`tl.fromTo('#kb-${i}-in', { opacity: 0, y: 24, scale: .92 }, { opacity: 1, y: 0, scale: 1, duration: .3, ease: 'back.out(1.8)' }, ${r3(e.t)});`);
    tweens.push(`tl.to('#kb-${i}-in', { opacity: 0, y: 10, duration: .25, ease: 'power2.in' }, ${r3(e.t + 1.62)});`);
  });
  ev.filter((e) => e.type === 'note').forEach((e, i) => {
    parts.push(`<div id="nt-${i}" class="clip note" data-start="${r3(e.t)}" data-duration="${r3(e.dur)}" data-track-index="8"><div id="nt-${i}-in" class="note-in"><span class="note-k">Tip</span>${esc(e.text)}</div></div>`);
    tweens.push(`tl.fromTo('#nt-${i}-in', { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: .35, ease: 'power3.out' }, ${r3(e.t)});`);
    tweens.push(`tl.to('#nt-${i}-in', { opacity: 0, duration: .25 }, ${r3(e.t + e.dur - 0.27)});`);
  });
  return `<template>
  <style>
    #root { position:absolute; inset:0; pointer-events:none; font-family:var(--sans); }
    .chip { position:absolute; }
    .chip-in { display:flex; align-items:center; gap:18px; background:rgba(16,16,18,.92); border:1px solid rgba(232,177,74,.5); border-left:6px solid var(--gold); padding:18px 30px 18px 22px; border-radius:12px; box-shadow:0 14px 40px rgba(0,0,0,.5); }
    .chip-n { color:var(--gold); font:700 28px/1 var(--sans); letter-spacing:.06em; }
    .chip-t { color:var(--text); font:600 36px/1.1 var(--serif); }
    .kb { position:absolute; left:0; right:0; bottom:120px; display:flex; justify-content:center; }
    .kb-in { display:flex; align-items:center; gap:10px; background:rgba(16,16,18,.9); padding:14px 20px; border-radius:16px; box-shadow:0 14px 40px rgba(0,0,0,.5); }
    .kc { min-width:58px; height:58px; padding:0 14px; display:inline-flex; align-items:center; justify-content:center; background:#2a2a2f; border:1px solid #45454d; border-bottom-width:4px; border-radius:10px; color:#fff; font:600 30px/1 var(--sans); }
    .kb-l { color:var(--text); font:500 28px/1 var(--sans); margin-left:10px; }
    .note { position:absolute; right:120px; top:110px; max-width:720px; }
    .note-in { background:rgba(16,16,18,.92); color:var(--text); font:500 28px/1.35 var(--sans); padding:20px 26px; border-radius:14px; border:1px solid rgba(255,255,255,.12); box-shadow:0 14px 40px rgba(0,0,0,.5); }
    .note-k { color:var(--gold); font-weight:700; margin-right:12px; text-transform:uppercase; letter-spacing:.1em; font-size:22px; }
  </style>
  <div id="root" data-composition-id="chrome" data-width="${W}" data-height="${H}">
    ${parts.join('\n    ')}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${tweens.join('\n    ')}
    window.__timelines['chrome'] = tl;
  </script>
</template>`;
}

function linkOrCopy(src, dst) {
  fs.rmSync(dst, { force: true });
  try { fs.linkSync(src, dst); } catch { fs.copyFileSync(src, dst); }
}

export function buildHF(lesson, next, course) {
  const dir = path.join(OUT, lesson.id);
  const tl = JSON.parse(fs.readFileSync(path.join(dir, 'timeline.json'), 'utf8'));
  const hf = path.join(dir, 'hf');
  fs.mkdirSync(path.join(hf, 'compositions'), { recursive: true });
  fs.mkdirSync(path.join(hf, 'assets'), { recursive: true });
  linkOrCopy(path.join(dir, 'footage.mp4'), path.join(hf, 'assets', 'footage.mp4'));
  fs.copyFileSync(path.join(REPO, 'build', 'icon.png'), path.join(hf, 'assets', 'icon.png'));
  for (const s of ['click-soft', 'whoosh-cinematic', 'whoosh-short']) fs.copyFileSync(path.join(SFX_DIR, `${s}.mp3`), path.join(hf, 'assets', `${s}.mp3`));
  const music = path.join(TUT, 'media', 'sting.mp3');
  const hasMusic = fs.existsSync(music);
  if (hasMusic) fs.copyFileSync(music, path.join(hf, 'assets', 'sting.mp3'));

  tl.events.filter((e) => e.type === 'ghost').forEach((e, i) => {
    const ext = path.extname(e.file) || '.png';
    e.asset = `ghost-${i}${ext}`;
    if (fs.existsSync(e.file)) fs.copyFileSync(e.file, path.join(hf, 'assets', e.asset));
  });
  const D = tl.duration;
  const S = r3(INTRO - XFADE);             // screen start
  const O = r3(S + D - 0.6);               // outro start (fades in over the last frames)
  const TOTAL = r3(O + OUTRO);

  fs.writeFileSync(path.join(hf, 'compositions', 'intro.html'), intro(lesson, course));
  fs.writeFileSync(path.join(hf, 'compositions', 'screen.html'), screen(tl, D));
  fs.writeFileSync(path.join(hf, 'compositions', 'chrome.html'), chrome(tl, D, lesson));
  fs.writeFileSync(path.join(hf, 'compositions', 'outro.html'), outro(lesson, next, course));

  const audio = [];
  tl.segments.forEach((s, i) => {
    const v = tl.voice[i];
    if (!v?.file) return;
    const name = `vo-${pad2(i + 1)}.mp3`;
    linkOrCopy(v.file, path.join(hf, 'assets', name));
    audio.push(`<audio id="vo-${pad2(i + 1)}" class="clip" src="assets/${name}" data-start="${r3(S + s.voiceStart)}" data-duration="${r3(v.duration)}" data-track-index="20" data-volume="1"></audio>`);
  });
  tl.events.filter((e) => e.type === 'click').forEach((e, i) => {
    audio.push(`<audio id="sfx-c${i}" class="clip" src="assets/click-soft.mp3" data-start="${r3(S + e.t - 0.01)}" data-duration="0.4" data-track-index="21" data-volume="0.32"></audio>`);
  });
  audio.push(`<audio id="sfx-in" class="clip" src="assets/whoosh-cinematic.mp3" data-start="0.15" data-duration="2.5" data-track-index="22" data-volume="0.35"></audio>`);
  audio.push(`<audio id="sfx-out" class="clip" src="assets/whoosh-short.mp3" data-start="${r3(O)}" data-duration="0.55" data-track-index="22" data-volume="0.3"></audio>`);
  if (hasMusic) {
    audio.push(`<audio id="mus-in" class="clip" src="assets/sting.mp3" data-start="0" data-duration="${r3(INTRO + 0.6)}" data-track-index="23" data-volume="0.5" data-fade-out="1.2"></audio>`);
    audio.push(`<audio id="mus-out" class="clip" src="assets/sting.mp3" data-start="${r3(O)}" data-duration="${r3(OUTRO)}" data-track-index="23" data-volume="0.45" data-fade-in="0.4" data-fade-out="1.0"></audio>`);
  }

  const vars = [{ id: 'lesson_title', type: 'string', label: 'Lesson title', default: lesson.title }];
  const html = `<!doctype html>
<html lang="en" data-composition-variables='${esc(JSON.stringify(vars))}'>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${esc(lesson.title)}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      :root {${FONTS_CSS} }
      * { margin:0; padding:0; box-sizing:border-box; }
      html, body { margin:0; width:${W}px; height:${H}px; overflow:hidden; background:#141416; }
      #root { position:relative; width:100%; height:100%; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="${W}" data-height="${H}">
      <div id="screen" style="z-index:1" data-composition-id="screen" data-composition-src="compositions/screen.html" data-start="${S}" data-duration="${r3(D)}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>
      <div id="chrome" style="z-index:2" data-composition-id="chrome" data-composition-src="compositions/chrome.html" data-start="${S}" data-duration="${r3(D)}" data-track-index="2" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>
      <div id="intro" style="z-index:3" data-composition-id="intro" data-composition-src="compositions/intro.html" data-start="0" data-duration="${INTRO}" data-track-index="3" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>
      <div id="outro" style="z-index:4" data-composition-id="outro" data-composition-src="compositions/outro.html" data-start="${O}" data-duration="${OUTRO}" data-track-index="4" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>
      ${audio.join('\n      ')}
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
  fs.writeFileSync(path.join(hf, 'index.html'), html);
  if (!fs.existsSync(path.join(hf, 'hyperframes.json'))) fs.writeFileSync(path.join(hf, 'hyperframes.json'), JSON.stringify({ paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' }, media: { autoProxy: true }, authoringSkill: 'hyperframes' }, null, 2));

  // Captions + chapters for the site (VTT), and a lesson data file.
  const vtt = ['WEBVTT', ''];
  const fmt = (t) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return `${pad2(h)}:${pad2(m)}:${s.toFixed(3).padStart(6, '0')}`; };
  const transcript = [];
  tl.segments.forEach((s, i) => {
    const v = tl.voice[i];
    const seg = lesson.segments[i];
    if (!seg.say) return;
    const meta = JSON.parse(fs.readFileSync(v.file.replace(/\.mp3$/, '.json'), 'utf8'));
    const base = S + s.voiceStart;
    transcript.push({ t: r3(base), chapter: seg.chapter ?? null, text: shown(seg.say) });
    // caption cues of ~10 words, broken at sentence ends
    let cue = [];
    const flush = () => { if (!cue.length) return; vtt.push(fmt(base + cue[0].start) + ' --> ' + fmt(base + cue[cue.length - 1].end + 0.15), cue.map((w) => w.text).join(' '), ''); cue = []; };
    for (const w of meta.words) { cue.push(w); if (cue.length >= 11 || /[.!?]$/.test(w.text)) flush(); }
    flush();
  });
  fs.writeFileSync(path.join(dir, 'captions.vtt'), vtt.join('\n'));
  const chapters = tl.segments.filter((s) => s.chapter).map((s) => ({ t: r3(S + s.start), title: s.chapter }));
  const shortcutTimes = tl.events.filter((e) => e.type === 'shortcut').map((e) => ({ t: r3(S + e.t), keys: e.keys, label: e.label }));
  fs.writeFileSync(path.join(dir, 'lesson.json'), JSON.stringify({ id: lesson.id, number: lesson.number, title: lesson.title, summary: lesson.summary, duration: TOTAL, chapters, transcript, shortcutTimes }, null, 2));
  return { hf, duration: TOTAL };
}
