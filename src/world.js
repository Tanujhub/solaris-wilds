import * as THREE from "three";
import { WORLD_SIZE, WATER_LEVEL, getTerrainHeight, mulberry32 } from "./noise.js";

export const LIGHT_PRESETS = {
  morning: {
    skyTop: 0x2e77c9,
    skyHorizon: 0xbfe2f7,
    fogColor: 0xb9dcf2,
    fogDensity: 0.0022,
    sunColor: 0xfff4d6,
    sunIntensity: 2.35,
    sunPos: new THREE.Vector3(160, 145, 110),
    hemiSky: 0x9fd0ff,
    hemiGround: 0x5c6b42,
    hemiIntensity: 1.05,
    waterShallow: 0x2eb6b2,
    waterDeep: 0x0d4f7c,
    cloudColor: 0xffffff,
    cloudOpacity: 0.82,
    starOpacity: 0.0,
    exposure: 1.05,
    beaconIntensity: 0.35,
  },
  golden: {
    skyTop: 0x28477e,
    skyHorizon: 0xffa66b,
    fogColor: 0xe69f73,
    fogDensity: 0.0028,
    sunColor: 0xffb36b,
    sunIntensity: 2.6,
    sunPos: new THREE.Vector3(-210, 58, 120),
    hemiSky: 0xffb585,
    hemiGround: 0x4b3b2c,
    hemiIntensity: 0.85,
    waterShallow: 0x3b9a9c,
    waterDeep: 0x103659,
    cloudColor: 0xffd0a8,
    cloudOpacity: 0.88,
    starOpacity: 0.18,
    exposure: 1.08,
    beaconIntensity: 1.4,
  },
  night: {
    skyTop: 0x050b18,
    skyHorizon: 0x172b48,
    fogColor: 0x0f1f36,
    fogDensity: 0.0034,
    sunColor: 0x9dbdff,
    sunIntensity: 0.85,
    sunPos: new THREE.Vector3(-120, 140, -140),
    hemiSky: 0x3b5882,
    hemiGround: 0x18221e,
    hemiIntensity: 0.55,
    waterShallow: 0x0f4758,
    waterDeep: 0x051526,
    cloudColor: 0x334766,
    cloudOpacity: 0.45,
    starOpacity: 1.0,
    exposure: 1.12,
    beaconIntensity: 3.4,
  },
};

function makeGroundTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e8e8e8";
  ctx.fillRect(0, 0, size, size);
  const rand = mulberry32(42);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 200 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(42, 42);
  return tex;
}

export function createEnvironment(scene) {
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.35);
  sunLight.position.set(160, 145, 110);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 520;
  const s = 175;
  sunLight.shadow.camera.left = -s;
  sunLight.shadow.camera.right = s;
  sunLight.shadow.camera.top = s;
  sunLight.shadow.camera.bottom = -s;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(0x9fd0ff, 0x5c6b42, 1.05);
  scene.add(hemiLight);

  scene.fog = new THREE.FogExp2(0xb9dcf2, 0.0022);

  // Gradient Sky Dome
  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(LIGHT_PRESETS.morning.skyTop) },
      uHorizonColor: { value: new THREE.Color(LIGHT_PRESETS.morning.skyHorizon) },
      uSunDir: { value: LIGHT_PRESETS.morning.sunPos.clone().normalize() },
      uSunColor: { value: new THREE.Color(LIGHT_PRESETS.morning.sunColor) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = pow(max(dir.y, 0.0), 0.55);
        vec3 col = mix(uHorizonColor, uTopColor, h);
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.35;
        col += vec3(1.0, 0.96, 0.86) * smoothstep(0.9965, 0.9992, sunAmt) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // Stars for Night & Golden Hour
  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  const rand = mulberry32(991);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(rand() * 0.92 + 0.08);
    const r = 470;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Drifting Volumetric-style Cloud Clusters
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.82,
  });
  const cloudPuffGeo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 24; i++) {
    const cluster = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 4);
    for (let j = 0; j < puffs; j++) {
      const m = new THREE.Mesh(cloudPuffGeo, cloudMat);
      const sx = 8 + rand() * 14;
      const sy = 4 + rand() * 5;
      const sz = 7 + rand() * 10;
      m.scale.set(sx, sy, sz);
      m.position.set((j - puffs * 0.5) * 9, (rand() - 0.5) * 3, (rand() - 0.5) * 7);
      cluster.add(m);
    }
    cluster.position.set((rand() - 0.5) * 520, 78 + rand() * 44, (rand() - 0.5) * 520);
    cluster.userData.speed = 1.6 + rand() * 2.4;
    cloudGroup.add(cluster);
  }
  scene.add(cloudGroup);

  return {
    sunLight,
    hemiLight,
    skyMat,
    starMat,
    cloudGroup,
    cloudMat,
    applyPreset(name, renderer, waterMat) {
      const p = LIGHT_PRESETS[name] || LIGHT_PRESETS.morning;
      skyMat.uniforms.uTopColor.value.setHex(p.skyTop);
      skyMat.uniforms.uHorizonColor.value.setHex(p.skyHorizon);
      skyMat.uniforms.uSunDir.value.copy(p.sunPos).normalize();
      skyMat.uniforms.uSunColor.value.setHex(p.sunColor);

      scene.fog.color.setHex(p.fogColor);
      scene.fog.density = p.fogDensity;

      sunLight.color.setHex(p.sunColor);
      sunLight.intensity = p.sunIntensity;
      sunLight.position.copy(p.sunPos);

      hemiLight.color.setHex(p.hemiSky);
      hemiLight.groundColor.setHex(p.hemiGround);
      hemiLight.intensity = p.hemiIntensity;

      cloudMat.color.setHex(p.cloudColor);
      cloudMat.opacity = p.cloudOpacity;
      starMat.opacity = p.starOpacity;

      if (waterMat) {
        waterMat.uniforms.uShallowColor.value.setHex(p.waterShallow);
        waterMat.uniforms.uDeepColor.value.setHex(p.waterDeep);
        waterMat.uniforms.uSunDir.value.copy(p.sunPos).normalize();
        waterMat.uniforms.uSunColor.value.setHex(p.sunColor);
      }

      if (renderer) renderer.toneMappingExposure = p.exposure;
      return p;
    },
  };
}

export function createTerrain(scene) {
  const segs = 192;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    // Biome vertex coloring based on height + subtle noise variation
    const patch = (Math.sin(x * 0.06) * Math.cos(z * 0.06)) * 0.04;
    if (y < -1.5) {
      c.setHex(0x8a7957); // Wet seabed
    } else if (y < 2.2) {
      c.setHex(0xd9c28c); // Warm golden beach sand
    } else if (y < 14.5) {
      c.setHex(0x5d8d41).offsetHSL(patch * 0.3, 0, patch * 0.6); // Lush meadow grass
    } else if (y < 25.0) {
      c.setHex(0x456e35).offsetHSL(0, -0.05, patch * 0.5); // Highland forest moss
    } else if (y < 36.0) {
      c.setHex(0x6e6c66); // Alpine granite rock
    } else {
      c.setHex(0xe5eaee); // Sunlit summit snow/limestone
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  // Slightly darken steep cliff faces for realistic rock relief
  const norm = geo.attributes.normal;
  const colAttr = geo.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    if (ny < 0.72 && pos.getY(i) > 2.0) {
      const rockMix = Math.min(1, (0.72 - ny) * 3.0);
      colAttr.setXYZ(
        i,
        THREE.MathUtils.lerp(colAttr.getX(i), 0.43, rockMix),
        THREE.MathUtils.lerp(colAttr.getY(i), 0.41, rockMix),
        THREE.MathUtils.lerp(colAttr.getZ(i), 0.38, rockMix)
      );
    }
  }

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: makeGroundTexture(),
    roughness: 0.92,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function createWater(scene) {
  const geo = new THREE.PlaneGeometry(1100, 1100, 128, 128);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(LIGHT_PRESETS.morning.waterShallow) },
      uDeepColor: { value: new THREE.Color(LIGHT_PRESETS.morning.waterDeep) },
      uSunDir: { value: LIGHT_PRESETS.morning.sunPos.clone().normalize() },
      uSunColor: { value: new THREE.Color(LIGHT_PRESETS.morning.sunColor) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.08 + uTime * 1.4) * 0.22;
        float w2 = cos(p.z * 0.07 + uTime * 1.1) * 0.18;
        float w3 = sin((p.x + p.z) * 0.14 - uTime * 1.9) * 0.09;
        p.y += w1 + w2 + w3;
        vWave = w1 + w2 + w3;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 normal = normalize(vec3(
          cos(vWorldPos.x * 0.16 + uTime * 1.5) * 0.09,
          1.0,
          sin(vWorldPos.z * 0.15 + uTime * 1.2) * 0.09
        ));

        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.2);
        float distFromCenter = length(vWorldPos.xz) / 260.0;
        vec3 waterCol = mix(uShallowColor, uDeepColor, clamp(distFromCenter * 0.9, 0.0, 1.0));

        // Sun specular sparkle
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 96.0);
        waterCol += uSunColor * spec * 1.35;

        // Subtle sky tint reflection
        waterCol = mix(waterCol, mix(uShallowColor, vec3(0.86, 0.93, 0.99), 0.5), fresnel * 0.55);

        // Soft shoreline crest foam
        float foam = smoothstep(0.28, 0.44, vWave) * 0.22;
        waterCol += vec3(foam);

        float alpha = mix(0.76, 0.94, clamp(distFromCenter, 0.0, 1.0));
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });

  const water = new THREE.Mesh(geo, mat);
  water.position.y = WATER_LEVEL;
  scene.add(water);
  return { mesh: water, material: mat };
}
