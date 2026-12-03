/* Прямой эфир матча — собран из деталей сайта, чтобы выглядеть своим:
   • страница матча: счёт встаёт в арену на место времени начала (как у сыгранного матча), под ареной «Ход матча» —
     хроника с минутой по центру, событиями хозяев слева и гостей справа, эмблемой клуба в каждой строке;
   • страница Live: «Сейчас в эфире» — те же карточки матчей .mc, что на главной, со счётом и последним голом.
   Сайт статический: данные берёт браузер читателя раз в 30 с, пока вкладка открыта. Футбол и НХЛ — ESPN (отдаёт любому
   сайту), КХЛ — приложение лиги (отдаёт нашему домену). Фото игроков нет сознательно: у ESPN они есть у трети игроков
   и это чужие права; эмблема клуба отвечает на главный вопрос — за кого событие. */
(function () {
  'use strict';
  var ESPN = 'https://site.api.espn.com/apis/site/v2/sports/', KHL = 'https://khl.api.webcaster.pro/api/khl_mobile/event_v2.json?id=';
  var STEP = 30000, WINDOW = 4 * 3600;
  var BALL = '<svg class="lv-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#fff"/><path d="M12 7.3l3.7 2.7-1.4 4.4H9.7L8.3 10z" ' +
    'fill="#0b1020"/><path d="M12 2.3v5M15.7 10l5.2-1.8M14.3 14.4l3.2 4.4M9.7 14.4l-3.2 4.4M8.3 10L3.1 8.2" stroke="#0b1020" stroke-width="1.5" fill="none"/></svg>';
  var PUCK = '<svg class="lv-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5v3.5c0 2 4 3.6 9 3.6s9-1.6 9-3.6v-3.5" fill="#aab4dc"/>' +
    '<ellipse cx="12" cy="10.5" rx="9" ry="3.6" fill="#fff"/></svg>';

  function esc(s) { var d = document.createElement('i'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function per(n) { return ({1: '1-й', 2: '2-й', 3: '3-й'})[n] || (n > 3 ? 'овертайм' : ''); }

  /* ── источники → {state: pre|in|post, clock, h, a, ev: [{t, kind, who, ast, side}]} по порядку времени ── */
  function espn(path, id) {
    return fetch(ESPN + path + '/summary?event=' + id).then(function (r) { return r.json(); }).then(function (d) {
      var c = d.header.competitions[0], st = c.status || {}, type = st.type || {}, side = {}, sc = {}, ev = [];
      c.competitors.forEach(function (x) { side[x.team.id] = x.homeAway; sc[x.homeAway] = x.score; });
      (d.keyEvents || []).forEach(function (k) {   // футбол
        var t = ((k.type || {}).text || '').toLowerCase(), p = k.participants || [];
        var kind = /own goal/.test(t) ? 'own' : /goal|penalty - scored/.test(t) ? 'goal' : /red card/.test(t) ? 'red' : /yellow card/.test(t) ? 'yellow' : '';
        if (kind && k.team) ev.push({t: (k.clock || {}).displayValue || '', kind: kind, side: side[k.team.id],
          who: p[0] && p[0].athlete && p[0].athlete.displayName, ast: kind === 'goal' && p[1] && p[1].athlete ? p[1].athlete.displayName : ''});
      });
      if (!d.keyEvents) (d.plays || []).forEach(function (p) {   // НХЛ
        if (!p.scoringPlay || !p.team) return;
        var w = p.participants || [];
        ev.push({t: ((p.clock || {}).displayValue || ''), sub: per((p.period || {}).number), kind: 'goal', side: side[p.team.id],
          who: w[0] && w[0].athlete && w[0].athlete.displayName,
          ast: w.slice(1).map(function (x) { return x.athlete && x.athlete.displayName; }).filter(Boolean).join(', ')});
      });
      var half = /HALFTIME/.test(type.name || '');
      return {state: type.state, h: sc.home, a: sc.away, ev: ev,
              clock: type.state !== 'in' ? '' : half ? 'перерыв' : path.indexOf('hockey') === 0 ? per(st.period) + ' период' : (st.displayClock || '')};
    });
  }

  function khl(id) {
    return fetch(KHL + id).then(function (r) { return r.json(); }).then(function (d) {
      var e = d.event, s = (e.score || '').split(':'), g = e.game_state_key;
      var state = g === 'not_yet_started' ? 'pre' : g === 'finished' ? 'post' : 'in';
      return {state: state, h: s[0], a: s[1], clock: state === 'in' ? (e.period > 0 ? per(e.period) + ' период' : 'идёт') : '',
        ev: (e.goals || []).map(function (x) {
          return {t: (Math.floor((x.time || 0) / 60) + 1) + "'", kind: 'goal', score: x.score, who: (x.author || {}).name,
                  side: (x.author || {}).team_id === e.team_a.id ? 'home' : 'away',
                  ast: (x.assistants || []).map(function (y) { return y.name; }).join(', ')};
        })};
    });
  }

  function load(d) { return d.src === 'khl' ? khl(d.id) : espn(d.path, d.id); }

  function status(m) {
    return m.state === 'post' ? '<span class="lv-st end">Матч окончен</span>'
      : '<span class="lv-st"><i class="live-dot" aria-hidden="true"></i>LIVE' + (m.clock ? ' ' + esc(m.clock) : '') + '</span>';
  }
  function withScore(ev) {   // счёт после каждого гола — по порядку; автогол засчитываем сопернику
    var h = 0, a = 0;
    return ev.map(function (x) {
      if (x.kind === 'goal' || x.kind === 'own') {
        if ((x.side === 'home') !== (x.kind === 'own')) h++; else a++;
        x.score = x.score || h + ':' + a;
      }
      return x;
    });
  }

  /* ── страница матча ── */
  function matchPage(b) {
    var d = b.dataset, k = +d.k, ice = d.ice === '1', timer = 0, mid = document.querySelector('.arena .mid');
    var crest = [].map.call(b.querySelectorAll('.lv-tm'), function (t) { var i = t.querySelector('.lg'); return i ? i.outerHTML : ''; });
    function arena(m) {
      if (!mid) return;
      var sc = mid.querySelector('.lv-score');
      if (!sc) {
        [].forEach.call(mid.querySelectorAll('time, .cd'), function (el) { el.style.display = 'none'; });
        if (mid.firstElementChild && mid.firstElementChild.tagName === 'SMALL') mid.firstElementChild.style.display = 'none';
        mid.insertAdjacentHTML('afterbegin', '<span class="sc lv-score"></span><span class="lv-mid"></span>');
        sc = mid.querySelector('.lv-score');
      }
      sc.textContent = m.h + ':' + m.a;
      mid.querySelector('.lv-mid').innerHTML = status(m);
    }
    function row(x) {
      var home = x.side !== 'away', icon = x.kind === 'yellow' ? '<i class="lv-cd" aria-hidden="true"></i>'
        : x.kind === 'red' ? '<i class="lv-cd r" aria-hidden="true"></i>' : ice ? PUCK : BALL;
      var what = x.kind === 'own' ? 'автогол' : x.kind === 'yellow' ? 'жёлтая карточка' : x.kind === 'red' ? 'красная карточка' : x.ast ? 'пас: ' + x.ast : '';
      var ev = '<div class="lv-e">' + (crest[home ? 0 : 1] || '') + icon + '<span><b>' + esc(x.who || '') + '</b>' +
        (what ? '<small>' + esc(what) + '</small>' : '') + '</span></div>';
      return '<li class="' + (home ? 'h' : 'a') + ' k-' + x.kind + '">' + ev + '<span class="lv-m">' + esc(x.t) +
        (x.sub ? '<em>' + esc(x.sub) + '</em>' : x.score && x.kind !== 'yellow' && x.kind !== 'red' ? '<em>' + esc(x.score) + '</em>' : '') + '</span></li>';
    }
    function tick() {
      var now = Date.now() / 1000;
      if (document.hidden || now < k - 300 || now > k + WINDOW) return;
      load(d).then(function (m) {
        if (m.state === 'pre') return;
        arena(m);
        var ev = withScore(m.ev).slice().reverse();
        b.querySelector('.lv-tl').innerHTML = ev.length ? ev.map(row).join('')
          : '<li class="lv-none">' + (m.state === 'post' ? 'Матч без голов.' : 'Голов пока нет — хроника появится здесь.') + '</li>';
        b.hidden = false;
        if (m.state === 'post') clearInterval(timer);
      }).catch(function () {});   // источник не ответил — оставляем как было, попробуем через 30 с
    }
    tick(); timer = setInterval(tick, STEP);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  }

  /* ── страница Live: «Сейчас в эфире» ── */
  function livePage(sec) {
    var cards = [].slice.call(sec.querySelectorAll('.lvc'));
    function tick() {
      var now = Date.now() / 1000;
      if (document.hidden) return;
      cards.forEach(function (c) {
        var d = c.dataset;
        if (now < +d.k - 300 || now > +d.k + WINDOW) { c.hidden = true; return; }
        load(d).then(function (m) {
          c.hidden = m.state !== 'in';
          if (c.hidden) return;
          c.querySelector('.lv-st').outerHTML = status(m);
          var pr = c.querySelectorAll('.pr');
          pr[0].textContent = m.h; pr[1].textContent = m.a;
          var goals = withScore(m.ev).filter(function (x) { return x.kind === 'goal' || x.kind === 'own'; }), g = goals[goals.length - 1];
          c.querySelector('.lv-pk').innerHTML = g ? (d.ice === '1' ? PUCK : BALL) + ' ' + esc(g.t) + ' ' + esc(g.who || '') + ' · ход матча →'
            : 'Голов пока нет · ход матча →';
        }).catch(function () {}).then(function () { sec.hidden = !cards.some(function (x) { return !x.hidden; }); });
      });
    }
    tick(); setInterval(tick, STEP * 2);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  }

  /* немного своих правил: остальное — классы сайта (.arena .sc, .mc, .grid, .pk) и его переменные */
  var css = '.lvc[hidden],.live[hidden],.live-now[hidden]{display:none!important}.lvc .w span:last-child::after{content:none!important}' +
    '.live h2 .live-dot,.live-now h2 .live-dot{width:.3em;height:.3em;margin-right:.35em;animation-duration:2s}' +
    '.lv-st{display:inline-flex;align-items:center;gap:6px;padding:5px 12px 4px;background:#e5322d;color:#fff;' +
    'font:900 var(--step-1,18px)/1 var(--cond,inherit);letter-spacing:.04em;clip-path:polygon(7px 0,100% 0,calc(100% - 7px) 100%,0 100%)}' +
    '.lv-st .live-dot{background:#fff;box-shadow:none;width:.45em;height:.45em}.lv-st.end{background:rgba(255,255,255,.16)}' +
    '.lv-mid{display:block}.mc .lv-st{font-size:15px;padding:3px 10px 2px}.lvc .pr{color:#fff}.lv-pk{display:flex;align-items:center;gap:8px}' +
    '.lv-i{width:20px;height:20px;flex:none}.live{margin:0 0 var(--space-m,24px)}.live h2{display:flex;align-items:center;gap:.3em}' +
    '.lv-heads{display:grid;grid-template-columns:1fr 64px 1fr;max-width:720px;margin:0 auto 6px;color:var(--dim,#a3aed2);font-size:var(--step--1,15px)}' +
    '.lv-tm{display:flex;align-items:center;gap:8px}.lv-tm.h{justify-content:flex-end;grid-column:1}.lv-tm.a{grid-column:3}' +
    '.lv-tm .lg,.lv-e .lg{width:26px;height:26px;padding:3px;object-fit:contain;flex:none;border-radius:50%;background:#fff;box-sizing:border-box}.lv-tl{list-style:none;max-width:720px;margin:0 auto;padding:0}' +
    '.lv-tl li{display:grid;grid-template-columns:1fr 64px 1fr;align-items:center;padding:10px 0;border-top:1px solid var(--line,#26315f)}' +
    '.lv-m{grid-column:2;grid-row:1;text-align:center;font:900 var(--step-2,22px)/1 var(--cond,inherit);color:var(--gold,#ffcf5c)}' +
    '.lv-m em{display:block;margin-top:3px;font-style:normal;font-size:.72em;color:#fff}' +
    '.lv-e{grid-row:1;display:flex;align-items:center;gap:8px;line-height:1.25}' +
    '.lv-e small{display:block;color:var(--dim,#a3aed2);font-size:13px}.lv-e b{font-weight:800}' +
    'li.h .lv-e{grid-column:1;justify-content:flex-end;text-align:right;flex-direction:row-reverse}li.a .lv-e{grid-column:3}' +
    'li.k-yellow b,li.k-red b{font-weight:600;color:#cfd6f5}li.k-yellow .lv-m,li.k-red .lv-m{color:var(--dim,#a3aed2);font-size:var(--step-1,18px)}' +
    '.lv-cd{display:inline-block;width:12px;height:16px;flex:none;border-radius:2px;background:#ffd23f;transform:rotate(8deg)}.lv-cd.r{background:#ff4d4d}' +
    '.lv-none{display:block!important;text-align:center;color:var(--dim,#a3aed2)}';
  var tag = document.createElement('style'); tag.textContent = css; document.head.appendChild(tag);

  var box = document.querySelector('.live[data-id]');
  if (box) matchPage(box);
  var sec = document.querySelector('.live-now');
  if (sec) livePage(sec);
})();
