// =====================================================================
//  CHIRAGH 3D — Andheri Surangen (horror baab)
//  Three.js: PBR, displacement, instancing, shadow maps, boids, emissive,
//  volumetric shafts, particles, SSR, refraction, bloom + horror post
// =====================================================================
import * as THREE from 'three';
import { buildLevel, T, toWorld } from './level.js';
import { makeSaif, animateSaif, makeCrawler, animateCrawler, makeWraith, makeBoss } from './models.js';
import { Particles, Bats } from './fx.js';
import { createPost } from './post.js';

const $ = id => document.getElementById(id);
const SNDX = (typeof SND !== 'undefined') ? SND : { init() {}, sfx() {}, play() {}, toggleMusic() { return false; }, musicOn: false };

// ---------------------------------------------------------------- quality
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const QUALITY = {
  low:    { label: 'Low',    pr: .75, ssr: false, ssrSteps: 12, shadowSize: 512,  lanternShadow: false, bats: 18, particles: 900,  texN: 256, floorSeg: 3, wallSeg: 4,  wallDisp: .12, bloom: .7 },
  medium: { label: 'Medium', pr: 1,   ssr: true,  ssrSteps: 20, shadowSize: 1024, lanternShadow: false, bats: 36, particles: 1800, texN: 512, floorSeg: 5, wallSeg: 8,  wallDisp: .2,  bloom: .85 },
  high:   { label: 'High',   pr: Math.min(devicePixelRatio || 1, 1.75), ssr: true, ssrSteps: 36, shadowSize: 2048, lanternShadow: true, bats: 60, particles: 3200, texN: 512, floorSeg: 8, wallSeg: 12, wallDisp: .24, bloom: .95 },
};
let qName = localStorage.getItem('chiragh3dQ') || (isTouch ? 'low' : 'medium');
if (!QUALITY[qName]) qName = 'medium';
const Q = QUALITY[qName];

// ---------------------------------------------------------------- renderer
const canvas = $('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  $('loading').innerHTML = 'Aap ka browser WebGL2 support nahi karta. Chrome/Edge ka naya version try karein.<br><a href="index.html">2D game khelein</a>';
  throw e;
}
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05060a, .042);
scene.background = new THREE.Color(0x05060a);
const camera = new THREE.PerspectiveCamera(52, 1, .1, 140);
const uTime = { value: 0 };
const cut = { uPlayer: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() } };

const L = buildLevel(scene, Q, uTime, cut);

// ---------------------------------------------------------------- lights
scene.add(new THREE.HemisphereLight(0x40567a, 0x0c0906, .5));
const lantern = new THREE.PointLight(0xffa450, 60, 20, 1.6);
lantern.castShadow = Q.lanternShadow; lantern.shadow.mapSize.set(512, 512); lantern.shadow.bias = -.004; lantern.shadow.normalBias = .04; lantern.shadow.camera.near = .25; lantern.shadow.radius = 3;
scene.add(lantern);
const brazierLights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xff7a2a, 0, 16, 1.5); scene.add(l); brazierLights.push(l); }
const spots = [];
for (let i = 0; i < 2; i++) {
  const s = new THREE.SpotLight(0x9ab8ff, 0, 30, .34, .7, 1.1);
  s.castShadow = true; s.shadow.mapSize.set(Q.shadowSize, Q.shadowSize); s.shadow.bias = -.0006; s.shadow.normalBias = .03; s.shadow.radius = 4;
  s.shadow.camera.near = 4; s.shadow.camera.far = 30; scene.add(s, s.target); spots.push(s);
}
const bossLight = new THREE.PointLight(0xff1030, 0, 16, 1.6); scene.add(bossLight);
const fill = new THREE.PointLight(0xffd8b0, 2.5, 7, 2); scene.add(fill); // Saif par halki roshni (camera ki taraf se)
const crystalLight = new THREE.PointLight(0x40c0ff, 0, 10, 1.8); scene.add(crystalLight);

// ---------------------------------------------------------------- post + fx
const post = createPost(renderer, scene, camera, Q);
const fxA = new Particles(scene, Q.particles, true);
const fxS = new Particles(scene, Math.floor(Q.particles / 3), false);
const bats = new Bats(scene, L.spawns.r.length ? Q.bats : 0, L.spawns.r.length ? L.spawns.r : [new THREE.Vector3()], (x, z) => L.isWall(x, z), uTime);

// ---------------------------------------------------------------- player
const saif = makeSaif(); scene.add(saif);
const P = { pos: L.spawns.S.clone(), face: Math.PI, dashT: 0, dashCd: 0, inv: 0, atkCd: 0, flareCd: 0, atkAnim: 0, dashDir: new THREE.Vector3(), speed: 0 };
const G = {
  state: 'title', hp: 6, maxHp: 6, oil: 100, pages: 0, lit: 0, kills: 0, deaths: 0, time: 0, playT: 0,
  fear: 0, hurt: 0, flash: 0, shake: 0, checkpoint: L.spawns.S.clone(), heartT: 0, whisperT: 20, darkDmgT: 4,
  firstLit: false, seenWraith: false, doorAnim: -1, boss: null, done: false,
};
let camYaw = .62, camDist = 11.5, curDist = 11.5, camTgt = P.pos.clone();
const explored = new Uint8Array(L.W * L.H);

// ---------------------------------------------------------------- enemies
const enemies = [];
function spawnEnemy(type, p) {
  const model = type === 'c' ? makeCrawler() : makeWraith(uTime, 1);
  model.position.copy(p); scene.add(model);
  const e = { type, pos: p.clone(), home: p.clone(), hp: type === 'c' ? 3 : 4, model, alive: true, aggro: false, cd: 1 + Math.random(), t: Math.random() * 10, hitT: 0, vel: new THREE.Vector3(), hits: 0, strafe: Math.random() < .5 ? 1 : -1 };
  enemies.push(e); return e;
}
L.spawns.c.forEach(p => spawnEnemy('c', p));
L.spawns.w.forEach(p => spawnEnemy('w', p));

// ---------------------------------------------------------------- projectiles
const bolts = [];
const boltGeo = new THREE.SphereGeometry(.16, 12, 10);
const boltMatP = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc860, emissiveIntensity: 16 });
const boltMatE = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xa030ff, emissiveIntensity: 10 });
function shoot(from, dir, enemy, spd, dmg) {
  const m = new THREE.Mesh(boltGeo, enemy ? boltMatE : boltMatP); m.position.copy(from); if (enemy) m.scale.setScalar(1.5); scene.add(m);
  bolts.push({ m, v: dir.clone().setY(0).normalize().multiplyScalar(spd), life: enemy ? 4 : 1.1, enemy, dmg });
}

// ---------------------------------------------------------------- helpers
const isWall = (x, z) => L.isWall(x, z);
function solidAt(x, z, r) {
  if (isWall(x - r, z - r) || isWall(x + r, z - r) || isWall(x - r, z + r) || isWall(x + r, z + r)) return true;
  return false;
}
function move(pos, dx, dz, r) {
  if (!solidAt(pos.x + dx, pos.z, r)) pos.x += dx;
  if (!solidAt(pos.x, pos.z + dz, r)) pos.z += dz;
  for (const c of L.circles) {
    const ox = pos.x - c.x, oz = pos.z - c.z, d = Math.hypot(ox, oz), m = c.r + r;
    if (d < m && d > 1e-4) { pos.x = c.x + ox / d * m; pos.z = c.z + oz / d * m; }
  }
}
function los(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .6);
  for (let i = 1; i < n; i++) { const t = i / n; if (isWall(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; }
  return true;
}
// BFS flow field (Saif tak raasta)
const flow = new Int16Array(L.W * L.H); let flowT = 0;
function updateFlow() {
  flow.fill(-1);
  const sx = Math.floor(P.pos.x / T), sy = Math.floor(P.pos.z / T); if (L.isWallTile(sx, sy)) return;
  const q = [sx + sy * L.W]; flow[q[0]] = 0; let h = 0;
  while (h < q.length) {
    const i = q[h++], x = i % L.W, y = (i / L.W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (L.isWallTile(nx, ny)) continue; const j = nx + ny * L.W; if (flow[j] >= 0) continue; flow[j] = flow[i] + 1; q.push(j); }
  }
}
function flowDir(pos, out) {
  const x = Math.floor(pos.x / T), y = Math.floor(pos.z / T), here = flow[x + y * L.W];
  if (here <= 0) return out.set(P.pos.x - pos.x, 0, P.pos.z - pos.z).normalize();
  let best = here, bx = x, by = y;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (L.isWallTile(nx, ny)) continue; const v = flow[nx + ny * L.W]; if (v >= 0 && v < best) { best = v; bx = nx; by = ny; } }
  const c = toWorld(bx, by); return out.set(c.x - pos.x, 0, c.z - pos.z).normalize();
}
const allBraziers = () => L.braziers.concat(L.arena);

// ---------------------------------------------------------------- UI: toasts, dialog, hud
function toast(msg, cls = '') { const d = document.createElement('div'); d.className = 'toast ' + cls; d.textContent = msg; $('toasts').appendChild(d); setTimeout(() => d.remove(), 3600); }
let dlg = null, dlgDone = null;
function say(lines, done) { dlg = { lines, i: 0, ch: 0 }; dlgDone = done || null; $('dialog').style.display = 'block'; showLine(); }
function showLine() { const l = dlg.lines[dlg.i]; $('dname').textContent = l[0]; $('dname').className = 'dname n-' + l[0].toLowerCase(); dlg.ch = 0; $('dtext').textContent = ''; SNDX.sfx('talk'); }
function advance() {
  if (!dlg) return;
  const l = dlg.lines[dlg.i];
  if (dlg.ch < l[1].length) { dlg.ch = l[1].length; $('dtext').textContent = l[1]; return; }
  dlg.i++;
  if (dlg.i >= dlg.lines.length) { dlg = null; $('dialog').style.display = 'none'; const d = dlgDone; dlgDone = null; if (d) d(); return; }
  showLine();
}
let hudCache = '';
function updateHUD() {
  let h = ''; for (let i = 0; i < G.maxHp; i++) h += `<span class="${i < G.hp ? 'on' : ''}">❤</span>`;
  const obj = G.boss ? (G.boss.dead ? 'Kaala Dil toot gaya!' : 'Arena ke chiragh jalao (E) — dhaal toote to hamla karo!') : L.doorOpen ? 'Neeche jao — Saaya ka kamra' : `Paanch chiragh jalao (${G.lit}/5)`;
  const key = h + '|' + obj + '|' + G.pages;
  if (key !== hudCache) { hudCache = key; $('hp').innerHTML = h; $('obj').textContent = obj; $('cnt').textContent = `🔥 ${G.lit}/5   📜 ${G.pages}/3`; }
  $('oilf').style.width = G.oil + '%';
  $('oilf').style.background = G.oil < 25 ? 'linear-gradient(90deg,#a02010,#ff5020)' : 'linear-gradient(90deg,#b0601a,#ffd070)';
  const b = G.boss;
  if (b && !b.dead && b.active) { $('boss').style.display = 'block'; $('bossf').style.width = (b.hp / b.maxHp * 100) + '%'; $('bossf').className = b.stun > 0 ? 'stun' : ''; } else $('boss').style.display = 'none';
}
// minimap
const mini = $('mini'), mctx = mini.getContext('2d');
function drawMini() {
  const s = 4, W = L.W, H = L.H; mini.width = W * s; mini.height = H * s;
  mctx.fillStyle = 'rgba(0,0,0,.55)'; mctx.fillRect(0, 0, W * s, H * s);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!explored[y * W + x]) continue; const c = L.tile(x, y);
    mctx.fillStyle = c === '#' ? '#3a3430' : c === '~' ? '#16324a' : c === 'D' ? (L.doorOpen ? '#2a2420' : '#c02040') : '#1d1a17';
    mctx.fillRect(x * s, y * s, s, s);
  }
  for (const b of allBraziers()) if (explored[b.ty * W + b.tx]) { mctx.fillStyle = b.lit ? '#ffa030' : '#6a5a4a'; mctx.fillRect(b.tx * s, b.ty * s, s, s); }
  for (const p of L.pickups) if (!p.taken && p.kind === 'P' && explored[Math.floor(p.z / T) * W + Math.floor(p.x / T)]) { mctx.fillStyle = '#ffe9a8'; mctx.fillRect(Math.floor(p.x / T) * s + 1, Math.floor(p.z / T) * s + 1, 2, 2); }
  const px = P.pos.x / T * s, py = P.pos.z / T * s;
  mctx.save(); mctx.translate(px, py); mctx.rotate(-P.face + Math.PI); mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.moveTo(0, 4); mctx.lineTo(3, -3); mctx.lineTo(-3, -3); mctx.fill(); mctx.restore();
}

// ---------------------------------------------------------------- story
const PAGES = [
  ['Diary', '"Hum ne kunwein ko patthar se band kiya, magar uski aawaz band na hui. Har raat koi mera naam leta hai..." — Daroga Rahim, 1931'],
  ['Diary', '"Roohein roshni se darti nahi... roshni se sharmati hain. Paas jao to unka kapra dhuaan ban jata hai, sirf aankhein reh jati hain."'],
  ['Diary', '"Kaala Dil sirf tab kamzor hota hai jab uske saamne chiragh jal uthe. Arena ke chiragh jalao — uski dhaal noor se toot jayegi."'],
];
function intro() {
  say([
    ['Raavi', 'Noor Nagar ke chiragh jal uthe... magar purane kunwein ke neeche se ab bhi sargoshiyan aati hain.'],
    ['Saif', 'Ammi kehti thi — Saaya mara nahi, sirf so gaya hai. Uska Kaala Dil kahin in surangon mein dhadak raha hai.'],
    ['Saif', 'Paanch purane chiragh jala doon to Mohr wala darwaza khul jayega. Lantern ka tel kam hai... jaldi karna hoga.'],
    ['Raavi', isTouch ? 'Bayan joystick se chalo · ✦ noor ka teer · ☀ dhamaka · » dash · E chiragh jalao · screen drag = camera' : 'WASD chalo · Mouse drag / Q-R camera · SPACE/J noor ka teer · K roshni ka dhamaka · SHIFT dash · E chiragh jalao'],
  ]);
}

// ---------------------------------------------------------------- actions
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
function lanternPos(out) { saif.userData.flame.getWorldPosition(out); return out; }
function aimDir() {
  const f = _v.set(Math.sin(P.face), 0, Math.cos(P.face));
  let best = null, bd = 15;
  for (const e of enemies) {
    if (!e.alive) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d < bd && (dx * f.x + dz * f.z) / d > .35 && los(P.pos, e.pos)) { bd = d; best = e.pos; }
  }
  const b = G.boss; if (b && b.active && !b.dead) { const dx = b.pos.x - P.pos.x, dz = b.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 22 && (dx * f.x + dz * f.z) / d > .3 && d < bd + 4) best = b.pos; }
  if (best) { P.face = Math.atan2(best.x - P.pos.x, best.z - P.pos.z); return _v2.set(best.x - P.pos.x, 0, best.z - P.pos.z).normalize(); }
  return _v2.copy(f);
}
function attack() {
  if (P.atkCd > 0) return; P.atkCd = .26; P.atkAnim = 1;
  const d = aimDir(), from = lanternPos(new THREE.Vector3()); from.y = 1.3;
  shoot(from, d, false, 24, 1); SNDX.sfx('shoot');
  fxA.burst(from.x, from.y, from.z, 8, [1, .7, .3], 3, .12, .3);
}
function flare() {
  if (P.flareCd > 0) return;
  if (G.oil < 15) { toast('Tel kam hai — dhamaka nahi ho sakta!', 'bad'); SNDX.sfx('beep'); P.flareCd = .4; return; }
  G.oil -= 15; P.flareCd = 1.6; G.flash = .35; G.shake = .35; lantern.userData.boost = 1;
  SNDX.sfx('blast'); SNDX.sfx('explode');
  const p = P.pos;
  for (let i = 0; i < 160; i++) { const a = i / 160 * Math.PI * 2; const s = 8 + Math.random() * 6; fxA.emit(p.x, 1 + Math.random() * .5, p.z, Math.cos(a) * s, Math.random() * 2, Math.sin(a) * s, 1, .75, .35, .22, .6 + Math.random() * .3, { drag: .9 }); }
  for (const e of enemies) {
    if (!e.alive) continue; const d = e.pos.distanceTo(p);
    if (d < 6.5) { hitEnemy(e, 3); const k = (6.5 - d) / 6.5 * 4; e.pos.x += (e.pos.x - p.x) / (d + .1) * k; e.pos.z += (e.pos.z - p.z) / (d + .1) * k; }
  }
  const b = G.boss; if (b && b.active && !b.dead && b.pos.distanceTo(p) < 8) { if (b.stun > 0) damageBoss(3); else { fxA.burst(b.pos.x, 2.5, b.pos.z, 30, [.7, .3, 1], 6, .2, .5); SNDX.sfx('armor'); } }
  for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].enemy && bolts[i].m.position.distanceTo(p) < 7) { killBolt(i); }
}
function dash(mx, mz) {
  if (P.dashCd > 0) return;
  const l = Math.hypot(mx, mz); if (l < .1) P.dashDir.set(Math.sin(P.face), 0, Math.cos(P.face)); else P.dashDir.set(mx / l, 0, mz / l);
  P.dashT = .17; P.dashCd = .85; P.inv = Math.max(P.inv, .3); SNDX.sfx('dash');
}
function interact() {
  let best = null, bd = 2.8;
  for (const b of allBraziers()) { if (b.lit) continue; const d = Math.hypot(b.x - P.pos.x, b.z - P.pos.z); if (d < bd) { bd = d; best = b; } }
  if (!best) return;
  lightBrazier(best);
}
function lightBrazier(b) {
  b.lit = true; b.litT = 0; SNDX.sfx('lamp');
  fxA.burst(b.x, 1.6, b.z, 70, [1, .6, .2], 6, .2, .9, { g: -2 });
  if (L.braziers.includes(b)) {
    G.lit++; G.checkpoint.set(b.x, 0, b.z + 1.8); G.oil = 100; G.hp = Math.min(G.maxHp, G.hp + 2);
    toast(`Chiragh jal utha! (${G.lit}/5) — tel bhar gaya, checkpoint save`, 'good');
    if (!G.firstLit) { G.firstLit = true; say([['Saif', 'Garmi... roshni... Lantern ka tel bhi bhar gaya. Andhere ke keere is aag ke paas nahi aate.']]); }
    if (G.lit === 5) openDoor();
  } else if (G.boss && G.boss.active && !G.boss.dead) {
    b.burn = 12; const B = G.boss; B.stun = 6.5; B.shieldBreak = 1; SNDX.sfx('boss'); G.flash = .25; G.shake = .4;
    // roshni ki lakeer chiragh se Saaya tak
    for (let i = 0; i < 40; i++) { const t = i / 40; fxA.emit(b.x + (B.pos.x - b.x) * t, 1.6 + (2.2 - 1.6) * t, b.z + (B.pos.z - b.z) * t, 0, .5, 0, 1, .85, .4, .35, .6); }
    toast('Saaya ki dhaal toot gayi! Ab hamla karo!', 'good');
  }
}
function openDoor() {
  L.openDoors(); G.doorAnim = 0; G.shake = 1.2; SNDX.sfx('gate'); SNDX.sfx('rumble');
  setTimeout(() => say([['Raavi', 'Mohr wala darwaza kaanpa... aur zameen mein dhans gaya. Neeche se thandi, sadi hui hawa aa rahi hai.'], ['Saif', 'Kaala Dil wahin hai. Mehsoos ho raha hai.']]), 900);
}
function pickup(p) {
  p.taken = true; p.mesh.visible = false; p.halo.visible = false;
  if (p.kind === 'O') { G.oil = Math.min(100, G.oil + 45); toast('+45 tel 🛢', 'good'); SNDX.sfx('pick'); }
  else if (p.kind === 'H') { G.hp = Math.min(G.maxHp, G.hp + 2); toast('Jari-booti: +2 ❤', 'good'); SNDX.sfx('pick'); }
  else {
    const page = PAGES[G.pages]; G.pages++; SNDX.sfx('page');
    say([page], () => {
      // horror beat: safha uthate hi peeche rooh!
      const back = _v.set(-Math.sin(P.face), 0, -Math.cos(P.face)).multiplyScalar(5).add(P.pos);
      if (!isWall(back.x, back.z)) { const e = spawnEnemy('w', back.clone()); e.aggro = true; scare(); }
    });
  }
  fxA.burst(p.x, 1, p.z, 30, p.kind === 'H' ? [.3, 1, .4] : [1, .8, .4], 3, .14, .6, { g: -1 });
}
function scare() { G.fear = 1; G.flash = .2; G.shake = .5; SNDX.sfx('scare'); }
function hurt(n, from) {
  if (P.inv > 0 || G.state !== 'play') return;
  G.hp -= n; P.inv = 1; G.hurt = 1; G.shake = .45; SNDX.sfx('hurt');
  if (from) { const dx = P.pos.x - from.x, dz = P.pos.z - from.z, d = Math.hypot(dx, dz) + .01; move(P.pos, dx / d * 1.2, dz / d * 1.2, .42); }
  if (G.hp <= 0) die();
}
function die() {
  G.state = 'dead'; G.deaths++; SNDX.sfx('die');
  showScreen(`<h2 class="blood">Andhera jeet gaya...</h2><p>Magar chiragh abhi bujha nahi.</p><button data-k="respawn" class="main">1. Dobara utho (Enter)</button>`);
}
function respawn() {
  hideScreen(); G.state = 'play'; G.hp = G.maxHp; G.oil = Math.max(G.oil, 70); P.pos.copy(G.checkpoint); P.inv = 2;
  for (let i = bolts.length - 1; i >= 0; i--) killBolt(i);
  for (const e of enemies) if (e.alive && e.pos.distanceTo(P.pos) < 9) { e.pos.copy(e.home); e.aggro = false; }
  if (G.boss && !G.boss.dead) { for (const b of L.arena) { b.lit = false; b.burn = 0; } G.boss.stun = 0; }
}
function hitEnemy(e, n) {
  e.hp -= n; e.hitT = .15; e.hits++; SNDX.sfx('hit');
  fxA.burst(e.pos.x, 1, e.pos.z, 14, e.type === 'c' ? [1, .2, .1] : [.6, .9, 1], 4, .12, .4);
  if (e.hp <= 0) {
    e.alive = false; G.kills++; SNDX.sfx('die');
    fxS.burst(e.pos.x, 1, e.pos.z, 40, [.02, .01, .03], 2.5, .9, 1.4, { g: -.6, grow: 1.5, drag: .96 });
    fxA.burst(e.pos.x, 1, e.pos.z, 30, e.type === 'c' ? [1, .15, .05] : [.4, .8, 1], 6, .14, .7);
    scene.remove(e.model);
  } else if (e.type === 'w' && e.hits % 2 === 0) blink(e);
}
function blink(e) {
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * 6.28, r = 4 + Math.random() * 4, x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r;
    if (!solidAt(x, z, .6) && los(P.pos, { x, z })) {
      fxS.burst(e.pos.x, 1.5, e.pos.z, 30, [.03, .03, .05], 2, .8, 1, { grow: 1.2 });
      e.pos.set(x, 0, z); SNDX.sfx('whisper'); return;
    }
  }
}
function killBolt(i) { const b = bolts[i]; scene.remove(b.m); bolts.splice(i, 1); }

// ---------------------------------------------------------------- boss
function startBoss() {
  const m = makeBoss(uTime); const p = L.spawns.X.clone(); m.position.copy(p); scene.add(m);
  G.boss = { model: m, pos: p, hp: 26, maxHp: 26, stun: 0, t: 3, active: false, dead: false, phase: 1, slam: null, shieldBreak: 0, deadT: 0 };
  SNDX.play('horrorboss'); camYaw = Math.atan2(P.pos.x - p.x, P.pos.z - p.z);
  say([
    ['Saaya', 'Saif... tu phir aa gaya. Upar ki roshni tujhe bacha sakti thi. Yahan neeche sirf main hoon.'],
    ['Saif', 'Aur mera chiragh.'],
    ['Raavi', 'Arena ke chaar chiragh jalao (E) — Saaya ki dhaal tootegi. Phir noor ke teer aur dhamake se Kaala Dil todo!'],
  ], () => { G.boss.active = true; });
}
const ringGeo = new THREE.RingGeometry(2.6, 3, 48).rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xff1030, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false });
function damageBoss(n) {
  const B = G.boss; B.hp -= n; SNDX.sfx('hit');
  fxA.burst(B.pos.x, 2, B.pos.z, 20, [1, .15, .2], 6, .18, .5);
  if (B.phase === 1 && B.hp <= B.maxHp / 2) {
    B.phase = 2; SNDX.sfx('boss'); G.shake = .8; scare();
    for (const b of L.arena) { b.lit = false; b.burn = 0; }
    B.stun = 0;
    say([['Saaya', 'BUJH JAO!! Har chiragh... har roshni... BUJH JAO!']]);
    for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; spawnEnemy('c', new THREE.Vector3(B.pos.x + Math.cos(a) * 6, 0, B.pos.z + Math.sin(a) * 6)).aggro = true; }
  }
  if (B.hp <= 0) bossDeath();
}
function bossDeath() {
  const B = G.boss; B.dead = true; B.deadT = 0; SNDX.sfx('explode'); SNDX.sfx('win'); G.flash = .8; G.shake = 1.5;
  for (const e of enemies) if (e.alive) { e.hp = 0; hitEnemy(e, 1); }
  for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].enemy) killBolt(i);
  for (const b of L.arena) { b.lit = true; b.burn = 1e9; }
  setTimeout(() => {
    say([
      ['Saaya', 'Roshni... itni... garm...'],
      ['Saif', 'Ja, so ja. Hamesha ke liye.'],
      ['Raavi', 'Kunwein ki gehrai mein pehli baar subah utri. Noor Nagar ke chiragh ab kabhi nahi bujhenge.'],
    ], showEnd);
  }, 2600);
}
function updateBoss(dt) {
  const B = G.boss, m = B.model, u = m.userData;
  if (B.dead) {
    B.deadT += dt; m.position.y = B.deadT * .8; m.scale.setScalar(2.1 * Math.max(0, 1 - B.deadT / 2.4));
    fxA.burst(B.pos.x, 2 + B.deadT, B.pos.z, 6, [1, .5, .3], 7, .2, 1);
    fxS.burst(B.pos.x, 1, B.pos.z, 3, [.02, .01, .02], 3, 1, 1.5, { grow: 1.4 });
    bossLight.intensity = Math.max(0, 80 * (1 - B.deadT / 2.5));
    if (B.deadT > 2.5) m.visible = false;
    for (const s of L.shafts) s.mesh.material.uniforms.uColor.value.lerp(new THREE.Color(0xffd080), dt * .5);
    return;
  }
  const dx = P.pos.x - B.pos.x, dz = P.pos.z - B.pos.z, d = Math.hypot(dx, dz);
  u.shards.rotation.y += dt * (B.stun > 0 ? .3 : 1.6);
  u.shards.children.forEach((s, i) => { const a = i / 8 * Math.PI * 2; s.position.set(Math.cos(a) * 1.8, Math.sin(uTime.value * 2 + i) * .4, Math.sin(a) * 1.8); s.rotation.x += dt * 2; });
  u.heartM.emissiveIntensity = (B.stun > 0 ? 14 : 5) * (1 + Math.sin(uTime.value * (B.phase === 2 ? 9 : 5)) * .4);
  u.shieldM.uniforms.uOn.value += ((B.stun > 0 ? 0 : 1) - u.shieldM.uniforms.uOn.value) * Math.min(1, dt * 6);
  u.shield.visible = u.shieldM.uniforms.uOn.value > .02;
  bossLight.position.set(B.pos.x, 3, B.pos.z); bossLight.intensity = (B.stun > 0 ? 50 : 22) + Math.sin(uTime.value * 5) * 6;
  m.position.set(B.pos.x, .4 + Math.sin(uTime.value * 1.4) * .3 - (B.stun > 0 ? .5 : 0), B.pos.z);
  m.rotation.y = Math.atan2(dx, dz);
  fxS.emit(B.pos.x + (Math.random() - .5) * 2, .4, B.pos.z + (Math.random() - .5) * 2, 0, .6, 0, .02, .01, .03, .8, 1.4, { grow: 1.5 });
  if (!B.active || G.state !== 'play') return;
  B.stun = Math.max(0, B.stun - dt);
  // hilna-julna: Saif se ~8 units door
  if (B.stun <= 0) {
    const want = d > 9 ? 1 : d < 6 ? -1 : 0, sp = B.phase === 2 ? 2.6 : 1.8;
    const sx = -dz / (d + .01), sz = dx / (d + .01);
    move(B.pos, (dx / (d + .01) * want + sx * .5) * sp * dt, (dz / (d + .01) * want + sz * .5) * sp * dt, 1.2);
  }
  if (B.slam) {
    B.slam.t -= dt; B.slam.m.material.opacity = .4 + Math.sin(uTime.value * 30) * .3; B.slam.m.scale.setScalar(1 + (1.2 - B.slam.t) * .1);
    if (B.slam.t <= 0) {
      const sp = B.slam.m.position; G.shake = .6; SNDX.sfx('slam');
      for (let i = 0; i < 60; i++) { const a = i / 60 * 6.28; fxA.emit(sp.x + Math.cos(a) * 2.8, .3, sp.z + Math.sin(a) * 2.8, Math.cos(a) * 3, 3 + Math.random() * 3, Math.sin(a) * 3, 1, .1, .2, .25, .6, { g: 9 }); }
      if (Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < 3) hurt(2, sp);
      scene.remove(B.slam.m); B.slam = null;
    }
  }
  if (B.stun > 0) return;
  B.t -= dt;
  if (B.t <= 0) {
    const r = Math.random(), alive = enemies.filter(e => e.alive && e.type === 'c').length;
    if (r < .4) { // volley
      const n = B.phase === 2 ? 14 : 9, base = Math.atan2(dx, dz);
      for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * (B.phase === 2 ? .28 : .2); shoot(new THREE.Vector3(B.pos.x, 2, B.pos.z), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), true, 7.5, 1); }
      SNDX.sfx('orb'); B.t = B.phase === 2 ? 1.7 : 2.4;
    } else if (r < .7 || alive >= 3) { // slam
      const rm = new THREE.Mesh(ringGeo, ringMat.clone()); rm.position.set(P.pos.x, .15, P.pos.z); scene.add(rm);
      B.slam = { m: rm, t: 1.2 }; SNDX.sfx('boss'); B.t = 2.2;
    } else { // summon
      for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, p = new THREE.Vector3(B.pos.x + Math.cos(a) * 4, 0, B.pos.z + Math.sin(a) * 4); if (!solidAt(p.x, p.z, .6)) { spawnEnemy('c', p).aggro = true; fxS.burst(p.x, .5, p.z, 30, [.02, .02, .03], 2, .9, 1, { grow: 1.3 }); } }
      SNDX.sfx('whisper'); B.t = 2.6;
    }
  }
}

// ---------------------------------------------------------------- input
const keys = {};
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyQ: 'rotL', KeyE: 'interact', KeyR: 'rotR', Space: 'attack', KeyJ: 'attack', KeyK: 'flare', ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash', KeyP: 'pause', Escape: 'pause', Enter: 'confirm', KeyM: 'music' };
const joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
function press(a) {
  SNDX.init();
  if (a === 'music') { SNDX.toggleMusic(); toast('Music: ' + (SNDX.musicOn ? 'ON' : 'OFF')); return; }
  if (dlg && (a === 'interact' || a === 'confirm' || a === 'attack')) { advance(); return; }
  if (G.state === 'title') { if (a === 'confirm' || a === 'attack') startGame(); return; }
  if (G.state === 'dead') { if (a === 'confirm' || a === 'attack' || a === 'interact') respawn(); return; }
  if (G.state === 'pause') { if (a === 'pause' || a === 'confirm') resume(); return; }
  if (G.state !== 'play' || dlg) return;
  if (a === 'attack') attack();
  else if (a === 'flare') flare();
  else if (a === 'dash') { const mv = moveVec(); dash(mv.x, mv.z); }
  else if (a === 'interact') interact();
  else if (a === 'pause') pause();
}
addEventListener('keydown', e => {
  const a = KEYMAP[e.code]; if (!a) { if (/^Digit[1-9]$/.test(e.code)) clickScreenBtn(+e.code.slice(5) - 1); return; }
  e.preventDefault(); if (!keys[a]) press(a); keys[a] = true;
});
addEventListener('keyup', e => { const a = KEYMAP[e.code]; if (a) keys[a] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function grabFocus() { try { window.focus(); canvas.focus({ preventScroll: true }); } catch (e) {} }
let drag = null;
canvas.addEventListener('pointerdown', e => {
  grabFocus(); SNDX.init();
  if (dlg) { advance(); return; }
  if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && G.state === 'play') { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; showJoy(true); return; }
  drag = { id: e.pointerId, x: e.clientX, moved: 0 };
});
addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) {
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy), m = 55; if (l > m) { dx = dx / l * m; dy = dy / l * m; }
    joy.x = dx / m; joy.y = dy / m; $('knob').style.transform = `translate(${dx}px,${dy}px)`; return;
  }
  if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); camYaw -= dx * .006; }
});
const endPtr = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; showJoy(false); } if (drag && e.pointerId === drag.id) drag = null; };
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { camDist = Math.max(7, Math.min(17, camDist + e.deltaY * .01)); e.preventDefault(); }, { passive: false });
function showJoy(on) { const j = $('joy'); j.style.display = on ? 'block' : 'none'; if (on) { j.style.left = (joy.ox - 60) + 'px'; j.style.top = (joy.oy - 60) + 'px'; $('knob').style.transform = ''; } }
document.querySelectorAll('.tb').forEach(b => {
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); grabFocus(); keys[b.dataset.a] = true; press(b.dataset.a); });
  const up = () => { keys[b.dataset.a] = false; }; b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
});
if (isTouch) document.body.classList.add('touch');
function moveVec() {
  let ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + joy.x, iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + joy.y;
  const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
  // camera ke hisaab se: aage = camera se Saif ki taraf
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = -fz, rz = fx;
  return { x: rx * ix - fx * iy, z: rz * ix - fz * iy, l: Math.min(1, l) };
}

// ---------------------------------------------------------------- screens
function showScreen(html) { const s = $('screen'); s.innerHTML = `<div class="panel">${html}</div>`; s.style.display = 'flex'; bindScreen(); }
function hideScreen() { $('screen').style.display = 'none'; }
function bindScreen() { $('screen').querySelectorAll('button').forEach(b => b.onclick = () => { SNDX.init(); screenAction(b.dataset.k); }); }
function clickScreenBtn(i) { if ($('screen').style.display === 'none') return; const b = $('screen').querySelectorAll('button')[i]; if (b) b.click(); }
function screenAction(k) {
  if (k === 'start') startGame();
  else if (k === 'resume') resume();
  else if (k === 'respawn') respawn();
  else if (k === 'quality') { const order = ['low', 'medium', 'high']; const n = order[(order.indexOf(qName) + 1) % 3]; localStorage.setItem('chiragh3dQ', n); location.reload(); }
  else if (k === 'music') { SNDX.toggleMusic(); if (G.state === 'title') titleScreen(); else if (G.state === 'pause') pause(); }
  else if (k === 'restart') location.reload();
  else if (k === 'back') location.href = 'index.html';
}
function titleScreen() {
  const done = localStorage.getItem('chiragh3dDone');
  showScreen(`<div class="kicker">CHIRAGH · 3D HORROR BAAB</div><h1>Andheri Surangen</h1>
    <p class="sub">Kunwein ki gehrai mein Kaala Dil abhi bhi dhadak raha hai...</p>
    <button data-k="start" class="main">1. Andar utro ${done ? '(dobara)' : ''}</button>
    <button data-k="quality">2. Graphics: ${Q.label}</button>
    <button data-k="music">3. Music: ${SNDX.musicOn ? 'ON' : 'OFF'}</button>
    <button data-k="back">4. ← 2D Kahani</button>
    <p class="tech">PBR · Displacement maps · Instancing · Shadow maps · Boids · Emissive + Bloom · Volumetric roshni · Particles · Screen-space reflections · Refraction</p>
    <p class="warn">🎧 Headphones lagayen. Andhera gehra hai.</p>`);
}
function startGame() {
  if (G.state !== 'title') return;
  hideScreen(); $('hud').style.display = 'block'; G.state = 'play'; G.time = 0; SNDX.init(); SNDX.play('horror'); grabFocus(); intro();
}
function pause() { G.state = 'pause'; showScreen(`<h2>Ruk gaye</h2><button data-k="resume" class="main">1. Jaari rakhein</button><button data-k="quality">2. Graphics: ${Q.label} (reload)</button><button data-k="music">3. Music: ${SNDX.musicOn ? 'ON' : 'OFF'}</button><button data-k="restart">4. Shuru se</button><button data-k="back">5. ← 2D Kahani</button>`); }
function resume() { hideScreen(); G.state = 'play'; }
function showEnd() {
  G.state = 'end'; G.done = true; localStorage.setItem('chiragh3dDone', '1'); SNDX.play('end');
  const m = Math.floor(G.playT / 60), s = Math.floor(G.playT % 60);
  showScreen(`<div class="kicker">KHATAM</div><h1>Subah Utri</h1><p class="sub">Kaala Dil toot gaya. Noor Nagar hamesha ke liye roshan.</p>
    <div class="stats"><div>⏱ ${m}m ${s}s</div><div>💀 ${G.kills} saaye</div><div>📜 ${G.pages}/3 safhe</div><div>⚰ ${G.deaths} maut</div></div>
    <button data-k="restart" class="main">1. Dobara khelo</button><button data-k="back">2. ← 2D Kahani</button>`);
}

// ---------------------------------------------------------------- resize
function resize() {
  const w = innerWidth, h = innerHeight, pr = Q.pr;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  post.setSize(w, h, pr);
  const s = h * pr / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  fxA.uScale.value = s; fxS.uScale.value = s;
}
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- update
const tmpDir = new THREE.Vector3();
function update(dt) {
  const t = uTime.value;
  if (keys.rotL) camYaw += dt * 1.8; if (keys.rotR) camYaw -= dt * 1.8;
  const playing = G.state === 'play' && !dlg;
  if (playing) {
    G.playT += dt;
    P.atkCd -= dt; P.flareCd -= dt; P.dashCd -= dt; P.inv -= dt; P.atkAnim = Math.max(0, P.atkAnim - dt * 4);
    const mv = moveVec();
    let sp = 0;
    if (P.dashT > 0) { P.dashT -= dt; move(P.pos, P.dashDir.x * 19 * dt, P.dashDir.z * 19 * dt, .42); sp = 8; fxA.emit(P.pos.x, 1, P.pos.z, 0, .4, 0, 1, .7, .3, .2, .35); }
    else if (mv.l > .05) { const s = 6.2 * mv.l; move(P.pos, mv.x * s * dt, mv.z * s * dt, .42); sp = s; const tf = Math.atan2(mv.x, mv.z); let df = tf - P.face; df = Math.atan2(Math.sin(df), Math.cos(df)); P.face += df * Math.min(1, dt * 12); }
    P.speed = sp;
    // tel
    let nearLit = false;
    for (const b of L.braziers) if (b.lit && Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 5.5) nearLit = true;
    if (nearLit) G.oil = Math.min(100, G.oil + dt * 30); else G.oil = Math.max(0, G.oil - dt * (G.boss ? .5 : .95));
    if (G.oil <= 0) { G.darkDmgT -= dt; if (G.darkDmgT <= 0) { G.darkDmgT = 4; toast('Andhera tumhein kha raha hai... tel dhoondo!', 'bad'); hurt(1); } } else G.darkDmgT = 4;
    // pickups
    for (const p of L.pickups) if (!p.taken && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < 1.3) pickup(p);
    // arena
    if (L.doorOpen && !G.boss && P.pos.z > 20 * T + 1) startBoss();
    // prompt
    let pr = '';
    for (const b of allBraziers()) if (!b.lit && Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 2.8) { pr = isTouch ? 'E dabao — chiragh jalao' : 'E — chiragh jalao'; break; }
    $('prompt').textContent = pr; $('prompt').style.opacity = pr ? 1 : 0;
    // explore
    const tx = Math.floor(P.pos.x / T), ty = Math.floor(P.pos.z / T);
    for (let y = ty - 3; y <= ty + 3; y++) for (let x = tx - 3; x <= tx + 3; x++) if (x >= 0 && y >= 0 && x < L.W && y < L.H) explored[y * L.W + x] = 1;
    // whispers
    G.whisperT -= dt;
    if (G.whisperT <= 0) { G.whisperT = 18 + Math.random() * 20; if (G.oil < 60 || Math.random() < .5) { SNDX.sfx('whisper'); const w = ['...Saif...', '...wapas jao...', '...tel khatam ho raha hai...', '...hum dekh rahe hain...', '...neeche aao...']; const d = $('whisper'); d.textContent = w[Math.floor(Math.random() * w.length)]; d.style.opacity = .8; setTimeout(() => d.style.opacity = 0, 2200); } }
    // flow field
    flowT -= dt; if (flowT <= 0) { flowT = .35; updateFlow(); }
  }
  // Saif model
  saif.position.copy(P.pos); saif.rotation.y = P.face;
  saif.visible = !(P.inv > 0 && G.state === 'play' && Math.floor(t * 18) % 2 === 0 && P.inv < .95);
  animateSaif(saif, dt, P.speed, t, P.atkAnim);
  saif.updateMatrixWorld(true);
  // lantern light
  lanternPos(lantern.position); lantern.position.y = 3.5; lantern.position.x += Math.sin(P.face) * .7; lantern.position.z += Math.cos(P.face) * .7;
  const oilK = G.oil / 100, boost = lantern.userData.boost || 0;
  lantern.userData.boost = Math.max(0, boost - dt * 2.5);
  const flick = .88 + Math.sin(t * 17) * .05 + Math.sin(t * 29.7) * .04 + (Math.random() - .5) * .06;
  lantern.intensity = (8 + 52 * Math.sqrt(oilK)) * flick + boost * 300;
  lantern.distance = 8 + 14 * oilK + boost * 10;
  saif.userData.flameMat.emissiveIntensity = 1.5 + 5 * oilK;
  fill.position.set(P.pos.x + Math.sin(camYaw) * 2.2, 3.2, P.pos.z + Math.cos(camYaw) * 2.2);
  { let bc = null, bd = 1e9; for (const c of L.crystals) { const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (d < bd) { bd = d; bc = c; } }
    if (bc && bd < 25) { crystalLight.position.set(bc.x, 1.4, bc.z); crystalLight.intensity = 14 + Math.sin(t * 2) * 3; } else crystalLight.intensity = 0; }
  // fear
  let nearest = 99;
  for (const e of enemies) if (e.alive) nearest = Math.min(nearest, e.pos.distanceTo(P.pos));
  if (G.boss && !G.boss.dead) nearest = Math.min(nearest, G.boss.pos.distanceTo(P.pos) * .6);
  const fearT = Math.max(0, 1 - nearest / 11) * .85 + (1 - oilK) * .3 + (G.hp <= 2 ? .25 : 0);
  G.fear += (Math.min(1, fearT) - G.fear) * Math.min(1, dt * (fearT > G.fear ? 6 : 1.2));
  if (playing && G.fear > .3) { G.heartT -= dt; if (G.heartT <= 0) { G.heartT = 1.15 - G.fear * .55; SNDX.sfx('heart'); setTimeout(() => SNDX.sfx('heart2'), 170); } }
  G.hurt = Math.max(0, G.hurt - dt * 2); G.flash = Math.max(0, G.flash - dt * 2.2); G.shake = Math.max(0, G.shake - dt * 1.6);
  const hu = post.horror.uniforms; hu.uFear.value = G.fear; hu.uHurt.value = G.hurt; hu.uFlash.value = G.flash; hu.uDark.value = 1 - oilK;

  // enemies
  for (const e of enemies) {
    if (!e.alive) continue;
    e.t += dt; e.hitT -= dt; e.cd -= dt;
    const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz);
    if (playing) {
      if (!e.aggro && d < (e.type === 'c' ? 14 : 17) && los(e.pos, P.pos)) { e.aggro = true; if (e.type === 'w' && !G.seenWraith) { G.seenWraith = true; scare(); } else SNDX.sfx('whisper'); }
      if (e.aggro && d > 34) e.aggro = false;
      if (e.type === 'c') {
        let sp = 0;
        if (e.aggro) {
          const dir = (d < 6 && los(e.pos, P.pos)) ? tmpDir.set(dx / d, 0, dz / d) : flowDir(e.pos, tmpDir);
          sp = (G.oil < 20 ? 4.8 : 3.8);
          // jalte chiragh se door raho
          for (const b of allBraziers()) if (b.lit) { const bx = e.pos.x - b.x, bz = e.pos.z - b.z, bd = Math.hypot(bx, bz); if (bd < 6) { dir.x += bx / bd * 2; dir.z += bz / bd * 2; } }
          dir.normalize();
          move(e.pos, dir.x * sp * dt, dir.z * sp * dt, .45);
          e.model.rotation.y = Math.atan2(dir.x, dir.z);
          if (d < 1.2 && e.cd <= 0) { e.cd = 1.1; hurt(1, e.pos); }
        } else { e.model.rotation.y += Math.sin(e.t * .7) * dt; }
        animateCrawler(e.model, e.t, e.aggro ? sp : 1);
      } else {
        if (e.aggro) {
          const want = d > 10 ? 1 : d < 5 ? -1 : 0, sx = -dz / (d + .01) * e.strafe, sz = dx / (d + .01) * e.strafe;
          move(e.pos, (dx / (d + .01) * want + sx * .6) * 2.6 * dt, (dz / (d + .01) * want + sz * .6) * 2.6 * dt, .5);
          if (Math.random() < dt * .3) e.strafe *= -1;
          if (e.cd <= 0 && d < 17 && los(e.pos, P.pos)) { e.cd = 2.3 + Math.random(); shoot(new THREE.Vector3(e.pos.x, 2.4, e.pos.z), new THREE.Vector3(dx, 0, dz), true, 7, 1); SNDX.sfx('orb'); }
        }
        e.model.rotation.y = Math.atan2(dx, dz);
      }
    }
    if (e.type === 'w') {
      e.model.position.set(e.pos.x, .3 + Math.sin(e.t * 1.6) * .25, e.pos.z);
      // roohein roshni se "sharmati" hain: paas aate hi kapra dhuaan
      const vis = THREE.MathUtils.clamp((d - 2.5) / 6, .12, .92);
      e.model.userData.cloakM.opacity = vis; e.model.userData.eyeM.emissiveIntensity = 10 + 10 * (1 - vis);
      if (Math.random() < dt * 6) fxS.emit(e.pos.x + (Math.random() - .5), .4, e.pos.z + (Math.random() - .5), 0, .5, 0, .03, .03, .05, .6, 1.2, { grow: 1.2 });
    } else e.model.position.copy(e.pos);
    if (e.hitT > 0) e.model.scale.setScalar(1.15); else e.model.scale.setScalar(1);
  }
  // bolts
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i]; b.life -= dt; const p = b.m.position; p.addScaledVector(b.v, dt);
    if (b.enemy) fxA.emit(p.x, p.y, p.z, 0, 0, 0, .55, .2, 1, .25, .35); else fxA.emit(p.x, p.y, p.z, (Math.random() - .5), (Math.random() - .5), (Math.random() - .5), 1, .75, .35, .18, .3);
    let dead = b.life <= 0 || isWall(p.x, p.z) || L.circles.some(c => Math.hypot(p.x - c.x, p.z - c.z) < c.r * .8);
    if (!dead && !b.enemy) {
      for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < (e.type === 'c' ? .9 : 1.1)) { hitEnemy(e, b.dmg); dead = true; break; }
      const B = G.boss;
      if (!dead && B && B.active && !B.dead && Math.hypot(B.pos.x - p.x, B.pos.z - p.z) < 2.2) { dead = true; if (B.stun > 0) damageBoss(1); else { fxA.burst(p.x, p.y, p.z, 12, [.7, .3, 1], 5, .12, .3); SNDX.sfx('armor'); } }
    } else if (!dead && b.enemy && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < .75 && G.state === 'play') { hurt(b.dmg, p); dead = true; }
    if (dead) { fxA.burst(p.x, p.y, p.z, 10, b.enemy ? [.6, .2, 1] : [1, .7, .3], 3, .12, .3); killBolt(i); }
  }
  if (G.boss) updateBoss(dt);
  // door anim
  if (G.doorAnim >= 0 && G.doorAnim < 3) { G.doorAnim += dt * 1.5; for (const d of L.doors) { d.mesh.position.y = 1.8 - Math.min(1, G.doorAnim / 3) * 4.2; d.mesh.position.x += (Math.random() - .5) * .04; } fxS.burst(L.doors[0].mesh.position.x + 1.5, .3, L.doors[0].mesh.position.z, 2, [.15, .13, .12], 2, .7, 1.2, { grow: 1.2 }); }
  // braziers
  for (const b of allBraziers()) {
    if (b.burn !== undefined && b.lit && b.burn < 1e8) { b.burn -= dt; if (b.burn <= 0) { b.lit = false; fxS.burst(b.x, 1.6, b.z, 20, [.1, .1, .1], 1.5, .6, 1); } }
    b.mesh.userData.fire.visible = b.lit;
    b.halo.material.opacity = b.lit ? .22 + Math.sin(t * 13 + b.x) * .04 : 0;
    b.mesh.userData.coals.material.emissiveIntensity = b.lit ? 1.4 : 0;
    if (b.lit) {
      b.mesh.userData.fire.children.forEach((c, i) => { c.scale.y = .8 + Math.sin(t * (9 + i * 2.3) + i) * .25; c.rotation.y += dt * (i + 1); });
      if (Math.abs(b.x - P.pos.x) < 30 && Math.abs(b.z - P.pos.z) < 30 && Math.random() < .7) fxA.emit(b.x + (Math.random() - .5) * .8, 1.6, b.z + (Math.random() - .5) * .8, (Math.random() - .5) * .6, 1.5 + Math.random() * 1.5, (Math.random() - .5) * .6, 1, .5 + Math.random() * .3, .15, .09, 1.6);
    }
  }
  // brazier light pool: 4 sab se qareeb jalte chiragh
  const lit = allBraziers().filter(b => b.lit).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
  brazierLights.forEach((l, i) => { const b = lit[i]; if (b) { l.position.set(b.x, 2.4, b.z); l.intensity = 70 * (.85 + Math.sin(t * 11 + i) * .08 + Math.random() * .07); } else l.intensity = 0; });
  // shafts: 2 sab se qareeb ko asli shadow wali spotlight
  const sh = L.shafts.slice().sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
  for (const s of L.shafts) { s.flick += ((Math.sin(t * .37 + s.x) > .93 ? .25 : 1) - s.flick) * Math.min(1, dt * 3); s.mesh.material.uniforms.uInt.value = s.flick * (G.boss && G.boss.dead ? 1.6 : 1); }
  spots.forEach((sp, i) => { const s = sh[i]; if (s) { sp.position.set(s.x + 1.2, 17, s.z - .8); sp.target.position.set(s.x, 0, s.z); sp.intensity = 380 * s.flick; sp.color.copy(s.mesh.material.uniforms.uColor.value); } else sp.intensity = 0; });
  // ambient particles
  for (const s of sh.slice(0, 3)) if (Math.random() < .6) { const a = Math.random() * 6.28, r = Math.random() * 2; fxA.emit(s.x + Math.cos(a) * r, Math.random() * 6, s.z + Math.sin(a) * r, (Math.random() - .5) * .2, (Math.random() - .5) * .2, (Math.random() - .5) * .2, .5, .6, .85, .07, 4); }
  if (Math.random() < .5) { const a = Math.random() * 6.28, r = 2 + Math.random() * 6; fxA.emit(P.pos.x + Math.cos(a) * r, .3 + Math.random() * 3, P.pos.z + Math.sin(a) * r, (Math.random() - .5) * .3, .05, (Math.random() - .5) * .3, .25, .22, .2, .06, 3); }
  for (const c of L.crystals) if (Math.random() < .15 && Math.abs(c.x - P.pos.x) < 25 && Math.abs(c.z - P.pos.z) < 25) fxA.emit(c.x + (Math.random() - .5) * 2, Math.random() * 2.5, c.z + (Math.random() - .5) * 2, 0, .3, 0, .3, .8, 1, .09, 1.2);
  if (L.mushrooms.length && Math.random() < .5) { const m = L.mushrooms[Math.floor(Math.random() * L.mushrooms.length)]; if (Math.abs(m[0] - P.pos.x) < 25 && Math.abs(m[1] - P.pos.z) < 25) fxA.emit(m[0], .5, m[1], (Math.random() - .5) * .2, .35, (Math.random() - .5) * .2, .2, 1, .6, .07, 2.5); }
  L.mushroomMat.emissiveIntensity = 1.8 + Math.sin(t * 1.3) * .7;
  L.candleFlameMat.emissiveIntensity = 8 + Math.sin(t * 21) * 1.5;
  // pickups float
  for (const p of L.pickups) if (!p.taken) { p.mesh.position.y = .8 + Math.sin(t * 2 + p.ph) * .15; p.mesh.rotation.y += dt * 1.2; }
  // bats
  if (bats.count && bats.update(dt, P.pos, oilK)) { SNDX.sfx('bats'); G.fear = Math.min(1, G.fear + .3); }
  fxA.update(dt); fxS.update(dt);
}

// ---------------------------------------------------------------- camera
function updateCamera(dt) {
  const B = G.boss, goal = _v.copy(P.pos);
  if (B && B.active && !B.dead) goal.lerp(B.pos, .5);
  camTgt.lerp(goal, Math.min(1, dt * 6));
  const wantD = (B && !B.dead) ? Math.max(camDist, 16) : camDist;
  const pitch = 1.0; curDist += (wantD - curDist) * Math.min(1, dt * 2); const hd = curDist * Math.cos(pitch), vd = curDist * Math.sin(pitch);
  const sx = (Math.random() - .5) * G.shake * .5, sy = (Math.random() - .5) * G.shake * .5;
  camera.position.set(camTgt.x + Math.sin(camYaw) * hd + sx, vd + sy, camTgt.z + Math.cos(camYaw) * hd);
  camera.lookAt(camTgt.x, 1, camTgt.z);
  cut.uPlayer.value.copy(P.pos); cut.uCam.value.copy(camera.position);
}

// ---------------------------------------------------------------- loop
let last = performance.now(), fpsT0 = performance.now(), fpsN = 0, miniT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(.05, (now - last) / 1000); last = now;
  if (G.state === 'pause') dt = 0;
  uTime.value += dt;
  if (G.state !== 'pause') update(dt);
  updateCamera(dt || .016);
  post.render(dt);
  if (G.state === 'play' || G.state === 'dead') { updateHUD(); miniT -= dt; if (miniT <= 0) { miniT = .2; drawMini(); } }
  if (dlg) { const l = dlg.lines[dlg.i]; if (dlg.ch < l[1].length) { dlg.ch = Math.min(l[1].length, dlg.ch + dt * 55 + .5); $('dtext').textContent = l[1].slice(0, Math.floor(dlg.ch)); } }
  fpsN++; if (now - fpsT0 > 1000) { $('fps').textContent = Math.round(fpsN * 1000 / (now - fpsT0)) + ' fps · ' + Q.label; fpsT0 = now; fpsN = 0; }
}
// pehla render: shaders compile karo, phir title
$('loading').textContent = 'Shaders tayyar ho rahe hain...';
setTimeout(() => {
  try { renderer.compile(scene, camera); } catch (e) {}
  $('loading').style.display = 'none';
  titleScreen(); requestAnimationFrame(frame);
  window.__post = post; window.__G = G; window.__P = P; window.__L = L; window.__api = { startGame, lightBrazier, attack, flare, interact, respawn, enemies, setYaw: v => camYaw = v, advance, get dlg() { return dlg; }, openDoor, damageBoss };
}, 30);
