import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

import {
  WORLD_SIZE,
  WATER_LEVEL,
  LANDMARKS,
  RIVER_PATH,
  getTerrainHeight,
  getNearestLandmark,
} from "./noise.js";
import { createEnvironment, createTerrain, createWater, createRiver, createHeightDataTexture } from "./world.js";
import { populateWorld } from "./props.js";
import { createFootprintTexture, createSoftParticleTexture } from "./textures.js";
import { SoundEngine } from "./audio.js";

const canvas = document.getElementById("game-canvas");
const loader = document.getElementById("loader");
const loaderFill = document.getElementById("loader-fill");
const loaderStatus = document.getElementById("loader-status");
const titleOverlay = document.getElementById("title-overlay");
const hud = document.getElementById("hud");
const playBtn = document.getElementById("play-btn");
const relicCountEl = document.getElementById("relic-count");
const relicTotalEl = document.getElementById("relic-total");
const landmarkEl = document.getElementById("landmark-name");
const fpsPill = document.getElementById("fps-pill");
const coordsEl = document.getElementById("coords");
const toastEl = document.getElementById("toast");
const camBtn = document.getElementById("cam-btn");
const rainBtn = document.getElementById("rain-btn");
const qualityBtn = document.getElementById("quality-btn");
const audioBtn = document.getElementById("audio-btn");
const minimapBox = document.getElementById("minimap-box");
const minimapCanvas = document.getElementById("minimap");
const minimapCtx = minimapCanvas.getContext("2d");
const worldMapModal = document.getElementById("worldmap-modal");
const worldMapCanvas = document.getElementById("worldmap-canvas");
const worldMapCtx = worldMapCanvas.getContext("2d");
const closeMapBtn = document.getElementById("close-map-btn");
const oxygenWrap = document.getElementById("oxygen-wrap");
const oxygenFill = document.getElementById("oxygen-fill");
const underwaterTint = document.getElementById("underwater-tint");
const lensFlare = document.getElementById("lens-flare");
const flareCore = lensFlare.querySelector(".flare-core");
const flareStreak = lensFlare.querySelector(".flare-streak");
const flareR1 = lensFlare.querySelector(".flare-ring.r1");
const flareR2 = lensFlare.querySelector(".flare-ring.r2");
const victoryOverlay = document.getElementById("victory-overlay");
const victoryTimeEl = document.getElementById("victory-time");
const keepExploringBtn = document.getElementById("keep-exploring-btn");
const replayBtn = document.getElementById("replay-btn");

const setProgress = (pct, msg) => {
  loaderFill.style.width = `${pct}%`;
  if (msg) loaderStatus.textContent = msg;
};

// --- Renderer & Scene ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 720);
const sound = new SoundEngine();

setProgress(18, "Baking sky atmosphere & IBL reflections...");
const env = createEnvironment(scene, renderer);
setProgress(38, "Carving eroded island terrain & river gully...");
const terrain = createTerrain(scene);
const heightTex = createHeightDataTexture();
setProgress(58, "Compiling Gerstner wave & flow-map water shaders...");
const water = createWater(scene, heightTex);
const river = createRiver(scene);
setProgress(78, "Growing fractal forests, waterfall & campfire...");
const worldProps = populateWorld(scene);
setProgress(92, "Initializing post-processing & bloom...");

// --- Post-Processing Pipeline (Bloom + Color Grading + Film Grain + Subtle Chromatic Aberration) ---
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTint: { value: new THREE.Vector3(1.01, 1.0, 0.99) },
    uGrain: { value: 0.018 },
    uCA: { value: 0.0011 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uTint;
    uniform float uGrain;
    uniform float uCA;
    varying vec2 vUv;
    float rand(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 dir = vUv - 0.5;
      float r = texture2D(tDiffuse, vUv + dir * uCA).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - dir * uCA).b;
      vec3 col = vec3(r, g, b) * uTint;
      float grain = (rand(vUv + fract(uTime * 0.7)) - 0.5) * uGrain;
      col += grain;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

let composer = null;
let bloomPass = null;
let gradePass = null;
try {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.24, 0.45, 0.86
  );
  composer.addPass(bloomPass);
  gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());
} catch {
  composer = null;
}

const QUALITY_MODES = ["High", "Balanced", "Fast"];
let qualityMode = "High";
const PRESET_ORDER = ["morning", "golden", "night"];
let currentLight = "morning";
let isRaining = false;

function refreshAtmosphere() {
  const p = env.applyPreset(currentLight, renderer, water.material, terrain.uniforms, isRaining ? 1.0 : 0.0);
  if (bloomPass) bloomPass.strength = p.bloomStrength * (isRaining ? 0.8 : 1.0);
  if (gradePass) gradePass.uniforms.uTint.value.copy(p.gradeTint);
}
refreshAtmosphere();

// --- Articulated Player Character with Flowing Cloth Scarf ---
function createPlayerMesh() {
  const g = new THREE.Group();
  const tunicMat = new THREE.MeshPhysicalMaterial({ color: 0x226f7d, roughness: 0.78, sheen: 0.65, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x7fd6e2) });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bc98, roughness: 0.76 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.82 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xf0a83a, roughness: 0.65, side: THREE.DoubleSide });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x2c1d14, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.92 });
  const rollMat = new THREE.MeshStandardMaterial({ color: 0x5d7a47, roughness: 0.9 });

  const bodyPivot = new THREE.Group();
  g.add(bodyPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.4), tunicMat);
  torso.position.y = 1.25; torso.castShadow = true;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.12, 0.43), leatherMat);
  belt.position.y = 0.92;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.46), skinMat);
  head.position.y = 1.98; head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.18, 0.49), hairMat);
  hair.position.y = 2.16;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x11161c });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), eyeMat);
  eyeL.position.set(-0.1, 2.0, 0.23);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.1;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.06, 12), leatherMat);
  brim.position.y = 2.24; brim.castShadow = true;
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.26, 10), leatherMat);
  hatTop.position.y = 2.38;

  // Neck Scarf + Flowing Cloth Tail
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 6, 14), scarfMat);
  scarfRing.rotation.x = Math.PI / 2; scarfRing.position.y = 1.7;
  const scarfTailGeo = new THREE.PlaneGeometry(0.28, 0.95, 2, 6);
  scarfTailGeo.translate(0, -0.475, 0);
  const scarfTail = new THREE.Mesh(scarfTailGeo, scarfMat);
  scarfTail.position.set(0.08, 1.68, -0.24);
  scarfTail.rotation.x = 0.35;

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.28), leatherMat);
  pack.position.set(0, 1.28, -0.34); pack.castShadow = true;
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8), rollMat);
  bedroll.rotation.z = Math.PI / 2; bedroll.position.set(0, 1.62, -0.34);

  bodyPivot.add(torso, belt, head, hair, eyeL, eyeR, brim, hatTop, scarfRing, scarfTail, pack, bedroll);

  // Articulated Arms
  const armGeo = new THREE.BoxGeometry(0.2, 0.66, 0.2);
  const armL = new THREE.Group(); armL.position.set(-0.46, 1.56, 0);
  const armLM = new THREE.Mesh(armGeo, tunicMat); armLM.position.y = -0.28; armLM.castShadow = true;
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.17), skinMat); handL.position.y = -0.62;
  armL.add(armLM, handL);
  const armR = new THREE.Group(); armR.position.set(0.46, 1.56, 0);
  const armRM = new THREE.Mesh(armGeo, tunicMat); armRM.position.y = -0.28; armRM.castShadow = true;
  const handR = handL.clone(); armR.add(armRM, handR);
  bodyPivot.add(armL, armR);

  // Articulated Legs & Boots
  const legGeo = new THREE.BoxGeometry(0.24, 0.62, 0.24);
  const bootGeo = new THREE.BoxGeometry(0.25, 0.18, 0.32);
  const legL = new THREE.Group(); legL.position.set(-0.18, 0.82, 0);
  const legLM = new THREE.Mesh(legGeo, pantsMat); legLM.position.y = -0.31; legLM.castShadow = true;
  const bootL = new THREE.Mesh(bootGeo, bootMat); bootL.position.set(0, -0.68, 0.04);
  legL.add(legLM, bootL);
  const legR = new THREE.Group(); legR.position.set(0.18, 0.82, 0);
  const legRM = new THREE.Mesh(legGeo, pantsMat); legRM.position.y = -0.31; legRM.castShadow = true;
  const bootR = bootL.clone(); legR.add(legRM, bootR);
  bodyPivot.add(legL, legR);

  g.userData = { bodyPivot, legL, legR, armL, armR, scarfTail, scarfBasePos: scarfTailGeo.attributes.position.array.slice() };
  return g;
}

const player = createPlayerMesh();
const spawnX = 0, spawnZ = 82;
player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getTerrainHeight(spawnX, spawnZ)), spawnZ);
scene.add(player);

// --- Footprint Decal Pool (fades smoothly on sand & soil!) ---
const footTex = createFootprintTexture();
const footPool = [];
const MAX_FEET = 28;
const footGeo = new THREE.PlaneGeometry(0.32, 0.42);
footGeo.rotateX(-Math.PI / 2);
for (let i = 0; i < MAX_FEET; i++) {
  const m = new THREE.Mesh(
    footGeo,
    new THREE.MeshBasicMaterial({ map: footTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  m.visible = false;
  scene.add(m);
  footPool.push({ mesh: m, life: 0 });
}
let footCursor = 0;
let footSide = 1;
let footTimer = 0;

function stampFootprint(x, z, rotY) {
  const y = getTerrainHeight(x, z);
  if (y < 0.25 || y > 28) return;
  const entry = footPool[footCursor];
  footCursor = (footCursor + 1) % MAX_FEET;
  footSide *= -1;
  entry.mesh.position.set(x + Math.cos(rotY) * 0.18 * footSide, y + 0.04, z - Math.sin(rotY) * 0.18 * footSide);
  entry.mesh.rotation.y = rotY;
  entry.mesh.visible = true;
  entry.life = 1.0;
}

// --- Water Splash Burst Particles ---
const splashTex = createSoftParticleTexture();
const splashCount = 32;
const splashPos = new Float32Array(splashCount * 3);
const splashVel = [];
for (let i = 0; i < splashCount; i++) splashVel.push(new THREE.Vector3());
const splashGeo = new THREE.BufferGeometry();
splashGeo.setAttribute("position", new THREE.BufferAttribute(splashPos, 3));
const splashMat = new THREE.PointsMaterial({ color: 0xe6f8ff, size: 1.15, map: splashTex, transparent: true, opacity: 0, depthWrite: false });
const splashPts = new THREE.Points(splashGeo, splashMat);
scene.add(splashPts);
let splashLife = 0;

function triggerSplash(x, z) {
  const sp = splashGeo.attributes.position.array;
  for (let i = 0; i < splashCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 2.0 + Math.random() * 4.5;
    sp[i * 3] = x; sp[i * 3 + 1] = WATER_LEVEL + 0.2; sp[i * 3 + 2] = z;
    splashVel[i].set(Math.cos(a) * spd, 4.5 + Math.random() * 4.8, Math.sin(a) * spd);
  }
  splashGeo.attributes.position.needsUpdate = true;
  splashLife = 1.0;
  sound.playSplash();
}

// --- Bake Crisp Terrain Maps (Minimap + Full Atlas Map) ---
function bakeTerrainCanvas(targetCanvas) {
  const sz = targetCanvas.width;
  const ctx = targetCanvas.getContext("2d");
  const img = ctx.createImageData(sz, sz);
  for (let py = 0; py < sz; py++) {
    for (let px = 0; px < sz; px++) {
      const wx = (px / sz - 0.5) * WORLD_SIZE * 0.85;
      const wz = (py / sz - 0.5) * WORLD_SIZE * 0.85;
      const h = getTerrainHeight(wx, wz);
      const i = (py * sz + px) * 4;
      if (h < WATER_LEVEL) {
        const d = Math.min(1, -h / 10);
        img.data[i] = Math.round(32 - d * 22);
        img.data[i + 1] = Math.round(135 - d * 78);
        img.data[i + 2] = Math.round(168 - d * 68);
      } else if (h < 2.2) {
        img.data[i] = 216; img.data[i + 1] = 192; img.data[i + 2] = 136;
      } else if (h < 18) {
        img.data[i] = 74; img.data[i + 1] = 130; img.data[i + 2] = 62;
      } else if (h < 30) {
        img.data[i] = 108; img.data[i + 1] = 110; img.data[i + 2] = 100;
      } else {
        img.data[i] = 232; img.data[i + 1] = 238; img.data[i + 2] = 244;
      }
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // Draw river polyline overlay
  const toMap = (wx, wz) => [
    (wx / (WORLD_SIZE * 0.85) + 0.5) * sz,
    (wz / (WORLD_SIZE * 0.85) + 0.5) * sz,
  ];
  ctx.strokeStyle = "rgba(72, 200, 232, 0.85)";
  ctx.lineWidth = Math.max(2, sz * 0.012);
  ctx.lineCap = "round";
  ctx.beginPath();
  RIVER_PATH.forEach((pt, idx) => {
    const [rx, ry] = toMap(pt.x, pt.z);
    if (idx === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  });
  ctx.stroke();
  return ctx.getImageData(0, 0, sz, sz);
}

const minimapBase = bakeTerrainCanvas(minimapCanvas);
const worldMapBase = bakeTerrainCanvas(worldMapCanvas);

function renderMapOverlay(ctx, baseImg, sz, showLabels) {
  ctx.putImageData(baseImg, 0, 0);
  const toMap = (wx, wz) => [
    (wx / (WORLD_SIZE * 0.85) + 0.5) * sz,
    (wz / (WORLD_SIZE * 0.85) + 0.5) * sz,
  ];

  // Landmarks
  for (const lm of LANDMARKS) {
    const [lx, ly] = toMap(lm.x, lm.z);
    if (showLabels) {
      ctx.fillStyle = "rgba(79, 209, 197, 0.85)";
      ctx.beginPath(); ctx.arc(lx, ly, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.font = "600 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillText(lm.name, lx + 1, ly - 9);
      ctx.fillStyle = "#eaf6fa";
      ctx.fillText(lm.name, lx, ly - 10);
    }
  }

  // Pulsing Solar Relics
  const pulse = 0.8 + 0.35 * Math.sin(elapsed * 5);
  for (const r of worldProps.relics) {
    if (r.userData.collected) continue;
    const [mx, my] = toMap(r.userData.x, r.userData.z);
    ctx.fillStyle = "rgba(255, 209, 102, 0.32)";
    ctx.beginPath(); ctx.arc(mx, my, (showLabels ? 8 : 5.5) * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(mx, my, showLabels ? 4.2 : 3.2, 0, Math.PI * 2); ctx.fill();
  }

  // Compass N
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `bold ${showLabels ? 14 : 10}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("N", sz / 2, showLabels ? 20 : 12);

  // Player arrow
  const [px, py] = toMap(player.position.x, player.position.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-camYaw);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, showLabels ? -9 : -6.5);
  ctx.lineTo(showLabels ? 6 : 4.2, showLabels ? 7 : 4.5);
  ctx.lineTo(0, showLabels ? 3 : 2);
  ctx.lineTo(showLabels ? -6 : -4.2, showLabels ? 7 : 4.5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// --- Game State ---
let gameStarted = false;
let firstPerson = false;
let mapOpen = false;
let collectedCount = 0;
let startTimeMs = 0;
let vy = 0;
let grounded = false;
let wasInWater = false;
let camYaw = 0;
let camPitch = 0.24;
let camShake = 0;
let toastTimer = 0;
let oxygen = 100;
let elapsed = 0;
let fpsFrames = 0;
let fpsAcc = 0;

relicTotalEl.textContent = String(worldProps.relics.length);

function showToast(msg, duration = 2.6) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  toastTimer = duration;
}

function setLightPreset(name) {
  currentLight = name;
  refreshAtmosphere();
  document.querySelectorAll(".light-btn").forEach((b) => b.classList.toggle("active", b.dataset.light === name));
}

function toggleRain() {
  isRaining = !isRaining;
  rainBtn.textContent = isRaining ? "🌧 Rain" : "☀ Clear";
  rainBtn.classList.toggle("active", isRaining);
  refreshAtmosphere();
  showToast(isRaining ? "🌧 Tropical rainstorm rolled in" : "☀ Skies clearing up");
}

function toggleMap() {
  mapOpen = !mapOpen;
  worldMapModal.classList.toggle("hidden", !mapOpen);
  if (mapOpen) renderMapOverlay(worldMapCtx, worldMapBase, worldMapCanvas.width, true);
}

function cycleQuality() {
  const next = QUALITY_MODES[(QUALITY_MODES.indexOf(qualityMode) + 1) % QUALITY_MODES.length];
  qualityMode = next;
  qualityBtn.textContent = next;
  const pr = next === "High" ? Math.min(window.devicePixelRatio || 1, 2) : next === "Balanced" ? 1.25 : 0.85;
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = next !== "Fast";
  if (composer) composer.setPixelRatio(pr);
  showToast(`Graphics: ${next}`);
}

document.querySelectorAll(".light-btn").forEach((btn) => btn.addEventListener("click", () => setLightPreset(btn.dataset.light)));
rainBtn.addEventListener("click", toggleRain);
qualityBtn.addEventListener("click", cycleQuality);
camBtn.addEventListener("click", () => {
  firstPerson = !firstPerson;
  player.visible = !firstPerson;
  camBtn.textContent = firstPerson ? "1st Person" : "3rd Person";
});
audioBtn.addEventListener("click", () => {
  sound.init();
  audioBtn.textContent = sound.toggle() ? "🔊" : "🔇";
});
minimapBox.addEventListener("click", toggleMap);
closeMapBtn.addEventListener("click", toggleMap);

playBtn.addEventListener("click", () => {
  sound.init();
  gameStarted = true;
  startTimeMs = performance.now();
  titleOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  showToast("Find all 8 Solar Relics · Press M for World Atlas", 3.4);
});

keepExploringBtn.addEventListener("click", () => victoryOverlay.classList.add("hidden"));
replayBtn.addEventListener("click", () => {
  collectedCount = 0;
  relicCountEl.textContent = "0";
  worldProps.relics.forEach((r) => { r.userData.collected = false; r.visible = true; });
  player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getTerrainHeight(spawnX, spawnZ)), spawnZ);
  vy = 0; oxygen = 100;
  startTimeMs = performance.now();
  victoryOverlay.classList.add("hidden");
  showToast("New expedition started!");
});

// --- Input Controls ---
const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (!gameStarted) return;
  if (e.code === "KeyT") setLightPreset(PRESET_ORDER[(PRESET_ORDER.indexOf(currentLight) + 1) % PRESET_ORDER.length]);
  if (e.code === "KeyR") toggleRain();
  if (e.code === "KeyV") camBtn.click();
  if (e.code === "KeyM") toggleMap();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener("pointermove", (e) => {
  if (!dragging || !gameStarted || mapOpen) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  camYaw -= dx * 0.0052;
  camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0042, -0.35, 1.05);
});
window.addEventListener("pointerup", () => { dragging = false; });

// Mobile Touch Joystick & Buttons
const joyZone = document.getElementById("joystick-zone");
const joyKnob = document.getElementById("joystick-knob");
let joyVec = { x: 0, y: 0 }, joyActiveId = null, touchSprint = false, touchJump = false;

joyZone.addEventListener("touchstart", (e) => {
  e.preventDefault(); joyActiveId = e.changedTouches[0].identifier; updateJoystick(e.changedTouches[0]);
}, { passive: false });
joyZone.addEventListener("touchmove", (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === joyActiveId) updateJoystick(t);
}, { passive: false });
const resetJoy = () => { joyActiveId = null; joyVec = { x: 0, y: 0 }; joyKnob.style.transform = `translate(0px, 0px)`; };
joyZone.addEventListener("touchend", resetJoy);
joyZone.addEventListener("touchcancel", resetJoy);

function updateJoystick(t) {
  const rect = joyZone.getBoundingClientRect();
  let dx = t.clientX - (rect.left + rect.width / 2);
  let dy = t.clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  if (dist > 42) { dx = (dx / dist) * 42; dy = (dy / dist) * 42; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVec.x = dx / 42; joyVec.y = dy / 42;
}

document.getElementById("touch-sprint").addEventListener("touchstart", (e) => { e.preventDefault(); touchSprint = true; }, { passive: false });
document.getElementById("touch-sprint").addEventListener("touchend", () => { touchSprint = false; });
document.getElementById("touch-jump").addEventListener("touchstart", (e) => { e.preventDefault(); touchJump = true; }, { passive: false });
document.getElementById("touch-jump").addEventListener("touchend", () => { touchJump = false; });

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
});

// Finish Loading
setProgress(100, "Ready!");
setTimeout(() => {
  loader.style.opacity = "0";
  setTimeout(() => { loader.classList.add("hidden"); titleOverlay.classList.remove("hidden"); }, 520);
}, 240);

// Screen-space Sun Lens Flare updater
const sunScreenVec = new THREE.Vector3();
const camFwdVec = new THREE.Vector3();
function updateLensFlare() {
  if (currentLight === "night" || isRaining) {
    lensFlare.classList.add("hidden");
    return;
  }
  const sunDir = env.sunLight.position.clone().normalize();
  camera.getWorldDirection(camFwdVec);
  const dot = camFwdVec.dot(sunDir);
  if (dot < 0.35) {
    lensFlare.classList.add("hidden");
    return;
  }
  sunScreenVec.copy(env.sunLight.position).project(camera);
  if (sunScreenVec.z > 1) { lensFlare.classList.add("hidden"); return; }

  const sx = (sunScreenVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-sunScreenVec.y * 0.5 + 0.5) * window.innerHeight;
  const cx = window.innerWidth * 0.5;
  const cy = window.innerHeight * 0.5;
  const opacity = Math.min(1, (dot - 0.35) * 1.65) * 0.78;

  lensFlare.classList.remove("hidden");
  lensFlare.style.opacity = opacity.toFixed(2);
  flareCore.style.left = `${sx}px`; flareCore.style.top = `${sy}px`;
  flareStreak.style.left = `${sx}px`; flareStreak.style.top = `${sy}px`;
  flareR1.style.left = `${cx + (cx - sx) * 0.45}px`; flareR1.style.top = `${cy + (cy - sy) * 0.45}px`;
  flareR2.style.left = `${cx + (cx - sx) * 0.9}px`; flareR2.style.top = `${cy + (cy - sy) * 0.9}px`;
}

// --- Main Loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // FPS Pill update
  fpsFrames++; fpsAcc += dt;
  if (fpsAcc >= 0.5) {
    fpsPill.textContent = `${Math.round(fpsFrames / fpsAcc)} FPS`;
    fpsFrames = 0; fpsAcc = 0;
  }

  // World shaders & animations
  water.material.uniforms.uTime.value = elapsed;
  river.material.uniforms.uTime.value = elapsed;
  if (gradePass) gradePass.uniforms.uTime.value = elapsed;
  worldProps.update(elapsed, dt, currentLight, player.position, isRaining);

  for (const c of env.cloudGroup.children) {
    c.position.x += c.userData.speed * (isRaining ? 2.1 : 1.0) * dt;
    if (c.position.x > 300) c.position.x = -300;
  }

  // Fade footprints
  for (const f of footPool) {
    if (f.life > 0) {
      f.life = Math.max(0, f.life - dt * 0.09);
      f.mesh.material.opacity = f.life * 0.55;
      if (f.life === 0) f.mesh.visible = false;
    }
  }

  // Animate splash particles
  if (splashLife > 0) {
    splashLife = Math.max(0, splashLife - dt * 1.45);
    const sp = splashGeo.attributes.position.array;
    for (let i = 0; i < splashCount; i++) {
      splashVel[i].y -= 18 * dt;
      sp[i * 3] += splashVel[i].x * dt;
      sp[i * 3 + 1] += splashVel[i].y * dt;
      sp[i * 3 + 2] += splashVel[i].z * dt;
    }
    splashGeo.attributes.position.needsUpdate = true;
    splashMat.opacity = splashLife * 0.85;
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastEl.classList.add("hidden");
  }

  if (!gameStarted) {
    const a = elapsed * 0.14;
    camera.position.set(Math.cos(a) * 168, 68 + Math.sin(elapsed * 0.35) * 6, Math.sin(a) * 168);
    camera.lookAt(12, 12, -18);
    updateLensFlare();
    if (composer && qualityMode === "High") composer.render();
    else renderer.render(scene, camera);
    return;
  }

  // Movement Input
  let moveF = 0, moveR = 0;
  if (!mapOpen) {
    if (keys["KeyW"] || keys["ArrowUp"]) moveF += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) moveF -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) moveR += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) moveR -= 1;
    moveF -= joyVec.y;
    moveR += joyVec.x;
  }

  const moving = Math.hypot(moveF, moveR) > 0.08;
  const sprinting = keys["ShiftLeft"] || keys["ShiftRight"] || touchSprint;
  const terrainYBefore = getTerrainHeight(player.position.x, player.position.z);
  const inWaterNow = (WATER_LEVEL - terrainYBefore) > 0.45;
  const speed = inWaterNow ? (sprinting ? 11.5 : 8.2) : (sprinting ? 21 : 12.5);

  const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
  const moveDir = new THREE.Vector3();
  if (moving) {
    moveDir.addScaledVector(fwd, moveF).addScaledVector(right, moveR).normalize();
    player.position.addScaledVector(moveDir, speed * dt);
    const targetRot = Math.atan2(moveDir.x, moveDir.z);
    // Smooth shortest-angle rotation
    let diff = targetRot - player.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.rotation.y += diff * Math.min(1, dt * 11);
  }

  // World boundary & solid Lighthouse / Temple pillar collisions
  player.position.x = THREE.MathUtils.clamp(player.position.x, -238, 238);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -238, 238);
  for (const col of worldProps.colliders) {
    const dx = player.position.x - col.x;
    const dz = player.position.z - col.z;
    const d = Math.hypot(dx, dz);
    const minD = col.r + 0.65;
    if (d < minD && d > 0.001) {
      player.position.x = col.x + (dx / d) * minD;
      player.position.z = col.z + (dz / d) * minD;
    }
  }

  // Terrain / Water height, Swimming, Ripples, Splash & Drowning Oxygen Physics
  const terrainY = getTerrainHeight(player.position.x, player.position.z);
  const waterDepth = WATER_LEVEL - terrainY;
  const inDeepWater = waterDepth > 1.05;
  const floorY = inDeepWater ? WATER_LEVEL - 1.15 : terrainY;

  water.material.uniforms.uPlayerPos.value.copy(player.position);
  water.material.uniforms.uPlayerInWater.value = inWaterNow ? (moving ? 1.0 : 0.45) : 0.0;

  if (inWaterNow && !wasInWater) triggerSplash(player.position.x, player.position.z);
  wasInWater = inWaterNow;

  if (inDeepWater) {
    oxygen = Math.max(0, oxygen - (sprinting ? 11 : 6.5) * dt);
    oxygenWrap.classList.remove("hidden");
    oxygenFill.style.width = `${oxygen}%`;
    underwaterTint.classList.toggle("hidden", player.position.y > WATER_LEVEL - 0.85);
    if (oxygen <= 0) {
      player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getTerrainHeight(spawnX, spawnZ)), spawnZ);
      oxygen = 100; vy = 0;
      showToast("⚠ Ran out of breath! Returned to Sunlit Cove.", 3.2);
    }
  } else {
    oxygen = Math.min(100, oxygen + 28 * dt);
    if (oxygen >= 99) oxygenWrap.classList.add("hidden");
    oxygenFill.style.width = `${oxygen}%`;
    underwaterTint.classList.add("hidden");
  }

  if ((keys["Space"] || touchJump) && (grounded || inDeepWater)) {
    vy = inDeepWater ? 6.8 : 13.8;
    grounded = false;
    if (!inDeepWater) sound.playJump();
  }
  const prevVy = vy;
  vy -= (inDeepWater ? 11.0 : 29.0) * dt;
  player.position.y += vy * dt;

  if (player.position.y <= floorY) {
    if (!grounded && prevVy < -14 && !inDeepWater) camShake = Math.min(0.45, Math.abs(prevVy) * 0.015);
    player.position.y = floorY;
    vy = 0; grounded = true;
  }
  camShake = Math.max(0, camShake - dt * 1.8);

  // Articulated Walk / Swim / Cloth Scarf Animation
  const { bodyPivot, legL, legR, armL, armR, scarfTail, scarfBasePos } = player.userData;
  if (inDeepWater) {
    const stroke = Math.sin(elapsed * 5.2);
    armL.rotation.x = -1.2 + stroke * 0.7;
    armR.rotation.x = -1.2 - stroke * 0.7;
    legL.rotation.x = stroke * 0.45;
    legR.rotation.x = -stroke * 0.45;
    bodyPivot.rotation.x = 0.28;
  } else if (moving && grounded) {
    const swing = Math.sin(elapsed * (sprinting ? 14.2 : 9.5)) * 0.64;
    legL.rotation.x = swing; legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.85; armR.rotation.x = swing * 0.85;
    bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, sprinting ? 0.14 : 0.05, dt * 8);
    footTimer -= dt;
    if (footTimer <= 0) {
      footTimer = sprinting ? 0.25 : 0.39;
      stampFootprint(player.position.x, player.position.z, player.rotation.y);
    }
  } else {
    legL.rotation.x *= 0.85; legR.rotation.x *= 0.85;
    armL.rotation.x *= 0.85; armR.rotation.x *= 0.85;
    bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 0, dt * 8);
  }

  // Flowing cloth scarf simulation
  const stArr = scarfTail.geometry.attributes.position.array;
  const flutterAmp = (moving ? (sprinting ? 0.24 : 0.15) : 0.07) * (isRaining ? 1.5 : 1.0);
  for (let i = 0; i < stArr.length; i += 3) {
    const by = scarfBasePos[i + 1]; // 0 at neck .. -0.95 at tip
    const pin = Math.min(1, Math.abs(by) / 0.95);
    stArr[i + 2] = scarfBasePos[i + 2] - pin * (moving ? 0.38 : 0.08) + Math.sin(elapsed * (moving ? 11 : 4.5) - pin * 4.5) * flutterAmp * pin;
  }
  scarfTail.geometry.attributes.position.needsUpdate = true;

  sound.playFootstep(dt, moving && !inWaterNow, sprinting, grounded, terrainY < 2.2);
  sound.updateSpatial(dt, player.position, isRaining);

  // Camera follow + 1st-person head bob + landing shake
  const shakeX = (Math.random() - 0.5) * camShake;
  const shakeY = (Math.random() - 0.5) * camShake;
  if (firstPerson) {
    const bob = moving && grounded && !inDeepWater ? Math.sin(elapsed * (sprinting ? 14 : 9.5)) * 0.1 : 0;
    camera.position.set(player.position.x + shakeX, player.position.y + 2.05 + bob + shakeY, player.position.z);
    camera.lookAt(
      camera.position.x - Math.sin(camYaw) * Math.cos(camPitch),
      camera.position.y - Math.sin(camPitch),
      camera.position.z - Math.cos(camYaw) * Math.cos(camPitch)
    );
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
    camera.position.x += shakeX; camera.position.y += shakeY;
    camera.lookAt(player.position.x, player.position.y + 1.85, player.position.z);
  }

  // Relic Pickups
  for (const r of worldProps.relics) {
    if (r.userData.collected) continue;
    if (player.position.distanceTo(r.position) < 3.8) {
      r.userData.collected = true;
      r.visible = false;
      collectedCount++;
      relicCountEl.textContent = String(collectedCount);
      sound.playRelicPickup();
      showToast(`◆ Relic Found: ${r.userData.name} (${collectedCount}/${worldProps.relics.length})`);
      if (collectedCount === worldProps.relics.length) {
        const secs = Math.floor((performance.now() - startTimeMs) / 1000);
        victoryTimeEl.textContent = `You gathered all 8 Solar Relics in ${Math.floor(secs / 60)}m ${secs % 60}s and re-ignited the Lighthouse!`;
        victoryOverlay.classList.remove("hidden");
      }
    }
  }

  // Update HUD & Maps
  landmarkEl.textContent = getNearestLandmark(player.position.x, player.position.z);
  coordsEl.textContent = `X: ${Math.round(player.position.x)}  Z: ${Math.round(player.position.z)}  Y: ${Math.round(player.position.y)}`;
  renderMapOverlay(minimapCtx, minimapBase, minimapCanvas.width, false);
  if (mapOpen) renderMapOverlay(worldMapCtx, worldMapBase, worldMapCanvas.width, true);

  updateLensFlare();

  if (composer && qualityMode === "High") composer.render();
  else renderer.render(scene, camera);
}

animate();
