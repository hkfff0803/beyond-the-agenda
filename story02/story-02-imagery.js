/* ============================================================================
   一块稻田背后 · 影像层脚本
   只做增量的交互与视差，不改动原 story-02.js 的任何逻辑。
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------
     一、田埂切片：把一张俯拍拆成八格取样，横扫整片田
     ------------------------------------------------------------------ */
  function buildSlice() {
    var box = $('.slice');
    if (!box || box.dataset.built) return;
    box.dataset.built = '1';
    var src = box.getAttribute('data-src') || 'assets/photos2/r12-ridge.jpg';
    var n = 8;
    var frag = document.createDocumentFragment();
    for (var k = 0; k < n; k++) {
      var cell = document.createElement('i');
      var img = new Image();
      img.src = src;
      img.alt = '';
      img.loading = 'lazy';
      // 八格共同拼成一条连续的长图：每格取同一条底图的自己那一段
      img.style.setProperty('--n', n);
      img.style.setProperty('--i', k);
      cell.appendChild(img);
      frag.appendChild(cell);
    }
    box.appendChild(frag);
  }

  /* ------------------------------------------------------------------
     二、滚动驱动：全幅图带视差、切片错位、熄灯幕压暗
     ------------------------------------------------------------------ */
  function scrollDriven() {
    var bands = $$('.band');
    var slices = $$('.slice');
    var dark = $('.act-dark.flood');
    var queued = false;

    function frame() {
      queued = false;
      var vh = window.innerHeight || 800;

      bands.forEach(function (b) {
        var r = b.getBoundingClientRect();
        if (r.bottom < -240 || r.top > vh + 240) return;
        var img = $('.band-media img', b);
        if (!img) return;
        // -1（图在下方）到 1（图已滚过），映射成 ±46px 的位移
        var p = (r.top + r.height / 2 - vh / 2) / (vh + r.height / 2);
        p = Math.max(-1, Math.min(1, p));
        img.style.setProperty('--py', (p * 46).toFixed(1) + 'px');
      });

      slices.forEach(function (s) {
        var r = s.getBoundingClientRect();
        if (r.bottom < -120 || r.top > vh + 120) return;
        var p = (r.top + r.height / 2 - vh / 2) / vh;
        p = Math.max(-1.2, Math.min(1.2, p));
        $$('i', s).forEach(function (cell, i) {
          var dir = i % 2 ? -1 : 1;
          var amp = 4 + (i % 3) * 2;
          cell.style.setProperty('--o', (p * dir * amp).toFixed(1) + 'px');
        });
      });

      if (dark) {
        var dr = dark.getBoundingClientRect();
        // 幕的中心越过视口中线之后，画面一格一格暗下去，像关灯
        var t = (vh * 0.72 - dr.top) / (dr.height * 0.82);
        t = Math.max(0, Math.min(1, t));
        dark.style.setProperty('--dim', (0.88 - t * 0.46).toFixed(3));
      }
    }

    function onScroll() {
      if (!queued) { queued = true; requestAnimationFrame(frame); }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    frame();
  }

  /* ------------------------------------------------------------------
     三、横移档案：按住拖动 + 底部进度 + 首次自动露一手
     ------------------------------------------------------------------ */
  function rail() {
    $$('.rail').forEach(function (r) {
      var tr = $('.rail-track', r);
      var bar = $('.rail-bar i', r);
      if (!tr) return;

      var down = false, startX = 0, startL = 0, moved = 0;

      tr.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;   // 触摸交给系统惯性
        down = true; moved = 0;
        startX = e.clientX; startL = tr.scrollLeft;
        tr.classList.add('is-drag');
      });

      tr.addEventListener('pointermove', function (e) {
        if (!down) return;
        var d = e.clientX - startX;
        if (Math.abs(d) > moved) moved = Math.abs(d);
        tr.scrollLeft = startL - d;
      });

      function release() {
        if (!down) return;
        down = false;
        tr.classList.remove('is-drag');
      }
      tr.addEventListener('pointerup', release);
      tr.addEventListener('pointercancel', release);
      tr.addEventListener('pointerleave', release);

      // 拖动结束后别把尾巴当成点击
      tr.addEventListener('click', function (e) {
        if (moved > 6) { e.preventDefault(); e.stopPropagation(); }
      }, true);

      function progress() {
        var max = tr.scrollWidth - tr.clientWidth;
        var p = max > 8 ? tr.scrollLeft / max : 0;
        if (bar) bar.style.width = (20 + p * 80).toFixed(1) + '%';
      }
      tr.addEventListener('scroll', progress, { passive: true });
      window.addEventListener('resize', progress, { passive: true });
      progress();

      if (!reduce && 'IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) {
          es.forEach(function (en) {
            if (!en.isIntersecting) return;
            io.disconnect();
            setTimeout(function () {
              if (tr.scrollLeft < 6) {
                tr.scrollTo({ left: tr.clientWidth * 0.32, behavior: 'smooth' });
              }
            }, 520);
          });
        }, { threshold: 0.5 });
        io.observe(tr);
      }
    });
  }

  /* ------------------------------------------------------------------
     五、进场：图带与切片淡入，避免"整块突然闪出来"
     ------------------------------------------------------------------ */
  function reveal() {
    var els = $$('.band-body, .pstage-txt, .rail-item, .tear, .slice');
    if (reduce || !('IntersectionObserver' in window)) return;
    els.forEach(function (el) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(14px)';
      el.style.transition = 'opacity .9s cubic-bezier(.2,.7,.2,1), transform .9s cubic-bezier(.2,.7,.2,1)';
    });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.style.opacity = '1';
        el.style.transform = 'none';
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ------------------------------------------------------------------
     六、幕首书签：每一幕配一小片对应影像
     ------------------------------------------------------------------ */
  var BOOKMARKS = [
    'assets/photos2/r01-mbolatiana2.jpg',
    'assets/photos2/r12-ridge.jpg',
    'assets/photos2/r07-south-drought.jpg',
    'assets/photos2/r02-fenou.jpg',
    'assets/photos2/r09-rice-ear1.png',
    'assets/photos2/r04-tahiry2.jpg',
    'assets/photos2/r14-cracked-mud.jpg'
  ];

  function buildEars() {
    var heads = $$('.act-hd');
    if (!heads.length) return;
    heads.forEach(function (hd, i) {
      var box = document.createElement('span');
      box.className = 'ear-mark';
      box.setAttribute('aria-hidden', 'true');
      var src = BOOKMARKS[i % BOOKMARKS.length];
      box.style.setProperty('--bk', 'url("' + src + '")');
      hd.appendChild(box);
    });

    if (!('IntersectionObserver' in window) || reduce) {
      $$('.ear-mark').forEach(function (e) { e.classList.add('is-on'); });
      return;
    }

    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-on');
        io.unobserve(en.target);
      });
    }, { threshold: 0.3 });
    $$('.ear-mark').forEach(function (e) { io.observe(e); });
  }

  /* ------------------------------------------------------------------
     七、数字幕：滚到位时 8.45 压下来
     ------------------------------------------------------------------ */
  function numReveal() {
    var el = $('.figure-num');
    if (!el) return;
    if (reduce || !('IntersectionObserver' in window)) { el.classList.add('is-on'); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-on');
        io.disconnect();
      });
    }, { threshold: 0.32 });
    io.observe(el);
  }

  function boot() {
    buildSlice();
    scrollDriven();
    rail();
    reveal();
    buildEars();
    numReveal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();