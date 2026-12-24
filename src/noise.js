// Seeded RNG, 1.6km x 1.6km eroded 4-island archipelago, carved river channel,
// waterfall basin, sandbars, village clearing, and Poisson disk placement.

export const WORLD_SIZE = 1600;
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
  let value = 0, amp = 0.5, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    norm += amp; amp *= 0.5; freq *= 2.04;
  }
  return value / norm;
}

export function ridgedFbm(x, z, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2.0 - 1.0);
    sum += n * n * amp; norm += amp; amp *= 0.48; freq *= 2.08;
  }
  return sum / norm;
}

// Carved river descending from Summit Waterfall to Sunlit Cove lagoon
export const RIVER_PATH = [
  { x: -58, z: -210 }, // Waterfall lip
  { x: -52, z: -162 }, // Plunge pool basin
  { x: -34, z: -110 },
  { x: -14, z: -56 },
  { x: -2, z: -4 },
  { x: 8, z: 54 },
  { x: 16, z: 118 },
  { x: 12, z: 176 },   // Outflow to lagoon
];

export const WATERFALL_POS = { x: -55, z: -182 };
export const CAMPFIRE_POS = { x: 26, z: 136 };
export const LIGHTHOUSE_POS = { x: 386, z: -138 };
export const TEMPLE_POS = { x: -32, z: -32 };
export const VILLAGE_POS = { x: 146, z: 122 };
export const WINDMILL_POS = { x: 96, z: -24 };
export const WATCHTOWER_POS = { x: -268, z: -164 };

export function distToRiver(x, z) {
  let bestD = Infinity, bestT = 0;
  const segCount = RIVER_PATH.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = RIVER_PATH[i], b = RIVER_PATH[i + 1];
    const abx = b.x - a.x, abz = b.z - a.z;
    const u = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz)));
    const d = Math.hypot(x - (a.x + abx * u), z - (a.z + abz * u));
    if (d < bestD) { bestD = d; bestT = (i + u) / segCount; }
  }
  return { d: bestD, t: bestT };
}

// 12 Named Landmarks across the vast 1.6km × 1.6km archipelago
export const LANDMARKS = [
  { name: "Sunlit Cove", x: 0, z: 176, r: 52, stage: 1 },
  { name: "Driftwood Camp", x: 40, z: 142, r: 38, stage: 1 },
  { name: "Harbor Village", x: 146, z: 122, r: 56, stage: 1 },
  { name: "Coral Atoll", x: -348, z: 256, r: 64, stage: 1 },
  { name: "Windmill Hill", x: 96, z: -24, r: 48, stage: 2 },
  { name: "Lagoon Overlook", x: -186, z: 118, r: 48, stage: 2 },
  { name: "Temple Arch", x: -32, z: -32, r: 44, stage: 2 },
  { name: "Whispering Pine Plateau", x: -206, z: -78, r: 58, stage: 2 },
  { name: "Watchtower Ridge", x: -268, z: -164, r: 46, stage: 3 },
  { name: "Waterfall Basin", x: -52, z: -158, r: 42, stage: 3 },
  { name: "Summit Peak", x: -72, z: -272, r: 58, stage: 3 },
  { name: "Ancient Lighthouse Isle", x: 386, z: -138, r: 52, stage: 3 },
];

export function getNearestLandmark(x, z) {
  let best = LANDMARKS[0], bestDist = Infinity;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < bestDist) { bestDist = d; best = lm; }
  }
  return best.name;
}

function getSegmentDist(x, z, ax, az, bx, bz) {
  const abx = bx - ax, abz = bz - az;
  const u = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz)));
  return Math.hypot(x - (ax + abx * u), z - (az + abz * u));
}

export function getTerrainHeight(x, z) {
  // 1. Massive central Solaris Island (~410m radius)
  const dx = x / 405;
  const dz = z / 385;
  const dist = Math.hypot(dx, dz);
  const warp = (fbm(x * 0.004 + 12.3, z * 0.004 - 7.1, 3) - 0.5) * 0.42;
  const mainMask = Math.max(0, 1 - Math.pow(Math.max(0, dist + warp), 2.15));

  const n1 = fbm(x * 0.0045 + 4.1, z * 0.0045 + 2.7, 5);
  const n2 = fbm(x * 0.015 - 9.4, z * 0.015 + 5.3, 3);
  const ridge = ridgedFbm(x * 0.007 - 2.1, z * 0.007 + 6.4, 4);
  let h = (n1 * 27 + ridge * 9.0 + (n2 - 0.5) * 6.0) * mainMask - (1 - mainMask) * 12.0;

  // 2. Northern Summit Peak
  const peakD = Math.hypot(x + 72, z + 272);
  if (peakD < 165) {
    const p = 1 - peakD / 165;
    h += Math.pow(p, 1.7) * 52 * (0.72 + 0.28 * ridgedFbm(x * 0.02, z * 0.02, 3));
  }

  // 3. NW Watchtower Ridge (flat top)
  const wtD = Math.hypot(x - WATCHTOWER_POS.x, z - WATCHTOWER_POS.z);
  if (wtD < 92) {
    const p = 1 - wtD / 92;
    h = Math.max(h, Math.pow(p, 1.45) * 28 + 3);
    if (wtD < 16) h = 24.5;
  }

  // 4. Central Temple Arch flat clearing
  const tmpD = Math.hypot(x - TEMPLE_POS.x, z - TEMPLE_POS.z);
  if (tmpD < 38) {
    const t = Math.min(1, Math.max(0, (38 - tmpD) / 18));
    h = h * (1 - t) + 15.0 * t;
  }

  // 5. Harbor Fishing Village flat coastal meadow
  const vilD = Math.hypot(x - VILLAGE_POS.x, z - VILLAGE_POS.z);
  if (vilD < 58) {
    const t = Math.min(1, Math.max(0, (58 - vilD) / 26));
    h = h * (1 - t * 0.8) + 6.2 * (t * 0.8);
  }

  // 6. Windmill Golden Hill
  const wmD = Math.hypot(x - WINDMILL_POS.x, z - WINDMILL_POS.z);
  if (wmD < 54) {
    const p = 1 - wmD / 54;
    h = Math.max(h, Math.pow(p, 1.4) * 19);
    if (wmD < 12) h = 18.0;
  }

  // 7. East Lighthouse Isle + wide golden sandbar causeway
  const lhD = Math.hypot(x - LIGHTHOUSE_POS.x, z - LIGHTHOUSE_POS.z);
  if (lhD < 135) {
    const p = 1 - lhD / 135;
    let isleH = Math.pow(p, 1.42) * 35 - 3;
    if (lhD < 20) isleH = 26.5;
    h = Math.max(h, isleH);
  }
  const barEast = getSegmentDist(x, z, 232, -32, LIGHTHOUSE_POS.x - 42, LIGHTHOUSE_POS.z + 28);
  if (barEast < 26) {
    h = Math.max(h, -1.8 + Math.pow(1 - barEast / 26, 1.35) * 4.5);
  }

  // 8. SW Coral Atoll Island + turquoise sandbar
  const atollD = Math.hypot(x + 348, z - 256);
  if (atollD < 130) {
    const p = 1 - atollD / 130;
    h = Math.max(h, Math.pow(p, 1.42) * 18 - 2.5);
  }
  const barWest = getSegmentDist(x, z, -210, 152, -298, 218);
  if (barWest < 26) {
    h = Math.max(h, -1.8 + Math.pow(1 - barWest / 26, 1.35) * 4.0);
  }

  // 9. NE Rocky Archipelago Islet
  const neD = Math.hypot(x - 295, z + 340);
  if (neD < 95) {
    h = Math.max(h, Math.pow(1 - neD / 95, 1.48) * 26 - 3);
  }

  // 10. Carved river gully along RIVER_PATH
  const rv = distToRiver(x, z);
  if (rv.t > 0.08 && rv.d < 22) {
    const carve = Math.pow(1 - rv.d / 22, 1.65);
    const targetBed = (1 - rv.t) * 14.2 - 2.0;
    if (h > targetBed) h = h * (1 - carve * 0.85) + targetBed * (carve * 0.85);
  }

  // Waterfall plunge pool depression
  const poolD = Math.hypot(x + 52, z + 158);
  if (poolD < 26) {
    const t = Math.pow(1 - poolD / 26, 1.55);
    h = h * (1 - t * 0.78) + 7.2 * (t * 0.78);
  }

  // Southern sandy lagoon cove carving
  const coveD = Math.hypot(x - 0, z - 210);
  if (coveD < 68) {
    h -= Math.pow(1 - coveD / 68, 1.5) * 4.6;
  }

  // Campfire clearing
  const campD = Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z);
  if (campD < 16) {
    const t = Math.min(1, Math.max(0, (16 - campD) / 8));
    h = h * (1 - t * 0.72) + 4.4 * (t * 0.72);
  }

  return h;
}

// Accurate walkable height including raised stone Temple Arch platform (fixes sinking glitch!)
export function getWalkHeight(x, z) {
  let y = getTerrainHeight(x, z);
  if (Math.hypot(x - TEMPLE_POS.x, z - TEMPLE_POS.z) < 13.4) {
    y = Math.max(y, getTerrainHeight(TEMPLE_POS.x, TEMPLE_POS.z) + 1.4);
  }
  return y;
}

export function getRiverSurfaceHeight(t) {
  return (1 - t) * 14.2 - 0.1;
}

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
          if (Math.hypot(p.x - x, p.z - z) < minDist) { ok = false; break; }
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
