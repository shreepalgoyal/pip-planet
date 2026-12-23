// Bloom + a "toy diorama" final pass with tilt-shift and playful photo filters.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

export const FILTERS = ["Toybox", "Golden", "Dreamy", "Game Boy", "CRT", "Noir"];

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uFilter: { value: 0 },
    uTilt: { value: 1 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uTime, uTilt;
    uniform int uFilter;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    float luma(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
    vec3 blur(vec2 uv, float px){
      vec3 c = vec3(0.0);
      for (int i = 0; i < 12; i++) {
        float r = sqrt((float(i)+0.5)/12.0), a = float(i)*2.39996;
        c += texture2D(tDiffuse, uv + vec2(cos(a), sin(a)) * r * px / uRes).rgb;
      }
      return c / 12.0;
    }
    void main(){
      vec2 uv = vUv;
      vec3 c;
      float unit = uRes.y / 900.0;
      if (uFilter == 3) {
        vec2 grid = vec2(floor(216.0 * uRes.x / uRes.y), 216.0);
        vec2 cell = floor(uv * grid);
        c = texture2D(tDiffuse, (cell + 0.5) / grid).rgb;
        float d = mod(cell.x + cell.y * 2.0, 4.0) / 4.0 - 0.375;
        float l = clamp(smoothstep(0.0, 0.9, pow(luma(c), 0.72)) * 1.08 + d * 0.15, 0.0, 0.999);
        int k = int(floor(l * 4.0));
        c = k == 0 ? vec3(0.06,0.20,0.09) : k == 1 ? vec3(0.19,0.38,0.19) : k == 2 ? vec3(0.55,0.67,0.06) : vec3(0.78,0.87,0.35);
        vec2 f = fract(uv * grid);
        c *= 0.93 + 0.07 * step(0.12, f.x) * step(0.12, f.y);
        gl_FragColor = vec4(c, 1.0);
        return;
      }
      if (uFilter == 4) {
        vec2 q = uv - 0.5;
        uv = 0.5 + q * (1.0 + dot(q,q) * 0.09);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.02,0.01,0.04,1.0); return; }
        float o = 1.8 * unit / uRes.x;
        c = vec3(texture2D(tDiffuse, uv + vec2(o,0.0)).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - vec2(o,0.0)).b);
        c *= 0.86 + 0.22 * pow(abs(sin(uv.y * uRes.y / max(1.0, 3.0*unit) * 3.14159)), 0.6);
        c *= 1.08;
      } else {
        float amt = smoothstep(0.22, 0.56, abs(uv.y - 0.47)) * uTilt;
        c = amt > 0.02 ? blur(uv, amt * 5.5 * unit) : texture2D(tDiffuse, uv).rgb;
      }
      float l = luma(c);
      if (uFilter == 0) {
        c = mix(vec3(l), c, 1.1);
        c = mix(c, c*c*(3.0-2.0*c), 0.14);
      } else if (uFilter == 1) {
        c = mix(vec3(l), c, 1.05) * vec3(1.1, 1.0, 0.86) + vec3(0.035, 0.0, 0.04) * (1.0 - l);
      } else if (uFilter == 2) {
        vec3 b = blur(vUv, 16.0 * unit);
        c = 1.0 - (1.0 - c) * (1.0 - b * 0.42);
        c = mix(vec3(luma(c)), c, 0.92) * vec3(1.02, 0.97, 1.04);
      } else if (uFilter == 5) {
        c = vec3(smoothstep(0.02, 0.95, l));
        c *= vec3(1.04, 1.0, 0.94);
        c += (hash(vUv * uRes + uTime) - 0.5) * 0.08;
      }
      float v = smoothstep(0.92, 0.32, distance(vUv, vec2(0.5)));
      c *= mix(0.76, 1.0, v);
      c += (hash(vUv * uRes + fract(uTime)) - 0.5) * 0.014;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, lowPower: boolean) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: lowPower ? 2 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.5, 0.55, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const final = new ShaderPass(FinalShader);
  composer.addPass(final);
  const resize = (w: number, h: number) => {
    const pr = renderer.getPixelRatio();
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    final.uniforms.uRes.value.set(w * pr, h * pr);
  };
  resize(size.x, size.y);
  return { composer, bloom, final, resize };
}
