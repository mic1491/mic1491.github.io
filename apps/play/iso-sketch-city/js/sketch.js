// Deterministic PRNG & hand-drawn architectural watercolor primitives

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createPaperTexture() {
  const size = 256;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  const rng = mulberry32(90210);

  ctx.fillStyle = '#f5efe2';
  ctx.fillRect(0, 0, size, size);

  // Subtle watercolor paper grain
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = rng() * 1.4 + 0.3;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.22)' : 'rgba(130,110,85,0.055)';
    ctx.fillRect(x, y, r, r);
  }

  // Fine paper fibers
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 4 + rng() * 12;
    const ang = rng() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(120, 100, 78, 0.05)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  return off;
}

export function sketchLine(ctx, x1, y1, x2, y2, seed = 1, roughness = 1.0, doublePass = false) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.8) return;

  const rng = mulberry32(seed);
  const bow = Math.min(len * 0.035, 2.2) * roughness;
  const nx = -dy / len;
  const ny = dx / len;

  const mx = (x1 + x2) * 0.5 + nx * (rng() - 0.5) * bow * 2;
  const my = (y1 + y2) * 0.5 + ny * (rng() - 0.5) * bow * 2;

  // Tiny architectural overshoot at endpoints
  const ov = Math.min(1.6, len * 0.04) * roughness;
  const ux = dx / len;
  const uy = dy / len;

  ctx.beginPath();
  ctx.moveTo(x1 - ux * ov * rng(), y1 - uy * ov * rng());
  ctx.quadraticCurveTo(mx, my, x2 + ux * ov * rng(), y2 + uy * ov * rng());
  ctx.stroke();

  if (doublePass && len > 10) {
    const mx2 = (x1 + x2) * 0.5 + nx * (rng() - 0.5) * bow * 2.2;
    const my2 = (y1 + y2) * 0.5 + ny * (rng() - 0.5) * bow * 2.2;
    ctx.save();
    ctx.globalAlpha *= 0.35;
    ctx.beginPath();
    ctx.moveTo(x1 + (rng() - 0.5) * roughness, y1 + (rng() - 0.5) * roughness);
    ctx.quadraticCurveTo(mx2, my2, x2 + (rng() - 0.5) * roughness, y2 + (rng() - 0.5) * roughness);
    ctx.stroke();
    ctx.restore();
  }
}

export function fillPolygon(ctx, pts, fillStyle) {
  if (pts.length < 3) return;
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fill();
}

export function strokeSketchPolygon(ctx, pts, strokeStyle, lineWidth, seed, roughness = 0.9, doublePass = false) {
  if (pts.length < 2) return;
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sketchLine(ctx, a.x, a.y, b.x, b.y, seed + i * 97, roughness, doublePass);
  }
}

// Draw subtle pen hatching on shaded wall quad (top-left -> top-right -> bot-right -> bot-left)
export function drawWallHatching(ctx, tl, tr, br, bl, strokeStyle, seed) {
  const width = Math.hypot(tr.x - tl.x, tr.y - tl.y);
  if (width < 8) return;
  const steps = Math.min(10, Math.max(2, Math.floor(width / 7)));
  const rng = mulberry32(seed);

  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 1; i < steps; i++) {
    const t = i / steps + (rng() - 0.5) * 0.03;
    const tx = tl.x + (tr.x - tl.x) * t;
    const ty = tl.y + (tr.y - tl.y) * t;
    const bx = bl.x + (br.x - bl.x) * t;
    const by = bl.y + (br.y - bl.y) * t;
    ctx.moveTo(tx, ty);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();
  ctx.restore();
}

// Hand-drawn watercolor tree
export function drawWatercolorTree(ctx, x, y, scale, palette, seed, isNight, isWinter) {
  const rng = mulberry32(seed);
  const r = (4.8 + rng() * 2.8) * scale;
  const trunkH = (4.5 + rng() * 2.5) * scale;

  // Ground shadow
  ctx.fillStyle = isNight ? 'rgba(6, 10, 22, 0.36)' : 'rgba(54, 44, 34, 0.16)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.35, y + r * 0.12, r * 0.95, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.strokeStyle = isNight ? '#3a3438' : '#5b4636';
  ctx.lineWidth = Math.max(1.1, 1.5 * scale);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + (rng() - 0.5) * scale, y - trunkH);
  ctx.stroke();

  const cy = y - trunkH - r * 0.45;
  const colors = palette.treeColors;
  const baseColor = colors[Math.floor(rng() * colors.length)];

  // 3 overlapping watercolor canopy puffs
  const puffs = [
    { ox: -r * 0.32, oy: r * 0.12, rr: r * 0.74 },
    { ox: r * 0.34, oy: r * 0.14, rr: r * 0.68 },
    { ox: 0, oy: -r * 0.22, rr: r * 0.82 },
  ];

  ctx.fillStyle = baseColor;
  for (const p of puffs) {
    ctx.beginPath();
    ctx.arc(x + p.ox, cy + p.oy, p.rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Winter snow highlight on top
  if (isWinter) {
    ctx.fillStyle = isNight ? 'rgba(205, 225, 248, 0.48)' : 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(x - r * 0.12, cy - r * 0.32, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sunlit watercolor highlight dot
    ctx.fillStyle = isNight ? 'rgba(255, 232, 175, 0.12)' : 'rgba(255, 253, 240, 0.28)';
    ctx.beginPath();
    ctx.arc(x - r * 0.25, cy - r * 0.3, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate sketchy ink ring around canopy
  ctx.strokeStyle = isNight ? 'rgba(18, 24, 38, 0.55)' : 'rgba(54, 44, 34, 0.45)';
  ctx.lineWidth = Math.max(0.7, 0.85 * scale);
  ctx.beginPath();
  ctx.arc(x + (rng() - 0.5) * 0.8, cy + (rng() - 0.5) * 0.8, r * 0.96, 0.2, Math.PI * 1.92);
  ctx.stroke();
}
