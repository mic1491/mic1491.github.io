// 2.5D Isometric Hand-Drawn Watercolor Renderer

import {
  createPaperTexture,
  mulberry32,
  hashString,
  sketchLine,
  fillPolygon,
  strokeSketchPolygon,
  drawWallHatching,
  drawWatercolorTree,
} from './sketch.js';

const COS30 = 0.8660254;
const SIN30 = 0.5;

const SEASON_PALETTES = {
  spring: {
    paperTint: 'rgba(250, 243, 232, 0.25)',
    parkFill: '#c9deb3',
    parkStroke: '#7f9c67',
    waterFill: '#a8d1db',
    waterStroke: '#5b8f9e',
    roadFill: '#d9d1c3',
    roadEdge: '#9e9280',
    footwayFill: '#e6dfd1',
    treeColors: ['#f3b3c6', '#9cc282', '#b7d48c', '#f7ccd9', '#8ab376'],
  },
  summer: {
    paperTint: 'rgba(255, 249, 230, 0.15)',
    parkFill: '#a7cf8c',
    parkStroke: '#5b8a49',
    waterFill: '#8ac4d8',
    waterStroke: '#467f94',
    roadFill: '#cfc8bc',
    roadEdge: '#8a8275',
    footwayFill: '#e3ddd0',
    treeColors: ['#6fa65b', '#87b868', '#5c914c', '#98c474'],
  },
  autumn: {
    paperTint: 'rgba(244, 224, 196, 0.28)',
    parkFill: '#d9c58e',
    parkStroke: '#9c7e49',
    waterFill: '#9bbcc4',
    waterStroke: '#587882',
    roadFill: '#d1c4b4',
    roadEdge: '#8e7c6a',
    footwayFill: '#e4d8c8',
    treeColors: ['#d9763b', '#e0a243', '#bf5034', '#c9883e', '#998b4d'],
  },
  winter: {
    paperTint: 'rgba(222, 234, 246, 0.35)',
    parkFill: '#dbe4e8',
    parkStroke: '#92a5b0',
    waterFill: '#9ab6c9',
    waterStroke: '#5f7e94',
    roadFill: '#c9cfd6',
    roadEdge: '#838d99',
    footwayFill: '#e3e8ed',
    treeColors: ['#8ba399', '#a5b8b0', '#7c948c', '#b7c7c2'],
  },
};

const BUILDING_TINTS = {
  cream: { roof: '#f3ead8', light: '#ebe0cc', dark: '#d4c5ae' },
  warmStone: { roof: '#e6d8c3', light: '#dccbb3', dark: '#c2ae93' },
  terracotta: { roof: '#df9c7e', light: '#d68f70', dark: '#b87255' },
  ochre: { roof: '#e8c98a', light: '#deb973', dark: '#c29b54' },
  slate: { roof: '#c4cdd6', light: '#b3bfc9', dark: '#92a1ae' },
  glass: { roof: '#b7d4dc', light: '#9fc5d1', dark: '#7ca6b5' },
  jade: { roof: '#98c9b8', light: '#81baaa', dark: '#5e9989' },
};

const NIGHT_TINTS = {
  cream: { roof: '#34415c', light: '#2a354d', dark: '#1e273b' },
  warmStone: { roof: '#374057', light: '#2c344a', dark: '#202738' },
  terracotta: { roof: '#4a3a4a', light: '#3b2e3d', dark: '#2c222e' },
  ochre: { roof: '#4a4347', light: '#3b353b', dark: '#2b272e' },
  slate: { roof: '#2e3c54', light: '#243147', dark: '#1a2436' },
  glass: { roof: '#28455e', light: '#1f3952', dark: '#162b40' },
  jade: { roof: '#264d54', light: '#1e4047', dark: '#153038' },
};

function ensureCCW(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.rx * b.ry - b.rx * a.ry;
  }
  return area >= 0 ? pts : [...pts].reverse();
}

export class IsoCityRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.paperCanvas = createPaperTexture();
    this.paperPattern = this.ctx.createPattern(this.paperCanvas, 'repeat');
    this.time = 0;
  }

  rotatePoint(x, y, cosA, sinA) {
    return {
      rx: x * cosA - y * sinA,
      ry: x * sinA + y * cosA,
    };
  }

  project(rx, ry, z, cam) {
    return {
      x: (rx - ry) * COS30 * cam.zoom + cam.panX,
      y: (rx + ry) * SIN30 * cam.zoom - z * cam.zoom + cam.panY,
    };
  }

  worldToScreen(x, y, z, cam, cosA, sinA) {
    const { rx, ry } = this.rotatePoint(x, y, cosA, sinA);
    return this.project(rx, ry, z, cam);
  }

  render(city, sim, state, dt) {
    this.time += dt;
    const ctx = this.ctx;
    const w = this.canvas.width / state.dpr;
    const h = this.canvas.height / state.dpr;
    const { cam, season, weather } = state;

    const isNight = weather === 'night' || weather === 'nye';
    const isRain = weather === 'rain';
    const isWinter = season === 'winter';
    const palette = SEASON_PALETTES[season] || SEASON_PALETTES.spring;

    const cosA = Math.cos(cam.angle);
    const sinA = Math.sin(cam.angle);

    ctx.save();
    ctx.scale(state.dpr, state.dpr);

    // 1. Watercolor paper background
    if (isNight) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#17233d');
      grad.addColorStop(1, '#1e2b45');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalAlpha = 0.06;
      ctx.fillStyle = this.paperPattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else {
      ctx.fillStyle = this.paperPattern;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = palette.paperTint;
      ctx.fillRect(0, 0, w, h);
      if (isRain) {
        ctx.fillStyle = 'rgba(72, 92, 118, 0.22)';
        ctx.fillRect(0, 0, w, h);
      }
    }

    // Subtle sketchbook vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, isNight ? 'rgba(4,7,16,0.42)' : 'rgba(84,68,48,0.12)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 2. Ground layer: Parks
    for (const pk of city.parks) {
      const sPts = pk.points.map((p) => this.worldToScreen(p.x, p.y, 0, cam, cosA, sinA));
      const fill = isNight ? '#1c3330' : palette.parkFill;
      const stroke = isNight ? '#2c4d46' : palette.parkStroke;
      fillPolygon(ctx, sPts, fill);
      strokeSketchPolygon(ctx, sPts, stroke, Math.max(0.8, 1.1 * cam.zoom * 0.55), hashString(pk.id), 0.8);
    }

    // 3. Ground layer: Waters & Ponds
    for (const wt of city.waters) {
      const sPts = wt.points.map((p) => this.worldToScreen(p.x, p.y, 0, cam, cosA, sinA));
      const fill = isNight ? '#16304a' : palette.waterFill;
      const stroke = isNight ? '#2b5780' : palette.waterStroke;
      if (wt.isRibbon) {
        ctx.save();
        ctx.strokeStyle = fill;
        ctx.lineWidth = Math.max(4, wt.width * cam.zoom * 0.75);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        sPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      } else {
        fillPolygon(ctx, sPts, fill);
        strokeSketchPolygon(ctx, sPts, stroke, Math.max(0.9, 1.2 * cam.zoom * 0.55), hashString(wt.id), 0.7);
      }
    }

    // 4. Ground layer: Roads & Footpaths
    const roadFill = isNight ? '#242d40' : isRain ? '#b5b8bd' : palette.roadFill;
    const roadEdge = isNight ? '#3a4661' : palette.roadEdge;
    const footFill = isNight ? '#2c3548' : palette.footwayFill;

    // Pass 1: Road borders
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of city.roads) {
      const sPts = r.points.map((p) => this.worldToScreen(p.x, p.y, 0, cam, cosA, sinA));
      const lw = Math.max(2, r.width * cam.zoom * 0.68);
      ctx.strokeStyle = roadEdge;
      ctx.lineWidth = lw + Math.max(1.5, 2.2 * cam.zoom * 0.5);
      ctx.beginPath();
      sPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    }

    // Pass 2: Road interior fill + dashed lane markings
    for (const r of city.roads) {
      const sPts = r.points.map((p) => this.worldToScreen(p.x, p.y, 0, cam, cosA, sinA));
      const lw = Math.max(2, r.width * cam.zoom * 0.68);
      ctx.strokeStyle = r.type === 'footway' ? footFill : roadFill;
      ctx.lineWidth = lw;
      ctx.beginPath();
      sPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      if ((r.type === 'primary' || r.type === 'secondary') && cam.zoom > 0.75) {
        ctx.save();
        ctx.strokeStyle = isNight ? 'rgba(255, 226, 150, 0.25)' : 'rgba(255, 252, 240, 0.68)';
        ctx.lineWidth = Math.max(0.8, 1.1 * cam.zoom * 0.5);
        ctx.setLineDash([6 * cam.zoom * 0.6, 7 * cam.zoom * 0.6]);
        ctx.beginPath();
        sPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Collect & depth-sort all 3D entities (Buildings, Trees, Cars, Pedestrians)
    const renderList = [];

    for (const b of city.buildings) {
      let cx = 0, cy = 0;
      const rotPoly = b.polygon.map((p) => {
        const rp = this.rotatePoint(p.x, p.y, cosA, sinA);
        cx += rp.rx;
        cy += rp.ry;
        return rp;
      });
      cx /= rotPoly.length;
      cy /= rotPoly.length;
      renderList.push({
        kind: 'building',
        depth: cx + cy,
        data: b,
        rotPoly: ensureCCW(rotPoly),
        cx,
        cy,
      });
    }

    for (let i = 0; i < city.trees.length; i++) {
      const t = city.trees[i];
      const rp = this.rotatePoint(t.x, t.y, cosA, sinA);
      renderList.push({
        kind: 'tree',
        depth: rp.rx + rp.ry,
        data: t,
        rx: rp.rx,
        ry: rp.ry,
        seed: 7000 + i * 31,
      });
    }

    for (const c of sim.cars) {
      if (c.x === undefined) continue;
      const rp = this.rotatePoint(c.x, c.y, cosA, sinA);
      renderList.push({
        kind: 'car',
        depth: rp.rx + rp.ry + 1.5,
        data: c,
        rx: rp.rx,
        ry: rp.ry,
      });
    }

    for (const p of sim.pedestrians) {
      if (p.x === undefined) continue;
      const rp = this.rotatePoint(p.x, p.y, cosA, sinA);
      renderList.push({
        kind: 'ped',
        depth: rp.rx + rp.ry + 0.8,
        data: p,
        rx: rp.rx,
        ry: rp.ry,
      });
    }

    renderList.sort((a, b) => a.depth - b.depth);

    // 6. Draw sorted 3D entities
    for (const item of renderList) {
      if (item.kind === 'building') {
        if (item.data.special === 'taipei101') {
          this.drawTaipei101(ctx, item, cam, isNight, isWinter);
        } else {
          this.drawBuilding(ctx, item, cam, isNight, isWinter);
        }
      } else if (item.kind === 'tree') {
        const sp = this.project(item.rx, item.ry, 0, cam);
        if (sp.x > -40 && sp.x < w + 40 && sp.y > -40 && sp.y < h + 40) {
          drawWatercolorTree(ctx, sp.x, sp.y, item.data.scale * cam.zoom * 0.72, palette, item.seed, isNight, isWinter);
        }
      } else if (item.kind === 'car') {
        this.drawCar(ctx, item, cam, cosA, sinA, isNight);
      } else if (item.kind === 'ped') {
        this.drawPedestrian(ctx, item, cam, isNight, isRain);
      }
    }

    // 7. Landmark labels (subtle architectural callouts)
    this.drawLandmarkLabels(ctx, city, cam, cosA, sinA, isNight);

    // 8. 3D NYE Fireworks
    if (sim.rockets.length > 0 || sim.sparks.length > 0) {
      this.drawFireworks(ctx, sim, cam, cosA, sinA);
    }

    // 9. Weather particles (sakura / autumn leaves / snow / rain + ripples)
    this.drawWeatherOverlay(ctx, sim, isNight);

    ctx.restore();
  }

  drawBuilding(ctx, item, cam, isNight, isWinter) {
    const b = item.data;
    const pts = item.rotPoly;
    const h = b.height;
    const seed = hashString(b.id);
    const tintSet = (isNight ? NIGHT_TINTS : BUILDING_TINTS)[b.tint] || (isNight ? NIGHT_TINTS.cream : BUILDING_TINTS.cream);
    const inkColor = isNight ? 'rgba(13, 18, 32, 0.85)' : 'rgba(52, 42, 34, 0.74)';

    // Soft cast shadow on ground
    const shadowShiftX = 0.28 * h;
    const shadowShiftY = -0.14 * h;
    const shadowPts = pts.map((p) => this.project(p.rx + shadowShiftX, p.ry + shadowShiftY, 0, cam));
    fillPolygon(ctx, shadowPts, isNight ? 'rgba(4, 7, 16, 0.35)' : 'rgba(62, 50, 38, 0.13)');

    // Compute base & roof screen coords
    const basePts = pts.map((p) => this.project(p.rx, p.ry, 0, cam));
    const roofPts = pts.map((p) => this.project(p.rx, p.ry, h, cam));

    // Visible walls (CCW outward normal N = (dy, -dx); front-facing when N · (+1, +1) = dy - dx > 0)
    for (let i = 0; i < pts.length; i++) {
      const next = (i + 1) % pts.length;
      const p1 = pts[i];
      const p2 = pts[next];
      const dx = p2.rx - p1.rx;
      const dy = p2.ry - p1.ry;
      if (dy - dx <= 0.001) continue; // Back-facing wall

      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len;
      const ny = -dx / len;
      // Sun from upper-left: light vector (-0.5, 0.85)
      const isLit = nx * -0.5 + ny * 0.85 > 0.15;

      const bl = basePts[i];
      const br = basePts[next];
      const tr = roofPts[next];
      const tl = roofPts[i];

      fillPolygon(ctx, [tl, tr, br, bl], isLit ? tintSet.light : tintSet.dark);

      // Architectural hatching on shaded face
      if (!isLit && !isNight && cam.zoom > 0.7) {
        drawWallHatching(ctx, tl, tr, br, bl, 'rgba(65, 52, 40, 0.11)', seed + i * 19);
      }

      // Windows grid
      this.drawWallWindows(ctx, tl, tr, br, bl, len, b.levels, seed + i * 53, cam.zoom, isNight);

      // Sketchy wall ink edges
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(0.75, 1.05 * Math.min(1.4, cam.zoom * 0.7));
      sketchLine(ctx, tl.x, tl.y, bl.x, bl.y, seed + i * 11, 0.75);
      sketchLine(ctx, tr.x, tr.y, br.x, br.y, seed + i * 13, 0.75);
      sketchLine(ctx, bl.x, bl.y, br.x, br.y, seed + i * 17, 0.75);
    }

    // Roof polygon
    const roofColor = isWinter
      ? isNight ? '#445875' : '#f7f9fc'
      : tintSet.roof;
    fillPolygon(ctx, roofPts, roofColor);
    strokeSketchPolygon(ctx, roofPts, inkColor, Math.max(0.85, 1.15 * Math.min(1.4, cam.zoom * 0.7)), seed + 999, 0.85, true);
  }

  drawWallWindows(ctx, tl, tr, br, bl, wallLenMeters, levels, seed, zoom, isNight) {
    const screenW = Math.hypot(tr.x - tl.x, tr.y - tl.y);
    const screenH = Math.hypot(bl.y - tl.y, bl.x - tl.x);
    if (screenW < 9 || screenH < 8) return;

    const cols = Math.min(10, Math.max(1, Math.floor(wallLenMeters / 5.2)));
    const rows = Math.min(20, Math.max(1, Math.min(levels, Math.floor(screenH / 4.8))));
    const rng = mulberry32(seed);

    const nightColors = ['#ffe08a', '#ffc966', '#fff2c2', '#ffd37a'];

    for (let r = 0; r < rows; r++) {
      const v0 = (r + 0.28) / (rows + 0.35);
      const v1 = (r + 0.72) / (rows + 0.35);
      for (let c = 0; c < cols; c++) {
        const u0 = (c + 0.22) / cols;
        const u1 = (c + 0.78) / cols;

        const rnd = rng();
        if (isNight) {
          // ~55% of windows warmly lit at night, with gentle twinkle
          const twinkle = Math.sin(this.time * 1.4 + seed + r * 7 + c * 13);
          const lit = rnd < 0.54 || (rnd < 0.6 && twinkle > 0.7);
          if (!lit) continue;
          ctx.fillStyle = nightColors[Math.floor(rnd * 100) % nightColors.length];
        } else {
          ctx.fillStyle = 'rgba(72, 92, 108, 0.22)';
        }

        const pTL = this.bilerp(tl, tr, br, bl, u0, v0);
        const pTR = this.bilerp(tl, tr, br, bl, u1, v0);
        const pBR = this.bilerp(tl, tr, br, bl, u1, v1);
        const pBL = this.bilerp(tl, tr, br, bl, u0, v1);

        ctx.beginPath();
        ctx.moveTo(pTL.x, pTL.y);
        ctx.lineTo(pTR.x, pTR.y);
        ctx.lineTo(pBR.x, pBR.y);
        ctx.lineTo(pBL.x, pBL.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  bilerp(tl, tr, br, bl, u, v) {
    const topX = tl.x + (tr.x - tl.x) * u;
    const topY = tl.y + (tr.y - tl.y) * u;
    const botX = bl.x + (br.x - bl.x) * u;
    const botY = bl.y + (br.y - bl.y) * u;
    return {
      x: topX + (botX - topX) * v,
      y: topY + (botY - topY) * v,
    };
  }

  // Iconic 8-tier bamboo pagoda Taipei 101 renderer!
  drawTaipei101(ctx, item, cam, isNight, isWinter) {
    const { cx, cy } = item;
    const totalH = item.data.height;
    const baseSize = 18;
    const inkColor = isNight ? 'rgba(12, 22, 36, 0.9)' : 'rgba(38, 56, 52, 0.8)';
    const jadeLight = isNight ? '#285e63' : '#7ec2b0';
    const jadeDark = isNight ? '#1b4248' : '#589c8c';
    const jadeRoof = isWinter ? (isNight ? '#4f6c82' : '#eef5f7') : (isNight ? '#336b70' : '#a1d4c4');

    const drawBox = (z0, z1, halfBot, halfTop, tierIdx) => {
      const bot = [
        { rx: cx - halfBot, ry: cy - halfBot },
        { rx: cx + halfBot, ry: cy - halfBot },
        { rx: cx + halfBot, ry: cy + halfBot },
        { rx: cx - halfBot, ry: cy + halfBot },
      ];
      const top = [
        { rx: cx - halfTop, ry: cy - halfTop },
        { rx: cx + halfTop, ry: cy - halfTop },
        { rx: cx + halfTop, ry: cy + halfTop },
        { rx: cx - halfTop, ry: cy + halfTop },
      ];
      const bPts = bot.map((p) => this.project(p.rx, p.ry, z0, cam));
      const tPts = top.map((p) => this.project(p.rx, p.ry, z1, cam));

      // Right face (1 -> 2)
      fillPolygon(ctx, [tPts[1], tPts[2], bPts[2], bPts[1]], jadeDark);
      // Front face (2 -> 3)
      fillPolygon(ctx, [tPts[2], tPts[3], bPts[3], bPts[2]], jadeLight);

      // Night golden tier glow & windows
      if (isNight) {
        ctx.strokeStyle = 'rgba(255, 222, 130, 0.72)';
        ctx.lineWidth = Math.max(1.2, 1.8 * cam.zoom * 0.6);
        ctx.beginPath();
        ctx.moveTo(tPts[1].x, tPts[1].y);
        ctx.lineTo(tPts[2].x, tPts[2].y);
        ctx.lineTo(tPts[3].x, tPts[3].y);
        ctx.stroke();

        // Warm lit office bands
        for (let r = 0; r < 2; r++) {
          const v = 0.35 + r * 0.32;
          const pA = this.bilerp(tPts[2], tPts[3], bPts[3], bPts[2], 0.16, v);
          const pB = this.bilerp(tPts[2], tPts[3], bPts[3], bPts[2], 0.84, v);
          ctx.strokeStyle = 'rgba(255, 232, 160, 0.6)';
          ctx.lineWidth = Math.max(1, 1.4 * cam.zoom * 0.5);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.stroke();
        }
      }

      // Roof cap
      fillPolygon(ctx, tPts, jadeRoof);
      strokeSketchPolygon(ctx, tPts, inkColor, Math.max(0.8, 1.0 * cam.zoom * 0.6), 10100 + tierIdx * 37, 0.6);

      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(0.8, 1.0 * cam.zoom * 0.6);
      sketchLine(ctx, tPts[1].x, tPts[1].y, bPts[1].x, bPts[1].y, 10101 + tierIdx, 0.5);
      sketchLine(ctx, tPts[2].x, tPts[2].y, bPts[2].x, bPts[2].y, 10102 + tierIdx, 0.5);
      sketchLine(ctx, tPts[3].x, tPts[3].y, bPts[3].x, bPts[3].y, 10103 + tierIdx, 0.5);
    };

    // Base plinth
    drawBox(0, totalH * 0.19, baseSize, baseSize * 0.82, 0);

    // 8 outward-flaring bamboo segments
    const segStart = totalH * 0.19;
    const segH = (totalH * 0.63) / 8;
    for (let i = 0; i < 8; i++) {
      const z0 = segStart + i * segH;
      const z1 = z0 + segH;
      const shrink = 1 - i * 0.032;
      drawBox(z0, z1, baseSize * 0.68 * shrink, baseSize * 0.8 * shrink, i + 1);
    }

    // Upper crown & spire
    const crownZ0 = segStart + segH * 8;
    const crownZ1 = totalH * 0.91;
    drawBox(crownZ0, crownZ1, baseSize * 0.34, baseSize * 0.24, 10);

    const spireBot = this.project(cx, cy, crownZ1, cam);
    const spireTop = this.project(cx, cy, totalH * 1.12, cam);
    ctx.strokeStyle = isNight ? '#ffd97d' : '#4a6b63';
    ctx.lineWidth = Math.max(1.8, 2.4 * cam.zoom * 0.6);
    ctx.beginPath();
    ctx.moveTo(spireBot.x, spireBot.y);
    ctx.lineTo(spireTop.x, spireTop.y);
    ctx.stroke();

    // Red/gold beacon at the tip
    const pulse = 0.55 + 0.45 * Math.sin(this.time * 4.2);
    ctx.fillStyle = isNight ? `rgba(255, 224, 128, ${pulse})` : '#d9534f';
    ctx.beginPath();
    ctx.arc(spireTop.x, spireTop.y, Math.max(2.2, 3.2 * cam.zoom * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  drawCar(ctx, item, cam, cosA, sinA, isNight) {
    const c = item.data;
    const sp = this.project(item.rx, item.ry, 1.4, cam);
    const dirRot = this.rotatePoint(c.vx, c.vy, cosA, sinA);
    const screenDx = (dirRot.rx - dirRot.ry) * COS30;
    const screenDy = (dirRot.rx + dirRot.ry) * SIN30;
    const ang = Math.atan2(screenDy, screenDx);

    const len = (c.isBus ? 8.8 : 5.4) * cam.zoom * 0.75;
    const wid = (c.isBus ? 3.8 : 3.0) * cam.zoom * 0.75;

    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(ang);

    // Night headlight cone
    if (isNight) {
      const grad = ctx.createLinearGradient(len * 0.4, 0, len * 2.6, 0);
      grad.addColorStop(0, 'rgba(255, 240, 175, 0.55)');
      grad.addColorStop(1, 'rgba(255, 240, 175, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(len * 0.4, -wid * 0.3);
      ctx.lineTo(len * 2.5, -wid * 1.1);
      ctx.lineTo(len * 2.5, wid * 1.1);
      ctx.lineTo(len * 0.4, wid * 0.3);
      ctx.closePath();
      ctx.fill();
    }

    // Shadow
    ctx.fillStyle = 'rgba(20, 18, 15, 0.28)';
    ctx.fillRect(-len * 0.5 + 1, -wid * 0.5 + 1.5, len, wid);

    // Body
    ctx.fillStyle = c.color;
    ctx.strokeStyle = isNight ? '#111624' : '#3a3028';
    ctx.lineWidth = Math.max(0.7, 0.9 * cam.zoom * 0.6);
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -wid * 0.5, len, wid, Math.max(1, wid * 0.3));
    ctx.fill();
    ctx.stroke();

    // Roof highlight
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-len * 0.24, -wid * 0.34, len * 0.46, wid * 0.68);

    // Taillights at night
    if (isNight) {
      ctx.fillStyle = '#ff5757';
      ctx.fillRect(-len * 0.52, -wid * 0.36, 1.5, wid * 0.72);
    }

    ctx.restore();
  }

  drawPedestrian(ctx, item, cam, isNight, isRain) {
    const p = item.data;
    const bob = Math.abs(Math.sin(p.phase)) * 1.4;
    const sp = this.project(item.rx, item.ry, bob, cam);
    const s = Math.max(0.55, cam.zoom * 0.68);

    // Shadow
    ctx.fillStyle = 'rgba(25, 20, 18, 0.22)';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y + 1.5 * s, 2.0 * s, 1.0 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = p.coatColor;
    ctx.beginPath();
    ctx.roundRect(sp.x - 1.3 * s, sp.y - 4.2 * s, 2.6 * s, 4.4 * s, 1.2 * s);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f2d3b8';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y - 5.2 * s, 1.35 * s, 0, Math.PI * 2);
    ctx.fill();

    // Colorful hand-drawn umbrella when raining!
    if (isRain) {
      ctx.fillStyle = p.umbrellaColor;
      ctx.strokeStyle = isNight ? '#151b2b' : '#3a2f28';
      ctx.lineWidth = Math.max(0.6, 0.8 * s);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y - 6.8 * s, 3.6 * s, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  drawLandmarkLabels(ctx, city, cam, cosA, sinA, isNight) {
    if (cam.zoom < 0.7) return;
    ctx.save();
    ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';

    for (const b of city.buildings) {
      if (!b.name) continue;
      let cx = 0, cy = 0;
      for (const p of b.polygon) {
        cx += p.x;
        cy += p.y;
      }
      cx /= b.polygon.length;
      cy /= b.polygon.length;

      const topZ = b.special === 'taipei101' ? b.height * 1.15 : b.height + 10;
      const sp = this.worldToScreen(cx, cy, topZ, cam, cosA, sinA);

      const textW = ctx.measureText(b.name).width;
      const padX = 8;
      const boxW = textW + padX * 2;
      const boxH = 20;

      ctx.fillStyle = isNight ? 'rgba(18, 28, 48, 0.82)' : 'rgba(252, 248, 240, 0.86)';
      ctx.strokeStyle = isNight ? 'rgba(255, 218, 130, 0.5)' : 'rgba(74, 61, 48, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sp.x - boxW / 2, sp.y - boxH - 4, boxW, boxH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isNight ? '#ffe6a8' : '#2e251d';
      ctx.fillText(b.name, sp.x, sp.y - 10);
    }
    ctx.restore();
  }

  drawFireworks(ctx, sim, cam, cosA, sinA) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const r of sim.rockets) {
      const sp = this.worldToScreen(r.x, r.y, r.z, cam, cosA, sinA);
      const tail = this.worldToScreen(r.x - r.vx * 0.08, r.y - r.vy * 0.08, r.z - r.vz * 0.08, cam, cosA, sinA);
      ctx.strokeStyle = r.palette[0];
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();
    }

    for (const s of sim.sparks) {
      const alpha = Math.max(0, Math.min(1, s.life / s.maxLife));
      const sp = this.worldToScreen(s.x, s.y, s.z, cam, cosA, sinA);
      const prev = this.worldToScreen(s.x - s.vx * 0.05, s.y - s.vy * 0.05, s.z - s.vz * 0.05, cam, cosA, sinA);

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.2, s.size * alpha);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();

      // Spark tip dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(0.8, s.size * 0.55 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawWeatherOverlay(ctx, sim, isNight) {
    // Rain ripples
    if (sim.ripples.length > 0) {
      ctx.save();
      for (const rp of sim.ripples) {
        ctx.strokeStyle = isNight
          ? `rgba(170, 208, 255, ${rp.alpha * 0.6})`
          : `rgba(105, 130, 158, ${rp.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (sim.particles.length === 0) return;

    ctx.save();
    for (const pt of sim.particles) {
      if (pt.type === 'rain') {
        ctx.strokeStyle = isNight ? 'rgba(180, 212, 255, 0.45)' : 'rgba(92, 118, 148, 0.48)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - 3.6, pt.y + pt.len);
        ctx.stroke();
      } else if (pt.type === 'snow') {
        ctx.fillStyle = isNight ? 'rgba(235, 245, 255, 0.85)' : 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Sakura petals & Autumn leaves
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
