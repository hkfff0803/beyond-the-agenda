/* ============================================================
   四场串联 v2：按新顺序「先玩 → 再看真实背景 → 下一关」
   —— 第一关做完，才出现它后面的真实背景和第二关；
      其余同理。不改各场自己的脚本，只开关显示。
   ============================================================ */
(function () {
  'use strict';

  /* 每一组 = 前一关结束之后才出现的内容 */
  var GROUPS = [
    { need: 'a1', sel: ['#chap1', '#s2', '#s3', '#s5', '.faxband', '.fcap', '#act2'] },
    { need: 'a2', sel: ['#chap2', '#s9', '#chap3', '#s7', '#s10', '#act4'] },
    { need: 'a4', sel: ['#chap4', '#s11', '#s14', '#s15'] }
  ];

  function q(s) { return document.querySelector(s); }
  function el(id) { return document.getElementById(id); }

  function unlock(i) {
    var g = GROUPS[i];
    if (!g || g._on) return;
    g._on = true;
    g.sel.forEach(function (s) {
      var n = q(s);
      if (n && n.classList.contains('gm-locked')) {
        n.classList.remove('gm-locked');
        n.classList.add('gm-appear');
      }
    });
  }

  function watchClass(node, cls, fn) {
    if (!node) return;
    var hit = false;
    function check() {
      var on = node.classList.contains(cls);
      if (on && !hit) { hit = true; fn(); }
      if (!on) hit = false;
    }
    new MutationObserver(check).observe(node, { attributes: true, attributeFilter: ['class'] });
    check();
  }

  function boot() {
    GROUPS.forEach(function (g) {
      g.sel.forEach(function (s) { var n = q(s); if (n) n.classList.add('gm-locked'); });
    });

    /* 第一关 → 后面的故事与第二关 */
    watchClass(el('a1done'), 'on', function () { unlock(0); });

    /* 第二关 → 一百六十个字符那段背景与第三关 */
    watchClass(el('a2done'), 'on', function () { unlock(1); });

    /* 第四场六张卡排完（#a4facts 出现）→ 收尾内容 */
    watchClass(el('a4facts'), 'on', function () { unlock(2); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.GM = {
    unlock: unlock,
    state: function () {
      return GROUPS.map(function (g, i) { return 'g' + i + ':' + (g._on ? 'on' : 'locked'); }).join(' ');
    }
  };
})();
