/* Offline interactions for the editorial page. */
(() => {
  'use strict';

  function setupTabs(tablist, panels, labelFor, onSelect) {
    const tabs = panels.map((panel, index) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.id = panel.id + '-tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      tab.append(labelFor(panel));
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
      tab.addEventListener('click', () => select(index));
      tab.addEventListener('keydown', event => {
        let next;
        switch (event.key) {
          case 'ArrowLeft': case 'ArrowUp': next = index - 1; break;
          case 'ArrowRight': case 'ArrowDown': next = index + 1; break;
          case 'Home': next = 0; break;
          case 'End': next = panels.length - 1; break;
          default: return;
        }
        event.preventDefault();
        next = (next + panels.length) % panels.length;
        select(next);
        tabs[next].focus();
      });
      tablist.append(tab);
      return tab;
    });

    function select(index) {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[i].hidden = !active;
      });
      if (onSelect) onSelect(panels[index]);
    }

    select(0);
    tablist.hidden = false;
  }

  const technique = document.querySelector('#technique');
  setupTabs(technique.querySelector('.technique-tabs'), [...technique.querySelectorAll('.tech-panels article')],
    panel => panel.querySelector('h5').textContent.split(' · ')[0],
    panel => technique.dispatchEvent(new CustomEvent('fieldselect', {detail: panel.id.slice(5)})));

  const timeline = document.querySelector('.project-timeline');
  setupTabs(timeline.querySelector('.timeline-tabs'), [...timeline.querySelectorAll('.timeline-panels article')], panel => {
    const label = document.createDocumentFragment();
    const date = document.createElement('strong');
    date.textContent = panel.dataset.date;
    label.append(date, panel.dataset.label);
    return label;
  });

  const comparison = document.querySelector('#yieldCompare');
  const areaSwitch = comparison.querySelector('.segmented');
  const localYield = comparison.querySelector('#yieldLocal');
  const projectYield = comparison.querySelector('#yieldProject');
  const reading = comparison.querySelector('.yield-reading');
  const hectareReading = reading.textContent;
  areaSwitch.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      const plot = button.dataset.area === 'plot';
      setYield(localYield, plot ? '750–840' : '2.5–2.8', plot ? '公斤' : '吨');
      setYield(projectYield, plot ? '2535' : '8.45', plot ? '公斤' : '吨');
      comparison.querySelector('h4').textContent = plot ? '3000 平方米能收多少稻谷？' : '一公顷能收多少稻谷？';
      reading.textContent = plot
        ? '把两种单产都乘以 0.3，换算到和莫德斯特家一样大的田，两个结果相差约 1.7 至 1.8 吨。'
        : hectareReading;
      areaSwitch.querySelectorAll('button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    });
  });
  areaSwitch.hidden = false;

  function setYield(output, value, unit) {
    const caption = document.createElement('small');
    caption.textContent = unit;
    output.replaceChildren(value + ' ', caption);
  }

  const gapChart = document.querySelector('.yield-gap');
  const gapSwitch = gapChart.querySelector('.gap-switch');
  const gapButtons = gapSwitch.querySelectorAll('button');
  const gapReading = gapChart.querySelector('.gap-reading');
  const originalReading = gapReading.cloneNode(true);
  gapButtons.forEach(button => {
    button.addEventListener('click', () => {
      const actual = button.dataset.measure === 'actual';
      gapChart.classList.toggle('show-actual', actual);
      gapButtons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
      for (const row of gapChart.querySelectorAll('.gap-row')) {
        const gap = Number(row.dataset.gap);
        row.querySelector('strong').textContent = actual ? '达到 ' + (100 - gap) + '%' : '缺口 ' + gap + '%';
      }
      if (actual) {
        gapReading.textContent = '把各组可达到的产量都看作 100 份，女性管理的农场平均收获了其中的 50 份，男性管理的农场收获了 57 份。';
      } else {
        gapReading.replaceChildren(...originalReading.cloneNode(true).childNodes);
      }
    });
  });
  gapSwitch.hidden = false;

  const agenda = window.G20DATA;
  const mentions = agenda?.issues.find(issue => issue.no === 10)?.counts;
  if (mentions?.length && agenda.summits?.length === mentions.length) {
    const chart = document.querySelector('.summit-chart');
    const bars = chart.querySelector('.summit-bars');
    const range = chart.querySelector('input');
    const result = chart.querySelector('output');
    const peak = Math.max(1, ...mentions);
    document.getElementById('mentionTotal').textContent = mentions.reduce((sum, n) => sum + n, 0);
    document.getElementById('mentionCoverage').textContent = mentions.filter(n => n > 0).length + ' 届';
    range.max = mentions.length - 1;
    range.value = range.max;
    const columns = mentions.map(count => {
      const bar = document.createElement('span');
      bar.style.height = count ? (count / peak * 100) + '%' : '2px';
      if (count) bar.textContent = count;
      bars.append(bar);
      return bar;
    });

    function showSummit() {
      const index = range.valueAsNumber;
      const summit = agenda.summits[index];
      const label = agenda.years[index].slice(0, 4) + ' 年 · ' + summit.city;
      const count = mentions[index];
      const reading = label + (count ? '　提及 ' + count + ' 次' : '　未提及');
      result.textContent = reading;
      range.setAttribute('aria-valuetext', reading);
      columns.forEach((column, i) => column.classList.toggle('selected', i === index));
    }
    range.addEventListener('input', showSummit);
    showSummit();
    chart.hidden = false;
  }

  document.querySelectorAll('main .note-link').forEach((link, i) => {
    const target = document.querySelector(link.getAttribute('href'));
    const host = link.closest('p, figcaption, h3, .dry-evidence');
    if (!target || !host) return;
    link.id = 'note-reference-' + (i + 1);
    const preview = document.createElement('div');
    preview.id = 'note-preview-' + (i + 1);
    preview.className = 'note-preview';
    preview.hidden = true;
    const excerpt = document.createElement('p');
    excerpt.textContent = target.querySelector('p').textContent;
    const full = document.createElement('a');
    full.href = link.getAttribute('href');
    full.className = 'note-source-link';
    full.textContent = '查看页末来源 ↓';
    full.hidden = document.body.dataset.readingLimit !== '1';
    preview.append(excerpt, full);
    host.after(preview);
    link.setAttribute('aria-controls', preview.id);
    link.setAttribute('aria-expanded', 'false');
    link.setAttribute('aria-label', '查看附记 ' + target.id.slice(-2));
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      preview.hidden = !preview.hidden;
      link.setAttribute('aria-expanded', String(!preview.hidden));
    });
    const back = document.createElement('a');
    back.href = '#' + link.id;
    back.className = 'note-return';
    back.textContent = '返回正文 ↑';
    target.append(back);
  });

  const progress = document.querySelector('#readingLine');
  const chapterLinks = [...document.querySelectorAll('.chapter-nav a')];
  const gateLinks = [...document.querySelectorAll('.gate-nav a')];
  const sectionsFor = links => links.map(link => document.querySelector(link.hash));
  const chapters = sectionsFor(chapterLinks);
  const gates = sectionsFor(gateLinks);
  let queued = false;

  function highlight(links, sections, enabled) {
    let active = -1;
    if (enabled) {
      sections.forEach((section, index) => {
        if (!section.hidden && section.getBoundingClientRect().top < 155) active = index;
      });
    }
    links.forEach((link, index) => {
      if (index === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function paint() {
    const travel = document.documentElement.scrollHeight - innerHeight;
    const limit = Number(document.body.dataset.readingLimit || 1);
    progress.style.width = (travel > 0 ? Math.min(1, scrollY / travel) * limit * 100 : 0) + '%';
    const previous = document.querySelector('.chapter-nav a[aria-current]');
    highlight(chapterLinks, chapters, true);
    const current = document.querySelector('.chapter-nav a[aria-current]');
    if (current && current !== previous) {
      const track = current.parentElement;
      const item = current.getBoundingClientRect();
      const viewport = track.getBoundingClientRect();
      if (item.left < viewport.left || item.right > viewport.right) {
        track.scrollLeft += (item.left + item.right - viewport.left - viewport.right) / 2;
      }
    }
    highlight(gateLinks, gates, chapters[1].getBoundingClientRect().bottom > 155);
    queued = false;
  }
  function schedulePaint() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }
  addEventListener('scroll', schedulePaint, {passive: true});
  addEventListener('resize', schedulePaint);
  addEventListener('storychange', schedulePaint);
  paint();
})();
