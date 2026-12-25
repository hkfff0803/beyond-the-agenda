/* ============================================================
   《守听》—— 在漂移的信号上保持对准
   玩法：指针要一直跟着会漂的信号峰；停稳 2 秒才算听清。
   音频：三段现有播报 + WebAudio 噪声，随清晰度实时混音。
   ============================================================ */
(function () {
  'use strict';
  var sec = document.getElementById('act1');
  if (!sec) return;
  var $ = function (s) { return sec.querySelector(s); };

  /* ---------------- 六段报文 ---------------- *
   * pos      信号峰初始位置 0-1
   * drift    漂移幅度（越大越难跟）
   * speed    漂移速度
   * decoy    干扰台（另一段音频），null 表示没有
   * lock     需要保持的秒数
   * file     音频文件
   * text     听清后的英文原句
   * cn       中文
   * slot     写进通报单第几格（-1 表示陷阱）
   */
  /* 精简：只留四段真报文，一段填一格；没有干扰台、没有陷阱、没有抄不抄的判断 */
  var SEGS = [
    { pos: .62, drift: .012, speed: .34, decoy: null, lock: 1.5, bat: 12,
      text: 'CATEGORY 5', cn: '五级气旋', slot: 0 },
    { pos: .38, drift: .022, speed: .5, decoy: null, lock: 1.7, bat: 13,
      text: 'LANDFALL BEFORE DAWN', cn: '天亮前登陆', slot: 1 },
    { pos: .70, drift: .03, speed: .42, decoy: null, lock: 1.8, bat: 14,
      text: 'MOVING SOUTHWEST', cn: '向西南移动', slot: 2 },
    { pos: .30, drift: .018, speed: .72, decoy: null, lock: 2.0, bat: 15,
      text: 'MOVE TO HIGH GROUND', cn: '转移到高地', slot: 3 }
  ];

  var S = {
    i: 0, needle: .5, clarity: 0, hold: 0, got: 0, miss: 0, wrong: 0, lost: 0,
    bat: 100, running: false, locked: false, done: false, t0: 0
  };

  /* ---------------- 音频 ---------------- */
  var A = { ctx: null, master: null, noise: null, ng: null, el: null, el2: null };

  function audioInit() {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    A.ctx = new AC();
    A.master = A.ctx.createGain();
    A.master.gain.value = .9;
    A.master.connect(A.ctx.destination);

    /* 噪声：bandpass，模拟短波底噪 */
    var len = A.ctx.sampleRate * 2;
    var buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.noise = A.ctx.createBufferSource(); A.noise.buffer = buf; A.noise.loop = true;
    var bp = A.ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 1700; bp.Q.value = .7;
    A.ng = A.ctx.createGain(); A.ng.gain.value = 0;
    A.noise.connect(bp); bp.connect(A.ng); A.ng.connect(A.master);
    A.noise.start();
  }

  /* 声音元素：真信号 + 干扰台 */
  function setTrack(el, file) {
    if (!el) {
      el = new Audio();
      el.loop = true; el.preload = 'auto'; el.volume = 0;
      el.setAttribute('data-a1track', '1');
      el.style.display = 'none';
      sec.appendChild(el);
    }
    if (el.dataset.file !== file) {
      el.src = file; el.dataset.file = file;
      el.loop = true;
      el.load();
      var pr = el.play();
      if (pr && pr.catch) pr.catch(function () {});
    } else if (el.paused) {
      var pr2 = el.play();
      if (pr2 && pr2.catch) pr2.catch(function () {});
    }
    return el;
  }
  function stopTrack(el) { if (el) { el.pause(); el.currentTime = 0; } }

  function mix() {
    /* 清晰度 → 真信号音量 / 噪声量 / 音高 */
    var c = S.clarity;
    if (A.el) {
      A.el.volume = Math.min(1, .06 + c * .94);
      A.el.playbackRate = 1 + (1 - c) * .06;      /* 失谐时音高偏高 */
    }
    if (A.el2) A.el2.volume = Math.min(1, .04 + S.decoyClarity * .8);
    if (A.ng) {
      var v = .5 - c * .44;
      A.ng.gain.setTargetAtTime(Math.max(.05, v), A.ctx.currentTime, .08);
    }
  }

  /* ---------------- 波形绘制 ---------------- */
  var wave = $('#a1wave'), phase = 0, raf = 0;
  function drawWave() {
    if (!wave) return;
    var w = wave.clientWidth || 800, h = wave.clientHeight || 112;
    wave.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var mid = h / 2, c = S.clarity;
    var peakX = (S.sigPos || .5) * w;
    var decoyX = S.decoyPos != null ? S.decoyPos * w : null;

    /* 主信号：平滑包络（像频谱仪上的一个山包） */
    var top = [], bot = [];
    var step = 2;
    for (var x = 0; x <= w; x += step) {
      var t = x / w;
      var dx = (x - peakX) / (w * .05);
      var env = Math.exp(-dx * dx);
      /* 包络里的细纹：让它像"有内容的信号"而不是一个圆滑的钟形 */
      var ripple = 1 + Math.sin(t * 78 + phase * 3) * .10 + Math.sin(t * 31 - phase * 2) * .06;
      var amp = env * ripple;
      /* 底噪：清晰度越低越吵 */
      var nAmp = .035 + (1 - c) * .075;
      var n = (Math.sin(t * 233 + phase * 7) * .5 + Math.sin(t * 97 - phase * 3) * .5) * nAmp;
      var level = Math.min(1, amp + Math.abs(n));
      var y = mid - level * mid * .94;
      top.push((x === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1));
      bot.unshift('L' + x.toFixed(1) + ' ' + (mid + level * mid * .94).toFixed(1));
    }

    /* 干扰台（如果有）：画一个更淡的小峰 */
    var decoyPath = '';
    if (decoyX != null) {
      var dp = [];
      for (var x2 = 0; x2 <= w; x2 += 4) {
        var t2 = x2 / w;
        var dx2 = (x2 - decoyX) / (w * .045);
        var e2 = Math.exp(-dx2 * dx2);
        var lv = Math.min(1, e2 * (1 + Math.sin(t2 * 60 + phase * 2) * .1));
        dp.push((x2 === 0 ? 'M' : 'L') + x2.toFixed(1) + ' ' + (mid - lv * mid * .78).toFixed(1));
      }
      decoyPath = '<path d="' + dp.join(' ') + '" fill="none" stroke="rgba(126,170,180,.6)" ' +
        'stroke-width="1.1" stroke-linejoin="round" opacity=".7"/>';
    }

    var col = c > .8 ? '#FFF3D0' : (c > .32 ? '#F0C780' : 'rgba(237,231,214,.72)');
    var areaD = top.join(' ') + ' ' + bot.join(' ') + ' Z';

    wave.innerHTML =
      '<defs>' +
        '<linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#F0C780" stop-opacity="' + (.20 + c * .42) + '"/>' +
          '<stop offset=".5" stop-color="#F0C780" stop-opacity="' + (.08 + c * .26) + '"/>' +
          '<stop offset="1" stop-color="#F0C780" stop-opacity="' + (.20 + c * .42) + '"/>' +
        '</linearGradient>' +
        '<radialGradient id="gp" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0" stop-color="#FFF3D0" stop-opacity=".95"/>' +
          '<stop offset="1" stop-color="#FFF3D0" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      /* 峰顶光点：明确的瞄准点 */
      '<circle cx="' + peakX.toFixed(1) + '" cy="' + (mid - mid * .9).toFixed(1) + '" r="' +
        (3 + c * 3).toFixed(1) + '" fill="url(#gp)" opacity="' + (.5 + c * .5) + '"/>' +
      decoyPath +
      '<path d="' + areaD + '" fill="url(#ga)" stroke="none"/>' +
      '<path d="' + top.join(' ') + '" fill="none" stroke="' + col +
        '" stroke-width="1.4" stroke-linejoin="round" opacity="' + (.75 + c * .25) + '"/>' +
      '<line x1="0" y1="' + mid + '" x2="' + w + '" y2="' + mid +
        '" stroke="rgba(237,231,214,.12)" stroke-width="1"/>';

    phase += .014;
    raf = requestAnimationFrame(drawWave);
  }

  /* ---------------- 指针与信号 ---------------- */
  function sigPos(now) {
    var s = SEGS[S.i];
    if (!s) return .5;
    var t = (now - S.t0) / 1000;
    return s.pos + Math.sin(t * s.speed) * s.drift + Math.sin(t * s.speed * 2.7 + 1.3) * s.drift * .35;
  }
  function decoyPos(now) {
    var s = SEGS[S.i];
    if (!s || !s.decoy) return null;
    var t = (now - S.t0) / 1000;
    return s.decoy.pos + Math.sin(t * .27 + 2.1) * .018;
  }

  function gauss(dist, sigma) {
    return Math.exp(-(dist * dist) / (sigma * sigma));
  }

  function tick(now) {
    if (!S.running) return;
    var s = SEGS[S.i];
    if (!s) return;

    S.sigPos = sigPos(now);
    S.decoyClarity = 0;
    var dPos = decoyPos(now);
    S.decoyPos = dPos;

    /* 真信号清晰度 */
    var dc = Math.abs(S.needle - S.sigPos);
    var c = gauss(dc, .028);
    /* 干扰台清晰度 */
    if (dPos != null) S.decoyClarity = gauss(Math.abs(S.needle - dPos), .024);

    S.clarity = c;
    mix();

    /* 用真实时间累积，避免帧率被节流时失效 */
    var now2 = performance.now();
    var dt = Math.min(.6, (now2 - (S.last || now2)) / 1000);
    S.last = now2;

    if (c > .78) S.hold += dt;
    else S.hold = Math.max(0, S.hold - dt * 1.6);

    paint(c, s);
    checkLock(s);

    requestAnimationFrame(tick);
  }

  function paint(c, s) {
    var ptr = $('#a1ptr');
    if (ptr) ptr.style.left = (S.needle * 100) + '%';

    var bar = $('#a1cbar');
    if (bar) {
      var pct = Math.min(100, Math.round(c * 100));
      var holdPct = Math.min(100, Math.round(S.hold / s.lock * 100));
      bar.style.width = holdPct + '%';
      bar.className = holdPct >= 100 ? 'lock' : '';
      var cv = $('#a1cval');
      if (cv) cv.textContent = String(holdPct);
    }
    var fr = $('#a1freq');
    if (fr) {
      var mhz = (9.5 + S.needle * .9).toFixed(2);
      fr.textContent = mhz;
    }

    /* 听到的内容：以"当前对准的那个信号"为准（可能对上了干扰台） */
    var hd = $('#a1heard');
    var dc = S.decoyClarity || 0;
    var onDecoy = s.decoy && dc > c;
    /* 已经听清并锁定：这一句钉在屏幕上，等玩家决定抄或不抄 */
    if (hd && !S.locked) {
      if (onDecoy && dc > .9) {
        hd.innerHTML = s.decoy.text + '<span class="cn">不是这条</span>';
        hd.classList.add('on');
        hd.style.color = '#9FC3C9';
      } else if (!onDecoy && c > .9) {
        hd.innerHTML = s.text + '<span class="cn">' + s.cn + '</span>';
        hd.classList.add('on');
        hd.style.color = '';
      } else if (onDecoy) {
        var keep2 = Math.floor(s.decoy.text.length * (dc - .5) * 2);
        hd.innerHTML = s.decoy.text.split('').map(function (ch, i) {
          if (ch === ' ') return ' ';
          return i < keep2 ? ch : '·';
        }).join('');
        hd.classList.remove('on'); hd.style.color = '#9FC3C9';
      } else if (c > .55) {
        /* 部分字符：模拟"只听到几个字" */
        var keep = Math.floor(s.text.length * (c - .5) * 2);
        var masked = s.text.split('').map(function (ch, i) {
          if (ch === ' ') return ' ';
          return i < keep ? ch : '·';
        }).join('');
        hd.innerHTML = masked;
        hd.classList.remove('on');
      } else {
        hd.innerHTML = '—— 还没对上 ——';
        hd.classList.remove('on');
      }
    }
  }

  function checkLock(s) {
    if (S.locked) return;
    if (S.hold >= s.lock) {
      S.locked = true;
      var lr = $('#a1lockring');
      if (lr) { lr.classList.remove('on'); void lr.offsetWidth; lr.classList.add('on'); }
      blip(880, .12, .18); setTimeout(function () { blip(1320, .14, .14); }, 100);

      /* 听清了 → 直接写进通报单那一格 */
      var row = sec.querySelectorAll('.a1sheet .row')[s.slot];
      if (row) {
        row.classList.add('filled');
        row.querySelector('span').textContent = s.cn;
      }
      S.got++;
      var g = $('#a1gotnum'); if (g) g.textContent = String(S.got);

      var h = $('#a1hint');
      if (h) h.innerHTML = '写下 <b>' + s.cn + '</b>';
      setTimeout(nextSeg, 900);
    }
  }

  function nextSeg() {
    S.i++;
    S.locked = false;
    S.hold = 0;
    S.holdDecoy = 0;
    S.clarity = 0;
    S.t0 = performance.now();
    S.last = performance.now();
    if (S.i >= SEGS.length) { finish(); return; }
    var s = SEGS[S.i];
    /* 换音频 */
    if (A.ctx) {
      A.el = setTrack(A.el, s.file || 'assets/s01/audio-rnzi.wav');
      if (s.decoy) A.el2 = setTrack(A.el2, s.decoy.file);
      else { stopTrack(A.el2); A.el2 = null; }
    }
    var h = $('#a1hint');
    if (h) {
      if (s.decoy) h.innerHTML = '这一段有两个信号。听清它在说什么，再决定。';
      else if (s.drift > .03) h.innerHTML = '这一段漂得快，<b>手别停</b>。';
      else h.innerHTML = '把指针停在信号峰上，<b>停稳两秒</b>才听得清。';
    }
    var hd = $('#a1heard');
    if (hd) { hd.innerHTML = '—— 还没对上 ——'; hd.classList.remove('on'); }
  }

  function finish() {
    S.running = false;
    S.done = true;
    cancelAnimationFrame(raf);
    stopTrack(A.el); stopTrack(A.el2);
    if (A.ng) A.ng.gain.setTargetAtTime(0, A.ctx.currentTime, .3);

    var box = $('#a1done');
    var h = box.querySelector('h3'), p = box.querySelector('p');

    var complete = S.got >= 4;
    if (complete) {
      h.textContent = '终于，你在噪音中收集齐了四个重要的信息。';
      p.textContent = '强度、登陆时间、方向、该做什么 —— 够你去提醒村民了。';
    } else {
      h.textContent = '信息不全，没法给村里人指路。';
      p.textContent = (S.got === 0
        ? '纸上几乎是空的。'
        : '只抄下 ' + S.got + ' 句，还差 ' + (4 - S.got) + ' 句。')
        + ' 强度、登陆时间、方向、该做什么 —— 四格缺一格，这条预报就不完整，说出去反而害人。'
        + ' 重新守一夜，把它抄全。';
    }
    box.querySelector('.quote').textContent = complete
      ? '那一夜，邦吉尔村能收到的只有短波。酋长本·洛沃听完后，用双脚将这关乎性命的信息传递了出去'
      : '再听一遍。这一次，把四句抄全。';
    box.classList.add('on');
    /* 信息不全：只给“重新再来”，不让往下走 */
    var nx = document.getElementById('a1next'), ag = document.getElementById('a1again');
    if (nx) nx.style.display = complete ? '' : 'none';
    if (ag) {
      ag.className = complete ? 'a1btn' : 'a1btn solid';
    }
  }

  function blip(f, dur, vol) {
    if (!A.ctx) return;
    var o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.value = 0; o.connect(g); g.connect(A.master);
    var t = A.ctx.currentTime;
    g.gain.linearRampToValueAtTime(vol, t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.start(t); o.stop(t + dur + .03);
  }

  /* ---------------- 指针控制 ---------------- */
  var band = $('#a1band'), dragging = false;

  function setNeedle(x) {
    var r = band.getBoundingClientRect();
    var v = (x - r.left) / r.width;
    S.needle = Math.max(.02, Math.min(.98, v));
    if (band) band.setAttribute('aria-valuenow', String(Math.round(S.needle * 100)));
  }
  if (band) {
    band.addEventListener('pointerdown', function (e) {
      if (!S.running) return;
      dragging = true;
      band.setPointerCapture && band.setPointerCapture(e.pointerId);
      setNeedle(e.clientX);
      band.focus();
    });
    band.addEventListener('pointermove', function (e) {
      if (dragging && S.running) setNeedle(e.clientX);
    });
    band.addEventListener('pointerup', function () { dragging = false; });
    band.addEventListener('pointercancel', function () { dragging = false; });
    /* 滚轮 */
    band.addEventListener('wheel', function (e) {
      if (!S.running) return;
      e.preventDefault();
      S.needle = Math.max(.02, Math.min(.98, S.needle + (e.deltaY > 0 ? .006 : -.006)));
    }, { passive: false });
    /* 键盘 */
    window.addEventListener('keydown', function (e) {
      if (!S.running) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); S.needle = Math.max(.02, S.needle - .006); }
      if (e.key === 'ArrowRight') { e.preventDefault(); S.needle = Math.min(.98, S.needle + .006); }
    });
  }

  /* ---------------- 刻度 ---------------- */
  (function ticks() {
    var t = $('#a1ticks'); if (!t) return;
    for (var i = 0; i <= 20; i++) {
      var el = document.createElement('i');
      el.style.left = (i * 5) + '%';
      if (i % 5 === 0) el.className = 'big';
      t.appendChild(el);
    }
  })();

  /* ---------------- 雨 ---------------- */
  (function rain() {
    var box = sec.querySelector('.a1rain'); if (!box) return;
    for (var i = 0; i < 24; i++) {
      var el = document.createElement('i');
      el.style.left = (Math.random() * 100) + '%';
      el.style.animationDuration = (1.1 + Math.random() * 1.2).toFixed(2) + 's';
      el.style.animationDelay = (-Math.random() * 2).toFixed(2) + 's';
      el.style.opacity = (.22 + Math.random() * .45).toFixed(2);
      el.style.height = (14 + Math.random() * 20) + 'vh';
      box.appendChild(el);
    }
  })();

  /* ---------------- 开始 / 重来 ---------------- */
  function begin() {
    S.i = 0; S.needle = .5; S.clarity = 0; S.hold = 0; S.got = 0; S.miss = 0; S.wrong = 0; S.lost = 0;
    S.bat = 100; S.locked = false; S.done = false; S.running = true;
    S.t0 = performance.now();
    sec.querySelectorAll('.a1sheet .row').forEach(function (r) {
      r.classList.remove('filled', 'bad');
      r.querySelector('span').textContent = '——';
    });
    $('#a1gotnum').textContent = '0';
    $('#a1done').classList.remove('on');
    $('#a1giveup').disabled = false;

    audioInit();
    A.el = setTrack(A.el, SEGS[0].file || 'assets/s01/audio-rnzi.wav');
    if (SEGS[0].decoy) A.el2 = setTrack(A.el2, SEGS[0].decoy.file);

    cancelAnimationFrame(raf);
    drawWave();
    tick(performance.now());
  }

  var gate = $('#a1gate'), startBtn = $('#a1start'), again = $('#a1again'), gu = $('#a1giveup');

  /* ---------------- 开场：打字机 + 玩法示意 ---------------- */
  (function intro() {
    var box = $('#a1type'); if (!box) return;
    var demo = $('#a1demo'), acts = $('#a1acts'), skip = $('#a1skip');
    var LINES = [
      '全世界还有约三分之一的人，不在早期预警的覆盖里 —— 小岛屿国家只有 43%。',
      '2015 年 3 月 13 日，南太平洋。五级热带气旋「帕姆」正从北边压过来，天亮前将登陆。',
      '外岛的手机大多收不到信号。那一夜，能收到的只有短波。',
      '今晚，你是酋长本·洛沃。村里只有你有一台短波收音机。',
      '把这场风暴的信息一段一段抄下来。'
    ];
    var started = false, done = false, iv = null;
    function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    function finish() {
      if (done) return;
      done = true; if (iv) clearInterval(iv);
      box.innerHTML = LINES.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
      if (demo) demo.classList.add('on');
      if (acts) acts.classList.add('on');
      if (skip) skip.style.display = 'none';
    }
    function start() {
      if (started) return; started = true;
      box.innerHTML = '';
      var li = 0, ci = 0, p = document.createElement('p');
      box.appendChild(p);
      iv = setInterval(function () {
        if (li >= LINES.length) { finish(); return; }
        var line = LINES[li];
        ci++;
        var old_cur = box.querySelector('.gi-cur');
        if (old_cur) old_cur.parentNode.removeChild(old_cur);
        p.innerHTML = esc(line.slice(0, ci)) + '<i class="gi-cur"></i>';
        if (ci >= line.length) {
          li++; ci = 0;
          if (li < LINES.length) { p = document.createElement('p'); box.appendChild(p); }
        }
      }, 30);
    }
    if (skip) skip.addEventListener('click', finish);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) { start(); io.disconnect(); } });
      }, { threshold: .2 });
      io.observe(gate || box);
    } else start();
  })();
  /* 接到第二场 */
  var nextBtn = document.getElementById('a1next');
  if (nextBtn) nextBtn.addEventListener('click', function () {
    var t = document.getElementById('s2');
    if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 20, behavior: 'smooth' });
  });
  if (startBtn) startBtn.addEventListener('click', function () {
    gate.classList.add('off');
    begin();
  });
  if (again) again.addEventListener('click', function () { begin(); });
  if (gu) gu.addEventListener('click', function () {
    if (!S.running) return;
    setTimeout(nextSeg, 200);
  });

  /* 调试 */
  window.ACT1 = {
    begin: begin,
    aim: function (v) { S.needle = v; },
    hold: function (v) { S.hold = v; },
    state: function () { return { i: S.i, needle: S.needle, clarity: S.clarity, hold: S.hold, got: S.got, miss: S.miss, wrong: S.wrong, lost: S.lost, bat: S.bat }; },
    audio: function () {
      var els = sec.querySelectorAll('[data-a1track]');
      var out = [];
      for (var k = 0; k < els.length; k++) {
        var e = els[k];
        out.push({ src: (e.src || '').split('/').pop(), paused: e.paused,
                   vol: Math.round(e.volume * 100) / 100,
                   t: Math.round(e.currentTime * 10) / 10,
                   rate: Math.round(e.playbackRate * 100) / 100 });
      }
      return out;
    },
    /* 跳过这一幕：停下来，关掉遮罩，不出结算 */
    skip: function () {
      if (S.running || S.done) {
        S.running = false;
        cancelAnimationFrame(raf);
        stopTrack(A.el); stopTrack(A.el2);
        if (A.ng && A.ctx) { try { A.ng.gain.setTargetAtTime(0, A.ctx.currentTime, .3); } catch (e) { } }
      }
      if (gate) gate.classList.add('off');
      var d = document.getElementById('a1done');
      if (d) d.classList.remove('on');
      return 'skipped';
    },
    autoPlay: function () {
      /* 自动对准当前信号，用于测试 */
      var id = setInterval(function () {
        if (!S.running) { clearInterval(id); return; }
        S.needle = S.sigPos || .5;
      }, 40);
      return 'auto';
    }
  };
})();
