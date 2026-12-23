import * as THREE from 'three';
import { createAircraftSkinTextures } from './textures.js';

export class SeaplaneModel {
  constructor(scene, maxAnisotropy = 8) {
    this.group = new THREE.Group();
    this.scene = scene;
    this.skinTex = createAircraftSkinTextures(maxAnisotropy);

    this._buildAirframe();
    this._buildSpraySystem();
    this.scene.add(this.group);
  }

  _createAirfoilShape(chord = 1.9, thickness = 0.24) {
    const shape = new THREE.Shape();
    shape.moveTo(-chord * 0.5, 0);
    shape.bezierCurveTo(-chord * 0.45, thickness * 0.85, -chord * 0.1, thickness, chord * 0.5, 0.01);
    shape.bezierCurveTo(chord * 0.1, -thickness * 0.35, -chord * 0.45, -thickness * 0.4, -chord * 0.5, 0);
    return shape;
  }

  _buildAirframe() {
    const whitePaint = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      map: this.skinTex.map,
      bumpMap: this.skinTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.28,
      metalness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.25,
    });

    const redPaint = new THREE.MeshPhysicalMaterial({
      color: 0xc81e1e,
      bumpMap: this.skinTex.bumpMap,
      bumpScale: 0.012,
      roughness: 0.24,
      metalness: 0.28,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.35,
    });

    const brushedMetal = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      bumpMap: this.skinTex.bumpMap,
      bumpScale: 0.01,
      roughness: 0.32,
      metalness: 0.85,
      envMapIntensity: 1.4,
    });

    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.72,
    });

    const canopyGlass = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.52,
      envMapIntensity: 1.8,
    });

    const floatHullMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      map: this.skinTex.map,
      bumpMap: this.skinTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.3,
      metalness: 0.35,
      clearcoat: 0.6,
    });

    // 1. Sculpted Fuselage (Lathe along Z axis)
    const fuseProfile = [
      new THREE.Vector2(0.01, -3.95), // nose tip
      new THREE.Vector2(0.46, -3.85), // cowling front
      new THREE.Vector2(0.68, -3.1),  // cowling rear
      new THREE.Vector2(0.76, -2.0),  // forward cabin
      new THREE.Vector2(0.80, -0.4),  // mid cabin
      new THREE.Vector2(0.72, 1.2),   // aft cabin
      new THREE.Vector2(0.48, 2.8),   // tail boom
      new THREE.Vector2(0.24, 4.7),   // tail tip
      new THREE.Vector2(0.01, 4.95),
    ];
    const fuselageGeo = new THREE.LatheGeometry(fuseProfile, 24);
    fuselageGeo.rotateX(Math.PI / 2);
    fuselageGeo.scale(0.92, 1.08, 1.0);
    const fuselage = new THREE.Mesh(fuselageGeo, whitePaint);
    fuselage.position.set(0, 1.55, 0);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.group.add(fuselage);

    // Red Nose Cowling Band & Side Accent Stripe
    const cowlGeo = new THREE.CylinderGeometry(0.56, 0.71, 1.05, 24);
    cowlGeo.rotateX(Math.PI / 2);
    cowlGeo.scale(0.92, 1.05, 1.0);
    const cowl = new THREE.Mesh(cowlGeo, redPaint);
    cowl.position.set(0, 1.55, -3.35);
    cowl.castShadow = true;
    this.group.add(cowl);

    // Engine Air Intake Grille
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.12), darkMetal);
    intake.position.set(0, 1.15, -3.86);
    this.group.add(intake);

    // Side Racing Stripe
    const stripeGeo = new THREE.CylinderGeometry(0.79, 0.51, 4.4, 24, 1, true, -0.35, 0.7);
    stripeGeo.rotateX(Math.PI / 2);
    const stripeL = new THREE.Mesh(stripeGeo, redPaint);
    stripeL.rotation.z = Math.PI / 2;
    stripeL.position.set(0, 1.48, 0.5);
    // Simple tapered side trim
    const trimGeo = new THREE.BoxGeometry(1.48, 0.14, 4.9);
    const trim = new THREE.Mesh(trimGeo, redPaint);
    trim.position.set(0, 1.45, 0.3);
    this.group.add(trim);

    // 2. Cockpit Interior + Curved Canopy
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
    const seatL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.42), seatMat);
    seatL.position.set(-0.24, 1.85, -0.7);
    const seatR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.42), seatMat);
    seatR.position.set(0.24, 1.85, -0.7);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 0.35), darkMetal);
    dash.position.set(0, 1.92, -1.55);
    this.group.add(seatL, seatR, dash);

    const canopyGeo = new THREE.SphereGeometry(0.74, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
    canopyGeo.scale(0.88, 0.92, 2.05);
    const canopy = new THREE.Mesh(canopyGeo, canopyGlass);
    canopy.position.set(0, 1.92, -0.82);
    this.group.add(canopy);

    // 3. Airfoil Main Wing
    const airfoilShape = this._createAirfoilShape(1.95, 0.24);
    const wingGeo = new THREE.ExtrudeGeometry(airfoilShape, {
      depth: 11.4,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 16,
    });
    wingGeo.rotateY(Math.PI / 2);
    wingGeo.translate(-5.7, 2.58, -0.25);
    const wing = new THREE.Mesh(wingGeo, whitePaint);
    wing.castShadow = true;
    wing.receiveShadow = true;
    this.group.add(wing);

    // Wing Red Tips
    const tipGeo = new THREE.BoxGeometry(0.72, 0.24, 1.92);
    const leftTip = new THREE.Mesh(tipGeo, redPaint);
    leftTip.position.set(-5.55, 2.62, -0.25);
    const rightTip = new THREE.Mesh(tipGeo, redPaint);
    rightTip.position.set(5.55, 2.62, -0.25);
    this.group.add(leftTip, rightTip);

    // Animated Flaps & Ailerons
    const flapGeo = new THREE.BoxGeometry(2.5, 0.09, 0.42);
    this.leftFlap = new THREE.Mesh(flapGeo, redPaint);
    this.leftFlap.position.set(-2.1, 2.54, 0.82);
    this.rightFlap = new THREE.Mesh(flapGeo, redPaint);
    this.rightFlap.position.set(2.1, 2.54, 0.82);
    this.group.add(this.leftFlap, this.rightFlap);

    // Streamlined Wing Struts
    const strutGeo = new THREE.CylinderGeometry(0.045, 0.055, 2.55, 10);
    strutGeo.scale(0.7, 1, 1.6);
    const leftStrut = new THREE.Mesh(strutGeo, darkMetal);
    leftStrut.position.set(-2.1, 1.85, -0.25);
    leftStrut.rotation.z = 0.72;
    const rightStrut = new THREE.Mesh(strutGeo, darkMetal);
    rightStrut.position.set(2.1, 1.85, -0.25);
    rightStrut.rotation.z = -0.72;
    this.group.add(leftStrut, rightStrut);

    // 4. Tailplane & Vertical Stabilizer
    const hStabShape = this._createAirfoilShape(1.05, 0.13);
    const hStabGeo = new THREE.ExtrudeGeometry(hStabShape, { depth: 3.9, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03 });
    hStabGeo.rotateY(Math.PI / 2);
    hStabGeo.translate(-1.95, 1.72, 4.35);
    const hStab = new THREE.Mesh(hStabGeo, whitePaint);
    hStab.castShadow = true;
    this.group.add(hStab);

    const vStabShape = new THREE.Shape();
    vStabShape.moveTo(0, 0);
    vStabShape.lineTo(1.25, 0);
    vStabShape.lineTo(1.05, 1.5);
    vStabShape.lineTo(0.45, 1.55);
    vStabShape.closePath();
    const vStabGeo = new THREE.ExtrudeGeometry(vStabShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 });
    vStabGeo.rotateY(Math.PI / 2);
    vStabGeo.translate(-0.06, 1.75, 3.65);
    const vStab = new THREE.Mesh(vStabGeo, redPaint);
    vStab.castShadow = true;
    this.group.add(vStab);

    this.rudder = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.42, 0.45), whitePaint);
    this.rudder.position.set(0, 2.45, 5.05);
    this.group.add(this.rudder);

    // 5. Sculpted Twin Pontoons with Stepped Hull & Spreader Bars
    this._buildPontoon(-1.25, floatHullMat, redPaint, brushedMetal, darkMetal);
    this._buildPontoon(1.25, floatHullMat, redPaint, brushedMetal, darkMetal);

    // Cross Spreader Bars between Pontoons
    const barGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.5, 10);
    barGeo.rotateZ(Math.PI / 2);
    const frontBar = new THREE.Mesh(barGeo, brushedMetal);
    frontBar.position.set(0, 0.38, -1.3);
    const rearBar = new THREE.Mesh(barGeo, brushedMetal);
    rearBar.position.set(0, 0.38, 1.1);
    this.group.add(frontBar, rearBar);

    // 6. Metallic Propeller Spinner & 3 Blades
    this.propGroup = new THREE.Group();
    this.propGroup.position.set(0, 1.55, -4.02);

    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.52, 20), brushedMetal);
    spinner.rotation.x = -Math.PI / 2;
    this.propGroup.add(spinner);

    const bladeGeo = new THREE.BoxGeometry(0.15, 2.1, 0.035);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(bladeGeo, darkMetal);
      blade.rotation.z = (i * Math.PI) / 3;
      blade.rotation.y = 0.25;
      this.propGroup.add(blade);
    }

    const discGeo = new THREE.CircleGeometry(1.12, 32);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.propDisc = new THREE.Mesh(discGeo, discMat);
    this.propGroup.add(this.propDisc);

    this.group.add(this.propGroup);

    // Wingtip Navigation Lights
    const navLeft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    navLeft.position.set(-5.9, 2.65, -0.4);
    const navRight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: 0x34c759 }));
    navRight.position.set(5.9, 2.65, -0.4);
    this.group.add(navLeft, navRight);
  }

  _buildPontoon(xOffset, hullMat, redMat, brushedMetal, darkMetal) {
    const pGroup = new THREE.Group();
    pGroup.position.set(xOffset, 0.12, -0.2);

    // Main float body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.5, 4.9), hullMat);
    body.castShadow = true;
    pGroup.add(body);

    // Curved bow nose
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.05, 14), redMat);
    bow.rotation.x = -Math.PI / 2;
    bow.position.set(0, 0.05, -2.95);
    pGroup.add(bow);

    // Stern taper
    const stern = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 12), hullMat);
    stern.rotation.x = Math.PI / 2;
    stern.position.set(0, 0.06, 2.85);
    pGroup.add(stern);

    // Rubber bumper keel strip
    const keel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 4.6), darkMetal);
    keel.position.set(0, -0.26, -0.1);
    pGroup.add(keel);

    // Pontoon struts
    const strutGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.25, 8);
    const frontStrut = new THREE.Mesh(strutGeo, brushedMetal);
    frontStrut.position.set(-xOffset * 0.28, 0.72, -1.2);
    frontStrut.rotation.z = xOffset > 0 ? 0.35 : -0.35;

    const rearStrut = new THREE.Mesh(strutGeo, brushedMetal);
    rearStrut.position.set(-xOffset * 0.28, 0.72, 1.2);
    rearStrut.rotation.z = xOffset > 0 ? 0.35 : -0.35;

    pGroup.add(frontStrut, rearStrut);
    this.group.add(pGroup);
  }

  _buildSpraySystem() {
    this.sprayCount = 140;
    const positions = new Float32Array(this.sprayCount * 3);
    this.sprayVelocities = [];
    this.sprayLife = new Float32Array(this.sprayCount);

    for (let i = 0; i < this.sprayCount; i++) {
      positions[i * 3 + 1] = -999;
      this.sprayVelocities.push(new THREE.Vector3());
      this.sprayLife[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xf0f9ff,
      size: 0.9,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });

    this.sprayPoints = new THREE.Points(geo, mat);
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);
    this.sprayCursor = 0;
  }

  emitSpray(worldPos, speed) {
    const count = speed > 18 ? 4 : 2;
    const posAttr = this.sprayPoints.geometry.attributes.position;

    for (let c = 0; c < count; c++) {
      const idx = this.sprayCursor;
      this.sprayCursor = (this.sprayCursor + 1) % this.sprayCount;

      const side = c % 2 === 0 ? -1.25 : 1.25;
      const offset = new THREE.Vector3(side + (Math.random() - 0.5) * 0.45, 0.12, 1.9).applyQuaternion(
        this.group.quaternion
      );

      posAttr.setXYZ(idx, worldPos.x + offset.x, Math.max(0.1, worldPos.y + offset.y), worldPos.z + offset.z);

      this.sprayVelocities[idx].set(
        (Math.random() - 0.5) * 4.2,
        1.4 + Math.random() * (speed * 0.16),
        (Math.random() - 0.5) * 4.2
      );
      this.sprayLife[idx] = 0.75 + Math.random() * 0.55;
    }
    posAttr.needsUpdate = true;
  }

  updateVisuals(dt, throttle, flapsDown, yawInput, inWater, speed) {
    const rpm = 4 + throttle * 44;
    this.propGroup.rotation.z += rpm * dt;
    this.propDisc.material.opacity = 0.04 + throttle * 0.22;

    const targetFlapRot = flapsDown ? 0.48 : 0;
    this.leftFlap.rotation.x += (targetFlapRot - this.leftFlap.rotation.x) * 8 * dt;
    this.rightFlap.rotation.x += (targetFlapRot - this.rightFlap.rotation.x) * 8 * dt;
    this.rudder.rotation.y = -yawInput * 0.45;

    if (inWater && speed > 3.5) {
      this.emitSpray(this.group.position, speed);
    }

    const posAttr = this.sprayPoints.geometry.attributes.position;
    for (let i = 0; i < this.sprayCount; i++) {
      if (this.sprayLife[i] > 0) {
        this.sprayLife[i] -= dt;
        const v = this.sprayVelocities[i];
        v.y -= 9.8 * dt;
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + v.x * dt,
          posAttr.getY(i) + v.y * dt,
          posAttr.getZ(i) + v.z * dt
        );
        if (this.sprayLife[i] <= 0) {
          posAttr.setY(i, -999);
        }
      }
    }
    posAttr.needsUpdate = true;
  }
}
