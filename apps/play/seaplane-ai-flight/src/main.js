import * as THREE from 'three';
import { OceanWater } from './water.js';
import { SeaplaneModel } from './seaplane.js';
import { SeaplanePhysics } from './physics.js';
import { ArchipelagoWorld } from './world.js';
import { SeaplaneAudio } from './audio.js';
import { AIStudioController } from './aiStudio.js';

const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 3500);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// Core Systems
const water = new OceanWater(scene);
const world = new ArchipelagoWorld(scene, water, renderer);
const seaplane = new SeaplaneModel(scene, renderer.capabilities.getMaxAnisotropy());
const physics = new SeaplanePhysics();
const audio = new SeaplaneAudio();

// Toast helper
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast-banner');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

// Camera modes
const CAMERA_MODES = [
  { id: 'chase', label: '視角: 跟隨' },
  { id: 'cockpit', label: '視角: 駕駛艙' },
  { id: 'cinematic', label: '視角: 電影運鏡' },
];
let camModeIdx = 0;
const camPos = new THREE.Vector3(0, 8, 42);
const camTarget = new THREE.Vector3(0, 2, 24);

function cycleCamera() {
  camModeIdx = (camModeIdx + 1) % CAMERA_MODES.length;
  document.getElementById('btn-camera').textContent = CAMERA_MODES[camModeIdx].label;
  showToast(`切換至 ${CAMERA_MODES[camModeIdx].label.replace('視角: ', '')}`);
}

// AI Studio Controller
const aiStudio = new AIStudioController({
  captureFrameFn: () => {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/jpeg', 0.9);
  },
  getCanvasFn: () => renderer.domElement,
  getTelemetryFn: () => ({
    speed: physics.speed,
    altitude: Math.max(0, physics.position.y),
    verticalSpeed: physics.verticalSpeed,
    rollDeg: physics.rollDeg,
    pitchDeg: physics.pitchDeg,
    inWater: physics.inWater,
    weather: world.currentWeather,
  }),
  onToast: showToast,
  audio,
});

// Input state
const keys = {};
window.addEventListener('keydown', (e) => {
  audio.init();
  const isTyping = ['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName);
  if (isTyping && e.key !== 'Escape') return;

  keys[e.code] = true;

  if (e.code === 'KeyF') {
    physics.flapsDown = !physics.flapsDown;
    showToast(physics.flapsDown ? '襟翼展開 (起降輔助)' : '襟翼收起');
  } else if (e.code === 'KeyC') {
    cycleCamera();
  } else if (e.code === 'KeyM') {
    toggleAudio();
  } else if (e.code === 'KeyR') {
    resetFlight();
  } else if (e.code === 'KeyK') {
    aiStudio.captureStart();
  } else if (e.code === 'Tab') {
    e.preventDefault();
    aiStudio.toggleDrawer();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function toggleAudio() {
  audio.init();
  audio.setEnabled(!audio.enabled);
  document.getElementById('btn-audio').textContent = audio.enabled ? '音效: 開' : '音效: 關';
}

function resetFlight() {
  physics.reset();
  world.resetRings();
  showToast('已重置回碼頭水面停泊處');
}

// Top Bar Buttons
document.getElementById('btn-camera').addEventListener('click', cycleCamera);
document.getElementById('btn-audio').addEventListener('click', toggleAudio);
document.getElementById('btn-reset').addEventListener('click', resetFlight);

document.querySelectorAll('.pill[data-weather]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pill[data-weather]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    world.setWeather(btn.dataset.weather);
    aiStudio.syncPromptFromTelemetry();
    showToast(`天氣已切換：${btn.textContent}`);
  });
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// HUD DOM references
const hudPhase = document.getElementById('hud-phase');
const hudSpeed = document.getElementById('hud-speed');
const hudAlt = document.getElementById('hud-alt');
const hudVs = document.getElementById('hud-vs');
const hudHdg = document.getElementById('hud-hdg');
const hudThrottlePct = document.getElementById('hud-throttle-pct');
const hudThrottleBar = document.getElementById('hud-throttle-bar');
const hudFlaps = document.getElementById('hud-flaps');
const hudWater = document.getElementById('hud-water-contact');
const hudRings = document.getElementById('hud-rings');
const hudPitch = document.getElementById('hud-pitch');
const hudRoll = document.getElementById('hud-roll');
const attitudeHorizon = document.getElementById('attitude-horizon');

// Main Loop
let lastTime = performance.now();
let elapsedTime = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsedTime += dt;

  const input = {
    throttleUp: keys['KeyW'] || keys['ShiftLeft'],
    throttleDown: keys['KeyS'] || keys['ControlLeft'],
    pitch: (keys['ArrowUp'] ? 1 : 0) - (keys['ArrowDown'] ? 1 : 0),
    roll: (keys['ArrowRight'] || keys['KeyD'] ? 1 : 0) - (keys['ArrowLeft'] || keys['KeyA'] ? 1 : 0),
    yaw: (keys['KeyE'] ? 1 : 0) - (keys['KeyQ'] ? 1 : 0),
    brake: keys['Space'],
  };

  physics.update(dt, input, elapsedTime);

  // Sync 3D model transform
  seaplane.group.position.copy(physics.position);
  seaplane.group.quaternion.copy(physics.quaternion);
  seaplane.updateVisuals(dt, physics.throttle, physics.flapsDown, input.yaw, physics.inWater, physics.speed);

  // Update water & world
  water.update(elapsedTime, physics.position.x, physics.position.z);
  const ringStats = world.update(dt, physics.position);
  if (ringStats.newlyPassed) {
    audio.playShutter();
    showToast(`✦ 穿過航點圓環！(${ringStats.passedCount} / ${ringStats.totalCount})`);
  }

  // Landing feedback
  if (physics.lastLandingEvent) {
    const { type, vs } = physics.lastLandingEvent;
    if (type === 'smooth') showToast(`✓ 完美絲滑著水！下降率 ${Math.abs(vs).toFixed(1)} m/s`);
    else if (type === 'firm') showToast(`著水成功 (略重 ${Math.abs(vs).toFixed(1)} m/s)`);
    else showToast(`⚠ 重擊水面彈跳！請在著水前拉平機頭`);
  }

  // Update Audio
  audio.update(physics.throttle, physics.speed, physics.inWater);

  // Update Camera
  const mode = CAMERA_MODES[camModeIdx].id;
  if (mode === 'chase') {
    const desiredOffset = new THREE.Vector3(0, 5.2, 16.5).applyQuaternion(physics.quaternion);
    const desiredPos = physics.position.clone().add(desiredOffset);
    desiredPos.y = Math.max(1.6, desiredPos.y);
    camPos.lerp(desiredPos, 1 - Math.exp(-6.5 * dt));

    const lookAhead = new THREE.Vector3(0, 1.8, -12).applyQuaternion(physics.quaternion);
    camTarget.lerp(physics.position.clone().add(lookAhead), 1 - Math.exp(-9 * dt));
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  } else if (mode === 'cockpit') {
    const eyePos = new THREE.Vector3(0, 2.35, -0.9).applyQuaternion(physics.quaternion).add(physics.position);
    const lookPt = new THREE.Vector3(0, 2.15, -35).applyQuaternion(physics.quaternion).add(physics.position);
    camera.position.copy(eyePos);
    camera.lookAt(lookPt);
  } else {
    // Cinematic orbit cam
    const orbitAngle = elapsedTime * 0.28;
    const offset = new THREE.Vector3(Math.cos(orbitAngle) * 18, 5.5, Math.sin(orbitAngle) * 18);
    camPos.lerp(physics.position.clone().add(offset), 1 - Math.exp(-4 * dt));
    camPos.y = Math.max(2.0, camPos.y);
    camera.position.copy(camPos);
    camera.lookAt(physics.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
  }

  // Update HUD
  const phase = physics.getFlightPhase();
  hudPhase.textContent = phase.label;
  hudPhase.className = `phase-badge ${phase.cls}`;

  const knots = Math.round(physics.speed * 1.94384);
  const alt = Math.max(0, Math.round(physics.position.y));
  hudSpeed.innerHTML = `${knots} <small>kt</small>`;
  hudAlt.innerHTML = `${alt} <small>m</small>`;
  hudVs.innerHTML = `${physics.verticalSpeed >= 0 ? '+' : ''}${physics.verticalSpeed.toFixed(1)} <small>m/s</small>`;
  hudHdg.textContent = `${String(Math.round(physics.headingDeg)).padStart(3, '0')}°`;

  const throttlePct = Math.round(physics.throttle * 100);
  hudThrottlePct.textContent = `${throttlePct}%`;
  hudThrottleBar.style.width = `${throttlePct}%`;
  hudFlaps.textContent = physics.flapsDown ? '展開 (25°)' : '收起 (0°)';
  hudWater.textContent = physics.inWater ? '接觸水面' : '離水飛行';
  hudRings.textContent = `${ringStats.passedCount} / ${ringStats.totalCount}`;

  hudPitch.textContent = `俯仰 ${Math.round(physics.pitchDeg)}°`;
  hudRoll.textContent = `滾轉 ${Math.round(physics.rollDeg)}°`;
  attitudeHorizon.style.transform = `translateY(${THREE.MathUtils.clamp(physics.pitchDeg * 0.7, -25, 25)}px) rotate(${-physics.rollDeg}deg)`;

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
