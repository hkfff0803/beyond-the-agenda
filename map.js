/* ===== 议程之外 · 地图模块（单地图双模式） =====
   依赖 g20-data.js（window.G20DATA）
   - 一个 #stage：亮模式 20 个峰会点（第几届＋主席国主题），暗模式手电筒＋20 处议题
   - 资料卡跟随所点点位；关灯后同一位置切换
*/
(function () {
  "use strict";
  var D = window.G20DATA;
  var NS = "http://www.w3.org/2000/svg";
  var W = 1000, TOP = 84, BOT = -58, H = W * (TOP - BOT) / 360;
  function proj(lon, lat) {
    return [(lon + 180) / 360 * W, (TOP - lat) / (TOP - BOT) * H];
  }
  function el(tag, a) {
    var n = document.createElementNS(NS, tag);
    for (var k in a) n.setAttribute(k, a[k]);
    return n;
  }
  var stage = document.getElementById("stage");
  var mapbox = document.getElementById("mapbox");
  var card = document.getElementById("pcard");
  var cntEl = document.getElementById("counter");
  var modeLabel = document.getElementById("modeLabel");
  var toggleBtn = document.getElementById("toggle");
  var detail = document.getElementById("detail");
  var torch = document.getElementById("torch");
  var hint = document.getElementById("hint");

  var years = D.years.slice();
  var state = { dark: true, year: years[years.length - 1], found: {}, sel: null, hover: null };

  /* ---------- 底图 ---------- */
  document.querySelector(".land").setAttribute("d", D.land);
  (function grid() {
    var g = document.getElementById("grid");
    for (var lon = -180; lon <= 180; lon += 30) {
      var x = (lon + 180) / 360 * W;
      var l = el("line", { x1: x, y1: 0, x2: x, y2: H });
      if (lon === 0) l.setAttribute("class", "major");
      g.appendChild(l);
    }
    for (var lat = -60; lat <= 60; lat += 30) {
      var y = (TOP - lat) / (TOP - BOT) * H;
      var l2 = el("line", { x1: 0, y1: y, x2: W, y2: y });
      if (lat === 0) l2.setAttribute("class", "major");
      g.appendChild(l2);
    }
  })();

  /* ---------- 亮：峰会点（圆点＋常显标签：第几届 / 主席国主题） ---------- */
  var lightPts = [];
  var SCALE = {
    "预警窗口": "约 26 亿人（全球约 1/3 人口）未被早期预警覆盖（WMO，2023）",
    "小岛屿存续": "39 国、约 6500 万人（AOSIS）",
    "清洁炊事": "约 21 亿人无清洁炊事条件（IEA，2023）",
    "财政空间": "约 33 亿人所在国偿债支出超过卫生与教育（UNDP，2023）",
    "偿债支出": "约 2,100 万人（赞比亚全国，世行 2023）",
    "本地加工": "约 1.0 亿人（刚果（金）全国，世行 2023）",
    "小农户": "约 3,000 万人（马达加斯加全国，世行 2023）",
    "化肥": "约 19 亿人（南亚，世行 2023）",
    "粮食损失": "约 7.35 亿人面临饥饿（FAO，2023）",
    "适应资金": "约 1.5 亿人（非洲之角，世行 2023）",
    "损失与损害": "39 个小岛屿国家、约 6500 万人（AOSIS）",
    "荒漠化": "约 3 亿人（萨赫勒，世行 2023）",
    "数字鸿沟": "约 26 亿人未接入互联网（ITU，2023）",
    "能源可及": "约 6.85 亿人无电可用（IEA 等，2024）",
    "卫生人力": "约 5 亿人（东非，世行 2023）所在区域卫生人力缺口约 1000 万（WHO）",
    "结核与疟疾": "全球每年约 1080 万例结核（WHO，2024）",
    "抗微生物耐药": "每年约 127 万人直接死于耐药感染（Lancet，2022）",
    "护理经济": "全球约 6.06 亿劳动年龄人口需照护（ILO，2018）",
    "水与卫生": "约 22 亿人缺乏安全饮水（JMP，2022）",
    "流离失所": "约 1.2 亿人被迫流离失所（UNHCR，2024）",
  };
  var LABEL = {
    1: [12, 14, "start"], 2: [-12, -2, "end"], 3: [-12, -6, "end"], 4: [0, -26, "middle"],
    5: [12, 4, "start"], 6: [-12, 4, "end"], 7: [-12, -2, "end"], 8: [0, -26, "middle"],
    9: [-12, -2, "end"], 10: [12, -2, "start"], 11: [12, 8, "start"], 12: [0, -26, "middle"],
    13: [-12, 2, "end"], 14: [12, -12, "start"], 15: [12, 2, "start"], 16: [14, 12, "start"],
    17: [0, 24, "middle"], 18: [0, -26, "middle"], 19: [12, 2, "start"], 20: [12, 2, "start"]
  };
  (function light() {
    var g = document.getElementById("layerLight");
    D.summits.forEach(function (s, i) {
      var p = proj(s.lon, s.lat);
      var node = el("g", { "class": "sp", transform: "translate(" + p[0].toFixed(1) + "," + p[1].toFixed(1) + ")",
        tabindex: "0", role: "button",
        "aria-label": "第 " + s.no + " 届，" + s.city + "，主席国主题 " + s.theme });
      var inner = el("g", { "class": "inner" });
      inner.appendChild(el("circle", { "class": "hit", r: 14 }));
      inner.appendChild(el("circle", { "class": "ring", r: 6.6 }));
      inner.appendChild(el("circle", { "class": "dot2", r: 2.4 }));
      node.appendChild(inner);
      var item = { node: node, s: s, x: p[0], y: p[1] };
      node.addEventListener("click", function () { openSummit(s, item); });
      node.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSummit(s, item); }
      });
      g.appendChild(node);
      lightPts.push(item);
    });
    layoutLabels(g);
  })();

  /* ---------- 常显标签：按地理位置手工指定方位 ---------- */

  function layoutLabels(g) {
    lightPts.forEach(function (P) {
      var s = P.s;
      var cfg = LABEL[s.no] || [12, 2, "start"];
      var dx = cfg[0], dy = cfg[1], anc = cfg[2];
      var theme = s.theme.length > 10 ? s.theme.slice(0, 10) + "…" : s.theme;
      var lx = P.x + dx, ly = P.y + dy;

      var grp = el("g", { "class": "lbl" });
      var t1 = el("text", { "class": "l1", x: lx, y: ly, "text-anchor": anc });
      t1.textContent = "第" + s.no + "届";
      var t2 = el("text", { "class": "l2", x: lx, y: ly + 9, "text-anchor": anc });
      t2.textContent = theme;
      grp.appendChild(t2); grp.appendChild(t1);
      g.appendChild(grp);

      var nearX = anc === "start" ? lx - 2 : anc === "end" ? lx + 2 : lx;
      var nearY = ly - 4;
      if (Math.hypot(nearX - P.x, nearY - P.y) > 16) {
        var ln = el("line", { "class": "leader", x1: P.x, y1: P.y, x2: nearX, y2: nearY });
        g.insertBefore(ln, grp);
      }
      P.lbl = grp;
    });
  }

  /* ---------- 入场动画 ---------- */
  function play() {
    lightPts.forEach(function (n) { n.node.classList.remove("on", "sel"); if (n.lbl) n.lbl.classList.remove("on"); });
    cntEl.textContent = "0 / " + lightPts.length;
    lightPts.forEach(function (n, i) {
      setTimeout(function () {
        n.node.classList.add("on");
        if (n.lbl) n.lbl.classList.add("on");
        cntEl.textContent = (i + 1) + " / " + lightPts.length;
      }, 140 + i * 58);
    });
  }

  /* ---------- 跟点资料卡 ---------- */
  function placeCard(item) {
    var cs = getComputedStyle(card);
    if (cs.position === "fixed") { card.style.left = ""; card.style.top = ""; return; }
    var box = document.getElementById("mapbox");
    var sw = stage.clientWidth, sh = stage.clientHeight;
    var offTop = stage.offsetTop, offLeft = 0;
    var px = (item.x / 1000) * sw;
    var py = (item.y / 394) * sh + offTop;
    var sRect = { width: sw, height: sh };
    var cw = card.offsetWidth || 320, ch = card.offsetHeight || 260;
    card.classList.remove("arrow-left", "arrow-right", "arrow-top");
    var left, top;
    if (px + 26 + cw < sRect.width - 12) {
      left = px + 26; card.classList.add("arrow-left");
    } else if (px - 26 - cw > 12) {
      left = px - 26 - cw; card.classList.add("arrow-right");
    } else {
      left = Math.min(Math.max(12, px - cw / 2), sRect.width - cw - 12);
      card.classList.add("arrow-top");
    }
    top = py - 30;
    if (card.classList.contains("arrow-top")) top = py + 22;
    var boxH = box.clientHeight, boxW = box.clientWidth;
    top = Math.min(Math.max(offTop + 8, top), boxH - ch - 8);
    left = Math.min(Math.max(8, left), boxW - cw - 8);
    card.style.left = left + "px";
    card.style.top = top + "px";
  }

  function openSummit(s, item) {
    var node = item.node || item;
    if (state.sel) state.sel.classList.remove("sel");
    state.sel = node; node.classList.add("sel");
    state.selItem = item;
    document.getElementById("pno").textContent = "第 " + s.no + " 届 / " + s.dates.slice(0, 4);
    var h = "";
    h += "<h3>" + s.city + "</h3>";
    h += '<div class="meta">' + s.dates + "　·　" + s.country + "　·　主席国 " + s.host +
         (s.note ? "　·　" + s.note : "") + "</div>";
    h += '<div class="theme"><b>主席国主题</b>' + s.theme + "</div>";
    h += '<div class="lab">四个核心议题</div><div class="tags">';
    s.topics.forEach(function (t) {
      h += '<span class="tag">' + t.cn + "<i>" + (t.domain || "") + "</i></span>";
    });
    h += "</div>";
    h += '<div class="doc">' + s.doc + "<br>" +
         '<a href="' + s.url + '" target="_blank" rel="noopener">查看宣言原文 →</a></div>';
    document.getElementById("pbody").innerHTML = h;
    card.classList.add("on");
    requestAnimationFrame(function () { placeCard(item); });
  }
  function closeCard() {
    card.classList.remove("on");
    if (state.sel) state.sel.classList.remove("sel");
    state.sel = null;
  }
  document.getElementById("pclose").addEventListener("click", closeCard);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeCard(); });

  /* ---------- 暗：议题点（局部坐标微调，避免挤压） ---------- */
  var NUDGE = {
    "财政空间": [4, 3], "偿债支出": [-5, -4],
    "化肥": [4, -4], "水与卫生": [-6, -3], "结核与疟疾": [5, 2],
    "清洁炊事": [-4, 4], "能源可及": [5, 4], "本地加工": [-3, -4],
    "小岛屿存续": [-4, 4], "损失与损害": [5, -3],
    "卫生人力": [4, 3], "适应资金": [-4, 3]
  };
  var darkPts = [];
  (function dark() {
    var g = document.getElementById("layerDark");
    D.issues.forEach(function (it, i) {
      var nd = NUDGE[it.cn] || null;
      var p = proj(it.lon + (nd ? nd[0] : 0), it.lat + (nd ? nd[1] : 0));
      var node = el("g", { "class": "ip", transform: "translate(" + p[0].toFixed(1) + "," + p[1].toFixed(1) + ")",
        tabindex: "0", role: "button",
        "aria-label": it.cn + "，" + (it.state || "") + "，" + (it.total || 0) + " 次" });
      var halo = el("circle", { "class": "halo", r: 9 });
      var core = el("circle", { "class": "core", r: 3.2 });
      var rightSide = p[0] < 800;
      var nm = el("text", { "class": "nm", x: rightSide ? 8 : -8, y: 3.2,
        "text-anchor": rightSide ? "start" : "end" });
      nm.textContent = it.cn;
      node.appendChild(halo); node.appendChild(core); node.appendChild(nm);
      node.addEventListener("focus", function () { state.hover = darkPts[i]; fillDetail(darkPts[i]); });
      g.appendChild(node);
      darkPts.push({ it: it, node: node, halo: halo, core: core, name: nm, x: p[0], y: p[1] });
    });
  })();

  function cnt(it, y) { return (it.counts && it.counts[years.indexOf(y)]) || 0; }
  function bright(it, y) {
    var c = cnt(it, y);
    return c === 0 ? 0.13 : Math.min(1, 0.45 + c * 0.1);
  }
  function paintDark() {
    darkPts.forEach(function (n) {
      var b = bright(n.it, state.year);
      var lit = isLit(n);
      n.node.classList.toggle("lit", lit);
      n.core.style.opacity = Math.max(lit ? 0.95 : 0, 0.16 + b * 0.72).toFixed(2);
      n.halo.style.opacity = lit ? "0.8" : 0;
      n.name.style.opacity = lit ? "1" : 0;
    });
  }
  var gateOn = false;          /* 照到足够多之后，"已经有人在做事"的坐标亮起来 */
  function isLit(n) { return gateOn && !!n.it.story; }

  function gate() {
    var n = Object.keys(state.found).length;
    var go = document.getElementById("hmGo");
    var was = gateOn;
    gateOn = n >= 3;
    if (go) go.classList.toggle("on", gateOn);
    if (gateOn !== was) paintDark();
  }

  function lightClock() {
    if (state.dark) {
      cntEl.textContent = "照到 " + Object.keys(state.found).length + " / " + darkPts.length;
      gate();
    } else {
      cntEl.textContent = lightPts.filter(function (n) { return n.node.classList.contains("on"); }).length +
        " / " + lightPts.length;
    }
  }

  /* ---------- 手电筒 ---------- */
  function move(e) {
    if (!state.dark) return;
    var r = stage.getBoundingClientRect();
    var cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    var cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
    torch.style.setProperty("--tx", cx + "px");
    torch.style.setProperty("--ty", cy + "px");
    if (!hint.classList.contains("off")) hint.classList.add("off");
    var sx = cx / r.width * W, sy = cy / r.height * H, near = null, nd = 1e9;
    darkPts.forEach(function (n) {
      var d = Math.hypot(n.x - sx, n.y - sy), reach = 56, k = Math.max(0, 1 - d / reach);
      var b = bright(n.it, state.year);
      var lit = isLit(n);
      var ho = k * 0.9 * (0.4 + b);
      var no = k > 0.36 ? Math.min(1, (k - 0.36) * 2.2) : 0;
      n.halo.style.opacity = (lit ? Math.max(0.75, ho) : ho).toFixed(2);
      n.name.style.opacity = (lit ? Math.max(0.85, no) : no).toFixed(2);
      if (d < nd) { nd = d; near = n; }
    });
    if (nd < 74 && near) {
      if (state.hover !== near) { state.hover = near; fillDetail(near); }
      detail.classList.add("on");
      if (!state.found[near.it.no]) { state.found[near.it.no] = true; lightClock(); }
    } else {
      state.hover = null; detail.classList.remove("on"); resetDetail();
    }
  }
  stage.addEventListener("mousemove", move);
  stage.addEventListener("touchmove", function (e) { move(e); }, { passive: true });
  stage.addEventListener("mouseleave", function () {
    if (!state.dark) return;
    paintDark();
    state.hover = null; detail.classList.remove("on"); resetDetail();
  });

  /* ---------- 详情条 ---------- */
  function resetDetail() {
    document.getElementById("i-tag").textContent = "—";
    document.getElementById("i-name").textContent = "把光移到地图上";
    document.getElementById("i-en").textContent = "—";
    document.getElementById("i-desc").textContent = "—";
    document.getElementById("i-scale").textContent = "—";
    document.getElementById("i-spark").innerHTML = "";
  }
  function fillDetail(n) {
    var it = n.it, y = state.year;
    document.getElementById("i-tag").textContent = "ISSUE " + String(it.no).padStart(2, "0") + " / " + it.region;
    document.getElementById("i-name").textContent = it.cn;
    document.getElementById("i-en").textContent = it.en;
    document.getElementById("i-desc").textContent = it.desc;
    document.getElementById("i-scale").textContent = SCALE[it.cn] || it.scale;
    spark(it, y);
  }
  function spark(it, y) {
    var svg = document.getElementById("i-spark");
    svg.innerHTML = "";
    var max = 1;
    years.forEach(function (yy) { max = Math.max(max, cnt(it, yy)); });
    var step = 150 / (years.length - 1), pts = [];
    years.forEach(function (yy, i) {
      pts.push([i * step, 50 - cnt(it, yy) / max * 44]);
    });
    svg.appendChild(el("path", {
      d: "M" + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" L"),
      fill: "none", stroke: "#E9C583", "stroke-width": "1.3"
    }));
    var idx = years.indexOf(y);
    if (idx >= 0) svg.appendChild(el("circle", { cx: pts[idx][0], cy: pts[idx][1], r: 2.6, fill: "#F7E6C2" }));
  }

  /* ---------- 模式切换 ---------- */
  function setMode(dark) {
    state.dark = dark;
    mapbox.classList.toggle("mode-dark", dark);
    toggleBtn.textContent = dark ? "开灯" : "关灯";
    modeLabel.innerHTML = dark ? "光所不及的暗角" : "聚光灯下的版图";
    closeCard();
    if (dark) {
      detail.classList.remove("on"); resetDetail();
      paintDark(); lightClock();
    } else {
      state.hover = null; detail.classList.remove("on"); resetDetail();
      play();
    }
  }
  toggleBtn.addEventListener("click", function () { setMode(!state.dark); });
  var replayBtn = document.getElementById("replay");
  if (replayBtn) replayBtn.addEventListener("click", function () {
    if (state.dark) {
      state.found = {}; gateOn = false; paintDark(); lightClock();
    } else play();
  });

  /* ---------- 四个坐标：图片打底，文字压在图上 ---------- */
  var tmr = null;
  function toast(m) {
    var t = document.getElementById("toast");
    t.textContent = m; t.classList.add("show");
    clearTimeout(tmr); tmr = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }
  (function stories() {
    var g = document.getElementById("storyGrid");
    if (!g) return;
    var S = [
      { k: "01", cn: "风暴来临之前", loc: "太平洋岛国", sub: "灾害预警与社区韧性",
        txt: "预警系统在首都有效，到外岛就断了。从监测到「最后一公里」，决定了风暴来临前几小时里，人能不能撤出去。",
        meta: "early warning · 20 届提及 10 次", tag: "气候 · 预警", hue: "a" },
      { k: "02", cn: "一块稻田背后", loc: "马达加斯加", sub: "小农户与农业技术",
        txt: "良种和栽培技术都在示范田里，农户拿不到。产量差距不在种子，而在推广体系与信贷能不能到达小农。",
        meta: "smallholder · 20 届提及 10 次", tag: "粮食 · 技术", hue: "b" },
      { k: "03", cn: "还债之后", loc: "赞比亚", sub: "债务压力与公共发展空间",
        txt: "债务处理被写了四十次，减免落地用了两年。预算里先还债，诊所与教室排在后面。",
        meta: "debt treatment 40 次 / fiscal space 5 次", tag: "债务 · 预算", hue: "c" },
      { k: "04", cn: "矿石离开之后", loc: "刚果（金）", sub: "关键矿产与本地价值留存",
        txt: "钴离开矿区，加工与就业留在别处。关键矿产在 2025 年出现十次，「收益分配」一次也没有。",
        meta: "critical minerals 15 次 / benefit sharing 0 次", tag: "矿产 · 价值链", hue: "d" }
    ];
    g.className = "storywall";
    S.forEach(function (s, i) {
      var a = document.createElement("article");
      a.className = "panel hue-" + s.hue + (i % 2 ? " alt" : "");
      a.tabIndex = 0;
      a.innerHTML =
        '<div class="bg" aria-hidden="true"></div>' +
        '<div class="scrim" aria-hidden="true"></div>' +
        '<div class="big-no" aria-hidden="true">' + s.k + '</div>' +
        '<div class="inner">' +
          '<div class="meta-top"><span class="tag">' + s.tag + '</span>' +
            '<span class="story">STORY ' + s.k + '</span></div>' +
          '<h3>' + s.cn + '</h3>' +
          '<div class="loc">' + s.loc + ' · ' + s.sub + '</div>' +
          '<p>' + s.txt + '</p>' +
          '<div class="foot"><span>' + s.meta + '</span>' +
            '<span class="go">开始体验<i>→</i></span></div>' +
        '</div>';
      a.addEventListener("click", function () { toast("故事页将在下一阶段接入：" + s.cn); });
      g.appendChild(a);
    });
  })();

  /* ---------- 尺寸变化重算卡片 ---------- */
  window.addEventListener("resize", function () {
    if (state.selItem && card.classList.contains("on")) placeCard(state.selItem);
  });

  /* ---------- 对外接口 ---------- */
  /* ---------- 首屏：胶片带（两条，反向滚动） ---------- */
  (function hero() {
    var wrap = document.getElementById("heroStrip");
    if (!wrap) return;

    var CAPS = [
      "2008 · 华盛顿", "2009 · 伦敦", "2010 · 首尔", "2016 · 杭州",
      "2022 · 巴厘岛", "2025 · 约翰内斯堡"
    ];
    var root = getComputedStyle(document.documentElement);
    var slots = [];
    for (var i = 1; i <= 6; i++) {
      var v = (root.getPropertyValue("--h" + i) || "").trim();
      slots.push({ src: (v && v.indexOf("url(") === 0) ? v : "", cap: CAPS[i - 1] || "" });
    }

    function makeFrame(o, k) {
      var f = document.createElement("div");
      f.className = "frame" + (o.src ? "" : " no-img");
      if (o.src) f.style.backgroundImage = o.src;
      var b = document.createElement("b");
      b.textContent = String(k + 1).padStart(2, "0");
      var sp = document.createElement("span");
      sp.textContent = o.src ? o.cap : "图片位";
      f.appendChild(b); f.appendChild(sp);
      return f;
    }

    function buildRow(list, rev) {
      var row = document.createElement("div");
      row.className = "strip-row" + (rev ? " rev" : "");

      /* 整条（齿孔＋画面＋齿孔）作为一个整体滚动，齿孔才会跟着图片走 */
      var track = document.createElement("div");
      track.className = "strip-track";

      var perfTop = document.createElement("div");
      perfTop.className = "perf";
      var frames = document.createElement("div");
      frames.className = "frames";

      [0, 1].forEach(function () {
        list.forEach(function (o, k) { frames.appendChild(makeFrame(o, k)); });
      });

      track.appendChild(perfTop);
      track.appendChild(frames);
      row.appendChild(track);
      wrap.appendChild(row);
    }

    buildRow(slots, false);
    buildRow(slots.slice().reverse(), true);

    var filled = slots.filter(function (o) { return o.src; }).length;
    var capEl = document.getElementById("heroCap");
    var numEl = document.getElementById("heroNum");
    if (capEl) capEl.textContent = filled ? "往届 G20 峰会现场" : "往届 G20 峰会现场 · 待配置图片";
    if (numEl) numEl.textContent = String(filled || slots.length);

    /* 星尘 */
    var c = document.getElementById("heroDust");
    if (!c) return;
    var ctx = c.getContext("2d"), W2 = 0, H2 = 0, pts = [];
    function fit() {
      var r = c.parentNode.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W2 = c.width = Math.max(1, r.width * dpr); H2 = c.height = Math.max(1, r.height * dpr);
      c.style.width = r.width + "px"; c.style.height = r.height + "px";
      pts = [];
      var n = Math.round(r.width * r.height / 13000);
      for (var k = 0; k < n; k++) {
        pts.push({
          x: Math.random() * W2, y: Math.random() * H2,
          r: (Math.random() * 1.1 + 0.25) * dpr,
          vy: -(Math.random() * 0.14 + 0.03) * dpr,
          vx: (Math.random() - 0.5) * 0.05 * dpr,
          a: Math.random() * 0.3 + 0.06
        });
      }
    }
    function loop() {
      ctx.clearRect(0, 0, W2, H2);
      for (var k = 0; k < pts.length; k++) {
        var q = pts[k];
        q.y += q.vy; q.x += q.vx;
        if (q.y < -4) { q.y = H2 + 4; q.x = Math.random() * W2; }
        ctx.beginPath();
        ctx.fillStyle = "rgba(243,239,230," + q.a + ")";
        ctx.arc(q.x, q.y, q.r, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame(loop);
    }
    fit(); loop(); window.addEventListener("resize", fit);
  })();

  /* ---------- 暗场星尘 ---------- */
  (function dust() {
    var c = document.getElementById("dust");
    if (!c) return;
    var ctx = c.getContext("2d"), W2 = 0, H2 = 0, pts = [];
    function fit() {
      var r = c.parentNode.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W2 = c.width = Math.max(1, r.width * dpr); H2 = c.height = Math.max(1, r.height * dpr);
      c.style.width = r.width + "px"; c.style.height = r.height + "px";
      pts = [];
      var n = Math.round(r.width * r.height / 5200);
      for (var i = 0; i < n; i++) {
        pts.push({ x: Math.random() * W2, y: Math.random() * H2,
          r: (Math.random() * 1.2 + 0.3) * dpr,
          vy: (Math.random() * 0.18 + 0.04) * dpr,
          vx: (Math.random() - 0.5) * 0.08 * dpr,
          a: Math.random() * 0.5 + 0.15 });
      }
    }
    function loop() {
      ctx.clearRect(0, 0, W2, H2);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.y -= p.vy; p.x += p.vx;
        if (p.y < -4) { p.y = H2 + 4; p.x = Math.random() * W2; }
        ctx.beginPath();
        ctx.fillStyle = "rgba(233,197,131," + p.a + ")";
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
      }
      requestAnimationFrame(loop);
    }
    fit(); loop();
    window.addEventListener("resize", fit);
  })();

  /* ---------- 序章：三屏递进（滚动驱动） ---------- */
  function initPrologue() {
    var sec = document.getElementById("prologue");
    if (!sec) return;
    var land = sec.querySelector(".pl-land");
    var dotsG = sec.querySelector(".pl-dots");
    var beats = [].slice.call(sec.querySelectorAll(".beat"));
    var rail = [].slice.call(sec.querySelectorAll(".pl-rail i"));
    var cue = sec.querySelector(".pl-cue");
    var shotBg = document.getElementById("plShotBg");
    var hasShot = false;
    if (shotBg) {
      var sbg = (window.getComputedStyle(shotBg).backgroundImage || "none");
      hasShot = sbg.indexOf("url(") >= 0;
      shotBg.classList.toggle("no-img", !hasShot);
    }
    if (!land || !dotsG) return;

    land.setAttribute("d", D.land);

    /* 经纬网：让底图更像一张图，而不是一块灰 */
    (function graticule() {
      var g = document.createElementNS(NS, "g");
      g.setAttribute("class", "pl-grid");
      var k;
      for (k = -180; k <= 180; k += 30) {
        var x = (k + 180) / 360 * W;
        var ln = el("line", { x1: x, y1: 0, x2: x, y2: H });
        if (k === 0) ln.setAttribute("class", "major");
        g.appendChild(ln);
      }
      for (k = -60; k <= 60; k += 30) {
        var y = (TOP - k) / (TOP - BOT) * H;
        var ln2 = el("line", { x1: 0, y1: y, x2: W, y2: y });
        if (k === 0) ln2.setAttribute("class", "major");
        g.appendChild(ln2);
      }
      land.parentNode.insertBefore(g, land);
    })();

    /* 光点：细环 + 小芯，同色（朱红），不用模糊光晕 */
    var dots = [];
    D.summits.forEach(function (s, i) {
      var q = proj(s.lon, s.lat);
      var g = el("g", { transform: "translate(" + q[0].toFixed(1) + "," + q[1].toFixed(1) + ")" });
      var halo = el("circle", { "class": "halo", r: 5.5 }); /* 外环 */
      var core = el("circle", { "class": "core", r: 1.7 }); /* 内芯 */
      g.appendChild(halo); g.appendChild(core);
      dotsG.appendChild(g);
      dots.push({ g: g, halo: halo, core: core });
    });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      beats.forEach(function (b) { b.classList.add("on"); });
      dots.forEach(function (d) { d.core.style.opacity = 1; d.halo.style.opacity = 0.85; });
      return;
    }

    function smooth(a, b, x) {
      x = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return x * x * (3 - 2 * x);
    }

    var ticking = false;
    function frame() {
      var r = sec.getBoundingClientRect();
      var total = sec.offsetHeight - window.innerHeight;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;

      /* 五屏阈值 */
      var cuts = [0.19, 0.40, 0.61, 0.82];
      var idx = 0;
      for (var k = 0; k < cuts.length; k++) if (p >= cuts[k]) idx = k + 1;
      beats.forEach(function (b, i) { b.classList.toggle("on", i === idx); });
      rail.forEach(function (x, i) { x.classList.toggle("on", i === idx); });
      if (sec) sec.setAttribute("data-beat", idx + 1);
      if (shotBg) shotBg.classList.toggle("on", idx === 0);
      /* 第 1 屏照片层覆盖地图；其余屏正常显示 */
      var hideMap = idx === 0;
      if (land) land.style.opacity = hideMap ? 0 : 1;
      if (dotsG) dotsG.style.opacity = hideMap ? 0 : 1;

      /* 点：第 2 屏亮起，第 3 屏暗下 */
      var dim = 1 - smooth(0.40, 0.54, p) * 0.88;
      dots.forEach(function (d, i) {
        var t0 = 0.19 + i * 0.008;
        var local = smooth(t0, t0 + 0.07, p);
        var v = local * dim;
        d.core.style.opacity = v.toFixed(3);
        d.halo.style.opacity = (v * 0.85).toFixed(3);
      });

      if (cue) cue.style.opacity = p > 0.9 ? 0 : 1;
    }

    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { frame(); ticking = false; });
    }, { passive: true });
    window.addEventListener("resize", frame);
    frame();
  }

  window.G20Map = {
    replay: play,
    open: function (no) {
      var s = D.summits.filter(function (x) { return x.no === Number(no); })[0];
      var item = lightPts[Number(no) - 1];
      if (s && item) openSummit(s, item);
    },
    close: closeCard,
    mode: setMode
  };

  initPrologue();
  setMode(true);
})();
