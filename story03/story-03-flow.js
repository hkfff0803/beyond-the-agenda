/* 分幕阅读：展开本幕报道，同时开放下一幕。场景玩法可派发 story03:act-complete。 */
(function () {
  "use strict";

  const acts = Array.from(document.querySelectorAll(".story-act"));
  const reports = acts.map(act => act.querySelector("[data-act-report]"));
  const buttons = acts.map(act => act.querySelector("[data-reveal]"));
  const ending = document.getElementById("story-end");
  const links = Array.from(document.querySelectorAll(".index a"));
  const chapters = links.map(link => document.getElementById(link.dataset.target));
  let completed = 0;
  let frame = 0;

  function updateCurrentChapter() {
    frame = 0;
    let current = chapters[0];
    for (const chapter of chapters) {
      if (!chapter.closest("[hidden]") && chapter.getBoundingClientRect().top <= innerHeight * 0.42) {
        current = chapter;
      }
    }
    links.forEach((link, index) => {
      const active = chapters[index] === current;
      link.classList.toggle("is-on", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  function scheduleChapterUpdate() {
    if (!frame) frame = requestAnimationFrame(updateCurrentChapter);
  }

  function render() {
    acts.forEach((act, index) => {
      // 第一幕的报道随页面直接可读；第二、三幕保留逐幕解锁。
      const open = index === 0 || index < completed;
      act.hidden = index > completed;
      reports[index].hidden = !open;
      if (!buttons[index]) return;
      buttons[index].setAttribute("aria-expanded", String(open));
      buttons[index].firstChild.textContent = open ? "阅读本幕报道 " : "展开本幕报道 ";
    });
    ending.hidden = completed < acts.length;
    links.forEach((link, index) => {
      link.hidden = Boolean(chapters[index].closest("[hidden]"));
    });
    scheduleChapterUpdate();
  }

  function readAct(number, scroll = true) {
    if (!Number.isInteger(number) || number < 1 || number > acts.length || number > completed + 1) return;
    completed = Math.max(completed, number);
    render();
    if (!scroll) return;
    const firstSection = document.getElementById(reports[number - 1].dataset.firstSection);
    const heading = firstSection.querySelector("h3");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    firstSection.scrollIntoView();
  }

  // 保留已有正文锚点。直接打开某一节时，同步开放抵达该节所需的内容。
  function followFragment(initial = false) {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const actIndex = acts.indexOf(target.closest(".story-act"));
    if (ending.contains(target)) completed = acts.length;
    if (actIndex >= 0) {
      const required = actIndex + Number(reports[actIndex].contains(target));
      completed = Math.max(completed, required);
    }
    render();
    const details = target.closest("details");
    if (details) details.open = true;
    if (initial) requestAnimationFrame(() => target.scrollIntoView({ behavior: "instant" }));
    else target.scrollIntoView();
    const heading = target.querySelector(".act-copy h2");
    if (heading) heading.focus({ preventScroll: true });
  }

  buttons.forEach((button, index) => {
    if (!button) return;
    button.closest("[data-act-controls]").hidden = false;
    button.addEventListener("click", () => readAct(index + 1));
  });
  document.addEventListener("story03:act-complete", event => readAct(event.detail?.act, event.detail?.scroll !== false));
  window.addEventListener("hashchange", () => followFragment());
  window.addEventListener("scroll", scheduleChapterUpdate, { passive: true });
  window.addEventListener("resize", scheduleChapterUpdate);
  render();
  followFragment(true);
})();
