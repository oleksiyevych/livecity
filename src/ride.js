// Дорога: чим людина дістається туди, куди їй треба. Кожен спосіб коштує часу, сил і грошей, і вона бере той, що їй зараз дешевший.
// Власне авто завжди десь є: або стоїть на своєму місці, або їде з господарем за кермом.
import * as K from './kit.js';
import * as N from './nav.js';
import * as TR from './traffic.js';
import * as CT from './city.js';
import * as L from './life.js';
import {FAR as N_FAR} from './land.js';
import {slotLen} from './home.js';
import {PL} from './places.js';
const {S, hooks, note, say, one, workOf, onShift, FEM} = L, {clamp} = K, Q = Math.PI / 2, dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y), byId = id => S.folk.find(p => p.id === id);
export const hook = {income: null, door: null};

/* ================= Де стають авто ================= */
/* l, u: смуга й місце на ній, звідки заїжджають; foot: де людина сідає й виходить; enter і leave: маневри (див. manoeuvre у traffic.js) */
const Y62 = TR.YL.find(l => l.c === 62.3), Y9 = TR.YL.find(l => l.c === 9.5), Y105 = TR.YL.find(l => l.c === 105.5), {bend, straight} = TR;
const kerb = (id, l, y, at) => { const d = l.d, x = l.c - d * 2.6, u = y + d * 4, k = 1.5; return {id, x, y, a: d * Q, l, u, out: u, at, foot: {x: d > 0 ? x - 1.7 : x + 1.6, y, lv: 0}, enter: () => [bend([l.c, u], -d * Q, [x, y], -d * Q, {k, back: 1, v: 1.5})], leave: () => [bend([x, y], d * Q, [l.c, u], d * Q, {k, v: 2.6, wait: () => TR.clear(l, u, 11, 3)})]}; };
/* Стоянка біля «Кошика»: по проїзду їде хтось один, решта чекає на вулиці */
let lane = null; const mouth = () => TR.clear(Y105, 86.2, 13, 1) && TR.green('y', 2, 2, 4.2);
const bay = (id, x) => { const y = 77.2, far = x > 97; return {id, x, y, a: Q, l: Y105, u: 74.2, out: 86.2, lot: 1, at: 'на стоянці біля «Кошика»', foot: {x: x + .4, y: 80.6, lv: 0},
  enter: () => [...(x > 100 ? [bend([105.5, 74.2], Q, [x, 84.6], Q)] : far ? [bend([105.5, 74.2], Q, [102.3, 81.6], Q * 1.5), bend([102.3, 81.6], Q * 1.5, [x, 84.7], Q * 1.1)] : [bend([105.5, 74.2], Q, [100.6, 81.8], Math.PI), straight([100.6, 81.8], [x + 5.4, 81.8]), bend([x + 5.4, 81.8], Math.PI, [x, 84.6], Q)]), straight([x, 84.6], [x, y], {back: 1, v: 1.6})],
  leave: () => far ? [straight([x, y], [x, y + 3.2]), bend([x, y + 3.2], Q, [105.5, 86.2], Q, {wait: mouth})] : [straight([x, y], [x, y + 2.4]), bend([x, y + 2.4], Q, [x + 4.6, 83], 0), straight([x + 4.6, 83], [100.8, 83]), bend([100.8, 83], 0, [105.5, 86.6], Q, {wait: mouth})]}; };
export const SLOTS = [...[63.2, 68.7, 74.2, 79.7].map((y, i) => kerb('w' + i, Y9, y, 'біля Південного дому')), ...[26.8, 32.3, 37.8].map((y, i) => kerb('n' + i, Y62, y, 'біля «Студії»')), ...[67.7, 73.2, 78.7, 84.2].map((y, i) => kerb('m' + i, Y62, y, 'на вулиці біля «Зерна»')), ...[0, 1, 2, 3, 4, 5].map(i => bay('p' + i, 86.2 + i * 3))];
const slotOf = id => SLOTS.find(s => s.id === id);

/* ================= Чиє авто ================= */
/* k: кузов, c: колір, h: де стоїть зазвичай. Їздить лише той, кому далеко: решті машина більше для душі */
const OWN = {roman: ['hatch', '#c9473a', 'p2'], vira: ['hatch', '#4f8f8a', 'w1'], ostap: ['sedan', '#7a3f36', 'w2'], s7: ['hatch', '#d8a640', 'w0'], andrii: ['sedan', '#4b5257', 'w3'], ivan: ['suv', '#e8e4d8', 'p0'], nazar: ['hatch', '#d9674a', 'm1'], danylo: ['suv', '#8fa9ac', 'm0'], petro: ['sedan', '#33586b', 'm3'], marta: ['hatch', '#2f3b45', 'p4']};
/* Стан, зберігається як ride. cars[id]: s місце, де стоїть (null, коли в дорозі), to куди їде, at остання поїздка, why навіщо, n скільки їздить, gas ненаплачене пальне */
export const V = {v: 0, h: 0, cars: {}, came: {}}; const run = {}; // run[id]: сама машина в місті

const lamp = (o, on) => { o.dark = on ? 0 : 1; for (const m of o.g.userData.on || []) m.visible = !!on; for (const m of o.g.userData.off || []) m.visible = !on; };
/* Авто, що стоїть, це нерухоме місто: малюється рідко й кидає справжню тінь. Поїхало, і воно в шарі рухомого */
function still(o, on) { o.still = on ? 1 : 0; o.setT = on ? .8 : 0; o.g.traverse(m => { if (!m.isMesh) return; m.castShadow = !!on; m.layers.enable(1); on ? m.layers.enable(0) : m.layers.disable(0); }); K.redraw(); }
const settled = o => { o.setT = 0; o.g.traverse(m => m.isMesh && m.layers.disable(1)); };
const wall = (s, on) => { N.add([0, s.x - 1.05, s.y - 2.3, s.x + 1.05, s.y + 2.3], on ? 1 : 0); };
const taken = (s, me) => Object.keys(V.cars).some(id => id !== me && (V.cars[id].s === s.id || V.cars[id].to === s.id));
function put(id, s) { const q = V.cars[id], o = run[id]; if (q.s && q.s !== s.id) wall(slotOf(q.s), 0); q.s = s.id; q.to = null; Object.assign(o, {x: s.x, y: s.y, a: s.a, v: 0, man: null, gl: null, goal: null, free: 1, seg: null, slot_: null, parks: 0, off: 0}); lamp(o, 0); still(o, 1); wall(s, 1); }
/* Вільне місце: найближче, а чуже звичне лише тоді, як іншого поряд немає */
const spare = (at, me, want) => { const v = s => s.id === want ? -1e3 : dist(s.foot, at) + (Object.keys(V.cars).some(id => id !== me && V.cars[id].h === s.id) ? 16 : 0); return SLOTS.filter(s => !taken(s, me)).sort((a, b) => v(a) - v(b))[0]; };

/* ================= Скільки коштує дорога ================= */
/* Де людина вийде надвір і де зайде з вулиці */
const outside = o => { if (!o.lv) return o; const l = N.links.filter(l => l.a.lv === o.lv && !l.b.lv).sort((a, b) => dist(a.a, o) - dist(b.a, o))[0]; return l ? l.b : o; };
const pace = p => p.sp * (1 - S.road * .3), night = () => S.t > 22 || S.t < 5.5;
/* Наскільки важко йти саме зараз: торби, негода, ніч, утома, вік */
const toil = p => 1.05 + (p.cart?.length || 0) * .12 + S.wet * .4 + S.fall * .3 + clamp(((S.temp ?? 0) * -1 - 2) / 30, 0, .3) + (night() ? .5 : 0) + (p.cane ? .8 : 0) + clamp((45 - p.need.rest) / 60, 0, .5);
/* На скільки годин спізнюється: зміна вже йде, а на роботі ще не був. V.came пам'ятає, коли людину востаннє бачили на робочому місці */
export const late = p => { const w = workOf(p); if (!w?.h || !onShift(p)) return 0; const q = (S.t - w.h[0] + 24) % 24; return q < 2.5 && V.h - (V.came[p.id] ?? -99) > q ? q : 0; };
const hurry = p => p.act === 'work' && late(p) > (S.real ? .07 : .6);
const foot = (p, d) => d * .92 / pace(p) * toil(p) * (hurry(p) ? 1.8 : 1);
const HOMEY = /^(sleep|eat|cook|tv|home)$/, IDLE = /^(stroll|jog|photo|shovel|feed|chase|follow|lead|meet|look|call|leave|visit|party)$/;
const homeward = (p, s) => (HOMEY.test(p.act || '') || p.act === 'market' && p.bought && p.cart?.length) && !!p.homes && s.lv === K.homes[p.home]?.lv && dist(s, K.homes[p.home]) < 22;
const purpose = (p, s) => p.act === 'work' ? 'на роботу' : homeward(p, s) ? 'додому' : p.act === 'market' ? 'по продукти' : 'у справах';
const drivable = () => S.road <= .62;

/* Своїм авто: дійти до нього, доїхати, поставити й дійти. Увечері авто забирають додому, а не лишають будь-де */
function byCar(p, a, b, s) { const q = V.cars[p.id], o = run[p.id]; if (!q?.s || !o || !drivable() || p.cash < 3 || p.need.rest < 9 || p.kid || p.pet && !p.pet.lost) return null; const from = slotOf(q.s), walk = dist(a, from.foot); if (walk > 62) return null; const home = homeward(p, s), to = spare(b, p.id, home && dist(slotOf(q.h).foot, b) < 40 ? q.h : null); if (!to || to === from) return null; const end = dist(to.foot, b), road = TR.far(from.l, from.out, to.l, to.u); if (!isFinite(road)) return null;
  const cost = foot(p, walk + end) + 9 + road / (4.4 * (1 - S.road * .45)) * .32 + (snowed(q) ? 10 : 0) - (home && dist(from.foot, b) > 45 ? 48 : p.act === 'work' ? 6 : 0); return {kind: 'car', cost, from, to, id: p.id, at: from.foot, st: 'walk'}; }

/* ---------- Таксі ---------- */
/* Де таксі може стати: смуга біля тротуару, місце на ній подалі від перехрестя, і точка, де чекає людина */
const EDGE = [['x', 11.5, 9], ['x', 14.5, 17.2], ['x', 47.4, 44.9], ['x', 55.6, 58.3], ['x', 91.5, 88.8], ['x', 94.5, 97.3], ['y', 9.5, 6.8], ['y', 12.5, 15.3], ['y', 59.5, 56.8], ['y', 105.5, 102.9], ['y', 108.5, 111.3]].map(([ax, c, e]) => [(ax === 'x' ? TR.XL : TR.YL).find(l => l.c === c), e]);
const apart = (l, u) => { u = clamp(u, -16, 114); for (const [a, b] of l.ax === 'x' ? N.RX : N.RY) if (u > a - 10 && u < b + 10) u = u < (a + b) / 2 ? a - 10 : b + 10; return u; };
const kerbs = at => EDGE.map(([l, e]) => { const u = apart(l, l.ax === 'x' ? at.x : at.y), side = l.c === 9.5 && u > 59 && u < 86 ? 4.9 : e; return {l, u, foot: l.ax === 'x' ? {x: u, y: side, lv: 0} : {x: side, y: u, lv: 0}}; }).sort((a, b) => dist(a.foot, at) - dist(b.foot, at)).slice(0, 5);
const FLEET = 3, cabs = () => TR.cars.filter(c => c.kind === 'taxi' && !c.free);
/* Найближче вільне таксі: те, що вже їздить містом, або приїде з-за міста */
function cab(k) { let b = null; for (const c of cabs()) { if (c.job || c.freeze) continue; const s = TR.spot(c), d = TR.far(...s, k.l, k.u); if (isFinite(d) && (!b || d < b.d)) b = {c, d}; } if (cabs().filter(c => c.job).length >= FLEET) return null; const e = TR.entry(k.l, k.u); return e && (!b || e[2] < b.d) ? {e, d: e[2]} : b; }
/* Коли на нього взагалі дивляться: спізнюється, пізно або важкі торби. Просто так на таксі не їздять */
const cabWhy = (p, s) => hurry(p) ? 'спізнюється' : (p.cart?.length || 0) > 3 ? 'важкі торби' : night() && (p.act === 'work' || homeward(p, s)) ? 'пізно' : '';
function byCab(p, a, b, s) { const why = cabWhy(p, s); if (!why || p.kid || !drivable()) return null; const l = []; for (const k of kerbs(a)) for (const q of kerbs(b)) { const road = TR.far(k.l, k.u, q.l, q.u), w = dist(a, k.foot) + dist(q.foot, b); if (isFinite(road)) l.push({k, q, road, w, v: w + road * .25}); } const r = l.sort((x, y) => x.v - y.v)[0]; if (!r) return null; const c = cab(r.k); if (!c) return null;
  const fare = Math.round(4 + r.road * .035 + (night() ? 2 : 0)); if (fare > p.cash * (why === 'спізнюється' ? .4 : .25)) return null; const v = 4.6 * (1 - S.road * .45), rush = why === 'спізнюється' ? 1.8 : 1;
  return {kind: 'taxi', cost: foot(p, r.w) + (Math.max(0, c.d / v - dist(a, r.k.foot) / 1.4) * .5 + r.road / v * .3) * rush + fare * 330 / (p.cash + 30), pick: r.k, drop: r.q, fare, for: why, at: r.k.foot, st: 'walk', id: p.id}; }


/* ---------- Автобус ---------- */
/* Лінія проспектом, туди й назад. x: де стає автобус, d: у який бік їде */
const E55 = TR.XL.find(l => l.c === 55.6), W47 = TR.XL.find(l => l.c === 47.4);
export const STOPS = [['«Південний дім»', -1, 1], ['«Парк»', 39.9, 1], ['«Кошик»', 93, 1], ['«Пральня»', 87, -1], ['«Обрій»', 25, -1], ['«Рамен»', -4, -1]].map(([n, x, d], i) => ({i, n, x, d, l: d > 0 ? E55 : W47, foot: {x: x + d, y: d > 0 ? 58.4 : 45, lv: 0}, by: []}));
const line_ = d => STOPS.filter(s => s.d === d), RUN = 4.4, FARE = 1;
/* За скільки секунд автобус має бути на зупинці. Рахують за розкладом: що автобус загруз у снігу, людина на зупинці ще не знає */
const travel = s => (Math.abs(s.x - (s.d > 0 ? N_FAR[0] : N_FAR[1])) - 4) / RUN + line_(s.d).indexOf(s) * 8;
function eta(s, from = 0) { const c = TR.cars.find(c => c.kind === 'bus' && !c.free && c.dir === s.d && (s.x - c.x) * s.d > 6 && c.stop), t = travel(s), w = []; if (c) w.push(Math.abs(s.x - c.x) / RUN); if (S.real) { if (S.t < 5.6 || S.t > 23.5) return Infinity; const L_ = slotLen * 3600, q = L_ - (S.t * 3600) % L_; w.push(q - L_ + t, q + t, q + L_ + t); } else w.push(TR.busIn() + t, TR.busIn() + t + 100); return w.filter(v => v >= from).sort((a, b) => a - b)[0] ?? Infinity; }
function byBus(p, a, b, wait) { if (p.noBus > S.tick || p.cash < FARE && !p.kid) return null; let r = null; for (const d of [1, -1]) { const l = line_(d); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const w = dist(a, l[i].foot) + dist(l[j].foot, b), v = w + Math.abs(l[i].x - l[j].x) * .15; if (!r || v < r.v) r = {v, w, from: l[i], to: l[j]}; } } const w1 = dist(a, r.from.foot) * .92 / pace(p), due = eta(r.from, w1 + 2), hold = wait ?? due - w1; if (hold > (p.act === 'task' ? 50 : 300)) return null; /* із завданням довго не чекають */
  return {kind: 'bus', cost: foot(p, r.w) + (hold * .25 * (1 + S.wet + S.fall) + Math.abs(r.from.x - r.to.x) / RUN * .3 + 3) * (hurry(p) ? 1.8 : 1) + (p.kid ? 0 : FARE * 330 / (p.cash + 30)), from: r.from, to: r.to, at: r.from.foot, walk: w1, due: S.tick + due, st: 'walk', id: p.id}; }

/* Авто простояло під снігом: спершу відкопати */
const snowed = q => (q.snow || 0) > .2; // q.snow: скільки снігу нападало на авто, відколи воно стоїть

/* ================= Рушити ================= */
/* Викликає next() у life.js, коли людина йде робити наступну справу. true: дорогу вже вибрано */
hooks.go = (p, s) => { if (p.way && p.puppet) return true; /* уже їде: куди йти далі, вирішить, коли вийде */ p.way = null; if (!V.v || p.guest || p.extra || p.tot || p.babe || p.puppet || p.manual || p.control || p.pram || p.foot || p.sick || !p.act || IDLE.test(p.act) || p.act === 'work' && p.atJob || p.lv && p.lv === s.lv || S.folk.some(q => q.esc?.a === p)) return false;
  const a = outside(p), b = outside(s), d = dist(a, b); if (d < 38) return false; const l = [byCar(p, a, b, s), byCab(p, a, b, s), byBus(p, a, b)].filter(Boolean).sort((x, y) => x.cost - y.cost)[0]; if (!l || l.cost >= foot(p, d)) return false;
  const r = N.route(p, {...l.at, lv: 0}, p.seed); if (!r) return false; l.why = purpose(p, s); if (l.kind === 'taxi' && !call(p, l)) return false; p.way = l; p.path = [...r, {way: l, x: l.at.x, y: l.at.y, lv: 0}]; return true; };
/* Дійшов туди, звідки поїде */
hooks.board = (p, t) => { if (p.way !== t || !START[t.kind](p, t)) { p.way = null; if (p.goal) L.walkTo(p, p.goal); return; } p.moving = false; p.pose = 'stand'; p.puppet = ride; };
const ride = (p, dt) => { const t = p.way; p.moving = false; if (!t) return off(p); t.t = (t.t || 0) + dt; STEP[t.kind](p, t, dt); };
/* Приїхали: далі пішки до тієї самої справи */
function off(p, at) { p.way = null; if (p.puppet === ride) p.puppet = null; p.hidden = false; p.pose = ''; if (at) { p.x = at.x; p.y = at.y; } p.lv = 0; p.z = N.grids[0].z; if (N.solid(0, p.x, p.y)) { const c = N.nearest(0, p.x, p.y, 12), g = N.grids[0]; if (c >= 0) { p.x = g.x + (c % g.w + .5) * N.Q; p.y = g.y + ((c / g.w | 0) + .5) * N.Q; } } if (p.pet) Object.assign(p.pet, {x: p.x, y: p.y}); if (p.goal && !p.control) L.walkTo(p, p.goal); else { p.act = null; p.path = []; } const f = p.later; p.later = null; if (f && !p.control && !p.task) f(); /* про що просили дорогою */ }
/* Перебили дорогою (узяв керування гравець, сталася подія): поїздка закінчується одразу, авто стоїть там, куди їхало */
export function quit(p) { const t = p.way; if (!t) return; if (p.puppet !== ride) { p.way = null; return; } p.goal = null; END[t.kind]?.(p, t); }
hooks.quit = quit;

const START = {}, STEP = {}, END = {};
START.car = (p, t) => { const q = V.cars[p.id]; if (q.s !== t.from.id || !drivable()) return false; if (taken(t.to, p.id)) { const b = outside(p.goal || p), n = spare(b, p.id); if (!n || dist(n.foot, b) > 45 || n === t.from) return false; t.to = n; } q.to = t.to.id; t.st = snowed(q) ? 'dig' : 'in'; t.t = 0; return true; };
STEP.car = (p, t, dt) => { const q = V.cars[p.id], o = run[p.id];
  if (t.st === 'dig') { p.pose = 'sweep'; p.carry = 'broom'; p.face = [o.x - p.x, o.y - p.y]; if (t.t > (S.real ? 60 + S.snowed * 180 : 4)) { p.carry = p.cart?.length ? 'bag' : 0; t.st = 'in'; t.t = 0; p.cause = {t: S.tick, snow: 1, s: FEM(p, 'відкопував авто зі снігу|відкопувала авто зі снігу'), say: FEM(p, 'Пів ранку авто відкопував.|Пів ранку авто відкопувала.')}; } return; }
  if (t.st === 'in') { p.pose = 'stand'; p.face = [o.x - p.x, o.y - p.y]; if (t.t < .7) return; p.hidden = true; if (t.t < .8) { lamp(o, 1); K.redraw(); } if (t.t < 1.6 || t.from.lot && lane && lane !== p.id) return; if (t.from.lot) lane = p.id; wall(t.from, 0); still(o, 0); q.s = null; q.at = Date.now(); q.t = L.hhmm(); q.why = t.why; q.from = t.from.id; q.n = (q.n || 0) + 1; t.st = 'go'; p.x = o.x; p.y = o.y;
    TR.manoeuvre(o, t.from.leave(), () => { if (lane === p.id) lane = null; TR.joins(o, t.from.l, t.from.out); TR.drives(o, t.to.l, t.to.u, () => { t.st = 'park'; t.t = 0; }, {slot_: 1}); }, 1); return; }
  p.hidden = true; p.x = o.x; p.y = o.y; p.lv = 0; p.z = N.grids[0].z; p.walk = 0;
  if (t.st === 'park') { if (t.to.lot ? lane && lane !== p.id : !TR.clear(t.to.l, t.to.y, 4.4, 0, o) && t.t < 25) return; if (t.to.lot) lane = p.id; t.st = 'back'; o.gl = null; o.goal = null; TR.manoeuvre(o, t.to.enter(), () => { if (lane === p.id) lane = null; arrive(p, t); }); } };
END.car = (p, t) => { if (t.st === 'dig' || t.st === 'in') { V.cars[p.id].to = null; lamp(run[p.id], 0); K.redraw(); if (p.carry === 'broom') p.carry = p.cart?.length ? 'bag' : 0; return off(p); } if (lane === p.id) lane = null; if (V.cars[p.id].to) arrive(p, t); else off(p); };

/* Подзвонили, і таксі їде. Гроші віддають, коли доїхали */
function call(p, t) { const q = cab(t.pick); if (!q) return false; let c = q.c; if (!c) c = TR.spawn('taxi', q.e[0], q.e[1]); c.job = t; t.c = c; t.born = S.tick; TR.drives(c, t.pick.l, t.pick.u, () => { t.came = S.tick; }, {curb: .45}); c.onGone = () => { if (c.job === t) c.job = null; }; if (!p.gest) p.gest = {k: 'phone', left: 2.5, len: 2.5}; say(p, one({'спізнюється': ['Таксі! Я вже спізнююся.', 'Алло, таксі? Дуже терміново.'], 'важкі торби': ['З такими торбами лише на таксі.', 'Алло, таксі? У мене повні руки.'], 'пізно': ['Пізно вже. Викличу таксі.', 'Алло, таксі? Додому, будь ласка.'].slice(0, homeward(p, p.goal || p) ? 2 : 1)}[t.for]), 3); return true; }
function release(c) { if (!c || c.gone) return; c.job = null; Object.assign(c, {gl: null, goal: null, curb: 0, there: 0, onThere: null, onGone: null}); }
START.taxi = (p, t) => t.c && !t.c.gone && t.c.job === t && (t.st = 'wait', t.t = 0, true);
STEP.taxi = (p, t, dt) => { const c = t.c; if (c.gone || c.job !== t) { if (t.st === 'go') return off(p, t.drop.foot); say(p, 'Таксі не приїхало. Піду пішки.', 3); return off(p); }
  if (t.st === 'wait') { p.pose = 'phone'; p.face = t.pick.l.ax === 'x' ? [0, t.pick.l.c - p.y] : [t.pick.l.c - p.x, 0]; if (c.there) { t.st = 'in'; t.t = 0; p.pose = 'stand'; } else if (t.t > (S.real ? 240 : 150)) { release(c); say(p, one(['Таксі так і не дочекатися.', 'Застрягло десь. Дійду сам.'.replace('сам', FEM(p, 'сам|сама'))]), 3); off(p); } return; }
  if (t.st === 'in') { if (t.t < .8) return; p.hidden = true; if (t.t < 1.8) return; t.st = 'go'; TR.drives(c, t.drop.l, t.drop.u, () => { t.st = 'pay'; t.t = 0; }, {curb: .45}); return; }
  p.hidden = true; p.x = c.x; p.y = c.y; p.lv = 0; p.z = N.grids[0].z; if (t.st === 'pay' && t.t > 1.5) paid(p, t); };
function paid(p, t) { p.cash = Math.max(0, p.cash - t.fare); hook.income?.(t.fare * .05); V.taxi = (V.taxi || 0) + 1; note(p, `${FEM(p, 'Їхав|Їхала')} ${t.why} на таксі за ${t.fare} €: ${{'спізнюється': FEM(p, 'спізнювався|спізнювалася'), 'важкі торби': 'важкі торби', 'пізно': 'було пізно'}[t.for]}`); release(t.c); off(p, t.drop.foot); }
END.taxi = (p, t) => { if (t.st === 'go' || t.st === 'pay') return paid(p, t); release(t.c); off(p); };
/* Замовили й передумали: таксі не чекає вічно */
function cabStep() { for (const c of TR.cars) { const t = c.job; if (!t || t.kind !== 'taxi') continue; const p = byId(t.id); if (!p || p.dead || p.way !== t || p.puppet !== ride && p.path.at(-1)?.way !== t || t.st === 'walk' && t.came && S.tick - t.came > 90) { if (p?.way === t) p.way = null; release(c); } } }


/* На зупинці чекають, автобус приходить, сідають, платять, виходять там, де треба */
const place_ = (s, p) => { s.by = s.by.filter(id => { const q = byId(id); return q?.way?.kind === 'bus' && q.way.from === s && q.way.st === 'wait'; }); let i = 0; const used = s.by.map(id => byId(id).way.k); while (used.includes(i)) i++; s.by.push(p.id); return i; };
const at_ = (s, k) => ({x: s.x + s.d * (3.4 - (k % 6) * 1.1), y: s.foot.y + (s.d > 0 ? 1 : -1) * Math.floor(k / 6) * .8}), door = (c, s) => ({x: c.x + s.d * 3.2, y: s.l.c + s.d * 1.5});
const glide = (p, q, v) => { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d < v) { p.x = q.x; p.y = q.y; p.moving = false; return true; } p.x += dx / d * v; p.y += dy / d * v; p.walk += v; p.face = [dx, dy]; p.moving = true; p.pose = ''; return false; };
START.bus = (p, t) => { t.st = 'wait'; t.t = 0; t.k = place_(t.from, p); t.pose = Math.random() < .5 ? 'phone' : 'stand'; const c = TR.cars.find(c => c.kind === 'bus' && !c.free && c.told && c.at === t.from && Math.abs(c.x - t.from.x) < 3); if (c) Object.assign(t, {st: 'in', c, lag: .3}); /* автобус ще стоїть: устиг */ return true; };
STEP.bus = (p, t, dt) => { const s = t.from, c = t.c;
  if (t.st === 'wait') { if (glide(p, at_(s, t.k), 1.4 * dt)) { p.pose = t.pose; p.face = [-.2 * s.d, -s.d]; } const over = S.tick - t.due; if (over > 60 && !t.said) { t.said = 1; say(p, S.road > .15 ? one(['Замело. Автобус, мабуть, застряг.', 'Де ж той автобус? Ноги мерзнуть.']) : 'Щось автобуса довго немає.', 3.5); }
    if (over > (S.real ? 840 : 200) || S.real && (S.t > 23.7 || S.t < 5.5)) { p.noBus = S.tick + 900; say(p, FEM(p, one(['Не дочекаюся. Піду сам.|Не дочекаюся. Піду сама.', 'Досить чекати.'])), 3); if (S.road > .15) p.cause = {t: S.tick, snow: 1, s: 'автобус застряг у снігу', say: 'Вибачте! Автобус так і не приїхав.'}; retry(p); } return; }
  if (!c || c.gone) return off(p, t.to.foot);
  if (t.st === 'in') { if (t.t < t.lag) { p.moving = false; return; } if (glide(p, door(c, s), 1.9 * dt)) { p.hidden = true; t.st = 'go'; p.x = c.x; p.y = c.y; if (!p.kid) { p.cash = Math.max(0, p.cash - FARE); hook.income?.(FARE); } } return; }
  p.hidden = true; p.x = c.x; p.y = c.y; p.lv = 0; p.z = N.grids[0].z; if (t.st === 'out' && t.t > t.lag) { V.bus = (V.bus || 0) + 1; off(p, {x: door(c, t.to).x + (p.v - .5) * 2.4, y: t.to.foot.y}); } };
END.bus = (p, t) => { if (t.st === 'go' || t.st === 'out') { const q = t.c, c = q && N.nearest(0, q.x, q.y + (t.from.d > 0 ? 3 : -3), 9), g = N.grids[0]; off(p, c >= 0 ? {x: g.x + (c % g.w + .5) * N.Q, y: g.y + ((c / g.w | 0) + .5) * N.Q} : t.to.foot); } else off(p); };
/* Автобус став: c це він сам, місце впізнаємо за координатою */
export function busCame(c) { const s = STOPS.find(s => s.d === c.dir && Math.abs(s.x - c.x) < 3); if (!s) return; c.at = s; let i = 0, o = 0; for (const p of S.folk) { const t = p.way; if (t?.kind !== 'bus' || p.puppet !== ride) continue; if (t.st === 'go' && t.c === c && t.to === s) Object.assign(t, {st: 'out', t: 0, lag: .6 + o++ * .9}); } for (const p of S.folk) { const t = p.way; if (t?.kind !== 'bus' || p.puppet !== ride || t.st !== 'wait' || t.from !== s) continue; const late_ = S.tick - t.due; if (late_ > 90 && S.road > .15) p.cause = {t: S.tick, snow: 1, s: `автобус загруз у снігу й прийшов на ${Math.round(late_ / 60)} хв пізніше`, say: one(['Вибачте! Автобус застряг у снігу.', 'Замело все, автобус ледь доповз.'])}; Object.assign(t, {st: 'in', t: 0, c, lag: .8 + o * .8 + i++ * .9}); } }
/* Автобус чекає тих, хто саме сідає чи виходить */
export const busHold = c => S.folk.some(p => { const t = p.way; return t?.kind === 'bus' && (t.c === c && /^(in|out)$/.test(t.st) && p.puppet === ride || t.st === 'walk' && t.from === c.at && !p.lv && dist(p, t.from.foot) < 6 && p.path.at(-1)?.way === t); }); // і того, хто вже підбігає
/* Передумав чекати: рахує ще раз, уже без автобуса */
function retry(p) { p.way = null; p.puppet = null; p.pose = ''; p.moving = false; if (!p.goal) { p.act = null; return; } hooks.go(p, p.goal) || L.walkTo(p, p.goal); }

/* ================= Вийти вчасно ================= */
/* Перед зміною людина знає, скільки йти, і знає розклад автобуса. Виходить так, щоб устигнути за звичайної погоди; замело, і вона спізниться */
/* Скоро на роботу: далеко від дому вже не йдуть */
hooks.soon = (p, k) => { if (!S.real || p.guest || p.kid || !p.homes || HOMEY.test(k)) return 0; const w = workOf(p), left = w?.h ? (w.h[0] - S.t + 24) % 24 : 9; return left < 1.6 && left > 0 && !onShift(p) && onShift(p, w.h[0] + .01) ? -.9 : 0; };
hooks.plan = p => { const w = workOf(p); if (!V.v || !S.real || !w?.h || w.school || p.guest || p.kid || p.manual || p.me && p.deskMate || !p.homes) return false; const left = (w.h[0] - S.t + 24) % 24; if (left > .75 || !left || !onShift(p, w.h[0] + .01)) return false; const s = spotOfWork(p); if (!s) return false; const a = outside(p), b = outside(s), d = dist(a, b), car = d >= 38 && byCar(p, a, b, s), bus = d >= 38 && byBus({...p, act: 'work'}, a, b, 40), walk = d * .92 / p.sp;
  let need = walk, m = ''; const best = Math.min(foot(p, d), car?.cost ?? 1e9, bus?.cost ?? 1e9); if (car && best === car.cost) { need = 45 + TR.far(car.from.l, car.from.out, car.to.l, car.to.u) / 3.2 + dist(a, car.from.foot) + dist(car.to.foot, b); m = 'car'; } else if (bus && best === bus.cost) { const L_ = slotLen * 3600, ride_ = Math.abs(bus.from.x - bus.to.x) / RUN + 20 + dist(bus.to.foot, b) / 1.35, must = w.h[0] * 3600 - 60 - ride_, t0 = Math.floor((must - travel(bus.from)) / L_) * L_ + travel(bus.from); need = w.h[0] * 3600 - t0 + bus.walk + 40; m = 'bus'; }
  const go = left * 3600 - need - (m === 'bus' ? 0 : 240); if (go <= 0) return L.start(p, 'work'); if (go > 540) return false; const h = K.homes[p.home]; if (p.lv !== h.lv || dist(p, h) > 22) return go < 300 && L.start(p, 'work'); const till = S.tick + go;
  return L.start(p, 'home', {steps: [{s: {...p.homes.home[0], many: 1}, dur: .01, pose: 'work', doing: m === 'bus' ? 'збирається на автобус' : 'збирається на роботу', hold: () => S.tick < till}], why: `зміна з ${L.hhmm(w.h[0])}`, thought: ''}); };
const spotOfWork = p => { const w = workOf(p); return w.desk != null ? PL.desk[w.desk] : w.at?.length ? PL[w.at[0]]?.[w.i || 0] || PL[w.at[0]]?.[0] : null; };

function arrive(p, t) { const q = V.cars[p.id]; put(p.id, t.to); q.snow = 0; q.gas = (q.gas || 0) + TR.far(t.from.l, t.from.out, t.to.l, t.to.u) * .006 + .3; if (q.gas > 14 && p.cash > q.gas + 5) { const v = Math.round(q.gas); p.cash -= v; q.gas = 0; hook.income?.(v * .05); note(p, `${FEM(p, 'Заправив|Заправила')} авто, ${v} €`); } off(p, t.to.foot); }

/* ================= Плин часу ================= */
let t1 = 0; export function step(dt, me) { V.h += S.ch; if ((t1 -= dt) < 0) { t1 = 1; cabStep(); for (const id in V.cars) { const q = V.cars[id]; if (q.s) q.snow = clamp((q.snow || 0) + (S.fall * .5 - Math.max(0, S.temp ?? 0) * .05) * (V.h - (q.sh ?? V.h)), 0, 1); q.sh = V.h; } for (const p of S.folk) if (p.atJob) V.came[p.id] = V.h; } for (const id in run) { const o = run[id]; if (o.setT > 0 && (o.setT -= dt) <= 0) settled(o); } mine(dt, me); }
/* Авто Романа може взяти й сам господар. Покинуте будь-де саме повертається на вільне місце */
let idle = 0; function mine(dt, driving) { const q = V.cars.roman, o = run.roman; if (!q || !o || o.seg || o.man || byId('roman')?.way && !q.s) return; if (driving) { idle = 0; if (q.s) { wall(slotOf(q.s), 0); q.s = null; still(o, 0); lamp(o, 1); } o.lit = 1; return; } if (q.s) return; if (o.lit) { o.lit = 0; lamp(o, 0); } const s = SLOTS.filter(s => !taken(s, 'roman')).sort((a, b) => dist(a, o) - dist(b, o))[0]; if (s && dist(s, o) < 2.6) return put('roman', s); if ((idle += dt) > 25) put('roman', spare({x: 90, y: 77}, 'roman', q.h)); }

/* ================= Старт і збереження ================= */
export function init(sv, car, gap) { if (sv?.v) Object.assign(V, sv); for (const id in OWN) { const [k, c, h] = OWN[id], q = V.cars[id] ||= {n: 0}; Object.assign(q, {k, c, h}); q.sh = V.h; if (gap > 3 && gap < 1e8) q.snow = S.snowed > .6 ? .4 : 0; /* місто було закрите: ніч під снігом */ let o = id === 'roman' ? car : null; if (!o) { const g = CT.vehicle(k, c, {both: 1}); K.scene.add(TR.dyn(g)); o = {id: -1 - Object.keys(run).length, kind: k, g, L: g.userData.L, v: 0, x: 0, y: 0, a: 0, s: 0, off: 0, wait: 0, seg: null, free: 1}; TR.cars.push(o); } Object.assign(o, {own: 1, who: id, max: 5}); run[id] = o; } place(gap); wire(); for (const p of S.folk) if (onShift(p)) V.came[p.id] = V.h; /* хто вже на зміні, той прийшов учасно */ V.v = 1; }
/* Розставити авто туди, де вони мають бути о цій годині: господар на роботі, і машина десь біля роботи; решта на своїх місцях */
export function place(gap = 1e9) { const ids = Object.keys(run), was = Object.fromEntries(ids.map(id => [id, V.cars[id].to || V.cars[id].s])); for (const id of ids) { const q = V.cars[id]; if (q.s) wall(slotOf(q.s), 0); q.s = q.to = null; }
  for (const id of ids) { const p = byId(id), q = V.cars[id], keep = slotOf(was[id]); let s = null; if (gap < 1 && keep && !taken(keep, id)) s = keep; else if (p && p.act === 'work' && p.goal && p.homes) { const a = outside({...K.homes[p.home], x: K.homes[p.home].x + 4, y: K.homes[p.home].y + 7}), b = outside(p.goal); q.s = q.h; const t = !taken(slotOf(q.h), id) && dist(a, b) > 38 && byCar({...p, lv: 0, act: 'work'}, a, b, p.goal); q.s = null; if (t && t.cost < foot(p, dist(a, b))) s = t.to; } put(id, s && !taken(s, id) ? s : spare(slotOf(q.h), id, q.h)); settled(run[id]); } }
export const wire = () => { TR.plan.stops = {'1': line_(1).map(s => s.x), '-1': line_(-1).map(s => s.x)}; TR.hooks.hold = busHold; TR.hooks.near = (x, y) => S.folk.some(p => !p.lv && !p.hidden && !p.off && Math.abs(p.x - x) < 1.3 && Math.abs(p.y - y) < 1.3); /* хтось просто перед авто */ hooks.late = late; };
export const state = () => ({v: 1, h: V.h, cars: V.cars, came: V.came});

/* ================= Телефон повторює ноутбук ================= */
const r2 = v => Math.round(v * 100) / 100;
export const rows = () => [...TR.cars.filter(c => (c.job || c.kind === 'bus' && !c.free) && !c.gone).map(c => ['c' + c.id, r2(c.x), r2(c.y), r2(Math.atan2(Math.sin(c.a), Math.cos(c.a))), 0, c.kind]), ...Object.keys(run).map(id => { const o = run[id]; return [id, r2(o.x), r2(o.y), r2(Math.atan2(Math.sin(o.a), Math.cos(o.a))), (o.still ? 1 : 0) | (o.dark ? 2 : 0), V.cars[id].s || 0]; })];
const seen = {}; export function snap(l, gone = []) { for (const id of gone) if (seen[id]) { TR.adopt(seen[id]); delete seen[id]; }
  for (const [id, x, y, a, f, s] of l) { if (id[0] === 'c' && +id.slice(1)) { const c = seen[id] ||= Object.assign(TR.ghost(s), {x, y, a}); c.mir = {x0: c.x, y0: c.y, a0: c.a, x, y, a, t: 0}; continue; } const o = run[id]; if (!o) continue; if (!!o.still !== !!(f & 1)) still(o, f & 1); if ((V.cars[id].s || 0) !== s) { if (V.cars[id].s) wall(slotOf(V.cars[id].s), 0); if (s) wall(slotOf(s), 1); V.cars[id].s = s || null; } lamp(o, !(f & 2)); const jump = Math.hypot(o.x - x, o.y - y) > 9; o.mir = {x0: jump ? x : o.x, y0: jump ? y : o.y, a0: o.a, x, y, a, t: 0}; } }
export function mirror(dt) { for (const o of [...Object.values(run), ...Object.values(seen)]) { const q = o.mir; if (o.setT > 0 && (o.setT -= dt) <= 0) settled(o); if (!q || q.t > .6) continue; q.t += dt; const u = Math.min(1, q.t / .55), d = Math.atan2(Math.sin(q.a - q.a0), Math.cos(q.a - q.a0)); o.x = q.x0 + (q.x - q.x0) * u; o.y = q.y0 + (q.y - q.y0) * u; o.a = q.a0 + d * u; if (o.still && u === 1) K.redraw(); } }
export function take(o) { if (!o?.v) return; V.h = o.h || 0; V.came = o.came || {}; for (const id in o.cars) if (V.cars[id]) { const {s, ...q} = o.cars[id]; Object.assign(V.cars[id], q); } }
/* Ноутбук заснув: далі місто на телефоні живе саме, і хто був у дорозі, той уже приїхав */
export function free() { for (const id in seen) { TR.adopt(seen[id]); delete seen[id]; } lane = null; for (const p of S.folk) p.way = null; for (const id in run) { run[id].mir = null; const q = V.cars[id]; if (!q.s) put(id, slotOf(q.to) && !taken(slotOf(q.to), id) ? slotOf(q.to) : spare(slotOf(q.h), id, q.h)); q.to = null; } }

/* ================= Картка авто ================= */
export const tripText = p => { const t = p.way; if (!t || !(p.puppet === ride || p.path.at(-1)?.way === t)) return ''; if (t.kind === 'car') return t.st === 'walk' ? `іде до свого авто, їхатиме ${t.why}` : t.st === 'dig' ? 'відкопує авто зі снігу' : `їде ${t.why} своїм авто`; if (t.kind === 'taxi') return t.st === 'walk' ? `${FEM(p, 'викликав|викликала')} таксі: ${{'спізнюється': 'спізнюється', 'важкі торби': 'важкі торби', 'пізно': 'пізно йти пішки'}[t.for]}` : t.st === 'wait' ? 'чекає на таксі' : t.st === 'in' ? 'сідає в таксі' : `їде ${t.why} на таксі`; if (t.kind === 'bus') return t.st === 'walk' ? `іде на зупинку, поїде ${t.why}` : t.st === 'wait' ? 'чекає на автобус' : t.st === 'in' ? 'сідає в автобус' : `їде ${t.why} автобусом`; return ''; };
hooks.ride = tripText;
export function about(id) { const q = V.cars[id], p = byId(id); if (!q || !p) return []; const s = slotOf(q.s), t = p.way; return [['Чиє', `${p.n}, ${p.job}.`], ['Де', s ? `Стоїть ${s.at}.` : t ? `${p.n} ${tripText(p)}.` : 'У дорозі.', s && snowed(q) ? 'Замело, перед дорогою доведеться відкопати.' : ''], ['Остання поїздка', q.at ? `${new Date(q.at).toDateString() === new Date().toDateString() || !S.real ? 'Сьогодні' : new Date(q.at).toLocaleDateString('uk-UA', {day: 'numeric', month: 'long'})} о ${q.t}, ${q.why}.` : 'Давно нікуди не їздило.', q.n ? `Усього поїздок: ${q.n}.` : ''], ...(drivable() ? [] : [['Дорога', 'Замело. Поки не розчистять, ніхто не виїде.']])]; }
/* Хто чекає на зупинці й куди їде */
export function atStop(i) { const s = STOPS[i]; return S.folk.filter(p => !p.dead && !p.lv && Math.abs(p.x - s.foot.x) < 8 && Math.abs(p.y - s.foot.y) < 3 && L.doing(p) === 'чекає на автобус'); }
export const nextAt = i => eta(STOPS[i]);
export function aboutBus(c) { const l = S.folk.filter(p => p.hidden && !p.guest && Math.hypot(p.x - c.x, p.y - c.y) < 2.5), s = STOPS.find(s => s.x === c.stop && s.d === c.dir); return [['Їдуть', l.length ? l.map(p => p.way?.to ? `${p.n} (до зупинки ${p.way.to.n})` : p.n).join(', ') + '.' : 'З наших нікого.'], ...(s ? [['Далі', `Зупинка ${s.n}.`]] : c.dir ? [['Далі', 'За місто.']] : [])]; }
export {put, slotOf}; export const carOf = id => run[id], tow = () => put('roman', spare({x: 90, y: 77}, 'roman', V.cars.roman.h));
