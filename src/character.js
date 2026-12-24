// Cute, expressive, stylized-realistic Boy & Girl character builder
// with painted face details, blinking eyes, sculpted hair, detailed outfits,
// lace/collar trim, brass buckles, feather hat / flower crown, and flowing scarf.
import * as THREE from "three";

// Paint crisp high-res expressive anime/Pixar-inspired face highlights onto head skin texture
function createFaceTexture(isFemale) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  // Warm soft skin base with gentle cheek-to-chin tone gradient
  const base = isFemale ? "#f4d0b6" : "#ecc19e";
  const blush = isFemale ? "rgba(244, 128, 152, 0.42)" : "rgba(235, 138, 120, 0.25)";
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // SphereGeometry UVs map front (+Z) around u = 0.25 (x=128) or u = 0.5 depending on rotation;
  // we rotate the head mesh so +Z aligns cleanly at center x = 256, y = 264.
  const cx = 256;
  const cy = 268;

  // Soft rosy blush on both cheeks
  const drawBlush = (bx) => {
    const g = ctx.createRadialGradient(bx, cy + 28, 2, bx, cy + 28, 38);
    g.addColorStop(0, blush);
    g.addColorStop(1, "rgba(244,128,152,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, cy + 28, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(cx - 56);
  drawBlush(cx + 56);

  // Cute tiny eyebrows
  ctx.strokeStyle = "#3a251c";
  ctx.lineWidth = isFemale ? 4.5 : 6.0;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 66, cy - 28);
  ctx.quadraticCurveTo(cx - 46, cy - 40, cx - 28, cy - 30);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 28, cy - 30);
  ctx.quadraticCurveTo(cx + 46, cy - 40, cx + 66, cy - 28);
  ctx.stroke();

  // Sweet gentle smile
  ctx.strokeStyle = isFemale ? "#a84e58" : "#8f4e3c";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy + 44);
  ctx.quadraticCurveTo(cx, cy + 56, cx + 18, cy + 44);
  ctx.stroke();

  // Subtle nose highlight
  ctx.fillStyle = "rgba(255, 240, 228, 0.45)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 16, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Create glossy layered cute eye with iris ring + double sparkle catchlights
function createEyeGroup(irisColor) {
  const g = new THREE.Group();
  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(0.056, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbfbff, roughness: 0.12 })
  );
  sclera.scale.set(0.95, 1.12, 0.55);

  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(0.039, 10, 10),
    new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.1, metalness: 0.15 })
  );
  iris.scale.set(0.95, 1.08, 0.42);
  iris.position.set(0, -0.004, 0.02);

  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x0e0f16 })
  );
  pupil.position.set(0, -0.004, 0.031);

  const shine1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  shine1.position.set(-0.014, 0.017, 0.039);

  const shine2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.007, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  shine2.position.set(0.014, -0.014, 0.038);

  g.add(sclera, iris, pupil, shine1, shine2);
  return g;
}

export function createCharacterMesh(gender = "male", isPartner = false) {
  const g = new THREE.Group();
  const isFemale = gender === "female";

  const tunicColor = isFemale
    ? (isPartner ? 0xd9487a : 0xb34b91)
    : (isPartner ? 0x265d8c : 0x1e6b78);
  const accentColor = isFemale ? 0xfff1f5 : 0xf4ece0;
  const scarfColor = isFemale ? 0xff9ec2 : 0xf4a536;
  const irisColor = isFemale ? 0x5c3724 : 0x294c5c;
  const hairHex = isFemale ? 0x2c1816 : 0x261912;

  const skinMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0xf4d0b6 : 0xecc19e, roughness: 0.72 });
  const faceMat = new THREE.MeshStandardMaterial({ map: createFaceTexture(isFemale), roughness: 0.68 });
  const tunicMat = new THREE.MeshPhysicalMaterial({
    color: tunicColor,
    roughness: 0.68,
    sheen: 0.85,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(isFemale ? 0xffd1e5 : 0x99e0eb),
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.82 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0x734038 : 0x613a20, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf6c957, roughness: 0.24, metalness: 0.88 });
  const scarfMat = new THREE.MeshPhysicalMaterial({ color: scarfColor, roughness: 0.6, sheen: 0.6, side: THREE.DoubleSide });
  const pantsMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0x452d44 : 0x2d353e, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0x4c282a : 0x2b1b12, roughness: 0.72 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.95 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.62, metalness: 0.08 });
  const rollMat = new THREE.MeshStandardMaterial({ color: 0x567a42, roughness: 0.88 });
  const lanternGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffb703, emissiveIntensity: 2.1, roughness: 0.2 });

  const bodyPivot = new THREE.Group();
  g.add(bodyPivot);

  // --- TORSO, NECK & LAYERED OUTFIT ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 12), skinMat);
  neck.position.y = 1.69;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.265 : 0.305, 0.48, 10, 16), tunicMat);
  torso.position.y = 1.29;
  torso.scale.set(isFemale ? 0.96 : 1.07, 1.0, 0.78);
  torso.castShadow = true;

  // Collar / Cream Lapel Trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.2 : 0.23, 0.055, 8, 18), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.59, 0.02);

  // Skirt / Layered Coat Hem with Cream Border Trim
  const hem = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.27 : 0.33, isFemale ? 0.56 : 0.43, isFemale ? 0.5 : 0.34, 18),
    tunicMat
  );
  hem.position.y = isFemale ? 0.81 : 0.86;
  hem.castShadow = true;

  const hemTrim = new THREE.Mesh(
    new THREE.TorusGeometry(isFemale ? 0.545 : 0.42, 0.032, 8, 22),
    trimMat
  );
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = isFemale ? 0.57 : 0.7;

  // Stitched Waist Belt + Brass Buckle + Heart/Compass Pendant
  const belt = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.275 : 0.32, 0.052, 8, 20), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.99;

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.06), brassMat);
  buckle.position.set(0, 0.99, 0.29);

  // Cute waist sash bow on the girl's dress back
  if (isFemale) {
    const bowGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const bowL = new THREE.Mesh(bowGeo, scarfMat);
    bowL.position.set(-0.085, 0.98, -0.32); bowL.scale.set(1.3, 0.75, 0.5);
    const bowR = bowL.clone(); bowR.position.x = 0.085;
    bodyPivot.add(bowL, bowR);
  }

  // Golden cross-body strap on boy
  if (!isFemale) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.028, 6, 18), leatherMat);
    strap.position.set(0, 1.32, 0);
    strap.rotation.set(0.25, 0.35, 0.75);
    bodyPivot.add(strap);
  }

  // Glowing waist lantern charm!
  const waistLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.16, 8), lanternGlowMat);
  waistLantern.position.set(isFemale ? 0.34 : 0.35, 0.87, 0.14);
  const playerLight = new THREE.PointLight(isPartner ? 0xffa8d0 : 0xffcf70, 0.0, 13, 1.6);
  playerLight.position.set(0.36, 0.95, 0.2);

  bodyPivot.add(neck, torso, collar, hem, hemTrim, belt, buckle, waistLantern, playerLight);

  // --- CUTE EXPRESSIVE HEAD, EARS, BLINKING EYES & SCULPTED HAIR ---
  const headGroup = new THREE.Group();
  headGroup.position.y = 2.0;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.305, 22, 18), faceMat);
  head.rotation.y = -Math.PI / 2; // align painted blush/smile/brows straight forward (+Z)
  head.scale.set(1.03, 0.98, 0.99);
  head.castShadow = true;

  // Cute tiny ears
  const earGeo = new THREE.SphereGeometry(0.062, 10, 10);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.3, -0.02, -0.02); earL.scale.set(0.55, 0.95, 0.65);
  const earR = earL.clone(); earR.position.x = 0.3;

  // Tiny sculpted button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
  nose.position.set(0, -0.02, 0.295);

  // Glossy double-sparkle eyes (grouped so they blink smoothly!)
  const eyeL = createEyeGroup(irisColor);
  eyeL.position.set(-0.115, 0.015, 0.268);
  eyeL.rotation.y = -0.22;
  const eyeR = createEyeGroup(irisColor);
  eyeR.position.set(0.115, 0.015, 0.268);
  eyeR.rotation.y = 0.22;

  headGroup.add(head, earL, earR, nose, eyeL, eyeR);

  let ponytailPivot = null;
  if (isFemale) {
    // Full sculpted rounded hair cap + soft side bangs + swaying ponytail + flower crown!
    const topHair = new THREE.Mesh(new THREE.SphereGeometry(0.322, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64), hairMat);
    topHair.position.set(0, 0.03, -0.025);
    headGroup.add(topHair);

    // Cute soft side framing hair locks
    const sideLockGeo = new THREE.CapsuleGeometry(0.075, 0.36, 6, 10);
    const lockL = new THREE.Mesh(sideLockGeo, hairMat);
    lockL.position.set(-0.265, -0.08, 0.09); lockL.rotation.z = -0.14;
    const lockR = lockL.clone(); lockR.position.x = 0.265; lockR.rotation.z = 0.14;
    // Soft forehead bangs
    const bangL = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), hairMat);
    bangL.position.set(-0.12, 0.17, 0.235); bangL.scale.set(1.2, 0.72, 0.55); bangL.rotation.z = 0.22;
    const bangR = bangL.clone(); bangR.position.x = 0.12; bangR.rotation.z = -0.22;
    headGroup.add(lockL, lockR, bangL, bangR);

    // Animated flowing ponytail!
    ponytailPivot = new THREE.Group();
    ponytailPivot.position.set(0, -0.05, -0.29);
    const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 8, 12), hairMat);
    pony.position.set(0, -0.2, -0.05); pony.scale.set(1.05, 1.0, 0.72);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 6, 14), scarfMat);
    ribbon.rotation.x = Math.PI / 2; ribbon.position.set(0, 0.02, -0.02);
    ponytailPivot.add(pony, ribbon);
    headGroup.add(ponytailPivot);

    // Detailed Botanical Flower Crown
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.032, 6, 18), new THREE.MeshStandardMaterial({ color: 0x4e8c3a, roughness: 0.8 }));
    crown.rotation.x = Math.PI / 2 - 0.16; crown.position.set(0, 0.19, 0.0);
    const flCols = [0xff7eb3, 0xfff2cc, 0xff9f68, 0xff6b9d, 0xc7a2ff];
    for (let i = 0; i < 5; i++) {
      const a = -0.92 + i * 0.46;
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.058, 8, 8),
        new THREE.MeshStandardMaterial({ color: flCols[i], emissive: flCols[i], emissiveIntensity: 0.25 })
      );
      fl.position.set(Math.sin(a) * 0.29, 0.21, Math.cos(a) * 0.28);
      headGroup.add(fl);
    }
    headGroup.add(crown);
  } else {
    // Stylish layered boy hair + swept bangs + explorer hat with feather charm!
    const topHair = new THREE.Mesh(new THREE.SphereGeometry(0.318, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    topHair.position.set(0, 0.03, -0.02);
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), hairMat);
    bang.position.set(-0.08, 0.16, 0.235); bang.scale.set(1.3, 0.65, 0.55); bang.rotation.z = 0.25;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.048, 20), leatherMat);
    brim.position.y = 0.22; brim.castShadow = true;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.305, 0.072, 18), brassMat);
    hatBand.position.y = 0.28;
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.295, 0.25, 18), leatherMat);
    hatTop.position.y = 0.39;
    // Cute golden-teal feather tucked into hat band!
    const feather = new THREE.Mesh(
      new THREE.ConeGeometry(0.048, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: 0x4fd1c5, roughness: 0.55 })
    );
    feather.position.set(0.28, 0.36, -0.04);
    feather.rotation.z = -0.45;
    headGroup.add(topHair, bang, brim, hatBand, hatTop, feather);
  }
  bodyPivot.add(headGroup);

  // --- NECK SCARF + FLOWING CLOTH TAIL ---
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.068, 8, 20), scarfMat);
  scarfRing.rotation.x = Math.PI / 2; scarfRing.position.y = 1.67;
  const scarfTailGeo = new THREE.PlaneGeometry(0.25, 0.96, 2, 6);
  scarfTailGeo.translate(0, -0.48, 0);
  const scarfTail = new THREE.Mesh(scarfTailGeo, scarfMat);
  scarfTail.position.set(0.08, 1.66, -0.22);
  scarfTail.rotation.x = 0.36;
  bodyPivot.add(scarfRing, scarfTail);

  // --- DETAILED BACKPACK / SATCHEL ---
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.34 : 0.46, isFemale ? 0.38 : 0.52, 0.24),
    leatherMat
  );
  pack.position.set(0, 1.32, isFemale ? -0.34 : -0.33);
  pack.castShadow = true;
  const packFlap = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.36 : 0.48, 0.12, 0.26),
    brassMat
  );
  packFlap.position.set(0, isFemale ? 1.49 : 1.56, isFemale ? -0.34 : -0.33);
  bodyPivot.add(pack, packFlap);
  if (!isFemale) {
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.52, 12), rollMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 1.67, -0.33);
    bodyPivot.add(bedroll);
  }

  // --- GOLDEN PROPOSAL RING ---
  const proposalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.032, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb703, emissiveIntensity: 2.3, metalness: 0.92, roughness: 0.08 })
  );
  proposalRing.position.set(0.36, 1.34, 0.55);
  proposalRing.visible = false;
  bodyPivot.add(proposalRing);

  // --- ARMS WITH PUFFED SLEEVES, CUFFS & CUTE HANDS ---
  const makeArm = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * (isFemale ? 0.34 : 0.4), 1.55, 0);
    if (isFemale) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), tunicMat);
      puff.position.y = -0.02;
      piv.add(puff);
    }
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.072 : 0.09, 0.42, 6, 10), tunicMat);
    arm.position.y = -0.27; arm.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.076 : 0.094, isFemale ? 0.072 : 0.09, 0.07, 10), trimMat);
    cuff.position.y = -0.46;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), skinMat);
    hand.position.y = -0.55;
    piv.add(arm, cuff, hand);
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  bodyPivot.add(armL, armR);

  // --- LEGS WITH LACED BOOTS & SOLES ---
  const makeLeg = (side) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.16, 0.82, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.092 : 0.11, 0.46, 6, 10), pantsMat);
    leg.position.y = -0.32; leg.castShadow = true;
    const bootTop = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.14, 10), bootMat);
    bootTop.position.set(0, -0.58, 0.01);
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.28), bootMat);
    bootFoot.position.set(0, -0.68, 0.06);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.3), soleMat);
    sole.position.set(0, -0.75, 0.06);
    piv.add(leg, bootTop, bootFoot, sole);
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

// Helper to animate blinking eyes & swaying ponytail each frame
export function animateCharacterDetails(charGroup, elapsed, moving, sprinting) {
  const d = charGroup.userData;
  if (!d) return;
  const cycle = (elapsed + d.blinkOffset) % 3.8;
  const blinking = cycle > 3.65;
  const sy = blinking ? 0.14 : 1.0;
  d.eyeL.scale.y = sy;
  d.eyeR.scale.y = sy;
  if (d.ponytailPivot) {
    const sw = moving ? (sprinting ? 0.36 : 0.22) : 0.08;
    d.ponytailPivot.rotation.x = (moving ? 0.28 : 0.08) + Math.sin(elapsed * (moving ? 10 : 3.2)) * sw;
    d.ponytailPivot.rotation.z = Math.cos(elapsed * 2.8) * 0.09;
  }
}
