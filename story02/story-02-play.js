/* ============================================================================
   《一块稻田背后》· 两个交互的脚本
   一、脚踩脱粒机：踩 -> 谷粒飞出来 -> 数字涨到 8.00 吨/公顷 -> 余粮换来的三样东西
   二、一百袋，和三袋半：把滑杆从 2025 拖到 2026，100 个袋子一个个消失，只剩三袋半
   ========================================================================== */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==========================================================================
     一、脚踩脱粒机
     ========================================================================== */
  (function thresher() {
    var root = document.getElementById('pnThr');
    if (!root) return;
    var stage = root.querySelector('.pn-thr-stage');
    var cv = root.querySelector('.pn-thr-cv');
    var pedal = root.querySelector('.pn-thr-pedal');
    var drum = root.querySelector('.pn-thr-drum');
    var numEl = document.getElementById('pnThrNum');
    var barEl = document.getElementById('pnThrBar');
    var capEl = document.getElementById('pnThrCap');
    if (!stage || !cv || !pedal) return;

    var STEPS = 12;          /* 踩 12 脚，满 */
    var done = 0;
    var ctx = cv.getContext('2d');
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var parts = [], raf = 0, last = 0;

    function size() {
      var r = stage.getBoundingClientRect();
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    window.addEventListener('resize', size, { passive: true });

    function origin() {
      var sr = stage.getBoundingClientRect();
      var dr = drum.getBoundingClientRect();
      return {
        x: dr.left - sr.left + dr.width * 0.5,
        y: dr.top - sr.top + dr.height * 0.5
      };
    }

    function spawn(n, big) {
      var o = origin();
      for (var i = 0; i < n; i++) {
        var a = Math.PI * (0.15 + Math.random() * 0.55);  /* 向右下方散开 */
        var v = (big ? 2.2 : 1.4) + Math.random() * 2.6;
        parts.push({
          x: o.x + (Math.random() - .5) * 10,
          y: o.y + (Math.random() - .5) * 10,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 1.2,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - .5) * .22,
          r: 2.2 + Math.random() * 1.8,
          life: 1
        });
      }
      if (parts.length > 420) parts.splice(0, parts.length - 420);
      if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
    }

    var GRAIN = ['#D9BC6E', '#C9A24B', '#B0862F', '#E6CF8E'];

    function loop(now) {
      raf = 0;
      var dt = Math.min(3, last ? (now - last) / 16.67 : 1);
      last = now;
      ctx.clearRect(0, 0, W, H);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.vy += 0.24 * dt;
        p.vx *= 0.995;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life -= 0.011 * dt;
        if (p.life <= 0 || p.y > H + 20) { parts.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
        ctx.fillStyle = GRAIN[(i + Math.round(p.r * 10)) % GRAIN.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.9, p.r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (parts.length) raf = requestAnimationFrame(loop);
    }

    function paint() {
      var t = done / STEPS * 8;
      numEl.textContent = t.toFixed(2);
      barEl.style.width = (done / STEPS * 100) + '%';
      if (done < STEPS) {
        capEl.textContent = '踩一下，谷粒落一把 —— 这是法利测产的那台机器。';
      } else {
        capEl.textContent = '测产一公顷 8 吨，是当地品种的三倍。';
      }
    }

    function step() {
      if (done >= STEPS) return;
      done++;
      pedal.classList.add('down');
      stage.classList.add('kick');
      drum.classList.add('spin');
      setTimeout(function () { pedal.classList.remove('down'); }, 110);
      setTimeout(function () { stage.classList.remove('kick'); }, 130);
      setTimeout(function () { drum.classList.remove('spin'); }, 240);
      if (!reduce) spawn(9 + Math.round(Math.random() * 5));
      paint();
      if (done >= STEPS) {
        root.classList.add('done');
        if (!reduce) setTimeout(function () { spawn(34, true); }, 120);
      }
    }

    /* 按住踏板：每 140ms 踩一下 */
    var holdTimer = 0;
    function pressStart(e) {
      if (e) e.preventDefault();
      if (holdTimer) return;
      step();
      holdTimer = setInterval(step, 150);
      if (holdTimer && holdTimer.unref) holdTimer.unref();
    }
    function pressEnd() {
      if (!holdTimer) return;
      clearInterval(holdTimer); holdTimer = 0;
    }
    pedal.addEventListener('pointerdown', pressStart);
    window.addEventListener('pointerup', pressEnd, { passive: true });
    window.addEventListener('pointercancel', pressEnd, { passive: true });
    pedal.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); step(); }
    });

    paint();
  })();

  /* ==========================================================================
     二、一百袋，和三袋半
     ========================================================================== */
  (function bags() {
    var root = document.getElementById('pnBags');
    if (!root) return;
    var grid = document.getElementById('pnBagGrid');
    var range = document.getElementById('pnBagRange');
    var numEl = document.getElementById('pnBagNum');
    var yearEl = document.getElementById('pnBagYear');
    if (!grid || !range) return;

    var N = 100, END = 3.5;
    var els = [];
    for (var i = 0; i < N; i++) {
      var b = document.createElement('i');
      b.className = 'pn-bag';
      /* 一点点手工感：每袋稍微歪一点 */
      b.style.setProperty('--rot', (((i * 37) % 7) - 3) * 0.6 + 'deg');
      grid.appendChild(b);
      els.push(b);
    }

    function fmt(v) {
      if (v >= 9.95) return String(Math.round(v));
      return v.toFixed(1);
    }

    function update() {
      var v = +range.value;
      var remain = N - (N - END) * v / 100;
      var whole = Math.floor(remain + 1e-6);
      var frac = remain - whole;
      /* 剩下的袋子留在最后——也就是右下角，离滑杆最近的地方 */
      var firstKeep = N - whole - (frac > 0.05 ? 1 : 0);
      for (var i = 0; i < N; i++) {
        var el = els[i];
        var gone = i < firstKeep;
        el.classList.toggle('gone', gone);
        el.classList.toggle('half', frac > 0.05 && i === firstKeep);
      }
      numEl.textContent = fmt(remain);
      if (v <= 0) yearEl.textContent = '2025 年';
      else if (v >= 100) yearEl.textContent = '2026 年 · 歉收';
      else yearEl.textContent = '2025 → 2026';
      root.classList.toggle('done', v >= 100);
      range.setAttribute('aria-valuetext', fmt(remain) + ' 袋');
    }

    range.addEventListener('input', update);
    update();
  })();
})();
