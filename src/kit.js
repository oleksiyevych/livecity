// Містечко: мапа, будинки, природа, світло й піксельний показ. Клітинка мапи = 1 одиниця, x → праворуч-униз, y → ліворуч-униз.
import * as THREE from 'three';
import {RoundedBoxGeometry} from '../lib/RoundedBoxGeometry.js';
import {mergeGeometries} from '../lib/BufferGeometryUtils.js';

export const N = 96, C = 48, TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mixn = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + R() * (b - a);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mixn(mixn(hash(i, j), hash(i + 1, j), u), mixn(hash(i, j + 1), hash(i + 1, j + 1), u), v); }

/* ---------- Мапа для пошуку шляху ---------- */
export const kindOf = new Uint8Array(N * N), solid = new Uint8Array(N * N), edge = new Set(); // 0 трава, 1 площа, 2 підлога, 3 стежка
export const at = (x, y) => y * N + x, inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
export let objs = [];
const block = (x, y, w = 1, h = 1, hard = true) => { objs.push({x, y, w, h}); if (hard) for (let j = Math.floor(y); j < y + h; j++) for (let i = Math.floor(x); i < x + w; i++) if (inside(i, j)) solid[at(i, j)] = 1; };
export const homes = {}, spots = {sleep: {}, eat: {}, home: {}, cafe: [], bread: [], bench: [], desk: [], plaza: [], work: {}, hobby: {}}, places = {}, rooms = [], lamps = [];
const spot = (x, y, o = {}) => ({x, y, ...o}), room = (x, y, w, h, who) => rooms.push({x, y, w, h, who});

const HOUSES = {studio: [27, 7], bakery: [15, 19], olia: [8, 29], flats: [22, 43], petro: [37, 45], ivan: [48, 31], cafe: [39, 18], nazar: [15, 7]};
export const lots = [], signs = []; // signs малює town.js
const HW = 11, HH = 9, near = (x, y, m) => [...Object.values(HOUSES), ...lots.map(l => [l.x, l.y])].some(([a, b]) => x > a - m && x < a + HW + m && y > b - m && y < b + HH + m);

/* ---------- Сцена ---------- */
/* Телефон: той самий вигляд, але легше. Прості коробки й дерева, менші текстури, нерухоме місто малюється рідко, вночі світять лише лампи поруч */
export const lite = !window.cityHost && matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
export const scene = new THREE.Scene(); export let renderer, camera;
const time = {value: 0}, col = c => new THREE.Color(c);
const surface = new THREE.MeshLambertMaterial({vertexColors: true}), glassMat = new THREE.MeshLambertMaterial({color: '#a9cdd3', transparent: true, opacity: .4, depthWrite: false, emissive: '#88a9b5', emissiveIntensity: .12});
const leafMat = new THREE.MeshLambertMaterial({vertexColors: true});
leafMat.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .4;
  #else
  float ph = modelMatrix[3].x;
  #endif
  float sw = max(position.y - .6, 0.) * .022; transformed.x += sin(uT * 1.3 + ph + position.y) * sw; transformed.z += cos(uT * 1.1 + ph) * sw;`); };

export const solids = [], levels = [{x: -26, y: -26, w: 148, h: 148, z: 0}]; let level = 0, nosolid = false; // перешкоди збираються самі з усього, що стоїть на висоті колін
class Batch { // збирає дрібні форми в одну сітку з кольором у вершинах
  constructor() { this.g = []; this.glass = []; this.ex = {}; }
  put(geo, c, shade) { if (geo.index) geo = geo.toNonIndexed(); geo.deleteAttribute('uv'); const p = geo.attributes.position, a = new Float32Array(p.count * 3), k = c.isColor ? c : col(c); for (let i = 0; i < p.count; i++) { const s = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : mixn(.74, 1, smooth(0, .55, p.getY(i))); a[i * 3] = k.r * s; a[i * 3 + 1] = k.g * s; a[i * 3 + 2] = k.b * s; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(geo); }
  add(k, geo) { (this.ex[k] ||= []).push(geo.index ? geo.toNonIndexed() : geo); }
  build(mat = inside_ ? surfIn : surface, tile = 0) { // tile: ділити на квадрати, щоб невидиме не малювалося
    const o = new THREE.Group(), cut = l => { if (!tile) return [l]; const m = {}; for (const g of l) { g.computeBoundingBox(); const b = g.boundingBox; (m[Math.floor((b.min.x + b.max.x) / 2 / tile) + ',' + Math.floor((b.min.z + b.max.z) / 2 / tile)] ||= []).push(g); } return Object.values(m); };
    if (!nosolid) for (const g of [...this.g, ...this.glass, ...Object.values(this.ex).flat()]) { g.computeBoundingBox(); const b = g.boundingBox; if (b.min.y < 1.25 && b.max.y > .24) solids.push([level, b.min.x, b.min.z, b.max.x, b.max.z, b.min.y < .1 ? 1 : 0]); }
    for (const k in this.ex) for (const l of cut(this.ex[k])) o.add(new THREE.Mesh(mergeGeometries(l), inside_ ? matIn(k) : MATS[k])); this.ex = {};
    if (this.g.length) for (const l of cut(this.g)) { const m = new THREE.Mesh(mergeGeometries(l), mat); m.castShadow = m.receiveShadow = true; if (mat === surface) m.customDepthMaterial = cutDepth; o.add(m); }
    if (this.glass.length) { const m = new THREE.Mesh(mergeGeometries(this.glass), inside_ ? glassIn : glassMat); m.layers.set(1); o.add(m); } // скло малюється після людей
    this.g = []; this.glass = []; return o; }
}
/* Розріз будинків: усе вище за вибраний поверх зникає в шейдері, і всередину видно */
export const CUT = {rect: {value: Array.from({length: 14}, () => new THREE.Vector4(0, 0, 0, 0))}, top: {value: new Float32Array(14).fill(1e3)}};
const cuttable = m => { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.uniforms.uCr = CUT.rect; s.uniforms.uCt = CUT.top; s.vertexShader = 'varying vec3 vCw;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vec4 cq = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
  cq = instanceMatrix * cq;
  #endif
  vCw = (modelMatrix * cq).xyz;`); s.fragmentShader = 'varying vec3 vCw; uniform vec4 uCr[14]; uniform float uCt[14];\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  for (int i = 0; i < 14; i++) if (vCw.y > uCt[i] && vCw.x > uCr[i].x && vCw.z > uCr[i].y && vCw.x < uCr[i].z && vCw.z < uCr[i].w) discard;`); }; return m; };
const L_ = (c, e = '#000') => new THREE.MeshLambertMaterial({color: c, emissive: e, emissiveIntensity: 0}); export const MATS = {on: L_('#9fc3cb', '#ffa84e'), on2: L_('#86adb8', '#ffc574'), off: L_('#7ea4b0', '#31466b'), sky: L_('#b9d8dc', '#3b557c'), deep: L_('#5d8593', '#263a5c'), shop: L_('#b9d2d0', '#ffc67c'), head: new THREE.MeshBasicMaterial({color: '#fff'}), tail: new THREE.MeshBasicMaterial({color: '#b8352b'}), red: new THREE.MeshBasicMaterial({color: '#e0483a'}), green: new THREE.MeshBasicMaterial({color: '#58c472'}), red0: L_('#8a2f28')};
export const WAKE = Array.from({length: 9}, (_, i) => [5.6 + i * .33, [21.6, 22.3, 22.8, 23.2, 23.7, 24.3, 25.2, 27, 30][i]]); WAKE.forEach((_, i) => MATS['w' + i] = L_(i % 3 ? '#9fc3cb' : '#86adb8', i % 3 ? '#ffa84e' : '#ffc574')); // вікна, що гаснуть кожне у свій час
let B = new Batch();
for (const m of [surface, glassMat, ...Object.values(MATS)]) cuttable(m); export {cuttable};
const surfIn = new THREE.MeshLambertMaterial({vertexColors: true}), glassIn = glassMat.clone(), MI = {}, matIn = k => { if (!MI[k]) { MI[k] = MATS[k].clone(); MI[k].onBeforeCompile = () => {}; } return MI[k]; }; glassIn.onBeforeCompile = () => {}; let inside_ = false; // те, що всередині, розріз не чіпає
const cutDepth = cuttable(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}));
const box = (x, y, z, w, d, h, c, r = .035) => { const m = Math.min(w, d, h) / 2, g = r && m > .012 && !lite ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, m * .9)) : new THREE.BoxGeometry(w, h, d, 1, h > 1 ? 3 : 1, 1); g.translate(x + w / 2, z + h / 2, y + d / 2); B.put(g, c); };
const cyl = (x, y, z, r1, r2, h, c, seg = 16) => { const g = new THREE.CylinderGeometry(r2, r1, h, lite ? Math.min(seg, 9) : seg); g.translate(x, z + h / 2, y); B.put(g, c); };
const sph = (x, y, z, r, c, sx = 1, sy = 1, sz = 1, d = 12) => { if (lite) d = Math.min(d, 8); const g = new THREE.SphereGeometry(r, d, d * .7 | 0); g.scale(sx, sy, sz); g.translate(x, z, y); B.put(g, c, () => 1); };

/* ---------- Земля: її малюю пензлем згори на текстурі ---------- */
const S = lite ? 18 : 26, PX = S / 26, OFF = 26, SIZE = (N + OFF * 2) * S, paper = document.createElement('canvas'); paper.width = paper.height = SIZE; let T = paper.getContext('2d'); let ground;
const base = () => T.setTransform(S, 0, 0, S, OFF * S, OFF * S); base();
const ao = (x, y, w, h, a = .38, b = .35) => { T.save(); T.shadowColor = `rgba(38,30,28,${a})`; T.shadowBlur = b * S; T.shadowOffsetX = 9000; T.fillStyle = '#000'; T.fillRect(x - 9000 / S, y, w, h); T.restore(); };
const tone = (c, k) => { const q = col(c); q.offsetHSL(0, 0, k); return '#' + q.getHexString(); };
const dot = (x, y, r, f, k = 1, a = 0) => { T.fillStyle = f; T.beginPath(); T.ellipse(x, y, r, r * k, a, 0, TAU); T.fill(); };
function planks(x, y, w, h, c) { T.save(); T.beginPath(); T.rect(x, y, w, h); T.clip(); for (let v = y; v < y + h; v += .3) for (let u = x - R() * 2; u < x + w;) { const l = rr(1.5, 3.2); T.fillStyle = tone(c, rr(-.045, .04)); T.fillRect(u, v, l - .025, .278); T.strokeStyle = tone(c, -.085); T.lineWidth = .012; T.globalAlpha = .5; for (let g = 0; g < 3; g++) { const q = v + rr(.05, .24); T.beginPath(); T.moveTo(u + .1, q); T.bezierCurveTo(u + l * .3, q + rr(-.04, .04), u + l * .6, q + rr(-.04, .04), u + l - .1, q); T.stroke(); } T.globalAlpha = 1; u += l; } T.restore(); }
function tiles(x, y, w, h, a, b, s = .5) { for (let j = 0; j < h / s - .01; j++) for (let i = 0; i < w / s - .01; i++) { T.fillStyle = tone((i + j) % 2 && b ? b : a, rr(-.018, .018)); T.fillRect(x + i * s + .012, y + j * s + .012, s - .024, s - .024); } }
const under = (x, y, w, h, c) => { T.fillStyle = c; T.fillRect(x, y, w, h); };
function rug(x, y, w, h, a, b, c) { ao(x, y, w, h, .25, .1); under(x, y, w, h, a); T.fillStyle = b; T.fillRect(x + .14, y + .14, w - .28, h - .28); T.fillStyle = a; for (let q = y + .36; q < y + h - .3; q += .34) for (let u = x + .3; u < x + w - .3; u += .3) { T.beginPath(); T.moveTo(u, q + .1); T.lineTo(u + .13, q - .03); T.lineTo(u + .26, q + .1); T.lineTo(u + .13, q + .2); T.fill(); } T.strokeStyle = c; T.lineWidth = .05; T.strokeRect(x + .22, y + .22, w - .44, h - .44); T.strokeStyle = '#e9e2d2'; T.lineWidth = .025; for (let u = x + .05; u < x + w; u += .1) { T.beginPath(); T.moveTo(u, y - .1); T.lineTo(u, y); T.moveTo(u, y + h); T.lineTo(u, y + h + .1); T.stroke(); } }
const curve = pts => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), false, 'centripetal');
const paths = [];
function path(pts, w = .72) { const c = curve(pts), n = Math.ceil(c.getLength() * 3); for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); paths.push([p.x, p.z, w]); const x = Math.floor(p.x), y = Math.floor(p.z); if (inside(x, y) && !kindOf[at(x, y)]) kindOf[at(x, y)] = 3; } }

/* ---------- Меблі ---------- */
const OAK = '#c39a68', NUT = '#76533a', PINE = '#d9b482', LINEN = '#e9e2d3', STEEL = '#aeb8ba', INK = '#2f3234', WHITE = '#efede6', CLAY = '#a9603f', LEAF = '#5f7d45';
const shadowed = (x, y, w, h) => ao(x + .04, y + .04, w - .08, h - .08, .42, .22);
const books = (x, y, z, w, cs) => { let u = x; while (u < x + w - .05) { const t = rr(.045, .1), h = rr(.2, .32); box(u, y, z, t - .008, .2, h, cs[Math.floor(R() * cs.length)], .008); u += t; if (R() > .86) u += .12; } };
const BOOK = ['#7c3b32', '#33506b', '#c2a15c', '#55694f', '#d8d0bf', '#8a6d8c', '#2f3b45'];
function shelf(x, y, cs = BOOK, z = 1.75) { block(x, y); shadowed(x, y, 1, .45); box(x + .02, y + .02, 0, .05, .36, z, NUT, .01); box(x + .93, y + .02, 0, .05, .36, z, NUT, .01); box(x + .02, y + .01, 0, .96, .03, z, tone(NUT, -.05), .005); for (let q = .05; q < z; q += .42) { box(x + .04, y + .03, q, .92, .34, .04, NUT, .008); if (q < z - .3) books(x + .09, y + .12, q + .04, .82, cs); } }
function bed(x, y, c, w = 1.85) { block(x, y, 2, 3); shadowed(x, y, w, 2.8); box(x + .05, y + .03, .1, w, 2.75, .2, OAK); for (const [a, b] of [[.08, .1], [w - .06, .1], [.08, 2.65], [w - .06, 2.65]]) box(x + a, y + b, 0, .1, .1, .14, NUT, .02); box(x + .1, y + .08, .28, w - .1, 2.62, .2, WHITE, .08); box(x + .06, y + 1.02, .3, w - .02, 1.72, .25, c, .1); box(x + .06, y + .86, .4, w - .02, .34, .17, LINEN, .07); box(x + .2, y + .2, .46, .68, .45, .16, '#f6f4ee', .075); if (w > 1.5) box(x + w - .75, y + .2, .46, .68, .45, .16, '#f6f4ee', .075); box(x + .02, y - .02, 0, w + .06, .08, .95, OAK, .04); }
function sofa(x, y, c, n = 2) { block(x, y, 1, n); shadowed(x, y, .95, n); const d = tone(c, -.045); box(x + .06, y + .04, .1, .86, n - .08, .22, d, .06); box(x + .02, y + .04, .12, .26, n - .08, .68, c, .1); for (let i = 0; i < n; i++) { box(x + .27, y + .2 + i * (n - .4) / n, .3, .64, (n - .4) / n - .03, .17, c, .07); } box(x + .08, y + .02, .1, .84, .19, .46, c, .08); box(x + .08, y + n - .21, .1, .84, .19, .46, c, .08); box(x + .3, y + .26, .45, .14, .4, .34, LINEN, .07); }
function table(x, y, c = OAK) { block(x, y); ao(x + .1, y + .1, .8, .8, .3, .3); cyl(x + .5, y + .5, 0, .24, .06, .06, NUT); cyl(x + .5, y + .5, .05, .05, .04, .52, NUT, 8); cyl(x + .5, y + .5, .56, .46, .47, .05, c, 28); cyl(x + .36, y + .42, .61, .06, .07, .1, WHITE, 12); cyl(x + .66, y + .6, .61, .13, .14, .02, WHITE, 18); sph(x + .64, y + .6, .65, .05, '#b9793f', 1.3, .8, 1); }
function chair(x, y, dx = 1, dy = 0, c = NUT) { block(x, y, 1, 1, false); const a = x + .5 + dx * .1, b = y + .5 + dy * .1; for (const [u, v] of [[-.15, -.15], [.15, -.15], [-.15, .15], [.15, .15]]) cyl(a + u, b + v, 0, .022, .025, .36, c, 6); box(a - .2, b - .2, .35, .4, .4, .05, c, .02); dx ? box(a - dx * .2 - .025, b - .19, .4, .05, .38, .42, c, .02) : box(a - .19, b - dy * .2 - .025, .4, .38, .05, .42, c, .02); }
function desk(x, y, scr) { block(x, y, 2, 1); shadowed(x, y, 2, .85); box(x + .05, y + .1, .6, 1.9, .75, .05, PINE, .015); for (const u of [.1, 1.86]) for (const v of [.14, .76]) cyl(x + u, y + v, 0, .025, .03, .6, INK, 6); box(x + .62, y + .24, .68, .84, .035, .5, INK, .015); box(x + .65, y + .272, .71, .78, .01, .44, scr, 0); box(x + 1, y + .2, .64, .08, .1, .1, INK, .01); box(x + .74, y + .52, .65, .6, .2, .018, '#d6d6d0', .006); cyl(x + 1.68, y + .4, .65, .05, .055, .11, WHITE, 12); box(x + .16, y + .3, .65, .28, .36, .03, '#dcd5c5', .005); }
function counter(x, y, n, c, top = '#8b8175') { block(x, y, n, 1); shadowed(x, y, n, .75); box(x + .01, y + .04, 0, n - .02, .66, .68, c, .02); box(x - .01, y + .02, .68, n + .02, .73, .06, top, .015); for (let i = 0; i < n; i++) { box(x + i + .05, y + .695, .08, .9, .02, .54, tone(c, .03), .012); box(x + i + .4, y + .715, .54, .2, .02, .02, STEEL, 0); } }
function sink(x, y) { box(x + .22, y + .16, .735, .55, .4, .012, '#79868a', .02); cyl(x + .5, y + .14, .74, .018, .018, .22, STEEL, 6); box(x + .487, y + .14, .94, .026, .15, .024, STEEL, 0); }
function stove(x, y) { block(x, y); shadowed(x, y, 1, .75); box(x + .02, y + .04, 0, .96, .68, .73, WHITE, .025); box(x + .06, y + .08, .73, .88, .58, .015, INK, 0); for (const [a, b] of [[.28, .24], [.72, .24], [.28, .52], [.72, .52]]) cyl(x + a, y + b, .74, .1, .1, .02, '#565a5c', 14); box(x + .12, y + .715, .12, .76, .015, .38, '#4a5458', .01); cyl(x + .72, y + .24, .76, .13, .14, .15, CLAY, 16); }
function fridge(x, y) { block(x, y); shadowed(x, y, 1, .75); box(x + .06, y + .04, .03, .86, .7, 1.62, '#dfe3dd', .06); box(x + .07, y + .742, 1.08, .84, .008, .012, '#9ba39e', 0); box(x + .14, y + .74, .7, .03, .04, .28, STEEL, 0); }
function plant(x, y, k = 1) { block(x, y); ao(x + .25, y + .25, .5, .5, .4, .2); cyl(x + .5, y + .5, 0, .15, .21, .32, CLAY, 14); for (let i = 0; i < 15; i++) { const a = i * 2.4, h = .5 + i * .045 * k, r = .27 - i * .011; const g = new THREE.SphereGeometry(.13, 7, 5); g.scale(1, .28, .5); g.rotateZ(.5); g.rotateY(-a); g.translate(x + .5 + Math.cos(a) * r, h, y + .5 + Math.sin(a) * r); B.put(g, tone(LEAF, rr(-.05, .08)), () => 1); } cyl(x + .5, y + .5, .3, .03, .02, .5 * k, '#6b5136', 6); }
function tub(x, y) { block(x, y, 2, 1); shadowed(x, y, 1.9, .85); box(x + .06, y + .1, .04, 1.8, .74, .5, WHITE, .16); box(x + .2, y + .2, .53, 1.52, .54, .02, '#9cc3c6', .1); }
function toilet(x, y) { block(x, y); box(x + .3, y + .06, .3, .42, .18, .42, WHITE, .05); cyl(x + .51, y + .44, 0, .12, .19, .36, WHITE, 16); cyl(x + .51, y + .44, .36, .2, .2, .04, '#e2e0d8', 18); }
function oven(x, y) { block(x, y, 2, 1); shadowed(x, y, 2, 1); box(x + .03, y, 0, 1.94, .95, 1.15, '#9c5a42', .05); for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) box(x + .06 + i * .32 - (r % 2) * .08, y + .945, .06 + r * .22, .28, .02, .18, tone('#a5624a', rr(-.05, .05)), .008); box(x + .5, y + .95, .3, 1, .03, .46, '#2b2422', .05); box(x + .62, y + .965, .33, .76, .025, .1, '#e98a3a', .03); box(x + .6, y + .1, 1.15, .8, .6, 1.25, '#8f5240', .04); }
function bench(x, y) { block(x, y, 2, 1, false); ao(x + .05, y + .1, 1.9, .6, .3, .25); for (const u of [.18, 1.76]) { box(x + u, y + .14, 0, .06, .5, .36, INK, .01); box(x + u, y + .1, .3, .06, .06, .5, INK, .01); } for (const v of [.2, .36, .52]) box(x + .04, y + v, .36, 1.92, .13, .04, '#a5774c', .012); for (const q of [.5, .66]) box(x + .04, y + .08, q, 1.92, .04, .12, '#a5774c', .012); }
function lamp(x, y) { block(x, y); lamps.push([x + .5, y + .5]); cyl(x + .5, y + .5, 0, .12, .07, .12, INK, 10); cyl(x + .5, y + .5, .1, .035, .028, 1.9, INK, 8); cyl(x + .5, y + .5, 2, .1, .16, .04, INK, 10); cyl(x + .5, y + .5, 2.32, .2, .03, .12, INK, 10); bulbs.push([x + .5, 2.18, y + .5]); }
const bulbs = [];
function easel(x, y, art) { block(x, y); for (const [a, b] of [[.2, .7], [.8, .7], [.5, .25]]) { const g = new THREE.CylinderGeometry(.02, .025, 1.45, 6); g.rotateZ((.5 - a) * .45); g.rotateX((b - .5) * -.4); g.translate(x + mixn(a, .5, .4), .7, y + mixn(b, .45, .4)); B.put(g, OAK); } box(x + .16, y + .52, .55, .7, .04, .62, '#f3f0e6', .01); art.forEach((c, i) => box(x + .2, y + .561, .59 + i * .54 / art.length, .62, .006, .54 / art.length, c, 0)); }
function flowerbed(x, y, w, h, cs) { block(x, y, w, h, false); T.save(); T.shadowColor = '#4a3a2a'; T.shadowBlur = 8 * PX; T.fillStyle = '#5d4936'; T.beginPath(); T.roundRect(x + .08, y + .08, w - .16, h - .16, .25); T.fill(); T.restore(); for (let i = 0; i < w * h * 11; i++) { const a = x + rr(.18, w - .18), b = y + rr(.18, h - .18), z = rr(.16, .34); cyl(a, b, 0, .012, .01, z, LEAF, 4); sph(a, b, z, rr(.05, .085), cs[Math.floor(R() * cs.length)], 1, .7, 1, 6); if (i % 2) sph(a + .05, b, z * .45, .07, tone(LEAF, rr(-.04, .05)), 1, .5, 1, 5); } }
function sign() { return new THREE.Group(); } // вивіски лежать у signs

/* ---------- Будинки в розрізі ---------- */
const TALL = 1.95, LOW = .24, TH = .13;
/* Чотири стіни кімнати. Кожна є у двох виглядах: висока й низька. Ближчі до глядача стіни низькі, дальні високі, тому в кімнату видно з будь-якого боку.
   Третій вигляд, «дах», добудовує стіни догори й накриває кімнату: він потрібен, коли ходиш містом сам. */
const SIDE = {N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0]}, near_ = {N: 0, S: 1, W: 0, E: 1}; let WB = {}; export const walls = []; let fpWalls = false; const HIGH = 2.98;
const into = (k, f) => { const q = B; B = WB[k] ||= new Batch(); f(); B = q; };
export const onWall = (side, f) => into(side + 't', f); // те, що висить на стіні, зникає разом із нею
const seenSide = k => k === 'roof' ? fpWalls : fpWalls ? k[1] !== 'l' : near_[k[0]] ? k[1] === 'l' : k[1] !== 'l';
function hangWalls(g, mat) { const q = nosolid; for (const k in WB) { nosolid = q || !/^(Nt|Wt|Sl|El)$/.test(k); const o = WB[k].build(mat); nosolid = q; // стіна для ходьби одна, хоч виглядів у неї три
    o.userData.wall = k; o.visible = !!seenSide(k); g.add(o); walls.push(o); } WB = {}; }
export const wallBy = (o, k) => { o.userData.wall = k; o.visible = !!seenSide(k); walls.push(o); return o; }; // вивіски: 'Nt' видно разом із високою стіною, 'roof' лише на прогулянці
export function faceWalls(dx, dz, inside = false) { let ch = inside !== fpWalls; fpWalls = inside; for (const [a, b, v] of [['E', 'W', dx], ['S', 'N', dz]]) if (Math.abs(v) > .06) { const n = v > 0 ? 1 : 0; if (near_[a] !== n) { near_[a] = n; near_[b] = 1 - n; ch = true; } } if (!ch) return; for (const o of walls) o.visible = !!seenSide(o.userData.wall); env.dirty = true; shadowAt = -99; }
function wallCell(side, x, y, W_, H_, i, z, c, win, zz = 0) { // d: від внутрішнього боку стіни назовні
  const put = (u, v, w, h, cc = c, th = TH, d = 0) => side === 'N' ? box(x + i + u, y - d - th, v, w, th, h, cc, 0) : side === 'S' ? box(x + i + u, y + H_ + d, v, w, th, h, cc, 0) : side === 'W' ? box(x - d - th, y + i + u, v, th, w, h, cc, 0) : box(x + W_ + d, y + i + u, v, th, w, h, cc, 0);
  if (!win) { put(0, zz, 1, z - zz); if (!zz && z > 1) put(0, 0, 1, .1, tone(c, .06), .03, -.03); return; }
  put(0, 0, 1, .7); put(0, 1.62, 1, z - 1.62); put(0, .7, .1, .92); put(.9, .7, .1, .92); put(0, 0, 1, .1, tone(c, .06), .03, -.03); put(.08, .68, .84, .05, WHITE, .2, -.1); for (const u of [.1, .48, .86]) put(u, .7, .045, .92, WHITE, .06, .03); put(.1, 1.57, .8, .05, WHITE, .06, .03); put(.1, 1.14, .8, .03, WHITE, .05, .04);
  const H = side === 'N' || side === 'S', g = new THREE.BoxGeometry(H ? .8 : .02, .9, H ? .02 : .8), o = .07; g.translate(H ? x + i + .5 : side === 'W' ? x - o : x + W_ + o, 1.15, H ? side === 'N' ? y - o : y + H_ + o : y + i + .5); B.glass.push(g.toNonIndexed());
}
function shell(x, y, {wall, trim = '#6f5a49', wins = [], doors = [3], w: HW_ = HW, h: HH_ = HH, tall: TL = TALL}) {
  T.save(); T.shadowColor = 'rgba(40,40,25,.5)'; T.shadowBlur = 26 * PX; T.fillStyle = '#a89c89'; T.fillRect(x - .32, y - .32, HW_ + .64, HH_ + .64); T.restore(); // цоколь
  for (let j = 0; j < HH_; j++) for (let i = 0; i < HW_; i++) kindOf[at(x + i, y + j)] = 2; const facade = tone(wall, -.05);
  for (const i of doors) { kindOf[at(x + i, y + HH_)] = 3; box(x + i + .06, y + HH_ - .02, 0, .88, .5, .05, '#b7ab98', .02); for (const u of [-.05, .95]) box(x + i + u, y + HH_, 0, .1, TH, LOW + .1, trim, .01); T.fillStyle = '#6d5240'; T.fillRect(x + i + .18, y + HH_ - .55, .64, .4); }
  for (const s in SIDE) { const H = s === 'N' || s === 'S', n = H ? HW_ : HH_, gate = s === 'S' ? doors : [], cap = (z, h, e = .03) => H ? box(x - TH - .03, s === 'N' ? y - TH - .03 : y + HH_ - .03, z, HW_ + TH * 2 + .06, TH + .06, h, trim, .015) : box(s === 'W' ? x - TH - .03 : x + HW_ - .03, y - TH - .03, z, TH + .06, HH_ + TH * 2 + .06, h, trim, .015), ends = (z, h) => { for (const [a, b] of H ? [[x - TH, s === 'N' ? y - TH : y + HH_], [x + HW_, s === 'N' ? y - TH : y + HH_]] : [[s === 'W' ? x - TH : x + HW_, y - TH], [s === 'W' ? x - TH : x + HW_, y + HH_]]) box(a, b, z, TH, TH, h, wall, 0); };
    for (let i = 0; i < n; i++) if (!gate.includes(i)) edge.add((H ? 'h' : 'v') + (s === 'E' ? x + HW_ : x + (H ? i : 0)) + ',' + (s === 'S' ? y + HH_ : y + (H ? 0 : i)));
    into(s + 't', () => { for (let i = 0; i < n; i++) if (!gate.includes(i)) wallCell(s, x, y, HW_, HH_, i, TL, wall, wins.includes((H ? 'h' : 'v') + i) && !(s === 'S' && doors.some(d => Math.abs(d - i) < 1))); ends(0, TL); });
    into(s + 'T', () => cap(TL, .07));
    into(s + 'l', () => { for (let i = 0; i < n; i++) if (!gate.includes(i)) { wallCell(s, x, y, HW_, HH_, i, LOW, wall); H ? box(x + i, s === 'N' ? y - TH - .02 : y + HH_ - .02, LOW, 1, TH + .04, .04, trim, 0) : box(s === 'W' ? x - TH - .02 : x + HW_ - .02, y + i, LOW, TH + .04, 1, .04, trim, 0); } ends(0, LOW + .04); });
    into('roof', () => { for (let i = 0; i < n; i++) wallCell(s, x, y, HW_, HH_, i, HIGH, facade, 0, gate.includes(i) ? 2.45 : TL + .07); ends(TL + .07, HIGH - TL - .07); if (gate.length) for (const i of gate) for (const u of [-.04, .94]) box(x + i + u, y + HH_, LOW, .1, TH, 2.2, trim, 0); }); }
  into('roof', () => { box(x - .35, y - .35, HIGH, HW_ + .7, HH_ + .7, .2, tone(wall, .03), 0); box(x - .4, y - .4, HIGH + .1, HW_ + .8, HH_ + .8, .16, trim, .02); });
}
const seams = (x, y, w = HW, h = HH) => { ao(x, y - .3, w, .3, .5, .5); ao(x - .3, y, .3, h, .5, .5); };
function part(d, x, y, n, holes, c, z = .95) { for (let i = 0; i < n; i++) if (!holes.includes(i)) { const X = d === 'h' ? x + i : x, Y = d === 'h' ? y : y + i; edge.add(d + X + ',' + Y); if (d === 'h') { box(X, Y - .05, 0, 1, .1, z, c, 0); box(X - .01, Y - .065, z, 1.02, .13, .035, '#8d7763', 0); ao(X, Y - .08, 1, .16, .35, .25); } else { box(X - .05, Y, 0, .1, 1, z, c, 0); box(X - .065, Y - .01, z, .13, 1.02, .035, '#8d7763', 0); ao(X - .08, Y, .16, 1, .35, .25); } } }
const picture = (d, x, y, w, h, c) => onWall(d === 'h' ? 'N' : 'W', () => picture_(d, x, y, w, h, c)), picture_ = (d, x, y, w, h, c) => d === 'h' ? (box(x, y, 1.05, w, .04, h, NUT, .01), box(x + .05, y + .035, 1.1, w - .1, .015, h - .1, c, 0)) : (box(x, y, 1.05, .04, w, h, NUT, .01), box(x + .035, y + .05, 1.1, .015, w - .1, h - .1, c, 0));
const upper = (x, y, n, c) => onWall('N', () => { box(x, y, 1.18, n, .34, .5, c, .02); for (let i = 1; i < n * 2; i++) box(x + i * .5 - .005, y + .335, 1.2, .01, .012, .46, tone(c, -.1), 0); });

function cottage(x, y, id, o) { // дім на одного: вітальня з кухнею, спальня, ванна
  shell(x, y, {wall: o.wall, trim: o.trim, wins: ['h4', 'h9', 'v2', 'v5'], doors: o.doors || [3]}); planks(x, y, 6, 9, o.floor || '#b98f60'); planks(x + 6, y, 5, 5, '#c9a67a'); tiles(x + 6, y + 5, 5, 4, '#dfe0d8', o.tile || '#b9c8c4'); seams(x, y);
  part('v', x + 6, y, 9, [3], o.wall); part('h', x + 6, y + 5, 5, [1], o.wall);
  rug(x + 1.1, y + 5.9, 2.4, 2.3, ...o.rug); fridge(x, y); stove(x + 1, y); counter(x + 2, y, 2, o.kitchen); sink(x + 2, y); upper(x + 2, y, 2, o.kitchen); plant(x + 5, y); sofa(x, y + 6, o.cloth); picture('v', x, y + 6.5, .9, .6, o.art); table(x + 3, y + 3); chair(x + 2, y + 3); chair(x + 4, y + 3, -1);
  shelf(x + 7, y); bed(x + 9, y, o.quilt); rug(x + 7.6, y + 1.4, 1.2, 1.8, ...o.rug); tub(x + 9, y + 8); toilet(x + 10, y + 5); box(x + 8.6, y + 5.1, 0, .8, .5, .62, OAK, .03); box(x + 8.7, y + 5.14, .62, .6, .4, .1, WHITE, .05);
  room(x, y, 6, 9, id); room(x + 6, y, 5, 9, id);
  homes[id] = {id, x, y, lv: level, z: levels[level].z};
}

/* ---------- Дерева ---------- */
let rough = false;
function crown(b, list, dark, light, r) { let lo = 9, hi = 0; for (const p of list) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); } for (const [x, z, y, s = 1] of list) { const g = new THREE.IcosahedronGeometry(r * s * (rough ? 1.2 : 1), rough ? 0 : 1); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + (hash(Math.round(q.getX(i) * 40 + x * 90), Math.round(q.getY(i) * 40 + q.getZ(i) * 70)) - .5) * .22; q.setXYZ(i, q.getX(i) * k, q.getY(i) * k * .86, q.getZ(i) * k); } { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(q.getX(i) + x * .7, q.getY(i) + (z - (lo + hi) / 2) * .7, q.getZ(i) + y * .7).normalize(); n.setXYZ(i, v.x, v.y, v.z); } } const c = col(dark).lerp(col(light), clamp((z - lo) / (hi - lo + .01) * .8 + rr(-.12, .22), 0, 1)); g.translate(x, z, y); b.put(g, c, (a, h) => mixn(.8, 1.06, smooth(z - r, z + r, h))); } }
const cloud = (n, cx, cz, cy, rx, rz) => Array.from({length: n}, (_, i) => { const u = 1 - 2 * (i + .5) / n, a = i * 2.399, q = Math.sqrt(1 - u * u); return [cx + Math.cos(a) * q * rx, cz + u * rz, cy + Math.sin(a) * q * rx, rr(.8, 1.2)]; });
const trunk = (b, h, r, c, lean = 0) => { const g = new THREE.CylinderGeometry(r * .6, r, h, 7); g.translate(0, h / 2, 0); const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + lean * (q.getY(i) / h) ** 2); b.put(g, c); };
const TREES = {
  oak: b => { trunk(b, 1.5, .15, '#6a5038'); crown(b, [...cloud(20, 0, 2.1, 0, .72, .55), ...cloud(9, -.45, 1.7, .25, .4, .28), ...cloud(9, .45, 1.8, -.2, .42, .3)], '#3f5a2f', '#8ba055', .36); },
  linden: b => { trunk(b, 1.3, .11, '#77604a', .1); crown(b, cloud(26, .1, 2.05, 0, .6, .82), '#4d6b38', '#a2b566', .32); },
  birch: b => { trunk(b, 2.3, .07, '#ddd9cc', .16); crown(b, [...cloud(15, .1, 2.3, 0, .42, .72), ...cloud(7, .28, 1.75, .1, .3, .3)], '#6d8641', '#c3c26b', .23); },
  pine: b => { trunk(b, 2, .09, '#5c4431'); for (let k = 0; k < 5; k++) { const r = .82 - k * .15, l = []; for (let i = 0; i < 11 - k * 1.5; i++) { const a = i / (11 - k * 1.5) * TAU + k; l.push([Math.cos(a) * r * .72, .75 + k * .44, Math.sin(a) * r * .72, 1 - k * .1]); } crown(b, l, '#233f34', '#4d7156', .27); const g = new THREE.ConeGeometry(r * .8, .6, 9); g.translate(0, 1 + k * .44, 0); b.put(g, '#2c4a3b', () => 1); } crown(b, [[0, 3, 0, .7], [0, 3.2, 0, .45]], '#35584a', '#5d8264', .24); },
  cypress: b => { trunk(b, .6, .07, '#5c4431'); crown(b, cloud(24, 0, 1.75, 0, .24, 1.2), '#27422f', '#58764a', .2); },
  cherry: b => { trunk(b, 1.35, .1, '#5b4038', -.15); crown(b, [...cloud(22, -.1, 1.95, 0, .72, .46), ...cloud(7, .4, 1.6, .2, .35, .22)], '#b9788a', '#f0cdd2', .29); },
  apple: b => { trunk(b, 1.05, .11, '#6a4f3b', .12); crown(b, [...cloud(17, .05, 1.55, 0, .62, .4), ...cloud(6, -.4, 1.35, .2, .28, .18)], '#4f6b35', '#93a94f', .29); for (const [x, z, y] of cloud(15, .05, 1.5, 0, .84, .5)) { const g = new THREE.SphereGeometry(.075, 6, 5); g.translate(x, z, y); b.put(g, '#c4452f', () => 1); } },
  maple: b => { trunk(b, 1.5, .13, '#5f4634'); crown(b, [...cloud(18, 0, 2.05, 0, .68, .6), ...cloud(6, .4, 1.65, .2, .32, .22)], '#8a5a26', '#e0a640', .33); },
  shrub: b => crown(b, cloud(9, 0, .24, 0, .26, .14), '#46602f', '#8fa257', .2)
};
export const planted = []; const treeGeo = {}; const geoOf = (k, far = lite) => { const id = k + (far ? '~' : ''); if (!treeGeo[id]) { const b = new Batch(); rough = !!far; TREES[k](b); rough = false; treeGeo[id] = mergeGeometries(b.g); } return treeGeo[id]; };
const plantTree = (k, x, y, s = 1, hard = true) => { planted.push([k, x + rr(.3, .7), y + rr(.3, .7), s * rr(.9, 1.12)]); if (hard) block(x, y);  };

/* ---------- Збірка острова ---------- */
function paintLand() { const E = -OFF, F = N + OFF; T.fillStyle = '#8fa35c'; T.fillRect(E, E, F - E, F - E);
  for (let i = 0; i < 15000; i++) { const x = rr(E, F), y = rr(E, F), n = noise(x * .14 + 40, y * .14 + 40); T.globalAlpha = rr(.1, .3); dot(x, y, rr(.3, 1.3), n > .55 ? '#a9b468' : n < .35 ? '#6f8a4d' : '#839a55', rr(.5, 1), rr(0, 3)); } T.globalAlpha = 1;
  for (const [x, y, w, h, c, d] of FIELDS) { T.save(); T.shadowColor = '#6f7a42'; T.shadowBlur = 8 * PX; T.fillStyle = c; T.fillRect(x, y, w, h); T.restore(); T.fillStyle = d; for (let q = y + .3; q < y + h - .2; q += .9) T.fillRect(x + .2, q, w - .4, .42); } }
const FIELDS = [[-20, 52, 26, 12, '#c9a95a', '#b08d43'], [-14, 66, 24, 14, '#8a6b4a', '#6f8f4c'], [12, 64, 18, 18, '#a7b25c', '#8b9c48'], [54, 54, 20, 14, '#c9a95a', '#b08d43'], [64, 40, 20, 11, '#8a6b4a', '#7c9a50']];
function paintPaths() {
  const L = document.createElement('canvas'); L.width = L.height = SIZE; const l = L.getContext('2d'); l.setTransform(S, 0, 0, S, OFF * S, OFF * S); l.fillStyle = '#d3bf98'; for (const [x, y, w] of paths) { l.beginPath(); l.arc(x, y, w * (.82 + noise(x * 1.3, y * 1.3) * .36), 0, TAU); l.fill(); } // спершу вся стежка одним шаром, тоді м'який край
  T.save(); T.setTransform(1, 0, 0, 1, 0, 0); T.shadowColor = 'rgba(126,120,72,.9)'; T.shadowBlur = 13 * PX; T.drawImage(L, 0, 0); T.restore();
  for (const [x, y, w] of paths) { for (let i = 0; i < 5; i++) dot(x + rr(-w, w) * .8, y + rr(-w, w) * .8, rr(.03, .13), one(['rgba(228,212,176,.6)', 'rgba(176,154,114,.5)', 'rgba(205,184,143,.8)']), rr(.6, 1), rr(0, 3)); if (R() > .55) { const a = rr(0, TAU), q = w * rr(.85, 1.15); dot(x + Math.cos(a) * q, y + Math.sin(a) * q, rr(.05, .11), one(['#b7ada0', '#c9c0b0', '#9d958a']), .8, a); } }
}
const one = a => a[Math.floor(R() * a.length)];
function cobbles(cx, cy, rad) { T.save(); T.shadowColor = 'rgba(80,76,44,.7)'; T.shadowBlur = 14 * PX; dot(cx, cy, rad + .12, '#9a8f7f'); T.restore(); for (let r = .3; r < rad; r += .37) { const n = Math.max(5, Math.round(TAU * r / .46)), o = R(); for (let i = 0; i < n; i++) { const a0 = (i + o) / n * TAU + .02 / r, a1 = (i + 1 + o) / n * TAU - .02 / r; T.fillStyle = tone(Math.abs(r % 1.85 - .3) < .19 ? '#a8856b' : '#beb4a3', rr(-.05, .045)); T.beginPath(); T.arc(cx, cy, r + .17, a0, a1); T.arc(cx, cy, r - .17, a1, a0, true); T.closePath(); T.fill(); } } }

export function start(canvas) { renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'}); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.22; scene.matrixWorldAutoUpdate = false; } // місця всіх речей рахує render, один раз на кадр
export function finish() { scene.add(B.build(surface, 26)); hangWalls(scene, surface); const part_ = {}; for (const p of planted) (part_[lite ? p[0] + (p[1] / 32 | 0) + ',' + (p[2] / 32 | 0) : p[0]] ||= []).push(p); for (const l of Object.values(part_)) { const k = l[0][0], m = new THREE.InstancedMesh(geoOf(k), leafMat, l.length), o = new THREE.Object3D(), c = new THREE.Color(); l.forEach((p, i) => { const a = hash(p[1], p[2]), e = hash(p[2], p[1] + 3); o.position.set(p[1], p[4] || 0, p[2]); o.rotation.y = a * TAU; o.scale.set(p[3], p[3] * (.88 + e * .28), p[3]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(1 - e * .3, 1 - a * .16, 1 - e * .1 - a * .12)); }); m.castShadow = m.receiveShadow = true; scene.add(m); } for (const [k, x, y, , z] of planted) if (!z) solids.push([0, x - .16, y - .16, x + .16, y + .16]); terrain(); }
// поверх на висоті z: своя підлога-текстура і своя сітка меблів
export function deck(x, y, w, h, z, fn) { const kL = level; level = levels.push({x, y, w, h, z}) - 1; const kB = B, kT = T, kW = WB, r0 = rooms.length, kI = inside_; WB = {}; inside_ = true; const c = document.createElement('canvas'); c.width = w * S; c.height = h * S; B = new Batch(); T = c.getContext('2d'); T.setTransform(S, 0, 0, S, -x * S, -y * S); fn(); for (const r of rooms.slice(r0)) { r.z = z; r.lv = level; } const g = B.build(); hangWalls(g); WB = kW; g.position.y = z; scene.add(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({map: t, alphaTest: .5})); m.rotation.x = -Math.PI / 2; m.position.set(x + w / 2, z + .02, y + h / 2); m.receiveShadow = true; scene.add(m); Object.assign(levels[level], {show: [g, m], rooms: rooms.slice(r0)}); B = kB; T = kT; level = kL; inside_ = kI; return levels.length - 1; }
export function solo(fn) { const k = B, q = nosolid; nosolid = true; B = new Batch(); fn(); const g = B.build(); B = k; nosolid = q; return g; }
export function soloIn(fn) { const k = inside_; inside_ = true; const g = solo(fn); inside_ = k; return g; } // для речей у кімнатах: розріз будинку їх не ховає
export const lv = () => level;
export const pond = new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({color: '#5f979b'})), beacon = new THREE.Group();
function stone(x, y, r, z = 0) { const g = new THREE.IcosahedronGeometry(r, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + (hash(Math.round(q.getX(i) / r * 9), Math.round(q.getY(i) / r * 9 + q.getZ(i) / r * 17) + x) - .5) * .4; q.setXYZ(i, q.getX(i) * k * 1.15, q.getY(i) * k * .72, q.getZ(i) * k); } g.computeVertexNormals(); g.translate(x, z + r * .25, y); B.put(g, tone(one(['#8f8a80', '#a19a8d', '#7d7a74']), rr(-.05, .04)), (a, h) => mixn(.7, 1.05, smooth(-.4, .4, h))); }
function meadow(onPath) { // трава й польові квіти
  const g = new THREE.ConeGeometry(.035, .24, 3); g.translate(0, .1, 0); const b = new Batch(); for (const [a, x, y] of [[.35, 0, 0], [-.35, .05, .03], [0, -.04, .05]]) { const q = g.clone(); q.rotateZ(a); q.translate(x, 0, y); b.put(q, '#ffffff', (u, h) => mixn(.7, 1.1, h * 4)); } const tuft = mergeGeometries(b.g), list = [], fl = [];
  for (let i = 0; i < 16000 && list.length < 4200; i++) { const x = rr(-20, 84), y = rr(-20, 84), n = noise(x * .3, y * .3); if ((inside(Math.floor(x), Math.floor(y)) && kindOf[at(Math.floor(x), Math.floor(y))]) || FIELDS.some(f => x > f[0] && x < f[0] + f[2] && y > f[1] && y < f[1] + f[3]) || Math.hypot(x - 42.6, y - 36.4) < 3.4 || near(x, y, .5) || n < .3 || onPath(x, y, .8)) continue; list.push([x, y]); if (n > .66 && R() > .62) fl.push([x, y]); }
  const o = new THREE.Object3D(), put = (geo, mat, l, f) => { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((p, i) => { f(p, o); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col(p[2])); }); m.receiveShadow = true; scene.add(m); return m; };
  put(tuft, leafMat, list.map(([x, y]) => [x, y, tone(noise(x * .16, y * .16) > .5 ? '#96a158' : '#6f8546', rr(-.05, .06))]), (p, o) => { o.position.set(p[0], 0, p[1]); o.rotation.y = R() * 6; o.scale.setScalar(rr(.7, 1.5)); }); const s = new THREE.SphereGeometry(.055, 6, 4); s.scale(1, .6, 1); put(s, new THREE.MeshLambertMaterial(), fl.map(([x, y]) => [x, y, noise(x * .1, y * .1) > .5 ? one(['#efe7d2', '#e2c25c']) : one(['#b98aa8', '#efe7d2', '#c86a55'])]), (p, o) => { o.position.set(p[0], rr(.16, .28), p[1]); o.rotation.set(0, 0, 0); o.scale.setScalar(rr(.8, 1.3)); }); }
/* Сніг і калюжі: скільки снігу лежить (sn), скільки на дорогах (rd), як мокро (wet). Сніг сходить клаптями, а не весь разом */
const px1 = c => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; };
export const wx = {sn: {value: 0}, rd: {value: 0}, wet: {value: 0}, L: {value: px1([0, 0, 0, 0])}, M: {value: px1([255, 255, 255, 255])}};
export const COVER = `
uniform float uSn;
float h_(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h_(i), h_(i + vec2(1., 0.)), f.x), mix(h_(i + vec2(0., 1.)), h_(i + vec2(1., 1.)), f.x), f.y); }
float patch_(vec2 p) { return .15 + .7 * (n_(p * .33) * .62 + n_(p * 1.7 + 9.) * .38); }
float cover(vec2 p, float k) { float n = patch_(p); return smoothstep(n - .02, n + .16, k * 1.02); }
`;
const LAY = 'vec4 sl = texture2D(uL, (q - vec2(-26.)) / 148.); if (sl.a > .01) { vec3 sc = pow(sl.rgb / sl.a, vec3(2.2)); diffuseColor.rgb = mix(diffuseColor.rgb, sc, min(1., sl.a * 1.15) * cover(q, uSn) * out_); }', BAND = 'float rd = max(max(step(8., q.x) * step(q.x, 14.), step(58., q.x) * step(q.x, 66.)), step(104., q.x) * step(q.x, 110.)), rb = max(max(step(10., q.y) * step(q.y, 16.), step(46., q.y) * step(q.y, 57.)), step(90., q.y) * step(q.y, 96.)); rd = max(rd, max(step(85., q.x) * step(q.x, 103.6) * step(74.6, q.y) * step(q.y, 87.), step(5.8, q.x) * step(q.x, 8.) * step(60.7, q.y) * step(q.y, 84.6)) * .8); float across = rb > .5 ? q.y : q.x;';
/* road: 0 двір і тротуари (дорога там, де їй належить), 1 суцільна дорога за містом, 2 поле */
export function weathered(m, road = 0) { const prev = m.onBeforeCompile; m.customProgramCacheKey = () => 'wx' + road; m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.uniforms.uSn = wx.sn; s.uniforms.uRd = wx.rd; s.uniforms.uWet = wx.wet; s.uniforms.uL = wx.L; s.uniforms.uM = wx.M; if (m.userData.bare) s.uniforms.uBare = {value: m.userData.bare};
  s.vertexShader = 'varying vec2 vQ;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vQ = (modelMatrix * vec4(transformed, 1.)).xz;');
  s.fragmentShader = 'varying vec2 vQ; uniform sampler2D uL, uM' + (road === 2 ? ', uBare' : '') + '; uniform float uRd, uWet;' + COVER + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 q = vQ; ${road === 2 ? 'diffuseColor.rgb = mix(texture2D(uBare, vMapUv).rgb, diffuseColor.rgb, cover(q * .3, uSn)); float dry = 1. - uWet * .16; diffuseColor.rgb *= dry;' : `${road ? 'float out_ = 1., rd = 1., rb = 0., across = mod(q.x, 1000.);' : 'float out_ = texture2D(uM, (q - vec2(-26.)) / 148.).r;' + BAND}
  ${env.winter && !road ? 'float gr = smoothstep(.01, .1, diffuseColor.g - max(diffuseColor.r, diffuseColor.b * 1.6)) * out_; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .235, .13) * (.6 + diffuseColor.g * 1.3), gr * .75);' : ''}
  float w = uWet * out_; diffuseColor.rgb *= 1. - w * .22; float pd = smoothstep(.86 - w * .17, .89 - w * .17, n_(q * .42 + 31.) * .75 + n_(q * 1.9) * .25) * step(.06, w); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .31, .39), pd * .72);
  ${road ? '' : LAY}
  float tr = .62 + .38 * smoothstep(.1, .5, abs(fract(across / 1.4) - .5)); float on_ = max(rd, rb) * cover(q * vec2(1.3, 1.3) + 40., uRd) * tr * out_; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .66, .74), on_ * .9);`} }`); }; return m; }
function terrain() { ground = new THREE.CanvasTexture(paper); ground.colorSpace = THREE.SRGBColorSpace; ground.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(N + OFF * 2, N + OFF * 2), weathered(new THREE.MeshLambertMaterial({map: ground}))); m.rotation.x = -Math.PI / 2; m.position.set(C, 0, C); m.receiveShadow = true; scene.add(m); }

/* ---------- Світло за годинником ---------- */
let sun, sky; export const roomLights = []; let glow;
const KEYS = [ // година, сонце, сила, небо, земля, сила
  [0, '#9db6e6', 1.15, '#6076ad', '#33405c', 1.55], [5, '#8ea2d0', .75, '#4f5f90', '#262b3c', .85], [6.6, '#ffb58c', 1.9, '#bcb6d2', '#6d5d58', 1.15], [9, '#ffefd6', 3, '#cfe0ea', '#8c8a6c', 1.35], [13, '#fff8ea', 3.2, '#d3e5ee', '#92906f', 1.4], [17, '#ffe2b6', 3, '#d3dae0', '#8a7f68', 1.25], [19.2, '#ffb27c', 3.3, '#d9bccb', '#8a6d6c', 1.9], [20.6, '#c58aa0', 1.5, '#8d80b4', '#4c4560', 1.7], [22, '#9db6e6', 1.15, '#6076ad', '#33405c', 1.55], [24, '#9db6e6', 1.15, '#6076ad', '#33405c', 1.55]];
export const nightAt = t => t < 5 ? 1 : t < 7 ? 1 - (t - 5) / 2 : t < 18.6 ? 0 : t < 21 ? (t - 18.6) / 2.4 : 1;
export const neon = [];
export function lights() {
  sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 2048 : 4096); const q = sun.shadow.camera; q.left = q.bottom = -76; q.right = q.top = 76; q.near = 5; q.far = 300; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 1; sun.target.position.set(C, 0, C); scene.add(sun, sun.target); sky = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(sky); for (const l of [sun, sky]) l.layers.enable(1); renderer.shadowMap.autoUpdate = false;
  for (const r of rooms) addRoomLight(r);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), G = g.createRadialGradient(64, 64, 0, 64, 64, 64); G.addColorStop(0, 'rgba(255,196,110,.95)'); G.addColorStop(.35, 'rgba(255,170,84,.36)'); G.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = G; g.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace; glow = new THREE.Group(); scene.add(glow); lamps.forEach(addGlow); bulbs.length = 0;
}
export let glowTex; const bulbGeo = new THREE.SphereGeometry(.13, 12, 8), bulbMat = new THREE.MeshBasicMaterial({fog: false, color: '#fff2cf'});
export function addGlow([x, y, z = 2.18, r = 6.4, gz = .06, bulb = 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r), new THREE.MeshBasicMaterial({map: glowTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending})); m.rotation.x = -Math.PI / 2; m.position.set(x, gz, y); glow.add(m); if (!bulb) return m; const b = new THREE.Mesh(bulbGeo, bulbMat); b.position.set(x, z, y); scene.add(b); const h = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending})); h.scale.setScalar(2.1); h.position.set(x, z, y); h.material.opacity = 0; h.userData.halo = 1; glow.add(h); }
function addRoomLight(r) { const l = new THREE.PointLight('#ffb765', 0, Math.max(r.w, r.h) * 1.05, 1.1); l.position.set(r.x + r.w / 2, 1.75 + (r.z || 0), r.y + r.h / 2); l.userData = r; l.layers.enable(1); scene.add(l); roomLights.push(l); }
const A = col('#000'), Q = col('#000');
let shadowAt = -99;
/* Будинки з поверхами: cut — який поверх відкрито, n + 1 — верх */
export const houses = []; export const shown = lv => { const l = levels[lv]; return !l || l.b == null || houses[l.b].cut === l.k; };
export function cut(i, k) { const h = houses[i]; k = clamp(k, 1, h.n + 1); if (h.cut === k) return; h.cut = k; CUT.top.value[i] = k > h.n ? 1e3 : k === 1 ? .04 : (k - 1) * h.fh + .01; for (const l of levels) if (l.b === i) for (const o of l.show) o.visible = l.k === k; for (const m of h.signs) m.visible = m.position.y < CUT.top.value[i]; const R_ = levels.filter(l => l.b === i && l.k === k).flatMap(l => l.rooms); h.lights.forEach((l, j) => { const r = R_[j] || {none: 1, x: h.x, y: h.y, w: 1, h: 1}; l.userData = r; l.intensity = 0; l.distance = Math.max(r.w, r.h) * 1.05; l.position.set(r.x + r.w / 2, 1.75 + (r.z || 0), r.y + r.h / 2); }); shadowAt = -99; env.dirty = true; }
export const env = {cloud: 0, power: 1, sunAt: new THREE.Vector3(1, 1, 1), n: 0, dirty: true, up: 1, dx: 0, dy: 0}; const SHORT = [[0, 0], [6.8, 5], [8.6, 7.4], [12, 12.5], [14.6, 17], [15.9, 19.2], [16.9, 20.8], [18, 22], [24, 24]]; const sunT = t => { if (!env.winter) return t; let i = 1; while (SHORT[i][0] < t) i++; const [a, u] = SHORT[i - 1], [b, w] = SHORT[i]; return u + (w - u) * (t - a) / (b - a); }; // узимку день короткий
export function light(clockT, dt, isLit) {
  const t = sunT(clockT); time.value += dt; let i = 1; while (KEYS[i][0] < t) i++; const a = KEYS[i - 1], b = KEYS[i], k = (t - a[0]) / (b[0] - a[0]), mixc = (o, n) => o.copy(A.set(a[n])).lerp(Q.set(b[n]), k), num = n => mixn(a[n], b[n], k), n = env.n = nightAt(t), wet = env.cloud, pw = env.power;
  mixc(sun.color, 1); sun.intensity = num(2) * (1 - wet * .6); mixc(sky.color, 3); mixc(sky.groundColor, 4); sky.intensity = num(5) * (1 + wet * .12);
  const day = clamp((t - 6) / 14, 0, 1), th = n > .97 ? .85 : mixn(-.12, Math.PI / 2 + .12, day), up = n > .97 ? 1.25 : .42 + Math.sin(day * Math.PI) * .95, key = th * 9 + up; env.up = up; env.dx = -Math.cos(th); env.dy = -Math.sin(th);
  if (Math.abs(key - shadowAt) > .06) { shadowAt = key; sun.position.set(C + Math.cos(th) * 110, up * 110, C + Math.sin(th) * 110); renderer.shadowMap.needsUpdate = true; env.dirty = true; } // тіні будинків перемальовуються, лише коли сонце зсунулося
  for (const l of roomLights) { const w = (isLit(l.userData) ? n * 12 * pw : 0) - l.intensity; if (Math.abs(w) > .05) { l.intensity += w * Math.min(1, dt * 4); env.dirty = true; } } for (const m of glow.children) m.material.opacity = n * pw * (m.userData.halo ? .75 : .62); bulbMat.color.set('#ffe2a4').multiplyScalar(.35 + (.2 + n * .45) * pw + (1 - n) * .3); pond.material.color.set(pond.userData.c || '#6bb3ad'); glassMat.emissiveIntensity = .12 + n * .1;
  for (const k of ['on', 'on2']) MATS[k].emissiveIntensity = n * .8 * pw; MATS.shop.emissiveIntensity = .1 + n * .62 * pw * (clockT > 23.5 || clockT < 5.5 ? .35 : 1); for (const k of ['off', 'sky', 'deep']) MATS[k].emissiveIntensity = n * .35; const T24 = clockT < 5 ? clockT + 24 : clockT; WAKE.forEach(([on, off], i) => { const q = T24 > on && T24 < off ? pw : 0; MATS['w' + i].emissiveIntensity = n * (.18 + .62 * q); MATS['w' + i].emissive.set(q > .5 ? i % 3 ? '#ffa84e' : '#ffc574' : '#31466b'); }); MATS.head.color.set('#fff0c8').multiplyScalar(.8 + n * .5); MATS.tail.color.set('#c23a2e').multiplyScalar(.8 + n * .6); for (const k in MI) if (MI[k].emissive) { MI[k].emissive.copy(MATS[k].emissive); MI[k].emissiveIntensity = MATS[k].emissiveIntensity; } for (const m of neon) m.material.color.setScalar((.86 + n * .22) * (.3 + .7 * pw));
}

/* ---------- Зміни, які роблять жителі ---------- */
const lit = o => { scene.add(o); refresh(); return o; };
export const redraw = () => { env.dirty = true; shadowAt = -99; }; // щось стало чи поїхало: перемалювати нерухоме й тіні, землю не чіпати
export const refresh = () => { ground.needsUpdate = true; env.dirty = true; shadowAt = -99; };
export const flush = () => { const g = B.build(); hangWalls(g); scene.add(g); refresh(); return g; };
export const put = {
  tree(x, y) { block(x, y); const m = new THREE.Mesh(geoOf(one(['oak', 'linden', 'birch', 'cherry'])), leafMat); m.position.set(x + .5, 0, y + .5); m.scale.setScalar(.95); m.castShadow = m.receiveShadow = true; dot(x + .5, y + .5, .7, 'rgba(40,46,22,.28)'); return lit(m); },
  flowers(x, y) { flowerbed(x, y, 1, 1, ['#c96f7c', '#e8dccb', '#d8a640', '#8d6b93']); return lit(B.build()); }, bench(x, y) { bench(x, y); return lit(B.build()); }, lamp(x, y) { lamp(x, y); addGlow([x + .5, y + .5]); return lit(B.build()); }
};

/*PEOPLE*/
/* ---------- Камера й показ ---------- */
export const view = {x: C, y: C, z: .8, a: 0, t: Math.PI / 6}, TILT = [.3, 1.35]; // a: поворот довкола, t: нахил; типово 45° і 30°, тоді похилі лінії йдуть рівно «два пікселі вбік, один угору»
const DIR = new THREE.Vector3(), RIGHT = new THREE.Vector3(), UP = new THREE.Vector3();
const axes = () => { const a = Math.PI / 4 + view.a, c = Math.cos(view.t); DIR.set(c * Math.cos(a), Math.sin(view.t), c * Math.sin(a)); RIGHT.set(Math.sin(a), 0, -Math.cos(a)); UP.crossVectors(DIR, RIGHT).normalize(); }; axes();
export let BW = 1, BH = 1, pixel = true; let VW = 1, VH = 1, span = 64, texel = .05, rt = null, eco = false;
const FAR = lite ? 125 : 300, post = new THREE.ShaderMaterial({uniforms: {c: {value: null}, d: {value: null}, one: {value: new THREE.Vector2()}, thr: {value: 1}, px: {value: 1}, fp: {value: 0}}, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `
  varying vec2 v; uniform sampler2D c, d; uniform vec2 one; uniform float thr, px, fp;
  float z(vec2 o){ float q = texture2D(d, clamp(v + o * one, one * .5, 1. - one * .5)).x; return fp > .5 ? ${(.12 * FAR).toFixed(3)} / (${FAR.toFixed(1)} - q * ${(FAR - .12).toFixed(2)}) : q * 899.; } // .12 і FAR: ближня й дальня межі прогулянки
  float bayer(vec2 p){ ivec2 q = ivec2(mod(p, 4.)); int i = q.x + q.y * 4; float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return m[i] / 16. - .47; }
  void main(){
    gl_FragColor = vec4(texture2D(c, v).rgb, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    if (px < .5) return;
    float a = z(vec2(0.)), far = max(max(z(vec2(1.,0.)), z(vec2(-1.,0.))), max(z(vec2(0.,1.)), z(vec2(0.,-1.)))) - a; // сусід значно далі: тут проходить контур
    vec3 s = gl_FragColor.rgb; if (far > (fp > .5 ? thr + a * .05 : thr)) s *= vec3(.47, .44, .53);
    float y = dot(s, vec3(.299, .587, .114)); s = mix(vec3(y), s, 1.12); vec3 k = floor((s - y) * 30. + .5) / 30.; y = floor(y * 30. + .5 + bayer(gl_FragCoord.xy) * .75) / 30.; // обмежена палітра з легким зерном
    gl_FragColor = vec4(y + k, 1.);
  }`}); const screenQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post), flat2 = new THREE.Scene(); screenQuad.frustumCulled = false; flat2.add(screenQuad);
export function size(w, h, wantPixel) {
  const D = devicePixelRatio || 1; pixel = wantPixel; const px = pixel ? Math.max(2, Math.round(h * D / 720)) : eco ? 1.6 : 1; BW = Math.ceil(w * D / px); BH = Math.ceil(h * D / px); VW = BW * px / D; VH = BH * px / D;
  renderer.setPixelRatio(1); renderer.setSize(BW, BH, false); Object.assign(renderer.domElement.style, {width: VW + 'px', height: VH + 'px', imageRendering: pixel ? 'pixelated' : 'auto'});
  const mk = m => { const q = new THREE.WebGLRenderTarget(BW + m * 2, BH + m * 2, {type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter}); q.depthTexture = new THREE.DepthTexture(BW + m * 2, BH + m * 2, THREE.UnsignedIntType); return q; }; MG = Math.ceil(BW * (lite ? .2 : .1)); rt?.dispose(); rtS?.dispose(); rt = mk(0); rtS = mk(MG); lastAim = ''; copy.uniforms.c.value = rtS.texture; copy.uniforms.d.value = rtS.depthTexture; post.uniforms.px.value = pixel ? 1 : 0; { post.uniforms.c.value = rt.texture; post.uniforms.d.value = rt.depthTexture; post.uniforms.one.value.set(1 / BW, 1 / BH); } camO ||= new THREE.OrthographicCamera(); camP ||= new THREE.PerspectiveCamera(64, 1, .12, FAR); camera = fp.on ? camP : camO; aim(); return [VW, VH];
}
let camO = null, camP = null, camS = null, MG = 0, pa = 0, pb = 0; // camS дивиться з запасом MG пікселів навколо, щоб під час руху камери не перемальовувати місто щокадру
const lens = (c, m) => { const h = texel / 2; c.left = -(BW + m * 2) * h; c.right = -c.left; c.top = (BH + m * 2) * h; c.bottom = -c.top; c.near = 1; c.far = 900; }, put_ = c => { const p = c.position.set(0, 0, 0).addScaledVector(RIGHT, pa * texel).addScaledVector(UP, pb * texel).addScaledVector(DIR, C * (DIR.x + DIR.z)), q = p.clone(); p.addScaledVector(DIR, 400); c.up.set(0, 1, 0); c.lookAt(q); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
/* Прогулянка: дивимося очима. a: куди дивишся (0 це x+), p: голова вгору чи вниз */
export const fp = {on: false, x: C, y: C, z: 2, a: 0, p: 0}; const skyC = new THREE.Color(), SKYD = col('#9fc4de'), SKYG = col('#8d9db0'), SKYN = col('#131c38'), SKYE = col('#d99a7c'); let fog = null;
export function walk(on) { if (on === fp.on) return; fp.on = on; camera = on ? camP : camO; fog ||= new THREE.Fog('#fff', lite ? 34 : 45, lite ? 118 : 210); scene.fog = on ? fog : null; post.uniforms.fp.value = on ? 1 : 0; if (!on) renderer.setClearColor(0, 1); lastAim = ''; env.dirty = true; aim(); }
function eyes() { camP.aspect = BW / BH; camP.fov = BW > BH ? 62 : 78; camP.position.set(fp.x, fp.z, fp.y); camP.up.set(0, 1, 0); camP.lookAt(fp.x + Math.cos(fp.a) * Math.cos(fp.p), fp.z + Math.sin(fp.p), fp.y + Math.sin(fp.a) * Math.cos(fp.p)); camP.updateProjectionMatrix(); camP.updateMatrixWorld(); post.uniforms.thr.value = .22; faceWalls(0, 0, true); const n = env.n, e = Math.max(0, 1 - Math.abs(n - .45) / .45) * (1 - env.cloud); skyC.copy(SKYD).lerp(SKYG, Math.min(1, env.cloud)).lerp(SKYE, e * .55).lerp(SKYN, n * n); if (fp.in) skyC.set('#d8cdb8').multiplyScalar(1 - n * .72); fog.color.copy(skyC); renderer.setClearColor(skyC, 1); }
export function aim() {
  if (fp.on) return eyes();
  span = VW < VH ? 40 * VW / VH : Math.max(64, 36 * VW / VH); texel = span / view.z / BW; axes(); faceWalls(DIR.x, DIR.z); lens(camera, 0);
  pa = Math.round((view.x * RIGHT.x + view.y * RIGHT.z) / texel); pb = Math.round((view.x * UP.x + view.y * UP.z) / texel); // зсув лише на цілі пікселі, щоб картинка не мерехтіла
  put_(camera); post.uniforms.thr.value = clamp(texel * 17, .3, 1.3);
}
const V = new THREE.Vector3(); export const screen = (x, h, y) => { V.set(x, h, y); if (fp.on && (x - fp.x) * Math.cos(fp.a) * Math.cos(fp.p) + (h - fp.z) * Math.sin(fp.p) + (y - fp.y) * Math.sin(fp.a) * Math.cos(fp.p) < .2) return [-9999, -9999]; V.project(camera); return [(V.x + 1) / 2 * VW, (1 - V.y) / 2 * VH]; };
export const eye = () => DIR; export const toward = (x, z, y) => fp.on ? -Math.hypot(x - fp.x, z - fp.z, y - fp.y) : DIR.x * x + DIR.y * z + DIR.z * y; // що більше, то ближче до глядача
export const unitAt = (x, z, y) => fp.on ? VH / 2 / Math.tan(camP.fov * Math.PI / 360) / Math.max(.4, Math.hypot(x - fp.x, z - fp.z, y - fp.y)) : unit(); // скільки точок екрана займає одиниця міста саме там
export const wide = () => fp.on ? 0 : span / view.z; export const unit = () => VW / (span / view.z), scale = () => BW / VW;
/* Зсув на екрані (праворуч, угору) в одиницях міста → зсув на землі */
export const slide = (r, u) => { const s = u / Math.sin(view.t), n = Math.hypot(DIR.x, DIR.z) || 1; return [RIGHT.x * r - DIR.x / n * s, RIGHT.z * r - DIR.z / n * s]; };
export const hold = (x0 = view.x, y0 = view.y) => { const w = span / view.z / 2, h = Math.min(w * VH / VW / Math.sin(view.t), w * 2), far = (v, r, o, c) => { const k = Math.max(8, 72 - r * .62), a = Math.min(c - k, o), b = Math.max(c + k, o); return clamp(v, a, b); }, m = (w + h) / 2; view.x = far(view.x, m, x0, 47); view.y = far(view.y, m, y0, 50); }; // що далі відсунув, то ближче до середини: місто не тікає з екрана. Хто вже далеко (озеро, хутір), того не смикає, лише не пускає далі
export function pan(dx, dy) { const u = unit(), [a, b] = slide(-dx / u, dy / u), x = view.x, y = view.y; view.x += a; view.y += b; hold(x, y); aim(); }
export function turn(da, dt) { view.a = (view.a + da) % TAU; view.t = clamp(view.t + dt, ...TILT); aim(); }
/* Показ у два шари: нерухоме місто лежить у своєму буфері й перемальовується зрідка, а щокадру додаються лише люди й машини */
let rtS = null, lastAim = '', staticAt = 0, sa = 0, sb = 0;
const copy = new THREE.ShaderMaterial({uniforms: {c: {value: null}, d: {value: null}, k: {value: 1}, o: {value: new THREE.Vector2()}, n: {value: new THREE.Vector2()}}, depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float k; uniform vec2 o, n; uniform sampler2D c, d; void main(){ vec2 v = (gl_FragCoord.xy * k + o) / n; gl_FragColor = texture2D(c, v); gl_FragDepth = texture2D(d, v).x; }'}), copyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy), flat1 = new THREE.Scene(); copyQuad.frustumCulled = false; flat1.add(copyQuad);
export const stats = {static: 0, frames: 0}; export const quality = {sway: lite ? 2000 : 140, gap: lite ? 250 : 60, light: 1}; let texS = 1, spinK = '', texAt = 0, texWas = 0;
export function render(now = performance.now()) {
  if (lite) nearLamps(now); scene.updateMatrixWorld();
  if (fp.on) { stats.frames++; env.dirty = false; renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.autoClear = false; camera.layers.set(1); renderer.render(scene, camera); camera.layers.set(0); renderer.setRenderTarget(null); renderer.render(flat2, camO); renderer.autoClear = true; return; }
  const sk = view.a.toFixed(4) + view.t.toFixed(4) + BW + 'x' + BH, key = view.z.toFixed(4) + sk; let moved = key !== lastAim || Math.abs(pa - sa) > MG || Math.abs(pb - sb) > MG;
  if (lite && moved && lastAim) { // щипок: готову картинку розтягуємо, а місто перемальовуємо, коли пальці спинилися або видно край. Поворот: не частіше, ніж телефон устигає
    if (texel !== texWas) { texWas = texel; texAt = now; } const out = (p, s, n) => Math.abs(p * texel - s * texS) > (n / 2 + MG) * texS - n / 2 * texel;
    if (sk === spinK) { if (!out(pa, sa, BW) && !out(pb, sb, BH)) moved = texel !== texS && (now - texAt > 140 || now - staticAt > 600); } else if (now - staticAt < 45) return; }
  stats.frames++;
  if (moved || (env.dirty && now - staticAt > quality.gap) || now - staticAt > quality.sway) { lastAim = key; spinK = sk; texS = texel; staticAt = now; env.dirty = false; stats.static++; sa = pa; sb = pb; camS ||= new THREE.OrthographicCamera(); lens(camS, MG); put_(camS); renderer.autoClear = true; renderer.setRenderTarget(rtS); renderer.render(scene, camS); }
  const zk = texel / texS; copy.uniforms.k.value = zk; copy.uniforms.o.value.set(MG + BW / 2 - sa + (pa - BW / 2) * zk, MG + BH / 2 - sb + (pb - BH / 2) * zk); copy.uniforms.n.value.set(BW + MG * 2, BH + MG * 2);
  renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(flat1, camera); camera.layers.set(1); renderer.render(scene, camera); camera.layers.set(0);
  renderer.setRenderTarget(null); renderer.render(flat2, camera); renderer.autoClear = true;
}
/* На телефоні світять не всі сорок ламп: удень жодна, вночі NEAR найближчих до середини екрана. Кількість стала, бо від неї залежить шейдер */
const NEAR = 20; let nearAt = -1e9; function nearLamps(now) { if (now - nearAt < 400) return; nearAt = now; const x = fp.on ? fp.x : view.x, y = fp.on ? fp.y : view.y, on = env.n > 0, l = on ? [...roomLights].sort((a, b) => rank(a, x, y) - rank(b, x, y)) : roomLights; l.forEach((q, i) => { const v = on && i < NEAR; if (q.visible !== v) { q.visible = v; if (q.intensity > .05) env.dirty = true; } }); }
const rank = (l, x, y) => Math.hypot(l.position.x - x, l.position.z - y) + (l.intensity > .05 ? 0 : 1e4);
export function weaker() { eco = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.map?.dispose(); sun.shadow.map = null; renderer.shadowMap.needsUpdate = true; quality.sway = Math.max(quality.sway, 600); }
export const info = () => renderer.info.render;


export {geoOf, mergeGeometries, THREE, Batch, TREES, crown, cloud, trunk, surface, leafMat, tub,  RoundedBoxGeometry, B, T, S, box, cyl, sph, ao, tone, dot, planks, tiles, under, rug, block, shadowed, books, shelf, bed, sofa, table, chair, desk, counter, sink, stove, fridge, plant, toilet, oven, bench, easel, flowerbed, wallCell, shell, seams, part, picture, upper, cottage, plantTree, stone, noise, hash, rr, R, one, col, cobbles, spot, TALL, LOW, OAK, NUT, PINE, LINEN, STEEL, INK, WHITE, CLAY, LEAF};
