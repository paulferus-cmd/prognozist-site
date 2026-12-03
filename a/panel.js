// Мини-апп «Панель». Данные — зашифрованный файл из ветки panel (его раз в час кладёт panel.py), ключ — в адресе кнопки бота.
// Поисковые фразы и метки приходят от чужих людей, поэтому всё выводится только через textContent.
// Всё внутри функции: Telegram на iPhone создаёт на странице свои глобальные переменные (head и др.) и затирал наши (01.12.2026).
(() => {
'use strict';
const DATA_URL = 'https://raw.githubusercontent.com/paulferus-cmd/prognozist-site/panel/data.txt';
// Запасные пути: raw.githubusercontent.com у части провайдеров (Вьетнам, РФ) не открывается. Первый ответивший выигрывает,
// следующий подключается, если прежние молчат; последний — копия на самом сайте, она обновляется вместе с ним (4 раза в сутки).
const SOURCES = [[DATA_URL, 0], ['https://api.github.com/repos/paulferus-cmd/prognozist-site/contents/data.txt?ref=panel', 1500],
  ['https://cdn.jsdelivr.net/gh/paulferus-cmd/prognozist-site@panel/data.txt', 3000], ['panel.txt', 4500]];
const usdDay = d => (D.usd || {})[d] ?? (D.ai[d] || 0) * D.cost;
const $app = document.getElementById('app');
let D, tab = 'sum', per = 7, filter = 'all', all = {};

// ── Telegram ──
function tg(event, data) {
  try {
    const d = data || {};
    if (window.TelegramWebviewProxy) window.TelegramWebviewProxy.postEvent(event, JSON.stringify(d));
    else if (window.external && 'notify' in window.external) window.external.notify(JSON.stringify({eventType: event, eventData: d}));
    else if (window.parent !== window) window.parent.postMessage(JSON.stringify({eventType: event, eventData: d}), '*');
    else return false;
    return true;
  } catch (e) { return false; }
}
tg('web_app_ready'); tg('web_app_expand');
for (const e of ['header', 'background', 'bottom_bar']) tg(`web_app_set_${e}_color`, {color: '#060918'});

// ── мелочи ──
function el(name, attrs, ...kids) {
  const [tag, ...cls] = name.split('.'), svg = /^(svg|g|rect|path|line|text|circle|polyline)$/.test(tag);
  const n = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag || 'div');
  if (cls.length) n.setAttribute('class', cls.join(' '));
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid);
  return n;
}
const num = n => Math.round(n).toLocaleString('ru-RU');
const pct = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
const word = (n, one, few, many) => {
  const t = Math.abs(n) % 100, o = t % 10;
  return num(n) + ' ' + (t > 10 && t < 20 ? many : o === 1 ? one : o > 1 && o < 5 ? few : many);
};
const sum = a => a.reduce((x, y) => x + y, 0);
const usd = n => '$' + (n % 1 ? n.toFixed(2) : num(n));
const rub = n => num(n) + ' ₽';
const shortDay = d => d.slice(8) + '.' + d.slice(5, 7);
const when = iso => new Date(iso).toLocaleString('ru-RU', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}).replace(',', '');
const clock = iso => new Date(iso).toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
const mskDay = iso => new Date(Date.parse(iso) + 3 * 36e5).toISOString().slice(0, 10);
const shift = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
const lastDays = (n, skip) => Array.from({length: n}, (_, i) => shift(D.today, i - n + 1 - (skip || 0))).filter(d => d >= D.start);
const days = () => lastDays(per);
const before = () => per === 1 ? lastDays(1, 1) : lastDays(per, per);       // прошлый такой же период
const inPer = (iso, ds) => (ds || days()).includes(mskDay(iso));
const perName = () => ({1: 'сегодня', 7: 'за 7 дней', 30: 'за 30 дней'})[per];
const SEARCH = 'Переходы из поисковых систем', DIRECT = 'Прямые заходы';

function delta(now, old, what) {
  if (!before().length) return null;
  const d = now - old;
  return el(`span.${d > 0 ? 'up' : d < 0 ? 'down' : 'same'}`, {style: 'display:inline;font-size:inherit'},
    (d > 0 ? '▲ +' : d < 0 ? '▼ −' : '= ') + num(Math.abs(d)), el('span', {style: 'display:inline;font-size:inherit;color:var(--dim)'}, ' ' + what));
}
const versus = () => per === 1 ? 'ко вчера' : 'к прошлым';
function link(href, ...kids) {
  return el('a', {href, target: '_blank', rel: 'noopener', onclick: e => {
    const t = href.match(/^https:\/\/t\.me(\/.+)/);
    if (t ? tg('web_app_open_tg_link', {path_full: t[1]}) : tg('web_app_open_link', {url: href})) e.preventDefault();
  }}, ...kids);
}
const card = (title, sub, ...kids) => el('section.card', null, el('h2', null, title), sub && el('p', null, sub), ...kids);
const wide = node => { node.classList.add('wide'); return node; };

// ── данные по дням ──
const S = () => D.site || {src: [], phrases: [], countries: [], devices: [], pages: [], total: {}, own: {}, users: {}, names: {}};
const visits = ds => sum(S().src.filter(r => ds.includes(r[0])).map(r => r[2]));
const search = ds => sum(S().src.filter(r => ds.includes(r[0]) && r[1] === SEARCH).map(r => r[2]));
const clicks = ds => sum(ds.map(d => sum(Object.values(D.go[d] || {}))));
// события PARI (пишет скрипт-приёмник): регистрация, первый депозит, депозит, бейслайн пробит
const REG = /регистр|reg|sign/i, FTD = /первый|ftd/i, DEP = /депозит|dep|ftd/i, BASE = /бейслайн|baseline/i;
const CPA = 5500;   // ₽ за игрока, пробившего бейслайн 500 ₽ (PARI, оффер 812)
const money = ds => {
  const list = D.pb.filter(p => ds.includes(mskDay(p.t)));
  const deps = list.filter(p => DEP.test(p.ev)), most = new Map();
  // ponytail: deposits_amount у PARI похоже на сумму всех депозитов игрока — берём максимум на игрока; если окажется суммой
  // одного депозита, цифра будет занижена (поправить на sum по событиям «депозит»)
  for (const p of deps) most.set(p.user, Math.max(most.get(p.user) || 0, p.amt || 0));
  return {list, regs: list.filter(p => REG.test(p.ev)).length, ftd: list.filter(p => FTD.test(p.ev)).length,
    base: list.filter(p => BASE.test(p.ev)).length, users: most.size, amt: sum([...most.values()])};
};
const played = ds => D.matches.filter(m => m.hit !== null && inPer(m.t, ds));
const at = (hist, day) => { const k = Object.keys(hist).filter(d => d <= day).sort().pop(); return k ? hist[k] : null; };
const group = (rows, ds) => {
  const out = new Map();
  for (const [d, name, n] of rows) if (ds.includes(d)) out.set(name, (out.get(name) || 0) + n);
  return [...out].sort((a, b) => b[1] - a[1]);
};

// ── детали ──
function bars(id, list, opt) {   // [[название, число, подпись?, ссылка?]]
  const o = opt || {}, top = Math.max(1, ...list.map(r => r[1])), n = o.n || 6, show = all[id] || list.length <= n + 2 ? list : list.slice(0, n);
  if (!list.length) return el('p.zero', null, o.empty || 'Пока пусто.');
  return el('div', null,
    el(`ul.bars${o.gold ? '.gold' : ''}`, null, show.map(([name, n, small, href]) => el('li', null,
      el('span', null, href ? link(href, name) : name), el('b', null, o.fmt ? o.fmt(n) : num(n)),
      el('div.t', null, el(`i${n ? '' : '.z'}`, {style: `width:${n * 100 / (o.max || top)}%`})), small && el('small', null, small)))),
    list.length > show.length && el('button.more', {onclick: () => { all[id] = 1; draw(); }}, `Показать все (${list.length})`));
}

function chart(series, ds, opt) {   // series: [{name, color, get(day)}] — столбики по дням, части друг на друге
  const o = opt || {}, W = Math.max(260, innerWidth < 820 ? innerWidth - 60 : Math.min(innerWidth, 980) * (o.half ? .5 : 1) - (o.half ? 52 : 60)), H = 190, L = 30, B = 24, T = 18, n = ds.length;
  const val = ds.map(d => series.map(s => s.get(d) || 0)), tot = val.map(sum), max = Math.max(...tot, 0);
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find(x => max / x <= 4) || max / 4;
  const top = Math.max(step, Math.ceil(max / step) * step), y = v => T + (H - T - B) * (1 - v / top), band = (W - L) / n, w = Math.min(24, band * .62);
  const box = el('div.chart'), svg = el('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || ''});
  let tip;
  const hide = () => { if (tip) tip.remove(); tip = null; svg.querySelectorAll('.on').forEach(x => x.classList.remove('on')); };
  for (let v = 0; v <= top + step / 2; v += step) {
    svg.append(el('line', {x1: L, x2: W, y1: y(v), y2: y(v), stroke: 'rgba(255,255,255,.09)', 'stroke-width': 1}),
      el('text', {x: L - 7, y: y(v) + 4, 'text-anchor': 'end'}, v >= 10000 ? v / 1000 + 'K' : num(v)));
  }
  const every = Math.ceil(n / 7), best = tot.indexOf(max);
  ds.forEach((d, i) => {
    const cx = L + band * (i + .5), x = cx - w / 2;
    let base = 0;
    series.forEach((s, k) => {
      const v = val[i][k];
      if (!v) return;
      const last = val[i].slice(k + 1).every(z => !z), y1 = y(base + v), h = Math.max(1, y(base) - y1 - (base ? 2 : 0)), r = last ? Math.min(4, h) : 0;
      svg.append(el('path', {d: `M${x} ${y1 + h}V${y1 + r}Q${x} ${y1} ${x + r} ${y1}H${x + w - r}Q${x + w} ${y1} ${x + w} ${y1 + r}V${y1 + h}Z`, fill: s.color}));
      base += v;
    });
    if (tot[i] && (n <= 7 || i === best || i === n - 1)) svg.append(el('text.v', {x: cx, y: y(tot[i]) - 6, 'text-anchor': 'middle'}, num(tot[i])));
    if ((n - 1 - i) % every === 0) svg.append(el('text', {x: cx, y: H - 6, 'text-anchor': 'middle'}, shortDay(d)));
    const show = () => {
      hide();
      hit.classList.add('on');
      tip = el('div.tip', null, el('b', null, shortDay(d) + (d === D.today ? ', ещё идёт' : '')),
        series.map((s, k) => el('span', null, el('i.dot', {style: `background:${s.color}`}), `${s.name}: ${num(val[i][k])}`)));
      box.append(tip);
      const bw = box.clientWidth, pos = cx / W * bw;
      tip.style.left = Math.max(0, Math.min(bw - tip.offsetWidth, pos < bw / 2 ? pos + 16 : pos - tip.offsetWidth - 16)) + 'px';
    };
    const hit = el('rect.hit', {x: L + band * i, y: T - 6, width: band, height: H - T - B + 6, tabindex: 0, role: 'button',
      'aria-label': `${shortDay(d)}: ` + series.map((s, k) => `${s.name} ${val[i][k]}`).join(', '),
      onpointerenter: show, onpointerdown: show, onfocus: show, onblur: hide, onpointerleave: e => e.pointerType === 'mouse' && hide()});
    svg.append(hit, el('rect.hl', {x: L + band * i, y: T - 6, width: band, height: H - T - B + 6}));
  });
  box.append(svg);
  return el('div', null, box,
    series.length > 1 && el('div.legend', null, series.map(s => el('span', null, el('i.dot', {style: `background:${s.color}`}), s.name))),
    el('details', null, el('summary', null, 'Таблицей'), el('table', null,
      el('tr', null, el('th', null, 'День'), series.map(s => el('th', null, s.name)), series.length > 1 && el('th', null, 'Всего')),
      [...ds].reverse().map(d => { const i = ds.indexOf(d); return el('tr', null, el('td', null, shortDay(d)), val[i].map(v => el('td', null, num(v))), series.length > 1 && el('td', null, num(tot[i]))); }))));
}
const visitSeries = () => [
  {name: 'Из поиска', color: 'var(--s1)', get: d => sum(S().src.filter(r => r[0] === d && r[1] === SEARCH).map(r => r[2]))},
  {name: 'Прямые', color: 'var(--s2)', get: d => sum(S().src.filter(r => r[0] === d && r[1] === DIRECT).map(r => r[2]))},
  {name: 'Остальные', color: 'var(--s3)', get: d => sum(S().src.filter(r => r[0] === d && r[1] !== SEARCH && r[1] !== DIRECT).map(r => r[2]))}];
const chartDays = () => per === 1 ? lastDays(7) : days();   // «Сегодня» — один столбик, смысла нет: показываем неделю

// ── экраны ──
const PICK = {home: 'победа хозяев', draw: 'ничья', away: 'победа гостей'};
const pickName = m => m.p === 'draw' ? 'ничья' : 'победа: ' + (m.p === 'home' ? m.h : m.a);
const EV = p => p.ev ? p.ev[0].toUpperCase() + p.ev.slice(1) : 'Событие ' + (p.brand || '');
const label = s => D.labels[s] || s || 'без метки';

function pbRow(p) {
  return el('li.cash', null, el('i', null, REG.test(p.ev) ? '+' : BASE.test(p.ev) ? '★' : '₽'), el('b', null, EV(p)), el('em', null, p.amt ? rub(p.amt) : ''),
    el('small', null, [when(p.t), label(p.sub), p.cc, p.user && 'игрок ' + p.user].filter(Boolean).join(' · ')));
}
function matchRow(m) {
  const done = m.hit !== null;
  return el(`li${done ? m.hit ? '.ok' : '.no' : ''}`, null, el('i', {'aria-label': done ? m.hit ? 'угадал' : 'мимо' : 'ждём'}, done ? m.hit ? '✓' : '✕' : '…'),
    link(m.u, `${m.h} — ${m.a}`), el('em', null, m.s || m.pct + '%'),
    el('small', null, [when(m.t), m.lg, `${pickName(m)}, ${m.pct}%`, m.o && 'кф ' + m.o].filter(Boolean).join(' · ')));
}

const funnel = () => {
  const ds = days(), v = visits(ds), c = clicks(ds), m = money(ds);
  return wide(card('Путь к деньгам', `${perName()[0].toUpperCase() + perName().slice(1)}: сколько людей дошло до каждого шага.`,
    el('ul.bars', null, [['Зашли на сайт', v], ['Нажали кнопку БК', c, v, 'от визитов'], ['Зарегистрировались', m.regs, c, 'от нажатий'],
      ['Внесли первый депозит', m.ftd, m.regs, 'от регистраций'], ['Пробили бейслайн', m.base, m.ftd, 'от первых депозитов']].map(([name, n, of, what], i) => el('li', null, el('span', null, name), el('b', null, num(n)),
      el('div.t', null, el(`i${n ? '' : '.z'}`, {style: `width:${v ? Math.min(100, n * 100 / v) : 0}%`})),
      i > 0 && el('small', null, of ? `${pct(n, of)} ${what}` : 'на прошлом шаге пока никого')))),
    el('p.note', null, 'Нажатия считает Метрика, регистрации и депозиты присылает PARI постбеками. Бейслайн — игрок поставил от 500 ₽: за него PARI платит 5 500 ₽.')));
};

// Дзен: переходы на сайт — из Метрики (каждый час), подписчики и просмотры — из студии Дзена (раз в день, API у Дзена нет)
function dzenCard() {
  const studio = D.dzen || {}, sd = Object.keys(studio).sort(), lastDay = sd[sd.length - 1], last = lastDay ? studio[lastDay] : null;
  const vis = (S().dzen || {}).days || {}, came = sum(days().map(d => vis[d] || 0));
  const pages = group(((S().dzen || {}).pages) || [], days());
  const row = (name, val, small) => el('li', null, el('i', null, '›'), el('b', null, name), el('em', null, val), el('small', null, small));
  return card('Дзен', 'Переходы на сайт считает Метрика каждый час. Подписчики и просмотры Дзен отдаёт только в студии — их списываем раз в день.',
    el('ul.rows', null,
      row('Переходы на сайт', num(came), perName()),
      row('Подписчики', last && last.subs != null ? num(last.subs) : '—', last ? `на ${shortDay(lastDay)}` : 'ещё не списывали'),
      row('Просмотры', last && last.views != null ? num(last.views) : '—', last && last.reads != null ? `дочитали ${num(last.reads)}` : 'по всем статьям')),
    chart([{name: 'Из Дзена', color: 'var(--s2)', get: d => vis[d] || 0}], chartDays(), {label: 'Переходы из Дзена на сайт по дням', half: 1}),
    bars('dzp', pages.map(([p, n]) => [S().names[p] || p, n, null, D.host + p]), {n: 6, empty: 'С Дзена на сайт пока не переходили.'}),
    bars('dza', ((last && last.articles) || []).map(a => [a.title, a.views || 0, a.reads != null ? `дочитали ${num(a.reads)}` : null, a.url]),
      {n: 6, empty: 'Статей пока нет.'}));
}

const SCREENS = {
  sum() {
    const ds = days(), old = before(), h = played(ds), hits = h.filter(m => m.hit).length, subs = at(D.subs, D.today), idx = at(D.index, D.today);
    const tile = (go, name, value, ...small) => el('button.tile', {onclick: () => open(go)}, el('span', null, name), el('b', null, value), el('small', null, ...small));
    const subsOld = at(D.subs, shift(D.today, -per)), idxOld = at(D.index, shift(D.today, -per)), m = money(ds);
    const feed = [...D.pb.map(p => [p.t, pbRow(p)]), ...D.matches.filter(m => m.hit !== null).map(m => [m.t, matchRow(m)])]
      .sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, all.feed ? 60 : 8);
    return [wide(el('div.tiles', null,
      tile('traf', 'Визиты', num(visits(ds)), delta(visits(ds), visits(old), versus()) || `людей: ${num(S().users[per] || 0)}`),
      tile('traf', 'Подписчики', subs == null ? '—' : num(subs), subsOld == null ? 'в Telegram' : delta(subs, subsOld, perName())),
      tile('traf', 'В поиске Яндекса', idx == null ? '—' : num(idx), idxOld != null && idx !== idxOld ? delta(idx, idxOld, perName()) : `из ${word(D.pages, 'страницы', 'страниц', 'страниц')}`),
      tile('prog', 'Точность ИИ', pct(hits, h.length), h.length ? `${hits} из ${h.length}` : 'матчей не было'))),
      funnel(),
      wide(card('Визиты по дням', null, chart(visitSeries(), chartDays(), {label: 'Визиты по дням и источникам'}))),
      wide(card('Последние события', null, feed.length ? el('ul.rows', null, feed.map(f => f[1])) : el('p', null, 'Пока пусто.'),
        !all.feed && feed.length === 8 && el('button.more', {onclick: () => { all.feed = 1; draw(); }}, 'Показать больше')))];
  },

  cash() {
    const ds = days(), m = money(ds), by = new Map();
    for (const d of ds) for (const [s, n] of Object.entries(D.go[d] || {})) by.set(s, (by.get(s) || 0) + n);
    const usd = usdDay;   // факт по токенам, а за дни до 01.12 — оценка
    const cost = sum(ds.map(usd)), month = D.today.slice(0, 7);
    return [wide(el('div.tiles', null,
      el('div.tile', null, el('span', null, 'Регистрации'), el('b', null, num(m.regs)), el('small', null, perName())),
      el('div.tile', null, el('span', null, 'Первые депозиты'), el('b', null, num(m.ftd)), el('small', null, `внесли ${rub(m.amt)}, это не твой доход`)),
      el('div.tile', null, el('span', null, 'Заработано'), el('b', null, rub(m.base * CPA)), el('small', null, `бейслайн: ${word(m.base, 'игрок', 'игрока', 'игроков')} × 5 500 ₽`)),
      el('div.tile', null, el('span', null, 'Расход на ИИ'), el('b', null, '$' + cost.toFixed(2)),
        el('small', null, `за месяц ≈ $${sum(Object.keys(D.ai).filter(d => d.startsWith(month)).map(usd)).toFixed(2)}`)))),
      funnel(),
      card('Откуда нажимают', `Кнопки БК, ${perName()}.`, bars('go', [...by].sort((a, b) => b[1] - a[1]).map(([s, n]) => [label(s), n]),
        {gold: 1, empty: 'Читатели кнопку ещё не нажимали. Наши с тобой нажатия (Вьетнам) не считаются.'})),
      card('Что принёс PARI', 'Регистрации, депозиты и бейслайн по мере прихода — сразу и сообщением в боте.', m.list.length
        ? el('ul.rows', null, [...m.list].reverse().slice(0, all.pb ? 200 : 10).map(pbRow)) : el('p.zero', null, `Событий ${perName()} нет.`),
        m.list.length > 10 && !all.pb && el('button.more', {onclick: () => { all.pb = 1; draw(); }}, `Показать все (${m.list.length})`)),
      wide(card('Игроки по дням', 'Регистрации и первые депозиты PARI.', chart([
        {name: 'Регистрации', color: 'var(--s1)', get: d => D.pb.filter(p => mskDay(p.t) === d && REG.test(p.ev)).length},
        {name: 'Первые депозиты', color: 'var(--s2)', get: d => D.pb.filter(p => mskDay(p.t) === d && FTD.test(p.ev)).length}],
        chartDays(), {label: 'Регистрации и первые депозиты по дням'}))),
      card('Партнёрки', null, el('ul.rows', null, D.offers.map(([name, on]) => el(`li${on ? '.ok' : ''}`, null, el('i', null, on ? '✓' : '…'), el('b', null, name),
        el('em', null, on ? 'работает' : 'ждём'), el('small', null, on ? 'кнопки на сайте и в постах' : 'не подключена'))))),
      card('Твой доход', 'Здесь — оценка по бейслайнам. Точные начисления и выплаты — в кабинете PARI.',
        el('div.links', null, link('https://pari.partnersget.com/statistics', 'Кабинет PARI')))];
  },

  traf() {
    const ds = days(), old = before(), v = visits(ds), t = ds.map(d => S().total[d]).filter(Boolean), tv = sum(t.map(x => x[0]));
    const avg = k => tv ? sum(t.map(x => x[0] * x[k])) / tv : 0, sec = Math.round(avg(2)), own = sum(ds.map(d => S().own[d] || 0));
    const ps = D.posts.filter(p => p.t && inPer(p.t, ds)), text = ps.filter(p => p.n === null);
    const subDays = Object.keys(D.subs).sort().filter(d => chartDays().includes(d));
    return [wide(el('div.tiles', null,
      el('div.tile', null, el('span', null, 'Визиты'), el('b', null, num(v)), el('small', null, delta(v, visits(old), versus()) || perName())),
      el('div.tile', null, el('span', null, 'Людей'), el('b', null, num(S().users[per] || 0)), el('small', null, `из поиска ${pct(search(ds), v)} визитов`)),
      el('div.tile', null, el('span', null, 'Время на сайте'), el('b', null, sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : sec + ' с'), el('small', null, 'в среднем на визит')),
      el('div.tile', null, el('span', null, 'Страниц за визит'), el('b', null, avg(3).toFixed(1).replace('.', ',')), el('small', null, `ушли сразу ${Math.round(avg(1))}%`)))),
      wide(card('Сайт: визиты по дням', `Без роботов и без нас с тобой${own ? ` (наших визитов ${perName()}: ${own})` : ''}.`, chart(visitSeries(), chartDays(), {label: 'Визиты по дням и источникам'}))),
      wide(dzenCard()),
      card('По каким запросам находят', `Яндекс показывает не все фразы, ${perName()}.`, bars('ph', group(S().phrases, ds), {n: 8, empty: 'Запросов пока нет.'})),
      card('Какие страницы открывают', `Первая страница визита, ${perName()}.`, bars('pg', group(S().pages, ds).map(([p, n]) => [p === '/' ? 'Главная' : S().names[p] || p, n, null, D.host + p]), {n: 8, empty: 'Визитов пока нет.'})),
      card('Откуда приходят', null, bars('src', group(S().src, ds))),
      card('Поисковики', `Визиты из поиска, ${perName()}.`, bars('en', [...new Map([['Яндекс', 0], ['Google', 0], ['Bing', 0], ...group(S().engines || [], ds)])].sort((a, b) => b[1] - a[1]))),
      card('Страны', null, bars('cc', group(S().countries, ds))),
      card('Устройства', null, bars('dev', group(S().devices, ds))),
      card('Страницы в поиске Яндекса', `Из ${num(D.pages)} на сайте. Цифра обновляется вручную: напиши боту «в поиске 12».`,
        Object.keys(D.index).length ? chart([{name: 'В поиске', color: 'var(--s1)', get: d => at(D.index, d)}], Object.keys(D.index).sort().slice(-14), {label: 'Страниц в поиске Яндекса', half: 1}) : el('p', null, 'Ещё не записывали.')),
      card('Подписчики канала', null, subDays.length ? chart([{name: 'Подписчики', color: 'var(--s3)', get: d => D.subs[d]}], subDays, {label: 'Подписчики по дням', half: 1}) : el('p', null, 'Нет данных.')),
      wide(card('Посты в Telegram', `${word(text.length, 'пост', 'поста', 'постов')}, ${word(sum(text.map(p => p.v)), 'просмотр', 'просмотра', 'просмотров')}, ${word(sum(ps.map(p => p.n || 0)), 'голос', 'голоса', 'голосов')} в опросах ${perName()}. Виден последний примерно ${word(D.posts.length, 'пост', 'поста', 'постов')}.`,
        bars('ps', [...text].sort((a, b) => b.v - a.v).map(p => [p.x.split(/ 🏆|: прогноз/)[0], p.v, when(p.t), `https://t.me/${D.channel}/${p.id}`]), {n: 6, empty: 'Постов за период нет.'})))];
  },

  prog() {
    const ds = days(), list = played(ds), hits = list.filter(m => m.hit), said = list.length ? sum(list.map(m => m.pct)) / list.length : 0;
    const bet = list.filter(m => m.o), profit = sum(bet.map(m => m.hit ? m.o - 1 : -1)), wait = D.matches.filter(m => m.hit === null);
    const lg = new Map();
    for (const m of list) { const x = lg.get(m.lg) || [0, 0]; lg.set(m.lg, [x[0] + (m.hit ? 1 : 0), x[1] + 1]); }
    const bands = [[0, 45, 'до 45%'], [45, 55, '45–54%'], [55, 65, '55–64%'], [65, 101, '65% и выше']].map(([a, b, name]) => {
      const x = list.filter(m => m.pct >= a && m.pct < b), n = x.length;
      return n && [name, Math.round(sum(x.map(m => m.pct)) / n), Math.round(x.filter(m => m.hit).length * 100 / n), n];
    }).filter(Boolean);
    const show = (filter === 'wait' ? [...wait] : D.matches.filter(m => m.hit !== null && inPer(m.t) && (filter === 'all' || m.hit === (filter === 'ok'))).reverse());
    return [wide(el('div.tiles', null,
      el('div.tile', null, el('span', null, 'Угадал'), el('b', null, pct(hits.length, list.length)), el('small', null, `${hits.length} из ${list.length}`)),
      el('div.tile', null, el('span', null, 'Обещал в среднем'), el('b', null, list.length ? Math.round(said) + '%' : '—'),
        el('small', null, list.length ? Math.round(hits.length * 100 / list.length - said) < -3 ? 'переоценивает себя' : 'держит слово' : perName())),
      el('div.tile', null, el('span', null, 'Если ставить по $1'), el('b', null, bet.length ? (profit < 0 ? '−$' : '+$') + Math.abs(profit).toFixed(1).replace('.', ',') : '—'),
        el('small', null, bet.length ? `${word(bet.length, 'ставка', 'ставки', 'ставок')}, ${profit < 0 ? '−' : '+'}${Math.abs(Math.round(profit * 100 / bet.length))}%` : 'нет коэффициентов')),
      el('div.tile', null, el('span', null, 'Ждут матча'), el('b', null, num(wait.length)), el('small', null, `разборов всего ${num(D.matches.length)}`)))),
      card('По лигам', `Доля угаданных, ${perName()}.`, bars('lg', [...lg].sort((a, b) => b[1][1] - a[1][1]).map(([n, [h, t]]) => [n, Math.round(h * 100 / t), `${h} из ${t}`]), {max: 100, n: 8, fmt: n => n + '%', empty: 'Матчей за период не было.'})),
      card('Сдерживает ли обещания', 'Если ИИ пишет «65%», такие прогнозы должны сбываться в 65 случаях из 100.', bands.length
        ? el('table', null, el('tr', null, ['Обещал', 'В среднем', 'Сбылось', 'Матчей'].map(x => el('th', null, x))),
          bands.map(([name, p, h, n]) => el('tr', null, el('td', null, name), el('td', null, p + '%'), el('td', null, h + '%'), el('td', null, n)))) : el('p', null, 'Матчей за период не было.'),
        list.length < 100 && el('p.note', null, `Матчей всего ${list.length}. До сотни эти проценты легко скачут на 10–15 пунктов.`)),
      wide(card('Матчи', null, el('div.chips', null, [['all', 'Сыграны'], ['ok', 'Угадал'], ['no', 'Мимо'], ['wait', 'Ждём']].map(([k, n]) =>
        el('button', {'aria-pressed': filter === k, onclick: () => { filter = k; draw(); }}, n))),
        show.length ? el('ul.rows', null, show.slice(0, all.m ? 400 : 15).map(matchRow)) : el('p', null, 'Таких матчей за период нет.'),
        show.length > 15 && !all.m && el('button.more', {onclick: () => { all.m = 1; draw(); }}, `Показать все (${show.length})`)))];
  },

  more() {
    const age = (Date.now() - Date.parse(D.at)) / 6e4, row = (ok, name, val, small) => el(`li.${ok ? 'ok' : 'no'}`, null, el('i', null, ok ? '✓' : '!'), el('b', null, name), el('em', null, val), el('small', null, small));
    const todo = [['2026-12-04', 'Старт прогнозов на НХЛ', 'включатся сами'], ['2026-12-07', 'Пауза РПЛ', 'до 27.02.2027'],
      ['2026-12-31', 'Конец моратория ФАС', 'после него штрафуют и за рекламу в Telegram'], ['2027-11-28', 'Истекает ключ будильника', 'иначе прогоны встанут']].filter(x => x[0] >= D.today);
    const left = d => Math.round((Date.parse(d) - Date.parse(D.today)) / 864e5);
    return [card('Здоровье', 'Время твоё, местное.', el('ul.rows', null,
        row(age < 130, 'Прогон', clock(D.at), 'каждый час в 7 минут'),
        row(D.site_at && Date.now() - Date.parse(D.site_at) < 8 * 36e5, 'Сайт обновлён', D.site_at ? when(D.site_at) : '—', `следующий раз ${when(D.next_site)}`),
        row(!D.err.length, 'Источники', D.err.length ? 'есть сбой' : 'все ответили', D.err.length ? 'молчат: ' + D.err.join(', ') : `Метрика, Telegram, PARI`),
        row(D.ping < 200, 'Очередь в поисковики', num(D.ping), 'изменившихся страниц, уйдут в следующий прогон'),
        row((D.ai[D.today] || 0) < 40, 'Разборов сегодня', `${D.ai[D.today] || 0} · $${usdDay(D.today).toFixed(2)}`, 'бюджет $1,43 в сутки, со сверкой фактов'),
      ...Object.keys(D.votes || {}).map(n => row(true, `«Сугроб», голоса за серию ${n}`, `А ${D.votes[n].a || 0} · Б ${D.votes[n].b || 0}`, 'люди без Вьетнама')))),
      card('Важные даты', null, el('ul.rows', null, todo.map(([d, name, small]) => el('li', null, el('i', {style: 'font-size:12px'}, left(d)), el('b', null, name), el('em', null, shortDay(d) + (d.slice(0, 4) !== D.today.slice(0, 4) ? d.slice(0, 4).replace('20', '.') : '')),
        el('small', null, `${left(d) ? 'через ' + word(left(d), 'день', 'дня', 'дней') : 'сегодня'} · ${small}`))))),
      wide(card('Быстрый переход', null, el('div.links', null, [['https://homieclub.co/', 'Сайт'], [`https://t.me/${D.channel}`, 'Канал'], ['https://pari.partnersget.com/statistics', 'Кабинет PARI'],
        ['https://metrika.yandex.ru/dashboard?id=114755429', 'Метрика'], ['https://webmaster.yandex.ru/site/https:homieclub.co:443/indexing/searchable/', 'Вебмастер'],
        ['https://search.google.com/search-console?resource_id=https%3A%2F%2Fhomieclub.co%2F', 'Google'], ['https://www.bing.com/webmasters/home', 'Bing'],
        ['https://dzen.ru/profile/editor/id/6b1120d3d225c80a2ee24932', 'Дзен'], ['https://github.com/paulferus-cmd/prognozist/actions', 'Прогоны']].map(([u, n]) => link(u, n))))),
      wide(card('Что можно написать боту', null, el('ul.rows', null, [['/stats', 'прислать сводку текстом'], ['в поиске 12', 'записать, сколько страниц взял Яндекс']].map(([a, b]) =>
        el('li', null, el('i', null, '›'), el('b', null, a), el('em', null, ''), el('small', null, b)))), el('p.note', null, 'Бот читает сообщения раз в час.')))];
  },
};
const TABS = [['sum', 'Итоги', 'M4 20V10M10 20V4M16 20v-8M21 20H2'], ['cash', 'Деньги', 'M12 3v18M16.5 7.5C15.5 6 14 5.5 12 5.5c-2.5 0-4.5 1-4.5 3.2 0 4.8 9.5 2 9.5 6.8 0 2.2-2.3 3.2-5 3.2-2.2 0-4-.7-5-2.4'],
  ['traf', 'Трафик', 'M3 17l6-6 4 4 8-9M15 6h6v6'], ['prog', 'Прогнозы', 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8M20 4h-4M20 4v4'], ['more', 'Ещё', 'M5 12h.01M12 12h.01M19 12h.01']];

// ── отрисовка ──
function open(t) { tab = t; all = {}; tg('web_app_trigger_haptic_feedback', {type: 'selection_change'}); draw(); window.scrollTo(0, 0); }

function head() {
  const age = Math.max(0, Math.round((Date.now() - Date.parse(D.at)) / 6e4)), ds = days(), m = money(ds);
  const old = D.site && D.site.at !== D.at;
  const main = m.ftd ? [num(m.ftd), `${word(m.ftd, 'первый депозит', 'первых депозита', 'первых депозитов').replace(/^\S+\s/, '')} ${perName()}`, `${word(m.regs, 'регистрация', 'регистрации', 'регистраций')}, из поиска ${word(search(ds), 'визит', 'визита', 'визитов')}`]
    : [num(search(ds)), `${word(search(ds), 'визит', 'визита', 'визитов').replace(/^\S+\s/, '')} из поиска ${perName()}`, null];
  const next = new Date(D.at); next.setMinutes(next.getMinutes() >= 7 ? 67 : 7, 0, 0);
  const fresh = el(`button.fresh${age > 190 ? '.bad' : age > 75 ? '.warn' : ''}`, {onclick: load, 'aria-label': 'Обновить'}, el('i'),
    el('span', {style: 'font-size:inherit;max-width:none'}, `${age < 1 ? 'только что' : age < 60 ? `${age} мин назад` : when(D.at)}, следующее в ${clock(next)} `, el('u', null, 'обновить')));
  return el('div', null,
    tab !== 'sum' ? el('header.top.slim', null, el('div.wrap', null, fresh, el('h1', null, TABS.find(t => t[0] === tab)[1])))
    : el('header.top', null, el('div.wrap', null, fresh, el('div.hero', null,
      el('b', null, main[0]), el('span', null, main[1]),
      el('small', null, main[2] || delta(search(ds), search(before()), versus()) || 'проект запущен 28.11'),
      old && el('small', null, `Метрика не ответила: цифры сайта за ${when(D.site.at)}`)),
      el('img', {src: 'bot.webp', alt: ''}))),
    el(`div.per${tab === 'more' ? '.off' : ''}`, null, el('div.wrap', null, el('div.seg', {role: 'group', 'aria-label': 'Период'}, [[1, 'Сегодня'], [7, '7 дней'], [30, '30 дней']].map(([n, t]) =>
      el('button', {'aria-pressed': per === n, onclick: () => { per = n; all = {}; try { localStorage.per = n; } catch (e) {} draw(); }}, t))))));
}

function draw() {
  const y = window.scrollY;
  $app.replaceChildren(head(), el('main.wrap', null, el('div.grid', null, SCREENS[tab]())),
    el('nav', {'aria-label': 'Разделы'}, el('div', null, TABS.map(([k, name, d]) => el('button', {'aria-current': tab === k ? 'page' : false, onclick: () => open(k)},
      el('svg', {viewBox: '0 0 24 24', 'aria-hidden': 'true'}, el('path', {d})), name)))));
  window.scrollTo(0, y);
}
function fail(title, text, again) {
  $app.replaceChildren(el('div.state', null, el('h1', null, title), el('p', null, text), again && el('button.btn', {onclick: load}, 'Повторить')));
}

function first() {   // самый быстрый из источников; зависший через 12 секунд бросаем
  const stop = [];
  const one = ([url, wait]) => new Promise((ok, no) => {
    const ctl = new AbortController(), start = setTimeout(() => {
      const end = setTimeout(() => ctl.abort(), 12000);
      fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Math.floor(Date.now() / 6e4), {cache: 'no-store', signal: ctl.signal, headers: url.includes('api.github') ? {Accept: 'application/vnd.github.raw+json'} : {}})
        .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(t => { if (t.trim().length < 100) throw new Error('пусто'); ok(t.trim()); }).catch(no).finally(() => clearTimeout(end));
    }, wait);
    stop.push(() => { clearTimeout(start); ctl.abort(); });
  });
  return Promise.any(SOURCES.map(one)).finally(() => stop.forEach(f => f()));
}

async function load() {
  const k = (location.hash.match(/[#&?]k=([\w-]{43})/) || [])[1];
  if (!k) return fail('Панель закрыта', 'Открой её кнопкой «Панель» в боте статистики: ключ лежит только там.');
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let raw;
  try {
    raw = bytes(await first());
  } catch (e) {
    return D ? null : fail('Не загрузилось', 'Файл с цифрами не скачался. Проверь интернет или VPN и попробуй ещё раз.', true);
  }
  try {
    const key = await crypto.subtle.importKey('raw', bytes(k.replace(/-/g, '+').replace(/_/g, '/') + '='), 'AES-GCM', false, ['decrypt']);
    D = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: raw.slice(0, 12)}, key, raw.slice(12))));
  } catch (e) {
    return fail('Ключ не подошёл', 'Закрой панель и открой заново кнопкой в боте.');
  }
  try { draw(); } catch (e) { fail('Не нарисовалось', 'Пришли скриншот: ' + e.message, true); }
}
addEventListener('error', e => { if (!D) fail('Ошибка', 'Пришли скриншот: ' + (e.message || 'скрипт не загрузился'), true); });
let wide0 = innerWidth;
addEventListener('resize', () => { if (D && innerWidth !== wide0) { wide0 = innerWidth; draw(); } });
try { per = [1, 7, 30].includes(+localStorage.per) ? +localStorage.per : 7; } catch (e) {}
load();
})();
