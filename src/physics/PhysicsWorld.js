import * as THREE from 'three';

export class PhysicsWorld {
  constructor() {
    this.boxColliders = [];
    this.platforms = [];
    this.staticMeshes = [];
    this.dynamicBodies = [];

    // Pre-allocated scratch helpers (zero per-frame allocations)
    this._sphere = new THREE.Sphere();
    this._closestPt = new THREE.Vector3();
    this._normal = new THREE.Vector3();
    this._boxCenter = new THREE.Vector3();
    this._pt = new THREE.Vector3();
    this._bestPushDir = new THREE.Vector3();
    this._bestImpactPt = new THREE.Vector3();
    this._ray = new THREE.Ray();
    this._rayDir = new THREE.Vector3();
    this._rayTarget = new THREE.Vector3();
    this._rayBestPt = new THREE.Vector3();
    this._rayNormal = new THREE.Vector3();
    this._testOffsets = Array.from({ length: 11 }, () => new THREE.Vector3());
    this._nearbyBoxes = [];
  }

  addBoxCollider(box) {
    // box is THREE.Box3
    this.boxColliders.push(box);
  }

  /**
   * Register a walkable / driveable elevated platform or sloped ramp surface.
   * Supports 'box' and 'cylinder' shapes, plus optional directional ramps.
   */
  addPlatform(platform) {
    this.platforms.push(platform);
  }

  createBuildingCollider(x, z, width, length, height = 40, baseY = 0) {
    const min = new THREE.Vector3(x - width / 2, baseY, z - length / 2);
    const max = new THREE.Vector3(x + width / 2, baseY + height, z + length / 2);
    const box = new THREE.Box3(min, max);
    this.boxColliders.push(box);
    return box;
  }

  // Returns ground height at (x, z), accounting for currentY on multi-level structures
  getHeightAt(x, z, currentY = 0) {
    let groundY = 0;

    // Beach is solid dry sand at y: 0.0 all the way to shoreline (x: 450)
    if (x > 450) {
      // Shoreline gentle water entry
      const slope = (x - 450) * 0.08;
      groundY = Math.max(-2.0, -slope);
    }

    // Check registered platforms, terraces, podiums, decks, and elevated highway ramps
    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      let surfaceY = -Infinity;

      if (p.type === 'cylinder') {
        const dx = x - p.x;
        const dz = z - p.z;
        const dist = Math.hypot(dx, dz);
        const outerR = p.outerRadius ?? p.radius;
        const innerR = p.innerRadius ?? p.radius;

        if (dist <= innerR) {
          surfaceY = p.topY;
        } else if (dist < outerR) {
          const t = 1 - (dist - innerR) / (outerR - innerR);
          surfaceY = p.topY * t;
        }
      } else if (p.type === 'box') {
        const dx = Math.abs(x - p.x);
        const dz = Math.abs(z - p.z);
        const halfW = p.width / 2;
        const halfL = p.length / 2;
        const rampMargin = p.rampMargin || 0;

        if (dx <= halfW && dz <= halfL) {
          surfaceY = p.topY;
        } else if (rampMargin > 0 && dx <= halfW + rampMargin && dz <= halfL + rampMargin) {
          const overX = Math.max(0, dx - halfW);
          const overZ = Math.max(0, dz - halfL);
          const distEdge = Math.hypot(overX, overZ);
          if (distEdge < rampMargin) {
            surfaceY = p.topY * (1 - distEdge / rampMargin);
          }
        }
      } else if (p.type === 'ramp') {
        // Axis-aligned linear ramp along Z or X
        const dx = Math.abs(x - p.x);
        const dz = Math.abs(z - p.z);
        if (dx <= p.width / 2 && dz <= p.length / 2) {
          let t = 0;
          if (p.axis === 'z') {
            const zStart = p.z - p.length / 2;
            t = (z - zStart) / p.length;
          } else {
            const xStart = p.x - p.width / 2;
            t = (x - xStart) / p.width;
          }
          t = Math.max(0, Math.min(1, t));
          surfaceY = p.startY + (p.endY - p.startY) * t;
        }
      }

      if (surfaceY > groundY) {
        // Multi-level height check prevents snapping entities underneath a high overpass up onto the deck
        const minAcceptY = p.minCurrentY !== undefined
          ? p.minCurrentY
          : (p.requireApproach ? surfaceY - 1.5 : -Infinity);
        if (currentY >= minAcceptY) {
          groundY = surfaceY;
        }
      }
    }

    return groundY;
  }

  checkSphereCollision(center, radius) {
    const sphere = this._sphere;
    sphere.center.copy(center);
    sphere.radius = radius;

    for (let i = 0; i < this.boxColliders.length; i++) {
      const box = this.boxColliders[i];
      if (box.intersectsSphere(sphere)) {
        const closestPoint = this._closestPt;
        box.clampPoint(center, closestPoint);
        const normal = this._normal.copy(center).sub(closestPoint);
        normal.y = 0; // Strictly horizontal obstacle collision (eliminates bouncing vertically)

        const dist = normal.length();
        if (dist < 0.0001) {
          const boxCenter = this._boxCenter;
          box.getCenter(boxCenter);
          normal.set(center.x - boxCenter.x, 0, center.z - boxCenter.z);
          if (normal.lengthSq() < 0.0001) normal.set(0, 0, 1);
          normal.normalize();
          return { collided: true, normal, penetration: radius, point: closestPoint };
        }
        const penetration = radius - dist;
        normal.normalize();
        return { collided: true, normal, penetration, point: closestPoint };
      }
    }
    return { collided: false };
  }

  checkVehicleCollision(vehicle, onCollisionCallback = null) {
    // Broadphase AABB reject against boxColliders first (skips 99% of buildings immediately)
    const halfW = (vehicle.width || 2.02) * 0.49;
    const halfL = (vehicle.length || 4.82) * 0.49;
    const pos = vehicle.position;
    const maxR = Math.hypot(halfW, halfL) + 0.5;
    const minVX = pos.x - maxR;
    const maxVX = pos.x + maxR;
    const minVZ = pos.z - maxR;
    const maxVZ = pos.z + maxR;

    const nearby = this._nearbyBoxes;
    nearby.length = 0;
    for (let b = 0; b < this.boxColliders.length; b++) {
      const box = this.boxColliders[b];
      if (maxVX < box.min.x || minVX > box.max.x || maxVZ < box.min.z || minVZ > box.max.z) continue;
      nearby.push(box);
    }
    if (nearby.length === 0) return false;

    const lowY = 0.42;
    const highY = Math.min(1.05, (vehicle.height || 1.4) * 0.72);
    const quat = vehicle.quaternion;
    const offsets = this._testOffsets;
    offsets[0].set(0, lowY, halfL);
    offsets[1].set(0, lowY, -halfL);
    offsets[2].set(halfW, lowY, halfL);
    offsets[3].set(-halfW, lowY, halfL);
    offsets[4].set(halfW, lowY, -halfL);
    offsets[5].set(-halfW, lowY, -halfL);
    offsets[6].set(halfW, lowY, 0);
    offsets[7].set(-halfW, lowY, 0);
    offsets[8].set(0, highY, halfL * 0.88);
    offsets[9].set(0, highY, -halfL * 0.88);
    offsets[10].set(0, lowY, 0);

    let maxPenetration = 0;
    let hasHit = false;
    const bestPushDir = this._bestPushDir;
    const bestImpactPt = this._bestImpactPt;
    const pt = this._pt;

    for (let c = 0; c < 11; c++) {
      pt.copy(offsets[c]).applyQuaternion(quat).add(pos);
      for (let b = 0; b < nearby.length; b++) {
        const box = nearby[b];
        if (!box.containsPoint(pt)) continue;

        const dMinX = pt.x - box.min.x;
        const dMaxX = box.max.x - pt.x;
        const dMinZ = pt.z - box.min.z;
        const dMaxZ = box.max.z - pt.z;

        let pen = dMinX;
        let nx = -1, nz = 0;
        if (dMaxX < pen) { pen = dMaxX; nx = 1; nz = 0; }
        if (dMinZ < pen) { pen = dMinZ; nx = 0; nz = -1; }
        if (dMaxZ < pen) { pen = dMaxZ; nx = 0; nz = 1; }

        if (pen > maxPenetration) {
          maxPenetration = pen;
          bestPushDir.set(nx, 0, nz);
          bestImpactPt.copy(pt);
          hasHit = true;
        }
      }
    }

    if (hasHit) {
      const normalVel = vehicle.linearVelocity.dot(bestPushDir);
      const impactSpeed = Math.abs(normalVel);

      if (impactSpeed > 2.5 && onCollisionCallback) {
        onCollisionCallback(impactSpeed, bestImpactPt);
      }

      const resolveDist = Math.max(0.04, Math.min(0.55, maxPenetration + 0.015));
      vehicle.position.addScaledVector(bestPushDir, resolveDist);

      if (normalVel < 0) {
        vehicle.linearVelocity.addScaledVector(bestPushDir, -normalVel * 1.04);
      }
      vehicle.linearVelocity.multiplyScalar(0.88);
      return true;
    }
    return false;
  }

  raycast(origin, direction, maxDistance = 200) {
    this._rayDir.copy(direction).normalize();
    this._ray.set(origin, this._rayDir);
    let bestBox = null;
    let minD = maxDistance;
    const target = this._rayTarget;
    const bestPt = this._rayBestPt;

    for (let i = 0; i < this.boxColliders.length; i++) {
      const box = this.boxColliders[i];
      const hit = this._ray.intersectBox(box, target);
      if (hit) {
        const d = origin.distanceTo(hit);
        if (d < minD) {
          minD = d;
          bestBox = box;
          bestPt.copy(hit);
        }
      }
    }

    if (!bestBox) return null;
    bestBox.getCenter(this._boxCenter);
    this._rayNormal.copy(bestPt).sub(this._boxCenter).normalize();
    return {
      point: bestPt,
      distance: minD,
      normal: this._rayNormal,
      box: bestBox
    };
  }
}
