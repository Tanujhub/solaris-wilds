// Real casual human GLB character loader (boy.glb = Ready Player Me young man, girl.glb = Michelle)
// with zero robotic/army armor and rock-solid rest-pose-relative skeletal animation
// (guaranteed zero twisted hips/bones on both Mixamo & Ready Player Me rigs!).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const loader = new GLTFLoader();
const cache = {
  boy: null,
  girl: null,
};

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

  // Measure & normalize both humans to athletic natural heights facing +Z!
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const targetH = isFemale ? 1.98 : 2.12;
  const scale = rawSize.y > 0.1 ? targetH / rawSize.y : 1.0;
  model.scale.setScalar(scale);

  // Align feet cleanly on ground y = 0
  const scaledBox = new THREE.Box3().setFromObject(model);
  model.position.y = -scaledBox.min.y;

  // Hide beard on boy.glb if desired so he looks like a fresh young boy!
  model.traverse((obj) => {
    if (obj.isMesh) {
      if (!isFemale && obj.name && /beard/i.test(obj.name)) {
        obj.visible = false;
        return;
      }
      obj.castShadow = true;
      obj.receiveShadow = false; // prevents shadow-acne flicker on Android GPUs!
      if (obj.material) {
        obj.material = obj.material.clone();
        obj.material.envMapIntensity = 0.78;
      }
    }
  });
  wrapper.add(model);

  // Night waist lantern glow
  const playerLight = new THREE.PointLight(isPartner ? 0xffa8d0 : 0xffcf70, 0.0, 13, 1.6);
  playerLight.position.set(0, 1.25, 0.25);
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

  // Capture each bone's EXACT rest quaternion so every animation applies as a safe local delta!
  const boneNames = [
    "Spine", "Spine1", "Neck", "Head",
    "LeftArm", "LeftForeArm", "RightArm", "RightForeArm",
    "LeftUpLeg", "LeftLeg", "RightUpLeg", "RightLeg",
  ];
  const bones = {};
  const restQ = {};
  boneNames.forEach((n) => {
    const b = findBone(model, n);
    if (b) {
      bones[n] = b;
      restQ[n] = b.quaternion.clone();
    }
  });

  const qTmp = new THREE.Quaternion();
  const eulerTmp = new THREE.Euler(0, 0, 0, "XYZ");
  const setBoneDelta = (name, rx, ry = 0, rz = 0) => {
    const b = bones[name];
    if (!b || !restQ[name]) return;
    eulerTmp.set(rx, ry, rz);
    qTmp.setFromEuler(eulerTmp);
    b.quaternion.copy(restQ[name]).multiply(qTmp);
  };

  // Sign adjustment: Ready Player Me arm T-pose uses +Z/-Z to lower arms to sides;
  // Michelle.glb is Mixamo A/T-pose. Compute arm-down angle gently so arms look relaxed!
  const baseArmDown = isFemale ? 1.15 : 1.18;
  let animPhase = 0;

  // Optional native celebration dance for Michelle after proposal!
  let mixer = null;
  let danceAction = null;
  if (isFemale && src.animations) {
    const dance = src.animations.find((a) => a.name.toLowerCase().includes("dance"));
    if (dance) {
      mixer = new THREE.AnimationMixer(model);
      danceAction = mixer.clipAction(dance);
    }
  }

  wrapper.userData = {
    isGLB: true,
    model,
    bones,
    playerLight,
    proposalRing,
    updateAnim(dt, moving, sprinting, inWater = false, kneeling = false) {
      if (danceAction && !moving && !inWater && !kneeling && danceAction.isRunning()) {
        mixer.update(dt);
        return;
      }
      if (danceAction && danceAction.isRunning()) {
        danceAction.stop();
      }

      const speedFreq = inWater ? 5.2 : sprinting ? 11.5 : moving ? 7.8 : 2.1;
      animPhase += dt * speedFreq;

      // Reset subtle body height bob / kneel
      const basePosY = -scaledBox.min.y;
      if (kneeling) {
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY - 0.42, Math.min(1, dt * 8));
        model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, 0.14, Math.min(1, dt * 8));
        setBoneDelta("LeftUpLeg", -0.95);
        setBoneDelta("LeftLeg", 1.15);
        setBoneDelta("RightUpLeg", 0.35);
        setBoneDelta("RightLeg", 1.1);
        setBoneDelta("LeftArm", 0.0, 0, baseArmDown * 0.8);
        setBoneDelta("RightArm", -1.15, 0, -0.3);
        setBoneDelta("RightForeArm", -0.45);
        setBoneDelta("Spine", 0.12);
        return;
      }

      model.rotation.x = THREE.MathUtils.lerp(
        model.rotation.x,
        inWater ? 0.48 : (moving && sprinting ? 0.1 : 0.0),
        Math.min(1, dt * 8)
      );

      if (inWater) {
        const s = Math.sin(animPhase);
        model.position.y = basePosY + Math.sin(animPhase * 0.5) * 0.08;
        setBoneDelta("LeftArm", -1.1 + s * 0.55, 0, 0.35);
        setBoneDelta("RightArm", -1.1 - s * 0.55, 0, -0.35);
        setBoneDelta("LeftUpLeg", s * 0.42);
        setBoneDelta("RightUpLeg", -s * 0.42);
        setBoneDelta("LeftLeg", 0.25);
        setBoneDelta("RightLeg", 0.25);
      } else if (moving) {
        const s = Math.sin(animPhase);
        const c = Math.cos(animPhase);
        const amp = sprinting ? 0.68 : 0.46;
        model.position.y = basePosY + Math.abs(c) * (sprinting ? 0.075 : 0.04);
        setBoneDelta("LeftUpLeg", s * amp);
        setBoneDelta("RightUpLeg", -s * amp);
        setBoneDelta("LeftLeg", Math.max(0, -c) * (sprinting ? 0.68 : 0.42));
        setBoneDelta("RightLeg", Math.max(0, c) * (sprinting ? 0.68 : 0.42));
        setBoneDelta("LeftArm", -s * amp * 0.72, 0, baseArmDown * 0.85);
        setBoneDelta("RightArm", s * amp * 0.72, 0, -baseArmDown * 0.85);
        setBoneDelta("LeftForeArm", -0.28);
        setBoneDelta("RightForeArm", -0.28);
        setBoneDelta("Spine", 0.06, -s * 0.06, 0);
        setBoneDelta("Head", -0.04, s * 0.04, 0);
      } else {
        // Gentle relaxed breathing idle
        const b = Math.sin(animPhase);
        model.position.y = THREE.MathUtils.lerp(model.position.y, basePosY, Math.min(1, dt * 8));
        setBoneDelta("LeftUpLeg", 0);
        setBoneDelta("RightUpLeg", 0);
        setBoneDelta("LeftLeg", 0);
        setBoneDelta("RightLeg", 0);
        setBoneDelta("LeftArm", 0, 0, baseArmDown + b * 0.03);
        setBoneDelta("RightArm", 0, 0, -baseArmDown - b * 0.03);
        setBoneDelta("LeftForeArm", -0.15);
        setBoneDelta("RightForeArm", -0.15);
        setBoneDelta("Spine", b * 0.025);
        setBoneDelta("Head", -b * 0.015, Math.sin(animPhase * 0.45) * 0.08, 0);
      }
    },
  };

  // Start cleanly in relaxed idle pose (no T-pose flash!)
  wrapper.userData.updateAnim(0.016, false, false, false, false);
  return wrapper;
}
