// 4 Unique Romantic Biome Worlds that swap seamlessly in real time (zero reload!):
// 1. solaris   -> Tropical Sunlit Island Archipelago (default)
// 2. sakura    -> Dreamy Pink Cherry Blossom & Rainbow Flower Garden
// 3. aurora    -> Magical Crystal Ice Paradise with Northern Lights & Falling Snow
// 4. santorini -> Golden-Amber Sunset Beach Love Resort with Fairy-Light Pergola
import * as THREE from "three";
import { TEMPLE_POS, getTerrainHeight, mulberry32 } from "./noise.js";
import { createSoftParticleTexture } from "./textures.js";

export const BIOMES = {
  solaris: {
    name: "🌴 Solaris Island",
    skyTop: 0x2268c2,
    skyHorizon: 0xbde2f8,
    fogColor: 0xb8dcf2,
    sunColor: 0xfff5d8,
    waterShallow: 0x25bfb8,
    waterDeep: 0x093f68,
    particleType: "none",
    toast: "🌴 Solaris Island — Tropical Archipelago",
  },
  sakura: {
    name: "🌸 Sakura Garden",
    skyTop: 0x8d6cb8,
    skyHorizon: 0xffc7dc,
    fogColor: 0xf7cddf,
    sunColor: 0xffe4ed,
    waterShallow: 0xf4a8c4,
    waterDeep: 0x4c488a,
    particleType: "petals",
    toast: "🌸 Sakura Flower Garden — Dreamy Blossom Valley!",
  },
  aurora: {
    name: "❄️ Aurora Ice World",
    skyTop: 0x071933,
    skyHorizon: 0x285678,
    fogColor: 0x1a3b5c,
    sunColor: 0xaef4ff,
    waterShallow: 0x7cd8f7,
    waterDeep: 0x0f3252,
    particleType: "snow",
    toast: "❄️ Aurora Ice Paradise — Northern Lights & Snow!",
  },
  santorini: {
    name: "🌅 Sunset Resort",
    skyTop: 0x3b2c63,
    skyHorizon: 0xff9b66,
    fogColor: 0xf0a070,
    sunColor: 0xffb366,
    waterShallow: 0x2fa8b8,
    waterDeep: 0x172b54,
    particleType: "sparkles",
    toast: "🌅 Santorini Sunset Resort — Golden Love Pier!",
  },
};

export function createBiomeWorlds(scene) {
  const rand = mulberry32(777);
  const softTex = createSoftParticleTexture();

  // --- WORLD 2: SAKURA FLOWER GARDEN (Cherry Blossoms, Rose Arch Tunnel, Flowerbeds, Paper Lanterns) ---
  const sakuraGroup = new THREE.Group();
  sakuraGroup.visible = false;

  const sakuraTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2f2e, roughness: 0.92 });
  const sakuraPinkMat = new THREE.MeshStandardMaterial({ color: 0xffa6c9, emissive: 0x5c1836, emissiveIntensity: 0.22, roughness: 0.78 });
  const sakuraDeepMat = new THREE.MeshStandardMaterial({ color: 0xff77aa, emissive: 0x4f122d, emissiveIntensity: 0.2, roughness: 0.8 });
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffd1e8, emissive: 0xff6b9d, emissiveIntensity: 1.8, roughness: 0.3 });

  // Place lush glowing cherry blossom trees around Sunlit Cove & Temple Arch!
  const treeSpots = [
    { x: -16, z: 152 }, { x: 18, z: 152 }, { x: -24, z: 128 }, { x: 26, z: 128 },
    { x: -14, z: 102 }, { x: 16, z: 102 }, { x: -48, z: -22 }, { x: -14, z: -48 },
    { x: -48, z: -48 }, { x: -10, z: -18 }, { x: 32, z: -10 }, { x: -28, z: 24 },
    { x: 12, z: 42 },   { x: -34, z: 62 },  { x: 40, z: 80 },   { x: -12, z: 170 },
  ];
  treeSpots.forEach((sp, i) => {
    const ty = getTerrainHeight(sp.x, sp.z);
    if (ty < 0.8) return;
    const t = new THREE.Group();
    t.position.set(sp.x, ty - 0.3, sp.z);
    const s = 1.0 + (i % 3) * 0.22;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 5.2, 8), sakuraTrunkMat);
    trunk.position.y = 2.5; trunk.castShadow = true;
    const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 2), sakuraPinkMat);
    c1.position.set(0, 5.8, 0); c1.scale.set(1.25, 0.72, 1.25); c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), sakuraDeepMat);
    c2.position.set(1.9, 5.2, 1.1); c2.scale.set(1.1, 0.7, 1.1);
    const c3 = c2.clone(); c3.position.set(-1.8, 5.3, -1.0);
    t.add(trunk, c1, c2, c3);
    t.scale.setScalar(s);
    sakuraGroup.add(t);
  });

  // Glowing Heart-Shaped Rose Arch Tunnel near Spawn (instant wow moment!)
  const archCols = [0xff6b9d, 0xff9ec2, 0xff4d7d];
  for (let i = 0; i < 6; i++) {
    const z = 148 - i * 4.5;
    const y = getTerrainHeight(0, z);
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.42, 8, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: archCols[i % 3], emissive: 0x6b1436, emissiveIntensity: 0.45, roughness: 0.65 })
    );
    arch.position.set(0, y + 0.4, z);
    sakuraGroup.add(arch);

    // Hanging glowing paper lanterns along tunnel
    [-3.6, 3.6].forEach((lx) => {
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), lanternMat);
      lan.position.set(lx, y + 3.2, z);
      sakuraGroup.add(lan);
    });
  }

  // Lush Rainbow Flower Garden Beds (160 colorful flower clusters!)
  const flGeo = new THREE.IcosahedronGeometry(0.42, 0);
  const flPalette = [0xff6b9d, 0xffd166, 0xffffff, 0xc77dff, 0xff8fab, 0x90e0ef];
  const flMesh = new THREE.InstancedMesh(flGeo, new THREE.MeshStandardMaterial({ roughness: 0.55 }), 220);
  flMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let fIdx = 0;
  for (let i = 0; i < 220; i++) {
    const fx = (rand() - 0.5) * 78;
    const fz = 110 + (rand() - 0.5) * 85;
    const fy = getTerrainHeight(fx, fz);
    if (fy < 1.2) continue;
    dummy.position.set(fx, fy + 0.25, fz);
    dummy.scale.setScalar(0.75 + rand() * 0.9);
    dummy.updateMatrix();
    flMesh.setMatrixAt(fIdx, dummy.matrix);
    flMesh.setColorAt(fIdx, new THREE.Color(flPalette[i % flPalette.length]));
    fIdx++;
  }
  flMesh.count = fIdx;
  if (flMesh.instanceColor) flMesh.instanceColor.needsUpdate = true;
  sakuraGroup.add(flMesh);
  scene.add(sakuraGroup);

  // --- WORLD 3: AURORA ICE PARADISE (Northern Lights, Crystal Ice Arches, Snow Pines, Giant Ice Lake) ---
  const auroraGroup = new THREE.Group();
  auroraGroup.visible = false;

  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xa8e8ff,
    emissive: 0x1b6ca8,
    emissiveIntensity: 0.48,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.84,
  });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.85 });

  // Shimmering Aurora Borealis Ribbon Curtains in the sky!
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.015 + uTime * 0.7) * 32.0;
        p.y += cos(p.x * 0.02 - uTime * 0.5) * 14.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float wave = sin(vUv.x * 16.0 + uTime * 0.9) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.08, 0.95, 0.65), vec3(0.55, 0.28, 1.0), vUv.y * 0.75 + wave * 0.25);
        float fadeX = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
        float fadeY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        gl_FragColor = vec4(col, fadeX * fadeY * (0.45 + wave * 0.3));
      }
    `,
  });
  for (let i = 0; i < 3; i++) {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(680, 120, 48, 8), auroraMat);
    ribbon.position.set((i - 1) * 180, 185 + i * 26, -180 + i * 160);
    ribbon.rotation.y = (i - 1) * 0.32;
    auroraGroup.add(ribbon);
  }

  // Crystal Ice Arches & Sparkling Ice Pillars near Sunlit Cove + Temple Arch
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const ix = Math.cos(a) * 28, iz = 152 + Math.sin(a) * 28;
    const iy = getTerrainHeight(ix, iz);
    if (iy < 0.5) continue;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.8 + (i % 3) * 0.8, 0), iceMat);
    crystal.scale.set(0.75, 2.2, 0.75);
    crystal.position.set(ix, iy + 2.6, iz);
    crystal.rotation.set((i % 2) * 0.14, a, -0.1);
    auroraGroup.add(crystal);
  }

  // Frosted Crystal Gazebo Arch right by the player spawn!
  const iceArch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 8, 28, Math.PI), iceMat);
  iceArch.position.set(0, getTerrainHeight(0, 150), 150);
  auroraGroup.add(iceArch);

  // Snow patches / drifts blanket
  const driftGeo = new THREE.SphereGeometry(9, 12, 8);
  for (let i = 0; i < 24; i++) {
    const sx = (rand() - 0.5) * 140;
    const sz = 90 + (rand() - 0.5) * 140;
    const sy = getTerrainHeight(sx, sz);
    if (sy < 1.5) continue;
    const drift = new THREE.Mesh(driftGeo, snowMat);
    drift.scale.set(1.2 + rand() * 0.9, 0.12, 1.0 + rand() * 0.8);
    drift.position.set(sx, sy + 0.05, sz);
    auroraGroup.add(drift);
  }
  scene.add(auroraGroup);

  // --- WORLD 4: SANTORINI SUNSET RESORT (White Stone Pergola, Fairy Lights, Golden Hearts) ---
  const santoriniGroup = new THREE.Group();
  santoriniGroup.visible = false;

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf9f6f0, roughness: 0.72 });
  const blueDomeMat = new THREE.MeshStandardMaterial({ color: 0x2271c2, roughness: 0.45 });
  const fairyMat = new THREE.MeshStandardMaterial({ color: 0xfff0b3, emissive: 0xffb347, emissiveIntensity: 2.2, roughness: 0.2 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0xc93b5b, roughness: 0.85 });

  // Romantic Sunset Pergola + Red Carpet Walkway
  const pgY = getTerrainHeight(0, 152);
  const pergola = new THREE.Group();
  pergola.position.set(0, pgY, 152);
  [-5, 5].forEach((px) => {
    [-6, 0, 6].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 10), whiteMat);
      col.position.set(px, 2.6, pz); col.castShadow = true;
      pergola.add(col);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), fairyMat);
      bulb.position.set(px * 0.88, 5.1, pz);
      pergola.add(bulb);
    });
  });
  for (let b = -6; b <= 6; b += 2) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.28, 0.32), whiteMat);
    beam.position.set(0, 5.3, b);
    pergola.add(beam);
  }
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 16), carpetMat);
  carpet.position.set(0, 0.2, 0);
  pergola.add(carpet);
  santoriniGroup.add(pergola);

  // Cute White & Blue-Domed Santorini Villas near Cove & Temple!
  [
    { x: -24, z: 148, r: 0.4 },
    { x: 24, z: 148, r: -0.4 },
    { x: TEMPLE_POS.x + 22, z: TEMPLE_POS.z + 8, r: -0.5 },
  ].forEach((sp) => {
    const vy = getTerrainHeight(sp.x, sp.z);
    if (vy < 1.0) return;
    const villa = new THREE.Group();
    villa.position.set(sp.x, vy, sp.z);
    villa.rotation.y = sp.r;
    const box = new THREE.Mesh(new THREE.BoxGeometry(8, 5.5, 7), whiteMat);
    box.position.y = 2.75; box.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), blueDomeMat);
    dome.position.y = 5.5;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.8, 0.2), fairyMat);
    door.position.set(0, 1.4, 3.52);
    villa.add(box, dome, door);
    santoriniGroup.add(villa);
  });
  scene.add(santoriniGroup);

  // --- Shared Weather Particle System (Pink Sakura Petals OR Falling Snowflakes OR Golden Sparkles!) ---
  const pCount = 720;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (rand() - 0.5) * 110;
    pPos[i * 3 + 1] = rand() * 44;
    pPos[i * 3 + 2] = (rand() - 0.5) * 110;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xffa6c9,
    size: 0.95,
    map: softTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const biomeParticles = new THREE.Points(pGeo, pMat);
  scene.add(biomeParticles);

  let activeBiome = "solaris";

  return {
    applyBiome(name, env, waterMat, terrainUniforms, renderer) {
      const b = BIOMES[name] || BIOMES.solaris;
      activeBiome = name in BIOMES ? name : "solaris";

      sakuraGroup.visible = activeBiome === "sakura";
      auroraGroup.visible = activeBiome === "aurora";
      santoriniGroup.visible = activeBiome === "santorini";

      // Update sky, fog, sun & water colors immediately!
      env.skyMat.uniforms.uTopColor.value.setHex(b.skyTop);
      env.skyMat.uniforms.uHorizonColor.value.setHex(b.skyHorizon);
      env.skyMat.uniforms.uSunColor.value.setHex(b.sunColor);
      scene.fog.color.setHex(b.fogColor);
      env.sunLight.color.setHex(b.sunColor);
      env.starMat.opacity = activeBiome === "aurora" ? 0.95 : (activeBiome === "santorini" ? 0.25 : 0.0);

      if (waterMat) {
        waterMat.uniforms.uShallowColor.value.setHex(b.waterShallow);
        waterMat.uniforms.uDeepColor.value.setHex(b.waterDeep);
        waterMat.uniforms.uFogColor.value.setHex(b.fogColor);
        waterMat.uniforms.uSunColor.value.setHex(b.sunColor);
      }
      if (terrainUniforms) {
        terrainUniforms.uRain.value = activeBiome === "aurora" ? 0.35 : 0.0;
      }

      // Configure biome particle style
      if (b.particleType === "petals") {
        pMat.color.setHex(0xffa6c9); pMat.size = 1.1; pMat.opacity = 0.85;
      } else if (b.particleType === "snow") {
        pMat.color.setHex(0xf4fbff); pMat.size = 0.85; pMat.opacity = 0.9;
      } else if (b.particleType === "sparkles") {
        pMat.color.setHex(0xffdd88); pMat.size = 0.9; pMat.opacity = 0.72;
      } else {
        pMat.opacity = 0.0;
      }
      if (renderer) renderer.toneMappingExposure = activeBiome === "aurora" ? 1.14 : 1.0;
      if (env.cloudMat && env.cloudMat.color) env.cloudMat.color.setHex(activeBiome === "aurora" ? 0x6c88a8 : 0xf4f6f8);
      if (env.hemiLight && env.hemiLight.color) env.hemiLight.color.setHex(b.skyHorizon);
      return b;
    },
    update(time, dt, playerPos) {
      auroraMat.uniforms.uTime.value = time;
      if (activeBiome === "solaris") return;
      biomeParticles.position.set(playerPos.x, Math.max(0, playerPos.y - 6), playerPos.z);
      const arr = pGeo.attributes.position.array;
      const fallSpd = activeBiome === "snow" ? 6.5 : activeBiome === "petals" ? 2.6 : 1.4;
      const sway = activeBiome === "petals" ? 3.2 : 1.4;
      for (let i = 0; i < pCount; i++) {
        arr[i * 3 + 1] -= fallSpd * dt;
        arr[i * 3] += Math.sin(time * 1.3 + i) * sway * dt;
        if (arr[i * 3 + 1] < -2) arr[i * 3 + 1] = 42;
      }
      pGeo.attributes.position.needsUpdate = true;
    },
  };
}
