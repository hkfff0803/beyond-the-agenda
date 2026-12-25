/* ============================================================
   「幕」介绍层：第 2/3/4 幕
   滚到那一场时出现；打一句话交代“为什么做”“怎么玩”；
   点「开始第 N 幕」关掉，开始玩。
   ============================================================ */
(function () {
  'use strict';

  var GATES = [
    {
      gate: 'act2gate', type: 'act2type', sec: 'act2',
      lines: [
        '抄下来的四句，是英文通稿里的话 —— CATEGORY 5，MOVE TO HIGH GROUND。',
        '村里人听不懂：「那些语言太科学、太技术了。」',
        '把它们翻成一句村里人的话：风什么时候来、往哪儿去、要做什么。'
      ]
    },
    {
      gate: 'act4gate', type: 'act4type', sec: 'act4',
      lines: [
        '一条预警要有人看见风暴、有人发出警报、有人把消息送到最偏远的人手里。',
        '这几件事，瓦努阿图缺观测设备、缺卫星、缺技术人员 —— 没有一个国家能独自补齐。',
        '时间轴上每一格写着当年碰到的难处。把下面对得上的「中国做的事」放到那一格；两件不是某一天完成的，放到下方「持续在做」。'
      ]
    }
  ];

  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  GATES.forEach(function (g) {
    var gate = document.getElementById(g.gate);
    var box = document.getElementById(g.type);
    var sec = document.getElementById(g.sec);
    if (!gate || !box) return;
    var btn = gate.querySelector('.mu-btn');
    var demo = gate.querySelector('.mu-demo');
    var acts = gate.querySelector('.mu-acts');
    var started = false, done = false, iv = null;

    function finish() {
      if (done) return;
      done = true; if (iv) clearInterval(iv);
      box.innerHTML = g.lines.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('');
      if (demo) demo.classList.add('on');
      if (acts) acts.classList.add('on');
    }

    function start() {
      if (started) return; started = true;
      box.innerHTML = '';
      var li = 0, ci = 0, p = document.createElement('p');
      box.appendChild(p);
      iv = setInterval(function () {
        if (li >= g.lines.length) { finish(); return; }
        var line = g.lines[li];
        ci++;
        var old = box.querySelector('.mu-cur');
        if (old) old.parentNode.removeChild(old);
        p.innerHTML = esc(line.slice(0, ci)) + '<i class="mu-cur"></i>';
        if (ci >= line.length) {
          li++; ci = 0;
          if (li < g.lines.length) { p = document.createElement('p'); box.appendChild(p); }
        }
      }, 26);
    }

    /* 点按钮：关掉这一层 */
    if (btn) btn.addEventListener('click', function () {
      gate.classList.remove('on');
    });

    /* 滚到这一场：出现 */
    function show() {
      if (gate.classList.contains('on') || gate.dataset.done === '1') return;
      gate.classList.add('on');
      start();
    }
    if ('IntersectionObserver' in window && sec) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) show(); });
      }, { threshold: 0.25 });
      io.observe(sec);
    }
    /* 关了之后记一下，不再弹 */
    if (btn) btn.addEventListener('click', function () { gate.dataset.done = '1'; });
  });
})();
