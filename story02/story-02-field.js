(() => {
  'use strict';

  const section = document.querySelector('#technique');
  const layers = [...section.querySelectorAll('.field-layer')];
  const tabs = () => [...section.querySelectorAll('[role=tab]')];
  const hint = section.querySelector('.field-hint');
  const next = section.querySelector('.field-next');
  const observed = new Set();
  const prompts = {
    seed: '点按圆镜放大，移动或拖动查看幼芽和胚根。',
    plant: '依次点按水面上的三个圆圈，插下一行秧苗。',
    water: '向上拖动左侧木闸，或点按开闸。',
    fertilizer: '按住量勺左右移动，或点按撒肥，观察地下的根系。',
    pest: '点按两处标记，找出昆虫和受损的叶片。'
  };
  let active = 'seed';
  const messages = {...prompts};

  function record(name, message, done = true) {
    messages[name] = message;
    if (name === active) hint.textContent = message;
    const complete = observed.size === layers.length;
    if (done) observed.add(name);
    layers.forEach((layer, i) => tabs()[i].classList.toggle('observed', observed.has(layer.dataset.layer)));
    section.querySelector('.field-progress').textContent = '已完成 ' + observed.size + ' / ' + layers.length;
    section.querySelector('.field-summary').hidden = observed.size !== layers.length;
    if (active === 'pest') {
      const waiting = document.querySelector('#afterField').hidden && observed.size < layers.length;
      next.textContent = waiting ? '查看未完成项 →' : '继续阅读 ↓';
    }
    if (!complete && observed.size === layers.length) {
      section.dispatchEvent(new Event('fieldcomplete'));
    }
  }

  section.addEventListener('fieldselect', event => {
    active = event.detail;
    const index = layers.findIndex(layer => layer.dataset.layer === active);
    layers.forEach(layer => layer.hidden = layer.dataset.layer !== active);
    section.querySelector('.field-index').textContent = '0' + (index + 1) + ' / 05';
    const following = tabs()[index + 1];
    next.textContent = following ? '下一项 · ' + following.textContent + ' →' : '继续阅读 ↓';
    section.querySelector('.field-controls').hidden = false;
    section.querySelector('.field-index').hidden = false;
    record(active, messages[active], false);
  });
  next.addEventListener('click', () => {
    const index = layers.findIndex(layer => !layer.hidden);
    if (index === layers.length - 1) {
      if (document.querySelector('#afterField').hidden) {
        const missing = layers.findIndex(layer => !observed.has(layer.dataset.layer));
        if (missing >= 0) {
          tabs()[missing].click();
          tabs()[missing].focus();
        }
        return;
      }
      const destination = section.querySelector('.field-summary:not([hidden])') || document.querySelector('#afterField');
      destination.scrollIntoView();
      return;
    }
    const tab = tabs()[index + 1];
    tab.click();
    tab.focus({preventScroll: true});
    if (section.getBoundingClientRect().top < 0) section.scrollIntoView();
  });

  // A short tap and a keyboard activation are alternatives to a drag.
  function draggable(button, move, finish, cancel = () => {}) {
    let start;
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      button.setPointerCapture(event.pointerId);
      start = {x: event.clientX, y: event.clientY, moved: false};
    });
    button.addEventListener('pointermove', event => {
      if (!start || !button.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.hypot(dx, dy) > 4) start.moved = true;
      if (start.moved) move(event, dx, dy);
    });
    let dragged = false;
    button.addEventListener('pointerup', () => {
      dragged = Boolean(start?.moved);
      start = null;
      if (dragged) finish(true);
    });
    button.addEventListener('pointercancel', () => {
      start = null;
      cancel();
    });
    button.addEventListener('click', event => {
      if (!dragged || event.detail === 0) finish(false);
      dragged = false;
    });
  }

  for (const lens of section.querySelectorAll('.specimen')) {
    function inspect(event) {
      const rect = lens.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      lens.style.backgroundPosition = (20 + x * 60) + '% ' + (20 + y * 60) + '%';
    }
    function zoom(open) {
      lens.setAttribute('aria-pressed', String(open));
      lens.style.backgroundPosition = 'center';
      if (lens.classList.contains('seed-view')) {
        record('seed', '稻壳一端伸出浅色的胚根，嫩绿的幼芽也已破壳。');
      }
    }
    draggable(lens, event => {
      if (lens.getAttribute('aria-pressed') !== 'true') zoom(true);
      inspect(event);
    }, dragged => {
      if (!dragged) zoom(lens.getAttribute('aria-pressed') !== 'true');
    });
    lens.addEventListener('pointermove', event => {
      if (event.pointerType === 'mouse' && lens.getAttribute('aria-pressed') === 'true') inspect(event);
    });
  }

  const planting = section.querySelector('[data-layer=plant]');
  const spots = [[52,61],[63,55],[74,48]];
  spots.forEach(([x,y], i) => {
    const button = document.createElement('button');
    button.className = 'spot plant-target';
    button.style.left = x + '%';
    button.style.top = y + '%';
    button.setAttribute('aria-label', '插下第' + (i + 1) + '丛秧苗');
    button.addEventListener('click', () => {
      const plant = new Image();
      plant.alt = '';
      plant.src = 'assets/rice/interactive/seedling.png';
      button.style.setProperty('--size', planting.clientWidth * .082 + 'px');
      button.append(plant);
      button.disabled = true;
      const count = planting.querySelectorAll(':disabled').length;
      planting.classList.toggle('complete', count === spots.length);
      record('plant', count === 3 ? '秧苗落进泥里，一行行排开。移栽的时间也是学员要掌握的技术。' : '已插下 ' + count + ' 丛，继续点按空位。', count === 3);
    });
    planting.append(button);
  });

  const water = section.querySelector('[data-layer=water]');
  const gate = water.querySelector('.sluice');
  gate.innerHTML = '<img src="assets/rice/interactive/sluice-frame.png" alt="" loading="lazy">' +
    '<button type="button" class="gate-lift" aria-pressed="false" aria-label="提起水闸">' +
    '<img src="assets/rice/interactive/sluice-board.png" alt="" loading="lazy"></button>';
  const waterLift = gate.querySelector('button');
  function setWaterLevel(level) {
    waterLift.style.setProperty('--rise', -level * 67 + '%');
  }
  function resetWater() {
    setWaterLevel(0);
    waterLift.setAttribute('aria-label', '提起水闸');
    waterLift.setAttribute('aria-pressed', 'false');
    water.classList.remove('irrigated');
  }
  draggable(waterLift, (event, dx, dy) => {
    if (water.classList.contains('irrigated')) return;
    waterLift.classList.add('dragging');
    setWaterLevel(Math.min(1, Math.max(0, -dy / (gate.clientHeight * .5))));
  }, () => {
    waterLift.classList.remove('dragging');
    if (water.classList.contains('irrigated')) return;
    setWaterLevel(1);
    waterLift.setAttribute('aria-label', '水闸已提起');
    waterLift.setAttribute('aria-pressed', 'true');
    water.classList.add('irrigated');
    record('water', '水沿沟渠进入田块。这里有水可引，农户才能调节水层。');
  }, () => {
    waterLift.classList.remove('dragging');
    setWaterLevel(water.classList.contains('irrigated') ? 1 : 0);
  });

  const dryScene = document.querySelector('.dry-scene');
  const dryPlay = dryScene.querySelector('.dry-play');
  const dryResult = dryScene.querySelector('.dry-result');
  const dryLift = dryPlay.querySelector('.dry-lift');
  const operate = dryPlay.querySelector('.dry-operate');
  const dryReset = dryScene.querySelector('.dry-reset');
  const dryStatus = dryScene.querySelector('.dry-action');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let attempts = 0;
  let waiting = false;
  let droughtTimer;

  function revealDrought(completed) {
    clearTimeout(droughtTimer);
    const focusedInside = dryScene.contains(document.activeElement);
    dryScene.dataset.state = 'result';
    dryPlay.hidden = true;
    dryResult.hidden = false;
    if (focusedInside) dryResult.querySelector('strong').focus({preventScroll: true});
    if (completed) dryScene.dispatchEvent(new Event('drycomplete'));
  }

  function resetDrought() {
    clearTimeout(droughtTimer);
    attempts = 0;
    waiting = false;
    dryScene.dataset.state = 'ready';
    dryPlay.hidden = false;
    dryResult.hidden = true;
    dryLift.style.setProperty('--dry-raise', '0%');
    dryLift.setAttribute('aria-disabled', 'false');
    operate.setAttribute('aria-disabled', 'false');
    operate.textContent = '提起水闸 ↑';
    dryStatus.textContent = '向上拖动闸板，也可以点按。';
  }

  function raiseDryGate() {
    dryLift.classList.remove('dragging');
    if (waiting) return;
    waiting = true;
    attempts++;
    dryLift.setAttribute('aria-disabled', 'true');
    operate.setAttribute('aria-disabled', 'true');
    dryScene.dataset.state = 'lifted';
    dryLift.style.setProperty('--dry-raise', '-63%');
    dryStatus.textContent = '闸板升起来了。';
    droughtTimer = setTimeout(() => {
      if (attempts === 1) {
        waiting = false;
        dryScene.dataset.state = 'retry';
        dryLift.style.setProperty('--dry-raise', '0%');
        dryLift.setAttribute('aria-disabled', 'false');
        operate.setAttribute('aria-disabled', 'false');
        dryStatus.textContent = '沟底还是干的。再试一次。';
        operate.textContent = '再提一次 ↑';
        return;
      }
      dryStatus.textContent = '还是没有水。';
      dryScene.dataset.state = 'pullback';
      droughtTimer = setTimeout(() => revealDrought(true), reducedMotion.matches ? 0 : 1350);
    }, reducedMotion.matches ? 350 : 1550);
  }

  draggable(dryLift, (event, dx, dy) => {
    if (waiting) return;
    dryLift.classList.add('dragging');
    const fraction = Math.min(1, Math.max(0, -dy / (dryLift.clientHeight * .62)));
    dryLift.style.setProperty('--dry-raise', -63 * fraction + '%');
  }, raiseDryGate, () => {
    dryLift.classList.remove('dragging');
    if (!waiting) dryLift.style.setProperty('--dry-raise', '0%');
  });
  dryLift.addEventListener('keydown', event => {
    if (!['ArrowUp', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) raiseDryGate();
  });
  operate.addEventListener('click', raiseDryGate);
  dryScene.addEventListener('showresult', () => revealDrought(false));
  dryReset.addEventListener('click', () => {
    resetDrought();
    dryLift.focus({preventScroll: true});
  });
  resetDrought();
  dryReset.hidden = false;

  const fertilizer = section.querySelector('[data-layer=fertilizer]');
  const scoop = fertilizer.querySelector('.scoop');
  const roots = fertilizer.querySelector('.root-detail');
  let lastPour = 0;
  let rootTimer;
  function scatter() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const x = scoop.offsetLeft;
    const y = scoop.offsetTop;
    const depth = fertilizer.clientHeight * .31;
    for (let i = 0; i < 12; i++) {
      const grain = document.createElement('i');
      grain.className = 'grain';
      grain.style.left = x + 'px';
      grain.style.top = y + 'px';
      fertilizer.append(grain);
      const drift = (Math.random() - .5) * depth * .55;
      const fall = grain.animate([{transform:'translate(0,0)'}, {transform:'translate('+ drift +'px,'+ depth +'px)', opacity:0}],
        {duration: 360 + Math.random()*170, delay: i*10, easing: 'ease-in', fill:'both'});
      fall.onfinish = () => grain.remove();
    }
  }
  draggable(scoop, event => {
    const rect = fertilizer.getBoundingClientRect();
    const x = Math.min(76, Math.max(48, (event.clientX - rect.left) / rect.width * 100));
    scoop.style.left = x + '%';
    scoop.classList.add('pouring');
    if (performance.now() - lastPour > 85) {
      lastPour = performance.now();
      scatter();
    }
  }, () => {
    if (rootTimer) return;
    scoop.classList.add('pouring');
    scatter();
    rootTimer = setTimeout(() => {
      const focused = document.activeElement === scoop;
      scoop.hidden = true;
      roots.hidden = false;
      if (focused) roots.querySelector('button').focus({preventScroll: true});
      record('fertilizer', '点按圆镜看水下的须根。水稻通过根系吸收土壤中的养分。');
    }, 325);
  });

  const pestSpots = [...section.querySelectorAll('.pests .spot')];
  pestSpots.forEach(spot => spot.setAttribute('aria-pressed', 'false'));
  pestSpots.forEach((button, i) => button.addEventListener('click', () => {
    pestSpots.forEach(spot => spot.setAttribute('aria-pressed', String(spot === button && spot.getAttribute('aria-pressed') !== 'true')));
    button.classList.add('found');
    const found = pestSpots.every(spot => spot.classList.contains('found'));
    const observation = i ? '叶片边缘有不规则的缺口。' : '叶片中部藏着一只小昆虫。';
    record('pest', observation + (found ? '两处都找到了。' : '再看看另一处。'), found);
  }));

  section.querySelector('.field-reset').addEventListener('click', () => {
    const layer = layers.find(item => item.dataset.layer === active);
    observed.delete(active);
    layer.querySelectorAll('[aria-pressed]').forEach(control => control.setAttribute('aria-pressed','false'));
    layer.querySelectorAll('.specimen').forEach(lens => lens.style.backgroundPosition = 'center');
    if (active === 'plant') {
      planting.classList.remove('complete');
      planting.querySelectorAll('button').forEach(button => {
        button.disabled = false;
        button.replaceChildren();
      });
    }
    if (active === 'water') resetWater();
    if (active === 'fertilizer') {
      clearTimeout(rootTimer);
      rootTimer = null;
      scoop.hidden = false;
      scoop.style.left = '';
      scoop.classList.remove('pouring');
      roots.hidden = true;
    }
    if (active === 'pest') pestSpots.forEach(spot => spot.classList.remove('found'));
    record(active, prompts[active], false);
  });
})();
