// =====================================================================
//  Post-processing: Scene + Screen-Space Reflections -> Bloom -> Output -> Horror
// =====================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Reflection mask: material ka alpha = 1 - reflectivity (paani 0, geela farsh ~0.8)
export function makeReflective(mat, amount, useRough) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uRefl = { value: amount };
    sh.fragmentShader = 'uniform float uRefl;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>\n gl_FragColor.a = 1.0 - uRefl${useRough ? ' * clamp(1.0 - roughnessFactor * 1.15, 0.0, 1.0)' : ''};`);
  };
  mat.customProgramCacheKey = () => 'refl' + amount + (useRough ? 'r' : '');
}

const SSRShader = {
  uniforms: {
    tColor: { value: null }, tDepth: { value: null },
    uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() },
    uNear: { value: .1 }, uFar: { value: 200 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2() },
    uEnabled: { value: 1 }, uThick: { value: 1.2 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    #include <packing>
    #ifndef STEPS
    #define STEPS 28
    #endif
    uniform sampler2D tColor; uniform sampler2D tDepth;
    uniform mat4 uProj, uInvProj, uView, uInvView; uniform float uNear, uFar, uTime, uEnabled, uThick; uniform vec2 uRes;
    varying vec2 vUv;
    float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return perspectiveDepthToViewZ(d, uNear, uFar); }
    vec3 viewPos(vec2 uv){
      float d = texture2D(tDepth, uv).x;
      vec4 c = vec4(uv*2.0-1.0, d*2.0-1.0, 1.0); vec4 v = uInvProj * c; return v.xyz / v.w;
    }
    vec2 proj(vec3 p){ vec4 c = uProj * vec4(p,1.0); return c.xy / c.w * 0.5 + 0.5; }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec4 base = texture2D(tColor, vUv);
      float refl = 1.0 - base.a;
      if (uEnabled < 0.5 || refl < 0.02) { gl_FragColor = vec4(base.rgb, 1.0); return; }
      vec3 P = viewPos(vUv);
      vec3 wp = (uInvView * vec4(P,1.0)).xyz;
      // paani ki lehrein: normal thora hilta hai
      float t = uTime;
      vec2 rp = wp.xz;
      vec3 nW = normalize(vec3(
        sin(rp.x*2.3 + t*1.7)*.035 + sin(rp.y*3.1 - t*1.3 + rp.x)*.03 + sin((rp.x+rp.y)*5.0 + t*2.4)*.012,
        1.0,
        cos(rp.y*2.1 + t*1.5)*.035 + cos(rp.x*2.9 + t*1.1 - rp.y)*.03));
      vec3 N = normalize((uView * vec4(nW,0.0)).xyz);
      vec3 V = normalize(P);
      vec3 R = normalize(reflect(V, N));
      float maxDist = 26.0;
      float stepL = maxDist / float(STEPS);
      vec3 pos = P + N * 0.05;
      float jitter = hash(vUv * uRes + t);
      pos += R * stepL * jitter * 0.6;
      vec2 hitUV = vec2(-1.0); float hitK = 0.0;
      for (int i = 0; i < STEPS; i++) {
        pos += R * stepL;
        stepL *= 1.04;
        vec2 uv = proj(pos);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || pos.z > -uNear) break;
        float sz = viewZ(uv);
        float dz = sz - pos.z;
        if (dz > 0.0 && dz < uThick + stepL) {
          // binary refine
          vec3 a = pos - R * stepL, b = pos;
          for (int k = 0; k < 5; k++) {
            vec3 m = (a + b) * 0.5; vec2 mu = proj(m);
            if (viewZ(mu) - m.z > 0.0) b = m; else a = m;
          }
          hitUV = proj(b); hitK = 1.0 - float(i) / float(STEPS);
          break;
        }
      }
      vec3 col = base.rgb;
      float fres = 0.12 + 0.88 * pow(1.0 - max(dot(-V, N), 0.0), 4.0);
      if (hitUV.x >= 0.0) {
        vec2 e = smoothstep(0.0, 0.12, hitUV) * (1.0 - smoothstep(0.88, 1.0, hitUV));
        float fade = e.x * e.y * hitK * smoothstep(0.0, 0.3, -R.z + 0.6);
        vec3 rc = texture2D(tColor, hitUV).rgb;
        float k = clamp(refl * fres * fade, 0.0, 1.0);
        col = mix(col, rc, k * .85) + rc * k * .15;
        #ifdef DEBUG
        gl_FragColor = vec4(rc * 2.0 + vec3(0.,.3,0.), 1.0); return;
        #endif
      }
      #ifdef DEBUG
      gl_FragColor = vec4(refl, 0.0, 0.0, 1.0); return;
      #endif
      col += vec3(.012, .03, .05) * fres * refl;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

class SceneSSRPass extends Pass {
  constructor(scene, camera, steps) {
    super();
    this.scene = scene; this.camera = camera; this.needsSwap = true;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true });
    this.rt.depthTexture = new THREE.DepthTexture(1, 1); this.rt.depthTexture.type = THREE.UnsignedIntType;
    this.mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(SSRShader.uniforms), vertexShader: SSRShader.vertexShader, fragmentShader: SSRShader.fragmentShader, defines: { STEPS: steps } });
    this.quad = new FullScreenQuad(this.mat);
  }
  setSteps(s) { this.mat.defines.STEPS = s; this.mat.needsUpdate = true; }
  setSize(w, h) { this.rt.setSize(w, h); this.mat.uniforms.uRes.value.set(w, h); }
  render(renderer, writeBuffer) {
    renderer.setRenderTarget(this.rt); renderer.setClearColor(this.scene.fog ? this.scene.fog.color : 0, 1); renderer.clear();
    renderer.render(this.scene, this.camera);
    const u = this.mat.uniforms, c = this.camera;
    u.tColor.value = this.rt.texture; u.tDepth.value = this.rt.depthTexture;
    u.uProj.value.copy(c.projectionMatrix); u.uInvProj.value.copy(c.projectionMatrixInverse); u.uView.value.copy(c.matrixWorldInverse); u.uInvView.value.copy(c.matrixWorld);
    u.uNear.value = c.near; u.uFar.value = c.far; u.uTime.value = performance.now() / 1000;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

const HorrorShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uFear: { value: 0 }, uHurt: { value: 0 }, uFlash: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) }, uDark: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uFear, uHurt, uFlash, uDark; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv; vec2 c = uv - 0.5;
      float wob = uFear * 0.004;
      uv += vec2(sin(uv.y*40.0 + uTime*6.0), cos(uv.x*30.0 + uTime*5.0)) * wob * 0.35;
      float ca = 0.0015 + uFear * 0.006 + uHurt * 0.012;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ca).b;
      float l = dot(col, vec3(.299,.587,.114));
      col = mix(col, vec3(l) * vec3(.9,.95,1.08), .22 + uFear * .25 + uDark * .3);
      float vig = smoothstep(0.85, 0.25 - uFear * 0.1, length(c * vec2(1.0, 0.85)) * (1.0 + uDark * 0.35));
      col *= mix(0.25, 1.0, vig);
      col = mix(col, col * vec3(1.4, .3, .25), uHurt * (1.0 - vig * 0.6));
      float g = h(vUv * uRes + fract(uTime * 7.3)) - 0.5;
      col += g * (0.05 + uFear * 0.05);
      float scan = sin(vUv.y * uRes.y * 1.5) * 0.012 * uFear;
      col -= scan;
      col += uFlash;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, q) {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  const ssr = new SceneSSRPass(scene, camera, q.ssrSteps || 24);
  ssr.mat.uniforms.uEnabled.value = q.ssr ? 1 : 0;
  composer.addPass(ssr);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .85, .55, .9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const horror = new ShaderPass(HorrorShader);
  composer.addPass(horror);
  return {
    composer, ssr, bloom, horror,
    setSize(w, h, pr) {
      composer.setPixelRatio(pr); composer.setSize(w, h);
      ssr.setSize(Math.floor(w * pr), Math.floor(h * pr));
      horror.uniforms.uRes.value.set(w * pr, h * pr);
    },
    setQuality(q2) { ssr.mat.uniforms.uEnabled.value = q2.ssr ? 1 : 0; ssr.setSteps(q2.ssrSteps || 24); bloom.strength = q2.bloom; },
    render(dt) { horror.uniforms.uTime.value += dt; composer.render(dt); },
  };
}
