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

export function instantiateGLBCharacter(gender = "male", isPartner = false) {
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

  model.traverse((obj) => {
    if (obj.isMesh) {
      if (!isFemale && obj.name && /beard/i.test(obj.name)) {
        obj.visible = false;
        return;
      }
      obj.castShadow = true;
      obj.receiveShadow = false;
      if (obj.material) {
        obj.material = obj.material.clone();
        obj.material.envMapIntensity = 0.78;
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
  proposalRing.position.set(0, 1.32, 0.68);
  proposalRing.visible = false;
  wrapper.add(proposalRing);

  // Softly curl all finger joints inward so hands NEVER look like stiff flat paddles!
  const fingerCurl = (side, finger, seg, amount) => {
    const fb = findBone(model, `${side}Hand${finger}${seg}`);
    if (!fb) return;
    const qCurl = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, side === "Left" ? -1 : 1),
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
  const restLocalQ = {};
  const restRelModelQ = {};
  const wrapperInvInit = new THREE.Quaternion();
  wrapper.getWorldQuaternion(wrapperInvInit).invert();

  boneNames.forEach((n) => {
    const b = findBone(model, n);
    if (!b || !b.parent) return;
    bones[n] = b;
    restLocalQ[n] = b.quaternion.clone();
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
    boneNames.forEach((n) => {
      if (bones[n] && restLocalQ[n]) bones[n].quaternion.copy(restLocalQ[n]);
    });
    wrapper.updateMatrixWorld(true);
  }

  // Relaxed, natural human arm drop angles (slightly soft outward ~10°, NOT stiff rods!)
  //   boy.glb REST LeftArm = (0.50, -0.86) -> dropZ -0.44 brings arm softly beside hip
  //   girl.glb REST LeftArm = (1.00, -0.02) -> dropZ -1.46 brings arm softly beside hip
  const leftDropZ = isFemale ? -1.46 : -0.44;
  const rightDropZ = isFemale ? 1.46 : 0.44;

  // Slightly softer forearm drop angle curves elbow gently inward toward body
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

  wrapper.userData = {
    isGLB: true,
    model,
    bones,
    playerLight,
    proposalRing,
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
        if (!danceAction.isRunning()) { danceAction.play(); wasDancing = true; }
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

      // --- 8 CUTE & STYLISH POSES ---
      if (effectivePose === "propose") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.44, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.08, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.14, 0, 0, true);
        setBoneCharDelta("Head", -0.18, 0, 0);
        setBoneCharDelta("LeftUpLeg", -1.15, 0, 0, true); setBoneCharDelta("LeftLeg", 1.25);
        setBoneCharDelta("RightUpLeg", 0.35, 0, 0, true); setBoneCharDelta("RightLeg", 1.2);
        setBoneCharDelta("LeftArm", -0.25, 0, leftDropZ * 0.9, true);
        setBoneCharDelta("LeftForeArm", -0.58, 0, leftForeDropZ * 0.85, true);
        setBoneCharDelta("LeftHand", -0.1, 0.15, leftForeDropZ * 0.8);
        setBoneCharDelta("RightArm", -1.28, -0.12, rightDropZ * 0.25, true);
        setBoneCharDelta("RightForeArm", -1.48, -0.12, 0.12, true);
        setBoneCharDelta("RightHand", -0.15, 0, 0);
        return;
      }

      if (effectivePose === "sit") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.56, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, -0.04, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.06, 0, 0, true);
        setBoneCharDelta("Head", Math.sin(animPhase * 0.6) * 0.04, Math.sin(animPhase * 0.4) * 0.14, 0);
        setBoneCharDelta("LeftUpLeg", -1.4, 0, -0.1, true); setBoneCharDelta("LeftLeg", 1.25);
        setBoneCharDelta("RightUpLeg", -1.4, 0, 0.1, true); setBoneCharDelta("RightLeg", 1.25);
        setBoneCharDelta("LeftArm", -0.55, 0.12, leftDropZ * 0.8, true);
        setBoneCharDelta("LeftForeArm", -1.05, 0.25, leftForeDropZ * 0.55);
        setBoneCharDelta("RightArm", -0.55, -0.12, rightDropZ * 0.8, true);
        setBoneCharDelta("RightForeArm", -1.05, -0.25, rightForeDropZ * 0.55);
        return;
      }

      if (effectivePose === "wave") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0, 0, -0.05, true);
        setBoneCharDelta("Head", -0.05, 0.08, 0.1);
        setBoneCharDelta("LeftUpLeg", 0, 0, 0, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -0.08, 0, leftDropZ, true);
        setBoneCharDelta("LeftForeArm", -0.38, 0.1, leftForeDropZ);
        const w = Math.sin(animPhase * 3.4);
        setBoneCharDelta("RightArm", -0.28, 0, isFemale ? -1.15 : -2.1, true);
        setBoneCharDelta("RightForeArm", -0.38, 0, (isFemale ? -1.45 : -1.9) + w * 0.36);
        return;
      }

      if (effectivePose === "heart") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY + Math.abs(Math.sin(animPhase)) * 0.04, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", -0.06, 0, 0, true);
        setBoneCharDelta("Head", -0.08, 0, Math.sin(animPhase) * 0.07);
        setBoneCharDelta("LeftUpLeg", 0, 0, -0.06, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0.06, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -0.18, 0, isFemale ? 1.05 : 2.05, true);
        setBoneCharDelta("LeftForeArm", -0.18, 0, isFemale ? 2.35 : 2.65);
        setBoneCharDelta("RightArm", -0.18, 0, isFemale ? -1.05 : -2.05, true);
        setBoneCharDelta("RightForeArm", -0.18, 0, isFemale ? -2.35 : -2.65);
        return;
      }

      if (effectivePose === "hug") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.1, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.08, 0, 0, true);
        setBoneCharDelta("Head", -0.08, 0, 0.08);
        setBoneCharDelta("LeftUpLeg", 0, 0, 0, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -1.25, 0.38, leftDropZ * 0.35, true);
        setBoneCharDelta("LeftForeArm", -1.35, 0.65, 0);
        setBoneCharDelta("RightArm", -1.25, -0.38, rightDropZ * 0.35, true);
        setBoneCharDelta("RightForeArm", -1.35, -0.65, 0);
        return;
      }

      if (effectivePose === "peace") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = 0;
        setBoneCharDelta("Spine", 0, -0.18, 0.08, true);
        setBoneCharDelta("Head", -0.04, 0.14, -0.12);
        setBoneCharDelta("LeftUpLeg", -0.14, 0, -0.08, true); setBoneCharDelta("LeftLeg", 0.18);
        setBoneCharDelta("RightUpLeg", 0.08, 0, 0.08, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", -0.25, 0, leftDropZ * 0.85, true);
        setBoneCharDelta("LeftForeArm", -0.78, 0.32, leftForeDropZ * 0.6);
        setBoneCharDelta("RightArm", -1.1, -0.25, rightDropZ * 0.2, true);
        setBoneCharDelta("RightForeArm", -1.85, 0.18, -0.2);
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
        setBoneCharDelta("LeftArm", -0.95 + d * 0.52, 0.15, leftDropZ * 0.45, true);
        setBoneCharDelta("LeftForeArm", -1.35 + dc * 0.35, 0.25, leftForeDropZ * 0.3);
        setBoneCharDelta("RightArm", -0.95 - d * 0.52, -0.15, rightDropZ * 0.45, true);
        setBoneCharDelta("RightForeArm", -1.35 - dc * 0.35, -0.25, rightForeDropZ * 0.3);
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
        setBoneCharDelta("LeftArm", -1.35 + s * 0.78, 0, leftDropZ * 0.35, true);
        setBoneCharDelta("LeftForeArm", -1.55 + s * 0.55, 0, leftForeDropZ * 0.2);
        setBoneCharDelta("RightArm", -1.35 - s * 0.78, 0, rightDropZ * 0.35, true);
        setBoneCharDelta("RightForeArm", -1.55 - s * 0.55, 0, rightForeDropZ * 0.2);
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
