// Пошук шляху: сітка з кроком пів клітинки на кожному рівні (вулиця, верх ТЦ, квартири), ліфти й ескалатори між ними.
import {solids, levels, hash} from './kit.js';
export const Q = .5; export const grids = [], links = [], zebras = [];
export const RX = [[8, 14], [58, 66], [104, 110]], RY = [[10, 16], [46, 57], [90, 96]], POCKET = [5.8, 60.7, 2.2, 23.9]; // кишеня для авто біля Південного дому: x, y, ширина, довжина
const inR = (v, l) => l.findIndex(([a, b]) => v > a && v < b);
export const CLS = {none: 0, walk: 1, zebra: 2, lawn: 3, road: 5};

export function addLevel(i) { const L = levels[i], w = Math.round(L.w / Q), h = Math.round(L.h / Q); grids[i] = {x: L.x, y: L.y, z: L.z, w, h, solid: new Uint8Array(w * h), cls: new Uint8Array(w * h).fill(1), zeb: new Uint8Array(w * h), g: new Float32Array(w * h), from: new Int32Array(w * h), st: new Int32Array(w * h), comp: new Int32Array(w * h)}; }
export function init(lawns, ways) {
  levels.forEach((L, i) => addLevel(i));
  solids.forEach(s => add(s)); const G = grids[0], paint = (x0, y0, x1, y1, f) => { for (let j = Math.floor((y0 - G.y) / Q); j < (y1 - G.y) / Q; j++) for (let i = Math.floor((x0 - G.x) / Q); i < (x1 - G.x) / Q; i++) if (i >= 0 && j >= 0 && i < G.w && j < G.h) { const x = G.x + (i + .5) * Q, y = G.y + (j + .5) * Q; if (x > x0 && x < x1 && y > y0 && y < y1) f(j * G.w + i); } };
  for (const [x, y, w, h] of lawns) paint(x, y, x + w, y + h, n => G.cls[n] = 3);
  for (const [x, y, r] of ways) paint(x - r, y - r, x + r, y + r, n => { if (G.cls[n] === 3) G.cls[n] = 1; });
  for (const [a, b] of RX) paint(a, -26, b, 122, n => G.cls[n] = 5); for (const [a, b] of RY) paint(-26, a, 122, b, n => G.cls[n] = 5); paint(POCKET[0], POCKET[1], POCKET[0] + POCKET[2], POCKET[1] + POCKET[3], n => G.cls[n] = 5);
  RX.forEach(([x0, x1], i) => RY.forEach(([y0, y1], j) => { for (const [a, b, c, d, ax] of [[x0, y0 - 3.1, x1, y0 - .4, 'x'], [x0, y1 + .4, x1, y1 + 3.1, 'x'], [x0 - 3.1, y0, x0 - .4, y1, 'y'], [x1 + .4, y0, x1 + 3.1, y1, 'y']]) { zebras.push({i, j, ax, len: ax === 'x' ? x1 - x0 : y1 - y0}); const k = zebras.length; paint(a, b, c, d, n => { G.cls[n] = 2; G.zeb[n] = k; }); } }));
  regions();
}
export function regions() { for (const G of grids) { G.comp.fill(0); G.big = []; G.size = 0; let c = 0; const st = []; for (let s = 0; s < G.comp.length; s++) { if (G.solid[s] || G.cls[s] === 5 || G.comp[s]) continue; G.comp[s] = ++c; st.push(s); let n = 0; while (st.length) { const q = st.pop(), x = q % G.w, y = q / G.w | 0; n++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= G.w || Y >= G.h) continue; const m = Y * G.w + X; if (!G.solid[m] && G.cls[m] !== 5 && !G.comp[m]) { G.comp[m] = c; st.push(m); } } } G.big[c] = n > 40; if (n > (G.size || 0)) { G.size = n; G.main = c; } } } }
export function add([lv, x0, y0, x1, y1, wall], v = 1, r = .16) { const G = grids[lv]; if (!G) return; if (v === 1 && wall) { const w = x1 - x0, h = y1 - y0, m = [(x0 + x1) / 2, (y0 + y1) / 2]; if (h > .6 && w < .3) (walls[lv] ||= []).push([m[0], y0, m[0], y1]); if (w > .6 && h < .3) (walls[lv] ||= []).push([x0, m[1], x1, m[1]]); if (h > .6 && w < .5) { const e = Math.max(r, (.502 - w) / 2); x0 -= e - r; x1 += e - r; } if (w > .6 && h < .5) { const e = Math.max(r, (.502 - h) / 2); y0 -= e - r; y1 += e - r; } } // тонка стіна мусить закрити хоча б один ряд клітинок
  if (v !== 1 && walls[lv]) { const a = (x0 + x1) / 2, b = (y0 + y1) / 2, same = (q, l) => l.every((n, i) => Math.abs(n - q[i]) < 1e-6); walls[lv] = walls[lv].filter(q => !same(q, [a, y0, a, y1]) && !same(q, [x0, b, x1, b])); } // прибрали огорожу, прибрати і її лінію
  const a = Math.max(0, Math.ceil((x0 - r - G.x) / Q - .5)), b = Math.min(G.w - 1, Math.floor((x1 + r - G.x) / Q - .5)), c = Math.max(0, Math.ceil((y0 - r - G.y) / Q - .5)), d = Math.min(G.h - 1, Math.floor((y1 + r - G.y) / Q - .5)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) G.solid[j * G.w + i] = v === 1 ? 1 : 0; }
export const cell = (lv, x, y) => { const G = grids[lv], i = Math.floor((x - G.x) / Q), j = Math.floor((y - G.y) / Q); return i < 0 || j < 0 || i >= G.w || j >= G.h ? -1 : j * G.w + i; };
export const cls = (lv, x, y) => { const n = cell(lv, x, y); return n < 0 ? 0 : grids[lv].cls[n]; };
export const zeb = (x, y) => { const n = cell(0, x, y); return n < 0 ? 0 : grids[0].zeb[n]; };
export const solid = (lv, x, y) => { const n = cell(lv, x, y); return n < 0 || !!grids[lv].solid[n]; };
const free = (G, n) => !G.solid[n] && G.cls[n] !== 5 && (G === grids[0] ? G.comp[n] === G.main : G.big[G.comp[n]]);
/* Найближча вільна клітинка мусить бути з того самого боку стіни */
const walls = []; export function wallBetween(lv, x, y, u, v) { const sg = (a, b, c, d, e, f) => (c - a) * (f - b) - (d - b) * (e - a); for (const [a, b, c, d] of walls[lv] || []) if (sg(x, y, u, v, a, b) * sg(x, y, u, v, c, d) < 0 && sg(a, b, c, d, x, y) * sg(a, b, c, d, u, v) < 0) return true; return false; }
export function nearest(lv, x, y, max = 9, loose = false) { const G = grids[lv], i = Math.floor((x - G.x) / Q), j = Math.floor((y - G.y) / Q); let best = -1, bd = 1e9; for (let r = 0; r <= max && best < 0; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const X = i + a, Y = j + b; if (X < 0 || Y < 0 || X >= G.w || Y >= G.h) continue; const n = Y * G.w + X; if (!free(G, n)) continue; const d = a * a + b * b; if (d < bd && (loose || !wallBetween(lv, x, y, G.x + (X + .5) * Q, G.y + (Y + .5) * Q))) { bd = d; best = n; } } return best < 0 && !loose ? nearest(lv, x, y, max, true) : best; }
const xy = (G, n) => [G.x + (n % G.w + .5) * Q, G.y + ((n / G.w | 0) + .5) * Q];

let stamp = 0; const hk = new Float32Array(1 << 18), hv = new Int32Array(1 << 18);
const COST = [1.6, 1, 1.15, 2.7, 1, 99];
function astar(lv, S, E, seed) {
  const G = grids[lv], {w, h, g, from, st, solid: so, cls: cl} = G, ex = E % w, ey = E / w | 0; stamp += 2; let n = 0;
  const push = (k, v) => { let i = n++; while (i) { const p = i - 1 >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
  const pop = () => { const v = hv[0], k = hk[--n], q = hv[n]; let i = 0; for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && hk[m + 1] < hk[m]) m++; if (hk[m] >= k) break; hk[i] = hk[m]; hv[i] = hv[m]; i = m; } hk[i] = k; hv[i] = q; return v; };
  const H = (x, y) => { const a = Math.abs(x - ex), b = Math.abs(y - ey); return (Math.max(a, b) + .414 * Math.min(a, b)) * 1.12; };
  g[S] = 0; st[S] = stamp; from[S] = -1; push(H(S % w, S / w | 0), S);
  while (n) { const c = pop(); if (c === E) break; if (st[c] === stamp + 1) continue; st[c] = stamp + 1; const x = c % w, y = c / w | 0;
    for (let d = 0; d < 8; d++) { const dx = d < 2 ? 1 - 2 * d : d < 4 ? 0 : d & 1 ? 1 : -1, dy = d < 2 ? 0 : d < 4 ? 5 - 2 * d : d < 6 ? 1 : -1, X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const m = Y * w + X; if (so[m] || cl[m] === 5 || st[m] === stamp + 1) continue; if (dx && dy && (so[y * w + X] || so[Y * w + x])) continue;
      const v = g[c] + COST[cl[m]] * (dx && dy ? 1.414 : 1) + (seed ? hash((X >> 3) + seed, Y >> 3) * .32 : 0); if (st[m] !== stamp || v < g[m]) { g[m] = v; st[m] = stamp; from[m] = c; push(v + H(X, Y), m); } } }
  if (st[E] !== stamp && st[E] !== stamp + 1) return null; const r = []; for (let c = E; c >= 0; c = from[c]) r.push(c); return r.reverse();
}
export function clear(lv, a, b, same = true) { // пряма без перешкод і без зрізання через газон чи дорогу
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .15), G = grids[lv], c0 = cls(lv, ...a), nx = -(b[1] - a[1]) / (d || 1) * .13, ny = (b[0] - a[0]) / (d || 1) * .13; for (let i = 0; i <= n; i++) { const q = i / n, k = cell(lv, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q); if (k < 0 || G.solid[k] || G.cls[k] === 5) return false; if (i && i < n) { const x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q; if (solid(lv, x + nx, y + ny) || solid(lv, x - nx, y - ny)) return false; } if (same && G.cls[k] !== c0 && (G.cls[k] > 1 || c0 > 1)) return false; } return true;
}
function leg(lv, a, b, seed) { const G = grids[lv], S = nearest(lv, a[0], a[1]), E = nearest(lv, b[0], b[1]); if (S < 0 || E < 0) return null; const r = astar(lv, S, E, seed); if (!r) return null; const p = r.map(n => xy(G, n)), o = [p[0]]; let i = 0; while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 26); while (j > i + 1 && !clear(lv, p[i], p[j])) j -= j - i > 8 ? 3 : 1; o.push(p[j]); i = j; } return o; }
const same = (lv, x, y, u, v) => { const G = grids[lv], a = nearest(lv, x, y), b = nearest(lv, u, v); return a >= 0 && b >= 0 && G.comp[a] === G.comp[b]; };
/* Шлях: [{x, y, lv}] і переходи {link}. a, b: {x, y, lv}; via у кінці це кроки до самого місця */
export function route(a, b, seed = 0) {
  const out = []; let at = [a.x, a.y], lv = a.lv; const go = (to, l) => { const p = leg(l, at, to, seed); if (!p) return false; for (const q of p) out.push({x: q[0], y: q[1], lv: l}); at = p[p.length - 1]; return true; };
  const hop = (from, to) => { const l = links.filter(l => l.a.lv === from && l.b.lv === to && (!from || same(from, l.a.x, l.a.y, at[0], at[1])) && (!to || to !== b.lv || same(to, l.b.x, l.b.y, ...(b.via ? b.via[0] : [b.x, b.y])))).map(l => [Math.hypot(l.a.x - at[0], l.a.y - at[1]) + (to === b.lv && to ? Math.hypot(l.b.x - b.x, l.b.y - b.y) * 3 : 0), l]).sort((p, q) => p[0] - q[0]);
    for (const [, L] of l) if (go([L.a.x, L.a.y], from)) { out.push({x: L.a.x, y: L.a.y, lv: from}, {link: L, x: L.b.x, y: L.b.y, lv: to}); at = [L.b.x, L.b.y]; return true; } return false; };
  if (lv !== b.lv || lv && !same(lv, at[0], at[1], ...(b.via ? b.via[0] : [b.x, b.y]))) { if (lv && !hop(lv, 0)) return null; if (b.lv && !hop(0, b.lv)) return null; lv = b.lv; }
  if (!go(b.via ? b.via[0] : [b.x, b.y], lv)) return null; for (const v of b.via || []) out.push({x: v[0], y: v[1], lv, soft: 1}); out.push({x: b.x, y: b.y, lv, soft: 1}); return out;
}
