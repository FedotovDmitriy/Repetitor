// «Русский язык в полоску» на сервере «Математики в клетку».
// Этот файл связывает приложение (app.js) с общим сервером /api/*: вход через Google, список детей семьи,
// прогресс в документах ru/progress/<kidId>, оплата через Paddle и помощник Полосатик через /api/ai/chat.
// Если сервер не отвечает, сайт работает как раньше: прогресс хранится в браузере.
(function () {
'use strict';
var X = window.RVPX; if (!X) return;
var TL = X.TL, esc = X.esc;
var Q_MAX = 300, AI_DAY_CAP = 40;
var NEXT = '/russian/';
var cap = { tts: null, dictation: null };
// mode: wait — ждём ответа /api/me; local — сервера нет; guest — сервер есть, вход не выполнен;
//       gate — вошли, но регистрация семьи не закончена; family — вошли, семья есть
var C = { mode: 'wait', me: null, flags: {}, raw: [], parentPass: '', err: '', pinFor: null, pinErr: '', pulled: {}, dirty: {}, timer: null, busy: false, billing: null, bLoading: false, buying: null, bErr: '', allPulled: false };

function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
function api(method, path, body, signal) {
  return fetch('/api/' + path, { method: method, credentials: 'same-origin', signal: signal, headers: body !== undefined ? { 'content-type': 'application/json' } : {}, body: body !== undefined ? JSON.stringify(body) : undefined })
    .then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && C.mode === 'family') expired();
        if (!r.ok || !j.ok) { var e = new Error(j.error || 'error'); e.code = j.code || String(r.status); e.status = r.status; throw e; }
        return j;
      });
    });
}
function doc(path) { return 'doc?path=' + encodeURIComponent(path); }
function rawKid(id) { for (var i = 0; i < C.raw.length; i++) if (C.raw[i].id === id) return C.raw[i]; return null; }
function emptyState() { var o = X.S(); return { v: 2, lang: o.lang, cur: null, kids: [], pin: '', rev: o.rev, ai: o.ai }; }
function expired() { C.me = null; C.mode = 'guest'; ss('rvp-kid', null); X.setState(emptyState()); setHooks(); X.render(); }

// ---------- режимы ----------
function setHooks() {
  var server = C.mode !== 'local' || !!X.S().fam;
  var H2 = X.hooks;
  if (!server) { ['managed', 'noKid', 'landingCta', 'kidsNote', 'dataNote', 'parentGate', 'profilesTop', 'pickKid', 'locked', 'paywall'].forEach(function (k) { delete H2[k]; }); return; }
  H2.managed = function () { return true; };
  H2.noKid = function () {
    if (C.mode === 'wait') return '<div class="card center"><p>' + TL('Проверяем вход…', 'Checking sign-in…') + '</p></div>';
    if (C.mode === 'family' || C.mode === 'local') return X.viewProfiles();
    return null;
  };
  H2.landingCta = landingCta; H2.kidsNote = kidsNote; H2.parentGate = parentGate; H2.profilesTop = profilesTop; H2.pickKid = pickKid;
  H2.dataNote = function () { return TL('Ученики и прогресс хранятся на сервере вашей семьи и открываются на любом устройстве после входа. Список учеников общий с «Математикой в клетку».', 'Students and progress are stored on your family’s server account and open on any device after sign-in. The student list is shared with the maths app.'); };
  H2.locked = function (t) { return (C.mode === 'guest' || C.mode === 'gate') && X.topicsOf(t.g)[0].id !== t.id; };
  H2.paywall = function (t) {
    return '<button class="back" data-a="go" data-r="g' + t.g + '">← ' + X.gradeLabel(t.g) + '</button><h1>' + esc(X.tname(t)) + '</h1><div class="card center">' + X.mascot(72) + '<h2 style="margin-top:8px">' + TL('Эта тема открывается после входа', 'This topic opens after sign-in') + '</h2><p>' + TL('Без входа доступна первая тема каждого класса.', 'Without sign-in you can try the first topic of every grade.') + '</p><div class="row cc">' + loginButtons() + '</div></div>';
  };
}
function loginButtons() {
  var f = C.flags, h = '';
  if (f.google !== false) h += '<button class="btn" data-a="login" data-p="google">' + TL('Войти через Google', 'Sign in with Google') + '</button>';
  if (f.yandex) h += '<button class="btn ghost" data-a="login" data-p="yandex">' + TL('Войти через Яндекс', 'Sign in with Yandex') + '</button>';
  if (f.yahoo) h += '<button class="btn ghost" data-a="login" data-p="yahoo">' + TL('Войти через Yahoo', 'Sign in with Yahoo') + '</button>';
  return h;
}
var ERR = { denied: ['Вход отменён.', 'Sign-in was cancelled.'], disabled: ['Семья отключена администратором. Напишите в поддержку.', 'The family account is disabled. Contact support.'], not_configured: ['Вход ещё не настроен на сервере.', 'Sign-in is not set up on the server yet.'] };
function errText() { if (!C.err) return ''; var e = ERR[C.err] || ['Не получилось войти. Попробуйте ещё раз.', 'Sign-in failed. Try again.']; return '<p class="warnmsg" role="alert">' + TL(e[0], e[1]) + '</p>'; }
function gateCard() {
  var me = C.me || {}, kidWait = me.role === 'kid' && me.consent === false;
  return '<div class="card"><p>' + TL('Вы вошли как', 'Signed in as') + ' <b>' + esc(me.email || '') + '</b>.</p><p>' +
    (kidWait ? TL('Нужно согласие родителя. Попроси родителя войти со своей почты и принять условия.', 'A parent’s consent is needed. Ask a parent to sign in and accept the terms.')
      : TL('Аккаунт у «Русского языка в полоску» общий с «Математикой в клетку». Чтобы заниматься, завершите там регистрацию семьи: это один шаг, после него вернитесь сюда.', 'This site shares its account with the maths app. Finish the family registration there (one step), then come back here.')) +
    '</p><div class="row"><a class="btn" href="/">' + TL('Перейти к регистрации', 'Go to registration') + '</a><button class="btn ghost" data-a="logout">' + TL('Выйти', 'Sign out') + '</button></div></div>';
}
function landingCta() {
  if (C.mode === 'wait') return '<p class="muted">' + TL('Проверяем вход…', 'Checking sign-in…') + '</p>';
  if (C.mode === 'gate') return gateCard();
  return errText() + '<div class="row">' + loginButtons() + '<button class="btn ghost" data-a="guest">' + TL('Попробовать без входа', 'Try without sign-in') + '</button></div><p class="muted small">' + TL('Вход общий с «Математикой в клетку»: одна семья, один список учеников. Без входа открыта первая тема каждого класса.', 'Sign-in is shared with the maths app: one family, one student list. Without sign-in, the first topic of every grade is open.') + '</p>';
}
function kidsNote() {
  if (C.mode === 'guest' || C.mode === 'gate') return '<p>' + TL('После входа здесь появятся ученики вашей семьи.', 'After sign-in your family’s students appear here.') + '</p><div class="row">' + loginButtons() + '</div>';
  return '<p>' + TL('Учеников добавляет родитель в кабинете «Математики в клетку». Список общий для обоих сайтов.', 'A parent adds students in the maths app’s parent area. The list is shared by both sites.') + '</p><div class="row"><a class="btn ghost" href="/">' + TL('Открыть «Математику в клетку»', 'Open the maths app') + '</a></div>';
}

// ---------- семья и ученики ----------
function init() {
  try { var q = new URLSearchParams(location.search), le = q.get('login_error'); if (le) { C.err = le; history.replaceState(null, '', location.pathname + location.hash); } } catch (e) {}
  if (!/^https?:$/.test(location.protocol)) { C.mode = 'local'; setHooks(); X.render(); return; }
  var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 5000);
  fetch('/api/me', { credentials: 'same-origin', signal: ctl.signal }).then(function (r) {
    clearTimeout(to);
    if (!/json/.test(r.headers.get('content-type') || '')) throw new Error('no api');
    return r.json().then(function (j) {
      if (r.ok && j.ok) {
        C.me = j;
        if (j.role === 'new' || !j.familyId || j.consent === false) { C.mode = 'gate'; if (X.S().fam) X.setState(emptyState()); }
        else { C.mode = 'family'; loadFamily(); }
      } else if (j.configured && (j.google || j.yandex || j.yahoo)) {
        C.mode = 'guest'; C.flags = j; if (j.disabled) C.err = 'disabled';
        if (X.S().fam) X.setState(emptyState());   // сессия закончилась: кэш семьи на устройстве не оставляем
      } else C.mode = 'local';
      setHooks(); X.render();
    });
  }).catch(function () { clearTimeout(to); C.mode = 'local'; setHooks(); X.render(); });
}
function loadFamily() {
  api('GET', doc('kids/list')).then(function (j) {
    var d = (j.exists && j.data) || {}, old = X.S(), byId = {};
    C.raw = (Array.isArray(d.kids) ? d.kids : []).filter(function (k) { return k && typeof k.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(k.id) && k.active !== false && !k.movedTo; });
    C.parentPass = typeof d.parentPass === 'string' ? d.parentPass : '';
    if (old.fam === C.me.familyId) old.kids.forEach(function (k) { byId[k.id] = k; });
    var kids = C.raw.map(function (k, i) {
      var c = byId[k.id] || {}, g = +k.grade;
      return { id: k.id, name: String(k.name || TL('Ученик', 'Student')), grade: c.gradeSet ? c.grade : (X.GRADES.indexOf(g) >= 0 ? g : 3), gradeSet: c.gradeSet ? 1 : 0, color: X.COLORS[i % X.COLORS.length], p: c.p || {}, log: c.log || [], days: c.days || [], fl: c.fl || {}, ts: +c.ts || 0 };
    });
    var cur = ss('rvp-kid'), mine = null, email = String(C.me.email || '').toLowerCase();
    if (C.me.role === 'kid') C.raw.forEach(function (k) { if (String(k.email || '').toLowerCase() === email) mine = k.id; });
    if (mine) cur = mine;
    if (!kids.some(function (k) { return k.id === cur; })) cur = null;
    X.setState({ v: 2, lang: old.lang, cur: cur, kids: kids, pin: '', rev: old.rev, ai: old.ai, fam: C.me.familyId });
    if (cur) { ss('rvp-kid', cur); pullKid(cur); }
    setHooks(); X.render();
  }).catch(function () { setHooks(); X.render(); });
}
function kidObj(id) { var ks = X.S().kids; for (var i = 0; i < ks.length; i++) if (ks[i].id === id) return ks[i]; return null; }
function pullKid(id) {
  return api('GET', doc('ru/progress/' + id)).then(function (j) {
    var k = kidObj(id); if (!k) return;
    var d = j.exists && j.data && typeof j.data === 'object' ? j.data : null;
    if (d && (+d.ts || 0) > (+k.ts || 0)) {
      k.p = d.p || {}; k.log = d.log || []; k.days = d.days || []; k.fl = d.fl || {}; k.ts = +d.ts || 0;
      if (X.GRADES.indexOf(+d.grade) >= 0) { k.grade = +d.grade; k.gradeSet = 1; }
      X.setState(X.S());
    }
    C.pulled[id] = true;
    if ((+k.ts || 0) > ((d && +d.ts) || 0)) { C.dirty[id] = 1; schedulePush(300); }
  }).catch(function () {});
}
X.hooks.presave = function () { var k = X.kid(); if (C.mode === 'family' && k) { k.ts = Date.now(); C.dirty[k.id] = 1; schedulePush(); } };
function schedulePush(ms) { clearTimeout(C.timer); C.timer = setTimeout(pushNow, ms == null ? 2000 : ms); }
function pushNow() {
  if (C.busy || C.mode !== 'family') return;
  var id = Object.keys(C.dirty).filter(function (x) { return C.pulled[x]; })[0]; if (!id) return;
  var k = kidObj(id); delete C.dirty[id]; if (!k) return pushNow();
  C.busy = true;
  api('PUT', doc('ru/progress/' + id), { p: k.p, log: k.log, days: k.days, fl: k.fl, grade: k.grade, ts: k.ts })
    .then(function () { C.busy = false; pushNow(); }, function () { C.busy = false; C.dirty[id] = 1; });
}
window.addEventListener('pagehide', function () { if (Object.keys(C.dirty).length) pushNow(); });
function selectKid(id) { var s = X.S(); s.cur = id; ss('rvp-kid', id); C.pinFor = null; C.pinErr = ''; X.U.g = null; X.setState(s); if (!C.pulled[id]) pullKid(id); X.go('home'); }
function pickKid(id) {
  if (C.mode !== 'family') return false;
  var r = rawKid(id); if (!r) return true;
  var pin = typeof r.pin === 'string' ? r.pin : '';
  if (pin && ss('rvp-kid') !== id && C.me.role !== 'kid') { C.pinFor = id; C.pinErr = ''; X.render(); var f = document.getElementById('kidPin'); if (f) f.focus(); return true; }
  selectKid(id); return true;
}
function profilesTop() {
  if (!C.pinFor) return '';
  var k = kidObj(C.pinFor);
  return '<div class="card"><h2 class="h3">' + TL('PIN ученика', 'Student PIN') + ': ' + esc(k ? k.name : '') + '</h2><div class="form"><div class="fld"><label for="kidPin">' + TL('PIN из 4 цифр', '4-digit PIN') + '</label><input id="kidPin" class="inp" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></div><button class="btn" data-a="kidpin">' + TL('Войти', 'Enter') + '</button><button class="btn ghost" data-a="kidpinx">' + TL('Отмена', 'Cancel') + '</button></div>' + (C.pinErr ? '<p class="warnmsg" role="alert">' + esc(C.pinErr) + '</p>' : '') + '<p class="muted small">' + TL('PIN тот же, что в «Математике в клетку». Забыл? Спроси родителя.', 'The PIN is the same as in the maths app. Forgot it? Ask a parent.') + '</p></div>';
}
X.ACT.kidpin = function () { var el = document.getElementById('kidPin'), r = rawKid(C.pinFor); if (r && el && el.value === r.pin) selectKid(r.id); else { C.pinErr = TL('Неверный PIN. Попробуй ещё раз.', 'Wrong PIN. Try again.'); X.render(); } };
X.ACT.kidpinx = function () { C.pinFor = null; X.render(); };
var oldSetGrade = X.ACT.setgrade;
X.ACT.setgrade = function (el) { var k = X.kid(); if (k) k.gradeSet = 1; oldSetGrade(el); };
X.ACT.login = function (el) { var p = { google: 'google', yandex: 'yandex', yahoo: 'yahoo' }[el.dataset.p] || 'google'; location.href = '/api/auth/' + p + '?next=' + encodeURIComponent(NEXT); };
X.ACT.guest = function () { var s = emptyState(); s.kids = [{ id: 'guest', name: TL('Гость', 'Guest'), grade: 3, color: X.COLORS[0], p: {}, log: [], days: [], fl: {} }]; s.cur = 'guest'; X.setState(s); X.go('home'); };
X.ACT.logout = function () {
  var done = function () { ss('rvp-kid', null); try { localStorage.removeItem('rvp2'); } catch (e) {} location.href = NEXT; };
  fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).then(done, done);
};

// ---------- раздел родителя ----------
function parentOk() { return ss('mvk-parentok-v1') === '1'; }
function parentGate() {
  if (C.mode === 'wait') return '<div class="card"><p>' + TL('Проверяем вход…', 'Checking sign-in…') + '</p></div>';
  if (C.mode === 'gate') return gateCard();
  if (C.mode === 'guest') return '<div class="card"><p>' + TL('Раздел для родителей открывается после входа.', 'The parent area opens after sign-in.') + '</p><div class="row">' + loginButtons() + '</div></div>';
  if (C.mode === 'local') return '';
  if (C.me.role !== 'parent') return '<div class="card"><p>' + TL('Этот раздел открывается с почты родителя.', 'This area opens from the parent’s email.') + '</p></div>';
  if (C.parentPass && !parentOk()) return '<div class="card"><p>' + TL('Введите пароль родителя. Он тот же, что в кабинете «Математики в клетку».', 'Enter the parent password. It is the same as in the maths app’s parent area.') + '</p><div class="form"><div class="fld"><label for="parentPass">' + TL('Пароль родителя', 'Parent password') + '</label><input id="parentPass" class="inp" type="password" inputmode="numeric" autocomplete="off"></div><button class="btn" data-a="ppass">' + TL('Открыть', 'Open') + '</button></div>' + (X.U.msg ? '<p class="warnmsg" role="alert">' + esc(X.U.msg) + '</p>' : '') + '</div>';
  if (!C.allPulled) { C.allPulled = true; X.S().kids.forEach(function (k) { if (!C.pulled[k.id]) pullKid(k.id).then(function () { if (X.U.route === 'parent') X.render(); }); }); }
  return '';
}
X.ACT.ppass = function () { var el = document.getElementById('parentPass'); if (el && el.value && el.value === C.parentPass) { ss('mvk-parentok-v1', '1'); X.U.msg = ''; } else X.U.msg = TL('Неверный пароль.', 'Wrong password.'); X.render(); };
document.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || !e.target) return; if (e.target.id === 'kidPin') { e.preventDefault(); X.ACT.kidpin(); } if (e.target.id === 'parentPass') { e.preventDefault(); X.ACT.ppass(); } });

// ---------- аккаунт ----------
X.hooks.accLabel = function () { return C.me ? esc(String(C.me.email || '').split('@')[0].slice(0, 14)) : (C.mode === 'guest' ? TL('Войти', 'Sign in') : TL('Аккаунт', 'Account')); };
X.views.account = function () {
  var h = '<h1>' + TL('Аккаунт', 'Account') + '</h1>';
  if (C.mode === 'wait') return h + '<div class="card"><p>' + TL('Проверяем вход…', 'Checking sign-in…') + '</p></div>';
  if (C.mode === 'local') return h + '<div class="card"><span class="pill idle">' + TL('Без сервера', 'No server') + '</span><p style="margin-top:12px">' + TL('Сервер сейчас не отвечает, поэтому вход недоступен. Прогресс хранится в этом браузере.', 'The server is not responding, so sign-in is unavailable. Progress stays in this browser.') + '</p></div>';
  if (C.mode === 'guest') return h + '<div class="card">' + errText() + '<p>' + TL('Вход общий с «Математикой в клетку»: одна семья, один список учеников, прогресс на любом устройстве.', 'Sign-in is shared with the maths app: one family, one student list, progress on any device.') + '</p><div class="row">' + loginButtons() + '</div></div>';
  if (C.mode === 'gate') return h + gateCard();
  h += '<div class="card"><span class="pill good">' + TL('Вход выполнен', 'Signed in') + '</span><p style="margin-top:12px">' + TL('Почта', 'Email') + ': <b>' + esc(C.me.email) + '</b> · ' + (C.me.role === 'parent' ? TL('родитель', 'parent') : TL('ученик', 'student')) + '</p><p class="muted">' + TL('Ученики и прогресс хранятся в семье на сервере. Тот же вход работает в «Математике в клетку».', 'Students and progress are stored with the family on the server. The same sign-in works in the maths app.') + '</p><div class="row"><a class="btn ghost" href="/">' + TL('Открыть «Математику в клетку»', 'Open the maths app') + '</a><button class="btn ghost" data-a="logout">' + TL('Выйти', 'Sign out') + '</button></div></div>';
  h += '<h2>' + TL('Документы', 'Documents') + '</h2><div class="card"><p><a href="/legal/terms.html">' + TL('Условия использования', 'Terms of use') + '</a> · <a href="/legal/privacy.html">' + TL('Конфиденциальность', 'Privacy') + '</a> · <a href="/legal/copyright.html">' + TL('Авторские права', 'Copyright') + '</a></p><p class="muted small">' + TL('Вопросы Полосатику и его ответы сохраняются на сервере. Родитель может прочитать и стереть переписку в кабинете «Математики в клетку».', 'Questions to the helper and its answers are stored on the server. A parent can read and erase the chat in the maths app’s parent area.') + '</p></div>';
  return h;
};

// ---------- тарифы и оплата (Paddle) ----------
var PLANS = [
  { id: 'ru_basic_2_4', gr: '2–4', full: 0, d: ['Темы, практика, тесты, игры, карта класса и значки.', 'Topics, practice, tests, games, the grade map and badges.'] },
  { id: 'ru_full_2_4', gr: '2–4', full: 1, d: ['Всё из Базового + Полосатик, шпаргалки и словарный диктант.', 'Everything in Basic, plus the AI helper, cheat sheets and dictation.'] },
  { id: 'ru_basic_5_9', gr: '5–9', full: 0, d: ['Темы, практика, тесты, игры, карта класса и значки.', 'Topics, practice, tests, games, the grade map and badges.'] },
  { id: 'ru_full_5_9', gr: '5–9', full: 1, d: ['Всё из Базового + Полосатик, шпаргалки, диктант и диагностика.', 'Everything in Basic, plus the AI helper, cheat sheets, dictation and the placement check.'] }
];
function planLabel(id) { for (var i = 0; i < PLANS.length; i++) if (PLANS[i].id === id) return (PLANS[i].full ? TL('Полный', 'Full') : TL('Базовый', 'Basic')) + ' · ' + PLANS[i].gr + ' ' + TL('класс', 'grade'); return id; }
function initPaddle() { var b = C.billing; if (b && b.ok && b.configured && b.clientToken && window.Paddle && !C.paddleInit) { try { if (b.sandbox) Paddle.Environment.set('sandbox'); Paddle.Initialize({ token: b.clientToken }); C.paddleInit = true; } catch (e) {} } }
function ensureBilling() {
  if (C.billing || C.bLoading) return; C.bLoading = true;
  var rerender = function () { if (X.U.route === 'plans') X.render(); };
  api('GET', 'billing/config').then(function (j) { C.billing = j; }, function () { C.billing = { ok: false }; }).then(function () {
    C.bLoading = false;
    if (C.billing.ok && C.billing.configured && !window.Paddle && !document.getElementById('paddlejs')) {
      var s = document.createElement('script'); s.id = 'paddlejs'; s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js'; s.onload = function () { initPaddle(); rerender(); }; document.head.appendChild(s);
    } else initPaddle();
    rerender();
  });
}
X.views.plans = function () {
  var h = '<h1>' + TL('Тарифы', 'Plans') + '</h1>';
  if (C.mode === 'local' || C.mode === 'wait') return h + '<div class="card"><p>' + (C.mode === 'wait' ? TL('Проверяем вход…', 'Checking sign-in…') : TL('Сервер сейчас не отвечает, оплата недоступна.', 'The server is not responding; payment is unavailable.')) + '</p></div>';
  ensureBilling();
  var me = C.me || {}, active = !!(me.ruPlan && me.ruPaidUntil && me.ruPaidUntil > Date.now()), b = C.billing;
  var canBuy = C.mode === 'family' && me.role === 'parent' && (!C.parentPass || parentOk());
  h += '<p class="muted">' + TL('Тариф покупается на семью и действует 30 дней. Оплата проходит через Paddle. Тариф «Математики в клетку» оформляется отдельно.', 'A plan is bought per family and lasts 30 days. Payment goes through Paddle. The maths app’s plan is bought separately.') + '</p>';
  if (active) h += '<div class="card"><span class="pill good">' + TL('Текущий тариф', 'Current plan') + '</span> <b>' + esc(planLabel(me.ruPlan)) + '</b> · ' + TL('до ', 'until ') + new Date(me.ruPaidUntil).toLocaleDateString(X.S().lang === 'en' ? 'en-GB' : 'ru-RU') + '</div>';
  if (C.bErr) h += '<p class="warnmsg" role="alert">' + esc(C.bErr) + '</p>';
  h += '<div class="plans">';
  PLANS.forEach(function (p) {
    var priceId = b && b.prices && b.prices[p.id], cur = active && me.ruPlan === p.id, btn;
    if (cur) btn = '<span class="pill good">' + TL('текущий тариф', 'current plan') + '</span>';
    else if (!b) btn = '<span class="muted small">' + TL('загрузка…', 'loading…') + '</span>';
    else if (!b.ok || !b.configured || !priceId) btn = '<span class="muted small">' + TL('тариф пока недоступен', 'plan not available yet') + '</span>';
    else if (!canBuy) btn = '<span class="muted small">' + (C.mode !== 'family' ? TL('нужен вход', 'sign-in needed') : TL('покупает родитель', 'bought by a parent')) + '</span>';
    else btn = '<button class="btn" data-a="buy" data-p="' + p.id + '"' + (C.buying ? ' disabled' : '') + '>' + (C.buying === p.id ? TL('Открываем оплату…', 'Opening checkout…') : TL('Купить', 'Buy')) + '</button>';
    h += '<div class="plan' + (cur ? ' on' : '') + '"><span class="tag">' + p.gr + ' ' + TL('класс', 'grade') + '</span><h2 class="h3">' + (p.full ? TL('Полный', 'Full') : TL('Базовый', 'Basic')) + '</h2><ul><li>' + TL(p.d[0], p.d[1]) + '</li></ul><div class="price"><span class="tbd">' + TL('Цена скоро', 'Price coming soon') + '</span></div>' + btn + '</div>';
  });
  h += '</div>';
  if (C.mode !== 'family') h += '<div class="card"><p>' + TL('Чтобы купить тариф, войдите с почты родителя.', 'To buy a plan, sign in with the parent’s email.') + '</p><div class="row">' + loginButtons() + '</div></div>';
  else if (me.role === 'parent' && !canBuy) h += '<div class="card"><p>' + TL('Покупка открывается после ввода пароля родителя.', 'Buying opens after the parent password is entered.') + '</p><div class="row"><button class="btn ghost" data-a="go" data-r="parent">' + TL('Ввести пароль', 'Enter the password') + '</button></div></div>';
  else if (canBuy) h += '<div class="row"><button class="btn ghost sm" data-a="planrefresh">' + TL('Я оплатил — обновить статус', 'I have paid — refresh the status') + '</button></div>';
  h += '<p class="muted small" style="margin-top:16px">' + TL('Сейчас все темы открыты всем вошедшим семьям: тарифы появятся в полную силу, когда будут назначены цены.', 'Right now all topics are open to every signed-in family; plans take full effect once prices are set.') + '</p>';
  return h;
};
X.ACT.buy = function (el) {
  var id = el.dataset.p; if (C.buying) return;
  if (!window.Paddle || !C.paddleInit) { C.bErr = TL('Оплата ещё не настроена — попробуйте позже.', 'Payments are not set up yet — please try later.'); X.render(); return; }
  C.buying = id; C.bErr = ''; X.render();
  api('POST', 'billing/checkout', { plan: id }).then(function (j) {
    C.buying = null;
    try { Paddle.Checkout.open({ transactionId: j.transactionId }); } catch (e) { C.bErr = TL('Не получилось открыть окно оплаты.', 'Could not open checkout.'); }
    X.render();
  }, function (e) { C.buying = null; C.bErr = (e && e.message && e.message !== 'error' ? e.message : TL('Не получилось начать оплату.', 'Could not start checkout.')); X.render(); });
};
X.ACT.planrefresh = function () { api('GET', 'me').then(function (j) { C.me = j; X.render(); }, function () {}); };

function aiReady() { return C.mode === 'family' && !!X.kid(); }
function aiCall(q, signal) {
  var t = ctxTopic(), s = X.S();
  return api('POST', 'ai/chat', { kidId: s.cur, subject: 'russian', lang: s.lang === 'en' ? 'en' : 'ru', topic: t ? t.n : null, message: q, context: buildContext() }, signal).then(function (j) { return { text: j.reply }; });
}
function buildContext() {
  var t = ctxTopic(), Q = X.U.Q, k = X.kid(), out = [];
  if (k) out.push('Ученик ' + k.grade + ' класса.');
  if (t) out.push('Главное из темы: ' + t.cheat.join(' '));
  if (Q && !Q.fin && Q.kind === 'practice' && Q.list[Q.i]) out.push('Сейчас он решает задание: «' + Q.list[Q.i].it.q + '». Готовый ответ на это задание не называй.');
  return out.join(' ').slice(0, 880);
}

// ================= Полосатик =================
var H = { open: false, busy: false, sound: true, talking: false, listening: false, hist: [], ctrl: null, base: '', el: {} };
var IC_MIC = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
var IC_X = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function $(id) { return document.getElementById(id); }
function buildHelper() {
  var root = $('helper'); if (!root) return;
  root.innerHTML = '<button class="fab" id="hfab" aria-haspopup="dialog" aria-expanded="false">' + X.mascot(52) + '<span id="hfabt"></span></button>' +
    '<section class="hpanel" id="hpanel" role="dialog" aria-labelledby="hname" hidden><div class="hhead"><div class="head" id="hhead">' + X.mascot(76) + '</div><div class="hwho"><b id="hname"></b><span id="hstat" role="status"></span></div><button class="hbtn" id="hsnd" type="button"></button><button class="hbtn" id="hclose" type="button">' + IC_X + '</button></div>' +
    '<div class="hlog" id="hlog" aria-live="polite" tabindex="0"></div><div class="hchips" id="hchips"></div>' +
    '<form class="hform" id="hform"><label class="sr" for="hq" id="hql"></label><textarea id="hq" class="inp" rows="2" maxlength="' + Q_MAX + '" autocomplete="off"></textarea><div class="hacts"><button class="hbtn" id="hmic" type="button" hidden>' + IC_MIC + '</button><button class="hbtn" id="hstop" type="button" hidden></button><button class="btn" id="hsend" type="submit"></button></div></form><p class="hnote" id="hnote"></p></section>';
  ['hfab', 'hfabt', 'hpanel', 'hhead', 'hname', 'hstat', 'hsnd', 'hclose', 'hlog', 'hchips', 'hform', 'hq', 'hql', 'hmic', 'hstop', 'hsend', 'hnote'].forEach(function (id) { H.el[id] = $(id); });
  var e = H.el;
  e.hfab.addEventListener('click', function () { toggle(!H.open); });
  e.hclose.addEventListener('click', function () { toggle(false); });
  e.hsnd.addEventListener('click', function () { H.sound = !H.sound; if (!H.sound) stopTalk(); helperRefresh(); });
  e.hstop.addEventListener('click', function () { stopAll(); });
  e.hform.addEventListener('submit', function (ev) { ev.preventDefault(); ask(e.hq.value); });
  e.hq.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); ask(e.hq.value); } });
  e.hchips.addEventListener('click', function (ev) { var b = ev.target.closest ? ev.target.closest('button') : null; if (b) ask(b.textContent); });
  e.hmic.addEventListener('click', micClick);
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && H.open) toggle(false); });
  helperRefresh();
}
function ctxTopic() { var r = X.U.route; return r.indexOf('t-') === 0 ? RVP.byId[r.slice(2)] : null; }
function inExam() { var Q = X.U.Q; return !!(Q && !Q.fin && (Q.kind === 'test' || Q.kind === 'diag')); }
function helperRefresh() {
  var e = H.el; if (!e.hfab) return;
  e.hfabt.textContent = TL('Спросить', 'Ask');
  e.hfab.setAttribute('aria-label', TL('Открыть помощника Полосатика', 'Open the helper Stripey'));
  e.hfab.setAttribute('aria-expanded', String(H.open));
  e.hname.textContent = TL('Полосатик', 'Stripey');
  e.hclose.setAttribute('aria-label', TL('Закрыть помощника', 'Close the helper'));
  e.hql.textContent = TL('Вопрос Полосатику', 'Question for Stripey');
  e.hq.placeholder = TL('Спроси про правило или попроси пример', 'Ask about a rule or ask for an example');
  e.hsend.textContent = TL('Спросить', 'Ask'); e.hsend.disabled = H.busy;
  e.hstop.textContent = TL('Стоп', 'Stop'); e.hstop.hidden = !(H.busy || H.talking);
  var canSpeak = !!cap.tts || ('speechSynthesis' in window);
  e.hsnd.hidden = !canSpeak; e.hsnd.textContent = H.sound ? TL('Звук: вкл', 'Sound: on') : TL('Звук: выкл', 'Sound: off'); e.hsnd.setAttribute('aria-pressed', String(H.sound));
  e.hmic.hidden = !cap.dictation; e.hmic.setAttribute('aria-label', H.listening ? TL('Остановить запись голоса', 'Stop voice input') : TL('Сказать вопрос голосом', 'Say the question aloud')); e.hmic.classList.toggle('on', H.listening); e.hmic.setAttribute('aria-pressed', String(H.listening));
  e.hstat.textContent = H.listening ? TL('слушаю…', 'listening…') : H.busy ? TL('думаю…', 'thinking…') : H.talking ? TL('говорю', 'speaking') : (aiReady() ? TL('ИИ-помощник', 'AI helper') : TL('помощник по правилам', 'rule helper'));
  e.hhead.classList.toggle('talk', H.talking); e.hhead.classList.toggle('think', H.busy);
  e.hnote.textContent = TL('Полосатик — программа, а не человек, и может ошибаться. Не пиши ему фамилию, адрес, телефон и пароли.', 'Stripey is a program, not a person, and can be wrong. Do not tell it your surname, address, phone or passwords.') + ' ' + (aiReady() ? TL('Разговор сохраняется, родитель может его прочитать.', 'The chat is saved and a parent can read it.') : TL('Отвечать на вопросы он начинает после входа.', 'It starts answering questions after sign-in.'));
  var t = ctxTopic(), chips = inExam() ? [] : t ? [TL('Объясни это правило проще', 'Explain this rule more simply'), TL('Дай ещё три примера', 'Give three more examples'), TL('Как это запомнить?', 'How can I remember this?')] : [TL('Что такое падеж?', 'What is a case?'), TL('Как проверить безударную гласную?', 'How do I check an unstressed vowel?'), TL('Придумай мне задание', 'Make up a task for me')];
  e.hchips.textContent = '';
  chips.forEach(function (c) { var b = document.createElement('button'); b.type = 'button'; b.className = 'hchip'; b.textContent = c; b.disabled = H.busy; e.hchips.appendChild(b); });
}
// ---------- баннер «Математика в клетку» внизу главной и лендинга ----------
function promoMathHTML() {
  return '<a class="promo-math" href="/"><svg viewBox="0 0 56 56" aria-hidden="true"><rect x="1.5" y="1.5" width="53" height="53" rx="11" fill="#EEF2F8" stroke="#2340C8" stroke-width="3"/><path d="M19 6v44M37 6v44M6 19h44M6 37h44" stroke="#CBD5E6" stroke-width="1.5"/><rect x="20" y="20" width="16" height="16" rx="3" fill="#2340C8"/><path d="M23.5 28l3.2 3.2 5.8-6.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    '<span class="pm-txt"><span class="pm-eyebrow">' + TL('Тот же вход, те же ученики', 'Same sign-in, same students') + '</span><span class="pm-title">' + TL('Математика в клетку', 'Math in a Grid') + '</span><span class="pm-sub">' + TL('Математика для 2–9 классов: объяснения по шагам, задачи с разбором, тесты и диагностика.', 'Maths for grades 2–9: step-by-step explanations, worked problems, tests and a placement check.') + '</span></span>' +
    '<span class="pm-go">' + TL('Открыть', 'Open') + ' →</span></a>';
}
X.hooks.rendered = function () {
  var r = X.U.route, app = document.getElementById('app');
  if (app && (r === 'home' || /^g[2-9]$/.test(r) || r === '') && !app.querySelector('.promo-math')) app.insertAdjacentHTML('beforeend', promoMathHTML());
  helperRefresh();
};
function toggle(on) {
  var e = H.el; H.open = on; e.hpanel.hidden = !on; e.hfab.hidden = on; helperRefresh();
  if (on) { if (!e.hlog.childNodes.length) bubble('bot', TL('Привет! Я Полосатик, живу на полях тетради. Спроси меня про правило или попроси пример.', 'Hi! I am Stripey, I live in the margin of the notebook. Ask me about a rule or ask for an example.')); try { e.hq.focus(); } catch (x) {} }
  else { stopAll(); try { e.hfab.focus(); } catch (x) {} }
}
function bubble(who, text) {
  var e = H.el, d = document.createElement('div'); d.className = 'hb ' + who; d.textContent = text; e.hlog.appendChild(d);
  while (e.hlog.childNodes.length > 40) e.hlog.removeChild(e.hlog.firstChild);
  e.hlog.scrollTop = e.hlog.scrollHeight; return d;
}
function offlineAnswer() {
  var t = ctxTopic();
  var pre = C.mode === 'family' ? TL('Сейчас я не могу ответить на вопрос', 'I cannot answer a question right now') : TL('Отвечать на вопросы я могу после входа', 'I can answer questions after sign-in');
  if (t) return pre + TL(', но напомню главное по теме «', ', but here is the gist of «') + t.n + '». ' + t.cheat.join(' ');
  return pre + TL('. Открой любую тему, и я напомню её правило.', '. Open any topic and I will remind you of its rule.');
}
function ask(q) {
  q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, Q_MAX);
  if (!q || H.busy) return;
  var e = H.el; e.hq.value = ''; H.base = ''; stopTalk(); bubble('me', q);
  var reply = function (text, speakIt) { bubble('bot', text); if (speakIt) say(text); helperRefresh(); };
  if (inExam()) return reply(TL('Во время теста я не подсказываю. Закончи его, и мы вместе разберём ошибки.', 'I do not give hints during a test. Finish it and we will go over the mistakes together.'), true);
  if (!aiReady()) return reply(offlineAnswer(), true);
  var s = X.S(), td = X.today(); if (s.ai.d !== td) s.ai = { d: td, n: 0 };
  if (s.ai.n >= AI_DAY_CAP) return reply(TL('На сегодня вопросы закончились, я отдыхаю. Приходи завтра!', 'No more questions for today, I am resting. Come back tomorrow!'), true);
  s.ai.n++; X.save();
  H.busy = true; H.ctrl = new AbortController(); var b = bubble('bot', '…'); helperRefresh();
  var finish = function () { H.busy = false; H.ctrl = null; helperRefresh(); };
  var call;
  try { call = aiCall(q, H.ctrl.signal); } catch (err) { call = Promise.reject(err); }
  Promise.resolve(call).then(function (r) {
    var text = String((r && r.text) || '').replace(/[*_#`]+/g, '').trim().slice(0, 1500) || TL('Я не нашёл ответа. Попробуй спросить по-другому.', 'I could not find an answer. Try asking in another way.');
    b.textContent = text; H.hist.push({ q: q, a: text.slice(0, 400) }); if (H.hist.length > 4) H.hist.shift();
    finish(); say(text);
  }, function (err) {
    var code = err && err.code, msg;
    if (err && err.name === 'AbortError') msg = TL('Остановил.', 'Stopped.');
    else if (code === 'not_configured' || code === 'need_login' || code === '401') msg = offlineAnswer();
    else if (code === 'daily_limit' || code === '429') msg = TL('Я устал отвечать. Давай попробуем через пару минут.', 'I am tired of answering. Let us try again in a couple of minutes.');
    else msg = TL('Сейчас я не могу ответить. Попробуй позже.', 'I cannot answer right now. Try again later.');
    b.textContent = msg; finish();
  });
}
// ---- голос ----
function setTalking(v) { H.talking = v; helperRefresh(); }
function wireTts() { try { cap.tts.onState(function (st) { setTalking(!!st && st.state === 'speaking'); }); } catch (e) {} }
function say(text) {
  if (!H.sound || !H.open) return;
  text = String(text).slice(0, 1900);
  if (cap.tts) { try { Promise.resolve(cap.tts.speak(text)).catch(function (err) { if (err && err.code === 'not_granted') { cap.tts = null; helperRefresh(); } setTalking(false); }); } catch (e) { setTalking(false); } return; }
  if ('speechSynthesis' in window) { try { var u = new SpeechSynthesisUtterance(text); u.lang = 'ru-RU'; u.rate = 0.95; u.onstart = function () { setTalking(true); }; u.onend = u.onerror = function () { setTalking(false); }; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }
}
function stopTalk() { try { if (cap.tts) cap.tts.stop(); } catch (e) {} try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) {} if (H.talking) setTalking(false); }
function stopAll() { if (H.ctrl) { try { H.ctrl.abort(); } catch (e) {} } stopTalk(); if (H.listening && cap.dictation) { try { cap.dictation.stop(); } catch (e) {} } }
function wireDict() {
  var d = cap.dictation;
  try {
    d.onPartial(function (p) { if (H.el.hq) H.el.hq.value = (H.base + ((p && p.text) || '')).slice(0, Q_MAX); });
    d.onFinal(function (p) { H.base = (H.base + ((p && p.text) || '') + ' ').slice(0, Q_MAX); if (H.el.hq) H.el.hq.value = H.base; });
    d.onState(function (st) { H.listening = !!st && st.state === 'listening'; helperRefresh(); });
  } catch (e) {}
}
function micClick() {
  var d = cap.dictation; if (!d) return;
  if (H.listening) { try { d.stop(); } catch (e) {} return; }
  stopTalk(); H.base = H.el.hq.value ? H.el.hq.value + ' ' : '';
  try { Promise.resolve(d.start()).catch(function (err) { if (err && err.code === 'not_granted') { cap.dictation = null; } H.listening = false; helperRefresh(); }); } catch (e) {}
}


setHooks();
buildHelper();
X.render();
init();
})();
