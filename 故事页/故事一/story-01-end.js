/* 结尾一句话：滚到结尾时，一个字一个字打出来 */
(function () {
  'use strict';
  var el = document.getElementById('endType');
  if (!el) return;
  var TEXT = '从灾后的 180 余吨物资，到建起水位站、观测站，到把接收站建到邻国、把二十多名本地技术人员带上岗，再到把「早期预警」写进 G20 的成果文件 —— 十年，中国一直在行动，让它们被看见，让问题被解决，让风暴不再成为邦吉尔村的噩梦。';
  var done = false, iv = null;
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function start() {
    if (done) return; done = true;
    var i = 0;
    iv = setInterval(function () {
      i++;
      el.innerHTML = esc(TEXT.slice(0, i)) + '<i class="end-cur"></i>';
      if (i >= TEXT.length) { clearInterval(iv); el.innerHTML = esc(TEXT); }
    }, 34);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { start(); io.disconnect(); } });
    }, { threshold: 0.25 });
    io.observe(el);
  } else start();
})();
