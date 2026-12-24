import * as THREE from "three";
import {
  LANDMARKS,
  WATERFALL_POS,
  CAMPFIRE_POS,
  getTerrainHeight,
  mulberry32,
  poissonScatter,
} from "./noise.js";
import {
  createBarkPBR,
  createStonePBR,
  createWoodPBR,
  createRockPBR,
  createLeafCardTexture,
  createPineFrondTexture,
  createFernTexture,
  createSoftParticleTexture,
} from "./textures.js";

// Inject gentle GPU vertex wind sway into any foliage/grass material
function applyWindShader(mat, uTime, uWind, amp = 0.25) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uTime;
    shader.uniforms.uWindStrength = uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;"
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
         #ifdef USE_INSTANCING
           instOrigin = instanceMatrix * instOrigin;
         #endif
         float hFactor = max(clamp(position.y * 0.45, 0.0, 1.0), clamp(length(position.xz) * 0.28, 0.0, 1.0));
         float wave = sin(uWindTime * 1.9 + instOrigin.x * 0.14 + instOrigin.z * 0.11 + position.x * 0.5);
         transformed.x += wave * ${amp.toFixed(3)} * hFactor * uWindStrength;
         transformed.z += cos(uWindTime * 1.5 + instOrigin.z * 0.16) * ${(amp * 0.6).toFixed(3)} * hFactor * uWindStrength;
        `
      );
  };
}

// Helper to create a curved tapered grass blade BufferGeometry
function createGrassBladeGeo() {
  const geo = new THREE.PlaneGeometry(0.24, 1.05, 1, 3);
  geo.translate(0, 0.525, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / 1.05;
    pos.setX(i, pos.getX(i) * (1 - t * 0.85)); // taper to sharp tip
    pos.setZ(i, t * t * 0.22); // graceful curve
  }
  geo.computeVertexNormals();
  return geo;
}

// Helper to create a glowing animated GLSL Fire Shader mesh (for campfire & temple braziers)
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
        float sway = sin(uTime * 8.0 + p.y * 4.0) * 0.09 * uv.y;
        p.x += sway;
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
        float alpha = smoothstep(0.18, 0.55, shape);
        gl_FragColor = vec4(col, alpha);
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
  const leafCardTex = createLeafCardTexture();
  const pineFrondTex = createPineFrondTexture();
  const fernTex = createFernTexture();
  const softSpriteTex = createSoftParticleTexture();

  const clearLandmarkZones = (x, z, y) => {
    if (Math.hypot(x - 118, z + 72) < 22) return false;
    if (Math.hypot(x + 18, z + 20) < 20) return false;
    if (Math.hypot(x - 0, z - 92) < 16) return false;
    if (Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) < 9.5) return false;
    if (Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z) < 15) return false;
    return true;
  };

  // --- 1. PINE TREES (Poisson Scatter + Alpha-Masked Needle Fronds + Wind Sway) ---
  const pineSpots = poissonScatter(rand, 210, 2600, 395, 11.5, (x, z, y) =>
    y > 7.2 && y < 25.5 && clearLandmarkZones(x, z, y)
  );
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    normalMap: barkPBR.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.94,
  });
  const pineTrunkGeo = new THREE.CylinderGeometry(0.22, 0.44, 5.4, 7);
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, pineSpots.length);
  pineTrunks.castShadow = true;
  pineTrunks.receiveShadow = true;

  const pineFrondMat = new THREE.MeshStandardMaterial({
    map: pineFrondTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  applyWindShader(pineFrondMat, uTime, uWind, 0.3);

  // Each pine tier uses crossed slightly drooping alpha-masked needle cards (zero blocky cones!)
  const frondPlane = new THREE.PlaneGeometry(5.6, 5.6);
  frondPlane.rotateX(-Math.PI / 2);
  const tierCount = pineSpots.length * 4;
  const pineCanopy = new THREE.InstancedMesh(frondPlane, pineFrondMat, tierCount);
  pineCanopy.castShadow = true;

  let pcIdx = 0;
  pineSpots.forEach((p, idx) => {
    const s = 0.85 + rand() * 0.68;
    const rot = rand() * Math.PI * 2;
    dummy.position.set(p.x, p.y + 2.5 * s, p.z);
    dummy.rotation.set((rand() - 0.5) * 0.06, rot, (rand() - 0.5) * 0.06);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(idx, dummy.matrix);

    const tiers = [
      { h: 4.1, r: 1.18 },
      { h: 5.7, r: 0.96 },
      { h: 7.2, r: 0.72 },
      { h: 8.5, r: 0.46 },
    ];
    tiers.forEach((t, ti) => {
      dummy.position.set(p.x, p.y + t.h * s, p.z);
      dummy.rotation.set((rand() - 0.5) * 0.14, rot + ti * 0.9, (rand() - 0.5) * 0.14);
      dummy.scale.set(s * t.r, s * t.r, s * t.r);
      dummy.updateMatrix();
      pineCanopy.setMatrixAt(pcIdx++, dummy.matrix);
    });
  });
  pineCanopy.count = pcIdx;
  scene.add(pineTrunks, pineCanopy);

  // --- 2. FRACTAL BRANCHING OAK TREES (Trunk + Primary Limbs + Alpha-Masked Leaf Cards) ---
  const oakSpots = poissonScatter(rand, 85, 2200, 360, 14.5, (x, z, y) =>
    y > 3.2 && y < 16.5 && clearLandmarkZones(x, z, y)
  );
  const oakTrunkGeo = new THREE.CylinderGeometry(0.32, 0.58, 4.2, 7);
  const limbGeo = new THREE.CylinderGeometry(0.11, 0.24, 3.2, 5);
  limbGeo.translate(0, 1.5, 0);

  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakSpots.length);
  const oakLimbs = new THREE.InstancedMesh(limbGeo, trunkMat, oakSpots.length * 3);
  oakTrunks.castShadow = true;
  oakLimbs.castShadow = true;

  const leafCardMat = new THREE.MeshStandardMaterial({
    map: leafCardTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.76,
    emissive: new THREE.Color(0x1f3610),
    emissiveIntensity: 0.18, // gentle backlit leaf translucency feel
  });
  applyWindShader(leafCardMat, uTime, uWind, 0.34);

  const leafCardGeo = new THREE.PlaneGeometry(4.2, 4.2);
  const oakLeaves = new THREE.InstancedMesh(leafCardGeo, leafCardMat, oakSpots.length * 5);
  oakLeaves.castShadow = true;

  let limbIdx = 0;
  let leafIdx = 0;
  oakSpots.forEach((p, idx) => {
    const s = 0.85 + rand() * 0.65;
    const rot = rand() * Math.PI * 2;
    dummy.position.set(p.x, p.y + 1.9 * s, p.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(idx, dummy.matrix);

    // 3 fractal diverging limbs + lush leaf card clusters on tips
    for (let b = 0; b < 3; b++) {
      const a = rot + (b / 3) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const tilt = 0.55 + rand() * 0.28;
      dummy.position.set(p.x, p.y + 3.4 * s, p.z);
      dummy.rotation.set(Math.cos(a) * tilt, a, Math.sin(a) * tilt);
      dummy.scale.set(s, s * (0.85 + rand() * 0.35), s);
      dummy.updateMatrix();
      oakLimbs.setMatrixAt(limbIdx++, dummy.matrix);

      const lx = p.x + Math.sin(a) * 1.9 * s;
      const lz = p.z + Math.cos(a) * 1.9 * s;
      dummy.position.set(lx, p.y + (5.2 + rand() * 0.8) * s, lz);
      dummy.rotation.set((rand() - 0.5) * 0.6, a + rand(), (rand() - 0.5) * 0.6);
      dummy.scale.set(s * 1.05, s * 1.05, s * 1.05);
      dummy.updateMatrix();
      oakLeaves.setMatrixAt(leafIdx++, dummy.matrix);
    }
    // 2 crossed crown leaf cards
    for (let c = 0; c < 2; c++) {
      dummy.position.set(p.x, p.y + 6.0 * s, p.z);
      dummy.rotation.set((c === 0 ? 0.2 : -0.2), rot + c * Math.PI * 0.5, 0);
      dummy.scale.set(s * 1.25, s * 1.15, s * 1.25);
      dummy.updateMatrix();
      oakLeaves.setMatrixAt(leafIdx++, dummy.matrix);
    }
  });
  oakLimbs.count = limbIdx;
  oakLeaves.count = leafIdx;
  scene.add(oakTrunks, oakLimbs, oakLeaves);

  // --- 3. INSTANCED SWAYING GRASS (3,200 curved blades in 1 draw call!) ---
  const grassCount = 3200;
  const bladeGeo = createGrassBladeGeo();
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x6ea842,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  applyWindShader(grassMat, uTime, uWind, 0.42);
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  const grassCol = new THREE.Color();

  let gIdx = 0;
  for (let i = 0; i < 6500 && gIdx < grassCount; i++) {
    const x = (rand() - 0.5) * 320;
    const z = (rand() - 0.5) * 320;
    const y = getTerrainHeight(x, z);
    if (y < 2.6 || y > 21.0) continue;
    const s = 0.72 + rand() * 0.95;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);
    grassCol.setHSL(0.24 + (rand() - 0.5) * 0.05, 0.44 + rand() * 0.15, 0.36 + rand() * 0.16);
    grassMesh.setColorAt(gIdx, grassCol);
    gIdx++;
  }
  grassMesh.count = gIdx;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  // --- 4. ALPHA-MASKED FERN CLUSTERS & WILDFLOWERS ---
  const fernSpots = poissonScatter(rand, 180, 1800, 310, 6.2, (x, z, y) => y > 3.2 && y < 22);
  const fernGeo = new THREE.PlaneGeometry(1.1, 1.8);
  fernGeo.translate(0, 0.8, 0);
  const fernMat = new THREE.MeshStandardMaterial({
    map: fernTex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  applyWindShader(fernMat, uTime, uWind, 0.25);
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernSpots.length * 2);
  let fIdx = 0;
  fernSpots.forEach((p) => {
    const s = 0.75 + rand() * 0.65;
    for (let k = 0; k < 2; k++) {
      dummy.position.set(p.x, p.y - 0.08, p.z);
      dummy.rotation.set(0.32, k * 1.6 + rand(), 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      fernMesh.setMatrixAt(fIdx++, dummy.matrix);
    }
  });
  fernMesh.count = fIdx;
  scene.add(fernMesh);

  const flowerCount = 280;
  const flowerGeo = new THREE.IcosahedronGeometry(0.24, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    roughness: 0.55,
    emissive: 0x442a00,
    emissiveIntensity: 0.25,
  });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [0xffd166, 0xff7b7b, 0xfff5db, 0xc7a2ff];
  let flIdx = 0;
  for (let i = 0; i < 1600 && flIdx < flowerCount; i++) {
    const x = (rand() - 0.5) * 320;
    const z = (rand() - 0.5) * 320;
    const y = getTerrainHeight(x, z);
    if (y < 2.8 || y > 19.5) continue;
    const s = 0.72 + rand() * 0.6;
    dummy.position.set(x, y + 0.36 * s, z);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(flIdx, dummy.matrix);
    flowerMesh.setColorAt(flIdx, new THREE.Color(flowerPalette[Math.floor(rand() * flowerPalette.length)]));
    flIdx++;
  }
  flowerMesh.count = flIdx;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  scene.add(flowerMesh);

  // --- 5. SCULPTED ROCKS (PBR Normal Map + Poisson Scatter) ---
  const rockSpots = poissonScatter(rand, 160, 2200, 420, 7.5, (x, z, y) => {
    if (y < -0.5 || y > 35) return false;
    if (y > 5 && y < 18 && rand() < 0.6) return false;
    return true;
  });
  const rockGeo = new THREE.DodecahedronGeometry(1.55, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockPBR.map,
    normalMap: rockPBR.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.92,
  });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  rockSpots.forEach((p, idx) => {
    const sx = 0.65 + rand() * 2.0;
    const sy = 0.45 + rand() * 1.15;
    const sz = 0.65 + rand() * 2.0;
    dummy.position.set(p.x, p.y + sy * 0.32, p.z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(idx, dummy.matrix);
  });
  scene.add(rockMesh);

  // --- 6. LANDMARK: ANCIENT LIGHTHOUSE (PBR Masonry + Cloth Flag + Beacon) ---
  const lh = new THREE.Group();
  const lhX = 118, lhZ = -72, lhY = getTerrainHeight(lhX, lhZ);
  lh.position.set(lhX, lhY, lhZ);
  colliders.push({ x: lhX, z: lhZ, r: 6.2 });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map,
    normalMap: stonePBR.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    color: 0xe6e0d5,
    roughness: 0.85,
  });
  const redMat = new THREE.MeshPhysicalMaterial({ color: 0xb83c2e, roughness: 0.58, clearcoat: 0.35, clearcoatRoughness: 0.25 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x222930, roughness: 0.38, metalness: 0.78 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.2, 4, 14), stoneMat);
  base.position.y = 2; base.castShadow = true; base.receiveShadow = true;
  const tower1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.9, 10, 14), stoneMat);
  tower1.position.y = 9; tower1.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.8, 8, 14), redMat);
  stripe.position.y = 18; stripe.castShadow = true;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 3.2, 1.4, 14), darkMetal);
  gallery.position.y = 22.6;
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffc857,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3.2, 12), lanternMat);
  lantern.position.y = 24.8;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.2, 14), redMat);
  cap.position.y = 28.0;

  // Waving Cloth Pennant Flag (vertex shader cloth wave!)
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6), darkMetal);
  flagPole.position.y = 31.8;
  const flagGeo = new THREE.PlaneGeometry(3.8, 1.4, 10, 2);
  flagGeo.translate(1.9, 0, 0);
  const flagMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float pin = uv.x;
        p.z += sin(uTime * 5.2 - uv.x * 4.5) * 0.36 * pin;
        p.y += cos(uTime * 3.8 - uv.x * 3.0) * 0.08 * pin;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec3 col = mix(vec3(0.95, 0.72, 0.22), vec3(0.75, 0.2, 0.16), smoothstep(0.3, 0.85, vUv.x));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0, 33.4, 0);

  // Rotating Volumetric Beacon Light Beam
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 24.8;
  const beamGeo = new THREE.ConeGeometry(10, 68, 16, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(34, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe082,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  const beam2 = new THREE.Mesh(beamGeo, beamMat);
  beam2.rotation.y = Math.PI;
  beamPivot.add(beam1, beam2);
  lh.add(base, tower1, stripe, gallery, lantern, cap, flagPole, flag, beamPivot);
  scene.add(lh);

  // --- 7. LANDMARK: ANCIENT TEMPLE ARCH + GLOWING BRAZIERS ---
  const temple = new THREE.Group();
  const tx = -18, tz = -20, ty = getTerrainHeight(tx, tz);
  temple.position.set(tx, ty, tz);
  const ruinMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map,
    normalMap: stonePBR.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: 0xc2bbaa,
    roughness: 0.9,
  });
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13.0, 1.4, 8), ruinMat);
  platform.position.y = 0.7; platform.receiveShadow = true;
  temple.add(platform);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 8.2, pz = Math.sin(a) * 8.2;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 8.2, 8), ruinMat);
    pillar.position.set(px, 5.2, pz); pillar.castShadow = true;
    temple.add(pillar);
    colliders.push({ x: tx + px, z: tz + pz, r: 1.0 });

    if (i % 2 === 0) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.5, 0.9, 8), darkMetal);
      bowl.position.set(Math.cos(a) * 5.6, 1.7, Math.sin(a) * 5.6);
      const brazierFire = createFireMesh(uTime, 0.65);
      brazierFire.position.set(Math.cos(a) * 5.6, 2.0, Math.sin(a) * 5.6);
      temple.add(bowl, brazierFire);
    }
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.7, 6, 24), ruinMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 9.4; ring.castShadow = true;
  temple.add(ring);
  scene.add(temple);

  // --- 8. COZY CAMPFIRE (GLSL Fire + Flickering Light + Ember Sparks + Stones) ---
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
    map: woodPBR.map,
    normalMap: woodPBR.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.9,
  });
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.9, 6), woodMat);
    log.rotation.z = Math.PI / 2.2;
    log.rotation.y = (i / 3) * Math.PI;
    log.position.y = 0.22;
    campGroup.add(log);
  }
  const campFireMesh = createFireMesh(uTime, 1.05);
  campGroup.add(campFireMesh);
  const fireLight = new THREE.PointLight(0xff8c38, 6.0, 26, 1.5);
  fireLight.position.y = 1.6;
  campGroup.add(fireLight);

  // Rising Ember Sparks
  const emberCount = 36;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeeds = [];
  for (let i = 0; i < emberCount; i++) {
    emberSeeds.push({ speed: 1.4 + rand() * 1.8, off: rand() * 4.0, r: 0.2 + rand() * 0.65, a: rand() * Math.PI * 2 });
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({ color: 0xffb347, size: 0.28, map: softSpriteTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  campGroup.add(embers);
  scene.add(campGroup);

  // --- 9. ANIMATED WATERFALL & MIST PLUME ---
  const wfCurtainGeo = new THREE.PlaneGeometry(11.5, 19.5, 12, 20);
  const wfMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += (1.0 - uv.y) * (1.0 - uv.y) * 2.8;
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
  wfCurtain.position.set(WATERFALL_POS.x, 15.6, WATERFALL_POS.z - 5.2);
  scene.add(wfCurtain);

  // Waterfall Mist Spray Particles
  const mistCount = 64;
  const mistPos = new Float32Array(mistCount * 3);
  const mistSeeds = [];
  for (let i = 0; i < mistCount; i++) {
    mistSeeds.push({ x: (rand() - 0.5) * 14, z: (rand() - 0.5) * 6, sp: 1.8 + rand() * 2.4, off: rand() * 5 });
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute("position", new THREE.BufferAttribute(mistPos, 3));
  const mistPts = new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({ color: 0xe6f6ff, size: 6.5, map: softSpriteTex, transparent: true, opacity: 0.42, depthWrite: false })
  );
  scene.add(mistPts);

  // --- 10. DRIFTWOOD PIER + LANTERNS + BOBBING WOODEN ROWBOAT ---
  const pier = new THREE.Group();
  pier.position.set(34, 0.95, 114);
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
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.65, 4.4), woodMat);
  hull.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.55), woodMat);
  seat.position.y = 0.26;
  boat.add(hull, seat);
  boat.position.set(40.5, 0.25, 132);
  scene.add(boat);

  // --- 11. WILDLIFE: SOARING SEAGULLS ---
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf7f9fb, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([0, 0, -0.4, 1.85, 0.12, 0.2, 0, 0, 0.5]), 3)
  );
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group();
    const left = new THREE.Mesh(wingGeo, birdMat);
    const right = new THREE.Mesh(wingGeo, birdMat); right.scale.x = -1;
    g.add(left, right);
    g.userData = {
      radius: 34 + rand() * 94, speed: 0.18 + rand() * 0.22, angle: rand() * Math.PI * 2,
      height: 32 + rand() * 30, cx: (rand() - 0.5) * 60, cz: (rand() - 0.5) * 60,
      flapOffset: rand() * Math.PI * 2, left, right,
    };
    scene.add(g);
    birds.push(g);
  }

  // --- 12. ATMOSPHERIC PARTICLES: FIREFLIES + SUNLIT DUST MOTES + GPU RAIN ---
  const ffCount = 140;
  const ffPos = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const x = (rand() - 0.5) * 280, z = (rand() - 0.5) * 280;
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = Math.max(2, getTerrainHeight(x, z)) + 1.5 + rand() * 5.2;
    ffPos[i * 3 + 2] = z;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: 0xffe47a, size: 1.5, map: softSpriteTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(ffGeo, ffMat));

  // Sunlit pollen / dust motes
  const moteCount = 110;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * 90;
    motePos[i * 3 + 1] = 3 + rand() * 20;
    motePos[i * 3 + 2] = (rand() - 0.5) * 90;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff5cc, size: 0.75, map: softSpriteTex, transparent: true, opacity: 0.45, depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // GPU Rain Streaks (follows player in main loop!)
  const rainCount = 900;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (rand() - 0.5) * 95;
    rainPos[i * 3 + 1] = rand() * 48;
    rainPos[i * 3 + 2] = (rand() - 0.5) * 95;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xc2e2f8, size: 0.58, transparent: true, opacity: 0.0, depthWrite: false,
  });
  const rainSystem = new THREE.Points(rainGeo, rainMat);
  scene.add(rainSystem);

  // --- 13. COLLECTIBLE SOLAR RELICS (8 across landmarks) ---
  const relics = [];
  const relicGeo = new THREE.OctahedronGeometry(1.15, 0);
  const ringGeo = new THREE.TorusGeometry(1.9, 0.08, 8, 24);
  const pillarBeamGeo = new THREE.CylinderGeometry(0.18, 0.55, 32, 8, 1, true);

  LANDMARKS.forEach((lm, idx) => {
    const g = new THREE.Group();
    const rx = lm.x + (idx === 1 ? -9 : 0);
    const rz = lm.z + (idx === 1 ? 9 : 0);
    const ry = Math.max(1.8, getTerrainHeight(rx, rz)) + 2.2;
    g.position.set(rx, ry, rz);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffa600,
      emissiveIntensity: 1.85,
      roughness: 0.12,
      metalness: 0.55,
    });
    const crystal = new THREE.Mesh(relicGeo, crystalMat);
    const halo = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xfff0a3, transparent: true, opacity: 0.78 })
    );
    const beam = new THREE.Mesh(
      pillarBeamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    beam.position.y = 15;
    g.add(crystal, halo, beam);
    g.userData = { baseY: ry, name: lm.name, collected: false, crystal, halo, beam, x: rx, z: rz };
    scene.add(g);
    relics.push(g);
  });

  return {
    relics,
    colliders,
    update(time, dt, lightPresetName, playerPos, isRaining) {
      uTime.value = time;
      uWind.value = isRaining ? 2.2 : 1.0;

      // Rotate lighthouse beacon & adjust intensity
      beamPivot.rotation.y += dt * 0.55;
      const isNight = lightPresetName === "night";
      const isGolden = lightPresetName === "golden";
      beamMat.opacity = isNight ? 0.36 : isGolden ? 0.22 : 0.11;
      lanternMat.emissiveIntensity = isNight ? 3.5 : isGolden ? 2.2 : 1.1;
      ffMat.opacity = isNight ? 0.92 : isGolden ? 0.45 : 0.0;
      moteMat.opacity = isRaining ? 0 : isNight ? 0.12 : 0.46;

      // Flickering campfire warm point light
      fireLight.intensity = 5.4 + Math.sin(time * 13.0) * 1.1 + Math.cos(time * 23.0) * 0.7;

      // Update ember sparks
      const ep = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        const s = emberSeeds[i];
        const age = (time * s.sp + s.off) % 3.2;
        const t = age / 3.2;
        ep[i * 3] = Math.cos(s.a + time * 1.4) * (s.r + t * 0.8);
        ep[i * 3 + 1] = 0.5 + t * 4.5;
        ep[i * 3 + 2] = Math.sin(s.a + time * 1.4) * (s.r + t * 0.8);
      }
      emberGeo.attributes.position.needsUpdate = true;

      // Update waterfall mist spray
      const mp = mistGeo.attributes.position.array;
      for (let i = 0; i < mistCount; i++) {
        const s = mistSeeds[i];
        const t = ((time * s.sp + s.off) % 4.0) / 4.0;
        mp[i * 3] = WATERFALL_POS.x + s.x + Math.sin(time + s.off) * 1.2;
        mp[i * 3 + 1] = 6.2 + t * 7.8;
        mp[i * 3 + 2] = WATERFALL_POS.z - 2.2 + s.z + t * 3.8;
      }
      mistGeo.attributes.position.needsUpdate = true;

      // Follow player with dust motes & rain streaks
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

      // Bobbing wooden rowboat
      boat.position.y = 0.25 + Math.sin(time * 1.8) * 0.16;
      boat.rotation.z = Math.sin(time * 1.4) * 0.045;
      boat.rotation.x = Math.cos(time * 1.1) * 0.032;

      // Animate seagulls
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

      // Animate uncollected relics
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
