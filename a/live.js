/* Прямой эфир матча: счёт, минута, голы с авторами и ассистентами, карточки — пока матч идёт.
   Сайт статический, поэтому данные берёт сам браузер читателя, раз в 30 секунд и только пока вкладка открыта:
   футбол и НХЛ — ESPN (отдаёт любому сайту), КХЛ — приложение лиги (отдаёт нашему домену). Поиску это не видно и не нужно:
   это для тех, кто уже пришёл на страницу. Без скрипта и без сети страница просто остаётся как была.
   .live[data-id] — блок на странице матча; .live-now[data-matches] — «Сейчас в эфире» на странице Live. */
(function () {
  'use strict';
  var ESPN = 'https://site.api.espn.com/apis/site/v2/sports/', KHL = 'https://khl.api.webcaster.pro/api/khl_mobile/event_v2.json?id=';
  var STEP = 30000, WINDOW = 4 * 3600;   // опрос; сколько секунд после начала матч может ещё идти

  function esc(s) { var d = document.createElement('i'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function ru(n) { return ({1: '1-й', 2: '2-й', 3: '3-й'})[n] || (n > 3 ? 'ОТ' : ''); }

  /* ── источники → один вид: {state: pre|in|post, clock, h, a, ev: [{t, kind, who, ast, side}]} ── */
  function espn(path, id) {
    return fetch(ESPN + path + '/summary?event=' + id).then(function (r) { return r.json(); }).then(function (d) {
      var c = d.header.competitions[0], st = c.status || {}, side = {}, sc = {};
      c.competitors.forEach(function (x) { side[x.team.id] = x.homeAway; sc[x.homeAway] = x.score; });
      var ev = [];
      (d.keyEvents || []).forEach(function (k) {   // футбол
        var t = ((k.type || {}).text || '').toLowerCase(), p = k.participants || [];
        var kind = /own goal/.test(t) ? 'own' : /goal|penalty - scored/.test(t) ? 'goal' : /red card/.test(t) ? 'red' : /yellow card/.test(t) ? 'yellow' : '';
        if (!kind || !k.team) return;
        ev.push({t: (k.clock || {}).displayValue || '', kind: kind, who: p[0] && p[0].athlete && p[0].athlete.displayName,
                 ast: kind === 'goal' && p[1] && p[1].athlete ? p[1].athlete.displayName : '', side: side[k.team.id]});
      });
      if (!d.keyEvents) (d.plays || []).forEach(function (p) {   // НХЛ: голы — scoringPlay
        if (!p.scoringPlay || !p.team) return;
        var who = p.participants || [];
        ev.push({t: ru((p.period || {}).number) + ' пер., ' + ((p.clock || {}).displayValue || ''), kind: 'goal',
                 who: who[0] && who[0].athlete && who[0].athlete.displayName,
                 ast: who.slice(1).map(function (x) { return x.athlete && x.athlete.displayName; }).filter(Boolean).join(', '),
                 side: side[p.team.id]});
      });
      var type = st.type || {};
      var clock = type.state === 'in' ? (/half/i.test(type.name || '') && /HT|Half/i.test(type.shortDetail || '') ? 'перерыв'
                  : path.indexOf('hockey') === 0 ? ru(st.period) + ' период' : st.displayClock || '') : '';
      return {state: type.state, clock: clock, h: sc.home, a: sc.away, ev: ev};
    });
  }

  function khl(id) {
    return fetch(KHL + id).then(function (r) { return r.json(); }).then(function (d) {
      var e = d.event, s = (e.score || '').split(':'), state = e.game_state_key;
      state = state === 'not_yet_started' ? 'pre' : state === 'finished' ? 'post' : 'in';
      var ev = (e.goals || []).map(function (g) {
        var m = Math.floor((g.time || 0) / 60) + 1;
        return {t: m + "'", kind: 'goal', who: (g.author || {}).name, side: (g.author || {}).team_id === e.team_a.id ? 'home' : 'away',
                ast: (g.assistants || []).map(function (x) { return x.name; }).join(', ')};
      });
      return {state: state, clock: state === 'in' ? (e.period > 0 ? ru(e.period) + ' период' : 'идёт') : '', h: s[0], a: s[1], ev: ev};
    });
  }

  function load(b) { return b.dataset.src === 'khl' ? khl(b.dataset.id) : espn(b.dataset.path, b.dataset.id); }

  var ICON = {goal: 'ball', own: 'ball', yellow: 'ycard', red: 'rcard'};
  function head(m) {
    return m.state === 'post' ? '<span class="lv-end">Матч окончен</span>'
      : '<span class="lv-on"><i class="live-dot" aria-hidden="true"></i>LIVE' + (m.clock ? ' · ' + esc(m.clock) : '') + '</span>';
  }
  function events(m, ice, n) {
    var list = m.ev.slice(-(n || 99)).reverse();
    return list.length ? '<ul class="lv-ev">' + list.map(function (x) {
      var icon = ice && x.kind !== 'yellow' && x.kind !== 'red' ? 'hockey' : ICON[x.kind];
      return '<li class="' + (x.side === 'away' ? 'a' : 'h') + '"><span class="lv-t">' + esc(x.t) + '</span>' +
        '<i class="ico ico-' + icon + '" aria-hidden="true"></i><b>' + esc(x.who || '') + '</b>' +
        (x.kind === 'own' ? ' <small>автогол</small>' : '') + (x.ast ? ' <small>пас: ' + esc(x.ast) + '</small>' : '') + '</li>';
    }).join('') + '</ul>' : '';
  }

  /* ── страница матча ── */
  function matchBox(b) {
    var k = +b.dataset.k, ice = b.dataset.ice === '1', timer = 0;
    function tick() {
      var now = Date.now() / 1000;
      if (document.hidden || now < k - 300 || now > k + WINDOW) return;
      load(b).then(function (m) {
        if (m.state === 'pre') return;
        b.hidden = false;
        b.innerHTML = '<div class="lv-top">' + head(m) + '</div><div class="lv-sc"><b>' + esc(b.dataset.h) + '</b><strong>' +
          esc(m.h) + ' : ' + esc(m.a) + '</strong><b>' + esc(b.dataset.a) + '</b></div>' + events(m, ice) +
          (m.ev.length ? '' : '<p class="lv-none">' + (m.state === 'post' ? 'Без голов.' : 'Голов пока нет.') + '</p>');
        if (m.state === 'post') clearInterval(timer);
      }).catch(function () {});   // источник не ответил — блок остаётся как был, попробуем через 30 с
    }
    tick(); timer = setInterval(tick, STEP);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  }

  /* ── страница Live: «Сейчас в эфире» ── */
  function nowBox(b) {
    var all = [];
    try { all = JSON.parse(b.dataset.matches || '[]'); } catch (e) { return; }
    var grid = b.querySelector('.lv-grid'), cards = {};
    function tick() {
      var now = Date.now() / 1000, live = all.filter(function (x) { return now >= x.k - 300 && now <= x.k + WINDOW; });
      if (document.hidden || !live.length) return;
      Promise.all(live.map(function (x) {
        return load({dataset: x}).then(function (m) { return [x, m]; }).catch(function () { return [x, null]; });
      })).then(function (rows) {
        rows = rows.filter(function (r) { return r[1] && r[1].state === 'in'; });
        b.hidden = !rows.length;
        grid.innerHTML = rows.map(function (r) {
          var x = r[0], m = r[1];
          return '<a class="lv-card" href="' + esc(x.u) + '"><div class="lv-top">' + head(m) + '<span class="lv-lg">' + esc(x.lg) + '</span></div>' +
            '<div class="lv-sc"><b>' + esc(x.h) + '</b><strong>' + esc(m.h) + ' : ' + esc(m.a) + '</strong><b>' + esc(x.a) + '</b></div>' +
            events(m, x.ice === '1', 2) + '<span class="lv-go">Ход матча и прогноз ИИ →</span></a>';
        }).join('');
      });
    }
    tick(); setInterval(tick, STEP * 2);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  }

  /* стили блока — здесь, а не в style.css: файл стилей сейчас переделывается под новый визуал, цвета берём из его переменных */
  var css = '.live,.live-now{margin:0 0 var(--space-m,24px)}.live{padding:16px 20px;border-radius:6px 22px 6px 22px;background:rgba(255,59,48,.07);' +
    'box-shadow:inset 0 0 0 1px rgba(255,59,48,.35)}.lv-top{display:flex;justify-content:space-between;align-items:center;gap:10px;' +
    'font-weight:800;font-size:14px;letter-spacing:.04em}.lv-on{color:#ff6b61}.lv-end{color:var(--dim,#9aa3c0)}.lv-lg{color:var(--dim,#9aa3c0);' +
    'font-weight:600;letter-spacing:0}.lv-sc{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;margin:10px 0}' +
    '.lv-sc b{font-weight:800}.lv-sc b:last-child{text-align:right}.lv-sc strong{font:900 clamp(34px,6vw,48px)/1 var(--cond,inherit);' +
    'color:#fff;white-space:nowrap}.lv-ev{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}.lv-ev li{display:flex;' +
    'align-items:baseline;gap:6px;flex-wrap:wrap;line-height:1.4}.lv-ev li.a{justify-content:flex-end;text-align:right}.lv-t{min-width:3.2em;' +
    'color:var(--gold,#ffcf5c);font-weight:800}.lv-ev small{color:var(--dim,#9aa3c0)}.lv-none{margin:4px 0 0;color:var(--dim,#9aa3c0)}' +
    '.lv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}.lv-card{display:block;padding:14px 16px;' +
    'color:var(--ink,#fff);text-decoration:none;border-radius:6px 18px 6px 18px;background:rgba(255,59,48,.07);box-shadow:inset 0 0 0 1px ' +
    'rgba(255,59,48,.35)}.lv-card:hover{background:rgba(255,59,48,.12)}.lv-card .lv-sc strong{font-size:34px}.lv-go{display:block;' +
    'margin-top:8px;color:var(--gold,#ffcf5c);font-size:14px}';
  var tag = document.createElement('style'); tag.textContent = css; document.head.appendChild(tag);

  var box = document.querySelector('.live[data-id]');
  if (box) matchBox(box);
  var feed = document.querySelector('.live-now[data-matches]');
  if (feed) nowBox(feed);
})();
