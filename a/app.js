/* Арена (шансы как два луча), отсчёт до матча, фильтры, экспресс. Без библиотек; без JS страница полностью читается. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  /* ── арена: свет каждой команды идёт до своей границы, между границами — ничья ── */
  function arena(el) {
    var cv = document.createElement('canvas'), g = cv.getContext('2d');
    if (!g) return;
    el.insertBefore(cv, el.firstChild);
    cv.setAttribute('aria-hidden', 'true');
    var H = +el.dataset.h / 100, A = +el.dataset.a / 100, c1 = el.dataset.c1, c2 = el.dataset.c2;
    var W, T, parts = [], t0 = 0, raf = 0, live = false;
    function size() {
      var k = Math.min(devicePixelRatio || 1, 1.5);
      W = el.clientWidth; T = el.clientHeight;
      cv.width = W * k; cv.height = T * k; g.setTransform(k, 0, 0, k, 0, 0);
    }
    function spawn(p) {
      p.l = Math.random() < H / (H + A); p.x = p.l ? -Math.random() * 60 : W + Math.random() * 60;
      p.y = T * (.12 + Math.random() * .86); p.v = (1.1 + Math.random() * 2.8) * (p.y / T + .35); p.s = .8 + Math.random() * 2; p.b = 0;
      return p;
    }
    function seam(x, side, t) {
      var grad = g.createLinearGradient(x - 70, 0, x + 70, 0), c = side ? c1 : c2, y;
      grad.addColorStop(0, 'transparent'); grad.addColorStop(.5, c); grad.addColorStop(1, 'transparent');
      g.globalAlpha = .55 + .2 * Math.sin(t / 420 + side); g.fillStyle = grad; g.fillRect(x - 70, 0, 140, T);
      var ln = g.createLinearGradient(0, 0, 0, T); /* у текста граница почти гаснет, чтобы не мешать читать */
      [[0, 1], [.14, .8], [.3, .12], [.82, .12], [.92, .8], [1, 1]].forEach(function (q) { ln.addColorStop(q[0], 'rgba(255,255,255,' + q[1] + ')'); });
      g.globalAlpha = .9; g.strokeStyle = ln; g.lineWidth = 1.6; g.shadowColor = c; g.shadowBlur = 22; g.beginPath();
      for (y = 0; y <= T; y += 10) {
        var dx = Math.sin(y / 31 + t / 260 + side * 2) * 5 + Math.sin(y / 11 - t / 170) * 2.4;
        if (y) g.lineTo(x + dx, y); else g.moveTo(x + dx, y);
      }
      g.stroke(); g.shadowBlur = 0;
    }
    function frame(t) {
      t0 = t0 || t;
      var k = Math.min((t - t0) / 1500, 1), e = 1 - Math.pow(1 - k, 4);
      if (calm) e = k = 1;
      var x1 = W * (.5 + (H - .5) * e), x2 = W * (.5 + (.5 - A) * e);
      g.clearRect(0, 0, W, T); g.globalCompositeOperation = 'lighter';
      [[0, x1, c1], [W, x2, c2]].forEach(function (q) {
        var gr = g.createLinearGradient(q[0], 0, q[1], 0);
        gr.addColorStop(0, q[2]); gr.addColorStop(1, 'transparent');
        g.globalAlpha = .42; g.fillStyle = gr; g.fillRect(Math.min(q[0], q[1]), 0, Math.abs(q[1] - q[0]), T);
      });
      seam(x1, 1, t); seam(x2, 0, t);
      parts.forEach(function (p) {
        var lim = p.l ? x1 : x2;
        if (p.b) { p.b -= .05; g.globalAlpha = Math.max(p.b, 0); g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, p.s * (2.4 - p.b), 0, 7); g.fill(); if (p.b <= 0) spawn(p); return; }
        p.x += p.l ? p.v : -p.v;
        if (p.l ? p.x >= lim : p.x <= lim) { p.b = 1; p.x = lim; }
        g.globalAlpha = .8; g.strokeStyle = p.l ? c1 : c2; g.lineWidth = p.s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - (p.l ? 1 : -1) * p.v * 7, p.y); g.stroke();
      });
      g.globalAlpha = 1;
      raf = live && !calm ? requestAnimationFrame(frame) : 0;
    }
    size();
    for (var i = 0, n = W < 640 ? 46 : 110; i < n; i++) { var p = spawn({}); p.x = p.l ? Math.random() * W * H : W - Math.random() * W * A; parts.push(p); }
    addEventListener('resize', size);
    new IntersectionObserver(function (es) {
      live = es[0].isIntersecting;
      if (live && !raf) raf = requestAnimationFrame(frame);
    }).observe(el);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (live && !raf) raf = requestAnimationFrame(frame);
    });
  }
  $$('.arena').forEach(arena);

  /* ── отсчёт до матча ── */
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    $$('.cd').forEach(function (el) {
      var s = Math.floor(+el.dataset.k - Date.now() / 1000);
      if (s <= 0) { el.textContent = s > -7200 ? 'матч идёт' : 'матч завершён'; return; }
      var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600);
      el.textContent = d ? d + ' д ' + two(h) + ' ч ' + two(Math.floor(s % 3600 / 60)) + ' мин' : two(h) + ':' + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60);
    });
  }
  tick(); setInterval(tick, 1000);

  /* сайт обновляется 4 раза в день: у начавшихся матчей прячем кнопку «в экспресс» */
  $$('.mc[data-k],.legs .add').forEach(function (c) { if (+c.dataset.k < Date.now() / 1000) c.classList.add(c.className === 'add' ? 'hide' : 'live'); });

  /* ── столбики бонуса поднимаются, когда до них долистали ── */
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } });
  }, { threshold: .35 });
  $$('.deal').forEach(function (d) { seen.observe(d); });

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

  /* ── «пас и гол»: мяч ИИ летит от пасующей БК к бьющей и в ворота (при ничьей — в перчатки вратаря ИИ).
     Точки — в % картинки; первая карточка зеркальная. Крутится, пока блок на экране ── */
  $$('.bk-g.duo').forEach(function (g) {
    var d = JSON.parse(g.dataset.duo), ins = $$('.bk-in', g), cards = $$('.bk-c', g), f = d.f;
    var ball = g.querySelector('.bk-fly'), boom = g.querySelector('.bk-boom'), pk = ball.classList.contains('pk');
    var T = 4800, live = false, anim = null;
    if (calm || !ball.animate || ins.length < 2) return;
    function pt(i, x, y) {
      var r = ins[i].getBoundingClientRect(), o = g.getBoundingClientRect();
      return [r.left - o.left + (i ? x : 100 - x) * r.width / 100, r.top - o.top + y * r.height / 100];
    }
    function run() {
      anim = null;
      if (!live) return;
      var s = d.s, w = ins[0].offsetWidth, k = [], P = pt(1 - s, d.p[0], d.p[1]), F = pt(s, f[0], f[1]);
      var end = d.save ? pt(s, f[6], f[7]) : pt(s, f[2], f[3]), C = d.save ? end : pt(s, f[4], f[5]);
      var top = [(P[0] + F[0]) / 2, Math.min(P[1], F[1]) - Math.abs(F[0] - P[0]) * .15 - w * .03], dir = F[0] > P[0] ? 1 : -1;
      function at(x, y, t, op, sc) {
        k.push({ offset: t, opacity: op, transform: 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) rotate(' + (pk ? 0 : t * 1800 * dir) + 'deg) scale(' + sc + ')' });
      }
      function arc(a, c, b, t0, t1, n, s0, s1) {
        for (var i = 0; i <= n; i++) {
          var t = i / n, u = 1 - t;
          at(u * u * a[0] + 2 * t * u * c[0] + t * t * b[0], u * u * a[1] + 2 * t * u * c[1] + t * t * b[1], t0 + (t1 - t0) * t, 1, s0 + (s1 - s0) * t);
        }
      }
      at(P[0], P[1], 0, 0, .6);
      arc(P, top, F, .05, .3, 16, 1, 1);                  /* пас */
      at(F[0], F[1], .34, 1, 1);                          /* приём */
      arc(F, C, end, .35, .43, 8, 1, d.save ? .9 : .6);   /* удар */
      if (d.save) { at(end[0], end[1], .5, 1, .9); at(end[0], end[1] + w * .1, .58, 0, .9); }
      else at(end[0], end[1], .47, 0, .5);
      at(end[0], end[1], 1, 0, .5);
      ball.style.width = w * (pk ? .07 : .06) + 'px';
      anim = ball.animate(k, T);
      anim.onfinish = run;
      if (d.save) return;
      var B = [(F[0] + end[0]) / 2, end[1] - w * .1], b = 'translate(' + B[0] + 'px,' + B[1] + 'px) translate(-50%,-50%) ';
      boom.animate([{ opacity: 0, transform: b + 'scale(.3)' }, { opacity: 1, transform: b + 'scale(1.15)', offset: .25 },
        { opacity: 1, transform: b + 'scale(1)', offset: .75 }, { opacity: 0, transform: b + 'scale(1.1)' }], { duration: 1200, delay: T * .44 });
      setTimeout(function () { cards[s].classList.add('hit'); setTimeout(function () { cards[s].classList.remove('hit'); }, 1000); }, T * .44);
    }
    new IntersectionObserver(function (es) { live = es[0].isIntersecting; if (live && !anim) run(); }, { threshold: .4 }).observe(g);
  });

  /* ── экспресс: сколько событий, бонус букмекера и честный шанс по оценке ИИ ── */
  var KEY = 'slip', go = document.body.dataset.go, BON = { 5: 7, 6: 8, 7: 9, 8: 10, 9: 11, 10: 12 };
  var items = [];
  try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { items = []; }
  items = items.filter(function (x) { return x && x.k > Date.now() / 1000; });
  var box, opened = false;
  function esc(s) { var d = document.createElement('i'); d.textContent = s; return d.innerHTML; }
  function word(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'событие' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'события' : 'событий'; }
  function draw() {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* приватный режим: экспресс живёт до закрытия страницы */ }
    $$('.add').forEach(function (b) {
      var on = items.some(function (x) { return x.id === b.dataset.id; });
      b.setAttribute('aria-pressed', on);
      if (b.dataset.off) b.firstChild.textContent = on ? 'В экспрессе' : b.dataset.off;
    });
    var n = items.length, ok = items.filter(function (x) { return !x.o || x.o >= 1.25; }).length;
    var bonus = ok >= 11 ? 15 : BON[ok] || 0, all = n && items.every(function (x) { return x.o; });
    var odds = items.reduce(function (s, x) { return s * (x.o || 1); }, 1), ch = items.reduce(function (s, x) { return s * x.p / 100; }, 1) * 100;
    $$('.lad li').forEach(function (li) { li.classList.toggle('on', n > 0 && +li.dataset.e <= ok); });
    if (!go) return;
    if (!box) { box = document.createElement('div'); box.className = 'slip'; document.body.appendChild(box); }
    box.classList.toggle('on', n > 0); box.classList.toggle('open', opened && n > 0);
    if (!n) return;
    var pct = ch >= 10 ? Math.round(ch) : ch >= 1 ? ch.toFixed(1).replace('.', ',') : ch.toFixed(2).replace('.', ',');
    var next = bonus ? 'Бонус 1win к выигрышу: +' + bonus + '%' : 'До бонуса +7% осталось ' + (5 - ok) + ' ' + word(5 - ok);
    box.innerHTML = '<div class="m"><i style="width:' + Math.min(ok / 11 * 100, 100) + '%"></i></div>' +
      '<button class="h" aria-expanded="' + opened + '"><b>Экспресс: ' + n + ' ' + word(n) + '</b><span>' + next + '</span><em>' + (all ? '×' + odds.toFixed(2) : '') + '</em></button>' +
      '<div class="p"><ul>' + items.map(function (x, i) {
        return '<li><span>' + esc(x.t) + '<br><b>' + esc(x.w) + '</b></span>' + (x.o ? x.o.toFixed(2) : '') + '<button data-i="' + i + '" aria-label="Убрать">×</button></li>';
      }).join('') + '</ul><p>По оценке ИИ все исходы сыграют с вероятностью ' + pct + '%. Если не сыграет хотя бы один, экспресс проигран. ' +
      (all ? 'Коэффициент ориентировочный, точный — в 1win.' : 'Коэффициенты смотрите в 1win.') + ' 18+</p>' +
      '<a class="cta" rel="sponsored nofollow" href="' + go + '">Открыть 1win</a></div><p class="warn">' + esc(document.body.dataset.warn || '') + '</p>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.add'), r = e.target.closest('.slip li button'), h = e.target.closest('.slip .h');
    if (b) {
      e.preventDefault();
      var had = items.some(function (x) { return x.id === b.dataset.id; });
      items = had ? items.filter(function (x) { return x.id !== b.dataset.id; })
        : items.concat({ id: b.dataset.id, t: b.dataset.t, w: b.dataset.w, p: +b.dataset.p, o: +b.dataset.o || 0, k: +b.dataset.k });
      draw();
    } else if (r) { items.splice(+r.dataset.i, 1); draw(); } else if (h) { opened = !opened; draw(); }
  });
  draw();
})();
