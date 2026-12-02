// Shortcuts page: every shortcut across the course, grouped by lesson, filterable.
(function () {
  var G = window.GS, C = G.C, esc = G.esc;
  var groups = C.lessons.filter(function (l) { return l.shortcuts && l.shortcuts.length; });
  var box = document.getElementById('groups'), input = document.getElementById('sq'), count = document.getElementById('scount');
  var total = groups.reduce(function (s, l) { return s + l.shortcuts.length; }, 0);
  if (!groups.length) {
    box.innerHTML = '<div class="glass prose"><p>No shortcuts yet. They appear here as lessons are written.</p></div>';
    input.closest('.search').hidden = true; return;
  }
  box.innerHTML = groups.map(function (l) {
    return '<section class="glass sc-group" data-group><div class="head"><h2><a href="' + G.lessonHref(l) + '">' + esc(G.label(l)) + ' · ' + esc(l.title) + '</a></h2>' +
      (l.rendered ? '' : '<span class="chip dim">Video coming soon</span>') + '</div>' +
      '<div class="table-scroll"><table class="data shortcuts"><tbody>' + l.shortcuts.map(function (s) {
        var link = s.t != null && l.rendered
          ? '<a class="tlink meta" href="' + G.lessonHref(l, s.t) + '">Watch at ' + G.time(s.t) + '</a>'
          : '<a class="tlink meta" href="' + G.lessonHref(l) + '">Open lesson</a>';
        return '<tr data-text="' + esc((s.keys + ' ' + G.keyParts(s.keys).join('') + ' ' + s.does + ' ' + l.title).toLowerCase()) + '"><td>' + G.keycaps(s.keys) + '</td><td>' + esc(s.does) + '</td><td style="text-align:right">' + link + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
  }).join('');
  document.getElementById('scTotal').textContent = total + ' shortcuts · ' + groups.length + (groups.length === 1 ? ' lesson' : ' lessons');
  function run() {
    var ts = input.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
    Array.prototype.forEach.call(box.querySelectorAll('[data-group]'), function (g) {
      var any = false;
      Array.prototype.forEach.call(g.querySelectorAll('tr'), function (tr) {
        var text = tr.getAttribute('data-text'), ok = ts.every(function (t) { return text.indexOf(t) >= 0; });
        tr.hidden = !ok; if (ok) { any = true; shown++; }
      });
      g.hidden = !any;
    });
    count.textContent = ts.length ? shown + ' of ' + total : total + ' shortcuts';
  }
  input.addEventListener('input', run);
  run();
})();
