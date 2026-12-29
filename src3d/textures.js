// =====================================================================
//  Procedural PBR textures: albedo + height(displacement) + normal + roughness
//  Sab kuch code se banta hai — koi image download nahi hoti.
// =====================================================================
import * as THREE from 'three';

function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// tileable value noise
function makeNoise(seed, period) {
  const r = rng(seed), g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => g[((y % period + period) % period) * period + ((x % period + period) % period)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
function fbm(n, x, y, oct = 4) { let s = 0, a = .5, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); t += a; a *= .5; f *= 2; } return s / t; }

function heightToNormal(h, N, strength) {
  const out = new Uint8Array(N * N * 4);
  const H = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    let nx = -dx, ny = dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 4;
    out[i] = (nx * .5 + .5) * 255; out[i + 1] = (ny * .5 + .5) * 255; out[i + 2] = (nz * .5 + .5) * 255; out[i + 3] = 255;
  }
  return out;
}
function dataTex(arr, N, srgb, repeat) {
  const t = new THREE.DataTexture(arr, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true; return t;
}
function pack(N, fn) {
  const a = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { const v = fn(i); a[i * 4] = v[0]; a[i * 4 + 1] = v[1]; a[i * 4 + 2] = v[2]; a[i * 4 + 3] = 255; }
  return a;
}

// ---------------------------------------------------------------- cobblestone floor
export function floorSet(N = 512) {
  const r = rng(7), C = 6, pts = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + .15 + r() * .7) / C, (j + .15 + r() * .7) / C, r(), r()]);
  const n = makeNoise(3, 32), n2 = makeNoise(11, 64);
  const h = new Float32Array(N * N), cellId = new Float32Array(N * N), crack = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let f1 = 9, f2 = 9, id = 0;
    for (const p of pts) for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const dx = p[0] + ox - u, dy = p[1] + oy - v, d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; id = p[2]; } else if (d < f2) f2 = d;
    }
    const e = f2 - f1, i = y * N + x;
    const edge = Math.min(1, e / .045);
    const dome = edge * edge * (3 - 2 * edge);
    const rough = fbm(n, u * 32, v * 32, 4);
    h[i] = dome * (.72 + .28 * rough) - (1 - dome) * .05 * fbm(n2, u * 64, v * 64, 2);
    cellId[i] = id; crack[i] = 1 - dome;
  }
  const nrm = heightToNormal(h, N, 6);
  const alb = pack(N, i => {
    const id = cellId[i], k = .55 + .45 * h[i], c = crack[i];
    let rr = (52 + id * 26) * k, gg = (48 + id * 20) * k, bb = (46 + id * 14) * k;
    rr = rr * (1 - c) + 18 * c; gg = gg * (1 - c) + 24 * c; bb = bb * (1 - c) + 16 * c; // moss/kichar darzon me
    return [rr, gg, bb];
  });
  const rgh = pack(N, i => { const v = (.62 + .3 * crack[i] + (cellId[i] - .5) * .18) * 255; return [v, v, v]; });
  const hgt = pack(N, i => { const v = Math.max(0, Math.min(1, h[i])) * 255; return [v, v, v]; });
  return { map: alb, normal: nrm, rough: rgh, height: hgt, N };
}

// ---------------------------------------------------------------- brick wall (kinare = 0 height, taake displacement me darar na aaye)
export function wallSet(N = 512) {
  const n = makeNoise(5, 32), n2 = makeNoise(9, 16), r = rng(21);
  const rows = 8, cols = 4, m = .028, border = .035;
  const rowOff = [], tint = [];
  for (let j = 0; j < rows; j++) { rowOff.push(j % 2 ? .5 : 0); const t = []; for (let i = 0; i <= cols; i++) t.push(r()); tint.push(t); }
  const h = new Float32Array(N * N), br = new Float32Array(N * N), tn = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x;
    const j = Math.floor(v * rows), fy = v * rows - j;
    const uu = u * cols + rowOff[j], ci = Math.floor(uu), fx = uu - ci;
    const dEdge = Math.min(fx, 1 - fx) / cols, dEdgeY = Math.min(fy, 1 - fy) / rows;
    const d = Math.min(dEdge, dEdgeY);
    let b = Math.min(1, Math.max(0, (d - m * .4) / m));
    b = b * b * (3 - 2 * b);
    const bd = Math.min(u, 1 - u, v, 1 - v);
    const bm = Math.min(1, Math.max(0, (bd - border * .3) / border));
    const chip = fbm(n, u * 24, v * 24, 4);
    h[i] = b * bm * (.6 + .4 * chip) * (.85 + .15 * fbm(n2, u * 8, v * 8, 2));
    br[i] = b * bm; tn[i] = tint[j][ci % (cols + 1)];
  }
  const nrm = heightToNormal(h, N, 5);
  const alb = pack(N, i => {
    const t = tn[i], b = br[i], k = .6 + .4 * h[i];
    const rr = (60 + t * 30) * k, gg = (50 + t * 18) * k, bb = (44 + t * 10) * k;
    return [rr * b + 20 * (1 - b), gg * b + 22 * (1 - b), bb * b + 20 * (1 - b)];
  });
  const rgh = pack(N, i => { const v = (.7 + .25 * (1 - br[i])) * 255; return [v, v, v]; });
  const hgt = pack(N, i => { const v = h[i] * 255; return [v, v, v]; });
  return { map: alb, normal: nrm, rough: rgh, height: hgt, N };
}

export function makePBR(set, repeat, opts = {}) {
  const map = dataTex(set.map, set.N, true, repeat), normalMap = dataTex(set.normal, set.N, false, repeat);
  const roughnessMap = dataTex(set.rough, set.N, false, repeat), displacementMap = dataTex(set.height, set.N, false, repeat);
  return new THREE.MeshStandardMaterial({
    map, normalMap, roughnessMap, displacementMap, roughness: 1, metalness: 0,
    displacementScale: opts.disp ?? .2, displacementBias: opts.bias ?? 0,
    normalScale: new THREE.Vector2(opts.ns ?? 1.2, opts.ns ?? 1.2), color: opts.color ?? 0xffffff,
  });
}

// ---------------------------------------------------------------- darwaze ke runes (emissive)
export function runeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 8;
  const r = rng(99);
  for (let k = 0; k < 9; k++) {
    const x = 40 + (k % 3) * 88, y = 40 + Math.floor(k / 3) * 88;
    g.beginPath(); g.moveTo(x + (r() - .5) * 40, y - 26);
    for (let s = 0; s < 4; s++) g.lineTo(x + (r() - .5) * 46, y + (r() - .5) * 46);
    g.stroke();
    g.beginPath(); g.arc(x, y, 6 + r() * 8, 0, Math.PI * 2); g.stroke();
  }
  g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// chhota soft glow sprite (halo)
export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}
