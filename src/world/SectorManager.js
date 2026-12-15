import * as THREE from 'three';

/**
 * SectorManager: Distance-Based Level of Detail (LOD) & Lazy Sector Culling
 * Organizes city architecture and micro-details into spatial sectors.
 * Distant sectors hide fine decorative props while preserving skyline silhouettes,
 * ensuring high frame rates on any device without visual popping.
 */
export class SectorManager {
  constructor(scene) {
    this.scene = scene;
    this.sectors = {
      beach: { name: 'Beach & Boardwalk', center: new THREE.Vector2(165, 0), detailsGroup: new THREE.Group(), visible: true },
      art_deco: { name: 'Art Deco Strip', center: new THREE.Vector2(85, 0), detailsGroup: new THREE.Group(), visible: true },
      midtown: { name: 'Midtown & Plazas', center: new THREE.Vector2(10, 0), detailsGroup: new THREE.Group(), visible: true },
      downtown: { name: 'Downtown Metropolis', center: new THREE.Vector2(-80, 0), detailsGroup: new THREE.Group(), visible: true },
      westside: { name: 'Westside & Docks', center: new THREE.Vector2(-180, 0), detailsGroup: new THREE.Group(), visible: true }
    };

    Object.values(this.sectors).forEach(sec => {
      this.scene.add(sec.detailsGroup);
    });

    this.checkInterval = 12; // Run sector check every 12 frames
    this.frameCounter = 0;
    this.lodDistanceNear = 220; // Meters to show fine details
    this.lodDistanceFar = 270;  // Meters to hide fine details (hysteresis buffer)
  }

  addDetail(sectorId, object3D) {
    const sec = this.sectors[sectorId];
    if (sec && object3D) {
      sec.detailsGroup.add(object3D);
    } else if (object3D) {
      this.scene.add(object3D);
    }
  }

  update(playerPosition) {
    if (!playerPosition) return;
    this.frameCounter++;
    if (this.frameCounter % this.checkInterval !== 0) return;

    const px = playerPosition.x;
    const pz = playerPosition.z;

    Object.values(this.sectors).forEach(sec => {
      const dx = px - sec.center.x;
      const dz = pz - sec.center.y;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (sec.visible && dist > this.lodDistanceFar) {
        sec.visible = false;
        sec.detailsGroup.visible = false;
      } else if (!sec.visible && dist < this.lodDistanceNear) {
        sec.visible = true;
        sec.detailsGroup.visible = true;
      }
    });
  }

  setQualityDistances(nearDist, farDist) {
    this.lodDistanceNear = nearDist;
    this.lodDistanceFar = farDist;
  }

  dispose() {
    Object.values(this.sectors).forEach(sec => {
      this.scene.remove(sec.detailsGroup);
    });
  }
}
