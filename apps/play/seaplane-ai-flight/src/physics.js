import * as THREE from 'three';
import { getWaveHeight } from './water.js';

export class SeaplanePhysics {
  constructor() {
    this.reset();
  }

  reset() {
    this.position = new THREE.Vector3(0, 0.4, 24);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.quaternion = new THREE.Quaternion();
    this.throttle = 0; // 0..1
    this.flapsDown = false;
    this.inWater = true;
    this.wasInWater = true;
    this.airborneTime = 0;
    this.lastLandingEvent = null;

    // Telemetry
    this.speed = 0;
    this.verticalSpeed = 0;
    this.pitchDeg = 0;
    this.rollDeg = 0;
    this.headingDeg = 0;
    this.stallWarning = false;
  }

  update(dt, input, time) {
    const clampedDt = Math.min(dt, 0.05);

    // Throttle control
    if (input.throttleUp) this.throttle = Math.min(1, this.throttle + 0.48 * clampedDt);
    if (input.throttleDown) this.throttle = Math.max(0, this.throttle - 0.55 * clampedDt);
    if (input.brake && this.inWater) {
      this.throttle = Math.max(0, this.throttle - 0.9 * clampedDt);
    }

    // Local axes
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quaternion).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.quaternion).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quaternion).normalize();

    this.speed = this.velocity.length();
    const forwardSpeed = Math.max(0, this.velocity.dot(forward));

    // Control authority scales with airflow (or water rudder on water)
    const airAuthority = THREE.MathUtils.clamp(forwardSpeed / 22, 0.15, 1.0);
    const pitchRate = 1.15 * airAuthority;
    const rollRate = 1.65 * airAuthority;
    const yawRate = this.inWater ? 0.95 : 0.72 * airAuthority;

    const pitchDelta = input.pitch * pitchRate * clampedDt;
    const rollDelta = -input.roll * rollRate * clampedDt;
    // On water, A/D also helps steer gently like a water rudder
    const effectiveYaw = this.inWater ? input.yaw + input.roll * 0.65 : input.yaw;
    const yawDelta = -effectiveYaw * yawRate * clampedDt;

    const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitchDelta);
    const qRoll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rollDelta);
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawDelta);

    this.quaternion.multiply(qYaw).multiply(qPitch).multiply(qRoll).normalize();

    // Gentle auto-leveling stability on roll/pitch when no input
    const euler = new THREE.Euler().setFromQuaternion(this.quaternion, 'YXZ');
    if (Math.abs(input.roll) < 0.05) {
      euler.z *= Math.pow(0.45, clampedDt);
    }
    if (this.inWater && Math.abs(input.pitch) < 0.05) {
      euler.x *= Math.pow(0.18, clampedDt);
    }
    // Clamp extreme pitch
    euler.x = THREE.MathUtils.clamp(euler.x, -1.15, 1.15);
    this.quaternion.setFromEuler(euler);

    // Forces
    const gravity = 9.81;
    const mass = 1.0;
    const force = new THREE.Vector3(0, -gravity * mass, 0);

    // Thrust
    const maxThrust = 34.0;
    const thrust = forward.clone().multiplyScalar(this.throttle * maxThrust);
    force.add(thrust);

    // Aerodynamic Lift
    const flapBonus = this.flapsDown ? 1.38 : 1.0;
    const aoaLift = 0.024 * flapBonus * (1.0 + Math.sin(euler.x) * 1.4);
    const liftMag = Math.min(28.0, forwardSpeed * forwardSpeed * aoaLift);
    force.add(up.clone().multiplyScalar(liftMag));

    // Aerodynamic Drag
    const dragCoeff = this.flapsDown ? 0.0115 : 0.0072;
    const airDrag = this.velocity.clone().multiplyScalar(-dragCoeff * this.speed);
    force.add(airDrag);

    // Weathercock / side-slip alignment (keeps velocity mostly aligned with nose in flight)
    if (this.speed > 2) {
      const alignedVel = forward.clone().multiplyScalar(forwardSpeed);
      const sideSlip = this.velocity.clone().sub(alignedVel);
      this.velocity.sub(sideSlip.multiplyScalar(Math.min(1, 2.2 * clampedDt)));
    }

    // Water Buoyancy & Hydrodynamics
    const waveY = getWaveHeight(this.position.x, this.position.z, time);
    const waterLine = waveY + 0.25;
    this.wasInWater = this.inWater;
    this.inWater = this.position.y <= waterLine;

    this.lastLandingEvent = null;

    if (this.inWater) {
      const immersion = Math.max(0, waterLine - this.position.y);
      // Buoyant upward force + vertical damping
      const buoyancy = immersion * 46.0 - this.velocity.y * 6.5;
      force.y += buoyancy;

      // Hydrodynamic drag: higher at displacement speed, lower when planing ("on the step")
      const planingFactor = forwardSpeed > 15 ? 0.45 : 1.0;
      const brakeDrag = input.brake ? 2.4 : 0.32 * planingFactor;
      force.x -= this.velocity.x * brakeDrag;
      force.z -= this.velocity.z * brakeDrag;

      // Touchdown detection
      if (!this.wasInWater && this.airborneTime > 1.2) {
        const vs = this.velocity.y;
        if (Math.abs(vs) < 3.6) {
          this.lastLandingEvent = { type: 'smooth', vs };
        } else if (Math.abs(vs) < 7.5) {
          this.lastLandingEvent = { type: 'firm', vs };
        } else {
          this.lastLandingEvent = { type: 'hard', vs };
          this.velocity.y = Math.abs(vs) * 0.38; // bounce
        }
      }
      this.airborneTime = 0;
    } else {
      this.airborneTime += clampedDt;
    }

    // Integrate velocity & position
    this.velocity.addScaledVector(force, clampedDt / mass);
    this.position.addScaledVector(this.velocity, clampedDt);

    // Hard floor safety so plane never sinks under ocean
    if (this.position.y < waveY - 0.65) {
      this.position.y = waveY - 0.65;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }

    // Update Telemetry
    this.speed = this.velocity.length();
    this.verticalSpeed = this.velocity.y;
    const finalEuler = new THREE.Euler().setFromQuaternion(this.quaternion, 'YXZ');
    this.pitchDeg = THREE.MathUtils.radToDeg(finalEuler.x);
    this.rollDeg = THREE.MathUtils.radToDeg(finalEuler.z);
    let hdg = (-THREE.MathUtils.radToDeg(finalEuler.y)) % 360;
    if (hdg < 0) hdg += 360;
    this.headingDeg = hdg;

    const stallThreshold = this.flapsDown ? 15.5 : 19.0;
    this.stallWarning = !this.inWater && this.speed < stallThreshold && this.pitchDeg > 12;
  }

  getFlightPhase() {
    if (this.stallWarning) return { label: '失速警告 STALL', cls: 'stall' };
    if (!this.inWater) {
      if (this.verticalSpeed > 2.2) return { label: '爬升 CLIMBING', cls: 'airborne' };
      if (this.verticalSpeed < -2.2) return { label: '進場下降 DESCENDING', cls: 'airborne' };
      return { label: '自由巡航 CRUISING', cls: 'airborne' };
    }
    if (this.speed > 17) return { label: '水上滑躍起飛 TAKEOFF', cls: '' };
    if (this.speed > 2.5) return { label: '水面滑行 TAXIING', cls: '' };
    return { label: '水面停泊 MOORED', cls: '' };
  }
}
