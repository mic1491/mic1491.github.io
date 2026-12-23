import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { fbm, ridgedFbm } from './noise.js';

/**
 * 計算世界座標 (x, z) 的連續地形高度：
 * - 西側 (x < -220)：海岸與深海 (y < 0)
 * - 中央偏東：蜿蜒峽谷與陡峭岩壁
 * - 東北與北方高地：高聳雪山山脈
 * - 其餘丘陵：茂密森林地帶
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function getTerrainHeight(x, z) {
  let h = 24 + fbm(x * 0.0018, z * 0.0018, 5) * 32;

  const mountainMask =
    THREE.MathUtils.smoothstep(x, 120, 680) * 0.85 +
    THREE.MathUtils.smoothstep(-z, 180, 750) * 0.75;
  if (mountainMask > 0.01) {
    const ridge = ridgedFbm(x * 0.0022 + 4.1, z * 0.0022 - 2.3, 4);
    h += ridge * 175 * Math.min(1.25, mountainMask);
  }

  const canyonCenterZ = Math.sin(x * 0.0042) * 140 + Math.cos(x * 0.0019) * 60;
  const distToCanyon = Math.abs(z - canyonCenterZ);
  if (x > -280 && x < 720) {
    const canyonMask = 1.0 - THREE.MathUtils.smoothstep(distToCanyon, 24, 115);
    if (canyonMask > 0.01) {
      const rim = Math.exp(-Math.pow((distToCanyon - 72) / 28, 2)) * 42;
      h += rim;
      h = THREE.MathUtils.lerp(h, -3.5 + fbm(x * 0.01, z * 0.01, 2) * 2.5, canyonMask * 0.92);
    }
  }

  const oceanDrop = THREE.MathUtils.smoothstep(-x, 160, 480);
  if (oceanDrop > 0.01) {
    h = THREE.MathUtils.lerp(h, -28 + fbm(x * 0.005, z * 0.005, 3) * 8, oceanDrop);
  }

  return h;
}

/**
 * 建立涵蓋「高山、反射波浪大海、森林、峽谷」與大氣物理天空的 3D 世界。
 * @param {THREE.Scene} scene
 */
export function createWorld(scene) {
  scene.fog = new THREE.FogExp2(0xb8d7e8, 0.00072);

  // 載入 Poly Haven CC0 山景 HDRI 作為全場景環境光 (IBL)
  new RGBELoader().load('./assets/hdri/mountain_sky_1k.hdr', (hdrTex) => {
    hdrTex.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = hdrTex;
    scene.environmentIntensity = 0.75;
  });

  // 1. 物理大氣天空 (Three.js Sky) 與太陽方向
  const sunDir = new THREE.Vector3();
  const sky = new Sky();
  sky.scale.setScalar(10000);
  scene.add(sky);

  const skyUniforms = sky.material.uniforms;
  skyUniforms['turbidity'].value = 6.5;
  skyUniforms['rayleigh'].value = 1.8;
  skyUniforms['mieCoefficient'].value = 0.004;
  skyUniforms['mieDirectionalG'].value = 0.82;

  const phi = THREE.MathUtils.degToRad(90 - 28); // 太陽仰角 28 度
  const theta = THREE.MathUtils.degToRad(215);
  sunDir.setFromSphericalCoords(1, phi, theta);
  skyUniforms['sunPosition'].value.copy(sunDir);

  // 環境光與太陽光
  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x3b4d38, 1.0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sunLight.position.copy(sunDir).multiplyScalar(600);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 40;
  sunLight.shadow.camera.far = 1400;
  const shadowExtent = 420;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  scene.add(sunLight);

  // 2. 連續多生態系地形網格（頂點著色 + 岩石凹凸細節）
  const terrain = createTerrainMesh();
  scene.add(terrain);

  // 3. Three.js Water 真實反射波浪海洋 (y = 0)
  const water = createRealisticOcean(sunDir);
  scene.add(water);

  // 4. 峽谷砂岩柱群（含岩層凹凸紋理）
  const pillars = createCanyonPillars(scene);

  // 5. 茂密森林（多層松樹與花樹 InstancedMesh）
  createForest(scene);

  // 6. 高空飄浮雲朵
  const clouds = createClouds(scene, 36);

  // 7. 熱氣流上升區
  const thermals = createThermals(scene, 14);

  function updateWorld(dt) {
    // 驅動海面即時波浪動畫
    water.material.uniforms['time'].value += dt * 0.65;

    for (const cloud of clouds) {
      cloud.mesh.position.x += cloud.speed * dt;
      if (cloud.mesh.position.x > 1300) {
        cloud.mesh.position.x = -1300;
      }
    }

    for (const thermal of thermals) {
      for (const ring of thermal.rings) {
        ring.position.y += 16 * dt;
        ring.rotation.z += 0.6 * dt;
        if (ring.position.y > thermal.maxHeight) {
          ring.position.y = thermal.baseHeight;
        }
      }
    }
  }

  return { pillars, thermals, getTerrainHeight, updateWorld };
}

function createTerrainMesh() {
  const size = 2800;
  const segments = 160;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();

  const texLoader = new THREE.TextureLoader();
  const loadTiled = (path, isColor = true) => {
    const tex = texLoader.load(path);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const grassTex = loadTiled('./assets/textures/grass_diff_1k.jpg', true);
  const rockTex = loadTiled('./assets/textures/rock_diff_1k.jpg', true);
  const snowTex = loadTiled('./assets/textures/snow_diff_1k.jpg', true);

  const terrainNormal = loadTiled('./assets/textures/rock_nor_1k.jpg', false);
  terrainNormal.repeat.set(52, 52);

  const terrainRoughness = loadTiled('./assets/textures/rock_rough_1k.jpg', false);
  terrainRoughness.repeat.set(52, 52);

  const mat = new THREE.MeshStandardMaterial({
    normalMap: terrainNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: terrainRoughness,
    roughness: 0.92,
    metalness: 0.02
  });

  // 依世界高度與坡度即時混色草地、懸崖岩石、雪地與沙灘 PBR 貼圖
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTex = { value: grassTex };
    shader.uniforms.uRockTex = { value: rockTex };
    shader.uniforms.uSnowTex = { value: snowTex };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPos;
         varying vec3 vTerrainNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTerrainNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uGrassTex;
         uniform sampler2D uRockTex;
         uniform sampler2D uSnowTex;
         varying vec3 vWorldPos;
         varying vec3 vTerrainNormal;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         vec2 uvTile = vWorldPos.xz * 0.022;
         vec3 grassCol = texture2D(uGrassTex, uvTile).rgb;
         vec3 rockCol = texture2D(uRockTex, uvTile * 1.15).rgb;
         vec3 snowCol = texture2D(uSnowTex, uvTile * 0.9).rgb;
         vec3 sandCol = vec3(0.76, 0.68, 0.50);

         float slope = 1.0 - clamp(vTerrainNormal.y, 0.0, 1.0);
         float rockWeight = smoothstep(0.16, 0.38, slope) + smoothstep(68.0, 115.0, vWorldPos.y) * 0.65;
         rockWeight = clamp(rockWeight, 0.0, 1.0);

         vec3 biomeCol = mix(grassCol, rockCol, rockWeight);

         // 高海拔平緩處覆蓋積雪
         float snowWeight = smoothstep(115.0, 152.0, vWorldPos.y) * (1.0 - smoothstep(0.30, 0.55, slope));
         biomeCol = mix(biomeCol, snowCol, clamp(snowWeight, 0.0, 1.0));

         // 低海拔海岸沙灘過渡
         float sandWeight = 1.0 - smoothstep(0.5, 4.2, vWorldPos.y);
         biomeCol = mix(biomeCol, sandCol, clamp(sandWeight, 0.0, 1.0));

         diffuseColor.rgb *= biomeCol;`
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

function createRealisticOcean(sunDir) {
  const waterGeo = new THREE.PlaneGeometry(3200, 3200);
  const waterNormals = new THREE.TextureLoader().load(
    './assets/textures/waternormals.jpg',
    (texture) => {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
  );

  const water = new Water(waterGeo, {
    textureWidth: 256,
    textureHeight: 256,
    waterNormals,
    sunDirection: sunDir.clone().normalize(),
    sunColor: 0xfff0d0,
    waterColor: 0x0b4f6c,
    distortionScale: 3.4,
    fog: true
  });

  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  return water;
}

function createCanyonPillars(scene) {
  const pillarGeo = new THREE.CylinderGeometry(0.85, 1.25, 1, 10);
  const texLoader = new THREE.TextureLoader();

  const rockDiff = texLoader.load('./assets/textures/rock_diff_1k.jpg');
  rockDiff.colorSpace = THREE.SRGBColorSpace;
  rockDiff.wrapS = THREE.RepeatWrapping;
  rockDiff.wrapT = THREE.RepeatWrapping;
  rockDiff.repeat.set(2, 4);

  const rockNor = texLoader.load('./assets/textures/rock_nor_1k.jpg');
  rockNor.wrapS = THREE.RepeatWrapping;
  rockNor.wrapT = THREE.RepeatWrapping;
  rockNor.repeat.set(2, 4);

  const rockRough = texLoader.load('./assets/textures/rock_rough_1k.jpg');
  rockRough.wrapS = THREE.RepeatWrapping;
  rockRough.wrapT = THREE.RepeatWrapping;
  rockRough.repeat.set(2, 4);

  const pillarMat = new THREE.MeshStandardMaterial({
    map: rockDiff,
    normalMap: rockNor,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: rockRough,
    roughness: 0.95
  });

  const pillars = [];
  for (let i = 0; i < 65; i++) {
    const x = -80 + Math.random() * 680;
    const canyonCenterZ = Math.sin(x * 0.0042) * 140 + Math.cos(x * 0.0019) * 60;
    const side = Math.random() < 0.5 ? -1 : 1;
    const z = canyonCenterZ + side * (42 + Math.random() * 85);

    const baseH = getTerrainHeight(x, z);
    if (baseH < 2) continue;

    const width = 9 + Math.random() * 16;
    const height = 45 + Math.random() * 95;
    const scaleZ = width * (0.75 + Math.random() * 0.45);

    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(x, baseH + height * 0.45, z);
    pillar.scale.set(width, height, scaleZ);
    pillar.rotation.y = Math.random() * Math.PI;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);

    pillars.push({
      x,
      z,
      radius: Math.max(width, scaleZ) * 1.05,
      height: baseH + height * 0.95
    });
  }

  return pillars;
}

function createForest(scene) {
  const treeSpots = [];

  for (let i = 0; i < 1600; i++) {
    const x = (Math.random() - 0.5) * 1900;
    const z = (Math.random() - 0.5) * 1900;
    const y = getTerrainHeight(x, z);

    if (y > 4 && y < 72) {
      treeSpots.push({
        x,
        y,
        z,
        scale: 0.8 + Math.random() * 1.1,
        isBlossom: y < 26 && Math.random() < 0.2
      });
    }
  }

  const barkTex = new THREE.TextureLoader().load('./assets/textures/bark_diff_1k.jpg');
  barkTex.colorSpace = THREE.SRGBColorSpace;
  barkTex.wrapS = THREE.RepeatWrapping;
  barkTex.wrapT = THREE.RepeatWrapping;

  const trunkGeo = new THREE.CylinderGeometry(0.4, 0.65, 4.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95 });

  const pineLowerGeo = new THREE.ConeGeometry(3.4, 6.5, 8);
  const pineUpperGeo = new THREE.ConeGeometry(2.4, 5.5, 8);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x244c2e, roughness: 0.88 });

  const blossomGeo = new THREE.DodecahedronGeometry(3.2, 1);
  const blossomMat = new THREE.MeshStandardMaterial({ color: 0xe38ba3, roughness: 0.85 });

  const pineList = treeSpots.filter((p) => !p.isBlossom);
  const blossomList = treeSpots.filter((p) => p.isBlossom);

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const pineLowerMesh = new THREE.InstancedMesh(pineLowerGeo, pineMat, pineList.length);
  const pineUpperMesh = new THREE.InstancedMesh(pineUpperGeo, pineMat, pineList.length);
  const blossomMesh = new THREE.InstancedMesh(blossomGeo, blossomMat, blossomList.length);

  const dummy = new THREE.Object3D();
  let pineIdx = 0;
  let blossomIdx = 0;

  treeSpots.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 2 * p.scale, p.z);
    dummy.scale.setScalar(p.scale);
    dummy.rotation.y = (idx * 1.37) % Math.PI;
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(idx, dummy.matrix);

    if (p.isBlossom) {
      dummy.position.set(p.x, p.y + 5.6 * p.scale, p.z);
      dummy.updateMatrix();
      blossomMesh.setMatrixAt(blossomIdx++, dummy.matrix);
    } else {
      dummy.position.set(p.x, p.y + 5.6 * p.scale, p.z);
      dummy.updateMatrix();
      pineLowerMesh.setMatrixAt(pineIdx, dummy.matrix);

      dummy.position.set(p.x, p.y + 9.0 * p.scale, p.z);
      dummy.updateMatrix();
      pineUpperMesh.setMatrixAt(pineIdx, dummy.matrix);
      pineIdx++;
    }
  });

  trunkMesh.castShadow = true;
  pineLowerMesh.castShadow = true;
  pineUpperMesh.castShadow = true;
  blossomMesh.castShadow = true;

  scene.add(trunkMesh, pineLowerMesh, pineUpperMesh, blossomMesh);
}

function createClouds(scene, count) {
  const clouds = [];
  const puffGeo = new THREE.DodecahedronGeometry(1, 1);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    flatShading: true,
    transparent: true,
    opacity: 0.88
  });

  for (let i = 0; i < count; i++) {
    const group = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 4);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(
        (Math.random() - 0.5) * 32,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 18
      );
      const s = 12 + Math.random() * 14;
      puff.scale.set(s * 1.4, s * 0.65, s);
      group.add(puff);
    }

    group.position.set(
      (Math.random() - 0.5) * 2400,
      195 + Math.random() * 85,
      (Math.random() - 0.5) * 2400
    );
    scene.add(group);
    clouds.push({ mesh: group, speed: 3.5 + Math.random() * 4.5 });
  }

  return clouds;
}

function createThermals(scene, count) {
  const thermals = [];
  const ringGeo = new THREE.TorusGeometry(15, 0.35, 6, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.26
  });

  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 1100;
    const z = (Math.random() - 0.5) * 1100;
    const baseHeight = Math.max(4, getTerrainHeight(x, z) + 4);
    const maxHeight = baseHeight + 170;
    const rings = [];

    for (let r = 0; r < 5; r++) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, baseHeight + (r / 5) * 170, z);
      scene.add(ring);
      rings.push(ring);
    }

    thermals.push({ x, z, radius: 19, baseHeight, maxHeight, rings });
  }

  return thermals;
}
