import * as THREE from 'three';

/**
 * Generates realistic procedural PBR textures (panel lines, rivets, brushed aluminum,
 * wood planks, terrain micro-detail) so materials have authentic surface depth.
 */
export function createAircraftSkinTextures(maxAnisotropy = 8) {
  const size = 512;

  // Color / Albedo subtle variation + panel seams
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed aluminum grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 12 + Math.random() * 40;
    const alpha = 0.015 + Math.random() * 0.025;
    ctx.strokeStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(100,116,139,${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  // Panel seam lines & rivets
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.28)';
  ctx.lineWidth = 1.5;
  const step = 128;
  for (let p = step; p < size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    // Rivets along seams
    ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
    for (let r = 10; r < size; r += 16) {
      ctx.beginPath();
      ctx.arc(p - 4, r, 1.1, 0, Math.PI * 2);
      ctx.arc(p + 4, r, 1.1, 0, Math.PI * 2);
      ctx.arc(r, p - 4, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bump / Roughness canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);
  bctx.strokeStyle = '#404040';
  bctx.lineWidth = 2;
  for (let p = step; p < size; p += step) {
    bctx.beginPath();
    bctx.moveTo(p, 0);
    bctx.lineTo(p, size);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, p);
    bctx.lineTo(size, p);
    bctx.stroke();
  }
  bctx.fillStyle = '#c8c8c8';
  for (let p = step; p < size; p += step) {
    for (let r = 10; r < size; r += 16) {
      bctx.beginPath();
      bctx.arc(p - 4, r, 1.3, 0, Math.PI * 2);
      bctx.arc(p + 4, r, 1.3, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createWoodTextures(maxAnisotropy = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7c4a24';
  ctx.fillRect(0, 0, size, size);

  // Wood planks
  const plankH = 32;
  for (let y = 0; y < size; y += plankH) {
    ctx.fillStyle = `rgba(0,0,0,${0.05 + (y % 64 === 0 ? 0.08 : 0)})`;
    ctx.fillRect(0, y, size, plankH - 2);
    ctx.fillStyle = '#2d180a';
    ctx.fillRect(0, y + plankH - 2, size, 2);

    // Grain lines
    for (let g = 0; g < 14; g++) {
      ctx.strokeStyle = 'rgba(40, 20, 8, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const gy = y + 3 + Math.random() * (plankH - 6);
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.3, gy + (Math.random() - 0.5) * 4, size * 0.7, gy + (Math.random() - 0.5) * 4, size, gy);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 6);
  map.anisotropy = maxAnisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  return { map };
}

export function createTerrainDetailTexture(maxAnisotropy = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 90 + Math.floor(Math.random() * 80);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const bumpMap = new THREE.CanvasTexture(canvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);
  bumpMap.anisotropy = maxAnisotropy;
  return bumpMap;
}
