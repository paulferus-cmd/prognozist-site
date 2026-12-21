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

  /* ── «Посчитать любой матч» (/ii-prognozy/): формула та же, что tables.sim; #hk-ak-bars в адресе — команда уже выбрана ── */
  $$('.sim').forEach(function (box) {
    var D = JSON.parse(box.querySelector('script').textContent), S = {}, used = false, out = box.querySelector('.sim-r');
    $$('select', box).forEach(function (x) { S[x.dataset.s] = x; });
    var opt = function (sel, list, val) {
      sel.textContent = '';
      list.forEach(function (v) { sel.add(new Option(v[1], v[0], false, v[0] === val)); });
    };
    var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
    var pois = function (l) { var p = [Math.exp(-l)]; for (var i = 1; i < 13; i++) p.push(p[i - 1] * l / i); return p; };
    var teams = function (h, a) {
      var t = D.l[S.l.value].t;
      opt(S.h, t, h || t[0][0]);
      opt(S.a, t, a || t.filter(function (x) { return x[0] !== S.h.value; })[0][0]);
    };
    var draw = function () {
      var L = D.l[S.l.value], get = function (s) { return L.t.filter(function (x) { return x[0] === s; })[0]; };
      out.textContent = '';
      if (S.h.value === S.a.value) { out.append(el('p', '', 'Выберите две разные команды.')); return; }
      var h = get(S.h.value), a = get(S.a.value), lh = L.mu * h[2] * a[3] * L.up, la = L.mu * a[2] * h[3] / L.up, P = pois(lh), Q = pois(la);
      var win = 0, eq = 0, loss = 0, over = 0, line = L.ice ? Math.floor(2 * L.mu) + 0.5 : 2.5, best = [];
      P.forEach(function (p, i) { Q.forEach(function (q, j) {
        var v = p * q;
        if (i > j) win += v; else if (i < j) loss += v; else eq += v;
        if (i + j > line) over += v;
        best.push([v, i + ':' + j]);
      }); });
      best.sort(function (x, y) { return y[0] - x[0]; });
      var pc = function (v) { return Math.round(100 * v); }, row = el('div', 'sim-p');
      [[win, h[1], 'h'], [eq, L.ice ? 'Овертайм' : 'Ничья', 'x'], [loss, a[1], 'a']].forEach(function (c) {
        var d = el('div', c[2]); d.style.flexGrow = Math.max(c[0], 0.16) * 100;
        d.append(el('b', '', pc(c[0]) + '%'), el('span', '', c[1])); row.append(d);
      });
      out.append(row, el('p', '', 'Ждём около ' + (lh + la).toFixed(1).replace('.', ',') + (L.ice ? ' шайбы' : ' гола') + (L.ice ? ' в основное время' : '') +
        '. Тотал больше ' + line + ' — ' + pc(over) + '%. Вероятные счета: ' + best.slice(0, 3).map(function (b) { return b[1] + ' (' + pc(b[0]) + '%)'; }).join(', ') + '.'));
      var ai = D.ai[[S.l.value, h[0], a[0]].join('|')];
      if (ai) {
        var w = el('p', 'sim-ai', 'Этот матч ' + ai[2] + ' разобрал ИИ. Его прогноз: ' + ai[1] + '. '), lk = el('a', '', 'Открыть разбор');
        lk.href = '../' + ai[0] + '/'; w.append(lk); out.append(w);
      }
    };
    var codes = Object.keys(D.l), want = decodeURIComponent(location.hash.slice(1)), start = (D.first || codes[0]).split('|');
    if (want) codes.some(function (c) {
      if (!D.l[c].t.some(function (x) { return x[0] === want; })) return false;
      var near = Object.keys(D.ai).filter(function (k) { return k.split('|').slice(1).indexOf(want) >= 0; }).pop();
      start = near ? near.split('|') : [c, want];
      return true;
    });
    opt(S.l, codes.map(function (c) { return [c, D.l[c].n]; }), start[0]);
    teams(start[1], start[2]); draw(); box.hidden = false;
    if (want && want !== 'sim') box.scrollIntoView();
    box.addEventListener('change', function (e) {
      if (e.target === S.l) teams();
      draw();
      if (ym && window.ym && !used) { used = true; window.ym(ym, 'params', { sim: S.l.value }); }
    });
  });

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
