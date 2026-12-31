// 露營圖的微風效果（three.js）。原圖不重畫，只在遮罩標出的地方輕輕推動；停用時就是原圖
import { WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, TextureLoader, LinearFilter, NoColorSpace } from 'three';

// 露營地的時間固定用台灣時間；日出日落照新竹的位置估算，夏天冬天會不一樣
export function skyAt(date) {
  const tw = new Date(date.getTime() + 8 * 3600e3);
  const hour = tw.getUTCHours() + tw.getUTCMinutes() / 60 + tw.getUTCSeconds() / 3600;
  const day = (Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), tw.getUTCDate()) - Date.UTC(tw.getUTCFullYear(), 0, 0)) / 864e5;
  const rad = Math.PI / 180, dec = -23.44 * Math.cos(rad * 360 / 365 * (day + 10)), b = rad * 360 / 365 * (day - 81);
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const noon = 12 - (121 - 120) / 15 - eot / 60;
  const half = Math.acos((Math.sin(-0.833 * rad) - Math.sin(24.8 * rad) * Math.sin(dec * rad)) / (Math.cos(24.8 * rad) * Math.cos(dec * rad))) / rad / 15;
  return phase(hour, noon - half, noon + half);
}
export function phase(hour, rise = 6.6, set = 17.3) {
  const up = (a, b) => { const x = Math.min(1, Math.max(0, (hour - a) / (b - a))); return x * x * (3 - 2 * x); };
  return {
    rise, set,
    night: 1 - up(rise - 1.1, rise - 0.1) + up(set + 0.1, set + 1.1),
    dawn: up(rise - 0.9, rise) * (1 - up(rise + 0.5, rise + 2)),
    dusk: up(set - 1.4, set - 0.2) * (1 - up(set + 0.3, set + 1.1)),
    lamp: 1 - up(rise - 0.4, rise) + up(set - 0.1, set + 0.3), // 日落才點燈，天亮就關
  };
}

export async function startBreeze(img, hour) {
  if ((navigator.connection || {}).saveData) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // 不要動畫的人：畫面不動，只跟著時間換光線
  const load = async url => { const t = await new TextureLoader().loadAsync(url); t.colorSpace = NoColorSpace; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; return t; };
  const [pic, mask, env, off] = await Promise.all([load(img.currentSrc || img.src), load('./icons/motion-mask.png'), load('./icons/camp-env.png'), load('./icons/camp-lamps-off.webp')]);
  const gl = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  const cv = gl.domElement;
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .6s;pointer-events:none';
  const mat = new ShaderMaterial({
    depthTest: false, uniforms: { pic: { value: pic }, mask: { value: mask }, env: { value: env }, off: { value: off }, t: { value: 0 }, wind: { value: still ? 0 : 1 }, night: { value: 0 }, dawn: { value: 0 }, dusk: { value: 0 }, lamp: { value: 0 } },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 u; uniform sampler2D pic, mask, env, off; uniform float t, wind, night, dawn, dusk, lamp;
      const vec2 PX = vec2(1.0 / 1536.0, 1.0 / 1024.0);
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 a = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5); return mix(mix(a.x, a.y, f.x), mix(a.z, a.w, f.x), f.y); }
      float steam(vec2 c, float w, float h) { vec2 q = (u / PX - vec2(c.x, 1024.0 - c.y)) / vec2(w, h); if (q.y < 0.0 || q.y > 1.0) return 0.0; q.x += (n(vec2(q.y * 2.6 - t * 0.55, c.x)) - 0.5) * 1.5 * q.y; return smoothstep(0.5, 0.0, abs(q.x)) * smoothstep(0.0, 0.18, q.y) * smoothstep(1.0, 0.3, q.y) * n(vec2(q.x * 2.0, q.y * 3.5 - t * 0.8)); }
      float bulb(vec2 c, float r, float k) { return exp(-pow(length(u / PX - vec2(c.x, 1024.0 - c.y)) / r, 2.0)) * (0.92 + 0.08 * wind * sin(t * 1.3 + k * 2.1)); }
      float pool(vec2 c, vec2 r) { vec2 q = (u / PX - vec2(c.x, 1024.0 - c.y)) / r; return exp(-dot(q, q)); }
      void main() {
        vec3 m = texture2D(mask, u).rgb; vec2 p = u / PX, d = vec2(0.0);
        float gust = 0.65 + 0.35 * sin(t * 0.45) + 0.25 * sin(t * 1.1 + 2.0);
        d += m.r * gust * vec2(7.0 * sin(t * 1.5 + p.x * 0.021 + p.y * 0.013) + 2.2 * sin(t * 3.1 + p.x * 0.05), 3.6 * sin(t * 1.9 + p.x * 0.034));
        d += m.g * gust * vec2(5.6 * sin(t * 2.0 + p.y * 0.030 + p.x * 0.012) + 1.4 * sin(t * 4.3 + p.y * 0.05), 1.6 * sin(t * 2.5 + p.x * 0.045));
        d.x += m.b * 15.0 * sin(t * 0.3 + p.y * 0.002);
        vec2 v = u - d * PX * wind; float py = 1024.0 - p.y;
        vec3 c = texture2D(pic, v).rgb; vec3 e = texture2D(env, v).rgb;
        // 白天：把燈換成關著的樣子
        vec2 o = vec2((p.x - 320.0) / 1088.0, (p.y - 734.0) / 180.0);
        float inside = step(0.0, o.x) * step(o.x, 1.0) * step(0.0, o.y) * step(o.y, 1.0);
        c = mix(c, texture2D(off, clamp(o, 0.0, 1.0)).rgb, inside * (1.0 - lamp));
        float s = steam(vec2(985.0, 742.0), 46.0, 110.0) + steam(vec2(1113.0, 458.0), 52.0, 105.0);
        c = mix(c, vec3(1.0), clamp(s * 0.75, 0.0, 0.6) * wind);
        // 天空：依高度換顏色，雲留著原本的形狀
        float low = clamp(py / 400.0, 0.0, 1.0), cloud = smoothstep(0.62, 0.95, c.r);
        vec3 sky = c;
        vec3 dawnSky = mix(mix(vec3(0.55, 0.72, 0.93), vec3(1.0, 0.80, 0.68), low), vec3(1.0, 0.92, 0.86), cloud * 0.85);
        vec3 duskSky = mix(mix(vec3(0.42, 0.42, 0.72), vec3(1.0, 0.58, 0.32), smoothstep(0.0, 0.95, low)), vec3(1.0, 0.74, 0.62), cloud * 0.8);
        vec3 nightSky = mix(mix(vec3(0.045, 0.075, 0.19), vec3(0.13, 0.20, 0.38), low), vec3(0.25, 0.32, 0.50), cloud * 0.7);
        vec2 cell = floor(p / 15.0), at = fract(p / 15.0) - 0.5; float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5);
        vec2 jit = (vec2(fract(h * 57.0), fract(h * 131.0)) - 0.5) * 0.6;
        nightSky += step(0.86, h) * smoothstep(0.15, 0.0, length(at - jit)) * (0.65 + 0.35 * sin(t * (1.0 + fract(h * 23.0) * 2.0) + h * 90.0)) * (1.0 - cloud) * (1.0 - low * 0.7);
        vec2 mo = p - vec2(1448.0, 1024.0 - 48.0); float disc = smoothstep(23.0, 21.0, length(mo)) * smoothstep(19.0, 21.5, length(mo - vec2(10.0, 6.0)));
        nightSky = mix(nightSky + vec3(0.30, 0.34, 0.42) * exp(-dot(mo, mo) / 3200.0) * 0.6, vec3(1.0, 0.96, 0.80), disc);
        sky = mix(mix(mix(sky, dawnSky, dawn * 0.8), duskSky, dusk * 0.92), nightSky, night);
        // 地面、人和車：先換環境光，再補上燈照到的地方
        float far = min(1.0, e.g + e.r);
        vec3 g = c * mix(vec3(1.0), vec3(1.03, 0.94, 0.88), dawn) * mix(vec3(1.0), mix(vec3(1.0, 0.80, 0.68), vec3(0.96, 0.68, 0.60), far), dusk);
        g = mix(g, c * mix(vec3(0.34, 0.40, 0.64), vec3(0.20, 0.27, 0.48), far), night);
        float glow = pool(vec2(730.0, 250.0), vec2(260.0, 210.0)) * 0.42 + pool(vec2(966.0, 230.0), vec2(330.0, 230.0)) * 0.45 + pool(vec2(1340.0, 240.0), vec2(260.0, 260.0)) * 0.6
                   + pool(vec2(369.0, 300.0), vec2(210.0, 230.0)) * 0.6 + pool(vec2(640.0, 640.0), vec2(560.0, 300.0)) * 0.62 + pool(vec2(1250.0, 640.0), vec2(360.0, 260.0)) * 0.42;
        g += c * vec3(1.0, 0.80, 0.54) * min(glow, 0.85) * lamp * night * (1.0 - 0.88 * far);
        c = mix(g, sky, e.r);
        // 燈本身和光暈
        vec3 src = texture2D(pic, u).rgb;
        float b = bulb(vec2(730.0, 217.0), 19.0, 0.0) + bulb(vec2(884.0, 203.0), 19.0, 1.0) + bulb(vec2(1049.0, 177.0), 19.0, 2.0) + bulb(vec2(1199.0, 146.0), 19.0, 3.0) + bulb(vec2(1340.0, 205.0), 33.0, 4.0) + pool(vec2(369.0, 206.0), vec2(30.0, 9.0));
        c = mix(c, src, clamp(b * 1.7, 0.0, 1.0) * lamp * night);
        float halo = bulb(vec2(730.0, 217.0), 62.0, 0.0) + bulb(vec2(884.0, 203.0), 62.0, 1.0) + bulb(vec2(1049.0, 177.0), 62.0, 2.0) + bulb(vec2(1199.0, 146.0), 62.0, 3.0) + bulb(vec2(1340.0, 205.0), 95.0, 4.0);
        c += vec3(1.0, 0.72, 0.30) * halo * lamp * (0.05 + 0.24 * night);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const scene = new Scene(), cam = new OrthographicCamera();
  const quad = new Mesh(new PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  img.after(cv);

  let seen = false, before = 0, clock = 0;
  const fit = () => { gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(cv.clientWidth, cv.clientHeight, false); if (still && seen) once(); };
  const frame = now => {
    if (now - before < 31) return; // 每秒約 30 格，省電
    clock += Math.min(0.1, (now - before) / 1000); before = now;
    mat.uniforms.t.value = clock;
    light();
    gl.render(scene, cam);
    cv.style.opacity = 1;
  };
  let lit = 0;
  const light = () => {
    if (lit && Date.now() - lit < 20000) return; // 光線變得慢，20 秒算一次就好
    lit = Date.now();
    const k = hour == null ? skyAt(new Date()) : phase(hour);
    for (const n of ['night', 'dawn', 'dusk', 'lamp']) mat.uniforms[n].value = k[n];
  };
  const once = () => { lit = 0; light(); gl.render(scene, cam); cv.style.opacity = 1; };
  if (still) setInterval(() => { if (seen && !document.hidden) once(); }, 60000);
  const run = () => still ? seen && !document.hidden && once() : gl.setAnimationLoop(seen && !document.hidden ? frame : null); // 看不到就停
  new ResizeObserver(fit).observe(cv);
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; run(); }).observe(cv);
  document.addEventListener('visibilitychange', run);
  cv.addEventListener('webglcontextlost', () => { gl.setAnimationLoop(null); cv.remove(); }); // 出問題就露出原圖
  fit();
  return { mat, gl, scene, cam };
}
