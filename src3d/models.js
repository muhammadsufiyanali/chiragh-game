// =====================================================================
//  3D models — sab procedural (code se bane hue): Saif, keere, roohein, Saaya
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .7, metalness: o.m ?? 0, ...o.extra });
const emis = (color, k) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: k, roughness: 1 });
function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; }
function limb(len, r, mat) {
  const pivot = new THREE.Group(); const m = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat, 0, -len / 2 - r * .5, 0);
  pivot.add(m); return pivot;
}

// ---------------------------------------------------------------- Saif (hero) + lantern (refraction glass + emissive lau)
export function makeSaif() {
  const g = new THREE.Group();
  const skin = std(0xc58c5c, { r: .6 }), kurta = std(0xb8ab92, { r: .85 }), shawl = std(0x6a2a1e, { r: .9 });
  const pants = std(0x2d2a26, { r: .9 }), turban = std(0xd9802a, { r: .75 }), leather = std(0x3b2414, { r: .6 });
  const body = new THREE.Group(); g.add(body);
  const legL = limb(.62, .13, pants), legR = limb(.62, .13, pants);
  legL.position.set(-.16, .95, 0); legR.position.set(.16, .95, 0); body.add(legL, legR);
  legL.children[0].add(mesh(new THREE.BoxGeometry(.2, .12, .34), leather, 0, -.42, .06));
  legR.children[0].add(mesh(new THREE.BoxGeometry(.2, .12, .34), leather, 0, -.42, .06));
  const torso = mesh(new THREE.CapsuleGeometry(.3, .55, 6, 14), kurta, 0, 1.38, 0); torso.scale.set(1, 1, .75); body.add(torso);
  const skirt = mesh(new THREE.CylinderGeometry(.3, .42, .5, 16, 1, true), kurta, 0, 1.0, 0); body.add(skirt);
  const sh = mesh(new THREE.ConeGeometry(.5, .5, 16, 1, true), shawl, 0, 1.72, 0); sh.scale.set(1, 1, .8); body.add(sh);
  const belt = mesh(new THREE.TorusGeometry(.3, .04, 8, 20), leather, 0, 1.18, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(1, .78, 1); body.add(belt);
  const head = new THREE.Group(); head.position.set(0, 2.08, 0); body.add(head);
  head.add(mesh(new THREE.SphereGeometry(.22, 20, 16), skin));
  head.add(mesh(new THREE.SphereGeometry(.17, 14, 10, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), std(0x1b1410), 0, -.05, .05)); // daarhi
  for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(.2 - i * .03, .07, 10, 22), turban, 0, .1 + i * .07, -.01); t.rotation.x = Math.PI / 2 + .12; head.add(t); }
  head.add(mesh(new THREE.SphereGeometry(.13, 12, 10), turban, 0, .26, -.02));
  const eyeM = std(0x0a0a0a, { r: .2 }); head.add(mesh(new THREE.SphereGeometry(.025, 8, 6), eyeM, -.08, .03, .2), mesh(new THREE.SphereGeometry(.025, 8, 6), eyeM, .08, .03, .2));
  const armL = limb(.5, .1, kurta), armR = limb(.5, .1, kurta);
  armL.position.set(-.4, 1.7, 0); armR.position.set(.4, 1.7, 0); body.add(armL, armR);
  armL.children[0].add(mesh(new THREE.SphereGeometry(.1, 10, 8), skin, 0, -.34, 0));
  // lantern right haath me
  const lantern = new THREE.Group(); lantern.position.set(0, -.62, .12); armR.add(lantern);
  const brass = std(0xb8862b, { r: .32, m: 1 });
  lantern.add(mesh(new THREE.CylinderGeometry(.13, .15, .05, 14), brass, 0, -.2, 0, false));
  lantern.add(mesh(new THREE.ConeGeometry(.15, .14, 14), brass, 0, .21, 0, false));
  lantern.add(mesh(new THREE.TorusGeometry(.07, .012, 6, 14), brass, 0, .32, 0, false));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; lantern.add(mesh(new THREE.CylinderGeometry(.012, .012, .38, 5), brass, Math.cos(a) * .13, 0, Math.sin(a) * .13, false)); }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .36, 20, 1, true), new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: .05, metalness: 0, transmission: 1, thickness: .35, ior: 1.5, attenuationColor: new THREE.Color(0xffd9a0), attenuationDistance: .6, side: THREE.DoubleSide,
  }));
  lantern.add(glass);
  const flameMat = emis(0xffa040, 6);
  const flame = mesh(new THREE.SphereGeometry(.055, 12, 10), flameMat, 0, -.03, 0, false); flame.scale.set(1, 1.8, 1); lantern.add(flame);
  const core = mesh(new THREE.SphereGeometry(.028, 8, 6), emis(0xfff0c0, 9), 0, -.05, 0, false); lantern.add(core);
  g.userData = { body, legL, legR, armL, armR, head, lantern, flame, flameMat, walk: 0 };
  return g;
}
export function animateSaif(s, dt, speed, t, attackT) {
  const u = s.userData; u.walk += dt * speed * 2.3;
  const sw = Math.sin(u.walk) * Math.min(1, speed / 3) * .7;
  u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
  u.armL.rotation.x = -sw * .8;
  u.armR.rotation.x = attackT > 0 ? -1.3 * Math.sin(attackT * Math.PI) - .2 : -.35 + sw * .2;
  u.armR.rotation.z = .12;
  u.body.position.y = Math.abs(Math.sin(u.walk)) * .05 * Math.min(1, speed / 3);
  u.head.rotation.y = Math.sin(t * .7) * .15;
  const f = .85 + Math.sin(t * 23) * .08 + Math.sin(t * 37) * .06;
  u.flame.scale.set(f, 1.8 * f, f);
}

// ---------------------------------------------------------------- Saaya keera (crawler)
const crawlGeo = (() => {
  const g = new THREE.IcosahedronGeometry(.55, 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i); const n = Math.sin(v.x * 9) * Math.cos(v.z * 8) * Math.sin(v.y * 7);
    const spike = Math.max(0, n) * .5; v.multiplyScalar(1 + spike); v.y *= .6; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
})();
export function makeCrawler() {
  const g = new THREE.Group();
  const skinM = new THREE.MeshPhysicalMaterial({ color: 0x0c0a10, roughness: .35, metalness: .2, clearcoat: 1, clearcoatRoughness: .25, emissive: 0x140008, emissiveIntensity: 1 });
  const body = mesh(crawlGeo, skinM, 0, .55, 0); g.add(body);
  const eyeM = emis(0xff2a1a, 14);
  for (const [x, y] of [[-.16, .1], [.16, .1], [-.08, .2], [.08, .2]]) body.add(mesh(new THREE.SphereGeometry(.045 + (y > .15 ? -.01 : 0), 8, 6), eyeM, x, y, .48, false));
  const legs = [];
  const legM = std(0x08070a, { r: .4, m: .3 });
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1, k = i % 3;
    const p = new THREE.Group(); p.position.set(side * .35, .55, (k - 1) * .3); g.add(p);
    const a = mesh(new THREE.CylinderGeometry(.035, .02, .8, 5), legM, side * .35, -.15, 0); a.rotation.z = side * 1.1; p.add(a);
    legs.push(p);
  }
  g.userData = { body, legs, eyeM, skinM };
  return g;
}
export function animateCrawler(c, t, spd) {
  const u = c.userData;
  u.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 14 * Math.max(.3, spd / 4) + i * 1.7) * .5; });
  u.body.position.y = .55 + Math.sin(t * 9) * .04; u.body.rotation.z = Math.sin(t * 6) * .06;
}

// ---------------------------------------------------------------- Bhatakti rooh (wraith) — kapra vertex shader se lehrata hai
function waveMat(color, opacity, uTime) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .9, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float lw = clamp(1.0 - (position.y + 1.2) / 2.4, 0.0, 1.0);
      transformed.x += sin(uTime * 3.0 + position.y * 4.0 + position.z * 3.0) * .12 * lw;
      transformed.z += cos(uTime * 2.6 + position.y * 3.0 + position.x * 4.0) * .12 * lw;`);
  };
  return m;
}
function ragLathe(h, r, seg) {
  const pts = []; for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push(new THREE.Vector2(r * (.15 + .85 * Math.pow(t, .7)) , h / 2 - t * h)); }
  const g = new THREE.LatheGeometry(pts, 28); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -h / 2 + .05) { const x = p.getX(i), z = p.getZ(i); const a = Math.atan2(z, x); p.setY(i, y + (Math.sin(a * 7) * .5 + .5) * .35); } }
  g.computeVertexNormals(); return g;
}
export function makeWraith(uTime, big = 1) {
  const g = new THREE.Group();
  const cloakM = waveMat(0x0b0b12, .92, uTime);
  const cloak = new THREE.Mesh(ragLathe(2.4, .75, 18), cloakM); cloak.position.y = 1.4; cloak.castShadow = true; g.add(cloak);
  const hood = mesh(new THREE.SphereGeometry(.38, 16, 12, 0, Math.PI * 2, 0, Math.PI * .65), std(0x07070c, { r: .9 }), 0, 2.62, 0); g.add(hood);
  const face = mesh(new THREE.SphereGeometry(.28, 14, 10), std(0x000000, { r: 1 }), 0, 2.55, .08, false); g.add(face);
  const eyeM = emis(0x9fe8ff, 16);
  g.add(mesh(new THREE.SphereGeometry(.05, 8, 6), eyeM, -.1, 2.6, .32, false), mesh(new THREE.SphereGeometry(.05, 8, 6), eyeM, .1, 2.6, .32, false));
  const armM = std(0x0a0a10, { r: .9 });
  const arms = [];
  for (const s of [-1, 1]) { const a = mesh(new THREE.ConeGeometry(.12, 1.3, 8), armM, s * .45, 1.9, .2); a.rotation.z = s * .5; a.rotation.x = -.7; g.add(a); arms.push(a); }
  g.scale.setScalar(big);
  g.userData = { cloak, cloakM, eyeM, arms };
  return g;
}

// ---------------------------------------------------------------- Saaya (boss) — kaala dil + ghoomte shards + shield
export function makeBoss(uTime) {
  const g = makeWraith(uTime, 2.1);
  const heartM = new THREE.MeshPhysicalMaterial({ color: 0x200000, emissive: 0xff1030, emissiveIntensity: 6, roughness: .2, clearcoat: 1 });
  const heart = mesh(new THREE.IcosahedronGeometry(.32, 1), heartM, 0, 1.9, .35, false); g.add(heart);
  const crown = new THREE.Group(); crown.position.set(0, 3.0, 0); g.add(crown);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const s = mesh(new THREE.ConeGeometry(.06, .5, 5), emis(0xa020ff, 5), Math.cos(a) * .3, .2, Math.sin(a) * .3, false); crown.add(s); }
  const shards = new THREE.Group(); shards.position.y = 1.8; g.add(shards);
  const shardM = new THREE.MeshPhysicalMaterial({ color: 0x100018, emissive: 0x8a20ff, emissiveIntensity: 3, roughness: .1, metalness: .4, clearcoat: 1 });
  for (let i = 0; i < 8; i++) { const m = mesh(new THREE.OctahedronGeometry(.22, 0), shardM, 0, 0, 0, true); m.scale.set(.6, 1.6, .6); shards.add(m); }
  const shieldM = new THREE.ShaderMaterial({
    uniforms: { uTime, uOn: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, uOn; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
        float hex = abs(sin(vP.x*6.0 + uTime) * sin(vP.y*6.0 - uTime*1.3) * sin(vP.z*6.0));
        gl_FragColor = vec4(vec3(.55,.15,1.0) * (f * 1.6 + hex * .25) * uOn, 1.0); }`,
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 24), shieldM); shield.position.y = 1.6; shield.scale.set(1, 1.5, 1); g.add(shield);
  Object.assign(g.userData, { heart, heartM, shards, shieldM, shield, crown });
  return g;
}

// ---------------------------------------------------------------- chamgadar geometry (pankh shader me phadphadate hain)
export function batGeometry() {
  const body = new THREE.SphereGeometry(.12, 8, 6); body.scale(1, .8, 1.6);
  const wing = (s) => {
    const g = new THREE.BufferGeometry();
    const v = [0, 0, -.12, 0, 0, .14, s * .55, .02, .05, s * .55, .02, .05, s * .8, -.02, -.18, 0, 0, -.12, s * .55, .02, .05, s * .8, -.02, -.18, s * .45, 0, -.25];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  };
  const parts = [body, wing(1), wing(-1)].map(p => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; });
  const m = mergeGeometries(parts);
  const p = m.attributes.position, w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) w[i] = Math.min(1, Math.abs(p.getX(i)) / .8);
  m.setAttribute('aWing', new THREE.BufferAttribute(w, 1));
  return m;
}

// ---------------------------------------------------------------- chiragh (brazier)
export function makeBrazier(arena) {
  const g = new THREE.Group();
  const stone = std(0x4a4440, { r: .8 }), metal = std(arena ? 0x7a5a2a : 0x3a3a40, { r: .35, m: 1 });
  const pts = [[.0, 0], [.55, 0], [.5, .15], [.22, .3], [.18, .9], [.26, 1.0], [.7, 1.15], [.78, 1.35], [.6, 1.3], [0, 1.25]].map(p => new THREE.Vector2(p[0], p[1]));
  g.add(mesh(new THREE.LatheGeometry(pts, 24), stone));
  const rim = mesh(new THREE.TorusGeometry(.72, .05, 8, 28), metal, 0, 1.33, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
  const coals = mesh(new THREE.SphereGeometry(.55, 16, 8, 0, Math.PI * 2, 0, Math.PI * .3), std(0x1a0d08, { r: .9 }), 0, .85, 0); g.add(coals);
  const fire = new THREE.Group(); fire.position.y = 1.3; fire.visible = false; g.add(fire);
  const fm = [emis(0xff5a10, 4), emis(0xff9a30, 5.5), emis(0xffe0a0, 8)];
  for (let i = 0; i < 5; i++) { const c = mesh(new THREE.ConeGeometry(.22 - i * .025, .7 + i * .1, 8), fm[i % 3], (Math.random() - .5) * .3, .3, (Math.random() - .5) * .3, false); fire.add(c); }
  coals.material = new THREE.MeshStandardMaterial({ color: 0x1a0d08, roughness: .9, emissive: 0xff3000, emissiveIntensity: 0 });
  g.userData = { fire, coals };
  return g;
}
