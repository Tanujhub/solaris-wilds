// Real casual human GLB character loader (boy.glb = Ready Player Me young man, girl.glb = Michelle)
// with mathematically EXACT character-space bone rotation math so BOTH legs AND arms/hands
// swing naturally in forward/back, up/down, and side-to-side — PLUS 8 adorable/cool Poses!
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

  // Compute rest-pose matrices ONCE so character-space axis conversion is exact & ultra fast!
  wrapper.updateMatrixWorld(true);
  const boneNames = [
    "Hips", "Spine", "Spine1", "Neck", "Head",
    "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand",
    "RightShoulder", "RightArm", "RightForeArm", "RightHand",
    "LeftUpLeg", "LeftLeg", "RightUpLeg", "RightLeg",
  ];
  const bones = {};
  const restQ = {};
  const charToParentQ = {}; // maps wrapper/character axes (+X right, +Y up, +Z forward) -> bone.parent local axes

  const wrapperInvWQ = new THREE.Quaternion();
  wrapper.getWorldQuaternion(wrapperInvWQ).invert();

  boneNames.forEach((n) => {
    const b = findBone(model, n);
    if (!b || !b.parent) return;
    bones[n] = b;
    restQ[n] = b.quaternion.clone();
    const pWQ = new THREE.Quaternion();
    b.parent.getWorldQuaternion(pWQ);
    // vector in parent-local = inv(pWQ) * wrapperWQ * v
    charToParentQ[n] = pWQ.invert().multiply(new THREE.Quaternion());
  });

  // Helper: rotate a bone cleanly around true CHARACTER axes (+X pitch forward/back, +Y yaw left/right, +Z roll side)
  // Note: Right-hand rule around +X rotates +Y -> +Z and -Y -> -Z (so negative rx pitches hanging limbs FORWARD +Z!).
  const qAccum = new THREE.Quaternion();
  const qAxis = new THREE.Quaternion();
  const vAxis = new THREE.Vector3();

  function setBoneAxes(name, pitchX = 0, yawY = 0, rollZ = 0) {
    const b = bones[name];
    const rq = restQ[name];
    const mapQ = charToParentQ[name];
    if (!b || !rq || !mapQ) return;

    qAccum.identity();
    if (rollZ !== 0) {
      vAxis.set(0, 0, 1).applyQuaternion(mapQ).normalize();
      qAxis.setFromAxisAngle(vAxis, rollZ);
      qAccum.premultiply(qAxis);
    }
    if (yawY !== 0) {
      vAxis.set(0, 1, 0).applyQuaternion(mapQ).normalize();
      qAxis.setFromAxisAngle(vAxis, yawY);
      qAccum.premultiply(qAxis);
    }
    if (pitchX !== 0) {
      vAxis.set(1, 0, 0).applyQuaternion(mapQ).normalize();
      qAxis.setFromAxisAngle(vAxis, pitchX);
      qAccum.premultiply(qAxis);
    }
    b.quaternion.copy(qAccum).multiply(rq);
  }

  // Natural relaxed arm-drop from each rig's true rest pose:
  // boy.glb (Ready Player Me) is already in a slight A-pose; girl.glb (Michelle) is in T-pose.
  // Around true character +Z axis: Left arm points +X -> rotating NEGATIVE Z lowers Left arm to side (-Y)!
  // Right arm points -X -> rotating POSITIVE Z lowers Right arm to side (-Y)!
  const leftDropZ = isFemale ? -1.18 : -0.45;
  const rightDropZ = isFemale ? 1.18 : 0.45;

  // Optional native celebration dance for Michelle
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
        } else if (danceAction.isRunning()) {
          danceAction.stop();
        }
      }
      proposalRing.visible = activePose === "propose";
    },
    getPose() {
      return activePose;
    },
    updateAnim(dt, moving, sprinting, inWater = false, kneeling = false, poseOverride = null) {
      const pose = kneeling ? "propose" : (poseOverride || activePose);

      // Moving cancels static poses cleanly (except wave/heart/peace which look fun while walking? keep normal while running!)
      const effectivePose = (moving && (pose === "sit" || pose === "propose" || pose === "dance")) ? "normal" : pose;

      if (effectivePose === "dance" && danceAction) {
        model.position.y = basePosY;
        model.rotation.x = 0;
        if (!danceAction.isRunning()) danceAction.play();
        mixer.update(dt);
        return;
      } else if (danceAction && danceAction.isRunning()) {
        danceAction.stop();
      }

      const freq = inWater ? 5.2 : sprinting ? 11.5 : moving ? 7.8 : 2.3;
      animPhase += dt * freq;
      const s = Math.sin(animPhase);
      const c = Math.cos(animPhase);

      // --- SPECIAL POSE LIBRARY (8 Cute & Stylish Poses!) ---
      if (effectivePose === "propose") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.44, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.1, Math.min(1, dt * 8));
        setBoneAxes("LeftUpLeg", -1.15, 0, 0);
        setBoneAxes("LeftLeg", 1.25, 0, 0);
        setBoneAxes("RightUpLeg", 0.35, 0, 0);
        setBoneAxes("RightLeg", 1.2, 0, 0);
        setBoneAxes("Spine", 0.12, 0, 0);
        setBoneAxes("Spine1", 0.08, 0, 0);
        setBoneAxes("Head", -0.18, 0, 0);
        setBoneAxes("LeftArm", -0.25, 0, leftDropZ * 0.85);
        setBoneAxes("LeftForeArm", -0.35, 0, 0);
        setBoneAxes("RightArm", -1.35, -0.12, rightDropZ * 0.25);
        setBoneAxes("RightForeArm", -0.25, 0, 0);
        return;
      }

      if (effectivePose === "sit") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.56, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, -0.05, Math.min(1, dt * 8));
        setBoneAxes("LeftUpLeg", -1.42, 0, -0.1);
        setBoneAxes("RightUpLeg", -1.42, 0, 0.1);
        setBoneAxes("LeftLeg", 1.25, 0, 0);
        setBoneAxes("RightLeg", 1.25, 0, 0);
        setBoneAxes("Spine", 0.06, 0, 0);
        setBoneAxes("Head", Math.sin(animPhase * 0.6) * 0.04, Math.sin(animPhase * 0.4) * 0.14, 0);
        setBoneAxes("LeftArm", -0.55, 0.15, leftDropZ * 0.8);
        setBoneAxes("RightArm", -0.55, -0.15, rightDropZ * 0.8);
        setBoneAxes("LeftForeArm", -0.65, 0, 0);
        setBoneAxes("RightForeArm", -0.65, 0, 0);
        return;
      }

      if (effectivePose === "wave") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneAxes("LeftArm", 0, 0, leftDropZ);
        setBoneAxes("LeftForeArm", -0.15, 0, 0);
        setBoneAxes("RightArm", -0.35, 0, -1.05 + (isFemale ? 0 : 0.4));
        setBoneAxes("RightForeArm", -0.25, 0, -0.45 + Math.sin(animPhase * 3.0) * 0.36);
        setBoneAxes("Spine", 0, 0, -0.06);
        setBoneAxes("Head", -0.05, 0.08, 0.12);
        setBoneAxes("LeftUpLeg", 0, 0, 0); setBoneAxes("RightUpLeg", 0, 0, 0);
        setBoneAxes("LeftLeg", 0, 0, 0); setBoneAxes("RightLeg", 0, 0, 0);
        return;
      }

      if (effectivePose === "heart") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY + Math.abs(Math.sin(animPhase)) * 0.04, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0, Math.min(1, dt * 8));
        setBoneAxes("LeftArm", -0.22, 0, 0.92 + (isFemale ? 0.1 : -0.15));
        setBoneAxes("RightArm", -0.22, 0, -0.92 - (isFemale ? 0.1 : -0.15));
        setBoneAxes("LeftForeArm", -0.15, 0, -1.15);
        setBoneAxes("RightForeArm", -0.15, 0, 1.15);
        setBoneAxes("Spine", -0.08, 0, 0);
        setBoneAxes("Head", -0.08, 0, Math.sin(animPhase) * 0.08);
        setBoneAxes("LeftUpLeg", 0, 0, -0.08); setBoneAxes("RightUpLeg", 0, 0, 0.08);
        setBoneAxes("LeftLeg", 0, 0, 0); setBoneAxes("RightLeg", 0, 0, 0);
        return;
      }

      if (effectivePose === "hug") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.12, Math.min(1, dt * 8));
        setBoneAxes("LeftArm", -1.25, 0.45, leftDropZ * 0.35);
        setBoneAxes("RightArm", -1.25, -0.45, rightDropZ * 0.35);
        setBoneAxes("LeftForeArm", -0.55, 0.4, 0);
        setBoneAxes("RightForeArm", -0.55, -0.4, 0);
        setBoneAxes("Spine", 0.08, 0, 0);
        setBoneAxes("Head", -0.08, 0, 0.1);
        setBoneAxes("LeftUpLeg", 0, 0, 0); setBoneAxes("RightUpLeg", 0, 0, 0);
        setBoneAxes("LeftLeg", 0, 0, 0); setBoneAxes("RightLeg", 0, 0, 0);
        return;
      }

      if (effectivePose === "peace") {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        model.rotation.x = 0;
        setBoneAxes("LeftArm", -0.15, 0, leftDropZ * 0.65);
        setBoneAxes("LeftForeArm", -0.65, 0.35, 0);
        setBoneAxes("RightArm", -1.15, -0.25, rightDropZ * 0.3);
        setBoneAxes("RightForeArm", -0.95, 0.2, 0);
        setBoneAxes("Spine", 0, -0.18, 0.08);
        setBoneAxes("Head", -0.04, 0.14, -0.12);
        setBoneAxes("LeftUpLeg", -0.14, 0, -0.08);
        setBoneAxes("RightUpLeg", 0.08, 0, 0.1);
        setBoneAxes("LeftLeg", 0.18, 0, 0);
        setBoneAxes("RightLeg", 0.0, 0, 0);
        return;
      }

      if (effectivePose === "dance") {
        // Energetic joyful boy dance groove!
        const d = Math.sin(animPhase * 2.2);
        const dc = Math.cos(animPhase * 2.2);
        model.position.y = basePosY + Math.abs(d) * 0.09;
        model.rotation.x = 0;
        setBoneAxes("Spine", 0.05 * dc, d * 0.26, d * 0.12);
        setBoneAxes("Head", -0.06, -d * 0.18, -d * 0.1);
        setBoneAxes("LeftArm", -0.95 + d * 0.55, 0.18, leftDropZ * 0.45);
        setBoneAxes("RightArm", -0.95 - d * 0.55, -0.18, rightDropZ * 0.45);
        setBoneAxes("LeftForeArm", -0.75 + dc * 0.3, 0, 0);
        setBoneAxes("RightForeArm", -0.75 - dc * 0.3, 0, 0);
        setBoneAxes("LeftUpLeg", d * 0.25, 0, -0.08);
        setBoneAxes("RightUpLeg", -d * 0.25, 0, 0.08);
        setBoneAxes("LeftLeg", Math.max(0, -d) * 0.42, 0, 0);
        setBoneAxes("RightLeg", Math.max(0, d) * 0.42, 0, 0);
        return;
      }

      // --- NORMAL NATURAL LOCOMOTION (REAL HAND, ARM, SHOULDER, SPINE & LEG MOTION!) ---
      model.rotation.x = THREE.MathUtils.lerp(
        model.rotation.x,
        inWater ? 0.52 : (moving && sprinting ? 0.13 : 0.0),
        Math.min(1, dt * 8)
      );

      if (inWater) {
        model.position.y = basePosY + Math.sin(animPhase * 0.5) * 0.09;
        setBoneAxes("LeftArm", -1.25 + s * 0.72, 0, -0.25 + c * 0.25);
        setBoneAxes("RightArm", -1.25 - s * 0.72, 0, 0.25 - c * 0.25);
        setBoneAxes("LeftForeArm", -0.35 + Math.max(0, c) * 0.3, 0, 0);
        setBoneAxes("RightForeArm", -0.35 + Math.max(0, -c) * 0.3, 0, 0);
        setBoneAxes("LeftUpLeg", s * 0.45, 0, 0);
        setBoneAxes("RightUpLeg", -s * 0.45, 0, 0);
        setBoneAxes("LeftLeg", 0.3, 0, 0);
        setBoneAxes("RightLeg", 0.3, 0, 0);
        setBoneAxes("Spine", -0.1, s * 0.1, 0);
      } else if (moving) {
        const legAmp = sprinting ? 0.72 : 0.48;
        const armAmp = sprinting ? 0.88 : 0.58;
        model.position.y = basePosY + Math.abs(c) * (sprinting ? 0.085 : 0.045);

        // Opposite natural human arm & leg swing (TRUE character forward/back X-axis!)
        setBoneAxes("LeftUpLeg", s * legAmp, 0, 0);
        setBoneAxes("RightUpLeg", -s * legAmp, 0, 0);
        setBoneAxes("LeftLeg", Math.max(0, -c) * (sprinting ? 0.82 : 0.46), 0, 0);
        setBoneAxes("RightLeg", Math.max(0, c) * (sprinting ? 0.82 : 0.46), 0, 0);

        setBoneAxes("LeftArm", -s * armAmp, 0, leftDropZ * 0.92);
        setBoneAxes("RightArm", s * armAmp, 0, rightDropZ * 0.92);
        // Natural dynamic elbow bend as arms swing forward!
        setBoneAxes("LeftForeArm", -0.25 - Math.max(0, -s) * (sprinting ? 0.85 : 0.42), 0, 0);
        setBoneAxes("RightForeArm", -0.25 - Math.max(0, s) * (sprinting ? 0.85 : 0.42), 0, 0);

        // Subtle counter-twist on spine & shoulders + steady head!
        setBoneAxes("Spine", sprinting ? 0.09 : 0.04, -s * 0.11, s * 0.025);
        setBoneAxes("Spine1", 0, -s * 0.08, 0);
        setBoneAxes("Head", -0.04, s * 0.09, 0);
      } else {
        // Alive relaxed breathing idle with subtle gentle arm & head motion
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        setBoneAxes("LeftUpLeg", 0, 0, -0.02);
        setBoneAxes("RightUpLeg", 0, 0, 0.02);
        setBoneAxes("LeftLeg", 0, 0, 0);
        setBoneAxes("RightLeg", 0, 0, 0);

        setBoneAxes("LeftArm", s * 0.05, 0, leftDropZ + s * 0.03);
        setBoneAxes("RightArm", -s * 0.05, 0, rightDropZ - s * 0.03);
        setBoneAxes("LeftForeArm", -0.18 + s * 0.04, 0, 0);
        setBoneAxes("RightForeArm", -0.18 - s * 0.04, 0, 0);

        setBoneAxes("Spine", s * 0.028, 0, 0);
        setBoneAxes("Spine1", s * 0.02, Math.sin(animPhase * 0.4) * 0.03, 0);
        setBoneAxes("Head", -s * 0.02, Math.sin(animPhase * 0.48) * 0.11, 0);
      }
    },
  };

  wrapper.userData.updateAnim(0.016, false, false, false, false, "normal");
  return wrapper;
}
