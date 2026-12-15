import * as THREE from 'three';

/**
 * TrafficSignalSystem
 * Coordinates citywide intersection signals with realistic 6-phase cycle:
 * North-South Green -> Yellow -> All-Red -> East-West Green -> Yellow -> All-Red.
 * Drives animated emissive bulbs on traffic light poles and provides AI queries
 * so vehicles stop cleanly at red lights.
 */
export class TrafficSignalSystem {
  constructor(scene) {
    this.scene = scene;
    this.trafficLights = [];

    // Timing config (in seconds)
    this.greenDuration = 14.0;
    this.yellowDuration = 3.2;
    this.clearanceDuration = 1.6;
    this.totalCycle = (this.greenDuration + this.yellowDuration + this.clearanceDuration) * 2;

    this.timer = 0;
    this.currentPhase = 'NS_GREEN'; // NS_GREEN, NS_YELLOW, ALL_RED_1, EW_GREEN, EW_YELLOW, ALL_RED_2

    // Known intersection centers in the city road network
    this.intersections = [
      { x: 120, z: -260 }, { x: 120, z: -130 }, { x: 120, z: 0 }, { x: 120, z: 130 }, { x: 120, z: 260 },
      { x: 40, z: -260 },  { x: 40, z: -130 },  { x: 40, z: 0 },  { x: 40, z: 130 },  { x: 40, z: 260 },
      { x: -40, z: -260 }, { x: -40, z: -130 }, { x: -40, z: 0 }, { x: -40, z: 130 }, { x: -40, z: 260 },
      { x: -140, z: -260 },{ x: -140, z: -130 },{ x: -140, z: 0 },{ x: -140, z: 130 },{ x: -140, z: 260 }
    ];
  }

  registerTrafficLight(tlData) {
    // tlData: { group, redMat, yelMat, grnMat, orientation: 'NS' | 'EW', intersectionPos }
    this.trafficLights.push(tlData);
  }

  update(dt) {
    this.timer = (this.timer + dt) % this.totalCycle;

    const g = this.greenDuration;
    const y = this.yellowDuration;
    const c = this.clearanceDuration;

    let nsState = 'RED';
    let ewState = 'RED';

    if (this.timer < g) {
      this.currentPhase = 'NS_GREEN';
      nsState = 'GREEN';
      ewState = 'RED';
    } else if (this.timer < g + y) {
      this.currentPhase = 'NS_YELLOW';
      nsState = 'YELLOW';
      ewState = 'RED';
    } else if (this.timer < g + y + c) {
      this.currentPhase = 'ALL_RED_1';
      nsState = 'RED';
      ewState = 'RED';
    } else if (this.timer < g * 2 + y + c) {
      this.currentPhase = 'EW_GREEN';
      nsState = 'RED';
      ewState = 'GREEN';
    } else if (this.timer < g * 2 + y * 2 + c) {
      this.currentPhase = 'EW_YELLOW';
      nsState = 'RED';
      ewState = 'YELLOW';
    } else {
      this.currentPhase = 'ALL_RED_2';
      nsState = 'RED';
      ewState = 'RED';
    }

    this.nsState = nsState;
    this.ewState = ewState;

    // Update physical lamp materials on all registered traffic light props
    for (let i = 0; i < this.trafficLights.length; i++) {
      const tl = this.trafficLights[i];
      const isNS = tl.orientation !== 'EW';
      const state = isNS ? nsState : ewState;

      if (state === 'GREEN') {
        tl.grnMat.color.setHex(0x00ff66);
        tl.yelMat.color.setHex(0x332200);
        tl.redMat.color.setHex(0x330000);
      } else if (state === 'YELLOW') {
        tl.grnMat.color.setHex(0x003311);
        tl.yelMat.color.setHex(0xffbb00);
        tl.redMat.color.setHex(0x330000);
      } else {
        // RED
        tl.grnMat.color.setHex(0x003311);
        tl.yelMat.color.setHex(0x332200);
        tl.redMat.color.setHex(0xff1111);
      }
    }
  }

  /**
   * Check if a vehicle should stop for a traffic light ahead.
   * Returns: { shouldStop: boolean, distanceToStopLine: number }
   */
  shouldVehicleStop(vehiclePos, vehicleForward, currentSpeed = 10) {
    // Determine vehicle travel direction
    const isNorthSouth = Math.abs(vehicleForward.z) >= Math.abs(vehicleForward.x);
    const activeState = isNorthSouth ? this.nsState : this.ewState;

    // If green, vehicles are free to proceed
    if (activeState === 'GREEN') {
      return { shouldStop: false, distanceToStopLine: Infinity };
    }

    // Check distance to closest intersection ahead
    for (let i = 0; i < this.intersections.length; i++) {
      const inter = this.intersections[i];
      const dx = inter.x - vehiclePos.x;
      const dz = inter.z - vehiclePos.z;
      const distSq = dx * dx + dz * dz;

      // Only check intersections within 36m
      if (distSq < 36 * 36) {
        const dist = Math.sqrt(distSq);
        // Vector pointing to intersection center
        const toInter = new THREE.Vector2(dx / dist, dz / dist);
        const fwd2D = new THREE.Vector2(vehicleForward.x, vehicleForward.z).normalize();
        const headingDot = toInter.dot(fwd2D);

        // Vehicle is facing towards the intersection
        if (headingDot > 0.65) {
          // Stop line is ~11m before intersection center
          const distToStopLine = dist - 11.5;

          // If vehicle is approaching stop line (between 1.5m and 28m ahead)
          if (distToStopLine > 0.5 && distToStopLine < 28.0) {
            return { shouldStop: true, distanceToStopLine: distToStopLine };
          }
        }
      }
    }

    return { shouldStop: false, distanceToStopLine: Infinity };
  }
}
