// Pocket City v2 — Three.js Ligne Claire 3D Diorama Controller

import * as THREE from 'three';
import { getCuratedCity } from './presets.js';
import { geocodeAddress, fetchOverpassCity } from './osm.js';
import { buildCityWorld } from './world.js';
import { PocketCityLife } from './life.js';

const container = document.getElementById('webglContainer');
const fxCanvas = document.getElementById('fxCanvas');
const fxCtx = fxCanvas.getContext('2d');

// 1. Three.js Scene, Orthographic Camera & Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f6f2e7');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const FRUSTUM_SIZE = 168;
const aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.OrthographicCamera(
  (-FRUSTUM_SIZE * aspect) / 2,
  (FRUSTUM_SIZE * aspect) / 2,
  FRUSTUM_SIZE / 2,
  -FRUSTUM_SIZE / 2,
  -400,
  900
);

// Soft diffused editorial lighting
const hemiLight = new THREE.HemisphereLight(0xfffdf6, 0xd8cbb8, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff7e6, 0.72);
sunLight.position.set(-120, 180, 95);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -180;
sunLight.shadow.camera.right = 180;
sunLight.shadow.camera.top = 180;
sunLight.shadow.camera.bottom = -180;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0xd9e8f5, 0.28);
fillLight.position.set(110, 80, -100);
scene.add(fillLight);

// Living city actors
const life = new PocketCityLife();
scene.add(life.group);

let worldGroup = null;

// Application State
const state = {
  city: null,
  season: 'spring',
  specialId: null, // e.g., 'nye' | 'rain' | 'night' | 'kingsday' | 'frozen' | null
  paused: false,
  cam: {
    azimuth: 0.72,
    polar: 0.96,
    zoom: 1.0,
    target: new THREE.Vector3(0, 8, 0),
    targetAzimuth: 0.72,
    targetPolar: 0.96,
    targetZoom: 1.0,
    targetPos: new THREE.Vector3(0, 8, 0),
  },
  pointer: {
    down: false,
    mode: 'orbit', // 'orbit' | 'pan'
    startX: 0,
    startY: 0,
    startAzimuth: 0,
    startPolar: 0,
    startTarget: new THREE.Vector3(),
  },
};

// DOM Elements
const headerCityName = document.getElementById('headerCityName');
const districtLabel = document.getElementById('districtLabel');
const sourceTag = document.getElementById('sourceTag');
const placeTitle = document.getElementById('placeTitle');
const coordLabel = document.getElementById('coordLabel');
const specialPills = document.getElementById('specialPills');
const climateCaption = document.getElementById('climateCaption');
const climateSource = document.getElementById('climateSource');
const legendBody = document.getElementById('legendBody');
const legendToggle = document.getElementById('legendToggle');
const legendArrow = document.getElementById('legendArrow');
const eventBanner = document.getElementById('eventBanner');
const eventClock = document.getElementById('eventClock');
const eventText = document.getElementById('eventText');
const zoomReadout = document.getElementById('zoomReadout');
const scaleLabel = document.getElementById('scaleLabel');
const footprintMeta = document.getElementById('footprintMeta');
const compassSvg = document.getElementById('compassSvg');
const pauseBtn = document.getElementById('pauseBtn');
const searchDrawer = document.getElementById('searchDrawer');
const searchForm = document.getElementById('searchForm');
const addressInput = document.getElementById('addressInput');
const radiusSelect = document.getElementById('radiusSelect');
const searchBtn = document.getElementById('searchBtn');
const searchStatus = document.getElementById('searchStatus');

function getActiveFlags() {
  const sp = (state.city?.specialScenes || []).find((s) => s.id === state.specialId);
  return {
    season: state.season,
    isNight: Boolean(sp?.isNight),
    isRain: Boolean(sp?.isRain),
    isFireworks: Boolean(sp?.isFireworks),
    isFrozen: Boolean(sp?.isFrozen),
    isKingsDay: Boolean(sp?.isKingsDay),
  };
}

function updateLightingAndTheme(flags) {
  document.body.classList.toggle('night-mode', flags.isNight);

  if (flags.isNight) {
    scene.background = new THREE.Color('#131c30');
    hemiLight.color.set('#385080');
    hemiLight.groundColor.set('#141c2e');
    hemiLight.intensity = 0.85;
    sunLight.color.set('#8aa8db');
    sunLight.intensity = 0.42;
    fillLight.intensity = 0.18;
  } else if (flags.isRain) {
    scene.background = new THREE.Color('#dfe4e8');
    hemiLight.color.set('#eef3f7');
    hemiLight.groundColor.set('#b8c0c7');
    hemiLight.intensity = 1.05;
    sunLight.color.set('#dce6f0');
    sunLight.intensity = 0.45;
    fillLight.intensity = 0.3;
  } else if (state.season === 'winter' || flags.isFrozen) {
    scene.background = new THREE.Color('#edf1f4');
    hemiLight.color.set('#f5f9fc');
    hemiLight.groundColor.set('#ccd5de');
    hemiLight.intensity = 1.1;
    sunLight.color.set('#fff9ef');
    sunLight.intensity = 0.62;
    fillLight.intensity = 0.34;
  } else {
    scene.background = new THREE.Color('#f6f2e7');
    hemiLight.color.set('#fffdf6');
    hemiLight.groundColor.set('#d8cbb8');
    hemiLight.intensity = 1.08;
    sunLight.color.set('#fff6e3');
    sunLight.intensity = 0.72;
    fillLight.intensity = 0.28;
  }
}

function updateEditorialUI() {
  const c = state.city;
  if (!c) return;
  const flags = getActiveFlags();

  headerCityName.textContent = c.headerCity || c.title;
  districtLabel.textContent = c.district;
  sourceTag.textContent = c.source === 'curated' ? 'CURATED 3D' : 'OSM LIVE 3D';
  placeTitle.textContent = c.title;

  const latDir = c.lat >= 0 ? 'N' : 'S';
  const lonDir = c.lon >= 0 ? 'E' : 'W';
  coordLabel.textContent = `${Math.abs(c.lat).toFixed(5)}° ${latDir}   ${Math.abs(c.lon).toFixed(5)}° ${lonDir}`;
  footprintMeta.textContent = `${c.footprint || '260 × 260 m'} · © OpenStreetMap contributors`;

  // Climate note & citation
  const noteKey = state.specialId || state.season;
  const note = c.climateNotes?.[noteKey] || c.climateNotes?.spring || { text: '', cite: '' };
  climateCaption.textContent = note.text;
  climateSource.textContent = note.cite ? `— ${note.cite}` : '';

  // Special Scene buttons
  specialPills.innerHTML = '';
  for (const sp of c.specialScenes || []) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sp-pill${state.specialId === sp.id ? ' active' : ''}`;
    btn.textContent = sp.label;
    btn.addEventListener('click', () => {
      state.specialId = state.specialId === sp.id ? null : sp.id;
      if (state.specialId === sp.id) {
        if (sp.isFireworks) life.resetNYEClock();
        if (sp.isFrozen) {
          state.season = 'winter';
          document.querySelectorAll('#seasonPills .s-pill').forEach((b) => {
            b.classList.toggle('active', b.dataset.season === 'winter');
          });
        }
      }
      rebuildScene();
    });
    specialPills.appendChild(btn);
  }

  // Map Legend
  legendBody.innerHTML = '';
  for (const item of c.legend || []) {
    const row = document.createElement('div');
    row.className = 'legend-item';
    row.innerHTML = `
      <span class="legend-swatch" style="background:${item.color}"></span>
      <div>
        <div><strong>${item.title}</strong></div>
        <div class="legend-meta">${item.meta}</div>
      </div>
    `;
    legendBody.appendChild(row);
  }

  // Event banner (for NYE fireworks!)
  if (flags.isFireworks) {
    eventText.textContent = c.hasTaipei101 ? '台北 101 跨年煙火秀' : `${c.headerCity} 跨年煙火秀`;
    eventBanner.classList.remove('hidden');
  } else {
    eventBanner.classList.add('hidden');
  }
}

function rebuildScene() {
  const flags = getActiveFlags();
  updateLightingAndTheme(flags);

  if (worldGroup) {
    scene.remove(worldGroup);
  }
  worldGroup = buildCityWorld(state.city, flags);
  scene.add(worldGroup);

  life.rebuild(state.city, flags);
  updateEditorialUI();
}

function applyCameraPreset(presetName) {
  const preset = state.city?.cameras?.[presetName] || { azimuth: 0.74, polar: 0.96, zoom: 1.0, target: [0, 6, 0] };
  state.cam.targetAzimuth = preset.azimuth;
  state.cam.targetPolar = preset.polar;
  state.cam.targetZoom = preset.zoom;
  state.cam.targetPos.set(preset.target[0], preset.target[1], preset.target[2]);

  document.querySelectorAll('#cameraBar .cam-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === presetName);
  });
}

function loadCity(city) {
  state.city = city;
  state.specialId = null;
  applyCameraPreset('cinematic');
  // Snap immediately on first city load
  state.cam.azimuth = state.cam.targetAzimuth;
  state.cam.polar = state.cam.targetPolar;
  state.cam.zoom = state.cam.targetZoom;
  state.cam.target.copy(state.cam.targetPos);
  rebuildScene();
}

function loadCuratedPreset(key) {
  document.querySelectorAll('#presetTabs .tab-pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.preset === key);
  });
  loadCity(getCuratedCity(key));
}

// UI Bindings
document.getElementById('presetTabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-pill');
  if (!btn || !btn.dataset.preset) return;
  loadCuratedPreset(btn.dataset.preset);
});

document.getElementById('seasonPills').addEventListener('click', (e) => {
  const btn = e.target.closest('.s-pill');
  if (!btn) return;
  state.season = btn.dataset.season;
  // Clear frozen/kingsday when picking a standard season if desired, keep night/rain toggleable
  if (state.specialId === 'frozen' && state.season !== 'winter') state.specialId = null;
  document.querySelectorAll('#seasonPills .s-pill').forEach((b) => b.classList.toggle('active', b === btn));
  rebuildScene();
});

document.getElementById('cameraBar').addEventListener('click', (e) => {
  const btn = e.target.closest('.cam-btn');
  if (!btn) return;
  applyCameraPreset(btn.dataset.cam);
});

legendToggle.addEventListener('click', () => {
  const collapsed = legendBody.classList.toggle('collapsed');
  legendArrow.textContent = collapsed ? '▸' : '▾';
});

document.getElementById('toggleSearchBtn').addEventListener('click', () => {
  searchDrawer.classList.toggle('hidden');
  if (!searchDrawer.classList.contains('hidden')) {
    addressInput.focus();
  }
});

searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = addressInput.value.trim();
  if (!q) return;
  searchBtn.disabled = true;
  searchStatus.textContent = `正在透過 OpenStreetMap 定位「${q}」並抓取真實 3D 建築輪廓...`;
  try {
    const geo = await geocodeAddress(q);
    const radius = parseInt(radiusSelect.value, 10) || 320;
    const city = await fetchOverpassCity(geo.lat, geo.lon, radius, geo.label);
    if (city.buildings.length === 0 && city.roads.length === 0) {
      searchStatus.textContent = '此座標範圍內 OSM 圖資較少，請嘗試加大半徑或輸入著名地標。';
    } else {
      document.querySelectorAll('#presetTabs .tab-pill').forEach((b) => b.classList.remove('active'));
      loadCity(city);
      searchStatus.textContent = `已生成真實 3D 街區（${city.buildings.length} 棟建築、${city.roads.length} 條路網）`;
      setTimeout(() => searchDrawer.classList.add('hidden'), 1200);
    }
  } catch (err) {
    searchStatus.textContent = `抓取失敗：${err.message}`;
  } finally {
    searchBtn.disabled = false;
  }
});

// Zoom, Pause, Compass & Snapshot controls
document.getElementById('zoomInBtn').addEventListener('click', () => {
  state.cam.targetZoom = Math.min(2.8, state.cam.targetZoom * 1.2);
});
document.getElementById('zoomOutBtn').addEventListener('click', () => {
  state.cam.targetZoom = Math.max(0.55, state.cam.targetZoom / 1.2);
});
pauseBtn.addEventListener('click', () => {
  state.paused = !state.paused;
  pauseBtn.textContent = state.paused ? '▶' : '❚❚';
});
document.getElementById('compassBtn').addEventListener('click', () => {
  state.cam.targetAzimuth = 0.72;
  state.cam.targetPolar = 0.96;
});

document.getElementById('snapshotBtn').addEventListener('click', () => {
  // Composite WebGL canvas + 2D FX overlay into a crisp PNG postcard!
  const out = document.createElement('canvas');
  out.width = renderer.domElement.width;
  out.height = renderer.domElement.height;
  const octx = out.getContext('2d');
  octx.drawImage(renderer.domElement, 0, 0);
  octx.drawImage(fxCanvas, 0, 0, out.width, out.height);
  const link = document.createElement('a');
  link.download = `pocket-city-${state.city?.key || 'custom'}-${state.specialId || state.season}.png`;
  link.href = out.toDataURL('image/png');
  link.click();
});

// 360° Orbit Drag, Right-Click/Shift Pan & Wheel Zoom
container.addEventListener('pointerdown', (e) => {
  state.pointer.down = true;
  state.pointer.mode = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
  state.pointer.startX = e.clientX;
  state.pointer.startY = e.clientY;
  state.pointer.startAzimuth = state.cam.targetAzimuth;
  state.pointer.startPolar = state.cam.targetPolar;
  state.pointer.startTarget.copy(state.cam.targetPos);
  container.setPointerCapture(e.pointerId);
});

container.addEventListener('pointermove', (e) => {
  if (!state.pointer.down) return;
  const dx = e.clientX - state.pointer.startX;
  const dy = e.clientY - state.pointer.startY;
  if (state.pointer.mode === 'orbit') {
    state.cam.targetAzimuth = state.pointer.startAzimuth - dx * 0.007;
    state.cam.targetPolar = Math.max(0.42, Math.min(1.26, state.pointer.startPolar - dy * 0.005));
  } else {
    const panScale = 0.16 / state.cam.zoom;
    const cosA = Math.cos(state.cam.azimuth);
    const sinA = Math.sin(state.cam.azimuth);
    state.cam.targetPos.x = state.pointer.startTarget.x - (dx * cosA + dy * sinA) * panScale;
    state.cam.targetPos.z = state.pointer.startTarget.z - (-dx * sinA + dy * cosA) * panScale;
  }
});

container.addEventListener('pointerup', () => {
  state.pointer.down = false;
});
container.addEventListener('contextmenu', (e) => e.preventDefault());

container.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.09 : 1 / 1.09;
    state.cam.targetZoom = Math.max(0.55, Math.min(2.8, state.cam.targetZoom * factor));
  },
  { passive: false }
);

window.addEventListener('keydown', (e) => {
  if (document.activeElement === addressInput) return;
  if (e.code === 'Space') {
    e.preventDefault();
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? '▶' : '❚❚';
  }
});

// Resize handler
function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const asp = w / h;
  camera.left = (-FRUSTUM_SIZE * asp) / 2;
  camera.right = (FRUSTUM_SIZE * asp) / 2;
  camera.top = FRUSTUM_SIZE / 2;
  camera.bottom = -FRUSTUM_SIZE / 2;
  camera.updateProjectionMatrix();

  renderer.setSize(w, h);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  fxCanvas.width = Math.floor(w * dpr);
  fxCanvas.height = Math.floor(h * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', handleResize);
handleResize();

// Initial Load: Taipei 101 × Sun Yat-sen Memorial Hall!
loadCuratedPreset('taipei');

// Render Loop
let lastTime = performance.now();
function animate(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  // Smoothly damp camera parameters
  const lerp = Math.min(1, dt * 7.5);
  state.cam.azimuth += (state.cam.targetAzimuth - state.cam.azimuth) * lerp;
  state.cam.polar += (state.cam.targetPolar - state.cam.polar) * lerp;
  state.cam.zoom += (state.cam.targetZoom - state.cam.zoom) * lerp;
  state.cam.target.lerp(state.cam.targetPos, lerp);

  const radius = 210;
  camera.position.set(
    state.cam.target.x + radius * Math.sin(state.cam.polar) * Math.sin(state.cam.azimuth),
    state.cam.target.y + radius * Math.cos(state.cam.polar),
    state.cam.target.z + radius * Math.sin(state.cam.polar) * Math.cos(state.cam.azimuth)
  );
  camera.zoom = state.cam.zoom;
  camera.updateProjectionMatrix();
  camera.lookAt(state.cam.target);

  // Sync UI Compass Rose, Zoom Readout & Dynamic Scale Bar
  compassSvg.style.transform = `rotate(${(-state.cam.azimuth * 180) / Math.PI}deg)`;
  zoomReadout.textContent = `${Math.round(state.cam.zoom * 100)}%`;
  const metersPer72px = Math.round(((72 / window.innerHeight) * (FRUSTUM_SIZE / state.cam.zoom)) / 5) * 5;
  scaleLabel.textContent = `${Math.max(5, metersPer72px)} m`;

  // Update living city & weather (with real traffic lights & crosswalk stops!)
  const flags = getActiveFlags();
  life.update(
    dt,
    {
      ...flags,
      paused: state.paused,
      intersections: worldGroup?.userData?.intersections || [],
      trafficLights: worldGroup?.userData?.trafficLights || [],
    },
    window.innerWidth,
    window.innerHeight
  );
  if (flags.isFireworks) {
    eventClock.textContent = life.getNYEClockString();
  }

  renderer.render(scene, camera);
  life.renderOverlay(fxCtx, camera, window.innerWidth, window.innerHeight, flags.isNight);

  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
