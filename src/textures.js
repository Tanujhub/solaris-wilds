// Photorealistic procedural PBR texture suite:
// Paired albedo (map) + tangent-space normalMap + roughnessMap + alpha-masked botanical cards!
// Uses realistic muted earthy natural color palettes (never candy/cartoon colors).
import * as THREE from "three";
import { mulberry32 } from "./noise.js";

function makeCanvas(w = 512, h = 512) {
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

// Convert a grayscale height canvas into a crisp tangent-space Normal Map
function heightToNormalTexture(heightCanvas, strength = 2.8, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext("2d").getImageData(0, 0, w, h).data;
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
      const dx = (sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1) -
                 (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1))) * strength;
      const dy = (sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1) -
                 (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1))) * strength;
      const invLen = 1.0 / Math.hypot(dx, dy, 1.0);
      const i = (y * w + x) * 4;
      dst[i] = Math.floor((-dx * invLen * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.floor((dy * invLen * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.floor((invLen * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return finalizeTexture(c, repeatX, repeatY, false);
}

// High-detail realistic furrowed tree bark (albedo + normal + roughness)
export function createBarkPBR() {
  const { c, ctx } = makeCanvas(512, 512);
  const { c: hc, ctx: hctx } = makeCanvas(512, 512);
  const { c: rc, ctx: rctx } = makeCanvas(512, 512);
  const rand = mulberry32(101);

  ctx.fillStyle = "#3a2e25"; ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = "#707070"; hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = "#e6e6e6"; rctx.fillRect(0, 0, 512, 512);

  // Layered coarse bark plates
  for (let i = 0; i < 240; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 6 + rand() * 18;
    const h = 40 + rand() * 140;
    const v = 42 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgb(${v + 16}, ${v + 8}, ${v})`;
    ctx.fillRect(x, y, w, h);
    const hv = 110 + Math.floor(rand() * 120);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, w - 2, h);
    const rv = 200 + Math.floor(rand() * 50);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, w, h);
  }
  // Deep dark vertical bark fissures
  for (let i = 0; i < 180; i++) {
    let x = rand() * 512;
    let y = rand() * 512;
    ctx.strokeStyle = "rgba(14, 10, 7, 0.72)";
    hctx.strokeStyle = "rgba(10, 10, 10, 0.9)";
    ctx.lineWidth = 2 + rand() * 3;
    hctx.lineWidth = 2.5 + rand() * 3;
    ctx.beginPath(); hctx.beginPath();
    ctx.moveTo(x, y); hctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 9;
      y += 22 + rand() * 28;
      ctx.lineTo(x, y); hctx.lineTo(x, y);
    }
    ctx.stroke(); hctx.stroke();
  }
  // Natural muted forest lichen/moss speckles
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = "rgba(62, 74, 46, 0.28)";
    ctx.beginPath();
    ctx.ellipse(rand() * 512, 180 + rand() * 332, 8 + rand() * 24, 5 + rand() * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(c, 2, 3, true),
    normalMap: heightToNormalTexture(hc, 3.2, 2, 3),
    roughnessMap: finalizeTexture(rc, 2, 3, false),
  };
}

// Realistic weathered stone masonry (albedo + normal + roughness)
export function createStonePBR() {
  const { c, ctx } = makeCanvas(512, 512);
  const { c: hc, ctx: hctx } = makeCanvas(512, 512);
  const { c: rc, ctx: rctx } = makeCanvas(512, 512);
  const rand = mulberry32(303);

  ctx.fillStyle = "#888378"; ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = "#262626"; hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = "#dcdcdc"; rctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 48;
    for (let x = -48; x < 560; x += 96) {
      const shade = 112 + Math.floor(rand() * 44);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
      ctx.fillRect(x + off + 3, r * rh + 3, 90, rh - 6);
      const hv = 165 + Math.floor(rand() * 75);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x + off + 4, r * rh + 4, 88, rh - 8);
      const rv = 180 + Math.floor(rand() * 65);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x + off + 3, r * rh + 3, 90, rh - 6);
    }
  }
  // Fine grit & weathering cracks
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 512, y = rand() * 512;
    const l = rand() > 0.5;
    ctx.fillStyle = l ? "rgba(255,255,255,0.06)" : "rgba(25,22,18,0.14)";
    ctx.fillRect(x, y, 2, 2);
  }
  return {
    map: finalizeTexture(c, 3, 2, true),
    normalMap: heightToNormalTexture(hc, 3.0, 3, 2),
    roughnessMap: finalizeTexture(rc, 3, 2, false),
  };
}

// Weathered timber planks (albedo + normal)
export function createWoodPBR() {
  const { c, ctx } = makeCanvas(512, 512);
  const { c: hc, ctx: hctx } = makeCanvas(512, 512);
  const rand = mulberry32(404);
  ctx.fillStyle = "#4f3a29"; ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = "#888888"; hctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    const t = 68 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${t + 16}, ${t}, ${t - 16})`;
    ctx.fillRect(0, y + 2, 512, 60);
    hctx.fillStyle = "#b8b8b8"; hctx.fillRect(0, y + 3, 512, 58);
    for (let g = 0; g < 48; g++) {
      const gx = rand() * 512, gy = y + rand() * 58, gw = 40 + rand() * 140;
      ctx.fillStyle = "rgba(28,16,8,0.22)";
      ctx.fillRect(gx, gy, gw, 1.5);
      hctx.fillStyle = "rgba(70,70,70,0.32)";
      hctx.fillRect(gx, gy, gw, 1.4);
    }
    ctx.fillStyle = "rgba(15,8,4,0.8)"; ctx.fillRect(0, y, 512, 3);
    hctx.fillStyle = "#101010"; hctx.fillRect(0, y, 512, 4);
  }
  return {
    map: finalizeTexture(c, 2, 1, true),
    normalMap: heightToNormalTexture(hc, 2.5, 2, 1),
  };
}

// Photoreal granite / coastal cliff rock (albedo + normal + roughness)
export function createRockPBR() {
  const { c, ctx } = makeCanvas(512, 512);
  const { c: hc, ctx: hctx } = makeCanvas(512, 512);
  const { c: rc, ctx: rctx } = makeCanvas(512, 512);
  const rand = mulberry32(505);

  ctx.fillStyle = "#5c5952"; ctx.fillRect(0, 0, 512, 512);
  hctx.fillStyle = "#787878"; hctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = "#dedede"; rctx.fillRect(0, 0, 512, 512);

  // Mineral strata & mottled granite patches
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 512, y = rand() * 512;
    const rx = 4 + rand() * 26, ry = 3 + rand() * 18;
    const v = 64 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgba(${v + 4}, ${v + 1}, ${v - 5}, 0.34)`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2); ctx.fill();
    const hv = 38 + Math.floor(rand() * 195);
    hctx.fillStyle = `rgba(${hv},${hv},${hv},0.28)`;
    hctx.beginPath(); hctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2); hctx.fill();
    const rv = 155 + Math.floor(rand() * 95);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
    rctx.fillRect(x - 6, y - 6, 12, 12);
  }
  // Sharp fractured rock crevices
  ctx.strokeStyle = "rgba(22, 20, 17, 0.62)";
  hctx.strokeStyle = "rgba(8, 8, 8, 0.9)";
  for (let i = 0; i < 36; i++) {
    let x = rand() * 512, y = rand() * 512;
    ctx.beginPath(); hctx.beginPath();
    ctx.moveTo(x, y); hctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 68; y += (rand() - 0.5) * 68;
      ctx.lineTo(x, y); hctx.lineTo(x, y);
    }
    ctx.lineWidth = 1.6 + rand() * 1.4; ctx.stroke();
    hctx.lineWidth = 2.4 + rand() * 1.6; hctx.stroke();
  }
  // Subtle dry moss/lichen flecks
  for (let i = 0; i < 38; i++) {
    ctx.fillStyle = "rgba(68, 78, 48, 0.3)";
    ctx.beginPath(); ctx.ellipse(rand() * 512, rand() * 512, 8 + rand() * 20, 5 + rand() * 12, rand(), 0, Math.PI * 2); ctx.fill();
  }
  return {
    map: finalizeTexture(c, 2, 2, true),
    normalMap: heightToNormalTexture(hc, 3.4, 2, 2),
    roughnessMap: finalizeTexture(rc, 2, 2, false),
  };
}

// Micro terrain normal map (soil, pebbles & grass grit)
export function createTerrainDetailNormal() {
  const { c, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(606);
  ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 11000; i++) {
    const v = 45 + Math.floor(rand() * 165);
    ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
    const s = 1.5 + rand() * 4.5;
    ctx.fillRect(rand() * 512, rand() * 512, s, s);
  }
  return heightToNormalTexture(c, 2.6, 96, 96);
}

// Crisp photoreal alpha-masked BROADLEAF branch cluster (natural muted olive/emerald leaves!)
export function createLeafCardTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(707);
  ctx.clearRect(0, 0, 512, 512);

  // Branching woody twig skeleton
  ctx.strokeStyle = "#36281c";
  ctx.lineCap = "round";
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(256, 480); ctx.quadraticCurveTo(248, 290, 256, 95); ctx.stroke();
  ctx.lineWidth = 6;
  [[-120, 270], [115, 250], [-95, 165], [98, 170]].forEach(([tx, ty]) => {
    ctx.beginPath(); ctx.moveTo(256, ty + 80); ctx.lineTo(256 + tx, ty); ctx.stroke();
  });

  // Layered realistic pointed leaves with midrib veins & subtle sunlit color shifts
  for (let i = 0; i < 118; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 18 + Math.pow(rand(), 0.72) * 195;
    const lx = 256 + Math.cos(a) * rad * 0.96;
    const ly = 246 + Math.sin(a) * rad * 0.88;
    const len = 36 + rand() * 30;
    const wid = 15 + rand() * 12;

    const tone = rand();
    // Balanced natural olive/forest mid-values so ACES Filmic doesn't crush shadows to black
    const r = Math.floor(54 + tone * 58);
    const g = Math.floor(82 + tone * 66);
    const b = Math.floor(34 + tone * 32);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + (rand() - 0.5) * 0.9);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.moveTo(-len * 0.55, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.55, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.55, 0);
    ctx.fill();
    ctx.strokeStyle = `rgba(${r + 24},${g + 28},${b + 12},0.52)`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-len * 0.45, 0); ctx.lineTo(len * 0.42, 0); ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Crisp photoreal alpha-masked PINE needle bough spray (dark evergreen + muted sunlit tips!)
export function createPineFrondTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(808);
  ctx.clearRect(0, 0, 512, 512);

  for (let b = 0; b < 9; b++) {
    const ba = (b / 9) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const blen = 145 + rand() * 68;
    const bx1 = 256 + Math.cos(ba) * blen;
    const by1 = 256 + Math.sin(ba) * blen;

    ctx.strokeStyle = "#3a291c";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(256, 256); ctx.lineTo(bx1, by1); ctx.stroke();

    // Fine radiating pine needles along each branchlet
    for (let n = 0; n < 42; n++) {
      const t = 0.08 + (n / 42) * 0.92;
      const sx = 256 + (bx1 - 256) * t;
      const sy = 256 + (by1 - 256) * t;
      const nLen = 28 + (1 - Math.abs(t - 0.55)) * 32;
      const shade = Math.floor(rand() * 38);
      // Mid-tone evergreen conifer hues so ACES Filmic preserves visible needle detail
      ctx.strokeStyle = `rgb(${38 + shade}, ${66 + Math.floor(shade * 1.25)}, ${36 + Math.floor(shade * 0.72)})`;
      ctx.lineWidth = 5.0;
      ctx.lineCap = "round";
      [-0.78, 0.78].forEach((side) => {
        const na = ba + side + (rand() - 0.5) * 0.28;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(na) * nLen, sy + Math.sin(na) * nLen);
        ctx.stroke();
      });
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Alpha-masked woodland fern frond texture (soft feathered pinnae, natural olive forest green!)
export function createFernTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(909);
  ctx.clearRect(0, 0, 256, 256);

  // Central curved rachis stem
  ctx.strokeStyle = "#3f5928";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(128, 248);
  ctx.quadraticCurveTo(122, 130, 128, 16);
  ctx.stroke();

  // Alternating tapered fern leaflets (pinnae)
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const y = 230 - t * 204;
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 86 + (1 - t) * 14;
    const shade = Math.floor(rand() * 26);
    ctx.fillStyle = `rgb(${46 + shade}, ${76 + Math.floor(shade * 1.3)}, ${32 + Math.floor(shade * 0.7)})`;
    [-1, 1].forEach((side) => {
      const ang = side * (0.35 + t * 0.25);
      ctx.save();
      ctx.translate(128, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * span * 0.45, -10, side * span, -2);
      ctx.quadraticCurveTo(side * span * 0.45, 9, 0, 3);
      ctx.fill();
      ctx.restore();
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let _cachedSoftParticleTex = null;
export function createSoftParticleTexture() {
  if (_cachedSoftParticleTex) return _cachedSoftParticleTex;
  const { c, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.52)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  _cachedSoftParticleTex = new THREE.CanvasTexture(c);
  return _cachedSoftParticleTex;
}

export function createFootprintTexture() {
  const { c, ctx } = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = "rgba(32, 24, 15, 0.44)";
  ctx.beginPath();
  ctx.ellipse(32, 24, 11, 16, 0, 0, Math.PI * 2);
  ctx.ellipse(32, 48, 8, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}
