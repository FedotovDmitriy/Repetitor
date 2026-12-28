// Русский язык в полоску: приложение. Уроки лежат в data/g2.js … g9.js, формат описан в core.js.
(function () {
'use strict';

// ---------- хранение ----------
var KEY = 'rvp2';
function load() {
  try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 2 && Array.isArray(s.kids)) return s; } catch (e) {}
  return { v: 2, lang: 'ru', cur: null, kids: [], pin: '' };
}
var X = window.RVPX = { views: {}, hooks: {} };
function save() { if (X.hooks.presave) X.hooks.presave(); S.ts = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} if (X.hooks.save) X.hooks.save(); }
var S = load();
var U = { route: 'home', g: null, tab: 'learn', step: 0, gl: false, rule: false, Q: null, G: null, par: false, pk: null, cg: 0, msg: '', del: null };
var app = document.getElementById('app'), bar = document.getElementById('bar');
var COLORS = ['#2F62CC', '#E08A2E', '#2F8F62', '#D9507A', '#7A57C9', '#1C8FA3'];
var GRADES = [2, 3, 4, 5, 6, 7, 8, 9];

// ---------- помощники ----------
function TL(ru, en) { return S.lang === 'en' ? en : ru; }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function sample(a, n) { return shuffle(a.slice()).slice(0, n); }
function kid() { for (var i = 0; i < S.kids.length; i++) if (S.kids[i].id === S.cur) return S.kids[i]; return null; }
function topicsOf(g) { return RVP.topics.filter(function (t) { return t.g === g; }); }
function tname(t) { return S.lang === 'en' ? t.en : t.n; }
function gradeLabel(g) { return TL(g + ' класс', 'Grade ' + g); }
function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function fdate(ms) { var d = new Date(ms); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е').replace(/[.,!?;:«»"]/g, '').replace(/\s+/g, ' ').trim(); }

// ---------- прогресс ----------
function prog(k, id) { return k.p[id] || (k.p[id] = {}); }
function stars(k, id) {
  var p = k && k.p[id]; if (!p) return 0;
  return (p.st ? 1 : 0) + (p.pr && p.pr[1] && p.pr[0] / p.pr[1] >= 0.7 ? 1 : 0) + ((p.ts || 0) >= 80 ? 1 : 0);
}
function totalStars(k) { var n = 0; RVP.topics.forEach(function (t) { n += stars(k, t.id); }); return n; }
function logIt(k, kind, tid, r, n) {
  k.log.unshift({ d: Date.now(), k: kind, t: tid || '', r: r, n: n });
  if (k.log.length > 150) k.log.length = 150;
  markDay(k); save();
}
function markDay(k) { var td = today(); if (k.days.indexOf(td) < 0) { k.days.push(td); if (k.days.length > 90) k.days.shift(); } }
function streak(k) {
  var set = {}; k.days.forEach(function (d) { set[d] = 1; });
  var d = new Date(), n = 0;
  function key(x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  if (!set[key(d)]) d.setDate(d.getDate() - 1);
  while (set[key(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function starsHTML(n) {
  var h = '<span class="stars" aria-label="' + n + TL(' из 3 звёзд', ' of 3 stars') + '">';
  for (var i = 0; i < 3; i++) h += '<i class="' + (i < n ? 'on' : '') + '">★</i>';
  return h + '</span>';
}
var BADGES = [
  { ru: 'Первый шаг', en: 'First step', dr: 'Пройти объяснение одной темы', de: 'Finish one explanation', ok: function (k) { return RVP.topics.some(function (t) { return k.p[t.id] && k.p[t.id].st; }); } },
  { ru: '10 звёзд', en: '10 stars', dr: 'Собрать 10 звёзд', de: 'Collect 10 stars', ok: function (k) { return totalStars(k) >= 10; } },
  { ru: '30 звёзд', en: '30 stars', dr: 'Собрать 30 звёзд', de: 'Collect 30 stars', ok: function (k) { return totalStars(k) >= 30; } },
  { ru: '60 звёзд', en: '60 stars', dr: 'Собрать 60 звёзд', de: 'Collect 60 stars', ok: function (k) { return totalStars(k) >= 60; } },
  { ru: 'Без ошибок', en: 'Flawless', dr: 'Написать тест на 100%', de: 'Score 100% on a test', ok: function (k) { return k.fl.t100; } },
  { ru: 'Быстрый ум', en: 'Quick mind', dr: '15 верных ответов в раунде на время', de: '15 right answers in a timed round', ok: function (k) { return k.fl.g15; } },
  { ru: 'Цепочка', en: 'Chain', dr: '10 верных ответов подряд в «Цепочке»', de: '10 in a row in Chain', ok: function (k) { return k.fl.ch10; } },
  { ru: 'Грамотей', en: 'Speller', dr: 'Диктант без ошибок', de: 'A dictation with no mistakes', ok: function (k) { return k.fl.d10; } },
  { ru: 'Разведчик', en: 'Scout', dr: 'Пройти диагностику', de: 'Finish the placement check', ok: function (k) { return k.fl.dg; } },
  { ru: 'Три дня подряд', en: 'Three days running', dr: 'Заниматься три дня подряд', de: 'Study three days in a row', ok: function (k) { return streak(k) >= 3; } },
  { ru: 'Неделя подряд', en: 'A full week', dr: 'Заниматься семь дней подряд', de: 'Study seven days in a row', ok: function (k) { return streak(k) >= 7; } },
  { ru: 'Класс пройден', en: 'Grade complete', dr: 'Все темы одного класса на 2 звезды и больше', de: 'All topics of one grade at 2+ stars', ok: function (k) { return GRADES.some(function (g) { var ts = topicsOf(g); return ts.length && ts.every(function (t) { return stars(k, t.id) >= 2; }); }); } }
];

// ---------- навигация ----------
function parseHash() { var h = (location.hash || '').replace(/^#/, ''); return h || 'home'; }
function go(route) {
  leaveGame(); U.Q = null; U.rule = false; U.msg = ''; U.note = ''; U.del = null;
  if (route.indexOf('t-') === 0 && route !== U.route) { U.tab = 'learn'; U.step = 0; }
  U.route = route;
  try { if (parseHash() !== route) location.hash = route === 'home' ? '' : route; } catch (e) {}
  render(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', function () { var r = parseHash(); if (r !== U.route) go(r); });

// ---------- персонаж ----------
var mascN = 0;
function mascot(sz) {
  var cid = 'mc' + (++mascN);
  return '<svg class="masc" width="' + sz + '" height="' + sz + '" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="' + cid + '"><rect x="8" y="6" width="48" height="52" rx="16"/></clipPath></defs><g clip-path="url(#' + cid + ')"><rect x="8" y="6" width="48" height="52" fill="var(--paper)"/><rect x="8" y="6" width="12" height="52" fill="var(--blue)"/><rect x="20" y="6" width="12" height="52" fill="var(--orange)"/><rect x="32" y="6" width="12" height="52" fill="var(--green)"/><rect x="44" y="6" width="12" height="52" fill="var(--pink)"/><rect x="8" y="22" width="48" height="26" fill="var(--paper)"/></g><rect x="8" y="6" width="48" height="52" rx="16" fill="none" stroke="var(--ink)" stroke-width="2.5"/><circle class="eye" cx="25" cy="32" r="3.2" fill="var(--ink)"/><circle class="eye" cx="39" cy="32" r="3.2" fill="var(--ink)"/><path class="mth" d="M25 40 q7 6 14 0" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/></svg>';
}

// ---------- шапка ----------
function paintBar() {
  var k = kid(), r = U.route;
  function nb(route, ru, en) { var on = r === route || (route === 'home' && (r.indexOf('g') === 0 || r.indexOf('t-') === 0)); return '<button class="nav' + (on ? ' on' : '') + '" data-a="go" data-r="' + route + '">' + TL(ru, en) + '</button>'; }
  var h = '<button class="brand" data-a="go" data-r="home"><span class="logo" aria-hidden="true"></span><span>Русский язык в полоску</span></button><nav>';
  if (k) h += nb('home', 'Уроки', 'Lessons') + nb('cheats', 'Шпаргалки', 'Cheat sheets') + nb('dict', 'Диктант', 'Dictation') + nb('progress', 'Мой путь', 'My path') + nb('parent', 'Родителям', 'Parents') + nb('plans', 'Тарифы', 'Plans');
  h += '</nav><div class="tools"><button class="tool" data-a="lang" aria-label="' + TL('Переключить язык интерфейса', 'Switch interface language') + '">' + (S.lang === 'en' ? 'EN' : 'RU') + '</button>';
  h += '<button class="tool" data-a="go" data-r="account">' + (X.hooks.accLabel ? X.hooks.accLabel() : TL('Аккаунт', 'Account')) + '</button>';
  if (k) h += '<button class="chipme" data-a="go" data-r="profiles"><span class="dot" style="background:' + esc(k.color) + '"></span>' + esc(k.name) + ' · ' + k.grade + '</button>';
  bar.innerHTML = h + '</div>';
}

// ---------- наглядные схемы ----------
var ROLE = {
  p: ['приставка', 'prefix'], r: ['корень', 'root'], s: ['суффикс', 'suffix'], e: ['окончание', 'ending'],
  S: ['подлежащее', 'subject'], P: ['сказуемое', 'predicate'], O: ['дополнение', 'object'], A: ['определение', 'attribute'], D: ['обстоятельство', 'adverbial']
};
function visual(v) {
  if (!v) return '';
  var k = v[0], d = v[1], h = '', used = [], i;
  function legend() { if (!used.length) return ''; return '<div class="legend">' + used.map(function (r) { return '<span><i class="lg ' + (k === 'm' ? 'mp ' : 'fw ') + 'r-' + r + '"></i>' + TL(ROLE[r][0], ROLE[r][1]) + '</span>'; }).join('') + '</div>'; }
  if (k === 'm') {
    for (i = 0; i < d.length; i++) {
      var t = d[i][0], r = d[i][1];
      if (r === '' && t === '_') { h += '<span class="gap"></span>'; continue; }
      if (ROLE[r] && used.indexOf(r) < 0) used.push(r);
      h += '<span class="mp' + (r ? ' r-' + r : '') + '">' + (t === '' ? '□' : esc(t)) + '</span>';
    }
    return '<div class="vis"><div class="morph">' + h + '</div>' + legend() + '</div>';
  }
  if (k === 'f') {
    for (i = 0; i < d.length; i++) {
      var w = d[i][0], q = d[i][1];
      if (w === '') { h += '<span class="gap"></span>'; continue; }
      if (ROLE[q] && used.indexOf(q) < 0) used.push(q);
      h += '<span class="fw' + (q ? ' r-' + q : '') + (/^[,.:;—=]/.test(w) ? ' pn' : '') + '">' + esc(w) + '</span>';
    }
    return '<div class="vis"><div class="phrase">' + h + '</div>' + legend() + '</div>';
  }
  if (k === 't') {
    h = '<div class="tw" tabindex="0" role="group" aria-label="' + TL('Таблица', 'Table') + '"><table><thead><tr>' + d[0].map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (i = 1; i < d.length; i++) h += '<tr>' + d[i].map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
    return '<div class="vis">' + h + '</tbody></table></div></div>';
  }
  if (k === 'e') return '<div class="vis"><div class="exs">' + d.map(function (x) { return '<span class="ex">' + esc(x) + '</span>'; }).join('') + '</div></div>';
  return '';
}
function cheatCard(t, link) {
  return '<div class="cheat paper"><div class="ctitle">' + (link ? '<button class="lnk" data-a="go" data-r="t-' + t.id + '">' + esc(tname(t)) + '</button>' : esc(tname(t))) + '<small>' + gradeLabel(t.g) + '</small></div><ul>' + t.cheat.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></div>';
}

// ---------- задания ----------
function mkInst(it, tid) {
  var st = { it: it, tid: tid, done: false, ok: false };
  if (it.t === 'c') { st.opts = shuffle(it.o.slice()); st.pick = null; }
  if (it.t === 'm') { st.idx = shuffle(it.o.map(function (_, i) { return i; })); st.sel = {}; }
  if (it.t === 'o') {
    st.tiles = it.w.map(function (w, i) { return { w: w, i: i }; });
    for (var n = 0; n < 6; n++) { shuffle(st.tiles); if (st.tiles.some(function (x, i) { return x.i !== i; })) break; }
    st.seq = [];
  }
  if (it.t === 's') st.asg = {};
  if (it.t === 'w') st.val = '';
  return st;
}
function answerText(it) {
  if (it.t === 'c') return it.o[0];
  if (it.t === 'm') return it.a.map(function (i) { return it.o[i]; }).join(', ');
  if (it.t === 'o') return it.w.join(' ') + '.';
  if (it.t === 'w') return it.a[0];
  return '';
}
function instHTML(st) {
  var it = st.it, h = '<p class="q">' + esc(it.q) + '</p>', i;
  if (it.t === 'c') {
    h += '<div class="opts">';
    for (i = 0; i < st.opts.length; i++) {
      var c = 'opt'; if (st.done) { if (st.opts[i] === it.o[0]) c += ' right'; else if (i === st.pick) c += ' wrong'; }
      h += '<button class="' + c + '" data-a="pick" data-i="' + i + '"' + (st.done ? ' disabled' : '') + '>' + esc(st.opts[i]) + '</button>';
    }
    h += '</div>';
  } else if (it.t === 'm') {
    h += '<p class="hintline">' + TL('Можно выбрать несколько ответов.', 'You can choose several answers.') + '</p><div class="opts">';
    for (i = 0; i < st.idx.length; i++) {
      var oi = st.idx[i], cm = 'opt multi' + (st.sel[oi] ? ' sel' : '');
      if (st.done) { var should = it.a.indexOf(oi) >= 0; cm += should ? ' right' : (st.sel[oi] ? ' wrong' : ''); }
      h += '<button class="' + cm + '" data-a="msel" data-i="' + oi + '" aria-pressed="' + (!!st.sel[oi]) + '"' + (st.done ? ' disabled' : '') + '>' + esc(it.o[oi]) + '</button>';
    }
    h += '</div>';
    if (!st.done) h += '<div class="row"><button class="btn" data-a="mcheck">' + TL('Проверить', 'Check') + '</button></div>';
  } else if (it.t === 'o') {
    var used = st.seq.map(function (x) { return x.i; });
    h += '<div class="seq" aria-live="polite">' + (st.seq.length ? st.seq.map(function (x) { return '<span class="tile on">' + esc(x.w) + '</span>'; }).join('') : '<span class="muted">' + TL('Нажимай слова по порядку', 'Tap the words in order') + '</span>') + '</div><div class="tiles">';
    for (i = 0; i < st.tiles.length; i++) h += '<button class="tile" data-a="tile" data-i="' + i + '"' + (st.done || used.indexOf(st.tiles[i].i) >= 0 ? ' disabled' : '') + '>' + esc(st.tiles[i].w) + '</button>';
    h += '</div>';
    if (!st.done) h += '<div class="row"><button class="btn" data-a="ocheck"' + (st.seq.length === it.w.length ? '' : ' disabled') + '>' + TL('Проверить', 'Check') + '</button><button class="btn ghost" data-a="oreset">' + TL('Сбросить', 'Reset') + '</button></div>';
  } else if (it.t === 's') {
    h += '<div class="sort">';
    for (i = 0; i < it.items.length; i++) {
      var w = it.items[i][0], right = it.items[i][1], a = st.asg[i], rc = st.done ? (a === right ? ' ok' : ' bad') : '';
      h += '<div class="srow' + rc + '"><span class="sw">' + esc(w) + '</span><span class="seg">';
      for (var c2 = 0; c2 < it.cats.length; c2++) {
        var cs = 'sg' + (a === c2 ? ' on' : '') + (st.done && c2 === right ? ' right' : '');
        h += '<button class="' + cs + '" data-a="asg" data-i="' + i + '" data-c="' + c2 + '" aria-pressed="' + (a === c2) + '"' + (st.done ? ' disabled' : '') + '>' + esc(it.cats[c2]) + '</button>';
      }
      h += '</span></div>';
    }
    h += '</div>';
    if (!st.done) h += '<div class="row"><button class="btn" data-a="scheck"' + (Object.keys(st.asg).length === it.items.length ? '' : ' disabled') + '>' + TL('Проверить', 'Check') + '</button></div>';
  } else if (it.t === 'w') {
    if (it.say) h += '<div class="row"><button class="btn ghost" data-a="say">' + TL('Прослушать слово', 'Listen to the word') + '</button></div>';
    h += '<div class="row"><label class="sr" for="ans">' + TL('Твой ответ', 'Your answer') + '</label><input id="ans" class="inp" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(st.val) + '"' + (st.done ? ' disabled' : '') + ' placeholder="' + TL('Напиши ответ', 'Type your answer') + '">';
    if (!st.done) h += '<button class="btn" data-a="wcheck">' + TL('Проверить', 'Check') + '</button>';
    h += '</div>';
  }
  if (st.done) {
    var at = answerText(it);
    h += '<div class="fb ' + (st.ok ? 'ok' : 'bad') + '" role="status"><strong>' + (st.ok ? TL('Верно!', 'Correct!') : TL('Пока нет.', 'Not yet.')) + '</strong>' +
      (!st.ok && at ? ' ' + TL('Правильный ответ: ', 'The right answer: ') + '<b>' + esc(at) + '</b>' : '') +
      (it.x ? '<span class="why">' + esc(it.x) + '</span>' : '') + '</div>';
  }
  return h;
}
function settle(st, ok) { st.done = true; st.ok = ok; }

// ---------- серия заданий: практика, тест, диагностика, диктант ----------
function startQuiz(kind, tid, list) { U.Q = { kind: kind, tid: tid, list: list, i: 0, fin: false, saved: false }; U.rule = false; render(); window.scrollTo(0, 0); }
function quizHTML() {
  var Q = U.Q;
  if (Q.fin) return resultHTML();
  var st = Q.list[Q.i], n = Q.list.length;
  var names = { practice: TL('Практика', 'Practice'), test: TL('Тест', 'Test'), diag: TL('Диагностика', 'Placement check'), dict: TL('Диктант', 'Dictation') };
  var h = '<div class="qhead"><span class="tag">' + names[Q.kind] + '</span><span class="muted">' + TL('Задание ', 'Task ') + (Q.i + 1) + TL(' из ', ' of ') + n + '</span></div><div class="pbar"><i style="width:' + Math.round(Q.i / n * 100) + '%"></i></div>';
  h += '<div class="card">' + instHTML(st);
  if (st.done) h += '<div class="row"><button class="btn" data-a="qnext" id="nextb">' + (Q.i + 1 < n ? TL('Дальше', 'Next') : TL('Итог', 'Results')) + '</button></div>';
  h += '</div>';
  if (Q.kind === 'practice') {
    var t = RVP.byId[Q.tid];
    h += '<div class="row"><button class="btn ghost sm" data-a="rule">' + (U.rule ? TL('Скрыть правило', 'Hide the rule') : TL('Показать правило', 'Show the rule')) + '</button></div>' + (U.rule ? cheatCard(t) : '');
  }
  return h;
}
function finishQuiz() {
  var Q = U.Q, k = kid(); Q.fin = true;
  var right = Q.list.filter(function (s) { return s.ok; }).length, n = Q.list.length;
  Q.right = right;
  if (!k || Q.saved) return; Q.saved = true;
  if (Q.kind === 'practice') { var p = prog(k, Q.tid); if (!p.pr || right / n >= p.pr[0] / p.pr[1]) p.pr = [right, n]; }
  if (Q.kind === 'test') { var p2 = prog(k, Q.tid), pct = Math.round(right / n * 100); if (pct > (p2.ts || 0)) p2.ts = pct; if (pct === 100) k.fl.t100 = 1; }
  if (Q.kind === 'dict' && right === n) k.fl.d10 = 1;
  if (Q.kind === 'diag') k.fl.dg = 1;
  logIt(k, Q.kind, Q.tid, right, n);
}
function resultHTML() {
  var Q = U.Q, k = kid(), n = Q.list.length, r = Q.right, pct = Math.round(r / n * 100), h = '';
  h += '<div class="card center">' + mascot(72) + '<div class="big">' + r + TL(' из ', ' of ') + n + '</div>';
  if (Q.kind === 'diag') {
    h += '<p>' + TL('Вот что получилось по темам. Темы с ошибками лучше повторить.', 'Here is the result by topic. Review the topics with mistakes.') + '</p></div><div class="card"><div class="tw" tabindex="0" role="group" aria-label="' + TL('Таблица', 'Table') + '"><table><thead><tr><th>' + TL('Тема', 'Topic') + '</th><th>' + TL('Верно', 'Right') + '</th><th>' + TL('Что делать', 'Next step') + '</th></tr></thead><tbody>';
    var per = {}; Q.list.forEach(function (s) { var x = per[s.tid] || (per[s.tid] = [0, 0]); x[1]++; if (s.ok) x[0]++; });
    Object.keys(per).forEach(function (id) {
      var t = RVP.byId[id], weak = per[id][0] < per[id][1];
      h += '<tr><td>' + esc(tname(t)) + ' <small class="muted">' + gradeLabel(t.g) + '</small></td><td><span class="pill ' + (weak ? 'warn' : 'good') + '">' + per[id][0] + ' / ' + per[id][1] + '</span></td><td>' + (weak ? '<button class="btn sm" data-a="go" data-r="t-' + id + '">' + TL('Повторить', 'Review') + '</button>' : '') + '</td></tr>';
    });
    h += '</tbody></table></div><div class="row"><button class="btn ghost" data-a="go" data-r="home">' + TL('К урокам', 'To lessons') + '</button></div></div>';
    return h;
  }
  var msg = pct >= 80 ? TL('Отлично! Правило усвоено.', 'Great! You know this rule.') : pct >= 50 ? TL('Хорошо. Посмотри ошибки и попробуй ещё раз.', 'Good. Look at the mistakes and try again.') : TL('Стоит вернуться к объяснению и пройти его заново.', 'Go back to the explanation and read it again.');
  h += '<p>' + msg + '</p>';
  if (Q.tid && k) h += '<p>' + starsHTML(stars(k, Q.tid)) + '</p>';
  h += '<div class="row cc">';
  if (Q.kind === 'practice') h += '<button class="btn" data-a="tab" data-t="test">' + TL('Перейти к тесту', 'Go to the test') + '</button><button class="btn ghost" data-a="startp">' + TL('Ещё раз', 'Again') + '</button>';
  if (Q.kind === 'test') h += '<button class="btn" data-a="startt">' + TL('Ещё раз', 'Again') + '</button><button class="btn ghost" data-a="go" data-r="g' + RVP.byId[Q.tid].g + '">' + TL('К карте класса', 'To the grade map') + '</button>';
  if (Q.kind === 'dict') h += '<button class="btn" data-a="dstart" data-m="' + Q.mode + '">' + TL('Новый диктант', 'New dictation') + '</button><button class="btn ghost" data-a="go" data-r="home">' + TL('К урокам', 'To lessons') + '</button>';
  h += '</div></div>';
  var bad = Q.list.filter(function (s) { return !s.ok; });
  if (bad.length) {
    h += '<div class="card"><h2 class="h3">' + TL('Разбор ошибок', 'Your mistakes') + '</h2><ul class="errs">';
    bad.forEach(function (s) { h += '<li><span>' + esc(s.it.say ? TL('Слово на слух', 'Word by ear') : s.it.q) + '</span><b>' + esc(answerText(s.it) || TL('см. правило', 'see the rule')) + '</b>' + (s.it.x ? '<small>' + esc(s.it.x) + '</small>' : '') + '</li>'; });
    h += '</ul></div>';
  }
  return h;
}

// ---------- игра ----------
function leaveGame() { if (U.G && U.G.timer) clearInterval(U.G.timer); U.G = null; }
function gamePool(t) {
  var pool = t.items.filter(function (i) { return i.t === 'c'; });
  if (pool.length < 6) topicsOf(t.g).forEach(function (x) { if (x.id !== t.id) pool = pool.concat(x.items.filter(function (i) { return i.t === 'c'; })); });
  return pool;
}
function gameNext() { var G = U.G; if (!G.bag.length) G.bag = shuffle(G.pool.slice()); G.st = mkInst(G.bag.pop(), G.tid); }
function startGame(mode) {
  leaveGame();
  var t = RVP.byId[U.route.slice(2)];
  U.G = { mode: mode, tid: t.id, pool: gamePool(t), bag: [], score: 0, left: 60, over: false, lock: false };
  gameNext();
  if (mode === 'time') U.G.timer = setInterval(function () {
    var G = U.G; if (!G || G.over) return;
    G.left--; var el = document.getElementById('gtime'); if (el) el.textContent = G.left;
    if (G.left <= 0) endGame();
  }, 1000);
  render();
}
function endGame() {
  var G = U.G, k = kid(); if (!G || G.over) return;
  G.over = true; if (G.timer) clearInterval(G.timer);
  if (k) {
    var p = prog(k, G.tid), key = G.mode === 'time' ? 'gt' : 'gc';
    if (G.score > (p[key] || 0)) p[key] = G.score;
    if (G.mode === 'time' && G.score >= 15) k.fl.g15 = 1;
    if (G.mode === 'chain' && G.score >= 10) k.fl.ch10 = 1;
    logIt(k, G.mode === 'time' ? 'game' : 'chain', G.tid, G.score, G.score);
  }
  render();
}
function gameHTML(t) {
  var G = U.G, k = kid(), p = k ? prog(k, t.id) : {};
  if (!G) {
    return '<div class="two"><div class="card"><h2 class="h3">' + TL('Раунд на время', 'Timed round') + '</h2><p>' + TL('60 секунд. Отвечай как можно быстрее. Ошибка не останавливает игру.', '60 seconds. Answer as fast as you can. A mistake does not stop the game.') + '</p><p class="muted">' + TL('Рекорд: ', 'Best: ') + (p.gt || 0) + '</p><button class="btn" data-a="game" data-m="time">' + TL('Начать', 'Start') + '</button></div>' +
      '<div class="card"><h2 class="h3">' + TL('Цепочка', 'Chain') + '</h2><p>' + TL('Времени сколько угодно. Игра идёт до первой ошибки.', 'No time limit. The game runs until the first mistake.') + '</p><p class="muted">' + TL('Рекорд: ', 'Best: ') + (p.gc || 0) + '</p><button class="btn" data-a="game" data-m="chain">' + TL('Начать', 'Start') + '</button></div></div>';
  }
  if (G.over) {
    var best = G.mode === 'time' ? p.gt : p.gc;
    return '<div class="card center">' + mascot(72) + '<div class="big">' + G.score + '</div><p>' + TL('верных ответов', 'right answers') + '. ' + TL('Рекорд: ', 'Best: ') + (best || G.score) + '</p>' +
      (G.miss ? '<div class="fb bad"><strong>' + esc(G.miss.q) + '</strong> ' + TL('Правильный ответ: ', 'The right answer: ') + '<b>' + esc(G.miss.o[0]) + '</b>' + (G.miss.x ? '<span class="why">' + esc(G.miss.x) + '</span>' : '') + '</div>' : '') +
      '<div class="row cc"><button class="btn" data-a="game" data-m="' + G.mode + '">' + TL('Ещё раз', 'Again') + '</button><button class="btn ghost" data-a="gquit">' + TL('Выйти из игры', 'Leave the game') + '</button></div></div>';
  }
  return '<div class="qhead"><span class="tag">' + (G.mode === 'time' ? TL('Раунд на время', 'Timed round') : TL('Цепочка', 'Chain')) + '</span><span class="score">' + TL('Счёт: ', 'Score: ') + '<b>' + G.score + '</b>' + (G.mode === 'time' ? ' · <span class="clock"><b id="gtime">' + G.left + '</b> ' + TL('с', 's') + '</span>' : '') + '</span></div><div class="card">' + instHTML(G.st) + '</div>';
}

// ---------- экраны ----------
function managed() { return !!(X.hooks.managed && X.hooks.managed()); }
function noKid() { var h = X.hooks.noKid && X.hooks.noKid(); return h || viewLanding(); }
function parentLocked() { return X.hooks.parentGate ? !!X.hooks.parentGate() : !!(S.pin && !U.par); }
function profileForm(first) {
  if (managed()) return X.hooks.kidsNote ? X.hooks.kidsNote() : '';
  return '<div class="form"><div class="fld"><label for="kidName">' + TL('Имя ученика', "Student's name") + '</label><input id="kidName" class="inp" type="text" maxlength="24" autocomplete="off" placeholder="' + TL('Например, Маша', 'For example, Masha') + '"></div><div class="fld"><label for="kidGrade">' + TL('Класс', 'Grade') + '</label><select id="kidGrade" class="inp">' + GRADES.map(function (g) { return '<option value="' + g + '"' + (g === 3 ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></div><button class="btn" data-a="mkkid">' + (first ? TL('Начать заниматься', 'Start learning') : TL('Добавить ученика', 'Add a student')) + '</button></div>' + (U.msg ? '<p class="warnmsg" role="alert">' + esc(U.msg) + '</p>' : '');
}
function viewLanding() {
  var n = RVP.topics.length, items = 0; RVP.topics.forEach(function (t) { items += t.items.length; });
  return '<section class="hero"><div class="herotext"><span class="tag">' + TL('2–9 классы · для детей, которым русский не родной', 'Grades 2–9 · for children learning Russian') + '</span><h1>' + TL('Русский язык по полоскам, шаг за шагом', 'Russian, one strip at a time') + '</h1><p class="lead">' + TL('Короткое правило со схемой, затем упражнения с мгновенной проверкой. Ошибся — сразу видно почему.', 'A short rule with a diagram, then exercises that are checked at once. Every mistake comes with a reason.') + '</p>' + (X.hooks.landingCta ? X.hooks.landingCta() : profileForm(true) + '<p class="muted small">' + TL('Регистрация не нужна. Прогресс хранится в этом браузере.', 'No sign-up. Progress is kept in this browser.') + '</p>') + '</div>' +
    '<div class="card paper demo"><span class="tag">' + TL('Так выглядит разбор', 'What a breakdown looks like') + '</span>' + visual(['m', [['под', 'p'], ['снеж', 'r'], ['ник', 's'], ['', 'e']]]) + visual(['f', [['Маленький', 'A'], ['котёнок', 'S'], ['тихо', 'D'], ['спал', 'P']]]) + '</div></section>' +
    '<section class="facts"><div class="fact"><b>' + n + '</b><span>' + TL('тем по программе 2–9 классов', 'topics across grades 2–9') + '</span></div><div class="fact"><b>' + items + '</b><span>' + TL('упражнений с объяснением ответа', 'exercises with explained answers') + '</span></div><div class="fact"><b>10–15</b><span>' + TL('минут на одно занятие', 'minutes per session') + '</span></div></section>' +
    '<section class="how"><h2>' + TL('Как устроено занятие', 'How a session works') + '</h2><ol class="steps3"><li><b>' + TL('Объяснение по шагам', 'Step-by-step explanation') + '</b><span>' + TL('Одна мысль на экран, со схемой или таблицей.', 'One idea per screen, with a diagram or table.') + '</span></li><li><b>' + TL('Практика', 'Practice') + '</b><span>' + TL('Задания от простого к сложному, правило всегда под рукой.', 'Tasks from easy to hard, with the rule at hand.') + '</span></li><li><b>' + TL('Тест и игра', 'Test and game') + '</b><span>' + TL('Тест даёт звезду, игра тренирует скорость.', 'The test earns a star, the game trains speed.') + '</span></li></ol></section>';
}
function journeyHTML(g) {
  var ts = topicsOf(g), k = kid(), H = 142, xs = [22, 50, 78, 50], pts = ts.map(function (t, i) { return [xs[i % 4], 46 + i * H]; });
  var d = '', i;
  for (i = 0; i < pts.length; i++) {
    if (!i) d += 'M' + pts[0][0] + ' ' + pts[0][1];
    else { var my = (pts[i - 1][1] + pts[i][1]) / 2; d += ' C' + pts[i - 1][0] + ' ' + my + ' ' + pts[i][0] + ' ' + my + ' ' + pts[i][0] + ' ' + pts[i][1]; }
  }
  var hgt = pts.length * H + 20;
  var h = '<div class="journey" style="height:' + hgt + 'px"><svg viewBox="0 0 100 ' + hgt + '" preserveAspectRatio="none" aria-hidden="true"><path class="road" d="' + d + '"/><path class="rdots" d="' + d + '"/></svg>';
  ts.forEach(function (t, j) {
    var s = k ? stars(k, t.id) : 0;
    var lk = X.hooks.locked && X.hooks.locked(t);
    h += '<button class="node s' + s + (lk ? ' lock' : '') + '"' + (lk ? ' aria-label="' + esc(tname(t)) + TL(': закрыто на бесплатном тарифе', ': locked on the free plan') + '"' : '') + ' style="left:' + pts[j][0] + '%;top:' + (pts[j][1] - 32) + 'px" data-a="go" data-r="t-' + t.id + '"><span class="nb">' + (j + 1) + '</span><span class="nl">' + esc(tname(t)) + '</span>' + starsHTML(s) + '</button>';
  });
  return h + '</div>';
}
function viewHome() {
  var k = kid(); if (!k) return noKid();
  var g = U.g || k.grade, ts = topicsOf(g), got = 0; ts.forEach(function (t) { got += stars(k, t.id); });
  var st = streak(k);
  var h = '<section class="hello"><div>' + mascot(56) + '</div><div><h1>' + TL('Привет, ', 'Hello, ') + esc(k.name) + '!</h1><p class="muted">' + TL('Звёзд всего: ', 'Stars in total: ') + '<b>' + totalStars(k) + '</b>' + (st ? ' · ' + TL('дней подряд: ', 'days in a row: ') + '<b>' + st + '</b>' : '') + '</p></div></section>';
  h += '<div class="chips" role="group" aria-label="' + TL('Выбор класса', 'Choose a grade') + '">' + GRADES.map(function (x) { return '<button class="chip" data-a="grade" data-g="' + x + '" aria-pressed="' + (x === g) + '">' + x + '</button>'; }).join('') + '</div>';
  h += '<div class="mapcard card"><div class="maphead"><div><span class="tag">' + TL('Карта класса', 'Grade map') + '</span><h2>' + gradeLabel(g) + '</h2></div><div class="mapstat"><b>' + got + '</b> / ' + ts.length * 3 + ' ★</div></div>' + journeyHTML(g) + '</div>';
  h += '<div class="three"><button class="act" data-a="go" data-r="diag"><b>' + TL('Диагностика', 'Placement check') + '</b><span>' + TL('Найти пробелы за прошлый класс', 'Find gaps from the previous grade') + '</span></button><button class="act" data-a="go" data-r="dict"><b>' + TL('Словарный диктант', 'Spelling dictation') + '</b><span>' + TL('Слова, которые надо запомнить', 'Words to learn by heart') + '</span></button><button class="act" data-a="go" data-r="cheats"><b>' + TL('Шпаргалки', 'Cheat sheets') + '</b><span>' + TL('Все правила на одной странице', 'All the rules on one page') + '</span></button></div>';
  return h;
}
function viewTopic(id) {
  var t = RVP.byId[id]; if (!t) return '<div class="card"><p>' + TL('Такой темы нет.', 'No such topic.') + '</p><button class="btn" data-a="go" data-r="home">' + TL('К урокам', 'To lessons') + '</button></div>';
  if (X.hooks.locked && X.hooks.locked(t)) return X.hooks.paywall(t);
  if (!kid()) return noKid();
  var k = kid(), tabs = [['learn', TL('Объяснение', 'Explanation')], ['practice', TL('Практика', 'Practice')], ['test', TL('Тест', 'Test')], ['game', TL('Игра', 'Game')], ['cheat', TL('Шпаргалка', 'Cheat sheet')]];
  var h = '<button class="back" data-a="go" data-r="g' + t.g + '">← ' + gradeLabel(t.g) + '</button><div class="thead"><div><h1>' + esc(tname(t)) + '</h1><p class="muted">' + esc(S.lang === 'en' ? t.n : t.b) + '</p></div>' + (k ? starsHTML(stars(k, id)) : '') + '</div>';
  h += '<div class="tabs" role="tablist">' + tabs.map(function (x) { return '<button role="tab" class="tab' + (U.tab === x[0] ? ' on' : '') + '" aria-selected="' + (U.tab === x[0]) + '" data-a="tab" data-t="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  if (U.tab === 'learn') {
    var n = t.steps.length, i = Math.min(U.step, n - 1), s = t.steps[i], showEn = S.lang === 'en' || U.gl;
    h += '<div class="dots">' + t.steps.map(function (_, j) { return '<button class="dotb' + (j === i ? ' on' : j < i ? ' was' : '') + '" data-a="step" data-i="' + j + '" aria-label="' + TL('Шаг ', 'Step ') + (j + 1) + '"></button>'; }).join('') + '</div>';
    h += '<div class="card paper stepc"><div class="stephead">' + mascot(44) + '<div><span class="tag">' + TL('Шаг ', 'Step ') + (i + 1) + TL(' из ', ' of ') + n + '</span><h2>' + esc(s[0]) + '</h2></div></div><p class="stext">' + fmt(s[1]) + '</p>' + visual(s[3]) + (showEn ? '<p class="gloss"><span>EN</span>' + esc(s[2]) + '</p>' : '') + '</div>';
    h += '<div class="row between"><button class="btn ghost" data-a="step" data-i="' + (i - 1) + '"' + (i ? '' : ' disabled') + '>' + TL('Назад', 'Back') + '</button>' + (S.lang === 'en' ? '' : '<button class="btn ghost sm" data-a="gl">' + (U.gl ? TL('Скрыть перевод', 'Hide translation') : TL('Подсказка по-английски', 'English hint')) + '</button>') + (i + 1 < n ? '<button class="btn" data-a="step" data-i="' + (i + 1) + '">' + TL('Дальше', 'Next') + '</button>' : '<button class="btn" data-a="learned">' + TL('Готово — к практике', 'Done — to practice') + '</button>') + '</div>';
  } else if (U.tab === 'practice') {
    if (U.Q && U.Q.kind === 'practice') h += quizHTML();
    else { var p = k ? prog(k, id) : {}; h += '<div class="card"><h2>' + TL('Практика', 'Practice') + '</h2><p>' + t.items.length + TL(' заданий по теме. Ответ проверяется сразу, правило можно открыть в любой момент.', ' tasks on this topic. Each answer is checked at once, and you can open the rule at any time.') + '</p>' + (p.pr ? '<p class="muted">' + TL('Лучший результат: ', 'Best result: ') + p.pr[0] + ' / ' + p.pr[1] + '</p>' : '') + '<button class="btn" data-a="startp">' + TL('Начать практику', 'Start practice') + '</button></div>'; }
  } else if (U.tab === 'test') {
    if (U.Q && U.Q.kind === 'test') h += quizHTML();
    else { var p3 = k ? prog(k, id) : {}; h += '<div class="card"><h2>' + TL('Тест', 'Test') + '</h2><p>' + Math.min(8, t.items.length) + TL(' случайных заданий без подсказок. За 80% и выше — звезда.', ' random tasks with no hints. Score 80% or more to earn a star.') + '</p>' + (p3.ts != null ? '<p class="muted">' + TL('Лучший результат: ', 'Best result: ') + p3.ts + '%</p>' : '') + '<button class="btn" data-a="startt">' + TL('Начать тест', 'Start the test') + '</button></div>'; }
  } else if (U.tab === 'game') h += gameHTML(t);
  else h += cheatCard(t);
  return h;
}
function viewCheats() {
  var g = U.cg, list = RVP.topics.filter(function (t) { return !g || t.g === g; });
  return '<h1>' + TL('Шпаргалки', 'Cheat sheets') + '</h1><p class="muted">' + TL('Главное из каждой темы. Нажми на название, чтобы открыть урок.', 'The essentials of each topic. Tap a title to open the lesson.') + '</p><div class="chips"><button class="chip" data-a="cg" data-g="0" aria-pressed="' + (!g) + '">' + TL('Все', 'All') + '</button>' + GRADES.map(function (x) { return '<button class="chip" data-a="cg" data-g="' + x + '" aria-pressed="' + (x === g) + '">' + x + '</button>'; }).join('') + '</div><div class="cheats">' + list.map(function (t) { return cheatCard(t, true); }).join('') + '</div>';
}
function dictWords(g) { while (g >= 2 && !RVP.dict[g]) g--; return RVP.dict[g] || []; }
function viewDict() {
  var k = kid(); if (!k) return noKid();
  if (U.Q && U.Q.kind === 'dict') return '<button class="back" data-a="dquit">← ' + TL('Диктант', 'Dictation') + '</button><h1 class="sr">' + TL('Словарный диктант', 'Spelling dictation') + '</h1>' + quizHTML();
  var tts = 'speechSynthesis' in window;
  return '<h1>' + TL('Словарный диктант', 'Spelling dictation') + '</h1><p class="muted">' + TL('Десять словарных слов для ', 'Ten vocabulary words for grade ') + (S.lang === 'en' ? k.grade : k.grade + ' класса') + '. ' + TL('Эти слова нельзя проверить правилом, их запоминают.', 'These words cannot be checked by a rule; you learn them by heart.') + '</p><div class="two"><div class="card"><h2 class="h3">' + TL('Вставь букву', 'Fill in the letter') + '</h2><p>' + TL('В слове пропущена буква. Напиши слово целиком.', 'One letter is missing. Type the whole word.') + '</p><button class="btn" data-a="dstart" data-m="gap">' + TL('Начать', 'Start') + '</button></div><div class="card"><h2 class="h3">' + TL('На слух', 'By ear') + '</h2><p>' + (tts ? TL('Слово произносит голос устройства. Напиши то, что услышал.', 'The device voice says a word. Type what you hear.') : TL('В этом браузере нет синтеза речи, режим недоступен.', 'This browser has no speech synthesis, so this mode is unavailable.')) + '</p><button class="btn" data-a="dstart" data-m="ear"' + (tts ? '' : ' disabled') + '>' + TL('Начать', 'Start') + '</button>' + (tts ? '<p class="muted small">' + TL('Если звука нет, на устройстве не установлен русский голос. Тогда выбери первый режим.', 'If there is no sound, the device has no Russian voice. Use the first mode instead.') + '</p>' : '') + '</div></div>';
}
function viewDiag() {
  var k = kid(); if (!k) return noKid();
  if (U.Q && U.Q.kind === 'diag') return '<button class="back" data-a="dquit">← ' + TL('Диагностика', 'Placement check') + '</button><h1 class="sr">' + TL('Диагностика', 'Placement check') + '</h1>' + quizHTML();
  var src = k.grade > 2 ? topicsOf(k.grade - 1) : [];
  var h = '<h1>' + TL('Диагностика', 'Placement check') + '</h1>';
  if (!src.length) return h + '<div class="card"><p>' + TL('Диагностика проверяет материал прошлого класса, поэтому она доступна с 3 класса. Во 2 классе начни с первой темы на карте.', 'The check covers the previous grade, so it starts from grade 3. In grade 2, begin with the first topic on the map.') + '</p><button class="btn" data-a="go" data-r="home">' + TL('К урокам', 'To lessons') + '</button></div>';
  return h + '<div class="card"><p>' + TL('По два задания из каждой темы за ', 'Two tasks from each topic of grade ') + (S.lang === 'en' ? (k.grade - 1) : (k.grade - 1) + ' класс') + '. ' + TL('В конце будет список тем, которые стоит повторить.', 'At the end you get a list of topics to review.') + '</p><p class="muted">' + TL('Всего заданий: ', 'Tasks in total: ') + src.length * 2 + '. ' + TL('Это не оценка, а карта пробелов.', 'This is not a grade; it is a map of gaps.') + '</p><button class="btn" data-a="diag">' + TL('Начать', 'Start') + '</button></div>';
}
function viewProgress() {
  var k = kid(); if (!k) return noKid();
  var h = '<h1>' + TL('Мой путь', 'My path') + '</h1><section class="facts"><div class="fact"><b>' + totalStars(k) + '</b><span>' + TL('звёзд из ', 'stars of ') + RVP.topics.length * 3 + '</span></div><div class="fact"><b>' + streak(k) + '</b><span>' + TL('дней подряд', 'days in a row') + '</span></div><div class="fact"><b>' + BADGES.filter(function (b) { return b.ok(k); }).length + '</b><span>' + TL('значков из ', 'badges of ') + BADGES.length + '</span></div></section>';
  h += '<h2>' + TL('Значки', 'Badges') + '</h2><div class="badges">' + BADGES.map(function (b) { var on = b.ok(k); return '<div class="badge' + (on ? ' on' : '') + '"><span class="bic" aria-hidden="true">' + (on ? '★' : '☆') + '</span><b>' + TL(b.ru, b.en) + '</b><small>' + TL(b.dr, b.de) + '</small><span class="pill ' + (on ? 'good' : 'idle') + '">' + (on ? TL('получен', 'earned') : TL('впереди', 'to earn')) + '</span></div>'; }).join('') + '</div>';
  h += '<h2>' + TL('Классы', 'Grades') + '</h2><div class="card">';
  GRADES.forEach(function (g) { var ts = topicsOf(g), got = 0; ts.forEach(function (t) { got += stars(k, t.id); }); var max = ts.length * 3; h += '<button class="grow" data-a="grade" data-g="' + g + '"><span>' + gradeLabel(g) + '</span><span class="gbar"><i style="width:' + (max ? Math.round(got / max * 100) : 0) + '%"></i></span><span class="gnum">' + got + ' / ' + max + '</span></button>'; });
  return h + '</div>';
}
function kindName(x) { return { practice: TL('практика', 'practice'), test: TL('тест', 'test'), game: TL('игра на время', 'timed game'), chain: TL('цепочка', 'chain'), diag: TL('диагностика', 'placement check'), dict: TL('диктант', 'dictation') }[x] || esc(x); }
function reportText(k) {
  var lines = [k.name + ', ' + k.grade + ' класс. Звёзд: ' + totalStars(k) + ' из ' + RVP.topics.length * 3 + '. Дней подряд: ' + streak(k) + '.'];
  RVP.topics.forEach(function (t) { var p = k.p[t.id]; if (!p) return; lines.push(t.g + ' кл. · ' + t.n + ': звёзд ' + stars(k, t.id) + (p.pr ? ', практика ' + p.pr[0] + '/' + p.pr[1] : '') + (p.ts != null ? ', тест ' + p.ts + '%' : '')); });
  return lines.join('\n');
}
function viewParent() {
  var h = '<h1>' + TL('Родителям', 'For parents') + '</h1>';
  if (X.hooks.parentGate) { var gate = X.hooks.parentGate(); if (gate) return h + gate; }
  else if (S.pin && !U.par) return h + '<div class="card"><p>' + TL('Раздел закрыт кодом.', 'This section is locked with a code.') + '</p><div class="form"><div class="fld"><label for="parentCode">' + TL('Код из 4 цифр', '4-digit code') + '</label><input id="parentCode" class="inp" type="text" inputmode="numeric" maxlength="4" autocomplete="off"></div><button class="btn" data-a="punlock">' + TL('Открыть', 'Open') + '</button></div>' + (U.msg ? '<p class="warnmsg" role="alert">' + esc(U.msg) + '</p>' : '') + '</div>';
  h += '<p class="muted">' + (X.hooks.dataNote ? X.hooks.dataNote() : TL('Все данные хранятся только в этом браузере на этом устройстве. Учётных записей и отправки данных нет.', 'All data stays in this browser on this device. There are no accounts and nothing is sent anywhere.')) + '</p>';
  h += '<div class="three" style="margin:0 0 8px"><button class="act" data-a="go" data-r="account"><b>' + TL('Аккаунт и синхронизация', 'Account and sync') + '</b><span>' + TL('Вход и хранение прогресса между устройствами', 'Sign-in and progress across devices') + '</span></button><button class="act" data-a="go" data-r="plans"><b>' + TL('Тарифы', 'Plans') + '</b><span>' + TL('Пакеты и подписки', 'Packages and subscriptions') + '</span></button>';
  h += '<button class="act" data-a="go" data-r="review"><b>' + TL('Проверка содержания', 'Content review') + '</b><span>' + TL('Все правила и задания с ответами, с отметками «верно», «поправить», «удалить»', 'All rules and tasks with answers; mark each as correct, fix or delete') + '</span></button></div>';
  h += '<h2>' + TL('Ученики', 'Students') + '</h2><div class="card"><div class="tw" tabindex="0" role="group" aria-label="' + TL('Таблица', 'Table') + '"><table><thead><tr><th>' + TL('Имя', 'Name') + '</th><th>' + TL('Класс', 'Grade') + '</th><th>' + TL('Звёзды', 'Stars') + '</th><th>' + TL('Последнее занятие', 'Last session') + '</th><th>' + TL('Действия', 'Actions') + '</th></tr></thead><tbody>';
  S.kids.forEach(function (k) {
    h += '<tr><td><span class="dot" style="background:' + esc(k.color) + '"></span> ' + esc(k.name) + '</td><td>' + k.grade + '</td><td>' + totalStars(k) + '</td><td>' + (k.log[0] ? fdate(k.log[0].d) : '—') + '</td><td class="acts"><button class="btn sm ghost" data-a="pk" data-id="' + k.id + '">' + TL('Подробно', 'Details') + '</button> ' + (managed() ? '' : U.del === k.id ? '<button class="btn sm danger" data-a="delyes" data-id="' + k.id + '">' + TL('Точно удалить', 'Yes, delete') + '</button>' : '<button class="btn sm ghost" data-a="del" data-id="' + k.id + '">' + TL('Удалить', 'Delete') + '</button>') + '</td></tr>';
  });
  if (!S.kids.length) h += '<tr><td colspan="5" class="muted">' + TL('Пока нет ни одного ученика.', 'No students yet.') + '</td></tr>';
  h += '</tbody></table></div><h2 class="h3">' + (managed() ? TL('Ученики семьи', 'Family students') : TL('Добавить ученика', 'Add a student')) + '</h2>' + profileForm(false) + '</div>';
  var k2 = null; S.kids.forEach(function (x) { if (x.id === U.pk) k2 = x; }); if (!k2) k2 = kid();
  if (k2) {
    h += '<h2>' + esc(k2.name) + ': ' + TL('темы', 'topics') + '</h2><div class="card"><div class="tw" tabindex="0" role="group" aria-label="' + TL('Таблица', 'Table') + '"><table><thead><tr><th>' + TL('Тема', 'Topic') + '</th><th>' + TL('Звёзды', 'Stars') + '</th><th>' + TL('Практика', 'Practice') + '</th><th>' + TL('Тест', 'Test') + '</th></tr></thead><tbody>';
    var any = false;
    RVP.topics.forEach(function (t) { var p = k2.p[t.id]; if (!p) return; any = true; var weak = (p.ts != null && p.ts < 80) || (p.pr && p.pr[0] / p.pr[1] < 0.7); h += '<tr><td>' + esc(tname(t)) + ' <small class="muted">' + gradeLabel(t.g) + '</small></td><td>' + starsHTML(stars(k2, t.id)) + '</td><td>' + (p.pr ? p.pr[0] + ' / ' + p.pr[1] : '—') + '</td><td>' + (p.ts != null ? '<span class="pill ' + (weak ? 'warn' : 'good') + '">' + p.ts + '%</span>' : '—') + '</td></tr>'; });
    if (!any) h += '<tr><td colspan="4" class="muted">' + TL('Занятий пока не было.', 'No sessions yet.') + '</td></tr>';
    h += '</tbody></table></div><div class="row"><button class="btn ghost sm" data-a="copyrep" data-id="' + k2.id + '">' + TL('Скопировать отчёт', 'Copy the report') + '</button>' + (U.note ? '<span class="muted" role="status">' + esc(U.note) + '</span>' : '') + '</div></div>';
    h += '<h2>' + TL('Журнал занятий', 'Session log') + '</h2><div class="card"><div class="tw" tabindex="0" role="group" aria-label="' + TL('Таблица', 'Table') + '"><table><thead><tr><th>' + TL('Когда', 'When') + '</th><th>' + TL('Что', 'What') + '</th><th>' + TL('Тема', 'Topic') + '</th><th>' + TL('Результат', 'Result') + '</th></tr></thead><tbody>';
    k2.log.slice(0, 30).forEach(function (l) { var t = RVP.byId[l.t]; h += '<tr><td>' + fdate(l.d) + '</td><td>' + kindName(l.k) + '</td><td>' + (t ? esc(tname(t)) : '—') + '</td><td>' + (l.k === 'game' || l.k === 'chain' ? l.r : l.r + ' / ' + l.n) + '</td></tr>'; });
    if (!k2.log.length) h += '<tr><td colspan="4" class="muted">' + TL('Журнал пуст.', 'The log is empty.') + '</td></tr>';
    h += '</tbody></table></div></div>';
  }
  if (!managed()) h += '<h2>' + TL('Код для этого раздела', 'Code for this section') + '</h2><div class="card"><p>' + (S.pin ? TL('Код установлен. Чтобы убрать его, оставь поле пустым и сохрани.', 'A code is set. To remove it, leave the field empty and save.') : TL('Можно закрыть раздел кодом из 4 цифр, чтобы ребёнок не менял настройки.', 'You can lock this section with a 4-digit code so the child cannot change settings.')) + '</p><div class="form"><div class="fld"><label for="parentNew">' + TL('Новый код', 'New code') + '</label><input id="parentNew" class="inp" type="text" inputmode="numeric" maxlength="4" autocomplete="off"></div><button class="btn ghost" data-a="psave">' + TL('Сохранить', 'Save') + '</button></div><p class="muted small">' + TL('Код хранится в браузере и защищает только от случайных нажатий.', 'The code is stored in the browser and only guards against accidental taps.') + '</p></div>';
  return h;
}
function revRow(it) {
  var a = '', w = '';
  if (it.t === 'c') { a = it.o[0]; w = it.o.slice(1).join(' / '); }
  else if (it.t === 'm') { a = it.a.map(function (x) { return it.o[x]; }).join(', '); w = it.o.filter(function (_, x) { return it.a.indexOf(x) < 0; }).join(' / '); }
  else if (it.t === 'o') { a = it.w.join(' ') + '.'; w = it.alt.length ? 'также верно: ' + it.alt.join('; ') : ''; }
  else if (it.t === 's') { a = it.items.map(function (x) { return x[0] + ' → ' + it.cats[x[1]]; }).join('; '); }
  else if (it.t === 'w') a = it.a.join(' или ');
  return [a, w];
}
function revCount() { var c = { ok: 0, fix: 0, del: 0 }; Object.keys(S.rev || {}).forEach(function (k) { var x = S.rev[k]; if (x && c[x.s] != null) c[x.s]++; }); return c; }
function revText() {
  var out = [];
  RVP.topics.forEach(function (t) { t.items.forEach(function (it, i) { var r = (S.rev || {})[t.id + '-' + (i + 1)]; if (r && (r.s === 'fix' || r.s === 'del')) out.push(t.id + '-' + (i + 1) + ' (' + t.g + ' кл., ' + t.n + '): ' + (r.s === 'del' ? 'УДАЛИТЬ' : 'ПОПРАВИТЬ') + '. ' + it.q + ' Ответ в приложении: ' + revRow(it)[0] + '.' + (r.n ? ' Замечание: ' + r.n : '')); }); });
  return out.length ? out.join('\n') : 'Замечаний нет.';
}
function viewReview() {
  if (parentLocked()) return viewParent();
  var g = U.rg || 2, c = revCount(), total = 0; RVP.topics.forEach(function (t) { total += t.items.length; });
  var h = '<button class="back" data-a="go" data-r="parent">← ' + TL('Родителям', 'For parents') + '</button><h1>' + TL('Проверка содержания', 'Content review') + '</h1><p class="muted">' + TL('Здесь все задания с ответами, которые приложение считает верными. Отметьте каждое: верно, поправить или удалить. Отметки хранятся в этом браузере, список замечаний можно скопировать и прислать.', 'Every task with the answer the app treats as correct. Mark each one: correct, fix or delete. Marks stay in this browser; you can copy the list of remarks.') + '</p>';
  h += '<section class="facts"><div class="fact"><b>' + c.ok + '</b><span>' + TL('верно из ', 'correct of ') + total + '</span></div><div class="fact"><b>' + c.fix + '</b><span>' + TL('поправить', 'to fix') + '</span></div><div class="fact"><b>' + c.del + '</b><span>' + TL('удалить', 'to delete') + '</span></div></section>';
  h += '<div class="row"><button class="btn" data-a="revcopy">' + TL('Скопировать замечания', 'Copy the remarks') + '</button>' + (U.note ? '<span class="muted" role="status">' + esc(U.note) + '</span>' : '') + '</div>';
  h += '<div class="chips">' + GRADES.map(function (x) { return '<button class="chip" data-a="rg" data-g="' + x + '" aria-pressed="' + (x === g) + '">' + x + '</button>'; }).join('') + '</div>';
  topicsOf(g).forEach(function (t) {
    var done = 0; t.items.forEach(function (_, i) { if ((S.rev || {})[t.id + '-' + (i + 1)]) done++; });
    h += '<details class="card rev"' + (U.ro === t.id ? ' open' : '') + ' data-tid="' + t.id + '"><summary><b>' + esc(t.n) + '</b> <span class="pill ' + (done === t.items.length ? 'good' : 'idle') + '">' + done + ' / ' + t.items.length + '</span></summary>';
    h += '<h2 class="h3">' + TL('Объяснение', 'Explanation') + '</h2><ol class="revsteps">' + t.steps.map(function (s) { return '<li><b>' + esc(s[0]) + '.</b> ' + fmt(s[1]) + visual(s[3]) + '</li>'; }).join('') + '</ol><h2 class="h3">' + TL('Шпаргалка', 'Cheat sheet') + '</h2><ul>' + t.cheat.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><h2 class="h3">' + TL('Задания', 'Tasks') + '</h2>';
    t.items.forEach(function (it, i) {
      var key = t.id + '-' + (i + 1), r = (S.rev || {})[key] || {}, row = revRow(it);
      h += '<div class="revi' + (r.s ? ' s-' + r.s : '') + '"><div class="revq"><small class="muted">' + key + '</small><span>' + esc(it.q) + '</span><span><b>' + esc(row[0]) + '</b>' + (row[1] ? ' <span class="muted">· ' + esc(row[1]) + '</span>' : '') + '</span>' + (it.x ? '<small class="muted">' + esc(it.x) + '</small>' : '') + '</div><div class="revb">' +
        [['ok', TL('Верно', 'Correct')], ['fix', TL('Поправить', 'Fix')], ['del', TL('Удалить', 'Delete')]].map(function (b) { return '<button class="sg' + (r.s === b[0] ? ' on' : '') + '" data-a="rev" data-k="' + key + '" data-s="' + b[0] + '" aria-pressed="' + (r.s === b[0]) + '">' + b[1] + '</button>'; }).join('') + '</div>' +
        (r.s === 'fix' || r.s === 'del' ? '<label class="sr" for="rn-' + key + '">' + TL('Замечание', 'Remark') + '</label><input class="inp revn" id="rn-' + key + '" data-rn="' + key + '" type="text" autocomplete="off" placeholder="' + TL('Что не так?', 'What is wrong?') + '" value="' + esc(r.n || '') + '">' : '') + '</div>';
    });
    h += '</details>';
  });
  return h;
}
function viewProfiles() {
  var h = '<h1>' + TL('Кто занимается?', 'Who is learning?') + '</h1>' + (X.hooks.profilesTop ? X.hooks.profilesTop() : '') + '<div class="kids">';
  S.kids.forEach(function (k) { h += '<button class="kidc' + (k.id === S.cur ? ' on' : '') + '" data-a="usekid" data-id="' + k.id + '"><span class="kav" style="background:' + esc(k.color) + '">' + esc(k.name.charAt(0).toUpperCase()) + '</span><b>' + esc(k.name) + '</b><small>' + gradeLabel(k.grade) + ' · ' + totalStars(k) + ' ★</small></button>'; });
  h += '</div><div class="card"><h2 class="h3">' + (managed() ? TL('Ученики семьи', 'Family students') : TL('Новый ученик', 'New student')) + '</h2>' + profileForm(false) + '</div>';
  var k = kid();
  if (k) h += '<div class="card"><h2 class="h3">' + TL('Класс ученика', "Student's grade") + '</h2><p class="muted">' + TL('От класса зависят карта на главной, диагностика и диктант.', 'The grade sets the home map, the placement check and the dictation.') + '</p><div class="chips">' + GRADES.map(function (x) { return '<button class="chip" data-a="setgrade" data-g="' + x + '" aria-pressed="' + (x === k.grade) + '">' + x + '</button>'; }).join('') + '</div></div>';
  return h;
}

function render() {
  paintBar();
  var r = U.route, h;
  if (r === 'home') h = viewHome();
  else if (/^g[2-9]$/.test(r)) { U.g = +r.slice(1); h = viewHome(); }
  else if (r.indexOf('t-') === 0) h = viewTopic(r.slice(2));
  else if (r === 'cheats') h = viewCheats();
  else if (r === 'dict') h = viewDict();
  else if (r === 'diag') h = viewDiag();
  else if (r === 'progress') h = viewProgress();
  else if (r === 'parent') h = viewParent();
  else if (r === 'profiles') h = viewProfiles();
  else if (r === 'review') h = viewReview();
  else if (X.views[r]) h = X.views[r]();
  else h = viewHome();
  app.innerHTML = h;
  var a = document.getElementById('ans'); if (a && !a.disabled) { try { a.focus(); } catch (e) {} }
  if (X.hooks.rendered) X.hooks.rendered();
}

// ---------- действия ----------
function curInst() { if (U.G && !U.G.over && U.route.indexOf('t-') === 0 && U.tab === 'game') return U.G.st; return U.Q && !U.Q.fin ? U.Q.list[U.Q.i] : null; }
function afterAnswer(st) {
  var G = U.G;
  if (G && G.st === st) {
    if (G.lock) return; G.lock = true;
    if (st.ok) G.score++;
    render();
    if (!st.ok && G.mode === 'chain') { G.miss = st.it; setTimeout(function () { if (U.G === G) endGame(); }, 900); return; }
    setTimeout(function () { if (U.G !== G || G.over) return; G.lock = false; gameNext(); render(); }, st.ok ? 350 : 1500);
    return;
  }
  render();
  var nb = document.getElementById('nextb'); if (nb) { try { nb.focus(); } catch (e) {} }
}
function speak(word) { try { var u = new SpeechSynthesisUtterance(word); u.lang = 'ru-RU'; u.rate = 0.8; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
function mkKid() {
  if (managed()) return;
  var nm = document.getElementById('kidName'), gr = document.getElementById('kidGrade');
  var name = nm ? nm.value.trim() : '';
  if (!name) { U.msg = TL('Напиши имя ученика.', "Type the student's name."); render(); var f = document.getElementById('kidName'); if (f) f.focus(); return; }
  var k = { id: 'k' + Date.now().toString(36), name: name.slice(0, 24), grade: gr ? +gr.value : 3, color: COLORS[S.kids.length % COLORS.length], p: {}, log: [], days: [], fl: {} };
  S.kids.push(k);
  if (U.route !== 'parent' || !S.cur) { S.cur = k.id; U.g = null; }
  save(); U.msg = '';
  if (U.route === 'parent') render(); else go('home');
}
function wcheck() {
  var st = curInst(); if (!st || st.done || st.it.t !== 'w') return;
  var el = document.getElementById('ans'); st.val = el ? el.value : '';
  if (!norm(st.val)) return;
  settle(st, st.it.a.some(function (a) { return norm(a) === norm(st.val); })); afterAnswer(st);
}
var ACT = {
  go: function (el) { go(el.dataset.r); },
  lang: function () { S.lang = S.lang === 'en' ? 'ru' : 'en'; save(); document.documentElement.lang = S.lang; render(); },
  grade: function (el) { U.g = +el.dataset.g; go('g' + U.g); },
  cg: function (el) { U.cg = +el.dataset.g; render(); },
  mkkid: mkKid,
  usekid: function (el) { if (X.hooks.pickKid && X.hooks.pickKid(el.dataset.id)) return; S.cur = el.dataset.id; U.g = null; save(); go('home'); },
  setgrade: function (el) { var k = kid(); if (k) { k.grade = +el.dataset.g; U.g = null; save(); render(); } },
  tab: function (el) { leaveGame(); U.Q = null; U.rule = false; U.tab = el.dataset.t; render(); },
  step: function (el) { var t = RVP.byId[U.route.slice(2)], i = +el.dataset.i; if (t && i >= 0 && i < t.steps.length) { U.step = i; render(); } },
  gl: function () { U.gl = !U.gl; render(); },
  learned: function () { var k = kid(), id = U.route.slice(2); if (k) { if (!prog(k, id).st) { prog(k, id).st = 1; markDay(k); save(); } } U.tab = 'practice'; U.Q = null; render(); window.scrollTo(0, 0); },
  startp: function () { var t = RVP.byId[U.route.slice(2)]; U.tab = 'practice'; startQuiz('practice', t.id, t.items.map(function (i) { return mkInst(i, t.id); })); },
  startt: function () { var t = RVP.byId[U.route.slice(2)]; U.tab = 'test'; startQuiz('test', t.id, sample(t.items, 8).map(function (i) { return mkInst(i, t.id); })); },
  rule: function () { U.rule = !U.rule; render(); },
  qnext: function () {
    var Q = U.Q; if (!Q) return;
    if (Q.i + 1 < Q.list.length) { Q.i++; render(); window.scrollTo(0, 0); var s = Q.list[Q.i]; if (s.it.say) speak(s.it.say); }
    else { finishQuiz(); render(); window.scrollTo(0, 0); }
  },
  pick: function (el) { var st = curInst(); if (!st || st.done) return; st.pick = +el.dataset.i; settle(st, st.opts[st.pick] === st.it.o[0]); afterAnswer(st); },
  msel: function (el) { var st = curInst(); if (!st || st.done) return; var i = +el.dataset.i; if (st.sel[i]) delete st.sel[i]; else st.sel[i] = 1; render(); },
  mcheck: function () { var st = curInst(); if (!st || st.done) return; var a = Object.keys(st.sel).map(Number).sort().join(','), b = st.it.a.slice().sort().join(','); settle(st, a === b); afterAnswer(st); },
  tile: function (el) { var st = curInst(); if (!st || st.done) return; var x = st.tiles[+el.dataset.i]; st.seq.push(x); render(); },
  oreset: function () { var st = curInst(); if (!st || st.done) return; st.seq = []; render(); },
  ocheck: function () { var st = curInst(); if (!st || st.done) return; var s = norm(st.seq.map(function (x) { return x.w; }).join(' ')); var ok = s === norm(st.it.w.join(' ')) || st.it.alt.some(function (a) { return norm(a) === s; }); settle(st, ok); afterAnswer(st); },
  asg: function (el) { var st = curInst(); if (!st || st.done) return; st.asg[+el.dataset.i] = +el.dataset.c; render(); },
  scheck: function () { var st = curInst(); if (!st || st.done) return; settle(st, st.it.items.every(function (x, i) { return st.asg[i] === x[1]; })); afterAnswer(st); },
  wcheck: wcheck,
  say: function () { var st = curInst(); if (st && st.it.say) speak(st.it.say); },
  game: function (el) { startGame(el.dataset.m); },
  gquit: function () { leaveGame(); render(); },
  dstart: function (el) {
    var k = kid(), mode = el.dataset.m, words = sample(dictWords(k.grade), 10);
    var list = words.map(function (w) {
      var full = w.replace(/[()]/g, ''), gap = w.replace(/\(.+?\)/, '_');
      return mkInst(mode === 'ear' ? { t: 'w', q: TL('Послушай и напиши слово.', 'Listen and type the word.'), a: [full], x: '', say: full } : { t: 'w', q: TL('Напиши слово целиком: ', 'Type the whole word: ') + gap, a: [full], x: '' }, '');
    });
    startQuiz('dict', '', list); U.Q.mode = mode;
    if (mode === 'ear') speak(list[0].it.say);
  },
  dquit: function () { U.Q = null; render(); },
  diag: function () {
    var k = kid(), list = [];
    topicsOf(k.grade - 1).forEach(function (t) { sample(t.items, 2).forEach(function (i) { list.push(mkInst(i, t.id)); }); });
    startQuiz('diag', '', list);
  },
  punlock: function () { var el = document.getElementById('parentCode'); if (el && el.value === S.pin) { U.par = true; U.msg = ''; } else U.msg = TL('Код не подошёл.', 'Wrong code.'); render(); },
  psave: function () { var el = document.getElementById('parentNew'), v = el ? el.value.trim() : ''; if (v && !/^\d{4}$/.test(v)) { U.msg = TL('Код должен состоять из 4 цифр.', 'The code must be 4 digits.'); render(); return; } S.pin = v; U.par = true; U.msg = ''; save(); render(); },
  pk: function (el) { U.pk = el.dataset.id; render(); },
  del: function (el) { U.del = el.dataset.id; render(); },
  delyes: function (el) { if (managed()) return; S.kids = S.kids.filter(function (k) { return k.id !== el.dataset.id; }); if (S.cur === el.dataset.id) S.cur = S.kids[0] ? S.kids[0].id : null; U.del = null; U.pk = null; save(); render(); },
  rg: function (el) { U.rg = +el.dataset.g; U.ro = null; render(); },
  rev: function (el) {
    var k = el.dataset.k, v = el.dataset.s; S.rev = S.rev || {};
    if (S.rev[k] && S.rev[k].s === v) delete S.rev[k]; else S.rev[k] = { s: v, n: (S.rev[k] && S.rev[k].n) || '' };
    save(); var d = el.closest('details'); U.ro = d ? d.dataset.tid : null; var y = window.scrollY; render(); window.scrollTo(0, y);
  },
  revcopy: function () {
    var done = function (ok) { U.note = ok ? TL('Замечания скопированы.', 'Remarks copied.') : TL('Не удалось скопировать.', 'Could not copy.'); render(); };
    try { navigator.clipboard.writeText(revText()).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
  },
  copyrep: function (el) {
    var k = null; S.kids.forEach(function (x) { if (x.id === el.dataset.id) k = x; }); if (!k) return;
    var done = function (ok) { U.note = ok ? TL('Отчёт скопирован.', 'Report copied.') : TL('Не удалось скопировать. Выделите таблицу и скопируйте вручную.', 'Could not copy. Select the table and copy it by hand.'); render(); };
    try { navigator.clipboard.writeText(reportText(k)).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
  }
};
document.addEventListener('click', function (e) {
  var el = e.target.closest ? e.target.closest('[data-a]') : null;
  if (!el || el.disabled) return;
  var f = ACT[el.dataset.a]; if (f) f(el);
});
document.addEventListener('input', function (e) {
  var k = e.target && e.target.dataset && e.target.dataset.rn; if (!k) return;
  S.rev = S.rev || {}; if (S.rev[k]) { S.rev[k].n = e.target.value; save(); }
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter') return;
  var id = e.target && e.target.id;
  if (id === 'ans') { e.preventDefault(); wcheck(); }
  else if (id === 'kidName') { e.preventDefault(); mkKid(); }
  else if (id === 'parentCode') { e.preventDefault(); ACT.punlock(); }
  else if (id === 'parentNew') { e.preventDefault(); ACT.psave(); }
});

// ---------- запуск ----------
function fixState() {
  if (!Array.isArray(S.kids)) S.kids = [];
  S.kids = S.kids.filter(function (k) { return k && typeof k.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(k.id) && typeof k.name === 'string'; }).slice(0, 12);
  S.kids.forEach(function (k) { k.name = k.name.slice(0, 24); k.grade = GRADES.indexOf(+k.grade) >= 0 ? +k.grade : 3; if (COLORS.indexOf(k.color) < 0) k.color = COLORS[0]; k.p = k.p && typeof k.p === 'object' ? k.p : {}; k.log = Array.isArray(k.log) ? k.log : []; k.days = Array.isArray(k.days) ? k.days : []; k.fl = k.fl && typeof k.fl === 'object' ? k.fl : {};
    k.log = k.log.slice(0, 150).map(function (l) { l = l || {}; return { d: +l.d || 0, k: String(l.k || '').slice(0, 12), t: String(l.t || '').slice(0, 24), r: +l.r || 0, n: +l.n || 0 }; });
    k.days = k.days.filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }).slice(-90);
    Object.keys(k.p).forEach(function (id) { var p = k.p[id]; if (!RVP.byId[id] || !p || typeof p !== 'object') { delete k.p[id]; return; } if (!(Array.isArray(p.pr) && p.pr.length === 2 && +p.pr[1] > 0)) delete p.pr; else p.pr = [+p.pr[0] || 0, +p.pr[1]]; if (p.ts != null) p.ts = Math.max(0, Math.min(100, +p.ts || 0)); if (p.gt != null) p.gt = +p.gt || 0; if (p.gc != null) p.gc = +p.gc || 0; p.st = p.st ? 1 : 0; });
  });
  if (!S.plan || typeof S.plan !== 'object' || ['month', 'year', 'family'].indexOf(S.plan.id) < 0) S.plan = null; else S.plan = { id: S.plan.id, until: +S.plan.until || 0, test: 1 };
  if (!S.ai || typeof S.ai !== 'object') S.ai = { d: '', n: 0 }; else S.ai = { d: String(S.ai.d || '').slice(0, 10), n: +S.ai.n || 0 };
  S.pw = S.pw ? 1 : 0; S.ts = +S.ts || 0;
  if (typeof S.pin !== 'string' || !/^\d{4}$/.test(S.pin)) S.pin = '';
  if (S.lang !== 'en') S.lang = 'ru';
  if (!S.rev || typeof S.rev !== 'object') S.rev = {};
  if (!kid()) S.cur = S.kids.length && !managed() ? S.kids[0].id : null;
}
X.S = function () { return S; };
X.setState = function (o) { S = o; S.v = 2; fixState(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} render(); };
X.U = U; X.TL = TL; X.esc = esc; X.render = render; X.save = save; X.kid = kid; X.go = go; X.topicsOf = topicsOf; X.mascot = mascot; X.ACT = ACT; X.today = today; X.fdate = fdate; X.tname = tname; X.gradeLabel = gradeLabel; X.GRADES = GRADES; X.viewLanding = viewLanding; X.viewProfiles = viewProfiles; X.COLORS = COLORS; X.totalStars = totalStars;
function start(d) {
  d = d || {};
  fixState();
  document.documentElement.lang = S.lang;
  U.route = d.route || parseHash();
  if (d.tab) U.tab = d.tab;
  if (d.step) U.step = d.step;
  render();
}
var hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(function () { return { route: U.route, tab: U.tab, step: U.step }; });
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data ? hot.data : {});
})();
