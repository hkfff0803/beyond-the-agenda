/* ===== 03 拼图：照片卡池 × 暗地图连线 =====
   左 40%：两个虚线槽 / 杂牌照片池 / 能量条
   右 60%：暗地图，中国沉睡，四个坐标微光，二十处暗点极弱
   交互：按住照片直接拖 → 拖到槽上判定；拖回卡池＝放回；点一下＝选中（金边）
*/
(function () {
  "use strict";
  var D = window.G20DATA || {};
  var NS = "http://www.w3.org/2000/svg";
  var W = 1000, TOP = 84, BOT = -58, H = W * (TOP - BOT) / 360;
  function proj(lon, lat) {
    return [(lon + 180) / 360 * W, (TOP - lat) / (TOP - BOT) * H];
  }
  function el(t, a) {
    var n = document.createElementNS(NS, t);
    for (var k in a) n.setAttribute(k, a[k]);
    return n;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* 自己算帧，不依赖 animationend / transitionend / onfinish */
  function tween(dur, step) {
    return new Promise(function (done) {
      var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      function frame(now) {
        var t = (now - t0) / dur;
        if (t > 1) t = 1;
        if (t < 0) t = 0;
        step(t);
        if (t < 1) requestAnimationFrame(frame); else done();
      }
      requestAnimationFrame(frame);
    });
  }

  /* ---------------- 故事数据 ---------------- */
  var STORIES = [
    {
      key: "1", name: "故事一 · 太平洋岛国的风暴",
      dark: { label: "暴风雨", cap: "外岛通讯中断", img: "images/cards/s1-dark.jpg" },
      light: { label: "新雷达", cap: "预警铺到社区", img: "images/cards/s1-light.jpg" },
      quote: "风暴依旧会来，但预警的雷达已经升级。",
      mapText: "从气候预警到技术共享，中国把话筒递给了他们。",
      target: { lon: 145, lat: -6.5, cn: "巴布亚新几内亚" }
    },
    {
      key: "2", name: "故事二 · 马达加斯加的稻田",
      dark: { label: "空手", cap: "良种留在示范田", img: "images/cards/s2-dark.jpg" },
      light: { label: "推广员", cap: "技术走进村子", img: "images/cards/s2-light.jpg" },
      quote: "种子还是那些种子，差别在于它有没有送到田里。",
      mapText: "从良种到推广体系，技术共享把产量留在了当地。",
      target: { lon: 47, lat: -19, cn: "马达加斯加" }
    },
    {
      key: "3", name: "故事三 · 赞比亚的预算",
      dark: { label: "到期债单", cap: "预算先还债", img: "images/cards/s3-dark.jpg" },
      light: { label: "减免落地", cap: "诊所排上预算", img: "images/cards/s3-light.jpg" },
      quote: "减免写在纸上，药柜里才有答案。",
      mapText: "从债务重组到财政空间，减免让预算重新有了余地。",
      target: { lon: 28, lat: -15, cn: "赞比亚" }
    },
    {
      key: "4", name: "故事四 · 刚果（金）的矿石",
      dark: { label: "矿石出关", cap: "加工留在别处", img: "images/cards/s4-dark.jpg" },
      light: { label: "本地冶炼", cap: "就业留在矿区", img: "images/cards/s4-light.jpg" },
      quote: "矿石终究会离开，但留下的不只是坑。",
      mapText: "从矿产到本地加工，价值链第一次留在了矿区。",
      target: { lon: 20, lat: -1, cn: "刚果（金）" }
    }
  ];
  var CHINA = { lon: 105, lat: 35, cn: "中国" };

  /* 卡池一共只有八张照片：四个故事各自的「困境」和「改变」。
     每一张都对应某个故事，玩家要自己分辨哪两张属于当前这个故事。 */
  var PHOTOS = [];
  STORIES.forEach(function (s, i) {
    PHOTOS.push({ id: "d" + i, story: i, kind: "dark", label: s.dark.label, cap: s.dark.cap, img: s.dark.img });
    PHOTOS.push({ id: "l" + i, story: i, kind: "light", label: s.light.label, cap: s.light.cap, img: s.light.img });
  });
  var usedPhoto = {};     /* 已经拼对过的照片，不再回到卡池 */

  /* ---------------- DOM ---------------- */
  var sec = document.getElementById("puzzle");
  if (!sec) return;
  var wrap = sec.querySelector(".pz-wrap");
  var poolEl = sec.querySelector("#pzPool");
  var taskEl = sec.querySelector("#pzTask");
  var msgEl = sec.querySelector("#pzMsg");
  var quoteEl = sec.querySelector("#pzQuote");
  var energyEl = sec.querySelector("#pzEnergy");
  var stepEl = sec.querySelector("#pzStep");
  var nextBtn = sec.querySelector("#pzNext");
  var resetBtn = sec.querySelector("#pzReset");
  var svg = sec.querySelector("#pzMap");
  var capEl = sec.querySelector("#pzCaption");
  var finaleEl = sec.querySelector("#pzFinale");
  var againBtn = sec.querySelector("#pzAgain");
  var slots = {
    dark: sec.querySelector('.pz-slot[data-kind="dark"]'),
    light: sec.querySelector('.pz-slot[data-kind="light"]')
  };

  var state = { si: 0, cards: [], sel: null, filled: { dark: null, light: null }, energy: 0, busy: false };
  var drag = null;        // 正在拖的那张

  /* ---------------- 地图 ---------------- */
  var dots = [], targets = [];
  (function buildMap() {
    svg.setAttribute("viewBox", "-26 -6 " + (W + 52) + " " + (H + 12));
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

    var grid = el("g", { class: "pz-grid" });
    for (var lon = -180; lon <= 180; lon += 30)
      grid.appendChild(el("line", { x1: (lon + 180) / 360 * W, y1: 0, x2: (lon + 180) / 360 * W, y2: H, class: lon === 0 ? "major" : "" }));
    for (var lat = -60; lat <= 60; lat += 30)
      grid.appendChild(el("line", { x1: 0, y1: (TOP - lat) / (TOP - BOT) * H, x2: W, y2: (TOP - lat) / (TOP - BOT) * H, class: lat === 0 ? "major" : "" }));
    svg.appendChild(grid);

    svg.appendChild(el("path", { class: "pz-land", d: D.land || "" }));

    /* 极弱暗点：二十处议题坐标 */
    var gl = el("g", { class: "pz-far" });
    (D.issues || []).forEach(function (it) {
      var p = proj(it.lon, it.lat);
      var c = el("circle", { cx: p[0], cy: p[1], r: 2.1, class: "pz-far-dot" });
      gl.appendChild(c); dots.push(c);
    });
    svg.appendChild(gl);

    /* 中国：沉睡 */
    var pc = proj(CHINA.lon, CHINA.lat);
    var china = el("g", { class: "pz-china", id: "pzChina", transform: "translate(" + pc[0] + "," + pc[1] + ")" });
    china.appendChild(el("circle", { r: 12, class: "c-halo" }));
    china.appendChild(el("circle", { r: 3.6, class: "c-core" }));
    var ct = el("text", { x: 12, y: 4, class: "c-lbl" });
    ct.textContent = "中国";
    china.appendChild(ct);
    svg.appendChild(china);

    /* 四个待激活坐标 */
    STORIES.forEach(function (s, i) {
      var p = proj(s.target.lon, s.target.lat);
      var g = el("g", { class: "pz-target", transform: "translate(" + p[0] + "," + p[1] + ")", "data-i": i });
      g.appendChild(el("circle", { r: 14, class: "t-ring" }));
      g.appendChild(el("circle", { r: 3.2, class: "t-core" }));
      var t = el("text", { x: 0, y: -21, class: "t-lbl" });
      t.textContent = i + 1;
      g.appendChild(t);
      svg.appendChild(g);
      targets.push({ g: g, p: p });
    });

    var lg = el("g", { class: "pz-lines" });
    svg.appendChild(lg);
    svg.linesGroup = lg;
  })();

  function screenOf(pt) {
    var m = svg.getScreenCTM(), w = wrap.getBoundingClientRect();
    if (!m) return { x: 0, y: 0 };
    return { x: m.a * pt[0] + m.c * pt[1] + m.e - w.left, y: m.b * pt[0] + m.d * pt[1] + m.f - w.top };
  }

  /* ---------------- 卡池 ---------------- */
  function buildDeck() {
    return PHOTOS.filter(function (p) { return !usedPhoto[p.id]; })
      .sort(function () { return Math.random() - 0.5; });
  }

  function makeCard(c) {
    var n = document.createElement("div");
    n.className = "pz-card";
    n.dataset.id = c.id;
    n.dataset.kind = c.kind;
    n.dataset.story = c.story;
    n.innerHTML =
      '<div class="pz-card-in">' +
        '<div class="c-photo"><div class="c-art"></div></div>' +
        '<div class="c-txt"><b>' + c.label + '</b><span>' + c.cap + '</span></div>' +
      '</div>';
    if (c.img) {
      n.querySelector(".c-art").style.backgroundImage =
        c.img.indexOf("url(") === 0 ? c.img : "url(" + c.img + ")";
    }
    return n;
  }

  function renderDeck() {
    var en0 = document.getElementById("pzEnter");
    if (en0) en0.hidden = true;
    poolEl.innerHTML = "";
    state.cards = [];
    state.sel = null;
    drag = null;
    state.filled = { dark: null, light: null };
    slots.dark.className = "pz-slot"; slots.light.className = "pz-slot";
    slots.dark.innerHTML = '<span class="slot-t"><b>看见前</b> · 没被写进议程</span>';
    slots.light.innerHTML = '<span class="slot-t"><b>看见后</b> · 正在发生的改变</span>';
    quoteEl.classList.remove("on");
    quoteEl.textContent = "";

    buildDeck().forEach(function (c) {
      var n = makeCard(c);
      poolEl.appendChild(n);
      state.cards.push(n);
    });
    taskEl.textContent = STORIES[state.si].name;
    stepEl.textContent = "0" + (state.si + 1);
    [].forEach.call(sec.querySelectorAll(".pz-progress li"), function (li) {
      li.classList.toggle("cur", +li.dataset.i === state.si);
    });
    if (nextBtn) nextBtn.classList.remove("on");
    scatter();
    setMsg("从这堆照片里挑两张：哪一张是当前这个故事的困境，哪一张是改变？");
  }

  function scatter() {
    var list = inPool();
    if (!list.length) return;
    list.forEach(function (c, i) {
      var jx = (Math.random() - 0.5) * 10;
      var jy = (Math.random() - 0.5) * 8;
      var rot = -9 + Math.random() * 18;
      c.dataset.jx = jx; c.dataset.jy = jy; c.dataset.jr = rot;
      c.style.zIndex = 10 + i;
      place(c, jx, jy, rot, 1, 0);
    });
  }

  function inPool() {
    return state.cards.filter(function (c) {
      return c.parentNode === poolEl && c.style.visibility !== "hidden";
    });
  }

  function place(card, x, y, rot, scale, dur) {
    card.style.transition = dur === 0 ? "none" : "transform " + dur + "ms cubic-bezier(.22,.78,.2,1)";
    card.style.transform = "translate(" + x + "px," + y + "px) rotate(" + rot + "deg) scale(" + scale + ")";
  }

  function rest(card) { var x = +card.dataset.jx || 0, y = +card.dataset.jy || 0, r = +card.dataset.jr || 0; return { x: x, y: y, r: r }; }

  function arc(card, from, to, rotA, rotB, sa, sb, dur, lift) {
    card.style.transition = "none";
    return tween(dur, function (t) {
      var x = from.x + (to.x - from.x) * t;
      var y = from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * lift;
      var r = rotA + (rotB - rotA) * t;
      var sc = sa + (sb - sa) * t;
      card.style.transform = "translate(" + x + "px," + y + "px) rotate(" + r + "deg) scale(" + sc + ")";
    }).then(function () {
      card.style.transform = "translate(" + to.x + "px," + to.y + "px) rotate(" + rotB + "deg) scale(" + sb + ")";
    });
  }

  function setMsg(t) {
    if (!msgEl) return;
    msgEl.textContent = t || "";
    msgEl.classList.toggle("on", !!t);
  }

  /* ---------------- 选中 / 拖拽 ---------------- */
  function selectOnly(card) {
    if (state.sel && state.sel !== card) unselect(state.sel);
    state.sel = card;
    card.classList.add("sel");
    card.style.zIndex = 90;
    var p = rest(card);
    place(card, p.x, p.y, 0, 1.04, 260);          /* 原地摆正，边框亮起 */
  }
  function unselect(card) {
    if (!card) return;
    card.classList.remove("sel");
    var p = rest(card);
    place(card, p.x, p.y, p.r, 1, 260);
    if (state.sel === card) state.sel = null;
  }

  function cardPoint(card, ev) {
    /* 把卡片左上角摆到指针的相对位置 */
    var pr = poolEl.getBoundingClientRect();
    var r = card.getBoundingClientRect();
    var scale = 1.08;
    var cw = r.width / (card.dataset.curScale || 1), ch = r.height / (card.dataset.curScale || 1);
    return {
      x: ev.clientX - pr.left - (ev.clientX - r.left) / (card.dataset.curScale || 1) * 0 + 0 - (cw * scale) / 2,
      y: ev.clientY - pr.top - (ch * scale) / 2
    };
  }

  sec.addEventListener("pointerdown", function (e) {
    var card = e.target.closest ? e.target.closest(".pz-card") : null;
    if (!card || state.busy) return;
    if (card.parentNode !== poolEl) return;          /* 已在槽里的不再拖动 */
    e.preventDefault();
    selectOnly(card);
    var p = rest(card);
    drag = { card: card, sx: e.clientX, sy: e.clientY, jx: p.x, jy: p.y, moved: false };
    try { card.setPointerCapture && card.setPointerCapture(e.pointerId); } catch (err) {}
    card.classList.add("dragging");
  });

  sec.addEventListener("pointermove", function (e) {
    if (!drag || state.busy) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    drag.card.style.transition = "none";
    drag.card.style.transform =
      "translate(" + (drag.jx + dx) + "px," + (drag.jy + dy) + "px) rotate(0deg) scale(1.08)";
    highlightSlot(e.clientX, e.clientY);
  });

  sec.addEventListener("pointerup", function (e) {
    if (!drag) return;
    var card = drag.card, moved = drag.moved;
    drag.card.classList.remove("dragging");
    drag = null;
    clearSlotHighlight();
    if (!moved) return;                       /* 只是点了一下：保持选中 */
    var hit = slotUnder(e.clientX, e.clientY);
    if (hit) drop(card, hit);
    else backToPool(card);
  });

  sec.addEventListener("pointercancel", function () {
    if (drag) { var c = drag.card; drag = null; clearSlotHighlight(); c.classList.remove("dragging"); backToPool(c); }
  });

  function slotUnder(cx, cy) {
    var keys = ["dark", "light"];
    for (var i = 0; i < keys.length; i++) {
      var r = slots[keys[i]].getBoundingClientRect();
      if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return keys[i];
    }
    return null;
  }
  function highlightSlot(cx, cy) {
    var k = slotUnder(cx, cy);
    ["dark", "light"].forEach(function (x) { slots[x].classList.toggle("over", x === k); });
  }
  function clearSlotHighlight() {
    ["dark", "light"].forEach(function (x) { slots[x].classList.remove("over"); });
  }

  /* 拖回卡池：抛物线回原位 */
  function backToPool(card) {
    var p = rest(card);
    card.classList.remove("sel");
    if (state.sel === card) state.sel = null;
    var r = card.getBoundingClientRect();
    var cur = parseTranslate(card);
    arc(card, cur, { x: p.x, y: p.y }, 0, p.r, 1.08, 1, 460, 90).then(function () {
      card.style.zIndex = 20;
      setMsg("放回牌堆。");
    });
  }

  function parseTranslate(card) {
    var m = getComputedStyle(card).transform;
    if (!m || m === "none") return { x: 0, y: 0 };
    var v = m.match(/matrix\(([^)]+)\)/);
    if (!v) return { x: 0, y: 0 };
    var n = v[1].split(",").map(Number);
    return { x: n[4], y: n[5] };
  }

  ["dark", "light"].forEach(function (k) {
    slots[k].addEventListener("click", function () {
      if (state.sel && !state.busy && !drag) drop(state.sel, k);
    });
  });
  if (resetBtn) resetBtn.addEventListener("click", function () {
    if (state.sel && !state.busy) backToPool(state.sel);
  });
  poolEl.addEventListener("click", function (e) {
    if (e.target === poolEl && state.sel && !state.busy) backToPool(state.sel);
  });

  /* 四个故事各自的页面（做好的有链接，没做好的给提示） */
  var STORY_URL = ["story01/", "story02/", "story03/", "story04/"];

  var tmr = null;
  function toast(m) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = m; t.classList.add("show");
    clearTimeout(tmr); tmr = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }

  function enterStory(i) {
    var url = STORY_URL[i];
    if (url) { window.location.href = url; return; }
    toast("这一篇还在做，先看别的坐标。");
  }

  /* ---------------- 判定 ---------------- */
  function drop(card, kind) {
    if (!card || state.busy) return;
    if (card.parentNode !== poolEl) return;
    var slot = slots[kind];
    var sameStory = (+card.dataset.story === state.si);

    if (!sameStory || card.dataset.kind !== kind) {
      var msg;
      if (!sameStory) {
        msg = "这张拍的是「" + STORIES[+card.dataset.story].name.replace(/^故事[一二三四] · /, "") +
              "」，不属于当前这个故事。";
      } else if (card.dataset.kind === "light") {
        msg = "这一张是改变，不是困境。";
      } else {
        msg = "这一张是困境本身，不是改变。";
      }
      setMsg(msg);
      slot.classList.add("shake");
      setTimeout(function () { slot.classList.remove("shake"); }, 420);
      backToPool(card);
      return;
    }

    /* 正确：连续飞行入槽（用一张飞行用的影子，原卡留在卡池里当占位，避免重排跳动） */
    state.sel = null;
    state.busy = true;
    card.classList.remove("sel");
    var data = { id: card.dataset.id, story: +card.dataset.story, kind: card.dataset.kind,
                 label: card.querySelector(".c-txt b").textContent,
                 cap: card.querySelector(".c-txt span").textContent,
                 img: card.querySelector(".c-art").style.backgroundImage };
    flyToSlot(card, slot).then(function () {
      var sc = makeCard(data);
      sc.classList.add("in-slot");
      sc.style.opacity = "0";
      slot.appendChild(sc);
      slot.classList.add("filled");
      requestAnimationFrame(function () {
        sc.style.transition = "opacity .2s ease";
        sc.style.opacity = "1";
      });
      state.filled[kind] = card.dataset.kind;
      usedPhoto[data.id] = true;          /* 这张照片以后不再回卡池 */
      state.busy = false;
      if (state.filled.dark && state.filled.light) solved();
      else setMsg(kind === "dark" ? "困境归位。再找一张属于这个故事「正在发生的改变」。" : "改变归位。再找一张属于这个故事的「困境」。");
    });
  }

  /* 从卡池当前位置平滑飞到卡槽，落位后再溶接到「铺满」的样子 */
  function flyToSlot(card, slot) {
    return new Promise(function (done) {
      var from = card.getBoundingClientRect();
      var to = slot.getBoundingClientRect();

      var ghost = document.createElement("div");
      ghost.className = "pz-card pz-ghost";
      ghost.innerHTML = card.innerHTML;
      ghost.style.position = "fixed";
      ghost.style.left = "0px"; ghost.style.top = "0px";
      ghost.style.margin = "0";
      ghost.style.width = from.width + "px";
      ghost.style.setProperty("--cw", from.width + "px");
      ghost.style.transformOrigin = "0 0";
      ghost.style.pointerEvents = "none";
      ghost.style.zIndex = "9999";
      ghost.style.transition = "none";
      document.body.appendChild(ghost);

      /* 原卡隐藏但保留占位，后面的照片不会跳动 */
      card.style.visibility = "hidden";
      card.style.pointerEvents = "none";

      var gr = ghost.getBoundingClientRect();
      var pad = 1;
      var tw = to.width - pad * 2, th = to.height - pad * 2;
      var tx = to.left + pad, ty = to.top + pad;
      var sxT = tw / gr.width, syT = th / gr.height;
      var startT = "translate(" + from.left + "px," + from.top + "px) rotate(0deg)";

      tween(420, function (t) {
        var e = 1 - Math.pow(1 - t, 3);              /* easeOutCubic：起步快、落位稳 */
        var x = from.left + (tx - from.left) * e;
        var y = from.top + (ty - from.top) * e;
        var sx = 1 + (sxT - 1) * e;
        var sy = 1 + (syT - 1) * e;
        ghost.style.transform = "translate(" + x + "px," + y + "px) scale(" + sx + "," + sy + ")";
        ghost.style.opacity = String(t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25 * 0.15);
      }).then(function () {
        ghost.remove();
        done();
      });
    });
  }

  /* ---------------- 通关：能量 → 光球 → 金线 ---------------- */
  function solved() {
    var s = STORIES[state.si];
    state.busy = true;
    quoteEl.textContent = s.quote;
    quoteEl.classList.add("on");
    setMsg("拼对了。");
    var cell = energyEl.children[state.si];
    setTimeout(function () {
      if (cell) cell.classList.add("on");
      orbToChina(cell).then(function () { return chain(s); });
    }, 480);
  }

  function orbToChina(cell) {
    var orb = document.createElement("div");
    orb.className = "pz-orb";
    wrap.appendChild(orb);
    var wr = wrap.getBoundingClientRect();
    var cr = cell ? cell.getBoundingClientRect() : { left: wr.left + 60, top: wr.top + wr.height - 40, width: 40, height: 6 };
    var from = { x: cr.left - wr.left + cr.width / 2, y: cr.top - wr.top };
    var to = screenOf(proj(CHINA.lon, CHINA.lat));

    return tween(1200, function (t) {
      var e = t * t * (3 - 2 * t);
      var x = from.x + (to.x - from.x) * e;
      var y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * 150;
      var sc = 0.7 + 0.7 * Math.sin(Math.PI * e);
      orb.style.transform = "translate(" + (x - 7) + "px," + (y - 7) + "px) scale(" + sc + ")";
    }).then(function () {
      orb.remove();
      document.getElementById("pzChina").classList.add("lit");
      setMsg("聚沙成塔。微弱的诉求，正在汇聚成破局的力量。");
      return wait(360);
    });
  }

  function chain(s) {
    var ti = STORIES.indexOf(s);
    var tp = targets[ti].p;
    var cp = proj(CHINA.lon, CHINA.lat);

    var mx = (cp[0] + tp[0]) / 2, my = (cp[1] + tp[1]) / 2 - Math.abs(tp[0] - cp[0]) * 0.12;
    var d = "M" + cp[0] + " " + cp[1] + " Q" + mx + " " + my + " " + tp[0] + " " + tp[1];
    var path = el("path", { d: d, class: "pz-line" });
    svg.linesGroup.appendChild(path);
    var len = path.getTotalLength();
    path.style.strokeDasharray = len;
    path.style.strokeDashoffset = len;

    /* 沿线暗点：金线经过时被照亮，线过去之后再暗回去 */
    var along = [];
    dots.forEach(function (dot) {
      var x = +dot.getAttribute("cx"), y = +dot.getAttribute("cy");
      var t = projectT(cp, tp, x, y);
      if (t === null) return;
      var px = cp[0] + (tp[0] - cp[0]) * t, py = cp[1] + (tp[1] - cp[1]) * t;
      if (Math.hypot(px - x, py - y) > 78) return;
      along.push({ dot: dot, t: t });
    });

    var dur = 1600;
    return tween(dur, function (t) {
      path.style.strokeDashoffset = String(len * (1 - t));
      along.forEach(function (a) {
        var on = t >= a.t - 0.02 && t <= a.t + 0.16;
        a.dot.classList.toggle("along", on);
      });
    }).then(function () {
      along.forEach(function (a) { a.dot.classList.remove("along"); });
      targets[ti].g.classList.add("lit");
      showCaption(s);
      return wait(1000);
    }).then(function () { finishStory(); });
  }

  function projectT(a, b, x, y) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var L2 = dx * dx + dy * dy;
    if (!L2) return null;
    var t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2;
    if (t < 0.03 || t > 0.97) return null;
    return t;
  }

  function showCaption(s) {
    capEl.classList.remove("idle");
    capEl.innerHTML = '<p class="c1">' + s.mapText + '</p>';
    capEl.classList.add("on");
  }

  function finishStory() {
    state.busy = false;
    var li = sec.querySelector('.pz-progress li[data-i="' + state.si + '"]');
    if (li) li.classList.add("on");
    var en = document.getElementById("pzEnter");
    if (en) {
      en.hidden = false;
      en.textContent = "进入这个故事 →";
      if (STORY_URL[state.si]) en.href = STORY_URL[state.si];
      else en.href = "#";
      en.onclick = STORY_URL[state.si] ? null : function (e) { e.preventDefault(); enterStory(state.si); };
    }
    state.energy++;
    if (state.energy >= STORIES.length) finale();
    else if (nextBtn) {
      nextBtn.classList.add("on");
      nextBtn.textContent = "下一关 →";
    }
  }

  function finale() {
    if (finaleEl) finaleEl.classList.add("on");
    dots.forEach(function (d) { d.classList.add("all"); });
    document.getElementById("pzChina").classList.add("final");
  }

  function nextUnsolved() {
    for (var k = 1; k <= STORIES.length; k++) {
      var id = (state.si + k) % STORIES.length;
      var li = sec.querySelector('.pz-progress li[data-i="' + id + '"]');
      if (li && !li.classList.contains("on")) return id;
    }
    return -1;
  }

  if (nextBtn) nextBtn.addEventListener("click", function () {
    if (state.busy || state.energy >= STORIES.length) return;
    var nxt = nextUnsolved();
    if (nxt < 0) return;
    state.si = nxt;
    nextBtn.classList.remove("on");
    capEl.classList.remove("on");
    renderDeck();
  });

  /* 四个坐标可以自己点：想先拼哪一个就点哪一个 */
  [].forEach.call(sec.querySelectorAll(".pz-progress li"), function (li) {
    li.classList.add("pick");
    li.addEventListener("click", function () {
      if (state.busy) return;
      var i = +li.dataset.i;
      if (li.classList.contains("on")) { enterStory(i); return; }
      state.si = i;
      if (nextBtn) nextBtn.classList.remove("on");
      capEl.classList.remove("on");
      renderDeck();
    });
  });

  /* ---------- 重新体验：把整块还原到最初 ---------- */
  function resetAll() {
    state.si = 0;
    state.energy = 0;
    state.busy = false;
    state.sel = null;
    state.filled = { dark: null, light: null };
    drag = null;
    usedPhoto = {};

    /* 清掉四条金线 */
    if (svg.linesGroup) {
      while (svg.linesGroup.firstChild) svg.linesGroup.removeChild(svg.linesGroup.firstChild);
    }
    /* 暗点、中国、四个坐标、能量条、进度列表全部回到初始 */
    dots.forEach(function (d) { d.classList.remove("all", "along"); });
    var chinaEl = document.getElementById("pzChina");
    if (chinaEl) chinaEl.classList.remove("lit", "final");
    targets.forEach(function (t) { t.g.classList.remove("lit"); });
    [].forEach.call(energyEl.children, function (c) { c.classList.remove("on"); });
    [].forEach.call(sec.querySelectorAll(".pz-progress li"), function (li) { li.classList.remove("on"); });

    if (finaleEl) finaleEl.classList.remove("on");
    var en2 = document.getElementById("pzEnter"); if (en2) en2.hidden = true;
    if (nextBtn) { nextBtn.classList.remove("on"); nextBtn.textContent = "下一关 →"; }
    capEl.classList.remove("on");
    capEl.classList.add("idle");
    capEl.innerHTML = '<p class="c2">拼对两张卡，这里会亮起一条金线。</p>';

    renderDeck();

    /* 回到板块开头，方便再看一遍 */
    var top = sec.getBoundingClientRect().top + window.scrollY - 20;
    window.scrollTo({ top: top, behavior: "smooth" });
    setMsg("重新开始。从这堆照片里挑两张：哪一张是困境，哪一张是改变？");
  }

  if (againBtn) againBtn.addEventListener("click", function () {
    if (state.busy) return;
    resetAll();
  });

  /* ---------------- 初始化 ---------------- */
  window.addEventListener("resize", function () {
    if (!state.cards.length) return;
    if (!state.sel) scatter();
    else {
      var c = state.sel;
      c.classList.remove("sel");
      state.sel = null;
      scatter();
    }
  });

  var io = new IntersectionObserver(function (en) {
    en.forEach(function (e) { if (e.isIntersecting) scatter(); });
  }, { threshold: 0.15 });
  io.observe(sec);

  renderDeck();

  /* 调试接口 */
  window.PUZZLE = {
    pick: function (i) {
      var list = inPool();
      selectOnly(list[i]);
      return list[i].querySelector("b").textContent;
    },
    drop: function (kind, i) {
      var list = inPool();
      drop(list[i], kind);
      return list[i].querySelector("b").textContent;
    },
    solve: function () {
      var si = String(state.si);
      var d = inPool().filter(function (c) { return c.dataset.story === si && c.dataset.kind === "dark"; })[0];
      var l = inPool().filter(function (c) { return c.dataset.story === si && c.dataset.kind === "light"; })[0];
      if (!d || !l) return "no cards";
      selectOnly(d); drop(d, "dark");
      setTimeout(function () { selectOnly(l); drop(l, "light"); }, 650);
      return "ok";
    },
    next: function () { nextBtn && nextBtn.click(); },
    finale: function () { state.energy = STORIES.length; finale(); return "finale"; },
    reset: function () { resetAll(); return "reset"; },
    state: function () { return { si: state.si, energy: state.energy, busy: state.busy }; }
  };
})();
