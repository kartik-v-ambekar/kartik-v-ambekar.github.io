import * as THREE from 'three';
import { lerp, clamp } from '../utils/MathUtils.js';

export class Pedestrian {
  static _geos = null;
  static _mats = new Map();
  static _tmpTarget = new THREE.Vector3();

  static _getMat(color, roughness = 0.78, metalness = 0.0) {
    const key = `${color}_${roughness}_${metalness}`;
    let m = Pedestrian._mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      Pedestrian._mats.set(key, m);
    }
    return m;
  }

  static _getGeos() {
    if (Pedestrian._geos) return Pedestrian._geos;
    Pedestrian._geos = {
      torso: new THREE.BoxGeometry(0.38, 0.48, 0.22),
      neck: new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8),
      head: new THREE.SphereGeometry(0.14, 8, 8),
      strawBrim: new THREE.CylinderGeometry(0.32, 0.34, 0.02, 10),
      strawCrown: new THREE.CylinderGeometry(0.14, 0.16, 0.12, 10),
      cap: new THREE.CylinderGeometry(0.15, 0.16, 0.08, 8),
      visor: new THREE.BoxGeometry(0.18, 0.02, 0.14),
      hair: new THREE.SphereGeometry(0.145, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      glasses: new THREE.BoxGeometry(0.2, 0.04, 0.06),
      arm: new THREE.BoxGeometry(0.1, 0.44, 0.1),
      hand: new THREE.SphereGeometry(0.05, 6, 6),
      phone: new THREE.BoxGeometry(0.04, 0.08, 0.01),
      cup: new THREE.CylinderGeometry(0.035, 0.026, 0.09, 6),
      leg: new THREE.BoxGeometry(0.14, 0.75, 0.14),
      shoe: new THREE.BoxGeometry(0.14, 0.08, 0.22),
      cash: new THREE.BoxGeometry(0.3, 0.1, 0.18)
    };
    return Pedestrian._geos;
  }

  constructor(scene, soundSystem, x, z) {
    this.scene = scene;
    this.sounds = soundSystem;
    this.id = 'ped_' + Math.random().toString(36).substring(2, 7);

    this.position = new THREE.Vector3(x, 0, z);
    this.sidewalkX = x;
    this.sidewalkMinX = x - 2.2;
    this.sidewalkMaxX = x + 2.2;
    this.velocity = new THREE.Vector3();
    this.target = new THREE.Vector3(x, 0, z + (Math.random() > 0.5 ? 1 : -1) * (20 + Math.random() * 35));

    // Choose random archetype
    const archetypes = ['beachgoer', 'casual', 'business', 'jogger'];
    this.archetype = archetypes[Math.floor(Math.random() * archetypes.length)];

    this.speed = this.archetype === 'jogger' ? (2.6 + Math.random() * 0.6) : (1.3 + Math.random() * 0.6);
    this.radius = 0.8;
    this.height = 1.8;
    this.isPedestrian = true;
    this.health = 35;
    this.isDead = false;
    this.state = 'walk'; // walk, panic, alert, knocked
    this.walkAnimPhase = Math.random() * Math.PI * 2;
    this.hasPhone = Math.random() > 0.65;
    this.hasDrink = !this.hasPhone && Math.random() > 0.65;

    this.mesh = new THREE.Group();
    this.buildModel();
    this.scene.add(this.mesh);
  }

  buildModel() {
    const geos = Pedestrian._getGeos();
    const skinColors = [0xdeb887, 0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x5a3d28];
    const skinMat = Pedestrian._getMat(skinColors[Math.floor(Math.random() * skinColors.length)], 0.72);

    let topColor = 0xffffff;
    let bottomColor = 0x37474f;
    let shoeColor = 0x111111;

    if (this.archetype === 'beachgoer') {
      topColor = [0xff7043, 0x00bcd4, 0xffca28, 0xec407a, 0x26a69a, 0xffab91][Math.floor(Math.random() * 6)];
      bottomColor = [0x0288d1, 0xff5722, 0x4caf50, 0x7e57c2, 0x29b6f6][Math.floor(Math.random() * 5)];
      shoeColor = 0x8d6e63;
    } else if (this.archetype === 'jogger') {
      topColor = [0x76ff03, 0xff1744, 0x00e5ff, 0xffea00, 0xff9100][Math.floor(Math.random() * 5)];
      bottomColor = 0x212121;
      shoeColor = 0xffffff;
    } else if (this.archetype === 'business') {
      topColor = [0x263238, 0x1a237e, 0x37474f, 0x424242, 0x1b2631][Math.floor(Math.random() * 5)];
      bottomColor = [0x212121, 0x37474f, 0x455a64][Math.floor(Math.random() * 3)];
      shoeColor = 0x1a1a1a;
    } else {
      topColor = [0x2196f3, 0x4caf50, 0xf44336, 0x9c27b0, 0xffffff, 0x333333, 0xff9800][Math.floor(Math.random() * 7)];
      bottomColor = [0x1a237e, 0x37474f, 0x4e342e, 0x424242, 0x263238][Math.floor(Math.random() * 5)];
      shoeColor = 0x212121;
    }

    const shirtMat = Pedestrian._getMat(topColor, 0.8);
    const pantsMat = Pedestrian._getMat(bottomColor, 0.85);
    const shoeMat = Pedestrian._getMat(shoeColor, 0.65);
    const hairMat = Pedestrian._getMat([0x1a1a1a, 0x3e2723, 0x5d4037, 0xd7ccc8, 0xc69a58][Math.floor(Math.random() * 5)], 0.9);

    const torso = new THREE.Mesh(geos.torso, shirtMat);
    torso.position.y = 1.16;
    torso.castShadow = true;
    this.mesh.add(torso);
    this.torso = torso;

    const neck = new THREE.Mesh(geos.neck, skinMat);
    neck.position.y = 0.28;
    torso.add(neck);

    const head = new THREE.Mesh(geos.head, skinMat);
    head.position.y = 0.38;
    torso.add(head);
    this.head = head;

    if (this.archetype === 'beachgoer' && Math.random() > 0.45) {
      const strawMat = Pedestrian._getMat(0xd7ccc8, 0.9);
      const brim = new THREE.Mesh(geos.strawBrim, strawMat);
      brim.position.y = 0.44;
      const crown = new THREE.Mesh(geos.strawCrown, strawMat);
      crown.position.y = 0.50;
      torso.add(brim, crown);
    } else if (Math.random() > 0.45) {
      const cap = new THREE.Mesh(geos.cap, shirtMat);
      cap.position.y = 0.48;
      const visor = new THREE.Mesh(geos.visor, shirtMat);
      visor.position.set(0, 0.45, 0.15);
      torso.add(cap, visor);
    } else {
      const hair = new THREE.Mesh(geos.hair, hairMat);
      hair.position.y = 0.42;
      torso.add(hair);
    }

    if (this.archetype === 'beachgoer' || Math.random() > 0.45) {
      const glassesMat = Pedestrian._getMat(0x111111, 0.1, 0.9);
      const glasses = new THREE.Mesh(geos.glasses, glassesMat);
      glasses.position.set(0, 0.38, 0.13);
      torso.add(glasses);
    }

    this.leftArm = new THREE.Mesh(geos.arm, shirtMat);
    this.leftArm.position.set(-0.25, 1.1, 0);
    this.rightArm = new THREE.Mesh(geos.arm, shirtMat);
    this.rightArm.position.set(0.25, 1.1, 0);
    this.mesh.add(this.leftArm, this.rightArm);

    const lHand = new THREE.Mesh(geos.hand, skinMat);
    lHand.position.y = -0.24;
    this.leftArm.add(lHand);

    const rHand = new THREE.Mesh(geos.hand, skinMat);
    rHand.position.y = -0.24;
    this.rightArm.add(rHand);

    if (this.hasPhone) {
      const phoneMat = Pedestrian._getMat(0x111111, 0.2, 0.8);
      const phone = new THREE.Mesh(geos.phone, phoneMat);
      phone.position.set(0, -0.04, 0.04);
      rHand.add(phone);
    } else if (this.hasDrink) {
      const cupMat = Pedestrian._getMat(0xffffff, 0.6);
      const cup = new THREE.Mesh(geos.cup, cupMat);
      cup.position.set(0, -0.04, 0.04);
      rHand.add(cup);
    }

    this.leftLeg = new THREE.Mesh(geos.leg, pantsMat);
    this.leftLeg.position.set(-0.11, 0.45, 0);
    this.rightLeg = new THREE.Mesh(geos.leg, pantsMat);
    this.rightLeg.position.set(0.11, 0.45, 0);

    const lShoe = new THREE.Mesh(geos.shoe, shoeMat);
    lShoe.position.set(0, -0.38, 0.03);
    this.leftLeg.add(lShoe);
    const rShoe = new THREE.Mesh(geos.shoe, shoeMat);
    rShoe.position.set(0, -0.38, 0.03);
    this.rightLeg.add(rShoe);

    this.mesh.add(this.leftLeg, this.rightLeg);
  }

  update(dt, playerPosition, gunshotAlert = false, neighbors = [], nearbyVehicles = []) {
    if (this.isDead) return;

    const distToPlayer = this.position.distanceTo(playerPosition);
    if (distToPlayer > 85) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;
    if (this.torso) {
      this.torso.castShadow = distToPlayer < 28;
    }

    // 1. Reaction to Gunshots or Aggression
    if (gunshotAlert && distToPlayer < 45) {
      this.state = 'panic';
      const fleeZ = this.position.z >= playerPosition.z ? 60 : -60;
      this.target.set(this.sidewalkX + (Math.random() - 0.5) * 1.5, 0, this.position.z + fleeZ);
    }

    if (this.state === 'knocked') {
      this.mesh.position.y = 0.15;
      return;
    }

    // 2. Reaction to Approaching Vehicles (Dodge away from road toward sidewalk center)
    for (let i = 0; i < nearbyVehicles.length; i++) {
      const v = nearbyVehicles[i];
      if (v.physics && v.physics.speed > 2.5) {
        const dist = this.position.distanceTo(v.physics.position);
        if (dist < 6.5) {
          const dodgeDirX = this.position.x < v.physics.position.x ? -1 : 1;
          this.position.x += dodgeDirX * 3.5 * dt;
          this.state = 'panic';
          break;
        }
      }
    }

    // 3. Pedestrian-to-Pedestrian Local Collision Avoidance
    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other === this || other.isDead || !other.mesh.visible) continue;
      const dx = this.position.x - other.position.x;
      const dz = this.position.z - other.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 1.4 * 1.4 && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const push = (1.4 - dist) * 0.5;
        this.position.x += (dx / dist) * push;
        this.position.z += (dz / dist) * push;
      }
    }

    // 4. Stay strictly within safe sidewalk corridor bounds
    this.position.x = clamp(this.position.x, this.sidewalkMinX, this.sidewalkMaxX);

    // 5. Navigate towards current wander waypoint
    const toTarget = Pedestrian._tmpTarget.subVectors(this.target, this.position);
    toTarget.y = 0;
    const dist = toTarget.length();

    if (dist < 2.2) {
      // Pick new wander target along sidewalk
      const dirZ = Math.random() > 0.5 ? 1 : -1;
      this.target.set(
        this.sidewalkX + (Math.random() - 0.5) * 2.0,
        0,
        this.position.z + dirZ * (25 + Math.random() * 45)
      );
      this.state = 'walk';
    } else {
      toTarget.normalize();
      const currentSpeed = this.state === 'panic' ? this.speed * 2.6 : this.speed;
      this.velocity.copy(toTarget).multiplyScalar(currentSpeed);
      this.position.addScaledVector(this.velocity, dt);

      // Smooth facing rotation
      const angle = Math.atan2(toTarget.x, toTarget.z);
      this.mesh.rotation.y = lerp(this.mesh.rotation.y, angle, dt * 8);

      // 6. Kinematic Stride & Vertical Torso Bobbing Animation
      const animRate = this.state === 'panic' ? 18 : (this.archetype === 'jogger' ? 14 : 7.5);
      this.walkAnimPhase += dt * animRate;
      const swing = Math.sin(this.walkAnimPhase);

      // Leg stride
      this.leftLeg.rotation.x = swing * 0.62;
      this.rightLeg.rotation.x = -swing * 0.62;

      // Natural opposed arm swing
      if (this.leftArm && this.rightArm) {
        this.leftArm.rotation.x = -swing * 0.55;
        if (this.hasPhone || this.hasDrink) {
          // Bent arm holding object
          this.rightArm.rotation.x = -0.55 + Math.sin(this.walkAnimPhase * 0.5) * 0.08;
        } else {
          this.rightArm.rotation.x = swing * 0.55;
        }
      }

      // Natural vertical torso bobbing (2x frequency of walk cycle)
      if (this.torso) {
        this.torso.position.y = 1.16 + Math.abs(swing) * 0.032;
      }
    }

    this.mesh.position.x = this.position.x;
    this.mesh.position.z = this.position.z;
  }

  takeDamage(amount, killer = null) {
    if (this.isDead) return;
    this.health -= amount;
    this.state = 'panic';

    if (this.health <= 0) {
      this.die();
      if (killer && killer.wantedStars !== undefined) {
        killer.wantedStars = Math.max(2, killer.wantedStars + 1);
      }
    }
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.state = 'knocked';
    this.mesh.rotation.x = Math.PI / 2;
    this.mesh.rotation.z = (Math.random() - 0.5) * 0.6;
    this.mesh.position.y = 0.12;
    this.dropCash();
  }

  dropCash() {
    const cashGeo = new THREE.BoxGeometry(0.3, 0.1, 0.18);
    const cashMat = new THREE.MeshStandardMaterial({
      color: 0x2e7d32,
      emissive: 0x1b5e20,
      emissiveIntensity: 0.4,
      metalness: 0.2,
      roughness: 0.5
    });
    const cashMesh = new THREE.Mesh(cashGeo, cashMat);
    cashMesh.position.set(this.position.x, 0.1, this.position.z);
    this.scene.add(cashMesh);
    this.cashDrop = {
      mesh: cashMesh,
      amount: 80 + Math.floor(Math.random() * 220),
      collected: false
    };
  }
}
