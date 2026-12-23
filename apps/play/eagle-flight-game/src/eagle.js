import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * 載入帶有真實拍翅變形動畫 (Morph Target) 的寫實飛鳥 3D 模型 (./assets/models/flying_bird.glb)，
 * 並套用金雕羽色與自動翼展縮放；按 Space 振翅時播放拍翅動畫，高速滑翔時定格展翅滑翔姿態。
 */
export function createEagle() {
  const root = new THREE.Group();
  const modelHolder = new THREE.Group();
  root.add(modelHolder);

  let mixer = null;
  let flyAction = null;
  let isLoaded = false;

  const loader = new GLTFLoader();
  loader.load(
    './assets/models/flying_bird.glb',
    (gltf) => {
      const model = gltf.scene;

      // 依包圍盒自動置中並縮放至約 4.4 單位翼展
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 4.4 / maxDim;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

      // 模型預設朝向 +Z，旋轉 180 度朝向 -Z 前進方向
      model.rotation.y = Math.PI;

      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            // 保留原始頂點羽色漸層並染上金雕暖棕金羽色調
            child.material.color.setHex(0xb88958);
            child.material.roughness = 0.72;
            child.material.metalness = 0.05;
          }
        }
      });

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        flyAction = mixer.clipAction(gltf.animations[0]);
        flyAction.play();
        // 先更新一幀確保初始為展翅姿態
        mixer.update(0.25);
      }

      modelHolder.add(model);
      isLoaded = true;
    },
    undefined,
    (err) => {
      console.error('無法載入 flying_bird.glb:', err);
    }
  );

  /**
   * 依飛行狀態更新拍翅動畫或定格滑翔。
   * @param {number} dt
   * @param {{ isFlapping: boolean, speed: number, pitch: number }} state
   */
  function updateAnimation(dt, state) {
    if (!isLoaded || !mixer || !flyAction) return;

    const shouldFlap = state.isFlapping || state.speed < 15;
    if (shouldFlap) {
      flyAction.paused = false;
      const speedMul = state.isFlapping ? 1.55 : 0.95;
      mixer.update(dt * speedMul);
    } else {
      // 滑翔時平滑過渡到展翅平舉的影格 (約 0.25s) 並維持滑翔姿態
      flyAction.paused = false;
      const targetTime = 0.25;
      const clipDur = flyAction.getClip().duration || 1;
      const curTime = flyAction.time % clipDur;
      const diff = targetTime - curTime;
      if (Math.abs(diff) > 0.03) {
        mixer.update(dt * 1.1);
      } else {
        flyAction.paused = true;
      }
    }
  }

  return { mesh: root, updateAnimation };
}
