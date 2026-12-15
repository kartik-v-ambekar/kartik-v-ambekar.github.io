import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * BirdFlock
 * Simulates a soaring flock of coastal seagulls & pelicans over Ocean Drive and the beach
 * using 3 GPU InstancedMeshes (bodies, left wings, right wings) for 3 total draw calls.
 */
export class BirdFlock {
  constructor(scene, count = 16) {
    this.scene = scene;
    this.count = count;
    this.group = new THREE.Group();
    this.birds = [];
    this._dummy = new THREE.Object3D();
    this._wingDummy = new THREE.Object3D();
    this._wingQuat = new THREE.Quaternion();
    this._wingLocalQuat = new THREE.Quaternion();
    this._wingLocalEuler = new THREE.Euler();
    this._wingPos = new THREE.Vector3();

    this.createFlock();
    this.scene.add(this.group);
  }

  createFlock() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf5f5f5,
      roughness: 0.6,
      metalness: 0.1
    });

    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xe6e6e6,
      roughness: 0.7,
      side: THREE.DoubleSide
    });

    const bodyGeo = new THREE.ConeGeometry(0.18, 0.95, 6);
    bodyGeo.rotateX(-Math.PI / 2);
    const beakGeo = new THREE.ConeGeometry(0.06, 0.28, 4);
    beakGeo.rotateX(Math.PI / 2);
    beakGeo.translate(0, -0.02, 0.58);
    const mergedBodyGeo = mergeGeometries([bodyGeo, beakGeo], false);
    bodyGeo.dispose();
    beakGeo.dispose();

    const leftWingGeo = new THREE.PlaneGeometry(0.76, 0.26);
    leftWingGeo.rotateX(Math.PI / 2);
    leftWingGeo.translate(-0.38, 0, 0);

    const rightWingGeo = new THREE.PlaneGeometry(0.76, 0.26);
    rightWingGeo.rotateX(Math.PI / 2);
    rightWingGeo.translate(0.38, 0, 0);

    this.bodyInstanced = new THREE.InstancedMesh(mergedBodyGeo, bodyMat, this.count);
    this.leftWingInstanced = new THREE.InstancedMesh(leftWingGeo, wingMat, this.count);
    this.rightWingInstanced = new THREE.InstancedMesh(rightWingGeo, wingMat, this.count);
    this.bodyInstanced.frustumCulled = false;
    this.leftWingInstanced.frustumCulled = false;
    this.rightWingInstanced.frustumCulled = false;

    this.group.add(this.bodyInstanced, this.leftWingInstanced, this.rightWingInstanced);

    for (let i = 0; i < this.count; i++) {
      const radius = 70 + Math.random() * 95;
      const angle = (i / this.count) * Math.PI * 2 + Math.random() * 0.5;
      const x = 155 + Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius * 1.5;
      const y = 30 + Math.random() * 25;

      this.birds.push({
        x, y, z,
        yaw: 0,
        leftFlap: 0.08,
        rightFlap: -0.08,
        angle,
        orbitRadius: radius,
        speed: 0.28 + Math.random() * 0.14,
        altitude: y,
        flapTimer: Math.random() * 10,
        flapFrequency: 8.5 + Math.random() * 3.0,
        isFlapping: Math.random() > 0.4,
        nextStateTime: 2 + Math.random() * 4
      });
    }
  }

  update(dt) {
    const dummy = this._dummy;
    const wingDummy = this._wingDummy;

    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      const prevX = b.x;
      const prevZ = b.z;

      b.angle += b.speed * 0.25 * dt;
      b.x = 155 + Math.cos(b.angle) * b.orbitRadius;
      b.z = Math.sin(b.angle) * b.orbitRadius * 1.5;
      b.y = b.altitude + Math.sin(b.angle * 2.0) * 3.5;

      const velX = b.x - prevX;
      const velZ = b.z - prevZ;
      if (Math.abs(velX) > 0.001 || Math.abs(velZ) > 0.001) {
        b.yaw = Math.atan2(velX, velZ);
      }

      b.flapTimer += dt;
      if (b.flapTimer > b.nextStateTime) {
        b.flapTimer = 0;
        b.isFlapping = !b.isFlapping;
        b.nextStateTime = b.isFlapping ? (1.8 + Math.random() * 2.5) : (3.5 + Math.random() * 5.0);
      }

      if (b.isFlapping) {
        const flap = Math.sin(b.flapTimer * b.flapFrequency);
        b.leftFlap = flap * 0.65;
        b.rightFlap = -flap * 0.65;
      } else {
        b.leftFlap = THREE.MathUtils.lerp(b.leftFlap, 0.08, dt * 5);
        b.rightFlap = THREE.MathUtils.lerp(b.rightFlap, -0.08, dt * 5);
      }

      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.yaw, -0.22);
      dummy.updateMatrix();
      this.bodyInstanced.setMatrixAt(i, dummy.matrix);

      // Left wing articulated relative to banked bird body
      this._wingPos.set(-0.12, 0.04, 0.08).applyQuaternion(dummy.quaternion).add(dummy.position);
      this._wingLocalEuler.set(0, 0, b.leftFlap);
      this._wingLocalQuat.setFromEuler(this._wingLocalEuler);
      this._wingQuat.copy(dummy.quaternion).multiply(this._wingLocalQuat);
      wingDummy.position.copy(this._wingPos);
      wingDummy.quaternion.copy(this._wingQuat);
      wingDummy.updateMatrix();
      this.leftWingInstanced.setMatrixAt(i, wingDummy.matrix);

      // Right wing articulated relative to banked bird body
      this._wingPos.set(0.12, 0.04, 0.08).applyQuaternion(dummy.quaternion).add(dummy.position);
      this._wingLocalEuler.set(0, 0, b.rightFlap);
      this._wingLocalQuat.setFromEuler(this._wingLocalEuler);
      this._wingQuat.copy(dummy.quaternion).multiply(this._wingLocalQuat);
      wingDummy.position.copy(this._wingPos);
      wingDummy.quaternion.copy(this._wingQuat);
      wingDummy.updateMatrix();
      this.rightWingInstanced.setMatrixAt(i, wingDummy.matrix);
    }

    this.bodyInstanced.instanceMatrix.needsUpdate = true;
    this.leftWingInstanced.instanceMatrix.needsUpdate = true;
    this.rightWingInstanced.instanceMatrix.needsUpdate = true;
  }
}
