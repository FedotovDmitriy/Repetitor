// Русский язык в полоску: общие помощники для файлов с уроками.
// Формат задания: в вариантах ответа ПЕРВЫЙ вариант всегда верный, приложение само перемешивает их при показе.
var RVP = { topics: [], byId: {}, dict: {} };

// Тема: {id, g (класс), n (название), en, b (коротко о теме), steps, items, cheat}
function T(t) { RVP.topics.push(t); RVP.byId[t.id] = t; }

// C: выбор одного ответа. o[0] — верный.
function C(q, o, x) { return { t: 'c', q: q, o: o, x: x || '' }; }
// L: вставь букву (тот же выбор, с готовой формулировкой).
function L(word, o, x) { return C('Вставь букву: ' + word, o, x); }
// K: «Как правильно?»
function K(o, x) { return C('Как правильно?', o, x); }
// W: напиши слово. a — список допустимых ответов.
function W(q, a, x) { return { t: 'w', q: q, a: [].concat(a), x: x || '' }; }
// O: собери предложение из слов. w — слова в верном порядке, alt — другие верные варианты.
function O(q, w, x, alt) { return { t: 'o', q: q, w: w, x: x || '', alt: alt || [] }; }
// S: разложи по группам. items: [[слово, номер группы], ...]
function S(q, cats, items, x) { return { t: 's', q: q, cats: cats, items: items, x: x || '' }; }
// M: отметь все верные. a — номера верных вариантов.
function M(q, o, a, x) { return { t: 'm', q: q, o: o, a: a, x: x || '' }; }
