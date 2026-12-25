(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* Hero headline: split into words for one staged entrance */
  var title = document.querySelector('.hero__title');
  function splitTitle(animate) {
    var html = title.innerHTML.replace(/&nbsp;/g, '\u00A0');
    var words = html.split(/ (?![^<]*>)/);
    title.innerHTML = words.map(function (w, i) {
      return '<span class="w" style="--i:' + i + (animate ? '' : ';animation:none') + '">' + w + '</span>';
    }).join(' ');
  }

  /* Language: Russian captured from the page, Uzbek from i18n.js */
  var uz = window.I18N_UZ || {};
  var ru = { "meta.title": document.title };
  var nodes = document.querySelectorAll('[data-i18n]');
  var alts = document.querySelectorAll('[data-i18n-alt]');
  var arias = document.querySelectorAll('[data-i18n-aria]');
  nodes.forEach(function (n) { if (!(n.dataset.i18n in ru)) ru[n.dataset.i18n] = n.innerHTML; });
  alts.forEach(function (n) { ru['alt:' + n.dataset.i18nAlt] = n.alt; });
  arias.forEach(function (n) { ru['aria:' + n.dataset.i18nAria] = n.getAttribute('aria-label'); });

  function setLang(lang, first) {
    var isUz = lang === 'uz';
    nodes.forEach(function (n) { var k = n.dataset.i18n; n.innerHTML = isUz && uz[k] ? uz[k] : ru[k]; });
    alts.forEach(function (n) { var k = n.dataset.i18nAlt; n.alt = isUz && uz[k] ? uz[k] : ru['alt:' + k]; });
    arias.forEach(function (n) { var k = n.dataset.i18nAria; n.setAttribute('aria-label', isUz && uz[k] ? uz[k] : ru['aria:' + k]); });
    document.title = isUz ? uz['meta.title'] : ru['meta.title'];
    root.lang = isUz ? 'uz' : 'ru';
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
    splitTitle(first && !reduce);
    store.set('lang', lang);
  }
  document.querySelectorAll('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.dataset.lang, false); });
  });
  var saved = store.get('lang');
  var q = new URLSearchParams(location.search).get('lang');
  if (q === 'uz' || q === 'ru') saved = q;
  setLang(saved === 'uz' ? 'uz' : 'ru', true);

  /* Count-up numbers */
  function fmt(n) { return Math.round(n).toLocaleString('ru-RU'); }
  function countUp(el) {
    var to = +el.dataset.count;
    if (reduce) { el.textContent = fmt(to); return; }
    var t0 = null, dur = 1400;
    function tick(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* Reveal + count when a block enters the viewport */
  var blocks = document.querySelectorAll('.section__title, .section__lead, .panel, .card, .skill, .tile, .system__stats, .bg');
  blocks.forEach(function (b) { b.classList.add('reveal'); });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-seen');
      e.target.querySelectorAll('[data-count]').forEach(function (c) { if (!c.dataset.done) { c.dataset.done = 1; countUp(c); } });
      io.unobserve(e.target);
    });
  }, { threshold: .15 });
  blocks.forEach(function (b) { io.observe(b); });

  /* Spotlight glow follows the pointer */
  document.querySelectorAll('.spot').forEach(function (el) {
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* Process: highlight the step in view, fill the meter */
  var steps = [].slice.call(document.querySelectorAll('.step'));
  var meter = document.getElementById('meter');
  function onScroll() {
    var mid = innerHeight * .55, active = -1;
    steps.forEach(function (s, i) {
      var r = s.getBoundingClientRect();
      if (r.top < mid) active = i;
    });
    steps.forEach(function (s, i) { s.classList.toggle('is-on', i <= active); });
    if (meter) meter.style.setProperty('--p', ((active + 1) / steps.length).toFixed(3));
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Live agent graph ---------------------------------------------------- */
  var cv = document.getElementById('graph');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, dpr = 1, small = false;
  var mouse = { x: .5, y: .5 }, ease = { x: .5, y: .5 };
  var N = [
    { id: 'spec', x: .07, y: .6, c: '#8B6CFF' },
    { id: 'plan', x: .26, y: .6, c: '#8B6CFF' },
    { id: 'claude', x: .48, y: .34, c: '#8B6CFF', r: 9 },
    { id: 'codex', x: .48, y: .6, c: '#38D9EC', r: 9 },
    { id: 'antigravity', x: .48, y: .86, c: '#E06BFF', r: 9 },
    { id: 'tests', x: .71, y: .6, c: '#45E0A0', r: 10 },
    { id: 'gate', x: .91, y: .6, c: '#FFB84D', r: 10 }
  ];
  var E = [[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [3, 5], [4, 5], [5, 6]];
  var packets = [], passed = 2615, flash = { tests: 0, gate: 0 }, last = 0, spawnAt = 0, running = true;

  function size() {
    var r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; small = W < 640;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function pos(n) {
    var px = (ease.x - .5) * 18 * (n.r ? 1.6 : 1), py = (ease.y - .5) * 12 * (n.r ? 1.6 : 1);
    return { x: n.x * W + px, y: n.y * H + py };
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function spawn() {
    var agent = 2 + Math.floor(Math.random() * 3);
    packets.push({ path: [0, 1, agent, 5, 6], seg: 0, t: 0, v: .55 + Math.random() * .35, c: N[agent].c });
  }
  function draw(now) {
    var dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    ease.x = lerp(ease.x, mouse.x, .06); ease.y = lerp(ease.y, mouse.y, .06);
    ctx.clearRect(0, 0, W, H);

    // edges
    ctx.lineWidth = 1;
    E.forEach(function (e) {
      var a = pos(N[e[0]]), b = pos(N[e[1]]);
      var g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, 'rgba(139,108,255,.35)'); g.addColorStop(1, 'rgba(56,217,236,.25)');
      ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      var mx = (a.x + b.x) / 2;
      ctx.bezierCurveTo(mx, a.y, mx, b.y, b.x, b.y);
      ctx.stroke();
    });

    // packets
    if (now > spawnAt && running) { spawn(); spawnAt = now + (small ? 700 : 420); }
    for (var i = packets.length - 1; i >= 0; i--) {
      var p = packets[i];
      p.t += dt * p.v * 1.4;
      if (p.t >= 1) {
        p.t = 0; p.seg++;
        var hit = p.path[p.seg];
        if (hit === 5) { passed++; flash.tests = 1; }
        if (p.seg >= p.path.length - 1) { flash.gate = 1; packets.splice(i, 1); continue; }
      }
      var a = pos(N[p.path[p.seg]]), b = pos(N[p.path[p.seg + 1]]);
      var t = p.t, mx = (a.x + b.x) / 2, u = 1 - t;
      var x = u * u * u * a.x + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * b.x;
      var y = u * u * u * a.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * b.y;
      var col = p.seg >= 3 ? '#45E0A0' : p.c;
      ctx.shadowBlur = 14; ctx.shadowColor = col; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;

    // nodes
    flash.tests *= .92; flash.gate *= .94;
    ctx.textAlign = 'center';
    ctx.font = (small ? 10 : 12) + 'px "IBM Plex Mono", monospace';
    N.forEach(function (n) {
      var q = pos(n), r = (n.r || 6) * (small ? .85 : 1);
      var f = n.id === 'tests' ? flash.tests : n.id === 'gate' ? flash.gate : 0;
      ctx.shadowBlur = 24 + f * 30; ctx.shadowColor = n.c;
      ctx.fillStyle = '#06050B'; ctx.strokeStyle = n.c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(q.x, q.y, r + f * 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = n.c; ctx.beginPath(); ctx.arc(q.x, q.y, r * .38, 0, Math.PI * 2); ctx.fill();
      var label = n.id;
      if (small && n.id === 'antigravity') label = 'antigrav.';
      var lx = Math.max(28, Math.min(W - 28, q.x));
      ctx.fillStyle = 'rgba(242,240,250,.85)';
      ctx.fillText(label, lx, q.y + r + (small ? 16 : 20));
      if (n.id === 'tests') { ctx.fillStyle = '#45E0A0'; ctx.fillText('✓ ' + passed.toLocaleString('ru-RU'), lx, q.y - r - 12); }
      if (n.id === 'gate') { ctx.fillStyle = '#FFB84D'; ctx.fillText(small ? 'ok?' : 'owner ok?', lx, q.y - r - 12); }
    });

    if (running && !reduce) requestAnimationFrame(draw);
  }

  size();
  addEventListener('resize', size);
  cv.parentElement.addEventListener('pointermove', function (e) {
    var r = cv.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width; mouse.y = (e.clientY - r.top) / r.height;
  });
  cv.parentElement.addEventListener('pointerleave', function () { mouse.x = .5; mouse.y = .5; });

  if (reduce) {
    // static frame: a few packets parked on the edges
    for (var k = 0; k < 6; k++) { spawn(); packets[k].seg = k % 4; packets[k].t = .5; }
    running = false; draw(0);
  } else {
    new IntersectionObserver(function (en) {
      var vis = en[0].isIntersecting;
      if (vis && !running) { running = true; last = performance.now(); requestAnimationFrame(draw); }
      running = vis;
    }).observe(cv);
    requestAnimationFrame(draw);
  }
})();
