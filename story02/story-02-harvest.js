(() => {
  'use strict';

  const barn = document.querySelector('#harvest .barn');
  const canvas = barn.querySelector('canvas');
  const context = canvas.getContext('2d');
  const slider = barn.querySelector('input');
  const play = barn.querySelector('#barnPlay');
  const years = [...barn.querySelectorAll('[data-year]')];
  const total = barn.querySelector('.harvest-total');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const images = {};
  let width, height, compact;
  let progress = 0;
  let destination = 0;
  let animation;
  let dragging = false;

  async function load(name, index, limit) {
    const source = new Image();
    source.src = 'assets/rice/harvest/' + index + '.png';
    await source.decode();
    // Downsample once, so each of the hundred draws uses a small bitmap.
    const copy = document.createElement('canvas');
    copy.width = Math.min(limit, source.naturalWidth);
    copy.height = Math.round(copy.width * source.naturalHeight / source.naturalWidth);
    const brush = copy.getContext('2d');
    brush.imageSmoothingQuality = 'high';
    brush.drawImage(source, 0, 0, copy.width, copy.height);
    images[name] = copy;
  }

  function smooth(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  }

  function drawRoom(image, opacity) {
    const scale = Math.max(width / image.width, height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    context.globalAlpha = opacity;
    context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }

  // Each row represents 20 sacks on desktop or 10 on narrow screens.
  // The last four positions sit in the middle of the front row.
  function drawSacks(phase) {
    const columns = compact ? 10 : 20;
    const rows = 100 / columns;
    const full = [images.a, images.b, images.c, images.d];
    for (let row = 0; row < rows; row++) {
      const depth = row / (rows - 1);
      const span = (compact ? .81 : .71) + depth * .13;
      const pitch = width * span / columns;
      for (let column = 0; column < columns; column++) {
        const index = row * columns + column;
        const offset = column - columns / 2 + 2;
        const keep = row === rows - 1 && offset >= 0 && offset < 4;
        const half = keep && offset === 3;
        const group = Math.floor(column / 5) - (columns / 5 - 1) / 2;
        const x = width / 2 + (column - (columns - 1) / 2 + group * .35) * pitch;
        const y = height * (.315 + depth * .56 + (column % 2) * .003);
        const size = pitch * ((compact ? .77 : .985) + .012 * Math.sin(index * 7));
        const fade = smooth((phase - index * .0046) / .12);
        const remaining = keep ? 1 : 1 - fade;
        if (fade && !keep) {
          context.globalAlpha = fade * .12;
          context.drawImage(images.trace, x - size * .5, y - size * .17, size, size * .32);
        }
        if (!remaining) continue;

        context.globalAlpha = remaining * .44;
        context.fillStyle = '#341c0b';
        context.beginPath();
        context.ellipse(x + size * .035, y - size * .035, size * .47, size * .076, .05, 0, Math.PI * 2);
        context.fill();
        const swap = half ? smooth((phase - .45) / .12) : 0;
        const variant = (column + row * 3 + Math.floor(column / 4)) % 4;
        if (swap < 1) {
          context.globalAlpha = remaining * (1 - swap);
          context.drawImage(full[variant], x - size / 2, y - size * 1.17, size, size * 1.24);
        }
        if (swap) {
          context.globalAlpha = swap;
          context.drawImage(images.half, x - size * .52, y - size * .96, size * 1.04, size * 1.058);
          context.drawImage(images.scatter, x + size * .28, y - size * .09, size * .56, size * .32);
        }
        if (!keep && fade && !reduced.matches && index % 3 === 0) {
          context.globalAlpha = .85 * Math.sin(Math.PI * fade);
          context.drawImage(images.grain, x + size * (fade - .4), y - size * (1 - fade), size * .25, size * .25);
        }
      }
    }
  }

  function draw(value) {
    progress = value;
    const zoom = smooth((value - .74) / .26);
    const scale = 1 + zoom * (compact ? 1.12 : 2.55);
    context.save();
    context.translate(width / 2, height * (.875 - zoom * .21));
    context.scale(scale, scale);
    context.translate(-width / 2, -height * .875);
    drawRoom(images.room, 1);
    if (value > 0) drawRoom(images.dry, smooth(value / .85));
    drawSacks(value);
    context.restore();
    if (!dragging) slider.value = Math.round(value * 1000);
    slider.style.setProperty('--travel', value * 100 + '%');
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    compact = height > width;
    const density = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    draw(progress);
  }

  function settle(late) {
    const year = late ? '2026' : '2025';
    const count = late ? '3.5' : '100';
    barn.querySelector('#bagYear').textContent = year + ' 年';
    barn.querySelector('#bagCount').textContent = count;
    slider.setAttribute('aria-valuetext', year + ' 年，' + count + ' 袋');
    years.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.year === year)));
    barn.classList.toggle('late', Boolean(late));
    barn.classList.remove('moving');
    if (late) barn.dispatchEvent(new Event('harvestcomplete', {bubbles: true}));
    play.textContent = late ? '← 回看上一年' : '看下一年的收成 →';
  }

  function begin() {
    cancelAnimationFrame(animation);
    barn.classList.add('moving');
    barn.classList.remove('late');
    slider.setAttribute('aria-valuetext', '对比两季收成');
  }

  function switchYear(target, fromDrag = false) {
    dragging = false;
    destination = target;
    begin();
    const start = progress;
    const duration = reduced.matches ? 0 : Math.abs(target - start) * (fromDrag ? 850 : 3400);
    const time = performance.now();
    play.textContent = target ? '← 回看上一年' : '看下一年的收成 →';
    function tick(now) {
      const t = duration ? Math.min(1, Math.max(0, (now - time) / duration)) : 1;
      draw(start + (target - start) * t);
      if (t < 1) animation = requestAnimationFrame(tick);
      else settle(target);
    }
    tick(time);
  }

  function activate() {
    resize();
    new ResizeObserver(resize).observe(canvas);
    barn.classList.add('ready');
    barn.querySelector('.barn-controls').hidden = false;
    total.hidden = false;
    years.forEach((button, index) => button.addEventListener('click', () => switchYear(index)));
    play.addEventListener('click', () => switchYear(1 - destination));
    slider.addEventListener('pointerdown', () => {
      dragging = true;
      begin();
    });
    slider.addEventListener('input', () => {
      const value = slider.valueAsNumber / 1000;
      if (dragging) draw(value);
      else switchYear(Number(value > progress), true);
    });
    function release() {
      if (dragging) switchYear(Number(progress >= .5), true);
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    slider.addEventListener('keydown', event => {
      if (['ArrowRight', 'ArrowUp', 'End', 'ArrowLeft', 'ArrowDown', 'Home'].includes(event.key)) {
        event.preventDefault();
        switchYear(Number(['ArrowRight', 'ArrowUp', 'End'].includes(event.key)), true);
      }
    });
  }

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    Promise.all([
      load('room', '01 (1)', 2400), load('dry', '02', 2048),
      load('a', '03', 420), load('b', '04', 420), load('c', '05', 420), load('d', '06', 420),
      load('half', '07', 420), load('scatter', '08', 200),
      load('grain', '09', 80), load('trace', '10', 160)
    ]).then(activate).catch(error => console.error('粮仓图片载入失败', error));
  }, {rootMargin: '1100px'});
  observer.observe(barn);
})();