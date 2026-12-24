// Seeded RNG, hydraulic-erosion-inspired fBm terrain, carved river channel,
// waterfall basin, and Poisson disk placement shared across the entire game.

export const WORLD_SIZE = 600;
export const WATER_LEVEL = 0.0;

export const RIVER_PATH = [
  { x: -34, z: -98 },  // Waterfall lip below Summit Peak
  { x: -32, z: -80 },  // Waterfall basin pool
  { x: -24, z: -56 },
  { x: -10, z: -34 },
  { x: -2, z: -6 },
  { x: 4, z: 24 },
  { x: 10, z: 54 },
  { x: 8, z: 80 },     // Lagoon outflow
];

export const WATERFALL_POS = { x: -33, z: -84 };
export const CAMPFIRE_POS = { x: 16, z: 68 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

export function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm(x, z, octaves = 5) {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

// Ridged multifractal for sharper eroded mountain crests and gullies
export function ridgedFbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2.0 - 1.0);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.48;
    freq *= 2.08;
  }
  return sum / norm;
}

// Distance from point (x,z) to the carved river polyline + progress t in [0..1]
export function distToRiver(x, z) {
  let bestD = Infinity;
  let bestT = 0;
  const segCount = RIVER_PATH.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = RIVER_PATH[i];
    const b = RIVER_PATH[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    const u = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
    const px = a.x + abx * u;
    const pz = a.z + abz * u;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestD) {
      bestD = d;
      bestT = (i + u) / segCount;
    }
  }
  return { d: bestD, t: bestT };
}

// Named landmarks used for HUD detection, minimap, world atlas, and relic placement.
export const LANDMARKS = [
  { name: "Sunlit Cove", x: 0, z: 92, r: 42 },
  { name: "Ancient Lighthouse Ridge", x: 118, z: -72, r: 38 },
  { name: "Whispering Pine Plateau", x: -102, z: -48, r: 46 },
  { name: "Temple Arch", x: -18, z: -20, r: 34 },
  { name: "Summit Peak", x: -42, z: -125, r: 42 },
  { name: "Twin Oaks Meadow", x: 86, z: 46, r: 38 },
  { name: "Lagoon Overlook", x: -96, z: 74, r: 36 },
  { name: "Waterfall Basin", x: -32, z: -76, r: 32 },
];

export function getNearestLandmark(x, z) {
  let best = LANDMARKS[0];
  let bestDist = Infinity;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < bestDist) {
      bestDist = d;
      best = lm;
    }
  }
  return best.name;
}

export function getTerrainHeight(x, z) {
  const dx = x / 222;
  const dz = z / 222;
  const dist = Math.hypot(dx, dz);

  // Domain-warped organic coastline
  const warp = (fbm(x * 0.008 + 12.3, z * 0.008 - 7.1, 3) - 0.5) * 0.42;
  const mask = Math.max(0, 1 - Math.pow(dist + warp, 2.05));

  // Base rolling hills + hydraulic-erosion-inspired ridged relief
  const n1 = fbm(x * 0.0075 + 4.1, z * 0.0075 + 2.7, 5);
  const n2 = fbm(x * 0.022 - 9.4, z * 0.022 + 5.3, 3);
  const ridge = ridgedFbm(x * 0.011 - 2.1, z * 0.011 + 6.4, 4);
  let h = (n1 * 24 + ridge * 7.5 + (n2 - 0.5) * 5.8) * mask - (1 - mask) * 10.5;

  // Northern summit mountain peak with sculpted gullies
  const peakD = Math.hypot(x + 42, z + 125);
  if (peakD < 98) {
    const p = 1 - peakD / 98;
    const peakRidge = 0.72 + 0.28 * ridgedFbm(x * 0.032, z * 0.032, 3);
    h += Math.pow(p, 1.72) * 36 * peakRidge;
  }

  // Eastern lighthouse ridge (flat plateau for lighthouse masonry foundation)
  const lhD = Math.hypot(x - 118, z + 72);
  if (lhD < 58) {
    const p = 1 - lhD / 58;
    const ridgeH = Math.pow(p, 1.45) * 24;
    h = Math.max(h, ridgeH + 6);
    if (lhD < 14) {
      h = 26.5;
    }
  }

  // Western pine plateau
  const pineD = Math.hypot(x + 102, z + 48);
  if (pineD < 64) {
    const p = 1 - pineD / 64;
    h += Math.pow(p, 1.6) * 11;
  }

  // Central temple flat clearing
  const tmpD = Math.hypot(x + 18, z + 20);
  if (tmpD < 26) {
    const t = Math.min(1, Math.max(0, (26 - tmpD) / 14));
    h = h * (1 - t) + 14.5 * t;
  }

  // Carve hydraulic river gully along RIVER_PATH (starts below the waterfall lip)
  const rv = distToRiver(x, z);
  if (rv.t > 0.08 && rv.d < 16) {
    const carve = Math.pow(1 - rv.d / 16, 1.65);
    // Smoothly descend from basin elevation ~12.5 down to ocean ~ -1.8
    const targetBed = (1 - rv.t) * 12.2 - 1.8;
    if (h > targetBed) {
      h = h * (1 - carve * 0.85) + targetBed * (carve * 0.85);
    }
  }

  // Waterfall plunge pool depression
  const poolD = Math.hypot(x + 32, z + 78);
  if (poolD < 18) {
    const t = Math.pow(1 - poolD / 18, 1.6);
    h = h * (1 - t * 0.78) + 6.5 * (t * 0.78);
  }

  // Southern sandy lagoon cove carving
  const coveD = Math.hypot(x - 0, z - 102);
  if (coveD < 46) {
    const t = 1 - coveD / 46;
    h -= Math.pow(t, 1.5) * 4.4;
  }

  // Cozy Campfire clearing on the meadow terrace
  const campD = Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z);
  if (campD < 12) {
    const t = Math.min(1, Math.max(0, (12 - campD) / 6));
    const campH = 4.2;
    h = h * (1 - t * 0.7) + campH * (t * 0.7);
  }

  // Secondary small rocky islet to the SW
  const isleD = Math.hypot(x + 150, z - 118);
  if (isleD < 46) {
    const p = 1 - isleD / 46;
    const isleH = Math.pow(p, 1.5) * 13.5 - 2;
    h = Math.max(h, isleH);
  }

  return h;
}

// Compute terrain normal via central finite differences (for slope-aware footing, placement & rock shading)
export function getTerrainNormal(x, z, eps = 0.6) {
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

// River surface elevation helper
export function getRiverSurfaceHeight(t) {
  return (1 - t) * 12.2 - 0.1;
}

// Fast Poisson-like natural scatter placement (no overlapping/grid clumps)
export function poissonScatter(rand, count, maxAttempts, range, minDist, predicate) {
  const placed = [];
  const cellSize = Math.max(1, minDist);
  const grid = new Map();
  const key = (cx, cz) => `${cx},${cz}`;

  for (let i = 0; i < maxAttempts && placed.length < count; i++) {
    const x = (rand() - 0.5) * range;
    const z = (rand() - 0.5) * range;
    const y = getTerrainHeight(x, z);
    if (predicate && !predicate(x, z, y)) continue;

    const cx = Math.floor(x / cellSize);
    const cz = Math.floor(z / cellSize);
    let ok = true;
    for (let dx = -1; dx <= 1 && ok; dx++) {
      for (let dz = -1; dz <= 1 && ok; dz++) {
        const list = grid.get(key(cx + dx, cz + dz));
        if (!list) continue;
        for (const p of list) {
          if (Math.hypot(p.x - x, p.z - z) < minDist) {
            ok = false;
            break;
          }
        }
      }
    }
    if (!ok) continue;

    const pt = { x, z, y };
    placed.push(pt);
    const k = key(cx, cz);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(pt);
  }
  return placed;
}
