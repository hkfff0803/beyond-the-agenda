/* ============================================================================
   《一块稻田背后》· 场景层脚本
   页面底色随幕改变：从雾里的青，到闸口下的土，到南部的黄，到熄灯的黑。
   这不是装饰，是这一季稻子经过的天光。
   ========================================================================== */
(function () {
  var STOPS = [
    [".hero", "#0D110D"],
    ["#act1", "#DDE3D4"],
    [".rail", "#D7DDCB"],
    [".slice-wrap", "#D2D9C6"],
    [".act-gates", "#D8DBC9"],
    [".figure-num", "#CFD5C2"],
    [".tear", "#C4B79C"],
    [".act-south", "#DDD2B6"],
    [".act-gender", "#D9DECD"],
    ["#act5", "#0A0E0B"],
    [".act-response", "#DDE3D4"],
    [".act-close", "#D3D9C6"],
    [".appx", "#DDE3D4"],
    [".foot", "#D8DECF"]
  ];

  var nodes = [];
  for (var i = 0; i < STOPS.length; i++) {
    var el = document.querySelector(STOPS[i][0]);
    if (el) nodes.push([el, STOPS[i][1]]);
  }
  if (!nodes.length) return;

  var last = "";
  var dark = false;

  function tick() {
    var probe = window.innerHeight * 0.40;
    var cur = nodes[0][1];
    var idx = 0;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i][0].getBoundingClientRect().top <= probe) { cur = nodes[i][1]; idx = i; }
      else break;
    }
    if (cur !== last) {
      last = cur;
      document.body.style.backgroundColor = cur;
    }
    var isDark = idx === 0 || nodes[idx][1] === "#0A0E0B";
    if (isDark !== dark) {
      dark = isDark;
      document.documentElement.classList.toggle("scene-dark", dark);
    }
  }

  var raf = 0;
  window.addEventListener("scroll", function () {
    if (!raf) raf = requestAnimationFrame(function () { raf = 0; tick(); });
  }, { passive: true });
  window.addEventListener("resize", tick, { passive: true });
  tick();

  /* 幕首图缓慢跟着走，像从车窗里看过去 */
  var scenes = Array.prototype.slice.call(document.querySelectorAll(".act[data-scene]"));
  function parallax() {
    var vh = window.innerHeight;
    for (var i = 0; i < scenes.length; i++) {
      var r = scenes[i].getBoundingClientRect();
      if (r.bottom < -240 || r.top > vh + 240) continue;
      var p = r.top / vh;
      scenes[i].style.setProperty("--par", (p * 52).toFixed(1) + "px");
    }
  }
  var raf2 = 0;
  window.addEventListener("scroll", function () {
    if (!raf2) raf2 = requestAnimationFrame(function () { raf2 = 0; parallax(); });
  }, { passive: true });
  window.addEventListener("resize", parallax, { passive: true });
  parallax();

  /* 滚进正文以后，"回到地图"退到后面去，别再挡着画面 */
  var back = document.querySelector(".back");
  if (back) {
    var lastDim = null;
    var tickBack = function () {
      var d = window.scrollY > 260;
      if (d !== lastDim) { lastDim = d; back.classList.toggle("is-dim", d); }
    };
    window.addEventListener("scroll", tickBack, { passive: true });
    tickBack();
  }

  /* ================================================================
     田的边框：田埂慢慢走，雾慢慢飘，量水尺跟着水位降
     ================================================================ */
  var band = document.getElementById("pfBand");
  var mist = document.getElementById("pfMist");
  var mark = document.getElementById("rlMark");
  var lbl = document.getElementById("rlLbl");
  var sprouts = Array.prototype.slice.call(document.querySelectorAll(".pf-sprout"));
  var spores = Array.prototype.slice.call(document.querySelectorAll(".spore"));
  var dryNodes = [];
  [".tear", ".act-south", "#act5"].forEach(function (s) {
    var e = document.querySelector(s);
    if (e) dryNodes.push(e);
  });

  /* 读到哪里，田里就有多少水 */
  var WATER = [
    [".hero", 12, "休耕 · 蓄水中"],
    ["#act1", 5, "分蘖期 5cm"],
    [".rail", 4, "分蘖期 4cm"],
    [".act-gates", 3, "拔节期 3cm"],
    [".figure-num", 2, "灌浆期 2cm"],
    [".tear", 0, "晒田 · 0cm"],
    [".act-south", 0, "无水可灌"],
    [".act-gender", 4, "返青 4cm"],
    ["#act5", 0, "断水"],
    [".act-response", 5, "复水 5cm"],
    [".act-close", 8, "下一季 · 蓄水"],
    [".appx", 8, "下一季 · 蓄水"]
  ];
  var waterNodes = [];
  for (var w = 0; w < WATER.length; w++) {
    var we = document.querySelector(WATER[w][0]);
    if (we) waterNodes.push([we, WATER[w][1], WATER[w][2]]);
  }

  var lastCm = null;
  function frame() {
    var y = window.scrollY || window.pageYOffset;
    var vh = window.innerHeight;

    /* 田埂：走得比页面慢，像一直在脚下 */
    if (band) band.style.transform = "translate3d(" + (-(y * 0.06) % 50).toFixed(2) + "px,0,0)";

    /* 雾：慢慢往边上漂，也随滚动微微下沉 */
    if (mist) {
      var t = Date.now() / 1000;
      mist.style.transform = "translate3d(" + (Math.sin(t / 26) * 26).toFixed(2) + "px," + (y * 0.03 % 40).toFixed(2) + "px,0)";
    }

    /* 田干了：边框的水和秧苗也跟着没有 */
    var dry = false;
    for (var d = 0; d < dryNodes.length; d++) {
      var dr = dryNodes[d].getBoundingClientRect();
      if (dr.top < vh && dr.bottom > vh - 130) { dry = true; break; }
    }
    if (dry !== frame.wasDry) {
      frame.wasDry = dry;
      document.documentElement.classList.toggle("paddy-dry", dry);
    }

    /* 两株秧苗轻轻晃 */
    if (!dry) {
      for (var s = 0; s < sprouts.length; s++) {
        var ang = Math.sin(Date.now() / 1700 + s * 1.7) * 2.2;
        sprouts[s].style.transform = (s === 1 ? "scaleX(-1) " : "") + "rotate(" + ang.toFixed(2) + "deg)";
      }
    }

    /* 量水尺 */
    var probe = vh * 0.42;
    var cur = waterNodes.length ? waterNodes[0] : null;
    for (var i = 0; i < waterNodes.length; i++) {
      if (waterNodes[i][0].getBoundingClientRect().top <= probe) cur = waterNodes[i];
      else break;
    }
    if (cur && cur[1] !== lastCm) {
      lastCm = cur[1];
      var top = (1 - cur[1] / 15) * 100;
      if (mark) mark.style.top = top + "%";
      if (lbl) { lbl.style.top = top + "%"; lbl.textContent = cur[2]; }
    }

    /* 尺子只站在纸面上，不压场景大图 */
    var ruler = document.getElementById("pfRuler");
    if (ruler) {
      var el = cur[0];
      var isScene = el.hasAttribute("data-scene") || el.classList.contains("hero") || el.id === "act5";
      var bandH = isScene ? (el.classList.contains("hero") ? vh : 700) : 0;
      var anchor = el.getBoundingClientRect().top + bandH;
      var room = vh - 96 - 330;              /* 尺子高 330，下缘别撞田埂 */
      var top = Math.max(110, Math.min(anchor + 24, room));
      ruler.style.transform = "translateY(" + top.toFixed(0) + "px)";
      /* 纸面已经来到视口中部才读尺；整段都是图的时候退开 */
      ruler.style.opacity = (anchor < vh * 0.72) ? "1" : "0";
    }

    /* 散在田里的东西：各自有自己的深度 */
    for (var k = 0; k < spores.length; k++) {
      var sp = spores[k];
      var host = sp.parentElement;
      var r = host.getBoundingClientRect();
      if (r.bottom < -300 || r.top > vh + 300) continue;
      var depth = parseFloat(sp.getAttribute("data-depth") || "0.06");
      sp.style.transform = "translate3d(0," + ((vh / 2 - r.top) * depth).toFixed(1) + "px,0)";
    }
  }

  var raf3 = 0;
  function schedule() {
    if (!raf3) raf3 = requestAnimationFrame(function () { raf3 = 0; frame(); });
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  setInterval(schedule, 90);
  frame();

  /* ================================================================
     一、首屏的雾可以拨开
     一张 canvas：底下是那层被拨开的雾，上面按指针的轨迹挖洞。
     （原来是 div + CSS mask，靠 setInterval 把 canvas 转成 dataURL，
       一秒才换八次，而且每次都要重新编码一遍整屏 PNG，手感总是慢半拍。）
     ================================================================ */
  (function fog() {
    var hero = document.querySelector(".hero");
    var media = hero && hero.querySelector(".hero-media");
    if (!hero || !media) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var img = media.querySelector("img");
    if (!img) return;

    var cv = document.createElement("canvas");
    cv.className = "hero-fog";
    cv.setAttribute("aria-hidden", "true");
    hero.insertBefore(cv, hero.querySelector(".hero-in"));
    var ctx = cv.getContext("2d");

    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var fogCv = document.createElement("canvas");
    var fctx = fogCv.getContext("2d");
    var trails = [], raf = 0, last = null, baked = false;

    /* 把那张田的照片按 cover + 50% 46% 画进离屏 canvas，只在尺寸变化时做一次 */
    function bake() {
      if (!img.naturalWidth || !W) return;
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fctx.clearRect(0, 0, W, H);
      var iw = img.naturalWidth, ih = img.naturalHeight;
      var s = Math.max(W / iw, H / ih);
      var dw = iw * s, dh = ih * s;
      fctx.drawImage(img, (W - dw) * 0.5, (H - dh) * 0.46, dw, dh);
      baked = true;
      drawFull();
    }

    function size() {
      W = hero.clientWidth; H = hero.clientHeight;
      if (!W || !H) return;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      fogCv.width = Math.round(W * dpr); fogCv.height = Math.round(H * dpr);
      bake();
    }

    function drawFull() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H);
      if (baked) ctx.drawImage(fogCv, 0, 0, W, H);
    }

    function point(e) {
      var r = hero.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    /* 两次 pointermove 之间插点：手快也不会断成一串虚线 */
    function add(p) {
      if (last) {
        var dx = p.x - last.x, dy = p.y - last.y, d = Math.sqrt(dx * dx + dy * dy);
        var steps = Math.min(16, Math.max(1, Math.round(d / 16)));
        for (var i = 1; i <= steps; i++) {
          trails.push({ x: last.x + dx * i / steps, y: last.y + dy * i / steps, r: 26, life: 1 });
        }
      } else {
        trails.push({ x: p.x, y: p.y, r: 26, life: 1 });
      }
      last = p;
      if (trails.length > 220) trails.splice(0, trails.length - 220);
    }

    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var p = point(e);
      if (p.y < -20 || p.y > H + 20) { last = null; return; }
      add(p);
      if (!raf && baked) raf = requestAnimationFrame(draw);
    }, { passive: true });
    hero.addEventListener("pointerleave", function () { last = null; }, { passive: true });
    hero.addEventListener("pointercancel", function () { last = null; }, { passive: true });

    function draw() {
      raf = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(fogCv, 0, 0, W, H);
      /* 黑 = 被拨开 */
      ctx.globalCompositeOperation = "destination-out";
      for (var i = trails.length - 1; i >= 0; i--) {
        var t = trails[i];
        t.r += 2.6;
        t.life -= 0.014;
        if (t.life <= 0) { trails.splice(i, 1); continue; }
        var g = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, t.r);
        g.addColorStop(0, "rgba(0,0,0," + (0.62 * t.life).toFixed(3) + ")");
        g.addColorStop(0.55, "rgba(0,0,0," + (0.30 * t.life).toFixed(3) + ")");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      if (trails.length) raf = requestAnimationFrame(draw);
      else drawFull();
    }

    if (img.complete && img.naturalWidth) size();
    else img.addEventListener("load", size, { once: true });
    window.addEventListener("resize", function () { trails.length = 0; last = null; size(); }, { passive: true });
  })();

  /* ================================================================
     二、熄灯那一幕，稻穗会跟着指针轻轻摆
     ================================================================ */
  (function sway() {
    var dark = document.getElementById("act5");
    if (!dark) return;
    var target = 0, cur = 0;
    dark.addEventListener("pointermove", function (e) {
      var r = dark.getBoundingClientRect();
      target = ((e.clientX - r.left) / r.width - 0.5) * 4;
    }, { passive: true });
    dark.addEventListener("pointerleave", function () { target = 0; }, { passive: true });
    (function loop() {
      cur += (target - cur) * 0.05;
      dark.style.backgroundPosition = (50 + cur) + "% 42%";
      requestAnimationFrame(loop);
    })();
  })();

  /* ================================================================
     三、提闸之后，水面能被搅动
     指针划过闸口，在指尖落下一圈涟漪，扩散、变淡、消失；
     水面也跟着晃，水色变清。离开之后慢慢平下去。
     ================================================================ */
  (function ripple() {
    var disp = document.querySelector("#gwave feDisplacementMap");
    var turb = document.querySelector("#gwave feTurbulence");
    if (!disp) return;

    var energy = 0, target = 0, t = 0;

    Array.prototype.slice.call(document.querySelectorAll(".gate-window")).forEach(function (win) {
      var water = win.querySelector(".gate-water");
      if (!water) return;
      var pool = document.createElement("div");
      pool.className = "water-rings";
      pool.setAttribute("aria-hidden", "true");
      /* 挂在闸口上，但圈定在水面范围里 */
      pool.style.top = "auto";
      pool.style.height = "0px";
      win.appendChild(pool);

      var last = 0;
      win.addEventListener("pointermove", function (e) {
        var lift = parseFloat(getComputedStyle(win.parentElement).getPropertyValue("--lift")) || 0;
        if (lift < 8) return;
        target = Math.min(15, target + 2.2);

        var now = performance.now();
        if (now - last < 90) return;
        last = now;

        var r = water.getBoundingClientRect();
        var wr = win.getBoundingClientRect();
        var x = e.clientX - r.left;
        if (x < 0 || x > r.width) return;

        /* 池子贴住水面，涟漪才不会飘到闸口顶上 */
        pool.style.bottom = (wr.bottom - r.bottom) + "px";
        pool.style.height = r.height + "px";

        /* 一圈压扁的水纹，横着荡开 */
        var ring = document.createElement("i");
        ring.className = "wring";
        ring.style.left = x + "px";
        ring.style.top = Math.max(6, Math.min(r.height - 6, e.clientY - r.top)) + "px";
        pool.appendChild(ring);
        setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 1900);
      }, { passive: true });
    });

    (function loop() {
      t += 0.016;
      energy += (target - energy) * 0.08;
      target *= 0.94;
      disp.setAttribute("scale", (4 + energy * 2.4).toFixed(2));
      if (turb) {
        turb.setAttribute("baseFrequency",
          (0.02 + energy * 0.003).toFixed(4) + " " + (0.09 + energy * 0.008).toFixed(4));
      }
      requestAnimationFrame(loop);
    })();
  })();
})();