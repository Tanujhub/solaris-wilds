// Real rigged 3D GLB character loader (Soldier.glb & Michelle.glb from Three.js r169 official Mixamo assets)
// with SkeletonUtils cloning, seamless Mixamo animation retargeting, Idle/Walk/Run blending,
// and automatic graceful fallback to procedural characters while loading.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

const loader = new GLTFLoader();
const cache = {
  soldier: null,
  michelle: null,
  soldierClips: null,
};

let loadPromise = null;

function retargetMixamoClip(clip) {
  // Keep rotation quaternions so Soldier.glb Idle/Walk/Run play cleanly on Michelle.glb
  // without shifting Michelle's hips height or scale!
  const cloned = clip.clone();
  cloned.tracks = cloned.tracks.filter((track) => {
    if (track.name.endsWith(".position") && !track.name.includes("Hips")) return false;
    if (track.name.endsWith(".scale")) return false;
    // Drop root Hips.position to prevent floating offset differences between rigs
    if (track.name.includes("Hips.position")) return false;
    return true;
  });
  return cloned;
}

export function preloadGLBCharacters(onProgress) {
  if (loadPromise) return loadPromise;
  loadPromise = Promise.all([
    loader.loadAsync("assets/Soldier.glb").then((gltf) => {
      cache.soldier = gltf;
      cache.soldierClips = {};
      for (const c of gltf.animations) {
        cache.soldierClips[c.name] = c;
      }
      if (onProgress) onProgress("Loaded realistic male character rig...");
    }).catch(() => null),
    loader.loadAsync("assets/Michelle.glb").then((gltf) => {
      cache.michelle = gltf;
      if (onProgress) onProgress("Loaded realistic female character rig...");
    }).catch(() => null),
  ]);
  return loadPromise;
}

// Create a ready-to-use Three.js Group containing the real rigged GLB character
// scaled to ~2.15m tall, facing +Z, casting soft shadows, with an AnimationMixer controller!
export function instantiateGLBCharacter(gender = "male", isPartner = false) {
  const isFemale = gender === "female";
  const src = isFemale ? cache.michelle : cache.soldier;
  if (!src) return null;

  const wrapper = new THREE.Group();
  const model = SkeletonUtils.clone(src.scene);

  // Measure bounding box to normalize both characters to real athletic height (~2.15m)
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const targetH = isFemale ? 2.02 : 2.15;
  const scale = size.y > 0.1 ? targetH / size.y : 1.0;
  model.scale.setScalar(scale);

  // Align feet precisely at y = 0
  const scaledBox = new THREE.Box3().setFromObject(model);
  model.position.y = -scaledBox.min.y;

  // Soldier.glb faces -Z by default; flip 180° so both Soldier & Michelle face +Z forward!
  if (!isFemale) {
    model.rotation.y = Math.PI;
  }

  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        obj.material.envMapIntensity = 0.85;
      }
    }
  });
  wrapper.add(model);

  // Add subtle night waist lantern PointLight
  const playerLight = new THREE.PointLight(isPartner ? 0xffa8d0 : 0xffcf70, 0.0, 13, 1.6);
  playerLight.position.set(0, 1.25, 0.25);
  wrapper.add(playerLight);

  // Add glowing golden proposal ring (floats cleanly when proposing!)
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
  proposalRing.position.set(0, 1.35, 0.72);
  proposalRing.visible = false;
  wrapper.add(proposalRing);

  // Wire skeletal AnimationMixer
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};

  if (cache.soldierClips) {
    ["Idle", "Walk", "Run"].forEach((name) => {
      const clip = cache.soldierClips[name];
      if (!clip) return;
      const useClip = isFemale ? retargetMixamoClip(clip) : clip;
      actions[name] = mixer.clipAction(useClip);
    });
  }
  if (isFemale && src.animations) {
    const dance = src.animations.find((a) => a.name.toLowerCase().includes("dance"));
    if (dance) actions.Celebrate = mixer.clipAction(dance);
  }

  let activeName = "Idle";
  if (actions.Idle) {
    actions.Idle.play();
  }

  wrapper.userData = {
    isGLB: true,
    model,
    mixer,
    actions,
    activeName,
    playerLight,
    proposalRing,
    setAnim(name) {
      if (!actions[name] || activeName === name) return;
      const prev = actions[activeName];
      const next = actions[name];
      next.reset().fadeIn(0.22).play();
      if (prev) prev.fadeOut(0.22);
      activeName = name;
    },
    updateAnim(dt, moving, sprinting, celebrating = false) {
      let target = "Idle";
      if (celebrating && actions.Celebrate) target = "Celebrate";
      else if (moving && sprinting && actions.Run) target = "Run";
      else if (moving && actions.Walk) target = "Walk";
      wrapper.userData.setAnim(target);
      mixer.update(dt);
    },
  };

  return wrapper;
}
