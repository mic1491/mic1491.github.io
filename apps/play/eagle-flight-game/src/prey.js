import * as THREE from 'three';

/**
 * 獵物系統：在峽谷中生成盤旋的斑鳩（Dove），負責捕捉判定與 3D -> 2D 距離標記投影。
 */
export class PreyManager {
  /**
   * @param {THREE.Scene} scene
   * @param {HTMLElement} waypointContainer
   * @param {number} count
   */
  constructor(scene, waypointContainer, count = 5, getTerrainHeight = null) {
    this.scene = scene;
    this.container = waypointContainer;
    this.getTerrainHeight = getTerrainHeight;
    this.preys = [];
    this.caughtCount = 0;
    this._projVec = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      this.preys.push(this._createPrey());
    }
  }

  _createPrey() {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 7), bodyMat);
    body.scale.set(0.8, 0.75, 1.5);
    group.add(body);

    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.45), wingMat);
    leftWing.position.set(-0.6, 0.05, 0);
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.45), wingMat);
    rightWing.position.set(0.6, 0.05, 0);
    group.add(leftWing, rightWing);

    // 建立對應的 HUD 追蹤標記
    const markerEl = document.createElement('div');
    markerEl.className = 'waypoint-marker';
    markerEl.innerHTML = `<div class="waypoint-ring"></div><div class="waypoint-label">Dove</div>`;
    this.container.appendChild(markerEl);

    const prey = {
      mesh: group,
      leftWing,
      rightWing,
      markerEl,
      labelEl: markerEl.querySelector('.waypoint-label'),
      centerX: 0,
      centerZ: 0,
      orbitRadius: 25 + Math.random() * 30,
      altitude: 65 + Math.random() * 90,
      angle: Math.random() * Math.PI * 2,
      speed: 0.45 + Math.random() * 0.35
    };

    this._randomizeOrbit(prey);
    this.scene.add(group);
    return prey;
  }

  _randomizeOrbit(prey) {
    const dir = Math.random() * Math.PI * 2;
    const dist = 90 + Math.random() * 520;
    prey.centerX = Math.cos(dir) * dist;
    prey.centerZ = Math.sin(dir) * dist;
    const baseTerrain = this.getTerrainHeight
      ? Math.max(0, this.getTerrainHeight(prey.centerX, prey.centerZ))
      : 0;
    prey.altitude = baseTerrain + 38 + Math.random() * 60;
  }

  /**
   * 更新獵物盤旋位置、檢查老鷹是否成功獵捕，並更新螢幕追蹤標記。
   * @param {number} dt
   * @param {THREE.Vector3} eaglePos
   * @param {THREE.Camera} camera
   * @returns {boolean} 本幀是否有成功獵捕到獵物
   */
  update(dt, eaglePos, camera) {
    let caughtThisFrame = false;
    const widthHalf = window.innerWidth / 2;
    const heightHalf = window.innerHeight / 2;

    for (const prey of this.preys) {
      prey.angle += prey.speed * dt;
      const x = prey.centerX + Math.cos(prey.angle) * prey.orbitRadius;
      const z = prey.centerZ + Math.sin(prey.angle) * prey.orbitRadius;
      const y = prey.altitude + Math.sin(prey.angle * 2) * 3.5;

      prey.mesh.position.set(x, y, z);
      prey.mesh.rotation.y = -prey.angle;

      // 簡單拍翅動畫
      const flap = Math.sin(performance.now() * 0.012 + prey.angle) * 0.45;
      prey.leftWing.rotation.z = -flap;
      prey.rightWing.rotation.z = flap;

      // 獵捕距離判定
      const dist = prey.mesh.position.distanceTo(eaglePos);
      if (dist < 6.5) {
        this.caughtCount += 1;
        caughtThisFrame = true;
        this._randomizeOrbit(prey);
      }

      // 3D 世界座標投影至 2D 螢幕空間
      this._projVec.copy(prey.mesh.position).project(camera);
      const isInFront = this._projVec.z < 1;

      if (isInFront && dist < 480) {
        const screenX = this._projVec.x * widthHalf + widthHalf;
        const screenY = -(this._projVec.y * heightHalf) + heightHalf;
        prey.markerEl.style.display = 'flex';
        prey.markerEl.style.left = `${screenX}px`;
        prey.markerEl.style.top = `${screenY}px`;
        prey.labelEl.textContent = `Dove · ${Math.round(dist)} m`;
      } else {
        prey.markerEl.style.display = 'none';
      }
    }

    return caughtThisFrame;
  }
}
