import * as THREE from 'three';
import { TextureGenerator } from './TextureGenerator.js';
import { Vehicle } from '../entities/Vehicle.js';

export const TIME_PRESETS = [
  { id: 'night', name: 'MIDNIGHT OCEAN', hour: 23.0, subtitle: 'Moonlit shadows, glowing glass towers & warm streetlamp pools' },
  { id: 'sunset', name: 'SUNSET & DUSK', hour: 19.4, subtitle: 'Twilight violet sky & illuminated neon city skyline' },
  { id: 'golden', name: 'GOLDEN HOUR', hour: 17.6, subtitle: 'Radiant warm sunlight, long shadows & glowing coastal haze' },
  { id: 'morning', name: 'CRISP MORNING', hour: 8.2, subtitle: 'Fresh Florida sunrise & cool morning shadows' },
  { id: 'afternoon', name: 'BRIGHT AFTERNOON', hour: 13.5, subtitle: 'Brilliant tropical sun & azure ocean skies' }
];

/**
 * AAA Cinematic Lighting & Atmospheric Weather System
 * Dynamic 5-phase time-of-day, physically plausible sun/moon trajectories,
 * high-res soft contact shadows, procedural IBL environment reflections,
 * Rayleigh sky dome gradients, and synchronized city illumination.
 */
export class WeatherSystem {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;

    // Presets & Active Time: Default starts at Golden Hour (17.6)
    this.presetIndex = 0;
    this.timeOfDay = TIME_PRESETS[0].hour;
    this.targetTimeOfDay = this.timeOfDay;
    this.timeSpeed = 0.04; // Smooth real-time progression (~10 min full cycle)
    this.isPaused = false;
    this.elapsedTime = 0;

    // 1. Procedural IBL Environment Maps for Each Time Phase
    this.envMaps = {};
    this.setupEnvironmentMaps();

    // 2. High-Precision Directional Sun/Moon Light with Soft Shadows
    this.dirLight = new THREE.DirectionalLight(0xffaa44, 2.25);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 8;
    this.dirLight.shadow.camera.far = 380;
    this.dirLight.shadow.camera.left = -95;
    this.dirLight.shadow.camera.right = 95;
    this.dirLight.shadow.camera.top = 95;
    this.dirLight.shadow.camera.bottom = -95;
    this.dirLight.shadow.bias = -0.0002;
    this.dirLight.shadow.normalBias = 0.035;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Natural Indirect Sky and Sand/Concrete Ground Bounce Light
    this.hemiLight = new THREE.HemisphereLight(0xffca7a, 0x9c6838, 0.75);
    this.scene.add(this.hemiLight);

    // Dynamic Atmospheric Exponential Fog (depth separation between foreground & skyline)
    this.fog = new THREE.FogExp2(0xf9cb80, 0.0018);
    this.scene.fog = this.fog;

    // Sky Dome with Dynamic Canvas Gradient
    this.skyMesh = this.createSkyDome();
    this.scene.add(this.skyMesh);

    // 3D Celestial Bodies: Sun & Moon
    this.sunMesh = this.createSunMesh();
    this.scene.add(this.sunMesh);

    this.moonMesh = this.createMoonMesh();
    this.scene.add(this.moonMesh);

    // Starfield for Night
    this.stars = this.createStarfield();
    this.scene.add(this.stars);

    // Cumulus Clouds
    this.clouds = this.createClouds();
    this.scene.add(this.clouds);

    // Animated PBR Coastal Ocean & Shoreline Foam
    this.ocean = this.createOcean();
    this.scene.add(this.ocean);

    this.foamWash = this.createShorelineFoam();
    this.scene.add(this.foamWash);

    // Initial Sky & Environment Sync
    this._lastSkyBracket = null;
    this._lastLightingBracket = null;
    this.applyPhaseLighting(this.timeOfDay);
  }

  // ─── PROCEDURAL IBL ENVIRONMENT MAP GENERATION ──────────────────────────────
  setupEnvironmentMaps() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();

      // 1. Golden Hour Environment Map
      this.envMaps.golden = this._buildEnvMap(pmrem, {
        skyTop: '#102a52',
        skyMid: '#3f6fa0',
        skyLow: '#f39c12',
        skyHoriz: '#ffe082',
        groundTop: '#005b7f',
        groundBot: '#211812',
        sunColor: 'rgba(255, 180, 70, 0.95)',
        sunXRatio: 0.82
      });

      // 2. Daytime / Afternoon Environment Map
      this.envMaps.afternoon = this._buildEnvMap(pmrem, {
        skyTop: '#0d47a1',
        skyMid: '#2196f3',
        skyLow: '#80d8ff',
        skyHoriz: '#fff8e1',
        groundTop: '#00838f',
        groundBot: '#102027',
        sunColor: 'rgba(255, 255, 240, 1.0)',
        sunXRatio: 0.72
      });

      // 3. Sunset / Dusk Environment Map
      this.envMaps.sunset = this._buildEnvMap(pmrem, {
        skyTop: '#0b132b',
        skyMid: '#1c2541',
        skyLow: '#8e44ad',
        skyHoriz: '#e67e22',
        groundTop: '#152538',
        groundBot: '#0d131a',
        sunColor: 'rgba(230, 126, 34, 0.7)',
        sunXRatio: 0.88
      });

      // 4. Night Environment Map
      this.envMaps.night = this._buildEnvMap(pmrem, {
        skyTop: '#030712',
        skyMid: '#0b1528',
        skyLow: '#152238',
        skyHoriz: '#1c2d4a',
        groundTop: '#071018',
        groundBot: '#03060a',
        sunColor: 'rgba(200, 220, 255, 0.5)',
        sunXRatio: 0.28
      });

      pmrem.dispose();
      this.scene.environment = this.envMaps.golden;
    } catch (e) {
      console.warn('Could not compile PMREM environment maps:', e);
    }
  }

  _buildEnvMap(pmrem, cfg) {
    const width = 1024;
    const height = 512;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.52);
    skyGrad.addColorStop(0, cfg.skyTop);
    skyGrad.addColorStop(0.35, cfg.skyMid);
    skyGrad.addColorStop(0.75, cfg.skyLow);
    skyGrad.addColorStop(1.0, cfg.skyHoriz);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height * 0.52);

    // Sun / Moon glare
    const sunX = width * cfg.sunXRatio;
    const sunY = height * 0.38;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 170);
    sunGlow.addColorStop(0, cfg.sunColor);
    sunGlow.addColorStop(0.4, cfg.sunColor.replace('0.95', '0.3').replace('1.0', '0.3'));
    sunGlow.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
    ctx.fill();

    // Distant coastal skyline silhouette
    ctx.fillStyle = '#111822';
    for (let bx = 0; bx < width; bx += 14) {
      if (bx > width * 0.72 && bx < width * 0.92) continue; // open horizon under sun
      const bh = 10 + Math.sin(bx * 0.06) * 10 + ((bx * 7) % 22);
      ctx.fillRect(bx, height * 0.52 - bh, 11, bh);
    }

    // Ground & water reflection
    const groundGrad = ctx.createLinearGradient(0, height * 0.52, 0, height);
    groundGrad.addColorStop(0, cfg.groundTop);
    groundGrad.addColorStop(1.0, cfg.groundBot);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, height * 0.52, width, height * 0.48);

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    const envMap = pmrem.fromEquirectangular(texture).texture;
    texture.dispose();
    return envMap;
  }

  // ─── DYNAMIC SKY DOME WITH CANVAS GRADIENT ──────────────────────────────────
  createSkyDome() {
    const geo = new THREE.SphereGeometry(250, 32, 24);
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 64; this.skyCanvas.height = 512;
    this.skyCtx = this.skyCanvas.getContext('2d');

    this.skyGradientTex = new THREE.CanvasTexture(this.skyCanvas);
    this.skyGradientTex.wrapS = THREE.ClampToEdgeWrapping;
    this.skyGradientTex.wrapT = THREE.ClampToEdgeWrapping;

    const mat = new THREE.MeshBasicMaterial({
      map: this.skyGradientTex,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -1000;
    return mesh;
  }

  updateSkyGradient(hour) {
    let bracket = 'night';
    if (hour >= 6.0 && hour < 10.0) bracket = 'morning';
    else if (hour >= 10.0 && hour < 16.5) bracket = 'afternoon';
    else if (hour >= 16.5 && hour < 18.8) bracket = 'golden';
    else if (hour >= 18.8 && hour < 20.3) bracket = 'sunset';

    if (this._lastSkyBracket === bracket) return;
    this._lastSkyBracket = bracket;

    const ctx = this.skyCtx;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);

    if (bracket === 'morning') {
      // 1. Crisp Morning
      grad.addColorStop(0, '#124e8f');
      grad.addColorStop(0.35, '#3b92e0');
      grad.addColorStop(0.75, '#8dc6f8');
      grad.addColorStop(1.0, '#fae1be');
    } else if (bracket === 'afternoon') {
      // 2. Bright Afternoon
      grad.addColorStop(0, '#0a4286');
      grad.addColorStop(0.35, '#2682df');
      grad.addColorStop(0.8, '#78c1fa');
      grad.addColorStop(1.0, '#def1ff');
    } else if (bracket === 'golden') {
      // 3. Golden Hour (Rich sapphire into glowing amber-gold)
      grad.addColorStop(0, '#0c2756');
      grad.addColorStop(0.35, '#1e589a');
      grad.addColorStop(0.7, '#e67e22');
      grad.addColorStop(0.88, '#f39c12');
      grad.addColorStop(1.0, '#fdebd0');
    } else if (bracket === 'sunset') {
      // 4. Sunset / Dusk
      grad.addColorStop(0, '#0a1226');
      grad.addColorStop(0.3, '#1c2642');
      grad.addColorStop(0.65, '#5c3d75');
      grad.addColorStop(0.85, '#b83b5e');
      grad.addColorStop(1.0, '#f08a5d');
    } else {
      // 5. Night
      grad.addColorStop(0, '#02040a');
      grad.addColorStop(0.35, '#050a14');
      grad.addColorStop(0.75, '#09101d');
      grad.addColorStop(1.0, '#0c1422');
    }

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);
    this.skyGradientTex.needsUpdate = true;
  }

  createSunMesh() {
    const sunGroup = new THREE.Group();
    const sunGeo = new THREE.SphereGeometry(8, 16, 16);
    this.sunCoreMat = new THREE.MeshBasicMaterial({ color: 0xfffae0, fog: false, depthWrite: false });
    const core = new THREE.Mesh(sunGeo, this.sunCoreMat);

    const flareGeo = new THREE.PlaneGeometry(42, 42);
    const flareCanvas = document.createElement('canvas');
    flareCanvas.width = 128; flareCanvas.height = 128;
    const fctx = flareCanvas.getContext('2d');
    const fGrad = fctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    fGrad.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
    fGrad.addColorStop(0.3, 'rgba(255, 210, 110, 0.55)');
    fGrad.addColorStop(0.7, 'rgba(255, 160, 60, 0.15)');
    fGrad.addColorStop(1, 'rgba(255, 140, 40, 0)');
    fctx.fillStyle = fGrad;
    fctx.fillRect(0, 0, 128, 128);

    const flareTex = new THREE.CanvasTexture(flareCanvas);
    this.sunFlareMat = new THREE.MeshBasicMaterial({
      map: flareTex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    const flare = new THREE.Mesh(flareGeo, this.sunFlareMat);
    sunGroup.add(core, flare);
    sunGroup.renderOrder = -998;
    core.renderOrder = -998;
    flare.renderOrder = -998;
    return sunGroup;
  }

  createMoonMesh() {
    const moonGroup = new THREE.Group();
    const moonGeo = new THREE.SphereGeometry(6.5, 16, 16);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xf4f6f8,
      depthWrite: false,
      fog: false
    });
    const core = new THREE.Mesh(moonGeo, moonMat);

    const glowGeo = new THREE.PlaneGeometry(24, 24);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xb0bec5,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    moonGroup.add(core, glow);
    moonGroup.renderOrder = -998;
    core.renderOrder = -998;
    glow.renderOrder = -998;
    return moonGroup;
  }

  createStarfield() {
    const starCount = 1400;
    const starGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0) * 0.5;
      const r = 242;

      positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }

    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.9,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      depthTest: false,
      fog: false
    });
    const pts = new THREE.Points(starGeo, this.starMat);
    pts.renderOrder = -999;
    return pts;
  }

  createClouds() {
    const cloudGroup = new THREE.Group();
    const cc = document.createElement('canvas');
    cc.width = 128; cc.height = 128;
    const cctx = cc.getContext('2d');
    const grad = cctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(0.8, 'rgba(240, 245, 255, 0.2)');
    grad.addColorStop(1, 'rgba(240, 245, 255, 0.0)');
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, 128, 128);

    const cloudTex = new THREE.CanvasTexture(cc);
    this.cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const cloudGeo = new THREE.PlaneGeometry(120, 60);
    cloudGeo.rotateX(Math.PI / 2);

    this.cloudList = [];
    for (let i = 0; i < 24; i++) {
      const cloud = new THREE.Mesh(cloudGeo, this.cloudMat);
      const cx = (Math.random() - 0.5) * 1100;
      const cy = 220 + Math.random() * 60;
      const cz = (Math.random() - 0.5) * 1100;
      cloud.position.set(cx, cy, cz);
      const scale = 0.8 + Math.random() * 1.1;
      cloud.scale.set(scale, 1, scale * 0.7);
      cloud.rotation.y = Math.random() * Math.PI;
      cloudGroup.add(cloud);
      this.cloudList.push(cloud);
    }
    return cloudGroup;
  }

  createOcean() {
    const width = 1200;
    const length = 1600;
    const geo = new THREE.PlaneGeometry(width, length, 64, 64);
    geo.rotateX(-Math.PI / 2);

    this.waterNormals = TextureGenerator.createWaterNormalMap(512);
    this.waterNormals.repeat.set(28, 36);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x006994,
      normalMap: this.waterNormals,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.06,
      metalness: 0.88,
      envMapIntensity: 2.0,
      transparent: true,
      opacity: 0.94
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      mat.userData.shader = shader;
      shader.vertexShader = `
        uniform float uTime;
      ` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float w1 = sin(position.x * 0.035 + uTime * 1.6) * 0.32;
        float w2 = cos(position.z * 0.025 + uTime * 1.1) * 0.24;
        float w3 = sin((position.x + position.z) * 0.045 + uTime * 2.0) * 0.14;
        transformed.y += w1 + w2 + w3;
        `
      );
    };

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(1040, -0.32, 0); // East of coastline from x: 440 to x: 1640
    mesh.receiveShadow = true;
    return mesh;
  }

  createShorelineFoam() {
    const geo = new THREE.PlaneGeometry(16, 800, 1, 40);
    geo.rotateX(-Math.PI / 2);

    const fCanvas = document.createElement('canvas');
    fCanvas.width = 64; fCanvas.height = 256;
    const fctx = fCanvas.getContext('2d');
    const grad = fctx.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.3, 'rgba(255, 255, 255, 0.4)');
    grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.95)');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 64, 256);

    const foamTex = new THREE.CanvasTexture(fCanvas);
    foamTex.wrapS = THREE.ClampToEdgeWrapping;
    foamTex.wrapT = THREE.RepeatWrapping;
    foamTex.repeat.set(1, 20);

    const mat = new THREE.MeshBasicMaterial({
      map: foamTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.7,
      depthWrite: false
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(448, 0.04, 0);
    return mesh;
  }

  // ─── TIME OF DAY PRESET CONTROL ─────────────────────────────────────────────
  cycleTimePreset() {
    this.presetIndex = (this.presetIndex + 1) % TIME_PRESETS.length;
    const p = TIME_PRESETS[this.presetIndex];
    this.timeOfDay = p.hour;
    this.applyPhaseLighting(this.timeOfDay);
    return p;
  }

  setTimePreset(id) {
    const idx = TIME_PRESETS.findIndex(p => p.id === id);
    if (idx !== -1) {
      this.presetIndex = idx;
      this.timeOfDay = TIME_PRESETS[idx].hour;
      this.applyPhaseLighting(this.timeOfDay);
      return TIME_PRESETS[idx];
    }
    return null;
  }

  getCurrentPreset() {
    return TIME_PRESETS[this.presetIndex];
  }

  // ─── COMPLETE 5-PHASE LIGHTING, SHADOW & COLOR MODEL ────────────────────────
  applyPhaseLighting(hour) {
    this.updateSkyGradient(hour);

    let bracket = 'night';
    if (hour >= 6.0 && hour < 10.0) bracket = 'morning';
    else if (hour >= 10.0 && hour < 16.5) bracket = 'afternoon';
    else if (hour >= 16.5 && hour < 18.8) bracket = 'golden';
    else if (hour >= 18.8 && hour < 20.3) bracket = 'sunset';

    // Only sunset needs continuous per-frame interpolation; static phases only update on transition
    if (bracket !== 'sunset' && this._lastLightingBracket === bracket) {
      return;
    }
    this._lastLightingBracket = bracket;

    if (bracket === 'morning') {
      // ── PHASE 1: CRISP MORNING ──
      this.dirLight.color.setHex(0xfff2dc);
      this.dirLight.intensity = 1.75;

      this.hemiLight.color.setHex(0xa0d4f7);
      this.hemiLight.groundColor.setHex(0xc2b59f);
      this.hemiLight.intensity = 0.55;

      this.fog.color.setHex(0xdbe8f8);
      this.fog.density = 0.0014;
      this.ocean.material.color.setHex(0x0077a3);

      this.sunMesh.visible = true;
      this.moonMesh.visible = false;
      this.starMat.opacity = 0.0;
      this.cloudMat.color.setHex(0xffffff);
      this.cloudMat.opacity = 0.72;

      this.sunCoreMat.color.setHex(0xfffae0);
      this.sunFlareMat.color.setHex(0xffe599);

      if (this.envMaps.afternoon) this.scene.environment = this.envMaps.afternoon;
      this.renderer.toneMappingExposure = 1.0;
      this.currentPhase = 'morning';

    } else if (hour >= 10.0 && hour < 16.5) {
      // ── PHASE 2: BRIGHT AFTERNOON ──
      this.dirLight.color.setHex(0xfffbf2);
      this.dirLight.intensity = 1.95;

      this.hemiLight.color.setHex(0x76bdf4);
      this.hemiLight.groundColor.setHex(0xd8cbba);
      this.hemiLight.intensity = 0.65;

      this.fog.color.setHex(0xcde3f5);
      this.fog.density = 0.0011;
      this.ocean.material.color.setHex(0x006994);

      this.sunMesh.visible = true;
      this.moonMesh.visible = false;
      this.starMat.opacity = 0.0;
      this.cloudMat.color.setHex(0xffffff);
      this.cloudMat.opacity = 0.75;

      this.sunCoreMat.color.setHex(0xfffae0);
      this.sunFlareMat.color.setHex(0xffe599);

      if (this.envMaps.afternoon) this.scene.environment = this.envMaps.afternoon;
      this.renderer.toneMappingExposure = 0.98;
      this.currentPhase = 'afternoon';

    } else if (hour >= 16.5 && hour < 18.8) {
      // ── PHASE 3: RADIANT GOLDEN HOUR (The Crown Jewel) ──
      // Low angle sun casting intense warm honey-gold rays and long dramatic shadows
      this.dirLight.color.setHex(0xffa438);
      this.dirLight.intensity = 2.25;

      this.hemiLight.color.setHex(0xffca7a);
      this.hemiLight.groundColor.setHex(0x9c6838);
      this.hemiLight.intensity = 0.75;

      this.fog.color.setHex(0xf9cb80); // Luminous golden atmospheric depth
      this.fog.density = 0.0018;
      this.ocean.material.color.setHex(0x154360);

      this.sunMesh.visible = true;
      this.moonMesh.visible = false;
      this.starMat.opacity = 0.0;
      this.cloudMat.color.setHex(0xffa050); // Golden sunset clouds
      this.cloudMat.opacity = 0.85;

      this.sunCoreMat.color.setHex(0xffeedd);
      this.sunFlareMat.color.setHex(0xffb03a);

      if (this.envMaps.golden) this.scene.environment = this.envMaps.golden;
      this.renderer.toneMappingExposure = 1.05;
      this.currentPhase = 'golden';

    } else if (hour >= 18.8 && hour < 20.3) {
      // ── PHASE 4: SUNSET & DUSK (Twilight Blue Hour) ──
      const t = (hour - 18.8) / 1.5;
      this.dirLight.color.setHex(0xe06644);
      this.dirLight.intensity = 1.2 * (1.0 - t * 0.7);

      this.hemiLight.color.setHex(0x3b526d);
      this.hemiLight.groundColor.setHex(0x242833);
      this.hemiLight.intensity = 0.52;

      this.fog.color.setHex(0x242d40);
      this.fog.density = 0.0021;
      this.ocean.material.color.setHex(0x0e2a47);

      this.sunMesh.visible = t < 0.6;
      this.moonMesh.visible = true;
      this.starMat.opacity = t * 0.55;
      this.cloudMat.color.setHex(0x8e44ad);
      this.cloudMat.opacity = 0.55;

      if (this.envMaps.sunset) this.scene.environment = this.envMaps.sunset;
      this.renderer.toneMappingExposure = 1.02;
      this.currentPhase = 'sunset';

    } else {
      // ── PHASE 5: MIDNIGHT OCEAN (Deep Diorama Night Contrast) ──
      this.dirLight.color.setHex(0x9ab8e8);
      this.dirLight.intensity = 0.88;

      this.hemiLight.color.setHex(0x1b2b44);
      this.hemiLight.groundColor.setHex(0x090d14);
      this.hemiLight.intensity = 0.25;

      this.fog.color.setHex(0x090f1a);
      this.fog.density = 0.0020;
      this.ocean.material.color.setHex(0x05101f);

      this.sunMesh.visible = false;
      this.moonMesh.visible = true;
      this.starMat.opacity = 0.92;
      this.cloudMat.color.setHex(0x101724);
      this.cloudMat.opacity = 0.30;

      if (this.envMaps.night) this.scene.environment = this.envMaps.night;
      this.renderer.toneMappingExposure = 1.04;
      this.currentPhase = 'night';
    }
  }

  update(dt, targetPosition, cityBuilder = null) {
    if (!this.isPaused) {
      this.timeOfDay = (this.timeOfDay + (this.timeSpeed / 60) * dt) % 24;
    }
    this.elapsedTime += dt;

    // Apply continuous lighting model
    this.applyPhaseLighting(this.timeOfDay);

    const tPos = targetPosition || { x: 0, y: 0, z: 0 };
    this.dirLight.target.position.set(tPos.x, 0, tPos.z);

    const hour = this.timeOfDay;
    const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
    const sunDist = 235;

    // Sun 3D Position (kept well inside sky dome & all quality-tier far planes)
    const sunX = Math.cos(sunAngle) * sunDist;
    const sunY = Math.sin(sunAngle) * sunDist;
    const sunZ = Math.sin(sunAngle * 0.5) * 70;
    this.sunMesh.position.set(tPos.x + sunX, tPos.y + sunY, tPos.z + sunZ);
    this.sunMesh.lookAt(tPos.x, tPos.y, tPos.z);

    // Moon 3D Position
    const moonAngle = sunAngle + Math.PI;
    const moonX = Math.cos(moonAngle) * sunDist;
    const moonY = Math.sin(moonAngle) * sunDist;
    const moonZ = Math.sin(moonAngle * 0.5) * 70;
    this.moonMesh.position.set(tPos.x + moonX, tPos.y + moonY, tPos.z + moonZ);
    this.moonMesh.lookAt(tPos.x, tPos.y, tPos.z);

    // Directional Light tracks sun during day, moon during night (kept within 380m shadow frustum)
    const dirScale = 165 / sunDist;
    if (this.currentPhase === 'night') {
      this.dirLight.position.set(
        tPos.x + moonX * dirScale,
        tPos.y + Math.max(35, moonY * dirScale),
        tPos.z + moonZ * dirScale
      );
    } else {
      this.dirLight.position.set(
        tPos.x + sunX * dirScale,
        tPos.y + Math.max(16, sunY * dirScale),
        tPos.z + sunZ * dirScale
      );
    }

    // Keep sky dome & stars centered on camera
    this.skyMesh.position.set(tPos.x, 0, tPos.z);
    this.stars.position.set(tPos.x, 0, tPos.z);

    // Water wave normal animation & vertex swells
    if (this.waterNormals) {
      this.waterNormals.offset.x += dt * 0.016;
      this.waterNormals.offset.y += dt * 0.011;
    }
    if (this.ocean && this.ocean.material.userData.shader) {
      this.ocean.material.userData.shader.uniforms.uTime.value = this.elapsedTime;
    }

    // Shoreline foam wave wash
    if (this.foamWash) {
      const foamSurge = Math.sin(this.elapsedTime * 1.4) * 2.5;
      this.foamWash.position.x = 448 + foamSurge;
      this.foamWash.material.opacity = 0.55 + Math.sin(this.elapsedTime * 1.4) * 0.25;
    }

    // Cloud drift
    if (this.cloudList) {
      const wind = 3.5;
      this.cloudList.forEach(c => {
        c.position.x += wind * dt;
        if (c.position.x > 550) c.position.x = -550;
      });
    }

    // ─── SYNCHRONIZE LIVING CITY ILLUMINATION ──────────────────────────────────
    const isNight = this.currentPhase === 'night';
    const isSunset = this.currentPhase === 'sunset';
    const isGold = this.currentPhase === 'golden';
    const isDark = isNight || isSunset;
    const phaseKey = isNight ? 'night' : (isSunset ? 'sunset' : (isGold ? 'golden' : 'day'));

    Vehicle.setHeadlightBeamsOpacity(isNight ? 0.66 : (isSunset ? 0.45 : (isGold ? 0.14 : 0.0)));

    if (cityBuilder) {
      // 1. Selective Lit Window Panes (per-color curve so dark walls never glow while cyan & amber accents shine)
      const fallbackWin = isNight ? 0.84 : (isSunset ? 0.68 : (isGold ? 0.34 : 0.04));
      if (cityBuilder.windowMaterials) {
        for (let i = 0; i < cityBuilder.windowMaterials.length; i++) {
          const mat = cityBuilder.windowMaterials[i];
          const target = mat.userData?.emissiveCurve?.[phaseKey] ?? fallbackWin;
          if (Math.abs(mat.emissiveIntensity - target) > 0.002) {
            mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, target, dt * 3.0);
          }
        }
      }

      // 2. Ground-Floor Storefronts & Glowing Street Kiosks
      const fallbackSf = isNight ? 0.92 : (isSunset ? 0.72 : (isGold ? 0.36 : 0.04));
      if (cityBuilder.storefrontMaterials) {
        for (let i = 0; i < cityBuilder.storefrontMaterials.length; i++) {
          const mat = cityBuilder.storefrontMaterials[i];
          const target = mat.userData?.emissiveCurve?.[phaseKey] ?? fallbackSf;
          if (Math.abs(mat.emissiveIntensity - target) > 0.002) {
            mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, target, dt * 3.0);
          }
        }
      }

      // 3. Pooled Local Point Lights
      const targetLocalFactor = isNight ? 1.0 : (isSunset ? 0.76 : (isGold ? 0.35 : 0.0));
      if (cityBuilder.localLightFactor !== undefined && Math.abs(cityBuilder.localLightFactor - targetLocalFactor) > 0.002) {
        cityBuilder.localLightFactor = THREE.MathUtils.lerp(cityBuilder.localLightFactor, targetLocalFactor, dt * 3.0);
      }

      // 4. Streetlight LED Lenses & Warm Ground Light Pools
      const lampColor = isDark ? 0xffe0a8 : (isGold ? 0xffd088 : 0x7c807a);
      if (this._lastLampColor !== lampColor) {
        this._lastLampColor = lampColor;
        if (cityBuilder.instancedProps?.streetLampLensMat) {
          cityBuilder.instancedProps.streetLampLensMat.color.setHex(lampColor);
        }
        if (cityBuilder.streetLights) {
          for (let i = 0; i < cityBuilder.streetLights.length; i++) {
            const light = cityBuilder.streetLights[i];
            if (light.bulbMat) light.bulbMat.color.setHex(lampColor);
          }
        }
      }
      if (cityBuilder.instancedProps?.lightPoolMat) {
        const targetPoolOpacity = isNight ? 0.42 : (isSunset ? 0.28 : (isGold ? 0.10 : 0.0));
        if (Math.abs(cityBuilder.instancedProps.lightPoolMat.opacity - targetPoolOpacity) > 0.002) {
          cityBuilder.instancedProps.lightPoolMat.opacity = THREE.MathUtils.lerp(
            cityBuilder.instancedProps.lightPoolMat.opacity,
            targetPoolOpacity,
            dt * 3.0
          );
        }
      }

      // 5. Crown Rings & Neon Signs
      const neonGain = isNight ? 0.95 : (isSunset ? 0.80 : (isGold ? 0.62 : 0.40));
      if (this._lastNeonGain !== neonGain && cityBuilder.neonMaterials) {
        this._lastNeonGain = neonGain;
        for (let i = 0; i < cityBuilder.neonMaterials.length; i++) {
          const mat = cityBuilder.neonMaterials[i];
          if (mat.opacity !== undefined) mat.opacity = neonGain;
        }
      }
    }
  }

  isNight() {
    return this.currentPhase === 'night';
  }

  isDusk() {
    return this.currentPhase === 'sunset';
  }

  updateShadowSettings(profile) {
    if (!profile) return;
    if (this.dirLight) {
      this.dirLight.castShadow = profile.shadows;
      if (profile.shadows) {
        if (profile.shadowMapSize && this.dirLight.shadow.mapSize.width !== profile.shadowMapSize) {
          this.dirLight.shadow.mapSize.width = profile.shadowMapSize;
          this.dirLight.shadow.mapSize.height = profile.shadowMapSize;
          if (this.dirLight.shadow.map) {
            this.dirLight.shadow.map.dispose();
            this.dirLight.shadow.map = null;
          }
        }
        const dist = profile.shadowDistance || 90;
        this.dirLight.shadow.camera.left = -dist;
        this.dirLight.shadow.camera.right = dist;
        this.dirLight.shadow.camera.top = dist;
        this.dirLight.shadow.camera.bottom = -dist;
        this.dirLight.shadow.camera.updateProjectionMatrix();
      }
    }
  }

  dispose() {
    if (this.dirLight?.shadow?.map) {
      this.dirLight.shadow.map.dispose();
    }
    if (this.skyMesh) {
      this.skyMesh.geometry?.dispose();
      this.skyMesh.material?.dispose();
    }
    if (this.stars) {
      this.stars.geometry?.dispose();
      this.stars.material?.dispose();
    }
    if (this.ocean) {
      this.ocean.geometry?.dispose();
      this.ocean.material?.dispose();
    }
    if (this.foamWash) {
      this.foamWash.geometry?.dispose();
      this.foamWash.material?.dispose();
    }
    Object.values(this.envMaps).forEach(tex => tex?.dispose?.());
  }
}
