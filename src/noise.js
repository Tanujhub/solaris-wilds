// Seeded RNG and deterministic terrain height function shared across the entire game.

export const WORLD_SIZE = 600;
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

// Named landmarks used for HUD detection, minimap, and relic placement.
export const LANDMARKS = [
  { name: "Sunlit Cove", x: 0, z: 92, r: 42 },
  { name: "Ancient Lighthouse Ridge", x: 118, z: -72, r: 38 },
  { name: "Whispering Pine Plateau", x: -102, z: -48, r: 46 },
  { name: "Temple Arch", x: -18, z: -20, r: 34 },
  { name: "Summit Peak", x: -42, z: -125, r: 42 },
  { name: "Twin Oaks Meadow", x: 86, z: 46, r: 38 },
  { name: "Lagoon Overlook", x: -96, z: 74, r: 36 },
  { name: "Driftwood Pier", x: 34, z: 128, r: 30 },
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
  // Normalized distance from island center
  const dx = x / 220;
  const dz = z / 220;
  const dist = Math.hypot(dx, dz);

  // Subtle organic coastline warp
  const warp = (fbm(x * 0.008 + 12.3, z * 0.008 - 7.1, 3) - 0.5) * 0.42;
  const mask = Math.max(0, 1 - Math.pow(dist + warp, 2.05));

  // Base rolling hills
  const n1 = fbm(x * 0.0075 + 4.1, z * 0.0075 + 2.7, 5);
  const n2 = fbm(x * 0.022 - 9.4, z * 0.022 + 5.3, 3);
  let h = (n1 * 28 + (n2 - 0.5) * 6.5) * mask - (1 - mask) * 10;

  // Northern summit mountain peak
  const peakD = Math.hypot(x + 42, z + 125);
  if (peakD < 95) {
    const p = 1 - peakD / 95;
    h += Math.pow(p, 1.8) * 34;
  }

  // Eastern lighthouse ridge (flat top for lighthouse foundation)
  const lhD = Math.hypot(x - 118, z + 72);
  if (lhD < 58) {
    const p = 1 - lhD / 58;
    const ridge = Math.pow(p, 1.45) * 24;
    h = Math.max(h, ridge + 6);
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
    const target = 14.5;
    h = h * (1 - t) + target * t;
  }

  // Southern sandy lagoon cove carving
  const coveD = Math.hypot(x - 0, z - 102);
  if (coveD < 46) {
    const t = 1 - coveD / 46;
    h -= Math.pow(t, 1.5) * 4.2;
  }

  // Secondary small rocky islet to the SW
  const isleD = Math.hypot(x + 150, z - 118);
  if (isleD < 46) {
    const p = 1 - isleD / 46;
    const isleH = Math.pow(p, 1.5) * 13 - 2;
    h = Math.max(h, isleH);
  }

  return h;
}
