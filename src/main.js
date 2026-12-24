import * as THREE from "three";
import { WORLD_SIZE, WATER_LEVEL, getTerrainHeight, getNearestLandmark } from "./noise.js";
import { createEnvironment, createTerrain, createWater } from "./world.js";
import { populateWorld } from "./props.js";
import { SoundEngine } from "./audio.js";

const canvas = document.getElementById("game-canvas");
const loader = document.getElementById("loader");
const loaderFill = document.getElementById("loader-fill");
const titleOverlay = document.getElementById("title-overlay");
const hud = document.getElementById("hud");
const playBtn = document.getElementById("play-btn");
const relicCountEl = document.getElementById("relic-count");
const relicTotalEl = document.getElementById("relic-total");
const landmarkEl = document.getElementById("landmark-name");
const coordsEl = document.getElementById("coords");
const toastEl = document.getElementById("toast");
const camBtn = document.getElementById("cam-btn");
const audioBtn = document.getElementById("audio-btn");
const minimapCanvas = document.getElementById("minimap");
const minimapCtx = minimapCanvas.getContext("2d");
const oxygenWrap = document.getElementById("oxygen-wrap");
const oxygenFill = document.getElementById("oxygen-fill");
const underwaterTint = document.getElementById("underwater-tint");
const victoryOverlay = document.getElementById("victory-overlay");
const victoryTimeEl = document.getElementById("victory-time");
const keepExploringBtn = document.getElementById("keep-exploring-btn");
const replayBtn = document.getElementById("replay-btn");

const setProgress = (pct) => { loaderFill.style.width = `${pct}%`; };

// --- Renderer & Scene ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 650);
const sound = new SoundEngine();

setProgress(22);
const env = createEnvironment(scene);
setProgress(42);
createTerrain(scene);
setProgress(64);
const water = createWater(scene);
setProgress(82);
const worldProps = populateWorld(scene);
setProgress(95);

const PRESET_ORDER = ["morning", "golden", "night"];
let currentLight = "morning";
env.applyPreset(currentLight, renderer, water.material);

// --- Player Character ---
function createPlayerMesh() {
  const g = new THREE.Group();
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0x226f7d, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bc98, roughness: 0.78 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.86 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xf0a83a, roughness: 0.68 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x2c1d14, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.92 });
  const rollMat = new THREE.MeshStandardMaterial({ color: 0x5d7a47, roughness: 0.9 });

  // Torso & Belt
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.4), tunicMat);
  torso.position.y = 1.25;
  torso.castShadow = true;
  g.add(torso);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.12, 0.43), leatherMat);
  belt.position.y = 0.92;
  g.add(belt);

  // Head, Hair, Eyes & Explorer Hat
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.46), skinMat);
  head.position.y = 1.98;
  head.castShadow = true;
  g.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.18, 0.49), hairMat);
  hair.position.y = 2.16;
  g.add(hair);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x11161c });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), eyeMat);
  eyeL.position.set(-0.1, 2.0, 0.23);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  g.add(eyeL, eyeR);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.06, 12), leatherMat);
  brim.position.y = 2.24;
  brim.castShadow = true;
  g.add(brim);

  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.26, 10), leatherMat);
  hatTop.position.y = 2.38;
  g.add(hatTop);

  // Scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 6, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.7;
  g.add(scarf);

  // Backpack & Bedroll
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.28), leatherMat);
  pack.position.set(0, 1.28, -0.34);
  pack.castShadow = true;
  g.add(pack);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8), rollMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.62, -0.34);
  g.add(bedroll);

  // Articulated Arms
  const armGeo = new THREE.BoxGeometry(0.2, 0.66, 0.2);
  const armL = new THREE.Group();
  armL.position.set(-0.46, 1.56, 0);
  const armLM = new THREE.Mesh(armGeo, tunicMat);
  armLM.position.y = -0.28;
  armLM.castShadow = true;
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.17), skinMat);
  handL.position.y = -0.62;
  armL.add(armLM, handL);

  const armR = new THREE.Group();
  armR.position.set(0.46, 1.56, 0);
  const armRM = new THREE.Mesh(armGeo, tunicMat);
  armRM.position.y = -0.28;
  armRM.castShadow = true;
  const handR = handL.clone();
  armR.add(armRM, handR);
  g.add(armL, armR);

  // Articulated Legs & Boots
  const legGeo = new THREE.BoxGeometry(0.24, 0.62, 0.24);
  const bootGeo = new THREE.BoxGeometry(0.25, 0.18, 0.32);
  const legL = new THREE.Group();
  legL.position.set(-0.18, 0.82, 0);
  const legLM = new THREE.Mesh(legGeo, pantsMat);
  legLM.position.y = -0.31;
  legLM.castShadow = true;
  const bootL = new THREE.Mesh(bootGeo, bootMat);
  bootL.position.set(0, -0.68, 0.04);
  legL.add(legLM, bootL);

  const legR = new THREE.Group();
  legR.position.set(0.18, 0.82, 0);
  const legRM = new THREE.Mesh(legGeo, pantsMat);
  legRM.position.y = -0.31;
  legRM.castShadow = true;
  const bootR = bootL.clone();
  legR.add(legRM, bootR);
  g.add(legL, legR);

  g.userData = { legL, legR, armL, armR };
  return g;
}

const player = createPlayerMesh();
const spawnX = 0;
const spawnZ = 82;
player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getTerrainHeight(spawnX, spawnZ)), spawnZ);
scene.add(player);

// --- Bake Static Minimap Terrain ---
const minimapSize = minimapCanvas.width;
const mapImg = minimapCtx.createImageData(minimapSize, minimapSize);
for (let py = 0; py < minimapSize; py++) {
  for (let px = 0; px < minimapSize; px++) {
    const wx = (px / minimapSize - 0.5) * WORLD_SIZE * 0.85;
    const wz = (py / minimapSize - 0.5) * WORLD_SIZE * 0.85;
    const h = getTerrainHeight(wx, wz);
    const i = (py * minimapSize + px) * 4;
    if (h < WATER_LEVEL) {
      mapImg.data[i] = 16; mapImg.data[i + 1] = 74; mapImg.data[i + 2] = 112;
    } else if (h < 2.2) {
      mapImg.data[i] = 212; mapImg.data[i + 1] = 190; mapImg.data[i + 2] = 136;
    } else if (h < 18) {
      mapImg.data[i] = 78; mapImg.data[i + 1] = 130; mapImg.data[i + 2] = 66;
    } else if (h < 30) {
      mapImg.data[i] = 108; mapImg.data[i + 1] = 110; mapImg.data[i + 2] = 100;
    } else {
      mapImg.data[i] = 225; mapImg.data[i + 1] = 232; mapImg.data[i + 2] = 238;
    }
    mapImg.data[i + 3] = 255;
  }
}

function drawMinimap() {
  minimapCtx.putImageData(mapImg, 0, 0);
  const toMap = (wx, wz) => [
    (wx / (WORLD_SIZE * 0.85) + 0.5) * minimapSize,
    (wz / (WORLD_SIZE * 0.85) + 0.5) * minimapSize,
  ];
  // Relics
  for (const r of worldProps.relics) {
    if (r.userData.collected) continue;
    const [mx, my] = toMap(r.userData.x, r.userData.z);
    minimapCtx.fillStyle = "#ffd166";
    minimapCtx.beginPath();
    minimapCtx.arc(mx, my, 3.2, 0, Math.PI * 2);
    minimapCtx.fill();
  }
  // Compass N label
  minimapCtx.fillStyle = "rgba(255,255,255,0.85)";
  minimapCtx.font = "bold 10px sans-serif";
  minimapCtx.textAlign = "center";
  minimapCtx.fillText("N", minimapSize / 2, 11);

  // Player arrow
  const [px, py] = toMap(player.position.x, player.position.z);
  minimapCtx.save();
  minimapCtx.translate(px, py);
  minimapCtx.rotate(-camYaw);
  minimapCtx.fillStyle = "#ffffff";
  minimapCtx.beginPath();
  minimapCtx.moveTo(0, -6);
  minimapCtx.lineTo(4.2, 4.5);
  minimapCtx.lineTo(0, 2);
  minimapCtx.lineTo(-4.2, 4.5);
  minimapCtx.closePath();
  minimapCtx.fill();
  minimapCtx.restore();
}

// --- Game State ---
let gameStarted = false;
let firstPerson = false;
let collectedCount = 0;
let startTimeMs = 0;
let vy = 0;
let grounded = false;
let camYaw = 0;
let camPitch = 0.24;
let toastTimer = 0;
let oxygen = 100;

relicTotalEl.textContent = String(worldProps.relics.length);

function showToast(msg, duration = 2.6) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  toastTimer = duration;
}

function setLightPreset(name) {
  currentLight = name;
  env.applyPreset(name, renderer, water.material);
  document.querySelectorAll(".light-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.light === name);
  });
}

document.querySelectorAll(".light-btn").forEach((btn) => {
  btn.addEventListener("click", () => setLightPreset(btn.dataset.light));
});

camBtn.addEventListener("click", () => {
  firstPerson = !firstPerson;
  player.visible = !firstPerson;
  camBtn.textContent = firstPerson ? "1st Person" : "3rd Person";
});

audioBtn.addEventListener("click", () => {
  sound.init();
  const on = sound.toggle();
  audioBtn.textContent = on ? "🔊" : "🔇";
});

playBtn.addEventListener("click", () => {
  sound.init();
  gameStarted = true;
  startTimeMs = performance.now();
  titleOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  showToast("Find all 8 Solar Relics across the island!", 3.2);
});

keepExploringBtn.addEventListener("click", () => {
  victoryOverlay.classList.add("hidden");
});

replayBtn.addEventListener("click", () => {
  collectedCount = 0;
  relicCountEl.textContent = "0";
  worldProps.relics.forEach((r) => {
    r.userData.collected = false;
    r.visible = true;
  });
  player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getTerrainHeight(spawnX, spawnZ)), spawnZ);
  vy = 0;
  startTimeMs = performance.now();
  victoryOverlay.classList.add("hidden");
  showToast("New expedition started!");
});

// --- Input Controls (Keyboard + Mouse Drag + Touch) ---
const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (!gameStarted) return;
  if (e.code === "KeyT") {
    const next = PRESET_ORDER[(PRESET_ORDER.indexOf(currentLight) + 1) % PRESET_ORDER.length];
    setLightPreset(next);
  }
  if (e.code === "KeyV") camBtn.click();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let dragging = false;
let lastX = 0;
let lastY = 0;
canvas.addEventListener("pointerdown", (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener("pointermove", (e) => {
  if (!dragging || !gameStarted) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  camYaw -= dx * 0.0052;
  camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0042, -0.35, 1.05);
});
window.addEventListener("pointerup", () => { dragging = false; });

// Mobile Joystick & Buttons
const joyZone = document.getElementById("joystick-zone");
const joyKnob = document.getElementById("joystick-knob");
let joyVec = { x: 0, y: 0 };
let joyActiveId = null;
let touchSprint = false;
let touchJump = false;

joyZone.addEventListener("touchstart", (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  joyActiveId = t.identifier;
  updateJoystick(t);
}, { passive: false });
joyZone.addEventListener("touchmove", (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === joyActiveId) updateJoystick(t);
  }
}, { passive: false });
const resetJoy = () => {
  joyActiveId = null;
  joyVec = { x: 0, y: 0 };
  joyKnob.style.transform = `translate(0px, 0px)`;
};
joyZone.addEventListener("touchend", resetJoy);
joyZone.addEventListener("touchcancel", resetJoy);

function updateJoystick(t) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = 42;
  let dx = t.clientX - cx;
  let dy = t.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVec.x = dx / maxR;
  joyVec.y = dy / maxR;
}

const touchSprintBtn = document.getElementById("touch-sprint");
const touchJumpBtn = document.getElementById("touch-jump");
touchSprintBtn.addEventListener("touchstart", (e) => { e.preventDefault(); touchSprint = true; }, { passive: false });
touchSprintBtn.addEventListener("touchend", () => { touchSprint = false; });
touchJumpBtn.addEventListener("touchstart", (e) => { e.preventDefault(); touchJump = true; }, { passive: false });
touchJumpBtn.addEventListener("touchend", () => { touchJump = false; });

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Finish Loading
setProgress(100);
setTimeout(() => {
  loader.style.opacity = "0";
  setTimeout(() => {
    loader.classList.add("hidden");
    titleOverlay.classList.remove("hidden");
  }, 550);
}, 250);

// --- Main Loop ---
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // Animate water, clouds, birds, beacon, relics
  water.material.uniforms.uTime.value = elapsed;
  worldProps.update(elapsed, dt, currentLight);
  for (const c of env.cloudGroup.children) {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 290) c.position.x = -290;
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.add("hidden");
  }

  if (!gameStarted) {
    // Cinematic sweeping orbit camera for Title screen
    const a = elapsed * 0.14;
    camera.position.set(Math.cos(a) * 168, 68 + Math.sin(elapsed * 0.35) * 6, Math.sin(a) * 168);
    camera.lookAt(14, 12, -16);
    renderer.render(scene, camera);
    return;
  }

  // Movement Input
  let moveF = 0;
  let moveR = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) moveF += 1;
  if (keys["KeyS"] || keys["ArrowDown"]) moveF -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) moveR += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) moveR -= 1;
  moveF -= joyVec.y;
  moveR += joyVec.x;

  const moving = Math.hypot(moveF, moveR) > 0.08;
  const sprinting = keys["ShiftLeft"] || keys["ShiftRight"] || touchSprint;
  const speed = sprinting ? 21 : 12.5;

  const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
  const moveDir = new THREE.Vector3();
  if (moving) {
    moveDir.addScaledVector(fwd, moveF).addScaledVector(right, moveR).normalize();
    player.position.addScaledVector(moveDir, speed * dt);
    const targetRot = Math.atan2(moveDir.x, moveDir.z);
    player.rotation.y = targetRot;
  }

  // Soft boundary clamp
  const bound = 235;
  player.position.x = THREE.MathUtils.clamp(player.position.x, -bound, bound);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -bound, bound);

  // Terrain / Water height, Swimming & Drowning Physics
  const terrainY = getTerrainHeight(player.position.x, player.position.z);
  const waterDepth = WATER_LEVEL - terrainY;
  const inDeepWater = waterDepth > 1.05;
  const swimFloorY = WATER_LEVEL - 1.15;
  const floorY = inDeepWater ? swimFloorY : terrainY;

  if (inDeepWater) {
    // Drain oxygen slowly while swimming in deep water
    oxygen = Math.max(0, oxygen - (sprinting ? 11 : 6.5) * dt);
    oxygenWrap.classList.remove("hidden");
    oxygenFill.style.width = `${oxygen}%`;
    underwaterTint.classList.toggle("hidden", player.position.y > WATER_LEVEL - 0.85);

    if (oxygen <= 0) {
      player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getTerrainHeight(spawnX, spawnZ)), spawnZ);
      oxygen = 100;
      vy = 0;
      showToast("⚠ Ran out of breath! Returned to Sunlit Cove.", 3.2);
    }
  } else {
    oxygen = Math.min(100, oxygen + 28 * dt);
    if (oxygen >= 99) oxygenWrap.classList.add("hidden");
    oxygenFill.style.width = `${oxygen}%`;
    underwaterTint.classList.add("hidden");
  }

  if ((keys["Space"] || touchJump) && (grounded || inDeepWater)) {
    vy = inDeepWater ? 6.5 : 13.5;
    grounded = false;
    if (!inDeepWater) sound.playJump();
  }
  vy -= (inDeepWater ? 11.0 : 29.0) * dt;
  player.position.y += vy * dt;

  if (player.position.y <= floorY) {
    player.position.y = floorY;
    vy = 0;
    grounded = true;
  }

  // Smooth Walk / Swim Animation
  const { legL, legR, armL, armR } = player.userData;
  if (inDeepWater) {
    const stroke = Math.sin(elapsed * 5.2);
    armL.rotation.x = -1.2 + stroke * 0.7;
    armR.rotation.x = -1.2 - stroke * 0.7;
    legL.rotation.x = stroke * 0.45;
    legR.rotation.x = -stroke * 0.45;
  } else if (moving && grounded) {
    const swing = Math.sin(elapsed * (sprinting ? 14 : 9.5)) * 0.62;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.85;
    armR.rotation.x = swing * 0.85;
  } else {
    legL.rotation.x *= 0.85;
    legR.rotation.x *= 0.85;
    armL.rotation.x *= 0.85;
    armR.rotation.x *= 0.85;
  }

  sound.playFootstep(dt, moving && !inDeepWater, sprinting, grounded);

  // Camera follow (3rd person vs 1st person)
  if (firstPerson) {
    camera.position.set(player.position.x, player.position.y + 2.05, player.position.z);
    const lookTarget = new THREE.Vector3(
      camera.position.x - Math.sin(camYaw) * Math.cos(camPitch),
      camera.position.y - Math.sin(camPitch),
      camera.position.z - Math.cos(camYaw) * Math.cos(camPitch)
    );
    camera.lookAt(lookTarget);
  } else {
    const camDist = 11.5;
    const desired = new THREE.Vector3(
      player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      player.position.y + 3.8 + Math.sin(camPitch) * camDist,
      player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
    );
    const minCamY = getTerrainHeight(desired.x, desired.z) + 1.4;
    if (desired.y < minCamY) desired.y = minCamY;
    camera.position.lerp(desired, 0.16);
    camera.lookAt(player.position.x, player.position.y + 1.85, player.position.z);
  }

  // Check Relic Pickups
  for (const r of worldProps.relics) {
    if (r.userData.collected) continue;
    const d = player.position.distanceTo(r.position);
    if (d < 3.6) {
      r.userData.collected = true;
      r.visible = false;
      collectedCount++;
      relicCountEl.textContent = String(collectedCount);
      sound.playRelicPickup();
      showToast(`◆ Relic Found: ${r.userData.name} (${collectedCount}/${worldProps.relics.length})`);

      if (collectedCount === worldProps.relics.length) {
        const secs = Math.floor((performance.now() - startTimeMs) / 1000);
        const mins = Math.floor(secs / 60);
        const rem = secs % 60;
        victoryTimeEl.textContent = `You gathered all 8 Solar Relics in ${mins}m ${rem}s and re-ignited the Lighthouse!`;
        victoryOverlay.classList.remove("hidden");
      }
    }
  }

  // Update HUD & Minimap
  landmarkEl.textContent = getNearestLandmark(player.position.x, player.position.z);
  coordsEl.textContent = `X: ${Math.round(player.position.x)}  Z: ${Math.round(player.position.z)}`;
  drawMinimap();

  renderer.render(scene, camera);
}

animate();
