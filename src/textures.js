// Procedural CanvasTextures for bark, foliage, stone masonry, wood planks, and rock.
import * as THREE from "three";
import { mulberry32 } from "./noise.js";

function makeCanvas(w = 256, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d") };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBarkTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(101);
  ctx.fillStyle = "#4d3423";
  ctx.fillRect(0, 0, 256, 256);

  // Vertical bark ridges
  for (let i = 0; i < 90; i++) {
    const x = rand() * 256;
    const w = 2 + rand() * 7;
    const shade = 48 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${shade + 22}, ${shade}, ${Math.max(12, shade - 18)})`;
    ctx.fillRect(x, 0, w, 256);
  }
  // Dark fissures
  for (let i = 0; i < 65; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const h = 30 + rand() * 90;
    ctx.fillStyle = "rgba(22, 12, 8, 0.45)";
    ctx.fillRect(x, y, 2, h);
  }
  return finalizeTexture(c, 2, 2);
}

export function createFoliageTexture(baseHex = "#2d6134", highlightHex = "#4f8a42") {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(202);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 4 + rand() * 11;
    ctx.fillStyle = rand() > 0.42 ? highlightHex : "#1c3d22";
    ctx.globalAlpha = 0.28 + rand() * 0.35;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(c, 2, 2);
}

export function createStoneTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(303);
  ctx.fillStyle = "#b8b2a6";
  ctx.fillRect(0, 0, 256, 256);

  // Masonry blocks
  const rows = 8;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let x = -32; x < 288; x += 64) {
      const shade = 158 + Math.floor(rand() * 42);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
      ctx.fillRect(x + offset + 2, r * rh + 2, 60, rh - 4);
      ctx.strokeStyle = "rgba(65, 62, 56, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + offset + 1, r * rh + 1, 62, rh - 2);
    }
  }
  // Subtle speckle grain
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(40,38,34,0.12)";
    ctx.fillRect(x, y, 2, 2);
  }
  return finalizeTexture(c, 3, 2);
}

export function createWoodPlankTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(404);
  ctx.fillStyle = "#6e4d34";
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    const tone = 92 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${tone + 18}, ${tone - 6}, ${tone - 28})`;
    ctx.fillRect(0, y + 1, 256, 30);
    // Grain streaks
    for (let g = 0; g < 18; g++) {
      ctx.fillStyle = "rgba(40, 22, 10, 0.18)";
      ctx.fillRect(rand() * 256, y + rand() * 28, 30 + rand() * 70, 1.5);
    }
    ctx.fillStyle = "rgba(25, 14, 8, 0.65)";
    ctx.fillRect(0, y, 256, 2);
  }
  return finalizeTexture(c, 2, 1);
}

export function createRockTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(505);
  ctx.fillStyle = "#7a7872";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 3 + rand() * 14;
    const v = 90 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 6}, 0.28)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, 2, 2);
}
