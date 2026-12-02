// Static glitch dust: deterministic grid, painted only on load, resize or theme.
// Continuous canvas redraws and live backdrop blur caused reported flicker.
(function () {
  var canvas = document.getElementById('dust');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;
  var W = 0, H = 0, dpr = 1, resizeTimer;
  function paint() {
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = light ? '#000000' : '#ffffff';
    // Reset the seed on each paint so the pattern never jumps on theme changes.
    var seed = 705, cell = 9;
    function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    [[.87,.08,24],[.70,.26,9],[.94,.44,11],[.42,.14,6],
     [.15,.52,8],[.56,.70,9],[.07,.88,7],[.80,.90,10]].forEach(function (c) {
      var cx = Math.round(W / cell * c[0]), cy = Math.round(H / cell * c[1]);
      var x = cx, y = cy;
      for (var i = 0; i < c[2]; i++) {
        if (random() < .18) { x = cx + Math.floor(random()*19)-9; y = cy + Math.floor(random()*12)-5; }
        else { x += Math.floor(random()*3)-1; y += Math.floor(random()*3)-1; }
        ctx.globalAlpha = random() < .06 ? (light ? .42 : .5) : (light ? .12 : .14);
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    });
    ctx.globalAlpha = 1;
  }
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    var scale = Math.min(window.devicePixelRatio || 1, 1.5);
    if (W === w && H === h && dpr === scale) return;
    W = w; H = h; dpr = scale;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    paint();
  }
  resize();
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120);
  });
  new MutationObserver(paint).observe(document.documentElement,
    { attributes: true, attributeFilter: ['data-theme'] });
})();

// Theme toggle: dark is the default; choice persists per-browser.
// (localStorage can throw on some file:// setups — always try/catch.)
(function () {
  var root = document.documentElement;
  var KEY = 'fal-site-theme';
  try {
    if (localStorage.getItem(KEY) === 'light') root.setAttribute('data-theme', 'light');
  } catch (e) { /* no storage — stay dark */ }
  document.getElementById('themeToggle').addEventListener('click', function () {
    var light = root.getAttribute('data-theme') === 'light';
    if (light) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', 'light');
    try { localStorage.setItem(KEY, light ? 'dark' : 'light'); } catch (e) {}
  });
})();
