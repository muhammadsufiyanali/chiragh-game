'use strict';
// =====================================================================
//  CHIRAGH — game engine
// =====================================================================
const VW = 960, VH = 540, TS = 32;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const dark = document.createElement('canvas'), dctx = dark.getContext('2d');
let RS = 1;

let state = 'title', menuBack = 'title', time = 0, stats, coins = 0, chapterIdx = 0, CH = null;
let grid = null, MW = 0, MH = 0, lamps = [], items = [], enemies = [], bullets = [], waves = [], parts = [], npcs = [];
let villagers = [], chests = [], floats = [], toasts = [], achPop = [], tlights = [], ambient = [];
let boss = null, gateOpen = false, shardsGot = 0, shardsNeed = 0, checkpoint = null, npcTalked = false;
let bannerT = 0, deadT = 0, endKind = '', explored = null, companion = null, camFocus = null;
let totals = {}, diaryGot = 0, missionDone = {}, cstats = {}, summary = null;
let P = null, dialog = null, shake = 0, flashA = 0, hitStop = 0, touchMode = false, ui = [];
let comboN = 0, comboT = 0, armorHintShown = false, saayaTaunt = 0;
const cam = { x: 0, y: 0 };
const keys = {}, pressed = new Set();
const joy = { id: null, active: false, bx: 0, by: 0, kx: 0, ky: 0, x: 0, y: 0 };

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }

function resize() {
  const s = Math.min(innerWidth / VW, innerHeight / VH);
  cv.style.width = VW * s + 'px'; cv.style.height = VH * s + 'px';
  const q = Math.round(clamp((window.devicePixelRatio || 1) * s, 1, 2) * 4) / 4;
  if (q !== RS || cv.width !== Math.round(VW * q) || dark.width !== Math.round(VW * q)) {
    RS = q;
    cv.width = Math.round(VW * RS); cv.height = Math.round(VH * RS);
    dark.width = Math.round(VW * RS); dark.height = Math.round(VH * RS);
    if (CH && grid && P && Math.min(2, RS) !== mapRS) prerenderMap();
  }
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- save / achievements
function save() { try { localStorage.setItem('chiraghSave2', JSON.stringify({ ch: chapterIdx, stats, coins })); } catch (e) {} }
function loadSave() { try { return JSON.parse(localStorage.getItem('chiraghSave2')); } catch (e) { return null; } }
let ACHV = { u: {}, c: {} };
try { const a = JSON.parse(localStorage.getItem('chiraghAch')); if (a && a.u) ACHV = a; } catch (e) {}
function saveAch() { try { localStorage.setItem('chiraghAch', JSON.stringify(ACHV)); } catch (e) {} }
function unlock(id) {
  if (ACHV.u[id]) return;
  ACHV.u[id] = Date.now(); saveAch();
  const a = ACHS.find(a => a[0] === id); if (a) achPop.push({ a, t: 4 });
  SND.sfx('ach');
}
function bump(k, n = 1) {
  const v = ACHV.c[k] = (ACHV.c[k] || 0) + n; saveAch();
  if (k === 'kills') { if (v >= 50) unlock('kill50'); if (v >= 150) unlock('kill150'); }
  if (k === 'dash' && v >= 100) unlock('dash100');
  if (k === 'chests' && v >= 8) unlock('chest');
  if (k === 'freed' && v >= 5) unlock('save');
}

// ---------------------------------------------------------------- map
function loadMap() {
  const rows = CH.map; MH = rows.length; MW = rows[0].length;
  grid = []; lamps = []; items = []; enemies = []; bullets = []; waves = []; parts = []; npcs = [];
  villagers = []; chests = []; floats = []; toasts = []; tlights = []; ambient = [];
  boss = null; gateOpen = false; shardsGot = 0; shardsNeed = 0; npcTalked = false; diaryGot = 0; missionDone = {};
  armorHintShown = false; saayaTaunt = 0; comboN = 0; camFocus = null;
  let diaryIdx = 0;
  for (let y = 0; y < MH; y++) {
    const row = [];
    for (let x = 0; x < MW; x++) {
      let c = rows[y][x] || '#';
      if (x === 0 || y === 0 || x === MW - 1 || y === MH - 1) c = '#';
      const cx = (x + .5) * TS, cy = (y + .5) * TS;
      row.push(c === '#' ? 1 : c === 'T' ? 2 : c === '~' ? 3 : c === 'G' ? 4 : 0);
      if (c === 'P') { P = newPlayer(cx, cy); checkpoint = { x: cx, y: cy }; }
      else if (c === 'L' || c === 'A') lamps.push({ x: cx, y: cy, lit: false, arena: c === 'A' });
      else if (c === 's') { items.push({ type: 'shard', x: cx, y: cy, t: Math.random() * 6 }); shardsNeed++; }
      else if (c === 'h') items.push({ type: 'heart', x: cx, y: cy, t: 0 });
      else if (c === 'D') items.push({ type: 'page', x: cx, y: cy, t: Math.random() * 6, idx: diaryIdx++ });
      else if (c === 'V') villagers.push({ x: cx, y: cy, freed: false, t: 0, col: ['#c0392b', '#2e86ab', '#8e44ad', '#d35400', '#27ae60'][villagers.length % 5] });
      else if (c === 'C') chests.push({ x: cx, y: cy + 4, open: false });
      else if ('cwbgx'.includes(c)) enemies.push(makeEnemy(c, cx, cy));
      else if (c === 'B') boss = makeBoss(CH.boss, cx, cy);
      else if (c === 'N') npcs.push({ type: CH.npc, x: cx, y: cy, t: 0 });
    }
    grid.push(row);
  }
  totals = { lamps: lamps.filter(l => !l.arena).length, vill: villagers.length, chest: chests.length, diary: diaryIdx };
  explored = new Uint8Array(MW * MH);
  companion = chapterIdx >= 2 ? { x: P.x, y: P.y - 30 } : null;
  cam.x = P.x - VW / 2; cam.y = P.y - VH / 2; clampCam();
  buildDecor(); prerenderMap();
  cstats = { time: 0, kills: 0, hits: 0, bossHits: 0 };
}
function solidAt(px, py) {
  const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
  if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return true;
  const t = grid[ty][tx];
  return t === 1 || t === 2 || t === 3 || (t === 4 && !gateOpen);
}
function hitsWall(e) {
  const r = e.r * .9, n = Math.max(1, Math.ceil(r * 2 / 14));
  for (let i = 0; i <= n; i++) {
    const o = -r + (2 * r * i) / n;
    if (solidAt(e.x + o, e.y - r) || solidAt(e.x + o, e.y + r) || solidAt(e.x - r, e.y + o) || solidAt(e.x + r, e.y + o)) return true;
  }
  return false;
}
function moveEnt(e, dx, dy) {
  e.x += dx; if (hitsWall(e)) e.x -= dx;
  e.y += dy; if (hitsWall(e)) e.y -= dy;
}

// ---------------------------------------------------------------- entities
function newPlayer(x, y) {
  return { x, y, r: 11, fx: 0, fy: 1, hp: stats.maxHp, energy: 100, inv: 0, atkCd: 0, atkT: 0, combo: 0, lastAtk: -9, heavy: false,
    dashCd: 0, dashT: 0, kx: 0, ky: 0, dvx: 0, dvy: 0, near: null, walk: 0, moving: false };
}
function makeEnemy(type, x, y) {
  const E = { type, x, y, kx: 0, ky: 0, t: Math.random() * 10, cd: rnd(1, 3), flash: 0, st: 'walk', stT: 0, aggro: false, cx: 0, cy: 0 };
  const S = { c: [11, 4, 88], w: [11, 4, 55], b: [17, 12, 45], g: [16, 16, 38], x: [9, 2, 125] }[type];
  E.r = S[0]; E.hp = Math.round(S[1] * (1 + .28 * chapterIdx)); E.spd = S[2]; E.maxHp = E.hp;
  return E;
}
function makeBoss(type, x, y) {
  const B = { type, x, y, sx: x, sy: y, t: 0, st: 'idle', stT: 0, cycle: 0, active: false, triggered: false, flash: 0, ang: 0, n: 0, sub: 0, cx: 0, cy: 0, dead: false, dying: false, armored: false };
  const D = { darban: [26, 45, 'Kaala Darban'], rani: [22, 60, 'Sargoshi Rani'], raja: [28, 85, 'Patthar Raja'], saaya: [32, 120, 'Saaya'] }[type];
  B.r = D[0]; B.maxHp = D[1]; B.name = D[2]; B.hp = B.maxHp;
  if (type === 'raja') B.armored = true;
  return B;
}
function burst(x, y, n, color, spd = 130, glow = false) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = Math.random() * spd, l = rnd(.3, .8);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, color, s: rnd(2, 5), glow });
  }
}
function floatText(x, y, text, col = '#fff', big = false) { floats.push({ x, y, text: String(text), col, t: .9, big }); }
function toast(text, t = 2.4) { toasts.push({ text, t }); if (toasts.length > 3) toasts.shift(); }
function shoot(x, y, a, s, kind = 'orb') { bullets.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: kind === 'rock' ? 10 : 6, life: 6, enemy: true, kind }); }
function ring(x, y, n, s, off = 0) { for (let i = 0; i < n; i++) shoot(x, y, off + i * TAU / n, s); SND.sfx('shoot'); }
function aimed(x, y, nx, ny, n, spread, s, kind) {
  const a0 = Math.atan2(ny, nx);
  for (let i = 0; i < n; i++) shoot(x, y, a0 + (n === 1 ? 0 : -spread / 2 + spread * i / (n - 1)), s, kind);
  SND.sfx('shoot');
}
function spawnCoins(x, y, n) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = rnd(60, 180); items.push({ type: 'coin', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: Math.random() * 3, age: 0 }); }
}
function summon(type, n, B) {
  for (let i = 0; i < n; i++) {
    if (enemies.length >= 9) return;
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * TAU, E = makeEnemy(type, B.x + Math.cos(a) * 75, B.y + Math.sin(a) * 75);
      if (!hitsWall(E)) { E.summoned = true; E.aggro = true; enemies.push(E); burst(E.x, E.y, 12, '#5a2d82'); break; }
    }
  }
}

// ---------------------------------------------------------------- dialog
function fmt(t) {
  const ctl = touchMode
    ? '(Baayen taraf ungli ghuma kar chalo.  ⚔ = hamla (3 dafa dabao to combo!),  ✦ = Noor-Blast,  » = dash,  E = baat / lamp / khazana)'
    : '(Chalna: WASD/Arrows.  Hamla: SPACE/J (3 dafa = combo).  Noor-Blast: K.  Dash: SHIFT.  Baat/lamp/khazana: E.  Rokna: P.  Music: M)';
  return t.replace('{CONTROLS}', ctl).replace('{N}', shardsNeed);
}
function say(lines, onDone, bg = false) {
  const L = lines.map(l => Array.isArray(l) ? { spk: l[0], text: fmt(l[1]) } : { ...l, text: fmt(l.text) });
  if (!L.length) { if (onDone) onDone(); return; }
  dialog = { lines: L, i: 0, shown: 0, onDone, bg };
  state = 'dialog'; joy.active = false; joy.id = null; joy.x = joy.y = 0;
}
function advanceDialog() {
  const L = dialog.lines[dialog.i];
  if (dialog.shown < L.text.length) { dialog.shown = L.text.length; return; }
  if (L.choices) return;
  nextLine();
}
function nextLine() {
  dialog.i++; dialog.shown = 0;
  if (dialog.i >= dialog.lines.length) {
    const cb = dialog.onDone; dialog = null; state = 'play'; camFocus = null;
    if (cb) cb();
  }
}

// ---------------------------------------------------------------- flow
function freshStats() { return { maxHp: 5, light: 150, melee: 2, blastDmg: 4, blastCost: 25, dashCd: .65, bought: {} }; }
function startNew() {
  SND.init(); stats = freshStats(); coins = 0; chosen = null; CH = null;
  SND.play('title');
  say(INTRO, () => startChapter(0), true);
}
function continueGame() {
  SND.init();
  const s = loadSave(); if (!s) return startNew();
  stats = Object.assign(freshStats(), s.stats); coins = s.coins || 0; chosen = null; startChapter(s.ch);
}
function startChapter(i) {
  chapterIdx = i; CH = CHAPTERS[i]; save(); loadMap(); bannerT = 4.5;
  SND.play(CH.music);
  say(CH.intro, null);
}
function openGate() {
  gateOpen = true; shake = 10; SND.sfx('gate');
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (grid[y][x] === 4) burst((x + .5) * TS, (y + .5) * TS, 14, '#ffd166', 140, true);
  say(CH.gateLines, null);
}
function lightLamp(l) {
  l.lit = true; checkpoint = { x: l.x, y: l.y + 24 };
  P.hp = Math.min(stats.maxHp, P.hp + 1); P.energy = 100;
  SND.sfx('lamp'); burst(l.x, l.y - 18, 26, '#ffcf5a', 170, true); tlights.push({ x: l.x, y: l.y, r: 260, t: .6, max: .6, col: '255,200,100' });
  unlock('lamp1');
  if (l.arena) toast(`Arena lamp jal gaya! (${lamps.filter(a => a.arena && a.lit).length}/${lamps.filter(a => a.arena).length})`);
  else toast('Lamp jal gaya!  (Checkpoint)');
  if (totals.lamps && lamps.filter(a => !a.arena && a.lit).length === totals.lamps) unlock('alllamps');
}
function freeVillager(v) {
  v.freed = true; v.t = 0; SND.sfx('free');
  burst(v.x, v.y, 30, '#9a98a2', 160); burst(v.x, v.y - 10, 16, '#ffd166', 120, true);
  spawnCoins(v.x, v.y, 6); bump('freed');
  toast(`"${THANKS[Math.floor(Math.random() * THANKS.length)]}"`, 3);
}
function openChest(c) {
  c.open = true; SND.sfx('chest'); shake = 3;
  spawnCoins(c.x, c.y - 6, 8 + Math.floor(Math.random() * 6));
  if (Math.random() < .35) items.push({ type: 'heart', x: c.x + 18, y: c.y, t: 0 });
  burst(c.x, c.y - 8, 20, '#ffd45a', 140, true); bump('chests');
}
function talk() { say(npcTalked ? CH.npcRepeat : CH.npcLines, null); npcTalked = true; }
function hurtPlayer(dmg, sx, sy) {
  if (P.inv > 0 || state !== 'play') return;
  P.hp -= dmg; P.inv = 1.1; shake = 10; flashA = .35; SND.sfx('hurt');
  cstats.hits++; if (boss && boss.active) cstats.bossHits++;
  const dx = P.x - sx, dy = P.y - sy, d = Math.hypot(dx, dy) || 1;
  P.kx = dx / d * 320; P.ky = dy / d * 320; comboN = 0;
  burst(P.x, P.y, 14, '#e63946');
  if (P.hp <= 0) { state = 'dead'; deadT = 2.4; SND.sfx('die'); burst(P.x, P.y, 50, '#ffd166', 220, true); }
}
function respawn() {
  P.x = checkpoint.x; P.y = checkpoint.y; P.hp = stats.maxHp; P.energy = 100; P.inv = 2; P.kx = P.ky = 0; P.dashT = 0;
  bullets = []; waves = [];
  enemies = enemies.filter(e => !e.summoned);
  if (boss && boss.active && !boss.dead) { boss.hp = boss.maxHp; boss.x = boss.sx; boss.y = boss.sy; boss.st = 'idle'; boss.cycle = 0; cstats.bossHits = 0; }
  if (companion) { companion.x = P.x; companion.y = P.y - 30; }
  state = 'play'; toast('Chiragh phir se jal utha...');
}
function damageEnemy(E, dmg, sx, sy, kbMul = 1, src = 'melee') {
  if (E.dead) return;
  if (E.type === 'g' && src === 'melee') dmg *= .5;
  E.hp -= dmg; E.flash = .12; E.aggro = true;
  const dx = E.x - sx, dy = E.y - sy, d = Math.hypot(dx, dy) || 1, kb = (E.type === 'b' || E.type === 'g' ? 80 : 250) * kbMul;
  E.kx = dx / d * kb; E.ky = dy / d * kb;
  SND.sfx('hit'); burst(E.x, E.y, 6, '#c9b6ff');
  floatText(E.x + rnd(-6, 6), E.y - E.r - 6, Math.max(1, Math.round(dmg)), src === 'melee' ? '#ffe6a8' : '#bff6ff', kbMul > 1);
  comboN++; comboT = 1.6; if (comboN >= 10) unlock('combo10');
  if (E.hp <= 0) killEnemy(E, true);
}
function explode(E, hurtsPlayer) {
  E.dead = true; shake = Math.max(shake, 8); SND.sfx('explode');
  burst(E.x, E.y, 40, '#ff8a3a', 260, true); burst(E.x, E.y, 20, '#3a1a10', 180);
  tlights.push({ x: E.x, y: E.y, r: 200, t: .35, max: .35, col: '255,140,60' });
  waves.push({ x: E.x, y: E.y, r: 8, max: 75, spd: 500, hit: !hurtsPlayer, col: '255,140,60', vis: true });
  for (const o of enemies) if (!o.dead && o !== E && Math.hypot(o.x - E.x, o.y - E.y) < 80) damageEnemy(o, 5, E.x, E.y, 1.5, 'blast');
  if (boss && boss.active && !boss.dead && Math.hypot(boss.x - E.x, boss.y - E.y) < 80 + boss.r) damageBoss(4, 'blast');
}
function killEnemy(E, byPlayer) {
  if (E.type === 'x') explode(E, false); else E.dead = true;
  burst(E.x, E.y, 20, '#6b3fa0', 170); burst(E.x, E.y, 10, '#ffffff', 90, true);
  P.energy = Math.min(100, P.energy + 12);
  if (byPlayer) { cstats.kills++; bump('kills'); }
  if (!E.summoned || Math.random() < .5) spawnCoins(E.x, E.y, 1 + Math.floor(Math.random() * 2));
  if (Math.random() < .1) items.push({ type: 'heart', x: E.x, y: E.y, t: 0 });
}
function damageBoss(dmg, src = 'melee') {
  const B = boss;
  if (!B || !B.active || B.dead || B.dying) return;
  if (B.armored) {
    SND.sfx('armor'); burst(B.x, B.y - 10, 6, '#6ee6ff', 120, true); floatText(B.x, B.y - B.r - 10, 'KAVACH!', '#6ee6ff');
    if (!armorHintShown) { armorHintShown = true; toast('Tara: "Pehle arena ke chaaron lamp jalao!"', 3.5); }
    return;
  }
  B.hp -= dmg; B.flash = .1; SND.sfx('hit'); burst(B.x, B.y, 8, '#c9b6ff');
  floatText(B.x + rnd(-10, 10), B.y - B.r - 8, Math.max(1, Math.round(dmg)), src === 'melee' ? '#ffe6a8' : '#bff6ff');
  comboN++; comboT = 1.6; if (comboN >= 10) unlock('combo10');
  if (B.type === 'saaya') {
    const f = B.hp / B.maxHp;
    if (f < .6 && saayaTaunt === 0) { saayaTaunt = 1; toast('Saaya: "Tum bhi unhi jaise ho... roshni ke ghulam!"', 3); shake = 12; }
    if (f < .25 && saayaTaunt === 1) { saayaTaunt = 2; toast('Saaya: "Andhera... mera hai!"', 3); shake = 14; flashA = .4; }
  }
  if (B.hp <= 0) { B.hp = 0; bossDefeated(); }
}
function bossDefeated() {
  const B = boss;
  bullets = bullets.filter(b => !b.enemy); waves = [];
  enemies.forEach(E => { if (E.summoned) { E.dead = true; burst(E.x, E.y, 10, '#6b3fa0'); } });
  enemies = enemies.filter(e => !e.dead);
  shake = 18; flashA = .6; hitStop = .25; SND.sfx('boss');
  burst(B.x, B.y, 80, '#ffd166', 280, true); burst(B.x, B.y, 60, '#3a1a5c', 240);
  tlights.push({ x: B.x, y: B.y, r: 420, t: 1.2, max: 1.2, col: '255,220,150' });
  if (cstats.bossHits === 0) unlock('nohit');
  if (B.type === 'darban' || B.type === 'rani' || B.type === 'raja') unlock(B.type);
  if (B.type === 'saaya') {
    B.dying = true; SND.play('end');
    say(FINAL, () => {
      endKind = chosen === 'B' ? 'B' : 'A';
      unlock(endKind === 'B' ? 'endB' : 'endA');
      say(endKind === 'B' ? END_B : END_A, () => { state = 'end'; SND.sfx('win'); }, true);
    });
  } else {
    B.dead = true; SND.play(CH.music);
    items.push({ type: 'stone', x: B.x, y: B.y, t: 0 });
    spawnCoins(B.x, B.y, 20);
    say(CH.bossDown, () => toast('Noor-Patthar gir gaya! Jaa kar uthao.', 3));
  }
}
function chapterComplete() {
  SND.sfx('win'); burst(P.x, P.y, 60, '#ffd166', 240, true);
  say(CH.outro, () => {
    const ms = missionList().filter(m => !m.main);
    const done = ms.filter(m => m.cur >= m.max).length;
    summary = { name: CH.name, time: cstats.time, kills: cstats.kills, hits: cstats.hits, done, total: ms.length, coins,
      stars: 1 + (ms.length && done >= Math.ceil(ms.length / 2) ? 1 : 0) + (done === ms.length && cstats.hits <= 6 ? 1 : 0) };
    state = 'summary';
  });
}
function afterSummary() {
  say([UPGRADE], () => openShop(() => startChapter(chapterIdx + 1)));
}
let shopAgain = false;
function shopLine() {
  const ch = SHOP.map(it => {
    const price = it.base + 25 * (stats.bought[it.id] || 0);
    return [`${it.label}  —  ${price} sikke`, () => {
      if (coins >= price) { coins -= price; it.fn(); stats.bought[it.id] = (stats.bought[it.id] || 0) + 1; SND.sfx('pick'); toast(`Khareed liya: ${it.label}`); }
      else { SND.sfx('armor'); toast('Itne sikke nahi hain!'); }
      shopAgain = true;
    }];
  });
  ch.push(['Aage chalo  ➜', () => { shopAgain = false; }]);
  return { spk: 'Bibi Gul', text: `Noor ki Dukaan! Tumhare paas ${coins} sikke hain. Kya chahiye, beta?`, choices: ch };
}
function openShop(next) { shopAgain = false; say([shopLine()], () => shopAgain ? openShop(next) : next()); }
function missionList() {
  const L = [{ main: true, label: objective() }];
  if (totals.lamps) L.push({ label: 'Saare lamp jalao', cur: lamps.filter(l => !l.arena && l.lit).length, max: totals.lamps });
  if (totals.vill) L.push({ label: 'Logon ko azaad karo', cur: villagers.filter(v => v.freed).length, max: totals.vill });
  if (totals.chest) L.push({ label: 'Khazane kholo', cur: chests.filter(c => c.open).length, max: totals.chest });
  if (totals.diary) L.push({ label: 'Diary ke panne', cur: diaryGot, max: totals.diary });
  return L;
}
function checkMissions() {
  for (const m of missionList()) if (!m.main && m.cur >= m.max && !missionDone[m.label]) {
    missionDone[m.label] = true; coins += 30;
    toast(`✔ Mission poora: ${m.label}  (+30 sikke)`, 3); SND.sfx('ach');
  }
}
function objective() {
  if (!CH) return '';
  if (shardsGot < shardsNeed) return `Roshni ke tukde jama karo (${shardsGot}/${shardsNeed})`;
  if (boss && !boss.triggered) return 'Khule darwaze se aage jao';
  if (boss && boss.armored) return 'Arena ke lamp jala kar kavach todo';
  if (boss && !boss.dead && !boss.dying) return `Haraao: ${boss.name}`;
  return 'Noor-Patthar uthao';
}

// ---------------------------------------------------------------- update
function update(dt) {
  time += dt;
  shake = Math.max(0, shake - dt * 25); flashA = Math.max(0, flashA - dt * 1.5);
  bannerT = Math.max(0, bannerT - dt);
  for (const t of toasts) t.t -= dt; toasts = toasts.filter(t => t.t > 0);
  for (const a of achPop) a.t -= dt; achPop = achPop.filter(a => a.t > 0);
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .92; p.vy *= .92; p.life -= dt; }
  parts = parts.filter(p => p.life > 0);
  for (const f of floats) { f.t -= dt; f.y -= dt * 40; } floats = floats.filter(f => f.t > 0);
  for (const l of tlights) l.t -= dt; tlights = tlights.filter(l => l.t > 0);
  if (state === 'play') {
    if (hitStop > 0) { hitStop -= dt; }
    else updatePlay(dt);
  } else if (state === 'dialog') {
    const L = dialog.lines[dialog.i], before = Math.floor(dialog.shown / 3);
    dialog.shown = Math.min(L.text.length, dialog.shown + dt * 55);
    if (Math.floor(dialog.shown / 3) !== before && dialog.shown < L.text.length) SND.sfx('talk');
    if (grid && !dialog.bg) updateCamera(dt);
  } else if (state === 'dead') {
    deadT -= dt; if (deadT <= 0) respawn();
  }
  if (grid && CH && (state === 'play' || state === 'dialog' || state === 'dead')) updateAmbient(dt);
  pressed.clear();
}
function updatePlay(dt) {
  cstats.time += dt;
  comboT -= dt; if (comboT <= 0) comboN = 0;
  updatePlayer(dt);
  if (companion) {
    const tx = P.x - P.fx * 22 + Math.cos(time * 1.3) * 16, ty = P.y - 28 + Math.sin(time * 2.1) * 8;
    companion.x += (tx - companion.x) * Math.min(1, dt * 3.5); companion.y += (ty - companion.y) * Math.min(1, dt * 3.5);
  }
  updateEnemies(dt); updateBoss(dt); updateBullets(dt); updateWaves(dt);
  for (const it of items) {
    it.t += dt;
    if (it.type === 'coin') {
      it.age += dt; it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= .9; it.vy *= .9;
      if (solidAt(it.x, it.y)) { it.x -= it.vx * dt * 2; it.y -= it.vy * dt * 2; it.vx = it.vy = 0; }
      const d = dist(it, P);
      if (it.age > .4 && d < 110) { const s = 380 * dt / (d || 1); it.x += (P.x - it.x) * Math.min(1, s); it.y += (P.y - it.y) * Math.min(1, s); }
      if (it.age > .3 && d < 16) { it.taken = true; coins++; SND.sfx('coin'); if (coins >= 200) unlock('rich'); }
      continue;
    }
    if (dist(it, P) < 24) {
      it.taken = true;
      if (it.type === 'shard') {
        shardsGot++; SND.sfx('pick'); burst(it.x, it.y, 18, '#bff6ff', 140, true);
        toast(`Roshni ka tukda mila!  ${shardsGot}/${shardsNeed}`);
        if (shardsGot === shardsNeed) openGate();
      } else if (it.type === 'heart') {
        if (P.hp >= stats.maxHp) { it.taken = false; continue; }
        P.hp++; SND.sfx('pick'); burst(it.x, it.y, 10, '#e63946'); floatText(it.x, it.y - 10, '+1 ❤', '#ff8a9a');
      } else if (it.type === 'page') {
        diaryGot++; SND.sfx('page'); burst(it.x, it.y, 12, '#e8dcb8', 100, true);
        if (diaryGot >= totals.diary) unlock('diary');
        say(CH.diary[Math.min(it.idx, CH.diary.length - 1)] || [], null);
      } else if (it.type === 'stone') chapterComplete();
    }
  }
  items = items.filter(i => !i.taken);
  for (const n of npcs) n.t += dt;
  for (const v of villagers) if (v.freed) v.t += dt;
  if (boss && boss.type === 'raja' && boss.armored && boss.active && lamps.filter(l => l.arena).every(l => l.lit)) {
    boss.armored = false; shake = 14; flashA = .4; SND.sfx('slam'); burst(boss.x, boss.y, 50, '#6ee6ff', 240, true);
    toast('Kavach toot gaya! Ab hamla karo!', 3);
  }
  if (boss && !boss.triggered && gateOpen && state === 'play' && dist(P, boss) < 300) {
    boss.triggered = true; camFocus = boss;
    say(CH.bossIntro, () => { boss.active = true; SND.sfx('boss'); SND.play('boss'); shake = 12; cstats.bossHits = 0; });
  }
  const ex = Math.floor(P.x / TS), ey = Math.floor(P.y / TS);
  for (let y = ey - 6; y <= ey + 6; y++) for (let x = ex - 7; x <= ex + 7; x++) if (x >= 0 && y >= 0 && x < MW && y < MH) explored[y * MW + x] = 1;
  checkMissions();
  updateCamera(dt);
}
function updateCamera(dt) {
  const f = camFocus || P;
  const tx = (camFocus ? (f.x + P.x) / 2 : f.x) - VW / 2, ty = (camFocus ? (f.y + P.y) / 2 : f.y) - VH / 2;
  cam.x += (tx - cam.x) * Math.min(1, dt * 6); cam.y += (ty - cam.y) * Math.min(1, dt * 6);
  clampCam();
}
function clampCam() {
  // thoda margin taake Saif kone mein HUD ke neeche na chhupe
  cam.x = MW * TS <= VW ? (MW * TS - VW) / 2 : clamp(cam.x, -70, MW * TS - VW + 70);
  cam.y = MH * TS <= VH ? (MH * TS - VH) / 2 : clamp(cam.y, -110, MH * TS - VH + 40);
}
function updateAmbient(dt) {
  const th = CH.theme, want = 45;
  while (ambient.length < want) {
    const a = { x: cam.x + Math.random() * VW, y: cam.y + Math.random() * VH, t: Math.random() * 10, life: rnd(4, 9) };
    if (th === 'bazaar') { a.vx = rnd(-8, 8); a.vy = rnd(-25, -10); a.col = '255,160,70'; a.s = rnd(1, 2.2); }
    if (th === 'jungle') { a.vx = rnd(-10, 10); a.vy = rnd(-10, 10); a.col = '190,255,120'; a.s = rnd(1.4, 2.6); a.fly = true; }
    if (th === 'palace') { a.vx = rnd(-5, 5); a.vy = rnd(3, 10); a.col = '255,230,170'; a.s = rnd(.8, 1.6); }
    if (th === 'well') { a.vx = rnd(-6, 6); a.vy = rnd(-18, -6); a.col = '180,120,255'; a.s = rnd(1, 2.2); }
    ambient.push(a);
  }
  for (const a of ambient) {
    a.t += dt; a.life -= dt;
    if (a.fly) { a.vx += rnd(-40, 40) * dt; a.vy += rnd(-40, 40) * dt; a.vx = clamp(a.vx, -20, 20); a.vy = clamp(a.vy, -20, 20); }
    a.x += a.vx * dt; a.y += a.vy * dt;
    if (a.x < cam.x - 40 || a.x > cam.x + VW + 40 || a.y < cam.y - 40 || a.y > cam.y + VH + 40) a.life = 0;
  }
  ambient = ambient.filter(a => a.life > 0);
}

function updatePlayer(dt) {
  let ax = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  let ay = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y;
  const m = Math.hypot(ax, ay);
  if (m > 1) { ax /= m; ay /= m; }
  P.moving = m > .15;
  if (P.moving) { const n = Math.hypot(ax, ay); P.fx = ax / n; P.fy = ay / n; P.walk += dt * 13; if (Math.random() < dt * 8) parts.push({ x: P.x + rnd(-4, 4), y: P.y + 11, vx: rnd(-10, 10), vy: rnd(-12, -2), life: .4, max: .4, color: 'rgba(200,190,170,.5)', s: 3 }); }
  P.inv -= dt; P.atkCd -= dt; P.atkT -= dt; P.dashCd -= dt;
  let vx, vy;
  if (P.dashT > 0) {
    P.dashT -= dt; vx = P.dvx; vy = P.dvy;
    parts.push({ x: P.x, y: P.y, vx: 0, vy: 0, life: .25, max: .25, color: '#4da3ff', s: 9 });
  } else { vx = ax * 178; vy = ay * 178; }
  vx += P.kx; vy += P.ky;
  P.kx *= Math.max(0, 1 - 10 * dt); P.ky *= Math.max(0, 1 - 10 * dt);
  moveEnt(P, vx * dt, vy * dt);

  const nearLamp = lamps.some(l => l.lit && dist(l, P) < 170);
  P.energy = Math.min(100, P.energy + dt * (nearLamp ? 35 : 7));

  if (pressed.has('attack') && P.atkCd <= 0) {
    if (time - P.lastAtk > .7) P.combo = 0;
    P.combo = P.combo % 3 + 1; P.lastAtk = time;
    const heavy = P.combo === 3;
    P.atkCd = heavy ? .42 : .24; P.atkT = .16; P.heavy = heavy; SND.sfx(heavy ? 'heavy' : 'swing');
    const range = (heavy ? 62 : 50) + (stats.light - 150) * .12, arc = heavy ? 1.6 : 1.2, dmg = stats.melee * (heavy ? 1.7 : 1);
    const fa = Math.atan2(P.fy, P.fx); let hit = false;
    for (const E of enemies) {
      const dx = E.x - P.x, dy = E.y - P.y, dd = Math.hypot(dx, dy);
      if (dd < range + E.r && (Math.abs(angDiff(Math.atan2(dy, dx), fa)) < arc || dd < E.r + P.r + 6)) { damageEnemy(E, dmg, P.x, P.y, heavy ? 1.7 : 1); hit = true; }
    }
    if (boss && boss.active) {
      const dx = boss.x - P.x, dy = boss.y - P.y, dd = Math.hypot(dx, dy);
      if (dd < range + boss.r && (Math.abs(angDiff(Math.atan2(dy, dx), fa)) < arc || dd < boss.r + P.r + 6)) { damageBoss(dmg); hit = true; }
    }
    if (hit) { hitStop = heavy ? .07 : .035; if (heavy) shake = Math.max(shake, 5); }
    P.kx += P.fx * (heavy ? 150 : 70); P.ky += P.fy * (heavy ? 150 : 70);
  }
  if (pressed.has('blast')) {
    if (P.energy >= stats.blastCost) {
      P.energy -= stats.blastCost; SND.sfx('blast');
      bullets.push({ x: P.x + P.fx * 14, y: P.y + P.fy * 14, vx: P.fx * 450, vy: P.fy * 450, r: 7, life: 1.3, enemy: false, dmg: stats.blastDmg });
    } else toast('Energy kam hai! Jalte lamp ke paas ruko.', 1.2);
  }
  if (pressed.has('dash') && P.dashCd <= 0) {
    P.dashCd = stats.dashCd; P.dashT = .16; P.inv = Math.max(P.inv, .24);
    P.dvx = P.fx * 560; P.dvy = P.fy * 560; SND.sfx('dash'); bump('dash');
  }
  P.near = null; let bd = 1e9;
  const consider = (o, kind, r) => { const d = dist(o, P); if (d < r && d < bd) { bd = d; P.near = { o, kind }; } };
  for (const l of lamps) if (!l.lit) consider(l, 'lamp', 48);
  for (const n of npcs) consider(n, 'npc', 62);
  for (const v of villagers) if (!v.freed) consider(v, 'vill', 50);
  for (const c of chests) if (!c.open) consider(c, 'chest', 46);
  if (pressed.has('interact') && P.near) {
    const { o, kind } = P.near;
    if (kind === 'lamp') lightLamp(o); else if (kind === 'npc') talk(o); else if (kind === 'vill') freeVillager(o); else openChest(o);
  }
}

function updateEnemies(dt) {
  for (const E of enemies) {
    if (E.dead) continue;
    E.t += dt; E.flash -= dt; E.cd -= dt; E.stT -= dt;
    const dx = P.x - E.x, dy = P.y - E.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    if (d < 300) E.aggro = true; else if (d > 560 && !E.summoned) E.aggro = false;
    let mx = 0, my = 0;
    if (E.aggro) {
      if (E.type === 'c') {
        const w = Math.sin(E.t * 5) * .5; mx = (nx - ny * w) * E.spd; my = (ny + nx * w) * E.spd;
      } else if (E.type === 'w') {
        if (d < 170) { mx = -nx * E.spd; my = -ny * E.spd; } else if (d > 250) { mx = nx * E.spd; my = ny * E.spd; } else { mx = -ny * E.spd * .8; my = nx * E.spd * .8; }
        if (E.cd <= 0 && d < 420) { E.cd = 2.1; shoot(E.x, E.y, Math.atan2(dy, dx), 175); SND.sfx('shoot'); }
      } else if (E.type === 'b') {
        if (E.st === 'walk') { mx = nx * E.spd; my = ny * E.spd; if (E.cd <= 0 && d < 260) { E.st = 'tele'; E.stT = .55; } }
        else if (E.st === 'tele') { E.cx = nx; E.cy = ny; if (E.stT <= 0) { E.st = 'charge'; E.stT = .55; } }
        else if (E.st === 'charge') { mx = E.cx * 340; my = E.cy * 340; if (E.stT <= 0) { E.st = 'walk'; E.cd = 2.6; } }
      } else if (E.type === 'g') {
        if (E.st === 'walk') { mx = nx * E.spd; my = ny * E.spd; if (E.cd <= 0 && d < 80) { E.st = 'tele'; E.stT = .7; } }
        else if (E.st === 'tele' && E.stT <= 0) {
          waves.push({ x: E.x, y: E.y, r: 10, max: 90, spd: 240, hit: false, col: '110,230,255', vis: true });
          shake = Math.max(shake, 5); SND.sfx('slam'); E.st = 'walk'; E.cd = 2.4;
        }
      } else if (E.type === 'x') {
        if (E.st === 'walk') { mx = nx * E.spd; my = ny * E.spd; if (d < 55) { E.st = 'fuse'; E.stT = .75; SND.sfx('beep'); } }
        else if (E.st === 'fuse') { if (Math.random() < dt * 10) SND.sfx('beep'); if (E.stT <= 0) { explode(E, true); continue; } }
      }
    }
    for (const l of lamps) if (l.lit) {
      const ld = dist(l, E);
      if (ld < 150) {
        E.hp -= dt * 2.2; E.flash = .05;
        mx += (E.x - l.x) / (ld || 1) * 70; my += (E.y - l.y) / (ld || 1) * 70;
        if (Math.random() < dt * 8) burst(E.x, E.y, 1, '#ffcf5a', 40, true);
        if (E.hp <= 0) { killEnemy(E, false); break; }
      }
    }
    if (E.dead) continue;
    moveEnt(E, (mx + E.kx) * dt, (my + E.ky) * dt);
    E.kx *= Math.max(0, 1 - 8 * dt); E.ky *= Math.max(0, 1 - 8 * dt);
    if (d < E.r + P.r && E.type !== 'x') hurtPlayer(1, E.x, E.y);
  }
  for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++) {
    const a = enemies[i], b = enemies[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, o = a.r + b.r - d;
    if (o > 0) { moveEnt(a, -dx / d * o / 2, -dy / d * o / 2); moveEnt(b, dx / d * o / 2, dy / d * o / 2); }
  }
  enemies = enemies.filter(e => !e.dead);
}
function updateWaves(dt) {
  for (const w of waves) {
    w.r += w.spd * dt;
    if (!w.hit && P.inv <= 0 && Math.abs(Math.hypot(P.x - w.x, P.y - w.y) - w.r) < 13) { w.hit = true; hurtPlayer(1, w.x, w.y); }
    if (w.r >= w.max) w.dead = true;
  }
  waves = waves.filter(w => !w.dead);
}

function updateBoss(dt) {
  const B = boss;
  if (!B || !B.active || B.dead || B.dying) return;
  B.t += dt; B.flash -= dt; B.stT -= dt;
  const dx = P.x - B.x, dy = P.y - B.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  if (B.type === 'darban') bossDarban(B, dt, nx, ny);
  else if (B.type === 'rani') bossRani(B, dt, nx, ny, d);
  else if (B.type === 'raja') bossRaja(B, dt, nx, ny);
  else bossSaaya(B, dt, nx, ny);
  if (d < B.r + P.r) hurtPlayer(1, B.x, B.y);
}
function doCharge(B, dt, sp, onEnd) {
  const bx = B.x, by = B.y;
  moveEnt(B, B.cx * sp * dt, B.cy * sp * dt);
  if (Math.random() < .6) parts.push({ x: B.x, y: B.y, vx: 0, vy: 0, life: .3, max: .3, color: 'rgba(60,20,30,.6)', s: 16 });
  const blocked = Math.hypot(B.x - bx, B.y - by) < sp * dt * .4;
  if (blocked || B.stT <= 0) { if (blocked) { shake = 10; SND.sfx('slam'); } onEnd(); }
}
function bossDarban(B, dt, nx, ny) {
  const rage = B.hp < B.maxHp * .5;
  if (B.st === 'idle') { B.st = 'chase'; B.stT = 1.5; }
  if (B.st === 'chase') {
    const s = rage ? 95 : 70; moveEnt(B, nx * s * dt, ny * s * dt);
    if (B.stT <= 0) { B.st = 'tele'; B.stT = rage ? .5 : .7; }
  } else if (B.st === 'tele') {
    if (B.stT > .15) { B.cx = nx; B.cy = ny; }
    if (B.stT <= 0) { B.st = 'charge'; B.stT = .75; SND.sfx('dash'); }
  } else if (B.st === 'charge') {
    doCharge(B, dt, rage ? 470 : 390, () => {
      if (rage) ring(B.x, B.y, 12, 160, B.t);
      B.cycle++; if (B.cycle % 3 === 0) summon('c', 2, B);
      B.st = 'chase'; B.stT = rage ? 1.5 : 2.1;
    });
  }
}
function teleport(B) {
  burst(B.x, B.y, 22, '#9d4edd', 140, true);
  for (let k = 0; k < 40; k++) {
    const a = Math.random() * TAU, r = rnd(60, 230), ox = B.x, oy = B.y;
    B.x = B.sx + Math.cos(a) * r; B.y = B.sy + Math.sin(a) * r;
    if (!hitsWall(B) && dist(B, P) > 150) break;
    B.x = ox; B.y = oy;
  }
  burst(B.x, B.y, 22, '#9d4edd', 140, true);
}
function bossRani(B, dt, nx, ny, d) {
  const rage = B.hp < B.maxHp * .5;
  if (B.st === 'idle') { B.st = 'float'; B.stT = 1.2; }
  if (B.st === 'float') {
    let mx = -ny * 90, my = nx * 90;
    if (d < 150) { mx -= nx * 80; my -= ny * 80; } else if (d > 260) { mx += nx * 80; my += ny * 80; }
    moveEnt(B, mx * dt, my * dt);
    if (B.stT <= 0) {
      B.cycle++;
      const pat = B.cycle % 3;
      if (pat === 1) { ring(B.x, B.y, rage ? 18 : 12, 150, B.t); B.stT = rage ? 1.1 : 1.5; }
      else if (pat === 2) { B.st = 'volley'; B.n = rage ? 4 : 3; B.stT = 0; }
      else { teleport(B); if (rage && enemies.length < 4) summon('w', 1, B); B.stT = .9; }
    }
  } else if (B.st === 'volley') {
    if (B.stT <= 0) {
      aimed(B.x, B.y, nx, ny, rage ? 5 : 3, .5, 210);
      B.n--; B.stT = .38;
      if (B.n <= 0) { B.st = 'float'; B.stT = 1.2; }
    }
  }
}
function bossRaja(B, dt, nx, ny) {
  const rage = B.hp < B.maxHp * .5;
  if (B.st === 'idle') { B.st = 'walk'; B.stT = 1.5; }
  if (B.st === 'walk') {
    moveEnt(B, nx * 52 * dt, ny * 52 * dt);
    if (B.stT <= 0) {
      const list = ['slam', 'rocks', 'summon', 'slam', 'rocks'];
      const pick = list[B.cycle++ % list.length];
      if (pick === 'slam') { B.st = 'slamT'; B.stT = .9; B.n = rage ? 2 : 1; }
      else if (pick === 'rocks') { B.st = 'rocks'; B.n = rage ? 4 : 3; B.stT = 0; }
      else { summon('c', 2, B); summon('x', 1, B); B.st = 'walk'; B.stT = 1.4; }
    }
  } else if (B.st === 'slamT') {
    if (B.stT <= 0) {
      waves.push({ x: B.x, y: B.y, r: 14, max: 280, spd: 290, hit: false, col: '255,150,90', vis: true });
      shake = 12; SND.sfx('slam'); burst(B.x, B.y + B.r, 24, '#8a8070', 200);
      B.n--; if (B.n > 0) { B.stT = .55; } else { B.st = 'walk'; B.stT = rage ? 1.2 : 1.8; }
    }
  } else if (B.st === 'rocks') {
    if (B.stT <= 0) {
      aimed(B.x, B.y, nx, ny, rage ? 5 : 3, .7, rage ? 250 : 215, 'rock');
      B.n--; B.stT = .5;
      if (B.n <= 0) { B.st = 'walk'; B.stT = 1.5; }
    }
  }
}
function bossSaaya(B, dt, nx, ny) {
  const f = B.hp / B.maxHp, ph = f > .6 ? 1 : f > .25 ? 2 : 3;
  if (B.st === 'idle') { B.st = 'rest'; B.stT = 1; }
  if (B.st === 'rest') {
    moveEnt(B, nx * 45 * dt, ny * 45 * dt);
    if (B.stT <= 0) {
      const list = ph === 1 ? ['spiral', 'shotgun', 'summon'] : ['spiral', 'shotgun', 'tele', 'summon', 'nova'];
      B.st = list[B.cycle++ % list.length]; B.n = 3; B.sub = 0;
      B.stT = B.st === 'spiral' ? 3 : B.st === 'tele' ? .7 : 0;
    }
  } else if (B.st === 'spiral') {
    B.sub -= dt;
    if (B.sub <= 0) {
      B.sub = ph === 3 ? .09 : .12;
      const arms = ph === 3 ? 4 : ph === 2 ? 3 : 2;
      for (let i = 0; i < arms; i++) shoot(B.x, B.y, B.ang + i * TAU / arms, 135);
      B.ang += .27;
    }
    if (B.stT <= 0) { B.st = 'rest'; B.stT = 1; }
  } else if (B.st === 'shotgun') {
    if (B.stT <= 0) {
      aimed(B.x, B.y, nx, ny, ph === 1 ? 6 : 8, .9, 190);
      B.n--; B.stT = .5;
      if (B.n <= 0) { B.st = 'rest'; B.stT = 1; }
    }
  } else if (B.st === 'summon') {
    summon('c', ph === 1 ? 2 : 3, B); if (ph >= 2) summon('x', 1, B); if (ph === 3) summon('w', 1, B);
    B.st = 'rest'; B.stT = 1.2;
  } else if (B.st === 'nova') {
    waves.push({ x: B.x, y: B.y, r: 20, max: 320, spd: 260, hit: false, col: '170,110,255', vis: true });
    ring(B.x, B.y, 20, 120, B.t); shake = 10; B.st = 'rest'; B.stT = 1.2;
  } else if (B.st === 'tele') {
    if (B.stT > .15) { B.cx = nx; B.cy = ny; }
    if (B.stT <= 0) { B.st = 'charge'; B.stT = .8; SND.sfx('dash'); }
  } else if (B.st === 'charge') {
    doCharge(B, dt, 430, () => { ring(B.x, B.y, 14, 150, B.t); B.st = 'rest'; B.stT = 1; });
  }
}

function updateBullets(dt) {
  for (const b of bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) { b.dead = true; continue; }
    if (solidAt(b.x, b.y)) { b.dead = true; burst(b.x, b.y, 5, b.enemy ? (b.kind === 'rock' ? '#8a8070' : '#b06cff') : '#ffd166', 70); continue; }
    if (b.enemy) {
      if (Math.hypot(b.x - P.x, b.y - P.y) < b.r + P.r - 3 && P.inv <= 0) { hurtPlayer(1, b.x - b.vx, b.y - b.vy); b.dead = true; }
    } else {
      for (const E of enemies) if (!E.dead && Math.hypot(b.x - E.x, b.y - E.y) < b.r + E.r) { damageEnemy(E, b.dmg, b.x - b.vx, b.y - b.vy, 1, 'blast'); b.dead = true; break; }
      if (!b.dead && boss && boss.active && !boss.dead && Math.hypot(b.x - boss.x, b.y - boss.y) < b.r + boss.r) { damageBoss(b.dmg, 'blast'); b.dead = true; }
      if (b.dead) { burst(b.x, b.y, 10, '#ffd166', 110, true); tlights.push({ x: b.x, y: b.y, r: 110, t: .2, max: .2, col: '255,210,120' }); }
    }
  }
  bullets = bullets.filter(b => !b.dead);
  enemies = enemies.filter(e => !e.dead);
}

// ---------------------------------------------------------------- rendering
function wrap(text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
function button(x, y, w, h, label, fn, hot, opts = {}) {
  ui.push({ x, y, w, h, fn });
  ctx.fillStyle = 'rgba(12,10,24,.92)'; rrect(ctx, x, y, w, h, 10); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, hot ? 'rgba(255,209,102,.28)' : 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; rrect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = hot ? 'rgba(255,209,102,.9)' : 'rgba(255,209,102,.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = opts.dim ? 'rgba(255,230,168,.4)' : '#ffe6a8'; ctx.font = `600 ${opts.size || 18}px system-ui, sans-serif`;
  ctx.textAlign = opts.left ? 'left' : 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, opts.left ? x + 18 : x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}
function drawEyes(x, y, r, col, size) {
  const dx = P.x - x, dy = P.y - y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
  const ex = x + nx * r * .3, ey = y - r * .15 + ny * r * .2;
  for (const s of [-1, 1]) {
    const px = ex + s * r * .35;
    ctx.fillStyle = `rgba(${col},.25)`; fc(ctx, px, ey, size * 2.4);
    ctx.fillStyle = `rgb(${col})`; fc(ctx, px, ey, size);
    ctx.fillStyle = 'rgba(255,255,255,.8)'; fc(ctx, px - size * .3, ey - size * .3, size * .3);
  }
}
function lightList() {
  const L = [], flick = 1 + Math.sin(time * 13) * .02 + Math.sin(time * 7.3) * .025;
  let pr = stats.light * flick;
  if (boss && boss.type === 'saaya' && boss.active && boss.hp < boss.maxHp * .25 && !boss.dying) pr *= .78;
  if (state !== 'dead') L.push([P.x, P.y, pr, '255,190,100', .16]);
  if (companion) L.push([companion.x, companion.y, 95, '180,255,120', .18]);
  for (const l of lamps) L.push([l.x, l.y - 16, l.lit ? 180 + Math.sin(time * 9 + l.x) * 5 : 28, '255,180,80', l.lit ? .2 : 0]);
  for (const it of items) L.push([it.x, it.y, it.type === 'stone' ? 160 : it.type === 'shard' ? 64 : it.type === 'page' ? 50 : it.type === 'coin' ? 18 : 34, it.type === 'shard' ? '120,230,255' : it.type === 'stone' ? '255,210,90' : null, .2]);
  for (const b of bullets) if (!b.enemy) L.push([b.x, b.y, 90, '255,210,120', .25]);
  for (const n of npcs) L.push([n.x + (n.type === 'gul' ? 20 : 0), n.y, n.type === 'tara' ? 85 : 70, n.type === 'tara' ? '180,255,120' : '255,140,60', .2]);
  for (const c of chests) if (!c.open) L.push([c.x, c.y, 30, '255,210,90', .15]);
  for (const g of glows) if (g.x > cam.x - 100 && g.x < cam.x + VW + 100 && g.y > cam.y - 100 && g.y < cam.y + VH + 100) L.push([g.x, g.y, (g.win ? .55 : 1) * g.r * (1 + Math.sin(time * 3 + g.f) * .06), g.col, g.a * .5]);
  if (P.atkT > 0) L.push([P.x + P.fx * 34, P.y + P.fy * 34, P.heavy ? 130 : 90, '255,230,160', .2]);
  if (boss && !boss.dead && boss.active) L.push([boss.x, boss.y, boss.r * 2.8, boss.type === 'raja' ? '110,230,255' : '170,90,255', .15]);
  for (const t of tlights) L.push([t.x, t.y, t.r * (t.t / t.max), t.col, .5 * t.t / t.max]);
  for (const w of waves) if (w.vis) L.push([w.x, w.y, w.r + 30, w.col, .1]);
  return L;
}
function drawWorld() {
  const sx = (Math.random() - .5) * shake, sy = (Math.random() - .5) * shake;
  const ox = Math.round(-cam.x + sx), oy = Math.round(-cam.y + sy);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  ctx.drawImage(mapCv, ox, oy, MW * TS, MH * TS);
  ctx.save(); ctx.translate(ox, oy);
  drawWaterAnim(ctx); drawGateTiles(ctx);
  for (const it of items) drawItem(ctx, it);
  const sorted = [];
  for (const l of lamps) sorted.push([l.y + 14, () => drawLamp(ctx, l)]);
  for (const c of chests) sorted.push([c.y + 6, () => drawChest(ctx, c)]);
  for (const v of villagers) sorted.push([v.y + 10, () => drawVillager(ctx, v)]);
  for (const n of npcs) sorted.push([n.y + 10, () => drawNPC(ctx, n)]);
  for (const E of enemies) sorted.push([E.y + E.r, () => drawEnemy(ctx, E)]);
  if (boss && !boss.dead) sorted.push([boss.y + boss.r, () => drawBoss(ctx, boss)]);
  if (state !== 'dead' && !(P.inv > 0 && P.dashT <= 0 && Math.floor(time * 18) % 2)) sorted.push([P.y + 11, () => drawSaif(ctx, P)]);
  sorted.sort((a, b) => a[0] - b[0]); for (const s of sorted) s[1]();
  if (P.atkT > 0 && state !== 'dead') {
    const a = Math.atan2(P.fy, P.fx), r = (P.heavy ? 52 : 40) + (stats.light - 150) * .12, al = P.atkT / .16, arc = P.heavy ? 1.5 : 1.1;
    ctx.strokeStyle = `rgba(255,236,170,${al})`; ctx.lineWidth = P.heavy ? 10 : 7; ctx.beginPath(); ctx.arc(P.x, P.y, r, a - arc, a + arc); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${al * .8})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, r + 3, a - arc * .8, a + arc * .8); ctx.stroke();
  }
  for (const b of bullets) if (!b.enemy) { ctx.fillStyle = 'rgba(255,209,102,.4)'; fc(ctx, b.x, b.y, b.r * 2.2); ctx.fillStyle = '#fff6d5'; fc(ctx, b.x, b.y, b.r); }
  for (const p of parts) if (!p.glow) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  ctx.globalAlpha = 1;
  ctx.restore();

  // andhera + rangeen roshni
  const lights = lightList();
  dctx.setTransform(RS, 0, 0, RS, 0, 0);
  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, VW, VH);
  dctx.fillStyle = `rgba(3,3,12,${CH.dark})`; dctx.fillRect(0, 0, VW, VH);
  dctx.globalCompositeOperation = 'destination-out';
  for (const [wx, wy, r] of lights) {
    const x = wx + ox, y = wy + oy;
    if (r <= 0 || x < -r || y < -r || x > VW + r || y > VH + r) continue;
    const g = dctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.5, 'rgba(0,0,0,.82)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g; dctx.beginPath(); dctx.arc(x, y, r, 0, TAU); dctx.fill();
  }
  ctx.drawImage(dark, 0, 0, VW, VH);
  ctx.globalCompositeOperation = 'lighter';
  for (const [wx, wy, r, col, a] of lights) {
    if (!col || !a || r <= 0) continue;
    const x = wx + ox, y = wy + oy;
    if (x < -r || y < -r || x > VW + r || y > VH + r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * .85);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; fc(ctx, x, y, r * .85);
  }
  ctx.globalCompositeOperation = 'source-over';

  // fog
  for (let i = 0; i < 5; i++) {
    const fx = ((i * 337 + time * (8 + i * 3)) % (VW + 400)) - 200, fy = (i * 151) % VH + Math.sin(time * .3 + i) * 30;
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 220); g.addColorStop(0, `rgba(${CH.fog},.045)`); g.addColorStop(1, `rgba(${CH.fog},0)`);
    ctx.fillStyle = g; fc(ctx, fx, fy, 220);
  }

  // chamakti cheezein (andhere ke upar)
  ctx.save(); ctx.translate(ox, oy);
  ctx.globalCompositeOperation = 'lighter';
  for (const a of ambient) {
    const al = Math.min(1, a.life) * (a.fly ? (.5 + .5 * Math.sin(a.t * 4)) : .7);
    ctx.fillStyle = `rgba(${a.col},${al * .25})`; fc(ctx, a.x, a.y, a.s * 3);
    ctx.fillStyle = `rgba(${a.col},${al})`; fc(ctx, a.x, a.y, a.s);
  }
  for (const p of parts) if (p.glow) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; fc(ctx, p.x, p.y, p.s * .7); }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  drawGlowLayer();
  ctx.restore();

  const v = ctx.createRadialGradient(VW / 2, VH / 2, VH * .38, VW / 2, VH / 2, VW * .68);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VW, VH);
  if (flashA > 0) { ctx.fillStyle = `rgba(255,240,220,${flashA * .5})`; ctx.fillRect(0, 0, VW, VH); }
  if (state === 'play' && P.hp === 1) { ctx.fillStyle = `rgba(160,0,20,${.12 + .08 * Math.sin(time * 5)})`; ctx.fillRect(0, 0, VW, VH); }
}
function drawGlowLayer() {
  for (const E of enemies) {
    const col = { c: '255,60,60', w: '210,130,255', b: '255,150,40', g: '110,230,255', x: '255,200,80' }[E.type];
    const fy = E.type === 'w' ? Math.sin(E.t * 3) * 3 - 4 : E.type === 'g' ? -E.r - 3 : 0;
    if (E.type !== 'x') drawEyes(E.x, E.y + fy, E.type === 'g' ? 10 : E.r, col, E.type === 'b' ? 3 : 2.3);
    if (E.hp < E.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(E.x - 14, E.y - E.r - 14, 28, 4);
      ctx.fillStyle = '#c77dff'; ctx.fillRect(E.x - 14, E.y - E.r - 14, 28 * Math.max(0, E.hp / E.maxHp), 4);
    }
    if (E.type === 'b' && E.st === 'tele') {
      ctx.strokeStyle = `rgba(255,80,40,${.4 + .4 * Math.sin(time * 30)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(E.x, E.y); ctx.lineTo(E.x + E.cx * 180, E.y + E.cy * 180); ctx.stroke();
    }
    if (E.type === 'x' && E.st === 'fuse') { ctx.strokeStyle = `rgba(255,120,60,${.5 + .5 * Math.sin(time * 40)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(E.x, E.y, 75, 0, TAU); ctx.stroke(); }
  }
  const B = boss;
  if (B && !B.dead) {
    const col = { darban: '255,60,40', rani: '225,150,255', raja: '110,230,255', saaya: '255,255,255' }[B.type];
    const fy = B.type === 'rani' ? Math.sin(B.t * 2) * 4 - 6 : B.type === 'raja' ? -B.r * 1.05 : 0;
    drawEyes(B.x, B.y + fy, B.type === 'raja' ? 18 : B.r, col, B.type === 'saaya' ? 4.5 : 3.5);
    if (B.st === 'tele' && B.active) {
      ctx.strokeStyle = `rgba(255,60,60,${.4 + .4 * Math.sin(time * 30)})`; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x + B.cx * 420, B.y + B.cy * 420); ctx.stroke();
    }
  }
  for (const w of waves) {
    const a = Math.max(0, 1 - w.r / w.max);
    ctx.strokeStyle = `rgba(${w.col},${a * .9})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a * .5})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, TAU); ctx.stroke();
  }
  for (const b of bullets) if (b.enemy) {
    if (b.kind === 'rock') {
      ctx.fillStyle = 'rgba(255,140,80,.25)'; fc(ctx, b.x, b.y, b.r * 1.8);
      ctx.fillStyle = '#7a7266'; fc(ctx, b.x, b.y, b.r); ctx.fillStyle = '#a89e8e'; fc(ctx, b.x - 3, b.y - 3, b.r * .45);
    } else {
      ctx.fillStyle = 'rgba(170,60,255,.35)'; fc(ctx, b.x, b.y, b.r * 2.2);
      ctx.fillStyle = '#e6c2ff'; fc(ctx, b.x, b.y, b.r * .8);
    }
  }
  const drawFirefly = (x, y) => {
    ctx.strokeStyle = 'rgba(220,255,200,.55)'; ctx.lineWidth = 1.2; const w = Math.sin(time * 30) * 4;
    ctx.beginPath(); ctx.ellipse(x - 5, y - 3, 5, Math.abs(2 + w * .3), -.5, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 5, y - 3, 5, Math.abs(2 - w * .3), .5, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(184,245,90,.35)'; fc(ctx, x, y, 13); ctx.fillStyle = '#e8ffb0'; fc(ctx, x, y, 4);
  };
  for (const n of npcs) {
    if (n.type === 'tara') drawFirefly(n.x + Math.sin(n.t * 1.7) * 8, n.y + Math.sin(n.t * 2.3) * 6);
    if (!npcTalked) { ctx.fillStyle = '#ffd166'; ctx.font = 'bold 24px system-ui'; ctx.textAlign = 'center'; ctx.fillText('!', n.x, n.y - 30 + Math.sin(time * 5) * 3); }
  }
  if (companion) drawFirefly(companion.x, companion.y);
  for (const v of villagers) if (!v.freed) { ctx.fillStyle = `rgba(255,209,102,${.5 + .3 * Math.sin(time * 4)})`; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('?', v.x, v.y - 26); }
  if (P.near && state === 'play') {
    const t = { lamp: 'Lamp jalao', npc: 'Baat karo', vill: 'Azaad karo', chest: 'Khazana kholo' }[P.near.kind], x = P.near.o.x, y = P.near.o.y - 48;
    ctx.font = '600 14px system-ui'; ctx.textAlign = 'center';
    const w = ctx.measureText(t).width + 42;
    ctx.fillStyle = 'rgba(0,0,0,.75)'; rrect(ctx, x - w / 2, y - 16, w, 25, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffd166'; rrect(ctx, x - w / 2 + 6, y - 12, 18, 17, 3); ctx.fill();
    ctx.fillStyle = '#000'; ctx.fillText('E', x - w / 2 + 15, y + 1);
    ctx.fillStyle = '#fff'; ctx.fillText(t, x + 10, y + 1);
  }
  for (const f of floats) {
    ctx.globalAlpha = Math.min(1, f.t * 2); ctx.textAlign = 'center';
    ctx.font = `800 ${f.big ? 22 : 16}px system-ui`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD
function drawPanel(x, y, w, h, a = .55) {
  ctx.fillStyle = `rgba(8,8,18,${a})`; rrect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.25)'; ctx.lineWidth = 1; ctx.stroke();
}
function drawHUD() {
  const hx = touchMode ? 62 : 14;
  drawPanel(hx, 10, 214, 88);
  ctx.fillStyle = '#4da3ff'; fc(ctx, hx + 30, 42, 22); ctx.fillStyle = '#0d1a33'; fc(ctx, hx + 30, 42, 18);
  ctx.fillStyle = '#e0ac69'; fc(ctx, hx + 30, 45, 9); ctx.fillStyle = '#21140c'; ctx.beginPath(); ctx.arc(hx + 30, 43, 9.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#e07a3a'; ctx.fillRect(hx + 21, 54, 18, 3);
  for (let i = 0; i < stats.maxHp; i++) {
    const x = hx + 64 + (i % 7) * 20, y = 18 + Math.floor(i / 7) * 18;
    ctx.fillStyle = i < P.hp ? '#e63946' : 'rgba(255,255,255,.14)'; heartPath(ctx, x, y, 17); ctx.fill();
    if (i < P.hp) { ctx.fillStyle = 'rgba(255,255,255,.35)'; fc(ctx, x - 3, y + 5, 1.8); }
  }
  const ey = stats.maxHp > 7 ? 58 : 46;
  ctx.fillStyle = 'rgba(255,255,255,.1)'; rrect(ctx, hx + 58, ey, 144, 9, 4); ctx.fill();
  const g = ctx.createLinearGradient(hx + 58, 0, hx + 202, 0); g.addColorStop(0, '#ff9f1c'); g.addColorStop(1, '#ffe08a');
  ctx.fillStyle = P.energy >= stats.blastCost ? g : '#7a6438'; rrect(ctx, hx + 58, ey, Math.max(8, 144 * P.energy / 100), 9, 4); ctx.fill();
  ctx.textAlign = 'left'; ctx.font = 'bold 15px system-ui';
  ctx.fillStyle = '#ffd45a'; fc(ctx, hx + 66, ey + 25, 6); ctx.fillStyle = '#b8860b'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('S', hx + 66, ey + 28);
  ctx.textAlign = 'left'; ctx.font = 'bold 15px system-ui'; ctx.fillStyle = '#ffe6a8'; ctx.fillText(coins, hx + 77, ey + 30);
  ctx.fillStyle = '#bff6ff'; ctx.fillText(`✦ ${shardsGot}/${shardsNeed}`, hx + 140, ey + 30);

  // missions
  const ms = missionList(), mw = 268, mx = VW - mw - 12;
  drawPanel(mx, 10, mw, 30 + ms.length * 22);
  ctx.font = 'bold 12px system-ui'; ctx.fillStyle = 'rgba(255,209,102,.8)'; ctx.fillText(CH.name.toUpperCase(), mx + 12, 26);
  ms.forEach((m, i) => {
    const y = 46 + i * 22, done = !m.main && m.cur >= m.max;
    ctx.font = m.main ? 'bold 13px system-ui' : '13px system-ui';
    ctx.fillStyle = done ? '#7ee07e' : m.main ? '#fff' : 'rgba(255,255,255,.75)';
    ctx.fillText((m.main ? '➤ ' : done ? '✔ ' : '○ ') + m.label + (m.main ? '' : `  ${m.cur}/${m.max}`), mx + 12, y);
  });
  drawMinimap(VW - 162, 40 + ms.length * 22 + 8);

  if (boss && boss.active && !boss.dead && !boss.dying) {
    const w = 460, x = VW / 2 - w / 2, y = VH - 36;
    ctx.textAlign = 'center'; ctx.font = 'bold 17px Georgia, serif'; ctx.fillStyle = '#f1d4ff';
    ctx.fillText(boss.name + (boss.armored ? '  🛡' : ''), VW / 2, y - 9);
    ctx.fillStyle = 'rgba(0,0,0,.75)'; rrect(ctx, x - 3, y - 3, w + 6, 18, 6); ctx.fill();
    const bg = ctx.createLinearGradient(x, 0, x + w, 0); bg.addColorStop(0, boss.armored ? '#3a8a9a' : '#5a189a'); bg.addColorStop(1, boss.armored ? '#6ee6ff' : '#c77dff');
    ctx.fillStyle = bg; rrect(ctx, x, y, Math.max(6, w * boss.hp / boss.maxHp), 12, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 4, y + 2, Math.max(0, w * boss.hp / boss.maxHp - 8), 3);
    ctx.strokeStyle = 'rgba(255,209,102,.6)'; ctx.lineWidth = 1.5; rrect(ctx, x - 3, y - 3, w + 6, 18, 6); ctx.stroke();
  }
  if (comboN >= 3) {
    ctx.textAlign = 'right'; ctx.font = `900 ${26 + Math.min(14, comboN)}px Georgia, serif`;
    ctx.fillStyle = `rgba(255,${Math.max(80, 220 - comboN * 10)},80,${Math.min(1, comboT)})`;
    ctx.fillText(`${comboN}x COMBO`, VW - 20, VH * .62);
  }
  ctx.textAlign = 'center';
  toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.t * 2);
    ctx.font = '600 17px system-ui'; const w = Math.min(VW - 40, ctx.measureText(t.text).width + 34);
    ctx.fillStyle = 'rgba(0,0,0,.72)'; rrect(ctx, VW / 2 - w / 2, 140 + i * 38, w, 31, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffe6a8'; ctx.fillText(t.text, VW / 2, 161 + i * 38, VW - 60);
  });
  ctx.globalAlpha = 1;
  if (bannerT > 0 && state === 'play') {
    const a = Math.min(1, bannerT, (4.5 - bannerT) * 2); ctx.globalAlpha = a;
    const g2 = ctx.createLinearGradient(0, VH * .3 - 60, 0, VH * .3 + 30);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(.5, 'rgba(0,0,0,.55)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2; ctx.fillRect(0, VH * .3 - 60, VW, 90);
    ctx.shadowColor = 'rgba(255,180,80,.8)'; ctx.shadowBlur = 20;
    ctx.font = 'bold 46px Georgia, serif'; ctx.fillStyle = '#ffd166'; ctx.fillText(CH.name, VW / 2, VH * .3);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  if (joy.active) {
    ctx.fillStyle = 'rgba(255,255,255,.1)'; fc(ctx, joy.bx, joy.by, 55);
    ctx.strokeStyle = 'rgba(255,220,140,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.bx, joy.by, 55, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,140,.4)'; fc(ctx, joy.kx, joy.ky, 24);
  }
}
function drawMinimap(x, y) {
  const s = Math.min(150 / MW, 96 / MH), w = MW * s, h = MH * s;
  x = VW - 12 - w - 8;
  drawPanel(x - 4, y - 4, w + 8, h + 8, .6);
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    if (!explored[ty * MW + tx]) continue;
    const t = grid[ty][tx];
    ctx.fillStyle = t === 1 ? 'rgba(160,150,140,.55)' : t === 2 ? 'rgba(60,140,70,.7)' : t === 3 ? 'rgba(60,110,190,.7)' : t === 4 ? (gateOpen ? 'rgba(255,209,102,.4)' : '#ffd166') : 'rgba(255,255,255,.1)';
    ctx.fillRect(x + tx * s, y + ty * s, s + .2, s + .2);
  }
  const dot = (o, col, r) => { const tx = Math.floor(o.x / TS), ty = Math.floor(o.y / TS); if (explored[ty * MW + tx]) { ctx.fillStyle = col; fc(ctx, x + o.x / TS * s, y + o.y / TS * s, r); } };
  for (const l of lamps) dot(l, l.lit ? '#ffd166' : '#556', 1.8);
  for (const it of items) if (it.type === 'shard' || it.type === 'page' || it.type === 'stone') dot(it, it.type === 'page' ? '#e8dcb8' : '#7fe6ff', 2);
  for (const c of chests) if (!c.open) dot(c, '#e0a020', 2);
  for (const v of villagers) if (!v.freed) dot(v, '#c0c0d0', 2);
  if (boss && !boss.dead && boss.triggered) dot(boss, '#ff4d6d', 3);
  ctx.fillStyle = '#4da3ff'; fc(ctx, x + P.x / TS * s, y + P.y / TS * s, 2.8);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + P.x / TS * s, y + P.y / TS * s, 3.5 + Math.sin(time * 6), 0, TAU); ctx.stroke();
}
function drawAchPops() {
  achPop.forEach((p, i) => {
    const a = Math.min(1, p.t * 2, (4 - p.t) * 3), x = VW / 2 - 170, y = 12 + i * 62 - (1 - a) * 20;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(20,14,6,.92)'; rrect(ctx, x, y, 340, 56, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '28px system-ui'; ctx.textAlign = 'center'; ctx.fillText('🏆', x + 32, y + 38);
    ctx.textAlign = 'left'; ctx.font = 'bold 12px system-ui'; ctx.fillStyle = '#ffd166'; ctx.fillText('ACHIEVEMENT MILA!', x + 62, y + 20);
    ctx.font = 'bold 17px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(p.a[1], x + 62, y + 41);
    ctx.globalAlpha = 1;
  });
}
function drawDialog() {
  const L = dialog.lines[dialog.i];
  const bx = 30, by = VH - 168, bw = VW - 60, bh = 148;
  ctx.fillStyle = 'rgba(8,8,20,.95)'; rrect(ctx, bx, by, bw, bh, 14); ctx.fill();
  const g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, 'rgba(255,209,102,.08)'); g.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = g; rrect(ctx, bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.6)'; ctx.lineWidth = 2; rrect(ctx, bx, by, bw, bh, 14); ctx.stroke();
  let tx = bx + 26, ty = by + 46;
  if (L.spk) {
    const col = SPK[L.spk] || '#ccc', px = bx + 68, py = by + 74;
    const pg = ctx.createRadialGradient(px, py - 10, 4, px, py, 46); pg.addColorStop(0, col); pg.addColorStop(1, '#0a0a14');
    ctx.fillStyle = pg; fc(ctx, px, py, 46);
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 46, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; fc(ctx, px, py, 38);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 40px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(L.spk[0], px, py + 14);
    tx = bx + 134; ctx.textAlign = 'left'; ctx.font = 'bold 20px system-ui'; ctx.fillStyle = col; ctx.fillText(L.spk, tx, by + 34);
    ty = by + 66;
  }
  ctx.textAlign = 'left';
  ctx.font = L.spk ? '19px system-ui' : 'italic 21px Georgia, serif';
  ctx.fillStyle = '#f1ead8';
  const lines = wrap(L.text, bw - (tx - bx) - 30);
  let rem = Math.floor(dialog.shown);
  lines.forEach((ln, i) => { if (rem > 0) ctx.fillText(ln.slice(0, rem), tx, ty + i * 27); rem -= ln.length + 1; });
  const full = dialog.shown >= L.text.length;
  if (full && !L.choices && Math.floor(time * 2.5) % 2) {
    ctx.fillStyle = '#ffd166'; ctx.font = '15px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(touchMode ? 'tap ▼' : 'SPACE ▼', bx + bw - 18, by + bh - 14);
  }
  if (full && L.choices) {
    const n = L.choices.length, bh2 = n > 4 ? 40 : 46, gap = bh2 + 6;
    L.choices.forEach((c, i) => {
      button(bx + 80, by - (n - i) * gap - 6, bw - 160, bh2, `${i + 1}.  ${c[0]}`, () => { c[1](); nextLine(); }, i === 0, { size: n > 4 ? 16 : 18 });
    });
  }
}
function drawTitle() {
  drawNight(ctx, { lanterns: true });
  const lx = VW / 2, ly = 300;
  const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 160); g.addColorStop(0, 'rgba(255,190,80,.4)'); g.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = g; fc(ctx, lx, ly, 160);
  const bob = Math.sin(time * 2) * 4;
  ctx.fillStyle = '#6a4a1a'; ctx.fillRect(lx - 9, ly - 16 + bob, 18, 4); ctx.fillRect(lx - 8, ly + 14 + bob, 16, 4);
  const lg = ctx.createRadialGradient(lx, ly + bob, 1, lx, ly + bob, 14); lg.addColorStop(0, '#fffbe8'); lg.addColorStop(1, '#ffb43a');
  ctx.fillStyle = lg; ctx.fillRect(lx - 7, ly - 12 + bob, 14, 26);
  ctx.strokeStyle = '#6a4a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, ly - 30 + bob); ctx.lineTo(lx, ly - 16 + bob); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(255,170,60,.9)'; ctx.shadowBlur = 30;
  const tg = ctx.createLinearGradient(0, 80, 0, 160); tg.addColorStop(0, '#fff3c4'); tg.addColorStop(1, '#e09a20');
  ctx.font = 'bold 96px Georgia, serif'; ctx.fillStyle = tg; ctx.fillText('CHIRAGH', VW / 2, 150);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 26px Georgia, serif'; ctx.fillStyle = '#f1e3b8'; ctx.fillText('Noor Nagar ki Aakhri Roshni', VW / 2, 192);
  ctx.strokeStyle = 'rgba(255,209,102,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(VW / 2 - 180, 210); ctx.lineTo(VW / 2 + 180, 210); ctx.stroke();
  const s = loadSave(), bw = 320, bx = VW / 2 - bw / 2; let y = 236;
  button(bx, y, bw, 44, '1.  Nayi Kahani', startNew, true); y += 50;
  if (s && s.ch > 0) { button(bx, y, bw, 44, `2.  Jaari Rakhein (Baab ${s.ch + 1})`, continueGame); y += 50; }
  const got = Object.keys(ACHV.u).length;
  button(bx, y, bw, 44, `${ui.length + 1}.  Achievements  (${got}/${ACHS.length})`, () => { menuBack = 'title'; state = 'ach'; }); y += 50;
  button(bx, y, bw, 44, `${ui.length + 1}.  3D Horror Baab  (naya!)`, () => { location.href = '3d.html'; }); y += 50;
  button(bx, y, bw, 44, `${ui.length + 1}.  Music: ${SND.musicOn ? 'ON' : 'OFF'}`, () => { SND.init(); SND.toggleMusic(); });
  ctx.font = '13px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.textAlign = 'center';
  ctx.fillText('WASD chalna · SPACE hamla (3x combo) · K blast · SHIFT dash · E baat · M music · P rokna   |   Mobile: tap kar ke khelein', VW / 2, VH - 12);
}
function drawAchScreen() {
  drawNight(ctx, { smoke: false });
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center'; ctx.font = 'bold 36px Georgia, serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText(`🏆 Achievements  ${Object.keys(ACHV.u).length}/${ACHS.length}`, VW / 2, 56);
  ACHS.forEach((a, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = 70 + col * 420, y = 80 + row * 50, got = !!ACHV.u[a[0]];
    ctx.fillStyle = got ? 'rgba(255,209,102,.14)' : 'rgba(255,255,255,.05)'; rrect(ctx, x, y, 400, 42, 8); ctx.fill();
    ctx.strokeStyle = got ? 'rgba(255,209,102,.6)' : 'rgba(255,255,255,.1)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = '20px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(got ? '🏆' : '🔒', x + 24, y + 28);
    ctx.textAlign = 'left'; ctx.font = 'bold 15px system-ui'; ctx.fillStyle = got ? '#ffe6a8' : 'rgba(255,255,255,.5)'; ctx.fillText(a[1], x + 48, y + 19);
    ctx.font = '12px system-ui'; ctx.fillStyle = got ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.35)'; ctx.fillText(a[2], x + 48, y + 35);
  });
  button(VW / 2 - 100, VH - 54, 200, 40, 'Wapas', () => { state = menuBack; }, true);
}
function drawSummary() {
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, VW, VH);
  const w = 480, h = 330, x = VW / 2 - w / 2, y = 90;
  ctx.fillStyle = 'rgba(14,10,24,.96)'; rrect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = 'bold 30px Georgia, serif'; ctx.fillStyle = '#ffd166'; ctx.fillText('Baab Mukammal!', VW / 2, y + 46);
  ctx.font = '16px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(summary.name, VW / 2, y + 72);
  for (let i = 0; i < 3; i++) { ctx.font = '42px system-ui'; ctx.fillStyle = i < summary.stars ? '#ffd166' : 'rgba(255,255,255,.15)'; ctx.fillText('★', VW / 2 - 60 + i * 60, y + 124); }
  const m = Math.floor(summary.time / 60), s = Math.floor(summary.time % 60);
  const rows = [['Waqt', `${m}:${String(s).padStart(2, '0')}`], ['Saaye mitaye', summary.kills], ['Side missions', `${summary.done}/${summary.total}`], ['Chot khayi', summary.hits], ['Sikke', summary.coins]];
  rows.forEach((r, i) => {
    ctx.textAlign = 'left'; ctx.font = '17px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText(r[0], x + 70, y + 168 + i * 26);
    ctx.textAlign = 'right'; ctx.font = 'bold 17px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(r[1], x + w - 70, y + 168 + i * 26);
  });
  button(VW / 2 - 110, y + h + 16, 220, 46, 'Aage Chalo  ➜', () => { state = 'play'; afterSummary(); }, true);
}
function drawEnd() {
  drawNight(ctx, { stars: endKind === 'B', smoke: false, lanterns: endKind === 'B', dawn: endKind === 'B' });
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(255,170,60,.8)'; ctx.shadowBlur = 24;
  ctx.font = 'bold 52px Georgia, serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText(endKind === 'B' ? 'Raat Ka Muhafiz' : 'Bina Sitaron Ki Raat', VW / 2, 140); ctx.shadowBlur = 0;
  ctx.font = 'italic 22px Georgia, serif'; ctx.fillStyle = '#f1e3b8';
  ctx.fillText(endKind === 'B' ? 'Asli Ending — Shabaash, Saif!' : 'Ek aur ending bhi hai... kya aap usay dhoond sakte hain?', VW / 2, 182);
  ctx.font = '17px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText(`Achievements: ${Object.keys(ACHV.u).length}/${ACHS.length}   ·   Kul saaye mitaye: ${ACHV.c.kills || 0}`, VW / 2, 226);
  ctx.fillText('Shukriya "Chiragh" khelne ka!', VW / 2, 254);
  button(VW / 2 - 170, 290, 340, 46, '1.  Aakhri Baab dobara khelein', continueGame, true);
  button(VW / 2 - 170, 344, 340, 46, '2.  Nayi Kahani', startNew);
  button(VW / 2 - 170, 398, 340, 46, '3.  Achievements', () => { menuBack = 'end'; state = 'ach'; });
}
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center'; ctx.font = 'bold 42px Georgia, serif'; ctx.fillStyle = '#ffd166'; ctx.fillText('Ruka Hua', VW / 2, 150);
  const bx = VW / 2 - 140;
  button(bx, 190, 280, 44, '1.  Jaari Rakhein', () => { state = 'play'; }, true);
  button(bx, 242, 280, 44, `2.  Music: ${SND.musicOn ? 'ON' : 'OFF'}`, () => SND.toggleMusic());
  button(bx, 294, 280, 44, '3.  Achievements', () => { menuBack = 'pause'; state = 'ach'; });
  button(bx, 346, 280, 44, '4.  Main Menu', () => { state = 'title'; dialog = null; SND.play('title'); });
}
function drawFocusHint() {
  if (touchMode || document.hasFocus()) return;
  const t = 'Keyboard chalane ke liye pehle game par ek baar CLICK karein';
  ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  const w = ctx.measureText(t).width + 40;
  ctx.globalAlpha = .75 + .25 * Math.sin(time * 4);
  ctx.fillStyle = 'rgba(0,0,0,.88)'; rrect(ctx, VW / 2 - w / 2, 214, w, 36, 10); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.fillText(t, VW / 2, 238);
  ctx.globalAlpha = 1;
}
function draw() {
  ui = [];
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.textBaseline = 'alphabetic';
  if (state === 'title') { drawTitle(); drawAchPops(); drawFocusHint(); return; }
  if (state === 'ach') { drawAchScreen(); return; }
  if (state === 'end') { drawEnd(); drawAchPops(); drawFocusHint(); return; }
  if (dialog && dialog.bg) { drawNight(ctx, { lanterns: endKind === 'B' && state === 'dialog' && boss && boss.dying }); drawDialog(); drawAchPops(); drawFocusHint(); return; }
  if (!CH || !grid) return;
  drawWorld(); drawHUD();
  if (dialog) drawDialog();
  if (state === 'summary') drawSummary();
  if (state === 'pause') drawPause();
  if (state === 'dead') {
    ctx.fillStyle = `rgba(60,0,10,${.5 * (1 - deadT / 2.4) + .2})`; ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center'; ctx.font = 'bold 40px Georgia, serif'; ctx.fillStyle = '#ffd166';
    ctx.fillText('Chiragh bujh gaya...', VW / 2, VH / 2);
    ctx.font = '18px system-ui'; ctx.fillStyle = '#eee'; ctx.fillText('Aakhri jalaye hue lamp se dobara uth rahe ho', VW / 2, VH / 2 + 34);
  }
  drawAchPops(); drawFocusHint();
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (state !== 'pause' && state !== 'ach' && state !== 'summary') update(dt);
  else { time += dt; for (const a of achPop) a.t -= dt; achPop = achPop.filter(a => a.t > 0); pressed.clear(); }
  draw();
  syncTouchUI();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- input
function act(a) {
  SND.init();
  if (a === 'music') { SND.toggleMusic(); toast(`Music: ${SND.musicOn ? 'ON' : 'OFF'}`, 1.2); return; }
  if (state === 'title' || state === 'end' || state === 'ach' || state === 'summary') {
    if ((a === 'confirm' || a === 'attack') && ui[0]) ui[state === 'ach' ? ui.length - 1 : 0].fn();
    if (a === 'pause' && state === 'ach') state = menuBack;
    return;
  }
  if (state === 'dialog') { if (a === 'confirm' || a === 'attack' || a === 'interact') advanceDialog(); return; }
  if (state === 'pause') { if (a === 'pause') state = 'play'; else if (a === 'confirm' && ui[0]) ui[0].fn(); return; }
  if (state === 'play') { if (a === 'pause') { state = 'pause'; return; } pressed.add(a); }
}
const KEYMAP = { Space: 'attack', KeyJ: 'attack', Enter: 'confirm', KeyK: 'blast', ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash', KeyE: 'interact', Escape: 'pause', KeyP: 'pause', KeyM: 'music' };
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (/^Digit[1-9]$/.test(e.code)) { const b = ui[+e.code.slice(5) - 1]; if (b && state !== 'play') { SND.init(); b.fn(); } return; }
  if (KEYMAP[e.code]) act(KEYMAP[e.code]);
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

function toCanvas(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * VW / r.width, y: (e.clientY - r.top) * VH / r.height }; }
let touchShown = null;
function syncTouchUI() {
  const show = touchMode && (state === 'play');
  if (show !== touchShown) { document.getElementById('touch').classList.toggle('on', show); touchShown = show; }
}
function grabFocus() { try { window.focus(); cv.focus({ preventScroll: true }); } catch (_) {} }
cv.addEventListener('pointerdown', e => {
  grabFocus(); SND.init();
  e.preventDefault();
  if (e.pointerType === 'touch') touchMode = true;
  const p = toCanvas(e);
  for (const b of ui) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
  if (state === 'dialog') { advanceDialog(); return; }
  if (state === 'play') {
    if (touchMode && p.x < VW * .6) {
      joy.id = e.pointerId; joy.active = true; joy.bx = joy.kx = p.x; joy.by = joy.ky = p.y; joy.x = joy.y = 0;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    } else if (!touchMode) pressed.add('attack');
  }
});
cv.addEventListener('pointermove', e => {
  if (joy.id !== e.pointerId) return;
  const p = toCanvas(e); let dx = p.x - joy.bx, dy = p.y - joy.by; const d = Math.hypot(dx, dy);
  if (d > 55) { dx = dx / d * 55; dy = dy / d * 55; }
  joy.kx = joy.bx + dx; joy.ky = joy.by + dy; joy.x = dx / 55; joy.y = dy / 55;
});
const endJoy = e => { if (joy.id === e.pointerId) { joy.id = null; joy.active = false; joy.x = joy.y = 0; } };
cv.addEventListener('pointerup', endJoy); cv.addEventListener('pointercancel', endJoy);
document.querySelectorAll('.tb').forEach(b => b.addEventListener('pointerdown', e => {
  grabFocus(); e.preventDefault(); e.stopPropagation(); touchMode = true; act(b.dataset.a);
}));

resize();
grabFocus();
SND.play('title');
requestAnimationFrame(frame);
