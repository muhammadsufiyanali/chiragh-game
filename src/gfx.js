'use strict';
// =====================================================================
//  Graphics: naqshe ki textures, sajawat, characters, bosses, title art
// =====================================================================
const TAU = Math.PI * 2;
function fc(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }
function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fill(); }
function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
function hash(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, sc, s = 0) {
  const gx = x / sc, gy = y / sc, x0 = Math.floor(gx), y0 = Math.floor(gy), u0 = gx - x0, v0 = gy - y0;
  const sm = t => t * t * (3 - 2 * t), u = sm(u0), v = sm(v0);
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (amt > 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; } else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// ---------------------------------------------------------------- map prerender
let mapCv = null, mapRS = 1, decor = [], glows = [];
const tileAt = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? 1 : grid[y][x];
const isWall = (x, y) => tileAt(x, y) === 1;

function buildDecor() {
  decor = []; glows = [];
  const th = CH.theme, sx = Math.floor(P.x / TS), sy = Math.floor(P.y / TS);
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
    if (grid[y][x] !== 0 || CH.map[y][x] !== '.') continue;
    if (Math.abs(x - sx) + Math.abs(y - sy) < 3) continue;
    if (tileAt(x, y - 1) === 4 || tileAt(x, y + 1) === 4) continue;
    const h = hash(x, y, 77), h2 = hash(x, y, 78);
    const px = (x + .5) * TS + (h2 - .5) * 12, py = (y + .5) * TS + (hash(x, y, 79) - .5) * 12;
    let type = null;
    if (th === 'bazaar') type = h < .045 ? 'pot' : h < .075 ? 'crate' : h < .095 ? 'sack' : h < .11 ? 'basket' : h < .13 ? 'rug' : null;
    if (th === 'jungle') type = h < .1 ? 'flower' : h < .16 ? 'fern' : h < .19 ? 'rock' : h < .225 ? 'mushroom' : h < .24 ? 'log' : null;
    if (th === 'palace') type = h < .035 ? 'vase' : h < .065 ? 'candle' : h < .085 ? 'rubble' : h < .1 ? 'petals' : null;
    if (th === 'well') type = h < .05 ? 'crystal' : h < .09 ? 'bones' : h < .12 ? 'puddle' : h < .14 ? 'rubble' : h < .155 ? 'chain' : null;
    if (!type) continue;
    decor.push({ type, x: px, y: py, h: h2 });
    if (type === 'mushroom') glows.push({ x: px, y: py, r: 60, col: '80,255,210', a: .35, f: h2 * 6 });
    if (type === 'crystal') glows.push({ x: px, y: py - 6, r: 75, col: '170,110,255', a: .45, f: h2 * 6 });
    if (type === 'candle') glows.push({ x: px, y: py - 10, r: 65, col: '255,180,90', a: .4, f: h2 * 6 });
  }
  if (th === 'bazaar' || th === 'palace') {
    for (let y = 0; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
      if (isWall(x, y) && !isWall(x, y + 1) && hash(x, y, 91) > .72) glows.push({ x: (x + .5) * TS, y: (y + 1) * TS - 8, r: 42, col: th === 'palace' ? '120,220,255' : '255,170,80', a: .3, f: hash(x, y, 5) * 6, win: true });
    }
  }
}

function prerenderMap() {
  mapRS = Math.min(2, RS);
  mapCv = document.createElement('canvas');
  mapCv.width = Math.ceil(MW * TS * mapRS); mapCv.height = Math.ceil(MH * TS * mapRS);
  const c = mapCv.getContext('2d'); c.setTransform(mapRS, 0, 0, mapRS, 0, 0);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) drawFloor(c, x, y);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (tileAt(x, y) === 3) drawWater(c, x, y);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (!isWall(x, y) && tileAt(x, y) !== 3) drawAO(c, x, y);
  for (const d of decor) if (d.type === 'rug' || d.type === 'puddle' || d.type === 'petals') drawDecor(c, d);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (isWall(x, y)) drawWall(c, x, y);
  for (const d of decor) if (!(d.type === 'rug' || d.type === 'puddle' || d.type === 'petals')) drawDecor(c, d);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (tileAt(x, y) === 2) drawTree(c, x, y);
}

function drawFloor(c, x, y) {
  const pal = CH.pal, px = x * TS, py = y * TS, th = CH.theme;
  if (th === 'bazaar') {
    c.fillStyle = pal.gap; c.fillRect(px, py, TS, TS);
    for (let i = 0; i < 4; i++) {
      const ox = (i % 2) * 16, oy = (i >> 1) * 16, hh = hash(x * 2 + (i % 2), y * 2 + (i >> 1), 3), jx = (hash(x, y, i + 10) - .5) * 2;
      c.fillStyle = shade(pal.floor, (hh - .5) * .3); rrect(c, px + ox + 1.5 + jx, py + oy + 1.5, 13, 13, 4); c.fill();
      c.fillStyle = 'rgba(255,240,210,.07)'; c.fillRect(px + ox + 4 + jx, py + oy + 3, 7, 2);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(px + ox + 3 + jx, py + oy + 12, 10, 2);
    }
    const n = vnoise(x, y, 5, 1);
    if (n > .6) { c.fillStyle = `rgba(120,90,50,${(n - .6) * 1.3})`; c.fillRect(px, py, TS, TS); }
  } else if (th === 'jungle') {
    const n = vnoise(x, y, 4, 2);
    c.fillStyle = n > .64 ? shade(pal.dirt, (hash(x, y) - .5) * .15) : shade(pal.floor, (n - .5) * .4 + (hash(x, y) - .5) * .1);
    c.fillRect(px, py, TS, TS);
    c.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const bx = px + hash(x, y, 20 + i) * TS, by = py + hash(x, y, 30 + i) * TS;
      c.strokeStyle = shade(pal.floor, .1 + hash(x, y, 40 + i) * .25);
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + (hash(x, y, 50 + i) - .5) * 5, by - 4 - hash(x, y, 60 + i) * 4); c.stroke();
    }
  } else if (th === 'palace') {
    const light = (x + y) % 2 === 0;
    c.fillStyle = light ? shade(pal.floor, (hash(x, y) - .5) * .1) : shade(pal.floor2, (hash(x, y) - .5) * .15);
    c.fillRect(px, py, TS, TS);
    c.strokeStyle = light ? 'rgba(90,80,60,.25)' : 'rgba(150,220,220,.12)'; c.lineWidth = 1;
    c.beginPath(); const a = hash(x, y, 4) * TS;
    c.moveTo(px, py + a); c.bezierCurveTo(px + 10, py + a - 8, px + 20, py + a + 10, px + TS, py + hash(x, y, 6) * TS); c.stroke();
    c.strokeStyle = 'rgba(201,166,74,.35)'; c.strokeRect(px + .5, py + .5, TS - 1, TS - 1);
    const sx = Math.floor(P.x / TS);
    if ((x === sx || x === sx - 1) && tileAt(x, y) === 0) {
      c.fillStyle = '#7a1f2b'; c.fillRect(px, py, TS, TS);
      c.fillStyle = '#c9a64a'; c.fillRect(x === sx - 1 ? px + 2 : px + TS - 5, py, 3, TS);
      c.fillStyle = 'rgba(201,166,74,.4)'; fc(c, x === sx - 1 ? px + TS : px, py + 16, 3);
    }
  } else {
    c.fillStyle = shade(pal.floor, (hash(x, y) - .5) * .25); c.fillRect(px, py, TS, TS);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.strokeRect(px + .5, py + .5, TS - 1, TS - 1);
    if (hash(x, y, 8) > .55) {
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1; c.beginPath();
      let cx = px + hash(x, y, 9) * TS, cy = py + 2; c.moveTo(cx, cy);
      for (let i = 0; i < 4; i++) { cx += (hash(x, y, 10 + i) - .5) * 12; cy += 7; c.lineTo(cx, cy); }
      c.stroke();
    }
    for (let i = 0; i < 3; i++) if (hash(x, y, 20 + i) > .7) { c.fillStyle = 'rgba(80,140,80,.35)'; fc(c, px + hash(x, y, 30 + i) * TS, py + hash(x, y, 40 + i) * TS, 1.5 + hash(x, y, 50 + i) * 2); }
  }
}
function drawAO(c, x, y) {
  const px = x * TS, py = y * TS;
  if (isWall(x, y - 1)) { const g = c.createLinearGradient(0, py, 0, py + 16); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px, py, TS, 16); }
  if (isWall(x - 1, y)) { const g = c.createLinearGradient(px, 0, px + 8, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px, py, 8, TS); }
  if (isWall(x + 1, y)) { const g = c.createLinearGradient(px + TS, 0, px + TS - 8, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px + TS - 8, py, 8, TS); }
}
function drawWater(c, x, y) {
  const px = x * TS, py = y * TS, g = c.createLinearGradient(px, py, px, py + TS);
  g.addColorStop(0, '#0f2c47'); g.addColorStop(1, '#0a1f33'); c.fillStyle = g; c.fillRect(px, py, TS, TS);
  c.strokeStyle = 'rgba(160,210,255,.35)'; c.lineWidth = 2;
  const edge = (dx, dy, x1, y1, x2, y2) => { const t = tileAt(x + dx, y + dy); if (t !== 3 && t !== 1) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); } };
  edge(0, -1, px, py + 1, px + TS, py + 1); edge(0, 1, px, py + TS - 1, px + TS, py + TS - 1);
  edge(-1, 0, px + 1, py, px + 1, py + TS); edge(1, 0, px + TS - 1, py, px + TS - 1, py + TS);
  if (hash(x, y, 70) > .82) { c.fillStyle = '#2f6b3a'; c.beginPath(); c.arc(px + 16, py + 16, 7, .4, TAU - .2); c.lineTo(px + 16, py + 16); c.fill(); c.fillStyle = '#e8a0c0'; fc(c, px + 19, py + 13, 2.5); }
}
function drawWall(c, x, y) {
  const pal = CH.pal, px = x * TS, py = y * TS, th = CH.theme, front = !isWall(x, y + 1) && y + 1 < MH;
  c.fillStyle = pal.roof; c.fillRect(px, py, TS, TS);
  if (th === 'jungle') {
    for (let i = 0; i < 4; i++) { c.fillStyle = shade(pal.roof, (hash(x, y, i) - .3) * .4); fc(c, px + 4 + hash(x, y, i + 5) * 24, py + 4 + hash(x, y, i + 9) * 24, 9 + hash(x, y, i + 2) * 5); }
  } else {
    c.strokeStyle = pal.roofLine; c.lineWidth = 1;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(px, py + 4 + i * 8); c.lineTo(px + TS, py + 4 + i * 8); c.stroke(); }
    if (th === 'palace' && (x + y) % 3 === 0) { c.fillStyle = 'rgba(201,166,74,.5)'; fc(c, px + 16, py + 16, 2); }
  }
  if (!isWall(x, y - 1) && y > 0) { c.fillStyle = shade(pal.roof, .25); c.fillRect(px, py, TS, 3); }
  if (front) {
    const fh = 20, fy = py + TS - fh;
    const g = c.createLinearGradient(0, fy, 0, py + TS); g.addColorStop(0, shade(pal.face, .1)); g.addColorStop(1, shade(pal.face, -.35));
    c.fillStyle = g; c.fillRect(px, fy, TS, fh);
    c.fillStyle = pal.trim; c.fillRect(px, fy, TS, 2);
    if (th === 'jungle') {
      c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 3; i++) fc(c, px + 6 + i * 10, fy + 10 + hash(x, y, i) * 6, 4);
      c.fillStyle = 'rgba(90,160,80,.5)'; for (let i = 0; i < 4; i++) c.fillRect(px + hash(x, y, 30 + i) * 28, fy, 2, 4 + hash(x, y, 40 + i) * 8);
    } else {
      c.strokeStyle = pal.brick; c.lineWidth = 1;
      for (let r = 0; r < 3; r++) {
        const ry = fy + 3 + r * 6; c.beginPath(); c.moveTo(px, ry + 6); c.lineTo(px + TS, ry + 6); c.stroke();
        for (let k = 0; k < 3; k++) { const bx = px + ((r % 2) * 5 + k * 11) % TS; c.beginPath(); c.moveTo(bx, ry); c.lineTo(bx, ry + 6); c.stroke(); }
      }
      if (hash(x, y, 91) > .72 && th !== 'well') {
        c.fillStyle = '#120c08'; rrect(c, px + 10, fy + 4, 12, 13, 5); c.fill();
        c.fillStyle = th === 'palace' ? 'rgba(120,220,255,.55)' : 'rgba(255,170,80,.6)'; rrect(c, px + 12, fy + 6, 8, 10, 4); c.fill();
        c.fillStyle = pal.trim; c.fillRect(px + 15.5, fy + 6, 1, 10); c.fillRect(px + 12, fy + 10.5, 8, 1);
      }
      if (th === 'well' && hash(x, y, 93) > .6) { c.fillStyle = 'rgba(80,150,90,.45)'; for (let i = 0; i < 5; i++) fc(c, px + hash(x, y, 60 + i) * TS, fy + hash(x, y, 70 + i) * 6, 1.5 + hash(x, y, 80 + i) * 2); }
      if (th === 'palace' && x % 4 === 0) { c.fillStyle = '#c9a64a'; c.fillRect(px + 2, fy + 2, 4, fh - 2); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(px + 6, fy + 2, 1, fh - 2); }
    }
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(px, py + TS - 2, TS, 2);
  }
}
function drawTree(c, x, y) {
  const px = x * TS + 16, py = y * TS + 16, h = hash(x, y, 3);
  c.fillStyle = 'rgba(0,0,0,.35)'; ell(c, px + 4, py + 12, 18, 7);
  c.fillStyle = '#3b2a1a'; c.fillRect(px - 3, py, 6, 14);
  const base = h > .5 ? '#1f5a30' : '#245f2c', ox = (h - .5) * 6;
  c.fillStyle = shade(base, -.35); fc(c, px + ox, py - 2, 19);
  c.fillStyle = base; fc(c, px + ox - 3, py - 5, 16);
  c.fillStyle = shade(base, .15); fc(c, px + ox - 6, py - 9, 10);
  c.fillStyle = shade(base, .35); fc(c, px + ox - 8, py - 12, 4);
  if (h > .8) { c.fillStyle = '#e04f4f'; fc(c, px + ox + 6, py - 4, 2.2); fc(c, px + ox - 2, py + 4, 2.2); }
}
function drawDecor(c, d) {
  const x = d.x, y = d.y, h = d.h;
  c.fillStyle = 'rgba(0,0,0,.3)';
  switch (d.type) {
    case 'pot':
      ell(c, x, y + 7, 8, 3);
      c.fillStyle = h > .5 ? '#a0522d' : '#8b4a2b'; fc(c, x, y, 7.5);
      c.fillStyle = '#6b3520'; ell(c, x, y - 6, 5, 2);
      c.fillStyle = 'rgba(255,220,180,.25)'; fc(c, x - 3, y - 2, 2.5);
      c.strokeStyle = '#e0b070'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 6, .3, 2.8); c.stroke(); break;
    case 'crate':
      c.fillRect(x - 9, y + 4, 20, 6);
      c.fillStyle = '#7a5530'; c.fillRect(x - 9, y - 9, 18, 18);
      c.fillStyle = '#5a3d20'; c.fillRect(x - 9, y - 9, 18, 2); c.fillRect(x - 9, y + 7, 18, 2); c.fillRect(x - 9, y - 9, 2, 18); c.fillRect(x + 7, y - 9, 2, 18);
      c.strokeStyle = '#5a3d20'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 7, y - 7); c.lineTo(x + 7, y + 7); c.stroke(); break;
    case 'sack':
      ell(c, x, y + 6, 9, 3); c.fillStyle = '#c2a878'; ell(c, x, y, 8, 7); c.fillStyle = '#a88f60'; ell(c, x, y - 6, 3, 2);
      c.fillStyle = 'rgba(255,255,255,.15)'; ell(c, x - 3, y - 2, 2.5, 3); break;
    case 'basket':
      ell(c, x, y + 6, 9, 3); c.fillStyle = '#8a6a3a'; ell(c, x, y + 1, 9, 6);
      const fr = ['#e63946', '#f4a261', '#9ccc65', '#ffd166'];
      for (let i = 0; i < 5; i++) { c.fillStyle = fr[(i + (h * 4 | 0)) % 4]; fc(c, x - 5 + i * 2.5, y - 1 - (i % 2) * 2, 2.6); } break;
    case 'rug':
      c.fillStyle = h > .5 ? '#7a1f2b' : '#1f3f7a'; c.fillRect(x - 15, y - 10, 30, 20);
      c.strokeStyle = '#d4a84a'; c.lineWidth = 1.5; c.strokeRect(x - 12, y - 7, 24, 14);
      c.fillStyle = '#d4a84a'; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 6, y); c.lineTo(x, y + 5); c.lineTo(x - 6, y); c.fill(); break;
    case 'flower':
      for (let i = 0; i < 3; i++) {
        const fx = x + (hash(i, h * 100 | 0) - .5) * 14, fy = y + (hash(i + 5, h * 100 | 0) - .5) * 14;
        c.fillStyle = ['#e86fb0', '#f4d35e', '#ffffff', '#b28dff'][(h * 4 + i | 0) % 4];
        for (let k = 0; k < 5; k++) fc(c, fx + Math.cos(k * 1.256) * 2.2, fy + Math.sin(k * 1.256) * 2.2, 1.6);
        c.fillStyle = '#f4a261'; fc(c, fx, fy, 1.2);
      } break;
    case 'fern':
      c.strokeStyle = '#3f8a45'; c.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * .45; c.beginPath(); c.moveTo(x, y + 4); c.quadraticCurveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8, x + Math.cos(a) * 13, y + 4 + Math.sin(a) * 11); c.stroke(); } break;
    case 'rock': case 'rubble':
      ell(c, x + 2, y + 5, 9, 3);
      c.fillStyle = CH.theme === 'palace' ? '#9a917c' : '#5a5d63'; ell(c, x, y, 8, 6, h);
      c.fillStyle = 'rgba(255,255,255,.15)'; ell(c, x - 2, y - 2, 3, 2);
      if (d.type === 'rubble') { c.fillStyle = CH.theme === 'palace' ? '#8a826e' : '#4a4d53'; fc(c, x + 9, y + 3, 3); fc(c, x - 8, y + 4, 2.5); } break;
    case 'mushroom':
      for (let i = 0; i < 3; i++) {
        const mx = x + (i - 1) * 6, my = y + (i % 2) * 3, s = 3 + (i === 1 ? 2 : 0);
        c.fillStyle = '#d8e6e0'; c.fillRect(mx - 1, my, 2, 5);
        c.fillStyle = '#3ee6c0'; c.beginPath(); c.arc(mx, my, s, Math.PI, 0); c.fill();
        c.fillStyle = 'rgba(200,255,240,.8)'; fc(c, mx - 1, my - s * .5, 1);
      } break;
    case 'log':
      ell(c, x, y + 6, 14, 3); c.fillStyle = '#5a3d22'; rrect(c, x - 13, y - 4, 26, 9, 4); c.fill();
      c.fillStyle = '#8a6a44'; ell(c, x + 12, y, 3, 4.5); c.strokeStyle = '#5a3d22'; c.lineWidth = 1; c.beginPath(); c.arc(x + 12, y, 1.8, 0, TAU); c.stroke(); break;
    case 'vase':
      ell(c, x, y + 8, 7, 3); c.fillStyle = '#e8e4d8'; ell(c, x, y + 1, 6, 8); c.fillRect(x - 3, y - 9, 6, 4);
      c.strokeStyle = '#2a5d9e'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y + 1, 4, 0, Math.PI); c.stroke(); c.beginPath(); c.moveTo(x - 5, y - 2); c.lineTo(x + 5, y - 2); c.stroke(); break;
    case 'candle':
      ell(c, x, y + 8, 6, 2.5); c.fillStyle = '#c9a64a'; c.fillRect(x - 1, y - 6, 2, 14); c.fillRect(x - 5, y + 6, 10, 2); c.fillRect(x - 6, y - 7, 12, 2);
      c.fillStyle = '#f1e6c8'; c.fillRect(x - 5, y - 12, 3, 5); c.fillRect(x + 2, y - 12, 3, 5); break;
    case 'petals':
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#c2364a' : '#e8778a'; ell(c, x + (hash(i, h * 99 | 0) - .5) * 22, y + (hash(i + 9, h * 99 | 0) - .5) * 22, 2.2, 1.2, i); } break;
    case 'crystal':
      ell(c, x, y + 6, 9, 3);
      for (let i = 0; i < 3; i++) {
        const cx = x + (i - 1) * 6, ch = 10 + (i === 1 ? 7 : 2) + h * 4;
        c.fillStyle = i === 1 ? '#9a6cff' : '#6a4ad0'; c.beginPath(); c.moveTo(cx - 3, y + 4); c.lineTo(cx, y + 4 - ch); c.lineTo(cx + 3, y + 4); c.fill();
        c.fillStyle = 'rgba(230,210,255,.6)'; c.beginPath(); c.moveTo(cx - 1, y + 2); c.lineTo(cx, y + 4 - ch + 3); c.lineTo(cx + .5, y + 2); c.fill();
      } break;
    case 'bones':
      c.strokeStyle = '#d8d2c0'; c.lineWidth = 2.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 8, y - 2); c.lineTo(x + 6, y + 4); c.moveTo(x - 4, y + 5); c.lineTo(x + 7, y - 4); c.stroke(); c.lineCap = 'butt';
      if (h > .5) { c.fillStyle = '#d8d2c0'; fc(c, x + 9, y + 6, 4); c.fillStyle = '#1a1820'; fc(c, x + 8, y + 5.5, 1); fc(c, x + 10.5, y + 5.5, 1); } break;
    case 'puddle':
      c.fillStyle = 'rgba(40,30,70,.7)'; ell(c, x, y, 13, 6); c.fillStyle = 'rgba(170,140,255,.18)'; ell(c, x - 3, y - 1, 6, 2); break;
    case 'chain':
      c.strokeStyle = '#6a6878'; c.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x - 10 + i * 5, y + Math.sin(i) * 2, 3, 2, 0, 0, TAU); c.stroke(); } break;
  }
}

// ---------------------------------------------------------------- dynamic world objects
function drawLamp(c, l) {
  const x = l.x, y = l.y, lit = l.lit;
  c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, x, y + 15, 11, 4);
  c.fillStyle = '#3a342c'; rrect(c, x - 8, y + 9, 16, 7, 2); c.fill();
  c.fillStyle = '#1e1a16'; c.fillRect(x - 2.5, y - 10, 5, 21);
  c.fillStyle = '#4a4036'; c.fillRect(x - 1, y - 10, 1, 21);
  c.fillStyle = '#2b2520'; c.beginPath(); c.moveTo(x - 10, y - 26); c.lineTo(x, y - 33); c.lineTo(x + 10, y - 26); c.fill();
  c.fillStyle = '#2b2520'; c.fillRect(x - 8, y - 26, 16, 16);
  if (lit) {
    const g = c.createRadialGradient(x, y - 18, 1, x, y - 18, 9); g.addColorStop(0, '#fff6d0'); g.addColorStop(1, '#ffb43a');
    c.fillStyle = g;
  } else c.fillStyle = '#2f3644';
  c.fillRect(x - 6, y - 24, 12, 12);
  if (lit) { c.fillStyle = '#fff'; ell(c, x, y - 17 + Math.sin(time * 14 + x) * .6, 1.8, 3.2); }
  else { c.fillStyle = 'rgba(160,190,255,.25)'; c.fillRect(x - 5, y - 23, 3, 10); }
  c.strokeStyle = '#1a1612'; c.lineWidth = 1.5; c.strokeRect(x - 6, y - 24, 12, 12); c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x, y - 12); c.stroke();
  if (l.arena && !lit) { c.strokeStyle = `rgba(120,220,255,${.4 + .3 * Math.sin(time * 4)})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y + 12, 16, 0, TAU); c.stroke(); }
}
function drawGateTiles(c) {
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (grid[y][x] !== 4) continue;
    const px = x * TS, py = y * TS;
    if (!gateOpen) {
      c.fillStyle = '#121116'; c.fillRect(px, py + 2, TS, TS - 4);
      for (let i = 0; i < 4; i++) {
        const g = c.createLinearGradient(px + 3 + i * 8, 0, px + 7 + i * 8, 0); g.addColorStop(0, '#9a96a8'); g.addColorStop(1, '#4a4756');
        c.fillStyle = g; c.fillRect(px + 3 + i * 8, py, 4, TS);
        c.fillStyle = '#c9c5d6'; c.beginPath(); c.moveTo(px + 3 + i * 8, py); c.lineTo(px + 5 + i * 8, py - 4); c.lineTo(px + 7 + i * 8, py); c.fill();
      }
      c.fillStyle = '#4a4756'; c.fillRect(px, py + 8, TS, 3); c.fillRect(px, py + 22, TS, 3);
      c.fillStyle = `rgba(255,209,102,${.6 + .3 * Math.sin(time * 3)})`; fc(c, px + 16, py + 16, 3.5);
    } else {
      c.fillStyle = 'rgba(255,209,102,.1)'; c.fillRect(px, py, TS, TS);
      c.fillStyle = '#4a4756'; c.fillRect(px + 2, py + 26, 6, 3); c.fillRect(px + 20, py + 3, 8, 3);
    }
  }
}
function drawWaterAnim(c) {
  const x0 = Math.max(0, Math.floor(cam.x / TS)), x1 = Math.min(MW - 1, Math.ceil((cam.x + VW) / TS));
  const y0 = Math.max(0, Math.floor(cam.y / TS)), y1 = Math.min(MH - 1, Math.ceil((cam.y + VH) / TS));
  c.strokeStyle = 'rgba(160,210,255,.18)'; c.lineWidth = 1.5;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (grid[y][x] !== 3) continue;
    const px = x * TS, py = y * TS, o = Math.sin(time * 1.7 + x * .9 + y * 1.3) * 5;
    c.beginPath(); c.moveTo(px + 4, py + 12 + o); c.quadraticCurveTo(px + 16, py + 7 + o, px + 28, py + 12 + o); c.stroke();
    if (hash(x, y, 2) > .5) { c.beginPath(); c.moveTo(px + 8, py + 24 - o * .6); c.quadraticCurveTo(px + 16, py + 21 - o * .6, px + 24, py + 24 - o * .6); c.stroke(); }
  }
}
function drawItem(c, it) {
  const b = Math.sin(it.t * 3) * 3;
  if (it.type === 'shard') {
    c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, it.x, it.y + 13, 6, 2);
    c.save(); c.translate(it.x, it.y + b); c.scale(Math.cos(it.t * 2.5), 1);
    const g = c.createLinearGradient(0, -12, 0, 12); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#6fdcff');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, -12); c.lineTo(7, -2); c.lineTo(0, 12); c.lineTo(-7, -2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.moveTo(0, -12); c.lineTo(3, -2); c.lineTo(0, 4); c.closePath(); c.fill();
    c.restore();
  } else if (it.type === 'heart') {
    c.fillStyle = '#e63946'; heartPath(c, it.x, it.y - 8 + b, 16); c.fill();
    c.fillStyle = 'rgba(255,255,255,.5)'; fc(c, it.x - 3, it.y - 4 + b, 2);
  } else if (it.type === 'coin') {
    const w = Math.abs(Math.cos(it.t * 6)) * 5 + 1;
    c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, it.x, it.y + 6, 5, 2);
    c.fillStyle = '#b8860b'; ell(c, it.x, it.y, w + 1, 6);
    c.fillStyle = '#ffd45a'; ell(c, it.x, it.y, w, 5);
  } else if (it.type === 'page') {
    c.save(); c.translate(it.x, it.y + b); c.rotate(Math.sin(it.t * 2) * .15);
    c.fillStyle = '#e8dcb8'; c.fillRect(-8, -10, 16, 20); c.fillStyle = '#c9b88a'; c.fillRect(-8, -10, 3, 20);
    c.fillStyle = '#6a5a3a'; for (let i = 0; i < 5; i++) c.fillRect(-3, -6 + i * 3.5, 9 - (i % 2) * 3, 1);
    c.restore();
  } else if (it.type === 'stone') {
    const s = 14 + Math.sin(time * 4) * 2;
    c.fillStyle = 'rgba(255,209,102,.3)'; fc(c, it.x, it.y + b, s + 12);
    const g = c.createRadialGradient(it.x - 4, it.y + b - 4, 2, it.x, it.y + b, s); g.addColorStop(0, '#fff8e0'); g.addColorStop(1, '#e0a020');
    c.fillStyle = g; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * .785 + time; c.lineTo(it.x + Math.cos(a) * s, it.y + b + Math.sin(a) * s); }
    c.closePath(); c.fill();
  }
}
function heartPath(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y + s * .3);
  c.bezierCurveTo(x, y, x - s * .5, y, x - s * .5, y + s * .3);
  c.bezierCurveTo(x - s * .5, y + s * .6, x, y + s * .8, x, y + s);
  c.bezierCurveTo(x, y + s * .8, x + s * .5, y + s * .6, x + s * .5, y + s * .3);
  c.bezierCurveTo(x + s * .5, y, x, y, x, y + s * .3); c.closePath();
}
function drawChest(c, ch) {
  const x = ch.x, y = ch.y;
  c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, x, y + 10, 14, 4);
  c.fillStyle = '#6b4423'; c.fillRect(x - 13, y - 4, 26, 14);
  c.fillStyle = '#c9a64a'; c.fillRect(x - 13, y - 4, 26, 2); c.fillRect(x - 13, y + 8, 26, 2); c.fillRect(x - 11, y - 4, 2, 14); c.fillRect(x + 9, y - 4, 2, 14);
  if (ch.open) {
    c.fillStyle = '#4a2e16'; c.fillRect(x - 13, y - 16, 26, 12);
    c.fillStyle = 'rgba(255,212,90,.5)'; c.fillRect(x - 11, y - 5, 22, 3);
  } else {
    c.fillStyle = '#7d5230'; rrect(c, x - 13, y - 12, 26, 9, 4); c.fill();
    c.fillStyle = '#c9a64a'; c.fillRect(x - 13, y - 5, 26, 2); c.fillRect(x - 2, y - 7, 4, 6);
    c.fillStyle = `rgba(255,230,150,${.3 + .3 * Math.sin(time * 3 + x)})`; fc(c, x, y - 4, 1.6);
  }
}
function drawVillager(c, v) {
  const x = v.x, y = v.y;
  if (v.freed) {
    const a = Math.max(0, 1 - v.t / 2.5); if (a <= 0) return;
    c.globalAlpha = a;
    c.fillStyle = v.col; ell(c, x, y + 2 - v.t * 6, 9, 11);
    c.fillStyle = '#d9a066'; fc(c, x, y - 11 - v.t * 6, 6.5);
    c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(x, y - 12 - v.t * 6, 6.5, Math.PI, 0); c.fill();
    c.strokeStyle = '#d9a066'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 7, y - 4 - v.t * 6); c.lineTo(x + 12, y - 14 - v.t * 6 + Math.sin(time * 12) * 3); c.stroke();
    c.globalAlpha = 1; return;
  }
  c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, x, y + 12, 11, 4);
  const g = c.createLinearGradient(x - 10, y - 18, x + 10, y + 12); g.addColorStop(0, '#9a98a2'); g.addColorStop(1, '#5a5862');
  c.fillStyle = g; ell(c, x, y + 2, 9, 11); fc(c, x, y - 11, 6.5);
  c.strokeStyle = '#7a7882'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x - 7, y - 3); c.lineTo(x - 12, y - 12); c.stroke();
  c.strokeStyle = 'rgba(30,28,36,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 3, y - 14); c.lineTo(x + 1, y - 8); c.lineTo(x - 2, y - 2); c.lineTo(x + 3, y + 6); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.12)'; fc(c, x - 3, y - 13, 2.5);
}
function drawNPC(c, n) {
  if (n.type !== 'gul') return;
  const x = n.x, y = n.y;
  c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, x + 6, y + 12, 22, 5);
  c.fillStyle = '#3a2418'; c.fillRect(x + 12, y - 2, 18, 14);
  c.fillStyle = '#ff7b3a'; fc(c, x + 21, y - 1, 3.5 + Math.sin(time * 9));
  c.fillStyle = '#ffd166'; fc(c, x + 21, y - 1, 1.8);
  c.fillStyle = '#8a8a95'; ell(c, x + 21, y - 8, 6, 5); c.fillRect(x + 26, y - 11, 5, 2);
  c.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 3; i++) fc(c, x + 21 + Math.sin(time * 2 + i) * 3, y - 16 - ((time * 12 + i * 8) % 20), 2 - ((time * 12 + i * 8) % 20) / 14);
  const g = c.createLinearGradient(x, y - 10, x, y + 12); g.addColorStop(0, '#a83a5a'); g.addColorStop(1, '#6a2038');
  c.fillStyle = g; ell(c, x, y + 2, 11, 12);
  c.fillStyle = '#d9a066'; fc(c, x, y - 10, 7);
  c.fillStyle = '#c94a6e'; c.beginPath(); c.arc(x, y - 11, 9, Math.PI * .95, Math.PI * 2.05); c.lineTo(x + 10, y + 4); c.lineTo(x - 10, y + 4); c.closePath(); c.globalAlpha = .9; c.fill(); c.globalAlpha = 1;
  c.fillStyle = '#d9a066'; fc(c, x, y - 9, 5.5);
  c.fillStyle = '#2a1a10'; fc(c, x - 2, y - 9, .9); fc(c, x + 2, y - 9, .9);
}

// ---------------------------------------------------------------- Saif
function drawSaif(c, p) {
  const x = p.x, y = p.y, fx = p.fx, fy = p.fy, mv = p.moving ? 1 : 0;
  const bob = Math.abs(Math.sin(p.walk)) * 1.6 * mv, sw = Math.sin(p.walk) * mv;
  c.fillStyle = 'rgba(0,0,0,.45)'; ell(c, x, y + 12, 11, 4);
  // cape peeche ki taraf
  const cx = x - fx * 9, cy = y + 4 - fy * 6;
  c.fillStyle = '#7a1e1e';
  c.beginPath(); c.moveTo(x - 7, y - 4 - bob); c.lineTo(x + 7, y - 4 - bob);
  c.quadraticCurveTo(cx + 9 + Math.sin(time * 7) * 2, cy + 6, cx + Math.sin(time * 5) * 3, cy + 10);
  c.quadraticCurveTo(cx - 9 + Math.sin(time * 6) * 2, cy + 6, x - 7, y - 4 - bob); c.fill();
  // taangein
  const px = -fy, py = fx;
  c.strokeStyle = '#2a2433'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x + px * 3.5, y + 5); c.lineTo(x + px * 3.5 + fx * sw * 4, y + 11 + fy * sw * 2); c.stroke();
  c.beginPath(); c.moveTo(x - px * 3.5, y + 5); c.lineTo(x - px * 3.5 - fx * sw * 4, y + 11 - fy * sw * 2); c.stroke();
  c.lineCap = 'butt';
  // kurta
  const g = c.createLinearGradient(x - 9, y - 8, x + 9, y + 8); g.addColorStop(0, '#4f86e8'); g.addColorStop(1, '#1d3f8f');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y - bob, 9, 10, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = '#d4a84a'; c.fillRect(x - 8, y + 2 - bob, 16, 2);
  // scarf
  c.fillStyle = '#e07a3a'; c.fillRect(x - 6, y - 8 - bob, 12, 3);
  // sar
  const hx = x + fx * 1.5, hy = y - 13 - bob + fy * 1.2;
  c.fillStyle = '#e0ac69'; fc(c, hx, hy, 6.5);
  c.fillStyle = '#21140c';
  if (fy < -.3) fc(c, hx, hy, 6.6);
  else { c.beginPath(); c.arc(hx - fx * 1.5, hy - 1.5, 6.8, Math.PI * 1.05 + fx * .4, Math.PI * 1.95 + fx * .4); c.fill(); }
  if (fy > -.3) { c.fillStyle = '#1a0f08'; fc(c, hx - 2.3 + fx * 2.2, hy + .5, 1); fc(c, hx + 2.3 + fx * 2.2, hy + .5, 1); }
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1; c.beginPath(); c.arc(hx, hy, 6.5, 0, TAU); c.stroke();
  // chiragh (lantern)
  const lx = x + fx * 13 + px * 6, ly = y + fy * 7 + 3 + Math.sin(p.walk * .5) * 1.5 * mv - bob;
  c.strokeStyle = '#8a6a2a'; c.lineWidth = 1; c.beginPath(); c.moveTo(lx, ly - 9); c.lineTo(lx, ly - 5); c.stroke();
  c.fillStyle = '#6a4a1a'; c.fillRect(lx - 4, ly - 6, 8, 2); c.fillRect(lx - 3.5, ly + 4, 7, 2);
  const lg = c.createRadialGradient(lx, ly, .5, lx, ly, 5); lg.addColorStop(0, '#fffbe8'); lg.addColorStop(1, '#ffb43a');
  c.fillStyle = lg; c.fillRect(lx - 3, ly - 4, 6, 8);
  c.fillStyle = 'rgba(255,209,102,.3)'; fc(c, lx, ly, 10);
}

// ---------------------------------------------------------------- dushman
function drawEnemy(c, E) {
  const x = E.x, y = E.y, r = E.r, fl = E.flash > 0, t = E.t;
  c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, x, y + r * .9, r, r * .35);
  if (E.type === 'c') {
    c.strokeStyle = fl ? '#fff' : '#0a0710'; c.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + t * 1.5, l = r + 5 + Math.sin(t * 8 + i) * 3;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + .4) * l * .7, y + Math.sin(a + .4) * l * .7, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
    const g = c.createRadialGradient(x, y - 2, 1, x, y, r); g.addColorStop(0, fl ? '#fff' : '#2a1640'); g.addColorStop(1, fl ? '#ddd' : '#06040a');
    c.fillStyle = g; fc(c, x, y, r);
  } else if (E.type === 'w') {
    const fy = Math.sin(t * 3) * 3;
    const g = c.createLinearGradient(x, y - r, x, y + r + 8); g.addColorStop(0, fl ? '#fff' : '#2c1f4a'); g.addColorStop(1, 'rgba(20,10,40,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y - 4 + fy, r * .85, Math.PI, 0);
    c.lineTo(x + r * 1.1, y + r + 4 + fy);
    for (let i = 0; i <= 6; i++) c.lineTo(x + r * 1.1 - i * r * .37, y + r + 4 + fy + (i % 2 ? -6 : 0) + Math.sin(t * 6 + i) * 2);
    c.closePath(); c.fill();
    c.fillStyle = fl ? '#eee' : '#0c0816'; ell(c, x, y - 3 + fy, r * .55, r * .5);
  } else if (E.type === 'b') {
    const g = c.createRadialGradient(x - 4, y - 4, 2, x, y, r); g.addColorStop(0, fl ? '#fff' : '#3a1a14'); g.addColorStop(1, fl ? '#ddd' : '#0e0606');
    c.fillStyle = fl ? '#fff' : '#1a0c0a';
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; c.beginPath(); c.moveTo(x + Math.cos(a - .2) * r, y + Math.sin(a - .2) * r); c.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); c.lineTo(x + Math.cos(a + .2) * r, y + Math.sin(a + .2) * r); c.fill(); }
    c.fillStyle = g; fc(c, x, y, r);
    c.strokeStyle = fl ? '#fff' : '#2a1410'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - r * .5, y - r * .6); c.quadraticCurveTo(x - r * 1.2, y - r * 1.1, x - r * .8, y - r * 1.6); c.stroke();
    c.beginPath(); c.moveTo(x + r * .5, y - r * .6); c.quadraticCurveTo(x + r * 1.2, y - r * 1.1, x + r * .8, y - r * 1.6); c.stroke();
    c.lineCap = 'butt';
    c.strokeStyle = 'rgba(255,120,40,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 6, y + 2); c.lineTo(x - 1, y + 7); c.lineTo(x + 5, y + 3); c.stroke();
  } else if (E.type === 'g') {
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, fl ? '#fff' : '#8a8f99'); g.addColorStop(1, fl ? '#ddd' : '#3a3e46');
    c.fillStyle = g;
    const sw = Math.sin(t * 3) * 3;
    rrect(c, x - r - 7, y - 4 + sw, 9, 12, 3); c.fill(); rrect(c, x + r - 2, y - 4 - sw, 9, 12, 3); c.fill();
    rrect(c, x - r * .8, y - r, r * 1.6, r * 1.7, 5); c.fill();
    rrect(c, x - 7, y - r - 9, 14, 11, 3); c.fill();
    c.strokeStyle = `rgba(110,230,255,${.6 + .3 * Math.sin(t * 4)})`; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(x - 6, y - 4); c.lineTo(x, y + 2); c.lineTo(x + 6, y - 4); c.moveTo(x, y + 2); c.lineTo(x, y + 9); c.stroke();
    if (E.st === 'tele') { c.strokeStyle = `rgba(110,230,255,${.5 + .5 * Math.sin(time * 30)})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 90 * (1 - Math.max(0, E.stT) / .7), 0, TAU); c.stroke(); }
  } else if (E.type === 'x') {
    const fuse = E.st === 'fuse', pulse = fuse ? (Math.sin(time * 40) > 0 ? 1 : .4) : .5 + .3 * Math.sin(t * 5);
    c.fillStyle = fl ? '#fff' : '#1a0a0a';
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t; c.beginPath(); c.moveTo(x + Math.cos(a - .3) * r, y + Math.sin(a - .3) * r); c.lineTo(x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5)); c.lineTo(x + Math.cos(a + .3) * r, y + Math.sin(a + .3) * r); c.fill(); }
    fc(c, x, y, r);
    const g = c.createRadialGradient(x, y, 0, x, y, r * .8); g.addColorStop(0, `rgba(255,${fuse ? 240 : 120},80,${pulse})`); g.addColorStop(1, 'rgba(255,60,20,0)');
    c.fillStyle = g; fc(c, x, y, r * .8);
  }
}

// ---------------------------------------------------------------- bosses
function drawBoss(c, B) {
  const x = B.x, y = B.y, r = B.r, fl = B.flash > 0, t = B.t;
  c.globalAlpha = B.dying ? .55 + .2 * Math.sin(time * 6) : 1;
  c.fillStyle = 'rgba(0,0,0,.45)'; ell(c, x, y + r * .9, r * 1.1, r * .38);
  if (B.type === 'darban') {
    c.strokeStyle = '#3a3640'; c.lineWidth = 3;
    for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(x + (i ? 1 : -1) * r * .8, y); for (let k = 1; k < 6; k++) c.lineTo(x + (i ? 1 : -1) * (r * .8 + k * 6), y + Math.sin(t * 4 + k) * 4 + k * 3); c.stroke(); }
    const g = c.createRadialGradient(x - 6, y - 8, 3, x, y, r); g.addColorStop(0, fl ? '#fff' : '#4a1a1a'); g.addColorStop(1, fl ? '#ccc' : '#120606');
    c.fillStyle = g; fc(c, x, y, r);
    c.fillStyle = fl ? '#fff' : '#2a2026'; ell(c, x - r * .8, y - r * .3, r * .4, r * .32); ell(c, x + r * .8, y - r * .3, r * .4, r * .32);
    c.fillStyle = fl ? '#fff' : '#5a2020';
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .36; c.beginPath(); c.moveTo(x + Math.cos(a - .14) * r * .85, y + Math.sin(a - .14) * r * .85); c.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6); c.lineTo(x + Math.cos(a + .14) * r * .85, y + Math.sin(a + .14) * r * .85); c.fill(); }
    c.strokeStyle = 'rgba(255,70,40,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - r * .5, y + r * .25); c.lineTo(x - r * .1, y + r * .55); c.lineTo(x + r * .35, y + r * .15); c.lineTo(x + r * .55, y + r * .45); c.stroke();
  } else if (B.type === 'rani') {
    const fy = Math.sin(t * 2) * 4;
    c.fillStyle = 'rgba(157,78,221,.15)'; fc(c, x, y + fy, r * 2);
    c.strokeStyle = '#1b1030'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(x - 8 + i * 2.6, y - r * .6 + fy); c.quadraticCurveTo(x - 20 + i * 7 + Math.sin(t * 3 + i) * 6, y + fy, x - 24 + i * 8 + Math.sin(t * 2 + i) * 10, y + r * 1.2 + fy); c.stroke(); }
    const g = c.createLinearGradient(x, y - r, x, y + r * 1.4); g.addColorStop(0, fl ? '#fff' : '#3a2266'); g.addColorStop(1, 'rgba(27,16,48,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y - 6 + fy, r * .8, Math.PI, 0); c.lineTo(x + r * 1.25, y + r * 1.35 + fy);
    for (let i = 0; i <= 8; i++) c.lineTo(x + r * 1.25 - i * r * .31, y + r * 1.35 + fy + Math.sin(t * 5 + i) * 6 + (i % 2 ? -6 : 0));
    c.closePath(); c.fill();
    c.fillStyle = fl ? '#eee' : '#0d0818'; ell(c, x, y - 6 + fy, r * .5, r * .45);
    c.fillStyle = '#c77dff';
    for (let i = 0; i < 5; i++) { const cx = x - 12 + i * 6; c.beginPath(); c.moveTo(cx - 3, y - r * .72 + fy); c.lineTo(cx, y - r * (i % 2 ? 1.15 : 1.35) + fy); c.lineTo(cx + 3, y - r * .72 + fy); c.fill(); }
    c.fillStyle = '#ffd166'; fc(c, x, y - r * 1.05 + fy, 2.2);
  } else if (B.type === 'raja') {
    if (B.armored) {
      c.strokeStyle = `rgba(110,230,255,${.35 + .2 * Math.sin(time * 3)})`; c.lineWidth = 2;
      c.fillStyle = 'rgba(110,230,255,.08)'; fc(c, x, y - 4, r * 1.6);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + time * .3; c.beginPath(); for (let k = 0; k < 7; k++) { const aa = a + k / 6 * TAU / 6; c.lineTo(x + Math.cos(aa) * r * 1.6, y - 4 + Math.sin(aa) * r * 1.6); } c.stroke(); }
    }
    const sw = Math.sin(t * 2.5) * 4;
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, fl ? '#fff' : '#a7a9b4'); g.addColorStop(1, fl ? '#ccc' : '#3c3f4a');
    c.fillStyle = g;
    rrect(c, x - r - 16, y - 6 + sw, 16, 22, 6); c.fill(); rrect(c, x + r, y - 6 - sw, 16, 22, 6); c.fill();
    rrect(c, x - r, y - r * .9, r * 2, r * 1.9, 9); c.fill();
    rrect(c, x - r * .55, y - r * 1.5, r * 1.1, r * .8, 6); c.fill();
    c.fillStyle = '#c9a64a';
    for (let i = 0; i < 5; i++) { const cx = x - r * .5 + i * r * .25; c.beginPath(); c.moveTo(cx - 3, y - r * 1.48); c.lineTo(cx, y - r * 1.85 - (i === 2 ? 6 : 0)); c.lineTo(cx + 3, y - r * 1.48); c.fill(); }
    c.fillRect(x - r * .55, y - r * 1.52, r * 1.1, 3);
    c.strokeStyle = `rgba(110,230,255,${B.armored ? .9 : .4 + .3 * Math.sin(time * 6)})`; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(x - r * .6, y - r * .3); c.lineTo(x - r * .1, y + r * .2); c.lineTo(x + r * .4, y - r * .2); c.moveTo(x - r * .1, y + r * .2); c.lineTo(x, y + r * .8); c.stroke();
    if (B.st === 'tele' || B.st === 'slamT') { c.strokeStyle = `rgba(255,120,80,${.5 + .5 * Math.sin(time * 30)})`; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 260 * (1 - Math.max(0, B.stT) / .9), 0, TAU); c.stroke(); }
  } else {
    const ph = B.hp / B.maxHp;
    c.fillStyle = `rgba(90,40,160,${.12 + (1 - ph) * .15})`; fc(c, x, y, r * 2.4);
    c.strokeStyle = 'rgba(20,10,40,.9)'; c.lineWidth = 6;
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + t * .5;
      c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      c.quadraticCurveTo(x + Math.cos(a + .6) * r * 1.9, y + Math.sin(a + .6) * r * 1.9, x + Math.cos(a + Math.sin(t + i)) * r * 2.5, y + Math.sin(a + Math.sin(t + i)) * r * 2.5); c.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU + t * .8, rr2 = r * (.85 + Math.sin(t * 3 + i) * .2);
      c.fillStyle = fl ? '#fff' : (i % 2 ? '#0a0812' : '#1c1230');
      fc(c, x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .45, rr2 * .7);
    }
    const g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, 'rgba(120,60,200,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; fc(c, x, y, r);
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- title / night scenes
const STARS = Array.from({ length: 160 }, () => [Math.random() * 960, Math.random() * 360, Math.random() * 1.6 + .3, Math.random() * 6]);
function makeCity(seed, minH, maxH, minW, maxW) {
  const a = []; let x = -20, i = 0;
  while (x < 1000) { const w = minW + hash(i, seed) * (maxW - minW), h = minH + hash(i, seed + 1) * (maxH - minH); a.push({ x, w, h, dome: hash(i, seed + 2) < .35, min: hash(i, seed + 3) < .15, s: hash(i, seed + 4) }); x += w - 2; i++; }
  return a;
}
const CITY = [makeCity(11, 120, 230, 40, 90), makeCity(22, 80, 170, 35, 80), makeCity(33, 40, 120, 30, 70)];
const SKYLANTERNS = Array.from({ length: 14 }, (_, i) => ({ x: Math.random() * 960, s: .5 + Math.random() * .7, o: Math.random() }));
function drawCityLayer(c, L, col, base, winCol, par) {
  c.fillStyle = col;
  const off = (time * par) % 40;
  for (const b of L) {
    const x = b.x - off, top = base - b.h;
    c.fillRect(x, top, b.w, b.h + 10);
    if (b.dome) { c.beginPath(); c.arc(x + b.w / 2, top, b.w / 2.2, Math.PI, 0); c.fill(); c.fillRect(x + b.w / 2 - 1, top - b.w / 2.2 - 14, 2, 14); }
    if (b.min) { c.fillRect(x + b.w - 8, top - 60, 6, 60); c.beginPath(); c.arc(x + b.w - 5, top - 60, 5, Math.PI, 0); c.fill(); }
    if (winCol) for (let wy = top + 12; wy < base - 10; wy += 18) for (let wx = x + 6; wx < x + b.w - 8; wx += 14) {
      if (hash(wx | 0, wy | 0, 5) > .78) { c.fillStyle = winCol.replace('A', (.35 + .25 * Math.sin(time * 1.5 + wx)).toFixed(2)); c.fillRect(wx, wy, 5, 7); c.fillStyle = col; }
    }
  }
}
function drawNight(c, opts = {}) {
  const g = c.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, opts.dawn ? '#1a1640' : '#04050d'); g.addColorStop(.7, opts.dawn ? '#5a3a6a' : '#1a1030'); g.addColorStop(1, opts.dawn ? '#c97a5a' : '#2a1636');
  c.fillStyle = g; c.fillRect(0, 0, 960, 540);
  if (opts.stars !== false) for (const s of STARS) { c.globalAlpha = .3 + .4 * Math.sin(time * 2 + s[3]); c.fillStyle = '#fff'; c.fillRect(s[0], s[1], s[2], s[2]); }
  c.globalAlpha = 1;
  const mg = c.createRadialGradient(760, 110, 10, 760, 110, 120); mg.addColorStop(0, 'rgba(255,240,210,.35)'); mg.addColorStop(1, 'rgba(255,240,210,0)');
  c.fillStyle = mg; fc(c, 760, 110, 120); c.fillStyle = '#f3e9d2'; fc(c, 760, 110, 34); c.fillStyle = 'rgba(0,0,0,.08)'; fc(c, 750, 102, 8); fc(c, 772, 120, 5);
  if (opts.smoke !== false) for (let i = 0; i < 18; i++) {
    const p = (time * .1 + i / 18) % 1;
    c.fillStyle = `rgba(55,15,85,${.45 * (1 - p)})`;
    fc(c, 480 + Math.sin(p * 6 + i) * 50 * p, 500 - p * 420, 22 + p * 80);
  }
  drawCityLayer(c, CITY[0], '#120f22', 470, null, 2);
  drawCityLayer(c, CITY[1], '#0b0916', 500, 'rgba(255,170,80,A)', 5);
  if (opts.lanterns) for (const l of SKYLANTERNS) {
    const p = (time * .03 * l.s + l.o) % 1, x = l.x + Math.sin(time + l.o * 9) * 20, y = 520 - p * 560;
    c.fillStyle = `rgba(255,170,60,${.25 * (1 - p)})`; fc(c, x, y, 12);
    c.fillStyle = `rgba(255,200,110,${.9 * (1 - p)})`; c.fillRect(x - 3, y - 4, 6, 8);
  }
  drawCityLayer(c, CITY[2], '#050409', 545, 'rgba(255,190,100,A)', 9);
}
