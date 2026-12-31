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
  TEMPLE_POS,
  getTerrainHeight,
  getWalkHeight,
  getNearestLandmark,
} from "./noise.js";
import { createEnvironment, createTerrain, createWater, createRiver, createHeightDataTexture } from "./world.js";
import { populateWorld } from "./props.js";
import { createFootprintTexture, createSoftParticleTexture } from "./textures.js";
import { SoundEngine } from "./audio.js";
import { MultiplayerManager } from "./multiplayer.js";
import { createCharacterMesh, animateCharacterDetails } from "./character.js";
import { preloadGLBCharacters, instantiateGLBCharacter, LOOK_PRESETS, OUTFIT_CARDS } from "./glbCharacter.js";
import { createBiomeWorlds } from "./biomes.js";
import { createActivities } from "./activities.js";

const canvas = document.getElementById("game-canvas");
const loader = document.getElementById("loader");
const loaderFill = document.getElementById("loader-fill");
const loaderStatus = document.getElementById("loader-status");
const titleOverlay = document.getElementById("title-overlay");
const hud = document.getElementById("hud");
const playBtn = document.getElementById("play-btn");
const relicCountEl = document.getElementById("relic-count");
const relicTotalEl = document.getElementById("relic-total");
const coinCountEl = document.getElementById("coin-count");
const rideBtn = document.getElementById("ride-btn");
const lanternBtn = document.getElementById("lantern-btn");
const fireworkBtn = document.getElementById("firework-btn");
const newyearBtn = document.getElementById("newyear-btn");
const nyProposeBtn = document.getElementById("ny-propose-btn");
const nyBannerOverlay = document.getElementById("ny-banner-overlay");
const nyBannerText = document.getElementById("ny-banner-text");
const nyBannerSub = document.getElementById("ny-banner-sub");
const menuToggleBtn = document.getElementById("menu-toggle-btn");
const toolsDrawer = document.getElementById("tools-drawer");
const landmarkEl = document.getElementById("landmark-name");
const questStageEl = document.getElementById("quest-stage");
const waypointArrow = document.getElementById("waypoint-arrow");
const waypointText = document.getElementById("waypoint-text");
const fpsPill = document.getElementById("fps-pill");
const coordsEl = document.getElementById("coords");
const toastEl = document.getElementById("toast");
const camBtn = document.getElementById("cam-btn");
const rainBtn = document.getElementById("rain-btn");
const cycleBtn = document.getElementById("cycle-btn");
const qualityBtn = document.getElementById("quality-btn");
const audioBtn = document.getElementById("audio-btn");
const minimapBox = document.getElementById("minimap-box");
const minimapCanvas = document.getElementById("minimap");
const minimapCtx = minimapCanvas.getContext("2d");
const worldMapModal = document.getElementById("worldmap-modal");
const worldMapCanvas = document.getElementById("worldmap-canvas");
const worldMapCtx = worldMapCanvas.getContext("2d");
const closeMapBtn = document.getElementById("close-map-btn");
const staminaFill = document.getElementById("stamina-fill");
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
const touchSprintBtn = document.getElementById("touch-sprint");
const touchJumpBtn = document.getElementById("touch-jump");
const touchPulseBtn = document.getElementById("touch-pulse");
const touchHeartBtn = document.getElementById("touch-heart");
const genderMaleBtn = document.getElementById("gender-male");
const genderFemaleBtn = document.getElementById("gender-female");
const playerNameInput = document.getElementById("player-name");
const partnerNameInput = document.getElementById("partner-name");
const partnerLabel = document.getElementById("partner-label");
const loveBtn = document.getElementById("love-btn");
const partnerTag = document.getElementById("partner-tag");
const proposalOverlay = document.getElementById("proposal-overlay");
const proposalTitle = document.getElementById("proposal-title");
const proposalMsg = document.getElementById("proposal-msg");
const proposalYesBtn = document.getElementById("proposal-yes-btn");
const proposalHugBtn = document.getElementById("proposal-hug-btn");
const hostRoomBtn = document.getElementById("host-room-btn");
const joinRoomBtn = document.getElementById("join-room-btn");
const roomCodeInput = document.getElementById("room-code-input");
const mpStatus = document.getElementById("mp-status");
const roomShareRow = document.getElementById("room-share-row");
const activeRoomCodeEl = document.getElementById("active-room-code");
const copyCodeBtn = document.getElementById("copy-code-btn");
const coopPill = document.getElementById("coop-pill");
const chatToggleBtn = document.getElementById("chat-toggle-btn");
const poseToggleBtn = document.getElementById("pose-toggle-btn");
const poseDrawer = document.getElementById("pose-drawer");
const styleToggleBtn = document.getElementById("style-toggle-btn");
const styleDrawer = document.getElementById("style-drawer");
const closeStyleBtn = document.getElementById("close-style-btn");
const styleBoyBtn = document.getElementById("style-boy-btn");
const styleGirlBtn = document.getElementById("style-girl-btn");
const worldToggleBtn = document.getElementById("world-toggle-btn");
const worldDrawer = document.getElementById("world-drawer");
const chatDrawer = document.getElementById("chat-drawer");
const chatInput = document.getElementById("chat-input");
const chatSendBtn = document.getElementById("chat-send-btn");
const tpPartnerBtn = document.getElementById("tp-partner-btn");
const photoBtn = document.getElementById("photo-btn");
const fullscreenBtn = document.getElementById("fullscreen-btn");
const rotateOverlay = document.getElementById("rotate-overlay");
const lockLandscapeBtn = document.getElementById("lock-landscape-btn");
const dismissRotateBtn = document.getElementById("dismiss-rotate-btn");
const partnerBubble = document.getElementById("partner-bubble");

const setProgress = (pct, msg) => {
  loaderFill.style.width = `${pct}%`;
  if (msg) loaderStatus.textContent = msg;
};

// --- Renderer & Scene ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

// Stage 64: WebGL Context Lost / Restored Safety Nets
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  const t = document.getElementById("toast");
  if (t) { t.textContent = "WebGL paused — restoring graphics..."; t.classList.remove("hidden"); }
});
canvas.addEventListener("webglcontextrestored", () => {
  const t = document.getElementById("toast");
  if (t) { t.textContent = "Graphics restored!"; setTimeout(() => t.classList.add("hidden"), 2000); }
});

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 1650);
const sound = new SoundEngine();

setProgress(18, "Baking sky atmosphere & IBL reflections...");
const env = createEnvironment(scene, renderer);
setProgress(38, "Sculpting 1km × 1km 3-island archipelago...");
const terrain = createTerrain(scene);
const heightTex = createHeightDataTexture();
setProgress(58, "Compiling Gerstner wave & flow-map water shaders...");
const water = createWater(scene, heightTex);
const river = createRiver(scene);
setProgress(78, "Growing fractal forests, lush grass & waterfall...");
const worldProps = populateWorld(scene);
const biomeWorlds = createBiomeWorlds(scene);
const activities = createActivities(scene);
setProgress(92, "Initializing post-processing & bloom...");

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTint: { value: new THREE.Vector3(1.01, 1.0, 0.99) },
    uGrain: { value: 0.015 },
    uCA: { value: 0.0009 },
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
      col += (rand(vUv + fract(uTime * 0.7)) - 0.5) * uGrain;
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
const isMobileDevice = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 900;
let qualityMode = isMobileDevice ? "Balanced" : "High";
qualityBtn.textContent = qualityMode;
const PRESET_ORDER = ["morning", "golden", "night"];
let currentLight = "morning";
let isRaining = false;
let autoCycle = false;
let cycleAngle = 0.8;

function refreshAtmosphere() {
  const p = env.applyPreset(currentLight, renderer, water.material, terrain.uniforms, isRaining ? 1.0 : 0.0);
  if (bloomPass) bloomPass.strength = p.bloomStrength * (isRaining ? 0.8 : 1.0);
  if (gradePass) gradePass.uniforms.uTint.value.copy(p.gradeTint);
}
refreshAtmosphere();

let playerGender = "male";
let partnerGenderOverride = null; // null = opposite of player, or "male" / "female"
let playerName = "Aarav";
let partnerName = "Ananya";
const defaultLook = () => ({ ...LOOK_PRESETS.casual, hat: "none", mask: "none", dressStyle: "default" });
let playerLook = defaultLook();
let partnerLook = { ...LOOK_PRESETS.romance, hat: "flower_crown", mask: "none", dressStyle: "gown" };
let styleTarget = "player"; // "player" | "partner"
try {
  const saved = JSON.parse(localStorage.getItem("solaris_looks_v1") || "null");
  if (saved) {
    if (saved.playerLook) playerLook = { ...defaultLook(), ...saved.playerLook };
    if (saved.partnerLook) partnerLook = { ...defaultLook(), ...saved.partnerLook };
    if (saved.playerGender) playerGender = saved.playerGender;
    if (saved.partnerGenderOverride) partnerGenderOverride = saved.partnerGenderOverride;
  }
} catch { /* ignore storage errors */ }
function saveLooks() {
  try {
    localStorage.setItem("solaris_looks_v1", JSON.stringify({ playerLook, partnerLook, playerGender, partnerGenderOverride }));
  } catch { /* ignore */ }
}

let player = createCharacterMesh("male", false);
let partner = createCharacterMesh("female", true);
const spawnX = 0, spawnZ = 164;
player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getWalkHeight(spawnX, spawnZ)), spawnZ);
// Partner waits at the romantic Temple Arch!
const partnerHomeX = TEMPLE_POS.x + 2, partnerHomeZ = TEMPLE_POS.z + 2;
partner.position.set(partnerHomeX, Math.max(WATER_LEVEL + 0.5, getWalkHeight(partnerHomeX, partnerHomeZ)), partnerHomeZ);
scene.add(player, partner);

let glbReady = false;
function buildChar(gender, isPartner) {
  if (glbReady) {
    const glb = instantiateGLBCharacter(gender, isPartner, isPartner ? partnerLook : playerLook);
    if (glb) return glb;
  }
  return createCharacterMesh(gender, isPartner);
}
preloadGLBCharacters().then(() => {
  glbReady = true;
  rebuildCoupleCharacters();
});

// Romantic Rose Petal / Heart Beacon at Temple Arch + Burst Particles!
const heartTex = (() => {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ff6b9d";
  ctx.beginPath();
  ctx.moveTo(32, 54);
  ctx.bezierCurveTo(6, 36, 4, 14, 20, 12);
  ctx.bezierCurveTo(28, 11, 32, 19, 32, 22);
  ctx.bezierCurveTo(32, 19, 36, 11, 44, 12);
  ctx.bezierCurveTo(60, 14, 58, 36, 32, 54);
  ctx.fill();
  return new THREE.CanvasTexture(c);
})();

const heartBurstCount = 48;
const heartBurstPos = new Float32Array(heartBurstCount * 3);
const heartBurstVel = [];
for (let i = 0; i < heartBurstCount; i++) heartBurstVel.push(new THREE.Vector3());
const heartBurstGeo = new THREE.BufferGeometry();
heartBurstGeo.setAttribute("position", new THREE.BufferAttribute(heartBurstPos, 3));
const heartBurstMat = new THREE.PointsMaterial({ size: 1.45, map: heartTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
scene.add(new THREE.Points(heartBurstGeo, heartBurstMat));
let heartBurstLife = 0;

function spawnHeartBurst(cx, cy, cz) {
  const hp = heartBurstGeo.attributes.position.array;
  for (let i = 0; i < heartBurstCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 1.4 + Math.random() * 3.8;
    hp[i * 3] = cx + (Math.random() - 0.5) * 1.4;
    hp[i * 3 + 1] = cy + 1.2 + Math.random() * 0.8;
    hp[i * 3 + 2] = cz + (Math.random() - 0.5) * 1.4;
    heartBurstVel[i].set(Math.cos(a) * spd, 2.5 + Math.random() * 4.5, Math.sin(a) * spd);
  }
  heartBurstGeo.attributes.position.needsUpdate = true;
  heartBurstLife = 1.0;
}

// Persistent romantic swirling petals around Temple Arch
const petalCount = 44;
const petalPos = new Float32Array(petalCount * 3);
const petalSeeds = [];
for (let i = 0; i < petalCount; i++) {
  petalSeeds.push({ r: 3 + Math.random() * 9, a: Math.random() * Math.PI * 2, h: Math.random() * 8, sp: 0.4 + Math.random() * 0.5 });
}
const petalGeo = new THREE.BufferGeometry();
petalGeo.setAttribute("position", new THREE.BufferAttribute(petalPos, 3));
const petalPts = new THREE.Points(
  petalGeo,
  new THREE.PointsMaterial({ size: 0.85, map: heartTex, transparent: true, opacity: 0.78, depthWrite: false })
);
scene.add(petalPts);

function rebuildCoupleCharacters() {
  const oldPPos = player.position.clone();
  const oldPRot = player.rotation.y;
  const oldPartPos = partner.position.clone();
  const oldPartRot = partner.rotation.y;
  const oldPose = player.userData.getPose ? player.userData.getPose() : "normal";
  scene.remove(player, partner);

  const partnerGender = remoteGenderSynced || partnerGenderOverride || (playerGender === "male" ? "female" : "male");
  player = buildChar(playerGender, false);
  partner = buildChar(partnerGender, true);
  player.position.copy(oldPPos);
  player.rotation.y = oldPRot;
  player.visible = !firstPerson;
  if (player.userData.setPose) player.userData.setPose(oldPose);
  if (player.userData.applyLook) player.userData.applyLook(playerLook);
  partner.position.copy(oldPartPos);
  partner.rotation.y = oldPartRot;
  if (partner.userData.applyLook) partner.userData.applyLook(partnerLook);
  scene.add(player, partner);
}

// --- Sonar Relic Radar Pulse Ring ---
const radarRingGeo = new THREE.RingGeometry(0.8, 1.35, 36);
radarRingGeo.rotateX(-Math.PI / 2);
const radarRingMat = new THREE.MeshBasicMaterial({
  color: 0xffd166, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});
const radarRing = new THREE.Mesh(radarRingGeo, radarRingMat);
scene.add(radarRing);
let radarLife = 0;

function triggerRadarPulse() {
  radarRing.position.set(player.position.x, player.position.y + 0.65, player.position.z);
  radarLife = 1.0;
  sound.playRelicPickup();
  const nearest = getNearestUncollectedRelic();
  if (nearest) {
    const d = Math.round(Math.hypot(nearest.userData.x - player.position.x, nearest.userData.z - player.position.z));
    showToast(`📡 Nearest Relic: ${nearest.userData.name} (${d}m away)`);
  }
}

// --- Footprint Decal Pool ---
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
  m.visible = false; scene.add(m);
  footPool.push({ mesh: m, life: 0 });
}
let footCursor = 0, footSide = 1, footTimer = 0;
function stampFootprint(x, z, rotY) {
  const y = getWalkHeight(x, z);
  if (y < 0.25 || y > 32) return;
  const entry = footPool[footCursor];
  footCursor = (footCursor + 1) % MAX_FEET;
  footSide *= -1;
  entry.mesh.position.set(x + Math.cos(rotY) * 0.17 * footSide, y + 0.05, z - Math.sin(rotY) * 0.17 * footSide);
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
const splashMat = new THREE.PointsMaterial({ color: 0xe6f8ff, size: 1.2, map: splashTex, transparent: true, opacity: 0, depthWrite: false });
scene.add(new THREE.Points(splashGeo, splashMat));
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

// --- Bake Crisp Terrain Maps (1km × 1km Archipelago) ---
function bakeTerrainCanvas(targetCanvas) {
  const sz = targetCanvas.width;
  const ctx = targetCanvas.getContext("2d");
  const img = ctx.createImageData(sz, sz);
  const span = WORLD_SIZE * 0.88;
  for (let py = 0; py < sz; py++) {
    for (let px = 0; px < sz; px++) {
      const wx = (px / sz - 0.5) * span;
      const wz = (py / sz - 0.5) * span;
      const h = getTerrainHeight(wx, wz);
      const i = (py * sz + px) * 4;
      if (h < WATER_LEVEL) {
        const d = Math.min(1, -h / 11);
        img.data[i] = Math.round(32 - d * 22);
        img.data[i + 1] = Math.round(138 - d * 80);
        img.data[i + 2] = Math.round(170 - d * 70);
      } else if (h < 2.2) {
        img.data[i] = 216; img.data[i + 1] = 192; img.data[i + 2] = 136;
      } else if (h < 19) {
        img.data[i] = 74; img.data[i + 1] = 132; img.data[i + 2] = 62;
      } else if (h < 32) {
        img.data[i] = 108; img.data[i + 1] = 110; img.data[i + 2] = 100;
      } else {
        img.data[i] = 232; img.data[i + 1] = 238; img.data[i + 2] = 244;
      }
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const toMap = (wx, wz) => [(wx / span + 0.5) * sz, (wz / span + 0.5) * sz];
  ctx.strokeStyle = "rgba(72, 200, 232, 0.85)";
  ctx.lineWidth = Math.max(2, sz * 0.011);
  ctx.lineCap = "round";
  ctx.beginPath();
  RIVER_PATH.forEach((pt, idx) => {
    const [rx, ry] = toMap(pt.x, pt.z);
    if (idx === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
  });
  ctx.stroke();
  return ctx.getImageData(0, 0, sz, sz);
}

const minimapBase = bakeTerrainCanvas(minimapCanvas);
const worldMapBase = bakeTerrainCanvas(worldMapCanvas);

function renderMapOverlay(ctx, baseImg, sz, showLabels) {
  ctx.putImageData(baseImg, 0, 0);
  const span = WORLD_SIZE * 0.88;
  const toMap = (wx, wz) => [(wx / span + 0.5) * sz, (wz / span + 0.5) * sz];

  if (showLabels) {
    for (const lm of LANDMARKS) {
      const [lx, ly] = toMap(lm.x, lm.z);
      ctx.fillStyle = "rgba(79, 209, 197, 0.9)";
      ctx.beginPath(); ctx.arc(lx, ly, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.font = "600 10px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.fillText(lm.name, lx + 1, ly - 8);
      ctx.fillStyle = "#eaf6fa";
      ctx.fillText(lm.name, lx, ly - 9);
    }
  }

  const pulse = 0.8 + 0.35 * Math.sin(elapsed * 5);
  for (const r of worldProps.relics) {
    if (r.userData.collected) continue;
    const [mx, my] = toMap(r.userData.x, r.userData.z);
    ctx.fillStyle = "rgba(255, 209, 102, 0.32)";
    ctx.beginPath(); ctx.arc(mx, my, (showLabels ? 8 : 5.5) * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(mx, my, showLabels ? 4.2 : 3.2, 0, Math.PI * 2); ctx.fill();
  }

  // Partner heart marker on map!
  const [pmx, pmy] = toMap(partner.position.x, partner.position.z);
  ctx.fillStyle = "#ff6b9d";
  ctx.beginPath(); ctx.arc(pmx, pmy, (showLabels ? 6.5 : 4.2) * pulse, 0, Math.PI * 2); ctx.fill();
  if (showLabels) {
    ctx.font = "bold 11px Inter, sans-serif";
    ctx.fillStyle = "#fbcfe8";
    ctx.fillText(`♥ ${partnerName}`, pmx, pmy - 10);
  }

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `bold ${showLabels ? 14 : 10}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("N", sz / 2, showLabels ? 20 : 12);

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

// --- Game State & Quest Logic ---
let gameStarted = false;
let cameraMode = "tpp"; // "tpp" | "close" | "fpp"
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
let stamina = 100;
let oxygen = 100;
let sprintToggle = false;
let sprintExhausted = false;
let swiftBootsUnlocked = false;
let templeIgnited = false;
let proposalTriggered = false;
let partnerFollowing = false;
let proposalOpen = false;
let remoteGenderSynced = "";
let currentPose = "normal";
let currentBiome = "solaris";
let coinsCollected = 0;
let coinCombo = 0;
let comboTimer = 0;
let ridingMode = null; // null | "balloon" | "boat" | "swing" | "bed"
let nearVehicle = null;
let nearBedRef = null;
let speedBoostTimer = 0;
let achievements = new Set();
let bubbleTimer = 0;
let chatOpen = false;
let elapsed = 0;

function unlockAchievement(id, title) {
  if (achievements.has(id)) return;
  achievements.add(id);
  showToast(`🏆 Achievement: ${title}`, 3.6);
}

function launchWishLantern(fromRemote = false, x = player.position.x, y = player.position.y, z = player.position.z) {
  activities.spawnSkyLantern(x, y, z);
  sound.playHeartChime();
  if (!fromRemote) {
    unlockAchievement("lantern", "Wish Maker 🏮");
    showToast("🏮 Wish lantern released into the sky!", 2.4);
    if (mp.connected) mp.sendEvent({ type: "lantern", x, y, z });
  }
}

function launchFireworkShow(fromRemote = false, x = player.position.x, y = player.position.y, z = player.position.z) {
  // Multi-shell sky cracker barrage anywhere you stand!
  for (let i = 0; i < 3; i++) {
    setTimeout(() => {
      const ox = x + (i === 0 ? 0 : (Math.random() - 0.5) * 34);
      const oz = z + (i === 0 ? 0 : (Math.random() - 0.5) * 34);
      activities.spawnFirework(ox, y + Math.random() * 8, oz);
      sound.playFireworkBoom();
    }, i * 320);
  }
  if (!fromRemote) {
    unlockAchievement("firework", "Celebration Star 🎆");
    if (mp.connected) mp.sendEvent({ type: "firework", x, y, z });
  }
}

let nyRunning = false;
function launchNewYearCelebration(fromRemote = false) {
  if (nyRunning) return;
  nyRunning = true;
  if (!fromRemote && mp.connected) mp.sendEvent({ type: "newyear" });
  if (currentLight !== "night") setLightPreset("night", true);
  nyBannerOverlay.classList.remove("hidden");
  const steps = ["3", "2", "1"];
  steps.forEach((n, idx) => {
    setTimeout(() => {
      nyBannerText.textContent = n;
      nyBannerSub.textContent = "Get ready for 2027... ✨";
      sound.playJump();
    }, idx * 700);
  });
  setTimeout(() => {
    nyBannerText.textContent = "HAPPY NEW YEAR 2027!";
    nyBannerSub.textContent = `${playerName} & ${partnerName} · Forever Together ♥`;
    sound.playRomanticMelody();
    setPlayerPose("toast", false);
    if (!mp.connected && partner.userData && partner.userData.setPose) partner.userData.setPose("cheer");
    showPartnerBubble(`Happy New Year 2027, ${playerName}! ♥🎉`, 6.0);
    activities.triggerConfettiShower(player.position.x, player.position.y, player.position.z);
    for (let i = 0; i < 2; i++) {
      activities.spawnSkyLantern(player.position.x + (i === 0 ? -1.4 : 1.4), player.position.y, player.position.z);
    }
    for (let i = 0; i < 7; i++) {
      setTimeout(() => {
        const ang = (i / 7) * Math.PI * 2;
        activities.spawnFirework(
          player.position.x + Math.cos(ang) * (14 + Math.random() * 20),
          player.position.y + 4 + Math.random() * 12,
          player.position.z + Math.sin(ang) * (14 + Math.random() * 20)
        );
        sound.playFireworkBoom();
      }, i * 380);
    }
    unlockAchievement("newyear2027", "Happy New Year 2027 🎉");
    showToast("🎉 HAPPY NEW YEAR 2027! Fireworks & Wishes!", 4.2);
  }, 2150);
  setTimeout(() => {
    nyBannerOverlay.classList.add("hidden");
    nyRunning = false;
  }, 7800);
}

function triggerNewYearProposal() {
  toolsDrawer.classList.add("hidden");
  if (currentLight !== "night") setLightPreset("night", true);
  activities.triggerConfettiShower(player.position.x, player.position.y, player.position.z);
  launchFireworkShow(false);
  proposalTriggered = true;
  proposalOpen = true;
  templeIgnited = true;
  const dx = partner.position.x - player.position.x;
  const dz = partner.position.z - player.position.z;
  const dist = Math.hypot(dx, dz) || 1;
  partner.position.x = player.position.x + (dx / dist) * 2.55;
  partner.position.z = player.position.z + (dz / dist) * 2.55;
  partner.position.y = Math.max(WATER_LEVEL + 0.5, getWalkHeight(partner.position.x, partner.position.z));
  partner.rotation.y = Math.atan2(player.position.x - partner.position.x, player.position.z - partner.position.z);
  if (partner.userData.proposalRing) partner.userData.proposalRing.visible = true;
  spawnHeartBurst(partner.position.x, partner.position.y, partner.position.z);
  sound.playRomanticMelody();
  proposalTitle.textContent = `✨ ${playerName}, Be My 2027 Forever?`;
  const roleWord = playerGender === "male" ? "girlfriend" : "boyfriend";
  proposalMsg.textContent = `Under the sparkling 2027 fireworks, ${partnerName} kneels with a glowing ring: "${playerName}, let's start this New Year hand-in-hand. Will you be my ${roleWord} for 2027 and every year after?"`;
  proposalOverlay.classList.remove("hidden");
  if (mp.connected) mp.sendEvent({ type: "propose" });
}

function toggleRideVehicle() {
  if (ridingMode) {
    ridingMode = null;
    if (player.userData && player.userData.setPose) player.userData.setPose("normal");
    currentPose = "normal";
    rideBtn.textContent = "E · Ride";
    showToast("Stepped off safely!", 1.8);
    return;
  }
  if (nearVehicle === "balloon") {
    ridingMode = "balloon";
    partnerFollowing = true;
    rideBtn.textContent = "E · Exit Balloon";
    unlockAchievement("pilot", "Sky Pilot 🎈");
    showToast("🎈 Rising in the Hot-Air Balloon! Space = Up, WASD = Steer", 3.6);
  } else if (nearVehicle === "boat") {
    ridingMode = "boat";
    partnerFollowing = true;
    rideBtn.textContent = "E · Exit Boat";
    unlockAchievement("captain", "Ocean Captain ⛵");
    showToast("⛵ Sailing the Lagoon Boat! WASD / Joystick to steer", 3.2);
  } else if (nearVehicle === "swing") {
    ridingMode = "swing";
    partnerFollowing = true;
    setPlayerPose("sit", false);
    rideBtn.textContent = "E · Get Off Swing";
    unlockAchievement("swing", "Swing Romance 🎢");
    showToast("🎢 Swinging together beside the lagoon!", 2.8);
  } else if (nearVehicle === "bed" && nearBedRef) {
    ridingMode = "bed";
    partnerFollowing = true;
    stamina = 100; oxygen = 100;
    setPlayerPose("sit", false);
    spawnHeartBurst(nearBedRef.x, nearBedRef.y + 0.5, nearBedRef.z);
    sound.playHeartChime();
    rideBtn.textContent = "E · Wake Up";
    showToast(`🛏 Resting in ${nearBedRef.houseName}! Energy restored!`, 3.0);
  }
}

function setPlayerPose(poseName, fromRemote = false) {
  currentPose = poseName || "normal";
  if (player.userData && player.userData.setPose) {
    player.userData.setPose(currentPose);
  }
  document.querySelectorAll(".pose-btn").forEach((b) => b.classList.toggle("active", b.dataset.pose === currentPose));
  const couplePoses = currentPose === "kiss" || currentPose === "waltz" || currentPose === "dance" || currentPose === "hug" || currentPose === "toast" || currentPose === "cheer";
  if (couplePoses && partnerFollowing && !mp.connected && !ridingMode) {
    // Synchronize partner smoothly right across from player for Kiss / Waltz / Couple Dance / Hug!
    const sep = currentPose === "kiss" ? 0.78 : currentPose === "hug" ? 0.92 : 1.32;
    const fx = Math.sin(player.rotation.y), fz = Math.cos(player.rotation.y);
    partner.position.x = player.position.x + fx * sep;
    partner.position.z = player.position.z + fz * sep;
    partner.position.y = Math.max(WATER_LEVEL + 0.5, getWalkHeight(partner.position.x, partner.position.z));
    partner.rotation.y = player.rotation.y + Math.PI;
    if (partner.userData && partner.userData.setPose) partner.userData.setPose(currentPose);
  }
  if (currentPose === "kiss" || currentPose === "heart" || currentPose === "propose" || currentPose === "hug" || currentPose === "waltz") {
    spawnHeartBurst(
      (player.position.x + partner.position.x) * 0.5,
      Math.max(player.position.y, partner.position.y) + 0.4,
      (player.position.z + partner.position.z) * 0.5
    );
    sound.playHeartChime();
    if (currentPose === "kiss") unlockAchievement("kiss", "First Kiss 💋");
    if (currentPose === "waltz") unlockAchievement("waltz", "First Dance 💞");
  }
  if (!fromRemote && mp.connected) mp.sendEvent({ type: "pose", pose: currentPose });
}

function switchBiomeWorld(biomeName, fromRemote = false) {
  currentBiome = biomeName || "solaris";
  const b = biomeWorlds.applyBiome(currentBiome, env, water.material, terrain.uniforms, renderer);
  document.querySelectorAll(".world-btn").forEach((btn) => btn.classList.toggle("active", btn.dataset.biome === currentBiome));
  showToast(b.toast, 3.0);
  if (!fromRemote && mp.connected) mp.sendEvent({ type: "biome", biome: currentBiome });
}

function showPartnerBubble(text, duration = 4.5) {
  partnerBubble.textContent = text;
  partnerBubble.classList.remove("hidden");
  bubbleTimer = duration;
}

const AI_REPLIES = [
  "I love being here with you ♥",
  "This island feels magical with you!",
  "Always by your side ✨",
  "Look at the sky — so peaceful!",
  "Let's explore the waterfall next!",
];

function sendChatMessage(rawText) {
  const txt = (rawText || "").trim();
  if (!txt) return;
  chatInput.value = "";
  sound.playHeartChime();
  if (mp.connected) {
    mp.sendEvent({ type: "chat", text: txt });
    showToast(`You: ${txt}`, 2.4);
  } else {
    showToast(`You: ${txt}`, 2.0);
    setTimeout(() => {
      const reply = AI_REPLIES[Math.floor(Math.random() * AI_REPLIES.length)];
      showPartnerBubble(reply, 4.5);
      sound.playHeartChime();
    }, 650);
  }
}

function teleportToPartner() {
  if (ridingMode) toggleRideVehicle();
  const sideX = Math.cos(partner.rotation.y) * 2.2;
  const sideZ = -Math.sin(partner.rotation.y) * 2.2;
  player.position.x = partner.position.x + sideX;
  player.position.z = partner.position.z + sideZ;
  player.position.y = Math.max(WATER_LEVEL + 0.5, getWalkHeight(player.position.x, player.position.z));
  vy = 0;
  spawnHeartBurst(player.position.x, player.position.y, player.position.z);
  sound.playHeartChime();
  showToast(`♥ Teleported beside ${partnerName}!`, 2.2);
}

function snapCouplePostcard() {
  // Force one crisp render then download PNG postcard!
  if (composer && qualityMode === "High") composer.render();
  else renderer.render(scene, camera);
  try {
    const url = renderer.domElement.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `solaris-wilds-${playerName}-${partnerName}.png`.toLowerCase().replace(/\s+/g, "-");
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast("📸 Couple postcard saved!", 2.4);
  } catch {
    showToast("Screenshot blocked by browser security.", 2.4);
  }
}

// --- 2-Player Online Co-op Manager (PeerJS WebRTC) ---
const mp = new MultiplayerManager({
  onStatus(text, isError, isReady) {
    mpStatus.textContent = text;
    mpStatus.classList.toggle("err", Boolean(isError));
    mpStatus.classList.toggle("ok", Boolean(isReady));
  },
  onRoomCreated(code) {
    activeRoomCodeEl.textContent = code;
    roomShareRow.classList.remove("hidden");
  },
  onConnect(code) {
    coopPill.textContent = `● Co-op · ${code}`;
    coopPill.classList.remove("hidden");
    loveBtn.classList.remove("hidden");
    showToast(`🟢 Live Co-op connected! Code: ${code}`, 3.8);
    // Sync our identity & current world item state immediately!
    mp.sendEvent({
      type: "intro",
      name: playerName,
      gender: playerGender,
      biome: currentBiome,
      light: currentLight,
      rain: isRaining,
      relics: worldProps.relics.map((r, i) => (r.userData.collected ? i : -1)).filter((i) => i >= 0),
      coins: activities.coins.map((c, i) => (c.userData.collected ? i : -1)).filter((i) => i >= 0),
      chests: activities.chests.map((ch, i) => (ch.userData.opened ? i : -1)).filter((i) => i >= 0),
    });
  },
  onDisconnect() {
    remoteGenderSynced = "";
    coopPill.classList.add("hidden");
    showToast("Partner disconnected — switched back to AI companion.", 3.0);
  },
  onEvent(msg) {
    if (msg.type === "intro") {
      if (msg.name) partnerName = msg.name;
    if (msg.gender && msg.gender !== remoteGenderSynced) {
      remoteGenderSynced = msg.gender;
      const oldPos = partner.position.clone();
      scene.remove(partner);
      partner = buildChar(msg.gender, true);
      partner.position.copy(oldPos);
      scene.add(partner);
    }
      showToast(`♥ ${partnerName} joined the island!`, 3.0);
      if (msg.biome && msg.biome !== currentBiome) switchBiomeWorld(msg.biome, true);
      if (msg.light && msg.light !== currentLight) setLightPreset(msg.light, true);
      if (typeof msg.rain === "boolean" && msg.rain !== isRaining) toggleRain(true);
      if (Array.isArray(msg.relics)) {
        msg.relics.forEach((i) => {
          const t = worldProps.relics[i];
          if (t && !t.userData.collected) { t.userData.collected = true; t.visible = false; collectedCount++; }
        });
        relicCountEl.textContent = String(collectedCount);
      }
      if (Array.isArray(msg.coins)) {
        msg.coins.forEach((i) => {
          const cc = activities.coins[i];
          if (cc && !cc.userData.collected) { cc.userData.collected = true; cc.visible = false; coinsCollected += 10; }
        });
        coinCountEl.textContent = String(coinsCollected);
      }
      if (Array.isArray(msg.chests)) {
        msg.chests.forEach((i) => {
          const ch = activities.chests[i];
          if (ch && !ch.userData.opened) { ch.userData.opened = true; ch.userData.glow.visible = true; coinsCollected += 100; }
        });
        coinCountEl.textContent = String(coinsCollected);
      }
    } else if (msg.type === "heart") {
      sound.playHeartChime();
      spawnHeartBurst(partner.position.x, partner.position.y, partner.position.z);
      showToast(`♥ ${partnerName} sent you a heart!`, 2.2);
    } else if (msg.type === "chat" && msg.text) {
      sound.playHeartChime();
      showPartnerBubble(msg.text, 5.0);
    } else if (msg.type === "env") {
      if (msg.light && msg.light !== currentLight) setLightPreset(msg.light, true);
      if (typeof msg.rain === "boolean" && msg.rain !== isRaining) toggleRain(true);
    } else if (msg.type === "biome" && msg.biome) {
      switchBiomeWorld(msg.biome, true);
    } else if (msg.type === "pose" && msg.pose) {
      if (partner.userData && partner.userData.setPose) partner.userData.setPose(msg.pose);
    } else if (msg.type === "look" && msg.look) {
      partnerLook = { ...defaultLook(), ...msg.look };
      if (partner.userData && partner.userData.applyLook) partner.userData.applyLook(partnerLook);
    } else if (msg.type === "lantern") {
      launchWishLantern(true, msg.x, msg.y, msg.z);
    } else if (msg.type === "firework") {
      launchFireworkShow(true, msg.x, msg.y, msg.z);
    } else if (msg.type === "newyear") {
      launchNewYearCelebration(true);
    } else if (msg.type === "coin") {
      const cc = activities.coins[msg.idx];
      if (cc && !cc.userData.collected) {
        cc.userData.collected = true; cc.visible = false;
        coinsCollected += 10; coinCountEl.textContent = String(coinsCollected);
      }
    } else if (msg.type === "chest") {
      const ch = activities.chests[msg.idx];
      if (ch && !ch.userData.opened) {
        ch.userData.opened = true; ch.userData.glow.visible = true;
        coinsCollected += 100; coinCountEl.textContent = String(coinsCollected);
        showToast(`🧰 ${partnerName} opened a Treasure Chest! (+100)`, 3.2);
      }
    } else if (msg.type === "propose" && !proposalOpen) {
      triggerProposalScene(true);
    } else if (msg.type === "accept") {
      acceptProposal(true);
    } else if (msg.type === "relic") {
      const target = worldProps.relics[msg.idx];
      if (target && !target.userData.collected) {
        target.userData.collected = true;
        target.visible = false;
        collectedCount++;
        relicCountEl.textContent = String(collectedCount);
        sound.playRelicPickup();
        showToast(`◆ ${partnerName} found ${target.userData.name}! (${collectedCount}/${worldProps.relics.length})`, 3.0);
      }
    }
  },
});

hostRoomBtn.addEventListener("click", () => mp.hostRoom());
joinRoomBtn.addEventListener("click", () => mp.joinRoom(roomCodeInput.value));
copyCodeBtn.addEventListener("click", () => {
  if (navigator.clipboard && activeRoomCodeEl.textContent) {
    navigator.clipboard.writeText(activeRoomCodeEl.textContent).catch(() => {});
    copyCodeBtn.textContent = "Copied!";
    setTimeout(() => { copyCodeBtn.textContent = "Copy"; }, 1400);
  }
});
let fpsFrames = 0;
let fpsAcc = 0;

relicTotalEl.textContent = String(worldProps.relics.length);

function getNearestUncollectedRelic() {
  let best = null, bestD = Infinity;
  for (const r of worldProps.relics) {
    if (r.userData.collected) continue;
    const d = Math.hypot(r.userData.x - player.position.x, r.userData.z - player.position.z);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

function updateQuestUI() {
  if (!proposalTriggered) {
    const dx = partner.position.x - player.position.x;
    const dz = partner.position.z - player.position.z;
    const dist = Math.round(Math.hypot(dx, dz));
    const worldAngle = Math.atan2(-dx, -dz);
    const relDeg = ((worldAngle - camYaw) * 180) / Math.PI;
    questStageEl.textContent = `♥ Meet ${partnerName} at Temple Arch`;
    waypointArrow.style.opacity = "1";
    waypointArrow.style.color = "#ff85b3";
    waypointArrow.style.transform = `rotate(${-relDeg}deg)`;
    waypointText.textContent = `${dist}m · Temple Arch`;
    return;
  }

  waypointArrow.style.color = "#4fd1c5";
  if (collectedCount < 3) {
    questStageEl.textContent = `Stage 1 · Coastal Relics (${collectedCount}/3)`;
  } else if (collectedCount < 8) {
    questStageEl.textContent = `Stage 2 · Highland Relics (${collectedCount - 3}/5)`;
  } else if (collectedCount < worldProps.relics.length) {
    questStageEl.textContent = `Stage 3 · Restore Lighthouse (${collectedCount - 8}/${worldProps.relics.length - 8})`;
  } else {
    questStageEl.textContent = `♥ Forever Together · Island Restored!`;
  }

  const nearest = getNearestUncollectedRelic();
  if (!nearest) {
    waypointText.textContent = "All Relics Found!";
    waypointArrow.style.opacity = "0.25";
    return;
  }
  const dx = nearest.userData.x - player.position.x;
  const dz = nearest.userData.z - player.position.z;
  const dist = Math.round(Math.hypot(dx, dz));
  const worldAngle = Math.atan2(-dx, -dz);
  const relDeg = ((worldAngle - camYaw) * 180) / Math.PI;
  waypointArrow.style.opacity = "1";
  waypointArrow.style.transform = `rotate(${-relDeg}deg)`;
  waypointText.textContent = `${dist}m · ${nearest.userData.name}`;
}

function triggerProposalScene(fromRemote = false) {
  proposalTriggered = true;
  proposalOpen = true;
  templeIgnited = true;
  // Cleanly position partner facing player 2.6m away so bodies never clip/glitch!
  const dx = partner.position.x - player.position.x;
  const dz = partner.position.z - player.position.z;
  const dist = Math.hypot(dx, dz) || 1;
  if (dist < 2.3 || dist > 4.2) {
    partner.position.x = player.position.x + (dx / dist) * 2.65;
    partner.position.z = player.position.z + (dz / dist) * 2.65;
    partner.position.y = Math.max(WATER_LEVEL + 0.5, getWalkHeight(partner.position.x, partner.position.z));
  }
  partner.rotation.y = Math.atan2(player.position.x - partner.position.x, player.position.z - partner.position.z);
  if (partner.userData.proposalRing) partner.userData.proposalRing.visible = true;
  spawnHeartBurst(partner.position.x, partner.position.y, partner.position.z);
  sound.playRomanticMelody();
  proposalTitle.textContent = `${playerName}, Will You Be Mine?`;
  const roleWord = playerGender === "male" ? "girlfriend" : "boyfriend";
  proposalMsg.textContent = `${partnerName} kneels with a glowing golden ring beside the Temple Arch: "${playerName}, from across this whole ocean and mountain sky, my heart always found its way to you. Walk this world with me forever as my ${roleWord}?"`;
  proposalOverlay.classList.remove("hidden");
  if (!fromRemote && mp.connected) mp.sendEvent({ type: "propose" });
}

function acceptProposal(fromRemote = false) {
  proposalOpen = false;
  partnerFollowing = true;
  partner.userData.proposalRing.visible = false;
  proposalOverlay.classList.add("hidden");
  loveBtn.classList.remove("hidden");
  spawnHeartBurst(player.position.x, player.position.y, player.position.z);
  sound.playRomanticMelody();
  showToast(`♥ ${playerName} & ${partnerName} are exploring together!`, 4.0);
  if (!fromRemote && mp.connected) mp.sendEvent({ type: "accept" });
}

function sendLoveEmote() {
  sound.playHeartChime();
  const midX = (player.position.x + partner.position.x) * 0.5;
  const midY = (player.position.y + partner.position.y) * 0.5;
  const midZ = (player.position.z + partner.position.z) * 0.5;
  spawnHeartBurst(midX, midY, midZ);
  if (mp.connected) {
    mp.sendEvent({ type: "heart" });
    showToast(`♥ Sent a live heart to ${partnerName}!`, 2.0);
  } else if (partnerFollowing) {
    const sideX = Math.cos(camYaw) * 1.9;
    const sideZ = -Math.sin(camYaw) * 1.9;
    partner.position.x = THREE.MathUtils.lerp(partner.position.x, player.position.x + sideX, 0.5);
    partner.position.z = THREE.MathUtils.lerp(partner.position.z, player.position.z + sideZ, 0.5);
    showToast(`♥ Walking beside ${partnerName}!`, 2.0);
  } else {
    showToast(`♥ Sent a heart to ${partnerName} at Temple Arch!`, 2.2);
  }
}

function showToast(msg, duration = 2.8) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  toastTimer = duration;
}

function setLightPreset(name, fromRemote = false) {
  currentLight = name;
  refreshAtmosphere();
  document.querySelectorAll(".light-btn").forEach((b) => b.classList.toggle("active", b.dataset.light === name));
  if (!fromRemote && mp.connected) mp.sendEvent({ type: "env", light: name, rain: isRaining });
}

function toggleRain(fromRemote = false) {
  isRaining = !isRaining;
  rainBtn.textContent = isRaining ? "🌧 Rain" : "☀ Clear";
  rainBtn.classList.toggle("active", isRaining);
  refreshAtmosphere();
  showToast(isRaining ? "🌧 Tropical rainstorm rolled in" : "☀ Skies clearing up");
  if (!fromRemote && mp.connected) mp.sendEvent({ type: "env", light: currentLight, rain: isRaining });
}

function toggleSprint() {
  sprintToggle = !sprintToggle;
  touchSprintBtn.classList.toggle("active", sprintToggle);
  touchSprintBtn.textContent = sprintToggle ? "RUN ✓" : "RUN";
  showToast(sprintToggle ? "Sprint Mode ON" : "Walking Mode", 1.2);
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
rainBtn.addEventListener("click", () => toggleRain(false));
cycleBtn.addEventListener("click", () => {
  autoCycle = !autoCycle;
  cycleBtn.classList.toggle("active", autoCycle);
  cycleBtn.textContent = autoCycle ? "⏱ Cycle ON" : "⏱ Cycle";
  showToast(autoCycle ? "🌅 Smooth Day/Night Cycle enabled!" : "Day/Night Cycle paused", 2.2);
});
qualityBtn.addEventListener("click", cycleQuality);
camBtn.addEventListener("click", () => {
  if (cameraMode === "tpp") cameraMode = "close";
  else if (cameraMode === "close") cameraMode = "fpp";
  else cameraMode = "tpp";
  firstPerson = cameraMode === "fpp";
  player.visible = !firstPerson;
  camBtn.textContent = cameraMode === "fpp" ? "📷 FPP" : cameraMode === "close" ? "📷 Close" : "📷 TPP";
  showToast(
    cameraMode === "fpp"
      ? "📷 First-Person View (FPP) — Close-Up!"
      : cameraMode === "close"
        ? "📷 Close-Up Cinematic View"
        : "📷 3rd-Person Exploration View (TPP)",
    1.8
  );
});
audioBtn.addEventListener("click", () => {
  sound.init();
  audioBtn.textContent = sound.toggle() ? "🔊" : "🔇";
});
minimapBox.addEventListener("click", toggleMap);
closeMapBtn.addEventListener("click", toggleMap);

// Gender selector + dynamic partner label on Title Screen
const setGender = (g) => {
  playerGender = g;
  genderMaleBtn.classList.toggle("active", g === "male");
  genderFemaleBtn.classList.toggle("active", g === "female");
  partnerLabel.textContent = g === "male" ? "Girlfriend's Name" : "Boyfriend's Name";
  playerNameInput.placeholder = g === "male" ? "e.g. Aarav" : "e.g. Ananya";
  partnerNameInput.placeholder = g === "male" ? "e.g. Ananya" : "e.g. Aarav";
};
genderMaleBtn.addEventListener("click", () => setGender("male"));
genderFemaleBtn.addEventListener("click", () => setGender("female"));

// --- Fullscreen & Landscape Orientation Lock ---
let rotateDismissed = false;
function isMobilePortrait() {
  return window.innerHeight > window.innerWidth && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 820);
}
function checkOrientationOverlay() {
  const show = isMobilePortrait() && !rotateDismissed && loader.classList.contains("hidden");
  rotateOverlay.classList.toggle("hidden", !show);
}
async function enterFullscreenLandscape() {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen();
    } else if (!document.webkitFullscreenElement && el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
  } catch { /* ignore unsupported */ }
  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock("landscape");
    }
  } catch { /* ignore unsupported (e.g. iOS Safari) */ }
  setTimeout(checkOrientationOverlay, 250);
}

fullscreenBtn.addEventListener("click", enterFullscreenLandscape);
lockLandscapeBtn.addEventListener("click", async () => {
  await enterFullscreenLandscape();
  rotateOverlay.classList.add("hidden");
});
dismissRotateBtn.addEventListener("click", () => {
  rotateDismissed = true;
  rotateOverlay.classList.add("hidden");
});
window.addEventListener("orientationchange", () => setTimeout(checkOrientationOverlay, 180));

loveBtn.addEventListener("click", sendLoveEmote);
rideBtn.addEventListener("click", toggleRideVehicle);
lanternBtn.addEventListener("click", () => launchWishLantern(false));
fireworkBtn.addEventListener("click", () => launchFireworkShow(false));
newyearBtn.addEventListener("click", () => launchNewYearCelebration(false));
nyProposeBtn.addEventListener("click", triggerNewYearProposal);
menuToggleBtn.addEventListener("click", () => {
  const show = toolsDrawer.classList.contains("hidden");
  toolsDrawer.classList.toggle("hidden", !show);
  if (show) { poseDrawer.classList.add("hidden"); styleDrawer.classList.add("hidden"); worldDrawer.classList.add("hidden"); chatDrawer.classList.add("hidden"); chatOpen = false; }
});
tpPartnerBtn.addEventListener("click", teleportToPartner);
photoBtn.addEventListener("click", snapCouplePostcard);
poseToggleBtn.addEventListener("click", () => {
  const show = poseDrawer.classList.contains("hidden");
  poseDrawer.classList.toggle("hidden", !show);
  if (show) { worldDrawer.classList.add("hidden"); styleDrawer.classList.add("hidden"); chatDrawer.classList.add("hidden"); chatOpen = false; }
});
worldToggleBtn.addEventListener("click", () => {
  const show = worldDrawer.classList.contains("hidden");
  worldDrawer.classList.toggle("hidden", !show);
  if (show) { poseDrawer.classList.add("hidden"); styleDrawer.classList.add("hidden"); chatDrawer.classList.add("hidden"); chatOpen = false; }
});

// --- Character Switch, Dress & Look Customizer Wiring ---
const SWATCH_PALETTES = {
  top: ["#ffffff", "#e05678", "#3b6fd8", "#588157", "#e08e45", "#2d3138", "#9b5de5", "#e63946"],
  bottom: ["#ffffff", "#273047", "#3d3530", "#5c4d3e", "#1d1f24", "#4a6fa5", "#7f5539"],
  hair: ["#ffffff", "#16161a", "#3d261c", "#6c482a", "#b07d4a", "#c95b48", "#3b6fd8"],
  shoes: ["#ffffff", "#1f2329", "#7b4b2a", "#c8b6a6", "#e05678", "#3b6fd8"],
  skin: ["#ffffff", "#fce4d6", "#f2ccb0", "#dfae86", "#bd835b", "#8a5638"],
};
const activeLookObj = () => (styleTarget === "partner" ? partnerLook : playerLook);
const activeCharObj = () => (styleTarget === "partner" ? partner : player);

function refreshStyleUI() {
  const lk = activeLookObj();
  const isPart = styleTarget === "partner";
  const g = isPart ? (partnerGenderOverride || (playerGender === "male" ? "female" : "male")) : playerGender;
  styleBoyBtn.classList.toggle("active", g === "male");
  styleGirlBtn.classList.toggle("active", g === "female");
  document.querySelectorAll(".style-tab").forEach((b) => b.classList.toggle("active", b.dataset.target === styleTarget));
  document.querySelectorAll(".outfit-card").forEach((c) => c.classList.toggle("active", c.dataset.outfitId === lk.outfitId));
  document.querySelectorAll(".hat-chip").forEach((b) => b.classList.toggle("active", b.dataset.hat === (lk.hat || "none")));
  document.querySelectorAll(".mask-chip").forEach((b) => b.classList.toggle("active", b.dataset.mask === (lk.mask || "none")));
  document.querySelectorAll(".dress-chip").forEach((b) => b.classList.toggle("active", b.dataset.dress === (lk.dressStyle || "default")));
  Object.keys(SWATCH_PALETTES).forEach((key) => {
    const wrap = document.getElementById(`sw-${key}`);
    if (!wrap) return;
    wrap.querySelectorAll(".swatch").forEach((el) => {
      const cur = key === "top" && g === "female" ? (lk.dressTint || lk.top) : lk[key];
      el.classList.toggle("active", (cur || "#ffffff").toLowerCase() === el.dataset.color.toLowerCase());
    });
  });
}

function applyAndSaveCurrentLook() {
  const ch = activeCharObj();
  const lk = activeLookObj();
  if (ch && ch.userData && ch.userData.applyLook) ch.userData.applyLook(lk);
  saveLooks();
  refreshStyleUI();
  if (styleTarget === "player" && mp.connected) {
    mp.sendEvent({ type: "look", look: playerLook });
  }
}

Object.keys(SWATCH_PALETTES).forEach((key) => {
  const wrap = document.getElementById(`sw-${key}`);
  if (!wrap) return;
  SWATCH_PALETTES[key].forEach((hex) => {
    const s = document.createElement("button");
    s.type = "button";
    s.className = "swatch";
    s.style.background = hex;
    s.dataset.color = hex;
    s.addEventListener("click", () => {
      const lk = activeLookObj();
      lk[key] = hex;
      if (key === "top") lk.dressTint = hex;
      applyAndSaveCurrentLook();
    });
    wrap.appendChild(s);
  });
});

styleToggleBtn.addEventListener("click", () => {
  const show = styleDrawer.classList.contains("hidden");
  styleDrawer.classList.toggle("hidden", !show);
  if (show) {
    poseDrawer.classList.add("hidden");
    worldDrawer.classList.add("hidden");
    toolsDrawer.classList.add("hidden");
    chatDrawer.classList.add("hidden");
    chatOpen = false;
    refreshStyleUI();
  }
});
closeStyleBtn.addEventListener("click", () => styleDrawer.classList.add("hidden"));
document.querySelectorAll(".style-tab").forEach((btn) => {
  btn.addEventListener("click", () => { styleTarget = btn.dataset.target; refreshStyleUI(); });
});
styleBoyBtn.addEventListener("click", () => {
  if (styleTarget === "partner") partnerGenderOverride = "male";
  else playerGender = "male";
  saveLooks(); rebuildCoupleCharacters(); refreshStyleUI();
  showToast(`Switched ${styleTarget === "partner" ? partnerName : playerName} to Boy model`, 1.8);
});
styleGirlBtn.addEventListener("click", () => {
  if (styleTarget === "partner") partnerGenderOverride = "female";
  else playerGender = "female";
  saveLooks(); rebuildCoupleCharacters(); refreshStyleUI();
  showToast(`Switched ${styleTarget === "partner" ? partnerName : playerName} to Girl model`, 1.8);
});
// --- 3-Tab Visual Outfit Card Wardrobe (8 SVG Preview Cards + Colors + Hats & Masks!) ---
const outfitGrid = document.getElementById("outfit-grid");
function outfitPreviewSVG(o) {
  if (o.icon === "gown" || o.icon === "party") {
    return `<svg viewBox="0 0 48 56"><path d="M18 10 L30 10 L33 22 L15 22 Z" fill="${o.top}" stroke="${o.accent}" stroke-width="1.2"/><path d="M15 22 L33 22 L40 50 L8 50 Z" fill="${o.dressTint}" stroke="${o.accent}" stroke-width="1.2"/><rect x="15" y="21" width="18" height="3.2" rx="1.5" fill="${o.accent}"/><line x1="10" y1="47" x2="38" y2="47" stroke="${o.accent}" stroke-width="1.5"/></svg>`;
  }
  if (o.icon === "skirt" || o.icon === "dress") {
    return `<svg viewBox="0 0 48 56"><path d="M17 10 L31 10 L36 18 L31 20 L31 27 L17 27 L17 20 L12 18 Z" fill="${o.top}"/><path d="M17 27 L31 27 L37 45 L11 45 Z" fill="${o.bottom}" stroke="${o.accent}" stroke-width="1"/><rect x="17" y="26" width="14" height="3" rx="1" fill="${o.accent}"/></svg>`;
  }
  if (o.icon === "cape") {
    return `<svg viewBox="0 0 48 56"><path d="M12 12 L36 12 L41 48 L7 48 Z" fill="#7a1f32" opacity="0.88"/><path d="M17 11 L31 11 L34 28 L14 28 Z" fill="${o.top}"/><rect x="16" y="28" width="7" height="20" rx="2" fill="${o.bottom}"/><rect x="25" y="28" width="7" height="20" rx="2" fill="${o.bottom}"/><circle cx="24" cy="14" r="2.2" fill="${o.accent}"/></svg>`;
  }
  return `<svg viewBox="0 0 48 56"><path d="M15 10 L33 10 L40 20 L34 24 L31 18 L31 30 L17 30 L17 18 L14 24 L8 20 Z" fill="${o.top}" stroke="${o.accent}" stroke-width="1"/><rect x="16" y="30" width="7" height="19" rx="2" fill="${o.bottom}"/><rect x="25" y="30" width="7" height="19" rx="2" fill="${o.bottom}"/><rect x="15" y="49" width="8" height="4" rx="1.5" fill="${o.shoes}"/><rect x="25" y="49" width="8" height="4" rx="1.5" fill="${o.shoes}"/></svg>`;
}
if (outfitGrid) {
  OUTFIT_CARDS.forEach((o) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "outfit-card";
    card.dataset.outfitId = o.id;
    card.innerHTML = `${outfitPreviewSVG(o)}<span class="outfit-card-name">${o.name}</span>`;
    card.addEventListener("click", () => {
      const lk = activeLookObj();
      lk.top = o.top;
      lk.bottom = o.bottom;
      lk.hair = o.hair;
      lk.shoes = o.shoes;
      lk.skin = o.skin;
      lk.dressTint = o.dressTint;
      lk.dressStyle = o.dressStyle;
      lk.outfitId = o.id;
      applyAndSaveCurrentLook();
      showToast(`Equipped: ${o.name}!`, 1.6);
    });
    outfitGrid.appendChild(card);
  });
}
document.querySelectorAll(".wsec-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const sec = tab.dataset.sec;
    document.querySelectorAll(".wsec-tab").forEach((t) => t.classList.toggle("active", t === tab));
    ["outfits", "colors", "hats"].forEach((k) => {
      const p = document.getElementById(`wsec-${k}`);
      if (p) p.classList.toggle("hidden", k !== sec);
    });
  });
});
document.querySelectorAll(".outfit-card").forEach((c) => {
  const lk = activeLookObj();
  c.classList.toggle("active", lk.outfitId === c.dataset.outfitId);
});
document.querySelectorAll(".hat-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeLookObj().hat = btn.dataset.hat;
    applyAndSaveCurrentLook();
  });
});
document.querySelectorAll(".mask-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeLookObj().mask = btn.dataset.mask;
    applyAndSaveCurrentLook();
  });
});
document.querySelectorAll(".dress-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeLookObj().dressStyle = btn.dataset.dress;
    applyAndSaveCurrentLook();
    showToast(`Outfit style: ${btn.textContent}`, 1.5);
  });
});
document.querySelectorAll(".pose-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    setPlayerPose(btn.dataset.pose, false);
    if (btn.dataset.pose === "normal") poseDrawer.classList.add("hidden");
  });
});
document.querySelectorAll(".world-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    switchBiomeWorld(btn.dataset.biome, false);
    worldDrawer.classList.add("hidden");
  });
});
chatToggleBtn.addEventListener("click", () => {
  chatOpen = !chatOpen;
  chatDrawer.classList.toggle("hidden", !chatOpen);
  if (chatOpen) {
    poseDrawer.classList.add("hidden");
    worldDrawer.classList.add("hidden");
    setTimeout(() => chatInput.focus(), 60);
  }
});
chatSendBtn.addEventListener("click", () => sendChatMessage(chatInput.value));
chatInput.addEventListener("keydown", (e) => {
  e.stopPropagation();
  if (e.key === "Enter") { sendChatMessage(chatInput.value); }
  if (e.key === "Escape") { chatOpen = false; chatDrawer.classList.add("hidden"); }
});
document.querySelectorAll(".chat-chip").forEach((chip) => {
  chip.addEventListener("click", () => sendChatMessage(chip.dataset.msg));
});
proposalYesBtn.addEventListener("click", acceptProposal);
proposalHugBtn.addEventListener("click", acceptProposal);

playBtn.addEventListener("click", () => {
  sound.init();
  // Automatically request fullscreen + landscape on mobile phones!
  if (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 900) {
    enterFullscreenLandscape();
  }
  const defPlayer = playerGender === "male" ? "Aarav" : "Ananya";
  const defPartner = playerGender === "male" ? "Ananya" : "Aarav";
  playerName = (playerNameInput.value || "").trim() || defPlayer;
  partnerName = (partnerNameInput.value || "").trim() || defPartner;
  rebuildCoupleCharacters();
  gameStarted = true;
  startTimeMs = performance.now();
  titleOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  partnerTag.classList.remove("hidden");
  showToast(`♥ Follow the pink arrow to meet ${partnerName} at Temple Arch!`, 4.2);
});

keepExploringBtn.addEventListener("click", () => victoryOverlay.classList.add("hidden"));
replayBtn.addEventListener("click", () => {
  collectedCount = 0; coinsCollected = 0; swiftBootsUnlocked = false; templeIgnited = false;
  ridingMode = null; nearVehicle = null; nearBedRef = null; speedBoostTimer = 0;
  proposalTriggered = false; proposalOpen = false; partnerFollowing = false; sprintExhausted = false;
  relicCountEl.textContent = "0"; coinCountEl.textContent = "0";
  worldProps.relics.forEach((r) => { r.userData.collected = false; r.visible = true; });
  if (activities.resetCollectibles) activities.resetCollectibles();
  setPlayerPose("normal", false);
  player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getWalkHeight(spawnX, spawnZ)), spawnZ);
  vy = 0; oxygen = 100; stamina = 100; sprintToggle = false;
  touchSprintBtn.classList.remove("active"); touchSprintBtn.textContent = "RUN";
  rideBtn.classList.add("hidden");
  startTimeMs = performance.now();
  victoryOverlay.classList.add("hidden");
  showToast("New expedition started!");
});
window.addEventListener("blur", () => {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
  camPointerId = null; joyActiveId = null; joyVec = { x: 0, y: 0 }; touchJump = false;
  if (joyKnob) joyKnob.style.transform = "translate(0px, 0px)";
});

// --- Input Controls (Keyboard + Drag + Reliable Touch Toggle Buttons) ---
const keys = {};
window.addEventListener("keydown", (e) => {
  if (document.activeElement === chatInput || document.activeElement === playerNameInput || document.activeElement === partnerNameInput || document.activeElement === roomCodeInput) return;
  keys[e.code] = true;
  if (!gameStarted) return;
  if (e.code === "KeyT") setLightPreset(PRESET_ORDER[(PRESET_ORDER.indexOf(currentLight) + 1) % PRESET_ORDER.length]);
  if (e.code === "KeyR") toggleRain();
  if (e.code === "KeyV") camBtn.click();
  if (e.code === "KeyM") toggleMap();
  if (e.code === "KeyP") triggerRadarPulse();
  if (e.code === "KeyH") sendLoveEmote();
  if (e.code === "KeyF") snapCouplePostcard();
  if (e.code === "KeyE") toggleRideVehicle();
  if (e.code === "KeyL") launchWishLantern(false);
  if (e.code === "KeyG") launchFireworkShow(false);
  if (e.code === "KeyY") launchNewYearCelebration(false);
  if (e.code === "Enter") { e.preventDefault(); chatToggleBtn.click(); }
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

// Strict per-pointer camera drag (fixes multi-touch screen whipping when using joystick!)
let camPointerId = null, lastX = 0, lastY = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (e.target !== canvas || camPointerId !== null) return;
  camPointerId = e.pointerId;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId !== camPointerId || !gameStarted || mapOpen) return;
  const dx = THREE.MathUtils.clamp(e.clientX - lastX, -55, 55);
  const dy = THREE.MathUtils.clamp(e.clientY - lastY, -55, 55);
  lastX = e.clientX;
  lastY = e.clientY;
  camYaw -= dx * 0.0046;
  camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0038, -0.35, 1.05);
});
const endCamDrag = (e) => { if (e.pointerId === camPointerId) camPointerId = null; };
window.addEventListener("pointerup", endCamDrag);
window.addEventListener("pointercancel", endCamDrag);

const joyZone = document.getElementById("joystick-zone");
const joyKnob = document.getElementById("joystick-knob");
let joyVec = { x: 0, y: 0 }, joyActiveId = null, touchJump = false;

joyZone.addEventListener("pointerdown", (e) => e.stopPropagation());
joyZone.addEventListener("pointermove", (e) => e.stopPropagation());
joyZone.addEventListener("touchstart", (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (joyActiveId !== null) return;
  const t = e.changedTouches[0];
  joyActiveId = t.identifier;
  updateJoystick(t);
}, { passive: false });
joyZone.addEventListener("touchmove", (e) => {
  e.preventDefault();
  e.stopPropagation();
  for (const t of e.changedTouches) if (t.identifier === joyActiveId) updateJoystick(t);
}, { passive: false });
const resetJoyIfMatch = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyActiveId) {
      joyActiveId = null;
      joyVec = { x: 0, y: 0 };
      joyKnob.style.transform = `translate(0px, 0px)`;
    }
  }
};
joyZone.addEventListener("touchend", resetJoyIfMatch);
joyZone.addEventListener("touchcancel", resetJoyIfMatch);

function updateJoystick(t) {
  const rect = joyZone.getBoundingClientRect();
  let dx = t.clientX - (rect.left + rect.width / 2);
  let dy = t.clientY - (rect.top + rect.height / 2);
  const maxR = Math.max(36, rect.width * 0.36);
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const nx = dx / maxR, ny = dy / maxR;
  const mag = Math.hypot(nx, ny);
  // Deadzone + smooth progressive curve so thumb jitter never shakes the screen!
  if (mag < 0.12) {
    joyVec.x = 0; joyVec.y = 0;
  } else {
    const smooth = (mag - 0.12) / 0.88;
    joyVec.x = (nx / mag) * smooth;
    joyVec.y = (ny / mag) * smooth;
  }
}

// Reliable RUN toggle (works on BOTH single tap on mobile AND click on desktop!)
let lastSprintTap = 0;
const handleSprintTap = (e) => {
  e.preventDefault();
  e.stopPropagation();
  const now = performance.now();
  if (now - lastSprintTap < 160) return;
  lastSprintTap = now;
  toggleSprint();
};
touchSprintBtn.addEventListener("touchstart", handleSprintTap, { passive: false });
touchSprintBtn.addEventListener("click", handleSprintTap);

touchPulseBtn.addEventListener("touchstart", (e) => { e.preventDefault(); triggerRadarPulse(); }, { passive: false });
touchPulseBtn.addEventListener("click", triggerRadarPulse);

touchHeartBtn.addEventListener("touchstart", (e) => { e.preventDefault(); sendLoveEmote(); }, { passive: false });
touchHeartBtn.addEventListener("click", sendLoveEmote);

touchJumpBtn.addEventListener("touchstart", (e) => { e.preventDefault(); touchJump = true; }, { passive: false });
touchJumpBtn.addEventListener("touchend", () => { touchJump = false; });
touchJumpBtn.addEventListener("touchcancel", () => { touchJump = false; });

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  checkOrientationOverlay();
});

setProgress(100, "Ready!");
setTimeout(() => {
  loader.style.opacity = "0";
  setTimeout(() => {
    loader.classList.add("hidden");
    titleOverlay.classList.remove("hidden");
    checkOrientationOverlay();
  }, 500);
}, 220);

const sunScreenVec = new THREE.Vector3();
const camFwdVec = new THREE.Vector3();
function updateLensFlare() {
  if (currentLight === "night" || isRaining) { lensFlare.classList.add("hidden"); return; }
  const sunDir = env.sunLight.position.clone().normalize();
  camera.getWorldDirection(camFwdVec);
  const dot = camFwdVec.dot(sunDir);
  if (dot < 0.35) { lensFlare.classList.add("hidden"); return; }
  sunScreenVec.copy(env.sunLight.position).project(camera);
  if (sunScreenVec.z > 1) { lensFlare.classList.add("hidden"); return; }
  const sx = (sunScreenVec.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-sunScreenVec.y * 0.5 + 0.5) * window.innerHeight;
  const cx = window.innerWidth * 0.5, cy = window.innerHeight * 0.5;
  lensFlare.classList.remove("hidden");
  lensFlare.style.opacity = (Math.min(1, (dot - 0.35) * 1.65) * 0.72).toFixed(2);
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

  fpsFrames++; fpsAcc += dt;
  if (fpsAcc >= 0.5) {
    fpsPill.textContent = `${Math.round(fpsFrames / fpsAcc)} FPS`;
    fpsFrames = 0; fpsAcc = 0;
  }

  water.material.uniforms.uTime.value = elapsed;
  river.material.uniforms.uTime.value = elapsed;
  if (terrain.uniforms && terrain.uniforms.uTime) terrain.uniforms.uTime.value = elapsed;
  if (env.updateSky) env.updateSky(elapsed);
  if (autoCycle) {
    cycleAngle += dt * 0.085;
    const elev = Math.sin(cycleAngle);
    env.sunLight.position.set(Math.cos(cycleAngle) * 260, Math.max(24, elev * 190 + 40), 120);
    env.skyMat.uniforms.uSunDir.value.copy(env.sunLight.position).normalize();
    water.material.uniforms.uSunDir.value.copy(env.sunLight.position).normalize();
    env.starMat.opacity = Math.max(0, Math.min(1, (-elev + 0.15) * 1.4));
    env.moonMesh.material.opacity = env.starMat.opacity * 0.9;
  }
  if (gradePass) gradePass.uniforms.uTime.value = elapsed;
  worldProps.update(elapsed, dt, currentLight, player.position, isRaining, templeIgnited);
  biomeWorlds.update(elapsed, dt, player.position);
  activities.update(elapsed, dt, ridingMode);
  // Occasional ambient celebratory sky crackers at night for 2027 New Year vibe!
  if (gameStarted && currentLight === "night" && Math.random() < dt * 0.22) {
    const a = Math.random() * Math.PI * 2;
    const d = 28 + Math.random() * 55;
    activities.spawnFirework(player.position.x + Math.cos(a) * d, player.position.y + 8 + Math.random() * 14, player.position.z + Math.sin(a) * d);
  }
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) coinCombo = 0;
  }

  for (const c of env.cloudGroup.children) {
    c.position.x += c.userData.speed * (isRaining ? 2.1 : 1.0) * dt;
    if (c.position.x > 460) c.position.x = -460;
  }

  // Update radar pulse ring
  if (radarLife > 0) {
    radarLife = Math.max(0, radarLife - dt * 0.8);
    const sc = 1 + (1 - radarLife) * 32;
    radarRing.scale.set(sc, sc, 1);
    radarRingMat.opacity = radarLife * 0.85;
  }

  // Fade footprints
  for (const f of footPool) {
    if (f.life > 0) {
      f.life = Math.max(0, f.life - dt * 0.09);
      f.mesh.material.opacity = f.life * 0.55;
      if (f.life === 0) f.mesh.visible = false;
    }
  }

  // Swirling romantic rose petals around Temple Arch
  const pp = petalGeo.attributes.position.array;
  for (let i = 0; i < petalCount; i++) {
    const s = petalSeeds[i];
    const a = s.a + elapsed * s.sp;
    pp[i * 3] = TEMPLE_POS.x + Math.cos(a) * s.r;
    pp[i * 3 + 1] = 16.5 + ((s.h - elapsed * 0.8) % 8 + 8) % 8;
    pp[i * 3 + 2] = TEMPLE_POS.z + Math.sin(a) * s.r;
  }
  petalGeo.attributes.position.needsUpdate = true;

  // Floating celebration heart burst
  if (heartBurstLife > 0) {
    heartBurstLife = Math.max(0, heartBurstLife - dt * 0.45);
    const hp = heartBurstGeo.attributes.position.array;
    for (let i = 0; i < heartBurstCount; i++) {
      hp[i * 3] += heartBurstVel[i].x * dt;
      hp[i * 3 + 1] += heartBurstVel[i].y * dt;
      hp[i * 3 + 2] += heartBurstVel[i].z * dt;
    }
    heartBurstGeo.attributes.position.needsUpdate = true;
    heartBurstMat.opacity = heartBurstLife;
  }

  // Splash particles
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
  if (bubbleTimer > 0) {
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) partnerBubble.classList.add("hidden");
  }

  if (!gameStarted) {
    const a = elapsed * 0.12;
    camera.position.set(Math.cos(a) * 265, 92 + Math.sin(elapsed * 0.3) * 8, Math.sin(a) * 265);
    camera.lookAt(18, 12, -20);
    updateLensFlare();
    if (composer && qualityMode === "High") composer.render();
    else renderer.render(scene, camera);
    return;
  }

  // Movement Input
  let moveF = 0, moveR = 0;
  if (!mapOpen && !proposalOpen) {
    if (keys["KeyW"] || keys["ArrowUp"]) moveF += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) moveF -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) moveR += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) moveR -= 1;
    moveF -= joyVec.y;
    moveR += joyVec.x;
  }

  const moving = !ridingMode && Math.hypot(moveF, moveR) > 0.08;
  const wantsSprint = keys["ShiftLeft"] || keys["ShiftRight"] || sprintToggle;
  if (stamina <= 0.1) sprintExhausted = true;
  else if (stamina >= 20) sprintExhausted = false;
  const sprinting = wantsSprint && moving && !sprintExhausted;

  // Stamina logic (tied to RUN button!)
  if (sprinting) {
    stamina = Math.max(0, stamina - 14 * dt);
  } else {
    stamina = Math.min(100, stamina + (moving ? 14 : 28) * dt);
  }
  staminaFill.style.width = `${stamina}%`;

  const terrainYBefore = getTerrainHeight(player.position.x, player.position.z);
  const inWaterNow = (WATER_LEVEL - terrainYBefore) > 0.45;
  if (speedBoostTimer > 0) speedBoostTimer -= dt;
  const boost = (swiftBootsUnlocked ? 1.18 : 1.0) * (speedBoostTimer > 0 ? 1.48 : 1.0);
  const speed = (inWaterNow ? (sprinting ? 14 : 9.2) : (sprinting ? 26 : 14.5)) * boost;

  const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
  const moveDir = new THREE.Vector3();
  if (moving) {
    moveDir.addScaledVector(fwd, moveF).addScaledVector(right, moveR).normalize();
    player.position.addScaledVector(moveDir, speed * dt);
    const targetRot = Math.atan2(moveDir.x, moveDir.z);
    let diff = targetRot - player.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.rotation.y += diff * Math.min(1, dt * 11);
  }

  // Expanded 1.6km × 1.6km island boundaries & 2-pass solid tree/rock/landmark collisions
  player.position.x = THREE.MathUtils.clamp(player.position.x, -680, 680);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -680, 680);
  const resolveSolidCollisions = (pos, bodyRadius) => {
    for (let pass = 0; pass < 2; pass++) {
      for (const col of worldProps.colliders) {
        const dx = pos.x - col.x;
        const dz = pos.z - col.z;
        const dSq = dx * dx + dz * dz;
        const minD = col.r + bodyRadius;
        if (dSq < minD * minD && dSq > 0.000001) {
          const d = Math.sqrt(dSq);
          pos.x = col.x + (dx / d) * minD;
          pos.z = col.z + (dz / d) * minD;
        }
      }
    }
  };
  if (ridingMode !== "balloon") {
    resolveSolidCollisions(player.position, 0.65);
  }

  // Check proximity to rideable Hot-Air Balloon, Boat, Couple Swing & Cottage Beds!
  if (!ridingMode) {
    const db = Math.hypot(player.position.x - activities.balloon.position.x, player.position.z - activities.balloon.position.z);
    const ds = Math.hypot(player.position.x - activities.rideBoat.position.x, player.position.z - activities.rideBoat.position.z);
    const dsw = Math.hypot(player.position.x - activities.swingPos.x, player.position.z - activities.swingPos.z);
    let closeBed = null, minBedD = 2.65;
    for (const b of worldProps.beds) {
      const bd = Math.hypot(player.position.x - b.x, player.position.z - b.z);
      const dxC = player.position.x - b.cx, dzC = player.position.z - b.cz;
      const cosI = Math.cos(-b.rotY), sinI = Math.sin(-b.rotY);
      const lxC = dxC * cosI + dzC * sinI, lzC = -dxC * sinI + dzC * cosI;
      const insideHouse = Math.abs(lxC) < b.hw && Math.abs(lzC) < b.hd;
      if (insideHouse && bd < minBedD) { minBedD = bd; closeBed = b; }
    }
    if (closeBed) {
      nearVehicle = "bed"; nearBedRef = closeBed;
      rideBtn.textContent = "E · Rest 🛏"; rideBtn.classList.remove("hidden");
    } else if (dsw < 4.5) {
      nearVehicle = "swing";
      rideBtn.textContent = "E · Swing 🎢"; rideBtn.classList.remove("hidden");
    } else if (db < 6.5 && Math.abs(player.position.y - activities.balloon.position.y) < 5.0) {
      nearVehicle = "balloon";
      rideBtn.textContent = "E · Balloon 🎈"; rideBtn.classList.remove("hidden");
    } else if (ds < 7.5) {
      nearVehicle = "boat";
      rideBtn.textContent = "E · Sail ⛵"; rideBtn.classList.remove("hidden");
    } else {
      nearVehicle = null; nearBedRef = null;
      rideBtn.classList.add("hidden");
    }
  }

  // Vehicle movement override (Hot-Air Balloon Sky Ride OR Lagoon Sailboat!)
  if (ridingMode === "balloon") {
    const spd = 24;
    if (moving) {
      activities.balloon.position.x = THREE.MathUtils.clamp(activities.balloon.position.x + moveDir.x * spd * dt, -680, 680);
      activities.balloon.position.z = THREE.MathUtils.clamp(activities.balloon.position.z + moveDir.z * spd * dt, -680, 680);
    }
    const lift = (!mapOpen && !proposalOpen && (keys["Space"] || touchJump)) ? 14 : (keys["ControlLeft"] ? -10 : 0);
    const minB = getWalkHeight(activities.balloon.position.x, activities.balloon.position.z) + 0.25;
    activities.balloon.position.y = THREE.MathUtils.clamp(activities.balloon.position.y + lift * dt, minB, 140);
    player.position.set(activities.balloon.position.x - 0.55, activities.balloon.position.y + 0.7, activities.balloon.position.z);
    if (!mp.connected) partner.position.set(activities.balloon.position.x + 0.55, activities.balloon.position.y + 0.7, activities.balloon.position.z);
    vy = 0; grounded = true;
  } else if (ridingMode === "boat") {
    const spd = sprinting ? 32 : 22;
    if (moving) {
      const nx = THREE.MathUtils.clamp(activities.rideBoat.position.x + moveDir.x * spd * dt, -680, 680);
      const nz = THREE.MathUtils.clamp(activities.rideBoat.position.z + moveDir.z * spd * dt, -680, 680);
      if (getTerrainHeight(nx, activities.rideBoat.position.z) < 0.25) activities.rideBoat.position.x = nx;
      if (getTerrainHeight(activities.rideBoat.position.x, nz) < 0.25) activities.rideBoat.position.z = nz;
      activities.rideBoat.rotation.y = Math.atan2(moveDir.x, moveDir.z);
    }
    activities.rideBoat.position.y = WATER_LEVEL + 0.35 + Math.sin(elapsed * 2.2) * 0.14;
    const bxO = Math.cos(activities.rideBoat.rotation.y) * 0.5;
    const bzO = -Math.sin(activities.rideBoat.rotation.y) * 0.5;
    player.position.set(activities.rideBoat.position.x - bxO, activities.rideBoat.position.y + 0.65, activities.rideBoat.position.z - bzO);
    if (!mp.connected) partner.position.set(activities.rideBoat.position.x + bxO, activities.rideBoat.position.y + 0.65, activities.rideBoat.position.z + bzO);
    vy = 0; grounded = true;
  } else if (ridingMode === "swing") {
    const swAng = activities.swingPivot.rotation.x;
    const ox = Math.cos(activities.swingPos.rotY) * 0.55;
    const oz = -Math.sin(activities.swingPos.rotY) * 0.55;
    const sx = activities.swingPos.x + Math.sin(activities.swingPos.rotY) * Math.sin(swAng) * 3.1;
    const sz = activities.swingPos.z + Math.cos(activities.swingPos.rotY) * Math.sin(swAng) * 3.1;
    const sy = activities.swingPos.y + (1 - Math.cos(swAng)) * 1.4;
    player.position.set(sx - ox, sy, sz - oz);
    partner.position.set(sx + ox, sy, sz + oz);
    player.rotation.y = activities.swingPos.rotY;
    partner.rotation.y = activities.swingPos.rotY;
    vy = 0; grounded = true;
  } else if (ridingMode === "bed" && nearBedRef) {
    const bxO = Math.cos(nearBedRef.rotY) * 0.58;
    const bzO = -Math.sin(nearBedRef.rotY) * 0.58;
    player.position.set(nearBedRef.x - bxO, nearBedRef.y, nearBedRef.z - bzO);
    partner.position.set(nearBedRef.x + bxO, nearBedRef.y, nearBedRef.z + bzO);
    player.rotation.y = nearBedRef.rotY;
    partner.rotation.y = nearBedRef.rotY;
    vy = 0; grounded = true;
  }

  // Water, Swimming, Splash & Breath Oxygen Logic (uses getWalkHeight for raised platforms!)
  const terrainY = getWalkHeight(player.position.x, player.position.z);
  const waterDepth = WATER_LEVEL - terrainY;
  const inDeepWater = waterDepth > 1.05;
  const floorY = inDeepWater ? WATER_LEVEL - 1.15 : terrainY;

  water.material.uniforms.uPlayerPos.value.copy(player.position);
  water.material.uniforms.uPlayerInWater.value = inWaterNow ? (moving ? 1.0 : 0.45) : 0.0;
  if (inWaterNow && !wasInWater) triggerSplash(player.position.x, player.position.z);
  wasInWater = inWaterNow;

  if (inDeepWater && !ridingMode) {
    oxygen = Math.max(0, oxygen - (sprinting ? 10 : 5.8) * dt);
    oxygenWrap.classList.remove("hidden");
    oxygenFill.style.width = `${oxygen}%`;
    underwaterTint.classList.toggle("hidden", player.position.y > WATER_LEVEL - 0.85);
    if (oxygen <= 0) {
      player.position.set(spawnX, Math.max(WATER_LEVEL + 0.5, getTerrainHeight(spawnX, spawnZ)), spawnZ);
      oxygen = 100; stamina = 100; vy = 0;
      showToast("⚠ Ran out of breath! Returned to Sunlit Cove.", 3.2);
    }
  } else {
    oxygen = Math.min(100, oxygen + 30 * dt);
    if (oxygen >= 99) oxygenWrap.classList.add("hidden");
    oxygenFill.style.width = `${oxygen}%`;
    underwaterTint.classList.add("hidden");
  }

  if (!ridingMode) {
    if ((keys["Space"] || touchJump) && (grounded || inDeepWater)) {
      vy = inDeepWater ? 7.0 : 14.2;
      grounded = false;
      if (!inDeepWater) sound.playJump();
    }
    const prevVy = vy;
    vy -= (inDeepWater ? 11.0 : 29.0) * dt;
    player.position.y += vy * dt;

    if (player.position.y <= floorY) {
      if (!grounded && prevVy < -14 && !inDeepWater) camShake = Math.min(0.45, Math.abs(prevVy) * 0.015);
      player.position.y = floorY; vy = 0; grounded = true;
    }
  }
  camShake = Math.max(0, camShake - dt * 1.8);

  // Articulated Walk / Swim / Scarf / GLB Skeletal Mixer / Night Lantern Light
  const ud = player.userData;
  if (ud.playerLight) ud.playerLight.intensity = currentLight === "night" ? 3.8 : currentLight === "golden" ? 1.2 : 0.0;

  if (ud.isGLB) {
    ud.updateAnim(dt, moving, sprinting, inDeepWater && !ridingMode, false, currentPose);
    const autoCancelPoses = ["sit", "propose", "dance", "kiss", "waltz", "hug", "toast", "cheer"];
    if (moving && !ridingMode && autoCancelPoses.includes(currentPose)) {
      currentPose = "normal";
      if (ud.setPose) ud.setPose("normal");
      if (!mp.connected && partner.userData && partner.userData.setPose) partner.userData.setPose("normal");
      document.querySelectorAll(".pose-btn").forEach((b) => b.classList.toggle("active", b.dataset.pose === "normal"));
      if (mp.connected) mp.sendEvent({ type: "pose", pose: "normal" });
    }
    if (moving && grounded && !inWaterNow && !ridingMode) {
      footTimer -= dt;
      if (footTimer <= 0) {
        footTimer = sprinting ? 0.25 : 0.4;
        stampFootprint(player.position.x, player.position.z, player.rotation.y);
      }
    }
  } else {
    const { bodyPivot, legL, legR, armL, armR, scarfTail, scarfBasePos } = ud;
    if (inDeepWater && !ridingMode) {
      const stroke = Math.sin(elapsed * 5.2);
      armL.rotation.x = -1.2 + stroke * 0.7; armR.rotation.x = -1.2 - stroke * 0.7;
      legL.rotation.x = stroke * 0.45; legR.rotation.x = -stroke * 0.45;
      bodyPivot.rotation.x = 0.28;
    } else if (moving && grounded) {
      const swing = Math.sin(elapsed * (sprinting ? 14.5 : 9.5)) * 0.65;
      legL.rotation.x = swing; legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.85; armR.rotation.x = swing * 0.85;
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, sprinting ? 0.16 : 0.05, dt * 8);
      footTimer -= dt;
      if (footTimer <= 0) {
        footTimer = sprinting ? 0.23 : 0.38;
        stampFootprint(player.position.x, player.position.z, player.rotation.y);
      }
    } else {
      legL.rotation.x *= 0.85; legR.rotation.x *= 0.85;
      armL.rotation.x *= 0.85; armR.rotation.x *= 0.85;
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 0, dt * 8);
      bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.025;
    }
    const stArr = scarfTail.geometry.attributes.position.array;
    const flutterAmp = (moving ? (sprinting ? 0.24 : 0.15) : 0.07) * (isRaining ? 1.5 : 1.0);
    for (let i = 0; i < stArr.length; i += 3) {
      const pin = Math.min(1, Math.abs(scarfBasePos[i + 1]) / 1.0);
      stArr[i + 2] = scarfBasePos[i + 2] - pin * (moving ? 0.38 : 0.08) + Math.sin(elapsed * (moving ? 11 : 4.5) - pin * 4.5) * flutterAmp * pin;
    }
    scarfTail.geometry.attributes.position.needsUpdate = true;
    animateCharacterDetails(player, elapsed, moving, sprinting);
  }

  sound.playFootstep(dt, moving && !inWaterNow, sprinting, grounded, terrainY < 2.2);
  sound.updateSpatial(dt, player.position, isRaining);

  // Dynamic Sprint FOV feel (Master Guide Stage 11!)
  const targetFov = sprinting && !ridingMode ? 68 : (cameraMode === "close" ? 56 : 62);
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6));
    camera.updateProjectionMatrix();
  }

  // Smoothly damped camera follow (exponential dt-independent smoothing — zero shaking!)
  const shakeX = camShake > 0.005 ? (Math.random() - 0.5) * camShake : 0;
  const shakeY = camShake > 0.005 ? (Math.random() - 0.5) * camShake : 0;
  if (cameraMode === "fpp") {
    const bob = moving && grounded && !inDeepWater && !ridingMode ? Math.sin(elapsed * (sprinting ? 14 : 9.5)) * 0.06 : 0;
    camera.position.set(player.position.x + shakeX, player.position.y + 1.84 + bob + shakeY, player.position.z);
    camera.lookAt(
      camera.position.x - Math.sin(camYaw) * Math.cos(camPitch),
      camera.position.y - Math.sin(camPitch),
      camera.position.z - Math.cos(camYaw) * Math.cos(camPitch)
    );
  } else {
    const inCottage = worldProps.interiorZones.some((z) => {
      const dxC = player.position.x - z.x, dzC = player.position.z - z.z;
      const cosI = Math.cos(-z.r), sinI = Math.sin(-z.r);
      return Math.abs(dxC * cosI + dzC * sinI) < z.hw && Math.abs(-dxC * sinI + dzC * cosI) < z.hd;
    });
    const isClose = cameraMode === "close" || inCottage;
    const camDist = inCottage ? 3.25 : isClose ? 4.3 : 10.5;
    const camHeight = inCottage ? 1.85 : isClose ? 2.15 : 3.6;
    const sideOff = isClose && !inCottage ? 0.55 : 0.0;
    const desired = new THREE.Vector3(
      player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist + Math.cos(camYaw) * sideOff,
      player.position.y + camHeight + Math.sin(camPitch) * camDist,
      player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist - Math.sin(camYaw) * sideOff
    );
    const minCamY = getWalkHeight(desired.x, desired.z) + 0.9;
    if (desired.y < minCamY) desired.y = minCamY;
    const posAlpha = 1 - Math.exp(-(isClose ? 12 : 9.5) * dt);
    camera.position.lerp(desired, posAlpha);
    camera.position.x += shakeX; camera.position.y += shakeY;
    const targetLook = new THREE.Vector3(
      player.position.x + Math.cos(camYaw) * (isClose ? 0.25 : 0),
      player.position.y + (isClose ? 1.55 : 1.8),
      player.position.z - Math.sin(camYaw) * (isClose ? 0.25 : 0)
    );
    if (!window._camLookTarget) window._camLookTarget = targetLook.clone();
    window._camLookTarget.lerp(targetLook, 1 - Math.exp(-14 * dt));
    camera.lookAt(window._camLookTarget);
  }

  // Healing Sunberry Pickups (restore Stamina & Breath!)
  for (const b of worldProps.berries) {
    if (b.userData.picked) continue;
    if (player.position.distanceTo(b.position) < 2.6) {
      b.userData.picked = true;
      b.userData.respawn = 45;
      b.visible = false;
      stamina = 100; oxygen = 100;
      sound.playJump();
      showToast("🍓 Sunberry eaten! Stamina & Breath restored!", 2.2);
    }
  }

  // Cozy Couple Picnic Spot stamina refill + hearts!
  if (Math.hypot(player.position.x - activities.picnicPos.x, player.position.z - activities.picnicPos.z) < 4.5 && stamina < 99) {
    stamina = Math.min(100, stamina + 40 * dt);
    if (Math.random() < 0.025) spawnHeartBurst(activities.picnicPos.x, player.position.y, activities.picnicPos.z);
  }

  // Sky Jump Pads (bouncy solar launch springs!)
  for (const jp of activities.jumpPads) {
    if (jp.userData.cooldown > 0) continue;
    if (!ridingMode && Math.hypot(player.position.x - jp.position.x, player.position.z - jp.position.z) < 2.6 && Math.abs(player.position.y - jp.position.y) < 2.2) {
      jp.userData.cooldown = 1.6;
      vy = 32;
      grounded = false;
      sound.playJump();
      triggerSplash(player.position.x, player.position.z);
      showToast("🚀 BOING! Sky Jump Boost!", 1.8);
    }
  }

  // Golden Speed-Boost Adventure Rings (+25 coins + speed surge!)
  for (const br of activities.boostRings) {
    if (br.userData.cooldown > 0) continue;
    if (player.position.distanceTo(br.position) < 3.4) {
      br.userData.cooldown = 10.0;
      coinsCollected += 25;
      coinCountEl.textContent = String(coinsCollected);
      speedBoostTimer = 5.5;
      sound.playCoinPickup(5);
      showToast("⚡ Speed Boost Ring! (+25 Coins)", 2.2);
    }
  }

  // Starlight Coins Pickup (rising pitch combo chime!)
  activities.coins.forEach((c, idx) => {
    if (c.userData.collected) return;
    if (player.position.distanceTo(c.position) < 3.0) {
      c.userData.collected = true;
      c.visible = false;
      coinsCollected += 10;
      coinCountEl.textContent = String(coinsCollected);
      sound.playCoinPickup(coinCombo++);
      comboTimer = 3.0;
      if (coinsCollected >= 100) unlockAchievement("coins", "Coin Collector 💰");
      if (mp.connected) mp.sendEvent({ type: "coin", idx });
    }
  });

  // Golden Treasure Chests (bonus coins + fireworks + romantic love note!)
  activities.chests.forEach((ch, idx) => {
    if (ch.userData.opened) return;
    if (player.position.distanceTo(ch.position) < 3.6) {
      ch.userData.opened = true;
      ch.userData.glow.visible = true;
      coinsCollected += 100;
      coinCountEl.textContent = String(coinsCollected);
      sound.playTreasureOpen();
      activities.spawnFirework(ch.position.x, ch.position.y, ch.position.z);
      unlockAchievement("treasure", "Treasure Hunter 🧰");
      showToast(`🧰 +100 Coins! "${ch.userData.note}"`, 4.4);
      if (mp.connected) mp.sendEvent({ type: "chest", idx });
    }
  });

  // Relic Pickups + Multi-Stage Quest Progression Logic
  worldProps.relics.forEach((r, idx) => {
    if (r.userData.collected) return;
    if (player.position.distanceTo(r.position) < 4.0) {
      r.userData.collected = true;
      r.visible = false;
      collectedCount++;
      relicCountEl.textContent = String(collectedCount);
      sound.playRelicPickup();
      if (mp.connected) mp.sendEvent({ type: "relic", idx });

      if (collectedCount === 3 && !swiftBootsUnlocked) {
        swiftBootsUnlocked = true;
        showToast("⚡ Stage 1 Complete! Swift Boots unlocked (+18% speed)!", 4.0);
      } else if (collectedCount === 6 && !templeIgnited) {
        templeIgnited = true;
        showToast("✨ Stage 2 Complete! Temple Arch Ring ignited!", 4.0);
      } else if (collectedCount === worldProps.relics.length) {
        const secs = Math.floor((performance.now() - startTimeMs) / 1000);
        victoryTimeEl.textContent = `You gathered all ${worldProps.relics.length} Solar Relics in ${Math.floor(secs / 60)}m ${secs % 60}s and restored the 1.6km archipelago!`;
        victoryOverlay.classList.remove("hidden");
      } else {
        showToast(`◆ Relic Found: ${r.userData.name} (${collectedCount}/${worldProps.relics.length})`);
      }
    }
  });

  // --- Sync Multiplayer State & Update Partner (Live WebRTC OR AI Companion!) ---
  mp.tickSendState(dt, {
    x: player.position.x,
    y: player.position.y,
    z: player.position.z,
    ry: player.rotation.y,
    mv: moving ? 1 : 0,
    sp: sprinting ? 1 : 0,
    sw: inDeepWater ? 1 : 0,
    name: playerName,
    gender: playerGender,
  });

  const pd = partner.userData;
  if (mp.connected && mp.remoteState) {
    const rs = mp.remoteState;
    if (rs.name && rs.name !== partnerName) partnerName = rs.name;
    if (rs.gender && rs.gender !== remoteGenderSynced) {
      remoteGenderSynced = rs.gender;
      const oldPos = partner.position.clone();
      scene.remove(partner);
      partner = buildChar(rs.gender, true);
      partner.position.copy(oldPos);
      scene.add(partner);
    }
    if (Number.isFinite(rs.x) && Number.isFinite(rs.y) && Number.isFinite(rs.z)) {
      partner.position.lerp(new THREE.Vector3(rs.x, rs.y, rs.z), Math.min(1, dt * 12));
    }
    if (Number.isFinite(rs.ry)) {
      let dRot = rs.ry - partner.rotation.y;
      while (dRot > Math.PI) dRot -= Math.PI * 2;
      while (dRot < -Math.PI) dRot += Math.PI * 2;
      partner.rotation.y += dRot * Math.min(1, dt * 12);
    }
    if (partner.userData.playerLight) partner.userData.playerLight.intensity = currentLight === "night" ? 2.6 : 0.0;
    if (partner.userData.isGLB) {
      partner.userData.updateAnim(dt, Boolean(rs.mv), Boolean(rs.sp), Boolean(rs.sw), false);
    } else if (rs.sw) {
      const stroke = Math.sin(elapsed * 5.2);
      partner.userData.armL.rotation.x = -1.2 + stroke * 0.7;
      partner.userData.armR.rotation.x = -1.2 - stroke * 0.7;
      partner.userData.legL.rotation.x = stroke * 0.45;
      partner.userData.legR.rotation.x = -stroke * 0.45;
    } else if (rs.mv) {
      const sw = Math.sin(elapsed * (rs.sp ? 14 : 9)) * 0.6;
      partner.userData.legL.rotation.x = sw; partner.userData.legR.rotation.x = -sw;
      partner.userData.armL.rotation.x = -sw * 0.8; partner.userData.armR.rotation.x = sw * 0.8;
    } else {
      partner.userData.legL.rotation.x *= 0.85; partner.userData.legR.rotation.x *= 0.85;
      partner.userData.armL.rotation.x *= 0.85; partner.userData.armR.rotation.x *= 0.85;
    }
    const dLive = Math.hypot(player.position.x - partner.position.x, player.position.z - partner.position.z);
    if (!proposalTriggered && dLive < 4.5) triggerProposalScene(false);
  } else {
    const distToPlayer = Math.hypot(player.position.x - partner.position.x, player.position.z - partner.position.z);
    if (!proposalTriggered && distToPlayer < 7.8) {
      triggerProposalScene();
    }

    if (ridingMode) {
      if (!mp.connected && pd.isGLB) {
        pd.updateAnim(dt, false, false, false, false, (ridingMode === "bed" || ridingMode === "swing") ? "sit" : "normal");
      }
    } else if (partnerFollowing) {
      // Natural follow with hysteresis deadband + smooth turn (ZERO orbiting/oscillation glitch!)
      const toPX = player.position.x - partner.position.x;
      const toPZ = player.position.z - partner.position.z;
      const distToP = Math.hypot(toPX, toPZ);
      const isCoupleSyncedPose = currentPose === "kiss" || currentPose === "waltz" || currentPose === "dance" || currentPose === "hug" || currentPose === "toast" || currentPose === "cheer";
      const turnToward = (tx, tz, rate) => {
        const targetRot = Math.atan2(tx - partner.position.x, tz - partner.position.z);
        let dRot = targetRot - partner.rotation.y;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        partner.rotation.y += dRot * (1 - Math.exp(-rate * dt));
      };
      if (isCoupleSyncedPose) {
        window._partnerMoving = false;
        turnToward(player.position.x, player.position.z, 12.0);
      } else {
        if (typeof window._partnerMoving === "undefined") window._partnerMoving = false;
        if (distToP > 3.1) window._partnerMoving = true;
        else if (distToP < 2.15) window._partnerMoving = false;
      }

      const pMoving = !isCoupleSyncedPose && window._partnerMoving && distToP > 1.8;
      if (pMoving) {
        const followSpd = Math.min(25, Math.max(7.5, (distToP - 1.6) * 4.0));
        partner.position.x += (toPX / distToP) * followSpd * dt;
        partner.position.z += (toPZ / distToP) * followSpd * dt;
        resolveSolidCollisions(partner.position, 0.58);
        turnToward(player.position.x, player.position.z, 9.0);
      } else if (!isCoupleSyncedPose) {
        // Soft personal-space separation so player & girl NEVER clip/flicker inside each other!
        if (distToP < 1.38 && distToP > 0.001) {
          const push = (1.38 - distToP) * 0.55;
          partner.position.x -= (toPX / distToP) * push;
          partner.position.z -= (toPZ / distToP) * push;
          resolveSolidCollisions(partner.position, 0.58);
        }
        turnToward(player.position.x, player.position.z, 5.5);
      }
      const pTerY = getWalkHeight(partner.position.x, partner.position.z);
      const pInWater = (WATER_LEVEL - pTerY) > 1.05;
      const pTargetY = pInWater ? WATER_LEVEL - 1.15 : pTerY;
      partner.position.y = THREE.MathUtils.lerp(partner.position.y, pTargetY, 1 - Math.exp(-10 * dt));
      if (pd.playerLight) pd.playerLight.intensity = currentLight === "night" ? 2.6 : 0.0;
      if (pd.isGLB) {
        pd.updateAnim(dt, pMoving, distToP > 5.0, pInWater, false, isCoupleSyncedPose ? currentPose : null);
      } else {
        pd.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.025;
        if (pMoving) {
          const sw = Math.sin(elapsed * (distToP > 4.5 ? 13 : 9)) * 0.58;
          pd.legL.rotation.x = sw; pd.legR.rotation.x = -sw;
          pd.armL.rotation.x = -sw * 0.8; pd.armR.rotation.x = sw * 0.8;
        } else {
          pd.legL.rotation.x *= 0.85; pd.legR.rotation.x *= 0.85;
          pd.armL.rotation.x *= 0.85; pd.armR.rotation.x *= 0.85;
        }
        animateCharacterDetails(partner, elapsed, pMoving, distToP > 4.5);
      }
    } else {
      const targetRot = Math.atan2(player.position.x - partner.position.x, player.position.z - partner.position.z);
      let dRot = targetRot - partner.rotation.y;
      while (dRot > Math.PI) dRot -= Math.PI * 2;
      while (dRot < -Math.PI) dRot += Math.PI * 2;
      partner.rotation.y += dRot * (1 - Math.exp(-5.0 * dt));
      // Keep personal space even before proposal
      if (distToPlayer < 1.38 && distToPlayer > 0.001) {
        const pdx = player.position.x - partner.position.x;
        const pdz = player.position.z - partner.position.z;
        const push = (1.38 - distToPlayer) * 0.5;
        player.position.x += (pdx / distToPlayer) * push;
        player.position.z += (pdz / distToPlayer) * push;
      }
      if (pd.isGLB) {
        pd.updateAnim(dt, false, false, false, proposalOpen);
        if (pd.proposalRing) pd.proposalRing.visible = proposalOpen;
      } else if (proposalOpen) {
        pd.bodyPivot.position.y = -0.45;
        pd.armR.rotation.x = -1.25;
      } else {
        pd.bodyPivot.position.y = Math.sin(elapsed * 2.2) * 0.025;
        pd.armR.rotation.z = -2.2 + Math.sin(elapsed * 5.0) * 0.28;
      }
    }
  }

  // Screen-projected floating name tag & speech bubble above partner!
  const tagWorld = new THREE.Vector3(partner.position.x, partner.position.y + 2.85, partner.position.z);
  tagWorld.project(camera);
  if (tagWorld.z < 1) {
    const tx = (tagWorld.x * 0.5 + 0.5) * window.innerWidth;
    const ty = (-tagWorld.y * 0.5 + 0.5) * window.innerHeight;
    partnerTag.classList.remove("hidden");
    partnerTag.style.left = `${tx}px`;
    partnerTag.style.top = `${ty}px`;
    partnerTag.textContent = `♥ ${partnerName}`;
    if (bubbleTimer > 0) {
      partnerBubble.style.left = `${tx}px`;
      partnerBubble.style.top = `${ty - 26}px`;
    }
  } else {
    partnerTag.classList.add("hidden");
  }

  updateQuestUI();
  landmarkEl.textContent = getNearestLandmark(player.position.x, player.position.z);
  coordsEl.textContent = `X: ${Math.round(player.position.x)}  Z: ${Math.round(player.position.z)}  Y: ${Math.round(player.position.y)}`;
  renderMapOverlay(minimapCtx, minimapBase, minimapCanvas.width, false);
  if (mapOpen) renderMapOverlay(worldMapCtx, worldMapBase, worldMapCanvas.width, true);

  updateLensFlare();
  if (composer && qualityMode === "High") composer.render();
  else renderer.render(scene, camera);
}

animate();
