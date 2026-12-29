// =====================================================================
//  FX: GPU particle system, boids (chamgadar), volumetric light shafts
// =====================================================================
import * as THREE from 'three';
import { batGeometry } from './models.js';

// ---------------------------------------------------------------- particles
export class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.size0 = new Float32Array(max); this.grow = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.uScale = { value: 400 };
    const m = new THREE.ShaderMaterial({
      uniforms: { uScale: this.uScale }, transparent: true, depthWrite: false, vertexColors: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = color; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ vec2 c = gl_PointCoord - .5; float d = dot(c,c) * 4.0; if (d > 1.0) discard; float a = (1.0 - d); a *= a;
          gl_FragColor = vec4(vC, vA * a); }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.geo = g; scene.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, r, gg, b, size, life, o = {}) {
    if (this.n >= this.max) return;
    const i = this.n++, i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = r; this.col[i3 + 1] = gg; this.col[i3 + 2] = b;
    this.size0[i] = size; this.size[i] = size; this.life[i] = life; this.maxLife[i] = life;
    this.grav[i] = o.g ?? 0; this.drag[i] = o.drag ?? 1; this.grow[i] = o.grow ?? 0; this.alpha[i] = 1;
  }
  burst(x, y, z, count, col, spd, size, life, o = {}) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = spd * (.3 + Math.random() * .7), q = Math.sqrt(1 - u * u);
      this.emit(x, y, z, Math.cos(a) * q * s, Math.abs(u) * s * (o.up ?? 1), Math.sin(a) * q * s, col[0], col[1], col[2], size * (.6 + Math.random() * .6), life * (.6 + Math.random() * .6), o);
    }
  }
  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); continue; }
      const i3 = i * 3, d = Math.pow(this.drag[i], dt * 60);
      this.vel[i3] *= d; this.vel[i3 + 1] = this.vel[i3 + 1] * d - this.grav[i] * dt; this.vel[i3 + 2] *= d;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const t = this.life[i] / this.maxLife[i];
      this.alpha[i] = Math.min(1, t * 3) * Math.min(1, (1 - t) * 8);
      this.size[i] = this.size0[i] * (1 + this.grow[i] * (1 - t));
      i++;
    }
    const g = this.geo; g.setDrawRange(0, this.n);
    for (const k of ['position', 'color', 'aSize', 'aAlpha']) g.attributes[k].needsUpdate = true;
  }
  kill(i) {
    const j = --this.n; if (i === j) return;
    const a3 = [this.pos, this.vel, this.col]; for (const a of a3) { a[i * 3] = a[j * 3]; a[i * 3 + 1] = a[j * 3 + 1]; a[i * 3 + 2] = a[j * 3 + 2]; }
    for (const a of [this.size, this.alpha, this.life, this.maxLife, this.grav, this.drag, this.size0, this.grow]) a[i] = a[j];
  }
}

// ---------------------------------------------------------------- boids: chamgadaron ka jhund (instanced + shader wing flap)
export class Bats {
  constructor(scene, count, roosts, isWall, uTime) {
    this.count = count; this.isWall = isWall; this.roosts = roosts;
    const geo = batGeometry();
    const phase = new Float32Array(count); for (let i = 0; i < count; i++) phase[i] = Math.random() * 6.28;
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    const mat = new THREE.MeshStandardMaterial({ color: 0x120c0e, roughness: .8, side: THREE.DoubleSide, emissive: 0x200000, emissiveIntensity: .4 });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime; attribute float aWing; attribute float aPhase;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n transformed.y += sin(uTime * 22.0 + aPhase) * aWing * .45; transformed.z += cos(uTime*22.0 + aPhase) * aWing * .08;`);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, count); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
    this.p = []; this.v = []; this.home = [];
    for (let i = 0; i < count; i++) {
      const r = roosts[i % roosts.length];
      this.home.push(i % roosts.length);
      this.p.push(new THREE.Vector3(r.x + (Math.random() - .5) * 4, 3 + Math.random() * 2, r.z + (Math.random() - .5) * 4));
      this.v.push(new THREE.Vector3(Math.random() - .5, 0, Math.random() - .5).multiplyScalar(4));
    }
    this.scare = roosts.map(() => 0);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1); this._f = new THREE.Vector3(0, 0, 1);
    this._acc = new THREE.Vector3(); this._tmp = new THREE.Vector3(); this._c = new THREE.Vector3(); this._al = new THREE.Vector3(); this._se = new THREE.Vector3();
  }
  // returns true agar koi jhund abhi abhi dara (scare sound ke liye)
  update(dt, player, lanternPow) {
    let scared = false;
    this.roosts.forEach((r, k) => {
      const d = Math.hypot(player.x - r.x, player.z - r.z);
      if (d < 7 && this.scare[k] <= 0) { this.scare[k] = 6; scared = true; }
      this.scare[k] = Math.max(-4, this.scare[k] - dt);
    });
    const N = this.count, P = this.p, V = this.v;
    for (let i = 0; i < N; i++) {
      const p = P[i], v = V[i], acc = this._acc.set(0, 0, 0), c = this._c.set(0, 0, 0), al = this._al.set(0, 0, 0), se = this._se.set(0, 0, 0);
      let nb = 0;
      for (let j = 0; j < N; j++) {
        if (i === j) continue; const q = P[j]; const d2 = p.distanceToSquared(q);
        if (d2 < 9) { c.add(q); al.add(V[j]); nb++; if (d2 < .7) se.add(this._tmp.subVectors(p, q).divideScalar(d2 + .05)); }
      }
      if (nb) { c.divideScalar(nb).sub(p).multiplyScalar(.9); al.divideScalar(nb).sub(v).multiplyScalar(.6); acc.add(c).add(al); }
      acc.addScaledVector(se, 2.2);
      const h = this.roosts[this.home[i]], sc = this.scare[this.home[i]] > 0;
      // ghar ke gird chakkar
      const tx = h.x - p.x, tz = h.z - p.z, td = Math.hypot(tx, tz) + .01;
      acc.x += tx / td * (sc ? .6 : 2.4) + (-tz / td) * 1.6; acc.z += tz / td * (sc ? .6 : 2.4) + (tx / td) * 1.6;
      acc.y += ((sc ? 4.2 : 3.6) - p.y) * 1.5;
      // lantern se door bhago
      const px = p.x - player.x, pz = p.z - player.z, pd = Math.hypot(px, pz) + .01, fr = 3.5 + lanternPow * 3;
      if (pd < fr) { const k = (fr - pd) / fr * (sc ? 10 : 6); acc.x += px / pd * k; acc.z += pz / pd * k; acc.y += k * .2; }
      if (sc) { acc.x += (Math.random() - .5) * 14; acc.z += (Math.random() - .5) * 14; acc.y += (Math.random() - .5) * 6; }
      // deewaron se bacho
      const ax = p.x + v.x * .4, az = p.z + v.z * .4;
      if (this.isWall(ax, p.z)) acc.x -= v.x * 6; if (this.isWall(p.x, az)) acc.z -= v.z * 6;
      v.addScaledVector(acc, dt);
      const s = v.length(), mx = sc ? 11 : 6.5, mn = 3;
      if (s > mx) v.multiplyScalar(mx / s); else if (s < mn) v.multiplyScalar(mn / (s + .001));
      p.addScaledVector(v, dt);
      if (this.isWall(p.x, p.z)) { p.addScaledVector(v, -dt); v.x *= -1; v.z *= -1; }
      p.y = Math.max(1.2, Math.min(6, p.y));
      this._q.setFromUnitVectors(this._f, this._tmp.copy(v).normalize());
      this._m.compose(p, this._q, this._s); this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    return scared;
  }
}

// ---------------------------------------------------------------- volumetric light shaft (raymarch-ish noise cone)
export function makeShaft(x, z, topY, radTop, radBot, color, uTime) {
  const h = topY;
  const geo = new THREE.CylinderGeometry(radTop, radBot, h, 40, 24, true); geo.translate(0, h / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime, uColor: { value: new THREE.Color(color) }, uInt: { value: 1 }, uH: { value: h } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; varying vec3 vN; varying float vY; varying vec3 vV;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vY = position.y; vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uInt, uH; uniform vec3 uColor; varying vec3 vW; varying vec3 vN; varying float vY; varying vec3 vV;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float edge = pow(abs(dot(normalize(vN), vV)), 1.6);
        float y = vY / uH;
        float fall = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.55, 1.0, y));
        vec3 q = vW * .55 + vec3(0.0, -uTime * .35, uTime * .12);
        float n = noise(q) * .6 + noise(q * 2.3 + 4.0) * .4;
        float dust = smoothstep(.55, .95, noise(vW * 3.0 + vec3(0, -uTime * .6, 0)));
        float a = edge * fall * (0.35 + n * .9) * uInt;
        gl_FragColor = vec4(uColor * a * .55 + uColor * dust * a * .5, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.position.set(x, 0, z); m.renderOrder = 4;
  return m;
}
