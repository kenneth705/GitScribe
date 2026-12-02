// Lesson page: player, chapters, interactive transcript, captions, shortcuts, related, prev/next.
(function () {
  var G = window.GS, C = G.C, esc = G.esc, R = G.ROOT;
  var L = G.byId(window.LESSON_ID);
  if (!L) { document.getElementById('title').textContent = 'Lesson not found'; return; }
  var idx = C.lessons.indexOf(L), prev = C.lessons[idx - 1], next = C.lessons[idx + 1];
  var $ = function (id) { return document.getElementById(id); };
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>';

  // ── crumbs ──
  var crumbs = ['<a class="pill sm" href="' + R + 'index.html#lessons">← All lessons</a>', '<span class="chip strong">' + G.label(L) + '</span>'];
  if (L.duration) crumbs.push('<span class="chip meta">' + G.time(L.duration) + '</span>');
  if (L.chapters.length) crumbs.push('<span class="chip">' + L.chapters.length + (L.chapters.length === 1 ? ' chapter' : ' chapters') + '</span>');
  if (!L.rendered) crumbs.push('<span class="chip dim">Video coming soon</span>');
  $('crumbs').innerHTML = crumbs.join('');

  // ── player ──
  var video = null, capLayer = null, capBtn = null, nowEl = null;
  if (L.rendered) {
    $('player').innerHTML =
      '<div class="media"><video id="video" src="' + R + esc(L.video) + '"' + (L.poster ? ' poster="' + R + esc(L.poster) + '"' : '') +
        ' controls playsinline preload="metadata"></video><div class="caption-layer" id="cap" aria-live="off"></div></div>' +
      '<div class="bar"><button class="pill sm" id="ccBtn" aria-pressed="true" title="Captions (C)">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/></svg>Captions</button>' +
        '<span class="now meta" id="now"></span><span class="spacer"></span>' +
        '<a class="pill sm" href="' + R + esc(L.video) + '" download="' + esc(L.id) + '.mp4">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Download mp4</a></div>' +
      '<div class="kbd-hint meta"><span><kbd class="key">K</kbd> or <kbd class="key">Space</kbd> play / pause</span><span><kbd class="key">J</kbd> <kbd class="key">L</kbd> back / forward 10 s</span><span><kbd class="key">C</kbd> captions</span></div>';
    video = $('video'); capLayer = $('cap'); capBtn = $('ccBtn'); nowEl = $('now');
  } else {
    $('player').innerHTML = '<div class="media soon"><div class="ph"><div class="num meta">' + G.num(L.number) + '</div>' +
      '<div class="ttl">Video coming soon</div><p style="font-size:13.5px;max-width:42ch">This lesson is still being recorded. Everything it will cover is already here: the chapters, the full script, the takeaways and the shortcuts.</p></div></div>';
  }

  // ── chapters ──
  var chEls = [];
  if (L.chapters.length) {
    $('chHint').textContent = L.rendered ? 'select to jump' : '';
    $('chapters').innerHTML = L.chapters.map(function (c, i) {
      var inner = '<span class="n meta">' + G.num(i + 1) + '</span><span>' + esc(c.title) + '</span><span class="tm meta">' + (c.t != null && L.rendered ? G.time(c.t) : '') + '</span>';
      return '<li>' + (L.rendered && c.t != null ? '<button data-t="' + c.t + '">' + inner + '</button>' : '<div class="row">' + inner + '</div>') + '</li>';
    }).join('');
    chEls = Array.prototype.slice.call($('chapters').children);
  } else $('chPanel').hidden = true;

  // ── transcript ──
  var tr = $('transcript'), segEls = [];
  if (L.transcript.length) {
    var html = [], last = null;
    L.transcript.forEach(function (s, i) {
      if (s.chapter && s.chapter !== last) { html.push('<div class="chap">' + esc(s.chapter) + '</div>'); last = s.chapter; }
      html.push(L.rendered && s.t != null
        ? '<button class="seg" data-i="' + i + '" data-t="' + s.t + '"><span class="tm meta">' + G.time(s.t) + '</span><span>' + esc(s.text) + '</span></button>'
        : '<p class="seg">' + esc(s.text) + '</p>');
    });
    tr.innerHTML = html.join('');
    if (!L.rendered) tr.classList.add('static');
    segEls = Array.prototype.slice.call(tr.querySelectorAll('.seg'));
    $('trHint').textContent = L.rendered ? 'follows the video · select a line to jump' : 'script for the upcoming video';
  } else {
    tr.innerHTML = '<p class="seg" style="color:var(--text-faint)">The transcript appears here once the lesson is written.</p>';
    tr.classList.add('static');
  }

  // ── takeaways ──
  if (L.takeaways.length) $('takeaways').innerHTML = L.takeaways.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  else $('tkPanel').hidden = true;

  // ── shortcuts ──
  if (L.shortcuts.length) {
    $('shortcuts').innerHTML = L.shortcuts.map(function (s) {
      var jump = s.t != null && L.rendered ? ' <a class="tlink meta" href="#t=' + Math.floor(s.t) + '" title="Jump to where this is shown">▸ ' + G.time(s.t) + '</a>' : '';
      return '<tr><td>' + G.keycaps(s.keys) + '</td><td>' + esc(s.does) + jump + '</td></tr>';
    }).join('');
  } else $('scPanel').hidden = true;

  // ── related + prev/next ──
  var rel = (L.related || []).map(G.byId).filter(Boolean);
  if (rel.length) $('related').innerHTML = rel.map(function (l) { return G.tile(l, { short: true }); }).join('');
  else $('relPanel').hidden = true;
  function pn(l, cls, k) {
    if (!l) return '<span class="empty"></span>';
    return '<a class="glass ' + cls + '" href="' + G.lessonHref(l) + '"><span class="k meta">' + k + '</span><span class="v">' + esc(G.label(l)) + ' · ' + esc(l.title) + '</span></a>';
  }
  $('prevnext').innerHTML = pn(prev, 'prev', '← Previous') + pn(next, 'next', 'Next →');

  if (!video) return;

  // ── playback sync ──
  var captionsOn = true;
  try { captionsOn = localStorage.getItem('gs-captions') !== 'off'; } catch (e) {}
  function setCaptions(on) {
    captionsOn = on; capBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    capLayer.hidden = !on;
    try { localStorage.setItem('gs-captions', on ? 'on' : 'off'); } catch (e) {}
  }
  setCaptions(captionsOn);
  capBtn.addEventListener('click', function () { setCaptions(!captionsOn); });

  function lastAtOrBefore(list, t, key) {
    var found = -1;
    for (var i = 0; i < list.length; i++) { var v = list[i][key]; if (v != null && v <= t + 0.05) found = i; else if (v != null && v > t) break; }
    return found;
  }
  var curCh = -2, curSeg = -2, curCue = null, userScrollAt = 0, programmatic = false;
  tr.addEventListener('scroll', function () { if (!programmatic) userScrollAt = Date.now(); }, { passive: true });
  function scrollToSeg(el) {
    if (Date.now() - userScrollAt < 4000) return;
    var target = el.offsetTop - tr.clientHeight / 3;
    programmatic = true;
    tr.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    setTimeout(function () { programmatic = false; }, 700);
  }
  function sync() {
    var t = video.currentTime;
    var ci = lastAtOrBefore(L.chapters, t, 't');
    if (ci !== curCh) {
      chEls.forEach(function (el, i) { el.classList.toggle('on', i === ci); });
      nowEl.textContent = ci >= 0 ? 'Chapter ' + (ci + 1) + ' · ' + L.chapters[ci].title : '';
      curCh = ci;
    }
    var si = lastAtOrBefore(L.transcript, t, 't');
    if (si !== curSeg) {
      if (curSeg >= 0 && segEls[curSeg]) segEls[curSeg].classList.remove('on');
      if (si >= 0 && segEls[si]) { segEls[si].classList.add('on'); scrollToSeg(segEls[si]); }
      curSeg = si;
    }
    var cue = null;
    for (var i = 0; i < L.cues.length; i++) { var c = L.cues[i]; if (t >= c.s && t < c.e) cue = c; if (c.s > t) break; }
    if (cue !== curCue) { capLayer.innerHTML = cue ? '<span>' + esc(cue.text).replace(/\n/g, '<br>') + '</span>' : ''; curCue = cue; }
  }
  // lift captions above the native controls while they are showing (paused or pointer active)
  var media = video.parentNode, idleTimer = 0, pointerActive = false;
  function lift() { media.classList.toggle('controls-up', video.paused || pointerActive); }
  media.addEventListener('mousemove', function () { pointerActive = true; lift(); clearTimeout(idleTimer); idleTimer = setTimeout(function () { pointerActive = false; lift(); }, 2600); });
  media.addEventListener('mouseleave', function () { pointerActive = false; lift(); });
  ['play', 'pause', 'ended'].forEach(function (ev) { video.addEventListener(ev, lift); });
  lift();
  var raf = 0;
  function loop() { sync(); raf = video.paused ? 0 : requestAnimationFrame(loop); }
  video.addEventListener('play', function () { if (!raf) raf = requestAnimationFrame(loop); });
  ['timeupdate', 'seeked', 'loadedmetadata'].forEach(function (ev) { video.addEventListener(ev, sync); });

  function seek(t, play) {
    function go() {
      video.currentTime = Math.min(Math.max(0, t), (video.duration || L.duration || t) - 0.1);
      userScrollAt = 0;
      if (play) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      sync();
    }
    if (video.readyState >= 1) go(); else video.addEventListener('loadedmetadata', go, { once: true });
  }
  function onSeekClick(e) {
    var b = e.target.closest('[data-t]'); if (!b) return;
    if (e.detail > 0) b.blur(); // mouse click: hand Space back to play/pause
    seek(parseFloat(b.getAttribute('data-t')), true);
  }
  $('chapters').addEventListener('click', onSeekClick);
  tr.addEventListener('click', onSeekClick);

  // ── deep links: #t=123, #t=2:03, #t=2m3s ──
  function parseT(h) {
    var m = /(?:^#|&)t=([0-9:.ms]+)/.exec(h || ''); if (!m) return null;
    var v = m[1];
    if (/^\d+(\.\d+)?$/.test(v)) return parseFloat(v);
    if (v.indexOf(':') >= 0) return v.split(':').reduce(function (a, b) { return a * 60 + parseFloat(b || 0); }, 0);
    var mm = /(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/.exec(v); return mm ? (parseInt(mm[1] || 0, 10) * 60 + parseFloat(mm[2] || 0)) : null;
  }
  function fromHash() {
    var t = parseT(location.hash); if (t == null) return;
    seek(t, true);
    var top = $('player').getBoundingClientRect().top + window.scrollY - 80;
    if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top) });
  }
  fromHash();
  window.addEventListener('hashchange', fromHash);

  // ── keyboard ──
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    var k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') {
      if (k === ' ' && tag === 'button' && e.target !== video) return; // let Space press focused buttons
      e.preventDefault();
      if (video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } else video.pause();
    } else if (k === 'j') { e.preventDefault(); seek(video.currentTime - 10, !video.paused); }
    else if (k === 'l') { e.preventDefault(); seek(video.currentTime + 10, !video.paused); }
    else if (k === 'c') { e.preventDefault(); setCaptions(!captionsOn); }
  });
  sync();
})();
