/**
 * Pixel-art surface textures, drawn in code (graphics upgrade, 2026-11-30).
 *
 * Every tile is 16 texels per world unit, like the sprites, uses at most five
 * colours with small steps between them, and is drawn on a torus (everything
 * wraps at the edges) so it repeats without seams. Drawing is seeded, so a tile
 * is identical on every load.
 *
 * Outdoor ground (grass, earth, planks, water) is drawn in its own colours: use
 * it with a white material. The other kinds (TINTED) are near-white detail
 * patterns: multiply them by the surface's own colour (material `color`).
 */
import * as THREE from 'three';

export type SurfaceKind = 'grass' | 'earth' | 'planks' | 'water' | 'roof' | 'stone' | 'tiles' | 'boards' | 'carpet';

/** World units covered by one tile. */
export const TILE_UNITS: Record<SurfaceKind, number> = {
  grass: 2,
  earth: 2,
  planks: 2,
  water: 4,
  roof: 2,
  stone: 2,
  tiles: 2,
  boards: 2,
  carpet: 2,
};

/** Kinds drawn as near-white detail, to be multiplied by a surface colour. */
export const TINTED: ReadonlySet<SurfaceKind> = new Set<SurfaceKind>(['roof', 'stone', 'tiles', 'boards', 'carpet']);

/** Five colours per kind: [base, darker, darkest, lighter, lightest] (planks: last is the gap). */
const PALETTE: Record<SurfaceKind, string[]> = {
  grass: ['#6aa843', '#5f9d3e', '#4f8a35', '#78b44a', '#89be52'],
  earth: ['#a85a34', '#9b5230', '#8e4b2c', '#b4673e', '#c2724a'],
  planks: ['#7a5c46', '#6b4f3c', '#56402f', '#86664f', '#957660'],
  water: ['#7d6142', '#6f5539', '#765b3d', '#9c7f58', '#c2a57a'],
  roof: ['#eaeaea', '#d2d2d2', '#bdb5ad', '#f4f4f4', '#e8d4c0'],
  stone: ['#ececec', '#dedede', '#c4c4c4', '#f4f4f4', '#d6d6d6'],
  tiles: ['#f0f0f0', '#e0e0e0', '#c8c8c8', '#f8f8f8', '#d8d8d8'],
  boards: ['#eeeeee', '#e2e2e2', '#b8b8b8', '#f6f6f6', '#d8d8d8'],
  carpet: ['#f2f2f2', '#e6e6e6', '#d8d8d8', '#fafafa', '#eeeeee'],
};

/** Small seeded PRNG (mulberry32). */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tile as palette indices, with wrap-around drawing helpers. */
function grid(size: number) {
  const cells = new Uint8Array(size * size);
  const wrap = (v: number) => ((v % size) + size) % size;
  const set = (x: number, y: number, c: number) => {
    cells[wrap(y) * size + wrap(x)] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  /** A dithered blob: every other pixel of an ellipse, for gentle colour variation. */
  const patch = (cx: number, cy: number, rx: number, ry: number, c: number) => {
    for (let j = -ry; j <= ry; j++)
      for (let i = -rx; i <= rx; i++)
        if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1 && ((cx + i + cy + j) & 1) === 0) set(cx + i, cy + j, c);
  };
  return { cells, set, rect, patch };
}

function draw(kind: SurfaceKind, size: number): Uint8Array {
  const r = rng(kind.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
  const ri = (n: number) => Math.floor(r() * n);
  const { cells, set, rect, patch } = grid(size);
  const specks = (count: number, c: number, w = 1, h = 1) => {
    for (let k = 0; k < count; k++) rect(ri(size), ri(size), w, h, c);
  };

  switch (kind) {
    case 'grass':
      for (let k = 0; k < 6; k++) patch(ri(size), ri(size), 3 + ri(5), 2 + ri(4), 1);
      for (let k = 0; k < 3; k++) {
        // A small tuft: two dark blades and a light tip.
        const x = ri(size);
        const y = ri(size);
        rect(x, y, 1, 2, 2);
        rect(x + 2, y - 1, 1, 3, 2);
        set(x + 1, y + 1, 2);
        set(x + 2, y - 2, 3);
      }
      specks(Math.round(size * size * 0.035), 3);
      specks(Math.round(size * size * 0.008), 4);
      break;
    case 'earth':
      for (let k = 0; k < 6; k++) patch(ri(size), ri(size), 3 + ri(5), 2 + ri(4), 1);
      specks(Math.round(size * size * 0.02), 2);
      for (let k = 0; k < 5; k++) {
        const x = ri(size);
        const y = ri(size);
        rect(x, y, 2, 1, 4); // a pebble catching the light
        set(x, y + 1, 2);
      }
      specks(Math.round(size * size * 0.02), 3);
      break;
    case 'planks': {
      const bw = 4; // 0.25 units; boards run along the tile's v axis
      for (let b = 0; b < size / bw; b++) {
        const shade = [0, 3, 0, 1][b % 4];
        rect(b * bw, 0, bw, size, shade);
        rect(b * bw, 0, 1, size, 2); // gap between boards
        rect(b * bw, ri(size), bw, 1, 2); // end joint
        for (let k = 0; k < 3; k++) rect(b * bw + 1 + ri(bw - 1), ri(size), 1, 2 + ri(3), shade === 1 ? 0 : 1); // grain
        if (r() < 0.5) set(b * bw + 1 + ri(bw - 1), ri(size), 4); // worn spot
      }
      break;
    }
    case 'water':
      for (let k = 0; k < 8; k++) patch(ri(size), ri(size), 4 + ri(8), 2 + ri(4), r() < 0.5 ? 1 : 2);
      for (let k = 0; k < 26; k++) rect(ri(size), ri(size), 4 + ri(6), 1, 3); // ripples
      for (let k = 0; k < 8; k++) rect(ri(size), ri(size), 2 + ri(4), 1, 4); // sheen catching the sky
      break;
    case 'roof':
      for (let x = 0; x < size; x++) if (x % 4 >= 2) rect(x, 0, 1, size, 1); // corrugation ridges along the slope
      for (let k = 0; k < 6; k++) rect(ri(size), ri(size), 1, 3 + ri(6), 4); // rust streaks
      for (let k = 0; k < 4; k++) rect(ri(size), ri(size), 1, 2 + ri(3), 2); // dark streaks
      specks(6, 3);
      break;
    case 'stone': {
      const flag = 16; // 1-unit flagstones in a running bond
      for (let k = 0; k < 4; k++) patch(ri(size), ri(size), 3 + ri(4), 2 + ri(3), 3);
      for (let row = 0; row < size / flag; row++) {
        const y = row * flag;
        rect(0, y, size, 1, 2);
        const off = row % 2 ? flag / 2 : 0;
        for (let x = off; x < size + off; x += flag) rect(x, y, 1, flag, 2);
      }
      specks(Math.round(size * size * 0.02), 4);
      specks(Math.round(size * size * 0.01), 1);
      break;
    }
    case 'tiles': {
      const t = 16; // 1-unit tiles, two shades in a checker
      for (let y = 0; y < size; y += t) for (let x = 0; x < size; x += t) rect(x, y, t, t, (x + y) / t % 2 ? 1 : 0);
      for (let k = 0; k < size; k += t) {
        rect(k, 0, 1, size, 2);
        rect(0, k, size, 1, 2);
      }
      specks(Math.round(size * size * 0.015), 3);
      specks(Math.round(size * size * 0.01), 4);
      break;
    }
    case 'boards': {
      const bw = 8; // 0.5-unit floorboards along v
      for (let b = 0; b < size / bw; b++) {
        rect(b * bw, 0, bw, size, [0, 1, 3, 0][b % 4]);
        rect(b * bw, 0, 1, size, 2);
        rect(b * bw, ri(size), bw, 1, 2);
        for (let k = 0; k < 4; k++) rect(b * bw + 1 + ri(bw - 1), ri(size), 1, 3 + ri(4), 4);
      }
      break;
    }
    case 'carpet':
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (((x >> 1) + (y >> 1)) % 2) set(x, y, 1);
      for (let k = 0; k < 3; k++) patch(ri(size), ri(size), 3 + ri(3), 2 + ri(2), 2);
      specks(Math.round(size * size * 0.01), 3);
      break;
  }
  return cells;
}

/** RGBA pixels for one tile of `kind` (deterministic). */
export function tilePixels(kind: SurfaceKind): { size: number; data: Uint8ClampedArray } {
  const size = TILE_UNITS[kind] * 16;
  const cells = draw(kind, size);
  const rgb = PALETTE[kind].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < cells.length; i++) {
    const [cr, cg, cb] = rgb[cells[i]];
    data[i * 4] = cr;
    data[i * 4 + 1] = cg;
    data[i * 4 + 2] = cb;
    data[i * 4 + 3] = 255;
  }
  return { size, data };
}

const cache = new Map<SurfaceKind, THREE.DataTexture>();

/**
 * A texture for a `width` x `depth` world-unit surface. All surfaces of a kind
 * share one image; each call returns a cheap clone with its own repeat, so call
 * it once per surface (in render or useMemo), never per frame.
 */
export function surfaceTexture(kind: SurfaceKind, width: number, depth: number): THREE.Texture {
  let base = cache.get(kind);
  if (!base) {
    const { size, data } = tilePixels(kind);
    base = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    base.colorSpace = THREE.SRGBColorSpace;
    base.wrapS = base.wrapT = THREE.RepeatWrapping;
    base.magFilter = THREE.NearestFilter;
    base.minFilter = THREE.NearestFilter;
    base.generateMipmaps = false;
    base.needsUpdate = true;
    cache.set(kind, base);
  }
  const t = base.clone();
  t.repeat.set(width / TILE_UNITS[kind], depth / TILE_UNITS[kind]);
  return t;
}

/**
 * A texture for a flat ground patch centred at (x, z), anchored to world
 * coordinates: overlapping patches of one kind show identical texels, so paths
 * join without seams and coplanar overlaps can't shimmer.
 */
export function groundTexture(kind: SurfaceKind, x: number, z: number, width: number, depth: number): THREE.Texture {
  const t = surfaceTexture(kind, width, depth);
  t.offset.set((x - width / 2) / TILE_UNITS[kind], -(z + depth / 2) / TILE_UNITS[kind]);
  return t;
}
