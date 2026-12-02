// Shared helpers for every page. Data comes from data.js (window.COURSE), loaded first.
(function () {
  var C = window.COURSE || { lessons: [] };
  var ROOT = window.SITE_ROOT || '';
  var KEYMAP = { Meta: '⌘', Shift: '⇧', Alt: '⌥', Control: 'Ctrl', Enter: '↩', Backspace: '⌫', Delete: '⌦', Escape: 'Esc',
    Tab: '⇥', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', ' ': 'Space' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function time(t) {
    t = Math.max(0, Math.floor(t || 0));
    var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }
  function runtime(t) {
    if ((t || 0) < 90) return time(t);
    var m = Math.round((t || 0) / 60);
    if (m < 60) return m + ' min';
    return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  }
  function keyParts(keys) {
    // 'Meta+Shift+f' → ['⌘','⇧','F'];  a literal '+' key is written 'Meta++'
    var parts = String(keys).split(/\+(?!$)/);
    return parts.map(function (k) { return KEYMAP[k] || (k.length === 1 ? k.toUpperCase() : k); });
  }
  function keycaps(keys) {
    return '<span class="keys" aria-label="' + esc(keys) + '">' + keyParts(keys).map(function (k) {
      return '<kbd class="key">' + esc(k) + '</kbd>';
    }).join('') + '</span>';
  }
  function num(n) { return n == null ? '' : String(n).padStart(2, '0'); }
  function byId(id) { for (var i = 0; i < C.lessons.length; i++) if (C.lessons[i].id === id) return C.lessons[i]; return null; }
  function lessonHref(l, t) { return ROOT + 'lessons/' + encodeURIComponent(l.id) + '.html' + (t != null ? '#t=' + Math.floor(t) : ''); }
  function label(l) { return l.number === 0 ? 'Overview' : 'Lesson ' + num(l.number); }

  // Poster tile used on home + related lists.
  function tile(l, opts) {
    opts = opts || {};
    var media = l.poster
      ? '<img src="' + ROOT + esc(l.poster) + '" alt="" />'
      : '<div class="ph"><div class="num meta">' + num(l.number) + '</div><div class="ttl">' + esc(l.title) + '</div>' +
        (l.rendered ? '' : '<span class="chip dim">Video coming soon</span>') + '</div>';
    var play = l.rendered ? '<span class="play-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg></span>' : '';
    var dur = l.duration ? '<span class="dur meta">' + time(l.duration) + '</span>' : '';
    var chips = [];
    if (l.chapters && l.chapters.length) chips.push('<span class="chip">' + l.chapters.length + (l.chapters.length === 1 ? ' chapter' : ' chapters') + '</span>');
    if (l.shortcuts && l.shortcuts.length) chips.push('<span class="chip dim">' + l.shortcuts.length + ' shortcut' + (l.shortcuts.length === 1 ? '' : 's') + '</span>');
    if (!l.rendered && l.poster) chips.push('<span class="chip dim">Video coming soon</span>');
    return '<a class="glass card" href="' + lessonHref(l) + '">' +
      '<div class="media">' + media + play + dur + '</div>' +
      '<div class="body"><div class="kicker meta">' + label(l) + (l.duration ? ' · ' + time(l.duration) : '') + '</div>' +
      '<h3>' + esc(l.title) + '</h3>' + (opts.short ? '' : '<p>' + esc(l.summary) + '</p>') +
      (opts.short ? '' : '<div class="chips">' + chips.join('') + '</div>') + '</div></a>';
  }

  window.GS = { C: C, ROOT: ROOT, esc: esc, time: time, runtime: runtime, keycaps: keycaps, keyParts: keyParts,
    num: num, byId: byId, lessonHref: lessonHref, label: label, tile: tile };
})();
