// Procedural PBR textures, tangent-space normal maps, roughness maps,
// alpha-masked botanical cards, soft particle sprites & footprint decals.
import * as THREE from "three";
import { mulberry32 } from "./noise.js";

function makeCanvas(w = 256, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d") };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

// Convert a grayscale height canvas into a real tangent-space Normal Map
function heightToNormalTexture(heightCanvas, strength = 2.4, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext("2d");
  const src = hCtx.getImageData(0, 0, w, h).data;

  const { c, ctx } = makeCanvas(w, h);
  const out = ctx.createImageData(w, h);
  const dst = out.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const i = (y * w + x) * 4;
      dst[i] = Math.floor((-dx * invLen * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.floor((-dy * invLen * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.floor((dz * invLen * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return finalizeTexture(c, repeatX, repeatY, false);
}

export function createBarkPBR() {
  const { c, ctx } = makeCanvas(256, 256);
  const { c: hc, ctx: hctx } = makeCanvas(256, 256);
  const rand = mulberry32(101);

  ctx.fillStyle = "#4b3322";
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = "#808080";
  hctx.fillRect(0, 0, 256, 256);

  // Vertical bark ridges
  for (let i = 0; i < 110; i++) {
    const x = rand() * 256;
    const w = 2 + rand() * 8;
    const shade = 48 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${shade + 22}, ${shade}, ${Math.max(12, shade - 18)})`;
    ctx.fillRect(x, 0, w, 256);
    const hv = 115 + Math.floor(rand() * 95);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, 0, w, 256);
  }
  // Deep fissures
  for (let i = 0; i < 85; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const h = 30 + rand() * 110;
    ctx.fillStyle = "rgba(18, 10, 6, 0.55)";
    ctx.fillRect(x, y, 2.5, h);
    hctx.fillStyle = "rgba(18,18,18,0.85)";
    hctx.fillRect(x, y, 2.5, h);
  }
  // Subtle mossy patches near base/crevices
  for (let i = 0; i < 24; i++) {
    const x = rand() * 256;
    const y = 140 + rand() * 116;
    ctx.fillStyle = "rgba(62, 92, 42, 0.24)";
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + rand() * 18, 4 + rand() * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: heightToNormalTexture(hc, 2.6, 2, 2),
  };
}

export function createStonePBR() {
  const { c, ctx } = makeCanvas(256, 256);
  const { c: hc, ctx: hctx } = makeCanvas(256, 256);
  const rand = mulberry32(303);

  ctx.fillStyle = "#aca698";
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = "#303030";
  hctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let x = -32; x < 288; x += 64) {
      const shade = 152 + Math.floor(rand() * 48);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
      ctx.fillRect(x + offset + 2, r * rh + 2, 60, rh - 4);

      const hv = 175 + Math.floor(rand() * 65);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x + offset + 3, r * rh + 3, 58, rh - 6);

      ctx.strokeStyle = "rgba(55, 52, 46, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + offset + 1, r * rh + 1, 62, rh - 2);
    }
  }
  // Weathering pits & moss specks
  for (let i = 0; i < 1400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const light = rand() > 0.5;
    ctx.fillStyle = light ? "rgba(255,255,255,0.08)" : "rgba(38,36,32,0.14)";
    ctx.fillRect(x, y, 2, 2);
    hctx.fillStyle = light ? "rgba(240,240,240,0.15)" : "rgba(20,20,20,0.2)";
    hctx.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = "rgba(68, 96, 48, 0.22)";
    ctx.beginPath();
    ctx.ellipse(rand() * 256, rand() * 256, 6 + rand() * 14, 4 + rand() * 9, rand(), 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(c, 3, 2, true),
    normalMap: heightToNormalTexture(hc, 2.8, 3, 2),
  };
}

export function createWoodPBR() {
  const { c, ctx } = makeCanvas(256, 256);
  const { c: hc, ctx: hctx } = makeCanvas(256, 256);
  const rand = mulberry32(404);

  ctx.fillStyle = "#6c4b32";
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = "#909090";
  hctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    const tone = 92 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${tone + 20}, ${tone - 5}, ${tone - 26})`;
    ctx.fillRect(0, y + 1, 256, 30);

    const baseH = 160 + Math.floor(rand() * 30);
    hctx.fillStyle = `rgb(${baseH},${baseH},${baseH})`;
    hctx.fillRect(0, y + 2, 256, 28);

    // Fine wood grain
    for (let g = 0; g < 22; g++) {
      const gx = rand() * 256;
      const gy = y + rand() * 28;
      const gw = 28 + rand() * 75;
      ctx.fillStyle = "rgba(40, 22, 10, 0.22)";
      ctx.fillRect(gx, gy, gw, 1.4);
      hctx.fillStyle = "rgba(80, 80, 80, 0.28)";
      hctx.fillRect(gx, gy, gw, 1.2);
    }
    // Plank seam
    ctx.fillStyle = "rgba(22, 12, 6, 0.72)";
    ctx.fillRect(0, y, 256, 2.2);
    hctx.fillStyle = "#141414";
    hctx.fillRect(0, y, 256, 3);
  }
  return {
    map: finalizeTexture(c, 2, 1, true),
    normalMap: heightToNormalTexture(hc, 2.2, 2, 1),
  };
}

export function createRockPBR() {
  const { c, ctx } = makeCanvas(256, 256);
  const { c: hc, ctx: hctx } = makeCanvas(256, 256);
  const rand = mulberry32(505);

  ctx.fillStyle = "#79766f";
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = "#808080";
  hctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 680; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 3 + rand() * 15;
    const v = 86 + Math.floor(rand() * 76);
    ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 6}, 0.26)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const hv = 50 + Math.floor(rand() * 170);
    hctx.fillStyle = `rgba(${hv},${hv},${hv},0.22)`;
    hctx.beginPath();
    hctx.arc(x, y, r, 0, Math.PI * 2);
    hctx.fill();
  }
  // Rock cracks
  ctx.strokeStyle = "rgba(28,26,22,0.4)";
  hctx.strokeStyle = "rgba(15,15,15,0.75)";
  for (let i = 0; i < 18; i++) {
    let x = rand() * 256;
    let y = rand() * 256;
    ctx.beginPath(); hctx.beginPath();
    ctx.moveTo(x, y); hctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 44;
      y += (rand() - 0.5) * 44;
      ctx.lineTo(x, y); hctx.lineTo(x, y);
    }
    ctx.lineWidth = 1.6; ctx.stroke();
    hctx.lineWidth = 2.0; hctx.stroke();
  }
  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: heightToNormalTexture(hc, 2.7, 2, 2),
  };
}

// Micro detail normal map for terrain (used with triplanar projection)
export function createTerrainDetailNormal() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(606);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 55 + Math.floor(rand() * 145);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    const s = 1.5 + rand() * 4;
    ctx.fillRect(rand() * 256, rand() * 256, s, s);
  }
  return heightToNormalTexture(c, 1.5, 36, 36);
}

// Alpha-masked botanical leaf cluster card (used on fractal oak trees & bushes!)
export function createLeafCardTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(707);
  ctx.clearRect(0, 0, 256, 256);

  // Draw central twig
  ctx.strokeStyle = "#3f2c1c";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.quadraticCurveTo(124, 140, 128, 42);
  ctx.stroke();

  // Layered crisp leaves forming a natural cluster silhouette
  for (let i = 0; i < 46; i++) {
    const angle = (i / 46) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const rad = 16 + rand() * 78;
    const cx = 128 + Math.cos(angle) * rad * 0.95;
    const cy = 124 + Math.sin(angle) * rad * 0.88;
    const rx = 20 + rand() * 16;
    const ry = 10 + rand() * 8;

    const shade = Math.floor(rand() * 45);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + (rand() - 0.5) * 0.6);
    ctx.fillStyle = `rgb(${58 + shade}, ${112 + shade}, ${38 + Math.floor(shade * 0.5)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(32, 62, 18, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.8, 0);
    ctx.lineTo(rx * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Alpha-masked pine needle frond card
export function createPineFrondTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(808);
  ctx.clearRect(0, 0, 256, 256);

  // Draw dense radiating needles around center branch
  for (let i = 0; i < 160; i++) {
    const a = rand() * Math.PI * 2;
    const r0 = 6 + rand() * 34;
    const r1 = r0 + 36 + rand() * 46;
    const shade = Math.floor(rand() * 34);
    ctx.strokeStyle = `rgb(${28 + shade}, ${66 + shade}, ${36 + Math.floor(shade * 0.6)})`;
    ctx.lineWidth = 4 + rand() * 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    ctx.lineTo(128 + Math.cos(a) * Math.min(118, r1), 128 + Math.sin(a) * Math.min(118, r1));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Alpha-masked fern frond texture
export function createFernTexture() {
  const { c, ctx } = makeCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);
  ctx.strokeStyle = "#35662d";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 250);
  ctx.lineTo(64, 16);
  ctx.stroke();

  for (let y = 32; y < 238; y += 16) {
    const t = 1 - Math.abs((y - 135) / 118);
    const len = 10 + t * 48;
    ctx.fillStyle = y < 110 ? "#528c3a" : "#3a6d2c";
    ctx.beginPath();
    ctx.ellipse(64 - len * 0.52, y, len * 0.55, 5.5, -0.25, 0, Math.PI * 2);
    ctx.ellipse(64 + len * 0.52, y, len * 0.55, 5.5, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Soft radial glow sprite for mist, waterfall spray, embers, dust motes & fireflies
export function createSoftParticleTexture() {
  const { c, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Footprint decal texture
export function createFootprintTexture() {
  const { c, ctx } = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = "rgba(38, 28, 16, 0.42)";
  ctx.beginPath();
  ctx.ellipse(32, 24, 11, 16, 0, 0, Math.PI * 2);
  ctx.ellipse(32, 48, 8, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}
