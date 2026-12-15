import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { clamp } from '../utils/MathUtils.js';

export class PoliceManager {
  constructor(scene, soundSystem, physicsWorld, hud = null) {
    this.scene = scene;
    this.sounds = soundSystem;
    this.physics = physicsWorld;
    this.hud = hud;

    this.policeUnits = [];
    this.spawnCooldown = 0;
    this.evadeTimer = 0;

    // Reusable scratch math objects (zero GC churn inside pursuit loops)
    this._toPlayer = new THREE.Vector3();
    this._localToPlayer = new THREE.Vector3();
    this._invQuat = new THREE.Quaternion();
    this._shootOrig = new THREE.Vector3();
    this._shootTgt = new THREE.Vector3();

    // Pre-allocated 6-slot tracer ring (zero per-shot BufferGeometry / setTimeout churn)
    if (!PoliceManager.tracerMat) {
      PoliceManager.tracerMat = new THREE.LineBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.9 });
    }
    this.tracerPool = [];
    for (let i = 0; i < 6; i++) {
      const positions = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(geo, PoliceManager.tracerMat);
      line.frustumCulled = false;
      line.visible = false;
      this.scene.add(line);
      this.tracerPool.push({ line, positions, geo, timer: 0 });
    }
    this._tracerIdx = 0;
  }

  setHUD(hud) {
    this.hud = hud;
  }

  _clearAllUnits() {
    for (let i = 0; i < this.policeUnits.length; i++) {
      this.policeUnits[i].vehicle.destroy();
    }
    this.policeUnits.length = 0;
    Vehicle.updateSharedSirenLights(this.policeUnits, null);
  }

  update(dt, player) {
    // Tick tracer visibility pool even after chase ends
    for (let i = 0; i < this.tracerPool.length; i++) {
      const tr = this.tracerPool[i];
      if (tr.timer > 0) {
        tr.timer -= dt;
        if (tr.timer <= 0) tr.line.visible = false;
      }
    }

    const wanted = player.wantedStars;

    // Despawn police and cleanly free all instances if wanted level is 0
    if (wanted === 0) {
      if (this.policeUnits.length > 0) {
        this._clearAllUnits();
      }
      this.evadeTimer = 0;
      return;
    }

    // Distance attenuation and evasion check
    let nearestDist = Infinity;
    for (let i = 0; i < this.policeUnits.length; i++) {
      const u = this.policeUnits[i];
      if (u.vehicle.isDestroyed) continue;
      const dist = u.vehicle.physics.position.distanceTo(player.position);
      if (dist < nearestDist) nearestDist = dist;
      this.sounds.updateSirenDistance(u.vehicle.id, dist);
    }

    // If player has broken away (> 55m), start evasion countdown
    if (nearestDist > 55 && this.policeUnits.length > 0) {
      this.evadeTimer += dt;
      if (this.evadeTimer > 8.0) {
        player.wantedStars = 0;
        this.evadeTimer = 0;
        if (this.hud) {
          this.hud.showBanner('COPS EVADED', 'Wanted Level Cleared! You lost the heat.', 4000);
        }
        this._clearAllUnits();
        return;
      }
    } else {
      this.evadeTimer = 0;
    }

    // Spawn police cruisers based on star count (1 at 1 star, up to max 3)
    const targetUnitCount = Math.min(3, Math.max(1, wanted));
    this.spawnCooldown -= dt;

    if (this.policeUnits.length < targetUnitCount && this.spawnCooldown <= 0) {
      this.spawnPoliceCruiser(player);
      this.spawnCooldown = 6.0;
    }

    // Update each active police cruiser AI & shooting
    for (let i = this.policeUnits.length - 1; i >= 0; i--) {
      const unit = this.policeUnits[i];
      const v = unit.vehicle;

      if (v.isDestroyed) {
        v.stopSiren();
        v.updateSmokeParticles(dt);
        unit.wreckTimer = (unit.wreckTimer ?? 4.5) - dt;
        if (unit.wreckTimer <= 0) {
          v.destroy();
          this.policeUnits.splice(i, 1);
        }
        continue;
      }

      const distToPlayer = v.physics.position.distanceTo(player.position);

      // Despawn if lost very far away (> 200m)
      if (distToPlayer > 200) {
        v.destroy();
        this.policeUnits.splice(i, 1);
        continue;
      }

      this._toPlayer.copy(player.position).sub(v.physics.position);
      this._toPlayer.y = 0;

      this._invQuat.copy(v.physics.quaternion).invert();
      this._localToPlayer.copy(this._toPlayer).applyQuaternion(this._invQuat);

      const steerAngle = Math.atan2(this._localToPlayer.x, Math.max(0.1, this._localToPlayer.z));
      v.physics.steeringInput = clamp(steerAngle * 2.0, -1.0, 1.0);

      if (v.physics.speed < 32) {
        v.physics.throttleInput = distToPlayer > 6.0 ? 0.85 : 0.4;
        v.physics.brakeInput = 0;
      } else {
        v.physics.throttleInput = 0.1;
        v.physics.brakeInput = 0;
      }

      unit.ramCooldown = (unit.ramCooldown || 0) - dt;
      if (distToPlayer < 4.0 && unit.ramCooldown <= 0 && v.physics.speed > 4.0) {
        unit.ramCooldown = 1.5;
        this.sounds.playCrash(0.85);

        if (player.inVehicle && player.currentVehicle) {
          player.currentVehicle.takeDamage(8);
        } else {
          player.takeDamage(20);
          player.velocity.addScaledVector(v.physics.forward, 9);
          player.position.addScaledVector(v.physics.right, (Math.random() - 0.5) * 3);
        }
      }

      unit.shootCooldown = (unit.shootCooldown || (1.2 + Math.random() * 0.5)) - dt;
      if (wanted >= 2 && distToPlayer < 35 && this._localToPlayer.z > 0 && unit.shootCooldown <= 0) {
        unit.shootCooldown = 1.4 + Math.random() * 0.6;
        this.policeFireAtPlayer(v, player);
      }

      v.setDetailDistance(distToPlayer, false);
      v.update(dt, (x, z, y) => this.physics.getHeightAt(x, z, y));
    }

    // Drive shared emergency strobe PointLights on the closest active cruiser
    Vehicle.updateSharedSirenLights(this.policeUnits, player.position);
  }

  policeFireAtPlayer(cruiser, player) {
    this.sounds.playGunshot('pistol');

    this._shootOrig.copy(cruiser.physics.position);
    this._shootOrig.y += 1.3;

    this._shootTgt.copy(player.position);
    this._shootTgt.y += player.inVehicle ? 0.8 : 1.2;
    this._shootTgt.x += (Math.random() - 0.5) * 0.8;
    this._shootTgt.y += (Math.random() - 0.5) * 0.5;
    this._shootTgt.z += (Math.random() - 0.5) * 0.8;

    const slot = this.tracerPool[this._tracerIdx];
    this._tracerIdx = (this._tracerIdx + 1) % this.tracerPool.length;
    slot.positions[0] = this._shootOrig.x;
    slot.positions[1] = this._shootOrig.y;
    slot.positions[2] = this._shootOrig.z;
    slot.positions[3] = this._shootTgt.x;
    slot.positions[4] = this._shootTgt.y;
    slot.positions[5] = this._shootTgt.z;
    slot.geo.attributes.position.needsUpdate = true;
    slot.line.visible = true;
    slot.timer = 0.065;

    player.takeDamage(5 + Math.floor(Math.random() * 4));
    if (player.currentVehicle) {
      player.currentVehicle.takeDamage(4);
    }
  }

  spawnPoliceCruiser(player) {
    const cruiser = new Vehicle(this.scene, this.sounds, 'police');

    // Find closest road X coordinate to spawn realistically on the street
    const roadXCoordinates = [120, 40, -40, -120];
    let closestRoadX = 120;
    let minDiff = Infinity;
    roadXCoordinates.forEach(rx => {
      const diff = Math.abs(player.position.x - rx);
      if (diff < minDiff) {
        minDiff = diff;
        closestRoadX = rx;
      }
    });

    // Spawn 45 to 65 meters ahead or behind player along the road
    const spawnZOffset = (Math.random() > 0.5 ? 1 : -1) * (45 + Math.random() * 20);
    const spawnX = closestRoadX;
    const spawnZ = player.position.z + spawnZOffset;
    const facingRot = spawnZOffset > 0 ? Math.PI : 0; // Face towards player

    cruiser.physics.reset(spawnX, 0.0, spawnZ, facingRot);
    cruiser.toggleSiren(); // Activate siren & flashing emergency lights

    this.policeUnits.push({
      vehicle: cruiser,
      shootCooldown: 1.0 + Math.random() * 0.5
    });
  }
}
