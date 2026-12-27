/* ============================================================
   《矿石与远方》· 交互
   深度轴 / 下潜 / 引线标注 / 剖面 / 流向 / 价值尺 / 时间轴
   ============================================================ */
(function () {
  'use strict';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  /* ---------------- 图片兜底 ---------------- */
  $$('img').forEach(function (img) {
    img.addEventListener('error', function () {
      var box = img.closest('.fig-img') || img.parentElement;
      if (box) { box.classList.add('noimg'); box.setAttribute('data-alt', img.alt || '图片缺失'); }
      img.style.display = 'none';
    });
  });

  /* ---------------- 深度轴 ---------------- */
  var shaft = $('#shaft'), shRungs = $('#shRungs'), shNums = $('#shNums');
  var shLamp = $('#shLamp'), shRead = $('#shRead'), shLegal = $('#shLegal');
  var MAXD = 80;

  for (var m = 0; m <= MAXD; m += 2) {
    var r = document.createElement('i');
    r.style.top = (m / MAXD * 100) + '%';
    if (m % 10 === 0) r.style.opacity = '.34';
    shRungs.appendChild(r);
  }
  for (var n = 0; n <= MAXD; n += 10) {
    var s = document.createElement('span');
    s.style.top = (n / MAXD * 100) + '%';
    s.textContent = n === 0 ? '0' : '−' + n;
    shNums.appendChild(s);
  }

  var depthMarks = $$('[data-depth]');
  var hero = $('.hero'), turn = $('#turn');
  var shaftState = { on: false, dark: false, depth: 0 };

  function paintShaft(depth, on, dark) {
    if (!shaft) return;
    var top = clamp(depth / MAXD, 0, 1) * 100;
    shLamp.style.top = top + '%';
    if (shRead.parentNode) shRead.parentNode.style.top = clamp(top, 2, 98) + '%';
    shRead.textContent = Math.round(depth);
    if (shaftState.on !== on) { shaft.classList.toggle('on', on); shaftState.on = on; }
    if (shaftState.dark !== dark) { shaft.classList.toggle('on-dark', dark); shaftState.dark = dark; }
    shaftState.depth = depth;
  }

  /* ---------------- 下潜 ---------------- */
  var stage = $('#dstage'), dnum = $('#dnum'), dfill = $('#dfill'), dlamp = $('#dlamp');
  var dhint = $('#dhint'), dmsg = $('#dmsg'), dscale = $('.dscale');
  var dmark30 = dscale ? dscale.querySelector('u') : null;
  var dmark30t = dscale ? dscale.querySelector('em') : null;
  var dworld = $('#dworld'), dhands = $('#dhands'), handEls = $$('.dhand', stage || document);
  var wallLayers = $$('.dpanel', dworld);
  var rungSpacing = 100;
  var speed = 0, stopTimer = 0, arrivalTimer = 0;
  var dscaleNum = $('#dscaleNum'), dposition = $('#dposition'), lrungs = $('#lrungs'), dsticks = $('#dsticks');
  var descent = { d: 0, hold: false, paused: false, done: false, hit30: false, active: false };

  if (dsticks) {
    for (var tick = 0; tick <= 70; tick += 10) {
      var tickEl = document.createElement('span');
      tickEl.style.setProperty('--p', (tick / MAXD * 100) + '%');
      tickEl.setAttribute('data-v', tick);
      dsticks.appendChild(tickEl);
    }
  }

  function paintLadder() {
    var distance = descent.d / 6.4;
    var rungOffset = distance % 1;
    lrungs.style.setProperty('--rung-y', (-rungOffset * rungSpacing) + 'px');
    handEls.forEach(function (hand, index) {
      var offset = index * .5;
      var phase = (distance + offset) % 1;
      var swing = clamp((phase - .63) / .37, 0, 1);
      var ease = swing * swing * (3 - 2 * swing);
      // 握住时随同一根梯级上移，松开后向下一根梯级探手。
      var lift = (offset - phase + ease) * rungSpacing;
      hand.style.setProperty('--lift', lift + 'px');
      hand.style.setProperty('--sway', (Math.sin(swing * Math.PI) * (index ? 13 : -13)) + 'px');
      hand.style.setProperty('--reach', Math.min(1, Math.sin(swing * Math.PI) * 2.5));
    });
    var weightShift = Math.sin(distance * Math.PI * 2);
    stage.style.setProperty('--sway-view', (weightShift * 3) + 'px');
    stage.style.setProperty('--lamp-x', (50 + weightShift * 2) + '%');
  }

  function updateHandVisibility() {
    stage.style.setProperty('--hand-light', (.84 - descent.d / MAXD * .32).toFixed(3));
  }

  function setDepth(v) {
    descent.d = clamp(v, 0, MAXD);
    var progress = descent.d / MAXD;
    dnum.textContent = Math.round(descent.d);
    if (dscaleNum) dscaleNum.textContent = Math.round(descent.d);
    if (dposition) dposition.style.top = (progress * 100) + '%';
    dfill.style.height = (progress * 100) + '%';
    dlamp.style.setProperty('--r', (40 - progress * 17) + '%');
    dworld.style.setProperty('--wall-y', (-progress * 20) + '%');
    dworld.style.setProperty('--well-light', (.96 - progress * .28).toFixed(3));
    wallLayers[1].style.opacity = clamp((descent.d - 13) / 18, 0, 1);
    wallLayers[2].style.opacity = clamp((descent.d - 53) / 22, 0, 1);
    paintLadder();
    updateHandVisibility();
    descent.active = true;
    paintShaft(descent.d, false, true);
  }

  function showMsg(t, ms) {
    dmsg.textContent = t;
    dmsg.classList.add('on');
    clearTimeout(showMsg._t);
    if (ms) showMsg._t = setTimeout(function () { dmsg.classList.remove('on'); }, ms);
  }

  function finishDescent() {
    if (descent.done) return;
    clearTimeout(stopTimer);
    clearTimeout(arrivalTimer);
    descent.done = true;
    descent.hold = false;
    stage.classList.remove('is-holding', 'hands-on');
    stage.classList.add('done');
    dmsg.classList.remove('on');
    setDepth(MAXD);
    paintShaft(MAXD, false, true);
  }

  function resetDescent() {
    clearTimeout(stopTimer);
    clearTimeout(arrivalTimer);
    speed = 0;
    descent.d = 0;
    descent.hold = false;
    descent.paused = false;
    descent.done = false;
    descent.hit30 = false;
    descent.atBottom = false;
    descent.msg80 = false;
    stage.classList.remove('done', 'is-holding', 'started');
    dmsg.classList.remove('on');
    if (dmark30) dmark30.classList.remove('on');
    if (dmark30t) dmark30t.classList.remove('on');
    if (dhint) dhint.classList.remove('off');
    setDepth(0);
    dhint.querySelector('span').textContent = '按住下降';
    try { stage.focus({ preventScroll: true }); } catch (err) { stage.focus(); }
  }

  function startHold() {
    if (reduce) { finishDescent(); return; }
    if (descent.done) return;
    descent.hold = true;
    stage.classList.add('is-holding', 'started');
    updateHandVisibility();
    if (dhint) dhint.classList.add('off');
  }
  function endHold() {
    descent.hold = false;
    speed = 0;
    stage.classList.remove('is-holding');
    updateHandVisibility();
    /* 差一点松手也算到井底，避免卡在 79 米 */
    if ((descent.d >= MAXD - 0.5 || descent.atBottom) && !descent.done) finishDescent();
    else if (!descent.done) {
      dhint.querySelector('span').textContent = descent.d > 0 ? '已暂停 · 按住继续' : '按住下降';
      dhint.classList.remove('off');
    }
  }

  if (stage) {
    function sizeLadder() {
      rungSpacing = clamp(stage.clientHeight * .155, 72, 130);
      stage.style.setProperty('--step-size', rungSpacing + 'px');
      paintLadder();
    }
    sizeLadder();
    if ('ResizeObserver' in window) new ResizeObserver(sizeLadder).observe(stage);
    else addEventListener('resize', sizeLadder);
    /* 新井壁或手部缺失时保留可按下潜，不再回退到封面矿工照片 */
    $$('.dpanel', stage).forEach(function (panel, i) {
      var src = ['descent-a-mouth.jpg', 'descent-b-mid.jpg', 'descent-c-bottom.jpg'][i];
      var probe = new Image();
      probe.onerror = function () { panel.classList.add('missing'); };
      probe.src = 'assets/photos/' + src;
    });
    if (dhands) {
      $$('img', dhands).forEach(function (img) {
        var markHandsMissing = function () { dhands.classList.add('asset-error'); };
        img.addEventListener('error', markHandsMissing);
        if (img.complete && !img.naturalWidth) markHandsMissing();
      });
    }

    var holdTimer = 0, holdPointer = null, holdStart = null;
    function clearHoldTimer() {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
      holdPointer = null;
      holdStart = null;
    }
    function endPointerHold() {
      clearHoldTimer();
      endHold();
    }
    stage.addEventListener('pointerdown', function (e) {
      if (e.target.closest('a, button')) return;
      if (descent.done || descent.hold || holdTimer) return;
      holdPointer = e.pointerId;
      holdStart = { x: e.clientX, y: e.clientY };
      holdTimer = setTimeout(function () {
        holdTimer = 0;
        if (holdPointer !== e.pointerId) return;
        stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
        startHold();
      }, 180);
    });
    stage.addEventListener('pointermove', function (e) {
      if (!holdTimer || e.pointerId !== holdPointer || !holdStart) return;
      if (Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) > 8) clearHoldTimer();
    });
    window.addEventListener('pointerup', endPointerHold);
    window.addEventListener('pointercancel', endPointerHold);
    window.addEventListener('blur', endPointerHold);
    stage.addEventListener('keydown', function (e) {
      if (e.target !== stage) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); startHold(); }
      if (e.key === 'Escape') finishDescent();
    });
    stage.addEventListener('keyup', function (e) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') endHold();
    });
    var replay = $('#dreplay');
    if (replay) replay.addEventListener('click', function (e) { e.stopPropagation(); resetDescent(); });

    var last = 0;
    function loop(ts) {
      if (!last) last = ts;
      var dt = Math.min((ts - last) / 1000, 0.05);
      last = ts;

      if (descent.hold && !descent.paused && !descent.done) {
        speed = Math.min(8.8, speed + dt * 28);
        var footing = .91 + .15 * Math.cos(descent.d / 3.2 * Math.PI * 2);
        setDepth(descent.d + dt * speed * footing);
        if (descent.d >= 30 && !descent.hit30) {
          descent.hit30 = true;
          descent.paused = true;
          speed = 0;
          setDepth(30);
          if (dmark30) dmark30.classList.add('on');
          if (dmark30t) dmark30t.classList.add('on');
          showMsg('30米，是法律允许手工采矿的最深处。让还要继续往下。', 2400);
          stopTimer = setTimeout(function () { descent.paused = false; }, 2400);
        }
        if (descent.d >= MAXD) {
          descent.atBottom = true;
          setDepth(MAXD);
          if (!descent.msg80) {
            descent.msg80 = true;
            showMsg('80米。井底到了。');
            arrivalTimer = setTimeout(finishDescent, 1100);
          }
        }
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    /* 浮尘 */
    var cv = $('#ddust'), ctx = cv && cv.getContext('2d');
    var parts = [], vis = true;
    function sizeDust() {
      if (!cv) return;
      var r2 = stage.getBoundingClientRect();
      var dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = r2.width * dpr; cv.height = r2.height * dpr;
      cv.style.width = r2.width + 'px'; cv.style.height = r2.height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = [];
      for (var i = 0; i < 40; i++) {
        parts.push({
          x: Math.random() * r2.width, y: Math.random() * r2.height,
          r: 0.4 + Math.random() * 1.6, v: 6 + Math.random() * 16,
          a: 0.1 + Math.random() * 0.4, p: Math.random() * 6.28
        });
      }
    }
    if (cv) {
      sizeDust();
      addEventListener('resize', sizeDust);
      new IntersectionObserver(function (en) { vis = en[0].isIntersecting; }, { threshold: 0 }).observe(stage);
      var t0 = 0;
      (function dust(ts) {
        requestAnimationFrame(dust);
        if (!vis || reduce || !ctx) return;
        if (!t0) t0 = ts;
        var dt = Math.min((ts - t0) / 1000, 0.05); t0 = ts;
        var w = cv.clientWidth, h = cv.clientHeight;
        ctx.clearRect(0, 0, w, h);
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          p.y -= p.v * dt;
          p.p += dt * 1.2;
          p.x += Math.sin(p.p) * 6 * dt;
          if (p.y < -6) { p.y = h + 6; p.x = Math.random() * w; }
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, 6.283);
          ctx.fillStyle = 'rgba(232,197,138,' + p.a + ')';
          ctx.fill();
        }
      })(0);
    }
  }

  /* ---------------- 滚动：深度轴状态 ---------------- */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = scrollY, vh = innerHeight;
      var hb = hero ? hero.offsetTop + hero.offsetHeight : 0;
      var tb = turn ? turn.offsetTop : 1e9;

      if (y < hb - vh * 0.55 || y > tb - vh * 0.45) {
        if (shaftState.on) paintShaft(shaftState.depth, false, false);
        return;
      }
      var sb = stage ? stage.offsetTop + stage.offsetHeight : 0;
      if (descent.active && y > sb - vh * 0.35) descent.active = false;
      if (descent.active && y > (stage ? stage.offsetTop - vh * 0.5 : 0)) return; /* 下潜自己管 */

      var cur = null;
      depthMarks.forEach(function (sec) {
        var r = sec.getBoundingClientRect();
        if (r.top < vh * 0.55) cur = sec;
      });
      var depth = cur ? parseFloat(cur.getAttribute('data-depth') || '0') : 0;
      var dark = false;
      var inStage = false;
      if (stage) {
        var sr = stage.getBoundingClientRect();
        inStage = sr.top < vh * 0.5 && sr.bottom > vh * 0.5;
        dark = inStage;
      }
      paintShaft(depth, !inStage, dark);
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------------- 引线标注 ---------------- */
  var leaderFigs = $$('.fig[data-dot]');
  function drawLeaders() {
    leaderFigs.forEach(function (fig) {
      var img = $('img', fig), dot = $('.dot', fig), path = $('.lead path', fig);
      if (!img || !dot || !path) return;
      var w = img.clientWidth, h = img.clientHeight;
      if (!w || !h) return;
      var xy = (fig.getAttribute('data-dot') || '40,40').split(',');
      var x = parseFloat(xy[0]) / 100 * w;
      var y = parseFloat(xy[1]) / 100 * h;
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      path.setAttribute('pathLength', '1');
      path.setAttribute('d', 'M' + x + ' ' + y + 'V' + h);
      fig.style.setProperty('--cx', Math.min(x, Math.max(0, w - 300)) + 'px');
    });
  }
  var rt;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(drawLeaders, 160); });
  addEventListener('load', drawLeaders);
  drawLeaders();

  /* ---------------- 通用入场 ---------------- */
  var io = new IntersectionObserver(function (ens) {
    ens.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      io.unobserve(en.target);
    });
  }, { threshold: 0.12 });
  $$('.fig').forEach(function (f) { io.observe(f); });

  /* ---------------- 读数带：计数 + 提及条 ---------------- */
  var ro = $('.readout');
  if (ro) {
    var roOb = new IntersectionObserver(function (ens) {
      if (!ens[0].isIntersecting) return;
      roOb.disconnect();
      $$('[data-count]', ro).forEach(function (el) {
        var to = parseFloat(el.getAttribute('data-count')), t0 = 0;
        if (reduce) { el.textContent = to; return; }
        (function run(ts) {
          if (!t0) t0 = ts;
          var p = clamp((ts - t0) / 900, 0, 1);
          el.textContent = Math.round(to * easeOut(p));
          if (p < 1) requestAnimationFrame(run);
        })(0);
      });
    }, { threshold: 0.3 });
    roOb.observe(ro);
  }

  var mt = $('#mTicks');
  if (mt && window.G20DATA) {
    var issue = (G20DATA.summits ? G20DATA.issues || [] : []).find(function (x) { return x.no === 8; });
    if (!issue) {
      var arr = (G20DATA.issues || G20DATA.data || []);
      issue = arr.find ? arr.find(function (x) { return x && x.no === 8; }) : null;
    }
    if (issue && issue.counts) {
      var maxC = Math.max.apply(null, issue.counts) || 1;
      issue.counts.forEach(function (c) {
        var b = document.createElement('i');
        b.style.setProperty('--h', (12 + c / maxC * 44) + 'px');
        if (c > 0) b.classList.add('on');
        mt.appendChild(b);
      });
    }
  }

  /* ---------------- 剖面：底图状态与几何补丁 ---------------- */
  var turnSvg = $('.turn-overlay');
  var turnFigure = $('.turn-figure');
  var turnArt = $('#turnArt');
  if (turnArt && turnFigure) {
    var turnArtError = function () { turnFigure.classList.add('asset-error'); };
    var turnArtReady = function () { turnFigure.classList.remove('asset-error'); };
    turnArt.addEventListener('error', turnArtError);
    turnArt.addEventListener('load', turnArtReady);
    if (turnArt.complete) {
      if (turnArt.naturalWidth) turnArtReady();
      else turnArtError();
    }
  }
  /* ---------------- 剖面：描线播放与重播 ---------------- */
  var turnReplay = $('#turnReplay');
  function playTurn() {
    if (!turnFigure) return;
    // 描线：先断过渡并复位，再重新画一遍，避免出现“倒着擦掉”的画面
    turnFigure.classList.add('resetting');
    turnFigure.classList.remove('drawn');
    void turnFigure.offsetWidth;
    turnFigure.classList.remove('resetting');
    turnFigure.classList.add('drawn');
  }
  if (turnFigure) {
    var turnPlayOb = new IntersectionObserver(function (ens) {
      if (!ens[0].isIntersecting) return;
      turnPlayOb.disconnect();
      playTurn();
    }, { threshold: 0.22 });
    turnPlayOb.observe(turnFigure);
  }
  if (turnReplay && turnFigure) {
    turnReplay.hidden = reduce;
    turnReplay.addEventListener('click', playTurn);
  }

  if (turnSvg) {
    // 让剖面随视口轻微缩放，避免窄屏线太挤
    var turnResize = function () {
      var w = turnSvg.clientWidth;
      turnSvg.style.opacity = w < 520 ? '.9' : '1';
    };
    addEventListener('resize', turnResize);
    turnResize();
  }

  /* ---------------- 首屏照片视差（极轻） ---------------- */
  var heroImg = $('.hero-bg img');
  if (heroImg && !reduce) {
    var hp = 0;
    addEventListener('scroll', function () {
      if (scrollY > innerHeight * 1.2) return;
      requestAnimationFrame(function () {
        var p = clamp(scrollY / innerHeight, 0, 1);
        if (Math.abs(p - hp) < 0.002) return;
        hp = p;
        heroImg.style.transform = 'scale(1.04) translateY(' + (p * 26) + 'px)';
      });
    }, { passive: true });
  }
})();
