import * as THREE from "three";
import {
  LANDMARKS,
  WATERFALL_POS,
  CAMPFIRE_POS,
  LIGHTHOUSE_POS,
  TEMPLE_POS,
  VILLAGE_POS,
  WINDMILL_POS,
  WATCHTOWER_POS,
  getTerrainHeight,
  mulberry32,
  poissonScatter,
} from "./noise.js";
import {
  createBarkPBR,
  createStonePBR,
  createWoodPBR,
  createRockPBR,
  createSoftParticleTexture,
} from "./textures.js";

// Build a lush, glitch-free 7-blade curved grass clump in a single merged BufferGeometry
function createGrassClumpGeo() {
  const blades = 7;
  const segsY = 3;
  const positions = [];
  const colors = [];
  const indices = [];

  const rootCol = new THREE.Color(0x284d1b);
  const midCol = new THREE.Color(0x4d822c);
  const tipCol = new THREE.Color(0x8ec449);
  const tmp = new THREE.Color();

  let vertOffset = 0;
  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + (b % 2) * 0.25;
    const ox = Math.cos(angle) * (0.12 + (b % 3) * 0.14);
    const oz = Math.sin(angle) * (0.12 + (b % 3) * 0.14);
    const h = 0.78 + (b % 3) * 0.28;
    const w = 0.085 + (b % 2) * 0.025;
    const lean = 0.22 + (b % 3) * 0.1;

    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const sideX = -dirZ;
    const sideZ = dirX;

    for (let s = 0; s <= segsY; s++) {
      const t = s / segsY;
      const bw = w * (1 - t * 0.92);
      const bend = t * t * lean;
      const cx = ox + dirX * bend;
      const cz = oz + dirZ * bend;
      const cy = t * h;

      // Left & right vertex of blade segment
      positions.push(cx - sideX * bw, cy, cz - sideZ * bw);
      positions.push(cx + sideX * bw, cy, cz + sideZ * bw);

      if (t < 0.5) tmp.lerpColors(rootCol, midCol, t * 2);
      else tmp.lerpColors(midCol, tipCol, (t - 0.5) * 2);
      colors.push(tmp.r, tmp.g, tmp.b, tmp.r, tmp.g, tmp.b);

      if (s < segsY) {
        const i0 = vertOffset + s * 2;
        indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
      }
    }
    vertOffset += (segsY + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Organic sculpted pine bough tier (solid zero-glitch 3D geometry with vertex AO shading!)
function createPineTierGeo(radius, height, seed = 1) {
  const geo = new THREE.ConeGeometry(radius, height, 10, 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const darkCol = new THREE.Color(0x163820);
  const lightCol = new THREE.Color(0x3a7040);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (y + height * 0.5) / height;
    const angle = Math.atan2(z, x);
    // Scalloped natural branch lobes along outer rim
    if (t < 0.7) {
      const lobe = 1.0 + 0.14 * Math.sin(angle * 5.0 + seed);
      pos.setX(i, x * lobe);
      pos.setZ(i, z * lobe);
      pos.setY(i, y - (1 - t) * 0.18 * Math.abs(Math.sin(angle * 5.0 + seed)));
    }
    c.lerpColors(darkCol, lightCol, Math.min(1, Math.max(0, t * 0.85 + 0.15)));
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

// Organic sculpted broadleaf canopy cluster (zero z-fighting, zero alpha flicker!)
function createOakCrownGeo(radius, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const underCol = new THREE.Color(0x284d20);
  const sunCol = new THREE.Color(0x69a342);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 1.0 + 0.18 * Math.sin(x * 1.4 + seed) * Math.cos(z * 1.3 - seed) * Math.cos(y * 1.2);
    pos.setXYZ(i, x * n * 1.08, y * n * 0.82, z * n * 1.04);
    const shade = Math.min(1, Math.max(0, (y / radius) * 0.55 + 0.52));
    c.lerpColors(underCol, sunCol, shade);
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

// Clean, glitch-free GPU vertex wind sway (for grass tufts only where y=0 is rooted!)
function applyGrassWindShader(mat, uTime, uWind) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uTime;
    shader.uniforms.uWindStrength = uWind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float tipMask = clamp(position.y, 0.0, 1.3);
         float bend = tipMask * tipMask;
         vec4 worldRef = vec4(0.0, 0.0, 0.0, 1.0);
         #ifdef USE_INSTANCING
           worldRef = instanceMatrix * worldRef;
         #endif
         float gust = sin(uWindTime * 2.1 + worldRef.x * 0.09 + worldRef.z * 0.07)
                    + 0.45 * cos(uWindTime * 3.4 + worldRef.z * 0.19);
         transformed.x += gust * 0.18 * bend * uWindStrength;
         transformed.z += gust * 0.11 * bend * uWindStrength;
        `
      );
  };
}

// Subtle solid-canopy gentle sway (tiny displacement, zero clipping/glitch!)
function applyGentleTreeSway(mat, uTime, uWind, amp = 0.12) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uTime;
    shader.uniforms.uWindStrength = uWind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float topMask = smoothstep(-0.5, 2.5, position.y);
         transformed.x += sin(uWindTime * 1.15 + position.y * 0.4) * ${amp.toFixed(3)} * topMask * uWindStrength;
         transformed.z += cos(uWindTime * 0.95 + position.x * 0.35) * ${(amp * 0.7).toFixed(3)} * topMask * uWindStrength;
        `
      );
  };
}

function createFireMesh(uTime, scale = 1.0) {
  const group = new THREE.Group();
  const flameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uTime * 8.0 + p.y * 4.0) * 0.09 * uv.y;
        p.z += cos(uTime * 6.5 + p.y * 3.0) * 0.07 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 uv = vUv;
        float n = noise(vec2(uv.x * 5.0, uv.y * 4.5 - uTime * 3.8));
        float dx = abs(uv.x - 0.5) * 2.0;
        float shape = (1.0 - smoothstep(0.0, 1.0 - uv.y * 0.72, dx + (n - 0.5) * 0.35)) * (1.0 - pow(uv.y, 1.6));
        vec3 col = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.78, 0.14), clamp(shape * 1.45, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.98, 0.78), smoothstep(0.68, 0.95, shape));
        gl_FragColor = vec4(col, smoothstep(0.18, 0.55, shape));
      }
    `,
  });
  const quadGeo = new THREE.PlaneGeometry(1.1 * scale, 1.85 * scale, 1, 5);
  quadGeo.translate(0, 0.85 * scale, 0);
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(quadGeo, flameMat);
    m.rotation.y = (i / 3) * Math.PI;
    group.add(m);
  }
  return group;
}

export function populateWorld(scene) {
  const rand = mulberry32(20261224);
  const dummy = new THREE.Object3D();
  const colliders = [];

  const uTime = { value: 0 };
  const uWind = { value: 1.0 };

  const barkPBR = createBarkPBR();
  const stonePBR = createStonePBR();
  const woodPBR = createWoodPBR();
  const rockPBR = createRockPBR();
  const softSpriteTex = createSoftParticleTexture();

  const clearLandmarkZones = (x, z) => {
    if (Math.hypot(x - LIGHTHOUSE_POS.x, z - LIGHTHOUSE_POS.z) < 28) return false;
    if (Math.hypot(x - TEMPLE_POS.x, z - TEMPLE_POS.z) < 26) return false;
    if (Math.hypot(x - VILLAGE_POS.x, z - VILLAGE_POS.z) < 38) return false;
    if (Math.hypot(x - WINDMILL_POS.x, z - WINDMILL_POS.z) < 24) return false;
    if (Math.hypot(x - WATCHTOWER_POS.x, z - WATCHTOWER_POS.z) < 22) return false;
    if (Math.hypot(x - 0, z - 176) < 24) return false;
    if (Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) < 14) return false;
    if (Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z) < 20) return false;
    return true;
  };

  // Shared PBR bark material
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    normalMap: barkPBR.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.94,
  });

  // --- 1. PINE TREES (Zero-Glitch Sculpted 3D Scalloped Tiers + Bark Trunks) ---
  const pineSpots = poissonScatter(rand, 360, 5600, 960, 16.5, (x, z, y) =>
    y > 7.5 && y < 32.0 && clearLandmarkZones(x, z)
  );
  const pineTrunkGeo = new THREE.CylinderGeometry(0.24, 0.46, 5.2, 7);
  const tier1Geo = createPineTierGeo(3.2, 4.0, 1.1);
  const tier2Geo = createPineTierGeo(2.55, 3.6, 2.7);
  const tier3Geo = createPineTierGeo(1.85, 3.1, 4.3);
  const tier4Geo = createPineTierGeo(1.15, 2.4, 5.9);

  const pineMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
  });
  applyGentleTreeSway(pineMat, uTime, uWind, 0.1);

  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, pineSpots.length);
  const pineT1 = new THREE.InstancedMesh(tier1Geo, pineMat, pineSpots.length);
  const pineT2 = new THREE.InstancedMesh(tier2Geo, pineMat, pineSpots.length);
  const pineT3 = new THREE.InstancedMesh(tier3Geo, pineMat, pineSpots.length);
  const pineT4 = new THREE.InstancedMesh(tier4Geo, pineMat, pineSpots.length);
  [pineTrunks, pineT1, pineT2, pineT3, pineT4].forEach((m) => {
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = false; // zero shadow-acne flicker on mobile GPUs
  });

  pineSpots.forEach((p, i) => {
    const s = 0.88 + rand() * 0.72;
    const rot = rand() * Math.PI * 2;
    dummy.position.set(p.x, p.y + 2.0 * s - 0.45, p.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 4.3 * s, p.z);
    dummy.rotation.set(0, rot + 0.2, 0);
    dummy.updateMatrix();
    pineT1.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 6.4 * s, p.z);
    dummy.rotation.set(0, rot + 1.1, 0);
    dummy.updateMatrix();
    pineT2.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 8.3 * s, p.z);
    dummy.rotation.set(0, rot + 2.0, 0);
    dummy.updateMatrix();
    pineT3.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 9.9 * s, p.z);
    dummy.rotation.set(0, rot + 2.8, 0);
    dummy.updateMatrix();
    pineT4.setMatrixAt(i, dummy.matrix);
  });
  scene.add(pineTrunks, pineT1, pineT2, pineT3, pineT4);

  // --- 2. FRACTAL BRANCHING OAK TREES (Trunk + 3 Limbs + Lush 3D Sculpted Canopies!) ---
  const oakSpots = poissonScatter(rand, 165, 4200, 940, 19.5, (x, z, y) =>
    y > 2.8 && y < 19.5 && clearLandmarkZones(x, z)
  );
  const oakTrunkGeo = new THREE.CylinderGeometry(0.32, 0.58, 4.4, 8);
  const limbGeo = new THREE.CylinderGeometry(0.11, 0.25, 3.4, 6);
  limbGeo.translate(0, 1.55, 0);

  const oakCrownMainGeo = createOakCrownGeo(2.85, 1.4);
  const oakCrownSideGeo = createOakCrownGeo(2.05, 3.9);
  const oakLeafMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.0,
  });
  applyGentleTreeSway(oakLeafMat, uTime, uWind, 0.14);

  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakSpots.length);
  const oakLimbs = new THREE.InstancedMesh(limbGeo, trunkMat, oakSpots.length * 3);
  const oakCrownMain = new THREE.InstancedMesh(oakCrownMainGeo, oakLeafMat, oakSpots.length);
  const oakCrownSides = new THREE.InstancedMesh(oakCrownSideGeo, oakLeafMat, oakSpots.length * 3);
  [oakTrunks, oakLimbs, oakCrownMain, oakCrownSides].forEach((m) => {
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = false; // zero shadow-acne flicker on mobile GPUs
  });

  let limbIdx = 0;
  oakSpots.forEach((p, i) => {
    const s = 0.88 + rand() * 0.65;
    const rot = rand() * Math.PI * 2;
    dummy.position.set(p.x, p.y + 1.65 * s - 0.35, p.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 6.4 * s, p.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s * 1.15, s * 1.0, s * 1.15);
    dummy.updateMatrix();
    oakCrownMain.setMatrixAt(i, dummy.matrix);

    for (let b = 0; b < 3; b++) {
      const a = rot + (b / 3) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const tilt = 0.58 + rand() * 0.24;
      dummy.position.set(p.x, p.y + 3.4 * s, p.z);
      dummy.rotation.set(Math.cos(a) * tilt, a, Math.sin(a) * tilt);
      dummy.scale.set(s, s * 0.95, s);
      dummy.updateMatrix();
      oakLimbs.setMatrixAt(limbIdx, dummy.matrix);

      const lx = p.x + Math.sin(a) * 2.1 * s;
      const lz = p.z + Math.cos(a) * 2.1 * s;
      dummy.position.set(lx, p.y + (5.2 + b * 0.25) * s, lz);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(s * (0.95 + rand() * 0.2), s * 0.9, s * (0.95 + rand() * 0.2));
      dummy.updateMatrix();
      oakCrownSides.setMatrixAt(limbIdx, dummy.matrix);
      limbIdx++;
    }
  });
  oakLimbs.count = limbIdx;
  oakCrownSides.count = limbIdx;
  scene.add(oakTrunks, oakLimbs, oakCrownMain, oakCrownSides);

  // --- 3. REAL LUSH INSTANCED GRASS CLUMPS (2,800 clumps × 7 curved blades = 19,600 real blades in 1 draw call!) ---
  const grassGeo = createGrassClumpGeo();
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  applyGrassWindShader(grassMat, uTime, uWind);

  const grassCount = 3600; // Stage 5: 3,600 clumps x 7 blades = 25,200 lush blades in 1 draw call!
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassMesh.frustumCulled = false;

  let gIdx = 0;
  const addGrassCluster = (cx, cz, radius, target) => {
    for (let i = 0; i < target * 4 && gIdx < grassCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      const y = getTerrainHeight(x, z);
      if (y < 2.2 || y > 22.0) continue;
      const s = 0.82 + rand() * 0.95;
      dummy.position.set(x, y - 0.06, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.1);
      dummy.scale.set(s * 1.15, s, s * 1.15);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(gIdx++, dummy.matrix);
    }
  };

  // Dense lush patches near spawn, camp, village, windmill, temple & wide island coverage
  addGrassCluster(0, 160, 62, 460);
  addGrassCluster(CAMPFIRE_POS.x, CAMPFIRE_POS.z, 48, 300);
  addGrassCluster(VILLAGE_POS.x, VILLAGE_POS.z, 68, 360);
  addGrassCluster(WINDMILL_POS.x, WINDMILL_POS.z, 56, 320);
  addGrassCluster(TEMPLE_POS.x, TEMPLE_POS.z, 62, 340);
  addGrassCluster(-186, 118, 60, 260);
  addGrassCluster(0, 0, 440, grassCount - gIdx);
  grassMesh.count = gIdx;
  scene.add(grassMesh);

  // --- 4. WILDFLOWERS (Colorful meadow blooms) ---
  const flowerCount = 460;
  const flowerGeo = new THREE.IcosahedronGeometry(0.28, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52 });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  flowerMesh.frustumCulled = false;
  const palette = [0xffd166, 0xff6b81, 0xfff5db, 0xbfa3ff, 0x70e1f5, 0xff9ec2];
  let flIdx = 0;
  // Stage 13 & 33: flowers grow in natural colorful patches (not random uniform scatter!)
  for (let p = 0; p < 28 && flIdx < flowerCount; p++) {
    const px = (rand() - 0.5) * 440;
    const pz = (rand() - 0.5) * 440;
    const py = getTerrainHeight(px, pz);
    if (py < 2.8 || py > 21.0) continue;
    const patchColor = new THREE.Color(palette[p % palette.length]);
    for (let k = 0; k < 16 && flIdx < flowerCount; k++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 7.5;
      const x = px + Math.cos(a) * r;
      const z = pz + Math.sin(a) * r;
      const y = getTerrainHeight(x, z);
      if (y < 2.6) continue;
      const s = 0.72 + rand() * 0.65;
      dummy.position.set(x, y + 0.34 * s, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(flIdx, dummy.matrix);
      flowerMesh.setColorAt(flIdx, patchColor);
      flIdx++;
    }
  }
  flowerMesh.count = flIdx;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  scene.add(flowerMesh);

  // --- 4B. SHORELINE REEDS / CATTAILS & FOREST MUSHROOM CLUSTERS (Stage 13!) ---
  const reedCount = 120;
  const reedGeo = new THREE.CylinderGeometry(0.05, 0.08, 2.3, 5);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x5c7c32, roughness: 0.9 });
  const reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
  let rdIdx = 0;
  for (let i = 0; i < 1600 && rdIdx < reedCount; i++) {
    const x = (rand() - 0.5) * 520;
    const z = (rand() - 0.5) * 520;
    const y = getTerrainHeight(x, z);
    if (y < -0.25 || y > 1.35) continue;
    dummy.position.set(x, y + 0.95, z);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI, (rand() - 0.5) * 0.2);
    dummy.scale.setScalar(0.8 + rand() * 0.65);
    dummy.updateMatrix();
    reedMesh.setMatrixAt(rdIdx++, dummy.matrix);
  }
  reedMesh.count = rdIdx;
  scene.add(reedMesh);

  // Spotted red/cream forest mushrooms tucked near meadows & trees
  const mushGroup = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xc93b3b, roughness: 0.6 });
  for (let i = 0; i < 26; i++) {
    const mx = (rand() - 0.5) * 260;
    const mz = (rand() - 0.5) * 260;
    const my = getTerrainHeight(mx, mz);
    if (my < 4.5 || my > 21) continue;
    const m = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.45, 6), stemMat);
    stem.position.y = 0.22;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
    cap.position.y = 0.42;
    m.add(stem, cap);
    m.position.set(mx, my, mz);
    m.scale.setScalar(0.85 + rand() * 0.6);
    mushGroup.add(m);
  }
  scene.add(mushGroup);

  // --- 4C. STAGE 14 LIVING WILDLIFE: FLUTTERING BUTTERFLIES & SCHOOLING LAGOON FISH ---
  const butterflies = [];
  const bfCols = [0xff8fab, 0xffd166, 0x70e1f5, 0xc7a2ff];
  const bfWingGeo = new THREE.PlaneGeometry(0.28, 0.18);
  for (let i = 0; i < 24; i++) {
    const bg = new THREE.Group();
    const bMat = new THREE.MeshBasicMaterial({ color: bfCols[i % bfCols.length], side: THREE.DoubleSide });
    const wL = new THREE.Mesh(bfWingGeo, bMat); wL.position.x = -0.14;
    const wR = new THREE.Mesh(bfWingGeo, bMat); wR.position.x = 0.14;
    bg.add(wL, wR);
    const bx = (rand() - 0.5) * 140;
    const bz = 110 + (rand() - 0.5) * 120;
    const by = Math.max(2.6, getTerrainHeight(bx, bz)) + 1.4;
    bg.position.set(bx, by, bz);
    bg.userData = { cx: bx, cy: by, cz: bz, r: 3 + rand() * 6, sp: 0.7 + rand() * 0.8, off: rand() * 6.28, wL, wR };
    scene.add(bg);
    butterflies.push(bg);
  }

  // Schooling golden Koi fish swimming under shallow turquoise lagoon water!
  const fish = [];
  const fishGeo = new THREE.ConeGeometry(0.22, 0.78, 6);
  fishGeo.rotateX(Math.PI / 2);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xff8c42, emissive: 0x5c2200, emissiveIntensity: 0.3, roughness: 0.3 });
  for (let i = 0; i < 14; i++) {
    const fm = new THREE.Mesh(fishGeo, fishMat);
    fm.userData = { cx: 40, cz: 292, r: 8 + rand() * 14, sp: 0.4 + rand() * 0.45, off: rand() * 6.28, y: -0.45 - rand() * 0.4 };
    scene.add(fm);
    fish.push(fm);
  }

  // --- 5. SCULPTED COASTAL & ALPINE BOULDERS (PBR Normal Map + Poisson Scatter) ---
  const rockSpots = poissonScatter(rand, 220, 3200, 720, 9.0, (x, z, y) => {
    if (y < -0.6 || y > 40) return false;
    if (y > 6 && y < 20 && rand() < 0.6) return false;
    return true;
  });
  const rockGeo = new THREE.DodecahedronGeometry(1.7, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockPBR.map,
    normalMap: rockPBR.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.92,
  });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rockMesh.frustumCulled = false;
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  rockSpots.forEach((p, i) => {
    const sx = 0.7 + rand() * 2.2;
    const sy = 0.45 + rand() * 1.25;
    const sz = 0.7 + rand() * 2.2;
    dummy.position.set(p.x, p.y + sy * 0.32, p.z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(rockMesh);

  // --- 6. HEALING SUNBERRY BUSHES (Game logic: restores Stamina & Breath!) ---
  const berries = [];
  const bushGeo = new THREE.IcosahedronGeometry(0.95, 1);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.88 });
  const berryGeo = new THREE.SphereGeometry(0.22, 8, 8);
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xff4d6d,
    emissive: 0x800f2f,
    emissiveIntensity: 0.8,
    roughness: 0.3,
  });
  const berrySpots = poissonScatter(rand, 18, 1200, 480, 26, (x, z, y) => y > 2.6 && y < 22);
  berrySpots.forEach((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, p.y + 0.35, p.z);
    const bush = new THREE.Mesh(bushGeo, bushMat);
    bush.castShadow = true;
    g.add(bush);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const b = new THREE.Mesh(berryGeo, berryMat);
      b.position.set(Math.cos(a) * 0.72, 0.32, Math.sin(a) * 0.72);
      g.add(b);
    }
    g.userData = { picked: false, respawn: 0 };
    scene.add(g);
    berries.push(g);
  });

  // --- 7. LANDMARK: ANCIENT LIGHTHOUSE (East Lighthouse Isle) ---
  const lh = new THREE.Group();
  const lhX = LIGHTHOUSE_POS.x, lhZ = LIGHTHOUSE_POS.z;
  const lhY = getTerrainHeight(lhX, lhZ);
  lh.position.set(lhX, lhY, lhZ);
  colliders.push({ x: lhX, z: lhZ, r: 6.4 });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map,
    normalMap: stonePBR.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    color: 0xe6e0d5,
    roughness: 0.85,
  });
  const redMat = new THREE.MeshPhysicalMaterial({ color: 0xb83c2e, roughness: 0.56, clearcoat: 0.35, clearcoatRoughness: 0.25 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x222930, roughness: 0.38, metalness: 0.78 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 6.4, 4.2, 14), stoneMat);
  base.position.y = 2.1; base.castShadow = true; base.receiveShadow = true;
  const tower1 = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 5.1, 11, 14), stoneMat);
  tower1.position.y = 9.5; tower1.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 9, 14), redMat);
  stripe.position.y = 19.5; stripe.castShadow = true;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.3, 1.4, 14), darkMetal);
  gallery.position.y = 24.6;
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0, emissive: 0xffc857, emissiveIntensity: 1.5, roughness: 0.2,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.4, 12), lanternMat);
  lantern.position.y = 26.8;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 3.4, 14), redMat);
  cap.position.y = 30.2;

  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.5, 6), darkMetal);
  flagPole.position.y = 34.0;
  const flagGeo = new THREE.PlaneGeometry(4.2, 1.5, 10, 2);
  flagGeo.translate(2.1, 0, 0);
  const flagMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(uTime * 5.2 - uv.x * 4.5) * 0.36 * uv.x;
        p.y += cos(uTime * 3.8 - uv.x * 3.0) * 0.08 * uv.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        gl_FragColor = vec4(mix(vec3(0.95, 0.72, 0.22), vec3(0.75, 0.2, 0.16), smoothstep(0.3, 0.85, vUv.x)), 1.0);
      }
    `,
  });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0, 35.8, 0);

  const beamPivot = new THREE.Group();
  beamPivot.position.y = 26.8;
  const beamGeo = new THREE.ConeGeometry(11, 78, 16, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(39, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe082, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  const beam2 = new THREE.Mesh(beamGeo, beamMat); beam2.rotation.y = Math.PI;
  beamPivot.add(beam1, beam2);
  lh.add(base, tower1, stripe, gallery, lantern, cap, flagPole, flag, beamPivot);
  scene.add(lh);

  // --- 8. LANDMARK: ANCIENT TEMPLE ARCH (Ignites energy ring during Quest Stage 2!) ---
  const temple = new THREE.Group();
  const tx = TEMPLE_POS.x, tz = TEMPLE_POS.z, ty = getTerrainHeight(tx, tz);
  temple.position.set(tx, ty, tz);
  const ruinMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map, normalMap: stonePBR.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), color: 0xc2bbaa, roughness: 0.9,
  });
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 14.0, 1.4, 8), ruinMat);
  platform.position.y = 0.7; platform.receiveShadow = true;
  temple.add(platform);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 8.8, pz = Math.sin(a) * 8.8;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 8.8, 8), ruinMat);
    pillar.position.set(px, 5.4, pz); pillar.castShadow = true;
    temple.add(pillar);
    colliders.push({ x: tx + px, z: tz + pz, r: 1.05 });

    if (i % 2 === 0) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.5, 0.9, 8), darkMetal);
      bowl.position.set(Math.cos(a) * 5.9, 1.7, Math.sin(a) * 5.9);
      const brazierFire = createFireMesh(uTime, 0.7);
      brazierFire.position.set(Math.cos(a) * 5.9, 2.0, Math.sin(a) * 5.9);
      temple.add(bowl, brazierFire);
    }
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.72, 6, 28), ruinMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 10.0; ring.castShadow = true;
  const templeGlowRingMat = new THREE.MeshBasicMaterial({
    color: 0x4fd1c5, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const templeGlowRing = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.35, 8, 32), templeGlowRingMat);
  templeGlowRing.rotation.x = Math.PI / 2; templeGlowRing.position.y = 10.0;
  temple.add(ring, templeGlowRing);
  scene.add(temple);

  // --- 9. COZY CAMPFIRE ---
  const campGroup = new THREE.Group();
  const campY = getTerrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z);
  campGroup.position.set(CAMPFIRE_POS.x, campY, CAMPFIRE_POS.z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), rockMat);
    st.position.set(Math.cos(a) * 1.15, 0.18, Math.sin(a) * 1.15);
    campGroup.add(st);
  }
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodPBR.map, normalMap: woodPBR.normalMap, normalScale: new THREE.Vector2(1.0, 1.0), roughness: 0.9,
  });
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.9, 6), woodMat);
    log.rotation.z = Math.PI / 2.2;
    log.rotation.y = (i / 3) * Math.PI;
    log.position.y = 0.22;
    campGroup.add(log);
  }
  campGroup.add(createFireMesh(uTime, 1.1));
  const fireLight = new THREE.PointLight(0xff8c38, 6.2, 28, 1.5);
  fireLight.position.y = 1.6;
  campGroup.add(fireLight);

  const emberCount = 38;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeeds = [];
  for (let i = 0; i < emberCount; i++) {
    emberSeeds.push({ speed: 1.4 + rand() * 1.8, off: rand() * 4.0, r: 0.2 + rand() * 0.65, a: rand() * Math.PI * 2 });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  campGroup.add(new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({ color: 0xffb347, size: 0.3, map: softSpriteTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  ));
  // Stage 16: Soft rising campfire smoke wisps (normal blending!)
  const smokeCount = 26;
  const smokePos = new Float32Array(smokeCount * 3);
  const smokeSeeds = [];
  for (let i = 0; i < smokeCount; i++) {
    smokeSeeds.push({ sp: 0.9 + rand() * 0.8, off: rand() * 6.0, drift: (rand() - 0.5) * 1.4 });
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
  campGroup.add(new THREE.Points(
    smokeGeo,
    new THREE.PointsMaterial({ color: 0xd8dce2, size: 3.4, map: softSpriteTex, transparent: true, opacity: 0.24, depthWrite: false })
  ));
  scene.add(campGroup);

  // --- 10. ANIMATED WATERFALL & MIST PLUME ---
  const wfCurtainGeo = new THREE.PlaneGeometry(13, 22, 12, 20);
  const wfMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += (1.0 - uv.y) * (1.0 - uv.y) * 3.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float flow = vUv.y + uTime * 1.65;
        float s1 = sin(vUv.x * 26.0 + sin(flow * 4.0)) * 0.5 + 0.5;
        float s2 = cos(flow * 16.0 + vUv.x * 12.0) * 0.5 + 0.5;
        float foam = smoothstep(0.32, 0.92, s1 * s2);
        float bottom = smoothstep(0.0, 0.28, vUv.y);
        float edge = smoothstep(0.0, 0.14, min(vUv.x, 1.0 - vUv.x));
        vec3 col = mix(vec3(0.45, 0.85, 0.95), vec3(0.95, 0.99, 1.0), foam * 0.85 + (1.0 - bottom) * 0.55);
        gl_FragColor = vec4(col, (0.58 + foam * 0.34) * edge);
      }
    `,
  });
  const wfCurtain = new THREE.Mesh(wfCurtainGeo, wfMat);
  wfCurtain.position.set(WATERFALL_POS.x, 16.5, WATERFALL_POS.z - 6.0);
  scene.add(wfCurtain);

  const mistCount = 68;
  const mistPos = new Float32Array(mistCount * 3);
  const mistSeeds = [];
  for (let i = 0; i < mistCount; i++) {
    mistSeeds.push({ x: (rand() - 0.5) * 16, z: (rand() - 0.5) * 7, sp: 1.8 + rand() * 2.4, off: rand() * 5 });
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute("position", new THREE.BufferAttribute(mistPos, 3));
  scene.add(new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({ color: 0xe6f6ff, size: 7.5, map: softSpriteTex, transparent: true, opacity: 0.42, depthWrite: false })
  ));

  // --- 11B. HARBOR FISHING VILLAGE (6 Cottages + Stone Well + Glowing Windows + Fences + Hay + Fairy String Lights!) ---
  const villageGroup = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: stonePBR.map, normalMap: stonePBR.normalMap, color: 0xefe6d5, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9b3b2e, roughness: 0.78 });
  const winGlowMat = new THREE.MeshStandardMaterial({ color: 0xffebb0, emissive: 0xffa834, emissiveIntensity: 1.4, roughness: 0.25 });
  const cottageSpots = [
    { x: -18, z: -12, r: 0.3 }, { x: 14, z: -16, r: -0.4 },
    { x: -22, z: 14, r: 1.1 },  { x: 18, z: 12, r: -1.2 },
    { x: 2, z: -26, r: 0.0 },   { x: -4, z: 24, r: Math.PI },
  ];
  cottageSpots.forEach((sp) => {
    const cx = VILLAGE_POS.x + sp.x, cz = VILLAGE_POS.z + sp.z;
    const cy = getTerrainHeight(cx, cz);
    const house = new THREE.Group();
    house.position.set(cx, cy, cz);
    house.rotation.y = sp.r;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.2, 6.8), wallMat);
    body.position.y = 2.6; body.castShadow = true; body.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 4.0, 4), roofMat);
    roof.rotation.y = Math.PI / 4; roof.position.y = 7.0; roof.castShadow = true;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.7, 0.25), woodMat);
    door.position.set(0, 1.35, 3.42);
    // Stage 17: Door frame, brass handle & front stone step
    const doorStep = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 0.85), stoneMat);
    doorStep.position.set(0, 0.15, 3.85);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), new THREE.MeshStandardMaterial({ color: 0xf4c553, metalness: 0.9, roughness: 0.2 }));
    knob.position.set(0.48, 1.3, 3.58);
    const winL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 0.2), winGlowMat);
    winL.position.set(-2.3, 2.9, 3.42);
    const winR = winL.clone(); winR.position.x = 2.3;
    const chim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.4, 1.0), stoneMat);
    chim.position.set(2.4, 6.6, -1.2);
    house.add(body, roof, door, doorStep, knob, winL, winR, chim);
    villageGroup.add(house);
    colliders.push({ x: cx, z: cz, r: 4.8 });
  });
  // Central village stone well
  const wellY = getTerrainHeight(VILLAGE_POS.x, VILLAGE_POS.z);
  const well = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 1.4, 10), stoneMat);
  well.position.set(VILLAGE_POS.x, wellY + 0.7, VILLAGE_POS.z);
  villageGroup.add(well);
  colliders.push({ x: VILLAGE_POS.x, z: VILLAGE_POS.z, r: 2.3 });
  // Stage 60 & 61: Hay bales & warm fairy-light bulbs in village courtyard
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd9b355, roughness: 0.95 });
  for (let i = 0; i < 4; i++) {
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.5, 10), hayMat);
    bale.rotation.z = Math.PI / 2;
    const hx = VILLAGE_POS.x + 8 + i * 2.1, hz = VILLAGE_POS.z + 6;
    bale.position.set(hx, getTerrainHeight(hx, hz) + 0.8, hz);
    bale.castShadow = true;
    villageGroup.add(bale);
  }
  const fairyBulbs = [];
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const fx = VILLAGE_POS.x - 16 + t * 32;
    const fz = VILLAGE_POS.z - 12 + Math.sin(t * Math.PI) * 5;
    const fy = getTerrainHeight(fx, fz) + 5.8 - Math.sin(t * Math.PI) * 1.1;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), lanternMat);
    bulb.position.set(fx, fy, fz);
    villageGroup.add(bulb);
    fairyBulbs.push({ mesh: bulb, baseY: fy, off: i * 0.6 });
  }
  scene.add(villageGroup);

  // --- 11E. STAGE 62 & SMALL DETAILS: STEPPING-STONE PATH, WOODEN RIVER BRIDGE, SIGNPOST, DRIFTWOOD & SEASHELLS ---
  const detailsGroup = new THREE.Group();
  // Winding stepping-stone trail from Sunlit Cove toward Temple Arch
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const sx = THREE.MathUtils.lerp(0, TEMPLE_POS.x + 4, t) + Math.sin(t * 7.0) * 6;
    const sz = THREE.MathUtils.lerp(160, TEMPLE_POS.z + 15, t);
    const sy = getTerrainHeight(sx, sz);
    if (sy < 0.8) continue;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.2, 7), ruinMat);
    stone.position.set(sx, sy + 0.04, sz);
    stone.rotation.y = rand() * Math.PI;
    stone.receiveShadow = true;
    detailsGroup.add(stone);
  }
  // Wooden footbridge crossing the flowing river
  const brX = 7, brZ = 52;
  const brY = Math.max(4.6, getTerrainHeight(brX, brZ) + 1.2);
  const bridge = new THREE.Group();
  bridge.position.set(brX, brY, brZ);
  bridge.rotation.y = 0.2;
  for (let i = -8; i <= 8; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 4.4), woodMat);
    plank.position.set(i * 1.35, Math.cos(i * 0.14) * 0.55, 0);
    plank.castShadow = true; plank.receiveShadow = true;
    bridge.add(plank);
  }
  [-2.0, 2.0].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.18, 0.18), woodMat);
    rail.position.set(0, 1.35, rz);
    bridge.add(rail);
  });
  detailsGroup.add(bridge);

  // Carved wooden signpost near Sunlit Cove fork
  const sgX = 8, sgZ = 152;
  const sgY = getTerrainHeight(sgX, sgZ);
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 6), woodMat);
  signPost.position.set(sgX, sgY + 1.8, sgZ);
  const board1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.12), woodMat);
  board1.position.set(sgX - 0.5, sgY + 3.0, sgZ); board1.rotation.y = 0.4;
  const board2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.12), woodMat);
  board2.position.set(sgX + 0.5, sgY + 2.4, sgZ); board2.rotation.y = -0.35;
  detailsGroup.add(signPost, board1, board2);

  // Coastal weathered driftwood logs & tiny pearly seashells along beach
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf7e7dc, roughness: 0.35, metalness: 0.08 });
  for (let i = 0; i < 18; i++) {
    const lx = (rand() - 0.5) * 260;
    const lz = 130 + (rand() - 0.5) * 160;
    const ly = getTerrainHeight(lx, lz);
    if (ly < 0.3 || ly > 2.2) continue;
    if (i < 7) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.2 + rand() * 2.2, 6), woodMat);
      log.position.set(lx, ly + 0.15, lz);
      log.rotation.set(Math.PI / 2, rand() * Math.PI, 0.1);
      log.castShadow = true;
      detailsGroup.add(log);
    } else {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 5), shellMat);
      shell.scale.set(1.2, 0.45, 0.9);
      shell.position.set(lx, ly + 0.08, lz);
      detailsGroup.add(shell);
    }
  }
  scene.add(detailsGroup);

  // --- 11C. GIANT MEADOW WINDMILL (Rotating Wooden Canvas Sails!) ---
  const wmGroup = new THREE.Group();
  const wmY = getTerrainHeight(WINDMILL_POS.x, WINDMILL_POS.z);
  wmGroup.position.set(WINDMILL_POS.x, wmY, WINDMILL_POS.z);
  const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 18, 10), wallMat);
  wmTower.position.y = 9; wmTower.castShadow = true; wmTower.receiveShadow = true;
  const wmCap = new THREE.Mesh(new THREE.ConeGeometry(3.8, 3.6, 10), roofMat);
  wmCap.position.y = 19.8;
  const sailPivot = new THREE.Group();
  sailPivot.position.set(0, 15.2, 3.8);
  const sailClothMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 11.5, 0.28), woodMat);
    spar.position.y = 5.6;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 8.8), sailClothMat);
    cloth.position.set(1.25, 6.4, 0.12);
    arm.add(spar, cloth);
    sailPivot.add(arm);
  }
  wmGroup.add(wmTower, wmCap, sailPivot);
  colliders.push({ x: WINDMILL_POS.x, z: WINDMILL_POS.z, r: 5.2 });
  scene.add(wmGroup);

  // --- 11D. ANCIENT STONE WATCHTOWER (NW Ridge + Rooftop Brazier!) ---
  const wtGroup = new THREE.Group();
  const wtY = getTerrainHeight(WATCHTOWER_POS.x, WATCHTOWER_POS.z);
  wtGroup.position.set(WATCHTOWER_POS.x, wtY, WATCHTOWER_POS.z);
  const wtBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 19, 7.2), stoneMat);
  wtBase.position.y = 9.5; wtBase.castShadow = true; wtBase.receiveShadow = true;
  const wtTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.0, 8.8), ruinMat);
  wtTop.position.y = 19.8;
  const wtFire = createFireMesh(uTime, 1.3);
  wtFire.position.y = 20.8;
  wtGroup.add(wtBase, wtTop, wtFire);
  colliders.push({ x: WATCHTOWER_POS.x, z: WATCHTOWER_POS.z, r: 5.0 });
  scene.add(wtGroup);

  // --- 11. DRIFTWOOD PIER & TWO SAILBOATS (Verified deep lagoon water coordinates!) ---
  const pier = new THREE.Group();
  pier.position.set(40, 0.95, 276);
  for (let i = 0; i < 16; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 1.25), woodMat);
    plank.position.set(0, 0, i * 1.45);
    plank.castShadow = true; plank.receiveShadow = true;
    pier.add(plank);
    if (i % 4 === 0) {
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 5.2, 6), woodMat);
      pL.position.set(-2.0, -2.0, i * 1.45);
      const pR = pL.clone(); pR.position.x = 2.0;
      pier.add(pL, pR);
      if (i === 12) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 6), woodMat);
        post.position.set(2.0, 1.1, i * 1.45);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), lanternMat);
        lamp.position.set(2.0, 2.35, i * 1.45);
        pier.add(post, lamp);
      }
    }
  }
  scene.add(pier);

  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 6.2), woodMat);
  hull.castShadow = true;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.8, 8), woodMat);
  mast.position.set(0, 4.1, 0.2);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.4), sailClothMat);
  sail.position.set(0, 4.8, -0.4); sail.rotation.y = 0.25;
  boat.add(hull, mast, sail);
  boat.position.set(46, 0.25, 310);
  scene.add(boat);

  const boat2 = boat.clone();
  boat2.position.set(180, 0.25, 248);
  boat2.rotation.y = 0.8;
  scene.add(boat2);

  // --- 12. WILDLIFE: SOARING SEAGULLS + ATMOSPHERE PARTICLES ---
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf7f9fb, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([0, 0, -0.4, 2.0, 0.14, 0.2, 0, 0, 0.5]), 3)
  );
  for (let i = 0; i < 22; i++) {
    const g = new THREE.Group();
    const left = new THREE.Mesh(wingGeo, birdMat);
    const right = new THREE.Mesh(wingGeo, birdMat); right.scale.x = -1;
    g.add(left, right);
    g.userData = {
      radius: 45 + rand() * 145, speed: 0.16 + rand() * 0.22, angle: rand() * Math.PI * 2,
      height: 36 + rand() * 34, cx: (rand() - 0.5) * 140, cz: (rand() - 0.5) * 140,
      flapOffset: rand() * Math.PI * 2, left, right,
    };
    scene.add(g);
    birds.push(g);
  }

  const ffCount = 180;
  const ffPos = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const x = (rand() - 0.5) * 520, z = (rand() - 0.5) * 520;
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = Math.max(2, getTerrainHeight(x, z)) + 1.5 + rand() * 5.2;
    ffPos[i * 3 + 2] = z;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: 0xffe47a, size: 1.6, map: softSpriteTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(ffGeo, ffMat));

  const moteCount = 120;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * 95;
    motePos[i * 3 + 1] = 3 + rand() * 20;
    motePos[i * 3 + 2] = (rand() - 0.5) * 95;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff5cc, size: 0.78, map: softSpriteTex, transparent: true, opacity: 0.45, depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  const rainCount = 1000;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (rand() - 0.5) * 105;
    rainPos[i * 3 + 1] = rand() * 48;
    rainPos[i * 3 + 2] = (rand() - 0.5) * 105;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xc2e2f8, size: 0.6, transparent: true, opacity: 0.0, depthWrite: false,
  });
  const rainSystem = new THREE.Points(rainGeo, rainMat);
  scene.add(rainSystem);

  // --- 13. 10 COLLECTIBLE SOLAR RELICS (spanning all 3 islands!) ---
  const relics = [];
  const relicGeo = new THREE.OctahedronGeometry(1.25, 0);
  const ringGeo = new THREE.TorusGeometry(2.05, 0.085, 8, 24);
  const pillarBeamGeo = new THREE.CylinderGeometry(0.18, 0.6, 38, 8, 1, true);

  LANDMARKS.forEach((lm, idx) => {
    const g = new THREE.Group();
    const rx = lm.x + (idx === LANDMARKS.length - 1 ? -12 : 0);
    const rz = lm.z + (idx === LANDMARKS.length - 1 ? 12 : 0);
    const ry = Math.max(1.8, getTerrainHeight(rx, rz)) + 2.3;
    g.position.set(rx, ry, rz);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffe066, emissive: 0xffa600, emissiveIntensity: 1.9, roughness: 0.12, metalness: 0.55,
    });
    const crystal = new THREE.Mesh(relicGeo, crystalMat);
    const halo = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xfff0a3, transparent: true, opacity: 0.78 })
    );
    const beam = new THREE.Mesh(
      pillarBeamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd166, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      })
    );
    beam.position.y = 18;
    g.add(crystal, halo, beam);
    g.userData = { baseY: ry, name: lm.name, stage: lm.stage, collected: false, crystal, halo, beam, x: rx, z: rz };
    scene.add(g);
    relics.push(g);
  });

  return {
    relics,
    berries,
    colliders,
    update(time, dt, lightPresetName, playerPos, isRaining, templeIgnited = false) {
      uTime.value = time;
      uWind.value = isRaining ? 2.1 : 1.0;

      beamPivot.rotation.y += dt * 0.55;
      sailPivot.rotation.z -= dt * 0.42;
      const isNight = lightPresetName === "night";
      const isGolden = lightPresetName === "golden";
      beamMat.opacity = isNight ? 0.36 : isGolden ? 0.22 : 0.12;
      lanternMat.emissiveIntensity = isNight ? 3.5 : isGolden ? 2.2 : 1.1;
      winGlowMat.emissiveIntensity = isNight ? 2.8 : isGolden ? 1.8 : 0.4;
      ffMat.opacity = isNight ? 0.92 : isGolden ? 0.45 : 0.0;
      moteMat.opacity = isRaining ? 0 : isNight ? 0.12 : 0.46;
      templeGlowRingMat.opacity = templeIgnited ? (0.45 + 0.22 * Math.sin(time * 3.5)) : 0.12;

      fireLight.intensity = 5.4 + Math.sin(time * 13.0) * 1.1 + Math.cos(time * 23.0) * 0.7;

      const ep = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        const s = emberSeeds[i];
        const t = ((time * s.sp + s.off) % 3.2) / 3.2;
        ep[i * 3] = Math.cos(s.a + time * 1.4) * (s.r + t * 0.8);
        ep[i * 3 + 1] = 0.5 + t * 4.5;
        ep[i * 3 + 2] = Math.sin(s.a + time * 1.4) * (s.r + t * 0.8);
      }
      emberGeo.attributes.position.needsUpdate = true;

      // Update rising campfire smoke wisps (Stage 16!)
      const smP = smokeGeo.attributes.position.array;
      for (let i = 0; i < smokeCount; i++) {
        const s = smokeSeeds[i];
        const t = ((time * s.sp + s.off) % 5.5) / 5.5;
        smP[i * 3] = Math.sin(time * 0.8 + s.off) * (0.4 + t * 1.4) + s.drift * t;
        smP[i * 3 + 1] = 1.6 + t * 8.2;
        smP[i * 3 + 2] = Math.cos(time * 0.6 + s.off) * (0.4 + t * 1.4);
      }
      smokeGeo.attributes.position.needsUpdate = true;

      // Gentle fairy-light sway in Harbor Village (Stage 43!)
      for (const fb of fairyBulbs) {
        fb.mesh.position.y = fb.baseY + Math.sin(time * 1.6 + fb.off) * 0.14;
      }

      const mp = mistGeo.attributes.position.array;
      for (let i = 0; i < mistCount; i++) {
        const s = mistSeeds[i];
        const t = ((time * s.sp + s.off) % 4.0) / 4.0;
        mp[i * 3] = WATERFALL_POS.x + s.x + Math.sin(time + s.off) * 1.2;
        mp[i * 3 + 1] = 7.0 + t * 8.5;
        mp[i * 3 + 2] = WATERFALL_POS.z - 2.6 + s.z + t * 4.0;
      }
      mistGeo.attributes.position.needsUpdate = true;

      // Berry respawn timer
      for (const b of berries) {
        if (b.userData.picked) {
          b.userData.respawn -= dt;
          if (b.userData.respawn <= 0) {
            b.userData.picked = false;
            b.visible = true;
          }
        }
      }

      motes.position.set(playerPos.x, Math.max(0, playerPos.y - 4), playerPos.z);
      rainMat.opacity = isRaining ? 0.58 : 0.0;
      if (isRaining) {
        rainSystem.position.set(playerPos.x, Math.max(0, playerPos.y - 8), playerPos.z);
        const rp = rainGeo.attributes.position.array;
        for (let i = 0; i < rainCount; i++) {
          rp[i * 3 + 1] -= 42 * dt;
          if (rp[i * 3 + 1] < -2) rp[i * 3 + 1] = 44;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      boat.position.y = 0.25 + Math.sin(time * 1.8) * 0.16;
      boat.rotation.z = Math.sin(time * 1.4) * 0.045;
      boat.rotation.x = Math.cos(time * 1.1) * 0.032;
      boat2.position.y = 0.25 + Math.cos(time * 1.6) * 0.16;
      boat2.rotation.z = Math.cos(time * 1.3) * 0.045;

      for (const b of birds) {
        const d = b.userData;
        d.angle += d.speed * dt;
        b.position.set(
          d.cx + Math.cos(d.angle) * d.radius,
          d.height + Math.sin(time * 0.7 + d.flapOffset) * 2.2,
          d.cz + Math.sin(d.angle) * d.radius
        );
        b.rotation.y = -d.angle;
        const flap = Math.sin(time * 7.5 + d.flapOffset) * 0.45;
        d.left.rotation.z = flap;
        d.right.rotation.z = -flap;
      }

      // Animate fluttering butterflies around flower patches (Stage 14!)
      for (const bf of butterflies) {
        const d = bf.userData;
        const a = time * d.sp + d.off;
        bf.position.set(d.cx + Math.cos(a) * d.r, d.cy + Math.sin(time * 2.4 + d.off) * 0.6, d.cz + Math.sin(a) * d.r);
        bf.rotation.y = -a;
        const flap = Math.sin(time * 16 + d.off) * 0.9;
        d.wL.rotation.y = flap;
        d.wR.rotation.y = -flap;
      }

      // Animate schooling Koi fish gliding under shallow lagoon water
      for (const fm of fish) {
        const d = fm.userData;
        const a = time * d.sp + d.off;
        fm.position.set(d.cx + Math.cos(a) * d.r, d.y, d.cz + Math.sin(a) * d.r);
        fm.rotation.y = -a;
      }

      for (const r of relics) {
        if (r.userData.collected) continue;
        r.position.y = r.userData.baseY + Math.sin(time * 2.4 + r.userData.x) * 0.45;
        r.userData.crystal.rotation.y = time * 1.4;
        r.userData.halo.rotation.x = time * 0.9;
        r.userData.halo.rotation.y = time * 1.1;
      }
    },
  };
}
