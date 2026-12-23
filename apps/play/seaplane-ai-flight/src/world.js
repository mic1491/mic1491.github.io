import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { createWoodTextures, createTerrainDetailTexture } from './textures.js';

export const WEATHER_PRESETS = {
  golden: {
    name: '黃金時刻 Golden Hour',
    elevation: 6.5,
    azimuth: 155,
    turbidity: 8.5,
    rayleigh: 2.6,
    mieCoefficient: 0.006,
    mieDirectionalG: 0.84,
    fog: 0xe6b07c,
    fogDensity: 0.00042,
    sunColor: 0xffcf96,
    sunIntensity: 2.8,
    hemiSky: 0xffe4c4,
    hemiGround: 0x1e3a5f,
    deepWater: 0x032238,
    shallowWater: 0x0e6282,
    skyRefl: 0xf4b678,
    promptDesc: 'warm golden hour sunlight, glistening amber reflections on ocean waves, cinematic rim light',
  },
  noon: {
    name: '晴朗正午 Clear Noon',
    elevation: 48,
    azimuth: 140,
    turbidity: 2.2,
    rayleigh: 1.1,
    mieCoefficient: 0.003,
    mieDirectionalG: 0.78,
    fog: 0x9ed2f2,
    fogDensity: 0.00028,
    sunColor: 0xfffaf0,
    sunIntensity: 3.1,
    hemiSky: 0xdbeafe,
    hemiGround: 0x0f4c75,
    deepWater: 0x03314b,
    shallowWater: 0x0ea5e9,
    skyRefl: 0x87cefa,
    promptDesc: 'bright crystal clear noon daylight, vibrant turquoise tropical sea, crisp white cumulus clouds',
  },
  sunset: {
    name: '日落晚霞 Sunset Dusk',
    elevation: 1.8,
    azimuth: -145,
    turbidity: 10.0,
    rayleigh: 3.6,
    mieCoefficient: 0.008,
    mieDirectionalG: 0.88,
    fog: 0xb95f6e,
    fogDensity: 0.00052,
    sunColor: 0xff7b54,
    sunIntensity: 2.4,
    hemiSky: 0xfda4af,
    hemiGround: 0x1e1b4b,
    deepWater: 0x08162e,
    shallowWater: 0x1d4e78,
    skyRefl: 0xd6747a,
    promptDesc: 'dramatic crimson and violet sunset dusk, glowing horizon, moody deep blue ocean swells',
  },
  mist: {
    name: '晨霧微光 Misty Dawn',
    elevation: 11,
    azimuth: 120,
    turbidity: 12.0,
    rayleigh: 1.5,
    mieCoefficient: 0.015,
    mieDirectionalG: 0.72,
    fog: 0xc2cdd8,
    fogDensity: 0.00088,
    sunColor: 0xe2e8f0,
    sunIntensity: 1.85,
    hemiSky: 0xf1f5f9,
    hemiGround: 0x334155,
    deepWater: 0x122b38,
    shallowWater: 0x335c67,
    skyRefl: 0xb8c6d4,
    promptDesc: 'ethereal misty morning fog over calm slate-blue sea, soft diffused dawn light, atmospheric depth',
  },
};

export class ArchipelagoWorld {
  constructor(scene, water, renderer) {
    this.scene = scene;
    this.water = water;
    this.renderer = renderer;
    this.rings = [];
    this.clouds = [];
    this.currentWeather = 'golden';

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    this.woodTex = createWoodTextures(maxAniso);
    this.terrainBump = createTerrainDetailTexture(maxAniso);

    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();
    this.envRT = null;

    this._setupSkyAndLights();
    this._buildDockAndBuoys();
    this._buildIslands();
    this._buildClouds();
    this._buildRings();
    this.setWeather('golden');
  }

  _setupSkyAndLights() {
    this.sky = new Sky();
    this.sky.scale.setScalar(10000);
    this.scene.add(this.sky);

    this.hemiLight = new THREE.HemisphereLight(0xffe4c4, 0x1e3a5f, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffcf96, 2.8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 700;
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
  }

  setWeather(key) {
    const p = WEATHER_PRESETS[key] || WEATHER_PRESETS.golden;
    this.currentWeather = key;

    const phi = THREE.MathUtils.degToRad(90 - p.elevation);
    const theta = THREE.MathUtils.degToRad(p.azimuth);
    const sunVec = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);

    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['turbidity'].value = p.turbidity;
    skyUniforms['rayleigh'].value = p.rayleigh;
    skyUniforms['mieCoefficient'].value = p.mieCoefficient;
    skyUniforms['mieDirectionalG'].value = p.mieDirectionalG;
    skyUniforms['sunPosition'].value.copy(sunVec);

    // Bake Sky into PMREM Environment Map so aircraft paint & glass reflect the real sky
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmremGenerator.fromScene(this.sky);
    this.scene.environment = this.envRT.texture;

    this.scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.copy(sunVec).multiplyScalar(280);
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);

    this.water.setWeatherParams({
      deepColor: p.deepWater,
      shallowColor: p.shallowWater,
      skyColor: p.skyRefl,
      fogColor: p.fog,
      fogDensity: p.fogDensity,
      sunColor: p.sunColor,
      sunPos: [sunVec.x * 280, sunVec.y * 280, sunVec.z * 280],
    });
  }

  _buildDockAndBuoys() {
    const woodMat = new THREE.MeshStandardMaterial({
      map: this.woodTex.map,
      bumpMap: this.woodTex.map,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.05,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.92 });

    const dockGroup = new THREE.Group();
    dockGroup.position.set(-12, 0.75, 28);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.35, 22), woodMat);
    deck.receiveShadow = true;
    deck.castShadow = true;
    dockGroup.add(deck);

    for (let z = -9; z <= 9; z += 6) {
      for (const x of [-2.4, 2.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 3.4, 10), postMat);
        post.position.set(x, -0.5, z);
        post.castShadow = true;
        dockGroup.add(post);
      }
    }
    this.scene.add(dockGroup);

    const buoyRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.2 });
    const buoyGreen = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.35, metalness: 0.2 });
    for (let i = 1; i <= 5; i++) {
      const zPos = 10 - i * 48;
      const leftB = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.1, 12), buoyRed);
      leftB.position.set(-16, 0.7, zPos);
      const rightB = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.1, 12), buoyGreen);
      rightB.position.set(16, 0.7, zPos);
      this.scene.add(leftB, rightB);
    }
  }

  _terrainNoise(x, z, seed) {
    return (
      Math.sin(x * 0.045 + seed) * Math.cos(z * 0.045 - seed) * 0.5 +
      Math.sin(x * 0.11 - z * 0.09 + seed * 2) * 0.28 +
      Math.cos((x + z) * 0.22 + seed) * 0.12
    );
  }

  _buildIslands() {
    const islandSpecs = [
      { x: -165, z: -260, radius: 92, height: 34, lighthouse: true, seed: 1.2 },
      { x: 245, z: -420, radius: 120, height: 48, lighthouse: false, seed: 2.7 },
      { x: -340, z: -640, radius: 140, height: 62, lighthouse: false, seed: 4.1 },
      { x: 380, z: -120, radius: 95, height: 36, lighthouse: false, seed: 5.5 },
      { x: 40, z: -920, radius: 165, height: 74, lighthouse: false, seed: 7.3 },
      { x: -290, z: 180, radius: 105, height: 40, lighthouse: false, seed: 9.1 },
    ];

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: this.terrainBump,
      bumpScale: 0.35,
      roughness: 0.88,
      metalness: 0.04,
    });

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6a32, roughness: 0.78 });

    for (const spec of islandSpecs) {
      const group = new THREE.Group();
      group.position.set(spec.x, 0, spec.z);

      const segs = 44;
      const geo = new THREE.PlaneGeometry(spec.radius * 2.2, spec.radius * 2.2, segs, segs);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const cWetSand = new THREE.Color(0xc2a878);
      const cSand = new THREE.Color(0xe6d3a3);
      const cGrass = new THREE.Color(0x3a6b35);
      const cRock = new THREE.Color(0x525866);
      const tmpColor = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const dist = Math.sqrt(vx * vx + vz * vz) / spec.radius;
        const falloff = Math.max(0, 1 - dist * dist);
        const n = this._terrainNoise(vx, vz, spec.seed);
        const h = falloff > 0 ? Math.pow(falloff, 1.35) * spec.height * (0.78 + n * 0.45) - 1.4 : -2.5;
        pos.setY(i, h);

        if (h < 0.8) tmpColor.copy(cWetSand);
        else if (h < 3.5) tmpColor.copy(cWetSand).lerp(cSand, (h - 0.8) / 2.7);
        else if (h < 16) tmpColor.copy(cSand).lerp(cGrass, Math.min(1, (h - 3.5) / 5.5));
        else tmpColor.copy(cGrass).lerp(cRock, Math.min(1, (h - 16) / 14));

        colors[i * 3] = tmpColor.r;
        colors[i * 3 + 1] = tmpColor.g;
        colors[i * 3 + 2] = tmpColor.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, terrainMat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      group.add(mesh);

      // Coastal foliage
      const treeCount = Math.floor(spec.radius / 6);
      for (let t = 0; t < treeCount; t++) {
        const angle = (t / treeCount) * Math.PI * 2 + spec.seed;
        const r = spec.radius * (0.28 + ((t * 17) % 10) * 0.032);
        const tx = Math.cos(angle) * r;
        const tz = Math.sin(angle) * r;
        const falloff = Math.max(0, 1 - (r / spec.radius) ** 2);
        const ty = Math.pow(falloff, 1.35) * spec.height * (0.78 + this._terrainNoise(tx, tz, spec.seed) * 0.45) - 1.4;
        if (ty < 3.2 || ty > 24) continue;

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 4.4, 7), trunkMat);
        trunk.position.set(tx, ty + 2.0, tz);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), foliageMat);
        crown.scale.set(1.15, 0.85, 1.15);
        crown.position.set(tx, ty + 4.8, tz);
        crown.castShadow = true;
        group.add(trunk, crown);
      }

      if (spec.lighthouse) {
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(1.6, 2.6, 20, 16),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
        );
        tower.position.set(0, spec.height * 0.72 + 8, 0);
        tower.castShadow = true;
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(1.5, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        beacon.position.set(0, spec.height * 0.72 + 19, 0);
        group.add(tower, beacon);
      }

      this.scene.add(group);
    }
  }

  _buildClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.82,
    });

    for (let i = 0; i < 26; i++) {
      const cGroup = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(13 + p * 4, 12, 10), cloudMat);
        puff.position.set((p - 1) * 15, (p % 2) * 3.5, (p % 3) * 5);
        puff.scale.set(1.45, 0.55, 1.1);
        cGroup.add(puff);
      }
      cGroup.position.set(
        (Math.random() - 0.5) * 2000,
        105 + Math.random() * 95,
        (Math.random() - 0.5) * 2000
      );
      this.scene.add(cGroup);
      this.clouds.push(cGroup);
    }
  }

  _buildRings() {
    const ringPositions = [
      [0, 26, -180],
      [-70, 42, -340],
      [80, 54, -520],
      [200, 46, -680],
      [-60, 34, -820],
      [-160, 22, -460],
    ];

    ringPositions.forEach(([x, y, z], idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.4,
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(14, 0.8, 12, 36), mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.rings.push({ mesh, passed: false, idx });
    });
  }

  resetRings() {
    for (const r of this.rings) {
      r.passed = false;
      r.mesh.material.color.setHex(0x38bdf8);
      r.mesh.material.emissive.setHex(0x0284c7);
    }
  }

  update(dt, planePos) {
    for (const c of this.clouds) {
      c.position.x += 2.2 * dt;
      if (c.position.x > 1050) c.position.x = -1050;
    }

    let newlyPassed = false;
    for (const r of this.rings) {
      r.mesh.rotation.z += 0.45 * dt;
      if (!r.passed && planePos.distanceTo(r.mesh.position) < 15.5) {
        r.passed = true;
        r.mesh.material.color.setHex(0x34d399);
        r.mesh.material.emissive.setHex(0x059669);
        newlyPassed = true;
      }
    }
    return {
      passedCount: this.rings.filter((r) => r.passed).length,
      totalCount: this.rings.length,
      newlyPassed,
    };
  }
}
