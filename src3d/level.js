// =====================================================================
//  Level builder: displaced floor, instanced walls/sutoon/crystals/haddiyan,
//  SSR paani, darwaze, chiragh, roshni ke shafts
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP } from './mapdata.js';
import { floorSet, wallSet, makePBR, runeTexture, glowTexture } from './textures.js';
import { makeReflective } from './post.js';
import { makeBrazier } from './models.js';
import { makeShaft } from './fx.js';

export const T = 3, WH = 3.6;
const W = MAP[0].length, H = MAP.length;
export const toWorld = (tx, ty) => new THREE.Vector3(tx * T + T / 2, 0, ty * T + T / 2);

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// deewar ka x-ray cutout: camera aur Saif ke beech ki deewar dither ho kar ghaib
export function addCutout(mat, cut) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uPlayer = cut.uPlayer; sh.uniforms.uCam = cut.uCam;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wpc = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wpc = instanceMatrix * wpc;
      #endif
      vWP = (modelMatrix * wpc).xyz;`);
    sh.fragmentShader = 'uniform vec3 uPlayer; uniform vec3 uCam; varying vec3 vWP;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      {
        vec3 a = uCam, b = uPlayer + vec3(0.0, 1.0, 0.0), ab = b - a;
        float t = clamp(dot(vWP - a, ab) / dot(ab, ab), 0.0, 1.0);
        float d = length(vWP - (a + ab * t));
        float k = smoothstep(4.4, 2.2, d) * step(t, 0.95) * step(0.5, vWP.y);
        float dith = fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25)) + fract(gl_FragCoord.y * .5) * .5);
        if (k > 0.0 && dith < k * 1.05) discard;
      }`);
  };
  mat.customProgramCacheKey = () => 'cut' + (mat.uuid);
}

export function buildLevel(scene, q, uTime, cut) {
  const R = rng(1234);
  const tile = (x, y) => (MAP[y] && MAP[y][x]) || '#';
  const L = {
    W, H, tile, braziers: [], arena: [], doors: [], pickups: [], spawns: { c: [], w: [], r: [], X: null, S: null },
    shafts: [], crystals: [], mushroomMat: null, doorOpen: false,
  };
  const blocked = new Uint8Array(W * H);
  L.circles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = tile(x, y); blocked[y * W + x] = (c === '#' || c === 'D') ? 1 : 0;
    const r = c === '|' ? .85 : (c === 'L' || c === 'A') ? .9 : c === 'k' ? 1.05 : 0;
    if (r) { const p = toWorld(x, y); L.circles.push({ x: p.x, z: p.z, r }); }
  }
  L.blocked = blocked;
  L.isWallTile = (tx, ty) => tx < 0 || ty < 0 || tx >= W || ty >= H || blocked[ty * W + tx] === 1;
  L.isWall = (x, z) => L.isWallTile(Math.floor(x / T), Math.floor(z / T));

  // ------------------------------------------------ farsh (displacement map wala)
  const fs = floorSet(q.texN);
  const floorMat = makePBR(fs, [W, H], { disp: .26, bias: -.04, ns: 1.4 });
  makeReflective(floorMat, q.ssr ? .55 : 0, true);
  // paani ke tiles par farsh neeche dhans jata hai (asli talaab)
  const pool = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile(x, y) === '~') pool[(y * W + x) * 4] = 255;
  const poolT = new THREE.DataTexture(pool, W, H, THREE.RGBAFormat); poolT.magFilter = poolT.minFilter = THREE.LinearFilter; poolT.needsUpdate = true;
  { const prev = floorMat.onBeforeCompile; floorMat.onBeforeCompile = (sh, r) => { prev(sh, r);
      sh.uniforms.uPool = { value: poolT }; sh.uniforms.uSize = { value: new THREE.Vector2(W * T, H * T) };
      sh.vertexShader = 'uniform sampler2D uPool; uniform vec2 uSize;\n' + sh.vertexShader.replace('#include <displacementmap_vertex>', `#include <displacementmap_vertex>
        { vec2 wq = (transformed.xz + uSize * .5) / uSize; float pk = texture2D(uPool, wq).r; transformed.y -= smoothstep(.15, .7, pk) * .55; }`);
    }; }
  const fg = new THREE.PlaneGeometry(W * T, H * T, W * q.floorSeg, H * q.floorSeg); fg.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(fg, floorMat); floor.position.set(W * T / 2, 0, H * T / 2); floor.receiveShadow = true;
  scene.add(floor);

  // ------------------------------------------------ deewarein (instanced + displacement)
  const ws = wallSet(q.texN);
  const wallMat = makePBR(ws, [1, 1], { disp: q.wallDisp, bias: 0, ns: 1.5 });
  addCutout(wallMat, cut);
  const wseg = q.wallSeg;
  const wg = new THREE.BoxGeometry(T, WH, T, wseg, Math.round(wseg * 1.4), wseg); wg.translate(0, WH / 2, 0);
  const wallList = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tile(x, y) !== '#') continue;
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const c = tile(x + dx, y + dy); if (c !== '#' && MAP[y + dy] && MAP[y + dy][x + dx] !== undefined) { near = true; break; } }
    if (near) wallList.push([x, y]);
  }
  const walls = new THREE.InstancedMesh(wg, wallMat, wallList.length);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  wallList.forEach(([x, y], i) => {
    q4.setFromAxisAngle(up, Math.floor(R() * 4) * Math.PI / 2); s3.set(1, .92 + R() * .2, 1);
    m4.compose(toWorld(x, y), q4, s3); walls.setMatrixAt(i, m4);
  });
  walls.castShadow = true; walls.receiveShadow = true; scene.add(walls);
  // deewaron ke upar andhera chattani dhakkan (cap)
  const capMat2 = new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: .95, normalMap: floorMat.normalMap });
  addCutout(capMat2, cut);
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(T + .5, .5, T + .5).translate(0, WH + .2, 0), capMat2, wallList.length);
  wallList.forEach(([x, y], i) => { m4.compose(toWorld(x, y), q4.identity(), s3.set(1, 1, 1)); caps.setMatrixAt(i, m4); });
  caps.castShadow = true; scene.add(caps);

  // ------------------------------------------------ sutoon (pillars)
  const pillarGeo = mergeGeometries([
    new THREE.CylinderGeometry(.62, .7, WH + 1.4, 28, 14).translate(0, (WH + 1.4) / 2, 0),
    new THREE.BoxGeometry(1.7, .4, 1.7).translate(0, .2, 0),
    new THREE.BoxGeometry(1.6, .35, 1.6).translate(0, WH + 1.4, 0),
  ].map(g => g.toNonIndexed()));
  const pillarMat = makePBR(ws, [2, 2], { disp: .08, ns: 1.2, color: 0xcfc6bb });
  addCutout(pillarMat, cut);
  const pl = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile(x, y) === '|') pl.push([x, y]);
  const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, pl.length);
  pl.forEach(([x, y], i) => { m4.compose(toWorld(x, y), q4.identity(), s3.set(1, 1, 1)); pillars.setMatrixAt(i, m4); });
  pillars.castShadow = pillars.receiveShadow = true; scene.add(pillars);

  // ------------------------------------------------ paani (SSR reflection + lehrein)
  const waterGeos = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile(x, y) === '~') { const p = toWorld(x, y); waterGeos.push(new THREE.PlaneGeometry(T, T).rotateX(-Math.PI / 2).translate(p.x, -.08, p.z)); }
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x010203, roughness: .03, metalness: 0, emissive: 0x0a3048, emissiveIntensity: .3 });
  waterMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'varying vec3 vWq;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWq = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; varying vec3 vWq;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 p = vWq.xz * 1.7; float c = sin(p.x + uTime * .9 + sin(p.y * 1.3 + uTime * .6) * 1.5) * sin(p.y * 1.1 - uTime * .7 + sin(p.x * .9) * 1.2);
        totalEmissiveRadiance *= .2 + pow(1.0 - abs(c), 18.0) * (1.2 + sin(p.x * .7 + p.y * .5 + uTime) * .6); }`);
  };
  makeReflective(waterMat, q.ssr ? 1 : 0, false);
  if (!q.ssr) { waterMat.roughness = .12; waterMat.metalness = .6; }
  const water = new THREE.Mesh(mergeGeometries(waterGeos), waterMat); water.receiveShadow = true; scene.add(water);
  L.water = water;

  // ------------------------------------------------ crystals (refraction: transmission + ior)
  const crys = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile(x, y) === 'k') crys.push([x, y]);
  const cg = new THREE.CylinderGeometry(.0, .32, 2.2, 6, 1).translate(0, 1.1, 0);
  const cg2 = mergeGeometries([cg, new THREE.CylinderGeometry(.32, .2, .5, 6).translate(0, -.25, 0)]);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8f6ff, roughness: .04, metalness: 0, transmission: 1, thickness: 1.1, ior: 1.8, flatShading: true,
    attenuationColor: new THREE.Color(0x48c8ff), attenuationDistance: 2.2, emissive: 0x1a78d0, emissiveIntensity: 1.1, specularIntensity: 1,
    iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1,
  });
  const per = 7, crystals = new THREE.InstancedMesh(cg2, crystalMat, crys.length * per); let ci = 0;
  for (const [x, y] of crys) {
    const c = toWorld(x, y);
    for (let k = 0; k < per; k++) {
      const a = R() * Math.PI * 2, rr = k === 0 ? 0 : .4 + R() * .8, sc = k === 0 ? 1.6 : .5 + R() * .8;
      q4.setFromEuler(new THREE.Euler((R() - .5) * .9 * (k ? 1 : .2), R() * 6, (R() - .5) * .9 * (k ? 1 : .2)));
      m4.compose(new THREE.Vector3(c.x + Math.cos(a) * rr, 0, c.z + Math.sin(a) * rr), q4, s3.set(sc, sc, sc)); crystals.setMatrixAt(ci++, m4);
    }
    L.crystals.push(c);
  }
  crystals.castShadow = true; scene.add(crystals);

  // ------------------------------------------------ chattanein, haddiyan, khumbiyan, mombattiyan (instancing)
  const floorTiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!blocked[y * W + x] && tile(x, y) !== '~') floorTiles.push([x, y]);
  // rocks
  const rockGeo = new THREE.IcosahedronGeometry(.5, 2); { const p = rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const n = 1 + Math.sin(v.x * 5.1) * .15 + Math.cos(v.y * 6.3 + v.z * 3) * .15; v.multiplyScalar(n); v.y *= .65; p.setXYZ(i, v.x, v.y, v.z); } rockGeo.computeVertexNormals(); }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: .9, map: floorMat.map, normalMap: floorMat.normalMap });
  const rocksPos = [];
  for (const [x, y] of floorTiles) {
    const nW = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => tile(x + dx, y + dy) === '#');
    for (const [dx, dy] of nW) if (R() < .55) { const c = toWorld(x, y); rocksPos.push([c.x + dx * 1.15 + (R() - .5) * 1.6 * (dy ? 1 : 0), c.z + dy * 1.15 + (R() - .5) * 1.6 * (dx ? 1 : 0), .3 + R() * .7]); }
  }
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rocksPos.length);
  rocksPos.forEach(([x, z, s], i) => { q4.setFromEuler(new THREE.Euler(R(), R() * 6, R())); m4.compose(new THREE.Vector3(x, s * .15, z), q4, s3.set(s, s, s)); rocks.setMatrixAt(i, m4); });
  rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
  // bones
  const boneGeo = mergeGeometries([
    new THREE.CylinderGeometry(.05, .05, .8, 6).rotateZ(Math.PI / 2).translate(0, .05, 0),
    new THREE.SphereGeometry(.08, 6, 4).translate(.42, .05, 0), new THREE.SphereGeometry(.08, 6, 4).translate(-.42, .05, 0),
  ].map(g => g.toNonIndexed()));
  const skullGeo = new THREE.SphereGeometry(.2, 12, 10); skullGeo.scale(1, .9, 1.15);
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xcfc3a3, roughness: .65 });
  const bonesPos = [], skullPos = [];
  for (const [x, y] of floorTiles) { const c = toWorld(x, y); const k = tile(x, y) === 'b' ? 9 : (R() < .12 ? 2 : 0); for (let i = 0; i < k; i++) bonesPos.push([c.x + (R() - .5) * 2.4, c.z + (R() - .5) * 2.4]); if (tile(x, y) === 'b' || R() < .04) skullPos.push([c.x + (R() - .5) * 1.5, c.z + (R() - .5) * 1.5]); }
  const bones = new THREE.InstancedMesh(boneGeo, boneMat, bonesPos.length);
  bonesPos.forEach(([x, z], i) => { q4.setFromEuler(new THREE.Euler(0, R() * 6, 0)); m4.compose(new THREE.Vector3(x, .05, z), q4, s3.set(1, 1, 1)); bones.setMatrixAt(i, m4); });
  const skulls = new THREE.InstancedMesh(skullGeo, boneMat, skullPos.length);
  skullPos.forEach(([x, z], i) => { q4.setFromEuler(new THREE.Euler(-.3, R() * 6, (R() - .5) * .5)); m4.compose(new THREE.Vector3(x, .17, z), q4, s3.set(1, 1, 1)); skulls.setMatrixAt(i, m4); });
  bones.castShadow = skulls.castShadow = true; bones.receiveShadow = skulls.receiveShadow = true; scene.add(bones, skulls);
  // mushrooms (emissive)
  const mPos = [];
  for (const [x, y] of floorTiles) { const c = toWorld(x, y); const k = tile(x, y) === 'm' ? 14 : (R() < .08 ? 4 : 0); for (let i = 0; i < k; i++) mPos.push([c.x + (R() - .5) * 2.6, c.z + (R() - .5) * 2.6, .5 + R() * .9]); }
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .06, .4, 6).translate(0, .2, 0), new THREE.MeshStandardMaterial({ color: 0xbfd8c8, roughness: .6 }), mPos.length);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x103028, emissive: 0x30ffb0, emissiveIntensity: 2.5, roughness: .4 });
  const cap = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .6, 1).translate(0, .38, 0), capMat, mPos.length);
  mPos.forEach(([x, z, s], i) => { q4.setFromEuler(new THREE.Euler((R() - .5) * .3, 0, (R() - .5) * .3)); m4.compose(new THREE.Vector3(x, 0, z), q4, s3.set(s, s, s)); stem.setMatrixAt(i, m4); cap.setMatrixAt(i, m4); });
  scene.add(stem, cap); L.mushroomMat = capMat; L.mushrooms = mPos;
  // candles
  const cPos = [];
  for (const [x, y] of floorTiles) { if (R() < .07) { const c = toWorld(x, y); for (let i = 0; i < 3; i++) cPos.push([c.x + (R() - .5) * 2.2, c.z + (R() - .5) * 2.2, .5 + R()]); } }
  const candle = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .08, .4, 8).translate(0, .2, 0), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: .5 }), cPos.length);
  const candleFlameMat = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffa040, emissiveIntensity: 10 });
  const cflame = new THREE.InstancedMesh(new THREE.SphereGeometry(.035, 6, 5).scale(1, 2, 1), candleFlameMat, cPos.length);
  cPos.forEach(([x, z, s], i) => { m4.compose(new THREE.Vector3(x, 0, z), q4.identity(), s3.set(1, s, 1)); candle.setMatrixAt(i, m4); m4.compose(new THREE.Vector3(x, .4 * s + .07, z), q4, s3.set(1, 1, 1)); cflame.setMatrixAt(i, m4); });
  candle.castShadow = true; scene.add(candle, cflame); L.candles = cPos; L.candleFlameMat = candleFlameMat;

  // ------------------------------------------------ chiragh, darwaze, pickups, spawns, shafts
  const runeT = runeTexture(), glowT = glowTexture();
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x2a2228, roughness: .5, metalness: .4, emissive: 0xff2040, emissiveMap: runeT, emissiveIntensity: 3, normalMap: wallMat.normalMap });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = tile(x, y), p = toWorld(x, y);
    if (c === 'L' || c === 'A') {
      const b = makeBrazier(c === 'A'); b.position.copy(p); scene.add(b);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xff8a30, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
      halo.scale.set(3.6, 3.6, 1); halo.position.set(p.x, 1.9, p.z); scene.add(halo);
      const o = { x: p.x, z: p.z, tx: x, ty: y, mesh: b, halo, lit: false, litT: 0 };
      (c === 'L' ? L.braziers : L.arena).push(o);
    } else if (c === 'D') {
      const d = new THREE.Mesh(new THREE.BoxGeometry(T, WH, T * .6), doorMat); d.position.set(p.x, WH / 2, p.z); d.castShadow = true; scene.add(d);
      L.doors.push({ mesh: d, tx: x, ty: y });
    } else if (c === 'P' || c === 'O' || c === 'H') {
      let m;
      if (c === 'P') { m = new THREE.Mesh(new THREE.PlaneGeometry(.55, .75), new THREE.MeshStandardMaterial({ color: 0xe8d8b0, emissive: 0xffd890, emissiveIntensity: .9, side: THREE.DoubleSide, roughness: .9 })); }
      else if (c === 'O') {
        m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.22, .02], [.3, .2], [.25, .42], [.1, .5], [.12, .6], [0, .6]].map(a => new THREE.Vector2(a[0], a[1])), 18), new THREE.MeshStandardMaterial({ color: 0x8a4a22, roughness: .6, emissive: 0x401800, emissiveIntensity: .6 }));
      } else {
        m = new THREE.Group(); const lm = new THREE.MeshStandardMaterial({ color: 0x0a3010, emissive: 0x40ff60, emissiveIntensity: 2.2, side: THREE.DoubleSide });
        for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.08, .55, 4), lm); l.rotation.z = (i - 2.5) * .25; l.rotation.y = i; l.position.y = .27; m.add(l); }
      }
      m.position.set(p.x, .8, p.z); m.castShadow = true; scene.add(m);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: c === 'P' ? 0xffe0a0 : c === 'O' ? 0xff9040 : 0x60ff80, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 }));
      halo.scale.set(1.8, 1.8, 1); halo.position.set(p.x, .9, p.z); scene.add(halo);
      L.pickups.push({ kind: c, x: p.x, z: p.z, mesh: m, halo, taken: false, ph: R() * 6 });
    } else if (c === 'v') {
      const s = makeShaft(p.x, p.z, 16, .7, 2.6, 0x9ab8ff, uTime); scene.add(s);
      L.shafts.push({ x: p.x, z: p.z, mesh: s, flick: 1 });
    }
    if ('cwrXS'.includes(c)) { if (c === 'X') L.spawns.X = p; else if (c === 'S') L.spawns.S = p; else L.spawns[c].push(p); }
  }
  L.glowT = glowT;
  L.openDoors = () => { L.doorOpen = true; for (const d of L.doors) blocked[d.ty * W + d.tx] = 0; };
  L.walls = walls; L.wallMat = wallMat; L.floorMat = floorMat;
  return L;
}
