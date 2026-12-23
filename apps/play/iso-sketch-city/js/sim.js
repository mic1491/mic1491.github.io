// Dynamic city life simulation: cars, pedestrians, seasonal weather & NYE fireworks

import { mulberry32 } from './sketch.js';

const CAR_COLORS = [
  '#f4c430', // Taiwan yellow taxi!
  '#f4c430',
  '#d95d47', // terracotta red
  '#4e87a0', // dusty blue
  '#6ea07f', // sage mint
  '#e8dcc8', // warm cream
  '#7b6c8d', // muted plum
  '#e3934f', // tangerine
];

const UMBRELLA_COLORS = ['#d95d47', '#4e87a0', '#e6b84c', '#7c6599', '#5a9978', '#d97a98'];
const PERSON_COLORS = ['#3d4a5c', '#8c4f43', '#496e5b', '#7a5c3c', '#5b4b73', '#b36b4b'];

function buildSegments(roads, allowedTypes) {
  const segs = [];
  for (const r of roads) {
    if (!allowedTypes.includes(r.type)) continue;
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 6) continue;
      segs.push({ a, b, len, width: r.width, type: r.type });
    }
  }
  return segs;
}

export class CitySimulation {
  constructor() {
    this.cars = [];
    this.pedestrians = [];
    this.particles = [];
    this.ripples = [];
    this.rockets = [];
    this.sparks = [];
    this.carSegs = [];
    this.pedSegs = [];
    this.fireworkAnchor = { x: 0, y: 0, z: 120 };
    this.fireworkCooldown = 0;
    this.nyeSeconds = 0; // counts from 23:59:55 -> 00:00:xx
  }

  resetForCity(city) {
    const rng = mulberry32(424242);
    this.carSegs = buildSegments(city.roads, ['primary', 'secondary', 'residential']);
    this.pedSegs = buildSegments(city.roads, ['footway', 'primary', 'secondary']);
    this.cars = [];
    this.pedestrians = [];
    this.particles = [];
    this.ripples = [];
    this.rockets = [];
    this.sparks = [];

    // Find tallest landmark as fireworks anchor
    let best = { x: 0, y: 0, z: 95 };
    for (const b of city.buildings) {
      if (b.height > best.z || b.special === 'taipei101') {
        let cx = 0, cy = 0;
        for (const p of b.polygon) {
          cx += p.x;
          cy += p.y;
        }
        cx /= b.polygon.length;
        cy /= b.polygon.length;
        best = { x: cx, y: cy, z: b.height };
        if (b.special === 'taipei101') break;
      }
    }
    this.fireworkAnchor = best;

    // Spawn cars
    const carCount = Math.min(34, Math.max(10, Math.floor(this.carSegs.length * 1.4)));
    for (let i = 0; i < carCount && this.carSegs.length > 0; i++) {
      const seg = this.carSegs[Math.floor(rng() * this.carSegs.length)];
      const dir = rng() > 0.5 ? 1 : -1;
      const isBus = rng() > 0.88;
      this.cars.push({
        seg,
        t: rng(),
        dir,
        speed: (isBus ? 11 : 15 + rng() * 14), // meters/sec
        color: isBus ? '#4c7c6b' : CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)],
        isBus,
        laneOffset: (seg.width * 0.22) * dir,
      });
    }

    // Spawn pedestrians
    const pedCount = Math.min(48, Math.max(16, Math.floor(this.pedSegs.length * 1.8)));
    for (let i = 0; i < pedCount && this.pedSegs.length > 0; i++) {
      const seg = this.pedSegs[Math.floor(rng() * this.pedSegs.length)];
      const side = rng() > 0.5 ? 1 : -1;
      const sidewalkOffset = seg.type === 'footway'
        ? (rng() - 0.5) * 2.2
        : (seg.width * 0.54 + 1.2) * side;
      this.pedestrians.push({
        seg,
        t: rng(),
        dir: rng() > 0.5 ? 1 : -1,
        speed: 2.2 + rng() * 2.1,
        offset: sidewalkOffset,
        phase: rng() * Math.PI * 2,
        coatColor: PERSON_COLORS[Math.floor(rng() * PERSON_COLORS.length)],
        umbrellaColor: UMBRELLA_COLORS[Math.floor(rng() * UMBRELLA_COLORS.length)],
      });
    }
  }

  resetNYEClock() {
    this.nyeSeconds = 0;
    this.rockets = [];
    this.sparks = [];
    this.fireworkCooldown = 0.2;
  }

  getNYEClockString() {
    // Starts at 23:59:55 and counts up past midnight!
    const total = Math.floor(this.nyeSeconds);
    if (total < 5) {
      const sec = 55 + total;
      return `23:59:${String(sec).padStart(2, '0')}`;
    }
    const after = total - 5;
    const mins = Math.floor(after / 60) % 60;
    const secs = after % 60;
    return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  update(dt, season, weather, viewportW, viewportH) {
    const clampedDt = Math.min(dt, 0.05);

    // 1. Update cars
    for (const c of this.cars) {
      const step = (c.speed * clampedDt) / c.seg.len;
      c.t += step * c.dir;
      if (c.t >= 1 || c.t <= 0) {
        // Pick a connected or random segment
        const endpoint = c.t >= 1 ? c.seg.b : c.seg.a;
        const candidates = this.carSegs.filter(
          (s) =>
            s !== c.seg &&
            (Math.hypot(s.a.x - endpoint.x, s.a.y - endpoint.y) < 12 ||
              Math.hypot(s.b.x - endpoint.x, s.b.y - endpoint.y) < 12)
        );
        if (candidates.length > 0) {
          const next = candidates[Math.floor(Math.random() * candidates.length)];
          const startAtA = Math.hypot(next.a.x - endpoint.x, next.a.y - endpoint.y) < 12;
          c.seg = next;
          c.t = startAtA ? 0.02 : 0.98;
          c.dir = startAtA ? 1 : -1;
          c.laneOffset = next.width * 0.22 * c.dir;
        } else {
          c.dir *= -1;
          c.t = Math.max(0.01, Math.min(0.99, c.t));
          c.laneOffset = c.seg.width * 0.22 * c.dir;
        }
      }
      const dx = c.seg.b.x - c.seg.a.x;
      const dy = c.seg.b.y - c.seg.a.y;
      const nx = -dy / c.seg.len;
      const ny = dx / c.seg.len;
      c.x = c.seg.a.x + dx * c.t + nx * c.laneOffset;
      c.y = c.seg.a.y + dy * c.t + ny * c.laneOffset;
      c.vx = (dx / c.seg.len) * c.dir;
      c.vy = (dy / c.seg.len) * c.dir;
    }

    // 2. Update pedestrians
    for (const p of this.pedestrians) {
      const step = (p.speed * clampedDt) / p.seg.len;
      p.t += step * p.dir;
      p.phase += clampedDt * 8.5;
      if (p.t >= 1 || p.t <= 0) {
        p.dir *= -1;
        p.t = Math.max(0.02, Math.min(0.98, p.t));
      }
      const dx = p.seg.b.x - p.seg.a.x;
      const dy = p.seg.b.y - p.seg.a.y;
      const nx = -dy / p.seg.len;
      const ny = dx / p.seg.len;
      p.x = p.seg.a.x + dx * p.t + nx * p.offset;
      p.y = p.seg.a.y + dy * p.t + ny * p.offset;
    }

    // 3. Weather & seasonal ambient particles (in screen space)
    this.updateWeatherParticles(clampedDt, season, weather, viewportW, viewportH);

    // 4. NYE Fireworks (in world 3D space!)
    if (weather === 'nye') {
      this.nyeSeconds += clampedDt;
      this.updateFireworks(clampedDt);
    } else if (this.rockets.length > 0 || this.sparks.length > 0) {
      this.updateFireworks(clampedDt, false);
    }
  }

  updateWeatherParticles(dt, season, weather, w, h) {
    let targetType = null;
    let maxCount = 0;

    if (weather === 'rain') {
      targetType = 'rain';
      maxCount = 130;
    } else if (season === 'spring') {
      targetType = 'sakura';
      maxCount = 46;
    } else if (season === 'autumn') {
      targetType = 'leaf';
      maxCount = 42;
    } else if (season === 'winter') {
      targetType = 'snow';
      maxCount = 85;
    }

    // Trim or clear mismatched particles
    if (!targetType) {
      this.particles.length = 0;
      this.ripples.length = 0;
      return;
    }

    if (this.particles.length > 0 && this.particles[0].type !== targetType) {
      this.particles.length = 0;
      this.ripples.length = 0;
    }

    while (this.particles.length < maxCount) {
      this.particles.push(this.spawnParticle(targetType, w, h, true));
    }

    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.type === 'rain') {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.y > h + 20 || pt.x < -30) {
          if (Math.random() < 0.25 && this.ripples.length < 28) {
            this.ripples.push({
              x: Math.random() * w,
              y: Math.random() * h,
              r: 1,
              maxR: 10 + Math.random() * 14,
              alpha: 0.45,
            });
          }
          this.particles[i] = this.spawnParticle('rain', w, h, false);
        }
      } else {
        pt.x += (pt.vx + Math.sin(pt.age * pt.freq + pt.phase) * pt.sway) * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        if (pt.y > h + 20 || pt.x > w + 40 || pt.x < -40) {
          this.particles[i] = this.spawnParticle(targetType, w, h, false);
        }
      }
    }

    // Update rain ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 26;
      rp.alpha -= dt * 0.7;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        this.ripples.splice(i, 1);
      }
    }
  }

  spawnParticle(type, w, h, initial) {
    const x = Math.random() * (w + 160) - 40;
    const y = initial ? Math.random() * h : -15 - Math.random() * 40;
    if (type === 'rain') {
      return {
        type: 'rain',
        x,
        y,
        vx: -145 - Math.random() * 45,
        vy: 560 + Math.random() * 180,
        len: 12 + Math.random() * 10,
        age: 0,
      };
    }
    if (type === 'sakura') {
      const colors = ['#f7b7c9', '#fad4df', '#f29cb7', '#ffe6ee'];
      return {
        type: 'sakura',
        x,
        y,
        vx: 14 + Math.random() * 18,
        vy: 28 + Math.random() * 24,
        sway: 22 + Math.random() * 16,
        freq: 1.5 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        size: 3.2 + Math.random() * 2.4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        age: 0,
      };
    }
    if (type === 'leaf') {
      const colors = ['#d66733', '#e09638', '#b8422a', '#e8b648'];
      return {
        type: 'leaf',
        x,
        y,
        vx: 18 + Math.random() * 22,
        vy: 34 + Math.random() * 26,
        sway: 26 + Math.random() * 18,
        freq: 1.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        size: 4 + Math.random() * 2.8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4.2,
        color: colors[Math.floor(Math.random() * colors.length)],
        age: 0,
      };
    }
    return {
      type: 'snow',
      x,
      y,
      vx: -8 + Math.random() * 16,
      vy: 26 + Math.random() * 26,
      sway: 14 + Math.random() * 12,
      freq: 1.2 + Math.random() * 1.0,
      phase: Math.random() * Math.PI * 2,
      size: 2.0 + Math.random() * 2.4,
      rot: 0,
      vrot: 0,
      color: '#ffffff',
      age: 0,
    };
  }

  updateFireworks(dt, spawnNew = true) {
    if (spawnNew) {
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        const a = this.fireworkAnchor;
        const spread = 58;
        const palettes = [
          ['#ffd86b', '#ff9f43', '#fff4cc'],
          ['#ff6b9d', '#ffb8d0', '#ffe3ec'],
          ['#54e3c2', '#7cf2ff', '#d4fffa'],
          ['#ff6348', '#ffa502', '#ffdd59'],
          ['#c586ff', '#ff85d0', '#ffe5f8'],
        ];
        const pal = palettes[Math.floor(Math.random() * palettes.length)];
        // Launch either from 101 flanks or around tower peak
        const angle = Math.random() * Math.PI * 2;
        const dist = 12 + Math.random() * spread;
        this.rockets.push({
          x: a.x + Math.cos(angle) * (dist * 0.45),
          y: a.y + Math.sin(angle) * (dist * 0.45),
          z: Math.max(40, a.z * (0.45 + Math.random() * 0.45)),
          vx: Math.cos(angle) * (12 + Math.random() * 18),
          vy: Math.sin(angle) * (12 + Math.random() * 18),
          vz: 75 + Math.random() * 48,
          fuse: 0.55 + Math.random() * 0.45,
          palette: pal,
        });
        this.fireworkCooldown = this.nyeSeconds >= 5 ? 0.28 + Math.random() * 0.35 : 0.75 + Math.random() * 0.5;
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.vz -= 28 * dt;
      r.fuse -= dt;
      if (r.fuse <= 0) {
        // Burst into radial hand-drawn sparkler ring!
        const count = 34 + Math.floor(Math.random() * 20);
        for (let k = 0; k < count; k++) {
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const spd = 28 + Math.random() * 46;
          this.sparks.push({
            x: r.x,
            y: r.y,
            z: r.z,
            vx: Math.sin(phi) * Math.cos(theta) * spd,
            vy: Math.sin(phi) * Math.sin(theta) * spd,
            vz: Math.cos(phi) * spd,
            life: 1.0 + Math.random() * 0.65,
            maxLife: 1.65,
            color: r.palette[k % r.palette.length],
            size: 1.8 + Math.random() * 1.6,
          });
        }
        this.rockets.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vx *= 0.97;
      s.vy *= 0.97;
      s.vz = s.vz * 0.97 - 26 * dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }
  }
}
