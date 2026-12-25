/* ============================================================
   「跳过这一幕」—— 不想玩的人直接去看后面的内容
   ------------------------------------------------------------
   · 第 1 幕（听）：停掉收音机 / 关掉开始遮罩 → 解锁第 1 章
   · 第 2 幕（写）：关掉幕介绍 → 解锁第 2、3 章与第 3 幕
   · 第 3 幕（中国来了）：关掉幕介绍 → 解锁第 4 章与结尾
   解锁用的是 story-01-flow.js 暴露的 GM.unlock(i)
   ============================================================ */
(function () {
  'use strict';

  var MAP = { act1: 0, act2: 1, act4: 2 };

  function gateOf(act) {
    if (act === 'act1') return document.getElementById('a1gate');
    return document.getElementById(act + 'gate');
  }

  function closeGate(act) {
    var g = gateOf(act);
    if (!g) return;
    if (act === 'act1') {
      g.classList.add('off');                   /* 第 1 幕的遮罩认 .off */
    } else {
      g.classList.remove('on');                 /* 第 2/3 幕的幕介绍认 .on */
      g.dataset.done = '1';                     /* 并且不再弹出来 */
    }
  }

  function skip(act) {
    /* 第 1 幕：把收音机停下来（如果有 ACT1.skip；没有就自己关音频） */
    if (act === 'act1') {
      if (window.ACT1 && typeof window.ACT1.skip === 'function') {
        try { window.ACT1.skip(); } catch (e) { }
      } else {
        var sec = document.getElementById('act1');
        if (sec) {
          sec.querySelectorAll('[data-a1track]').forEach(function (el) {
            try { el.pause(); } catch (e) { }
          });
        }
      }
    }

    closeGate(act);

    /* 解锁后面那一组 */
    if (window.GM && typeof window.GM.unlock === 'function') {
      window.GM.unlock(MAP[act]);
    }

    /* 滚到下一块内容 */
    var btn = document.activeElement;
    var to = null;
    document.querySelectorAll('.kp-skip[data-kp="' + act + '"]').forEach(function (b) {
      if (!to) to = b.getAttribute('data-to');
    });
    var target = document.getElementById(to || '');
    if (target) {
      setTimeout(function () {
        window.scrollTo({
          top: target.getBoundingClientRect().top + window.scrollY - 20,
          behavior: 'smooth'
        });
      }, 30);
    }
  }

  function boot() {
    document.querySelectorAll('.kp-skip').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        skip(b.getAttribute('data-kp'));
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.KP = { skip: skip };
})();
