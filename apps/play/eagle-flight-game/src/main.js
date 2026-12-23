import * as THREE from 'three';
import { createWorld } from './world.js';
import { createEagle } from './eagle.js';
import { FlightController } from './flight.js';
import { ChaseCamera } from './camera.js';
import { PreyManager } from './prey.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.3,
  2800
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.65;
document.body.appendChild(renderer.domElement);

// 初始化世界、老鷹模型、獵物與控制器
const world = createWorld(scene);
const eagle = createEagle();
scene.add(eagle.mesh);

const flight = new FlightController();
const chaseCamera = new ChaseCamera(camera);
const preyManager = new PreyManager(
  scene,
  document.getElementById('waypoints'),
  6,
  world.getTerrainHeight
);

// 按 V 鍵切換老鷹視角（第三人稱 / 第一人稱鷹眼 / 遠景電影視角）
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyV' && !e.repeat) {
    chaseCamera.cycleMode();
  }
});

// 飽食度狀態
let belly = 20;
const targetPreyGoal = 5;

// HUD DOM 元素
const staminaBar = document.getElementById('stamina-bar');
const bellyBar = document.getElementById('belly-bar');
const speedVal = document.getElementById('speed-val');
const climbVal = document.getElementById('climb-val');
const altVal = document.getElementById('alt-val');
const flightMode = document.getElementById('flight-mode');
const cameraMode = document.getElementById('camera-mode');
const goalEat = document.getElementById('goal-eat');

function updateHud(dt) {
  belly = Math.max(0, belly - 0.35 * dt);

  const kmh = Math.round(flight.speed * 3.6);
  const alt = Math.round(flight.position.y);
  const climb = flight.climbRate.toFixed(1);

  staminaBar.style.width = `${flight.stamina.toFixed(1)}%`;
  bellyBar.style.width = `${belly.toFixed(1)}%`;
  speedVal.textContent = `${kmh} km/h`;
  climbVal.textContent = `${flight.climbRate >= 0 ? '+' : ''}${climb} m/s`;
  altVal.textContent = `${alt} m`;

  if (flight.inThermal) {
    flightMode.textContent = '🌀 乘著熱氣流爬升';
  } else if (flight.isFlapping) {
    flightMode.textContent = '🪽 振翅爬升中';
  } else if (flight.pitch < -0.35 && flight.speed > 30) {
    flightMode.textContent = '⚡ 高速俯衝中';
  } else {
    flightMode.textContent = '🦅 滑翔巡航中';
  }

  cameraMode.textContent = `📷 ${chaseCamera.modeLabel}`;

  if (preyManager.caughtCount >= targetPreyGoal) {
    goalEat.textContent = `[✓] 獵捕飽食 (${preyManager.caughtCount} / ${targetPreyGoal})`;
    goalEat.classList.add('done');
  } else {
    goalEat.textContent = `[ ] 獵捕飽食 (${preyManager.caughtCount} / ${targetPreyGoal})`;
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  world.updateWorld(dt, elapsed);
  flight.update(dt, eagle.mesh, {
    pillars: world.pillars,
    thermals: world.thermals,
    getTerrainHeight: world.getTerrainHeight
  });

  eagle.updateAnimation(dt, {
    isFlapping: flight.isFlapping,
    speed: flight.speed,
    pitch: flight.pitch
  });

  chaseCamera.update(dt, flight, eagle.mesh);

  const caught = preyManager.update(dt, flight.position, camera);
  if (caught) {
    belly = Math.min(100, belly + 25);
    flight.stamina = Math.min(100, flight.stamina + 30);
  }

  updateHud(dt);
  renderer.render(scene, camera);
}

animate();
