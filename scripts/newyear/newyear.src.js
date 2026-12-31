// 跨年倒數和煙火（three.js）。由 scripts/newyear/newyear.src.js 打包成 apps/newyear.js
// 剩 60 秒：下方小倒數；剩 30 秒：全螢幕大數字；0 秒：煙火 20 秒＋HAPPY NEW YEAR
import { WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, ShaderMaterial, Points, AdditiveBlending, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, Color } from 'three';

const SHOW = 20, FADE = 1.2;
const COLORS = ['#ff4d6d', '#ffd166', '#4cc9f0', '#80ed99', '#c77dff', '#ff9f1c', '#ffffff', '#ff70a6'];
const FONT = '900 {}px "Arial Black", Inter, system-ui, sans-serif';
const rnd = (a, b) => a + Math.random() * (b - a);

export function startNewYear(at, year) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const left = () => (at - Date.now()) / 1000;
  let stage = '', closed = false, timer = 0, show = null;

  const css = document.createElement('style');
  css.textContent = `
    .ny-pill { position: fixed; z-index: 9998; left: 50%; bottom: 20px; transform: translateX(-50%); padding: 10px 20px; border-radius: 999px; background: #0b1538; color: #fff; font-size: 16px; font-weight: 700; white-space: nowrap; box-shadow: 0 8px 28px rgba(0,0,0,.35); }
    .ny-pill b { color: #ffd166; font-size: 20px; font-variant-numeric: tabular-nums; }
    .ny { position: fixed; z-index: 9999; inset: 0; overflow: hidden; background: radial-gradient(circle at 50% 110%, #24306b 0%, #0a1030 45%, #04060f 100%); color: #fff; opacity: 0; transition: opacity .6s; }
    .ny.on { opacity: 1; }
    .ny.off { opacity: 0; transition-duration: ${FADE}s; }
    .ny canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    .ny .hint { position: absolute; left: 0; right: 0; top: 9%; margin: 0; text-align: center; font-size: clamp(18px, 4vw, 30px); font-weight: 700; }
    .ny .plain { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; font-size: clamp(44px, 13vw, 150px); font-weight: 900; line-height: 1.1; }
    .ny img { position: absolute; left: 50%; bottom: 14px; width: min(210px, 42vw); height: auto; transform: translateX(-50%); }
    .ny button { position: absolute; right: 14px; top: 14px; min-width: 44px; min-height: 44px; padding: 0 16px; border: 1px solid rgba(255,255,255,.5); border-radius: 999px; background: rgba(0,0,0,.35); color: #fff; font: inherit; font-size: 14px; cursor: pointer; }
    .ny button:focus-visible { outline: 3px solid #ffd166; outline-offset: 2px; }
    .ny .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }`;
  document.head.append(css);

  const pill = document.createElement('div');
  pill.className = 'ny-pill';
  const box = document.createElement('div');
  box.className = 'ny';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', `${year} 跨年倒數`);
  box.innerHTML = `<p class="hint">🎆 ${year} 倒數</p><img src="./map/van.webp" alt="" width="264" height="150"><p class="sr" aria-live="polite"></p><button type="button">關閉</button>`;

  const end = () => {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    pill.remove();
    document.removeEventListener('keydown', esc);
    document.documentElement.style.overflow = '';
    box.classList.add('off');
    setTimeout(() => { if (show) show.dispose(); box.remove(); css.remove(); }, box.isConnected ? FADE * 1000 : 0);
  };
  const esc = e => { if (e.key === 'Escape') end(); };
  box.querySelector('button').onclick = end;

  const open = () => {
    if (box.isConnected) return;
    pill.remove();
    document.body.append(box);
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', esc);
    try { show = calm ? plain(box, year) : fireworks(box, year, left); } catch (e) { show = plain(box, year); }
    requestAnimationFrame(() => box.classList.add('on'));
  };

  const tick = () => {
    const s = left(), n = Math.ceil(s);
    if (s <= -SHOW) return end();
    if (n > 60) return;
    if (n > 30) {
      if (!pill.isConnected) document.body.append(pill);
      pill.innerHTML = `🎆 距離 ${year} 還有 <b>${n}</b> 秒`;
      return;
    }
    open();
    if (n > 0) { if (stage !== n) { stage = n; show.number(n); } return; }
    if (stage !== 'party') {
      stage = 'party';
      box.querySelector('.hint').textContent = '🎉 新年快樂！';
      box.querySelector('.sr').textContent = `Happy New Year ${year}`;
      show.party();
    }
  };
  tick();
  timer = setInterval(tick, 50);
  return end;
}

// 不能用 3D，或使用者設定「減少動態效果」時：只放文字，不放煙火
function plain(box, year) {
  const el = document.createElement('div');
  el.className = 'plain';
  box.append(el);
  return { number: n => { el.textContent = n; }, party: () => { el.innerHTML = `HAPPY<br>NEW YEAR<br>${year}`; }, dispose() {} };
}

function fireworks(box, year, left) {
  const gl = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  box.prepend(gl.domElement);
  const scene = new Scene(), cam = new PerspectiveCamera(50, 1, 1, 400);
  cam.position.z = 100;
  const HALF = Math.tan(25 * Math.PI / 180) * 100; // z=0 時畫面一半的高度
  let halfW = HALF, dpr = gl.getPixelRatio(), size = 1;

  // 煙火：位置由顯示卡計算，手機也順
  const spark = () => new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: { t: { value: 0 }, life: { value: 2.4 }, px: { value: 1 }, from: { value: [0, 0, 0] }, rise: { value: 0 } },
    vertexShader: `
      attribute vec3 vel; attribute vec3 tint; attribute float seed, lag;
      uniform float t, life, px, rise; uniform vec3 from; varying vec4 c;
      void main() {
        vec3 p = from; float a;
        if (t < 0.0) { float k = clamp(1.0 + t / 0.9 - seed * 0.09, 0.0, 1.0); p.y = mix(-rise, from.y, 1.0 - pow(1.0 - k, 2.0)); p.x += sin(k * 9.0 + seed) * 0.25; a = (seed < 1.0 && k > 0.0) ? (1.0 - seed) * 0.8 : 0.0; c = vec4(1.0, 0.85, 0.55, a); }
        else { float s = max(0.0, t - lag * 0.055); float k = (1.0 - exp(-1.9 * s)) / 1.9; p += vel * k; p.y -= 3.2 * s * s; float q = t / life; a = pow(max(0.0, 1.0 - q), 0.9) * (1.0 - lag * 0.2); a *= 0.75 + 0.25 * sin(t * 26.0 + seed * 40.0) * step(0.45, q); c = vec4(mix(vec3(1.0), tint, smoothstep(0.0, 0.18, q)), a); }
        vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = px * (t < 0.0 ? 4.0 : (8.0 - 3.0 * t / life) * (1.0 - lag * 0.13)) * 100.0 / -m.z;
      }`,
    fragmentShader: `varying vec4 c; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5 || c.a <= 0.01) discard; gl_FragColor = vec4(c.rgb, c.a * (smoothstep(0.5, 0.0, d) * 0.55 + smoothstep(0.24, 0.1, d))); }`,
  });

  const RAYS = 300, TAIL = 4, COUNT = RAYS * TAIL, bursts = []; // 每道火花拖 4 顆尾巴
  for (let i = 0; i < 16; i++) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3));
    g.setAttribute('vel', new BufferAttribute(new Float32Array(COUNT * 3), 3));
    g.setAttribute('tint', new BufferAttribute(new Float32Array(COUNT * 3), 3));
    g.setAttribute('seed', new BufferAttribute(Float32Array.from({ length: COUNT }, (_, k) => k / 26), 1));
    const p = new Points(g, spark());
    g.setAttribute('lag', new BufferAttribute(Float32Array.from({ length: COUNT }, (_, k) => k % TAIL), 1));
    p.frustumCulled = false; p.visible = false; scene.add(p);
    bursts.push({ p, start: -1 });
  }

  const launch = now => {
    const b = bursts.find(x => !x.p.visible);
    if (!b) return;
    const vel = b.p.geometry.attributes.vel, tint = b.p.geometry.attributes.tint;
    const kind = Math.random(), power = rnd(24, 38), c1 = new Color(COLORS[Math.random() * COLORS.length | 0]), c2 = new Color(COLORS[Math.random() * COLORS.length | 0]);
    for (let i = 0; i < RAYS; i++) {
      const u = rnd(-1, 1), th = rnd(0, 6.2832), r = Math.sqrt(1 - u * u);
      let v = [r * Math.cos(th), u, r * Math.sin(th)], f = power * rnd(0.82, 1);
      if (kind < 0.2) { const a = i / RAYS * 6.2832; v = [Math.cos(a), Math.sin(a) * 0.45, Math.sin(a) * 0.8]; f = power * (i % 3 ? 1 : 0.5); }          // 圓環
      else if (kind < 0.36) { const a = i / RAYS * 6.2832; v = [Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16, 0]; f = power * 0.85 * rnd(0.94, 1); } // 愛心
      else if (kind < 0.6) f = power * (i % 2 ? 1 : 0.5);                                                                                               // 雙層
      for (let k = 0; k < TAIL; k++) vel.setXYZ(i * TAIL + k, v[0] * f, v[1] * f, v[2] * f);
      const c = kind >= 0.36 && kind < 0.6 && i % 2 ? c2 : c1;
      for (let k = 0; k < TAIL; k++) tint.setXYZ(i * TAIL + k, c.r, c.g, c.b);
    }
    vel.needsUpdate = tint.needsUpdate = true;
    const m = b.p.material.uniforms;
    m.from.value = [rnd(-0.82, 0.82) * halfW, rnd(-0.3, 0.85) * HALF, rnd(-25, 5)];
    m.rise.value = HALF; m.life.value = rnd(2.2, 3.1); m.px.value = dpr * size; m.t.value = -0.9;
    b.start = now + 0.9; b.p.visible = true;
  };

  // 大數字
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.width = cv.height = 1024;
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  const digit = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }));
  digit.visible = false; scene.add(digit);
  digit.position.y = HALF * 0.06;
  let digitAt = 0, wide = 1;

  // 文字：光點從四面八方飛來，排成 HAPPY NEW YEAR
  let words = null;
  const buildWords = () => {
    if (words) { scene.remove(words); words.geometry.dispose(); words.material.dispose(); }
    const tall = halfW < HALF * 1.1, lines = tall ? ['HAPPY', 'NEW YEAR', String(year)] : ['HAPPY NEW YEAR', String(year)];
    const c = document.createElement('canvas'), W = c.width = 1000, H = c.height = tall ? 640 : 420, x = c.getContext('2d', { willReadFrequently: true });
    let y = 0;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    lines.forEach((s, i) => {
      const room = H / lines.length; let f = room * 1.02;
      x.font = FONT.replace('{}', f); f *= Math.min(1, W * 0.97 / x.measureText(s).width);
      x.font = FONT.replace('{}', f); x.fillText(s, W / 2, y + room / 2); y += room;
    });
    const d = x.getImageData(0, 0, W, H).data, step = 5, spots = [];
    for (let j = 0; j < H; j += step) for (let i = 0; i < W; i += step) if (d[(j * W + i) * 4 + 3] > 130) spots.push([i, j]);
    const scale = Math.min(halfW * 1.84 / W, HALF * 1.1 / H), n = spots.length, to = new Float32Array(n * 3), away = new Float32Array(n * 3), tint = new Float32Array(n * 3), seed = new Float32Array(n), col = new Color();
    spots.forEach(([i, j], k) => {
      to.set([(i - W / 2) * scale, (H / 2 - j) * scale + HALF * 0.1, 0], k * 3);
      const a = rnd(0, 6.2832), r = rnd(40, 110);
      away.set([Math.cos(a) * r, Math.sin(a) * r, rnd(-60, 40)], k * 3);
      col.setHSL((i / W * 0.85 + 0.95) % 1, 1, 0.68); tint.set([col.r, col.g, col.b], k * 3); seed[k] = Math.random();
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(to, 3)); g.setAttribute('away', new BufferAttribute(away, 3)); g.setAttribute('tint', new BufferAttribute(tint, 3)); g.setAttribute('seed', new BufferAttribute(seed, 1));
    words = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false,
      uniforms: { t: { value: 0 }, px: { value: scale * step * 1.5 * (gl.domElement.height / 2 / HALF) } },
      vertexShader: `attribute vec3 away, tint; attribute float seed; uniform float t, px; varying vec4 c;
        void main() { float k = clamp((t - 0.2 - seed * 0.7) / 1.3, 0.0, 1.0); k = 1.0 - pow(1.0 - k, 3.0); vec3 p = mix(position + away, position, k); p.y += sin(t * 1.6 + position.x * 0.06) * 0.7 * k;
          float w = 0.5 + 0.5 * sin(t * 2.4 - position.x * 0.09); c = vec4(mix(tint, vec3(1.0), w * 0.35), k); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = px * (100.0 / -m.z); }`,
      fragmentShader: `varying vec4 c; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(c.rgb, c.a * smoothstep(0.5, 0.38, d)); }`,
    }));
    words.frustumCulled = false; words.renderOrder = 5; scene.add(words);
  };

  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight;
    gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); halfW = HALF * w / h; size = Math.max(0.75, Math.min(1.5, h / 800));
    if (words) buildWords();
  };
  fit();
  addEventListener('resize', fit);

  let party = false, next = 0;
  const begin = performance.now();
  gl.setAnimationLoop(() => {
    const now = (performance.now() - begin) / 1000, rest = left();
    if (digit.visible) {
      const k = Math.min(1, (now - digitAt) / 0.28), fits = Math.min(halfW * 1.72 / wide, HALF * 2 * 1.12), s = fits * (1.35 - 0.35 * (1 - Math.pow(1 - k, 3)));
      digit.scale.set(s, s, 1); digit.material.opacity = Math.min(1, k * 1.6) * (1 - Math.max(0, (now - digitAt - 0.72) / 0.28) * 0.6);
    }
    if (party) {
      words.material.uniforms.t.value = -rest;
      if (now >= next && rest > -SHOW + 2.2) { launch(now); if (Math.random() < 0.4) launch(now); next = now + (rest < -SHOW + 6 ? rnd(0.14, 0.28) : rnd(0.22, 0.45)); }
    }
    bursts.forEach(b => {
      if (!b.p.visible) return;
      const u = b.p.material.uniforms; u.t.value = now - b.start;
      if (u.t.value > u.life.value) b.p.visible = false;
    });
    gl.render(scene, cam);
  });

  return {
    number(n) {
      digitAt = (performance.now() - begin) / 1000;
      const g = ctx.createLinearGradient(0, 200, 0, 820);
      g.addColorStop(0, n <= 10 ? '#fff3c4' : '#ffffff'); g.addColorStop(1, n <= 10 ? '#ff8a3d' : '#8fc7ff');
      ctx.clearRect(0, 0, 1024, 1024); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = FONT.replace('{}', 620); ctx.fillStyle = g;
      const m = ctx.measureText(String(n)); ctx.fillText(String(n), 512, 512 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      wide = m.width / 1024; tex.needsUpdate = true; digit.visible = true;
    },
    party() { digit.visible = false; buildWords(); party = true; next = 0; },
    dispose() {
      gl.setAnimationLoop(null); removeEventListener('resize', fit);
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      tex.dispose(); gl.dispose(); gl.domElement.remove();
    },
  };
}
