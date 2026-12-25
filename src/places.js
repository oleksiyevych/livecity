// Місця, де щось роблять: координати, куди дивитися, як сидіти. x праворуч-униз, y ліворуч-униз, lv — рівень (0 вулиця).
import * as K from './kit.js';
import {doors} from './city.js';
import {links, grids} from './nav.js';
import {SP, LINKS} from './floors.js';
const U = [0, -1], D = [0, 1], R = [1, 0], L = [-1, 0], X = 19, Y = 19, UP = 1, TAU = Math.PI * 2;
export const sp = (x, y, f, o = {}) => ({x, y, lv: 0, f, ...o});
export const POND = [46.6, 71.4], CAR = [41.6, 85.8];
export const EDGES = [[-23, 44.6], [-23, 58.6], [119, 44.6], [119, 58.6], [15.6, -23], [56.4, -23], [67.6, 118], [15.4, 118], [56.6, 118]].map(([x, y]) => ({x, y, lv: 0}));
export const STOP = [[38.4, 58.7], [39.6, 58.8], [40.8, 58.7], [42, 58.8]].map(([x, y]) => sp(x, y, U));
export const STROLL = [[20, 44.4], [30, 44.4], [52, 44.6], [56.4, 30], [56.4, 20], [30, 17.6], [44, 17.6], [16, 25], [16, 36], [33.6, 62], [38, 67.4], [38.6, 73], [43, 78.5], [52, 62.4], [54.6, 69], [33.6, 81], [68, 59], [78, 59], [90, 59], [102.5, 66], [102.5, 80], [67.6, 73], [68, 84], [80, 89], [95, 89], [74, 17.8], [86, 17.8], [98, 17.8], [103, 30], [84.6, 26], [80, 44.6], [94, 44.6], [6.4, 40], [6.6, 24], [2, 58.6], [4.9, 72], [22, 8], [36, 8], [50, 8], [74, 8], [92, 8], [30, 97.4], [46, 97.4], [75, 97.4], [92, 97.4], [40, 37], [48, 38.6], [32, 40]].map(([x, y]) => sp(x, y, null));
export const REPAIR = [[19.9, 45.2], [32.9, 45.2], [46.7, 45], [25.9, 57.9], [52.9, 57.9], [73.9, 57.9], [67.3, 36], [67.4, 67], [36.6, 65.2], [51.4, 68.2], [41.6, 79.3], [40.9, 64.2], [51.1, 66.4], [57.4, 44.6], [66.9, 58.6], [28.4, 42.2], [35.4, 40.2]].map(([x, y]) => sp(x, y, U));
export const TRAFO = sp(82.2, 58.7, D);

const seat = (x, y, f, vx, vy, o) => sp(x, y, f, {pose: 'sit', via: [[vx, vy]], ...o});
export function homeSpots(h) { const {x, y, lv} = h, q = {lv}; return {
  sleep: [sp(x + 9.45, y + 2.45, D, {...q, pose: 'lie', via: [[x + 8.4, y + 2.7]]}), sp(x + 10.4, y + 2.45, D, {...q, pose: 'lie', via: [[x + 8.4, y + 2.7]]})],
  eat: [seat(x + 2.55, y + 3.5, R, x + 1.6, y + 3.5, {...q, pose: 'eat'}), seat(x + 4.45, y + 3.5, L, x + 5.2, y + 3.6, {...q, pose: 'eat'})], cook: [sp(x + 1.5, y + 1.4, U, {...q, pose: 'work'})], fridge: [sp(x + .55, y + 1.4, U, {...q, pose: 'work'})], sink: [sp(x + 2.5, y + 1.4, U, {...q, pose: 'work'})], bin: [sp(x + 4.4, y + 1.35, U, {...q, pose: 'work'})], care: [sp(x + 1.3, y + 8.35, L, {...q, pose: 'work'}), sp(x + 1.25, y + 4.5, L, {...q, pose: 'work'}), sp(x + 9.2, y + 4.1, R, {...q, pose: 'work'})],
  tv: [seat(x + .62, y + 6.5, R, x + 1.6, y + 6.5, {...q, pose: 'watch'}), seat(x + .62, y + 7.45, R, x + 1.6, y + 7.4, {...q, pose: 'watch'})], home: [sp(x + 7.5, y + 1.25, U, {...q, pose: 'phone'}), sp(x + 9, y + 6.3, U, {...q, pose: 'work'}), sp(x + 4, y + 7.2, D, {...q, pose: 'stretch'})] }; }

export const PL = {}; // усі місця за справами
/* Новий дім: двері, ліфти й місця всередині */
export function more(ids, list) { for (const id of ids) PL['d_' + id] = [{...doors[id], lv: 0, inside: 1, many: 1, id}]; for (const h of list) { const a = {x: doors[h.d].x, y: doors[h.d].y, lv: 0}, b = {x: h.x, y: h.y, lv: h.lv}, o = {kind: 'lift', d: h.d, h: h.b, k: h.k, quick: h.quick}; links.push({...o, a, b}, {...o, a: b, b: a}); } for (const k in SP) PL[k] ||= SP[k]; }
export function init(winter) {
  const door = (id, o = {}) => ({...doors[id], x: doors[id].x, y: doors[id].y, lv: 0, f: doors[id].f, inside: 1, many: 1, id, ...o});
  for (const id in doors) PL['d_' + id] = [door(id)];
  // ліфти й ескалатори
  const lift = (d, h, o = {}) => { const a = {x: doors[d].x, y: doors[d].y, lv: 0}, b = h.k ? h : {x: h.x + 3.6, y: h.y + 8.3, lv: h.lv}, l = K.levels[b.lv]; Object.assign(o, {kind: 'lift', d, h: l.b, k: l.k}); links.push({...o, a, b}, {...o, a: b, b: a}); };
  const H = K.homes; lift('studio', {x: 73, y: 20, lv: K.levels.findIndex(l => l.x === 71)}); lift('right', H.f3); lift('brick', H.f0); lift('brick', H.f2); lift('lib', H.f1); lift('west', H.f4); for (const l of LINKS) lift(l.d, l, {quick: l.quick});
  links.push({kind: 'esc', a: {x: 35.6, y: 33.95, lv: 0}, b: {x: 26.6, y: 33.95, lv: UP}}, {kind: 'esc', a: {x: 26.6, y: 35.85, lv: UP}, b: {x: 35.6, y: 35.85, lv: 0}});
  Object.assign(PL, SP); const off = K.levels.findIndex(l => l.x === 71), ch = []; const M = {lv: UP};
  PL.desk = [[1, 2], [4, 2], [7, 2], [1, 5], [4, 5]].map(([a, b]) => seat(71 + a + 1.5, 20 + b + 1.45, U, 71 + a + 1.5, 20 + b + 2.35, {lv: off, pose: 'type'})); PL.officeSofa = [seat(78.6, 26.5, R, 79.5, 27.4, {lv: off}), seat(78.6, 27.45, R, 79.5, 28, {lv: off})];
  // кав'ярня
  const cx = 70, cy = 61.4; PL.order = [2.6, 3.6, 4.6].map(a => sp(cx + a, cy + 3.35, U, {pose: 'stand'})); PL.barista = [sp(cx + 3.4, cy + 1.45, D, {pose: 'work'})];
  PL.cafe = [[2, 5], [6, 5], [9, 3], [9, 7]].flatMap(([a, b]) => [seat(cx + a - .4, cy + b + .5, R, cx + a - 1.4, cy + b + .5, {pose: 'drink'}), seat(cx + a + .5, cy + b + 1.4, U, cx + a + .5, cy + b + 2.2, {pose: 'drink'})]); if (!winter) PL.cafe.push(...[1.6, 5, 8.4].flatMap(u => [seat(cx + u - .95, cy + 11, R, cx + u - .95, cy + 11.9, {pose: 'drink'}), seat(cx + u + .95, cy + 11, L, cx + u + .95, cy + 11.9, {pose: 'drink'})]));
  // ТЦ
  PL.kiosk = [[49.2, 35.6], [50.4, 35.6], [51.4, 35.6]].map(([x, y]) => sp(x, y, U)); PL.kioskWork = [sp(50.4, 33.4, D, {pose: 'work', via: [[52.6, 33.4]]})];
  PL.fcOrder = [1.2, 2.4, 3.6, 4.8].map(a => sp(X + a, Y + 2.1, U, M)); PL.foodcourt = [3.6, 6.4, 9.4, 12.4, 15.4, 18.4].flatMap(v => [20.8, 23.9].flatMap(x => [seat(x - .95, Y + v, R, x - .95, Y + v + 1.05, {...M, pose: 'eat'}), seat(x + .95, Y + v, L, x + .95, Y + v + 1.05, {...M, pose: 'eat'})])); PL.cook = [sp(X + 2, Y + .33, D, {...M, pose: 'work', via: [[X + 5.7, Y + 1], [X + 5.5, Y + .4]]}), sp(X + 4, Y + .33, D, {...M, pose: 'work', via: [[X + 5.7, Y + 1], [X + 5.5, Y + .4]]})];
  PL.fashion = [[1.9, 1.8, U], [5, 1.8, U], [1.9, 3.9, U], [5.2, 3.9, U], [3.4, 1.3, U]].map(([a, b, f]) => sp(X + 7 + a, Y + b, f, M)); PL.fashionWork = [sp(X + 10.5, Y + 4.2, D, {...M})];
  PL.gadgets = [[1.6, 3.55], [2.6, 3.55], [4.8, 3.55], [5.8, 3.55], [1.8, 5.75], [5, 5.75], [3.5, 1.2]].map(([a, b]) => sp(X + 14 + a, Y + b, U, {...M, pose: 'work'}));
  PL.books = [[1.2, 1.3, U], [2.6, 1.3, U], [4.2, 1.3, U], [5.6, 1.3, U], [1.6, 3.6, U], [5, 3.6, U]].map(([a, b, f]) => sp(X + 21 + a, Y + b, f, {...M, pose: 'phone', carry: 'book'})).concat([seat(X + 21.92, Y + 4.5, R, X + 22.8, Y + 5.7, {...M, carry: 'book'}), seat(X + 21.92, Y + 5.45, R, X + 22.8, Y + 5.9, {...M, carry: 'book'})]); PL.booksWork = [sp(X + 27, Y + 3.3, L, M)];
  PL.cinema = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) PL.cinema.push(sp(X + 28.9 + i * .74, Y + 2.4 + r * 1.05, U, {...M, z: .1 + r * .1, pose: 'watch', via: [[X + 31.5, Y + 6.4], [X + 34.6, Y + 6.1], [X + 34.6, Y + 2.4 + r * 1.05]]}));
  PL.hall = [[27.9, 27.6, D], [33, 27.6, D], [40, 27.6, D], [47, 27.6, D], [52, 27.6, D], [26.2, 30, R], [26.2, 39.6, R]].map(([x, y, f]) => sp(x, y, f, {...M, pose: 'look0'})); PL.plaza = [[38, 33, R], [45.6, 37.6, L], [46.2, 32.8, L], [39, 38.4, R], [44, 30.6, U], [34, 38.6, R], [37.8, 36.4, R]].map(([x, y, f]) => sp(x, y, f)); PL.shopin = [0, 1, 2, 3].map(i => sp(X + 8 + 6.75 * i + 3.375, Y + 8.1, U)).concat([sp(X + 7.1, Y + 12.25, L), sp(X + 7.1, Y + 18.75, L)]); PL.window = [0, 1, 2, 3].map(i => sp(X + 8 + 6.75 * i + 1.6, Y + 10.2, U));
  PL.mallBench = [[36, 38.4], [44.6, 38.6], [36.4, 30]].flatMap(([x, y]) => [seat(x + .5, y + .4, D, x + .5, y + 1.5), seat(x + 1.5, y + .4, D, x + 1.5, y + 1.5)]);
  // спортзал
  PL.gym = [0, 1, 2, 3].map(i => sp(71.35 + 1.7 * i, 37.7, U, {z: .25, pose: 'run', via: [[71.35 + 1.7 * i, 39.6]]})).concat([sp(72, 41.7, U, {pose: 'lift', via: [[73.2, 41.4]]}), sp(74.8, 41.7, U, {pose: 'lift', via: [[73.4, 41.4]]}), sp(81, 39.4, D, {pose: 'stretch'}), sp(79.6, 41, L, {pose: 'stretch'}), sp(81.4, 41.4, L, {pose: 'dance'})]); PL.gymWork = [sp(77.4, 38.8, L), sp(77.6, 41, L)];
  // супермаркет
  const mx = 85.5, my = 61.4; PL.market = [[2, 1.6, U], [4.6, 1.6, U], [7, 1.6, U], [2.6, 3.8, U], [5.4, 3.8, D], [3.4, 5.95, U], [6.2, 5.95, D], [10.2, 3.6, U], [11.6, 3.6, U], [13, 3.6, U]].map(([a, b, f]) => sp(mx + a, my + b, f, {pose: 'work'})); PL.till = [sp(mx + 8.75, my + 6.2, R, {pose: 'stand'}), sp(mx + 8.75, my + 7.4, R), sp(mx + 7.7, my + 8.3, R), sp(mx + 6.7, my + 8.3, R), sp(mx + 5.7, my + 8.3, R), sp(mx + 4.7, my + 8.3, R)]; /* черга: перший біля каси */ PL.tillWork = [sp(mx + 10.95, my + 6.4, L, {pose: 'work'})];
  // парк
  const B = (x, y) => [seat(x + .5, y + .36, D, x + .5, y + 1.3), seat(x + 1.4, y + .36, D, x + 1.4, y + 1.3)]; PL.bench = [[40, 63], [50.2, 65.2], [40.2, 75.4], [36, 79], [27, 42.4], [48, 42.4], [54.6, 33], [75, 31], [47, 7.4], [71, 7.4], [79, 7.4]].flatMap(([x, y]) => B(x, y)); PL.pond = [[41, 72.4, R], [42.6, 75.4, [.6, -1]], [51.8, 74.4, [-1, -.5]], [46, 66.6, D], [50.4, 67.8, [-.6, 1]]].map(([x, y, f]) => sp(x, y, f, {pose: 'look0'}));
  PL.playground = [[34.9, 72.6, U, 'stand'], [30.4, 72.6, R, 'cheer'], [32.6, 74, U, 'dance'], [30.6, 69.4, R, 'wave'], [36, 73.4, L, 'cheer']].map(([x, y, f, q]) => sp(x, y, f, {pose: q})); PL.easel = [sp(44.7, 67.4, U, {pose: 'paint'})]; PL.busk = [sp(45.4, 43.8, D, {pose: 'guitar', carry: 'guitar'})]; PL.sweep = [sp(30.2, 66.6, U, {pose: 'sweep', carry: 'broom'})];
  const ell = (p, dt, rx, ry, v, dir = 1) => { p.orb = (p.orb ?? p.v * TAU) + dir * v * dt / rx; p.x = POND[0] + Math.cos(p.orb) * rx; p.y = POND[1] + Math.sin(p.orb) * ry; p.face = [-Math.sin(p.orb) * rx * dir, Math.cos(p.orb) * ry * dir]; p.moving = true; p.ride = 'skate'; p.z = .02; };
  if (winter) { PL.skate = Array.from({length: 9}, (_, i) => sp(42.4, 74.6, U, {id: 'ice' + i, pose: 'stand', via: [[42.2, 75.4]], move: (p, dt) => ell(p, dt, 1.5 + (i % 5) * .5, 1.05 + (i % 5) * .42, 1.5 + (i * 7 % 5) * .35)}));
    PL.fair = [40.6, 44.2, 51, 54.6].flatMap(x => [sp(x - .5, 82.8, U, {pose: 'drink0', carry: 'mug'}), sp(x + .5, 83, U, {pose: 'drink0', carry: 'mug'})]); PL.fairWork = [40.6, 44.2, 51, 54.6].map(x => sp(x, 80.75, D, {pose: 'work', via: [[x - 1.9, 82.4], [x - 1.9, 80.9]]})); PL.carousel = Array.from({length: 6}, (_, i) => sp(44.2, 87.2, L, {id: 'horse' + i, via: [[44.4, 87.6]], pose: 'ride', spin: i})); PL.tree = [[45, 89.2, U], [50.4, 87.4, L], [43.6, 89.3, [.5, -1]], [51.4, 85.8, L]].map(([x, y, f]) => sp(x, y, f, {pose: 'photo', carry: 'camera'})); PL.snowball = [[31.6, 78.4, R], [34.2, 78.6, L], [32.4, 80.4, [1, -.4]], [36.8, 76.8, [-1, .4]]].map(([x, y, f]) => sp(x, y, f, {pose: 'throw', carry: 'ball'})); PL.play = []; }
  else { PL.play = [[43, 83.4, R], [45.4, 85.4, L], [48.6, 83.6, R], [50.4, 85.6, L], [52.4, 84.2, L]].map(([x, y, f]) => sp(x, y, f, {pose: 'play'})); PL.skate = PL.fair = PL.fairWork = PL.carousel = PL.snowball = []; PL.tree = [[41, 74, R], [50.6, 75.6, U]].map(([x, y, f]) => sp(x, y, f, {pose: 'photo', carry: 'camera'})); }
  PL.stalls = [[85.9, 3.4], [90.3, 3.4], [94.7, 3.4], [99.1, 3.4]].map(([x, y]) => sp(x, y, U)); PL.party = Array.from({length: 26}, (_, i) => { const a = i * 2.4, r = 2.6 + Math.sqrt(i) * .75; return sp(42 + Math.cos(a) * r, 35.2 + Math.sin(a) * r * .75, [-Math.cos(a), -Math.sin(a)], {pose: 'dance'}); });
}
