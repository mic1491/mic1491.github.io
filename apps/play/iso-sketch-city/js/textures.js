// Procedural Ligne Claire & Watercolor Canvas Textures for Three.js

import * as THREE from 'three';
import { mulberry32 } from './sketch.js';

const SHOP_SIGNS_TW = ['青田書屋', '杏子麵包', '老巷咖啡', '古早茶行', '手作花房', '巷口麵館'];
const SHOP_SIGNS_EU = ['CAFÉ', 'BOEKHANDEL', 'BAKKERIJ', 'GALERIE', 'FIETSEN'];

function makeCanvasTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createFacadeTexture({
  baseColor = '#dfd2bf',
  levels = 4,
  cols = 4,
  style = 'taiwan', // 'taiwan' | 'canal' | 'modern'
  isNight = false,
  seed = 1,
  hasStorefront = true,
}) {
  const rng = mulberry32(seed);
  const w = 256;
  const h = Math.min(512, Math.max(128, levels * 56));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1. Base watercolor wall wash
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical watercolor gradient (ambient occlusion near ground)
  const ao = ctx.createLinearGradient(0, h, 0, 0);
  ao.addColorStop(0, isNight ? 'rgba(6,10,22,0.42)' : 'rgba(64,48,34,0.16)');
  ao.addColorStop(0.22, 'rgba(0,0,0,0)');
  ao.addColorStop(1, isNight ? 'rgba(255,240,200,0.03)' : 'rgba(255,253,245,0.14)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper/watercolor pigment mottling
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(60,46,34,0.04)';
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * h, 8 + rng() * 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cornice line at top
  ctx.fillStyle = isNight ? 'rgba(220,210,195,0.22)' : 'rgba(252,248,240,0.72)';
  ctx.fillRect(0, 0, w, 6);
  ctx.strokeStyle = isNight ? 'rgba(15,20,34,0.7)' : 'rgba(68,56,46,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 6.5);
  ctx.lineTo(w, 6.5);
  ctx.stroke();

  const floorH = (h - 10) / Math.max(1, levels);
  const colW = w / Math.max(2, cols);
  const frameColor = isNight ? '#b5b8c2' : '#f7f3ea';
  const inkColor = isNight ? '#151c2c' : '#4a3f36';
  const nightLitColors = ['#ffe18c', '#ffcb6b', '#fff0bf', '#ffd47e'];

  // 2. Draw windows floor by floor (top = 0, ground = levels - 1)
  for (let fl = 0; fl < levels; fl++) {
    const yTop = 10 + fl * floorH;
    const isGround = fl === levels - 1;

    // Subtle floor belt line
    if (fl > 0 && style !== 'modern') {
      ctx.strokeStyle = isNight ? 'rgba(20,26,42,0.35)' : 'rgba(85,70,55,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(w, yTop);
      ctx.stroke();
    }

    for (let c = 0; c < cols; c++) {
      const cx = c * colW;

      if (isGround && hasStorefront && style !== 'modern') {
        // Ground-floor door or shopfront window!
        const isDoor = c === cols - 1 || (cols >= 4 && c === 0 && rng() > 0.45);
        if (isDoor) {
          const dw = colW * 0.56;
          const dh = floorH * 0.82;
          const dx = cx + (colW - dw) * 0.5;
          const dy = yTop + floorH - dh;
          ctx.fillStyle = frameColor;
          ctx.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);
          ctx.fillStyle = isNight ? '#243638' : (rng() > 0.5 ? '#3b6456' : '#6b473a');
          ctx.fillRect(dx, dy, dw, dh);
          // Transom window above door
          ctx.fillStyle = isNight ? '#ffd97d' : '#a8c3cc';
          ctx.fillRect(dx + 3, dy + 3, dw - 6, dh * 0.22);
          ctx.strokeStyle = inkColor;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(dx - 2, dy - 2, dw + 4, dh + 2);
          continue;
        }
      }

      // Standard crisp white-framed window with mullions!
      const ww = colW * (style === 'modern' ? 0.72 : 0.56);
      const wh = floorH * (style === 'modern' ? 0.62 : 0.66);
      const wx = cx + (colW - ww) * 0.5;
      const wy = yTop + (floorH - wh) * 0.46;

      // White outer window frame
      ctx.fillStyle = frameColor;
      ctx.fillRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);

      // Window glass pane
      const litChance = isGround ? 0.75 : 0.52;
      const isLit = isNight && rng() < litChance;
      if (isLit) {
        ctx.fillStyle = nightLitColors[Math.floor(rng() * nightLitColors.length)];
      } else if (isNight) {
        ctx.fillStyle = '#202d44';
      } else {
        ctx.fillStyle = style === 'modern' ? '#8ab2bf' : '#7b99a6';
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle diagonal sky reflection on glass (daytime)
      if (!isNight) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(wx, wy + wh * 0.65);
        ctx.lineTo(wx + ww * 0.65, wy);
        ctx.lineTo(wx + ww * 0.9, wy);
        ctx.lineTo(wx, wy + wh * 0.9);
        ctx.closePath();
        ctx.fill();
      }

      // White window mullions (crossbars) for illustrated charm!
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = style === 'modern' ? 1.2 : 1.8;
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.48);
      ctx.lineTo(wx + ww, wy + wh * 0.48);
      ctx.stroke();

      // Thin ink outline around frame + windowsill
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(wx - 2.5, wy - 2.5, ww + 5, wh + 5);
      ctx.fillStyle = isNight ? '#737a8c' : '#dfd6c7';
      ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 3);
    }

    // Ground-floor striped awning & miniature signboard!
    if (isGround && hasStorefront && style !== 'modern' && rng() > 0.35) {
      const awningY = yTop + 3;
      const awningH = Math.min(12, floorH * 0.24);
      const stripeColors = rng() > 0.5 ? ['#c85c42', '#f7f1e3'] : ['#4a7d65', '#f7f1e3'];
      const stripeW = 10;
      for (let sx = 8; sx < w - 16; sx += stripeW) {
        ctx.fillStyle = stripeColors[Math.floor(sx / stripeW) % 2];
        ctx.fillRect(sx, awningY, Math.min(stripeW, w - 16 - sx), awningH);
      }
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(8, awningY, w - 24, awningH);

      // Cute miniature signboard above awning
      if (yTop > 18) {
        const signs = style === 'canal' ? SHOP_SIGNS_EU : SHOP_SIGNS_TW;
        const signText = signs[Math.floor(rng() * signs.length)];
        const signW = 78;
        const signH = 16;
        const signX = (w - signW) * 0.5;
        const signY = Math.max(8, awningY - signH - 2);
        ctx.fillStyle = isNight ? '#332b24' : '#f8f2e4';
        ctx.fillRect(signX, signY, signW, signH);
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(signX, signY, signW, signH);
        ctx.fillStyle = isNight ? '#ffd97d' : '#3a2e25';
        ctx.font = 'bold 10px -apple-system, "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(signText, signX + signW * 0.5, signY + signH * 0.53);
      }
    }
  }

  return makeCanvasTexture(canvas, 1, 1);
}

export function createBrickRoadTexture(style = 'brick', isNight = false) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(style === 'brick' ? 7711 : 8822);

  if (style === 'brick') {
    ctx.fillStyle = isNight ? '#383034' : '#d6a488';
    ctx.fillRect(0, 0, size, size);

    const rowH = 10;
    const brickW = 20;
    for (let y = 0; y < size; y += rowH) {
      const offset = (Math.floor(y / rowH) % 2) * (brickW * 0.5);
      for (let x = -brickW; x < size + brickW; x += brickW) {
        const shade = (rng() - 0.5) * 18;
        ctx.fillStyle = isNight
          ? `rgb(${62 + shade * 0.4}, ${52 + shade * 0.4}, ${58 + shade * 0.4})`
          : `rgb(${216 + shade}, ${163 + shade * 0.8}, ${134 + shade * 0.7})`;
        ctx.fillRect(x + offset + 1, y + 1, brickW - 2, rowH - 2);
      }
    }
  } else {
    // Warm architectural stone/asphalt road
    ctx.fillStyle = isNight ? '#283145' : '#cfc7b9';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(40,35,30,0.06)';
      ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }
  }

  return makeCanvasTexture(canvas, 1, 1);
}

export function createCanalBrickTexture(isNight = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(5512);

  ctx.fillStyle = isNight ? '#3b2b2b' : '#b8765c';
  ctx.fillRect(0, 0, 256, 128);

  const rowH = 12;
  const bw = 26;
  for (let y = 0; y < 128; y += rowH) {
    const off = (Math.floor(y / rowH) % 2) * 13;
    for (let x = -bw; x < 280; x += bw) {
      const d = (rng() - 0.5) * 26;
      ctx.fillStyle = isNight
        ? `rgb(${68 + d * 0.4}, ${48 + d * 0.3}, ${46 + d * 0.3})`
        : `rgb(${182 + d}, ${116 + d * 0.7}, ${92 + d * 0.6})`;
      ctx.fillRect(x + off + 1, y + 1, bw - 2, rowH - 2);
    }
  }

  // Waterline moss/damp darkening at bottom
  const grad = ctx.createLinearGradient(0, 128, 0, 82);
  grad.addColorStop(0, 'rgba(30, 44, 42, 0.48)');
  grad.addColorStop(1, 'rgba(30, 44, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 80, 256, 48);

  return makeCanvasTexture(canvas, 3, 1);
}

export function createRoofTexture(baseColor, isWinter = false, isNight = false, seed = 10) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = isWinter ? (isNight ? '#4f627d' : '#eef3f7') : baseColor;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle tile/shingle lines & watercolor wash
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(50,40,30,0.06)';
    ctx.beginPath();
    ctx.arc(rng() * 128, rng() * 128, 6 + rng() * 16, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!isWinter) {
    ctx.strokeStyle = isNight ? 'rgba(15,20,35,0.22)' : 'rgba(65,50,40,0.14)';
    ctx.lineWidth = 1;
    for (let y = 8; y < 128; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
  }

  return makeCanvasTexture(canvas, 1, 1);
}

export function createWaterTexture(isFrozen = false, isNight = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(9911);

  if (isFrozen) {
    ctx.fillStyle = isNight ? '#344c66' : '#dcebf0';
    ctx.fillRect(0, 0, 256, 256);
    // Delicate skate marks & ice sheen
    ctx.strokeStyle = isNight ? 'rgba(200,225,255,0.18)' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 28; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      ctx.beginPath();
      ctx.arc(x, y, 12 + rng() * 26, rng() * 2, rng() * 2 + 1.1);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = isNight ? '#1b3854' : '#9dc8d1';
    ctx.fillRect(0, 0, 256, 256);
    // Soft watercolor ripple strokes
    ctx.strokeStyle = isNight ? 'rgba(150,200,235,0.18)' : 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 42; i++) {
      const x = rng() * 220;
      const y = rng() * 256;
      const len = 14 + rng() * 24;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y - 2, x + len, y);
      ctx.stroke();
    }
  }

  return makeCanvasTexture(canvas, 4, 4);
}

export function createGroundPaperTexture(isNight = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(31415);

  ctx.fillStyle = isNight ? '#1a2438' : '#f2ece0';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = isNight
      ? (rng() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)')
      : (rng() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(120,102,82,0.045)');
    ctx.fillRect(rng() * 256, rng() * 256, 1.5, 1.5);
  }

  return makeCanvasTexture(canvas, 8, 8);
}
