// Seeded RNG, 1km x 1km eroded archipelago terrain, carved river channel,
// waterfall basin, multiple islands, sandbars, and Poisson disk scatter placement.

export const WORLD_SIZE = 1000;
export const WATER_LEVEL = 0.0;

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

// Carved river polyline descending from northern mountain waterfall to southern lagoon
export const RIVER_PATH = [
  { x: -46, z: -158 }, // Waterfall lip below Summit Peak
  { x: -42, z: -124 }, // Waterfall plunge basin
  { x: -28, z: -84 },
  { x: -12, z: -42 },
  { x: -2, z: -4 },
  { x: 6, z: 38 },
  { x: 14, z: 86 },
  { x: 10, z: 132 },   // Outflow into Sunlit Cove lagoon
];

export const WATERFALL_POS = { x: -44, z: -136 };
export const CAMPFIRE_POS = { x: 22, z: 106 };
export const LIGHTHOUSE_POS = { x: 262, z: -96 };
export const TEMPLE_POS = { x: -26, z: -26 };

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

// 10 Named Landmarks across the expanded 1km x 1km archipelago (with stage tags for quest logic!)
export const LANDMARKS = [
  { name: "Sunlit Cove", x: 0, z: 142, r: 48, stage: 1 },
  { name: "Driftwood Camp", x: 34, z: 112, r: 36, stage: 1 },
  { name: "Coral Atoll", x: -236, z: 184, r: 46, stage: 1 },
  { name: "Twin Oaks Meadow", x: 118, z: 62, r: 44, stage: 2 },
  { name: "Lagoon Overlook", x: -138, z: 92, r: 42, stage: 2 },
  { name: "Temple Arch", x: -26, z: -26, r: 38, stage: 2 },
  { name: "Whispering Pine Plateau", x: -158, z: -64, r: 52, stage: 3 },
  { name: "Waterfall Basin", x: -42, z: -120, r: 38, stage: 3 },
  { name: "Summit Peak", x: -58, z: -196, r: 48, stage: 3 },
  { name: "Ancient Lighthouse Isle", x: 262, z: -96, r: 44, stage: 3 },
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

function getSegmentDist(x, z, ax, az, bx, bz) {
  const abx = bx - ax, abz = bz - az;
  const u = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(x - (ax + abx * u), z - (az + abz * u));
}

export function getTerrainHeight(x, z) {
  // 1. Main central Solaris Island (bigger radius ~310m)
  const dx = x / 295;
  const dz = z / 285;
  const dist = Math.hypot(dx, dz);
  const warp = (fbm(x * 0.0055 + 12.3, z * 0.0055 - 7.1, 3) - 0.5) * 0.42;
  const mainMask = Math.max(0, 1 - Math.pow(dist + warp, 2.1));

  const n1 = fbm(x * 0.0055 + 4.1, z * 0.0055 + 2.7, 5);
  const n2 = fbm(x * 0.017 - 9.4, z * 0.017 + 5.3, 3);
  const ridge = ridgedFbm(x * 0.0085 - 2.1, z * 0.0085 + 6.4, 4);
  let h = (n1 * 25 + ridge * 8.2 + (n2 - 0.5) * 6.0) * mainMask - (1 - mainMask) * 11.5;

  // 2. Northern Summit Peak (dramatic sculpted mountain!)
  const peakD = Math.hypot(x + 58, z + 196);
  if (peakD < 130) {
    const p = 1 - peakD / 130;
    const peakRidge = 0.72 + 0.28 * ridgedFbm(x * 0.024, z * 0.024, 3);
    h += Math.pow(p, 1.72) * 44 * peakRidge;
  }

  // 3. Western Whispering Pine Plateau
  const pineD = Math.hypot(x + 158, z + 64);
  if (pineD < 92) {
    const p = 1 - pineD / 92;
    h += Math.pow(p, 1.55) * 14;
  }

  // 4. Central Temple flat clearing
  const tmpD = Math.hypot(x - TEMPLE_POS.x, z - TEMPLE_POS.z);
  if (tmpD < 32) {
    const t = Math.min(1, Math.max(0, (32 - tmpD) / 16));
    h = h * (1 - t) + 15.0 * t;
  }

  // 5. East Lighthouse Isle (separate rocky headland connected by a sunlit sandbar!)
  const lhD = Math.hypot(x - LIGHTHOUSE_POS.x, z - LIGHTHOUSE_POS.z);
  if (lhD < 105) {
    const p = 1 - lhD / 105;
    let isleH = Math.pow(p, 1.45) * 32 - 3;
    if (lhD < 18) isleH = 26.5;
    h = Math.max(h, isleH);
  }
  // Golden sandbar causeway linking Main Island -> Lighthouse Isle
  const barEast = getSegmentDist(x, z, 155, -24, LIGHTHOUSE_POS.x - 24, LIGHTHOUSE_POS.z + 20);
  if (barEast < 24) {
    const t = Math.pow(1 - barEast / 24, 1.4);
    h = Math.max(h, -1.8 + t * 4.4);
  }

  // 6. Southwest Coral Atoll Island + shallow turquoise sandbar
  const atollD = Math.hypot(x + 236, z - 184);
  if (atollD < 92) {
    const p = 1 - atollD / 92;
    const atollH = Math.pow(p, 1.45) * 16 - 2.5;
    h = Math.max(h, atollH);
  }
  const barWest = getSegmentDist(x, z, -142, 118, -206, 162);
  if (barWest < 24) {
    const t = Math.pow(1 - barWest / 24, 1.4);
    h = Math.max(h, -1.8 + t * 3.8);
  }

  // 7. North-East Rocky Sea Stack Isle
  const neD = Math.hypot(x - 196, z + 242);
  if (neD < 68) {
    const p = 1 - neD / 68;
    h = Math.max(h, Math.pow(p, 1.5) * 22 - 3);
  }

  // 8. Carve hydraulic river gully along RIVER_PATH
  const rv = distToRiver(x, z);
  if (rv.t > 0.08 && rv.d < 19) {
    const carve = Math.pow(1 - rv.d / 19, 1.65);
    const targetBed = (1 - rv.t) * 13.5 - 2.0;
    if (h > targetBed) {
      h = h * (1 - carve * 0.85) + targetBed * (carve * 0.85);
    }
  }

  // Waterfall plunge pool depression
  const poolD = Math.hypot(x + 42, z + 122);
  if (poolD < 22) {
    const t = Math.pow(1 - poolD / 22, 1.55);
    h = h * (1 - t * 0.78) + 7.2 * (t * 0.78);
  }

  // Southern sandy lagoon cove carving
  const coveD = Math.hypot(x - 0, z - 162);
  if (coveD < 56) {
    const t = 1 - coveD / 56;
    h -= Math.pow(t, 1.5) * 4.5;
  }

  // Campfire terrace
  const campD = Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z);
  if (campD < 15) {
    const t = Math.min(1, Math.max(0, (15 - campD) / 8));
    h = h * (1 - t * 0.72) + 4.4 * (t * 0.72);
  }

  return h;
}

export function getRiverSurfaceHeight(t) {
  return (1 - t) * 13.5 - 0.1;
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
