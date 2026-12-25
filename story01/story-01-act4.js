/* ============================================================
   第四场《中国来了》—— 这块地方缺什么，中国补了什么
   · 时间轴上标着年份，每一格写着当地碰到的难处
   · 下面七张「中国行动」卡（含风云卫星、技术人员培训）
   · 把对得上的卡放进那一格
   ============================================================ */
(function () {
  'use strict';
  var sec = document.getElementById('act4');
  if (!sec) return;
  var tl = document.getElementById('a4tl');
  var al = document.getElementById('a4al');
  var pool = document.getElementById('a4pool');
  var msg = document.getElementById('a4msg');
  var facts = document.getElementById('a4facts');
  if (!tl || !al || !pool) return;

  /* 五格：年份 + 当年碰到的难处 */
  var TIMED = [
    { id: 't1', y: '2015', need: '帕姆扫过：房子没了，仓库也空了。灾后最缺的是吃饭和住下。',
      c: '180 余吨物资', d: '大米、面条、帐篷、发电机，在维拉港交付。' },
    { id: 't2', y: '2018', need: '海边没有一件仪器盯着海水 —— 水位涨落，全凭眼睛看。',
      c: '第一座水位站', d: '在卢甘维尔建起来。从这里开始，有了连续的水位记录。' },
    { id: 't3', y: '2024', need: '地震过后，通讯断了 —— 抢救和重建都缺钱。',
      c: '10 万美元现汇', d: '中国红十字会提供。' },
    { id: 't4', y: '2025.7', need: '一座水位站不够：潮位、水温、盐度十项参数，要二十四小时不停。',
      c: '二期海洋联合观测站', d: '7 月 21 日启用，二十四小时有人盯。' },
    { id: 't5', y: '2025.10', need: '小岛屿国家的预警覆盖率只有 43%，全球最低 —— 差的是把它写进议程。',
      c: '早期预警写进成果文件', d: 'G20 减灾部长级会议把「早期预警」推上了成果文件。' }
  ];

  /* 两格：不是某一天完成的事 */
  var ALWAYS = [
    { id: 'a1', y: '一直在做', need: '风暴往哪走，邻国也想知道 —— 斐济、马绍尔群岛没有自己的卫星。',
      c: '风云卫星接收站', d: '接收站建到了斐济和马绍尔群岛，周边岛国也能收到它的云图。' },
    { id: 'a2', y: '一直在做', need: '站和仪器建起来了 —— 还得有人会看数据、会修设备。',
      c: '技术人员培训', d: '为二十多名瓦努阿图技术人员做过培训。' }
  ];

  var ALL = TIMED.concat(ALWAYS);
  var S = { slots: [], aslots: [], done: 0, tries: 0, sel: null, drag: null };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  /* ---------- 时间线五格 ---------- */
  TIMED.forEach(function (it, i) {
    var d = document.createElement('div');
    d.className = 'a4-slot';
    d.dataset.i = String(i);
    d.setAttribute('role', 'button');
    d.innerHTML =
      '<div class="a4-dot"></div>' +
      '<div class="a4-yr">' + esc(it.y) + '</div>' +
      '<div class="a4-need">' + esc(it.need) + '</div>' +
      '<div class="a4-fill"></div>';
    d.addEventListener('click', function () { tryPlace('t', i); });
    tl.appendChild(d);
    S.slots.push(d);
  });

  /* ---------- 持续在做两格 ---------- */
  ALWAYS.forEach(function (it, i) {
    var d = document.createElement('div');
    d.className = 'a4-slot a4-slot-al';
    d.dataset.i = String(i);
    d.setAttribute('role', 'button');
    d.innerHTML =
      '<div class="a4-dot"></div>' +
      '<div class="a4-yr">' + esc(it.y) + '</div>' +
      '<div class="a4-need">' + esc(it.need) + '</div>' +
      '<div class="a4-fill"></div>';
    d.addEventListener('click', function () { tryPlace('a', i); });
    al.appendChild(d);
    S.aslots.push(d);
  });

  /* ---------- 卡池 ---------- */
  function buildPool() {
    pool.innerHTML = '';
    var order = ALL.slice();
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t;
    }
    order.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'a4-card';
      b.dataset.id = it.id;
      b.innerHTML = '<b>' + esc(it.c) + '</b>';
      b.addEventListener('click', function () {
        if (b.classList.contains('done') || S.drag) return;
        if (S.sel === b) { S.sel = null; b.classList.remove('sel'); return; }
        clearSel();
        S.sel = b; b.classList.add('sel');
        setMsg('放到上面哪一格？点那一格，或者拖过去。');
      });
      b.addEventListener('pointerdown', function (e) { down(b, e); });
      pool.appendChild(b);
    });
  }

  function clearSel() {
    S.sel = null;
    [].forEach.call(pool.children, function (x) { x.classList.remove('sel'); });
  }
  function setMsg(t) { if (msg) msg.innerHTML = t; }

  /* ---------- 拖拽 ---------- */
  var ghost = null;
  function down(b, e) {
    S.drag = { b: b, x0: e.clientX, y0: e.clientY, moved: false };
    try { b.setPointerCapture(e.pointerId); } catch (err) { }
    b.addEventListener('pointermove', move);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
  }
  function move(e) {
    var d = S.drag; if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    if (!d.moved) {
      d.moved = true;
      ghost = d.b.cloneNode(true);
      ghost.className = 'a4-card a4-ghost';
      ghost.style.width = d.b.offsetWidth + 'px';
      document.body.appendChild(ghost);
      d.b.classList.add('dragging');
      clearSel();
    }
    ghost.style.left = (e.clientX - 20) + 'px';
    ghost.style.top = (e.clientY - 20) + 'px';
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var slot = el && el.closest ? el.closest('.a4-slot') : null;
    [].forEach.call(tl.children, function (s) { s.classList.toggle('hot', s === slot); });
    [].forEach.call(al.children, function (s) { s.classList.toggle('hot', s === slot); });
  }
  function up(e) {
    var d = S.drag; if (!d) return;
    d.b.removeEventListener('pointermove', move);
    d.b.removeEventListener('pointerup', up);
    d.b.removeEventListener('pointercancel', up);
    d.b.classList.remove('dragging');
    if (ghost) { ghost.remove(); ghost = null; }
    [].forEach.call(tl.children, function (s) { s.classList.remove('hot'); });
    [].forEach.call(al.children, function (s) { s.classList.remove('hot'); });
    S.drag = null;
    if (!d.moved) return;
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var slot = el && el.closest ? el.closest('.a4-slot') : null;
    if (!slot) { setMsg('放到上面的某一格里。'); return; }
    var which = slot.classList.contains('a4-slot-al') ? 'a' : 't';
    S.sel = d.b; d.b.classList.add('sel');
    tryPlace(which, +slot.dataset.i);
  }

  /* ---------- 判定 ---------- */
  function tryPlace(track, idx) {
    var slot = (track === 'a' ? S.aslots : S.slots)[idx];
    if (!slot || slot.classList.contains('on')) { setMsg('这一格已经有主了。'); return; }
    if (!S.sel) { setMsg('先点一张卡，或者把它拖过来。'); return; }

    var id = S.sel.dataset.id;
    var inTimed = TIMED.some(function (x) { return x.id === id; });
    S.tries++;

    if (track === 'a') {
      if (inTimed) { bad(slot, '这件是某一年做的 —— 放回上面的时间轴。'); return; }
      if (ALWAYS[idx].id !== id) { bad(slot, '对不上这一格。这一格缺的是：' + ALWAYS[idx].need); return; }
      place(slot, ALWAYS[idx]); return;
    }

    if (!inTimed) { bad(slot, '这件不是某一年做的 —— 放到下面「持续在做」。'); return; }
    if (TIMED[idx].id !== id) {
      bad(slot, '对不上这一格。这一格缺的是：' + TIMED[idx].need);
      return;
    }
    place(slot, TIMED[idx]);
  }

  function bad(slot, text) {
    slot.classList.add('bad');
    setTimeout(function () { slot.classList.remove('bad'); }, 480);
    if (text) setMsg(text);
  }

  function place(slot, it) {
    slot.classList.add('on');
    slot.querySelector('.a4-fill').innerHTML =
      '<div class="c">中国补了：' + esc(it.c) + '</div>' +
      '<div class="d">' + esc(it.d) + '</div>';

    var card = S.sel;
    card.classList.remove('sel');
    card.classList.add('done');
    card.disabled = true;
    S.sel = null;
    S.done++;

    if (S.done >= ALL.length) solved();
    else setMsg('对上了 <b>' + S.done + ' / ' + ALL.length + '</b> · ' + it.c);
  }

  function solved() {
    if (facts) facts.classList.add('on');
    setMsg('');
  }

  /* ---------- 按钮 ---------- */
  var again = document.getElementById('a4again');
  if (again) again.addEventListener('click', function () {
    var t = document.getElementById('act1');
    if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 20, behavior: 'smooth' });
  });
  var next = document.getElementById('a4next');
  if (next) next.addEventListener('click', function () {
    var t = document.getElementById('s11');
    if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 20, behavior: 'smooth' });
  });

  buildPool();

  /* ---------- 调试 ---------- */
  window.ACT4 = {
    state: function () { return { done: S.done, tries: S.tries }; },
    solve: function () {
      function put(slot, it) {
        var c = pool.querySelector('.a4-card[data-id="' + it.id + '"]');
        if (c) { S.sel = c; place(slot, it); }
      }
      TIMED.forEach(function (it, i) { put(S.slots[i], it); });
      ALWAYS.forEach(function (it, i) { put(S.aslots[i], it); });
      return 'ok';
    }
  };
})();
