/* 风暴将至 — interactions & generated graphics. No dependencies. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); }
    if (parent) parent.appendChild(n);
    return n;
  }
  function rng(seed) {
    var s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
  }

  /* ============================================================
     1. signal meter
     ============================================================ */
  var meter = $('#meter'), mfill = $('#mfill'), mnd = $('#mnd');
  var meterSecs = $$('[data-mdb]');
  var N = Math.max(1, meterSecs.length - 1);
  if (meter) {
    for (var t = 0; t <= 8; t++) {
      var tick = document.createElement('div');
      tick.className = 'tick';
      tick.style.top = (t / 8 * 100) + '%';
      tick.innerHTML = '<span>' + (t === 0 ? '0' : '-' + (t * 10)) + '</span>';
      meter.appendChild(tick);
    }
  }
  var curIdx = 0, darkNow = false;
  function meterTick() {
    var idx = 0, dark = false;
    for (var i = 0; i < meterSecs.length; i++) {
      var r = meterSecs[i].getBoundingClientRect();
      if (r.height === 0) continue;                 /* 还没解锁、被藏起来的段落不参与 */
      if (r.top <= window.innerHeight * 0.42) idx = i;
      if (r.top < window.innerHeight * 0.42 && r.bottom > window.innerHeight * 0.42 && meterSecs[i].classList.contains('dark')) dark = true;
    }
    if (idx === curIdx && dark === darkNow) return;
    curIdx = idx; darkNow = dark;
    var f = 1 - idx / N;
    var h = Math.max(0.02, f) * 100;
    if (mfill) mfill.style.height = h + '%';
    if (mnd) mnd.style.top = (100 - h) + '%';
    if (meter) meter.classList.toggle('is-dark', dark);
  }

  /* ============================================================
     2. isobars
     ============================================================ */
  function isobars(svg, opt) {
    if (!svg) return;
    var W = +svg.getAttribute('viewBox').split(' ')[2];
    var H = +svg.getAttribute('viewBox').split(' ')[3];
    var r = rng(opt.seed || 7);
    var g = el('g', {}, svg);
    for (var i = 0; i < opt.rings; i++) {
      var rx = opt.rx * (0.34 + i * 0.16), ry = opt.ry * (0.34 + i * 0.16);
      var wob = 0.05 + i * 0.006;
      var ph = r() * 6.28, ph2 = r() * 6.28, ph3 = r() * 6.28;
      var d = '';
      for (var a = 0; a <= 72; a++) {
        var th = a / 72 * Math.PI * 2;
        var k = 1 + wob * Math.sin(th * 2 + ph) + wob * 1.6 * Math.sin(th * 3 + ph2) + wob * 0.8 * Math.sin(th * 5 + ph3);
        var x = opt.cx + Math.cos(th + opt.rot) * rx * k;
        var y = opt.cy + Math.sin(th + opt.rot) * ry * k;
        d += (a ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      el('path', {
        d: d, fill: 'none', stroke: opt.color, 'stroke-width': opt.w || 0.7,
        'stroke-opacity': opt.op != null ? opt.op : 0.16, 'vector-effect': 'non-scaling-stroke'
      }, g);
    }
    if (opt.eye) {
      el('circle', { cx: opt.cx, cy: opt.cy, r: opt.eye, fill: 'none', stroke: opt.color, 'stroke-opacity': 0.3, 'stroke-width': 0.8 }, g);
    }
  }

  /* ============================================================
     3. chart: 83 islands
     ============================================================ */
  function pointAt(pts, t) {
    var seg = [], total = 0, i;
    for (i = 1; i < pts.length; i++) {
      var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(d); total += d;
    }
    var target = t * total, acc = 0;
    for (i = 0; i < seg.length; i++) {
      if (acc + seg[i] >= target || i === seg.length - 1) {
        var u = seg[i] ? Math.min(1, Math.max(0, (target - acc) / seg[i])) : 0;
        var x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u;
        var y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
        var ang = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
        return { x: x, y: y, ang: ang };
      }
      acc += seg[i];
    }
    var last = pts[pts.length - 1];
    return { x: last[0], y: last[1], ang: 0 };
  }

  /* 一条串着 83 颗珠子的绳：从左上的托雷斯到右下的塔菲亚 */
  function buildChart() {
    var svg = $('#chart'); if (!svg) return [];
    var W = 1240, H = 486, dots = [];
    var g0 = el('g', {}, svg);
    var padL = 84, padR = 96;
    var gap = 13.4, ggap = 32;
    var groups = [['托雷斯群岛', 12], ['桑托', 13], ['马勒库拉', 14], ['五旬节', 10], ['埃法特', 17], ['塔菲亚', 17]];
    var total = 0; groups.forEach(function (g) { total += g[1]; });
    var L = (total - 1) * gap + (groups.length - 1) * ggap;

    function pt(s) {
      var t = s / L;
      return { x: padL + (W - padL - padR) * t, y: 150 + 184 * t + 20 * Math.sin(t * Math.PI * 2) };
    }

    // 上下的两条规矩线
    el('line', { x1: 0, y1: 64, x2: W, y2: 64, class: 'grat' }, g0);
    el('line', { x1: 0, y1: 404, x2: W, y2: 404, class: 'grat' }, g0);

    // 绳子
    var d = '';
    for (var s = 0; s <= L; s += 16) { var q = pt(s); d += (s ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }
    var qe = pt(L); d += 'L' + qe.x.toFixed(1) + ' ' + qe.y.toFixed(1);
    el('path', { d: d, fill: 'none', stroke: 'rgba(18,26,30,.16)', 'stroke-width': 0.8 }, g0);

    // 珠子
    var idx = 0, sCur = 0, beadIndex = [];
    groups.forEach(function (g, gi) {
      var s0 = sCur, s1 = sCur + (g[1] - 1) * gap;
      for (var k = 0; k < g[1]; k++) {
        var s = s0 + k * gap, p = pt(s);
        var c = el('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 4.7, class: 'dot' }, g0);
        c.setAttribute('data-i', idx);
        dots.push(c); beadIndex.push({ x: p.x, y: p.y, i: idx });
        idx++;
      }
      // 组标
      var mid = (s0 + s1) / 2, pm = pt(mid);
      var dy = gi % 2 ? 20 : -16;
      el('line', { x1: pm.x, y1: pm.y - 6, x2: pm.x, y2: pm.y + dy + (dy < 0 ? -2 : 2), class: 'brk' }, g0);
      var tx = el('text', { x: pm.x, y: pm.y + dy + (dy < 0 ? -7 : 15), class: 'lbl', 'text-anchor': 'middle' }, g0);
      tx.textContent = g[0];
      sCur = s1 + ggap;
    });

    // 邦吉尔村（塔菲亚，埃罗芒阿）
    var bIdx = 76, bp = beadIndex[bIdx];
    el('circle', { cx: bp.x, cy: bp.y, r: 8.4, class: 'halo' }, g0);
    el('circle', { cx: bp.x, cy: bp.y, r: 4.7, class: 'dot hot in' }, g0);
    el('line', { x1: bp.x, y1: bp.y - 9, x2: bp.x + 6, y2: bp.y - 50, class: 'brk hot' }, g0);
    var b2 = el('text', { x: bp.x + 12, y: bp.y - 58, class: 'lbl', 'text-anchor': 'start' }, g0);
    b2.textContent = '埃罗芒阿 · 塔菲亚';
    var b1 = el('text', { x: bp.x + 12, y: bp.y - 42, class: 'lbl hot big', 'text-anchor': 'start' }, g0);
    b1.textContent = '邦吉尔村';

    // 底下的尺：每十颗画一格
    var ry = 424;
    el('line', { x1: padL - 24, y1: ry, x2: W - padR + 24, y2: ry, class: 'ruler' }, g0);
    for (var n = 9; n < beadIndex.length - 1; n += 10) {
      var bx = beadIndex[n].x;
      el('line', { x1: bx, y1: ry - 7, x2: bx, y2: ry + 7, class: 'ruler' }, g0);
      var tn = el('text', { x: bx, y: ry + 21, class: 'lbl', 'text-anchor': 'middle' }, g0);
      tn.textContent = String(n + 1);
    }
    var lastB = beadIndex[beadIndex.length - 1];
    el('line', { x1: lastB.x, y1: ry - 9, x2: lastB.x, y2: ry + 9, class: 'ruler hot' }, g0);
    var te = el('text', { x: lastB.x, y: ry + 21, class: 'lbl hot', 'text-anchor': 'middle' }, g0);
    te.textContent = '83';

    return dots;
  }

  function buildClosingDots() {
    var svg = $('#closingDots'); if (!svg) return;
    /* 83 个点按真实海图陆地上的位置采样：不是等距排开的虚线，是那条岛链的轮廓 */
    var P = [[416,461],[179,221],[312,443],[460,681],[694,1119],[566,882],[310,39],[305,125],[222,316],[602,1001],[221,286],[408,447],[189,317],[431,531],[563,854],[247,330],[276,408],[197,272],[470,704],[239,307],[417,430],[198,235],[419,349],[424,445],[349,475],[310,487],[265,391],[394,451],[242,287],[358,310],[261,288],[594,903],[429,511],[322,464],[202,308],[253,317],[172,236],[176,197],[256,351],[599,888],[621,948],[600,987],[606,948],[274,426],[265,309],[184,265],[343,458],[584,865],[241,253],[251,273],[457,698],[440,670],[441,456],[303,465],[380,288],[166,214],[203,341],[320,120],[308,110],[431,682],[624,1011],[414,251],[310,56],[427,362],[429,398],[585,885],[242,237],[279,394],[191,287],[329,479],[221,269],[212,326],[570,973],[570,1037],[604,1056],[430,379],[417,267],[450,532],[376,302],[305,425],[235,322],[604,969],[237,271]];
    var S = 0.35, OX = 1168, OY = 6, r = rng(7);
    for (var i = 0; i < P.length; i++) {
      el('circle', {
        cx: (OX + P[i][0] * S).toFixed(1),
        cy: (OY + P[i][1] * S).toFixed(1),
        r: (1.15 + r() * 0.7).toFixed(1),
        fill: 'rgba(237,231,214,.55)'
      }, svg);
    }
    el('circle', { cx: (OX + 694 * S).toFixed(1), cy: (OY + 1119 * S).toFixed(1), r: 3.4, fill: '#A5372B', class: 'blink' }, svg);
  }

  /* ============================================================
     4. chain
     ============================================================ */
  function buildChain() {
    var svg = $('#chain'); if (!svg) return;
    var X = [46, 268, 490, 712, 934, 1156];
    var base = 176;
    var H = [130, 114, 94, 62, 36, 18];
    var names = ['监测', '发布', '传输', '抵达', '理解', '行动'];
    function pt(i) { return { x: X[i], y: base - H[i] }; }
    function seg(a, b) {
      var d = '';
      for (var i = a; i <= b; i++) { var q = pt(i); d += (i === a ? 'M' : 'L') + q.x + ' ' + q.y + ' '; }
      return d.trim();
    }
    function areaPath(a, b) {
      var d = seg(a, b);
      return d + ' L' + X[b] + ' ' + base + ' L' + X[a] + ' ' + base + ' Z';
    }

    /* --- 渐变与发光 --- */
    var defs = el('defs', {}, svg);
    var gA = el('linearGradient', { id: 'chFillA', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0', 'stop-color': '#F0C780', 'stop-opacity': '.26' }, gA);
    el('stop', { offset: '1', 'stop-color': '#F0C780', 'stop-opacity': '0' }, gA);
    var gB = el('linearGradient', { id: 'chFillB', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0', 'stop-color': '#F0C780', 'stop-opacity': '.12' }, gB);
    el('stop', { offset: '1', 'stop-color': '#F0C780', 'stop-opacity': '0' }, gB);
    var fl = el('filter', { id: 'chGlow', x: '-20%', y: '-60%', width: '140%', height: '260%' }, defs);
    el('feGaussianBlur', { stdDeviation: '2.6', result: 'b' }, fl);
    var mg = el('feMerge', {}, fl);
    el('feMergeNode', { in: 'b' }, mg);
    el('feMergeNode', { in: 'SourceGraphic' }, mg);

    /* --- 水平参考线 --- */
    [46, 90, 134, 176].forEach(function (y) {
      el('line', { x1: 18, y1: y, x2: 1222, y2: y, class: 'ch-grid' }, svg);
    });

    /* --- 面积 --- */
    el('path', { d: areaPath(0, 2), class: 'ch-fill' }, svg);
    el('path', { d: areaPath(3, 5), class: 'ch-fill dim' }, svg);

    /* --- 轴线 --- */
    el('line', { x1: 18, y1: base, x2: 1222, y2: base, class: 'ch-base' }, svg);
    for (var t = 0; t < 6; t++) {
      el('line', { x1: X[t], y1: base, x2: X[t], y2: base + 5, class: 'ch-tick' }, svg);
    }

    /* --- 折线：断裂前后两种笔触 --- */
    el('path', { d: seg(0, 2), class: 'ch-line' }, svg);
    el('path', { d: seg(3, 5), class: 'ch-line dim' }, svg);

    /* --- 垂线 / 光晕 / 圆点 / 编号 / 名称 --- */
    for (var i = 0; i < 6; i++) {
      var q = pt(i);
      el('line', { x1: q.x, y1: q.y + 8, x2: q.x, y2: base, class: 'ch-drop' }, svg);
      el('circle', { cx: q.x, cy: q.y, r: 9, class: 'ch-halo' }, svg);
      el('circle', { cx: q.x, cy: q.y, r: 3.4, class: 'ch-dot' + (i > 2 ? ' after' : '') }, svg);
      var idx = el('text', { x: q.x, y: q.y - 16, class: 'ch-idx', 'text-anchor': 'middle' }, svg);
      idx.textContent = '0' + (i + 1);
      var n = el('text', { x: q.x, y: base + 30, class: 'nlab', 'text-anchor': 'middle' }, svg);
      n.textContent = names[i];
    }

    /* --- 断点 --- */
    var p2 = pt(2), p3 = pt(3);
    el('path', { d: 'M' + (p2.x + 16) + ' ' + p2.y + ' L' + (p3.x - 30) + ' ' + p3.y, class: 'ch-dash' }, svg);
    var mx = (p2.x + p3.x) / 2, my = (p2.y + p3.y) / 2;
    el('circle', { cx: mx, cy: my, r: 8, class: 'ch-xc' }, svg);
    el('path', { d: 'M' + (mx - 3.4) + ' ' + (my - 3.4) + ' l6.8 6.8 M' + (mx + 3.4) + ' ' + (my - 3.4) + ' l-6.8 6.8', class: 'lx' }, svg);
    var bl = el('text', { x: mx, y: my + 30, class: 'brklab', 'text-anchor': 'middle' }, svg);
    bl.textContent = '断在这里 · 最后十公里';
  }

  /* ============================================================
     5. reveal + parallax
     ============================================================ */
  var io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    $$('.rv').forEach(function (n) { io.observe(n); });
  } else {
    $$('.rv').forEach(function (n) { n.classList.add('in'); });
  }

  var hero = $('#s0'), heroImg = $('.hero-media img', hero);
  var band = $('#bandHarold'), bandImg = $('.band img', band);
  var ticking = false;
  function parallax() {
    var y = window.scrollY || window.pageYOffset;
    if (heroImg && !reduce) heroImg.style.setProperty('--heroPy', Math.min(y * 0.18, 260) + 'px');
    if (bandImg && !reduce && band) {
      var r = band.getBoundingClientRect();
      var p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
      bandImg.style.setProperty('--bandPy', (p * -46).toFixed(1) + 'px');
    }
    meterTick();
    ticking = false;
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ============================================================
     6. audio
     ============================================================ */
  var audio = { on: false, ctx: null, noise: null, wind: null, tone: null, master: null, ng: null, wg: null, tg: null, bp: null, lp: null, clips: [], cur: -1 };
  var BC = ["assets/s01/audio-world.wav", "assets/s01/audio-fr.wav", "assets/s01/audio-rnzi.wav", "assets/s01/audio-world.wav", "assets/s01/audio-fr.wav"];
  function audioInit() {
    if (audio.ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    var ctx = audio.ctx;
    audio.master = ctx.createGain(); audio.master.gain.value = 0; audio.master.connect(ctx.destination);

    var buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    audio.noise = ctx.createBufferSource(); audio.noise.buffer = buf; audio.noise.loop = true;
    audio.bp = ctx.createBiquadFilter(); audio.bp.type = 'bandpass'; audio.bp.frequency.value = 1500; audio.bp.Q.value = 0.9;
    audio.ng = ctx.createGain(); audio.ng.gain.value = 0.3;
    audio.noise.connect(audio.bp); audio.bp.connect(audio.ng); audio.ng.connect(audio.master);

    audio.wind = ctx.createBufferSource(); audio.wind.buffer = buf; audio.wind.loop = true;
    audio.lp = ctx.createBiquadFilter(); audio.lp.type = 'lowpass'; audio.lp.frequency.value = 110;
    audio.wg = ctx.createGain(); audio.wg.gain.value = 0.16;
    audio.wind.connect(audio.lp); audio.lp.connect(audio.wg); audio.wg.connect(audio.master);

    audio.tone = ctx.createOscillator(); audio.tone.type = 'sine'; audio.tone.frequency.value = 820;
    audio.tg = ctx.createGain(); audio.tg.gain.value = 0;
    audio.tone.connect(audio.tg); audio.tg.connect(audio.master);
    audio.tone.start();
    audio.noise.start(); audio.wind.start();
    return true;
  }
  function clipAt(i) {
    if (!audio.clips[i]) {
      var a = new Audio(BC[i]); a.loop = true; a.preload = "auto"; a.volume = 0;
      audio.clips[i] = a;
    }
    return audio.clips[i];
  }
  function bandIndex(x) { return x < 0.18 ? 0 : x < 0.36 ? 1 : x < 0.55 ? 2 : x < 0.73 ? 3 : 4; }
  /* 每个波段的声音设定：噪底越低、音量越大，就越「清楚及时」 */
  var BAUD = [
    { ng: 0.055, vol: 0.62, bp: 1250, q: 0.70 },  // 49 米 国际台，干净
    { ng: 0.100, vol: 0.54, bp: 1400, q: 0.80 },  // 41 米 国际台，稍弱
    { ng: 0.360, vol: 0.16, bp: 1500, q: 0.95 },  // 31 米 RNZI，未锁定：被噪声压住
    { ng: 0.300, vol: 0.30, bp: 1000, q: 0.70 },  // 25 米 法语台，时断时续
    { ng: 0.440, vol: 0.09, bp: 2200, q: 1.40 }   // 19 米 干扰，捞不出来
  ];
  var BAUD_LOCK = { ng: 0.060, vol: 0.74, bp: 1500, q: 0.90 }; // 31 米锁定后：噪声退、语音顶上来
  function audioStopAll() {
    audio.clips.forEach(function (a) { if (a) { a.pause(); a.volume = 0; } });
    audio.cur = -1;
  }
  function fadeTo(a, target, ms) {
    var step = (target - a.volume) / (ms / 16);
    var t = setInterval(function () {
      var v = a.volume + step;
      if ((step > 0 && v >= target) || (step < 0 && v <= target)) { v = target; clearInterval(t); }
      a.volume = Math.max(0, Math.min(1, v));
    }, 16);
  }
  function audioSet(x, locked) {
    if (!audio.ctx) return;
    if (audio.previewing) return;
    var on = audio.on;
    var bi = bandIndex(x);
    var cfg = (locked && bi === 2) ? BAUD_LOCK : BAUD[bi];
    audio.ng.gain.setTargetAtTime(on ? cfg.ng : cfg.ng + 0.06, audio.ctx.currentTime, 0.15);
    audio.bp.frequency.setTargetAtTime(cfg.bp, audio.ctx.currentTime, 0.15);
    audio.bp.Q.setTargetAtTime(cfg.q, audio.ctx.currentTime, 0.15);
    audio.wg.gain.setTargetAtTime(on ? 0.05 : 0.14, audio.ctx.currentTime, 0.3);
    audio.tg.gain.setTargetAtTime(locked && on ? 0.045 : 0, audio.ctx.currentTime, 0.25);
    if (!on) { audioStopAll(); return; }
    if (audio.cur !== bi) {
      if (audio.cur >= 0 && audio.clips[audio.cur]) fadeTo(audio.clips[audio.cur], 0, 140);
      var a = clipAt(bi);
      try { a.currentTime = 0; a.volume = 0; a.play().catch(function () { }); } catch (err) { }
      fadeTo(a, cfg.vol, 260);
      audio.cur = bi;
    } else if (audio.clips[bi]) {
      fadeTo(audio.clips[bi], cfg.vol, 220);
    }
  }
  /* 回听一次 49 米：让「干净的国际台」和「噪声里的警报」直接对比，不靠记忆 */
  function previewWorld() {
    if (!audio.ctx || !audio.on) return;
    var a = clipAt(0);
    audio.previewing = true;
    audio.ng.gain.setTargetAtTime(0.05, audio.ctx.currentTime, 0.18);
    audio.bp.frequency.setTargetAtTime(1250, audio.ctx.currentTime, 0.18);
    audio.bp.Q.setTargetAtTime(0.7, audio.ctx.currentTime, 0.18);
    audio.clips.forEach(function (c) { if (c && c !== a) fadeTo(c, 0, 160); });
    if (audio.cur === 0) fadeTo(a, 0, 160);
    try { if (a.paused) { a.currentTime = 0; } a.play().catch(function () { }); } catch (err) { }
    fadeTo(a, 0.62, 240);
    audio.cur = -1;
    clearTimeout(audio.pvTimer);
    audio.pvTimer = setTimeout(function () {
      audio.previewing = false;
      fadeTo(a, 0, 320);
      audio.cur = -1;
      audioSet(x, locked);
    }, 5000);
  }

  /* ============================================================
     7. tuning (interaction 1)
     ============================================================ */
  var scale = $('#scale');
  if (scale) {
    var grid = $('#scaleGrid'), needle = $('#needle');
    var pads = [['49 米','6.0'],['41 米','7.1'],['31 米','9.8'],['25 米','11.8'],['19 米','15.4']];
    var bandAt = [0.0, 0.18, 0.36, 0.55, 0.73, 0.9];
    for (var k = 0; k < 60; k++) {
      var tk = document.createElement('i');
      tk.className = 'tick' + (k % 5 === 0 ? ' big' : '');
      tk.style.left = (k / 59 * 100) + '%';
      grid.appendChild(tk);
    }
    for (var b = 1; b < bandAt.length; b++) {
      var bd = document.createElement('div');
      bd.className = 'band'; bd.style.left = (bandAt[b] * 100) + '%';
      grid.appendChild(bd);
    }
    for (var p = 0; p < pads.length; p++) {
      var lb = document.createElement('span');
      lb.className = 'bandname';
      lb.style.left = ((bandAt[p] + 0.005) * 100) + '%';
      lb.innerHTML = pads[p][0] + '<i>' + pads[p][1] + '</i>';
      scale.appendChild(lb);
    }

    var x = 0.12, locked = false, lockTimer = null, dragging = false;
    var target = 0.44, tol = 0.028;
    var MHZ = [[0.09, 6.0], [0.27, 7.1], [0.455, 9.8], [0.64, 11.8], [0.815, 15.4]];
    function mhzAt(v) {
      if (v <= MHZ[0][0]) return MHZ[0][1];
      if (v >= MHZ[4][0]) return MHZ[4][1];
      for (var i = 0; i < 4; i++) {
        var a = MHZ[i], b2 = MHZ[i + 1];
        if (v >= a[0] && v <= b2[0]) { var t = (v - a[0]) / (b2[0] - a[0]); return a[1] + t * (b2[1] - a[1]); }
      }
      return 15.4;
    }
    var sbar = $('#sbar'), sread = $('#sread'), logline = $('#logline'),
        state = $('#consoleState'), glow = $('#rigGlow'), freq = $('#freqRead');

    function render() {
      needle.style.left = (x * 100) + '%';
      var d = Math.abs(x - target);
      var s = Math.max(1, Math.round(9 - d * 14));
      if (locked) s = 9;
      sread.textContent = locked ? 'S 9+10' : 'S ' + s;
      sbar.style.width = Math.min(100, Math.max(4, (locked ? 100 : (9 - s) / 9 * 100))) + '%';
      var mhz = mhzAt(x).toFixed(2);
      freq.textContent = locked ? '9.80 MHz · RNZI' : mhz + ' MHz';
      if (bandName) { var bi = bandIndex(x); bandName.textContent = '短波 · ' + pads[bi][0]; }
      var bmap = $('#bandmap');
      if (bmap) {
        var cells = bmap.children, cbi = bandIndex(x);
        for (var ci = 0; ci < cells.length; ci++) {
          if (ci === cbi) cells[ci].classList.add('on'); else cells[ci].classList.remove('on');
        }
      }
      scale.setAttribute('aria-valuenow', Math.round(x * 100));
      audioSet(x, locked);
    }
    function setLock(v) {
      locked = v;
      glow.classList.toggle('on', v);
      state.textContent = v ? 'CARRIER · LOCKED' : 'NO CARRIER';
      sbar.style.width = v ? '100%' : sbar.style.width;
      if (v) {
        logline.classList.add('on');
        logline.innerHTML = '<span class="ts">21:10</span>短波 · RNZI · 收到气旋警报。发出者是斐济气象局与新西兰 MetService。';
        $$('#villages .v').forEach(function (v, i) { setTimeout(function () { v.classList.add('on'); }, 500 + i * 420); });
      } else {
        logline.classList.remove('on');
        logline.textContent = '旋钮在噪声里。这个村子里没有别的东西能收到那条消息。';
        $$('#villages .v').forEach(function (v) { v.classList.remove('on'); });
      }
      render();
    }
    function move(nx, fromUser) {
      x = Math.min(1, Math.max(0, nx));
      render();
      if (fromUser && locked) setLock(false);
      if (x > target - tol && x < target + tol) {
        if (!locked) {
          clearTimeout(lockTimer);
          lockTimer = setTimeout(function () { setLock(true); }, 700);
        }
      } else {
        clearTimeout(lockTimer);
        if (locked) setLock(false);
      }
    }
    function pos(e) {
      var r = scale.getBoundingClientRect();
      return (e.clientX - r.left) / r.width;
    }
    scale.addEventListener('pointerdown', function (e) {
      dragging = true; scale.setPointerCapture(e.pointerId); move(pos(e), true); e.preventDefault();
    });
    scale.addEventListener('pointermove', function (e) { if (dragging) move(pos(e), true); });
    scale.addEventListener('pointerup', function (e) { dragging = false; try { scale.releasePointerCapture(e.pointerId); } catch (err) {} });
    scale.addEventListener('pointercancel', function () { dragging = false; });
    scale.addEventListener('wheel', function (e) { e.preventDefault(); move(x + (e.deltaY > 0 ? 0.02 : -0.02), true); }, { passive: false });
    scale.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { move(x + 0.015, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { move(x - 0.015, true); e.preventDefault(); }
      if (e.key === 'Home') { move(0, true); e.preventDefault(); }
      if (e.key === 'End') { move(1, true); e.preventDefault(); }
    });

    $('#btnAuto').addEventListener('click', function () {
      var t0 = performance.now(), start = x;
      function step(now) {
        var p = Math.min(1, (now - t0) / 1200);
        var e = 1 - Math.pow(1 - p, 3);
        x = start + (target - start) * e;
        needle.style.left = (x * 100) + '%';
        render();
        if (p < 1) requestAnimationFrame(step); else setLock(true);
      }
      requestAnimationFrame(step);
    });
    $('#btnSound').addEventListener('click', function () {
      var btn = this, ab = $('#btnAB');
      if (!audio.on) {
        if (!audioInit()) { btn.textContent = '无音频'; return; }
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        audio.on = true; audio.master.gain.setTargetAtTime(0.13, audio.ctx.currentTime, 0.3);
        btn.classList.add('on'); btn.textContent = '关声音';
        if (ab) ab.hidden = false;
        audioSet(x, locked);
      } else {
        audio.on = false; audio.previewing = false; clearTimeout(audio.pvTimer);
        audioStopAll(); audio.master.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.3);
        btn.classList.remove('on'); btn.textContent = '开声音';
        if (ab) ab.hidden = true;
      }
    });
    var abBtn = $('#btnAB');
    if (abBtn) abBtn.addEventListener('click', function () { previewWorld(); });
    render();
  }

  /* ============================================================
     8. oscilloscope
     ============================================================ */
  (function scope() {
    var cv = $('#scope'); if (!cv) return;
    var ctx = cv.getContext('2d');
    var phase = 0, t = 0, vis = true;
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    window.addEventListener('resize', size);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(cv);
    }
    function frame() {
      if (!vis) { requestAnimationFrame(frame); return; }
      var w = cv.clientWidth, h = cv.clientHeight;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(236,232,220,.10)'; ctx.lineWidth = 1;
      for (var gx = 0; gx < w; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      var locked = scale && $('#consoleState') && $('#consoleState').textContent.indexOf('LOCKED') > -1;
      var amp = locked ? h * 0.13 : h * 0.34;
      phase += locked ? 0.035 : 0.22; t += 0.01;
      ctx.strokeStyle = locked ? 'rgba(190,143,69,.92)' : 'rgba(190,143,69,.62)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (var px = 0; px <= w; px += 1) {
        var v;
        if (locked) {
          v = Math.sin((px / w) * Math.PI * 7 + phase) * 0.9 + Math.sin((px / w) * Math.PI * 2 + phase * 0.4) * 0.35;
        } else {
          v = (Math.random() * 2 - 1) * 0.7 + Math.sin((px / w) * Math.PI * 4 + phase) * 0.3;
        }
        var y = h / 2 + v * amp * 0.5;
        if (px === 0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
      }
      ctx.stroke();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();

  /* ============================================================
     9. relay (interaction 2)
     ============================================================ */
  (function relay() {
    var box = $('#relay'); if (!box) return;
    var nodes = $$('#nodes li'), clock = $('#clock'), msg = $('#relayMsg'),
        ch4 = $('#choices4'), ch5 = $('#choices5'), verdict = $('#relayVerdict'),
        reset = $('#relayReset');
    var TOTAL = 360, spent = 0, step = 0, finished = false;
    var cost = [10, 25, 20, 0, 0, 25];

    function mmss(m) {
      var neg = m < 0; m = Math.abs(m);
      var h = Math.floor(m / 60), mm = m % 60;
      return (neg ? '-' : '') + (h < 10 ? '0' + h : h) + ':' + (mm < 10 ? '0' + mm : mm);
    }
    function paint() {
      var rem = TOTAL - spent;
      clock.textContent = mmss(rem);
      clock.classList.toggle('late', rem < 0);
      nodes.forEach(function (n, i) {
        n.classList.remove('cur');
        if (i === step && !finished) n.classList.add('cur');
      });
      ch4.classList.toggle('show', !finished && step === 3);
      ch5.classList.toggle('show', !finished && step === 4);
    }
    function show(key) {
      $$('.m', msg).forEach(function (m) { m.classList.toggle('show', m.dataset.m === key); });
    }
    function status(i, text, bad) {
      var s = $('.st', nodes[i]);
      s.textContent = text;
      s.classList.toggle('bad', !!bad);
      s.classList.toggle('on', !bad && text !== '');
    }
    function advance(i, add) {
      spent += add || 0;
      nodes[i].classList.add('done');
      step = i + 1;
      paint();
    }
    function finish() {
      finished = true;
      nodes[5].classList.add('done');
      step = 6;
      paint();
      ch4.classList.remove('show'); ch5.classList.remove('show');
      var rem = TOTAL - spent;
      verdict.classList.add('show');
      verdict.innerHTML = '<b>' + (rem > 0 ? '它赶在风前面' : '它来晚了') + '</b>' +
        (rem > 0
          ? '预警在登陆前 ' + Math.floor(rem / 60) + ' 小时 ' + (rem % 60) + ' 分钟到了村子。用了 ' + Math.floor(spent / 60) + ' 小时 ' + (spent % 60) + ' 分钟，六环全部走完。'
          : '预警比登陆晚了 ' + Math.floor(-rem / 60) + ' 小时 ' + (-rem % 60) + ' 分钟。风已经先到，这条消息变成了灾后通报。');
    }
    nodes.forEach(function (n, i) {
      $('.go', n).addEventListener('click', function () {
        if (finished || i !== step) return;
        if (i === 3) { show('ch4'); $('.st', nodes[3]).textContent = '选择通道'; return; }
        if (i === 4) { show('ch5'); $('.st', nodes[4]).textContent = '选择说法'; return; }
        if (i === 5) { finish(); return; }
        advance(i, cost[i]);
        status(i, i === 0 ? '看见它了 · +10 分' : i === 1 ? '警报发出 · +25 分' : '送出维拉港 · +20 分');
        show(i === 0 ? 'start' : i === 1 ? 'start' : 'start');
      });
    });
    $$('.choice', ch4).forEach(function (b) {
      b.addEventListener('click', function () {
        if (finished) return;
        var k = b.dataset.k;
        if (k === 'sms') {
          spent += 90; nodes[3].classList.add('fail');
          status(3, '停在维拉港 · +90 分', true); show('sms'); paint();
          setTimeout(function () { nodes[3].classList.remove('fail'); }, 900);
          return;
        }
        var add = k === 'sw' ? 25 : k === 'vhf' ? 40 : 180;
        var txt = k === 'sw' ? '短波 · 通 · +25 分' : k === 'vhf' ? 'VHF · 通 · +40 分' : '人走 · 通 · +180 分';
        nodes[3].classList.remove('fail');
        advance(3, add); status(3, txt); show(k);
      });
    });
    $$('.choice', ch5).forEach(function (b) {
      b.addEventListener('click', function () {
        if (finished) return;
        if (b.dataset.k === 'tech') {
          spent += 30; nodes[4].classList.add('fail');
          status(4, '听不懂 · +30 分', true); show('tech'); paint();
          setTimeout(function () { nodes[4].classList.remove('fail'); }, 900);
          return;
        }
        advance(4, 15); status(4, '听懂了 · +15 分'); show('village');
      });
    });
    reset.addEventListener('click', function () {
      spent = 0; step = 0; finished = false;
      nodes.forEach(function (n) { n.classList.remove('done', 'cur', 'fail'); $('.st', n).textContent = ''; });
      verdict.classList.remove('show'); verdict.innerHTML = '';
      $$('.m', msg).forEach(function (m) { m.classList.remove('show'); });
      show('start'); paint();
    });
    show('start'); paint();
  })();

  /* ============================================================
     10. SMS (interaction 3)
     ============================================================ */
  (function sms() {
    var ta = $('#smsText'); if (!ta) return;
    var cells = $('#cells'), cc = $('#cc'), receipt = $('#receipt'), send = $('#smsSend'), path = $('#path');
    for (var i = 0; i < 160; i++) cells.appendChild(document.createElement('i'));
    var all = $$('i', cells);
    function paint() {
      var v = ta.value;
      cc.textContent = v.length;
      cc.parentElement.classList.toggle('full', v.length >= 160);
      all.forEach(function (c, i) {
        var ch = v[i];
        c.className = ch ? (ch === ' ' ? 'f sp' : 'f') : '';
        c.textContent = ch && ch !== ' ' ? ch : '';
      });
    }
    ta.addEventListener('input', paint);
    $$('.chip').forEach(function (b) {
      b.addEventListener('click', function () {
        var w = b.dataset.w;
        if ((ta.value + w).length > 160) return;
        ta.value += w; paint(); ta.focus();
      });
    });
    send.addEventListener('click', function () {
      if (ta.value.trim().length < 6) {
        send.textContent = '再多写几个字';
        setTimeout(function () { send.textContent = '送出去'; }, 1400);
        return;
      }
      receipt.classList.add('on');
      receipt.textContent = '已送出 · ' + ta.value.length + ' / 160 格 · 6 名通讯员改写';
      $$('.p', path).forEach(function (p, i) { setTimeout(function () { p.classList.add('on'); }, 300 + i * 420); });
    });
    paint();
  })();

  /* ============================================================
     11. china in the chain (interaction 4)
     ============================================================ */
  (function china() {
    var wrap = $('#stages'), st = $('#chinaState');
    var idx = $('#lbIdx'), nm = $('#lbName'), en = $('#lbEn'), stat = $('#lbStat'), txt = $('#lbTxt'), ph = $('#lbPhoto');
    if (!wrap || !st) return;
    var L = [
      { n: '监测', s: '中国在这里', c: 'yes',
        t: '2018 年在卢甘维尔建起第一座水位站；2025 年 7 月 21 日二期海洋联合观测站启用，十项参数、二十四小时有人盯着。风云卫星的接收站建到了斐济和马绍尔群岛。风暴一生成，这边先看见。' },
      { n: '发布', s: '本国气象局', c: 'off',
        t: '预警由瓦努阿图气象与地质灾害局、国家灾害管理办公室签发。中国送来的观测数据是签发的依据之一，签字的那支笔在瓦努阿图政府手里。' },
      { n: '传输', s: '最细的一处', c: 'off',
        t: '外岛没有基站，澳大利亚的短波台 2017 年已经关掉。数据从首都往外岛走，走到一半就断了。这一段是整条链上最细的地方，也是各国一起在补的地方。' },
      { n: '抵达', s: '伙伴在接', c: 'off',
        t: '社区这一段由红十字会、ActionAid 和妇女网络接着：一百名应急志愿者、十六个社区灾害委员会、托雷斯群岛的 VHF。' },
      { n: '理解', s: '六名通讯员', c: 'off',
        t: '一百六十个字符要翻成本地语言，念给不识字的人听。做这件事的是六名受过训练的通讯员，分布在五个岛。' },
      { n: '行动', s: '中国在这里', c: 'yes',
        t: '2024 年地震后十万美元现汇；2025 年 1 月 2 日三十五吨物资抵维拉港；帕姆过后，一百八十余吨物资在同一个码头卸下。',
        ph: { src: 'assets/s01/cn-aid-2015.jpg', cap: '2015 年 帕姆过后，中国援瓦紧急救灾物资在维拉港交付——大米、面条、帐篷、发电机，共 180 余吨。来源：中国外交部网站' } }
    ];
    var cur = -1;
    wrap.querySelectorAll('.stage').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.dataset.i;
        if (cur === i) return;
        cur = i;
        wrap.querySelectorAll('.stage').forEach(function (x) { x.classList.toggle('on', x === b); });
        idx.textContent = ('0' + (i + 1)).slice(-2);
        nm.textContent = L[i].n; if (en) en.textContent = '';
        stat.textContent = L[i].s;
        stat.className = 'lbst ' + L[i].c;
        txt.textContent = L[i].t;
        if (ph) {
          if (L[i].ph) {
            ph.hidden = false;
            ph.querySelector('img').src = L[i].ph.src;
            ph.querySelector('img').alt = L[i].ph.cap;
            ph.querySelector('figcaption').textContent = L[i].ph.cap;
          } else { ph.hidden = true; }
        }
        st.textContent = '第 ' + (i + 1) + ' 环 · ' + L[i].n;
      });
    });
  })();

  /* ============================================================
     12. loupe on the Pam print
     ============================================================ */
  (function loupe() {
    var box = $('#loupeBox'), l = $('#loupe'); if (!box || !l) return;
    var img = $('img', box).getAttribute('src');
    l.style.backgroundImage = 'url("' + img + '")';
    var active = false;
    function place(e) {
      var r = box.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      var w = r.width, h = r.height, s = 2, d = 124;
      l.style.backgroundSize = (w * s) + 'px ' + (h * s) + 'px';
      l.style.left = x + 'px'; l.style.top = y + 'px';
      l.style.backgroundPosition = (-(x * s - d / 2)) + 'px ' + (-(y * s - d / 2)) + 'px';
      l.style.opacity = 1;
    }
    box.addEventListener('pointerdown', function (e) { active = true; place(e); });
    box.addEventListener('pointermove', function (e) { if (active || e.pointerType === 'mouse') { active = true; place(e); } });
    box.addEventListener('pointerleave', function () { active = false; l.style.opacity = 0; });
    box.addEventListener('pointerup', function () { if (matchMedia('(pointer:coarse)').matches) { active = false; l.style.opacity = 0; } });
  })();

  /* ============================================================
     13. build + boot
     ============================================================ */
  isobars($('#isoHero'), { cx: 760, cy: 300, rx: 640, ry: 420, rings: 9, seed: 11, color: '#E8E3D4', w: 0.7, op: 0.30, rot: -0.5, eye: 46 });
  isobars($('#isoDark'), { cx: 1020, cy: 420, rx: 760, ry: 520, rings: 8, seed: 23, color: '#E8E3D4', w: 0.7, op: 0.10, rot: -0.3, eye: 60 });

  var dots = buildChart();
  buildClosingDots();
  buildChain();

  var chartbox = $('.chartbox');
  function lightDots() {
    if (!dots.length) return;
    dots.forEach(function (d, i) { setTimeout(function () { d.classList.add('in'); }, i * 14); });
  }
  if (chartbox && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (e, o) {
      if (e[0].isIntersecting) { lightDots(); o.disconnect(); }
    }, { threshold: 0.25 }).observe(chartbox);
  } else { lightDots(); }

  meterTick();
  parallax();
  window.addEventListener('load', function () { meterTick(); parallax(); });
})();







