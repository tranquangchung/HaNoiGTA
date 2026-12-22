// 28_post.js — post-processing chain (realism pass):
// RenderPass -> GTAOPass (contact shadows) -> UnrealBloomPass (light, high threshold) ->
// ShaderPass (cinematic grade: cool shadows / warm highlights + vignette + film grain) ->
// OutputPass (ACES + sRGB) -> SMAAPass.
// EffectComposer renders into a HalfFloat buffer by default, so emissive colours
// multiplied above 1.0 survive to the bloom threshold. Skipped entirely on ?lowfx=1.
// The composer buffers carry a DepthTexture that GTAOPass reuses, so AO costs a
// handful of fullscreen passes instead of a second whole-scene render.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

// Grade pass. Besides the base look (vignette, split-tone, grain) it carries the
// gfx addon's per-frame effects; every extra is behind a uniform-driven branch,
// so with the defaults below it costs the same as the plain grade:
//   uLift/uGain/uSat/uContrast/uCool/uWarm  colour grade per time of day
//   uRays (+uSunPos/uSunCol/uSunVis)        screen-space god rays (High only)
//   uFlare                                  analytic lens-flare ghosts
//   uSpeed                                  radial speed blur + chromatic aberration
//   uHurt                                   red pulse vignette (low HP / damage)
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVig: { value: 0.30 },     // vignette strength
    uGrain: { value: 0.035 },  // film grain amount
    uTime: { value: 0 },       // grain animation
    uAspect: { value: 16 / 9 },
    uLift: { value: null },    // THREE.Color set in buildPost (rgb added in shadows)
    uGain: { value: null },    // rgb multiplier
    uCool: { value: null },    // split-tone shadow tint
    uWarm: { value: null },    // split-tone highlight tint
    uSat: { value: 1.0 },
    uContrast: { value: 1.0 },
    uSunPos: { value: null },  // THREE.Vector2, screen uv of the sun
    uSunCol: { value: null },
    uSunVis: { value: 0 },     // 0..1 sun in front of the camera
    uRays: { value: 0 },       // god-ray strength, 0 = skipped
    uFlare: { value: 0 },      // lens-flare strength, 0 = skipped
    uSpeed: { value: 0 },      // 0..1 speed effect, 0 = skipped
    uHurt: { value: 0 },       // 0..1 red vignette
  },
  vertexShader: `varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig; uniform float uGrain; uniform float uTime;
    uniform float uAspect; uniform vec3 uLift; uniform vec3 uGain; uniform vec3 uCool; uniform vec3 uWarm;
    uniform float uSat; uniform float uContrast;
    uniform vec2 uSunPos; uniform vec3 uSunCol; uniform float uSunVis; uniform float uRays; uniform float uFlare;
    uniform float uSpeed; uniform float uHurt;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) * 74.7) * 43758.5453); }
    float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    void main(){
      vec2 d = vUv - 0.5;
      vec4 c;
      if (uSpeed > 0.002) {
        // radial blur toward the screen centre + chromatic fringe at the edges
        float r2 = dot(d, d);
        vec2 dir = d * uSpeed * 0.042 * smoothstep(0.02, 0.25, r2);
        vec3 acc = vec3(0.0);
        for (int i = 0; i < 6; i++) {
          vec2 o = dir * (float(i) / 5.0);
          acc += vec3(texture2D(tDiffuse, vUv - o * 1.15).r, texture2D(tDiffuse, vUv - o).g,
                      texture2D(tDiffuse, vUv - o * 0.85).b);
        }
        c = vec4(acc / 6.0, 1.0);
      } else {
        c = texture2D(tDiffuse, vUv);
      }
      // god rays: march toward the sun, gather bright (sky) pixels — buildings occlude
      if (uRays > 0.001) {
        vec2 dl = (uSunPos - vUv) / 24.0;
        vec2 p = vUv + dl * hash(vUv * 731.0 + uTime);   // jitter hides banding
        float w = 1.0, sum = 0.0;
        for (int i = 0; i < 24; i++) {
          vec3 s = texture2D(tDiffuse, p).rgb;
          sum += max(luma(s) - 1.05, 0.0) * w;
          w *= 0.93; p += dl;
        }
        vec2 sd = (vUv - uSunPos) * vec2(uAspect, 1.0);
        float fall = 1.0 / (1.0 + dot(sd, sd) * 6.0);
        c.rgb += uSunCol * sum * (uRays / 24.0) * fall;
      }
      // lens flare: soft ghosts on the sun -> centre line (analytic, no fetches)
      if (uFlare > 0.001) {
        vec2 axis = 0.5 - uSunPos;
        float f = 0.0;
        vec3 fc = vec3(0.0);
        for (int i = 0; i < 4; i++) {
          float k = (i == 0) ? 0.55 : (i == 1) ? 1.25 : (i == 2) ? 1.6 : 2.1;
          float rad = (i == 0) ? 0.05 : (i == 1) ? 0.11 : (i == 2) ? 0.035 : 0.17;
          vec2 g = (vUv - (uSunPos + axis * k)) * vec2(uAspect, 1.0);
          float r = length(g) / rad;
          float disc = smoothstep(1.0, 0.65, r) * (0.35 + 0.65 * r);
          vec3 tint = (i == 1) ? vec3(0.35, 0.65, 1.0) : (i == 3) ? vec3(0.6, 1.0, 0.55) : vec3(1.0, 0.7, 0.4);
          fc += tint * disc;
        }
        vec2 sd = (vUv - uSunPos) * vec2(uAspect, 1.0);
        float halo = exp(-dot(sd, sd) * 14.0) * 0.35 + exp(-abs(sd.y) * 90.0) * exp(-abs(sd.x) * 3.0) * 0.25;
        // occlusion: the flare only shows while the sun itself is unblocked (bright)
        vec2 tp = vec2(0.006 / uAspect, 0.006);
        float vis = luma(texture2D(tDiffuse, uSunPos).rgb) + luma(texture2D(tDiffuse, uSunPos + tp).rgb)
                  + luma(texture2D(tDiffuse, uSunPos - tp).rgb);
        vis = smoothstep(1.5, 3.6, vis);
        c.rgb += (fc * 0.06 + uSunCol * halo) * uFlare * vis;
      }
      c.rgb *= 1.0 - uVig * dot(d, d) * 2.2;
      // time-of-day grade: gain, lift (shadows), saturation, contrast around mid-grey
      c.rgb = c.rgb * uGain + uLift * (1.0 - clamp(luma(c.rgb) * 2.5, 0.0, 1.0));
      float l = luma(c.rgb);
      c.rgb = max(mix(vec3(l), c.rgb, uSat), 0.0);
      c.rgb = max((c.rgb - 0.18) * uContrast + 0.18, 0.0);
      // cinematic split-tone: shadows cool, highlights warm (tints per time of day)
      l = luma(c.rgb);
      c.rgb *= mix(uCool, uWarm, smoothstep(0.04, 0.55, l));
      if (uHurt > 0.001) {
        float v = smoothstep(0.10, 0.62, length(d * vec2(uAspect * 0.8, 1.0)));
        c.rgb = mix(c.rgb, vec3(0.55, 0.02, 0.0) * (0.4 + l), clamp(v * uHurt, 0.0, 0.85));
      }
      // very light animated film grain, stronger in shadows
      float g = hash(vUv * 913.0 + fract(uTime) * 57.0) - 0.5;
      c.rgb += g * uGrain * (0.35 + 0.65 * (1.0 - clamp(l * 2.0, 0.0, 1.0)));
      gl_FragColor = c;
    }`,
};

export function buildPost(THREE, renderer, scene, camera) {
  const w = window.innerWidth, h = window.innerHeight;
  const pr = renderer.getPixelRatio();

  // The composer buffers carry a DepthTexture so GTAOPass can reuse the depth the
  // main pass already wrote instead of re-rendering the whole scene for its own
  // depth/normal pre-pass (that second scene render used to double draw calls and
  // triangles every frame). No normal texture is given, so GTAOPass reconstructs
  // normals from depth in-shader (NORMAL_VECTOR_TYPE = 0).
  // DepthTexture's ctor signature is (width, height, type, ..., format) — passing a
  // format third silently yields an invalid GL texture type and an incomplete FBO.
  // Set format/type as properties like GTAOPass's own internal target does
  // (DepthStencilFormat + 248 is the combo proven on this renderer); .x sampling
  // still reads linear depth.
  const depthTex = new THREE.DepthTexture(w * pr, h * pr);
  depthTex.format = THREE.DepthStencilFormat;
  depthTex.type = THREE.UnsignedInt248Type;
  const composer = new EffectComposer(renderer,
    new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, depthTexture: depthTex }));
  // EffectComposer derives _width/_height from the RT it is handed; with a custom
  // device-pixel RT that would double-scale every setSize() on pr > 1 displays.
  // Report CSS pixels instead, exactly like the default-RT path.
  composer._width = w;
  composer._height = h;
  composer.addPass(new RenderPass(scene, camera));

  // contact shadows: darken wall bases, under vehicles, eaves overhangs
  let gtao = null;
  try {
    gtao = new GTAOPass(scene, camera, w, h);
    // Point GTAOPass at the composer's shared depth buffer: _renderGBuffer goes
    // false and its whole-scene pre-pass is skipped. r170's setGBuffer() still
    // dereferences this.normalRenderTarget unconditionally even on this path (an
    // upstream bug), so hand it a shell over the shared depth texture first; the
    // render target the constructor built for the pre-pass is never rendered to
    // and is dropped. Side effect of the shared depth: everything the main pass
    // draws (including PROP_LAYER props, previously excluded from the pre-pass)
    // now contributes to AO — at radius 0.6 m that is a marginal, more correct
    // contact darkening.
    gtao.normalRenderTarget = { depthTexture: depthTex, dispose() {}, setSize() {} };
    gtao.setGBuffer(depthTex, undefined);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.9;
    gtao.updateGtaoMaterial({
      radius: 0.6, distanceExponent: 1.2, thickness: 1.0, scale: 1.0,
      samples: 16, distanceFallOff: 1.0, screenSpaceRadius: false,
    });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 16 });
    composer.addPass(gtao);
  } catch (e) { console.warn('[post] GTAO off:', e.message); }

  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.30, 0.5, 1.05);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  {
    const u = grade.material.uniforms;   // ShaderPass clones uniforms: fill the objects here
    u.uLift.value = new THREE.Color(0, 0, 0);
    u.uGain.value = new THREE.Color(1, 1, 1);
    u.uCool.value = new THREE.Color(0.94, 0.97, 1.06);
    u.uWarm.value = new THREE.Color(1.06, 1.00, 0.92);
    u.uSunPos.value = new THREE.Vector2(0.5, 0.5);
    u.uSunCol.value = new THREE.Color(1, 0.8, 0.6);
    u.uAspect.value = w / h;
  }
  composer.addPass(grade);

  const output = new OutputPass();
  composer.addPass(output);

  const smaa = new SMAAPass(w * pr, h * pr);
  composer.addPass(smaa);   // last pass renders to screen

  // Fullscreen quads must never write depth: the grade pass renders into
  // renderTarget1, whose depth attachment is the DepthTexture GTAOPass samples.
  // RenderPass clears and rewrites it every frame before GTAO runs, so stray
  // writes would be transient — but the GTAO/bloom materials already ship with
  // depthTest/depthWrite off while these three default to on; turning them off
  // removes the trap entirely (identical pixels: the quads always passed anyway).
  for (const m of [grade.material, output.material, smaa.materialEdges, smaa.materialWeights, smaa.materialBlend]) {
    m.depthTest = false;
    m.depthWrite = false;
  }

  const clock = new THREE.Clock();
  function setSize(w2, h2) {
    const p2 = renderer.getPixelRatio();
    composer.setSize(w2, h2);
    grade.material.uniforms.uAspect.value = w2 / Math.max(1, h2);
    if (gtao) gtao.setSize(w2 * p2, h2 * p2);
    smaa.setSize(w2 * p2, h2 * p2);
  }

  return {
    enabled: true,
    composer, bloom, grade, gtao,
    render() {
      grade.material.uniforms.uTime.value = clock.getElapsedTime();
      composer.render();
      // Pin the buffer roles for the next frame: RenderPass draws into readBuffer,
      // and that must stay renderTarget1 — the buffer owning the DepthTexture
      // GTAOPass reads. The chain swaps an even number of buffers per frame, but
      // pinning keeps the invariant when perf.js disables GTAO (odd swap count
      // would otherwise alternate the buffers and stale the depth).
      composer.readBuffer = composer.renderTarget1;
      composer.writeBuffer = composer.renderTarget2;
    },
    setSize,
  };
}