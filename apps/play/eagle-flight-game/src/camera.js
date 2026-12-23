import * as THREE from 'three';

/**
 * 多視角攝影機控制器：
 * 支援按 V 鍵切換「第三人稱追尾 / 第一人稱老鷹視角 / 遠景電影視角」，並支援滑鼠拖曳環繞觀察。
 */
export class ChaseCamera {
  /**
   * @param {THREE.PerspectiveCamera} camera
   */
  constructor(camera) {
    this.camera = camera;
    this.modes = ['chase', 'firstPerson', 'cinematic'];
    this.modeIndex = 0;

    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this._isDragging = false;
    this._lastX = 0;
    this._lastY = 0;

    this._desiredPos = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    this._chaseOffset = new THREE.Vector3(0, 2.6, 9.5);
    this._cinematicOffset = new THREE.Vector3(6.5, 5.0, 17.5);
    this._fpOffset = new THREE.Vector3(0, 0.25, -1.6);

    this._lookAheadChase = new THREE.Vector3(0, 0.6, -14);
    this._lookAheadFp = new THREE.Vector3(0, 0.0, -40);

    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this._isDragging = true;
        this._lastX = e.clientX;
        this._lastY = e.clientY;
      }
    });

    window.addEventListener('mouseup', () => {
      this._isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this._isDragging || this.currentMode === 'firstPerson') return;
      const dx = e.clientX - this._lastX;
      const dy = e.clientY - this._lastY;
      this._lastX = e.clientX;
      this._lastY = e.clientY;

      this.orbitYaw -= dx * 0.005;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.004, -0.7, 0.7);
    });
  }

  get currentMode() {
    return this.modes[this.modeIndex];
  }

  get modeLabel() {
    switch (this.currentMode) {
      case 'firstPerson':
        return '第一人稱鷹眼';
      case 'cinematic':
        return '遠景電影視角';
      default:
        return '第三人稱追尾';
    }
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % this.modes.length;
    // 切換視角時重設滑鼠環繞偏移
    this.orbitYaw = 0;
    this.orbitPitch = 0;
  }

  /**
   * @param {number} dt
   * @param {import('./flight.js').FlightController} flight
   * @param {THREE.Object3D} eagleMesh
   */
  update(dt, flight, eagleMesh) {
    const mode = this.currentMode;

    // 第一人稱時隱藏老鷹自身模型以免遮擋視線
    if (eagleMesh) {
      eagleMesh.visible = mode !== 'firstPerson';
    }

    if (mode === 'firstPerson') {
      this._euler.set(flight.pitch, flight.yaw, flight.roll * 0.55, 'YXZ');
      this._desiredPos.copy(this._fpOffset).applyEuler(this._euler).add(flight.position);
      this.camera.position.copy(this._desiredPos);

      this._lookTarget.copy(this._lookAheadFp).applyEuler(this._euler).add(flight.position);
      this.camera.lookAt(this._lookTarget);
    } else {
      // 未拖曳時緩慢回正環繞角
      if (!this._isDragging) {
        this.orbitYaw = THREE.MathUtils.lerp(this.orbitYaw, 0, dt * 1.6);
        this.orbitPitch = THREE.MathUtils.lerp(this.orbitPitch, 0, dt * 1.6);
      }

      const baseOffset = mode === 'cinematic' ? this._cinematicOffset : this._chaseOffset;
      this._euler.set(
        flight.pitch * 0.65 + this.orbitPitch,
        flight.yaw + this.orbitYaw,
        flight.roll * 0.25,
        'YXZ'
      );

      this._desiredPos.copy(baseOffset).applyEuler(this._euler).add(flight.position);
      this.camera.position.lerp(this._desiredPos, 1 - Math.exp(-8 * dt));

      this._lookTarget.copy(this._lookAheadChase).applyEuler(
        new THREE.Euler(flight.pitch * 0.65, flight.yaw, 0, 'YXZ')
      ).add(flight.position);
      this.camera.lookAt(this._lookTarget);
    }

    // 速度越快 FOV 越廣，強化俯衝速度感
    const speedRatio = THREE.MathUtils.clamp((flight.speed - 12) / 36, 0, 1);
    const baseFov = mode === 'firstPerson' ? 72 : 60;
    const targetFov = THREE.MathUtils.lerp(baseFov, baseFov + 18, speedRatio);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 5);
    this.camera.updateProjectionMatrix();
  }
}
