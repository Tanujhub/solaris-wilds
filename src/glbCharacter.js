// Real casual human GLB character loader (boy.glb = Ready Player Me young man, girl.glb = Michelle)
// Uses LIVE character-space parent quaternion conversion so EVERY joint —
// shoulders, arms, ELBOWS (forearms!), wrists, spine, head, hips, legs & knees —
// moves naturally in TRUE human forward/back/up/down directions on BOTH rigs!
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
  const targetH = isFemale ? 1.98 : 2.12;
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
        obj.material.envMapIntensity = 0.82;
      }
    }
  });
  wrapper.add(model);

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

  // Capture exact REST local & world quaternions for every bone
  wrapper.updateMatrixWorld(true);
  const boneNames = [
    "Hips", "Spine", "Spine1", "Neck", "Head",
    "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand",
    "RightShoulder", "RightArm", "RightForeArm", "RightHand",
    "LeftUpLeg", "LeftLeg", "RightUpLeg", "RightLeg",
  ];
  const bones = {};
  const restLocalQ = {};
  const restRelModelQ = {}; // bone's rest orientation in wrapper-local space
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

  // Reusable temporaries (zero GC churn per frame!)
  const tmpWrapWQ = new THREE.Quaternion();
  const tmpParentWQ = new THREE.Quaternion();
  const tmpTargetWQ = new THREE.Quaternion();
  const tmpDeltaQ = new THREE.Quaternion();
  const tmpAxisQ = new THREE.Quaternion();
  const tmpAxis = new THREE.Vector3();

  // Compute EXACT target WORLD orientation from wrapper's TRUE character axes:
  //   pitchX: +X right-hand rule (negative = pitch hanging limb FORWARD toward +Z!)
  //   yawY:   +Y up (twist left/right)
  //   rollZ:  +Z forward (negative = drop LeftArm DOWN, positive = drop RightArm DOWN!)
  // Works on ANY hierarchy — upper arms, forearms/elbows, hands, spine, legs — even AFTER parent moved!
  function setBoneCharDelta(name, pitchX = 0, yawY = 0, rollZ = 0, updateChildren = false) {
    const b = bones[name];
    if (!b || !b.parent || !restRelModelQ[name]) return;

    // Reset bone to its rest orientation relative to wrapper's CURRENT rotation, then apply delta in wrapper space!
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

    // targetWorldQ = tmpDeltaQ * (wrapperWorldQ * restRelModelQ)
    tmpTargetWQ.copy(tmpWrapWQ).multiply(restRelModelQ[name]).premultiply(tmpDeltaQ);

    // Convert live targetWorldQ -> parent's CURRENT local space!
    b.parent.getWorldQuaternion(tmpParentWQ);
    b.quaternion.copy(tmpParentWQ.invert().multiply(tmpTargetWQ));

    if (updateChildren) {
      b.updateMatrixWorld(true);
    }
  }

  function resetAllRest() {
    boneNames.forEach((n) => {
      if (bones[n] && restLocalQ[n]) bones[n].quaternion.copy(restLocalQ[n]);
    });
    wrapper.updateMatrixWorld(true);
  }

  // Exact arm drop angles measured from GLB node data so BOTH boy & girl arms hang naturally by hips!
  //   boy.glb REST LeftArm = (0.50, -0.86, -0.07) -> dropZ -0.38 -> (0.16, -0.98)
  //   girl.glb REST LeftArm = (1.00, -0.02, 0.01) -> dropZ -1.40 -> (0.17, -0.98)
  const leftDropZ = isFemale ? -1.40 : -0.38;
  const rightDropZ = isFemale ? 1.40 : 0.38;

  // Natural elbow drop matches parent arm (so forearm hangs relaxed straight down!)
  const leftForeDropZ = isFemale ? -1.40 : -0.32;
  const rightForeDropZ = isFemale ? 1.40 : 0.32;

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

      const freq = inWater ? 5.2 : sprinting ? 11.2 : moving ? 7.6 : 2.2;
      animPhase += dt * freq;
      const s = Math.sin(animPhase);
      const c = Math.cos(animPhase);

      // --- 8 CUTE & STYLISH POSES (Live Parent-Space Exact Math!) ---
      if (effectivePose === "propose") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.44, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.08, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.14, 0, 0, true);
        setBoneCharDelta("Head", -0.18, 0, 0);
        setBoneCharDelta("LeftUpLeg", -1.15, 0, 0, true);
        setBoneCharDelta("LeftLeg", 1.25);
        setBoneCharDelta("RightUpLeg", 0.35, 0, 0, true);
        setBoneCharDelta("RightLeg", 1.2);
        setBoneCharDelta("LeftArm", -0.2, 0, leftDropZ * 0.9, true);
        setBoneCharDelta("LeftForeArm", -0.45, 0, leftForeDropZ * 0.9);
        setBoneCharDelta("RightArm", -1.35, -0.1, rightDropZ * 0.25, true);
        setBoneCharDelta("RightForeArm", -1.45, -0.15, 0.15);
        return;
      }

      if (effectivePose === "sit") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.56, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, -0.04, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0.06, 0, 0, true);
        setBoneCharDelta("Head", Math.sin(animPhase * 0.6) * 0.04, Math.sin(animPhase * 0.4) * 0.14, 0);
        setBoneCharDelta("LeftUpLeg", -1.4, 0, -0.1, true);
        setBoneCharDelta("LeftLeg", 1.25);
        setBoneCharDelta("RightUpLeg", -1.4, 0, 0.1, true);
        setBoneCharDelta("RightLeg", 1.25);
        setBoneCharDelta("LeftArm", -0.55, 0.12, leftDropZ * 0.8, true);
        setBoneCharDelta("LeftForeArm", -0.95, 0.25, leftForeDropZ * 0.6);
        setBoneCharDelta("RightArm", -0.55, -0.12, rightDropZ * 0.8, true);
        setBoneCharDelta("RightForeArm", -0.95, -0.25, rightForeDropZ * 0.6);
        return;
      }

      if (effectivePose === "wave") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", 0, 0, -0.06, true);
        setBoneCharDelta("Head", -0.05, 0.08, 0.1);
        setBoneCharDelta("LeftUpLeg", 0, 0, 0, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0, true); setBoneCharDelta("RightLeg", 0);
        setBoneCharDelta("LeftArm", 0.0, 0, leftDropZ, true);
        setBoneCharDelta("LeftForeArm", -0.18, 0, leftForeDropZ);
        // Right arm raised high waving cleanly side-to-side!
        const w = Math.sin(animPhase * 3.4);
        setBoneCharDelta("RightArm", -0.25, 0, isFemale ? -1.15 : -2.15, true);
        setBoneCharDelta("RightForeArm", -0.35, 0, isFemale ? -1.45 + w * 0.38 : -1.9 + w * 0.38);
        return;
      }

      if (effectivePose === "heart") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY + Math.abs(Math.sin(animPhase)) * 0.04, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", -0.06, 0, 0, true);
        setBoneCharDelta("Head", -0.08, 0, Math.sin(animPhase) * 0.07);
        setBoneCharDelta("LeftUpLeg", 0, 0, -0.06, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0.06, true); setBoneCharDelta("RightLeg", 0);
        // Both arms curved high overhead forming a giant heart!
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
        setBoneCharDelta("LeftForeArm", -0.75, 0.35, leftForeDropZ * 0.6);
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
        setBoneCharDelta("LeftForeArm", -1.25 + dc * 0.35, 0.25, leftForeDropZ * 0.3);
        setBoneCharDelta("RightArm", -0.95 - d * 0.52, -0.15, rightDropZ * 0.45, true);
        setBoneCharDelta("RightForeArm", -1.25 - dc * 0.35, -0.25, rightForeDropZ * 0.3);
        return;
      }

      // --- NORMAL NATURAL FULL-BODY LOCOMOTION (REAL HAND, ELBOW, SHOULDER, SPINE & LEG SWING!) ---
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
        const armAmp = sprinting ? 0.86 : 0.56;
        model.position.y = basePosY + Math.abs(c) * (sprinting ? 0.08 : 0.042);

        // Counter-twisting spine & shoulders first, updating children so arms ride naturally!
        setBoneCharDelta("Spine", sprinting ? 0.09 : 0.04, -s * 0.11, s * 0.025, true);
        setBoneCharDelta("Spine1", 0, -s * 0.09, 0, true);
        setBoneCharDelta("Head", -0.04, s * 0.12, 0);

        // Legs + bent knees
        setBoneCharDelta("LeftUpLeg", s * legAmp, 0, 0, true);
        setBoneCharDelta("LeftLeg", Math.max(0, -c) * (sprinting ? 0.8 : 0.46));
        setBoneCharDelta("RightUpLeg", -s * legAmp, 0, 0, true);
        setBoneCharDelta("RightLeg", Math.max(0, c) * (sprinting ? 0.8 : 0.46));

        // Upper arms swing TRUE forward & back in OPPOSITE phase to legs!
        const lSwing = -s * armAmp;
        const rSwing = s * armAmp;
        setBoneCharDelta("LeftArm", lSwing, 0, leftDropZ, true);
        setBoneCharDelta("RightArm", rSwing, 0, rightDropZ, true);

        // Elbows bend naturally forward slightly more as each hand comes forward!
        setBoneCharDelta("LeftForeArm", lSwing - (sprinting ? 0.72 : 0.38) - Math.max(0, -lSwing) * 0.32, 0, leftForeDropZ * 0.94);
        setBoneCharDelta("RightForeArm", rSwing - (sprinting ? 0.72 : 0.38) - Math.max(0, -rSwing) * 0.32, 0, rightForeDropZ * 0.94);
      } else {
        // Alive relaxed breathing idle with hands hanging naturally right beside hips!
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        setBoneCharDelta("Spine", s * 0.025, 0, 0, true);
        setBoneCharDelta("Spine1", s * 0.018, Math.sin(animPhase * 0.42) * 0.035, 0, true);
        setBoneCharDelta("Head", -s * 0.015, Math.sin(animPhase * 0.46) * 0.11, 0);

        setBoneCharDelta("LeftUpLeg", 0, 0, -0.02, true); setBoneCharDelta("LeftLeg", 0);
        setBoneCharDelta("RightUpLeg", 0, 0, 0.02, true); setBoneCharDelta("RightLeg", 0);

        const breathArm = s * 0.05;
        const idleElbow = isFemale ? -0.22 : 0.0;
        setBoneCharDelta("LeftArm", breathArm, 0, leftDropZ + s * 0.025, true);
        setBoneCharDelta("LeftForeArm", idleElbow + breathArm, 0, leftForeDropZ * 0.96);
        setBoneCharDelta("RightArm", -breathArm, 0, rightDropZ - s * 0.025, true);
        setBoneCharDelta("RightForeArm", idleElbow - breathArm, 0, rightForeDropZ * 0.96);
      }
    },
  };

  wrapper.userData.updateAnim(0.016, false, false, false, false, "normal");
  return wrapper;
}
