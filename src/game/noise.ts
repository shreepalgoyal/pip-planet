// Compact seeded simplex noise + deterministic RNG used for world generation.
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const G = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];
const perm = new Uint8Array(512);
{
  const rand = mulberry32(2024);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}

export function noise3(x: number, y: number, z: number): number {
  const F = 1 / 3;
  const H = 1 / 6;
  const s = (x + y + z) * F;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const k = Math.floor(z + s);
  const t = (i + j + k) * H;
  const x0 = x - i + t;
  const y0 = y - j + t;
  const z0 = z - k + t;
  let i1 = 0, j1 = 0, k1 = 0, i2 = 0, j2 = 0, k2 = 0;
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; i2 = 1; j2 = 1; }
    else if (x0 >= z0) { i1 = 1; i2 = 1; k2 = 1; }
    else { k1 = 1; i2 = 1; k2 = 1; }
  } else {
    if (y0 < z0) { k1 = 1; j2 = 1; k2 = 1; }
    else if (x0 < z0) { j1 = 1; j2 = 1; k2 = 1; }
    else { j1 = 1; i2 = 1; j2 = 1; }
  }
  const ii = i & 255, jj = j & 255, kk = k & 255;
  const corner = (dx: number, dy: number, dz: number, oi: number, oj: number, ok: number) => {
    let a = 0.6 - dx * dx - dy * dy - dz * dz;
    if (a <= 0) return 0;
    const g = G[perm[ii + oi + perm[jj + oj + perm[kk + ok]]] % 12];
    a *= a;
    return a * a * (g[0] * dx + g[1] * dy + g[2] * dz);
  };
  return (
    32 *
    (corner(x0, y0, z0, 0, 0, 0) +
      corner(x0 - i1 + H, y0 - j1 + H, z0 - k1 + H, i1, j1, k1) +
      corner(x0 - i2 + 2 * H, y0 - j2 + 2 * H, z0 - k2 + 2 * H, i2, j2, k2) +
      corner(x0 - 1 + 3 * H, y0 - 1 + 3 * H, z0 - 1 + 3 * H, 1, 1, 1))
  );
}

export function fbm(x: number, y: number, z: number, octaves = 3): number {
  let sum = 0, amp = 0.6, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += noise3(x * f, y * f, z * f) * amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return sum;
}
