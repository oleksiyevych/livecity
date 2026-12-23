// Люди, пси, тіні під рухомим, дим і салют. Кожна людина малюється одним викликом: частини тіла зшиті в одну сітку з «кістками».
import {THREE, RoundedBoxGeometry, mergeGeometries, scene, renderer, env, col, tone, TAU, clamp, glowTex} from './kit.js';

const SKIN = '#d9a686', V1 = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide}), HID = .0001;
const mats = {}, mat = c => mats[c] ||= new THREE.MeshLambertMaterial({color: c});
const mesh = (g, c, x = 0, y = 0, z = 0, p) => { const m = new THREE.Mesh(g, mat(c)); m.position.set(x, y, z); p?.add(m); return m; };
export const turnTo = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };

function fuse(parts) { // зшити меші в один SkinnedMesh; parts[0] це корінь
  const geos = [], root = parts[0], inv = new THREE.Matrix4(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; let a = o.parent; while (!parts.includes(a)) a = a.parent; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count, c = o.material.color; g.deleteAttribute('uv'); g.applyMatrix4(inv.copy(a.matrixWorld).invert().multiply(o.matrixWorld));
    const cs = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), k = parts.indexOf(a); for (let i = 0; i < n; i++) { cs[i * 3] = c.r; cs[i * 3 + 1] = c.g; cs[i * 3 + 2] = c.b; si[i * 4] = k; sw[i * 4] = 1; } g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geos.push(g); });
  root.traverse(o => { if (o.isMesh) o.userData.drop = 1; }); const drop = []; root.traverse(o => o.userData.drop && drop.push(o)); drop.forEach(o => o.removeFromParent());
  const s = new THREE.SkinnedMesh(mergeGeometries(geos), V1); s.bindMode = 'detached'; s.bind(new THREE.Skeleton(parts, parts.map(() => new THREE.Matrix4())), new THREE.Matrix4()); s.frustumCulled = false; s.receiveShadow = true; s.layers.set(1); scene.add(s); return s;
}

const WARM = ['#a4493a', '#33586b', '#c9a45d', '#5f7a55', '#e8e2d2', '#7a6188', '#c7705a', '#2f3b45'], pick = (a, s) => a[Math.floor(s * 997) % a.length];
export function build(p, winter) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const leg = s => { const h = new THREE.Group(); h.position.set(s * .085, .46, 0); mesh(new RoundedBoxGeometry(.13, .4, .15, 1, .05), p.legs, 0, -.2, 0, h); mesh(new RoundedBoxGeometry(.13, .09, .22, 1, .04), '#3a302a', 0, -.41, .03, h); body.add(h); return h; }, L = leg(-1), Rl = leg(1);
  const tg = new THREE.CylinderGeometry(p.dress ? .15 : .165, p.dress ? .25 : .19, p.dress ? .6 : .5, 14); tg.scale(1, 1, .78); mesh(tg, p.coat, 0, p.dress ? .64 : .69, 0, body); const sh = new THREE.SphereGeometry(.165, 12, 5, 0, TAU, 0, Math.PI / 2); sh.scale(1, .5, .78); mesh(sh, p.coat, 0, .94, 0, body);
  if (p.apron) mesh(new RoundedBoxGeometry(.24, .42, .04, 1, .015), '#f2efe6', 0, .62, .14, body); if (p.stripe) for (const y of [.62, .8]) { const q = new THREE.CylinderGeometry(.186, .194, .05, 14); q.scale(1, 1, .8); mesh(q, p.stripe, 0, y, 0, body); }
  const arm = s => { const h = new THREE.Group(); h.position.set(s * .2, .92, 0); h.rotation.z = s * .14; mesh(new THREE.CapsuleGeometry(.052, .27, 3, 7), p.coat, 0, -.17, 0, h); mesh(new THREE.SphereGeometry(.055, 7, 5), p.skin || SKIN, 0, -.37, 0, h); body.add(h); return h; }, AL = arm(-1), AR = arm(1);
  const head = new THREE.Group(); head.position.y = 1.17; body.add(head); const hg = new THREE.SphereGeometry(.185, 15, 11); hg.scale(.95, 1.04, .96); mesh(hg, p.skin || SKIN, 0, 0, 0, head); mesh(new THREE.CylinderGeometry(.06, .06, .1, 7), p.skin || SKIN, 0, -.2, 0, head); mesh(new THREE.SphereGeometry(.026, 6, 5), '#cc9373', 0, -.015, .185, head); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.019, 6, 5), '#27221f', s * .066, .025, .166, head);
  if (p.glasses) for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.045, .009, 4, 10), '#22282b', s * .066, .025, .178, head);
  const hm = mesh(new THREE.SphereGeometry(.2, 15, 8, 0, TAU, 0, Math.PI * .5), p.hair, 0, .025, -.018, head); hm.rotation.x = -.32; if (p.long) { const q = new THREE.SphereGeometry(.17, 11, 8); q.scale(1.12, 1.95, .62); mesh(q, p.hair, 0, -.17, -.1, head); } if (p.bun) mesh(new THREE.SphereGeometry(.085, 8, 6), p.hair, 0, .16, -.15, head); if (p.beard) { const q = new THREE.SphereGeometry(.14, 11, 8); q.scale(1, .85, .62); mesh(q, p.hair, 0, -.105, .085, head); }
  if (p.hat === 'chef') { mesh(new THREE.CylinderGeometry(.15, .145, .12, 12), '#f4f2ea', 0, .2, -.01, head); const q = new THREE.SphereGeometry(.2, 12, 7); q.scale(1, .6, 1); mesh(q, '#f4f2ea', 0, .3, -.01, head); }
  if (p.hat === 'cap') { mesh(new THREE.SphereGeometry(.205, 13, 7, 0, TAU, 0, Math.PI * .45), p.coat, 0, .06, 0, head); mesh(new RoundedBoxGeometry(.22, .025, .16, 1, .01), p.coat, 0, .09, .2, head); }
  if (p.hat === 'flat') { const q = new THREE.SphereGeometry(.22, 13, 7, 0, TAU, 0, Math.PI * .5); q.scale(1, .5, 1.12); mesh(q, '#6b6458', 0, .1, .02, head); }
  if (p.hat === 'fire') { mesh(new THREE.SphereGeometry(.23, 13, 7, 0, TAU, 0, Math.PI * .5), '#d8b13f', 0, .05, 0, head); mesh(new THREE.CylinderGeometry(.27, .27, .025, 14), '#d8b13f', 0, .05, -.02, head); }
  if (p.hat === 'miko') { mesh(new THREE.ConeGeometry(.2, .42, 14), '#b4332b', 0, .33, -.02, head); mesh(new THREE.BoxGeometry(.05, .2, .02), '#e9c65a', 0, .28, .13, head); }
  if (p.bag) { mesh(new RoundedBoxGeometry(.1, .2, .26, 1, .03), '#8a5a3a', .25, .56, 0, body); const s = mesh(new THREE.TorusGeometry(.25, .015, 4, 14), '#6b4630', 0, .76, 0, body); s.rotation.order = 'ZYX'; s.rotation.set(0, Math.PI / 2, .75); s.scale.set(.6, 1.05, 1); }
  if (p.box) mesh(new RoundedBoxGeometry(.42, .44, .34, 1, .03), '#c9473a', 0, .72, -.3, body);
  if (p.cane) mesh(new THREE.CylinderGeometry(.015, .015, .62, 5), '#4b3524', .04, -.62, .06, AR);
  if (winter) { const s1 = p.v, sc = new THREE.TorusGeometry(.125, .055, 5, 12); sc.rotateX(Math.PI / 2); mesh(sc, pick(['#c9473a', '#e0a63c', '#3f7fa0', '#e8e2d2', '#4f8f5a'], s1), 0, -.19, .01, head); if (!p.hat && s1 < .8) { const c = p.beanie || pick(WARM, s1 + .3); mesh(new THREE.SphereGeometry(.218, 13, 7, 0, TAU, 0, Math.PI * .47), c, 0, .055, -.012, head); mesh(new THREE.CylinderGeometry(.222, .222, .075, 13), tone(c, .08), 0, .07, -.012, head); if (s1 < .55) mesh(new THREE.SphereGeometry(.07, 7, 5), '#f3f1ea', 0, .3, -.012, head); } }
  const um = new THREE.Group(); mesh(new THREE.CylinderGeometry(.012, .012, .95, 4), '#333333', 0, .1, 0, um); const uc = new THREE.SphereGeometry(.56, 9, 5, 0, TAU, 0, Math.PI * .36); uc.scale(1, .7, 1); mesh(uc, p.umb || pick(['#6b4a5a', '#33586b', '#a4493a', '#c29b4a', '#4f7a55'], p.v), 0, .18, 0, um); um.position.set(.16, 1.38, .1); g.add(um);
  p.m = {g, body, L, R: Rl, AL, AR, head, um, turn: 0, k: 1.72 * (p.kid ? .74 : 1)}; return p;
}
export function make(p, winter) { build(p, winter); const m = p.m; m.skin = fuse([m.g, m.body, m.L, m.R, m.AL, m.AR, m.head, m.um]); m.g.scale.setScalar(m.k); scene.add(m.g); if (p.dog) p.pet = makeDog(p.dog); return p; }
export function remove(p) { const m = p.m; if (!m) return; m.skin.removeFromParent(); m.skin.geometry.dispose(); m.skin.skeleton.dispose(); m.g.removeFromParent(); if (p.ghost) { p.ghost.removeFromParent(); p.ghost = null; } if (p.pet) { p.pet.skin.removeFromParent(); p.pet.g.removeFromParent(); } }
export function silhouette(p) { const m = new THREE.MeshBasicMaterial({color: '#ffe08a', depthFunc: THREE.GreaterDepth, depthWrite: false}); m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < 1.) discard;'); }; const s = new THREE.SkinnedMesh(p.m.skin.geometry, m); s.bindMode = 'detached'; s.bind(p.m.skin.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.layers.set(1); s.renderOrder = -9; scene.add(s); p.ghost = s; } // сітчастий силует, коли тебе заступає дерево чи будинок

export function makeDog(c = '#a8683a', d = '#74452a') {
  const g = new THREE.Group(), b = new THREE.CapsuleGeometry(.1, .3, 4, 9); b.rotateX(Math.PI / 2); mesh(b, c, 0, .25, 0, g); mesh(new THREE.SphereGeometry(.115, 10, 7), c, 0, .39, .25, g); mesh(new RoundedBoxGeometry(.09, .08, .14, 1, .03), '#d9b48c', 0, .36, .36, g); mesh(new THREE.SphereGeometry(.022, 5, 4), '#222222', 0, .385, .435, g);
  for (const s of [-1, 1]) { mesh(new RoundedBoxGeometry(.04, .13, .08, 1, .02), d, s * .11, .39, .22, g); mesh(new THREE.SphereGeometry(.014, 5, 4), '#222222', s * .05, .42, .345, g); }
  const legs = [[-.06, .16], [.06, .16], [-.06, -.16], [.06, -.16]].map(([x, z]) => { const h = new THREE.Group(); h.position.set(x, .2, z); mesh(new THREE.CylinderGeometry(.028, .024, .2, 5), c, 0, -.1, 0, h); g.add(h); return h; }), tail = new THREE.Group(); tail.position.set(0, .31, -.24); mesh(new THREE.CapsuleGeometry(.022, .16, 3, 5), c, 0, .08, -.03, tail).rotation.x = -.5; g.add(tail);
  const skin = fuse([g, ...legs, tail]); g.scale.setScalar(1.55); scene.add(g); return {g, legs, tail, skin, x: 0, y: 0, z: 0, turn: 0, sp: 0};
}
export function moveDog(d, tx, ty, z, dt, clock, k = 5, far = 9) { // пес біжить до точки
  const dx = tx - d.x, dy = ty - d.y, q = Math.hypot(dx, dy), e = q > far ? 1 : 1 - Math.exp(-dt * k); const nx = d.x + dx * e, ny = d.y + dy * e; d.sp = q > far ? 0 : Math.hypot(nx - d.x, ny - d.y) / Math.max(dt, .001); if (d.sp > .25) d.turn = turnTo(d.turn, Math.atan2(dx, dy), 1 - Math.exp(-dt * 9)); d.x = nx; d.y = ny; d.z = z; d.g.position.set(nx, z, ny); d.g.rotation.y = d.turn; d.legs.forEach((l, i) => l.rotation.x = d.sp > .25 ? Math.sin(clock * 15 + (i % 3 ? 0 : Math.PI)) * .6 : 0); d.tail.rotation.z = Math.sin(clock * 11) * .5;
}

/* ---------- Поза ---------- */
export function pose(p, dt, clock, wet) {
  const m = p.m, hide = p.hidden || p.off; m.skin.visible = !hide; if (p.ghost) p.ghost.visible = !hide; if (hide) return;
  const mv = p.moving, run = p.run && mv, w = p.walk * (run ? 2.7 : 3.4) / (p.kid ? .8 : 1), s = mv ? Math.sin(w) : 0, q = mv ? '' : p.pose, sit = q === 'sit' || q === 'eat' || q === 'type' || q === 'drink' || q === 'watch', c = clock + p.v * 9, sn = Math.sin; let SP = 0, spin = 0, AL = -s * .6, AR = s * .6, L = s * .7, R = -L, z = 0, hx = sn(c * .7) * .04, hy = mv ? 0 : sn(c * .45) * .35, bx = 0, by = 0, bz = 0;
  if (q === 'angel') { const u = sn(c * 4) * .5 + .5; m.g.position.set(p.x, p.z + .1, p.y); m.g.rotation.set(-Math.PI / 2, 0, 0); m.turn = 0; m.L.scale.setScalar(1); m.R.scale.setScalar(1); m.um.scale.setScalar(HID); m.AL.rotation.set(0, 0, -.2 - u * 1.9); m.AR.rotation.set(0, 0, .2 + u * 1.9); m.L.rotation.set(0, 0, -u * .4); m.R.rotation.set(0, 0, u * .4); m.head.rotation.set(0, 0, 0); m.body.rotation.set(0, 0, 0); m.body.position.y = 0; m.body.scale.set(1, 1, 1); return; } if (m.L.rotation.z) m.L.rotation.z = m.R.rotation.z = 0;
  if (q === 'lie') { m.g.position.set(p.x, p.z + .47, p.y); m.g.rotation.set(-Math.PI / 2, 0, 0); m.turn = 0; m.L.scale.setScalar(HID); m.R.scale.setScalar(HID); m.um.scale.setScalar(HID); m.AL.rotation.x = m.AR.rotation.x = 0; m.head.rotation.set(0, .5, 0); m.body.rotation.set(0, 0, 0); m.body.position.y = 0; m.body.scale.set(1, 1, .7 + sn(c * 1.6) * .02); return; }
  m.L.scale.setScalar(1); m.R.scale.setScalar(1); m.body.scale.set(1, 1, 1); m.turn = turnTo(m.turn, Math.atan2(p.face[0], p.face[1]), 1 - Math.exp(-dt * 11));
  if (mv) { z = Math.abs(Math.cos(w)) * (run ? .09 : .035); if (run) { bx = .16; L *= 1.45; R *= 1.45; AL = -s * 1.1 - .5; AR = s * 1.1 - .5; } if (p.ride) { z = p.ride === 'skate' ? .05 : .2; const g = sn(clock * 3.2 + p.v * 6); L = p.ride === 'skate' ? g * .5 : 0; R = p.ride === 'skate' ? -g * .5 : .12; bx = p.ride === 'skate' ? .18 : .05; AL = p.ride === 'skate' ? g * .7 : -.95; AR = p.ride === 'skate' ? -g * .7 : -.95; bz = p.ride === 'skate' ? g * .12 : 0; } }
  else if (sit) { z = -.31 * (p.kid ? .4 : 1); L = R = -1.45; AL = AR = -.55; if (q === 'type') { AL = -.95 + sn(c * 13) * .08; AR = -.95 - sn(c * 13) * .08; hx = .16; hy *= .3; } if (q === 'eat') { AR = -.9 + Math.max(0, sn(c * 2.4)) * -.9; hx = .12; } if (q === 'drink') AR = sn(c * .9) > .6 ? -2 : -.8; if (q === 'watch') hy *= .15; }
  else if (q === 'dance') { z = Math.abs(sn(c * 6)) * .16; AL = -2.6 + sn(c * 6) * .4; AR = -2.6 - sn(c * 6) * .4; by = sn(c * 3) * .4; }
  else if (q === 'work') { AL = -1 + sn(c * 7) * .28; AR = -1.15 - sn(c * 7) * .28; hx = .2; }
  else if (q === 'hammer') { AR = -1.6 + sn(c * 9) * .6; AL = -.7; bx = .25; hx = .2; }
  else if (q === 'paint') { AR = -1.45 + sn(c * 2.6) * .22; AL = -.6; bz = sn(c * .8) * .04; }
  else if (q === 'phone') { AR = -1.5; hx = .34; hy = 0; AL = -.15; }
  else if (q === 'photo') { AL = AR = -1.75; hy = 0; }
  else if (q === 'wave') { AR = -2.75 + sn(c * 9) * .2; by = sn(c * 9) * .06; }
  else if (q === 'talk') { AR = -.9 + sn(c * 5) * .35; AL = sn(c * 3.1) > .4 ? -.7 : 0; hx = sn(c * 3) * .08; }
  else if (q === 'run') { const u = clock * 9 + p.v; L = sn(u) * .9; R = -L; AL = -sn(u) - .4; AR = sn(u) - .4; z = Math.abs(Math.cos(u)) * .08; bx = .12; }
  else if (q === 'lift') { const u = (sn(c * 2) + 1) / 2; AL = AR = -1.2 - u * 1.7; z = -.1 + u * .1; }
  else if (q === 'stretch') { bx = .5 + sn(c * 1.2) * .4; AL = AR = -1.6; }
  else if (q === 'play') { z = Math.max(0, sn(c * 4)) * .45; AR = -2.4 + sn(c * 4) * .8; AL = -1.2; }
  else if (q === 'throw') { AR = -2 + sn(c * 6) * 1.3; by = sn(c * 6) * .3; }
  else if (q === 'crouch') { z = -.3; L = -1.5; R = -.2; bx = .4; AR = -.9 + sn(c * 4) * .2; AL = -.6; }
  else if (q === 'sweep') { AL = -.8 + sn(c * 3) * .25; AR = -1 + sn(c * 3) * .25; by = sn(c * 3) * .25; bx = .12; }
  else if (q === 'guitar') { AR = -.75 + sn(c * 10) * .14; AL = -1.05; bz = sn(c * 2.4) * .05; hx = .12; }
  else if (q === 'sing') { AL = AR = -.5 + sn(c * 1.5) * .15; hx = -.15 + sn(c * 3) * .05; bz = sn(c * 1.5) * .06; }
  else if (q === 'cheer') { z = Math.max(0, sn(c * 7)) * .22; AL = AR = -2.8; hx = -.3; }
  else if (q === 'look') { hx = -.35; hy = sn(c * .5) * .2; }
  else if (q === 'cold') { AL = AR = -1 + sn(c * 16) * .06; bz = sn(c * 16) * .012; }
  else if (q === 'spray') { AL = AR = -1.3; bx = -.08 + sn(c * 12) * .015; }
  else if (q === 'carry') { AL = AR = -1.2; }
  else if (q === 'dance2') { bz = sn(c * 5) * .16; by = sn(c * 2.5) * .7; z = Math.abs(sn(c * 5)) * .08; AL = -1.2 + sn(c * 5) * .9; AR = -1.2 - sn(c * 5) * .9; L = sn(c * 5) * .35; R = -L; }
  else if (q === 'spin') { spin = c * 5.5; AL = AR = -.4; SP = 1.2; z = Math.abs(sn(c * 6)) * .1; }
  else if (q === 'laugh') { bx = -.12; hx = -.28 + sn(c * 16) * .05; z = Math.abs(sn(c * 16)) * .03; AL = AR = -.7; }
  else if (q === 'clap') { AL = AR = -1.35; SP = -.12 + sn(c * 14) * .22; z = Math.abs(sn(c * 7)) * .04; }
  else if (q === 'bow') { bx = .35 + sn(c * 2.2) * .45; AL = .3; AR = -.9; }
  else if (q === 'think') { AR = -2.35; SP = -.1; hx = .16; hy = sn(c * .8) * .25; bz = .04; AL = -.7; }
  else if (q === 'yawn') { const u = (sn(c * 1.3) + 1) / 2; AL = AR = -2.9 * u; SP = .3 * u; hx = -.35 * u; bx = -.12 * u; }
  else if (q === 'squat') { const u = (sn(c * 2.6) + 1) / 2; z = -.24 * u; L = -1.15 * u; R = L; bx = .3 * u; AL = AR = -1.5; }
  else if (q === 'pushup') { bx = 1.3 + sn(c * 3.4) * .09; AL = AR = -1.45; hx = -.45; }
  else if (q === 'juggle') { AL = -1.2 + sn(c * 9) * .5; AR = -1.2 - sn(c * 9) * .5; hx = -.3; }
  else if (q === 'stir') { AR = -1.15 + sn(c * 5) * .14; SP = sn(c * 5 + 1.57) * .14; AL = -.85; hx = .26; }
  else if (q === 'wipe') { AR = -1.1; by = sn(c * 3.4) * .32; bx = .22; AL = -.3; hx = .18; }
  else if (q === 'pour') { AR = -1.7 + sn(c * 1.6) * .3; AL = -1; hx = .22; }
  else if (q === 'water') { AR = -1.25 + sn(c * 1.4) * .12; bx = .18; by = sn(c * .8) * .3; hx = .2; }
  else if (q === 'point') { AR = -1.65; SP = .12; hy = -.35; }
  else if (q === 'ride') { z = .32; L = R = -.9; AL = AR = -1.1; }
  if (p.gest && !p.trip) { const e_ = Math.min(1, (p.gest.len - p.gest.left) * 5, p.gest.left * 5), k_ = p.gest.k, mix = (a, b) => a + (b - a) * e_, set = (a, b, s = 0) => { AL = mix(AL, a); AR = mix(AR, b); SP = mix(SP, s); };
    if (k_ === 'talk') set(sn(c * 3.1) > .2 ? -.8 : -.2, -.95 + sn(c * 5) * .35); else if (k_ === 'nod') hx = mix(hx, .12 + sn(c * 9) * .2); else if (k_ === 'shrug') { set(-.75, -.75, .75); hy = mix(hy, .3); bz = mix(bz, .06); } else if (k_ === 'point') { set(AL, -1.55, .15); hy = mix(hy, -.3); } else if (k_ === 'think') { set(-.7, -2.35, -.1); hx = mix(hx, .16); }
    else if (k_ === 'laugh') { set(-.8, -.8); hx = mix(hx, -.3 + sn(c * 17) * .06); bx = mix(bx, sit ? -.08 : -.14); z += Math.abs(sn(c * 17)) * .03 * e_; } else if (k_ === 'clap') set(-1.35, -1.35, -.1 + sn(c * 15) * .2); else if (k_ === 'hug') { set(-1.5, -1.5, -.08); bx = mix(bx, .16); hx = mix(hx, .12); } else if (k_ === 'five') { set(AL, -2.7); bx = mix(bx, .08); } else if (k_ === 'angry') { set(-.5, -.5 - Math.max(0, sn(c * 8)) * .9, .45); hx = mix(hx, .14); hy = sn(c * 7) * .3 * e_; }
    else if (k_ === 'wave') set(AL, -2.75 + sn(c * 10) * .25, .1); else if (k_ === 'cheer') { set(-2.8, -2.8, .15); if (!sit) z += Math.max(0, sn(c * 8)) * .2 * e_; } else if (k_ === 'yawn') { set(-2.7, -2.7, .3); hx = mix(hx, -.35); } else if (k_ === 'stretch') { set(-2.9, -2.9, .1); bz = sn(c * 2) * .16 * e_; } else if (k_ === 'look') { hx = mix(hx, -.25); hy = sn(c * 1.3) * .8 * e_; } }
  if (p.carry && q !== 'phone' && q !== 'photo') { if (mv || !q || q === 'stand' || q === 'look') AR = p.carry === 'box' ? -1.2 : -.95; if (p.carry === 'box') AL = -1.2; } if (p.cane) AR = -.12 + s * .2; if (p.hop > 0) { p.hop -= dt; z += Math.abs(sn(p.hop * 9)) * .3; } if (p.trip > 0) { p.trip -= dt; bx = 1.3 * Math.min(1, p.trip); }
  if (wet && !p.ride && !p.kid) { m.um.scale.setScalar(1); AR = -1.7; } else m.um.scale.setScalar(HID);
  const k = m.k / 1.72; m.g.position.set(p.x + (p.ox || 0), p.z + z * k, p.y + (p.oy || 0)); m.g.rotation.set(0, m.turn + spin, 0); m.body.rotation.set(bx, by, bz); m.L.rotation.x = L; m.R.rotation.x = R; m.AL.rotation.x = AL; m.AR.rotation.x = AR; m.AL.rotation.z = -.14 - (q === 'cheer' || q === 'photo' ? -.3 : 0) - SP; m.AR.rotation.z = .14 + SP; m.head.rotation.set(hx, hy, 0);
  if (p.held !== p.carry) hold(p);
}
/* Речі в руках */
const G = {cup: ['#f4f0e4', new THREE.CylinderGeometry(.05, .04, .12, 8)], mug: ['#c9473a', new THREE.CylinderGeometry(.055, .055, .11, 8)], phone: ['#22282b', new THREE.BoxGeometry(.075, .14, .02)], bag: ['#d9674a', new THREE.BoxGeometry(.2, .24, .1)], box: ['#b98a5a', new THREE.BoxGeometry(.34, .26, .28)], letter: ['#f3efe2', new THREE.BoxGeometry(.16, .01, .11)], broom: ['#a5774c', new THREE.CylinderGeometry(.015, .015, 1, 5)], tray: ['#c7705a', new THREE.BoxGeometry(.34, .02, .24)], book: ['#7c3b32', new THREE.BoxGeometry(.16, .03, .2)], ball: ['#f3f6fa', new THREE.SphereGeometry(.07, 7, 5)], guitar: ['#b9793f', new THREE.BoxGeometry(.6, .2, .08)], hose: ['#d8dcda', new THREE.CylinderGeometry(.03, .045, .5, 7)], star: ['#ffd04a', new THREE.OctahedronGeometry(.2)], gift: ['#c9473a', new THREE.BoxGeometry(.2, .2, .2)], bouquet: ['#e0708a', new THREE.SphereGeometry(.13, 8, 6)], bun: ['#c98f45', new THREE.SphereGeometry(.075, 7, 5)], camera: ['#22282b', new THREE.BoxGeometry(.14, .1, .08)]};
function hold(p) { p.heldMesh?.removeFromParent(); p.heldMesh = null; p.held = p.carry; const d = G[p.carry]; if (!d) return; const m = mesh(d[1], d[0]); m.layers.set(1); const y = p.carry === 'bag' ? -.5 : -.42; if (p.carry === 'box') { m.position.set(0, .8, .36); p.m.body.add(m); } else if (p.carry === 'guitar') { m.position.set(.05, .72, .22); m.rotation.z = .35; p.m.body.add(m); } else if (p.carry === 'star') { m.position.set(.05, -.95, .1); const s = mesh(new THREE.CylinderGeometry(.012, .012, .7, 4), '#8a5b36', .03, -.6, .07); s.layers.set(1); m.add(s); s.position.set(-.02, .4, 0); p.m.AR.add(m); } else { m.position.set(0, y, .06); p.m.AR.add(m); } p.heldMesh = m; }

/* ---------- Тіні під рухомим: м'які плями в напрямку від сонця ---------- */
const NS = 420, shadeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.62, 'rgba(0,0,0,.92)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
let blobs, slabs, beams, nb = 0, ns = 0, nl = 0; const O = new THREE.Object3D();
const inst = (m, n, order) => { const q = new THREE.InstancedMesh(quad, m, n); q.frustumCulled = false; q.layers.set(1); q.renderOrder = order; q.count = 0; scene.add(q); return q; };
export function begin() { if (!blobs) { const o = {transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}; blobs = inst(new THREE.MeshBasicMaterial({...o, map: shadeTex, color: '#1a1830', opacity: .4}), NS, -3); slabs = inst(new THREE.MeshBasicMaterial({...o, color: '#1a1830', opacity: .3}), 90, -3); beams = inst(new THREE.MeshBasicMaterial({...o, map: glowTex, blending: THREE.AdditiveBlending, opacity: .6}), 90, -2); sparks(); } nb = ns = nl = 0; }
export function shade(x, y, z, r = .42, h = 2.1) { if (nb >= NS) return; const day = 1 - env.n, len = clamp(h / Math.max(.5, env.up), 1.2, 3.2) * .62 * day; O.position.set(x + env.dx * len * .5, z + .045, y + env.dy * len * .5); O.rotation.set(0, Math.atan2(env.dx, env.dy), 0); O.scale.set(r * 1.9, 1, r * 1.9 + len); O.updateMatrix(); blobs.setMatrixAt(nb++, O.matrix); }
export function shadeCar(x, y, a, L, W) { if (ns >= 90) return; O.position.set(x + env.dx * .55, .05, y + env.dy * .55); O.rotation.set(0, -a, 0); O.scale.set(L * 2 + .3, 1, W + .3); O.updateMatrix(); slabs.setMatrixAt(ns++, O.matrix); }
export function beam(x, y, a, l = 8.5, w = 4) { if (nl >= 90) return; O.position.set(x, .08, y); O.rotation.set(0, -a, 0); O.scale.set(l, 1, w); O.updateMatrix(); beams.setMatrixAt(nl++, O.matrix); }
export function end() { blobs.count = nb; slabs.count = ns; beams.count = nl; for (const m of [blobs, slabs, beams]) m.instanceMatrix.needsUpdate = true; blobs.material.opacity = .42 - env.n * .1 - env.cloud * .1; slabs.material.opacity = .34 - env.cloud * .1; beams.material.opacity = env.n * .6; beams.visible = env.n > .02; }

/* ---------- Частинки: дим, сніжки, іскри салюту ---------- */
const NP = 700; let pm, parts = []; const Cc = new THREE.Color();
function sparks() { pm = new THREE.InstancedMesh(new THREE.SphereGeometry(.5, 7, 5), new THREE.MeshBasicMaterial(), NP); pm.setColorAt(0, Cc.set('#ffffff')); pm.frustumCulled = false; pm.layers.set(1); pm.count = 0; scene.add(pm); }
export function puff(x, y, z, o = {}) { if (parts.length < NP) parts.push({x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz ?? 1, g: o.g || 0, s: o.s || .4, grow: o.grow || 0, c: o.c || '#d9d4c8', t: 0, life: o.life || 1.6, lit: o.lit}); }
export function firework(x, y, z = 24) { const c = ['#ffd25e', '#ff6a5a', '#6fd0ff', '#8dff9e', '#ff9ee0', '#fff3cf'], a = c[Math.random() * 6 | 0], b = c[Math.random() * 6 | 0]; for (let i = 0; i < 70; i++) { const u = Math.random() * 2 - 1, f = Math.random() * TAU, r = Math.sqrt(1 - u * u), v = 6 + Math.random() * 2.4; puff(x, y, z, {vx: Math.cos(f) * r * v, vy: Math.sin(f) * r * v, vz: u * v, g: 3.4, s: .42, grow: -.18, c: i % 3 ? a : b, life: 1.3 + Math.random() * .8, lit: 1}); } }
export function step(dt) { const dim = 1 - env.n * .55; parts = parts.filter(p => (p.t += dt) < p.life); parts.forEach((p, i) => { p.vz -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(.05, p.z + p.vz * dt); if (p.lit) { p.vx *= 1 - dt * .9; p.vy *= 1 - dt * .9; } const k = p.t / p.life; O.position.set(p.x, p.z, p.y); O.rotation.set(0, 0, 0); O.scale.setScalar(Math.max(.01, (p.s + p.grow * p.t) * (k > .7 ? (1 - k) / .3 : Math.min(1, k * 8 + .3)))); O.updateMatrix(); pm.setMatrixAt(i, O.matrix); pm.setColorAt(i, p.lit ? Cc.set(p.c).multiplyScalar(1.7) : Cc.set(p.c).multiplyScalar(dim)); }); pm.count = parts.length; pm.instanceMatrix.needsUpdate = true; if (pm.instanceColor) pm.instanceColor.needsUpdate = true; }

/* ---------- Дощ і сніг ---------- */
let sky; export function weather(kind, k, dt) { if (!sky) { const n = 4200, p = new Float32Array(n * 3), a = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 130 - 16; p[i * 3 + 1] = Math.random() * 34; p[i * 3 + 2] = Math.random() * 130 - 16; a[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1));
    sky = new THREE.Points(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {t: {value: 0}, k: {value: 0}, rain: {value: 0}, dim: {value: 1}}, vertexShader: 'attribute float a; uniform float t, k, rain; varying float s; void main(){ vec3 q = position; float v = mix(1.7 + a, 24. + a * 8., rain); q.y = mod(q.y - t * v, 34.); q.x += mix(sin(t * .7 + a * 40.) * .9 + t * .35, -(34. - q.y) * .08, rain); q.x = mod(q.x + 16., 130.) - 16.; q.z += mix(cos(t * .5 + a * 30.) * .7, 0., rain); s = step(a, k); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); gl_PointSize = mix(a > .55 ? 2. : 1., 6., rain) * s; }', fragmentShader: 'uniform float rain, dim; varying float s; void main(){ if (s < .5) discard; if (rain > .5 && abs(gl_PointCoord.x - .5) > .09) discard; gl_FragColor = vec4(mix(vec3(.95, .97, 1.), vec3(.72, .82, .9), rain) * dim, mix(.95, .5, rain)); }'})); sky.frustumCulled = false; sky.layers.set(1); sky.renderOrder = 9; scene.add(sky); }
  const u = sky.material.uniforms; u.t.value += dt; u.rain.value = kind === 'rain' ? 1 : 0; u.k.value = k; u.dim.value = 1 - env.n * .25; sky.visible = k > .01; }

/* ---------- Обличчя для списку жителів ---------- */
export function portrait(src, winter, size = 48) {
  const p = build({...src}, false), g = p.m.g; p.m.um.visible = false; const rt = new THREE.WebGLRenderTarget(size, size, {samples: 4}), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.36, .36, .36, -.36, .1, 10); sc.add(g, new THREE.HemisphereLight('#fff', '#a99', 1.9)); const l = new THREE.DirectionalLight('#fff1dc', 2.2); l.position.set(2, 3, 4); sc.add(l); sc.background = col(src.back || '#8fa9ac'); const dy = src.kid ? 0 : 0; cam.position.set(1.1, 1.55 + dy, 3); cam.lookAt(0, 1.12, 0);
  renderer.setRenderTarget(rt); renderer.render(sc, cam); const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(null); rt.dispose(); g.traverse(o => o.geometry?.dispose());
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size), gm = v => 255 * (v / 255) ** .4545; for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const a = (j * size + i) * 4, b = ((size - 1 - j) * size + i) * 4; for (let k = 0; k < 3; k++) im.data[a + k] = gm(px[b + k]); im.data[a + 3] = 255; } x.putImageData(im, 0, 0); return c;
}
