// Home: hero facts, featured overview, lesson grid, transcript search.
(function () {
  var G = window.GS, C = G.C, esc = G.esc;
  var overview = C.lessons.filter(function (l) { return l.number === 0; })[0] || null;
  var lessons = C.lessons.filter(function (l) { return l !== overview; });
  var all = C.lessons;

  // ── facts ──
  var ready = all.filter(function (l) { return l.rendered; });
  var total = ready.reduce(function (s, l) { return s + (l.duration || 0); }, 0);
  var facts = [];
  facts.push('<span class="chip strong">' + lessons.length + ' lessons' + (overview ? ' + overview' : '') + '</span>');
  if (total) facts.push('<span class="chip">' + G.runtime(total) + (ready.length < all.length ? ' so far' : ' total') + '</span>');
  if (ready.length < all.length) facts.push('<span class="chip dim">' + ready.length + ' of ' + all.length + ' videos ready</span>');
  var chapters = all.reduce(function (s, l) { return s + (l.chapters ? l.chapters.length : 0); }, 0);
  if (chapters) facts.push('<span class="chip">' + chapters + ' chapters</span>');
  var sc = all.reduce(function (s, l) { return s + (l.shortcuts ? l.shortcuts.length : 0); }, 0);
  if (sc) facts.push('<span class="chip">' + sc + ' shortcuts</span>');
  document.getElementById('facts').innerHTML = facts.join('');

  // ── featured overview ──
  var first = overview || lessons[0];
  var ov = document.getElementById('overview');
  if (first) {
    var media = first.poster
      ? '<img src="' + esc(first.poster) + '" alt="" />'
      : '<div class="ph"><div class="num meta">' + G.num(first.number) + '</div><div class="ttl">' + esc(first.title) + '</div>' + (first.rendered ? '' : '<span class="chip dim">Video coming soon</span>') + '</div>';
    var play = first.rendered ? '<span class="play-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg></span>' : '';
    ov.innerHTML = '<div class="glass glass-raised feature">' +
      '<a class="media" href="' + G.lessonHref(first) + '" aria-label="Watch ' + esc(first.title) + '">' + media + play +
        (first.duration ? '<span class="dur meta">' + G.time(first.duration) + '</span>' : '') + '</a>' +
      '<div class="body"><span class="kicker meta" style="font-size:11.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--text-faint)">' + G.label(first) + (first.duration ? ' · ' + G.time(first.duration) : '') + '</span>' +
        '<h2>' + esc(first.title) + '</h2><p>' + esc(first.summary) + '</p>' +
        '<div class="actions"><a class="pill primary lg" href="' + G.lessonHref(first) + '">' +
          '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>Start the course</a>' +
          (lessons[0] && lessons[0] !== first ? '<a class="pill lg" href="' + G.lessonHref(lessons[0]) + '">Skip to lesson 1</a>' : '') +
        '</div></div></div>';
  }

  // ── grid ──
  var grid = document.getElementById('grid');
  grid.innerHTML = lessons.map(function (l) { return G.tile(l); }).join('');
  var cards = Array.prototype.slice.call(grid.children);
  var hint = document.getElementById('lessonsHint');
  function setHint(n) { hint.textContent = n === lessons.length ? 'in order · about five minutes each' : n + ' of ' + lessons.length + ' match'; }
  setHint(lessons.length);

  // ── search ──
  var input = document.getElementById('q'), results = document.getElementById('results'), count = document.getElementById('qcount');
  function norm(s) { return String(s || '').toLowerCase(); }
  function terms(q) { return norm(q).split(/\s+/).filter(Boolean); }
  function hasAll(text, ts) { text = norm(text); for (var i = 0; i < ts.length; i++) if (text.indexOf(ts[i]) < 0) return false; return true; }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function highlight(text, ts) {
    var out = esc(text);
    if (!ts.length) return out;
    var re = new RegExp('(' + ts.map(function (t) { return reEsc(esc(t)); }).join('|') + ')', 'gi');
    return out.replace(re, '<mark>$1</mark>');
  }
  function snippet(text, ts) {
    var lower = norm(text), at = lower.indexOf(ts[0]);
    if (text.length <= 170 || at < 0) return text;
    var start = Math.max(0, at - 60), end = Math.min(text.length, start + 170);
    return (start ? '… ' : '') + text.slice(start, end).trim() + (end < text.length ? ' …' : '');
  }
  function lessonText(l) {
    return [l.title, l.summary].concat((l.takeaways || []), (l.chapters || []).map(function (c) { return c.title; }),
      (l.transcript || []).map(function (s) { return s.text; }), (l.shortcuts || []).map(function (s) { return s.does; })).join(' \n ');
  }
  function run() {
    var q = input.value.trim(), ts = terms(q);
    if (!ts.length) {
      results.hidden = true; count.textContent = '';
      cards.forEach(function (c) { c.hidden = false; }); setHint(lessons.length);
      return;
    }
    var hits = [], matched = 0;
    all.forEach(function (l) {
      if (!hasAll(lessonText(l), ts)) { var i = lessons.indexOf(l); if (i >= 0) cards[i].hidden = true; return; }
      matched++; var j = lessons.indexOf(l); if (j >= 0) cards[j].hidden = false;
      var segs = (l.transcript || []).filter(function (s) { return hasAll(s.text, ts); });
      var head = hasAll(l.title + ' ' + l.summary, ts);
      if (head || !segs.length) hits.push({ l: l, head: true });
      segs.slice(0, 3).forEach(function (s) { hits.push({ l: l, s: s }); });
    });
    setHint(all.filter(function (l) { return lessons.indexOf(l) >= 0 && hasAll(lessonText(l), ts); }).length);
    count.textContent = matched ? matched + (matched === 1 ? ' lesson' : ' lessons') : 'no matches';
    results.hidden = false;
    if (!hits.length) { results.innerHTML = '<div class="empty">Nothing matches “' + esc(q) + '”. Try a shorter word.</div>'; return; }
    results.innerHTML = hits.slice(0, 40).map(function (h) {
      var l = h.l;
      if (h.head) {
        return '<a class="hit" href="' + G.lessonHref(l) + '"><span class="t meta">' + G.label(l).replace('Lesson ', 'L') + '</span>' +
          '<span class="h">' + highlight(l.title, ts) + '</span><span class="x">' + highlight(l.summary, ts) + '</span></a>';
      }
      var timed = h.s.t != null && l.rendered;
      return '<a class="hit" href="' + G.lessonHref(l, timed ? h.s.t : null) + '"><span class="t meta">' + (timed ? G.time(h.s.t) : '—') + '</span>' +
        '<span class="l meta">' + esc(G.label(l)) + ' · ' + esc(l.title) + (h.s.chapter ? ' · ' + esc(h.s.chapter) : '') + '</span>' +
        '<span class="x">' + highlight(snippet(h.s.text, ts), ts) + '</span></a>';
    }).join('');
  }
  input.addEventListener('input', run);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { input.value = ''; run(); }
    if (e.key === 'Enter') { var a = results.querySelector('a.hit'); if (a) location.href = a.href; }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); }
  });
})();
