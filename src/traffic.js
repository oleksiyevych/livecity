// Рух: машини їдуть смугами, тримають відстань, слухають світлофорів, пропускають пішоходів. Автобус зупиняється, пожежна їде з мигалкою.
import * as K from './kit.js';
import {THREE, scene, TAU, clamp} from './kit.js';
import * as CT from './city.js';
import * as WN from './winter.js';
import * as P from './people.js';
import {RX, RY, zebras} from './nav.js';
import {FAR} from './land.js';

const XL = [[14.5, 1, 0], [11.5, -1, 0], [52.9, 1, 1], [55.6, 1, 1], [50.1, -1, 1], [47.4, -1, 1], [94.5, 1, 2], [91.5, -1, 2]].map(([c, d, r]) => ({ax: 'x', c, d, r}));
const YL = [[9.5, 1, 0], [12.5, -1, 0], [59.5, 1, 1], [62.3, -1, 1], [105.5, 1, 2], [108.5, -1, 2]].map(([c, d, r]) => ({ax: 'y', c, d, r}));
const LANES = [...XL, ...YL], [E0, E1] = FAR, rnd = (a, b) => a + Math.random() * (b - a), one = a => a[Math.floor(Math.random() * a.length)];
export const cars = []; export let hold = {}; export const siren = {on: null};

/* ---------- Світлофори ---------- */
const G1 = 13, R1 = 3, CYC = (G1 + R1) * 2; let T = 0;
const phase = (i, j) => { const q = (T + i * 5 + j * 8) % CYC; return q < G1 ? ['x', q] : q < G1 + R1 ? ['', 0] : q < G1 * 2 + R1 ? ['y', q - G1 - R1] : ['', 0]; };
export const go = (ax, i, j) => { if (siren.on && siren.on.node && siren.on.node[0] === i && siren.on.node[1] === j) return siren.on.ax === ax; const [a, q] = phase(i, j); return a === ax && q < G1 - .6; };
export const walkOK = k => { const z = zebras[k - 1], [a, q] = phase(z.i, z.j); if (siren.on && z.j === 1 && z.ax === 'y') return false; return a === z.ax && q < G1 - z.len / 1.4; }; // 'x' на зебрі: люди йдуть уздовж x
let lampsM; function signals() {
  if (!lampsM) { const g = new THREE.BoxGeometry(.26, .26, .26); lampsM = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), CT.signals.length * 6); lampsM.frustumCulled = false; lampsM.layers.set(1); const o = new THREE.Object3D(); CT.signals.forEach(([x, y], n) => { for (let f = 0; f < 2; f++) for (let i = 0; i < 3; i++) { o.position.set(x + (f ? .2 : 0), 3.45 - i * .35, y + (f ? 0 : .2)); o.scale.set(f ? .3 : 1, 1, f ? 1 : .3); o.updateMatrix(); lampsM.setMatrixAt(n * 6 + f * 3 + i, o.matrix); } }); scene.add(lampsM); }
  const c = new THREE.Color(), pw = K.env.power; CT.signals.forEach(([x, y], n) => { const i = RX.reduce((b, [a, e], k) => Math.abs((a + e) / 2 - x) < Math.abs((RX[b][0] + RX[b][1]) / 2 - x) ? k : b, 0), j = RY.reduce((b, [a, e], k) => Math.abs((a + e) / 2 - y) < Math.abs((RY[b][0] + RY[b][1]) / 2 - y) ? k : b, 0), [a, q] = phase(i, j); for (let f = 0; f < 2; f++) { const g = a === (f ? 'x' : 'y'), am = g && q > G1 - 1.6; [!g, am, g && !am].forEach((on, k) => lampsM.setColorAt(n * 6 + f * 3 + k, c.set(on && pw > .5 ? ['#ff5240', '#ffc23e', '#5fe07a'][k] : ['#4a2622', '#4a3c20', '#22402c'][k]))); } }); lampsM.instanceColor.needsUpdate = true;
}

/* ---------- Відрізки шляху ---------- */
const angOf = l => l.ax === 'x' ? (l.d > 0 ? 0 : Math.PI) : l.d > 0 ? Math.PI / 2 : -Math.PI / 2;
const line = (l, a, b, node) => { const len = Math.abs(b - a), ang = angOf(l); return {len, lane: l, node, at: s => l.ax === 'x' ? [a + l.d * s, l.c, ang] : [l.c, a + l.d * s, ang]}; };
const curve = (p0, a0, p1, a1, to, k = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * .5) => { const c0 = [p0[0] + Math.cos(a0) * k, p0[1] + Math.sin(a0) * k], c1 = [p1[0] - Math.cos(a1) * k, p1[1] - Math.sin(a1) * k], pt = q => { const u = 1 - q; return [0, 1].map(i => u * u * u * p0[i] + 3 * u * u * q * c0[i] + 3 * u * q * q * c1[i] + q * q * q * p1[i]); }, tab = [0]; let o = p0; for (let i = 1; i <= 16; i++) { const n = pt(i / 16); tab.push(tab[i - 1] + Math.hypot(n[0] - o[0], n[1] - o[1])); o = n; } const len = tab[16]; return {len, turn: 1, to, at: s => { let i = 1; while (i < 16 && tab[i] < s) i++; const q = clamp((i - 1 + (s - tab[i - 1]) / (tab[i] - tab[i - 1] || 1)) / 16, 0, 1), a = pt(q), b = pt(Math.min(1, q + .02)), z = pt(Math.max(0, q - .02)); return [a[0], a[1], Math.atan2(b[1] - z[1], b[0] - z[0])]; }}; };
const crossOf = l => l.ax === 'x' ? RX : RY; // дороги, які перетинає смуга
function ahead(l, u) { const c = crossOf(l); if (l.d > 0) { for (let i = 0; i < c.length; i++) if (c[i][0] > u + .1) return i; } else for (let i = c.length - 1; i >= 0; i--) if (c[i][1] < u - .1) return i; return -1; }
function runTo(l, u) { const i = ahead(l, u), c = crossOf(l); if (i < 0) return {...line(l, u, l.d > 0 ? E1 : E0), last: 1}; return line(l, u, l.d > 0 ? c[i][0] : c[i][1], l.ax === 'x' ? [i, l.r] : [l.r, i]); }
/* Куди їхати, коли авто має мету gl (смуга) і goal (місце на ній): у кожного перехрестя найкоротший з дозволених поворотів. З внутрішньої смуги проспекту праворуч не можна, із зовнішньої ліворуч */
const INNER = [52.9, 50.1], OUTER = [55.6, 47.4], turnTo = (l, n, dir) => { if ((dir === 'R' ? INNER : OUTER).includes(l.c)) return null; const want = (l.ax === 'x' ? l.d : -l.d) * (dir === 'R' ? 1 : -1), c = (l.ax === 'x' ? YL : XL).filter(q => q.r === n && q.d === want); return (c.length > 1 ? c.find(q => (dir === 'R') === OUTER.includes(q.c)) : c[0]) || null; };
const past = (l, r) => l.d > 0 ? r[1] : r[0], DIRS = [['S', 4], ['R', 4], ['L', 9]], TAB = new Map();
const legTo = (l, u, g, gu) => { const i = ahead(l, u), e = i < 0 ? l.d > 0 ? E1 : E0 : l.d > 0 ? crossOf(l)[i][0] : crossOf(l)[i][1]; return l === g && (gu - u) * l.d >= 0 && (e - gu) * l.d >= 0 ? [Math.abs(gu - u), -2] : [Math.abs(e - u), i]; };
const after_ = (l, n, dir) => { if (dir === 'S') return [l, past(l, crossOf(l)[n])]; const t = turnTo(l, n, dir); return t && [t, past(t, crossOf(t)[l.r])]; };
function table(g, gu) { const key = LANES.indexOf(g) + ':' + gu.toFixed(1); let J = TAB.get(key); if (J) return J; J = new Map(LANES.map(l => [l, [Infinity, Infinity, Infinity]])); for (let ch = true, k = 0; ch && k < 60; k++) { ch = false; for (const l of LANES) for (let n = 0; n < 3; n++) for (const [dir, c] of DIRS) { const q = after_(l, n, dir); if (!q) continue; const [d, i] = legTo(...q, g, gu), v = c + d + (i === -2 ? 0 : i < 0 ? Infinity : J.get(q[0])[i]); if (v < J.get(l)[n] - .01) { J.get(l)[n] = v; ch = true; } } } if (TAB.size > 300) TAB.clear(); TAB.set(key, J); return J; }
export const far = (l, u, g, gu) => { const [d, i] = legTo(l, u, g, gu); return d + (i === -2 ? 0 : i < 0 ? Infinity : table(g, gu).get(l)[i]); };
const best = (l, n, g, gu) => { let b = null, bv = Infinity; for (const [dir, c] of DIRS) { const q = after_(l, n, dir); if (!q) continue; const v = c + far(...q, g, gu); if (v < bv) { bv = v; b = dir; } } return b; };
function nextSeg(car) { // що далі за перехрестям
  const s = car.seg; if (s.turn) return runTo(s.to, s.to.ax === 'x' ? s.at(s.len)[0] : s.at(s.len)[1]); const l = s.lane, [i, j] = s.node, n = l.ax === 'x' ? i : j, road = crossOf(l)[n], L2 = (l.ax === 'x' ? YL : XL).filter(q => q.r === n), out = l.d > 0 ? road[1] : road[0], x0 = l.ax === 'x' ? [l.d > 0 ? road[0] : road[1], l.c] : [l.c, l.d > 0 ? road[0] : road[1]];
  const right = l.ax === 'x' ? l.d : -l.d, inner = [52.9, 50.1].includes(l.c), outer = [55.6, 47.4].includes(l.c), r = car.straight ? .5 : Math.random(); let dir = car.gl ? best(l, n, car.gl, car.goal) || 'S' : r < .24 && !inner ? 'R' : r > .84 && !outer ? 'L' : 'S';
  if (dir !== 'S') { const want = dir === 'R' ? right : -right, c = L2.filter(q => q.d === want), t = c.length > 1 ? c.find(q => (dir === 'R') === [55.6, 47.4].includes(q.c)) : c[0]; if (t) { const cr = crossOf(t)[l.r], e = t.d > 0 ? cr[1] : cr[0], p1 = t.ax === 'x' ? [e, t.c] : [t.c, e]; return {...curve(x0, angOf(l), p1, angOf(t), t), left: dir === 'L', from: l, node: s.node}; } }
  const a = l.d > 0 ? road[0] : road[1]; return {...line(l, a, out), box: 1, node0: s.node, cont: l, from: l}; }
const follow = s => s.box ? runTo(s.lane, s.lane.d > 0 ? crossOf(s.lane)[s.lane.ax === 'x' ? s.node0[0] : s.node0[1]][1] + .2 : crossOf(s.lane)[s.lane.ax === 'x' ? s.node0[0] : s.node0[1]][0] - .2) : null;

/* ---------- Машини ---------- */
const PAINT = ['#a4493a', '#e8e4d8', '#33586b', '#4b5257', '#c9ccc8', '#5f7a55', '#c29b4a', '#2f3b45', '#8fa9ac', '#d9674a']; let ids = 0; const pool = {};
export function dyn(g) { g.traverse(o => { if (o.isMesh) o.layers.set(1); o.castShadow = false; }); return g; }
function body(kind) { const free = (pool[kind] || []).pop(); if (free) { free.visible = true; return free; } const g = kind === 'bus' ? CT.bus('#3f7f86') : kind === 'fire' ? WN.engine(CT.wheel) : kind === 'plow' ? plowBody() : kind === 'truck' ? truckBody('#e8e4d8', '#2f7a5c') : kind === 'waste' ? wasteBody() : kind === 'cargo' ? truckBody('#c29b4a', '#7a4636') : kind === 'taxi' ? CT.vehicle('sedan', '#e2b33a', {taxi: 1}) : kind === 'police' ? CT.vehicle('sedan', '#eef0ee', {police: 1}) : kind === 'van' ? CT.vehicle('van', one(['#d8a640', '#efece2', '#8fa9ac']), {stripe: one(['#7a4636', '#2f7a5c', '#33586b'])}) : CT.vehicle(kind, one(PAINT)); g.userData.kind = kind; scene.add(dyn(g)); return g; }
function truckBody(c, s) { const g = CT.vehicle('van', c, {stripe: s}); g.add(K.solo(() => { K.box(-4.6, -1.28, .5, 5.2, 2.56, 2.5, '#f1ede2', .06); K.box(-4.62, -1.3, 1, 5.24, 2.6, .34, s, 0); K.box(-4.66, -1.15, .62, .08, 2.3, 2.2, '#cfcabd', 0); K.box(-4.7, -.04, .62, .08, .08, 2.2, '#8d9296', 0); })); g.userData.L = 4.2; return g; }
function wasteBody() { const g = CT.vehicle('van', '#4f7a55', {stripe: '#e0a63c'}); g.add(K.solo(() => { K.box(-4.4, -1.26, .55, 4.8, 2.52, 2.25, '#5f8a64', .12); K.box(-4.95, -1.15, .5, .7, 2.3, 1.75, '#3c5f45', .08); K.box(-4.98, -.9, .7, .1, 1.8, .7, '#22302a', 0); K.box(-4.4, -1.28, 1.4, 4.8, 2.56, .16, '#e0a63c', 0); })); const m = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), new THREE.MeshBasicMaterial({color: '#ffb02e'})); m.position.set(-3.6, 2.95, 0); g.add(m); g.userData.blink = m; g.userData.L = 4.4; return g; }
function plowBody() { const g = CT.vehicle('van', '#e0843a', {stripe: '#f3edd8'}); g.add(K.solo(() => { K.box(3, -1.5, .12, .16, 3, .95, '#d8b13f', 0); K.box(2.6, -.5, .4, .45, 1, .2, '#2c3134', 0); K.box(.2, -.4, 2.5, .4, .8, .1, '#2c3134', 0); })); const m = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshBasicMaterial({color: '#ffb02e'})); m.position.set(.4, 2.72, 0); g.add(m); g.userData.amber = m; return g; }
export function spawn(kind, lane, u, o = {}) { const g = body(kind), c = {id: ++ids, kind, g, L: g.userData.L, v: 0, s: 0, max: kind === 'bus' ? 4.4 : kind === 'fire' ? 8.4 : rnd(4.4, 6), seg: runTo(lane, u), next: null, off: 0, wait: 0, x: 0, y: 0, a: 0, ...o}; c.v = c.max * .8; place(c, 0); cars.push(c); return c; }
export function drop(c) { const i = cars.indexOf(c); if (i < 0) return; cars.splice(i, 1); c.gone = true; if (c.own) return c.g.removeFromParent(); c.g.visible = false; (pool[c.kind] ||= []).push(c.g); }
const place = (c, dt) => { const [x, y, a] = c.seg.at(c.s); c.off += ((c.offTo || 0) - c.off) * Math.min(1, dt * 2.5); c.x = x - Math.sin(a) * c.off; c.y = y + Math.cos(a) * c.off; c.a = a; };
const peek = (c, d) => { let s = c.s + d, q = c.seg; if (s <= q.len) return q.at(s); s -= q.len; c.next ||= pickNext(c); if (!c.next) return null; if (s <= c.next.len) return c.next.at(s); return null; };
const pickNext = c => c.seg.last ? null : c.seg.box ? follow(c.seg) : nextSeg(c);
const near2 = (ax, ay, bx, by, r) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy < r * r; };
export const count = {want: 18};
const busy = (l, u, r = 9) => cars.some(c => near2(c.x, c.y, l.ax === 'x' ? u : l.c, l.ax === 'x' ? l.c : u, r));
/* plan.bus: чи час за розкладом, slow: наскільки замело дорогу */
export const plan = {bus: null, done: null, slow: 0, stops: {'1': [39.9], '-1': []}}; /* stops: де стає автобус у кожен бік */ let busQ = [];
export const busIn = () => busAt; // лише для швидкої доби: за скільки секунд виїде наступний
let spawnAt = 0, busAt = 12, plowQ = null;
export function seed(n) { for (let i = 0; i < n * 4 && cars.length < n; i++) { const l = one(LANES), u = rnd(E0 + 4, E1 - 4), c = crossOf(l); if (c.some(([a, b]) => u > a - 5 && u < b + 5) || busy(l, u, 8)) continue; spawn(one(KINDS), l, u); } }
const KINDS = ['sedan', 'sedan', 'hatch', 'hatch', 'suv', 'suv', 'van', 'taxi', 'sedan', 'police'];
export const hooks = {bus: null, hold: null, honk: null, near: null};
/* ---------- Маневри поза смугою: виїхати зі стоянки, заїхати, стати заднім ходом ---------- */
/* Крок маневру: at(s) дає місце й напрям руху, back: задом, wait: чекати, доки можна */
export const bend = (p0, a0, p1, a1, o) => ({...curve(p0, a0, p1, a1, null, o?.k), ...o}), straight = (p0, p1, o) => { const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); return {len, at: s => [p0[0] + Math.cos(a) * s, p0[1] + Math.sin(a) * s, a], ...o}; };
/* Чи вільна смуга l біля u: ніхто не їде ззаду й ніхто не стоїть попереду */
export const clear = (l, u, back, front, me) => !cars.some(o => { if (o === me || o.still || o.air) return false; const [a, b] = l.ax === 'x' ? [o.x, o.y] : [o.y, o.x]; if (Math.abs(b - l.c) > 2.3) return false; const s = (a - u) * l.d; return s > -(o.free || o.v > .4 ? back + o.L + (o.free ? 0 : o.v * 1.5) : Math.min(back, 4.5) + o.L) && s < front + o.L; }); // хто стоїть віддалік, той пропустить
export const green = (ax, i, j, sec) => { const [a, q] = phase(i, j); return a === ax && q < G1 - .6 - sec && !siren.on; };
/* Де авто зараз на своїй смузі: [смуга, місце]; у повороті це вже наступна смуга */
export const spot = c => { const s = c.seg; if (!s) return null; const l = s.turn ? s.to : s.lane; return [l, s.turn ? s.at(s.len)[l.ax === 'x' ? 0 : 1] : l.ax === 'x' ? c.x : c.y]; };
/* З якого краю міста найближче дістатися до місця gu на смузі g */
export const entry = (g, gu) => LANES.map(l => [l, l.d > 0 ? E0 : E1]).map(([l, u]) => [l, u, far(l, u, g, gu)]).filter(q => isFinite(q[2]) && !busy(q[0], q[1], 12)).sort((a, b) => a[2] - b[2])[0] || null;
/* Авто з ноутбука на телефоні: їде за підказками. Скінчилися підказки, і воно вливається у звичайний рух */
export const ghost = kind => { const g = body(kind), c = {id: ++ids, kind, g, L: g.userData.L, v: 0, s: 0, max: 5, seg: null, off: 0, wait: 0, x: 0, y: 0, a: 0, free: 1}; cars.push(c); return c; };
export function adopt(c) { const l = LANES.find(l => Math.abs((l.ax === 'x' ? c.y : c.x) - l.c) < 1.7 && Math.cos(c.a - angOf(l)) > .9), u = l && (l.ax === 'x' ? c.x : c.y); c.mir = null; if (!l || crossOf(l).some(([a, b]) => u > a && u < b)) return drop(c); joins(c, l, u); c.v = 3; }
export function joins(c, l, u) { Object.assign(c, {man: null, free: 0, seg: runTo(l, u), s: 0, next: null, off: 0, offTo: 0, wait: 0, there: 0}); }
export function drives(c, l, u, onThere, o = {}) { Object.assign(c, {gl: l, goal: u, there: 0, onThere, ...o}); if (c.seg && !c.seg.turn) c.next = null; }
export const manoeuvre = (c, legs, done, ends) => Object.assign(c, {man: legs, s: 0, free: 1, parks: 0, wait: 0, onMan: done, ends});
function manStep(c, dt) { const q = c.man[0]; if (q.wait) { if (!q.wait()) { c.v = 0; return; } q.wait = null; } const n = c.man[1], stop = !n || n.wait || !n.back !== !q.back, left = q.len - c.s; let lim = Math.min(q.v || 2.6, c.ends && !n ? 9 : stop ? .3 + left * 1.3 : 9);
  const p = q.at(Math.min(q.len, c.s + .01)), a = p[2], fx = p[0] + Math.cos(a) * (c.L + .9), fy = p[1] + Math.sin(a) * (c.L + .9); if (hooks.near?.(fx, fy, c) && (c.wait += dt) < 9) lim = 0; else if (lim && c.wait > 0 && c.v > .5) c.wait = 0;
  c.v += clamp(lim - c.v, -9 * dt, 2.2 * dt); c.s += c.v * dt; const [x, y, b] = q.at(Math.min(q.len, c.s)); c.x = x; c.y = y; c.a = b + (q.back ? Math.PI : 0); if (c.s < q.len - .02) return; c.man.shift(); c.s = 0; if (stop && n) c.v = 0; if (!c.man.length) { c.man = null; const f = c.onMan; c.onMan = null; f?.(); } }

export function step(dt, walkers) { // walkers: люди на проїзній частині
  T += dt; plowStep(dt); if ((spawnAt -= dt) < 0) { spawnAt = rnd(.5, 1.6); if (cars.filter(c => !c.free).length < count.want) { const l = one([...LANES, ...XL.slice(2, 6), ...XL.slice(2, 6)]), u = l.d > 0 ? E0 : E1; if (!busy(l, u, 10)) spawn(one(KINDS), l, u); } }
  { const due = plan.bus?.(); if (due ?? (busAt -= dt) < 0) { busAt = rnd(80, 120) * (1 + plan.slow * .5); busQ = [XL[3], XL[5]].filter(l => plan.stops[l.d].length); plan.done?.(); }
    busQ = busQ.filter(l => { const u = l.d > 0 ? E0 : E1; if (busy(l, u, 14) || cars.some(c => c.kind === 'bus' && !c.free && c.dir === l.d)) return true; const [stop, ...stops] = plan.stops[l.d]; spawn('bus', l, u, {straight: 1, dir: l.d, stop, stops}); return false; }); }
  const halt = cars.filter(c => c.there && c.curb && !c.free), parks = cars.filter(c => c.parks);
  let by = 0; for (const c of [...cars]) { if (c.man) { manStep(c, dt); continue; } if (c.free) continue; if (c.freeze) { c.v = 0; continue; }
    let lim = c.max * (c.kind === 'plow' || c.sir ? 1 : 1 - plan.slow * .45), why = null; const tg = c.goal != null && (!c.gl || c.seg.lane === c.gl) ? (c.goal - (c.gl?.ax === 'y' ? c.y : c.x)) * (c.seg.lane?.d || 1) : null, room = parks.some(o => o !== c && near2(c.x, c.y, o.x, o.y, 26)), look = 3.5 + c.v * 1.15 + (room ? 7 : 0), sir = siren.on && c !== siren.on ? siren.on : null; c.offTo = sir ? .95 : c.kind === 'fire' && c.sir ? -1.5 : c.curb && tg != null && Math.abs(tg) < 13 ? c.curb : c.next?.turn && c.seg.len - c.s < 9 ? 0 : halt.length && c.seg.lane && !c.stop && halt.some(o => o !== c && o.seg.lane === c.seg.lane && (by = o.curb, Math.abs(c.seg.lane.ax === 'x' ? o.x - c.x : o.y - c.y) < 15)) ? by - 1.95 : 0; /* хтось став біля узбіччя: об’їхати */ if (c.gl) c.parks = c.slot_ && tg != null && tg > -1 && tg < 15 ? 1 : 0; if (c.seg.turn) lim = Math.min(lim, 3.4);
    // стоп-лінія
    if (c.seg.node && !c.seg.turn) { const d = c.seg.len - c.s - 3.9 - c.L; if (d > -1 && d < look + 5 && !go(c.seg.lane.ax, ...c.seg.node) && !c.sir) { lim = Math.min(lim, Math.max(0, d) * 1.1); why = 'red'; } if (d < 14 && c.next?.turn) lim = Math.min(lim, 3.8); }
    // зупинка автобуса
    if (c.stop && c.seg.lane.ax === 'x') { const d = (c.stop - c.x) * c.seg.lane.d; if (d < .25 && d > -2) { lim = 0; c.dwell = (c.dwell || 0) + dt; if (!c.told) { c.told = 1; hooks.bus?.(c); } if (c.dwell > 6 && !hooks.hold?.(c) || c.dwell > 26) { c.stop = c.stops?.shift() || 0; c.dwell = c.told = 0; } } else if (d > 0) lim = Math.min(lim, .5 + d * .8); }
    if (tg != null && !(c.gl && tg < -1.6)) { const d = tg; if (d < .4) { lim = 0; if (!c.there) { c.there = 1; c.onThere?.(); } } else lim = Math.min(lim, .6 + d * .9); }
    // хто попереду
    const far = c.L + look + 8, around = c.sir && !c.goalNear ? [] : cars.filter(o => o !== c && !o.air && near2(c.x, c.y, o.x, o.y, far + o.L)), folk = walkers.filter(w => near2(c.x, c.y, w.x, w.y, far)); // решта міста цієї машини не стосується
    let gap = 99, ob = null; if (!around.length && !folk.length) peek(c, c.L + look + 1.9); else for (let d = c.L + .7; d < c.L + look + 2 && gap > 90; d += 1.1) { const p = peek(c, d); if (!p) break; const px = p[0] - Math.sin(p[2]) * c.off, py = p[1] + Math.cos(p[2]) * c.off;
      for (const o of around) { const h = o.L - .9; if (near2(px, py, o.x + Math.cos(o.a) * h, o.y + Math.sin(o.a) * h, 1.85) || near2(px, py, o.x - Math.cos(o.a) * h, o.y - Math.sin(o.a) * h, 1.85) || (h > 3 && near2(px, py, o.x, o.y, 1.9))) { gap = d - c.L; ob = o; break; } }
      if (gap > 90) for (const w of folk) if (near2(px, py, w.x, w.y, 1.55)) { gap = d - c.L - .5; ob = w; break; } }
    if (ob && !ob.L && c.wait > (c.sir ? 2.5 : 14)) { c.pass = 2.2; c.wait = 0; } if (c.pass > 0) { c.pass -= dt; if (ob && !ob.L) gap = 99; } if (ob && c.ghost > 0 && ob.L) { gap = 99; } if (c.ghost > 0) c.ghost -= dt;
    if (gap < 90) { const f = Math.max(0, gap - 1.5 - (ob?.parks ? 6.5 : 0)) * 1.5; if (f < lim) { lim = f; why = 'gap'; } }
    // ліворуч: пропустити зустрічних
    if (c.next?.left && c.seg.len - c.s < 5 + c.L && !c.sir && !(c.bold > 0 && (c.bold -= dt) > 0)) for (const o of cars) { if (o.free || !o.seg.lane || o.seg.lane.ax !== c.seg.lane?.ax || o.seg.lane.d === c.seg.lane.d || o.v < 1) continue; const dd = c.seg.lane.ax === 'x' ? (o.x - c.x) * c.seg.lane.d : (o.y - c.y) * c.seg.lane.d, la = c.seg.lane.ax === 'x' ? Math.abs(o.y - c.y) : Math.abs(o.x - c.x); if (la < 12 && dd > 2 && dd < 24) { lim = Math.min(lim, 0); why = 'yield'; } }
    c.v += clamp(lim - c.v, -12 * dt, 2.8 * dt); if (c.v < .04) c.v = 0; c.ob = ob;
    if (c.v < .25 && why === 'gap') { c.wait += dt; if (c.wait > 3.5 && ob && !ob.L && !c.honked) { c.honked = 1; hooks.honk?.(c, ob); } if (c.wait > (ob?.L && !ob.free ? 5 + c.id % 4 : 1e9) && !(ob.v < .1 && ob.why === 'red')) { c.ghost = 1.6; c.wait = 0; } } else if (c.v > 1) { c.wait = 0; c.honked = 0; } else if (why === 'yield' && (c.wait += dt) > 9) { c.gl ? c.bold = 4 : c.next = null; c.wait = 0; } c.why = why;
    c.s += c.v * dt; if (c.s >= c.seg.len) { const n = c.next || pickNext(c); if (!n) { drop(c); if (c.sir) siren.on = null; c.onGone?.(); continue; } c.s -= c.seg.len; c.seg = n; c.next = null; if (n.node) c.node = n.node; if (c.sir) { c.node = n.node || c.node; c.ax = (n.lane || n.to).ax; } }
    place(c, dt); }
  signals();
}
export function draw(clock) { for (const c of cars) { const g = c.g; g.position.set(c.x, (c.v > .5 ? Math.sin(clock * 21 + c.id) * .012 : 0), c.y); g.rotation.y = -c.a; if (c.air) continue; P.shadeCar(c.x, c.y, c.a, c.L, c.kind === 'bus' ? 2.6 : 2.1); if (K.env.n > .02 && !c.dark) P.beam(c.x + Math.cos(c.a) * (c.L + 3.2), c.y + Math.sin(c.a) * (c.L + 3.2), c.a); if (c.g.userData.blink) c.g.userData.blink.visible = Math.floor(clock * 3) % 2 === 0; if (c.g.userData.amber) { c.g.userData.amber.visible = Math.floor(clock * 3) % 2 === 0; if (c.v > 1) for (const s of [-1, 1]) if (Math.random() < .5) P.puff(c.x + Math.cos(c.a) * 3 - Math.sin(c.a) * s * 1.4, c.y + Math.sin(c.a) * 3 + Math.cos(c.a) * s * 1.4, .2, {vx: -Math.sin(c.a) * s * 1.6, vy: Math.cos(c.a) * s * 1.6, vz: 1.6, g: 4, s: .22, c: '#f0f5fa', life: .7}); } if (c.g.userData.blue) c.g.userData.blue.forEach((m, i) => m.visible = !c.sir || Math.floor(clock * 5 + i) % 2 === 0); } }
/* Пожежна на виклик: проспектом до потрібного x */
export function fireTruck(x, onThere, dirX = Math.random() < .5 ? 1 : -1) { const l = dirX > 0 ? XL[2] : XL[4], c = spawn('fire', l, dirX > 0 ? E0 : E1, {straight: 1, sir: 1, goal: x, onThere}); siren.on = c; c.node = c.seg.node; c.ax = 'x'; return c; }
/* Вантажівка: стає біля узбіччя там, куди везе (goal, onThere), а порожня їде далі */
export function truck(l, small) { const u = l.d > 0 ? E0 : E1; if (siren.on || busy(l, u, 14)) return null; return spawn(small === 2 ? 'waste' : small ? 'cargo' : 'truck', l, u, {straight: 1, curb: 1.15, max: 5}); }
/* Снігоприбиральна: чотири смуги проспекту, одна за одною, з блимавкою й снігом з-під ножа */
export function plow(done) { if (plowQ || siren.on) return false; plowQ = {l: [XL[2], XL[4], XL[3], XL[5]], t: 0, done}; return true; }
function plowStep(dt) { const q = plowQ; if (!q || q.out || (q.t -= dt) > 0) return; const l = q.l[0]; if (!l) { plowQ = null; return q.done?.(); } const u = l.d > 0 ? E0 : E1; q.t = 1.5; if (busy(l, u, 12)) return; q.l.shift(); q.out = 1; spawn('plow', l, u, {straight: 1, max: 3.6}).onGone = () => { q.out = 0; }; }
export { XL, YL };
