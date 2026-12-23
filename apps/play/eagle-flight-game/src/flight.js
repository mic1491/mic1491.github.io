import * as THREE from 'three';

/**
 * 老鷹飛行物理與鍵盤輸入控制器。
 * 支援俯衝加速、爬升減速、滾轉轉向、熱氣流爬升與石柱碰撞反彈。
 */
export class FlightController {
  constructor() {
    this.position = new THREE.Vector3(0, 140, 120);
    this.yaw = 0;
    this.pitch = -0.05;
    this.roll = 0;

    this.speed = 20; // m/s (約 72 km/h)
    this.minSpeed = 11;
    this.maxSpeed = 48;

    this.stamina = 100;
    this.climbRate = 0;
    this.isFlapping = false;
    this.inThermal = false;

    this.keys = new Set();
    this._forward = new THREE.Vector3();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  /**
   * 更新飛行狀態並處理熱氣流與石柱碰撞。
   * @param {number} dt 幀間隔秒數
   * @param {THREE.Object3D} targetMesh
   * @param {{ pillars?: Array, thermals?: Array }} env
   */
  update(dt, targetMesh, env = {}) {
    const pitchInput =
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);

    const turnInput =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);

    const wantFlap = this.keys.has('Space');

    // 俯仰與滾轉角平滑插值
    const targetPitchSpeed = pitchInput * 1.15;
    this.pitch = THREE.MathUtils.clamp(this.pitch + targetPitchSpeed * dt, -1.05, 0.95);

    const targetRoll = turnInput * 0.78;
    this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, dt * 4.5);

    // 滾轉傾斜自然帶動偏航轉向（Banked Turn）
    this.yaw += this.roll * 1.25 * dt;

    // 檢查是否位於熱氣流上升區內
    this.inThermal = false;
    if (env.thermals) {
      for (const thermal of env.thermals) {
        if (this.position.y <= thermal.maxHeight) {
          const dx = this.position.x - thermal.x;
          const dz = this.position.z - thermal.z;
          if (dx * dx + dz * dz < thermal.radius * thermal.radius) {
            this.inThermal = true;
            break;
          }
        }
      }
    }

    // 振翅與體力消耗 / 滑翔或熱氣流恢復
    if (wantFlap && this.stamina > 2) {
      this.isFlapping = true;
      this.stamina = Math.max(0, this.stamina - 22 * dt);
      this.speed += 14 * dt;
    } else {
      this.isFlapping = false;
      const regenRate = this.inThermal ? 24 : 11;
      this.stamina = Math.min(100, this.stamina + regenRate * dt);
    }

    // 重力與升力轉換：俯衝加速、爬升消耗動能
    const gravityEffect = -Math.sin(this.pitch) * 18 * dt;
    const airDrag = (this.speed - 18) * 0.18 * dt;
    this.speed = THREE.MathUtils.clamp(this.speed + gravityEffect - airDrag, this.minSpeed, this.maxSpeed);

    // 更新三維方向與位置
    this._euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
    targetMesh.quaternion.setFromEuler(this._euler);

    this._forward.set(0, 0, -1).applyEuler(this._euler).normalize();
    const prevY = this.position.y;
    this.position.addScaledVector(this._forward, this.speed * dt);

    // 垂直升力：熱氣流提供免費大幅爬升，振翅次之，純滑翔微幅下沉
    if (this.inThermal) {
      this.position.y += 12.5 * dt;
    } else if (this.isFlapping) {
      this.position.y += 4.5 * dt;
    } else {
      this.position.y -= 1.2 * dt;
    }

    // 石柱圓柱碰撞偵測與柔和推離
    if (env.pillars) {
      const eagleRadius = 2.4;
      for (const pillar of env.pillars) {
        if (this.position.y < pillar.height + 1.5) {
          const dx = this.position.x - pillar.x;
          const dz = this.position.z - pillar.z;
          const minDist = pillar.radius + eagleRadius;
          const distSq = dx * dx + dz * dz;

          if (distSq < minDist * minDist && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            this.position.x = pillar.x + nx * minDist;
            this.position.z = pillar.z + nz * minDist;
            this.speed = Math.max(this.minSpeed, this.speed * 0.88);
          }
        }
      }
    }

    // 地形與海面高度碰撞防護（確保不會穿入山脈、峽谷壁或海底）
    const groundY = env.getTerrainHeight ? env.getTerrainHeight(this.position.x, this.position.z) : 0;
    const minFlightHeight = Math.max(2.5, groundY + 3.5);
    if (this.position.y < minFlightHeight) {
      this.position.y = minFlightHeight;
      if (this.pitch < 0) this.pitch = 0.08;
    }

    this.climbRate = (this.position.y - prevY) / Math.max(dt, 0.0001);
    targetMesh.position.copy(this.position);
  }
}
