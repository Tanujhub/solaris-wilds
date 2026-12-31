// Realistic PUBG-inspired stylized athletic Boy & Girl characters built procedurally
// with woven camo/fabric PBR + normal maps, tactical chest rigs, utility pouches,
// knee/elbow pads, fingerless gloves, combat boots, aviators, backpacks, and blinking eyes.
import * as THREE from "three";

function makeCanvas(w = 256, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d") };
}

function heightToNormal(hc, strength = 2.0) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext("2d").getImageData(0, 0, w, h).data;
  const { c, ctx } = makeCanvas(w, h);
  const out = ctx.createImageData(w, h);
  const dst = out.data;
  const s = (x, y) => src[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (s(x + 1, y - 1) + 2 * s(x + 1, y) + s(x + 1, y + 1) - (s(x - 1, y - 1) + 2 * s(x - 1, y) + s(x - 1, y + 1))) * strength;
      const dy = (s(x - 1, y + 1) + 2 * s(x, y + 1) + s(x + 1, y + 1) - (s(x - 1, y - 1) + 2 * s(x, y - 1) + s(x + 1, y - 1))) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      dst[i] = Math.floor((-dx * inv * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.floor((-dy * inv * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.floor((inv * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Woven ripstop tactical fabric + optional subtle camo pattern
function createFabricPBR(palette, useCamo = true) {
  const { c, ctx } = makeCanvas(256, 256);
  const { c: hc, ctx: hctx } = makeCanvas(256, 256);
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = "#808080";
  hctx.fillRect(0, 0, 256, 256);

  if (useCamo) {
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = palette[1 + (i % (palette.length - 1))];
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      const x = (i * 53) % 256, y = (i * 97) % 256;
      ctx.ellipse(x, y, 22 + (i % 18), 12 + (i % 14), (i * 0.7) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Fine ripstop grid weave
  for (let i = 0; i < 256; i += 8) {
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillRect(0, i, 256, 1);
    hctx.fillStyle = "#a8a8a8";
    hctx.fillRect(i, 0, 1.5, 256);
    hctx.fillRect(0, i, 256, 1.5);
  }
  // Micro stitch lines
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(12, 12, 232, 232);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: heightToNormal(hc, 2.2) };
}

// High-res realistic-cute face texture with shading, subtle blush, brows & confident smile
function createFaceTexture(isFemale) {
  const { c, ctx } = makeCanvas(512, 512);
  const base = isFemale ? "#f0c8ab" : "#e3b592";
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256, cy = 264;
  // Subtle cheekbone / jaw contour shading
  const jaw = ctx.createRadialGradient(cx, cy + 56, 18, cx, cy + 56, 95);
  jaw.addColorStop(0, "rgba(180, 118, 86, 0.14)");
  jaw.addColorStop(1, "rgba(180, 118, 86, 0)");
  ctx.fillStyle = jaw;
  ctx.fillRect(140, 220, 232, 180);

  // Soft natural cheek warmth
  const blushCol = isFemale ? "rgba(235, 118, 138, 0.34)" : "rgba(218, 125, 102, 0.2)";
  [cx - 50, cx + 50].forEach((bx) => {
    const g = ctx.createRadialGradient(bx, cy + 24, 2, bx, cy + 24, 34);
    g.addColorStop(0, blushCol);
    g.addColorStop(1, "rgba(235,118,138,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(bx, cy + 24, 34, 18, 0, 0, Math.PI * 2); ctx.fill();
  });

  // Sculpted natural eyebrows
  ctx.strokeStyle = isFemale ? "#2d1a16" : "#221610";
  ctx.lineWidth = isFemale ? 4.2 : 6.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 60, cy - 26); ctx.quadraticCurveTo(cx - 42, cy - 36, cx - 22, cy - 28);
  ctx.moveTo(cx + 22, cy - 28); ctx.quadraticCurveTo(cx + 42, cy - 36, cx + 60, cy - 26);
  ctx.stroke();

  // Confident warm smile
  ctx.strokeStyle = isFemale ? "#a24e58" : "#80473a";
  ctx.lineWidth = isFemale ? 4.2 : 3.8;
  ctx.beginPath();
  ctx.moveTo(cx - 17, cy + 44);
  ctx.quadraticCurveTo(cx, cy + (isFemale ? 54 : 50), cx + 17, cy + 44);
  ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function createRealisticEye(irisHex) {
  const g = new THREE.Group();
  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8f9fc, roughness: 0.14 })
  );
  sclera.scale.set(1.02, 0.96, 0.56);
  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(0.029, 10, 10),
    new THREE.MeshStandardMaterial({ color: irisHex, roughness: 0.1, metalness: 0.18 })
  );
  iris.scale.set(1.0, 1.0, 0.4); iris.position.set(0, 0, 0.017);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), new THREE.MeshBasicMaterial({ color: 0x0b0d12 }));
  pupil.position.set(0, 0, 0.025);
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  glint.position.set(-0.01, 0.011, 0.031);
  g.add(sclera, iris, pupil, glint);
  return g;
}

export function createCharacterMesh(gender = "male", isPartner = false) {
  const g = new THREE.Group();
  const isFemale = gender === "female";

  // Realistic tactical fabric palettes (distinct cute-cool Boy vs Girl styling!)
  const jacketPBR = isFemale
    ? createFabricPBR(isPartner ? ["#6e2841", "#521d30", "#8a3c56", "#3d1624"] : ["#562e59", "#3d1f40", "#734275", "#2d1730"], true)
    : createFabricPBR(isPartner ? ["#2c3f52", "#1e2c3a", "#3f586e", "#26333d"] : ["#3b4c39", "#283628", "#50644a", "#333d2e"], true);

  const pantsPBR = createFabricPBR(
    isFemale ? ["#26242d", "#1c1a22", "#35323e"] : ["#2e2d28", "#201f1b", "#3d3b32"],
    false
  );
  const armorMat = new THREE.MeshStandardMaterial({
    color: isFemale ? 0x262228 : 0x222624,
    roughness: 0.42,
    metalness: 0.35,
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: isFemale ? 0x4b2f35 : 0x453e2f,
    roughness: 0.85,
  });
  const jacketMat = new THREE.MeshPhysicalMaterial({
    map: jacketPBR.map,
    normalMap: jacketPBR.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.82,
    sheen: 0.45,
    sheenRoughness: 0.65,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: pantsPBR.map,
    normalMap: pantsPBR.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0xf0c8ab : 0xe3b592, roughness: 0.72 });
  const faceMat = new THREE.MeshStandardMaterial({ map: createFaceTexture(isFemale), roughness: 0.66 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3b261b, roughness: 0.68 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.25, metalness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8a929a, roughness: 0.3, metalness: 0.9 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1916, roughness: 0.62 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x12100e, roughness: 0.95 });
  const hairMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0x281614 : 0x1f1510, roughness: 0.56, metalness: 0.12 });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    color: isFemale ? 0xff7aa8 : 0xe89b38,
    roughness: 0.72,
    sheen: 0.55,
    side: THREE.DoubleSide,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffb703, emissiveIntensity: 2.0, roughness: 0.2 });

  const bodyPivot = new THREE.Group();
  g.add(bodyPivot);

  // --- ATHLETIC REALISTIC TORSO & TACTICAL CHEST RIG ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.1, 0.19, 12), skinMat);
  neck.position.y = 1.76;

  // Tapered chest + athletic waist
  const upperTorso = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.21 : 0.25, 0.28, 10, 16), jacketMat);
  upperTorso.position.y = 1.48;
  upperTorso.scale.set(isFemale ? 1.04 : 1.18, 1.0, 0.74);
  upperTorso.castShadow = true;

  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.19 : 0.24, isFemale ? 0.17 : 0.21, 0.28, 14), jacketMat);
  abdomen.position.y = 1.22;
  abdomen.scale.set(1.04, 1.0, 0.76);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.195 : 0.215, isFemale ? 0.245 : 0.23, 0.22, 14), pantsMat);
  pelvis.position.y = 1.0;
  pelvis.scale.set(1.05, 1.0, 0.8);

  // Armored Tactical Vest (Level-2 Rig!)
  const vest = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.42 : 0.5, 0.42, isFemale ? 0.34 : 0.37), armorMat);
  vest.position.y = 1.44;
  vest.castShadow = true;

  // Front Utility Pouches (3 stitched pouches across chest!)
  for (let i = -1; i <= 1; i++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.16, 0.085), pouchMat);
    pouch.position.set(i * (isFemale ? 0.13 : 0.15), 1.32, isFemale ? 0.195 : 0.215);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.09), armorMat);
    flap.position.set(i * (isFemale ? 0.13 : 0.15), 1.39, isFemale ? 0.198 : 0.218);
    bodyPivot.add(pouch, flap);
  }

  // Radio pack + antenna on left shoulder
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.15, 0.065), armorMat);
  radio.position.set(-0.2, 1.61, 0.15);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.26, 6), steelMat);
  antenna.position.set(-0.22, 1.78, 0.15);

  // Tactical Utility Belt + Brass Buckle + Canteen + Glowing Waist Lantern
  const belt = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.21 : 0.235, 0.045, 8, 20), leatherMat);
  belt.rotation.x = Math.PI / 2; belt.position.y = 1.09; belt.scale.set(1.06, 0.84, 1.0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.05), brassMat);
  buckle.position.set(0, 1.09, isFemale ? 0.2 : 0.225);
  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.13, 10), pouchMat);
  canteen.position.set(-0.26, 1.02, -0.02);
  const waistLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.14, 8), lanternGlowMat);
  waistLantern.position.set(0.26, 1.0, 0.08);
  const playerLight = new THREE.PointLight(isPartner ? 0xffa8d0 : 0xffcf70, 0.0, 13, 1.6);
  playerLight.position.set(0.3, 1.05, 0.15);

  bodyPivot.add(neck, upperTorso, abdomen, pelvis, vest, radio, antenna, belt, buckle, canteen, waistLantern, playerLight);

  // --- REALISTIC PROPORTIONED HEAD, BLINKING EYES, HAIR & SUNGLASSES ---
  const headGroup = new THREE.Group();
  headGroup.position.y = 2.04;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 22, 18), faceMat);
  head.rotation.y = -Math.PI / 2;
  head.scale.set(0.95, 1.05, 0.96);
  head.castShadow = true;

  const earGeo = new THREE.SphereGeometry(0.042, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat); earL.position.set(-0.215, -0.01, -0.01); earL.scale.set(0.5, 1.0, 0.65);
  const earR = earL.clone(); earR.position.x = 0.215;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 6), skinMat);
  nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.015, 0.222);

  const eyeL = createRealisticEye(isFemale ? 0x5c3724 : 0x2b5061);
  eyeL.position.set(-0.082, 0.02, 0.198); eyeL.rotation.y = -0.22;
  const eyeR = createRealisticEye(isFemale ? 0x5c3724 : 0x2b5061);
  eyeR.position.set(0.082, 0.02, 0.198); eyeR.rotation.y = 0.22;

  headGroup.add(head, earL, earR, nose, eyeL, eyeR);

  // Sleek Aviator Sunglasses resting stylishly on forehead / crown!
  const makeAviator = (yOff, zOff, tiltX) => {
    const sg = new THREE.Group();
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x111820, roughness: 0.08, metalness: 0.85, clearcoat: 1.0 });
    const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), lensMat);
    l1.position.set(-0.072, 0, 0); l1.scale.set(1.1, 0.82, 0.28);
    const l2 = l1.clone(); l2.position.x = 0.072;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.016), brassMat);
    bridge.position.y = 0.016;
    sg.add(l1, l2, bridge);
    sg.position.set(0, yOff, zOff);
    sg.rotation.x = tiltX;
    return sg;
  };

  let ponytailPivot = null;
  if (isFemale) {
    // Sleek layered hair + framed bangs + flowing ponytail + tactical headband/sunglasses
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairCap.position.set(0, 0.03, -0.02);
    const bangL = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), hairMat);
    bangL.position.set(-0.085, 0.13, 0.175); bangL.scale.set(1.25, 0.68, 0.52); bangL.rotation.z = 0.22;
    const bangR = bangL.clone(); bangR.position.x = 0.085; bangR.rotation.z = -0.22;
    const lockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 6, 10), hairMat);
    lockL.position.set(-0.2, -0.05, 0.06); lockL.rotation.z = -0.14;
    const lockR = lockL.clone(); lockR.position.x = 0.2; lockR.rotation.z = 0.14;

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.024, 6, 18), scarfMat);
    band.rotation.x = Math.PI / 2 - 0.22; band.position.set(0, 0.125, 0.0);

    ponytailPivot = new THREE.Group();
    ponytailPivot.position.set(0, -0.03, -0.23);
    const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.42, 8, 12), hairMat);
    pony.position.set(0, -0.2, -0.04); pony.scale.set(1.05, 1.0, 0.72);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 6, 14), scarfMat);
    tie.rotation.x = Math.PI / 2; tie.position.set(0, 0.02, -0.02);
    ponytailPivot.add(pony, tie);

    headGroup.add(hairCap, bangL, bangR, lockL, lockR, band, ponytailPivot, makeAviator(0.135, 0.195, -0.35));
  } else {
    // Realistic spiky layered boy hair + tactical headset-style cap/band + aviators on forehead!
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.236, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hairCap.position.set(0, 0.03, -0.015);
    for (let i = -2; i <= 2; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 6), hairMat);
      tuft.position.set(i * 0.068, 0.19, 0.145);
      tuft.rotation.set(0.75, 0, -i * 0.22);
      headGroup.add(tuft);
    }
    const earPiece = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 10), armorMat);
    earPiece.rotation.z = Math.PI / 2; earPiece.position.set(-0.225, -0.01, -0.01);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), steelMat);
    mic.rotation.z = 1.2; mic.position.set(-0.18, -0.06, 0.09);

    headGroup.add(hairCap, earPiece, mic, makeAviator(0.14, 0.195, -0.38));
  }
  bodyPivot.add(headGroup);

  // --- TACTICAL SHEMAGH / SCARF ---
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.052, 8, 20), scarfMat);
  scarfRing.rotation.x = Math.PI / 2; scarfRing.position.y = 1.72;
  const scarfTailGeo = new THREE.PlaneGeometry(0.21, 0.88, 2, 6);
  scarfTailGeo.translate(0, -0.44, 0);
  const scarfTail = new THREE.Mesh(scarfTailGeo, scarfMat);
  scarfTail.position.set(0.07, 1.7, -0.2); scarfTail.rotation.x = 0.34;
  bodyPivot.add(scarfRing, scarfTail);

  // --- LEVEL-2 TACTICAL BACKPACK + STRAPS ---
  const packW = isFemale ? 0.31 : 0.39;
  const packH = isFemale ? 0.4 : 0.48;
  const pack = new THREE.Mesh(new THREE.BoxGeometry(packW, packH, 0.21), pouchMat);
  pack.position.set(0, 1.43, -0.27); pack.castShadow = true;
  const packTop = new THREE.Mesh(new THREE.BoxGeometry(packW + 0.02, 0.11, 0.225), armorMat);
  packTop.position.set(0, 1.43 + packH * 0.4, -0.27);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.04), brassMat);
  clasp.position.set(0, 1.43 + packH * 0.36, -0.385);
  const sidePocket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.14), armorMat);
  sidePocket.position.set(packW * 0.52, 1.38, -0.27);
  const sidePocket2 = sidePocket.clone(); sidePocket2.position.x = -packW * 0.52;
  bodyPivot.add(pack, packTop, clasp, sidePocket, sidePocket2);

  // --- GOLDEN PROPOSAL RING (hidden until proposal!) ---
  const proposalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.032, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb703, emissiveIntensity: 2.3, metalness: 0.92, roughness: 0.08 })
  );
  proposalRing.position.set(0.32, 1.32, 0.48);
  proposalRing.visible = false;
  bodyPivot.add(proposalRing);

  // --- SCULPTED ARMS + ELBOW PADS + FINGERLESS GLOVES ---
  const makeArm = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * (isFemale ? 0.285 : 0.345), 1.61, 0);
    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.088 : 0.105, 10, 10), jacketMat);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.064 : 0.078, 0.22, 6, 10), jacketMat);
    upper.position.y = -0.15; upper.castShadow = true;
    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.06 : 0.072, 8, 8), armorMat);
    elbowPad.position.set(0, -0.31, -0.02);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.056 : 0.068, 0.2, 6, 10), skinMat);
    fore.position.y = -0.44;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.095 : 0.11, 0.11, 0.095), armorMat);
    glove.position.y = -0.59;
    const fingers = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.052 : 0.06, 8, 8), skinMat);
    fingers.position.set(0, -0.65, 0.01);
    piv.add(shoulderPad, upper, elbowPad, fore, glove, fingers);
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  bodyPivot.add(armL, armR);

  // --- ATHLETIC LEGS + KNEE PADS + THIGH STRAP + COMBAT BOOTS ---
  const makeLeg = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * (isFemale ? 0.13 : 0.145), 0.96, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.09 : 0.102, 0.3, 8, 12), pantsMat);
    thigh.position.y = -0.2; thigh.castShadow = true;
    if (side === 1) {
      // Tactical thigh holster strap
      const strap = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.096 : 0.108, 0.018, 6, 14), leatherMat);
      strap.rotation.x = Math.PI / 2; strap.position.y = -0.2;
      piv.add(strap);
    }
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.075), armorMat);
    knee.position.set(0, -0.42, 0.08);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.074 : 0.084, 0.28, 8, 12), pantsMat);
    calf.position.y = -0.6; calf.castShadow = true;
    const bootTop = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.18, 12), bootMat);
    bootTop.position.set(0, -0.78, 0.0);
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.1, 0.26), bootMat);
    bootFoot.position.set(0, -0.89, 0.06);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.045, 0.28), soleMat);
    sole.position.set(0, -0.945, 0.06);
    piv.add(thigh, knee, calf, bootTop, bootFoot, sole);
    return piv;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  bodyPivot.add(legL, legR);

  g.userData = {
    bodyPivot,
    headGroup,
    eyeL,
    eyeR,
    ponytailPivot,
    legL,
    legR,
    armL,
    armR,
    scarfTail,
    playerLight,
    proposalRing,
    scarfBasePos: scarfTailGeo.attributes.position.array.slice(),
    blinkOffset: Math.random() * 5,
  };
  return g;
}

export function animateCharacterDetails(charGroup, elapsed, moving, sprinting) {
  const d = charGroup && charGroup.userData;
  if (!d || !d.eyeL || !d.eyeR) return;
  const cycle = (elapsed + d.blinkOffset) % 3.8;
  const sy = cycle > 3.65 ? 0.14 : 1.0;
  d.eyeL.scale.y = sy;
  d.eyeR.scale.y = sy;
  if (d.ponytailPivot) {
    const sw = moving ? (sprinting ? 0.36 : 0.22) : 0.08;
    d.ponytailPivot.rotation.x = (moving ? 0.28 : 0.08) + Math.sin(elapsed * (moving ? 10 : 3.2)) * sw;
    d.ponytailPivot.rotation.z = Math.cos(elapsed * 2.8) * 0.09;
  }
}
