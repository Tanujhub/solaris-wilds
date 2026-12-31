// Real casual human GLB character loader (boy.glb = Ready Player Me young man, girl.glb = Michelle)
// Upgrades natural human posture:
//   - Softly relaxed fingers (curled naturally from flat T-pose boards!)
//   - Natural resting elbow bend + soft shoulder drop (zero stiff "rod" hands!)
//   - Opposite smooth arm/elbow/wrist/shoulder/spine/leg gait during Walk & Run
//   - Smooth cross-posed 8-pose library (Normal, Wave, Heart, Propose, Dance, Hug, Peace, Sit)
//   - Subtle grounded contact-shadow disc beneath feet for crisp realism in all quality modes!
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const loader = new GLTFLoader();
const cache = { boy: null, girl: null };
let loadPromise = null;

function findBone(root, shortName) {
  let found = null;
  root.traverse((obj) => {
    if (found || !obj.name) return;
    const clean = obj.name.replace(/^mixamorig:?/i, "");
    if (clean.toLowerCase() === shortName.toLowerCase()) found = obj;
  });
  return found;
}

function makeContactShadowTex() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, "rgba(0,0,0,0.48)");
  g.addColorStop(0.55, "rgba(0,0,0,0.18)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const sharedContactShadowTex = makeContactShadowTex();

export function preloadGLBCharacters(onProgress) {
  if (loadPromise) return loadPromise;
  loadPromise = Promise.all([
    loader.loadAsync("assets/boy.glb").then((gltf) => {
      cache.boy = gltf;
      if (onProgress) onProgress("Loaded young boy 3D character...");
    }).catch(() => null),
    loader.loadAsync("assets/girl.glb").then((gltf) => {
      cache.girl = gltf;
      if (onProgress) onProgress("Loaded girl 3D character...");
    }).catch(() => null),
  ]);
  return loadPromise;
}

export const OUTFIT_CARDS = [
  { id: "street",   name: "Street Hoodie", icon: "hoodie",  dressStyle: "default", top: "#3b4252", bottom: "#20242c", hair: "#2b1e16", shoes: "#f1f5f9", skin: "#ffffff", dressTint: "#d8e0eb", accent: "#e2e8f0" },
  { id: "romance",  name: "Romantic Date", icon: "dress",   dressStyle: "skirt",   top: "#e05678", bottom: "#3f2e3e", hair: "#3d261c", shoes: "#f8edf2", skin: "#f8e3d6", dressTint: "#ffccd9", accent: "#ffd166" },
  { id: "gala",     name: "Royal Gala",    icon: "gown",    dressStyle: "gown",    top: "#1e3a8a", bottom: "#172554", hair: "#211c1a", shoes: "#e5e9f0", skin: "#f5decb", dressTint: "#bdd4ff", accent: "#f4c553" },
  { id: "newyear",  name: "2027 Gold",     icon: "party",   dressStyle: "gown",    top: "#1f2430", bottom: "#141820", hair: "#1a1410", shoes: "#f6d87b", skin: "#f5dfd0", dressTint: "#ffe7a3", accent: "#ffd166" },
  { id: "sakura",   name: "Sakura Dream",  icon: "skirt",   dressStyle: "skirt",   top: "#f284a4", bottom: "#5e4352", hair: "#3b222a", shoes: "#fff0f3", skin: "#fae5dc", dressTint: "#ffd6e3", accent: "#ffffff" },
  { id: "beach",    name: "Summer Beach",  icon: "shirt",   dressStyle: "default", top: "#2a9d8f", bottom: "#d9c39b", hair: "#5a3d2b", shoes: "#f8f4ec", skin: "#f2d2b6", dressTint: "#c4f1eb", accent: "#f4a261" },
  { id: "explorer", name: "Forest Ranger", icon: "cape",    dressStyle: "cape",    top: "#4a6b48", bottom: "#4d3e31", hair: "#3a281d", shoes: "#3b2a20", skin: "#f0d5be", dressTint: "#c8dcc4", accent: "#d4a056" },
  { id: "stealth",  name: "Midnight Noir", icon: "jacket",  dressStyle: "cape",    top: "#22252c", bottom: "#14161a", hair: "#141418", shoes: "#d4d4d8", skin: "#f5dfd0", dressTint: "#aeb6c4", accent: "#ff6b9d" },
];

export const LOOK_PRESETS = {
  casual:   { top: "#ffffff", bottom: "#ffffff", hair: "#ffffff", shoes: "#ffffff", skin: "#ffffff", dressTint: "#ffffff" },
  romance:  { top: "#e05678", bottom: "#3f2e3e", hair: "#3d261c", shoes: "#f3e8ee", skin: "#f8e3d6", dressTint: "#ffccd9" },
  royal:    { top: "#3b6fd8", bottom: "#273047", hair: "#211c1a", shoes: "#e5e9f0", skin: "#f5decb", dressTint: "#c8dcff" },
  sage:     { top: "#588157", bottom: "#5c4d3e", hair: "#5a3d2b", shoes: "#d6ccb8", skin: "#f3d8c4", dressTint: "#d5e8d0" },
  sunset:   { top: "#e08e45", bottom: "#3d3530", hair: "#2b1c12", shoes: "#f2e6d0", skin: "#efd0b8", dressTint: "#ffe0b8" },
  noir:     { top: "#2d3138", bottom: "#1d1f24", hair: "#16161a", shoes: "#d4d4d8", skin: "#f5dfd0", dressTint: "#b8bec8" },
  lavender: { top: "#9b5de5", bottom: "#332940", hair: "#2c1e2e", shoes: "#efe6ff", skin: "#f8e2d8", dressTint: "#e2ccff" },
  ocean:    { top: "#1d8a99", bottom: "#1d3557", hair: "#2b1f18", shoes: "#e0fbfc", skin: "#f3d8c2", dressTint: "#bdeef2" },
  sakura:   { top: "#f284a4", bottom: "#5e4352", hair: "#3b222a", shoes: "#fff0f3", skin: "#fae5dc", dressTint: "#ffd6e3" },
  gold:     { top: "#d4a017", bottom: "#3b2f21", hair: "#1f1812", shoes: "#f6e7c1", skin: "#ecc8aa", dressTint: "#ffebb3" },
};

export function instantiateGLBCharacter(gender = "male", isPartner = false, initialLook = null) {
  const isFemale = gender === "female";
  const src = isFemale ? cache.girl : cache.boy;
  if (!src) return null;

  const wrapper = new THREE.Group();
  const model = SkeletonUtils.clone(src.scene);

  // Measure & normalize both humans to athletic natural heights facing +Z
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const targetH = isFemale ? 1.96 : 2.1;
  const scale = rawSize.y > 0.1 ? targetH / rawSize.y : 1.0;
  model.scale.setScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const basePosY = -scaledBox.min.y;
  model.position.y = basePosY;

  const lookMats = { top: [], bottom: [], hair: [], shoes: [], skin: [], dress: [] };
  const boyHeadwearMeshes = [];
  model.traverse((obj) => {
    if (obj.isMesh) {
      if (!isFemale && obj.name && /beard/i.test(obj.name)) {
        obj.visible = false;
        return;
      }
      if (!isFemale && ((obj.material && /headwear/i.test(obj.material.name || "")) || /headwear/i.test(obj.name || ""))) {
        boyHeadwearMeshes.push(obj);
      }
      obj.castShadow = true;
      obj.receiveShadow = false;
      if (obj.material) {
        obj.material = obj.material.clone();
        obj.material.envMapIntensity = 0.78;
        const mName = (obj.material.name || "").toLowerCase();
        const oName = (obj.name || "").toLowerCase();
        if (isFemale) {
          lookMats.dress.push(obj.material);
        } else if (mName.includes("outfit_top") || oName.includes("outfit_top")) {
          lookMats.top.push(obj.material);
        } else if (mName.includes("outfit_bottom") || oName.includes("outfit_bottom")) {
          lookMats.bottom.push(obj.material);
        } else if (mName.includes("footwear") || oName.includes("footwear")) {
          lookMats.shoes.push(obj.material);
        } else if (mName.includes("headwear") || mName.includes("hair") || oName.includes("hair") || oName === "mesh") {
          lookMats.hair.push(obj.material);
        } else if (mName.includes("skin") || mName.includes("body") || oName.includes("head") || oName.includes("body")) {
          lookMats.skin.push(obj.material);
        }
      }
    }
  });
  wrapper.add(model);

  // Grounded contact shadow disc (keeps characters firmly planted on all GPUs!)
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: sharedContactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  wrapper.add(shadowDisc);

  // Night waist lantern glow
  const playerLight = new THREE.PointLight(isPartner ? 0xffa8d0 : 0xffcf70, 0.0, 14, 1.5);
  playerLight.position.set(0, 1.25, 0.28);
  wrapper.add(playerLight);

  // Glowing golden proposal ring
  const proposalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.036, 8, 20),
    new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffb703,
      emissiveIntensity: 2.4,
      metalness: 0.92,
      roughness: 0.08,
    })
  );
  proposalRing.position.set(0, 0.92, 0.62);
  proposalRing.visible = false;
  model.add(proposalRing);

  // Softly curl all finger joints INTO the palm (local +X bends +Y fingers toward +Z palm!)
  const fingerCurl = (side, finger, seg, amount) => {
    const fb = findBone(model, `${side}Hand${finger}${seg}`);
    if (!fb) return;
    const qCurl = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      amount
    );
    fb.quaternion.multiply(qCurl);
  };
  ["Left", "Right"].forEach((side) => {
    ["Index", "Middle", "Ring", "Pinky"].forEach((finger, idx) => {
      const base = 0.26 + idx * 0.045;
      fingerCurl(side, finger, 1, base);
      fingerCurl(side, finger, 2, base * 1.15);
      fingerCurl(side, finger, 3, base * 0.8);
    });
    fingerCurl(side, "Thumb", 1, 0.18);
    fingerCurl(side, "Thumb", 2, 0.22);
  });

  // Capture exact REST local & world quaternions for every major body bone
  wrapper.updateMatrixWorld(true);
  const boneNames = [
    "Hips", "Spine", "Spine1", "Neck", "Head",
    "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand",
    "RightShoulder", "RightArm", "RightForeArm", "RightHand",
    "LeftUpLeg", "LeftLeg", "RightUpLeg", "RightLeg",
  ];
  const bones = {};
  const restRelModelQ = {};
  const allRestTransforms = [];
  const wrapperInvInit = new THREE.Quaternion();
  wrapper.getWorldQuaternion(wrapperInvInit).invert();

  // Snapshot ALL bones (pos, quat, scale) so exiting SambaDance restores girl.glb completely!
  model.traverse((obj) => {
    if (obj.isBone) {
      allRestTransforms.push({
        bone: obj,
        pos: obj.position.clone(),
        quat: obj.quaternion.clone(),
        scale: obj.scale.clone(),
      });
    }
  });

  boneNames.forEach((n) => {
    const b = findBone(model, n);
    if (!b || !b.parent) return;
    bones[n] = b;
    const wq = new THREE.Quaternion();
    b.getWorldQuaternion(wq);
    restRelModelQ[n] = wrapperInvInit.clone().multiply(wq);
  });

  const tmpWrapWQ = new THREE.Quaternion();
  const tmpParentWQ = new THREE.Quaternion();
  const tmpTargetWQ = new THREE.Quaternion();
  const tmpDeltaQ = new THREE.Quaternion();
  const tmpAxisQ = new THREE.Quaternion();
  const tmpAxis = new THREE.Vector3();

  // Exact LIVE character-space delta rotation (works cleanly on upper arms, forearms/elbows, hands & legs!)
  function setBoneCharDelta(name, pitchX = 0, yawY = 0, rollZ = 0, updateChildren = false) {
    const b = bones[name];
    if (!b || !b.parent || !restRelModelQ[name]) return;

    wrapper.getWorldQuaternion(tmpWrapWQ);
    tmpDeltaQ.identity();
    if (rollZ !== 0) {
      tmpAxis.set(0, 0, 1).applyQuaternion(tmpWrapWQ);
      tmpAxisQ.setFromAxisAngle(tmpAxis, rollZ);
      tmpDeltaQ.premultiply(tmpAxisQ);
    }
    if (yawY !== 0) {
      tmpAxis.set(0, 1, 0).applyQuaternion(tmpWrapWQ);
      tmpAxisQ.setFromAxisAngle(tmpAxis, yawY);
      tmpDeltaQ.premultiply(tmpAxisQ);
    }
    if (pitchX !== 0) {
      tmpAxis.set(1, 0, 0).applyQuaternion(tmpWrapWQ);
      tmpAxisQ.setFromAxisAngle(tmpAxis, pitchX);
      tmpDeltaQ.premultiply(tmpAxisQ);
    }

    tmpTargetWQ.copy(tmpWrapWQ).multiply(restRelModelQ[name]).premultiply(tmpDeltaQ);
    b.parent.getWorldQuaternion(tmpParentWQ);
    b.quaternion.copy(tmpParentWQ.invert().multiply(tmpTargetWQ));
    if (updateChildren) b.updateMatrixWorld(true);
  }

  function resetAllRest() {
    for (const r of allRestTransforms) {
      r.bone.position.copy(r.pos);
      r.bone.quaternion.copy(r.quat);
      r.bone.scale.copy(r.scale);
    }
    wrapper.updateMatrixWorld(true);
  }

  // Exact vertical-down baseline offsets for BOTH A-pose (boy.glb) and T-pose (girl.glb)
  //   boy.glb REST LeftArm = (0.50, -0.86) -> -0.52 points arm straight down
  //   girl.glb REST LeftArm = (1.00, -0.02) -> -1.55 points arm straight down
  const lDown = isFemale ? -1.55 : -0.52;
  const rDown = -lDown;
  const leftDropZ = isFemale ? -1.46 : -0.44;
  const rightDropZ = isFemale ? 1.46 : 0.44;
  const leftForeDropZ = isFemale ? -1.42 : -0.34;
  const rightForeDropZ = isFemale ? 1.42 : 0.34;

  let mixer = null;
  let danceAction = null;
  if (isFemale && src.animations) {
    const dance = src.animations.find((a) => a.name.toLowerCase().includes("dance"));
    if (dance) {
      mixer = new THREE.AnimationMixer(model);
      danceAction = mixer.clipAction(dance);
    }
  }

  let animPhase = 0;
  let activePose = "normal";
  let wasDancing = false;

  const hatGroups = {};
  const maskGroups = {};
  const dressGroups = {};
  const dressMats = [];
  const accentMats = [];
  const attachAccessories = () => {
    wrapper.updateMatrixWorld(true);
    const headBone = bones.Head;
    const neckBone = bones.Neck || bones.Spine1;
    const hipsBone = bones.Hips;
    const spineBone = bones.Spine1 || bones.Spine;
    // Helper: create a wrapper group anchored to bone whose local axes match upright character meters!
    const safeInv = (v) => (Number.isFinite(v) && Math.abs(v) > 1e-4 ? 1 / Math.abs(v) : 1);
    const makeAnchor = (bone) => {
      const ws = new THREE.Vector3();
      bone.getWorldScale(ws);
      const bwq = new THREE.Quaternion();
      bone.getWorldQuaternion(bwq);
      const anchor = new THREE.Group();
      anchor.scale.set(safeInv(ws.x), safeInv(ws.y), safeInv(ws.z));
      anchor.quaternion.copy(bwq.invert().multiply(wrapper.getWorldQuaternion(new THREE.Quaternion())));
      bone.add(anchor);
      return anchor;
    };

    if (headBone) {
      const headAnchor = makeAnchor(headBone);

      // Flower Crown
      const crown = new THREE.Group();
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.115, 0.012, 6, 20),
        new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.85 })
      );
      band.rotation.x = Math.PI / 2;
      crown.add(band);
      const flCols = [0xff8fab, 0xffe5ec, 0xffd166, 0xff7096, 0xffffff];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fl = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.025, 0),
          new THREE.MeshStandardMaterial({ color: flCols[i % flCols.length], roughness: 0.5 })
        );
        fl.position.set(Math.cos(a) * 0.118, 0.01, Math.sin(a) * 0.118);
        crown.add(fl);
      }
      crown.position.set(0, isFemale ? 0.245 : 0.215, isFemale ? -0.02 : 0.01);
      crown.visible = false;
      headAnchor.add(crown);
      hatGroups.flower_crown = crown;

      // Coastal Sun Hat
      const sunHat = new THREE.Group();
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.27, 0.018, 20),
        new THREE.MeshStandardMaterial({ color: 0xdcc492, roughness: 0.88 })
      );
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.125, 0.095, 16),
        new THREE.MeshStandardMaterial({ color: 0xd6ba82, roughness: 0.88 })
      );
      top.position.y = 0.05;
      const ribbonMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0xc94f6e : 0x2b4560, roughness: 0.65 });
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.128, 0.022, 16), ribbonMat);
      ribbon.position.y = 0.02;
      sunHat.add(brim, top, ribbon);
      sunHat.position.set(0, isFemale ? 0.255 : 0.225, isFemale ? -0.02 : 0);
      sunHat.visible = false;
      headAnchor.add(sunHat);
      hatGroups.sun_hat = sunHat;

      // Sporty Cap
      const cap = new THREE.Group();
      const capMat = new THREE.MeshStandardMaterial({ color: 0x283448, roughness: 0.72 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.13), capMat);
      visor.position.set(0, 0.005, 0.12);
      visor.rotation.x = 0.12;
      cap.add(dome, visor);
      cap.position.set(0, isFemale ? 0.235 : 0.205, isFemale ? -0.02 : 0.01);
      cap.visible = false;
      headAnchor.add(cap);
      hatGroups.cap = cap;

      // Knit Winter Beanie with Pom-Pom
      const beanie = new THREE.Group();
      const beanieMat = new THREE.MeshStandardMaterial({ color: 0xb54454, roughness: 0.92 });
      const bDome = new THREE.Mesh(new THREE.SphereGeometry(0.124, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), beanieMat);
      const bCuff = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 8, 18), beanieMat);
      bCuff.rotation.x = Math.PI / 2;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf4ece4, roughness: 0.95 }));
      pom.position.y = 0.135;
      beanie.add(bDome, bCuff, pom);
      beanie.position.set(0, isFemale ? 0.235 : 0.208, isFemale ? -0.02 : 0);
      beanie.visible = false;
      headAnchor.add(beanie);
      hatGroups.beanie = beanie;

      // Golden Royal Crown
      const rCrown = new THREE.Group();
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c553, metalness: 0.9, roughness: 0.18 });
      const gemMat = new THREE.MeshStandardMaterial({ color: 0xe63946, emissive: 0x550011, roughness: 0.15 });
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.105, 0.055, 16, 1, true), goldMat);
      baseRing.material.side = THREE.DoubleSide;
      rCrown.add(baseRing);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.075, 4), goldMat);
        spike.position.set(Math.cos(a) * 0.106, 0.055, Math.sin(a) * 0.106);
        rCrown.add(spike);
        if (i % 2 === 0) {
          const gem = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), gemMat);
          gem.position.set(Math.cos(a) * 0.114, 0, Math.sin(a) * 0.114);
          rCrown.add(gem);
        }
      }
      rCrown.position.set(0, isFemale ? 0.26 : 0.23, isFemale ? -0.02 : 0);
      rCrown.visible = false;
      headAnchor.add(rCrown);
      hatGroups.crown = rCrown;

      // Fun Party Hat
      const party = new THREE.Group();
      const pMat = new THREE.MeshStandardMaterial({ color: 0x9b5de5, roughness: 0.6 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 14), pMat);
      cone.position.y = 0.11;
      const pPom = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), goldMat);
      pPom.position.y = 0.23;
      party.add(cone, pPom);
      party.position.set(0, isFemale ? 0.255 : 0.225, isFemale ? -0.02 : 0);
      party.visible = false;
      headAnchor.add(party);
      hatGroups.party = party;

      // --- SEPARATE FACE / MASK / EYEWEAR ---
      const shades = new THREE.Group();
      const lensMat = new THREE.MeshStandardMaterial({ color: 0x11151c, metalness: 0.88, roughness: 0.12 });
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2 });
      const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.032, 0.012), lensMat);
      lensL.position.set(-0.036, 0, 0);
      const lensR = lensL.clone(); lensR.position.x = 0.036;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.006, 0.01), frameMat);
      shades.add(lensL, lensR, bridge);
      shades.position.set(0, isFemale ? 0.085 : 0.095, isFemale ? 0.125 : 0.132);
      shades.visible = false;
      headAnchor.add(shades);
      maskGroups.shades = shades;

      // Masquerade Party Mask
      const masq = new THREE.Group();
      const mqMat = new THREE.MeshStandardMaterial({ color: 0x22202a, roughness: 0.35, metalness: 0.45 });
      accentMats.push(mqMat);
      const mqPlate = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.058, 0.022), mqMat);
      const mqTrim = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.009, 0.025), goldMat);
      mqTrim.position.y = 0.028;
      const mqEyeL = new THREE.Mesh(new THREE.CircleGeometry(0.02, 10), new THREE.MeshBasicMaterial({ color: 0x050507 }));
      mqEyeL.position.set(-0.038, 0, 0.013);
      const mqEyeR = mqEyeL.clone(); mqEyeR.position.x = 0.038;
      masq.add(mqPlate, mqTrim, mqEyeL, mqEyeR);
      masq.position.set(0, isFemale ? 0.085 : 0.095, isFemale ? 0.124 : 0.132);
      masq.visible = false;
      headAnchor.add(masq);
      maskGroups.masquerade = masq;

      // Stylish Cloth Face Mask (open-ended DoubleSide pushed clear of nose!)
      const cm = new THREE.Group();
      const cmMat = new THREE.MeshStandardMaterial({ color: 0x252830, roughness: 0.85, side: THREE.DoubleSide });
      const cmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.09, 0.074, 12, 1, true, -0.95, 1.9), cmMat);
      cm.add(cmMesh);
      cm.position.set(0, isFemale ? 0.03 : 0.038, isFemale ? 0.064 : 0.072);
      cm.visible = false;
      headAnchor.add(cm);
      maskGroups.cloth_mask = cm;
    }

    if (neckBone) {
      const neckAnchor = makeAnchor(neckBone);
      const scarf = new THREE.Group();
      const scarfMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0xe05678 : 0xb54434, roughness: 0.88 });
      accentMats.push(scarfMat);
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 16), scarfMat);
      wrap.rotation.x = Math.PI / 2;
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.28, 0.018), scarfMat);
      tail.position.set(0.05, -0.15, 0.11);
      tail.rotation.z = 0.12;
      scarf.add(wrap, tail);
      scarf.position.set(0, 0.02, 0);
      scarf.visible = false;
      neckAnchor.add(scarf);
      maskGroups.scarf = scarf;
    }

    // --- TAILORED LAYERED 3D DRESS / SKIRT / CAPE SILHOUETTES (with waist sash & gold trim!) ---
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4c553, metalness: 0.86, roughness: 0.22 });
    if (hipsBone) {
      const hipsAnchor = makeAnchor(hipsBone);
      const skirtMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0xe05678 : 0x3b6fd8, roughness: 0.72, side: THREE.DoubleSide });
      dressMats.push(skirtMat);

      // Pleated Evening Gown with Gold Waist Belt & Hem Trim
      const gown = new THREE.Group();
      const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.44, 0.88, 20, 1, true), skirtMat);
      gBody.position.y = -0.44; gBody.castShadow = true;
      const gBelt = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.022, 8, 20), goldTrimMat);
      gBelt.rotation.x = Math.PI / 2; gBelt.position.y = -0.02;
      const gHem = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.015, 6, 24), goldTrimMat);
      gHem.rotation.x = Math.PI / 2; gHem.position.y = -0.87;
      gown.add(gBody, gBelt, gHem);
      gown.visible = false;
      hipsAnchor.add(gown);
      dressGroups.gown = gown;

      // Flared Summer Skirt with Satin Sash Belt
      const skirt = new THREE.Group();
      const sBody = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.35, 0.44, 18, 1, true), skirtMat);
      sBody.position.y = -0.22; sBody.castShadow = true;
      const sBelt = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.02, 8, 18), goldTrimMat);
      sBelt.rotation.x = Math.PI / 2; sBelt.position.y = -0.02;
      skirt.add(sBody, sBelt);
      skirt.visible = false;
      hipsAnchor.add(skirt);
      dressGroups.skirt = skirt;
    }

    if (spineBone) {
      const spineAnchor = makeAnchor(spineBone);
      const capeMat = new THREE.MeshStandardMaterial({ color: 0x7a1f32, roughness: 0.78, side: THREE.DoubleSide });
      const cape = new THREE.Group();
      const cCloth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.44, 1.05, 12, 1, true, Math.PI * 0.65, Math.PI * 0.7), capeMat);
      cCloth.position.set(0, -0.34, -0.07); cCloth.rotation.x = 0.08; cCloth.castShadow = true;
      const cClasp = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.016, 6, 16), goldTrimMat);
      cClasp.rotation.x = Math.PI / 2; cClasp.position.set(0, 0.14, 0);
      cape.add(cCloth, cClasp);
      cape.visible = false;
      spineAnchor.add(cape);
      dressGroups.cape = cape;
    }
  };
  attachAccessories();

  function applyLook(look) {
    if (!look) return;
    if (isFemale) {
      // Keep single-material girl.glb bright & natural (gentle pastel tint only, never crush skin dark!)
      const c = new THREE.Color(look.dressTint || "#ffffff");
      c.lerp(new THREE.Color("#ffffff"), 0.45);
      lookMats.dress.forEach((m) => m.color.copy(c));
    } else {
      lookMats.top.forEach((m) => m.color.set(look.top || "#ffffff"));
      lookMats.bottom.forEach((m) => m.color.set(look.bottom || "#ffffff"));
      lookMats.hair.forEach((m) => m.color.set(look.hair || "#ffffff"));
      lookMats.shoes.forEach((m) => m.color.set(look.shoes || "#ffffff"));
      lookMats.skin.forEach((m) => m.color.set(look.skin || "#ffffff"));
    }
    const hatKey = look.hat || "none";
    if (!isFemale) {
      // Hide boy.glb built-in cap whenever wearing a custom hat OR cap_off!
      boyHeadwearMeshes.forEach((m) => { m.visible = hatKey === "none"; });
    }
    Object.keys(hatGroups).forEach((k) => { hatGroups[k].visible = k === hatKey; });

    const maskKey = look.mask || "none";
    Object.keys(maskGroups).forEach((k) => { maskGroups[k].visible = k === maskKey; });

    const dStyle = look.dressStyle || "default";
    Object.keys(dressGroups).forEach((k) => { dressGroups[k].visible = k === dStyle; });
    const dColor = (look.top && look.top !== "#ffffff") ? look.top : (look.dressTint && look.dressTint !== "#ffffff" ? look.dressTint : (isFemale ? "#e05678" : "#3b6fd8"));
    dressMats.forEach((m) => m.color.set(dColor));
  }
  if (initialLook) applyLook(initialLook);

  wrapper.userData = {
    isGLB: true,
    model,
    bones,
    playerLight,
    proposalRing,
    applyLook,
    setPose(poseName) {
      activePose = poseName || "normal";
      if (danceAction) {
        if (activePose === "dance") {
          danceAction.reset().play();
          wasDancing = true;
        } else if (wasDancing) {
          danceAction.stop();
          wasDancing = false;
          resetAllRest();
        }
      }
      proposalRing.visible = activePose === "propose";
    },
    getPose() {
      return activePose;
    },
    updateAnim(dt, moving, sprinting, inWater = false, kneeling = false, poseOverride = null) {
      const pose = kneeling ? "propose" : (poseOverride || activePose);
      const effectivePose = (moving && (pose === "sit" || pose === "propose" || pose === "dance")) ? "normal" : pose;

      if (effectivePose === "dance" && danceAction) {
        model.position.y = basePosY;
        model.rotation.x = 0;
        if (!wasDancing) { danceAction.reset().play(); wasDancing = true; }
        else if (!danceAction.isRunning()) { danceAction.play(); }
        mixer.update(dt);
        return;
      } else if (wasDancing && danceAction) {
        danceAction.stop();
        wasDancing = false;
        resetAllRest();
      }

      const freq = inWater ? 5.2 : sprinting ? 11.2 : moving ? 7.6 : 2.1;
      animPhase += dt * freq;
      const s = Math.sin(animPhase);
      const c = Math.cos(animPhase);

      // Clear stale twist/wrist rotations before non-normal poses
      if (effectivePose !== "normal") {
        setBoneCharDelta("Spine1", 0, 0, 0, true);
        setBoneCharDelta("LeftHand", 0, 0, lDown);
        setBoneCharDelta("RightHand", 0, 0, rDown);
      }

      // --- 12 CUTE & STYLISH POSES (normalized vertical baseline for BOTH boy & girl rigs!) ---
      if (effectivePose === "propose") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.56, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.06, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.14, 0, 0, true);
        setBoneCharDelta("Head", -0.18, 0, 0);
        setBoneCharDelta("LeftUpLeg", -1.25, 0, 0, true); setBoneCharDelta("LeftLeg", 0.16);
        setBoneCharDelta("RightUpLeg", 0.15, 0, 0, true); setBoneCharDelta("RightLeg", 1.42);
        setBoneCharDelta("LeftArm", -0.22, 0, lDown + 0.08, true);
        setBoneCharDelta("LeftForeArm", -0.52, 0, lDown + 0.12);
        setBoneCharDelta("RightArm", -1.25, -0.1, rDown - 0.08, true);
        setBoneCharDelta("RightForeArm", -1.45, -0.12, rDown - 0.06);
        return;
      }

      if (effectivePose === "sit") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.45, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, -0.02, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.06, 0, 0, true);
        setBoneCharDelta("Head", Math.sin(animPhase * 0.6) * 0.04, Math.sin(animPhase * 0.4) * 0.12, 0);
        setBoneCharDelta("LeftUpLeg", -1.42, 0, -0.08, true); setBoneCharDelta("LeftLeg", 0.18);
        setBoneCharDelta("RightUpLeg", -1.42, 0, 0.08, true); setBoneCharDelta("RightLeg", 0.18);
        setBoneCharDelta("LeftArm", -0.45, 0.08, lDown + 0.12, true);
        setBoneCharDelta("LeftForeArm", -0.95, 0.18, lDown + 0.18);
        setBoneCharDelta("RightArm", -0.45, -0.08, rDown - 0.12, true);
        setBoneCharDelta("RightForeArm", -0.95, -0.18, rDown - 0.18);
        return;
      }

      if (effectivePose === "wave") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0, 0, -0.04, true);
        setBoneCharDelta("Head", -0.05, 0.08, 0.08);
        setBoneCharDelta("LeftUpLeg", 0, 0, 0, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -0.08, 0, lDown, true);
        setBoneCharDelta("LeftForeArm", -0.34, 0.1, lDown + 0.06);
        const w = Math.sin(animPhase * 3.4);
        setBoneCharDelta("RightArm", 0.22, 0, isFemale ? -1.15 : -2.1, true);
        setBoneCharDelta("RightForeArm", 0.26, 0, (isFemale ? -1.75 : -2.55) + w * 0.26);
        return;
      }

      if (effectivePose === "heart") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY + Math.abs(Math.sin(animPhase)) * 0.04, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", -0.05, 0, 0, true);
        setBoneCharDelta("Head", -0.06, 0, Math.sin(animPhase) * 0.06);
        setBoneCharDelta("LeftUpLeg", 0, 0, -0.05, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0.05, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", 0.18, 0, isFemale ? 1.05 : 2.05, true);
        setBoneCharDelta("LeftForeArm", 0.2, 0, isFemale ? 2.35 : 3.05);
        setBoneCharDelta("RightArm", 0.18, 0, isFemale ? -1.05 : -2.05, true);
        setBoneCharDelta("RightForeArm", 0.2, 0, isFemale ? -2.35 : -3.05);
        return;
      }

      if (effectivePose === "kiss") {
        // Tender romantic kiss pose: gentle forward lean, same local head tilt -> opposite world tilt!
        const sway = Math.sin(animPhase * 0.9) * 0.025;
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.05, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.12, 0, sway, true);
        setBoneCharDelta("Head", 0.06, 0, 0.18);
        setBoneCharDelta("LeftUpLeg", 0, 0, -0.02, true); setBoneCharDelta("LeftLeg", 0.03);
        setBoneCharDelta("RightUpLeg", 0, 0, 0.02, true); setBoneCharDelta("RightLeg", 0.03);
        setBoneCharDelta("LeftArm", -0.78, 0.18, lDown + 0.14, true);
        setBoneCharDelta("LeftForeArm", -1.12, 0.35, lDown + 0.22);
        setBoneCharDelta("RightArm", -0.78, -0.18, rDown - 0.14, true);
        setBoneCharDelta("RightForeArm", -1.12, -0.35, rDown - 0.22);
        return;
      }

      if (effectivePose === "toast") {
        const bob = Math.sin(animPhase * 1.8) * 0.035;
        model.position.y = basePosY + Math.abs(bob) * 0.35;
        model.rotation.x = 0;
        setBoneCharDelta("Spine", -0.04, 0, bob * 0.4, true);
        setBoneCharDelta("Head", -0.08, 0, bob * 0.3);
        setBoneCharDelta("LeftUpLeg", 0, 0, -0.04, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0.04, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -0.22, 0, lDown + 0.08, true);
        setBoneCharDelta("LeftForeArm", -0.58, 0.14, lDown + 0.14);
        setBoneCharDelta("RightArm", -1.35, -0.1, rDown - 0.1, true);
        setBoneCharDelta("RightForeArm", -1.78 + bob * 2.5, -0.12, rDown - 0.06);
        return;
      }

      if (effectivePose === "cheer") {
        const hp = Math.abs(Math.sin(animPhase * 2.4));
        model.position.y = basePosY + hp * 0.2;
        model.rotation.x = 0;
        setBoneCharDelta("Spine", -0.06, 0, Math.sin(animPhase * 1.2) * 0.05, true);
        setBoneCharDelta("Head", -0.14, 0, 0);
        setBoneCharDelta("LeftUpLeg", -hp * 0.14, 0, -0.08, true); setBoneCharDelta("LeftLeg", hp * 0.24);
        setBoneCharDelta("RightUpLeg", -hp * 0.14, 0, 0.08, true); setBoneCharDelta("RightLeg", hp * 0.24);
        setBoneCharDelta("LeftArm", 0.2, 0, isFemale ? 1.32 : 2.32, true);
        setBoneCharDelta("LeftForeArm", 0.22, 0, isFemale ? 1.48 : 2.48);
        setBoneCharDelta("RightArm", 0.2, 0, isFemale ? -1.32 : -2.32, true);
        setBoneCharDelta("RightForeArm", 0.22, 0, isFemale ? -1.48 : -2.48);
        return;
      }

      if (effectivePose === "waltz") {
        const d = Math.sin(animPhase * 1.45);
        const dc = Math.cos(animPhase * 1.45);
        model.position.y = basePosY + Math.abs(d) * 0.04;
        model.rotation.x = 0;
        setBoneCharDelta("Spine", 0.03 * dc, d * 0.18, d * 0.08, true);
        setBoneCharDelta("Head", -0.04, -d * 0.1, isPartner ? -0.08 : 0.08);
        setBoneCharDelta("LeftUpLeg", d * 0.16, 0, -0.04, true); setBoneCharDelta("LeftLeg", Math.max(0, -d) * 0.26);
        setBoneCharDelta("RightUpLeg", -d * 0.16, 0, 0.04, true); setBoneCharDelta("RightLeg", Math.max(0, d) * 0.26);
        setBoneCharDelta("LeftArm", -0.88 + d * 0.1, 0.18, lDown + 0.18, true);
        setBoneCharDelta("LeftForeArm", -1.12, 0.28, lDown + 0.24);
        setBoneCharDelta("RightArm", -0.76 - d * 0.1, -0.22, rDown - 0.18, true);
        setBoneCharDelta("RightForeArm", -1.04, -0.2, rDown - 0.24);
        return;
      }

      if (effectivePose === "hug") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.08, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.08, 0, 0, true);
        setBoneCharDelta("Head", -0.06, 0, 0.08);
        setBoneCharDelta("LeftUpLeg", 0, 0, 0, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -1.12, 0.28, lDown + 0.16, true);
        setBoneCharDelta("LeftForeArm", -1.28, 0.52, lDown + 0.24);
        setBoneCharDelta("RightArm", -1.12, -0.28, rDown - 0.16, true);
        setBoneCharDelta("RightForeArm", -1.28, -0.52, rDown - 0.24);
        return;
      }

      if (effectivePose === "peace") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = 0;
        setBoneCharDelta("Spine", 0, -0.16, 0.06, true);
        setBoneCharDelta("Head", -0.04, 0.12, -0.1);
        setBoneCharDelta("LeftUpLeg", -0.12, 0, -0.06, true); setBoneCharDelta("LeftLeg", 0.16);
        setBoneCharDelta("RightUpLeg", 0.06, 0, 0.06, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -0.22, 0, lDown + 0.08, true);
        setBoneCharDelta("LeftForeArm", -0.72, 0.26, lDown + 0.16);
        setBoneCharDelta("RightArm", -1.05, -0.2, rDown - 0.12, true);
        setBoneCharDelta("RightForeArm", -1.78, 0.14, rDown - 0.08);
        return;
      }

      if (effectivePose === "dance") {
        const d = Math.sin(animPhase * 2.2);
        const dc = Math.cos(animPhase * 2.2);
        model.position.y = basePosY + Math.abs(d) * 0.085;
        model.rotation.x = 0;
        setBoneCharDelta("Spine", 0.05 * dc, d * 0.24, d * 0.11, true);
        setBoneCharDelta("Head", -0.06, -d * 0.16, -d * 0.09);
        setBoneCharDelta("LeftUpLeg", d * 0.24, 0, -0.07, true); setBoneCharDelta("LeftLeg", Math.max(0, -d) * 0.42);
        setBoneCharDelta("RightUpLeg", -d * 0.24, 0, 0.07, true); setBoneCharDelta("RightLeg", Math.max(0, d) * 0.42);
        setBoneCharDelta("LeftArm", -0.92 + d * 0.45, 0.12, lDown + 0.18, true);
        setBoneCharDelta("LeftForeArm", -1.28 + dc * 0.3, 0.2, lDown + 0.22);
        setBoneCharDelta("RightArm", -0.92 - d * 0.45, -0.12, rDown - 0.18, true);
        setBoneCharDelta("RightForeArm", -1.28 - dc * 0.3, -0.2, rDown - 0.22);
        return;
      }

      // --- NORMAL NATURAL FULL-BODY LOCOMOTION (SOFT RELAXED ARMS, ELBOWS & HANDS!) ---
      model.rotation.x = THREE.MathUtils.lerp(
        model.rotation.x,
        inWater ? 0.52 : (moving && sprinting ? 0.12 : 0.0),
        Math.min(1, dt * 8)
      );

      if (inWater) {
        model.position.y = basePosY + Math.sin(animPhase * 0.5) * 0.09;
        setBoneCharDelta("Spine", -0.08, s * 0.14, 0, true);
        setBoneCharDelta("Head", -0.22, 0, 0);
        setBoneCharDelta("LeftUpLeg", s * 0.46, 0, 0, true); setBoneCharDelta("LeftLeg", 0.32);
        setBoneCharDelta("RightUpLeg", -s * 0.46, 0, 0, true); setBoneCharDelta("RightLeg", 0.32);
        setBoneCharDelta("LeftArm", -1.3 + s * 0.72, 0, lDown + 0.25, true);
        setBoneCharDelta("LeftForeArm", -1.5 + s * 0.5, 0, lDown + 0.22);
        setBoneCharDelta("RightArm", -1.3 - s * 0.72, 0, rDown - 0.25, true);
        setBoneCharDelta("RightForeArm", -1.5 - s * 0.5, 0, rDown - 0.22);
      } else if (moving) {
        const legAmp = sprinting ? 0.7 : 0.48;
        const armAmp = sprinting ? 0.88 : 0.58;
        model.position.y = basePosY + Math.abs(c) * (sprinting ? 0.08 : 0.042);

        setBoneCharDelta("Spine", sprinting ? 0.09 : 0.04, -s * 0.11, s * 0.025, true);
        setBoneCharDelta("Spine1", 0, -s * 0.09, 0, true);
        setBoneCharDelta("Head", -0.04, s * 0.12, 0);

        setBoneCharDelta("LeftUpLeg", s * legAmp, 0, 0, true);
        setBoneCharDelta("LeftLeg", Math.max(0, -c) * (sprinting ? 0.8 : 0.46));
        setBoneCharDelta("RightUpLeg", -s * legAmp, 0, 0, true);
        setBoneCharDelta("RightLeg", Math.max(0, c) * (sprinting ? 0.8 : 0.46));

        const lSwing = -s * armAmp;
        const rSwing = s * armAmp;
        setBoneCharDelta("LeftArm", lSwing, 0, leftDropZ * 0.96, true);
        setBoneCharDelta("RightArm", rSwing, 0, rightDropZ * 0.96, true);

        // Soft, visibly bent natural elbow pump + relaxed wrist follow-through!
        const lElbow = lSwing - (sprinting ? 0.88 : 0.48) - Math.max(0, -lSwing) * 0.34;
        const rElbow = rSwing - (sprinting ? 0.88 : 0.48) - Math.max(0, -rSwing) * 0.34;
        setBoneCharDelta("LeftForeArm", lElbow, 0.08, leftForeDropZ * 0.92, true);
        setBoneCharDelta("RightForeArm", rElbow, -0.08, rightForeDropZ * 0.92, true);
        setBoneCharDelta("LeftHand", lElbow - 0.12, 0, leftForeDropZ * 0.88);
        setBoneCharDelta("RightHand", rElbow - 0.12, 0, rightForeDropZ * 0.88);
      } else {
        // NATURAL RELAXED HUMAN IDLE (soft breathing shoulders + gently bent elbows + relaxed hands!)
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", s * 0.025, 0, 0, true);
        setBoneCharDelta("Spine1", s * 0.018, Math.sin(animPhase * 0.42) * 0.035, 0, true);
        setBoneCharDelta("Head", -s * 0.015, Math.sin(animPhase * 0.46) * 0.11, 0);

        setBoneCharDelta("LeftUpLeg", 0, 0, -0.025, true); setBoneCharDelta("LeftLeg", 0.04);
        setBoneCharDelta("RightUpLeg", 0, 0, 0.025, true); setBoneCharDelta("RightLeg", 0.04);

        const breathArm = s * 0.045;
        const lIdleElb = isFemale ? -0.34 : -0.18;
        const rIdleElb = isFemale ? -0.34 : -0.18;
        setBoneCharDelta("LeftArm", breathArm - 0.06, 0, leftDropZ + s * 0.025, true);
        setBoneCharDelta("LeftForeArm", lIdleElb + breathArm, 0.1, leftForeDropZ * 0.92, true);
        setBoneCharDelta("LeftHand", lIdleElb - 0.08, 0.08, leftForeDropZ * 0.85);

        setBoneCharDelta("RightArm", -breathArm - 0.06, 0, rightDropZ - s * 0.025, true);
        setBoneCharDelta("RightForeArm", rIdleElb - breathArm, -0.1, rightForeDropZ * 0.92, true);
        setBoneCharDelta("RightHand", rIdleElb - 0.08, -0.08, rightForeDropZ * 0.85);
      }
    },
  };

  wrapper.userData.updateAnim(0.016, false, false, false, false, "normal");
  return wrapper;
}
