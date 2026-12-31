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
  createLeafCardTexture,
  createPineFrondTexture,
  createFernTexture,
  createSoftParticleTexture,
} from "./textures.js";

// Lush, realistic earthy 8-blade tapered grass clump (single merged BufferGeometry!)
function createGrassClumpGeo() {
  const blades = 8;
  const segsY = 3;
  const positions = [];
  const colors = [];
  const indices = [];

  // Realistic muted olive/meadow/straw tones (NOT neon cartoon green!)
  const rootCol = new THREE.Color(0x212c16);
  const midCol = new THREE.Color(0x3e5428);
  const tipCol = new THREE.Color(0x82914d);
  const tmp = new THREE.Color();

  let vertOffset = 0;
  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + (b % 2) * 0.33;
    const ox = Math.cos(angle) * (0.08 + (b % 3) * 0.14);
    const oz = Math.sin(angle) * (0.08 + (b % 3) * 0.14);
    const h = 0.62 + (b % 3) * 0.26;
    const w = 0.062 + (b % 2) * 0.016;
    const lean = 0.24 + (b % 3) * 0.14;
    const dirX = Math.cos(angle), dirZ = Math.sin(angle);
    const sideX = -dirZ, sideZ = dirX;

    for (let s = 0; s <= segsY; s++) {
      const t = s / segsY;
      const bw = w * (1 - t * 0.95);
      const bend = t * t * lean;
      const cx = ox + dirX * bend, cz = oz + dirZ * bend, cy = t * h;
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

// Drooping 3D conifer bough tier (umbrella skirt + angled cross-frond so pines look full from every angle!)
function createPineBoughTierGeo() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOff = 0;

  // Helper to add a 2x2 subdivided cupped card with outward-upward bent normals
  const pushCard = (width, depth, yOff, droop, tiltX, rotY) => {
    const seg = 2;
    const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    const cosX = Math.cos(tiltX), sinX = Math.sin(tiltX);
    for (let iz = 0; iz <= seg; iz++) {
      for (let ix = 0; ix <= seg; ix++) {
        const u = ix / seg, v = iz / seg;
        let lx = (u - 0.5) * width;
        let lz = (v - 0.5) * depth;
        const r2 = (u - 0.5) * (u - 0.5) + (v - 0.5) * (v - 0.5);
        let ly = -r2 * droop;
        // Tilt X
        const ty = ly * cosX - lz * sinX;
        const tz = ly * sinX + lz * cosX;
        ly = ty + yOff;
        lz = tz;
        // Rotate Y
        const rx = lx * cosY + lz * sinY;
        const rz = -lx * sinY + lz * cosY;
        positions.push(rx, ly, rz);
        const nl = Math.hypot(rx, 2.2, rz) || 1;
        normals.push(rx / nl, 2.2 / nl, rz / nl);
        uvs.push(u, 1 - v);
      }
    }
    const stride = seg + 1;
    for (let iz = 0; iz < seg; iz++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = vOff + iz * stride + ix;
        indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
      }
    }
    vOff += stride * stride;
  };

  pushCard(5.8, 5.8, 0.25, 3.8, 0.05, 0.0);
  pushCard(5.3, 5.3, -0.15, 3.6, 0.26, 1.05);
  pushCard(5.0, 5.0, -0.45, 3.2, -0.24, 2.1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Volumetric 3-card broadleaf cluster with spherical bent normals (soft AAA canopy shading, zero cardboard edges!)
function createOakClusterGeo() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOff = 0;
  const rots = [
    [0.18, 0.0, 0.1],
    [-0.55, 1.05, -0.18],
    [-0.78, 2.15, 0.22],
  ];
  const s = 4.4;
  rots.forEach(([rxA, ryA, rzA], idx) => {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rxA, ryA, rzA));
    const yShift = (idx - 1) * 0.28;
    const pts = [
      [-s * 0.5, -s * 0.5, 0, 0, 0],
      [s * 0.5, -s * 0.5, 0, 1, 0],
      [-s * 0.5, s * 0.5, 0, 0, 1],
      [s * 0.5, s * 0.5, 0, 1, 1],
    ];
    const v = new THREE.Vector3();
    pts.forEach(([x, y, z, u, tv]) => {
      v.set(x, y, z).applyMatrix4(m);
      v.y += yShift;
      positions.push(v.x, v.y, v.z);
      // Spherical outward + upward normal bias for luminous natural canopy volume
      const nl = Math.hypot(v.x, v.y + 1.6, v.z) || 1;
      normals.push(v.x / nl, (v.y + 1.6) / nl, v.z / nl);
      uvs.push(u, tv);
    });
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Gentle wind sway shader for tree foliage instanced meshes
function applyFoliageWindShader(mat, uTime, uWind, amp = 0.14) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uTime;
    shader.uniforms.uWindStrength = uWind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 fWorld = vec4(0.0, 0.0, 0.0, 1.0);
         #ifdef USE_INSTANCING
           fWorld = instanceMatrix * fWorld;
         #endif
         float fGust = sin(uWindTime * 1.35 + fWorld.x * 0.06 + fWorld.z * 0.05 + position.y * 0.35);
         float fMask = clamp(length(position.xz) * 0.28, 0.0, 1.0);
         transformed.x += fGust * ${amp.toFixed(3)} * fMask * uWindStrength;
         transformed.y += cos(uWindTime * 1.9 + fWorld.z * 0.09) * ${(amp * 0.45).toFixed(3)} * fMask * uWindStrength;
        `
      );
  };
}

// Sculpted angular fractured granite boulder with moss-tinted top faces (detail=2 is 4x lighter & sharper!)
function createRealisticBoulderGeo() {
  const geo = new THREE.IcosahedronGeometry(1.65, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // Angular geological ridges + strata ledges
    const n1 = Math.sin(x * 1.45 + z * 1.1) * Math.cos(y * 1.65 - x * 0.9);
    const n2 = Math.abs(Math.sin(x * 2.8 - y * 2.2 + z * 2.4)) * 0.42 - 0.16;
    const strata = Math.floor(y * 2.1) * 0.05;
    const d = 1.0 + n1 * 0.22 + n2 * 0.2 + strata;
    if (y < -0.65) y *= 0.62;
    pos.setXYZ(i, x * d, y * d * 0.84, z * d);
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  const rockCol = new THREE.Color(0x9a968e);
  const mossCol = new THREE.Color(0x4c5e34);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    const mossMix = THREE.MathUtils.clamp((ny - 0.54) * 2.1, 0, 0.72);
    c.lerpColors(rockCol, mossCol, mossMix);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return geo;
}

// Grounded wildflower clump geometry (green stem + 3-petal blossom head so flowers never float!)
function createFlowerClumpGeo() {
  const positions = [];
  const colors = [];
  const indices = [];
  const stemCol = new THREE.Color(0x3a5224);
  const headCol = new THREE.Color(0xffffff);
  let vOff = 0;

  const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, col) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
    indices.push(vOff, vOff + 1, vOff + 2);
    vOff += 3;
  };
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2 + 0.3;
    const ox = Math.cos(ang) * 0.16, oz = Math.sin(ang) * 0.16;
    const h = 0.42 + s * 0.09;
    // Narrow tapered stem
    pushTri(ox - 0.025, 0, oz, ox + 0.025, 0, oz, ox, h, oz, stemCol);
    // Tiny angled bloom triangle cup (gets tinted by instanceColor)
    for (let p = 0; p < 4; p++) {
      const pa = (p / 4) * Math.PI * 2;
      const p1x = ox + Math.cos(pa) * 0.14, p1z = oz + Math.sin(pa) * 0.14;
      const p2x = ox + Math.cos(pa + 1.1) * 0.14, p2z = oz + Math.sin(pa + 1.1) * 0.14;
      pushTri(ox, h - 0.03, oz, p1x, h + 0.06, p1z, p2x, h + 0.06, p2z, headCol);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Tapered bark trunk with realistic flared roots
function createRootedTrunkGeo(topR, botR, height) {
  const geo = new THREE.CylinderGeometry(topR, botR * 1.25, height, 9, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = (y + height * 0.5) / height;
    const flare = Math.pow(1 - t, 3.0) * 0.42;
    const bend = Math.sin(t * 2.6) * 0.12;
    const ang = Math.atan2(z, x);
    const buttress = 1.0 + flare * (0.65 + 0.35 * Math.sin(ang * 5.0));
    pos.setXYZ(i, x * buttress + bend, y, z * buttress);
  }
  geo.computeVertexNormals();
  return geo;
}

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
         float gust = sin(uWindTime * 2.0 + worldRef.x * 0.09 + worldRef.z * 0.07)
                    + 0.42 * cos(uWindTime * 3.1 + worldRef.z * 0.19);
         transformed.x += gust * 0.16 * bend * uWindStrength;
         transformed.z += gust * 0.1 * bend * uWindStrength;
        `
      );
  };
}

function createFireMesh(uTime, scale = 1.0) {
  const group = new THREE.Group();
  const flameMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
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
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float n = noise(vec2(vUv.x * 5.0, vUv.y * 4.5 - uTime * 3.8));
        float dx = abs(vUv.x - 0.5) * 2.0;
        float shape = (1.0 - smoothstep(0.0, 1.0 - vUv.y * 0.72, dx + (n - 0.5) * 0.35)) * (1.0 - pow(vUv.y, 1.6));
        vec3 col = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.78, 0.14), clamp(shape * 1.45, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.98, 0.78), smoothstep(0.68, 0.95, shape));
        gl_FragColor = vec4(col, smoothstep(0.18, 0.55, shape * (1.0 - pow(max(vUv.y, 0.0001), 1.6))));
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

  const clearLandmarkZones = (x, z) => {
    if (Math.hypot(x - LIGHTHOUSE_POS.x, z - LIGHTHOUSE_POS.z) < 28) return false;
    if (Math.hypot(x - TEMPLE_POS.x, z - TEMPLE_POS.z) < 26) return false;
    if (Math.hypot(x - VILLAGE_POS.x, z - VILLAGE_POS.z) < 38) return false;
    if (Math.hypot(x - WINDMILL_POS.x, z - WINDMILL_POS.z) < 24) return false;
    if (Math.hypot(x - WATCHTOWER_POS.x, z - WATCHTOWER_POS.z) < 22) return false;
    if (Math.hypot(x - 0, z - 164) < 18) return false;
    if (Math.hypot(x - 0, z - 176) < 24) return false;
    if (Math.hypot(x - CAMPFIRE_POS.x, z - CAMPFIRE_POS.z) < 15) return false;
    if (Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z) < 20) return false;
    return true;
  };

  // Shared photoreal PBR materials (albedo + normal + roughness!)
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    normalMap: barkPBR.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: barkPBR.roughnessMap,
    roughness: 1.0,
  });

  // --- 1. REALISTIC EVERGREEN PINE TREES (Root-flared bark trunks + 6 layered needle spray cards + customDepthMaterial + SOLID COLLIDERS!) ---
  const pineSpots = poissonScatter(rand, 320, 5200, 960, 17.0, (x, z, y) =>
    y > 7.5 && y < 32.0 && clearLandmarkZones(x, z)
  );
  const pineTrunkGeo = createRootedTrunkGeo(0.18, 0.48, 8.6);
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, pineSpots.length);
  pineTrunks.frustumCulled = false;
  pineTrunks.castShadow = true;
  pineTrunks.receiveShadow = true;

  const pineSprayMat = new THREE.MeshStandardMaterial({
    map: pineFrondTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.86,
  });
  applyFoliageWindShader(pineSprayMat, uTime, uWind, 0.14);
  const pineDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: pineFrondTex,
    alphaTest: 0.4,
  });
  const pineSprayGeo = createPineBoughTierGeo();

  const pineSprays = new THREE.InstancedMesh(pineSprayGeo, pineSprayMat, pineSpots.length * 7);
  pineSprays.customDepthMaterial = pineDepthMat;
  pineSprays.frustumCulled = false;
  pineSprays.castShadow = true;
  pineSprays.receiveShadow = true;

  let psIdx = 0;
  pineSpots.forEach((p, i) => {
    const s = 0.88 + rand() * 0.72;
    const rot = rand() * Math.PI * 2;
    dummy.position.set(p.x, p.y + 3.8 * s - 0.5, p.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);

    // SOLID TREE TRUNK COLLIDER (stops walking through trees!)
    colliders.push({ x: p.x, z: p.z, r: 0.8 * s });

    const tiers = [
      { h: 2.9, sc: 1.32, tilt: 0.08 },
      { h: 4.0, sc: 1.16, tilt: -0.06 },
      { h: 5.0, sc: 1.0, tilt: 0.07 },
      { h: 6.0, sc: 0.84, tilt: -0.06 },
      { h: 6.9, sc: 0.68, tilt: 0.05 },
      { h: 7.7, sc: 0.5, tilt: -0.04 },
      { h: 8.4, sc: 0.34, tilt: 0.0 },
    ];
    tiers.forEach((t, ti) => {
      dummy.position.set(p.x, p.y + t.h * s, p.z);
      dummy.rotation.set(t.tilt, rot + ti * 1.12, t.tilt * 0.7);
      dummy.scale.set(s * t.sc, s * t.sc, s * t.sc);
      dummy.updateMatrix();
      pineSprays.setMatrixAt(psIdx++, dummy.matrix);
    });
  });
  pineSprays.count = psIdx;
  scene.add(pineTrunks, pineSprays);

  // --- 2. REALISTIC BROADLEAF OAK TREES (Flared trunk + 4 asymmetric limbs + 8 alpha-cutout leaf cards + customDepthMaterial + SOLID COLLIDERS!) ---
  const oakSpots = poissonScatter(rand, 155, 4000, 940, 20.0, (x, z, y) =>
    y > 2.8 && y < 19.5 && clearLandmarkZones(x, z)
  );
  const oakTrunkGeo = createRootedTrunkGeo(0.28, 0.56, 4.8);
  const limbGeo = new THREE.CylinderGeometry(0.08, 0.22, 3.8, 6);
  limbGeo.translate(0, 1.8, 0);

  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakSpots.length);
  const oakLimbs = new THREE.InstancedMesh(limbGeo, trunkMat, oakSpots.length * 4);
  oakTrunks.frustumCulled = oakLimbs.frustumCulled = false;
  oakTrunks.castShadow = oakLimbs.castShadow = true;

  const oakLeafMat = new THREE.MeshStandardMaterial({
    map: leafCardTex,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  applyFoliageWindShader(oakLeafMat, uTime, uWind, 0.18);
  const oakDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: leafCardTex,
    alphaTest: 0.4,
  });
  const oakCardGeo = createOakClusterGeo();
  const oakLeaves = new THREE.InstancedMesh(oakCardGeo, oakLeafMat, oakSpots.length * 5);
  oakLeaves.customDepthMaterial = oakDepthMat;
  oakLeaves.frustumCulled = false;
  oakLeaves.castShadow = true;
  oakLeaves.receiveShadow = true;

  let limbIdx = 0, leafIdx = 0;
  const leafCol = new THREE.Color();
  oakSpots.forEach((p, i) => {
    const s = 0.9 + rand() * 0.65;
    const rot = rand() * Math.PI * 2;
    dummy.position.set(p.x, p.y + 1.9 * s - 0.45, p.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(i, dummy.matrix);

    // SOLID OAK TRUNK COLLIDER!
    colliders.push({ x: p.x, z: p.z, r: 0.92 * s });

    for (let b = 0; b < 4; b++) {
      const a = rot + (b / 4) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const tilt = 0.56 + rand() * 0.25;
      dummy.position.set(p.x, p.y + 3.4 * s, p.z);
      dummy.rotation.set(Math.cos(a) * tilt, a, Math.sin(a) * tilt);
      dummy.scale.set(s, s * (0.88 + rand() * 0.25), s);
      dummy.updateMatrix();
      oakLimbs.setMatrixAt(limbIdx++, dummy.matrix);

      // Volumetric multi-card leafy cluster at each limb tip (spherical normals!)
      const lx = p.x + Math.sin(a) * (1.85 + rand() * 0.45) * s;
      const lz = p.z + Math.cos(a) * (1.85 + rand() * 0.45) * s;
      dummy.position.set(lx, p.y + (5.2 + b * 0.28) * s, lz);
      dummy.rotation.set((rand() - 0.5) * 0.35, a + 0.5, (rand() - 0.5) * 0.35);
      dummy.scale.setScalar(s * (0.95 + rand() * 0.28));
      dummy.updateMatrix();
      oakLeaves.setMatrixAt(leafIdx, dummy.matrix);
      leafCol.setHSL(0.24 + (rand() - 0.5) * 0.04, 0.14 + rand() * 0.08, 0.86 + rand() * 0.14);
      oakLeaves.setColorAt(leafIdx++, leafCol);
    }
    // Central upper crown cluster to close the canopy apex naturally
    dummy.position.set(p.x, p.y + 6.95 * s, p.z);
    dummy.rotation.set((rand() - 0.5) * 0.2, rot + 0.9, (rand() - 0.5) * 0.2);
    dummy.scale.setScalar(s * 1.15);
    dummy.updateMatrix();
    oakLeaves.setMatrixAt(leafIdx, dummy.matrix);
    leafCol.setHSL(0.25 + (rand() - 0.5) * 0.03, 0.12 + rand() * 0.08, 0.92 + rand() * 0.08);
    oakLeaves.setColorAt(leafIdx++, leafCol);
  });
  oakLimbs.count = limbIdx;
  oakLeaves.count = leafIdx;
  if (oakLeaves.instanceColor) oakLeaves.instanceColor.needsUpdate = true;
  scene.add(oakTrunks, oakLimbs, oakLeaves);

  // --- 3. NATURAL EARTHY MEADOW GRASS (25,200 blades, organic color variation!) ---
  const grassGeo = createGrassClumpGeo();
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  applyGrassWindShader(grassMat, uTime, uWind);

  const grassCount = 3600;
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassMesh.frustumCulled = false;
  grassMesh.receiveShadow = true;

  const gPatchCol = new THREE.Color();
  let gIdx = 0;
  const addGrassCluster = (cx, cz, radius, target) => {
    for (let i = 0; i < target * 4 && gIdx < grassCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const y = getTerrainHeight(x, z);
      if (y < 2.2 || y > 22.0) continue;
      const s = 0.78 + rand() * 0.9;
      dummy.position.set(x, y - 0.08, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
      dummy.scale.set(s * 1.15, s, s * 1.15);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(gIdx, dummy.matrix);
      // Organic dry-wheat vs damp-olive variation!
      gPatchCol.setHSL(0.2 + (rand() - 0.5) * 0.08, 0.28 + rand() * 0.18, 0.72 + rand() * 0.28);
      grassMesh.setColorAt(gIdx++, gPatchCol);
    }
  };
  addGrassCluster(0, 160, 62, 460);
  addGrassCluster(CAMPFIRE_POS.x, CAMPFIRE_POS.z, 48, 300);
  addGrassCluster(VILLAGE_POS.x, VILLAGE_POS.z, 68, 360);
  addGrassCluster(WINDMILL_POS.x, WINDMILL_POS.z, 56, 320);
  addGrassCluster(TEMPLE_POS.x, TEMPLE_POS.z, 62, 340);
  addGrassCluster(-186, 118, 60, 260);
  addGrassCluster(0, 0, 440, grassCount - gIdx);
  grassMesh.count = gIdx;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  // --- 4. NATURAL STEMMED FLOWER PATCHES, REEDS, MUSHROOMS & WILDLIFE ---
  const flowerCount = 460;
  const flowerGeo = createFlowerClumpGeo();
  const flowerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: THREE.DoubleSide });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  flowerMesh.frustumCulled = false;
  const palette = [0xe8c56b, 0xd46b82, 0xe8e1d5, 0xa18cc4, 0xd8a86b, 0xd98fa6];
  let flIdx = 0;
  for (let p = 0; p < 28 && flIdx < flowerCount; p++) {
    const px = (rand() - 0.5) * 440, pz = (rand() - 0.5) * 440;
    const py = getTerrainHeight(px, pz);
    if (py < 2.8 || py > 21.0) continue;
    const patchColor = new THREE.Color(palette[p % palette.length]);
    for (let k = 0; k < 16 && flIdx < flowerCount; k++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 7.5;
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      const y = getTerrainHeight(x, z);
      if (y < 2.6) continue;
      const s = 0.8 + rand() * 0.65;
      dummy.position.set(x, y - 0.04, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(flIdx, dummy.matrix);
      flowerMesh.setColorAt(flIdx++, patchColor);
    }
  }
  flowerMesh.count = flIdx;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  scene.add(flowerMesh);

  // Forest mushroom clusters tucked in shaded meadows
  const mushGroup = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.88 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xa63c32, roughness: 0.68 });
  const mushStemGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.34, 6);
  const mushCapGeo = new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55);
  for (let i = 0; i < 24; i++) {
    const mx = (rand() - 0.5) * 260, mz = 60 + (rand() - 0.5) * 200;
    const my = getTerrainHeight(mx, mz);
    if (my < 3.5 || my > 20 || !clearLandmarkZones(mx, mz)) continue;
    const mg = new THREE.Group(); mg.position.set(mx, my, mz);
    for (let k = 0; k < 3; k++) {
      const sc = 0.7 + rand() * 0.65;
      const st = new THREE.Mesh(mushStemGeo, stemMat); st.position.set((k - 1) * 0.28, 0.17 * sc, (rand() - 0.5) * 0.2); st.scale.setScalar(sc);
      const cp = new THREE.Mesh(mushCapGeo, capMat); cp.position.set(st.position.x, 0.31 * sc, st.position.z); cp.scale.setScalar(sc);
      mg.add(st, cp);
    }
    mushGroup.add(mg);
  }
  scene.add(mushGroup);

  const reedCount = 120;
  const reedGeo = new THREE.CylinderGeometry(0.05, 0.08, 2.3, 5);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4c5e2c, roughness: 0.92 });
  const reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
  let rdIdx = 0;
  for (let i = 0; i < 1600 && rdIdx < reedCount; i++) {
    const x = (rand() - 0.5) * 520, z = (rand() - 0.5) * 520;
    const y = getTerrainHeight(x, z);
    if (y < -0.25 || y > 1.35) continue;
    dummy.position.set(x, y + 0.95, z);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI, (rand() - 0.5) * 0.2);
    dummy.scale.setScalar(0.8 + rand() * 0.65);
    dummy.updateMatrix();
    reedMesh.setMatrixAt(rdIdx++, dummy.matrix);
  }
  reedMesh.count = rdIdx;
  reedMesh.frustumCulled = false;
  scene.add(reedMesh);

  // Alpha-cutout woodland fern clusters around forests & boulders (rich ground cover!)
  const fernGeo = new THREE.PlaneGeometry(1.5, 1.35);
  fernGeo.translate(0, 0.52, 0);
  const fernMat = new THREE.MeshStandardMaterial({
    map: fernTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  applyFoliageWindShader(fernMat, uTime, uWind, 0.08);
  const fernDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: fernTex,
    alphaTest: 0.38,
  });
  const fernCount = 340;
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernCount * 2);
  fernMesh.customDepthMaterial = fernDepthMat;
  fernMesh.frustumCulled = false;
  fernMesh.receiveShadow = true;
  let fnIdx = 0;
  for (let i = 0; i < 2400 && fnIdx < fernCount * 2; i++) {
    const fx = (rand() - 0.5) * 440, fz = (rand() - 0.5) * 440;
    const fy = getTerrainHeight(fx, fz);
    if (fy < 3.0 || fy > 24.0 || !clearLandmarkZones(fx, fz)) continue;
    const sc = 0.72 + rand() * 0.78;
    const baseRot = rand() * Math.PI * 2;
    for (let k = 0; k < 2; k++) {
      dummy.position.set(fx, fy - 0.08, fz);
      dummy.rotation.set(0.32, baseRot + k * (Math.PI * 0.5), 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      fernMesh.setMatrixAt(fnIdx++, dummy.matrix);
    }
  }
  fernMesh.count = fnIdx;
  scene.add(fernMesh);

  // Coastal pebbles & river stones along beach/lagoon edge
  const pebbleGeo = new THREE.IcosahedronGeometry(0.32, 1);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x8a8376, roughness: 0.76 });
  const pebbleCount = 200;
  const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  let pbIdx = 0;
  for (let i = 0; i < 2600 && pbIdx < pebbleCount; i++) {
    const px = (rand() - 0.5) * 520, pz = (rand() - 0.5) * 520;
    const py = getTerrainHeight(px, pz);
    if (py < -0.1 || py > 2.4) continue;
    dummy.position.set(px, py + 0.05, pz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(0.7 + rand() * 1.4, 0.35 + rand() * 0.35, 0.7 + rand() * 1.3);
    dummy.updateMatrix();
    pebbleMesh.setMatrixAt(pbIdx++, dummy.matrix);
  }
  pebbleMesh.count = pbIdx;
  pebbleMesh.frustumCulled = false;
  scene.add(pebbleMesh);

  // Fallen mossy woodland logs for grounded storytelling detail
  const logGeo = new THREE.CylinderGeometry(0.26, 0.34, 4.4, 7);
  logGeo.rotateZ(Math.PI / 2);
  const fallenLogs = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const lx = (rand() - 0.5) * 320, lz = (rand() - 0.5) * 320;
    const ly = getTerrainHeight(lx, lz);
    if (ly < 4.5 || ly > 22 || !clearLandmarkZones(lx, lz)) continue;
    const lg = new THREE.Mesh(logGeo, trunkMat);
    lg.position.set(lx, ly + 0.22, lz);
    lg.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI, (rand() - 0.5) * 0.08);
    lg.castShadow = true; lg.receiveShadow = true;
    fallenLogs.add(lg);
  }
  scene.add(fallenLogs);

  // --- 5. PHOTOREAL SCULPTED STRATIFIED BOULDERS (+ SOLID COLLIDERS!) ---
  const rockSpots = poissonScatter(rand, 220, 3600, 720, 10.5, (x, z, y) => {
    if (y < -0.6 || y > 40 || !clearLandmarkZones(x, z)) return false;
    if (y > 6 && y < 20 && rand() < 0.6) return false;
    return true;
  });
  const rockGeo = createRealisticBoulderGeo();
  const rockMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: rockPBR.map,
    normalMap: rockPBR.normalMap,
    normalScale: new THREE.Vector2(2.0, 2.0),
    roughnessMap: rockPBR.roughnessMap,
    roughness: 1.0,
  });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rockMesh.frustumCulled = false;
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  rockSpots.forEach((p, i) => {
    const sx = 0.72 + rand() * 2.1;
    const sy = 0.48 + rand() * 1.15;
    const sz = 0.72 + rand() * 2.1;
    dummy.position.set(p.x, p.y + sy * 0.25 - 0.3, p.z);
    dummy.rotation.set(rand() * 0.35, rand() * Math.PI * 2, rand() * 0.35);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
    // SOLID BOULDER COLLIDER (stops walking through rocks!)
    colliders.push({ x: p.x, z: p.z, r: 1.44 * Math.max(sx, sz) });
  });
  scene.add(rockMesh);

  // Butterflies & Schooling Lagoon Koi Fish
  const butterflies = [];
  const bfCols = [0xff8fab, 0xffd166, 0x70e1f5, 0xc7a2ff];
  const bfWingGeo = new THREE.PlaneGeometry(0.28, 0.18);
  for (let i = 0; i < 24; i++) {
    const bg = new THREE.Group();
    const bMat = new THREE.MeshBasicMaterial({ color: bfCols[i % bfCols.length], side: THREE.DoubleSide });
    const wL = new THREE.Mesh(bfWingGeo, bMat); wL.position.x = -0.14;
    const wR = new THREE.Mesh(bfWingGeo, bMat); wR.position.x = 0.14;
    bg.add(wL, wR);
    const bx = (rand() - 0.5) * 140, bz = 110 + (rand() - 0.5) * 120;
    const by = Math.max(2.6, getTerrainHeight(bx, bz)) + 1.4;
    bg.position.set(bx, by, bz);
    bg.userData = { cx: bx, cy: by, cz: bz, r: 3 + rand() * 6, sp: 0.7 + rand() * 0.8, off: rand() * 6.28, wL, wR };
    scene.add(bg);
    butterflies.push(bg);
  }
  const fish = [];
  const fishGeo = new THREE.ConeGeometry(0.22, 0.78, 6);
  fishGeo.rotateX(Math.PI / 2);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xff8c42, emissive: 0x5c2200, emissiveIntensity: 0.3, roughness: 0.3 });
  for (let i = 0; i < 14; i++) {
    const fm = new THREE.Mesh(fishGeo, fishMat);
    // Keep Koi fish inside deep lagoon water (z >= 306) so they never swim under the sandy beach!
    fm.userData = { cx: 44, cz: 318, r: 6 + rand() * 10, sp: 0.4 + rand() * 0.45, off: rand() * 6.28, y: -0.45 - rand() * 0.4 };
    scene.add(fm);
    fish.push(fm);
  }

  // --- 6. HEALING SUNBERRY BUSHES ---
  const berries = [];
  const bushMat = new THREE.MeshStandardMaterial({ map: leafCardTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.86 });
  const berryGeo = new THREE.SphereGeometry(0.2, 8, 8);
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xd93a54, emissive: 0x52081c, emissiveIntensity: 0.55, roughness: 0.3 });
  const berrySpots = poissonScatter(rand, 18, 1200, 480, 26, (x, z, y) => y > 2.6 && y < 22);
  berrySpots.forEach((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, p.y + 0.55, p.z);
    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.55), bushMat);
      card.rotation.y = (k / 3) * Math.PI;
      g.add(card);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const b = new THREE.Mesh(berryGeo, berryMat);
      b.position.set(Math.cos(a) * 0.55, 0.15, Math.sin(a) * 0.55);
      g.add(b);
    }
    g.userData = { picked: false, respawn: 0 };
    scene.add(g);
    berries.push(g);
  });

  // --- 7. LANDMARKS: LIGHTHOUSE, TEMPLE ARCH, CAMPFIRE, WATERFALL, VILLAGE, WINDMILL, WATCHTOWER, PIER & SAILBOATS ---
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map, normalMap: stonePBR.normalMap, normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: stonePBR.roughnessMap, roughness: 1.0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodPBR.map, normalMap: woodPBR.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.9,
  });
  const redMat = new THREE.MeshPhysicalMaterial({ color: 0x8f2e24, roughness: 0.62, clearcoat: 0.25 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x222930, roughness: 0.35, metalness: 0.85 });
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffc857, emissiveIntensity: 1.5, roughness: 0.2 });

  const lh = new THREE.Group();
  const lhX = LIGHTHOUSE_POS.x, lhZ = LIGHTHOUSE_POS.z;
  lh.position.set(lhX, getTerrainHeight(lhX, lhZ), lhZ);
  colliders.push({ x: lhX, z: lhZ, r: 6.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 6.4, 4.2, 14), stoneMat); base.position.y = 2.1; base.castShadow = true; base.receiveShadow = true;
  const tower1 = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 5.1, 11, 14), stoneMat); tower1.position.y = 9.5; tower1.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 9, 14), redMat); stripe.position.y = 19.5; stripe.castShadow = true;
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.3, 1.4, 14), darkMetal); gallery.position.y = 24.6;
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.4, 12), lanternMat); lantern.position.y = 26.8;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 3.4, 14), redMat); cap.position.y = 30.2;
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.5, 6), darkMetal); flagPole.position.y = 34.0;
  const flagGeo = new THREE.PlaneGeometry(4.2, 1.5, 10, 2); flagGeo.translate(2.1, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: `uniform float uTime; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.z+=sin(uTime*5.2-uv.x*4.5)*0.36*uv.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader: `varying vec2 vUv; void main(){ gl_FragColor=vec4(mix(vec3(0.9,0.68,0.22),vec3(0.65,0.18,0.14),smoothstep(0.3,0.85,vUv.x)),1.0); }`,
  })); flag.position.set(0, 35.8, 0);
  const beamPivot = new THREE.Group(); beamPivot.position.y = 26.8;
  const beamGeo = new THREE.ConeGeometry(11, 78, 16, 1, true); beamGeo.rotateZ(-Math.PI / 2); beamGeo.translate(39, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const beam1 = new THREE.Mesh(beamGeo, beamMat); const beam2 = new THREE.Mesh(beamGeo, beamMat); beam2.rotation.y = Math.PI;
  beamPivot.add(beam1, beam2);
  lh.add(base, tower1, stripe, gallery, lantern, cap, flagPole, flag, beamPivot);
  scene.add(lh);

  const temple = new THREE.Group();
  const tx = TEMPLE_POS.x, tz = TEMPLE_POS.z;
  temple.position.set(tx, getTerrainHeight(tx, tz), tz);
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 14.0, 1.4, 8), stoneMat); platform.position.y = 0.7; platform.receiveShadow = true;
  temple.add(platform);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 8.8, pz = Math.sin(a) * 8.8;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 8.8, 8), stoneMat);
    pillar.position.set(px, 5.4, pz); pillar.castShadow = true; temple.add(pillar);
    colliders.push({ x: tx + px, z: tz + pz, r: 1.15 });
    if (i % 2 === 0) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.5, 0.9, 8), darkMetal);
      bowl.position.set(Math.cos(a) * 5.9, 1.7, Math.sin(a) * 5.9);
      const brazierFire = createFireMesh(uTime, 0.7); brazierFire.position.set(Math.cos(a) * 5.9, 2.0, Math.sin(a) * 5.9);
      temple.add(bowl, brazierFire);
    }
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.72, 6, 28), stoneMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 10.0; ring.castShadow = true;
  const templeGlowRingMat = new THREE.MeshBasicMaterial({ color: 0x4fd1c5, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
  const templeGlowRing = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.35, 8, 32), templeGlowRingMat);
  templeGlowRing.rotation.x = Math.PI / 2; templeGlowRing.position.y = 10.0;
  temple.add(ring, templeGlowRing);
  scene.add(temple);

  // Campfire + Smoke + Embers
  const campGroup = new THREE.Group();
  campGroup.position.set(CAMPFIRE_POS.x, getTerrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z), CAMPFIRE_POS.z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(rockGeo, rockMat); st.scale.setScalar(0.24);
    st.position.set(Math.cos(a) * 1.15, 0.16, Math.sin(a) * 1.15);
    campGroup.add(st);
  }
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.9, 6), woodMat);
    log.rotation.z = Math.PI / 2.2; log.rotation.y = (i / 3) * Math.PI; log.position.y = 0.22;
    campGroup.add(log);
  }
  campGroup.add(createFireMesh(uTime, 1.1));
  const fireLight = new THREE.PointLight(0xff8c38, 6.2, 28, 1.5); fireLight.position.y = 1.6; campGroup.add(fireLight);
  const emberCount = 38, emberPos = new Float32Array(emberCount * 3), emberSeeds = [];
  for (let i = 0; i < emberCount; i++) emberSeeds.push({ speed: 1.4 + rand() * 1.8, off: rand() * 4, r: 0.2 + rand() * 0.65, a: rand() * Math.PI * 2 });
  const emberGeo = new THREE.BufferGeometry(); emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  const emberPts = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffb347, size: 0.3, map: softSpriteTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  emberPts.frustumCulled = false;
  campGroup.add(emberPts);
  const smokeCount = 26, smokePos = new Float32Array(smokeCount * 3), smokeSeeds = [];
  for (let i = 0; i < smokeCount; i++) smokeSeeds.push({ sp: 0.9 + rand() * 0.8, off: rand() * 6, drift: (rand() - 0.5) * 1.4 });
  const smokeGeo = new THREE.BufferGeometry(); smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
  const smokePts = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ color: 0xc8ccd2, size: 3.4, map: softSpriteTex, transparent: true, opacity: 0.24, depthWrite: false }));
  smokePts.frustumCulled = false;
  campGroup.add(smokePts);
  scene.add(campGroup);

  // Waterfall + Mist
  const wfCurtainGeo = new THREE.PlaneGeometry(13, 22, 12, 20);
  const wfCurtain = new THREE.Mesh(wfCurtainGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.z+=(1.0-uv.y)*(1.0-uv.y)*3.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ float flow=vUv.y+uTime*1.65; float s1=sin(vUv.x*26.0+sin(flow*4.0))*0.5+0.5; float s2=cos(flow*16.0+vUv.x*12.0)*0.5+0.5; float foam=smoothstep(0.32,0.92,s1*s2); float bottom=smoothstep(0.0,0.28,vUv.y); float edge=smoothstep(0.0,0.14,min(vUv.x,1.0-vUv.x)); gl_FragColor=vec4(mix(vec3(0.42,0.72,0.82),vec3(0.92,0.96,0.98),foam*0.85+(1.0-bottom)*0.5),(0.58+foam*0.34)*edge); }`,
  }));
  wfCurtain.position.set(WATERFALL_POS.x, 16.5, WATERFALL_POS.z - 6.0);
  scene.add(wfCurtain);
  const mistCount = 68, mistPos = new Float32Array(mistCount * 3), mistSeeds = [];
  for (let i = 0; i < mistCount; i++) mistSeeds.push({ x: (rand() - 0.5) * 16, z: (rand() - 0.5) * 7, sp: 1.8 + rand() * 2.4, off: rand() * 5 });
  const mistGeo = new THREE.BufferGeometry(); mistGeo.setAttribute("position", new THREE.BufferAttribute(mistPos, 3));
  const mistPts = new THREE.Points(mistGeo, new THREE.PointsMaterial({ color: 0xe6f0f5, size: 7.5, map: softSpriteTex, transparent: true, opacity: 0.4, depthWrite: false }));
  mistPts.frustumCulled = false;
  scene.add(mistPts);

  // --- ENTERABLE HARBOR VILLAGE COTTAGES (Open doorways + Cozy Double Beds + Furniture!) ---
  const villageGroup = new THREE.Group();
  const beds = [];
  const interiorZones = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: stonePBR.map, normalMap: stonePBR.normalMap, color: 0xd9d0be, roughnessMap: stonePBR.roughnessMap, roughness: 1.0 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7d352a, roughness: 0.85 });
  const winGlowMat = new THREE.MeshStandardMaterial({ color: 0xffebb0, emissive: 0xffa834, emissiveIntensity: 1.4, roughness: 0.25 });
  const blanketCols = [0xc94f6e, 0x3b6fd8, 0x588157, 0xd48c45, 0x8b5fbf, 0x2b8c8e];
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf6f0e4, roughness: 0.9 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xebe3d3, roughness: 0.88 });
  const rugColors = [0x8c3a44, 0x385872, 0x4f6840, 0x8a6035, 0x5d4372, 0x2e6466];

  const cottageSpots = [
    { x: -18, z: -12, r: 0.3, name: "Rose Cottage" },
    { x: 14, z: -16, r: -0.4, name: "Lagoon Villa" },
    { x: -22, z: 14, r: 1.1, name: "Cedar Home" },
    { x: 18, z: 12, r: -1.2, name: "Sunset House" },
    { x: 2, z: -26, r: 0.0, name: "Meadow Suite" },
    { x: -4, z: 24, r: Math.PI, name: "Harbor Retreat" },
  ];
  cottageSpots.forEach((sp, idx) => {
    const cx = VILLAGE_POS.x + sp.x, cz = VILLAGE_POS.z + sp.z;
    const cy = getTerrainHeight(cx, cz);
    const house = new THREE.Group();
    house.position.set(cx, cy, cz);
    house.rotation.y = sp.r;

    const W = 9.6, D = 8.4, H = 5.4, T = 0.38;
    // Wooden interior floor + front stone doorstep (shifted clear of z-fighting!)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.24, D), woodMat);
    floor.position.y = 0.12; floor.receiveShadow = true;
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.1), stoneMat);
    step.position.set(0, 0.11, D * 0.5 + 0.56); step.receiveShadow = true;
    house.add(floor, step);

    // 4 real walls (side walls inset by T to eliminate corner z-fighting!) with WIDE 3.0m open doorway
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), wallMat);
    backWall.position.set(0, H * 0.5, -D * 0.5 + T * 0.5); backWall.castShadow = true; backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(T, H, D - 2 * T), wallMat);
    leftWall.position.set(-W * 0.5 + T * 0.5, H * 0.5, 0); leftWall.castShadow = true; leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(T, H, D - 2 * T), wallMat);
    rightWall.position.set(W * 0.5 - T * 0.5, H * 0.5, 0); rightWall.castShadow = true; rightWall.receiveShadow = true;
    const wingW = (W - 3.0) * 0.5;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(wingW, H, T), wallMat);
    frontL.position.set(-(1.5 + wingW * 0.5), H * 0.5, D * 0.5 - T * 0.5); frontL.castShadow = true; frontL.receiveShadow = true;
    const frontR = new THREE.Mesh(new THREE.BoxGeometry(wingW, H, T), wallMat);
    frontR.position.set(1.5 + wingW * 0.5, H * 0.5, D * 0.5 - T * 0.5); frontR.castShadow = true; frontR.receiveShadow = true;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.8, T), wallMat);
    lintel.position.set(0, H - 0.9, D * 0.5 - T * 0.5);
    // Wooden doorframe posts + porch lantern
    const dfL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.5), woodMat); dfL.position.set(-1.5, 1.8, D * 0.5 - 0.1);
    const dfR = dfL.clone(); dfR.position.x = 1.5;
    const dfTop = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.2, 0.5), woodMat); dfTop.position.set(0, 3.6, D * 0.5 - 0.1);
    const porchLamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.32), lanternMat);
    porchLamp.position.set(1.8, 3.4, D * 0.5 + 0.35);
    // Open hinged wooden door tucked inward against the frame
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.4, 0.16), woodMat);
    door.position.set(-1.45, 1.7, D * 0.5 - 1.0); door.rotation.y = Math.PI * 0.46;

    // Glowing windows + pitched roof + chimney
    const winL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.45), winGlowMat); winL.position.set(-3.1, 2.9, D * 0.5 - 0.12);
    const winR = winL.clone(); winR.position.x = 3.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.9, 4.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4; roof.position.y = H + 2.05; roof.castShadow = true;
    const chim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.6, 1.0), stoneMat); chim.position.set(2.8, H + 1.8, -1.5);
    house.add(backWall, leftWall, rightWall, frontL, frontR, lintel, dfL, dfR, dfTop, porchLamp, door, winL, winR, roof, chim);

    // --- COZY INTERIOR: DOUBLE BED, PILLOWS, BLANKET, RUG, NIGHTSTAND & LAMP ---
    const bedGroup = new THREE.Group();
    bedGroup.position.set(-1.9, 0.24, -1.95);
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.38, 3.1), woodMat);
    bedFrame.position.y = 0.22; bedFrame.castShadow = true;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.35, 0.18), woodMat);
    headboard.position.set(0, 0.68, -1.52);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.34, 2.9), mattressMat);
    mattress.position.y = 0.54;
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(2.48, 0.38, 1.95),
      new THREE.MeshStandardMaterial({ color: blanketCols[idx % blanketCols.length], roughness: 0.9 })
    );
    blanket.position.set(0, 0.56, 0.45);
    [-0.58, 0.58].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.58), pillowMat);
      pil.position.set(px, 0.78, -0.98);
      bedGroup.add(pil);
    });
    bedGroup.add(bedFrame, headboard, mattress, blanket);

    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.04, 3.2),
      new THREE.MeshStandardMaterial({ color: rugColors[idx % rugColors.length], roughness: 0.96 })
    );
    rug.position.set(0.8, 0.26, 0.8);
    const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.82, 0.9), woodMat);
    nightstand.position.set(0.05, 0.65, -2.9);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.55, 8), lanternMat);
    lampBase.position.set(0.05, 1.32, -2.9);
    const painting = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.4, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xe6a882, roughness: 0.5 })
    );
    painting.position.set(2.0, 2.9, -D * 0.5 + 0.45);
    house.add(bedGroup, rug, nightstand, lampBase, painting);
    if (idx === 0 || idx === 1) {
      const roomLight = new THREE.PointLight(0xffcb80, 3.8, 16, 1.5);
      roomLight.position.set(0, 3.6, -0.6);
      house.add(roomLight);
    }

    villageGroup.add(house);

    // Exact world-space wall colliders leaving the front doorway OPEN!
    const cosR = Math.cos(sp.r), sinR = Math.sin(sp.r);
    const toW = (lx, lz) => ({ x: cx + lx * cosR + lz * sinR, z: cz - lx * sinR + lz * cosR });
    // Back wall spheres
    [-3.6, -1.2, 1.2, 3.6].forEach((lx) => { const p = toW(lx, -D * 0.5 + 0.2); colliders.push({ x: p.x, z: p.z, r: 1.05 }); });
    // Left & right walls
    [-2.4, 0, 2.4].forEach((lz) => {
      const pl = toW(-W * 0.5 + 0.2, lz); colliders.push({ x: pl.x, z: pl.z, r: 1.05 });
      const pr = toW(W * 0.5 - 0.2, lz); colliders.push({ x: pr.x, z: pr.z, r: 1.05 });
    });
    // Front wall wings ONLY (3.0m center door gap matches physical doorframe cleanly!)
    [-3.15, 3.15].forEach((lx) => { const pf = toW(lx, D * 0.5 - 0.2); colliders.push({ x: pf.x, z: pf.z, r: 0.95 }); });

    const bedW = toW(-1.9, -1.95);
    beds.push({ x: bedW.x, y: cy + 0.96, z: bedW.z, rotY: sp.r, houseName: sp.name, cx, cz, hw: 4.5, hd: 3.9 });
    interiorZones.push({ x: cx, z: cz, r: sp.r, hw: 4.6, hd: 4.0 });
  });
  const well = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 1.4, 10), stoneMat);
  well.position.set(VILLAGE_POS.x, getTerrainHeight(VILLAGE_POS.x, VILLAGE_POS.z) + 0.7, VILLAGE_POS.z);
  villageGroup.add(well); colliders.push({ x: VILLAGE_POS.x, z: VILLAGE_POS.z, r: 2.3 });
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xb89948, roughness: 0.96 });
  [[-12, 4], [10, 6], [-10, -8]].forEach(([hx, hz]) => {
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.3, 10), hayMat);
    bale.rotation.z = Math.PI / 2;
    bale.position.set(VILLAGE_POS.x + hx, getTerrainHeight(VILLAGE_POS.x + hx, VILLAGE_POS.z + hz) + 0.72, VILLAGE_POS.z + hz);
    bale.castShadow = true; bale.receiveShadow = true; villageGroup.add(bale);
  });
  const fairyBulbs = [];
  for (let i = 0; i < 10; i++) {
    const t = i / 9, fx = VILLAGE_POS.x - 16 + t * 32, fz = VILLAGE_POS.z - 12 + Math.sin(t * Math.PI) * 5;
    const fy = getTerrainHeight(fx, fz) + 5.8 - Math.sin(t * Math.PI) * 1.1;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), lanternMat);
    bulb.position.set(fx, fy, fz); villageGroup.add(bulb);
    fairyBulbs.push({ mesh: bulb, baseY: fy, off: i * 0.6 });
  }
  scene.add(villageGroup);

  // Windmill + Watchtower + Stepping stones + Footbridge + Signpost + Driftwood/Shells
  const wmGroup = new THREE.Group();
  wmGroup.position.set(WINDMILL_POS.x, getTerrainHeight(WINDMILL_POS.x, WINDMILL_POS.z), WINDMILL_POS.z);
  const wmTower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 18, 10), wallMat); wmTower.position.y = 9; wmTower.castShadow = true;
  const wmCap = new THREE.Mesh(new THREE.ConeGeometry(3.8, 3.6, 10), roofMat); wmCap.position.y = 19.8;
  const sailPivot = new THREE.Group(); sailPivot.position.set(0, 15.2, 3.8);
  const sailClothMat = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 11.5, 0.28), woodMat); spar.position.y = 5.6;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 8.8), sailClothMat); cloth.position.set(1.25, 6.4, 0.12);
    arm.add(spar, cloth); sailPivot.add(arm);
  }
  wmGroup.add(wmTower, wmCap, sailPivot);
  colliders.push({ x: WINDMILL_POS.x, z: WINDMILL_POS.z, r: 5.2 });
  scene.add(wmGroup);

  const wtGroup = new THREE.Group();
  wtGroup.position.set(WATCHTOWER_POS.x, getTerrainHeight(WATCHTOWER_POS.x, WATCHTOWER_POS.z), WATCHTOWER_POS.z);
  const wtBase = new THREE.Mesh(new THREE.BoxGeometry(7.2, 19, 7.2), stoneMat); wtBase.position.y = 9.5; wtBase.castShadow = true;
  const wtTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.0, 8.8), stoneMat); wtTop.position.y = 19.8;
  const wtFire = createFireMesh(uTime, 1.3); wtFire.position.y = 20.8;
  wtGroup.add(wtBase, wtTop, wtFire); colliders.push({ x: WATCHTOWER_POS.x, z: WATCHTOWER_POS.z, r: 5.0 });
  scene.add(wtGroup);

  // Stepping stones, romantic lantern posts, couple bench, village gate, wooden bridge, signpost, driftwood & seashells
  const detailsGroup = new THREE.Group();
  for (let i = 0; i < 24; i++) {
    const t = i / 23, sx = THREE.MathUtils.lerp(0, TEMPLE_POS.x + 4, t) + Math.sin(t * 7) * 6, sz = THREE.MathUtils.lerp(160, TEMPLE_POS.z + 15, t);
    const sy = getTerrainHeight(sx, sz); if (sy < 0.8) continue;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.2, 7), stoneMat);
    stone.position.set(sx, sy + 0.04, sz); stone.receiveShadow = true; detailsGroup.add(stone);
    // Warm hanging trail lantern posts every 3rd stepping stone!
    if (i > 0 && i < 22 && i % 3 === 0) {
      const side = (i % 6 === 0) ? 2.4 : -2.4;
      const lx = sx + side, lz = sz;
      const ly = getTerrainHeight(lx, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 6), woodMat);
      post.position.set(lx, ly + 1.5, lz); post.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), woodMat);
      arm.position.set(lx - Math.sign(side) * 0.3, ly + 2.85, lz);
      const globe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), lanternMat);
      globe.position.set(lx - Math.sign(side) * 0.55, ly + 2.55, lz);
      detailsGroup.add(post, arm, globe);
    }
  }
  // Cozy Couple Bench beside Temple Arch overlooking the lagoon
  const benchX = TEMPLE_POS.x + 15.5, benchZ = TEMPLE_POS.z + 9.5;
  const benchY = getTerrainHeight(benchX, benchZ);
  const bench = new THREE.Group();
  bench.position.set(benchX, benchY, benchZ);
  bench.rotation.y = 0.5;
  const bSeat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.72), woodMat); bSeat.position.y = 0.58; bSeat.castShadow = true;
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.62, 0.1), woodMat); bBack.position.set(0, 0.98, -0.31); bBack.rotation.x = -0.14;
  [-1.1, 1.1].forEach((bx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.65), darkMetal); leg.position.set(bx, 0.29, 0);
    bench.add(leg);
  });
  bench.add(bSeat, bBack);
  detailsGroup.add(bench);

  // Harbor Village wooden entrance archway & rail fence
  const gateX = VILLAGE_POS.x, gateZ = VILLAGE_POS.z + 32;
  const gateY = getTerrainHeight(gateX, gateZ);
  [-3.2, 3.2].forEach((gx) => {
    const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 7), woodMat);
    gp.position.set(gateX + gx, gateY + 2.4, gateZ); gp.castShadow = true; detailsGroup.add(gp);
    for (let f = 1; f <= 2; f++) {
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.4, 6), woodMat);
      fp.position.set(gateX + gx + Math.sign(gx) * f * 2.8, getTerrainHeight(gateX + gx + Math.sign(gx) * f * 2.8, gateZ) + 0.7, gateZ);
      detailsGroup.add(fp);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.14), woodMat);
    rail.position.set(gateX + gx + Math.sign(gx) * 2.8, gateY + 1.0, gateZ);
    detailsGroup.add(rail);
  });
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.36, 0.36), woodMat);
  crossbar.position.set(gateX, gateY + 4.55, gateZ); detailsGroup.add(crossbar);
  const gLampL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.36), lanternMat); gLampL.position.set(gateX - 2.6, gateY + 4.0, gateZ);
  const gLampR = gLampL.clone(); gLampR.position.x = gateX + 2.6; detailsGroup.add(gLampL, gLampR);
  const bridge = new THREE.Group(); bridge.position.set(7, Math.max(4.6, getTerrainHeight(7, 52) + 1.2), 52); bridge.rotation.y = 0.2;
  for (let i = -8; i <= 8; i++) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 4.4), woodMat);
    pl.position.set(i * 1.35, Math.cos(i * 0.14) * 0.55, 0); pl.castShadow = true; pl.receiveShadow = true; bridge.add(pl);
  }
  [-2.0, 2.0].forEach((rz) => { const r = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.18, 0.18), woodMat); r.position.set(0, 1.35, rz); bridge.add(r); });
  detailsGroup.add(bridge);
  const sgY = getTerrainHeight(8, 152);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 6), woodMat); sp.position.set(8, sgY + 1.8, 152);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.12), woodMat); b1.position.set(7.5, sgY + 3.0, 152); b1.rotation.y = 0.4;
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.12), woodMat); b2.position.set(8.5, sgY + 2.4, 152); b2.rotation.y = -0.35;
  detailsGroup.add(sp, b1, b2);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xebd9cc, roughness: 0.35 });
  for (let i = 0; i < 18; i++) {
    const lx = (rand() - 0.5) * 260, lz = 130 + (rand() - 0.5) * 160, ly = getTerrainHeight(lx, lz);
    if (ly < 0.3 || ly > 2.2) continue;
    if (i < 7) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.4, 6), woodMat);
      log.position.set(lx, ly + 0.15, lz); log.rotation.set(Math.PI / 2, rand() * Math.PI, 0.1); log.castShadow = true; detailsGroup.add(log);
    } else {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 5), shellMat); sh.scale.set(1.2, 0.45, 0.9); sh.position.set(lx, ly + 0.08, lz); detailsGroup.add(sh);
    }
  }
  scene.add(detailsGroup);

  // Pier & 2 Sailboats
  const pier = new THREE.Group(); pier.position.set(40, 0.95, 276);
  for (let i = 0; i < 16; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 1.25), woodMat);
    plank.position.set(0, 0, i * 1.45); plank.castShadow = true; plank.receiveShadow = true; pier.add(plank);
    if (i % 4 === 0) {
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 5.2, 6), woodMat); pL.position.set(-2, -2, i * 1.45);
      const pR = pL.clone(); pR.position.x = 2; pier.add(pL, pR);
      if (i === 12) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 6), woodMat); post.position.set(2, 1.1, i * 1.45);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), lanternMat); lamp.position.set(2, 2.35, i * 1.45);
        pier.add(post, lamp);
      }
    }
  }
  scene.add(pier);
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 6.2), woodMat); hull.castShadow = true;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.8, 8), woodMat); mast.position.set(0, 4.1, 0.2);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.4), sailClothMat); sail.position.set(0, 4.8, -0.4); sail.rotation.y = 0.25;
  boat.add(hull, mast, sail); boat.position.set(46, 0.25, 310); scene.add(boat);
  const boat2 = boat.clone(); boat2.position.set(180, 0.25, 248); boat2.rotation.y = 0.8; scene.add(boat2);

  // Seagulls, Fireflies, Dust Motes & Rain
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xeff3f6, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, -0.4, 2.0, 0.14, 0.2, 0, 0, 0.5]), 3));
  for (let i = 0; i < 22; i++) {
    const g = new THREE.Group();
    const l = new THREE.Mesh(wingGeo, birdMat), r = new THREE.Mesh(wingGeo, birdMat); r.scale.x = -1; g.add(l, r);
    g.userData = { radius: 45 + rand() * 145, speed: 0.16 + rand() * 0.22, angle: rand() * Math.PI * 2, height: 36 + rand() * 34, cx: (rand() - 0.5) * 140, cz: (rand() - 0.5) * 140, flapOffset: rand() * Math.PI * 2, left: l, right: r };
    scene.add(g); birds.push(g);
  }
  const ffCount = 180, ffPos = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) { const x = (rand() - 0.5) * 520, z = (rand() - 0.5) * 520; ffPos[i * 3] = x; ffPos[i * 3 + 1] = Math.max(2, getTerrainHeight(x, z)) + 1.5 + rand() * 5.2; ffPos[i * 3 + 2] = z; }
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ color: 0xffe47a, size: 1.6, map: softSpriteTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  scene.add(new THREE.Points(ffGeo, ffMat));

  const moteCount = 120, motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) { motePos[i * 3] = (rand() - 0.5) * 95; motePos[i * 3 + 1] = 3 + rand() * 20; motePos[i * 3 + 2] = (rand() - 0.5) * 95; }
  const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({ color: 0xfff5cc, size: 0.78, map: softSpriteTex, transparent: true, opacity: 0.35, depthWrite: false });
  const motes = new THREE.Points(moteGeo, moteMat); scene.add(motes);

  const rainCount = 1000, rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) { rainPos[i * 3] = (rand() - 0.5) * 105; rainPos[i * 3 + 1] = rand() * 48; rainPos[i * 3 + 2] = (rand() - 0.5) * 105; }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({ color: 0xc2e2f8, size: 0.6, transparent: true, opacity: 0, depthWrite: false });
  const rainSystem = new THREE.Points(rainGeo, rainMat); scene.add(rainSystem);

  // 12 Collectible Solar Relics
  const relics = [];
  const relicGeo = new THREE.OctahedronGeometry(1.25, 0);
  const ringGeo = new THREE.TorusGeometry(2.05, 0.085, 8, 24);
  const pillarBeamGeo = new THREE.CylinderGeometry(0.18, 0.6, 38, 8, 1, true);
  LANDMARKS.forEach((lm, idx) => {
    const g = new THREE.Group();
    // Offset relics that would otherwise spawn INSIDE solid Well (2), Windmill (4), Watchtower (8), Lighthouse (last)!
    let ox = 0, oz = 0;
    if (idx === 2) { ox = 0; oz = 6; }
    else if (idx === 4) { ox = 0; oz = 9; }
    else if (idx === 8) { ox = 8; oz = 7; }
    else if (idx === LANDMARKS.length - 1) { ox = -12; oz = 12; }
    const rx = lm.x + ox;
    const rz = lm.z + oz;
    const ry = Math.max(1.8, getTerrainHeight(rx, rz)) + 2.3;
    g.position.set(rx, ry, rz);
    const crystal = new THREE.Mesh(relicGeo, new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffa600, emissiveIntensity: 1.9, roughness: 0.12, metalness: 0.55 }));
    const halo = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfff0a3, transparent: true, opacity: 0.78 }));
    const beam = new THREE.Mesh(pillarBeamGeo, new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.position.y = 18;
    g.add(crystal, halo, beam);
    g.userData = { baseY: ry, name: lm.name, stage: lm.stage, collected: false, crystal, halo, beam, x: rx, z: rz };
    scene.add(g); relics.push(g);
  });

  return {
    relics,
    berries,
    colliders,
    beds,
    interiorZones,
    update(time, dt, lightPresetName, playerPos, isRaining, templeIgnited = false) {
      uTime.value = time;
      uWind.value = isRaining ? 2.1 : 1.0;

      beamPivot.rotation.y += dt * 0.55;
      sailPivot.rotation.z -= dt * 0.42;
      const isNight = lightPresetName === "night", isGolden = lightPresetName === "golden";
      beamMat.opacity = isNight ? 0.36 : isGolden ? 0.22 : 0.12;
      lanternMat.emissiveIntensity = isNight ? 3.5 : isGolden ? 2.2 : 1.1;
      winGlowMat.emissiveIntensity = isNight ? 2.8 : isGolden ? 1.8 : 0.4;
      ffMat.opacity = isNight ? 0.92 : isGolden ? 0.45 : 0.0;
      moteMat.opacity = isRaining ? 0 : isNight ? 0.12 : 0.35;
      templeGlowRingMat.opacity = templeIgnited ? (0.45 + 0.22 * Math.sin(time * 3.5)) : 0.12;
      fireLight.intensity = 5.4 + Math.sin(time * 13) * 1.1 + Math.cos(time * 23) * 0.7;

      const ep = emberGeo.attributes.position.array;
      for (let i = 0; i < emberCount; i++) {
        const s = emberSeeds[i], t = ((time * s.sp + s.off) % 3.2) / 3.2;
        ep[i * 3] = Math.cos(s.a + time * 1.4) * (s.r + t * 0.8);
        ep[i * 3 + 1] = 0.5 + t * 4.5;
        ep[i * 3 + 2] = Math.sin(s.a + time * 1.4) * (s.r + t * 0.8);
      }
      emberGeo.attributes.position.needsUpdate = true;

      const smP = smokeGeo.attributes.position.array;
      for (let i = 0; i < smokeCount; i++) {
        const s = smokeSeeds[i], t = ((time * s.sp + s.off) % 5.5) / 5.5;
        smP[i * 3] = Math.sin(time * 0.8 + s.off) * (0.4 + t * 1.4) + s.drift * t;
        smP[i * 3 + 1] = 1.6 + t * 8.2;
        smP[i * 3 + 2] = Math.cos(time * 0.6 + s.off) * (0.4 + t * 1.4);
      }
      smokeGeo.attributes.position.needsUpdate = true;

      for (const fb of fairyBulbs) fb.mesh.position.y = fb.baseY + Math.sin(time * 1.6 + fb.off) * 0.14;

      const mp = mistGeo.attributes.position.array;
      for (let i = 0; i < mistCount; i++) {
        const s = mistSeeds[i], t = ((time * s.sp + s.off) % 4.0) / 4.0;
        mp[i * 3] = WATERFALL_POS.x + s.x + Math.sin(time + s.off) * 1.2;
        mp[i * 3 + 1] = 7.0 + t * 8.5;
        mp[i * 3 + 2] = WATERFALL_POS.z - 2.6 + s.z + t * 4.0;
      }
      mistGeo.attributes.position.needsUpdate = true;

      for (const b of berries) {
        if (b.userData.picked) {
          b.userData.respawn -= dt;
          if (b.userData.respawn <= 0) { b.userData.picked = false; b.visible = true; }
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

      boat.position.y = 0.25 + Math.sin(time * 1.8) * 0.16; boat.rotation.z = Math.sin(time * 1.4) * 0.045;
      boat2.position.y = 0.25 + Math.cos(time * 1.6) * 0.16; boat2.rotation.z = Math.cos(time * 1.3) * 0.045;

      for (const b of birds) {
        const d = b.userData; d.angle += d.speed * dt;
        b.position.set(d.cx + Math.cos(d.angle) * d.radius, d.height + Math.sin(time * 0.7 + d.flapOffset) * 2.2, d.cz + Math.sin(d.angle) * d.radius);
        b.rotation.y = -d.angle;
        const flap = Math.sin(time * 7.5 + d.flapOffset) * 0.45;
        d.left.rotation.z = flap; d.right.rotation.z = -flap;
      }
      for (const bf of butterflies) {
        const d = bf.userData, a = time * d.sp + d.off;
        bf.position.set(d.cx + Math.cos(a) * d.r, d.cy + Math.sin(time * 2.4 + d.off) * 0.6, d.cz + Math.sin(a) * d.r);
        bf.rotation.y = -a;
        const flap = Math.sin(time * 16 + d.off) * 0.9;
        d.wL.rotation.y = flap; d.wR.rotation.y = -flap;
      }
      for (const fm of fish) {
        const d = fm.userData, a = time * d.sp + d.off;
        fm.position.set(d.cx + Math.cos(a) * d.r, d.y, d.cz + Math.sin(a) * d.r);
        fm.rotation.y = -a;
      }
      for (const r of relics) {
        if (r.userData.collected) continue;
        r.position.y = r.userData.baseY + Math.sin(time * 2.4 + r.userData.x) * 0.45;
        r.userData.crystal.rotation.y = time * 1.4;
        r.userData.halo.rotation.x = time * 0.9; r.userData.halo.rotation.y = time * 1.1;
      }
    },
  };
}
