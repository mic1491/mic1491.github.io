import * as THREE from 'three';

/**
 * Shared wave height function so visual waves and pontoon buoyancy match.
 */
export function getWaveHeight(x, z, time) {
  const w1 = Math.sin(x * 0.045 + time * 1.15) * 0.36;
  const w2 = Math.cos(z * 0.038 + time * 0.92) * 0.28;
  const w3 = Math.sin((x + z) * 0.085 - time * 1.65) * 0.14;
  return w1 + w2 + w3;
}

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vWaveHeight;

  float waveH(vec2 p, float t) {
    float w1 = sin(p.x * 0.045 + t * 1.15) * 0.36;
    float w2 = cos(p.y * 0.038 + t * 0.92) * 0.28;
    float w3 = sin((p.x + p.y) * 0.085 - t * 1.65) * 0.14;
    return w1 + w2 + w3;
  }

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float h = waveH(worldPos.xz, uTime);
    worldPos.y += h;
    vWorldPos = worldPos.xyz;
    vWaveHeight = h;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  // Procedural multi-octave normal perturbation for realistic ocean ripples
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return v;
  }

  vec3 getOceanNormal(vec2 xz, float t) {
    float eps = 0.25;
    float h0 = sin(xz.x * 0.045 + t * 1.15) * 0.36 + cos(xz.y * 0.038 + t * 0.92) * 0.28;
    float hx = sin((xz.x + eps) * 0.045 + t * 1.15) * 0.36 + cos(xz.y * 0.038 + t * 0.92) * 0.28;
    float hz = sin(xz.x * 0.045 + t * 1.15) * 0.36 + cos((xz.y + eps) * 0.038 + t * 0.92) * 0.28;

    // Fine capillary ripples
    float r0 = fbm(xz * 0.18 + vec2(t * 0.35, -t * 0.22)) * 0.45;
    float rx = fbm((xz + vec2(eps, 0.0)) * 0.18 + vec2(t * 0.35, -t * 0.22)) * 0.45;
    float rz = fbm((xz + vec2(0.0, eps)) * 0.18 + vec2(t * 0.35, -t * 0.22)) * 0.45;

    float dX = ((hx + rx) - (h0 + r0)) / eps;
    float dZ = ((hz + rz) - (h0 + r0)) / eps;
    return normalize(vec3(-dX, 1.0, -dZ));
  }

  void main() {
    vec3 viewVec = cameraPosition - vWorldPos;
    float dist = length(viewVec);
    vec3 V = normalize(viewVec);
    vec3 N = getOceanNormal(vWorldPos.xz, uTime);
    vec3 L = normalize(uSunDir);

    // Fresnel term (Schlick approximation)
    float NdotV = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - NdotV, 4.2);
    fresnel = clamp(0.04 + 0.96 * fresnel, 0.0, 1.0);

    // Subsurface scattering / shallow vs deep water color
    float crestFactor = smoothstep(-0.3, 0.55, vWaveHeight);
    vec3 waterBase = mix(uDeepColor, uShallowColor, crestFactor * 0.65);

    // Sky reflection
    vec3 reflectDir = reflect(-V, N);
    float skyGrad = clamp(reflectDir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 skyRefl = mix(uSkyColor * 0.75, uSkyColor * 1.18, skyGrad);

    vec3 color = mix(waterBase, skyRefl, fresnel * 0.85);

    // Sun specular glitter path
    vec3 H = normalize(L + V);
    float specTight = pow(max(dot(N, H), 0.0), 220.0);
    float specBroad = pow(max(dot(N, H), 0.0), 28.0);
    color += uSunColor * (specTight * 2.4 + specBroad * 0.18);

    // Subtle whitecap foam on highest crests
    float foamNoise = fbm(vWorldPos.xz * 0.45 + vec2(uTime * 0.2));
    float whitecap = smoothstep(0.48, 0.75, vWaveHeight + foamNoise * 0.25);
    color = mix(color, vec3(0.92, 0.96, 1.0), whitecap * 0.35);

    // Exponential squared fog matching Three.js FogExp2
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

export class OceanWater {
  constructor(scene) {
    this.scene = scene;
    this.size = 5200;
    this.segments = 128;

    this.geometry = new THREE.PlaneGeometry(this.size, this.size, this.segments, this.segments);
    this.geometry.rotateX(-Math.PI / 2);

    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(180, 75, -220).normalize() },
      uSunColor: { value: new THREE.Color(0xffd199) },
      uSkyColor: { value: new THREE.Color(0x9bd4f5) },
      uDeepColor: { value: new THREE.Color(0x03243b) },
      uShallowColor: { value: new THREE.Color(0x0d6b8f) },
      uFogColor: { value: new THREE.Color(0xf2b880) },
      uFogDensity: { value: 0.00042 },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
      uniforms: this.uniforms,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  setWeatherParams({ deepColor, shallowColor, skyColor, fogColor, fogDensity, sunColor, sunPos }) {
    this.uniforms.uDeepColor.value.setHex(deepColor);
    this.uniforms.uShallowColor.value.setHex(shallowColor);
    this.uniforms.uSkyColor.value.setHex(skyColor);
    this.uniforms.uFogColor.value.setHex(fogColor);
    this.uniforms.uFogDensity.value = fogDensity;
    this.uniforms.uSunColor.value.setHex(sunColor);
    this.uniforms.uSunDir.value.set(...sunPos).normalize();
  }

  update(time, centerX, centerZ) {
    const step = this.size / this.segments;
    const snapX = Math.floor(centerX / step) * step;
    const snapZ = Math.floor(centerZ / step) * step;
    this.mesh.position.set(snapX, 0, snapZ);
    this.uniforms.uTime.value = time;
  }
}
