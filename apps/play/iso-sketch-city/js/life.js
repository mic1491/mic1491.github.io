// Three.js 3D Living City Actors (Cars, Cyclists, Pedestrians, Canal Boats, Ice Skaters)
// + 2D Weather & 3D-Projected NYE Fireworks Overlay

import * as THREE from 'three';
import { mulberry32 } from './sketch.js';

const CAR_COLORS = [0xf2c230, 0xf2c230, 0x456e9c, 0xc95a46, 0xeae5db, 0x5c8c72, 0x7a6a8a];
const COAT_COLORS = [0x3d4b5e, 0x8f4e42, 0x4b705c, 0x7d5d3b, 0x5d4c75, 0xb56d4c];
const UMBRELLA_COLORS = [0xd45a46, 0x497e99, 0xe3b448, 0x7a6296, 0x569473, 0xd47694];

function buildSegments(roads, types) {
  const segs = [];
  for (const r of roads) {
    if (!types.includes(r.type)) continue;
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

function makeCarMesh(color, isNight) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color });
  const cabinMat = new THREE.MeshLambertMaterial({ color: 0xeaf2f5 });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x2a2726 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 2.1), bodyMat);
  body.position.y = 0.85;
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 1.8), cabinMat);
  cabin.position.set(-0.2, 1.8, 0);
  g.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.82), bodyMat);
  roof.position.set(-0.2, 2.3, 0);
  g.add(roof);

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 8);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-1.3, 1.3]) {
    for (const wz of [-1.0, 1.0]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.42, wz);
      g.add(w);
    }
  }

  if (isNight) {
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 6.2, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe69c, transparent: true, opacity: 0.24, depthWrite: false })
    );
    head.rotation.z = Math.PI / 2;
    head.position.set(5.2, 0.7, 0);
    g.add(head);

    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.38, 1.6),
      new THREE.MeshBasicMaterial({ color: 0xff5252 })
    );
    tail.position.set(-2.22, 0.85, 0);
    g.add(tail);
  }

  return g;
}

function makeCyclistMesh(coatColor) {
  const g = new THREE.Group();
  const dark = new THREE.MeshLambertMaterial({ color: 0x2c2a29 });
  const wheelGeo = new THREE.TorusGeometry(0.45, 0.08, 6, 12);
  for (const wx of [-0.65, 0.65]) {
    const w = new THREE.Mesh(wheelGeo, dark);
    w.position.set(wx, 0.45, 0);
    g.add(w);
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.12), dark);
  frame.position.set(0, 0.85, 0);
  g.add(frame);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 1.0, 6),
    new THREE.MeshLambertMaterial({ color: coatColor })
  );
  torso.position.set(-0.1, 1.45, 0);
  torso.rotation.z = -0.25;
  g.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 8, 8),
    new THREE.MeshLambertMaterial({ color: 0xf2d1b3 })
  );
  head.position.set(0.05, 2.15, 0);
  g.add(head);

  return g;
}

function makePedestrianMesh(coatColor, umbrellaColor, isRain) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.34, 1.2, 6),
    new THREE.MeshLambertMaterial({ color: coatColor })
  );
  body.position.y = 0.7;
  g.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 8, 8),
    new THREE.MeshLambertMaterial({ color: 0xf2d1b3 })
  );
  head.position.y = 1.55;
  g.add(head);

  if (isRain) {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.1, 4),
      new THREE.MeshLambertMaterial({ color: 0x3b3430 })
    );
    stick.position.set(0.15, 1.85, 0);
    g.add(stick);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 0.42, 8),
      new THREE.MeshLambertMaterial({ color: umbrellaColor })
    );
    canopy.position.set(0.15, 2.4, 0);
    g.add(canopy);
  }

  return g;
}

function makeCanalBoatMesh(isKingsDay) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 1.1, 3.0),
    new THREE.MeshLambertMaterial({ color: 0x5c4232 })
  );
  hull.position.y = 0.25;
  g.add(hull);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.25, 2.4),
    new THREE.MeshLambertMaterial({ color: 0xc9a882 })
  );
  deck.position.y = 0.82;
  g.add(deck);

  // Miniature passengers on deck (wearing bright orange on King's Day!)
  for (let i = -2; i <= 2; i += 1.4) {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.9, 6),
      new THREE.MeshLambertMaterial({ color: isKingsDay ? 0xff731d : COAT_COLORS[Math.abs(Math.round(i * 3)) % COAT_COLORS.length] })
    );
    p.position.set(i, 1.35, (i % 2 === 0 ? 0.45 : -0.45));
    g.add(p);
  }
  return g;
}

export class PocketCityLife {
  constructor() {
    this.group = new THREE.Group();
    this.cars = [];
    this.cyclists = [];
    this.peds = [];
    this.boats = [];
    this.skaters = [];
    this.carSegs = [];
    this.pedSegs = [];

    // 2D Weather & Fireworks state
    this.particles = [];
    this.rockets = [];
    this.sparks = [];
    this.fireworkAnchor = new THREE.Vector3(58, 118, -44);
    this.fireworkCooldown = 0;
    this.nyeSeconds = 0;
  }

  rebuild(city, { isNight, isRain, isFrozen, isKingsDay }) {
    // Dispose & clear old group
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.cars = [];
    this.cyclists = [];
    this.peds = [];
    this.boats = [];
    this.skaters = [];

    const rng = mulberry32(20261122);
    this.carSegs = buildSegments(city.roads, ['primary', 'secondary', 'residential']);
    this.pedSegs = buildSegments(city.roads, ['footway', 'primary', 'secondary']);

    // Find tallest landmark for NYE fireworks anchor
    let bestAnchor = new THREE.Vector3(0, 65, 0);
    for (const b of city.buildings) {
      if (b.special === 'taipei101' || b.height > bestAnchor.y) {
        bestAnchor = new THREE.Vector3(b.cx || 0, b.height * 1.08, b.cy || 0);
        if (b.special === 'taipei101') break;
      }
    }
    this.fireworkAnchor = bestAnchor;

    // 1. Spawn Cars
    const carCount = Math.min(18, Math.max(6, Math.floor(this.carSegs.length * 1.6)));
    for (let i = 0; i < carCount && this.carSegs.length > 0; i++) {
      const seg = this.carSegs[Math.floor(rng() * this.carSegs.length)];
      const dir = rng() > 0.5 ? 1 : -1;
      const mesh = makeCarMesh(CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)], isNight);
      this.group.add(mesh);
      this.cars.push({
        mesh,
        seg,
        t: rng(),
        dir,
        speed: 12 + rng() * 10,
        laneOffset: seg.width * 0.24 * dir,
      });
    }

    // 2. Spawn Cyclists
    const bikeCount = city.key === 'amsterdam' ? 14 : 6;
    for (let i = 0; i < bikeCount && this.carSegs.length > 0; i++) {
      const seg = this.carSegs[Math.floor(rng() * this.carSegs.length)];
      const dir = rng() > 0.5 ? 1 : -1;
      const coat = isKingsDay ? 0xff731d : COAT_COLORS[Math.floor(rng() * COAT_COLORS.length)];
      const mesh = makeCyclistMesh(coat);
      this.group.add(mesh);
      this.cyclists.push({
        mesh,
        seg,
        t: rng(),
        dir,
        speed: 7.5 + rng() * 4.5,
        laneOffset: seg.width * 0.42 * dir,
      });
    }

    // 3. Spawn Pedestrians
    const pedCount = isKingsDay ? 38 : 26;
    for (let i = 0; i < pedCount && this.pedSegs.length > 0; i++) {
      const seg = this.pedSegs[Math.floor(rng() * this.pedSegs.length)];
      const side = rng() > 0.5 ? 1 : -1;
      const coat = isKingsDay && rng() < 0.78
        ? 0xff731d
        : COAT_COLORS[Math.floor(rng() * COAT_COLORS.length)];
      const umb = UMBRELLA_COLORS[Math.floor(rng() * UMBRELLA_COLORS.length)];
      const mesh = makePedestrianMesh(coat, umb, isRain);
      this.group.add(mesh);
      this.peds.push({
        mesh,
        seg,
        t: rng(),
        dir: rng() > 0.5 ? 1 : -1,
        speed: 2.2 + rng() * 1.8,
        offset: seg.type === 'footway' ? (rng() - 0.5) * 1.8 : (seg.width * 0.56 + 1.1) * side,
        phase: rng() * Math.PI * 2,
      });
    }

    // 4. Canal Boats OR Ice Skaters (Amsterdam!)
    if (city.hasCanalBoats) {
      if (isFrozen) {
        // Animated ice skaters gliding on the frozen canal!
        for (let i = 0; i < 14; i++) {
          const coat = COAT_COLORS[Math.floor(rng() * COAT_COLORS.length)];
          const mesh = makePedestrianMesh(coat, 0, false);
          this.group.add(mesh);
          this.skaters.push({
            mesh,
            cx: 28 + rng() * 88,
            cz: 12 + (rng() - 0.5) * 26,
            rx: 8 + rng() * 16,
            rz: 4 + rng() * 8,
            angle: rng() * Math.PI * 2,
            speed: (0.6 + rng() * 0.7) * (rng() > 0.5 ? 1 : -1),
          });
        }
      } else {
        // Canal boats gliding along Herengracht!
        for (let i = 0; i < 4; i++) {
          const mesh = makeCanalBoatMesh(isKingsDay);
          this.group.add(mesh);
          this.boats.push({
            mesh,
            x: -110 + i * 65,
            z: 12 + (i % 2 === 0 ? -8 : 8),
            dir: i % 2 === 0 ? 1 : -1,
            speed: 4.5 + rng() * 2.5,
          });
        }
      }
    }
  }

  resetNYEClock() {
    this.nyeSeconds = 0;
    this.rockets = [];
    this.sparks = [];
    this.fireworkCooldown = 0.25;
  }

  getNYEClockString() {
    const total = Math.floor(this.nyeSeconds);
    if (total < 5) return `23:59:${String(55 + total).padStart(2, '0')}`;
    const after = total - 5;
    return `00:${String(Math.floor(after / 60) % 60).padStart(2, '0')}:${String(after % 60).padStart(2, '0')}`;
  }

  update(dt, { season, isRain, isFireworks, paused, intersections = [], trafficLights = [] }, w, h) {
    if (paused) return;
    const cdt = Math.min(dt, 0.05);

    // 1. Traffic signal cycle (EW green 7.5s <-> NS green 7.5s)
    this.signalTimer = (this.signalTimer || 0) + cdt;
    const ewGreen = Math.floor(this.signalTimer / 7.5) % 2 === 0;
    for (const tl of trafficLights) {
      const isGreen = tl.axis === 'ew' ? ewGreen : !ewGreen;
      tl.redMat.color.setHex(isGreen ? 0x421c1c : 0xff4d4d);
      tl.greenMat.color.setHex(isGreen ? 0x3be682 : 0x1a3d2a);
    }

    const shouldStopAtRed = (a) => {
      if (intersections.length === 0) return false;
      const dx = a.seg.b.x - a.seg.a.x;
      const dy = a.seg.b.y - a.seg.a.y;
      const isEW = Math.abs(dx) > Math.abs(dy);
      // If green for this axis, go!
      if ((isEW && ewGreen) || (!isEW && !ewGreen)) return false;

      const cx = a.seg.a.x + dx * a.t;
      const cz = a.seg.a.y + dy * a.t;
      const vx = (dx / a.seg.len) * a.dir;
      const vz = (dy / a.seg.len) * a.dir;

      for (const ix of intersections) {
        const toIxX = ix.x - cx;
        const toIxZ = ix.z - cz;
        const forwardDist = toIxX * vx + toIxZ * vz;
        const lateralDist = Math.abs(toIxX * -vz + toIxZ * vx);
        const stopLine = (isEW ? ix.vw : ix.hw) + 5.8;
        if (lateralDist < 5 && forwardDist > stopLine - 2.5 && forwardDist < stopLine + 5.5) {
          return true;
        }
      }
      return false;
    };

    const advanceOnSegs = (list, segPool, yHeight, bob = false, obeyLights = false) => {
      for (const a of list) {
        const stopped = obeyLights && shouldStopAtRed(a);
        if (!stopped) {
          a.t += ((a.speed * cdt) / a.seg.len) * a.dir;
          if (a.t >= 1 || a.t <= 0) {
            const endPt = a.t >= 1 ? a.seg.b : a.seg.a;
            const nextOpts = segPool.filter(
              (s) => s !== a.seg && (Math.hypot(s.a.x - endPt.x, s.a.y - endPt.y) < 10 || Math.hypot(s.b.x - endPt.x, s.b.y - endPt.y) < 10)
            );
            if (nextOpts.length > 0) {
              const next = nextOpts[Math.floor(Math.random() * nextOpts.length)];
              const fromA = Math.hypot(next.a.x - endPt.x, next.a.y - endPt.y) < 10;
              a.seg = next;
              a.t = fromA ? 0.02 : 0.98;
              a.dir = fromA ? 1 : -1;
            } else {
              a.dir *= -1;
              a.t = Math.max(0.02, Math.min(0.98, a.t));
            }
          }
        }

        const dx = a.seg.b.x - a.seg.a.x;
        const dy = a.seg.b.y - a.seg.a.y;
        const nx = -dy / a.seg.len;
        const ny = dx / a.seg.len;
        const off = a.laneOffset !== undefined ? a.laneOffset : a.offset;
        const x = a.seg.a.x + dx * a.t + nx * off;
        const z = a.seg.a.y + dy * a.t + ny * off;
        let y = yHeight;
        if (bob && !stopped) {
          a.phase += cdt * 9;
          y += Math.abs(Math.sin(a.phase)) * 0.25;
        }
        a.mesh.position.set(x, y, z);
        a.mesh.rotation.y = -Math.atan2(dy * a.dir, dx * a.dir);
      }
    };

    advanceOnSegs(this.cars, this.carSegs, 0.34, false, true);
    advanceOnSegs(this.cyclists, this.carSegs, 0.34, false, true);
    advanceOnSegs(this.peds, this.pedSegs, 0.32, true, false);

    // Canal boats
    for (const b of this.boats) {
      b.x += b.speed * b.dir * cdt;
      if (b.x > 125) b.x = -125;
      if (b.x < -125) b.x = 125;
      b.mesh.position.set(b.x, 0.14, b.z);
      b.mesh.rotation.y = b.dir > 0 ? 0 : Math.PI;
    }

    // Ice skaters
    for (const sk of this.skaters) {
      sk.angle += sk.speed * cdt;
      const x = sk.cx + Math.cos(sk.angle) * sk.rx;
      const z = sk.cz + Math.sin(sk.angle) * sk.rz;
      const vx = -Math.sin(sk.angle) * sk.rx * sk.speed;
      const vz = Math.cos(sk.angle) * sk.rz * sk.speed;
      sk.mesh.position.set(x, 0.14, z);
      sk.mesh.rotation.y = -Math.atan2(vz, vx);
      sk.mesh.rotation.z = Math.sin(sk.angle * 2) * 0.14; // skating lean!
    }

    // 2D Weather particles (suppress daytime sakura petals during NYE fireworks!)
    this.updateWeather(cdt, isFireworks ? 'summer' : season, isRain, w, h);

    // 3D Fireworks
    if (isFireworks) {
      this.nyeSeconds += cdt;
      this.updateFireworks(cdt, true);
    } else if (this.rockets.length > 0 || this.sparks.length > 0) {
      this.updateFireworks(cdt, false);
    }
  }

  updateWeather(dt, season, isRain, w, h) {
    let type = null;
    let count = 0;
    if (isRain) {
      type = 'rain';
      count = 135;
    } else if (season === 'spring') {
      type = 'sakura';
      count = 36;
    } else if (season === 'autumn') {
      type = 'leaf';
      count = 32;
    } else if (season === 'winter') {
      type = 'snow';
      count = 65;
    }

    if (!type) {
      this.particles.length = 0;
      return;
    }
    if (this.particles.length > 0 && this.particles[0].type !== type) {
      this.particles.length = 0;
    }
    while (this.particles.length < count) {
      this.particles.push(this.spawnWeatherParticle(type, w, h, true));
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.age += dt;
      if (p.type === 'rain') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > h + 20 || p.x < -30) {
          this.particles[i] = this.spawnWeatherParticle('rain', w, h, false);
        }
      } else {
        p.x += (p.vx + Math.sin(p.age * p.freq + p.phase) * p.sway) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.y > h + 20 || p.x > w + 40 || p.x < -40) {
          this.particles[i] = this.spawnWeatherParticle(type, w, h, false);
        }
      }
    }
  }

  spawnWeatherParticle(type, w, h, initial) {
    const x = Math.random() * (w + 140) - 30;
    const y = initial ? Math.random() * h : -15 - Math.random() * 40;
    if (type === 'rain') {
      return { type, x, y, vx: -135 - Math.random() * 45, vy: 560 + Math.random() * 160, len: 13 + Math.random() * 10, age: 0 };
    }
    const palette = type === 'sakura'
      ? ['#f5b4c8', '#fad2df', '#f09ab6']
      : type === 'leaf'
        ? ['#d66733', '#e09638', '#b8422a']
        : ['#ffffff'];
    return {
      type,
      x,
      y,
      vx: type === 'snow' ? -8 + Math.random() * 16 : 16 + Math.random() * 18,
      vy: 26 + Math.random() * 24,
      sway: 18 + Math.random() * 14,
      freq: 1.5 + Math.random(),
      phase: Math.random() * Math.PI * 2,
      size: type === 'snow' ? 2 + Math.random() * 2 : 3.4 + Math.random() * 2.2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 3.5,
      color: palette[Math.floor(Math.random() * palette.length)],
      age: 0,
    };
  }

  updateFireworks(dt, spawnNew) {
    if (spawnNew) {
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        const a = this.fireworkAnchor;
        const pals = [
          ['#ffd86b', '#ff9f43', '#fff4cc'],
          ['#ff6b9d', '#ffb8d0', '#ffe3ec'],
          ['#54e3c2', '#7cf2ff', '#d4fffa'],
          ['#c586ff', '#ff85d0', '#ffe5f8'],
        ];
        const pal = pals[Math.floor(Math.random() * pals.length)];
        const ang = Math.random() * Math.PI * 2;
        const r = 6 + Math.random() * 28;
        this.rockets.push({
          x: a.x + Math.cos(ang) * r,
          y: Math.max(35, a.y * (0.55 + Math.random() * 0.45)),
          z: a.z + Math.sin(ang) * r,
          vx: Math.cos(ang) * (8 + Math.random() * 14),
          vy: 42 + Math.random() * 34,
          vz: Math.sin(ang) * (8 + Math.random() * 14),
          fuse: 0.45 + Math.random() * 0.45,
          pal,
        });
        this.fireworkCooldown = this.nyeSeconds >= 5 ? 0.28 + Math.random() * 0.3 : 0.7;
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.vy -= 20 * dt;
      r.fuse -= dt;
      if (r.fuse <= 0) {
        const count = 38;
        for (let k = 0; k < count; k++) {
          const th = Math.random() * Math.PI * 2;
          const ph = Math.acos(2 * Math.random() - 1);
          const spd = 22 + Math.random() * 34;
          this.sparks.push({
            x: r.x, y: r.y, z: r.z,
            vx: Math.sin(ph) * Math.cos(th) * spd,
            vy: Math.cos(ph) * spd,
            vz: Math.sin(ph) * Math.sin(th) * spd,
            life: 1.15 + Math.random() * 0.65,
            maxLife: 1.8,
            color: r.pal[k % r.pal.length],
            size: 2.8 + Math.random() * 1.8,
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
      s.vx *= 0.96;
      s.vy = s.vy * 0.96 - 18 * dt;
      s.vz *= 0.96;
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }

  renderOverlay(ctx, camera, w, h, isNight) {
    ctx.clearRect(0, 0, w, h);

    // 1. Weather particles
    for (const p of this.particles) {
      if (p.type === 'rain') {
        ctx.strokeStyle = isNight ? 'rgba(180, 214, 255, 0.45)' : 'rgba(84, 112, 140, 0.46)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 3.4, p.y + p.len);
        ctx.stroke();
      } else if (p.type === 'snow') {
        ctx.fillStyle = isNight ? 'rgba(235, 245, 255, 0.85)' : 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. 3D-projected NYE Fireworks!
    if (this.rockets.length === 0 && this.sparks.length === 0) return;

    const proj = (x, y, z) => {
      const v = new THREE.Vector3(x, y, z).project(camera);
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
    };

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rockets) {
      const a = proj(r.x, r.y, r.z);
      const b = proj(r.x - r.vx * 0.08, r.y - r.vy * 0.08, r.z - r.vz * 0.08);
      ctx.strokeStyle = r.pal[0];
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
    }

    for (const s of this.sparks) {
      const alpha = Math.max(0, Math.min(1, s.life / s.maxLife));
      const a = proj(s.x, s.y, s.z);
      const b = proj(s.x - s.vx * 0.06, s.y - s.vy * 0.06, s.z - s.vz * 0.06);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.2, s.size * alpha);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(a.x, a.y, Math.max(0.8, s.size * 0.5 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
