import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SoundSystem } from './audio/SoundSystem.js';
import { RadioPlayer } from './audio/RadioPlayer.js';
import { PhysicsWorld } from './physics/PhysicsWorld.js';
import { RoadNetwork } from './world/RoadNetwork.js';
import { CityBuilder } from './world/CityBuilder.js';
import { WeatherSystem } from './world/WeatherSystem.js';
import { TrafficSignalSystem } from './world/TrafficSignalSystem.js';
import { BirdFlock } from './world/BirdFlock.js';
import { WeaponManager } from './entities/Weapon.js';
import { Player } from './entities/Player.js';
import { TrafficManager } from './world/TrafficManager.js';
import { PoliceManager } from './entities/Police.js';
import { Vehicle } from './entities/Vehicle.js';
import { VehicleAssetManager } from './vehicles/VehicleAssetManager.js';
import { Minimap } from './ui/Minimap.js';
import { HUD } from './ui/HUD.js';
import { TouchControls } from './ui/TouchControls.js';
import { PORTFOLIO_DATA } from './portfolio/portfolioData.js';
import { PortfolioLandmarks } from './world/PortfolioLandmarks.js';
import { PortfolioUI } from './portfolio/PortfolioUI.js';
import { QualitySettings } from './utils/QualitySettings.js';

// Cinematic Film Contrast, Color Grading & Lens Vignette Shader
const CinematicGradingShader = {
  name: 'CinematicGradingShader',
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.08 },
    uWarmth: { value: -0.02 },
    uVignette: { value: 0.16 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uWarmth;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // 1. Subtle Film S-Curve Contrast (crisp architectural definition, preserving shadows)
      vec3 sc = col * col * (3.0 - 2.0 * col);
      col = mix(col, sc, (uContrast - 1.0) * 2.0);

      // 2. Coastal Color Balance (warm golden highlights, rich coastal sapphire shadows)
      col.r += uWarmth * 0.04 * (col.r + 0.15);
      col.b -= uWarmth * 0.025 * (col.b + 0.1);

      // 3. 35mm Cinema Lens Vignette (subtle peripheral depth framing the horizon)
      vec2 coord = (vUv - 0.5) * 2.0;
      float rf = dot(coord, coord);
      float vig = clamp(1.0 - rf * uVignette, 0.0, 1.0);
      col *= vig;

      gl_FragColor = vec4(col, tex.a);
    }
  `
};

class Game {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.startScreen = document.getElementById('start-screen');
    this.btnStart = document.getElementById('btn-start');
    this.pauseIndicator = document.getElementById('pause-indicator');

    // 1. Core Systems
    this.sounds = new SoundSystem();
    this.radio = new RadioPlayer(this.sounds);
    this.physics = new PhysicsWorld();

    // 2. Three.js Scene & Renderer (Optimized for silky 60+ FPS)
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 800);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); // High performance on Retina/4K
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Realistic soft contact shadows
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.info.autoReset = false;
    this.container.appendChild(this.renderer.domElement);

    // 3. World Systems (Constructed before post-processing so passes can reference world elements)
    this.weather = new WeatherSystem(this.scene, this.renderer);
    this.roads = new RoadNetwork(this.scene);
    this.signals = new TrafficSignalSystem(this.scene);
    this.city = new CityBuilder(this.scene, this.physics, this.roads, this.signals);
    this.city.build();

    // 3b. Interactive 3D Portfolio Landmarks & Beacons
    this.portfolioLandmarks = new PortfolioLandmarks(this.scene, this.physics, PORTFOLIO_DATA.locations);

    // Environmental Coastal Bird Flock
    this.birds = new BirdFlock(this.scene, 18);

    // 4. Cinematic Post-Processing Pipeline
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Pass 2: GTAO (Ground Truth Ambient Occlusion) at half resolution for contact shadows & 60 FPS speed
    const gtaoW = Math.max(256, Math.floor(window.innerWidth * 0.5));
    const gtaoH = Math.max(256, Math.floor(window.innerHeight * 0.5));
    this.gtaoPass = new GTAOPass(this.scene, this.camera, gtaoW, gtaoH);
    this.gtaoPass.blendIntensity = 0.72;
    this.gtaoPass.updateGtaoMaterial({
      samples: 6,
      radius: 2.2,
      distanceFallOff: 1.0,
      distanceExponent: 1.4
    });
    this.gtaoPass.updatePdMaterial({
      samples: 8,
      rings: 2
    });
    // Skip celestial sky dome, sun, moon, ocean, and ground light pools in the normal/depth pass
    const origGtaoOverride = this.gtaoPass._overrideVisibility.bind(this.gtaoPass);
    this.gtaoPass._overrideVisibility = () => {
      origGtaoOverride();
      const ignoreList = [
        this.weather?.skyMesh,
        this.weather?.sunMesh,
        this.weather?.moonMesh,
        this.weather?.clouds,
        this.weather?.ocean,
        this.weather?.foamWash,
        this.birds?.group,
        this.city?.instancedProps?.lightPoolMesh,
        this.city?.distantSkylineGroup
      ];
      for (let i = 0; i < ignoreList.length; i++) {
        const obj = ignoreList[i];
        if (obj && obj.visible) {
          obj.visible = false;
          this.gtaoPass._visibilityCache.push(obj);
        }
      }
    };
    this.composer.addPass(this.gtaoPass);

    // Pass 3: Tight miniature glow around lit window accents, cyan rings, kiosks & headlights
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.24,  // bloom strength (keeps cyan bands saturated rather than white-washed)
      0.36,  // bloom radius
      0.88   // bloom threshold
    );
    this.composer.addPass(this.bloomPass);

    // Pass 4: ACES Filmic Tone Mapping & sRGB Color Space Conversion
    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // Pass 5: Cinematic Color Grading & 35mm Lens Vignette
    this.gradingPass = new ShaderPass(CinematicGradingShader);
    this.composer.addPass(this.gradingPass);

    // 4. Weapons & Player
    this.weapons = new WeaponManager(this.scene, this.sounds);
    this.player = new Player(this.scene, this.camera, this.sounds, this.physics, this.weapons);
    this.weapons.owner = this.player;

    // Preload GLB luxury vehicle models immediately on startup
    VehicleAssetManager.preloadAll();

    // Spawn player's primary modern luxury sedan parked on Ocean Drive
    this.playerSupercar = new Vehicle(this.scene, this.sounds, 'luxury_sedan');
    this.playerSupercar.physics.reset(122, 0.0, -30, 0);

    // 5. Traffic & Police
    this.traffic = new TrafficManager(this.scene, this.sounds, this.roads, this.physics, this.signals);
    this.traffic.init();
    this.traffic.vehicles.push(this.playerSupercar);

    this.police = new PoliceManager(this.scene, this.sounds, this.physics);
    this._shootTargets = [];
    this._allVehicles = [];

    // 6. UI & HUD
    this.minimap = new Minimap(document.getElementById('minimap-canvas'), this.roads);
    this.hud = new HUD(this.radio);
    this.police.setHUD(this.hud);

    // 6b. Interactive Portfolio UI & Proximity Manager
    this.portfolioUI = new PortfolioUI(this);

    // 6c. Dynamic Performance & Quality Settings Manager
    this.quality = new QualitySettings(this);
    this.quality.applySettings();

    // 7. Input State
    this.input = {
      moveX: 0,
      moveZ: 0,
      lookDeltaX: 0,
      lookDeltaY: 0,
      sprint: false,
      jump: false,
      aim: false,
      shoot: false,
      gas: false,
      reverse: false,
      steerLeft: false,
      steerRight: false,
      handbrake: false,
      enterVehicle: false,
      horn: false,
      sirenToggle: false,
      indicatorLeft: false,
      indicatorRight: false,
      hazardToggle: false
    };

    this.touchControls = new TouchControls(this.input);

    this.clock = new THREE.Clock();
    this.isStarted = false;

    this.setupEventListeners();
  }

  setupEventListeners() {
    window.addEventListener('resize', () => this.onWindowResize());

    // Helper to request pointer lock safely
    this.requestLock = () => {
      if (!this.isStarted) return;
      if (this.portfolioUI && this.portfolioUI.isAnyMenuOrModalOpen()) {
        return;
      }
      try {
        if (document.body.requestPointerLock) {
          const promise = document.body.requestPointerLock();
          if (promise && promise.catch) {
            promise.catch(() => {});
          }
        }
      } catch (_) {}
    };

    // Pointer lock state changes (opens ESC navigation menu on unlock)
    this._lastPointerUnlockTime = 0;
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== document.body && this.isStarted) {
        this._lastPointerUnlockTime = performance.now();
        this.resetInputs();
        if (this.portfolioUI && !this.portfolioUI.isAnyMenuOrModalOpen()) {
          this.portfolioUI.openEscMenu();
        }
      }
    });

    // Re-lock view whenever user clicks the canvas (only on clean non-drag click)
    this._wasCanvasDragged = false;
    this.renderer.domElement.addEventListener('click', () => {
      if (!this.isStarted) return;
      if (this.portfolioUI && this.portfolioUI.isAnyMenuOrModalOpen()) return;
      if (!this._wasCanvasDragged && document.pointerLockElement !== document.body) {
        this.requestLock();
      }
      this._wasCanvasDragged = false;
    });

    // WebGL Context Loss & Recovery Handling
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('WebGL context lost. Pausing rendering and awaiting restoration.');
      if (this.hud) this.hud.showBanner('GRAPHICS RESET', 'WebGL context lost. Restoring resources...', 5000);
    }, false);

    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      console.info('WebGL context restored successfully.');
      if (this.hud) this.hud.showBanner('GRAPHICS RESTORED', 'WebGL context restored successfully.', 4000);
      this.quality?.applySettings();
    }, false);

    // Reduced-motion OS accessibility preference tracking
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    motionQuery.addEventListener('change', (e) => {
      this.quality?.setReducedMotion(e.matches);
    });

    // Quality tier toggle button (in ESC menu header & HUD)
    const setupQualityButton = () => {
      const btnQuality = document.getElementById('btn-toggle-quality');
      if (btnQuality) {
        btnQuality.addEventListener('click', (e) => {
          e.stopPropagation();
          e.currentTarget?.blur?.();
          const tiers = ['ultra', 'high', 'medium', 'low'];
          const nextIdx = (tiers.indexOf(this.quality.tier) + 1) % tiers.length;
          this.quality.setTier(tiers[nextIdx]);
          if (this.hud) {
            this.hud.showBanner('GRAPHICS QUALITY', `Tier set to ${this.quality.currentProfile.label}`, 3000);
          }
        });
      }
    };
    setupQualityButton();

    this.btnStart.addEventListener('click', (e) => {
      e.currentTarget?.blur?.();
      this.sounds.init();
      this.radio.init();
      this.startScreen.classList.add('hidden');
      this.isStarted = true;
      this.requestLock();

      this.hud.showBanner('KARTIK V AMBEKAR — 3D PORTFOLIO', 'Explore interactive buildings or press [P] for Directory / Travel!', 6000);
      this.radio.start();
      this.hud.showRadioChange(this.radio.currentStation);
    });

    // Keyboard controls
    const keysDown = new Set();
    this._keysDown = keysDown;

    this.resetInputs = () => {
      keysDown.clear();
      this.input.moveX = 0;
      this.input.moveZ = 0;
      this.input.lookDeltaX = 0;
      this.input.lookDeltaY = 0;
      this.input.sprint = false;
      this.input.jump = false;
      this.input.aim = false;
      this.input.shoot = false;
      this.input.gas = false;
      this.input.reverse = false;
      this.input.steerLeft = false;
      this.input.steerRight = false;
      this.input.handbrake = false;
      this.input.enterVehicle = false;
      this.input.horn = false;
      this.input.sirenToggle = false;
      this.input.indicatorLeft = false;
      this.input.indicatorRight = false;
      this.input.hazardToggle = false;
    };

    window.addEventListener('blur', () => this.resetInputs());

    window.addEventListener('keydown', e => {
      if (!this.isStarted) return;
      if (this.portfolioUI && this.portfolioUI.isAnyMenuOrModalOpen()) return;

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
      }

      keysDown.add(e.code);

      if (e.code === 'KeyW' || e.code === 'ArrowUp') { this.input.moveZ = -1; this.input.gas = true; }
      if (e.code === 'KeyS' || e.code === 'ArrowDown') { this.input.moveZ = 1; this.input.reverse = true; }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') { this.input.moveX = -1; this.input.steerLeft = true; }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') { this.input.moveX = 1; this.input.steerRight = true; }

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.input.sprint = true;
      if (e.code === 'Space') { this.input.jump = true; this.input.handbrake = true; }
      if ((e.code === 'KeyF' || e.code === 'Enter') && !e.repeat) this.input.enterVehicle = true;
      if (e.code === 'KeyH') this.input.horn = true;
      if (e.code === 'KeyE' && !e.repeat) this.input.sirenToggle = true;
      if (e.code === 'KeyZ' && !e.repeat) this.input.indicatorLeft = true;
      if (e.code === 'KeyC' && !e.repeat) this.input.indicatorRight = true;
      if (e.code === 'KeyX' && !e.repeat) this.input.hazardToggle = true;

      // Radio Station Switch ('R')
      if (e.code === 'KeyR' && !e.repeat && this.player.inVehicle) {
        const nextStation = this.radio.nextStation();
        this.hud.showRadioChange(nextStation);
      }

      // Weapon Switching
      if (e.code === 'Digit1') this.weapons.selectWeapon(0);
      if (e.code === 'Digit2') this.weapons.selectWeapon(1);
      if (e.code === 'Digit3') this.weapons.selectWeapon(2);
      if (e.code === 'Digit4') this.weapons.selectWeapon(3);
      if (e.code === 'KeyQ' && !e.repeat) this.weapons.prevWeapon();

      // Time-of-Day Quick Cycle ('T')
      if (e.code === 'KeyT' && !e.repeat) {
        const preset = this.weather.cycleTimePreset();
        if (preset) {
          this.hud.showBanner(preset.name, preset.subtitle, 3500);
          if (this.gradingPass) {
            if (preset.id === 'golden') {
              this.gradingPass.uniforms.uWarmth.value = 0.045;
              this.gradingPass.uniforms.uContrast.value = 1.06;
            } else if (preset.id === 'sunset') {
              this.gradingPass.uniforms.uWarmth.value = 0.02;
              this.gradingPass.uniforms.uContrast.value = 1.04;
            } else if (preset.id === 'night') {
              this.gradingPass.uniforms.uWarmth.value = -0.02;
              this.gradingPass.uniforms.uContrast.value = 1.08;
            } else {
              this.gradingPass.uniforms.uWarmth.value = 0.01;
              this.gradingPass.uniforms.uContrast.value = 1.04;
            }
          }
        }
      }
    });

    window.addEventListener('keyup', e => {
      keysDown.delete(e.code);

      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        const downS = keysDown.has('KeyS') || keysDown.has('ArrowDown');
        this.input.moveZ = downS ? 1 : 0;
        this.input.gas = keysDown.has('KeyW') || keysDown.has('ArrowUp');
      }
      if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        const downW = keysDown.has('KeyW') || keysDown.has('ArrowUp');
        this.input.moveZ = downW ? -1 : 0;
        this.input.reverse = keysDown.has('KeyS') || keysDown.has('ArrowDown');
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        const downD = keysDown.has('KeyD') || keysDown.has('ArrowRight');
        this.input.moveX = downD ? 1 : 0;
        this.input.steerLeft = keysDown.has('KeyA') || keysDown.has('ArrowLeft');
      }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        const downA = keysDown.has('KeyA') || keysDown.has('ArrowLeft');
        this.input.moveX = downA ? -1 : 0;
        this.input.steerRight = keysDown.has('KeyD') || keysDown.has('ArrowRight');
      }

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.input.sprint = false;
      if (e.code === 'Space') { this.input.jump = false; this.input.handbrake = false; }
      if (e.code === 'KeyH') this.input.horn = false;
    });

    // Mouse Tracking with Pointer Lock & Drag Fallback
    let isMouseDown = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let dragAccum = 0;

    window.addEventListener('mousedown', e => {
      if (!this.isStarted) return;
      if (this.portfolioUI && this.portfolioUI.isAnyMenuOrModalOpen()) return;
      if (e.target && e.target.closest && e.target.closest('button, a, .hud-panel, .esc-menu-container, .portfolio-modal-container, #start-screen, #touch-controls')) {
        return;
      }

      isMouseDown = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      dragAccum = 0;
      this._wasCanvasDragged = false;

      const isLocked = document.pointerLockElement === document.body;
      if (e.button === 2) {
        this.input.aim = true;
      } else if (e.button === 0 && (isLocked || this.input.aim)) {
        // Only shoot when pointer-locked or aiming (prevents accidental shots when clicking/dragging unlocked canvas)
        this.input.shoot = true;
      }
    });

    window.addEventListener('mouseup', e => {
      isMouseDown = false;
      if (e.button === 0) this.input.shoot = false;
      if (e.button === 2) this.input.aim = false;
    });

    window.addEventListener('mousemove', e => {
      if (!this.isStarted) return;
      if (this.portfolioUI && this.portfolioUI.isAnyMenuOrModalOpen()) return;

      if (document.pointerLockElement === document.body) {
        this.input.lookDeltaX += e.movementX;
        this.input.lookDeltaY += e.movementY;
      } else if (isMouseDown) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        dragAccum += Math.abs(dx) + Math.abs(dy);
        if (dragAccum > 4) this._wasCanvasDragged = true;
        this.input.lookDeltaX += dx * 1.5;
        this.input.lookDeltaY += dy * 1.5;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      }
    });

    // Smooth camera distance zoom on scroll wheel (safely clamped)
    window.addEventListener('wheel', e => {
      if (!this.isStarted) return;
      if (this.portfolioUI && this.portfolioUI.isAnyMenuOrModalOpen()) return;
      this.player.cameraDistance = Math.max(2.2, Math.min(7.5, this.player.cameraDistance + e.deltaY * 0.003));
    }, { passive: true });

    // Prevent context menu on right click aim
    window.addEventListener('contextmenu', e => e.preventDefault());
  }

  onWindowResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const p = this.quality?.currentProfile;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (p) this.renderer.setPixelRatio(p.pixelRatio);
    this.renderer.setSize(w, h);
    if (this.composer) {
      if (p) this.composer.setPixelRatio(p.pixelRatio);
      this.composer.setSize(w, h);
    }
    if (this.gtaoPass) {
      const gtaoScale = p?.gtaoScale || 0.5;
      this.gtaoPass.setSize(
        Math.max(256, Math.floor(w * gtaoScale)),
        Math.max(256, Math.floor(h * gtaoScale))
      );
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(
        Math.max(256, Math.floor(w * 0.5)),
        Math.max(256, Math.floor(h * 0.5))
      );
    }
  }

  start() {
    this.renderer.setAnimationLoop(() => this.tick());
  }

  tick() {
    try {
      const dt = Math.min(0.1, this.clock.getDelta());

      // 1. Update Sky, Lighting & Weather (Synchronizing with living city materials)
      this.weather.update(dt, this.player.position, this.city);

      // 1b. Update City Traffic Signals & Environmental Activity
      this.signals.update(dt);
      this.birds.update(dt, this.player.position);
      this.sounds.updateAmbient(dt, this.player.position);

      // 1c. Update 3D Portfolio Landmarks & Interactive Proximity Prompts
      if (this.portfolioLandmarks) {
        this.portfolioLandmarks.update(dt, this.player.position);
      }
      if (this.portfolioUI) {
        this.portfolioUI.updateProximity(this.player.position);
      }

      // 2. Check Gas Pump Explosions
      const pumps = this.city.explosivePumps;
      const trafficVehs = this.traffic.vehicles;
      for (let i = 0; i < pumps.length; i++) {
        const pump = pumps[i];
        if (pump.exploded) continue;
        for (let j = 0; j < trafficVehs.length; j++) {
          const v = trafficVehs[j];
          if (v.physics.speed > 8 && v.mesh.position.distanceToSquared(pump.position) < 3.2 * 3.2) {
            pump.exploded = true;
            this.sounds.playExplosion();
            v.takeDamage(100);
            this.player.wantedStars = Math.max(3, this.player.wantedStars + 2);
            this.hud.showBanner('GAS PUMP EXPLOSION', 'Wanted Level increased to ★★★', 3500);
          }
        }
      }

      // 3. Update Living City Entities
      if (this.portfolioUI && this.portfolioUI.isAnyMenuOrModalOpen()) {
        this.resetInputs();
      }

      const shootTargets = this._shootTargets;
      shootTargets.length = 0;
      for (let i = 0; i < this.traffic.vehicles.length; i++) shootTargets.push(this.traffic.vehicles[i]);
      for (let i = 0; i < this.traffic.pedestrians.length; i++) shootTargets.push(this.traffic.pedestrians[i]);
      for (let i = 0; i < this.city.hydrants.length; i++) shootTargets.push(this.city.hydrants[i]);
      for (let i = 0; i < this.city.explosivePumps.length; i++) shootTargets.push(this.city.explosivePumps[i]);
      for (let i = 0; i < this.police.policeUnits.length; i++) shootTargets.push(this.police.policeUnits[i].vehicle);

      this.player.update(dt, this.input, shootTargets);
      this.input.enterVehicle = false;
      this.input.sirenToggle = false;
      this.input.indicatorLeft = false;
      this.input.indicatorRight = false;
      this.input.hazardToggle = false;
      this.traffic.update(dt, this.player, this.police.policeUnits);
      this.police.update(dt, this.player);
      this.weapons.update(dt);

      const beamsVisible = this.weather.currentPhase === 'night' || this.weather.currentPhase === 'sunset';
      Vehicle.updatePlayerSpotlights(this.player.inVehicle ? this.player.currentVehicle : null, beamsVisible);

      // Collect all active vehicles after physics movement step
      const allVehicles = this._allVehicles;
      allVehicles.length = 0;
      for (let i = 0; i < this.traffic.vehicles.length; i++) allVehicles.push(this.traffic.vehicles[i]);
      for (let i = 0; i < this.police.policeUnits.length; i++) {
        const pv = this.police.policeUnits[i].vehicle;
        if (allVehicles.indexOf(pv) === -1) allVehicles.push(pv);
      }
      if (this.player.currentVehicle && allVehicles.indexOf(this.player.currentVehicle) === -1) {
        allVehicles.push(this.player.currentVehicle);
      }

      // 4. Vehicle-to-Vehicle Physical Collision Resolution (Guaranteed No Overlapping / Phase-Through)
      for (let i = 0; i < allVehicles.length; i++) {
        const v1 = allVehicles[i];
        if (v1.isDestroyed) continue;
        for (let j = i + 1; j < allVehicles.length; j++) {
          const v2 = allVehicles[j];
          if (v2.isDestroyed) continue;

          const dx = v1.physics.position.x - v2.physics.position.x;
          const dz = v1.physics.position.z - v2.physics.position.z;
          const distSq = dx * dx + dz * dz;
          const minSafeDist = 4.2; // Vehicle body bounding distance
          if (distSq < minSafeDist * minSafeDist && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            // Soft smooth separation without jittering
            const overlap = Math.min(0.08, (minSafeDist - dist) * 0.25);

            // Push bodies apart gently
            v1.physics.position.x += nx * overlap;
            v1.physics.position.z += nz * overlap;
            v2.physics.position.x -= nx * overlap;
            v2.physics.position.z -= nz * overlap;

            // Immediate sync to 3D visual mesh
            v1.mesh.position.copy(v1.physics.position);
            v2.mesh.position.copy(v2.physics.position);

            const dvx = v1.physics.linearVelocity.x - v2.physics.linearVelocity.x;
            const dvz = v1.physics.linearVelocity.z - v2.physics.linearVelocity.z;
            const impact = dvx * nx + dvz * nz;
            if (impact < 0) {
              if (impact < -1.8) {
                // Dynamic crash impulse for high-speed impacts only
                const impulse = -impact * 0.45;
                v1.physics.linearVelocity.x += nx * impulse;
                v1.physics.linearVelocity.z += nz * impulse;
                v2.physics.linearVelocity.x -= nx * impulse;
                v2.physics.linearVelocity.z -= nz * impulse;

                if (Math.abs(impact) > 3.0) {
                  this.sounds.playCrash(Math.min(1.0, Math.abs(impact) / 16));
                }
              } else {
                // Soft resting contact damping without elastic bounce (stops traffic jitter)
                const cancel = impact * 0.5;
                v1.physics.linearVelocity.x -= nx * cancel;
                v1.physics.linearVelocity.z -= nz * cancel;
                v2.physics.linearVelocity.x += nx * cancel;
                v2.physics.linearVelocity.z += nz * cancel;
              }
            }
          }
        }
      }

      // 5. Vehicle-to-Building Collision Resolution (No Driving Through Buildings)
      allVehicles.forEach(v => {
        this.physics.checkVehicleCollision(v.physics, (speed) => {
          if (speed > 3.0) this.sounds.playCrash(Math.min(1.0, speed / 16));
        });
        v.mesh.position.copy(v.physics.position);
        v.mesh.quaternion.copy(v.physics.quaternion);
      });

      // 6. Update City Props & Destruction & Dynamic Sector LOD
      this.city.update(dt, allVehicles, this.sounds, this.player.position);

      // Reset mouse look delta after consumption
      this.input.lookDeltaX = 0;
      this.input.lookDeltaY = 0;

      // Find nearby vehicle for interaction hints
      let nearbyVehicle = null;
      if (!this.player.inVehicle) {
        for (const v of this.traffic.vehicles) {
          if (v.physics.position.distanceTo(this.player.position) < 3.8) {
            nearbyVehicle = v;
            break;
          }
        }
      }

      // 5. Update HUD and Radar Minimap
      this.hud.update(
        this.player,
        this.weather,
        PORTFOLIO_DATA.locations,
        nearbyVehicle,
        this.portfolioUI?.isAnyMenuOrModalOpen()
      );
      this.minimap.render(this.player, this.traffic.vehicles, this.police.policeUnits, PORTFOLIO_DATA.locations);

      // 5. Render Scene via Post-Processing Pipeline
      this.renderer.info.reset();
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      // 5b. Telemetry Profiler
      if (!this._lastPerfTime) this._lastPerfTime = performance.now();
      if (!this._frameCount) this._frameCount = 0;
      this._frameCount++;
      const now = performance.now();
      if (now - this._lastPerfTime >= 1000) {
        const fps = Math.round((this._frameCount * 1000) / (now - this._lastPerfTime));
        this._lastPerfTime = now;
        this._frameCount = 0;
        const info = this.renderer.info;
        const text = `FPS: ${fps} | CALLS: ${info.render.calls} | TRIS: ${info.render.triangles} | GEOM: ${info.memory.geometries}`;
        document.title = text;
        const perfEl = document.getElementById('perf-telemetry');
        if (perfEl) perfEl.textContent = text;
      }

      // 6. Check Player Death / Respawn
      if (this.player.isDead) {
        this.hud.showBanner('WASTED', 'Respawning on Ocean Drive...', 3000);
        setTimeout(() => {
          this.player.respawn();
        }, 3000);
      }
    } catch (err) {
      console.error('Game tick error:', err);
    }
  }

  dispose() {
    try {
      this.city?.dispose();
      this.weather?.dispose();
      this.renderer?.dispose();
      this.composer?.dispose();
    } catch (e) {
      console.warn('Game disposal error:', e);
    }
  }
}

// Start Game on page load
window.addEventListener('DOMContentLoaded', () => {
  const game = new Game();
  window.game = game;
  window.addEventListener('beforeunload', () => game.dispose());
  game.start();
});
