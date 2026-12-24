import * as THREE from "three";
import { getTerrainHeight, mulberry32, LANDMARKS } from "./noise.js";
import {
  createBarkTexture,
  createFoliageTexture,
  createStoneTexture,
  createWoodPlankTexture,
  createRockTexture,
} from "./textures.js";

export function populateWorld(scene) {
  const rand = mulberry32(20261224);
  const dummy = new THREE.Object3D();

  const barkTex = createBarkTexture();
  const pineLeafTex = createFoliageTexture("#214a2d", "#3a7342");
  const oakLeafTex = createFoliageTexture("#457d32", "#69a844");
  const stoneTex = createStoneTexture();
  const woodTex = createWoodPlankTexture();
  const rockTex = createRockTexture();

  // --- 1. PINE TREES (Instanced) ---
  const pineCount = 260;
  const trunkGeo = new THREE.CylinderGeometry(0.26, 0.42, 4.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95 });
  const coneGeo = new THREE.ConeGeometry(2.5, 4.8, 7);
  const pineFoliageMat = new THREE.MeshStandardMaterial({ map: pineLeafTex, roughness: 0.86 });

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const pineTier1 = new THREE.InstancedMesh(coneGeo, pineFoliageMat, pineCount);
  const pineTier2 = new THREE.InstancedMesh(coneGeo, pineFoliageMat, pineCount);
  const pineTier3 = new THREE.InstancedMesh(coneGeo, pineFoliageMat, pineCount);
  pineTrunks.castShadow = true;
  pineTier1.castShadow = true;
  pineTier2.castShadow = true;

  let placedPines = 0;
  for (let i = 0; i < 1600 && placedPines < pineCount; i++) {
    const x = (rand() - 0.5) * 390;
    const z = (rand() - 0.5) * 390;
    const y = getTerrainHeight(x, z);
    // Keep clear of water, beaches, lighthouse ridge top, temple clearing, summit
    if (y < 6.5 || y > 26.0) continue;
    if (Math.hypot(x - 118, z + 72) < 22) continue;
    if (Math.hypot(x + 18, z + 20) < 20) continue;
    if (Math.hypot(x - 0, z - 92) < 16) continue;

    const s = 0.82 + rand() * 0.72;
    const rot = rand() * Math.PI * 2;

    dummy.position.set(x, y + 1.9 * s, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(placedPines, dummy.matrix);

    dummy.position.set(x, y + 4.4 * s, z);
    dummy.scale.set(s * 1.15, s, s * 1.15);
    dummy.updateMatrix();
    pineTier1.setMatrixAt(placedPines, dummy.matrix);

    dummy.position.set(x, y + 6.9 * s, z);
    dummy.scale.set(s * 0.9, s * 0.92, s * 0.9);
    dummy.updateMatrix();
    pineTier2.setMatrixAt(placedPines, dummy.matrix);

    dummy.position.set(x, y + 9.0 * s, z);
    dummy.scale.set(s * 0.62, s * 0.78, s * 0.62);
    dummy.updateMatrix();
    pineTier3.setMatrixAt(placedPines, dummy.matrix);

    placedPines++;
  }
  pineTrunks.count = pineTier1.count = pineTier2.count = pineTier3.count = placedPines;
  scene.add(pineTrunks, pineTier1, pineTier2, pineTier3);

  // --- 2. BROADLEAF OAK TREES (Instanced) ---
  const oakCount = 110;
  const oakTrunkGeo = new THREE.CylinderGeometry(0.32, 0.55, 3.8, 7);
  const oakCanopyGeo = new THREE.DodecahedronGeometry(3.2, 1);
  const oakFoliageMat = new THREE.MeshStandardMaterial({ map: oakLeafTex, roughness: 0.88 });

  const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, trunkMat, oakCount);
  const oakCanopies = new THREE.InstancedMesh(oakCanopyGeo, oakFoliageMat, oakCount);
  oakTrunks.castShadow = true;
  oakCanopies.castShadow = true;

  let placedOaks = 0;
  for (let i = 0; i < 1000 && placedOaks < oakCount; i++) {
    const x = (rand() - 0.5) * 360;
    const z = (rand() - 0.5) * 360;
    const y = getTerrainHeight(x, z);
    if (y < 3.0 || y > 16.5) continue;
    if (Math.hypot(x - 118, z + 72) < 22) continue;
    if (Math.hypot(x + 18, z + 20) < 20) continue;

    const s = 0.85 + rand() * 0.65;
    dummy.position.set(x, y + 1.8 * s, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(placedOaks, dummy.matrix);

    dummy.position.set(x, y + 4.9 * s, z);
    dummy.scale.set(s * 1.18, s * 0.82, s * 1.1);
    dummy.updateMatrix();
    oakCanopies.setMatrixAt(placedOaks, dummy.matrix);

    placedOaks++;
  }
  oakTrunks.count = oakCanopies.count = placedOaks;
  scene.add(oakTrunks, oakCanopies);

  // --- 3. GRASS TUFTS & WILDFLOWERS (Instanced) ---
  const grassCount = 950;
  const bladeGeo = new THREE.ConeGeometry(0.18, 0.95, 3);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x6ba644, roughness: 0.9 });
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);

  const flowerCount = 260;
  const flowerGeo = new THREE.IcosahedronGeometry(0.24, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.6, emissive: 0x442d00, emissiveIntensity: 0.25 });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);

  let gIdx = 0;
  let fIdx = 0;
  for (let i = 0; i < 2400 && (gIdx < grassCount || fIdx < flowerCount); i++) {
    const x = (rand() - 0.5) * 340;
    const z = (rand() - 0.5) * 340;
    const y = getTerrainHeight(x, z);
    if (y < 2.6 || y > 22.0) continue;

    if (gIdx < grassCount) {
      const s = 0.7 + rand() * 0.9;
      dummy.position.set(x, y + 0.36 * s, z);
      dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(gIdx++, dummy.matrix);
    }
    if (fIdx < flowerCount && rand() < 0.32) {
      const s = 0.75 + rand() * 0.6;
      dummy.position.set(x + (rand() - 0.5) * 1.4, y + 0.38 * s, z + (rand() - 0.5) * 1.4);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(fIdx++, dummy.matrix);
    }
  }
  grassMesh.count = gIdx;
  flowerMesh.count = fIdx;
  scene.add(grassMesh, flowerMesh);

  // --- 4. COASTAL & ALPINE ROCKS (Instanced) ---
  const rockCount = 150;
  const rockGeo = new THREE.DodecahedronGeometry(1.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95 });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;

  let rIdx = 0;
  for (let i = 0; i < 900 && rIdx < rockCount; i++) {
    const x = (rand() - 0.5) * 420;
    const z = (rand() - 0.5) * 420;
    const y = getTerrainHeight(x, z);
    if (y < -0.5 || y > 34) continue;
    if (y > 4 && y < 18 && rand() < 0.65) continue; // cluster rocks near shore & peaks

    const sx = 0.6 + rand() * 1.9;
    const sy = 0.45 + rand() * 1.1;
    const sz = 0.6 + rand() * 1.9;
    dummy.position.set(x, y + sy * 0.35, z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(rIdx++, dummy.matrix);
  }
  rockMesh.count = rIdx;
  scene.add(rockMesh);

  // --- 5. LANDMARK: ANCIENT LIGHTHOUSE ---
  const lh = new THREE.Group();
  const lhX = 118;
  const lhZ = -72;
  const lhY = getTerrainHeight(lhX, lhZ);
  lh.position.set(lhX, lhY, lhZ);

  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xe6e0d5, roughness: 0.86 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb83c2e, roughness: 0.72 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x222930, roughness: 0.45, metalness: 0.7 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.2, 4, 12), stoneMat);
  base.position.y = 2;
  base.castShadow = true;
  base.receiveShadow = true;
  lh.add(base);

  const tower1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.9, 10, 12), stoneMat);
  tower1.position.y = 9;
  tower1.castShadow = true;
  lh.add(tower1);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.8, 8, 12), redMat);
  stripe.position.y = 18;
  stripe.castShadow = true;
  lh.add(stripe);

  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.2, 1.4, 12), darkMetal);
  gallery.position.y = 22.6;
  lh.add(gallery);

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffc857,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3.2, 10), lanternMat);
  lantern.position.y = 24.8;
  lh.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.2, 12), redMat);
  cap.position.y = 28.0;
  lh.add(cap);

  // Rotating Beacon Light Beam
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 24.8;
  const beamGeo = new THREE.ConeGeometry(9.5, 62, 16, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(31, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe082,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  const beam2 = new THREE.Mesh(beamGeo, beamMat);
  beam2.rotation.y = Math.PI;
  beamPivot.add(beam1, beam2);
  lh.add(beamPivot);
  scene.add(lh);

  // --- 6. LANDMARK: ANCIENT TEMPLE ARCH ---
  const temple = new THREE.Group();
  const tx = -18;
  const tz = -20;
  const ty = getTerrainHeight(tx, tz);
  temple.position.set(tx, ty, tz);

  const ruinMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xc2bbaa, roughness: 0.92 });
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13.0, 1.4, 8), ruinMat);
  platform.position.y = 0.7;
  platform.receiveShadow = true;
  temple.add(platform);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 8.2, 8), ruinMat);
    pillar.position.set(Math.cos(a) * 8.2, 5.2, Math.sin(a) * 8.2);
    pillar.castShadow = true;
    temple.add(pillar);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.7, 6, 24), ruinMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 9.4;
  ring.castShadow = true;
  temple.add(ring);
  scene.add(temple);

  // --- 7. LANDMARK: WOODEN DRIFTWOOD PIER ---
  const pier = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.92 });
  pier.position.set(34, 0.95, 114);
  for (let i = 0; i < 16; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 1.25), woodMat);
    plank.position.set(0, 0, i * 1.45);
    plank.castShadow = true;
    plank.receiveShadow = true;
    pier.add(plank);
    if (i % 4 === 0) {
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 5.2, 6), woodMat);
      pL.position.set(-2.0, -2.0, i * 1.45);
      const pR = pL.clone();
      pR.position.x = 2.0;
      pier.add(pL, pR);
    }
  }
  scene.add(pier);

  // --- 8. WILDLIFE: SOARING SEAGULLS ---
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf7f9fb, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array([0, 0, -0.4, 1.8, 0.1, 0.2, 0, 0, 0.5]), 3)
  );
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const left = new THREE.Mesh(wingGeo, birdMat);
    const right = new THREE.Mesh(wingGeo, birdMat);
    right.scale.x = -1;
    g.add(left, right);
    g.userData = {
      radius: 36 + rand() * 88,
      speed: 0.18 + rand() * 0.22,
      angle: rand() * Math.PI * 2,
      height: 32 + rand() * 28,
      cx: (rand() - 0.5) * 60,
      cz: (rand() - 0.5) * 60,
      flapOffset: rand() * Math.PI * 2,
      left,
      right,
    };
    scene.add(g);
    birds.push(g);
  }

  // --- 9. FIREFLIES (visible at golden hour / night) ---
  const ffCount = 120;
  const ffPos = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const x = (rand() - 0.5) * 280;
    const z = (rand() - 0.5) * 280;
    const y = Math.max(2, getTerrainHeight(x, z)) + 1.5 + rand() * 5.0;
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = y;
    ffPos[i * 3 + 2] = z;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: 0xffe47a,
    size: 0.9,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  scene.add(fireflies);

  // --- 10. COLLECTIBLE SOLAR RELICS (8 across landmarks) ---
  const relics = [];
  const relicGeo = new THREE.OctahedronGeometry(1.15, 0);
  const ringGeo = new THREE.TorusGeometry(1.9, 0.08, 8, 24);
  const pillarBeamGeo = new THREE.CylinderGeometry(0.18, 0.55, 28, 8, 1, true);

  LANDMARKS.forEach((lm, idx) => {
    const g = new THREE.Group();
    const rx = lm.x + (idx === 1 ? -9 : 0); // offset slightly from lighthouse center
    const rz = lm.z + (idx === 1 ? 9 : 0);
    const ry = Math.max(1.6, getTerrainHeight(rx, rz)) + 2.2;
    g.position.set(rx, ry, rz);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffa600,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.45,
    });
    const crystal = new THREE.Mesh(relicGeo, crystalMat);
    const halo = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xfff0a3, transparent: true, opacity: 0.72 })
    );
    const beam = new THREE.Mesh(
      pillarBeamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beam.position.y = 13;
    g.add(crystal, halo, beam);
    g.userData = { baseY: ry, name: lm.name, collected: false, crystal, halo, beam, x: rx, z: rz };
    scene.add(g);
    relics.push(g);
  });

  return {
    relics,
    birds,
    beamPivot,
    beamMat,
    lanternMat,
    fireflies,
    ffMat,
    update(time, dt, lightPresetName) {
      // Rotate lighthouse beacon
      beamPivot.rotation.y += dt * 0.55;
      const isNight = lightPresetName === "night";
      const isGolden = lightPresetName === "golden";
      beamMat.opacity = isNight ? 0.34 : isGolden ? 0.22 : 0.1;
      lanternMat.emissiveIntensity = isNight ? 3.2 : isGolden ? 2.0 : 1.0;
      ffMat.opacity = isNight ? 0.85 : isGolden ? 0.42 : 0.0;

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
