import * as THREE from 'three';
import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { clamp, lerp } from '../utils/MathUtils.js';
import { TextureGenerator } from '../world/TextureGenerator.js';
import { VehicleAssetManager } from '../vehicles/VehicleAssetManager.js';

const LUXURY_PAINTS = [
  0x12161e, // Obsidian Black Metallic
  0xdce2ea, // Diamond Pearl White
  0x142848, // Midnight Sapphire
  0x7e8894, // Titanium Liquid Silver
  0x18382c, // Deep Emerald Metallic
  0x5a1622, // Bordeaux Metallic
  0x2c3440  // Satin Gunmetal
];

export class Vehicle {
  static _beamTex = null;
  static _beamMat = null;
  static _beamGeo = null;
  static _sharedSmokeGeo = null;
  static _smokeMats = null;
  static _playerSpotRig = null;
  static _policeSirenRig = null;
  static _lodTrimMat = null;
  static _lodGlassMat = null;
  static _lodRimMat = null;

  static _ensurePlayerSpotRig(scene) {
    if (Vehicle._playerSpotRig || !scene) return Vehicle._playerSpotRig;
    const spotL = new THREE.SpotLight(0xfff5de, 0, 58, Math.PI / 3.4, 0.42, 1.0);
    const spotR = new THREE.SpotLight(0xfff5de, 0, 58, Math.PI / 3.4, 0.42, 1.0);
    spotL.castShadow = false;
    spotR.castShadow = false;
    scene.add(spotL, spotL.target, spotR, spotR.target);
    Vehicle._playerSpotRig = {
      spotL,
      spotR,
      vTmpPos: new THREE.Vector3(),
      vTmpTgt: new THREE.Vector3()
    };
    return Vehicle._playerSpotRig;
  }

  static _ensurePoliceSirenRig(scene) {
    if (Vehicle._policeSirenRig || !scene) return Vehicle._policeSirenRig;
    const redLight = new THREE.PointLight(0xff1018, 0, 18, 1.6);
    const blueLight = new THREE.PointLight(0x0077ff, 0, 18, 1.6);
    redLight.castShadow = false;
    blueLight.castShadow = false;
    scene.add(redLight, blueLight);
    Vehicle._policeSirenRig = {
      redLight,
      blueLight,
      vTmp: new THREE.Vector3()
    };
    return Vehicle._policeSirenRig;
  }

  static updatePlayerSpotlights(activeVehicle, beamsEnabled = true) {
    const rig = Vehicle._playerSpotRig;
    if (!rig) return;
    if (!activeVehicle || activeVehicle.isDestroyed) {
      rig.spotL.intensity = 0;
      rig.spotR.intensity = 0;
      return;
    }

    const pos = activeVehicle.physics.position;
    const quat = activeVehicle.physics.quaternion;
    const halfW = (activeVehicle.physics.width || 2.0) * 0.34;
    const frontZ = (activeVehicle.physics.length || 4.8) * 0.46;

    rig.vTmpPos.set(halfW, 0.68, frontZ).applyQuaternion(quat).add(pos);
    rig.spotL.position.copy(rig.vTmpPos);
    rig.vTmpTgt.set(halfW * 0.85, 0.0, frontZ + 26).applyQuaternion(quat).add(pos);
    rig.spotL.target.position.copy(rig.vTmpTgt);

    rig.vTmpPos.set(-halfW, 0.68, frontZ).applyQuaternion(quat).add(pos);
    rig.spotR.position.copy(rig.vTmpPos);
    rig.vTmpTgt.set(-halfW * 0.85, 0.0, frontZ + 26).applyQuaternion(quat).add(pos);
    rig.spotR.target.position.copy(rig.vTmpTgt);

    const intensity = beamsEnabled ? 3.2 : 1.1;
    rig.spotL.intensity = intensity;
    rig.spotR.intensity = intensity;
  }

  static updateSharedSirenLights(policeUnits, playerPos) {
    const rig = Vehicle._policeSirenRig;
    if (!rig) return;
    let nearest = null;
    let minDistSq = 95 * 95;
    if (policeUnits && playerPos) {
      for (let i = 0; i < policeUnits.length; i++) {
        const u = policeUnits[i];
        const v = u.vehicle;
        if (!v || v.isDestroyed || !v.sirenActive) continue;
        const dSq = v.physics.position.distanceToSquared(playerPos);
        if (dSq < minDistSq) {
          minDistSq = dSq;
          nearest = v;
        }
      }
    }

    if (!nearest) {
      rig.redLight.intensity = 0;
      rig.blueLight.intensity = 0;
      return;
    }

    const flashRed = Math.sin(nearest.sirenTimer) > 0;
    const pos = nearest.physics.position;
    const quat = nearest.physics.quaternion;
    const roofY = (nearest.physics.height || 1.5) + 0.25;

    rig.vTmp.set(0.32, roofY, -0.05).applyQuaternion(quat).add(pos);
    rig.redLight.position.copy(rig.vTmp);
    rig.redLight.intensity = flashRed ? 3.8 : 0.0;

    rig.vTmp.set(-0.32, roofY, -0.05).applyQuaternion(quat).add(pos);
    rig.blueLight.position.copy(rig.vTmp);
    rig.blueLight.intensity = !flashRed ? 3.8 : 0.0;
  }

  constructor(scene, soundSystem, type = 'luxury_sedan', options = {}) {
    this.scene = scene;
    this.sounds = soundSystem;
    this.type = type;
    this.options = options;
    this.id = 'veh_' + Math.random().toString(36).substring(2, 9);

    this.isPolice = type === 'police';
    this.isHero = type === 'luxury_sedan';
    this.driver = null;
    this.maxHealth = (type === 'suv' || type === 'police' || type === 'luxury_sedan') ? 680 : 520;
    this.health = this.maxHealth;
    this.isDestroyed = false;

    // Indicator & Lighting States ('off' | 'left' | 'right' | 'hazard')
    this.indicatorState = 'off';
    this.autoIndicatorTimer = 0;
    this.blinkTimer = Math.random() * 2.0;
    this.aiSignalState = 'off';

    // Vehicle Physics Parameters tuned by class
    let physicsConfig = {
      mass: 1680,
      enginePower: 11200,
      reverseForce: 7200,
      brakeForce: 9600,
      topSpeed: 70,
      maxSteerAngle: 0.62,
      downforceCoeff: 0.016
    };

    if (type === 'supercar') {
      physicsConfig = { mass: 1380, enginePower: 12200, reverseForce: 7400, brakeForce: 10200, topSpeed: 78, maxSteerAngle: 0.60, downforceCoeff: 0.022 };
    } else if (type === 'luxury_sedan') {
      physicsConfig = { mass: 1720, enginePower: 11800, reverseForce: 7400, brakeForce: 10000, topSpeed: 72, maxSteerAngle: 0.64, downforceCoeff: 0.018 };
    } else if (type === 'police') {
      physicsConfig = { mass: 1780, enginePower: 10800, reverseForce: 7000, brakeForce: 9600, topSpeed: 68, maxSteerAngle: 0.62, downforceCoeff: 0.016 };
    } else if (type === 'suv') {
      physicsConfig = { mass: 2050, enginePower: 10600, reverseForce: 6800, brakeForce: 9400, topSpeed: 62, maxSteerAngle: 0.56, downforceCoeff: 0.015 };
    } else if (type === 'taxi') {
      physicsConfig = { mass: 1680, enginePower: 9800, reverseForce: 6400, brakeForce: 9000, topSpeed: 64, maxSteerAngle: 0.60, downforceCoeff: 0.014 };
    } else if (type === 'convertible' || type === 'muscle') {
      physicsConfig = { mass: 1520, enginePower: 11400, reverseForce: 7000, brakeForce: 9400, topSpeed: 72, maxSteerAngle: 0.62, downforceCoeff: 0.018 };
    }

    this.physics = new VehiclePhysics(physicsConfig);

    // Visual Root Hierarchy (LOD0: bodyMesh + wheels, LOD1: midLodGroup, LOD2: lowLodGroup)
    this.mesh = new THREE.Group();
    this.bodyMesh = new THREE.Group(); // Suspended chassis group (pitches/rolls cleanly)
    this.midLodGroup = new THREE.Group();
    this.midLodGroup.visible = false;
    this.lowLodGroup = new THREE.Group();
    this.lowLodGroup.visible = false;
    this.mesh.add(this.bodyMesh);
    this.mesh.add(this.midLodGroup);
    this.mesh.add(this.lowLodGroup);

    this.wheelRig = {}; // { FL, FR, RL, RR } -> { steerPivot, spinPivot, baseY }
    this.headlights = [];
    this.brakeLights = [];
    this.sirenLights = [];
    this.smokeParticles = [];
    this.sirenTimer = Math.random() * Math.PI * 2;
    this.sirenActive = false;

    this.paintMaterial = null;
    this.secPaintMaterial = null;
    this.headlightMat = null;
    this.taillightMat = null;
    this.reverseMat = null;
    this.indLeftMat = null;
    this.indRightMat = null;
    this.taxiSignMat = null;
    this._shadowMeshes = [];
    this._shadowEnabled = true;
    this._glbMounted = false;
    this._wheelRigVisible = true;

    Vehicle._ensurePlayerSpotRig(this.scene);
    Vehicle._ensurePoliceSirenRig(this.scene);

    this.mainColor = this._pickPaintColor(type, options);
    this._createHeadlightBeamRig();
    this._mountFromAssetManagerOrPlaceholder();

    this.scene.add(this.mesh);
  }

  _pickPaintColor(type, options) {
    if (options.color) return options.color;
    if (type === 'luxury_sedan') return 0x151a22; // Sophisticated Deep Obsidian Clearcoat
    if (type === 'police') return 0x101722;       // Executive Interceptor Stealth Charcoal/Navy
    if (type === 'taxi') return 0xe5a208;         // Executive Miami Pearl Taxi Yellow
    if (type === 'supercar') return [0xc8101c, 0x162447, 0xe85d04, 0xdce2ea][Math.floor(Math.random() * 4)];
    return LUXURY_PAINTS[Math.floor(Math.random() * LUXURY_PAINTS.length)];
  }

  _createHeadlightBeamRig() {
    if (!Vehicle._beamMat && typeof document !== 'undefined') {
      Vehicle._beamTex = TextureGenerator.createHeadlightBeamTexture();
      Vehicle._beamMat = new THREE.MeshBasicMaterial({
        map: Vehicle._beamTex,
        color: 0xfff4d6,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
      });
      Vehicle._beamGeo = new THREE.PlaneGeometry(4.4, 12.0);
      Vehicle._beamGeo.rotateX(-Math.PI / 2);
      Vehicle._beamGeo.rotateY(Math.PI);
      Vehicle._beamGeo.rotateX(0.025);
      Vehicle._beamGeo.translate(0, 0.20, 8.15);
    }

    if (Vehicle._beamGeo && Vehicle._beamMat) {
      this.headlightBeamMesh = new THREE.Mesh(Vehicle._beamGeo, Vehicle._beamMat);
      this.headlightBeamMesh.renderOrder = 2;
      this.mesh.add(this.headlightBeamMesh);
    }
  }

  _mountFromAssetManagerOrPlaceholder() {
    const key = VehicleAssetManager.getTemplateKeyForType(this.type);
    const cached = VehicleAssetManager.getTemplateSync(key);
    if (cached) {
      this._buildFromTemplate(cached);
      return;
    }

    // Grounded sleek sculpted silhouette while this model's GLB streams independently
    this._buildAsyncFallback();
    VehicleAssetManager.loadTemplate(key).then((tpl) => {
      if (this.isDestroyed) return;
      if (tpl) {
        this._clearBodyAndWheels();
        this._buildFromTemplate(tpl);
      }
    }).catch((err) => {
      console.warn(`Could not load vehicle GLB '${key}':`, err);
    });
  }

  _clearBodyAndWheels() {
    if (this._fallbackGroup) {
      this.bodyMesh.remove(this._fallbackGroup);
      this._fallbackGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      this._fallbackGroup = null;
    }
    for (const slot of Object.values(this.wheelRig)) {
      if (slot.steerPivot && slot.steerPivot.parent) {
        slot.steerPivot.parent.remove(slot.steerPivot);
      }
    }
    this.wheelRig = {};
    this._shadowMeshes = [];
  }

  _buildAsyncFallback() {
    const fb = new THREE.Group();
    const isSuv = this.type === 'suv';
    const isSuper = this.type === 'supercar';
    const sil = VehicleAssetManager.buildSculptedSilhouetteGeos({
      width: isSuv ? 2.12 : 1.98,
      height: isSuv ? 1.62 : (isSuper ? 1.18 : 1.40),
      length: isSuv ? 4.88 : 4.68,
      isSupercar: isSuper
    });
    const paintMat = new THREE.MeshPhysicalMaterial({
      color: this.mainColor,
      metalness: 0.7,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x101824,
      metalness: 0.85,
      roughness: 0.08,
      transparent: true,
      opacity: 0.78
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.55, metalness: 0.35 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcfd6df, metalness: 0.88, roughness: 0.22 });

    fb.add(new THREE.Mesh(sil.lowPaintGeo, paintMat));
    fb.add(new THREE.Mesh(sil.lowGlassGeo, glassMat));
    fb.add(new THREE.Mesh(sil.lowDarkGeo, darkMat));
    if (sil.lowRimGeo) fb.add(new THREE.Mesh(sil.lowRimGeo, rimMat));
    if (sil.lowHeadGeo) fb.add(new THREE.Mesh(sil.lowHeadGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d1, emissiveIntensity: 1.2 })));
    if (sil.lowTailGeo) fb.add(new THREE.Mesh(sil.lowTailGeo, new THREE.MeshStandardMaterial({ color: 0xaa1118, emissive: 0xff1620, emissiveIntensity: 1.0 })));

    this.bodyMesh.add(fb);
    this._fallbackGroup = fb;
  }

  _buildFromTemplate(tpl) {
    this._glbMounted = true;
    const visualScale = this.type === 'suv' ? 1.08 : 1.0;

    // Clear previous LOD proxies before rebuilding from template
    while (this.midLodGroup.children.length > 0) {
      this.midLodGroup.remove(this.midLodGroup.children[0]);
    }
    while (this.lowLodGroup.children.length > 0) {
      this.lowLodGroup.remove(this.lowLodGroup.children[0]);
    }

    // 1. Apply exact real-world GLB dimensions and wheel centers to VehiclePhysics
    const length = tpl.bounds.length * visualScale;
    const width = tpl.bounds.width * visualScale;
    const wheelRadius = tpl.wheelRadius * visualScale;
    const wheelOffsets = {};
    for (const slot of ['FL', 'FR', 'RL', 'RR']) {
      const h = tpl.wheelSlots[slot].hub;
      wheelOffsets[slot] = new THREE.Vector3(h.x * visualScale, h.y * visualScale, h.z * visualScale);
    }

    this.physics.configureDimensions({
      width,
      length,
      height: tpl.bounds.height * visualScale,
      wheelRadius,
      wheelOffsets
    });

    const chassisGroup = new THREE.Group();
    chassisGroup.scale.setScalar(visualScale);
    this.bodyMesh.add(chassisGroup);

    // 2. Shared Static Chassis Meshes (1 mesh per unique material)
    for (const part of tpl.staticParts) {
      const mesh = new THREE.Mesh(part.geometry, part.material);
      mesh.castShadow = part.castShadow;
      mesh.receiveShadow = part.receiveShadow;
      if (part.renderOrder) mesh.renderOrder = part.renderOrder;
      chassisGroup.add(mesh);
      if (part.castShadow) this._shadowMeshes.push(mesh);
    }

    // 3. Dedicated Per-Car Clearcoat Body Paint
    this.paintMaterial = new THREE.MeshPhysicalMaterial({
      color: this.mainColor,
      metalness: this.isPolice || this.mainColor === 0x151a22 ? 0.65 : 0.72,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      envMapIntensity: 2.35
    });

    if (tpl.paintPrimaryGeo) {
      const paintMesh = new THREE.Mesh(tpl.paintPrimaryGeo, this.paintMaterial);
      paintMesh.castShadow = true;
      paintMesh.receiveShadow = true;
      chassisGroup.add(paintMesh);
      this._shadowMeshes.push(paintMesh);
    }
    let secMat = this.paintMaterial;
    if (tpl.paintSecondaryGeo) {
      const secColor = this.isPolice ? 0xf2f5f8 : this.mainColor;
      secMat = this.isPolice
        ? new THREE.MeshPhysicalMaterial({ color: secColor, metalness: 0.3, roughness: 0.2, clearcoat: 0.9, envMapIntensity: 2.0 })
        : this.paintMaterial;
      if (this.isPolice) this.secPaintMaterial = secMat;
      const secMesh = new THREE.Mesh(tpl.paintSecondaryGeo, secMat);
      secMesh.castShadow = true;
      secMesh.receiveShadow = true;
      chassisGroup.add(secMesh);
      this._shadowMeshes.push(secMesh);
    }

    // 4. Functional Lighting Materials (Created BEFORE Mid/Low LOD meshes reference them!)
    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5db,
      emissiveIntensity: 1.5,
      roughness: 0.08,
      metalness: 0.1
    });
    if (tpl.headlightGeo) {
      chassisGroup.add(new THREE.Mesh(tpl.headlightGeo, this.headlightMat));
    }

    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0x990b16,
      emissive: 0xff111d,
      emissiveIntensity: 1.1,
      roughness: 0.14,
      metalness: 0.1
    });
    if (tpl.taillightGeo) {
      chassisGroup.add(new THREE.Mesh(tpl.taillightGeo, this.taillightMat));
    }

    // 4b. Smooth Mid-LOD (40m..115m) & Sculpted Curved Low-LOD (115m..200m) Proxies
    if (!Vehicle._lodTrimMat) {
      Vehicle._lodTrimMat = new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.45, metalness: 0.45 });
      Vehicle._lodGlassMat = new THREE.MeshStandardMaterial({
        color: 0x0e1622,
        metalness: 0.88,
        roughness: 0.08,
        envMapIntensity: 1.9,
        transparent: true,
        opacity: 0.76
      });
      Vehicle._lodRimMat = new THREE.MeshStandardMaterial({ color: 0xcbd2db, metalness: 0.88, roughness: 0.20 });
    }
    if (tpl.midLod) {
      this.midLodGroup.scale.setScalar(visualScale);
      if (tpl.midLod.paintGeo) {
        this.midLodGroup.add(new THREE.Mesh(tpl.midLod.paintGeo, this.paintMaterial));
      }
      if (tpl.midLod.secGeo) {
        this.midLodGroup.add(new THREE.Mesh(tpl.midLod.secGeo, secMat));
      }
      if (tpl.midLod.glassGeo) {
        this.midLodGroup.add(new THREE.Mesh(tpl.midLod.glassGeo, Vehicle._lodGlassMat));
      }
      if (tpl.midLod.darkGeo) {
        this.midLodGroup.add(new THREE.Mesh(tpl.midLod.darkGeo, Vehicle._lodTrimMat));
      }
      if (tpl.headlightGeo) {
        this.midLodGroup.add(new THREE.Mesh(tpl.headlightGeo, this.headlightMat));
      }
      if (tpl.taillightGeo) {
        this.midLodGroup.add(new THREE.Mesh(tpl.taillightGeo, this.taillightMat));
      }
    }

    if (tpl.lowLod) {
      this.lowLodGroup.scale.setScalar(visualScale);
      if (tpl.lowLod.lowPaintGeo) {
        this.lowLodGroup.add(new THREE.Mesh(tpl.lowLod.lowPaintGeo, this.paintMaterial));
      }
      if (tpl.lowLod.lowGlassGeo) {
        this.lowLodGroup.add(new THREE.Mesh(tpl.lowLod.lowGlassGeo, Vehicle._lodGlassMat));
      }
      if (tpl.lowLod.lowDarkGeo) {
        this.lowLodGroup.add(new THREE.Mesh(tpl.lowLod.lowDarkGeo, Vehicle._lodTrimMat));
      }
      if (tpl.lowLod.lowRimGeo) {
        this.lowLodGroup.add(new THREE.Mesh(tpl.lowLod.lowRimGeo, Vehicle._lodRimMat));
      }
      if (tpl.lowLod.lowHeadGeo) {
        this.lowLodGroup.add(new THREE.Mesh(tpl.lowLod.lowHeadGeo, this.headlightMat));
      }
      if (tpl.lowLod.lowTailGeo) {
        this.lowLodGroup.add(new THREE.Mesh(tpl.lowLod.lowTailGeo, this.taillightMat));
      }
    }

    this.reverseMat = new THREE.MeshStandardMaterial({
      color: 0xd0d8e0,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
      roughness: 0.12
    });
    if (tpl.reverseGeo) {
      chassisGroup.add(new THREE.Mesh(tpl.reverseGeo, this.reverseMat));
    }

    this.indLeftMat = new THREE.MeshStandardMaterial({
      color: 0x452200,
      emissive: 0xff9800,
      emissiveIntensity: 0.0,
      roughness: 0.14
    });
    if (tpl.indLeftGeo) {
      chassisGroup.add(new THREE.Mesh(tpl.indLeftGeo, this.indLeftMat));
    }

    this.indRightMat = new THREE.MeshStandardMaterial({
      color: 0x452200,
      emissive: 0xff9800,
      emissiveIntensity: 0.0,
      roughness: 0.14
    });
    if (tpl.indRightGeo) {
      chassisGroup.add(new THREE.Mesh(tpl.indRightGeo, this.indRightMat));
    }

    // 5. Roof Equipment for Police Cruiser & Executive Taxi
    const roofY = tpl.bounds.max.y - 0.02;
    if (this.isPolice) {
      this._attachPoliceLightbar(chassisGroup, roofY);
    } else if (this.type === 'taxi') {
      this._attachTaxiRoofSign(chassisGroup, roofY);
    }

    // 6. Articulated Wheel Rigs (Independent Steering, Spinning & Suspension Travel)
    for (const slotKey of ['FL', 'FR', 'RL', 'RR']) {
      const slotData = tpl.wheelSlots[slotKey];
      const steerPivot = new THREE.Group();
      const basePos = slotData.hub.clone().multiplyScalar(visualScale);
      steerPivot.position.copy(basePos);
      steerPivot.scale.setScalar(visualScale);

      const spinPivot = new THREE.Group();
      steerPivot.add(spinPivot);

      for (const p of slotData.spinParts) {
        const wm = new THREE.Mesh(p.geometry, p.material);
        wm.castShadow = false; // Chassis casts full ground shadow; avoids 16 extra wheel shadow draw calls per car
        wm.receiveShadow = false;
        spinPivot.add(wm);
      }

      // Brake calipers steer with hub without spinning
      for (const p of slotData.caliperParts) {
        const cm = new THREE.Mesh(p.geometry, p.material);
        steerPivot.add(cm);
      }

      this.mesh.add(steerPivot);
      this.wheelRig[slotKey] = {
        steerPivot,
        spinPivot,
        baseY: basePos.y,
        isFront: slotKey === 'FL' || slotKey === 'FR'
      };
    }
  }

  _attachPoliceLightbar(parent, roofY) {
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.35, metalness: 0.7 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.28), trimMat);
    bar.position.set(0, roofY + 0.03, -0.05);
    parent.add(bar);

    const redMat = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff1111, emissiveIntensity: 0.5, roughness: 0.15 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x001133, emissive: 0x0066ff, emissiveIntensity: 0.5, roughness: 0.15 });
    const redStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.24), redMat);
    redStrobe.position.set(0.32, roofY + 0.05, -0.05);
    const blueStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.24), blueMat);
    blueStrobe.position.set(-0.32, roofY + 0.05, -0.05);
    parent.add(redStrobe, blueStrobe);

    this.sirenLights = [
      { mesh: redStrobe, color: 0xff0000 },
      { mesh: blueStrobe, color: 0x0077ff }
    ];
  }

  _attachTaxiRoofSign(parent, roofY) {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.05, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.4 })
    );
    base.position.set(0, roofY + 0.01, -0.05);
    this.taxiSignMat = new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffc63b,
      emissiveIntensity: 1.4,
      roughness: 0.25
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.2), this.taxiSignMat);
    sign.position.set(0, roofY + 0.11, -0.05);
    parent.add(base, sign);
  }

  cycleLeftIndicator() {
    this.indicatorState = this.indicatorState === 'left' ? 'off' : 'left';
    this.autoIndicatorTimer = 0;
  }

  cycleRightIndicator() {
    this.indicatorState = this.indicatorState === 'right' ? 'off' : 'right';
    this.autoIndicatorTimer = 0;
  }

  toggleHazards() {
    this.indicatorState = this.indicatorState === 'hazard' ? 'off' : 'hazard';
    this.autoIndicatorTimer = 0;
  }

  setShadowCasting(enabled) {
    if (this._shadowEnabled === enabled) return;
    this._shadowEnabled = enabled;
    for (let i = 0; i < this._shadowMeshes.length; i++) {
      this._shadowMeshes[i].castShadow = enabled;
    }
  }

  setDetailDistance(dist, isPlayerVehicle = false) {
    if (!this._glbMounted) {
      this.mesh.visible = isPlayerVehicle || dist <= 200;
      this.bodyMesh.visible = true;
      this.midLodGroup.visible = false;
      this.lowLodGroup.visible = false;
      return;
    }

    if (isPlayerVehicle || dist <= 40) {
      this.mesh.visible = true;
      this.bodyMesh.visible = true;
      this.midLodGroup.visible = false;
      this.lowLodGroup.visible = false;
      if (!this._wheelRigVisible) {
        this._wheelRigVisible = true;
        for (const key in this.wheelRig) {
          this.wheelRig[key].steerPivot.visible = true;
        }
      }
      this.setShadowCasting(isPlayerVehicle || dist <= 26);
    } else if (dist <= 115) {
      this.mesh.visible = true;
      const hasMid = this.midLodGroup.children.length > 0;
      this.bodyMesh.visible = !hasMid;
      this.midLodGroup.visible = hasMid;
      this.lowLodGroup.visible = false;
      if (this._wheelRigVisible) {
        this._wheelRigVisible = false;
        for (const key in this.wheelRig) {
          this.wheelRig[key].steerPivot.visible = false;
        }
      }
      this.setShadowCasting(false);
    } else if (dist <= 200) {
      this.mesh.visible = true;
      this.bodyMesh.visible = false;
      this.midLodGroup.visible = false;
      this.lowLodGroup.visible = Boolean(this.lowLodGroup.children.length);
      if (this._wheelRigVisible) {
        this._wheelRigVisible = false;
        for (const key in this.wheelRig) {
          this.wheelRig[key].steerPivot.visible = false;
        }
      }
      this.setShadowCasting(false);
    } else {
      this.mesh.visible = false;
      this.setShadowCasting(false);
    }
  }

  update(dt, worldHeightMap = null) {
    if (this.isDestroyed) return;

    this.physics.update(dt, worldHeightMap);

    // Sync visual root exactly with physics body origin (tire ground level)
    this.mesh.position.copy(this.physics.position);
    this.mesh.quaternion.copy(this.physics.quaternion);

    if (!this.mesh.visible) {
      this.updateSmokeParticles(dt);
      return;
    }

    // Dynamic chassis suspension pitch, roll & subtle bounce
    if (this.bodyMesh && this.bodyMesh.visible) {
      this.bodyMesh.rotation.x = this.physics.pitchLean;
      this.bodyMesh.rotation.z = this.physics.rollLean;

      // Articulate all 4 GLB wheels (steering, tire spin & individual wheel compression)
      const slots = ['FL', 'FR', 'RL', 'RR'];
      for (let i = 0; i < slots.length; i++) {
        const rig = this.wheelRig[slots[i]];
        const pw = this.physics.wheels[i];
        if (!rig || !pw) continue;

        const groundDelta = (pw.groundY || 0) - this.physics.position.y;
        const targetWheelY = clamp(rig.baseY + groundDelta, rig.baseY - 0.08, rig.baseY + 0.14);
        rig.steerPivot.position.y = lerp(rig.steerPivot.position.y, targetWheelY, clamp(dt * 20, 0, 1));

        if (rig.isFront) {
          rig.steerPivot.rotation.y = this.physics.currentSteerAngle;
        }
        rig.spinPivot.rotation.x = pw.rotation;
      }
    }

    // Automatic smart turn-signal feedback on sharp turns (when player isn't using hazards)
    if (this.driver) {
      if (this.indicatorState !== 'hazard') {
        if (Math.abs(this.physics.steeringInput) > 0.45 && this.physics.speed > 2.5) {
          this.indicatorState = this.physics.steeringInput > 0 ? 'left' : 'right';
          this.autoIndicatorTimer = 0.85;
        } else if (this.autoIndicatorTimer > 0) {
          this.autoIndicatorTimer -= dt;
          if (this.autoIndicatorTimer <= 0 && Math.abs(this.physics.steeringInput) < 0.2) {
            this.indicatorState = 'off';
          }
        }
      }
      this.setDetailDistance(0, true);
    }

    this._updateVehicleLights(dt);

    // Police emergency strobes
    if (this.isPolice && this.sirenActive && this.sirenLights.length >= 2) {
      this.sirenTimer += dt * 11;
      const flashRed = Math.sin(this.sirenTimer) > 0;
      this.sirenLights[0].mesh.material.emissiveIntensity = flashRed ? 3.5 : 0.1;
      this.sirenLights[1].mesh.material.emissiveIntensity = !flashRed ? 3.5 : 0.1;
    }

    // Audio updates when player drives
    if (this.driver) {
      const speedRatio = this.physics.speed / this.physics.topSpeed;
      this.sounds.updateEngine(this.id, this.physics.rpm, Math.abs(this.physics.throttleInput), speedRatio);
      this.sounds.updateTireSkid(this.physics.driftIntensity);
    }

    if (this.physics.isDrifting && this.physics.isGrounded) {
      this.emitTireSmoke(dt);
    }
    this.updateSmokeParticles(dt);
  }

  _updateVehicleLights(dt) {
    this.blinkTimer += dt;
    const blinkOn = Math.floor(this.blinkTimer * 3.4) % 2 === 0;
    const activeInd = this.driver ? this.indicatorState : this.aiSignalState;

    const isMoving = this.physics.speed > 0.35;
    const isBraking = this.physics.brakeInput > 0.08;
    const isReversing = this.physics.gear === -1 && this.physics.throttleInput < 0;
    const beamsVisible = (Vehicle._beamMat?.opacity || 0) > 0.05 || Boolean(this.driver);

    if (this.headlightBeamMesh) {
      this.headlightBeamMesh.visible = !this.isDestroyed && (Boolean(this.driver) || isMoving);
    }

    if (this.headlightMat) {
      const hlIntensity = this.driver ? 2.2 : (beamsVisible ? 1.6 : 0.45);
      this.headlightMat.emissiveIntensity = lerp(this.headlightMat.emissiveIntensity, hlIntensity, clamp(dt * 12, 0, 1));
    }

    if (this.taillightMat) {
      const targetTail = isBraking ? 4.8 : ((this.driver || isMoving || beamsVisible) ? 1.15 : 0.15);
      this.taillightMat.emissiveIntensity = lerp(this.taillightMat.emissiveIntensity, targetTail, clamp(dt * 26, 0, 1));
    }

    if (this.reverseMat) {
      this.reverseMat.emissiveIntensity = isReversing ? 3.2 : 0.0;
      this.reverseMat.color.setHex(isReversing ? 0xffffff : 0xb8c0cc);
    }

    if (this.indLeftMat) {
      const leftOn = blinkOn && (activeInd === 'left' || activeInd === 'hazard');
      this.indLeftMat.emissiveIntensity = leftOn ? 3.8 : 0.0;
      this.indLeftMat.color.setHex(leftOn ? 0xffae28 : 0x3a1d00);
    }

    if (this.indRightMat) {
      const rightOn = blinkOn && (activeInd === 'right' || activeInd === 'hazard');
      this.indRightMat.emissiveIntensity = rightOn ? 3.8 : 0.0;
      this.indRightMat.color.setHex(rightOn ? 0xffae28 : 0x3a1d00);
    }
  }

  emitTireSmoke(dt) {
    this.smokeTimer = (this.smokeTimer || 0) - dt;
    if (this.smokeTimer > 0 || this.smokeParticles.length >= 12) return;
    this.smokeTimer = 0.12;

    if (!Vehicle._sharedSmokeGeo) {
      Vehicle._sharedSmokeGeo = new THREE.SphereGeometry(0.35, 6, 6);
      Vehicle._smokeMats = [0.08, 0.16, 0.25, 0.34, 0.42].map(op => new THREE.MeshBasicMaterial({
        color: 0xd0d4dc,
        transparent: true,
        opacity: op,
        depthWrite: false
      }));
    }

    for (let i = 2; i < 4; i++) {
      const pw = this.physics.wheels[i];
      if (!pw) continue;
      const worldPos = new THREE.Vector3(pw.localPos.x, 0.12, pw.localPos.z)
        .applyQuaternion(this.mesh.quaternion)
        .add(this.mesh.position);

      const puff = new THREE.Mesh(Vehicle._sharedSmokeGeo, Vehicle._smokeMats[4]);
      puff.position.copy(worldPos);
      this.scene.add(puff);

      this.smokeParticles.push({
        mesh: puff,
        life: 0.45,
        maxLife: 0.45,
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.7 + Math.random() * 0.4, (Math.random() - 0.5) * 1.2)
      });
    }
  }

  updateSmokeParticles(dt) {
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.smokeParticles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      const ratio = p.life / p.maxLife;
      const scale = 1.0 + (1.0 - ratio) * 2.1;
      p.mesh.scale.set(scale, scale, scale);
      const matIdx = Math.min(4, Math.max(0, Math.floor(ratio * 4.99)));
      p.mesh.material = Vehicle._smokeMats[matIdx];
    }
  }

  takeDamage(amount) {
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0 && !this.isDestroyed) {
      this.explode();
    }
  }

  explode() {
    this.isDestroyed = true;
    this.indicatorState = 'hazard';
    this.sounds.playExplosion();
    this.sounds.stopEngine(this.id);
    if (this.sirenActive) this.sounds.stopSiren(this.id);

    if (this.driver) {
      const p = this.driver;
      if (p.exitVehicle) {
        p.exitVehicle();
        p.takeDamage(25, true);
        const blastOut = this.physics.right.clone().multiplyScalar(-6).add(new THREE.Vector3(0, 4, 0));
        p.velocity.copy(blastOut);
      }
      this.driver = null;
    }

    if (this.paintMaterial) {
      this.paintMaterial.color.setHex(0x161616);
      this.paintMaterial.roughness = 0.94;
      if ('clearcoat' in this.paintMaterial) this.paintMaterial.clearcoat = 0;
    }
    this.headlights.forEach(hl => { hl.visible = false; });

    this.physics.applyImpulse(new THREE.Vector3(0, 10000, 0));
    this.physics.angularVelocity.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5);
  }

  setDriver(player) {
    this.driver = player;
    if (player) {
      this.sounds.createEngineSynth(this.id, this.type === 'supercar');
      if (this.isPolice && this.sirenActive) {
        this.sounds.startSiren(this.id);
      }
    } else {
      this.sounds.stopEngine(this.id);
      this.sounds.stopSiren(this.id);
      this.sounds.updateTireSkid(0);
      this.indicatorState = 'off';
      this.physics.throttleInput = 0;
      this.physics.brakeInput = 1.0;
    }
  }

  stopSiren() {
    if (!this.isPolice) return;
    this.sirenActive = false;
    this.sounds.stopSiren(this.id);
    this.sirenLights.forEach(sl => {
      sl.mesh.material.emissiveIntensity = 0.1;
    });
  }

  destroy() {
    this.isDestroyed = true;
    this.sounds?.stopEngine?.(this.id);
    if (this.isPolice) this.sounds?.stopSiren?.(this.id);
    for (let i = 0; i < this.smokeParticles.length; i++) {
      this.scene.remove(this.smokeParticles[i].mesh);
    }
    this.smokeParticles.length = 0;
    this.scene.remove(this.mesh);
    if (this._fallbackGroup) {
      this._fallbackGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    const perCarMats = [
      this.paintMaterial,
      this.secPaintMaterial,
      this.headlightMat,
      this.taillightMat,
      this.reverseMat,
      this.indLeftMat,
      this.indRightMat,
      this.taxiSignMat
    ];
    for (const m of perCarMats) {
      if (m) m.dispose();
    }
    for (const sl of this.sirenLights) {
      if (sl.mesh?.material) sl.mesh.material.dispose();
    }
  }

  static setHeadlightBeamsOpacity(alpha) {
    if (Vehicle._beamMat) {
      Vehicle._beamMat.opacity = alpha;
    }
  }

  toggleSiren() {
    if (!this.isPolice) return;
    if (this.sirenActive) {
      this.stopSiren();
    } else {
      this.sirenActive = true;
      this.sounds.startSiren(this.id);
    }
  }
}
