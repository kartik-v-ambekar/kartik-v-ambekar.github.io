import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TextureGenerator } from './TextureGenerator.js';

/**
 * Road & Traffic Navigation Network
 * Manages asphalt roadbeds, intersection aprons, and AI navigation waypoints.
 * Batches all road segments and intersection aprons into 2 static draw calls sharing 1 texture set.
 */
export class RoadNetwork {
  constructor(scene) {
    this.scene = scene;
    this.roads = [];
    this.intersections = [];
    this.waypoints = [];
    this.pedestrianPaths = [];

    // Shared high-detail weathered asphalt PBR maps (no per-segment texture cloning!)
    const maps = TextureGenerator.createAsphaltMaps();
    this.roadTexture = maps.albedoMap;
    this.roadNormal = maps.normalMap;
    this.roadRoughness = maps.roughnessMap;

    this._roadGeos = [];
    this._interGeos = [];
  }

  _scalePlaneUVs(geo, repX, repY) {
    const uv = geo.attributes.uv;
    if (!uv) return;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repY);
    }
  }

  createRoadSegment(startX, startZ, endX, endZ, width = 16) {
    const length = Math.hypot(endX - startX, endZ - startZ);
    const angle = Math.atan2(endX - startX, endZ - startZ);

    const geo = new THREE.PlaneGeometry(width, length);
    geo.rotateX(-Math.PI / 2);
    this._scalePlaneUVs(geo, Math.max(1, width / 16), Math.max(1, length / 18));
    geo.rotateY(angle);
    const midX = (startX + endX) / 2;
    const midZ = (startZ + endZ) / 2;
    geo.translate(midX, 0.014, midZ);
    this._roadGeos.push(geo);

    const road = {
      startX, startZ, endX, endZ, width, length, angle,
      leftLaneStart: new THREE.Vector3(startX - 4 * Math.cos(angle), 0, startZ + 4 * Math.sin(angle)),
      rightLaneStart: new THREE.Vector3(startX + 4 * Math.cos(angle), 0, startZ - 4 * Math.sin(angle))
    };
    this.roads.push(road);

    // Add traffic waypoints for AI navigation
    const steps = Math.floor(length / 25);
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps);
      const currX = THREE.MathUtils.lerp(startX, endX, t);
      const currZ = THREE.MathUtils.lerp(startZ, endZ, t);

      const l1X = currX + Math.cos(angle) * 4;
      const l1Z = currZ - Math.sin(angle) * 4;
      this.waypoints.push({ x: l1X, z: l1Z, angle: angle, lane: 1 });

      const l2X = currX - Math.cos(angle) * 4;
      const l2Z = currZ + Math.sin(angle) * 4;
      this.waypoints.push({ x: l2X, z: l2Z, angle: angle + Math.PI, lane: 2 });
    }
  }

  createIntersection(x, z, size = 20) {
    const geo = new THREE.PlaneGeometry(size, size);
    geo.rotateX(-Math.PI / 2);
    this._scalePlaneUVs(geo, 1.2, 1.2);
    geo.translate(x, 0.018, z);
    this._interGeos.push(geo);

    this.intersections.push({ x, z, size });
  }

  finalize() {
    if (this._roadGeos.length > 0) {
      const mat = new THREE.MeshStandardMaterial({
        map: this.roadTexture,
        normalMap: this.roadNormal,
        roughnessMap: this.roadRoughness,
        roughness: 0.44,
        metalness: 0.16,
        envMapIntensity: 1.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      const mesh = new THREE.Mesh(mergeGeometries(this._roadGeos, false), mat);
      this._roadGeos.forEach(g => g.dispose());
      this._roadGeos.length = 0;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    if (this._interGeos.length > 0) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xe8ecf2,
        map: this.roadTexture,
        normalMap: this.roadNormal,
        roughnessMap: this.roadRoughness,
        roughness: 0.42,
        metalness: 0.18,
        envMapIntensity: 1.4,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      const mesh = new THREE.Mesh(mergeGeometries(this._interGeos, false), mat);
      this._interGeos.forEach(g => g.dispose());
      this._interGeos.length = 0;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
  }

  getClosestWaypoint(x, z, targetAngle = null) {
    let bestWp = null;
    let minDist = Infinity;

    for (let i = 0; i < this.waypoints.length; i++) {
      const wp = this.waypoints[i];
      const dist = Math.hypot(wp.x - x, wp.z - z);
      if (dist < minDist) {
        if (targetAngle !== null) {
          const angleDiff = Math.abs(THREE.MathUtils.clamp((wp.angle - targetAngle + Math.PI) % (Math.PI * 2) - Math.PI, -Math.PI, Math.PI));
          if (angleDiff > Math.PI * 0.6) continue;
        }
        minDist = dist;
        bestWp = wp;
      }
    }
    return bestWp;
  }
}
