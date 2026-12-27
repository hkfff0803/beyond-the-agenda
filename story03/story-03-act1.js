(() => {
  "use strict";
  const game = document.querySelector(".ledger-game");
  const work = game.querySelector(".ledger-work");
  const progress = game.querySelector(".ledger-progress");
  const feedback = game.querySelector(".ledger-feedback");
  const entry = document.querySelector(".ledger-entry");
  const folder = "assets/story-03/act1/";
  const years = ["2005", "2011", "2012–2015", "2020", "2021"];
  const titles = ["一笔旧账", "铜价回落", "借钱越来越贵", "利息到期了", "向谁借的钱？"];
  const stories = [
    "这一年，一批债权人同意减免赞比亚的旧债。原来约定要还的钱，有很大一部分可以从账上划掉了。",
    "同样卖出一车铜，价格低了，矿企赚的钱就少了。政府从矿业收税也会受影响。",
    "赞比亚三次向国际投资者借钱，一共借来 30 亿美元。三笔钱的利率一次比一次高。",
    "疫情期间，再借到美元变得困难。11 月 13 日，宽限期结束，赞比亚仍没能付出一笔债券利息。",
    "把账簿翻到 2021 年 6 月。除了买债券的投资者，赞比亚还向外国政府和银行等借了钱。"
  ];
  const rates = [5.375, 8.5, 8.97];
  let rateIndex = 0;
  let revealed = false;
  let index = 0;
  let mode = "pages";
  let turnFrame = 0;
  let leaf = null;
  let turning = false;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const soundToggle = document.getElementById("soundToggle");
  const cues = new Map();
  const button = (label, action, extra = "") => '<button type="button" data-action="' + action + '" ' + extra + '>' + label + '</button>';

  function playCue(name) {
    if (soundToggle.getAttribute("aria-pressed") !== "true") return;
    if (!cues.has(name)) {
      const audio = new Audio(folder + name + ".wav");
      audio.volume = .7;
      cues.set(name, audio);
    }
    const audio = cues.get(name);
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
  soundToggle.addEventListener("click", () => {
    if (soundToggle.getAttribute("aria-pressed") === "false") {
      for (const audio of cues.values()) audio.pause();
    }
  });

  function announce(message) {
    feedback.textContent = message;
  }

  function openReport(scroll) {
    document.dispatchEvent(new CustomEvent("story03:act-complete", { detail: { act: 1, scroll } }));
  }

  function start() {
    cancelAnimationFrame(turnFrame);
    clearPreview();
    turning = false;
    game.hidden = false;
    mode = "pages";
    index = 0;
    revealed = false;
    rateIndex = 0;
    playCue("page-turn");
    render(true);
    game.scrollIntoView({ block: "start" });
  }

  function render(focus = false) {
    announce("");
    progress.innerHTML = years.map((year, i) => {
      const current = mode === "pages" && i === index;
      const read = i < index || mode === "summary";
      return '<li ' + (current ? 'aria-current="step"' : "") + ' data-done="' + read + '">' + year + '</li>';
    }).join("");

    if (mode !== "pages") {
      work.innerHTML = `
        <div class="ledger-cover-stage">
          <img src="${folder}ledger-closed.webp" alt="">
          <div>
            <p class="ledger-label">2021 年 6 月 · 财政部口径</p>
            <h3 tabindex="-1">129.1 亿美元</h3>
            <p>钱从哪里借来，又花在了哪里？</p>
            ${button("继续阅读 · 一本账 ↓", "read") + button("再翻一次", "restart", 'class="ledger-quiet"')}
          </div>
        </div>`;
    } else {
      work.innerHTML = `
        <div class="ledger-spread">
          ${pageMarkup(index)}
        </div>
        <div class="ledger-pagination">
          ${button("← 上一页", "prev", index === 0 ? "disabled" : "")}
          <span>${(revealed || index > 0) && index < 4 ? "点按翻页，或向左拖动翻页键" : ""}</span>
          ${button(index === 4 ? "合上账簿 →" : "翻页 →", "next", index === 0 && !revealed ? "disabled" : "")}
        </div>`;
      if (index === 0 && !revealed) initScratch();
      if (index === 2) initComparison();
      if (index === 3) playCue("stamp");
      attachTurnGesture();
    }
    if (focus) {
      const heading = work.querySelector("h3");
      heading.focus({ preventScroll: true });
      if (mode === "summary") heading.scrollIntoView({ block: "nearest" });
    }
  }

  function pageMarkup(page) {
    return `
          <article class="ledger-context">
            <p class="ledger-label">档案 0${page + 1} / 05</p>
            <h3 tabindex="-1">${years[page]}</h3>
            <h4>${titles[page]}</h4>
            <p>${stories[page]}</p>
            ${page === 1 ? '<figure><img src="assets/story-03/act1/nchanga-2008.webp" alt="恩昌加铜矿"><figcaption>资料照片 · 2008 年，BlueSalo 摄。出处见本幕报道。</figcaption></figure>' : ""}
          </article>
          <div class="ledger-task">
            ${taskMarkup(page)}
          </div>`;
  }

  function taskMarkup(page) {
    if (page === 0) {
      if (revealed) return '<div class="ledger-result"><strong>旧债大幅减免</strong><p>旧债少了，修路和供电仍要花钱。往后的开支，得靠往后的收入来付。</p></div>';
      return `<h4>擦去旧账上的墨迹</h4>
        <div class="ledger-scratch" tabindex="0" role="group" aria-label="按住来回擦拭，或按住空格键擦去墨迹">
          <span>旧债大幅减免</span>
          <canvas aria-hidden="true" width="480" height="200"></canvas>
        </div>
        <p class="ledger-hint">按住墨迹来回擦，或聚焦账页后按住空格键。</p>`;
    }
    if (page === 1) return `<h4>开支从哪里来？</h4>
      <p>修路、建电站要先付工程款，等到通车、发电却要好几年。</p>
      <p>赞比亚选择先借钱。工程可以开工，往后每年也多了一笔要付的利息。</p>`;
    if (page === 2) return `<h4>同样借 1,000 美元</h4>
      <p class="ledger-note">按三笔债券的票面年利率，分别算一年的利息。</p>
      <div class="loan-years">${rates.map((rate, i) =>
        '<button type="button" data-rate="' + i + '" aria-pressed="' + (rateIndex === i) + '">' + [2012,2014,2015][i] + '<small>' + rate + '%</small></button>'
      ).join("")}</div>
      <div class="loan-meter" aria-hidden="true"><i style="width:${rates[rateIndex] * 10}%"></i></div>
      <output class="loan-cost" aria-live="polite">${costText()}</output>
      <p class="ledger-hint">换个年份，看看同一笔钱要多付多少利息。</p>`;
    if (page === 3) return `<div class="ledger-result ledger-payment-result">
      <p class="ledger-label">2020.11.13 · 应付利息</p>
      <h4>4,250 万美元</h4>
      <strong>未支付</strong>
      <img class="ledger-stamp" src="${folder}stamp-handle.webp" alt="">
      <p>这次到期的只是一笔利息，本金还欠着。政府没按约定还钱，就发生了主权违约。</p></div>`;
    return `<div class="ledger-result"><p class="ledger-label">财政部统计的主权担保外债</p>
      <strong>129.1 亿美元</strong>
      <dl class="ledger-archive">
        <div><dt>官方债务</dt><dd>69.7 亿美元</dd></div>
        <div><dt>商业债务</dt><dd>59.4 亿美元</dd></div>
      </dl>
      <p>三次发债借来的钱也在这本总账里。要商量怎么还，得让不同的债主坐到一起。</p></div>`;
  }

  function costText() {
    const rate = rates[rateIndex];
    const extra = rateIndex ? "比 2012 年多付 " + ((rate - rates[0]) * 10).toFixed(2) + " 美元。" : "本金仍是 1,000 美元。";
    return '一年利息 <b>' + (rate * 10).toFixed(2) + ' 美元</b><br>' + extra;
  }

  function initComparison() {
    const buttons = work.querySelectorAll("[data-rate]");
    for (const option of buttons) {
      option.addEventListener("click", () => {
        rateIndex = Number(option.dataset.rate);
        buttons.forEach(item => item.setAttribute("aria-pressed", String(item === option)));
        work.querySelector(".loan-meter i").style.width = rates[rateIndex] * 10 + "%";
        work.querySelector(".loan-cost").innerHTML = costText();
      });
    }
  }

  function previewTurn(direction) {
    if (leaf?.direction === direction) return leaf;
    clearPreview();
    const spread = work.querySelector(".ledger-spread");
    const mobile = matchMedia("(max-width: 700px)").matches;
    const nextIndex = index + direction;
    // The last turn closes the ledger. The current spread stays under the moving sheet.
    const nextExists = nextIndex < years.length;
    const current = Array.from(spread.children);
    const incoming = document.createElement("div");
    incoming.className = "ledger-preview";
    incoming.inert = true;
    incoming.setAttribute("aria-hidden", "true");
    incoming.innerHTML = nextExists ? pageMarkup(nextIndex) : "";
    const activeSide = direction > 0 ? 1 : 0;
    const overlay = document.createElement("div");
    overlay.className = "ledger-leaf" + (direction < 0 ? " is-backward" : "");
    overlay.inert = true;
    overlay.setAttribute("aria-hidden", "true");
    function addFace(side, nodes) {
      const face = document.createElement("div");
      face.className = "ledger-face " + side;
      for (const node of nodes) {
        const copy = node.cloneNode(true);
        for (const [i, canvas] of Array.from(copy.querySelectorAll("canvas")).entries()) {
          const original = node.querySelectorAll("canvas")[i];
          canvas.getContext("2d").drawImage(original, 0, 0);
        }
        copy.querySelectorAll(".ledger-stamp").forEach(stamp => stamp.remove());
        face.append(copy);
      }
      overlay.append(face);
    }
    addFace("ledger-front", mobile ? current : [current[activeSide]]);
    const nextPages = Array.from(incoming.children);
    addFace("ledger-back", mobile ? nextPages : nextPages.slice(1 - activeSide, 2 - activeSide));
    spread.append(incoming, overlay);
    incoming.querySelectorAll("canvas").forEach(canvas => paintScratchRecord(canvas));
    leaf = { spread, overlay, incoming, direction, amount: 0, nextExists };
    return leaf;
  }

  function clearPreview() {
    if (!leaf) return;
    leaf.incoming.remove();
    leaf.overlay.remove();
    leaf = null;
  }

  function showTurn(amount) {
    if (!leaf) return;
    leaf.amount = amount;
    leaf.overlay.classList.toggle("is-moving", amount > .003);
    leaf.overlay.style.setProperty("--turn", amount);
    leaf.overlay.style.setProperty("--lift", Math.sin(Math.PI * amount));
    leaf.incoming.classList.toggle("is-exposed", leaf.nextExists && amount > .003);
    leaf.incoming.classList.toggle("is-settling", amount > .97);
    leaf.incoming.classList.toggle("is-backward", leaf.direction < 0);
  }

  function finishTurn(direction) {
    clearPreview();
    turning = false;
    if (direction === 1 && index === years.length - 1) {
      mode = "summary";
      openReport(false);
    } else {
      index += direction;
    }
    render(true);
    const heading = work.querySelector("h3");
    if (heading.getBoundingClientRect().top < 60) {
      heading.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
    }
  }

  function settleTurn(direction, target) {
    if (turning) return;
    if (reducedMotion.matches) {
      if (target) finishTurn(direction);
      return;
    }
    const state = previewTurn(direction);
    const from = state.amount;
    const duration = target ? 260 + 440 * (1 - from) : 220 + 260 * from;
    const started = performance.now();
    turning = true;
    function step(now) {
      if (leaf !== state || !state.spread.isConnected) return;
      const time = Math.min(1, (now - started) / duration);
      const eased = target ? time * time * (3 - 2 * time) : 1 - (1 - time) ** 3;
      showTurn(from + (target - from) * eased);
      if (time < 1) turnFrame = requestAnimationFrame(step);
      else if (target) finishTurn(direction);
      else {
        clearPreview();
        turning = false;
      }
    }
    turnFrame = requestAnimationFrame(step);
  }

  function turn(direction) {
    if (turning || mode !== "pages" || (direction > 0 ? index === 0 && !revealed : index === 0)) return;
    playCue("page-turn");
    settleTurn(direction, 1);
  }

  function attachTurnGesture() {
    for (const [action, direction] of [["prev",-1],["next",1]]) {
      const handle = work.querySelector('[data-action="' + action + '"]');
      const travel = dx => dx * -direction / (work.clientWidth * .53);
      drag(handle, {
        move(x, y, dx) {
          if (turning || handle.disabled || reducedMotion.matches) return;
          previewTurn(direction);
          showTurn(Math.max(0, Math.min(.88, travel(dx))));
        },
        end(x, y, dx, dy, canceled) {
          if (turning || handle.disabled) return;
          if (!canceled && travel(dx) > .40) turn(direction);
          else if (leaf) settleTurn(direction, 0);
        }
      });
    }
  }

  function drag(element, { move, end }) {
    let active = null;
    let suppressClick = false;
    element.addEventListener("pointerdown", event => {
      if (event.button !== 0 || active) return;
      suppressClick = false;
      active = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      element.setPointerCapture(event.pointerId);
    });
    element.addEventListener("pointermove", event => {
      if (active?.id !== event.pointerId) return;
      const dx = event.clientX - active.x;
      const dy = event.clientY - active.y;
      if (Math.hypot(dx, dy) > 6) active.moved = true;
      if (active.moved) move(event.clientX, event.clientY, dx, dy);
    });
    function release(event) {
      if (active?.id !== event.pointerId) return;
      const start = active;
      active = null;
      if (!start.moved) return;
      suppressClick = true;
      end(event.clientX, event.clientY, event.clientX - start.x, event.clientY - start.y, event.type !== "pointerup");
    }
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("lostpointercapture", release);
    element.addEventListener("click", event => {
      if (!suppressClick || event.detail === 0) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  function paintScratchRecord(canvas) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#decba5";
    ctx.fillRect(0, 0, 480, 200);
    ctx.strokeStyle = "#594d36";
    ctx.lineCap = "round";
    for (let line = 0; line < 8; line++) {
      const y = 17 + line * 24;
      ctx.lineWidth = 13 + line % 3;
      ctx.beginPath();
      ctx.moveTo(17 + line % 3 * 7, y);
      ctx.quadraticCurveTo(225, y + Math.sin(line) * 10, 457 - (line % 4) * 14, y - 4);
      ctx.stroke();
    }
    return ctx;
  }

  function initScratch() {
    const canvas = work.querySelector("canvas");
    const ctx = paintScratchRecord(canvas);
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineWidth = 92;
    const area = canvas.parentElement;
    let previous;
    let pointer = null;
    let keyboardFrame = 0;
    let distance = 0;
    function erase(x, y) {
      ctx.beginPath();
      ctx.moveTo(previous?.[0] ?? x - .1, previous?.[1] ?? y);
      ctx.lineTo(x, y);
      ctx.stroke();
      previous = [x, y];
      const pixels = ctx.getImageData(0, 0, 480, 200).data;
      let erased = 0;
      for (let col = 12; col < 480; col += 24) {
        for (let row = 10; row < 200; row += 20) {
          if (pixels[(row * 480 + col) * 4 + 3] < 32) erased++;
        }
      }
      if (erased < 144 || revealed) return;
      revealed = true;
      cancelAnimationFrame(keyboardFrame);
      render();
      work.querySelector('[data-action="next"]').focus({ preventScroll: true });
      announce("旧债大幅减免。可以翻页了。");
    }
    function point(event) {
      const box = canvas.getBoundingClientRect();
      return [(event.clientX - box.left) * 480 / box.width, (event.clientY - box.top) * 200 / box.height];
    }
    canvas.addEventListener("pointerdown", event => {
      if (pointer !== null || event.button !== 0) return;
      pointer = event.pointerId;
      canvas.setPointerCapture(pointer);
      previous = point(event);
    });
    canvas.addEventListener("pointermove", event => {
      if (pointer === event.pointerId) erase(...point(event));
    });
    canvas.addEventListener("lostpointercapture", () => { pointer = null; });
    area.addEventListener("keydown", event => {
      if (event.code !== "Space") return;
      event.preventDefault();
      if (event.repeat || keyboardFrame) return;
      let last = performance.now();
      previous = null;
      function sweep(now) {
        if (game.hidden || !canvas.isConnected) return;
        distance += Math.min(48, now - last) * .85;
        last = now;
        const row = Math.floor(distance / 440);
        const x = row % 2 ? 460 - distance % 440 : 20 + distance % 440;
        erase(x, 36 + (row % 3) * 65);
        if (!revealed) keyboardFrame = requestAnimationFrame(sweep);
      }
      keyboardFrame = requestAnimationFrame(sweep);
    });
    function stopSweep() {
      cancelAnimationFrame(keyboardFrame);
      keyboardFrame = 0;
    }
    area.addEventListener("keyup", event => { if (event.code === "Space") stopSweep(); });
    area.addEventListener("blur", stopSweep);
  }

  entry.hidden = false;
  entry.querySelector("[data-ledger-start]").addEventListener("click", start);
  for (const skip of document.querySelectorAll("[data-ledger-skip]")) {
    skip.addEventListener("click", () => {
      cancelAnimationFrame(turnFrame);
      clearPreview();
      turning = false;
      game.hidden = true;
      openReport(true);
    });
  }
  work.addEventListener("click", event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "next") turn(1);
    if (action === "prev") turn(-1);
    if (action === "read") openReport(true);
    if (action === "restart") start();
  });
})();
