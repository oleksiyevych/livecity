// Поверхи: що всередині кожного будинку на кожному рівні, і місця, де там сидять, працюють та живуть.
import * as K from './kit.js';
import * as C from './city.js';
import {THREE, box, cyl, sph, planks, tiles, rug, books, shelf, sofa, table, chair, desk, counter, sink, stove, fridge, plant, bed, part, cottage, deck, oven, one, rr, OAK, NUT, PINE, WHITE, STEEL, INK, CLAY} from './kit.js';
const U = [0, -1], D = [0, 1], R = [1, 0], L = [-1, 0], FH = 3.1; export const SP = {}, LINKS = [];
const sp = (k, x, y, f, o = {}) => (SP[k] ||= []).push({x, y, lv: K.lv(), f, ...o}), seat = (k, x, y, f, vx, vy, o) => sp(k, x, y, f, {pose: 'sit', via: [[vx, vy]], ...o}), room = (x, y, w, h, o) => K.rooms.push({x, y, w, h, ...o});
const lit = (k, x, y, z, w, d, h) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x + w / 2, z + h / 2, y + d / 2); K.B.add(k, g); };
const glass = (x, y, z, w, d, h) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x + w / 2, z + h / 2, y + d / 2); K.B.glass.push(g.toNonIndexed()); };
const base = (x, y, w, h, wall, trim, wins = ['h2', 'h8', 'v2', 'v5']) => { C.shell(x, y, {wall, trim, wins, doors: [], w, h}); };
/* Стіл на двох: два стільці й два місця */
const pair = (k, x, y, c, o) => { table(x, y, c); chair(x - 1, y); chair(x + 1, y, -1); seat(k, x - .4, y + .5, R, x - 1.3, y + .5, o); seat(k, x + 1.45, y + .5, L, x + 2.2, y + .5, o); };

/* ---------- Кімнати ---------- */
function bakery(x, y) {
  base(x, y, 11, 9, '#e9d6b4', '#7a4636', ['v2', 'v6']); tiles(x, y, 11, 9, '#e6dcc8', '#d3c3a4', .7); C.seams(x, y); oven(x + .4, y); oven(x + 2.7, y);
  const BR = ['#c98f45', '#b9793f', '#dba960', '#a8683a']; for (const q of [6, 7, 8, 9]) shelf(x + q, y, BR, 1.6);
  counter(x + 1, y + 3.2, 5, '#7a4636', '#d8bd92'); for (let i = 0; i < 9; i++) sph(x + 1.4 + i * .5, y + 3.5 + (i % 2) * .2, .8, .13, one(BR), 1.4, .8, 1, 7); glass(x + 1.1, y + 3.22, .74, 4.8, .04, .42);
  for (const [a, b] of [[8, 4], [8, 7], [3, 7]]) pair('bakerySeat', x + a, y + b, '#d3bd98', {pose: 'eat'}); plant(x + 10, y + 1.2);
  for (const a of [2.2, 3.4, 4.6]) sp('bakery', x + a, y + 4.65, U); sp('bakeryWork', x + 3.4, y + 2.35, D, {pose: 'work'}); sp('bakeryWork', x + 3.4, y + 1.75, U, {pose: 'work'}); room(x, y, 11, 9, {open: [6, 19.5]}); }
function bikeIn(x, y, c) {
  for (const u of [-.5, .5]) { const w = new THREE.TorusGeometry(.33, .035, 5, 14); w.rotateY(Math.PI / 2); w.translate(x, .35, y + u); K.B.put(w, '#2b2d2f', () => 1); }
  for (const [a1, b1, a2, b2] of [[-.5, .35, -.15, .85], [-.15, .85, .4, .9], [-.5, .35, 0, .4], [0, .4, .4, .9], [.4, .95, .5, .35]]) { const l = Math.hypot(a2 - a1, b2 - b1), q = new THREE.BoxGeometry(.05, .05, l); q.rotateX(-Math.atan2(b2 - b1, a2 - a1)); q.translate(x, (b1 + b2) / 2, y + (a1 + a2) / 2); K.B.put(q, c, () => 1); }
  box(x - .07, y - .3, .9, .14, .3, .06, INK, 0); }
function bikesFlowers(x, y) {
  base(x, y, 11, 9, '#dfe3d2', '#2f5a4c', ['h2', 'h5', 'h8', 'v1']); planks(x, y, 11, 5, '#a9835a'); tiles(x, y + 5, 11, 4, '#e4ddd0', '#cfc4b0', .6); C.seams(x, y); part('h', x, y + 5, 11, [8], '#dfe3d2');
  ['#a4493a', '#33586b', '#c29b4a', '#5f7a55', '#7a6188', '#d9674a'].forEach((c, i) => bikeIn(x + 1 + i * 1.05, y + 1.1, c)); counter(x + 7.6, y + 1, 3, '#2f5a4c');
  for (const a of [1.6, 3.6, 5.4]) sp('bikes', x + a, y + 2.6, U, {pose: 'look0'}); bikeIn(x + 2.4, y + 4, '#8fa9ac'); sp('bikesWork', x + 9, y + .55, D, {pose: 'work'}); sp('bikesWork', x + 3.3, y + 3.9, L, {pose: 'hammer'});
  const F = ['#c96f7c', '#e8dccb', '#d8a640', '#8d6b93', '#c05f45']; for (let i = 0; i < 7; i++) { const a = x + .5 + i * .95, b = y + 5.5; cyl(a, b, 0, .22, .27, .5, i % 2 ? CLAY : '#8d8478', 12); for (let q = 0; q < 8; q++) sph(a + rr(-.24, .24), b + rr(-.2, .2), .75 + rr(0, .35), .12, one(F), 1, .8, 1, 6); }
  plant(x, y + 7.8, 1.3); plant(x + 1.2, y + 8); counter(x + 3, y + 7.4, 3, '#5c4a74'); for (const a of [1.4, 3.2, 5]) sp('flowers', x + a, y + 6.6, U, {pose: 'look0'}); sp('flowersWork', x + 4.5, y + 8.6, U, {pose: 'work'}); room(x, y, 11, 5, {open: [9, 19]}); room(x, y + 5, 11, 4, {open: [8, 20]}); }
function laundry(x, y) {
  base(x, y, 11, 9, '#cfe0e2', '#3f7fa0', ['v2', 'v5']); tiles(x, y, 11, 9, '#e8ecea', '#cfdadb', .8); C.seams(x, y);
  for (let i = 0; i < 8; i++) { box(x + .5 + i * 1.25, y + .05, 0, 1.12, .85, 1.15, WHITE, .05); const g = new THREE.CylinderGeometry(.33, .33, .06, 18); g.rotateX(Math.PI / 2); g.translate(x + 1.06 + i * 1.25, .58, y + .92); K.B.put(g, i % 3 ? '#5f8a9b' : '#c98f77', () => 1); box(x + .62 + i * 1.25, y + .9, .98, .5, .03, .08, '#3a4448', 0); }
  for (const a of [2, 4.6, 7.2]) sp('wash', x + a, y + 1.6, U, {pose: 'crouch'}); box(x + 1, y + 4, 0, 4, 1.1, .85, '#d8cdb8', .04); for (let i = 0; i < 5; i++) box(x + 1.2 + i * .75, y + 4.2, .85, .5, .6, .16 + (i % 3) * .08, one(C.CLOTH), .05); for (const a of [2, 4]) sp('wash', x + a, y + 5.8, U, {pose: 'work'});
  for (const v of [2.4, 6.4]) sofa(x, y + v, '#3f7fa0'); for (const v of [2.9, 3.8, 6.9, 7.8]) seat('wash', x + .62, y + v, R, x + 1.7, y + (v < 5 ? 3.1 : v), {pose: 'phone'}); plant(x + 10, y + 8); plant(x + 10, y + 1.4); room(x, y, 11, 9, {open: [7, 22]}); }
function library(x, y) {
  base(x, y, 11, 9, '#e2d2ae', '#6b3f2a', ['v3', 'v6']); planks(x, y, 11, 9, '#8d6a4b'); C.seams(x, y); for (let i = 0; i < 10; i++) shelf(x + .5 + i, y);
  for (const u of [1, 5.6]) { box(x + u, y + 2.6, 0, 3.4, .5, 1.25, NUT, .02); for (const z of [.12, .52, .92]) books(x + u + .1, y + 2.98, z, 3.2, ['#7c3b32', '#33506b', '#c2a15c', '#55694f', '#8a6d8c']); }
  for (const a of [1.6, 4, 6.4, 8.8]) sp('library', x + a, y + 1.45, U, {pose: 'phone', carry: 'book'}); for (const [a, b] of [[2, 5], [6, 5], [4, 7]]) pair('library', x + a, y + b, NUT, {carry: 'book'});
  counter(x + 8, y + 6.4, 2, '#6b3f2a'); sp('libraryWork', x + 9, y + 5.85, D, {pose: 'work'}); rug(x + .4, y + 6.8, 2.2, 1.8, '#7a4636', '#dccda8', '#33506b'); plant(x + 10, y + 1.2); room(x, y, 11, 9, {open: [9, 19]}); }
function ramen(x, y) {
  base(x, y, 11, 9, '#5a3a34', '#a4343a', ['v2', 'v6']); planks(x, y, 11, 9, '#9c7350'); C.seams(x, y); stove(x + 1, y); stove(x + 2, y); counter(x + 3, y, 3, '#a4343a'); sink(x + 4, y); fridge(x + 6, y); for (let i = 0; i < 3; i++) cyl(x + 1.4 + i * .8, y + .4, .76, .24, .26, .34, STEEL, 12); counter(x + 1, y + 2.9, 7, '#7a2f2a', '#c39a68');
  for (let i = 0; i < 6; i++) { const a = x + 1.7 + i * 1.12; cyl(a, y + 4.3, 0, .16, .05, .06, INK, 10); cyl(a, y + 4.3, 0, .04, .04, .42, INK, 6); cyl(a, y + 4.3, .42, .23, .23, .07, '#a4343a', 14); if (i % 2) cyl(a, y + 3.3, .74, .11, .16, .12, '#e8e2d4', 12); seat('ramen', a, y + 4.3, U, a, y + 5.2, {pose: 'eat'}); }
  for (const [a, b] of [[2, 7], [6, 7]]) pair('ramen', x + a, y + b, '#c39a68', {pose: 'eat'}); for (let i = 0; i < 4; i++) sph(x + 1.5 + i * 2, y + .3, 1.75, .2, '#d9674a', 1, 1.2, 1, 10); sp('ramenWork', x + 3.6, y + 1.75, D, {pose: 'work'}); plant(x + 10, y + 8); room(x, y, 11, 9, {open: [10.5, 22]}); }
function school(x, y) {
  base(x, y, 11, 9, '#dbe2d0', '#33586b', ['v2', 'v5']); planks(x, y, 11, 9, '#c2a27a'); C.seams(x, y); box(x + 3, y + .02, .75, 5, .07, 1.05, '#2f5a4c', 0); box(x + 2.95, y + .02, .7, 5.1, .12, .06, OAK, 0); for (let i = 0; i < 5; i++) box(x + 3.4 + i * .8, y + .1, 1.2 + (i % 2) * .2, .5, .02, .05, '#e8ecdf', 0);
  shelf(x + 9, y); shelf(x + 1, y); box(x + 8, y + 1.7, 0, 1.6, .7, .72, PINE, .03); sp('schoolWork', x + 5.4, y + 1.1, D, {pose: 'talk'});
  for (const b of [3, 5, 7]) for (const a of [1, 4, 7]) { box(x + a, y + b, .58, 1.7, .6, .06, PINE, .015); for (const u of [.08, 1.55]) box(x + a + u, y + b + .1, 0, .06, .4, .58, INK, 0); box(x + a + .3, y + b + .12, .64, .34, .26, .02, one(['#e8e2d2', '#d8a640', '#9cc3c6']), 0); chair(x + a + .35, y + b + .75, 0, -1); seat('schoolDesk', x + a + .85, y + b + 1.2, U, x + a + .85, y + b + 1.85, {pose: 'type'}); }
  plant(x + 10, y + 8); room(x, y, 11, 9, {open: [8, 14.5]}); }
function music(x, y) {
  base(x, y, 14, 10, '#3f4a58', '#25506a', ['v3', 'v7']); planks(x, y, 14, 10, '#8d6a4b'); C.seams(x, y, 14, 10);
  ['#b9793f', '#a4343a', '#d8a640', '#2f3b45', '#5f8a8b'].forEach((c, i) => { const a = x + 1.2 + i * 1.3; sph(a, y + .16, 1.05, .24, c, 1, 1.15, .35, 9); sph(a, y + .16, 1.36, .17, c, 1, 1, .35, 9); box(a - .03, y + .1, 1.45, .06, .06, .5, NUT, 0); });
  for (const v of [2.4, 4.8]) for (const u of [1, 5]) { box(x + u, y + v, 0, 3.2, .95, .75, NUT, .03); for (let i = 0; i < 20; i++) box(x + u + .08 + i * .155, y + v + .1, .72, .03, .75, .3, one(C.CLOTH), 0); }
  for (const [a, b] of [[2, 3.95], [4, 3.95], [6.2, 3.95], [2.6, 6.35], [6.6, 6.35]]) sp('music', x + a, y + b, U, {pose: 'work'}); box(x + 9.4, y + .4, .62, 2.4, .7, .12, INK, .03); for (let i = 0; i < 14; i++) box(x + 9.5 + i * .16, y + .75, .74, .14, .32, .03, WHITE, 0); for (const u of [9.5, 11.6]) box(x + u, y + .5, 0, .08, .5, .62, STEEL, 0); sp('music', x + 10.6, y + 1.7, U, {pose: 'type0'});
  sofa(x, y + 7, '#a4493a'); seat('music', x + .62, y + 7.5, R, x + 1.6, y + 7.5, {pose: 'watch'}); seat('music', x + .62, y + 8.45, R, x + 1.6, y + 8.4, {pose: 'watch'}); counter(x + 10, y + 5, 3, '#25506a'); sp('musicWork', x + 11.5, y + 4.4, D); rug(x + 1.4, y + 7, 2.4, 2, '#7a2f2a', '#e2d3b2', '#33586b'); plant(x + 13, y + 8.6, 1.3); room(x, y, 14, 10, {open: [10, 21]}); }
function dance(x, y) {
  base(x, y, 14, 10, '#e6d5dc', '#4f8f5a', ['v2', 'v5', 'v8']); planks(x, y, 14, 10, '#d9b482'); C.seams(x, y, 14, 10); for (let i = 0; i < 6; i++) box(x + 1 + i * 2, y + .03, .3, 1.9, .04, 1.55, i % 2 ? '#c3d6da' : '#b4cbd1', 0); box(x + 1, y + .3, .85, 12, .06, .06, OAK, 0); box(x + 12.6, y + 1, 0, .8, .8, 1.1, INK, .05);
  for (const [a, b] of [[3, 3.6], [6, 3.2], [9, 3.6], [4.4, 5.8], [7.6, 5.8], [10.6, 6]]) sp('dance', x + a, y + b, U, {pose: 'dance'}); for (let i = 0; i < 3; i++) box(x + 1 + i * 1.6, y + 8.4, .02, .8, 1.3, .05, one(['#5f8a8b', '#7a6188', '#c9a45d']), .02); plant(x + 13, y + 9); room(x, y, 14, 10, {open: [10, 21]}); }
function lobby(x, y, c, w = 11, h = 9) {
  base(x, y, w, h, '#d9d6cc', c, ['v2', 'v5']); tiles(x, y, w, h, '#dcd6ca', '#c7bfb0', 1); C.seams(x, y, w, h); counter(x + 3, y + 2.2, 4, c, '#d8bd92'); sp('lobbyWork', x + 5, y + 1.6, D, {pose: 'work'});
  for (const u of [1, 2.6]) { box(x + w - 1 - u, y + .02, 0, 1.3, .1, 1.8, '#9aa3a5', 0); box(x + w - .38 - u, y + .08, 0, .04, .08, 1.75, '#5c6365', 0); }
  sofa(x, y + 5, '#4f6a74'); sofa(x, y + 6.9, '#4f6a74'); table(x + 2, y + 6, NUT); rug(x + 1, y + 4.9, 3, 3.6, '#33484f', '#c8bda3', '#a9603f'); for (const v of [5.5, 6.4, 7.4]) seat('lobby', x + .62, y + v, R, x + 1.5, y + v, {pose: 'phone'}); plant(x + w - 1, y + h - 1, 1.4); plant(x + 1, y, 1.3); room(x, y, w, h, {open: [6, 22]}); }
function officeIn(x, y, w, h, v) {
  const W = ['#d9d6cc', '#dfe3da', '#e0d6c8', '#d3dadd'][v % 4], F = ['#c2a27a', '#a9835a', '#b98f60', '#9c7350'][v % 4], SC = ['#5d93a0', '#b46f56', '#c9a45d', '#7b83a8', '#7fa07a'], n = w > 12 ? 4 : 3; base(x, y, w, h, W, '#2f3f45', ['h1', 'h4', 'h7', 'v2', 'v5']); planks(x, y, w, h, F); C.seams(x, y, w, h);
  for (let r = 0; r < 2 + (h > 10); r++) for (let i = 0; i < n; i++) { if (r && i === n - 1) continue; const a = x + .8 + i * 3, b = y + 1.7 + r * 2.7; desk(a, b, SC[(i + r + v) % 5]); chair(a + 1, b + 1, 0, -1, '#4a4f52'); seat('office', a + 1.5, b + 1.45, U, a + 1.5, b + 2.2, {pose: 'type'}); }
  if (v % 2) { box(x + w - 3.6, y + h - 3, .6, 2.6, 1.3, .07, NUT, .04); for (const u of [-3.4, -1.3]) box(x + w + u, y + h - 2.5, 0, .1, .4, .6, INK, 0); } else { sofa(x + w - 3.6, y + h - 3, one(['#a2583f', '#4f6a74', '#c29b4a'])); table(x + w - 2, y + h - 2.6, NUT); }
  for (let q = 0; q < 3; q++) shelf(x + w - 4 + q, y); plant(x + w - 1, y, 1.3); plant(x, y + h - 1, 1.2); room(x, y, w, h); }
function clinic(x, y, w, h) {
  base(x, y, w, h, '#dcebe6', '#2f7a5c', ['v2', 'v7']); tiles(x, y, w, h, '#eef0ea', '#d5dfdb', .8); C.seams(x, y, w, h); part('h', x, y + 5, w, [3, 4], '#dcebe6'); for (const a of [1, 4.4]) bed(x + a, y + .1, '#9cc3c6', 1.3);
  desk(x + 7.6, y + 1, '#7fa07a'); chair(x + 8.6, y + 2, 0, -1); seat('clinicWork', x + 9.1, y + 2.45, U, x + 9.1, y + 3.2, {pose: 'type'}); sp('clinic', x + 7, y + 3.6, U, {pose: 'talk'}); sofa(x, y + 6, '#2f7a5c'); sofa(x, y + 8, '#2f7a5c');
  for (const v of [6.5, 7.4, 8.5, 9.4]) seat('clinic', x + .62, y + v, R, x + 1.6, y + v, {pose: 'phone'}); counter(x + 6, y + 6.6, 3, '#2f7a5c'); box(x + 2.75, y + .02, .9, .9, .05, .3, '#c9473a', 0); box(x + 3.05, y + .02, .6, .3, .05, .9, '#c9473a', 0); plant(x + w - 1, y + h - 1); room(x, y, w, h, {open: [8, 18]}); }
function rescue(x, y, w, h) {
  base(x, y, w, h, '#d8cdb8', '#a4343a', ['v2', 'v5']); tiles(x, y, w, h, '#b7b2a6', '#a8a397', 1); C.seams(x, y, w, h); for (let i = 0; i < 6; i++) { box(x + .5 + i * 1.05, y + .04, 0, .98, .55, 1.7, '#a4343a', .02); box(x + .6 + i * 1.05, y + .6, .9, .1, .03, .3, STEEL, 0); sph(x + 1 + i * 1.05, y + .3, 1.7, .2, '#d8b13f', 1, .8, 1.1, 9); }
  pair('dutyWork', x + 4, y + 4.6, OAK, {pose: 'drink'}); desk(x + 8, y + 1.4, '#5d93a0'); chair(x + 9, y + 2.4, 0, -1); bed(x + 8.4, y + 5.6, '#33586b', 1.3); sofa(x, y + 6, '#a4343a'); for (let i = 0; i < 3; i++) { const g = new THREE.TorusGeometry(.3, .09, 6, 14); g.rotateX(Math.PI / 2); g.translate(x + 5.6 + i * .8, .1, y + h - .7); K.B.put(g, '#d8dcda', () => 1); } plant(x + w - 1, y + h - 1); room(x, y, w, h, {open: [0, 24]}); }
const home = (x, y, id, s) => cottage(x, y, id, {...C.FLATS[s % 5], wall: C.FLATS[(s * 2 + 1) % 5].wall, quilt: C.FLATS[(s + 2) % 5].quilt, doors: []});

/* ---------- Крамниці в нових домах ---------- */
function sweets(x, y) {
  base(x, y, 11, 9, '#f0dcd6', '#a8506a', ['v2', 'v5']); tiles(x, y, 11, 9, '#f1e6dc', '#e6c9cc', .7); C.seams(x, y); oven(x + 7.6, y); fridge(x + 6.4, y); for (const q of [1, 2, 3]) shelf(x + q, y, ['#c96f7c', '#e8dccb', '#d8a640', '#8d6b93'], 1.6);
  counter(x + 1, y + 2.9, 5, '#a8506a', '#f1ead8'); const S = ['#c96f7c', '#f1ead8', '#7a4636', '#d8a640', '#8fae52']; for (let i = 0; i < 9; i++) { cyl(x + 1.4 + i * .5, y + 3.2 + (i % 2) * .2, .74, .14, .13, .14, S[i % 5], 10); sph(x + 1.4 + i * .5, y + 3.2 + (i % 2) * .2, .93, .06, '#c9473a', 1, 1, 1, 6); } glass(x + 1.1, y + 2.92, .74, 4.8, .04, .42);
  cyl(x + 9.6, y + 4, 0, .3, .1, .7, WHITE, 14); for (const [z, r, c] of [[.7, .5, '#f1ead8'], [.95, .38, '#c96f7c'], [1.2, .25, '#f1ead8']]) cyl(x + 9.6, y + 4, z, r, r, .25, c, 18);
  for (const [a, b] of [[3, 7], [7, 6.4]]) pair('sweets', x + a, y + b, '#e6c9cc', {pose: 'eat'}); for (const a of [2.2, 3.4, 4.6]) sp('sweets', x + a, y + 4.4, U); sp('sweetsWork', x + 3.4, y + 2.1, D, {pose: 'work'}); plant(x + 10, y + 1.4); room(x, y, 11, 9, {open: [9, 21]}); }
function pets(x, y) {
  base(x, y, 11, 9, '#d8e2cf', '#2f7a5c', ['v2', 'v5']); planks(x, y, 11, 9, '#c2a27a'); C.seams(x, y);
  for (let i = 0; i < 4; i++) { const a = x + .6 + i * 1.7; box(a, y + .1, 0, 1.5, .7, .7, NUT, .02); const g = new THREE.BoxGeometry(1.4, .62, .6); g.translate(a + .75, 1.03, y + .45); K.B.add('sky', g); for (let q = 0; q < 3; q++) sph(a + .35 + q * .4, y + .8, .9 + (q % 2) * .25, .07, ['#e98a3a', '#ffd04a', '#c9473a'][q], 1.6, 1, .5, 6); }
  counter(x + 7.6, y + 2, 3, '#2f7a5c'); for (const v of [3, 5.4]) { box(x + 1, y + v, 0, 3.4, .8, .9, NUT, .02); for (let i = 0; i < 7; i++) box(x + 1.1 + i * .46, y + v + .12, .9, .38, .5, .3 + (i % 3) * .1, ['#c9473a', '#e0a63c', '#4f8f5a', '#3f7fa0'][i % 4], .04); }
  for (const [u, v, c] of [[6.4, 6.8, '#d98a3a'], [8.4, 7.2, '#8a5a34'], [7.4, 5.6, '#e6e3da']]) { cyl(x + u, y + v, 0, .5, .55, .16, '#a4493a', 16); sph(x + u, y + v, .28, .26, c, 1.4, .7, 1, 9); sph(x + u + .3, y + v + .1, .38, .14, c, 1, 1, 1, 8); }
  for (const [a, b] of [[1.6, 1.6], [3.4, 1.6], [5.2, 1.6]]) sp('pets', x + a, y + b, U, {pose: 'look0'}); sp('pets', x + 6.6, y + 8, U, {pose: 'crouch'}); sp('pets', x + 8.4, y + 8.4, U, {pose: 'crouch'}); sp('petsWork', x + 9, y + 1.4, D, {pose: 'work'}); plant(x + 10, y + 8); room(x, y, 11, 9, {open: [9, 20]}); }
function barber(x, y) {
  base(x, y, 11, 9, '#dfe6e6', '#33586b', ['v2', 'v6']); tiles(x, y, 11, 9, '#eceae2', '#3a4a50', 1); C.seams(x, y);
  for (let i = 0; i < 3; i++) { const a = x + 1.6 + i * 2.6; box(a - .6, y + .04, .7, 1.4, .06, 1.3, '#b4cbd1', 0); box(a - .7, y + .1, .62, 1.6, .5, .08, NUT, .01); cyl(a + .1, y + 1.7, 0, .3, .1, .3, STEEL, 14); box(a - .25, y + 1.4, .3, .7, .65, .2, '#a4343a', .06); box(a - .25, y + 1.95, .45, .7, .16, .7, '#a4343a', .06); seat('barber', a + .1, y + 1.72, U, a + .1, y + 2.7, {pose: 'sit'}); }
  sp('barberWork', x + 2.6, y + 2.2, L, {pose: 'work'}); sofa(x, y + 5.4, '#33586b'); for (const v of [5.9, 6.8]) seat('barber', x + .62, y + v, R, x + 1.6, y + v, {pose: 'phone'}); table(x + 2, y + 6, NUT); counter(x + 7, y + 5.6, 3, '#33586b'); cyl(x + 10.3, y + 2, .4, .14, .14, 1.3, WHITE, 12); for (let i = 0; i < 4; i++) cyl(x + 10.3, y + 2, .5 + i * .3, .15, .15, .12, i % 2 ? '#c9473a' : '#3f7fa0', 12); plant(x + 10, y + 8); room(x, y, 11, 9, {open: [9, 20]}); }
function clay(x, y) {
  base(x, y, 11, 9, '#e6d2b4', '#8a4a34', ['v2', 'v5']); planks(x, y, 11, 9, '#a9835a'); C.seams(x, y); oven(x + 8.4, y); const S = ['#a9603f', '#c98062', '#d8c49a', '#5f8a8b', '#e8e2d2'];
  for (let i = 0; i < 6; i++) { box(x + .6 + i * 1.2, y + .04, 0, 1.15, .45, 1.8, NUT, .01); for (const z of [.4, .9, 1.4]) for (const u of [.3, .8]) cyl(x + .6 + i * 1.2 + u, y + .52, z, .1, .15, .28, S[(i + Math.round(z * 2)) % 5], 10); }
  for (const [a, b] of [[2, 3.2], [5, 3.2], [2, 6.4], [5, 6.4]]) { cyl(x + a + .5, y + b + .4, 0, .42, .42, .5, '#8d8478', 16); cyl(x + a + .5, y + b + .4, .5, .34, .34, .06, STEEL, 16); cyl(x + a + .5, y + b + .4, .56, .16, .2, .3, CLAY, 12); chair(x + a, y + b + .8, 0, -1); seat('clay', x + a + .5, y + b + 1.3, U, x + a + .5, y + b + 2, {pose: 'type'}); }
  counter(x + 8, y + 5, 2, '#8a4a34'); sp('clayWork', x + 8.6, y + 2.2, L, {pose: 'work'}); sp('clayWork', x + 9, y + 4.4, D); plant(x + 10, y + 8); room(x, y, 11, 9, {open: [10, 20]}); }
const NEWROOM = {sweets: [sweets, 'Кондитерська', 'Дім із кондитерською'], pets: [pets, 'Зоокрамниця', 'Дім із зоокрамницею'], barber: [barber, 'Перукарня', 'Дім із перукарнею'], clay: [clay, 'Гончарня', 'Дім із гончарнею']};
/* Поверхи нового дому: крамниця внизу, над нею дві квартири */
export function raise(h, door, shopDoor, k, n) {
  const [f, name, title] = NEWROOM[k], {x, y} = h, L_ = [[() => f(x, y), name, shopDoor], [() => home(x, y, 'b' + n + 'a', n + 1), 'Квартира', door], [() => home(x, y, 'b' + n + 'b', n + 3), 'Квартира', door]]; Object.assign(h, {title, door, names: [null, ...L_.map(q => q[1]), 'Дах']});
  L_.forEach(([g, , d], j) => { const r0 = K.rooms.length, lv = deck(x, y, h.w, h.d, j * FH, g); Object.assign(K.levels[lv], {b: h.i, k: j + 1}); K.rooms.length = r0; for (const o of K.levels[lv].show) o.visible = false; LINKS.push({d, x: x + (j ? 3.6 : 1.4), y: y + 8.3, lv, k: j + 1, b: h.i, quick: !j}); }); }

/* ---------- Хто на якому поверсі ---------- */
export function fill() {
  const at = (x, y) => K.houses.find(h => Math.abs(h.x - x) < 1.1 && Math.abs(h.y - y) < 1.1), offs = (a, x, y, w, h) => a.map(v => [() => officeIn(x, y, w, h, v), 'Офіси']);
  const plan = [
    [at(71, 20), 'studio', (x, y) => [[() => lobby(x, y, '#2f3f45'), 'Хол'], ...offs([0, 1, 2, 3], x, y, 11, 9)], 'Студія', 'Студія'],
    [at(89, 30), 'right', (x, y) => [[() => laundry(x, y), 'Пральня', ['wash']], [() => home(x, y, 'right2', 1), 'Квартира'], [() => home(x, y, 'right3', 3), 'Квартира']], 'Дім із пральнею', 'Квартира'],
    [at(17.4, 60.4), 'brick', (x, y) => [[() => { bakery(x, y); bikesFlowers(x, y + 9); }, 'Пекарня, «Вело», «Квіти»', ['bakery', 'bikes', 'flowers']], [() => { home(x, y, 'brick2a', 3); home(x, y + 9, 'brick2b', 4); }, 'Квартири'], [() => { home(x, y, 'brick3a', 1); home(x, y + 9, 'brick3b', 2); }, 'Квартири']], 'Цегляний дім', 'Квартири'],
    [at(44, -3), 'lib', (x, y) => [[() => library(x, y), 'Бібліотека', ['library']], [() => home(x, y, 'lib2', 4), 'Квартира'], [() => home(x, y, 'lib3', 0), 'Квартира']], 'Дім із бібліотекою', 'Квартира'],
    [at(-6, 33.4), 'west', (x, y) => [[() => ramen(x, y), 'Рамен', ['ramen']], [() => school(x, y), 'Школа мов', ['school']]], 'Дім із раменом', 'Квартира'],
    [at(29, -4), 'tower', (x, y) => [[() => lobby(x, y, '#54707a', 13, 10), 'Хол'], ...offs([1, 2, 3, 0, 1], x, y, 13, 10)], 'Висотка', 'Дах'],
    [at(16, -3), 'north', (x, y) => [1, 2, 3, 4].map(k => [() => home(x, y, 'north' + k, k), 'Квартира']), 'Північний дім', 'Дах'],
    [at(68.6, -4), 'north2', (x, y) => [[() => music(x, y), '«Музика»', ['music']], [() => dance(x, y), 'Танцювальна студія']], 'Дім із «Музикою»', 'Дах'],
    [at(-6, 19), 'glass', (x, y) => [[() => rescue(x, y, 11, 11), 'Рятувальна служба'], [() => clinic(x, y, 11, 11), 'Клініка'], ...offs([2, 3, 0], x, y, 11, 11)], 'Скляний дім', 'Дах'],
    [at(-7, 60), 'south', (x, y) => [1, 2, 3].map(k => [() => home(x, y, 'south' + k, k + 1), 'Квартира']), 'Південний дім', 'Дах']];
  for (const [h, door, list, title, top] of plan) {
    const L_ = list(h.x, h.y), two = h.d === 18, t = K.levels.findIndex(l => l && l.b == null && l.z > 5 && l.x === h.x && l.y === h.y); Object.assign(h, {title, door, names: [null, ...L_.map(q => q[1]), top]});
    L_.forEach(([f, , own], j) => { const k = j + 1, r0 = K.rooms.length, lv = deck(h.x, h.y, h.w, h.d, j * FH, f); Object.assign(K.levels[lv], {b: h.i, k}); K.rooms.length = r0; for (const o of K.levels[lv].show) o.visible = false;
      for (const d of own || [door]) for (const [u, v] of two ? {bakery: [[9.6, 1.9]], bikes: [[9.7, 12.6]], flowers: [[8.6, 17]]}[d] || [[3.6, 8.3], [3.6, 17.3]] : [[h.w === 14 && k === 1 ? 5 : 3.6, h.d - .7]]) LINKS.push({d, x: h.x + u, y: h.y + v, lv, k, b: h.i, quick: k === 1}); });
    if (t > 0) Object.assign(K.levels[t], {b: h.i, k: h.n + 1}); else K.rooms.push({x: h.x, y: h.y, w: h.w, h: h.d, none: 1, hb: h.i}); }
}
export function lamps() { for (const h of K.houses) h.lights = K.roomLights.filter(l => l.userData.hb === h.i || l.userData.lv && K.levels[l.userData.lv].b === h.i); } // лампи переїжджають туди, куди дивишся
export const houseAt = (o, d) => { let best = null, bt = 1e9; for (const h of K.houses) { const top = h.cut > h.n ? h.n * FH + 1.2 : (h.cut - 1) * FH + 1.6, a = [h.x, 0, h.y], b = [h.x + h.w + .3, top, h.y + h.d + .3]; let t0 = -1e9, t1 = 1e9; for (let i = 0; i < 3; i++) { const u = (a[i] - o[i]) / d[i], v = (b[i] - o[i]) / d[i]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t0 < t1 && t0 < bt) { bt = t0; best = h; } } return best; };
