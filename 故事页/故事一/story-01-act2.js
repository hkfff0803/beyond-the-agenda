/* ============================================================
   第二场《写》—— 160 格的取舍
   判定不靠标准答案，靠"三类人各自的关键信息有没有出现"。
   ============================================================ */
(function () {
  'use strict';
  var sec = document.getElementById('act2');
  if (!sec) return;
  var $ = function (s) { return sec.querySelector(s); };

  var ta = $('#a2text');
  var cnt = $('#a2count');
  var sendBtn = $('#a2send');
  var warn = $('#a2warn');
  var hint = $('#a2hint');
  var doneBox = $('#a2done');

  /* 三类人的"关键信息"：命中越多越听懂 */
  var AUD = {
    old: {
      name: '老妇人',
      needs: [
        { k: ['高地', '高处', '山上', '上坡'], w: 1 },
        { k: ['撤', '走', '离开', '躲'], w: .7 }
      ]
    },
    fish: {
      name: '渔民',
      needs: [
        { k: ['船', '渔船', '艇'], w: 1 },
        { k: ['拖上', '上岸', '回港', '拴', '系', '不出海'], w: .8 }
      ]
    },
    mom: {
      name: '带孩子的母亲',
      needs: [
        { k: ['孩子', '娃', '小孩'], w: 1 },
        { k: ['带', '抱', '拉', '领'], w: .6 }
      ]
    }
  };

  /* 术语黑名单：用了这些词，普通人听不懂 */
  var JARGON = ['category', 'storm surge', '低洼', '热带气旋', '强热带气旋', 'km/h', '时速', 'surge', 'warning',
    '百帕', '风暴潮位', '平均海平面', '通告执行', '省全境'];

  /* 危险项：写了不如不写 —— 跟“赶紧走”正好相反 */
  var DANGER = ['留在原地', '等待进一步', '不要动', '先别走', '再等一等'];

  /* 无关项：对防台风没用的话，写进去只占格子、还分散注意力 */
  var NOISE = ['注意防晒', '减少户外活动', '外出活动'];

  var S = { sent: false, scores: null };

  function score1(text, key) {
    var t = text.toLowerCase();
    var best = 0;
    key.needs.forEach(function (n) {
      if (n.k.some(function (w) { return t.indexOf(w.toLowerCase()) >= 0; })) {
        best += n.w;
      }
    });
    return Math.min(1, best);
  }

  /* 命中的词条去重：'强热带气旋' 里含有 '热带气旋'，只算一次 */
  function matched(text, list) {
    var t = text.toLowerCase();
    var hits = list.filter(function (w) { return t.indexOf(w.toLowerCase()) >= 0; });
    var keep = hits.slice().sort(function (a, b) { return b.length - a.length; });
    return keep.filter(function (w) {
      return !keep.some(function (o) { return o !== w && o.length > w.length && o.toLowerCase().indexOf(w.toLowerCase()) >= 0; });
    });
  }

  function evaluate() {
    var text = (ta.value || '').trim();
    var n = text.length;
    cnt.textContent = String(n);
    cnt.parentNode.classList.toggle('full', n >= 66);

    /* 三类人理解度 */
    var res = {};
    Object.keys(AUD).forEach(function (k) {
      var v = text ? score1(text, AUD[k]) : 0;
      /* 术语削分，危险说法重削 */
      var jn = matched(text, JARGON);
      var dn = matched(text, DANGER);
      var ns = matched(text, NOISE);
      v = Math.max(0, v - jn.length * .28 - dn.length * .5 - ns.length * .2);
      res[k] = v;
      var bar = $('#a2b-' + k), val = $('#a2v-' + k);
      var person = sec.querySelector('.a2-person[data-p="' + k + '"]');
      if (bar) bar.style.width = Math.round(v * 100) + '%';
      if (val) val.textContent = Math.round(v * 100) + '%';
      if (person) person.classList.toggle('ok', v >= .75);
    });

    /* 提示区：第一行说谁没听懂；下面每一类错误各占一行 */
    var okN = Object.keys(res).filter(function (k) { return res[k] >= .75; }).length;
    var missNames = Object.keys(res).filter(function (k) { return res[k] < .75; })
      .map(function (k) { return AUD[k].name; });
    var lines = [];
    if (n === 0) lines.push({ t: '', c: '' });
    else if (n < 12) lines.push({ t: '太短了。村里人不知道发生了什么。', c: 'warn' });
    else if (okN === 3) lines.push({ t: '三类人都听懂了。', c: 'ok' });
    else lines.push({ t: '还有 ' + (3 - okN) + ' 类人没听懂：' + missNames.join('、'), c: 'warn' });

    matched(text, JARGON).forEach(function (w) { lines.push({ t: '「' + w + '」—— 村里人听不懂这个名词。', c: 'bad' }); });
    matched(text, DANGER).forEach(function (w) { lines.push({ t: '「' + w + '」—— 这是把人往死里送。', c: 'bad' }); });
    if (matched(text, NOISE).length) lines.push({ t: '台风天没人关心防晒。', c: 'bad' });
    if (n > 60 && n < 70) lines.push({ t: '快满了。', c: 'warn' });

    warn.innerHTML = lines.filter(function (l) { return l.t; })
      .map(function (l) { return '<div class="a2-wl ' + l.c + '">' + l.t + '</div>'; }).join('');

    /* 能不能发：写够 12 格，而且三类人都听懂了 */
    sendBtn.disabled = n < 12 || S.sent || okN < 3;

    if (n >= 12) {
      hint.textContent = okN === 3 ? '可以直接发出去。' : '还有人没听懂，无法发送。';
    } else {
      hint.textContent = '从下面挑词条，凑成一句话。右边会实时告诉你，谁听懂了。';
    }
    return res;
  }

  /* 词条：点一下加、再点一下拿掉。70 格装不下全部，必须挑。 */
  var chips = Array.prototype.slice.call(sec.querySelectorAll('.a2-chips button'));

  function syncChips() {
    var v = ta.value;
    var n = 0;
    chips.forEach(function (b) {
      var on = v.indexOf(b.dataset.frag) >= 0;
      b.classList.toggle('on', on);
      if (on) n++;
    });
    var cnt2 = document.getElementById('a2pickn');
    if (cnt2) cnt2.textContent = n;
  }

  /* 打字机：词条不是“啪”地贴上去，而是一个字一个字敲进去 */
  var typing = null;
  /* 已经写好的不动，只在后面一个字一个字地补 */
  function typeAppend(base, add, done) {
    if (typing) { clearInterval(typing); typing = null; }
    ta.classList.add('typing');
    var i = 0;
    typing = setInterval(function () {
      i++;
      ta.value = base + add.slice(0, i);
      evaluate();
      ta.scrollTop = ta.scrollHeight;
      if (i >= add.length) {
        clearInterval(typing); typing = null;
        ta.classList.remove('typing');
        if (done) done();
      }
    }, 26);
  }

  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      if (typing) return;
      var frag = b.dataset.frag;
      var v = ta.value;
      if (b.classList.contains('on')) {
        var idx = v.indexOf(frag);
        var rest = v.slice(0, idx) + v.slice(idx + frag.length);
        ta.value = rest.replace(/^[，,、\s]+|[，,、\s]+$/g, '');
        syncChips();
        evaluate();
      } else {
        var add = (v && !/[，。,\s]$/.test(v) ? '，' : '') + frag;
        if ((v + add).length > 70) {
          hint.textContent = '装不下。要 ' + (v + add).length + ' 格，上限 70。先拿掉一条。';
          b.classList.remove('on');
          b.classList.add('reject');
          setTimeout(function () { b.classList.remove('reject'); }, 520);
          return;
        }
        b.classList.add('on');
        typeAppend(v, add, function () { syncChips(); evaluate(); });
      }
    });
  });

  if (ta) ta.addEventListener('input', function () { syncChips(); evaluate(); });

  /* 送出：复述会走形 */
  if (sendBtn) sendBtn.addEventListener('click', function () {
    var res = evaluate();
    S.sent = true;
    S.scores = res;
    sendBtn.disabled = true;
    var ok = Object.keys(res).filter(function (k) { return res[k] >= .75; });
    var miss = Object.keys(res).filter(function (k) { return res[k] < .75; });
    var r = $('#a2res');
    var txt = '';
    if (ok.length === 3) {
      txt = '<b>三类人都听懂了。</b>这条短信，他们是会照着做的。';
    } else if (ok.length === 0) {
      txt = '<b>三类人都没动。</b>短信收到了，没人看懂跟自己有什么关系。';
    } else {
      txt = '<b>' + ok.map(function (k) { return AUD[k].name; }).join('、') + '听懂了。</b>' +
        miss.map(function (k) { return AUD[k].name; }).join('、') + '没看懂——同一段字，他们不知道该做什么。';
    }
    r.innerHTML = txt;
    doneBox.classList.add('on');
    var pr = doneBox.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + pr.top - 60, behavior: 'smooth' });
  });

  /* 重写 */
  var again = $('#a2again');
  if (again) again.addEventListener('click', function () {
    S.sent = false;
    doneBox.classList.remove('on');
    sendBtn.disabled = ta.value.trim().length < 12;
    ta.focus();
  });

  var next = $('#a2next');
  if (next) next.addEventListener('click', function () {
    var t = document.getElementById('s9');
    if (t) {
      window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 20, behavior: 'smooth' });
    } else {
      doneBox.classList.remove('on');
    }
  });

  evaluate();

  window.ACT2 = {
    set: function (v) { ta.value = v; return evaluate(); },
    score: function () { return evaluate(); },
    send: function () { sendBtn.click(); return 'sent'; }
  };
})();
