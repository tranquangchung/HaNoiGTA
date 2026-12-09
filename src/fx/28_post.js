// 28_post.js — post-processing chain (realism pass):
// RenderPass -> GTAOPass (contact shadows) -> UnrealBloomPass (light, high threshold) ->
// ShaderPass (cinematic grade: cool shadows / warm highlights + vignette + film grain) ->
// OutputPass (ACES + sRGB) -> SMAAPass.
// EffectComposer renders into a HalfFloat buffer by default, so emissive colours
// multiplied above 1.0 survive to the bloom threshold. Skipped entirely on ?lowfx=1.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVig: { value: 0.30 },     // vignette strength
    uGrain: { value: 0.035 },  // film grain amount
    uTime: { value: 0 },       // grain animation
  },
  vertexShader: `varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig; uniform float uGrain; uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) * 74.7) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - uVig * dot(d, d) * 2.2;
      // cinematic split-tone: shadows slightly cool, highlights warm
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 cool = vec3(0.94, 0.97, 1.06);
      vec3 warm = vec3(1.06, 1.00, 0.92);
      c.rgb *= mix(cool, warm, smoothstep(0.04, 0.55, l));
      // very light animated film grain, stronger in shadows
      float g = hash(vUv * 913.0 + fract(uTime) * 57.0) - 0.5;
      c.rgb += g * uGrain * (0.35 + 0.65 * (1.0 - clamp(l * 2.0, 0.0, 1.0)));
      gl_FragColor = c;
    }`,
};

export function buildPost(THREE, renderer, scene, camera) {
  const w = window.innerWidth, h = window.innerHeight;
  const pr = renderer.getPixelRatio();

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  // contact shadows: darken wall bases, under vehicles, eaves overhangs
  let gtao = null;
  try {
    gtao = new GTAOPass(scene, camera, w, h);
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
  composer.addPass(grade);

  composer.addPass(new OutputPass());

  const smaa = new SMAAPass(w * pr, h * pr);
  composer.addPass(smaa);   // last pass renders to screen

  const clock = new THREE.Clock();
  function setSize(w2, h2) {
    const p2 = renderer.getPixelRatio();
    composer.setSize(w2, h2);
    if (gtao) gtao.setSize(w2 * p2, h2 * p2);
    smaa.setSize(w2 * p2, h2 * p2);
  }

  return {
    enabled: true,
    composer, bloom, grade, gtao,
    render() {
      grade.material.uniforms.uTime.value = clock.getElapsedTime();
      composer.render();
    },
    setSize,
  };
}