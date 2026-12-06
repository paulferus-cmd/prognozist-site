/* Отсчёт до матча, фильтры, экспресс. Без библиотек; без JS страница полностью читается. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  /* ── отсчёт до матча ── */
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    $$('.cd').forEach(function (el) {
      var s = Math.floor(+el.dataset.k - Date.now() / 1000);
      if (s <= 0) { el.textContent = s > -7200 ? 'матч идёт' : 'матч завершён'; return; }
      var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
      el.textContent = 'до начала ' + (d ? d + ' д ' + h + ' ч' : two(h) + ':' + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60));
    });
  }
  tick(); setInterval(tick, 1000);

  /* сайт обновляется 4 раза в день: у начавшихся матчей карточка помечается «матч начался» */
  $$('.mc[data-k]').forEach(function (c) { if (+c.dataset.k < Date.now() / 1000) c.classList.add('live'); });

  /* ── цели Метрики: дочитал разбор, увидел блок БК, долистал до конца; раскрыл справку ── */
  var ym = +document.body.dataset.ym;
  if (ym && 'IntersectionObserver' in window) {
    var goal = function (g) { if (window.ym) window.ym(ym, 'reachGoal', g); };
    var reach = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { goal(e.target.dataset.goal); reach.unobserve(e.target); } });
    });
    $$('[data-goal]').forEach(function (el) { reach.observe(el); });
    $$('details.more').forEach(function (d) { d.addEventListener('toggle', function () { if (d.open) goal('spravka'); }, { once: true }); });
  }

  /* ── нажатие на БК — цель betclick ещё на нашей странице: /go/ уводит через 0,4 с, и Метрика на телефоне не всегда успевает
     засчитать переход (06.12.2026: 0 переходов на 18 показов карточки). Место — из метки: web, webbar, webpick ── */
  if (ym) {
    $$('a[href*="/go/"]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        if (!window.ym || ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        var done = false, go = function () { if (!done) { done = true; location.href = a.href; } };
        setTimeout(go, 600);  // Метрика не ответила — уходим всё равно, переход важнее замера
        window.ym(ym, 'reachGoal', 'betclick', { place: (/[?&]s=([a-z]+)_/.exec(a.href) || [])[1] || '' }, go);
      });
    });
  }

  /* ── фильтр по лиге ── */
  $$('.flt').forEach(function (f) {
    f.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      $$('button', f).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      $$('.mc', f.parentNode).forEach(function (c) { c.classList.toggle('hide', !!b.dataset.f && c.dataset.l !== b.dataset.f); });
    });
  });

  /* ── плашка БК на телефоне: выезжает, когда блок под прогнозом ушёл вверх; крестик — до конца визита ── */
  var bar = document.querySelector('.bkbar'), bk = document.querySelector('.bk');
  if (bar && bk && 'IntersectionObserver' in window) {
    var shut = false;
    try { shut = sessionStorage.getItem('bkbar') === '1'; } catch (e) {}
    if (!shut) {
      bar.hidden = false;
      var show = function (on) { bar.classList.toggle('on', on); document.body.classList.toggle('bkpad', on); };
      new IntersectionObserver(function (es) {
        show(!shut && !es[0].isIntersecting && es[0].boundingClientRect.top < 0);
      }).observe(bk);
      bar.querySelector('button').addEventListener('click', function () {
        shut = true; show(false);
        try { sessionStorage.setItem('bkbar', '1'); } catch (e) {}
      });
    }
  }
})();
