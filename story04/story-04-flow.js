(function () {
  "use strict";

  const gates = Array.from(document.querySelectorAll("[data-story-gate]"));
  const descentStage = document.getElementById("dstage");
  const descentResult = document.getElementById("dend");
  let opened = 0;

  function openThrough(act) {
    opened = Math.max(opened, act);
    gates.forEach(block => {
      block.hidden = Number(block.dataset.storyGate) > opened;
    });
  }

  function followFragment(focus) {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    let block = target.closest("[data-story-gate]");
    while (block) {
      openThrough(Number(block.dataset.storyGate));
      block = block.parentElement.closest("[data-story-gate]");
    }
    const disclosure = target.closest("details") || target.querySelector(":scope > .evd-in > details");
    if (disclosure) disclosure.open = true;
    if (focus) {
      const heading = target.querySelector("h2, h3") || target;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    target.scrollIntoView({ behavior: "instant" });
  }

  function syncDescent() {
    const done = descentStage.classList.contains("done");
    descentResult.inert = !done;
    if (!done) return;
    openThrough(1);
    if (document.activeElement === descentStage) {
      descentResult.querySelector("a").focus({ preventScroll: true });
    }
  }

  new MutationObserver(syncDescent).observe(descentStage, {
    attributes: true,
    attributeFilter: ["class"]
  });

  document.querySelectorAll("[data-open-act], [data-read-all], .act-onward a").forEach(link => {
    link.addEventListener("click", event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.hasAttribute("data-read-all")) openThrough(3);
      if (link.dataset.openAct) openThrough(Number(link.dataset.openAct));
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      followFragment(true);
    });
  });

  // 第二幕 · 拖放和键盘操作共用同一套称重、分账流程。
  const scale = document.getElementById("scale-scene");
  const sack = scale.querySelector(".scale-sack");
  const landing = scale.querySelector(".landing");
  const weight = document.getElementById("scale-weight");
  const instruction = document.getElementById("scale-instruction");
  const initialInstruction = instruction.textContent;
  const reset = document.getElementById("scale-reset");
  const read = document.getElementById("scale-read");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function draggable(item, targets, drop, retry) {
    let origin = null;
    let moved = false;
    let over = null;

    function clearDrag() {
      if (over) over.classList.remove("over");
      item.classList.remove("moving");
      item.style.removeProperty("translate");
      origin = null;
      over = null;
    }

    item.addEventListener("dragstart", event => event.preventDefault());
    item.addEventListener("pointerdown", event => {
      if (origin || event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      moved = false;
      origin = { x: event.clientX, y: event.clientY, id: event.pointerId };
      item.setPointerCapture(event.pointerId);
    });
    item.addEventListener("pointermove", event => {
      if (origin?.id !== event.pointerId) return;
      const dx = event.clientX - origin.x;
      const dy = event.clientY - origin.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      item.classList.add("moving");
      item.style.translate = dx + "px " + dy + "px";
      const rect = item.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height * (item === sack ? 0.87 : 0.5);
      if (over) over.classList.remove("over");
      over = targets.find(target => {
        if (target.disabled) return false;
        const box = target.getBoundingClientRect();
        const inside = (px, py) => px >= box.left && px <= box.right && py >= box.top && py <= box.bottom;
        return inside(event.clientX, event.clientY) || inside(x, y);
      });
      if (over) over.classList.add("over");
    });
    item.addEventListener("pointerup", event => {
      if (origin?.id !== event.pointerId) return;
      const target = over;
      const rect = item.getBoundingClientRect();
      clearDrag();
      if (!moved) return;
      if (target) drop(target, rect);
      else instruction.textContent = retry;
    });
    item.addEventListener("lostpointercapture", clearDrag);
    item.addEventListener("click", event => {
      if (moved && event.detail) event.stopImmediatePropagation();
      moved = false;
    });
  }

  function settle(item, from) {
    if (reducedMotion.matches) return;
    const to = item.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    const scaleRatio = from.width / to.width;
    item.animate([
      { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scaleRatio + ')' },
      { transform: 'translate(0,-7px)', offset: 0.75 },
      { transform: 'scale(1.02,.97)', offset: 0.9 },
      { transform: 'none' }
    ], { duration: 480, easing: "ease-out" });
  }

  function weigh(target, from) {
    if (sack.disabled) return;
    const keyboard = scale.contains(document.activeElement);
    sack.disabled = landing.disabled = true;
    scale.classList.add("on-scale");
    settle(sack, from);
    instruction.textContent = "矿袋已上秤，等读数稳定……";
    const start = performance.now();
    function measure(now) {
      const t = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - start - 360) / 1350));
      const value = Math.round(100 * (1 - Math.exp(-6 * t) * Math.cos(10 * t)));
      weight.textContent = t === 1 ? "约 100" : value;
      scale.style.setProperty("--load", Math.min(value / 120, 1));
      if (t < 1) requestAnimationFrame(measure);
      else {
        instruction.textContent = "约 100 公斤。买主付了 25 美元，五个人分，每人 5 美元。";
        openThrough(2);
        reset.hidden = read.hidden = false;
        if (keyboard && document.activeElement === document.body) read.focus({ preventScroll: true });
      }
    }
    requestAnimationFrame(measure);
  }

  draggable(sack, [landing], weigh, "还没放稳。把矿袋拖到秤台中间的标记处。");
  sack.addEventListener("click", () => {
    sack.setAttribute("aria-pressed", "true");
    instruction.textContent = "矿袋已提起，点选秤台中央放下。";
    landing.focus({ preventScroll: true });
  });
  landing.addEventListener("click", () => {
    if (sack.getAttribute("aria-pressed") === "true") weigh(landing, sack.getBoundingClientRect());
    else {
      instruction.textContent = "先点选左下角的矿袋，再点秤台。";
      sack.focus({ preventScroll: true });
    }
  });

  reset.addEventListener("click", () => {
    scale.classList.remove("on-scale");
    scale.style.removeProperty("--load");
    reset.hidden = read.hidden = true;
    weight.textContent = "0";
    instruction.textContent = initialInstruction;
    sack.disabled = landing.disabled = false;
    sack.setAttribute("aria-pressed", "false");
    sack.focus({ preventScroll: true });
  });

  const frames = Array.from(document.querySelectorAll(".stills button"));
  function selectFrame(current) {
    frames.forEach(frame => frame.setAttribute("aria-pressed", String(current === frame)));
  }
  frames.forEach((frame, index) => {
    frame.addEventListener("click", () => selectFrame(frame));
    frame.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
      const next = frames[(index + direction + frames.length) % frames.length];
      selectFrame(next);
      next.focus({ preventScroll: true });
    });
  });

  document.documentElement.classList.add("story-flow");
  // 第一幕不设点击/按住门槛：进入页面就能顺着读到下井报道与第二幕。
  // 第二幕之后的逐幕解锁仍按原逻辑执行。
  openThrough(1);
  syncDescent();

  function restoreLocation() {
    followFragment(false);
  }
  addEventListener("hashchange", restoreLocation);
  if (location.hash) requestAnimationFrame(restoreLocation);
})();
