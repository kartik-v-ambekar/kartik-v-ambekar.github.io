import * as THREE from 'three';
import { Vehicle } from '../entities/Vehicle.js';
import { Pedestrian } from '../entities/Pedestrian.js';
import { clamp } from '../utils/MathUtils.js';

export class TrafficManager {
  constructor(scene, soundSystem, roadNetwork, physicsWorld, signalSystem = null) {
    this.scene = scene;
    this.sounds = soundSystem;
    this.roads = roadNetwork;
    this.physics = physicsWorld;
    this.signalSystem = signalSystem;

    this.vehicles = [];
    this.pedestrians = [];
    this.maxVehicles = 8;
    this.maxPedestrians = 20;

    // Pre-allocated scratch math helpers (zero per-frame allocations)
    this._vTmp1 = new THREE.Vector3();
    this._vTmp2 = new THREE.Vector3();
    this._candPt = new THREE.Vector3();
    this._candBox = new THREE.Box3();
    this._boxMin = new THREE.Vector3();
    this._boxMax = new THREE.Vector3();

    // Defined 2-way traffic lanes across both North-South Avenues and East-West Streets
    this.laneRoutes = [
      // North-South Avenues
      { x: 124, zMin: -350, zMax: 350, rot: 0, isEW: false },          // Ocean Drive Northbound
      { x: 116, zMin: -350, zMax: 350, rot: Math.PI, isEW: false },    // Ocean Drive Southbound
      { x: 44, zMin: -350, zMax: 350, rot: 0, isEW: false },           // Collins Ave Northbound
      { x: 36, zMin: -350, zMax: 350, rot: Math.PI, isEW: false },     // Collins Ave Southbound
      { x: -36, zMin: -350, zMax: 350, rot: 0, isEW: false },          // Downtown Ave Northbound
      { x: -44, zMin: -350, zMax: 350, rot: Math.PI, isEW: false },    // Downtown Ave Southbound
      { x: -136, zMin: -350, zMax: 350, rot: 0, isEW: false },         // West Way Northbound
      { x: -144, zMin: -350, zMax: 350, rot: Math.PI, isEW: false },   // West Way Southbound

      // East-West Cross Streets (Distributes traffic throughout the entire city grid)
      { z: -130, xMin: -140, xMax: 120, rot: Math.PI / 2, isEW: true },  // 10th Street Eastbound
      { z: -122, xMin: -140, xMax: 120, rot: -Math.PI / 2, isEW: true }, // 10th Street Westbound
      { z: 0, xMin: -140, xMax: 120, rot: Math.PI / 2, isEW: true },     // 5th Street Eastbound
      { z: 8, xMin: -140, xMax: 120, rot: -Math.PI / 2, isEW: true },    // 5th Street Westbound
      { z: 130, xMin: -140, xMax: 120, rot: Math.PI / 2, isEW: true },   // South Beach Way Eastbound
      { z: 138, xMin: -140, xMax: 120, rot: -Math.PI / 2, isEW: true }   // South Beach Way Westbound
    ];

    // Sidewalk pedestrian corridors (safe sidewalks along hotels, promenade and beach)
    this.sidewalkZones = [
      140, // Ocean Drive Beach Promenade
      145, // Beach Boardwalk
      106, // Hotel Front Sidewalk
      54,  // Collins East Sidewalk
      26,  // Collins West Sidewalk
      -26  // Downtown Plaza Sidewalk
    ];
  }

  init() {
    this.spawnInitialVehicles();
    this.spawnInitialPedestrians();
  }

  spawnInitialVehicles() {
    const types = ['luxury_sedan', 'taxi', 'suv', 'luxury_sedan', 'convertible', 'taxi', 'suv', 'supercar'];

    for (let i = 0; i < this.maxVehicles; i++) {
      const type = types[i % types.length];
      const veh = new Vehicle(this.scene, this.sounds, type);
      const lane = this.laneRoutes[i % this.laneRoutes.length];

      let spawnX, spawnZ;
      if (lane.isEW) {
        spawnX = lane.xMin + ((i % 4) * ((lane.xMax - lane.xMin) / 4)) + (Math.random() - 0.5) * 15;
        spawnZ = lane.z;
      } else {
        spawnX = lane.x;
        spawnZ = -300 + (i * (600 / this.maxVehicles)) + (Math.random() - 0.5) * 20;
      }

      veh.assignedLane = lane;
      veh.physics.reset(spawnX, 0.0, spawnZ, lane.rot);
      this.vehicles.push(veh);
    }
  }

  setQualityCaps(maxVehicles, maxPedestrians) {
    if (typeof maxVehicles === 'number') this.maxVehicles = Math.min(10, Math.max(4, maxVehicles));
    if (typeof maxPedestrians === 'number') this.maxPedestrians = Math.min(20, Math.max(6, maxPedestrians));
  }

  spawnInitialPedestrians() {
    for (let i = 0; i < this.maxPedestrians; i++) {
      const sidewalkX = this.sidewalkZones[i % this.sidewalkZones.length];
      const z = -320 + (i * (640 / this.maxPedestrians)) + (Math.random() - 0.5) * 15;
      const ped = new Pedestrian(this.scene, this.sounds, sidewalkX, z);
      this.pedestrians.push(ped);
    }
  }

  update(dt, player, policeUnits = []) {
    // 1. Update Civilian AI Vehicles (Traffic Following Rules, Signals & Anti-Bumping)
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === player.currentVehicle) {
        v.update(dt, (x, z, y) => this.physics.getHeightAt(x, z, y));
        continue;
      }

      const distToPlayer = v.physics.position.distanceTo(player.position);

      // Distributed traffic recycling: respawn across diverse streets without clumping or building intersections
      if (distToPlayer > 180 && !v.isDestroyed) {
        for (let attempt = 0; attempt < 8; attempt++) {
          const lane = this.laneRoutes[Math.floor(Math.random() * this.laneRoutes.length)];
          let candX, candZ;

          if (lane.isEW) {
            const xOffset = (Math.random() - 0.5) * 200;
            candX = clamp(player.position.x + xOffset, lane.xMin + 10, lane.xMax - 10);
            candZ = lane.z;
          } else {
            const zOffset = (lane.rot === 0 ? -1 : 1) * (65 + Math.random() * 85);
            candX = lane.x;
            candZ = clamp(player.position.z + zOffset, lane.zMin + 10, lane.zMax - 10);
          }

          // Check that no other car is within 28m of this spawn point
          let isClear = true;
          this._candPt.set(candX, 0.0, candZ);
          for (let c = 0; c < this.vehicles.length; c++) {
            if (this.vehicles[c].physics.position.distanceTo(this._candPt) < 28) {
              isClear = false;
              break;
            }
          }

          // Check that candidate spawn is not inside any building collider
          if (isClear && this.physics && this.physics.boxColliders) {
            this._boxMin.set(candX - 2.2, 0, candZ - 2.8);
            this._boxMax.set(candX + 2.2, 2.5, candZ + 2.8);
            this._candBox.set(this._boxMin, this._boxMax);
            for (let b = 0; b < this.physics.boxColliders.length; b++) {
              if (this._candBox.intersectsBox(this.physics.boxColliders[b])) {
                isClear = false;
                break;
              }
            }
          }

          if (isClear) {
            v.assignedLane = lane;
            v.physics.reset(candX, 0.0, candZ, lane.rot);
            break;
          }
        }
      }

      if (!v.isDestroyed) {
        const fwd = v.physics.forward;
        let obstacleAheadDist = Infinity;

        // Check Traffic Light Signal for this vehicle's direction
        if (this.signalSystem) {
          const sigCheck = this.signalSystem.shouldVehicleStop(v.physics.position, fwd, v.physics.speed);
          if (sigCheck.shouldStop && sigCheck.distanceToStopLine < obstacleAheadDist) {
            obstacleAheadDist = sigCheck.distanceToStopLine;
          }
        }

        // Long-range sensor (up to 30m) to detect vehicles ahead in lane
        for (let j = 0; j < this.vehicles.length; j++) {
          if (i === j) continue;
          const other = this.vehicles[j];
          this._vTmp1.subVectors(other.physics.position, v.physics.position);
          const fwdDist = this._vTmp1.dot(fwd);
          const lateralDist = Math.abs(this._vTmp1.x * fwd.z - this._vTmp1.z * fwd.x);

          if (fwdDist > -1.0 && fwdDist < 30.0 && lateralDist < 3.6) {
            const adjDist = Math.max(0, fwdDist);
            if (adjDist < obstacleAheadDist) obstacleAheadDist = adjDist;
          }
        }

        // Detect player vehicle or player on foot ahead
        this._vTmp1.subVectors(player.position, v.physics.position);
        const playerFwdDist = this._vTmp1.dot(fwd);
        const playerLatDist = Math.abs(this._vTmp1.x * fwd.z - this._vTmp1.z * fwd.x);
        if (playerFwdDist > -0.5 && playerFwdDist < 30.0 && playerLatDist < 3.8) {
          const adjPlayerDist = Math.max(0, playerFwdDist);
          if (adjPlayerDist < obstacleAheadDist) obstacleAheadDist = adjPlayerDist;
        }

        // Detect pedestrian crossing ahead only when near player
        if (distToPlayer < 95) {
          for (let k = 0; k < this.pedestrians.length; k++) {
            const ped = this.pedestrians[k];
            if (ped.isDead || !ped.mesh.visible) continue;
            this._vTmp1.subVectors(ped.position, v.physics.position);
            const pedFwdDist = this._vTmp1.dot(fwd);
            const pedLatDist = Math.abs(this._vTmp1.x * fwd.z - this._vTmp1.z * fwd.x);
            if (pedFwdDist > 0 && pedFwdDist < 18.0 && pedLatDist < 3.2) {
              if (pedFwdDist < obstacleAheadDist) obstacleAheadDist = pedFwdDist;
            }
          }
        }

        // Smooth progressive dt-consistent braking: NEVER bump or chop into stops
        const targetCruiseSpeed = 14.5; // ~32 mph
        if (obstacleAheadDist < 8.2) {
          v.physics.throttleInput = 0;
          v.physics.brakeInput = 1.0;
          if (v.physics.speed < 2.5) {
            const damp = Math.pow(0.02, dt);
            v.physics.linearVelocity.multiplyScalar(damp);
          }
        } else if (obstacleAheadDist < 28.0) {
          v.physics.throttleInput = 0;
          v.physics.brakeInput = clamp(1.35 * (1.0 - (obstacleAheadDist / 28.0)), 0.22, 1.0);
        } else if (v.physics.speed < targetCruiseSpeed) {
          v.physics.throttleInput = 0.54;
          v.physics.brakeInput = 0;
        } else {
          v.physics.throttleInput = 0.08;
          v.physics.brakeInput = 0;
        }

        // Lane Centering: smooth steering feedback towards assigned lane center
        if (v.assignedLane) {
          let laneError = 0;
          if (v.assignedLane.isEW) {
            laneError = v.physics.position.z - v.assignedLane.z;
            const steerSign = fwd.x > 0 ? 1 : -1;
            v.physics.steeringInput = clamp(-laneError * 0.12 * steerSign, -0.15, 0.15);
          } else {
            laneError = v.physics.position.x - v.assignedLane.x;
            const steerSign = fwd.z > 0 ? -1 : 1;
            v.physics.steeringInput = clamp(-laneError * 0.12 * steerSign, -0.15, 0.15);
          }
        } else {
          v.physics.steeringInput = clamp(v.physics.steeringInput * 0.85, -0.05, 0.05);
        }
      }

      v.setDetailDistance(distToPlayer, false);
      v.aiSignalState = Math.abs(v.physics.steeringInput) > 0.08
        ? (v.physics.steeringInput > 0 ? 'left' : 'right')
        : 'off';

      if (distToPlayer > 165 && !v.isDestroyed && v.assignedLane) {
        // Distant off-LOD cruise maintains velocity cleanly until recycled
        const cruiseSpeed = v.physics.brakeInput > 0.5 ? 0 : Math.max(v.physics.speed, 13.0);
        v.physics.linearVelocity.copy(v.physics.forward).multiplyScalar(cruiseSpeed);
        v.physics.position.addScaledVector(v.physics.linearVelocity, dt);
        v.mesh.position.copy(v.physics.position);
        v.mesh.quaternion.copy(v.physics.quaternion);
      } else {
        v.update(dt, (x, z, y) => this.physics.getHeightAt(x, z, y));
      }
    }

    // 2. Update Pedestrians & Physical Collision with ALL Vehicles
    const gunshotAlert = player.isAiming && player.weapons.currentWeapon.currentAmmo < player.weapons.currentWeapon.magSize;
    for (let i = this.pedestrians.length - 1; i >= 0; i--) {
      const p = this.pedestrians[i];

      // Respawn distant pedestrians
      const distToPlayer = p.position.distanceTo(player.position);
      if (distToPlayer > 140) {
        const sidewalkX = this.sidewalkZones[Math.floor(Math.random() * this.sidewalkZones.length)];
        p.sidewalkX = sidewalkX;
        p.position.set(sidewalkX, 0, player.position.z + (Math.random() - 0.5) * 90);
        p.health = 35;
        p.isDead = false;
        p.state = 'walk';
        p.mesh.rotation.x = 0;
        p.mesh.rotation.z = 0;
        p.mesh.position.y = 0;
      }

      p.update(dt, player.position, gunshotAlert, this.pedestrians, this.vehicles);

      // Cash Collection from fallen enemies/pedestrians
      if (p.cashDrop && !p.cashDrop.collected) {
        const distToCash = player.position.distanceTo(p.cashDrop.mesh.position);
        if (distToCash < 2.5) {
          p.cashDrop.collected = true;
          player.cash += p.cashDrop.amount;
          this.sounds.playCashPickup();
          this.scene.remove(p.cashDrop.mesh);
          p.cashDrop.mesh.geometry.dispose();
          p.cashDrop.mesh.material.dispose();
        }
      }

      // PHYSICAL IMPACT: ANY vehicle (civilian, player, or police) moving fast will strike and drive over pedestrian
      if (!p.isDead) {
        let struck = false;
        for (let vIdx = 0; vIdx < this.vehicles.length; vIdx++) {
          const veh = this.vehicles[vIdx];
          if (veh.physics.speed > 4.2 && p.position.distanceToSquared(veh.mesh.position) < 6.25) {
            const killer = veh === player.currentVehicle ? player : null;
            p.takeDamage(100, killer);
            this.sounds.playCrash(0.7);
            p.position.addScaledVector(veh.physics.forward, 3.2);
            p.mesh.position.copy(p.position);
            struck = true;
            break;
          }
        }
        if (!struck) {
          for (let uIdx = 0; uIdx < policeUnits.length; uIdx++) {
            const veh = policeUnits[uIdx].vehicle;
            if (veh.physics.speed > 4.2 && p.position.distanceToSquared(veh.mesh.position) < 6.25) {
              p.takeDamage(100, null);
              this.sounds.playCrash(0.7);
              p.position.addScaledVector(veh.physics.forward, 3.2);
              p.mesh.position.copy(p.position);
              break;
            }
          }
        }
      }
    }
  }
}
