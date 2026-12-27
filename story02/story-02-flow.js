(() => {
  'use strict';

  const find = selector => document.querySelector(selector);
  const nav = find('.chapter-nav');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dryScene = find('.dry-scene');
  const stages = [
    ['#top'],
    ['#act1', '#act2'],
    ['#afterField', '#gate1 > .source-line', '#gate2', '#gate3'],
    ['#gate3 .dry-evidence .prose', '#gate3 > .source-line', '#act3'],
    ['.regional-data', '#act3 .source-line', '#act4', '#act5', '#closing', '#sources']
  ].map(group => group.map(find));
  const last = stages.length - 1;
  const links = [...document.querySelectorAll('.chapter-nav a, .gate-nav a')];
  // The first act is open on load. Later acts still unlock in order.
  let stage = 1;
  let full = false;
  let pendingScroll;

  const scenes = [
    {
      key: 'field', level: 1, scene: find('#technique'),
      label: '第二幕　·　种得出', title: '换了稻种，田里的活儿怎么做？',
      copy: '莫德斯特在培训中学了怎样处理稻种、管水和施肥。走进示范田，先从一粒刚发芽的种子看起。',
      start: '开始种植', event: 'fieldcomplete', delay: 1600
    },
    {
      key: 'dry', level: 2, scene: dryScene,
      label: '第二幕　·　留得住', title: '这一次，水能流进田里吗？',
      copy: '在马义奇的示范田里，开闸就能引水。现在来到梅那贝的贝塞史噶镇，试着抬起闸板，看看沟底。',
      start: '去看水闸', event: 'drycomplete', delay: 5200
    },
    {
      key: 'harvest', level: 3, scene: find('#harvest'),
      label: '第三幕　·　齐沃里', title: '站在粮仓里，看看两年的收成。',
      copy: '粮仓里每一袋都代表这家人收回的一袋稻谷。拖动木柄，或点按年份，对比两季收成。',
      start: '走进粮仓', event: 'harvestcomplete', delay: 2500
    }
  ];

  function go(target) {
    clearTimeout(pendingScroll);
    target.tabIndex = -1;
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'start', behavior: reduced.matches ? 'instant' : 'smooth'});
  }

  function update() {
    stages.forEach((group, level) => {
      for (const node of group) node.hidden = level > stage;
    });
    nav.hidden = stage === 0;
    document.body.dataset.readingLimit = (stage + 1) / stages.length;
    for (const link of links) {
      const locked = Boolean(find(link.hash).closest('[hidden]'));
      link.tabIndex = locked ? -1 : 0;
      link.setAttribute('aria-disabled', String(locked));
    }
    for (const item of scenes) {
      item.intro.hidden = item.started || stage !== item.level;
      item.scene.hidden = !item.started;
      item.skip.hidden = stage > item.level;
    }
    for (const link of document.querySelectorAll('.note-source-link')) link.hidden = stage !== last;
    window.dispatchEvent(new Event('storychange'));
  }

  function unlock(level) {
    if (stage >= level) return;
    stage = level;
    update();
    for (const node of stages[level]) node.classList.add('story-arrival');
  }

  function finish(item, skip) {
    if (stage !== item.level) return;
    item.started = true;
    if (skip && item.key === 'dry') dryScene.dispatchEvent(new Event('showresult'));
    unlock(item.level + 1);
    const target = stages[stage][0];
    if (skip) {
      go(item.key === 'dry' ? dryScene : target);
      return;
    }
    // Leave the final image on screen. Reader input cancels only the automatic jump.
    pendingScroll = setTimeout(() => {
      const rect = item.scene.getBoundingClientRect();
      if (rect.bottom > 90 && rect.top < innerHeight && !full) go(target);
    }, item.delay);
  }

  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(event, () => clearTimeout(pendingScroll), {passive: true, capture: true});
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const line = entry.target.querySelector('.scene-line');
      if (reduced.matches) continue;
      const text = line.textContent;
      line.setAttribute('aria-label', text);
      const reveal = document.createElement('span');
      reveal.setAttribute('aria-hidden', 'true');
      line.replaceChildren(reveal);
      let i = 0;
      const interval = setInterval(() => {
        reveal.textContent = text.slice(0, ++i);
        if (i === text.length || entry.target.hidden) clearInterval(interval);
      }, 29);
    }
  }, {threshold: .18});

  for (const item of scenes) {
    const intro = document.createElement('div');
    item.intro = intro;
    item.started = false;
    intro.className = 'story-intro intro-' + item.key;
    intro.innerHTML = '<div class="scene-copy"><span class="scene-label"></span>' +
      '<h3></h3><p class="scene-line"></p><div class="scene-actions">' +
      '<button type="button" class="scene-start"></button>' +
      '<button type="button" class="scene-skip">跳过这一幕 ↓</button></div></div>' +
      '<small>AI 场景示意</small>';
    intro.querySelector('.scene-label').textContent = item.label;
    intro.querySelector('h3').textContent = item.title;
    intro.querySelector('.scene-line').textContent = item.copy;
    const start = intro.querySelector('.scene-start');
    start.textContent = item.start + ' →';
    start.addEventListener('click', () => {
      item.started = true;
      update();
      go(item.scene);
    });
    intro.querySelector('.scene-skip').addEventListener('click', () => finish(item, true));
    item.scene.before(intro);
    observer.observe(intro);
    item.skip = item.scene.querySelector('[data-skip]');
    if (!item.skip) {
      item.skip = document.createElement('button');
      item.skip.className = 'scene-skip active-skip';
      item.skip.textContent = '跳过这一幕 ↓';
      item.scene.prepend(item.skip);
    }
    item.skip.addEventListener('click', event => {
      event.preventDefault();
      finish(item, true);
    });
    item.scene.addEventListener(item.event, () => finish(item, false));
  }

  for (const [from, to, label] of [
    ['#act1', '#act2', '看看马义奇的稻农怎样种田'],
    ['#act4', '#act5', '看看小农户能得到哪些支持'],
    ['#act5', '#closing', '回到马义奇']
  ]) {
    const link = document.createElement('a');
    link.className = 'flow-next';
    link.href = to;
    link.textContent = label + '　↓';
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      go(find(to));
    });
    find(from).querySelector('.wrap').append(link);
  }
  links.forEach(link => link.addEventListener('click', event => {
    if (link.getAttribute('aria-disabled') === 'true') event.preventDefault();
  }));

  // A direct link to a later passage opens a continuous reading copy.
  if (location.hash && location.hash !== '#top' && document.getElementById(location.hash.slice(1))) {
    full = true;
    stage = last;
    scenes.forEach(item => item.started = true);
    if (location.hash !== '#gate3') dryScene.dispatchEvent(new Event('showresult'));
  }
  update();
})();
