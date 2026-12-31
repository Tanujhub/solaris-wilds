// Playable activities, mini-games, rideable vehicles, romantic picnic, camp details,
// sky wish lanterns, 3D fireworks, starlight coins, and treasure chests!
import * as THREE from "three";
import {
  CAMPFIRE_POS,
  VILLAGE_POS,
  TEMPLE_POS,
  WATER_LEVEL,
  getTerrainHeight,
  mulberry32,
} from "./noise.js";
import { createSoftParticleTexture } from "./textures.js";

const LOVE_NOTES = [
  "Every sunset feels brighter with you ♥",
  "Two hearts, one island forever ✨",
  "You are my favorite adventure!",
  "Under a thousand stars, I choose you ♥",
  "Hold my hand and never let go!",
  "Found treasure, but you're still my greatest gift!",
];

export function createActivities(scene) {
  const rand = mulberry32(8881);
  const softTex = createSoftParticleTexture();

  // --- 1. RIDEABLE ROMANTIC HOT-AIR BALLOON (two-seater wicker basket!) ---
  const balloon = new THREE.Group();
  const bx = -22, bz = 152;
  const by = getTerrainHeight(bx, bz);
  balloon.position.set(bx, by + 0.25, bz);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.9 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2b090, roughness: 0.95 });
  const basket = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 2.2), woodMat);
  basket.position.y = 0.7; basket.castShadow = true;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 2.4), woodMat);
  rim.position.y = 1.4;
  // Burner glowing flame
  const burnerMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff8c00, emissiveIntensity: 2.2 });
  const burner = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), burnerMat);
  burner.position.y = 2.8;
  const burnerLight = new THREE.PointLight(0xffa040, 2.5, 18, 1.5);
  burnerLight.position.y = 2.8;

  // 4 suspension ropes
  [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]].forEach(([rx, rz]) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.6, 5), ropeMat);
    r.position.set(rx, 3.1, rz);
    balloon.add(r);
  });

  // Colorful striped balloon envelope
  const envGeo = new THREE.SphereGeometry(4.4, 20, 16);
  const envPos = envGeo.attributes.position;
  const envCols = new Float32Array(envPos.count * 3);
  const stripeCols = [new THREE.Color(0xff6b9d), new THREE.Color(0xfff3d6), new THREE.Color(0xffa94d), new THREE.Color(0x4fd1c5)];
  for (let i = 0; i < envPos.count; i++) {
    const x = envPos.getX(i), y = envPos.getY(i), z = envPos.getZ(i);
    if (y < -1.5) envPos.setY(i, y * 1.25); // classic teardrop taper
    const angle = Math.atan2(z, x);
    const idx = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 8) % stripeCols.length;
    const c = stripeCols[idx];
    envCols[i * 3] = c.r; envCols[i * 3 + 1] = c.g; envCols[i * 3 + 2] = c.b;
  }
  envGeo.setAttribute("color", new THREE.BufferAttribute(envCols, 3));
  envGeo.computeVertexNormals();
  const envelope = new THREE.Mesh(envGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }));
  envelope.position.y = 8.4; envelope.castShadow = true;

  balloon.add(basket, rim, burner, burnerLight, envelope);
  scene.add(balloon);

  // --- 2. RIDEABLE LAGOON SPEED-SAILBOAT (starts right at Driftwood Pier!) ---
  const rideBoat = new THREE.Group();
  rideBoat.position.set(40, WATER_LEVEL + 0.35, 304);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x6b3f24, roughness: 0.85 });
  const trimWhite = new THREE.MeshStandardMaterial({ color: 0xf8f3e8, roughness: 0.7 });
  const rHull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 6.2), hullMat);
  rHull.castShadow = true;
  const rDeck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 5.8), trimWhite);
  rDeck.position.y = 0.42;
  const rBench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.8), woodMat);
  rBench.position.set(0, 0.62, -0.6);
  const rMast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 6.8, 8), woodMat);
  rMast.position.set(0, 3.8, 0.5);
  const rSail = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 4.8),
    new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.88, side: THREE.DoubleSide })
  );
  rSail.position.set(0, 4.2, -0.1); rSail.rotation.y = 0.25;
  const rLantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), burnerMat);
  rLantern.position.set(0, 1.35, 2.75);
  rideBoat.add(rHull, rDeck, rBench, rMast, rSail, rLantern);
  scene.add(rideBoat);

  // --- 3. COZY COUPLE PICNIC SPOT + CAMP TENT + VILLAGE LANTERNS ---
  const picnicPos = { x: 18, z: 156 };
  const py = getTerrainHeight(picnicPos.x, picnicPos.z);
  const picnic = new THREE.Group();
  picnic.position.set(picnicPos.x, py + 0.06, picnicPos.z);
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.08, 4.4),
    new THREE.MeshStandardMaterial({ color: 0xd94862, roughness: 0.9 })
  );
  const innerBlanket = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.14, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xfff5e6, roughness: 0.9 })
  );
  innerBlanket.position.y = 0.025;
  const pBasket = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 0.72), woodMat);
  pBasket.position.set(-1.1, 0.36, -0.5); pBasket.castShadow = true;
  const pLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.48, 8), burnerMat);
  pLamp.position.set(1.2, 0.28, -0.7);
  const pLight = new THREE.PointLight(0xffbe76, 3.2, 16, 1.5);
  pLight.position.set(1.2, 0.9, -0.7);
  picnic.add(blanket, innerBlanket, pBasket, pLamp, pLight);
  scene.add(picnic);

  // Canvas Tent near Driftwood Camp
  const tentX = CAMPFIRE_POS.x + 7.5, tentZ = CAMPFIRE_POS.z - 5.5;
  const tentY = getTerrainHeight(tentX, tentZ);
  const tent = new THREE.Group();
  tent.position.set(tentX, tentY, tentZ);
  tent.rotation.y = -0.65;
  const tentBody = new THREE.Mesh(
    new THREE.ConeGeometry(3.4, 3.8, 4),
    new THREE.MeshStandardMaterial({ color: 0xf4e4c1, roughness: 0.92 })
  );
  tentBody.position.y = 1.9; tentBody.rotation.y = Math.PI / 4; tentBody.castShadow = true;
  const tentDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.0, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x402a1d, roughness: 0.95 })
  );
  tentDoor.position.set(0, 1.0, 1.85);
  tent.add(tentBody, tentDoor);
  scene.add(tent);

  // Glowing lantern trail linking Harbor Village toward Sunlit Cove
  const lanPostMat = new THREE.MeshStandardMaterial({ color: 0x4c3525, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const lx = THREE.MathUtils.lerp(24, VILLAGE_POS.x - 16, t);
    const lz = THREE.MathUtils.lerp(154, VILLAGE_POS.z + 6, t);
    const ly = getTerrainHeight(lx, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.4, 6), lanPostMat);
    post.position.set(lx, ly + 1.7, lz);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), burnerMat);
    orb.position.set(lx, ly + 3.55, lz);
    scene.add(post, orb);
  }

  // --- 4. 24 SPINNING STARLIGHT COINS ---
  const coins = [];
  const coinGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.14, 14);
  coinGeo.rotateZ(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xffb703,
    emissiveIntensity: 0.85,
    metalness: 0.85,
    roughness: 0.18,
  });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = i < 8 ? 28 + i * 3.5 : 55 + (i - 8) * 14;
    const cx = Math.cos(a) * r;
    const cz = (i < 8 ? 148 : 40) + Math.sin(a) * r * 0.65;
    const cy = Math.max(WATER_LEVEL + 1.2, getTerrainHeight(cx, cz)) + 1.4;
    const c = new THREE.Mesh(coinGeo, coinMat);
    c.position.set(cx, cy, cz);
    c.userData = { collected: false, baseY: cy, phase: i * 0.5 };
    scene.add(c);
    coins.push(c);
  }

  // --- 5. 6 GOLDEN TREASURE CHESTS ---
  const chests = [];
  const chestSpots = [
    { x: -16, z: 162 }, { x: 132, z: 118 }, { x: TEMPLE_POS.x + 12, z: TEMPLE_POS.z - 10 },
    { x: 90, z: -18 },  { x: -260, z: -156 }, { x: 374, z: -130 },
  ];
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4c553, metalness: 0.85, roughness: 0.2 });
  chestSpots.forEach((sp, i) => {
    const cy = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(sp.x, sp.z));
    const g = new THREE.Group();
    g.position.set(sp.x, cy, sp.z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 1.15), woodMat);
    body.position.y = 0.48; body.castShadow = true;
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.96, -0.56);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.42, 1.2), goldTrimMat);
    lid.position.set(0, 0.2, 0.56);
    lidPivot.add(lid);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), burnerMat);
    glow.position.y = 0.9;
    glow.visible = false;
    g.add(body, lidPivot, glow);
    g.userData = { opened: false, lidPivot, glow, note: LOVE_NOTES[i % LOVE_NOTES.length], openAnim: 0 };
    scene.add(g);
    chests.push(g);
  });

  // --- 6. FLOATING SKY WISH LANTERNS ---
  const lanterns = [];
  const lanternGeo = new THREE.CylinderGeometry(0.45, 0.34, 1.05, 8);
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xff8c2b,
    emissiveIntensity: 2.0,
    transparent: true,
    opacity: 0.92,
  });

  function spawnSkyLantern(x, y, z) {
    if (lanterns.length >= 24) {
      const old = lanterns.shift();
      scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(lanternGeo, lanternMat);
    mesh.position.set(x, y + 1.8, z);
    scene.add(mesh);
    lanterns.push({
      mesh,
      vy: 1.8 + rand() * 1.4,
      vx: (rand() - 0.5) * 1.1,
      vz: (rand() - 0.5) * 1.1,
      life: 32.0,
    });
  }

  // --- 6B. STAGE 61: 12 FLOATING WATER DIYAS / LOTUS LANTERNS ON SHALLOW LAGOON ---
  const diyas = [];
  const diyaBaseMat = new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.55 });
  for (let i = 0; i < 12; i++) {
    const dg = new THREE.Group();
    const dx = 32 + (i % 4) * 9 + (rand() - 0.5) * 4;
    const dz = 304 + Math.floor(i / 4) * 10 + (rand() - 0.5) * 4;
    const petal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.25, 0.18, 8), diyaBaseMat);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), burnerMat);
    flame.position.y = 0.24;
    dg.add(petal, flame);
    dg.position.set(dx, WATER_LEVEL + 0.12, dz);
    dg.userData = { bx: dx, bz: dz, off: i * 0.7 };
    scene.add(dg);
    diyas.push(dg);
  }

  // --- 7. 3D MULTI-COLOR SKY FIREWORKS + DYNAMIC SKY FLASH LIGHT (Stage 61!) ---
  const fwFlashLight = new THREE.PointLight(0xffe066, 0, 260, 1.2);
  scene.add(fwFlashLight);
  let fwFlashLife = 0;
  const fireworks = [];
  const fwColors = [0xff6b9d, 0xffe066, 0x4fd1c5, 0xc77dff, 0xff8fab, 0x70e1f5];

  function spawnFirework(x, y, z) {
    if (fireworks.length >= 16) {
      const old = fireworks.shift();
      scene.remove(old.pts);
      old.pts.geometry.dispose();
      old.pts.material.dispose();
    }
    const chosenCol = fwColors[Math.floor(rand() * fwColors.length)];
    const isRing = rand() > 0.48;
    const isDouble = rand() > 0.65;
    const count = isDouble ? 78 : 56;
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      const outer = !isDouble || i < 48;
      const theta = isRing ? (i / count) * Math.PI * 2 : rand() * Math.PI * 2;
      const phi = isRing ? Math.PI / 2 + (rand() - 0.5) * 0.18 : Math.acos(rand() * 2 - 1);
      const spd = (outer ? (isRing ? 14 : 9) : 5) + rand() * (outer ? 9 : 4);
      pos[i * 3] = x;
      pos[i * 3 + 1] = y + 26 + rand() * 8;
      pos[i * 3 + 2] = z;
      vel.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd,
        Math.sin(phi) * Math.sin(theta) * spd
      ));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: chosenCol,
      size: isDouble ? 2.4 : 2.1,
      map: softTex,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    fireworks.push({ pts, vel, life: 2.3 });
    fwFlashLight.color.setHex(chosenCol);
    fwFlashLight.position.set(x, y + 30, z);
    fwFlashLife = 1.0;
  }

  // --- 7B. HAPPY NEW YEAR 2027 BANNERS, POSTERS, GROUND CRACKER FOUNTAINS & CONFETTI ---
  function makeNewYearBannerTex(headline, subline, accent = "#ffd166") {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 384;
    const ctx = c.getContext("2d");
    const bg = ctx.createLinearGradient(0, 0, 1024, 384);
    bg.addColorStop(0, "#0b1026");
    bg.addColorStop(0.5, "#1f1238");
    bg.addColorStop(1, "#0d1b36");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 384);
    // Gold double border
    ctx.strokeStyle = accent; ctx.lineWidth = 10; ctx.strokeRect(18, 18, 988, 348);
    ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 3; ctx.strokeRect(32, 32, 960, 320);
    // Sparkling starbursts in corners
    const stars = [[110, 96, "#ff8fab"], [914, 96, "#4fd1c5"], [120, 290, "#ffd166"], [904, 290, "#c77dff"]];
    stars.forEach(([sx, sy, col]) => {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ctx.strokeStyle = col; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a) * (28 + (k % 2) * 18), sy + Math.sin(a) * (28 + (k % 2) * 18));
        ctx.stroke();
      }
    });
    // Crisp glowing headline & subtitle
    ctx.textAlign = "center";
    ctx.shadowColor = accent; ctx.shadowBlur = 22;
    ctx.fillStyle = "#fff8dc";
    ctx.font = "900 72px system-ui, -apple-system, sans-serif";
    ctx.fillText(headline, 512, 168);
    ctx.shadowBlur = 12; ctx.fillStyle = "#ffb3c6";
    ctx.font = "700 38px system-ui, -apple-system, sans-serif";
    ctx.fillText(subline, 512, 246);
    ctx.shadowBlur = 0; ctx.fillStyle = accent;
    ctx.font = "600 26px system-ui, sans-serif";
    ctx.fillText("✦  SOLARIS WILDS  ·  FOREVER TOGETHER  ✦", 512, 310);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const nyGroup = new THREE.Group();
  const buildBannerArch = (x, z, rotY, width, headline, subline) => {
    const gyL = getTerrainHeight(x - width * 0.5, z);
    const gyR = getTerrainHeight(x + width * 0.5, z);
    const gy = Math.max(gyL, gyR);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.8 });
    [-width * 0.5, width * 0.5].forEach((px, pi) => {
      const localGround = (pi === 0 ? gyL : gyR) - gy;
      const poleH = 6.4 - localGround;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, poleH, 8), poleMat);
      pole.position.set(px, localGround + poleH * 0.5, 0); pole.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), burnerMat);
      cap.position.set(px, 6.5, 0);
      g.add(pole, cap);
    });
    const tex = makeNewYearBannerTex(headline, subline);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * 0.375),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    banner.position.set(0, 5.2, 0);
    g.add(banner);
    nyGroup.add(g);
  };

  // Grand New Year 2027 Archway Banners at Spawn, Temple & outside Harbor Village Gate!
  buildBannerArch(0, 152, 0, 9.6, "HAPPY NEW YEAR 2027", "Love, Light & New Adventures ♥");
  buildBannerArch(TEMPLE_POS.x, TEMPLE_POS.z + 16, 0, 10.6, "✨ 2027 WITH YOU ✨", "Will You Be My Forever?");
  buildBannerArch(VILLAGE_POS.x, VILLAGE_POS.z + 38, 0, 9.2, "CHEERS TO 2027!", "Joy, Fireworks & Romance");

  // Standing Glowing Street Posters
  const posterTex = makeNewYearBannerTex("2027", "HAPPY NEW YEAR ♥", "#ff8fab");
  const posterMat = new THREE.MeshBasicMaterial({ map: posterTex, side: THREE.DoubleSide });
  [[9, 158, -0.35], [-9, 158, 0.35], [VILLAGE_POS.x - 10, VILLAGE_POS.z + 6, 0.6], [VILLAGE_POS.x + 12, VILLAGE_POS.z + 2, -0.5]].forEach(([px, pz, ry]) => {
    const py = getTerrainHeight(px, pz);
    const pg = new THREE.Group(); pg.position.set(px, py, pz); pg.rotation.y = ry;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 0.18), woodMat); stand.position.y = 1.5;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.55), posterMat); board.position.set(0, 2.55, 0.1);
    pg.add(stand, board); nyGroup.add(pg);
  });

  // 6 Sparkling Ground Cracker / Anar Fountain Pots!
  const fountains = [];
  const fPotGeo = new THREE.ConeGeometry(0.32, 0.55, 8);
  const fPotMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
  const fountainSpots = [
    [-5.5, 154], [5.5, 154], [TEMPLE_POS.x - 6, TEMPLE_POS.z + 15],
    [TEMPLE_POS.x + 6, TEMPLE_POS.z + 15], [VILLAGE_POS.x - 5.5, VILLAGE_POS.z + 38], [VILLAGE_POS.x + 5.5, VILLAGE_POS.z + 38],
  ];
  const sparkCount = 26;
  fountainSpots.forEach(([fx, fz], fi) => {
    const fy = getTerrainHeight(fx, fz);
    const pot = new THREE.Mesh(fPotGeo, fPotMat); pot.position.set(fx, fy + 0.28, fz); nyGroup.add(pot);
    const sPos = new Float32Array(sparkCount * 3);
    const sSeeds = [];
    for (let i = 0; i < sparkCount; i++) sSeeds.push({ a: rand() * Math.PI * 2, sp: 1.8 + rand() * 2.2, off: rand() * 2 });
    const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.PointsMaterial({ color: fi % 2 === 0 ? 0xffd166 : 0xff8fab, size: 0.48, map: softTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts = new THREE.Points(sGeo, sMat); pts.frustumCulled = false; nyGroup.add(pts);
    fountains.push({ pts, sGeo, sSeeds, fx, fy, fz });
  });
  scene.add(nyGroup);

  // Celebratory Golden Confetti Shower!
  const confCount = 180;
  const confPos = new Float32Array(confCount * 3);
  const confVel = [];
  for (let i = 0; i < confCount; i++) {
    confPos[i * 3] = 0; confPos[i * 3 + 1] = -999; confPos[i * 3 + 2] = 0;
    confVel.push({ x: (rand() - 0.5) * 6, y: -2.5 - rand() * 3.5, z: (rand() - 0.5) * 6 });
  }
  const confGeo = new THREE.BufferGeometry(); confGeo.setAttribute("position", new THREE.BufferAttribute(confPos, 3));
  const confMat = new THREE.PointsMaterial({ color: 0xffe066, size: 0.65, transparent: true, opacity: 0.0, depthWrite: false });
  const confPts = new THREE.Points(confGeo, confMat); confPts.frustumCulled = false; scene.add(confPts);
  let confettiLife = 0;
  function triggerConfettiShower(cx, cy, cz) {
    confettiLife = 6.5;
    const arr = confGeo.attributes.position.array;
    for (let i = 0; i < confCount; i++) {
      arr[i * 3] = cx + (rand() - 0.5) * 28;
      arr[i * 3 + 1] = cy + 12 + rand() * 14;
      arr[i * 3 + 2] = cz + (rand() - 0.5) * 28;
    }
    confGeo.attributes.position.needsUpdate = true;
    confMat.opacity = 1.0;
  }

  // --- 8. FULL ADVENTURE FUN: 6 SKY JUMP PADS, 8 SPEED-BOOST RINGS & COUPLE SWING SET ---
  const jumpPads = [];
  const padGeo = new THREE.CylinderGeometry(2.2, 2.6, 0.32, 16);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.5 });
  const padRingGeo = new THREE.TorusGeometry(2.3, 0.14, 8, 24); padRingGeo.rotateX(Math.PI / 2);
  const padRingMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 });
  [
    { x: 10, z: 148 }, { x: -16, z: 66 }, { x: VILLAGE_POS.x + 8, z: VILLAGE_POS.z + 26 },
    { x: TEMPLE_POS.x - 18, z: TEMPLE_POS.z + 10 }, { x: 120, z: 112 }, { x: 96, z: -32 },
  ].forEach((sp, i) => {
    const py = Math.max(WATER_LEVEL + 0.3, getTerrainHeight(sp.x, sp.z));
    const g = new THREE.Group();
    g.position.set(sp.x, py + 0.16, sp.z);
    const pad = new THREE.Mesh(padGeo, padMat);
    const ring = new THREE.Mesh(padRingGeo, padRingMat); ring.position.y = 0.28;
    g.add(pad, ring);
    g.userData = { ring, phase: i * 1.1, cooldown: 0 };
    scene.add(g); jumpPads.push(g);
  });

  // 8 Golden Speed-Boost Adventure Gates
  const boostRings = [];
  const bRingGeo = new THREE.TorusGeometry(2.6, 0.22, 8, 24);
  const bRingMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.1, metalness: 0.8, roughness: 0.2 });
  [
    [0, 128, 0], [18, 92, 0.4], [32, 48, 0.2], [8, 12, -0.3],
    [-46, 124, 0.5], [-84, 86, 0.3], [78, 128, -0.4], [148, 76, 0.0],
  ].forEach(([rx, rz, rot], i) => {
    const ry = Math.max(WATER_LEVEL + 1.5, getTerrainHeight(rx, rz)) + 2.6;
    const m = new THREE.Mesh(bRingGeo, bRingMat);
    m.position.set(rx, ry, rz); m.rotation.y = rot;
    m.userData = { cooldown: 0, phase: i * 0.8 };
    scene.add(m); boostRings.push(m);
  });

  // Cozy Wooden Couple Swing Set overlooking the Temple Lagoon!
  const swingX = TEMPLE_POS.x + 18, swingZ = TEMPLE_POS.z - 6;
  const swingY = getTerrainHeight(swingX, swingZ);
  const swingSet = new THREE.Group();
  swingSet.position.set(swingX, swingY, swingZ);
  swingSet.rotation.y = 0.45;
  [-2.2, 2.2].forEach((sx) => {
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 6), woodMat);
    p1.position.set(sx, 2.3, -0.9); p1.rotation.x = 0.22; p1.castShadow = true;
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 6), woodMat);
    p2.position.set(sx, 2.3, 0.9); p2.rotation.x = -0.22; p2.castShadow = true;
    swingSet.add(p1, p2);
  });
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 5.2, 8), woodMat);
  topBar.rotation.z = Math.PI / 2; topBar.position.y = 4.4; topBar.castShadow = true;
  const swingPivot = new THREE.Group();
  swingPivot.position.set(0, 4.35, 0);
  const ropeL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.2, 5), ropeMat); ropeL.position.set(-1.1, -1.6, 0);
  const ropeR = ropeL.clone(); ropeR.position.x = 1.1;
  const swingSeat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.95), woodMat);
  swingSeat.position.set(0, -3.2, 0); swingSeat.castShadow = true;
  swingPivot.add(ropeL, ropeR, swingSeat);
  swingSet.add(topBar, swingPivot);
  scene.add(swingSet);

  return {
    balloon,
    rideBoat,
    picnicPos,
    coins,
    chests,
    jumpPads,
    boostRings,
    swingPos: { x: swingX, y: swingY + 1.15, z: swingZ, rotY: 0.45 },
    swingPivot,
    spawnSkyLantern,
    spawnFirework,
    triggerConfettiShower,
    resetCollectibles() {
      coins.forEach((c) => { c.userData.collected = false; c.visible = true; });
      chests.forEach((ch) => {
        ch.userData.opened = false;
        ch.userData.openAnim = 0;
        ch.userData.lidPivot.rotation.x = 0;
        ch.userData.glow.visible = false;
      });
    },
    update(time, dt, ridingMode) {
      // Gently bob parked boat on waves
      if (ridingMode !== "boat") {
        rideBoat.position.y = WATER_LEVEL + 0.35 + Math.sin(time * 1.9) * 0.14;
        rideBoat.rotation.z = Math.sin(time * 1.4) * 0.04;
      }
      // Animate Jump Pads, Speed-Boost Rings & Romantic Swing!
      for (const jp of jumpPads) {
        jp.userData.ring.position.y = 0.25 + ((time * 1.8 + jp.userData.phase) % 1.0) * 1.5;
        if (jp.userData.cooldown > 0) jp.userData.cooldown -= dt;
      }
      for (const br of boostRings) {
        br.rotation.z = time * 1.6 + br.userData.phase;
        if (br.userData.cooldown > 0) br.userData.cooldown -= dt;
      }
      swingPivot.rotation.x = Math.sin(time * (ridingMode === "swing" ? 2.4 : 1.0)) * (ridingMode === "swing" ? 0.56 : 0.1);
      // Sparkling New Year ground cracker fountains!
      for (const f of fountains) {
        const fp = f.sGeo.attributes.position.array;
        for (let i = 0; i < sparkCount; i++) {
          const s = f.sSeeds[i];
          const t = ((time * s.sp + s.off) % 1.4) / 1.4;
          fp[i * 3] = f.fx + Math.cos(s.a) * t * 1.4;
          fp[i * 3 + 1] = f.fy + 0.55 + (t * 4.8 - t * t * 2.8);
          fp[i * 3 + 2] = f.fz + Math.sin(s.a) * t * 1.4;
        }
        f.sGeo.attributes.position.needsUpdate = true;
      }
      if (confettiLife > 0) {
        confettiLife -= dt;
        const cp = confGeo.attributes.position.array;
        for (let i = 0; i < confCount; i++) {
          cp[i * 3] += Math.sin(time * 2.5 + i) * 1.2 * dt;
          cp[i * 3 + 1] += confVel[i].y * dt;
          cp[i * 3 + 2] += Math.cos(time * 2.1 + i) * 1.2 * dt;
        }
        confGeo.attributes.position.needsUpdate = true;
        confMat.opacity = confettiLife > 0 ? Math.min(1, confettiLife * 0.5) : 0;
      }
      // Subtle burner flicker on balloon
      burnerLight.intensity = 2.0 + Math.sin(time * 12) * 0.6;
      if (ridingMode !== "balloon") {
        balloon.rotation.y = Math.sin(time * 0.3) * 0.08;
      }

      // Spin coins
      for (const c of coins) {
        if (c.userData.collected) continue;
        c.rotation.y = time * 2.4 + c.userData.phase;
        c.position.y = c.userData.baseY + Math.sin(time * 2.8 + c.userData.phase) * 0.28;
      }

      // Animate opened chest lids
      for (const ch of chests) {
        if (ch.userData.opened && ch.userData.openAnim < 1) {
          ch.userData.openAnim = Math.min(1, ch.userData.openAnim + dt * 2.6);
          ch.userData.lidPivot.rotation.x = -ch.userData.openAnim * 1.65;
        }
      }

      // Update floating sky lanterns
      for (let i = lanterns.length - 1; i >= 0; i--) {
        const l = lanterns[i];
        l.life -= dt;
        l.mesh.position.x += (l.vx + Math.sin(time + i) * 0.35) * dt;
        l.mesh.position.y += l.vy * dt;
        l.mesh.position.z += l.vz * dt;
        if (l.life <= 0) {
          scene.remove(l.mesh);
          lanterns.splice(i, 1);
        }
      }

      // Animate glowing floating lagoon water diyas (Stage 61!)
      for (const dg of diyas) {
        const d = dg.userData;
        dg.position.y = WATER_LEVEL + 0.12 + Math.sin(time * 2.0 + d.off) * 0.08;
        dg.position.x = d.bx + Math.sin(time * 0.5 + d.off) * 0.4;
      }

      // Fade firework sky flash light
      if (fwFlashLife > 0) {
        fwFlashLife = Math.max(0, fwFlashLife - dt * 1.8);
        fwFlashLight.intensity = fwFlashLife * 14.0;
      } else {
        fwFlashLight.intensity = 0;
      }

      // Update fireworks explosions
      for (let i = fireworks.length - 1; i >= 0; i--) {
        const fw = fireworks[i];
        fw.life -= dt;
        const arr = fw.pts.geometry.attributes.position.array;
        for (let k = 0; k < fw.vel.length; k++) {
          fw.vel[k].y -= 6.5 * dt;
          fw.vel[k].multiplyScalar(0.975);
          arr[k * 3] += fw.vel[k].x * dt;
          arr[k * 3 + 1] += fw.vel[k].y * dt;
          arr[k * 3 + 2] += fw.vel[k].z * dt;
        }
        fw.pts.geometry.attributes.position.needsUpdate = true;
        fw.pts.material.opacity = Math.max(0, fw.life / 1.9);
        if (fw.life <= 0) {
          scene.remove(fw.pts);
          fw.pts.geometry.dispose();
          fw.pts.material.dispose();
          fireworks.splice(i, 1);
        }
      }
    },
  };
}
