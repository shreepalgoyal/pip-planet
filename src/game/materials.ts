// Shared look: soft "toy" shading with rim light + wind sway, and geometry helpers.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// older Safari lacks roundRect: fall back to square corners instead of crashing
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x: number, y: number, w: number, h: number) {
    this.rect(x, y, w, h);
  };
}

export const U = {
  time: { value: 0 },
  rim: { value: new THREE.Color("#ffb59a") },
  rimStrength: { value: 0.5 },
  player: { value: new THREE.Vector3(0, 1e4, 0) },
  /** screen-space window around Pip: x, y (px), view depth, radius (px) */
  hole: { value: new THREE.Vector4(0, 0, 0, 0) },
};

interface ToyOpts {
  color?: THREE.ColorRepresentation;
  vertex?: boolean;
  rough?: number;
  metal?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  sway?: boolean;
  push?: boolean;
  rim?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flat?: boolean;
  map?: THREE.Texture;
  /** dither away when standing between the camera and Pip */
  hole?: boolean;
}

export function toy(o: ToyOpts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? 0xffffff,
    vertexColors: !!o.vertex,
    roughness: o.rough ?? 0.86,
    metalness: o.metal ?? 0,
    transparent: !!o.transparent,
    opacity: o.opacity ?? 1,
    side: o.side ?? THREE.FrontSide,
    flatShading: !!o.flat,
    map: o.map ?? null,
  });
  if (o.emissive !== undefined) {
    m.emissive.set(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity ?? 1;
  }
  const rim = o.rim ?? 1;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = U.time;
    shader.uniforms.uRim = U.rim;
    shader.uniforms.uRimStrength = U.rimStrength;
    shader.uniforms.uPlayer = U.player;
    if (o.hole) {
      shader.uniforms.uHole = U.hole;
      shader.fragmentShader =
        "uniform vec4 uHole;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          if (uHole.w > 0.0 && uHole.z - vViewPosition.z > 1.6) {
            float hk = 1.0 - smoothstep(uHole.w * 0.55, uHole.w, length(gl_FragCoord.xy - uHole.xy));
            float hn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (hk * 0.86 > hn) discard;
          }`,
        );
    }
    if (o.sway) {
      shader.vertexShader =
        "attribute float aSway;\nuniform float uTime;\nuniform vec3 uPlayer;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            mat4 wm = modelMatrix * instanceMatrix;
          #else
            mat4 wm = modelMatrix;
          #endif
          vec4 wp = wm * vec4(transformed, 1.0);
          float wind = sin(uTime * 1.7 + wp.x * 0.45 + wp.z * 0.55 + wp.y * 0.3) + 0.5 * sin(uTime * 3.1 + wp.x * 0.9 - wp.z * 0.7);
          transformed.x += wind * aSway * 0.6;
          transformed.z += wind * aSway * 0.4;
          ${
            o.push
              ? `vec3 away = wp.xyz - uPlayer;
                 float pd = length(away);
                 if (pd < 1.25 && aSway > 0.0) {
                   transformed += inverse(mat3(wm)) * (normalize(away) * (1.25 - pd) * 0.45 * min(aSway * 14.0, 1.0));
                 }`
              : ""
          }`,
        );
    }
    shader.fragmentShader =
      "uniform vec3 uRim;\nuniform float uRimStrength;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
        gl_FragColor.rgb += uRim * rimF * uRimStrength * ${rim.toFixed(3)} * (0.2 + diffuseColor.rgb * 0.8);`,
      );
  };
  m.customProgramCacheKey = () => `toy-${o.sway ? 1 : 0}-${o.push ? 1 : 0}-${o.hole ? 1 : 0}-${rim.toFixed(3)}`;
  return m;
}

export const MAT = {
  solid: toy({ vertex: true, hole: true }),
  sway: toy({ vertex: true, sway: true, hole: true }),
  grass: toy({ vertex: true, sway: true, push: true, rim: 0.35, side: THREE.DoubleSide }),
  terrain: toy({ vertex: true, rough: 0.95, rim: 0.45 }),
};

/** Materials whose glow follows the time of day. */
export const glows: { mat: THREE.MeshStandardMaterial; day: number; night: number }[] = [];
export function glow(color: THREE.ColorRepresentation, day: number, night: number) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: day, roughness: 0.6 });
  glows.push({ mat, day, night });
  return mat;
}

export function unlit(color: THREE.ColorRepresentation, boost = 1, opts: THREE.MeshBasicMaterialParameters = {}) {
  const m = new THREE.MeshBasicMaterial({ color, ...opts });
  m.color.multiplyScalar(boost);
  return m;
}

// ---------- geometry ----------
export const sphere = (r: number, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
export const cyl = (rt: number, rb: number, h: number, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
export const cone = (r: number, h: number, s = 10) => new THREE.ConeGeometry(r, h, s);
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const rbox = (w: number, h: number, d: number, r = 0.1, s = 2) => new RoundedBoxGeometry(w, h, d, s, r);
export const ico = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const torus = (r: number, t: number, rs = 8, ts = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc);

export interface PartOpts {
  p?: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
  sway?: number;
  swayFrom?: number;
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();

/** A coloured, transformed, merge-ready piece of geometry. */
export function part(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, o: PartOpts = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  const s = o.s ?? 1;
  const scale = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  m4.compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), q.setFromEuler(e.set(...(o.r ?? [0, 0, 0]))), scale);
  g.applyMatrix4(m4);
  g.deleteAttribute("uv");
  const n = g.getAttribute("position").count;
  const c = new THREE.Color(color);
  const colors = new Float32Array(n * 3);
  const sway = new Float32Array(n);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    colors.set([c.r, c.g, c.b], i * 3);
    if (o.sway) sway[i] = o.swayFrom !== undefined ? Math.max(0, pos.getY(i) - o.swayFrom) * o.sway : o.sway;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("aSway", new THREE.BufferAttribute(sway, 1));
  return g;
}

export function merge(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return g;
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material = MAT.solid, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Shortcut: one merged, shadowed, vertex-coloured mesh from parts. */
export function prop(parts: THREE.BufferGeometry[], mat: THREE.Material = MAT.solid) {
  return mesh(merge(parts), mat);
}

// ---------- textures ----------
export function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function redraw(t: THREE.CanvasTexture, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = t.image as HTMLCanvasElement;
  draw(c.getContext("2d")!, c.width, c.height);
  t.needsUpdate = true;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** A text label that always faces the camera. */
export function label(text: string, opts: { bg?: string; fg?: string; size?: number; font?: string } = {}) {
  const size = opts.size ?? 1;
  const font = opts.font ?? "800 40px 'Nunito Variable', sans-serif";
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 48;
  const t = canvasTex(w, 72, (ctx) => {
    ctx.fillStyle = opts.bg ?? "rgba(255,248,236,0.95)";
    roundRect(ctx, 4, 6, w - 8, 60, 30);
    ctx.fill();
    ctx.font = font;
    ctx.fillStyle = opts.fg ?? "#3b2f4a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, 38);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
  s.scale.set((w / 72) * 0.42 * size, 0.42 * size, 1);
  s.renderOrder = 5;
  return s;
}
