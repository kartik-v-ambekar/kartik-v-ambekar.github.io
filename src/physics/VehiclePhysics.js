import * as THREE from 'three';
import { clamp, lerp } from '../utils/MathUtils.js';

/**
 * High-fidelity Raycast Vehicle Physics System
 * Pacejka tire model, weight transfer, aerodynamic downforce, realistic engine torque curve
 */
export class VehiclePhysics {
  constructor(options = {}) {
    this.mass = options.mass || 1620; // kg (executive luxury sedan curb weight)
    this.enginePower = options.enginePower || 7200;
    this.brakeForce = options.brakeForce || 6400;
    this.reverseForce = options.reverseForce || 6200;
    this.maxSteerAngle = options.maxSteerAngle || 0.56; // radians (~32 deg)
    this.topSpeed = options.topSpeed || 62; // m/s (~139 mph)
    this.suspensionRestLength = options.suspensionRestLength || 0.30;
    this.staticSag = 0.12;
    this.suspensionStiffness = options.suspensionStiffness || 33100;
    this.suspensionDamping = options.suspensionDamping || 6500;
    this.dragCoeff = options.dragCoeff || 0.30;
    this.rollingResistance = options.rollingResistance || 14.0;

    // Aerodynamic downforce coefficient (increases grip at speed)
    this.downforceCoeff = options.downforceCoeff || 0.032;

    // Anti-roll bar stiffness
    this.antiRollStiffness = options.antiRollStiffness || 1950;

    // Dimensions (synchronized dynamically with loaded GLB bounds via configureDimensions)
    this.width = options.width || 2.02;
    this.length = options.length || 4.82;
    this.height = options.height || 1.42;
    this.wheelRadius = options.wheelRadius || 0.33;
    this.cgHeight = options.cgHeight || 0.52;
    this.wheelbase = this.length * 0.62;
    this.trackWidth = this.width * 0.82;

    // State (position sits cleanly on the tire-road contact plane directly under chassis center)
    this.position = new THREE.Vector3(0, 0, 0);
    this.quaternion = new THREE.Quaternion();
    this.linearVelocity = new THREE.Vector3();
    this.angularVelocity = new THREE.Vector3();

    // Body orientation vectors (Three.js +Z forward, +Y up, +X left, -X right)
    this.forward = new THREE.Vector3(0, 0, 1);
    this.up = new THREE.Vector3(0, 1, 0);
    this.left = new THREE.Vector3(1, 0, 0);
    this.right = new THREE.Vector3(-1, 0, 0);

    // Dynamic lean (visual pitch & roll for chassis squat and body roll)
    this.pitchLean = 0;
    this.rollLean = 0;

    // Inputs (-1 to 1)
    this.steeringInput = 0;
    this.throttleInput = 0;
    this.brakeInput = 0;
    this.handbrake = false;

    // Simulation metrics
    this.currentSteerAngle = 0;
    this.speed = 0; // m/s
    this.speedMPH = 0;
    this.rpm = 0.18;
    this.gear = 1;
    this.isDrifting = false;
    this.driftIntensity = 0;
    this.isGrounded = true;

    // Weight distribution (affects per-wheel normal force)
    this.weightTransferFwd = 0;  // positive = nose dives (braking)
    this.weightTransferSide = 0; // positive = right leans (left turn)

    // 4 Wheels in standardized order: FL (+X,+Z), FR (-X,+Z), RL (+X,-Z), RR (-X,-Z)
    const halfW = this.width * 0.405;
    const halfL = this.length * 0.31;
    const strutMountY = this.wheelRadius + (this.suspensionRestLength - this.staticSag);
    this.wheels = [
      { id: 'FL', localPos: new THREE.Vector3(halfW, strutMountY, halfL), hubY: this.wheelRadius, isFront: true, isLeft: true, suspensionLength: this.suspensionRestLength - this.staticSag, groundY: 0, grounded: true, slip: 0, rotation: 0, normalForce: 0 },
      { id: 'FR', localPos: new THREE.Vector3(-halfW, strutMountY, halfL), hubY: this.wheelRadius, isFront: true, isLeft: false, suspensionLength: this.suspensionRestLength - this.staticSag, groundY: 0, grounded: true, slip: 0, rotation: 0, normalForce: 0 },
      { id: 'RL', localPos: new THREE.Vector3(halfW, strutMountY, -halfL), hubY: this.wheelRadius, isFront: false, isLeft: true, suspensionLength: this.suspensionRestLength - this.staticSag, groundY: 0, grounded: true, slip: 0, rotation: 0, normalForce: 0 },
      { id: 'RR', localPos: new THREE.Vector3(-halfW, strutMountY, -halfL), hubY: this.wheelRadius, isFront: false, isLeft: false, suspensionLength: this.suspensionRestLength - this.staticSag, groundY: 0, grounded: true, slip: 0, rotation: 0, normalForce: 0 },
    ];

    this.colliders = [];
    this._recalcSuspension();

    // Pre-allocated scratch math helpers (zero per-frame allocations)
    this._totalForces = new THREE.Vector3();
    this._dragForce = new THREE.Vector3();
    this._rollForce = new THREE.Vector3();
    this._wheelWorldPos = new THREE.Vector3();
    this._wheelForward = new THREE.Vector3();
    this._wheelLeft = new THREE.Vector3();
    this._rotDelta = new THREE.Quaternion();
    this._rotEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._chassisEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._acceleration = new THREE.Vector3();
    this._deltaV = new THREE.Vector3();
    this._hitR = new THREE.Vector3();
    this._torque = new THREE.Vector3();
  }

  _recalcSuspension() {
    const k = (this.mass * 9.81) / (4 * this.staticSag);
    this.suspensionStiffness = k;
    const cornerMass = this.mass / 4;
    const critDamp = 2 * Math.sqrt(k * cornerMass);
    this.suspensionDamping = critDamp * 0.88;
  }

  configureDimensions(dims = {}) {
    if (dims.width) this.width = dims.width;
    if (dims.length) this.length = dims.length;
    if (dims.height) this.height = dims.height;
    if (dims.wheelRadius) this.wheelRadius = dims.wheelRadius;

    if (dims.wheelOffsets) {
      const keys = ['FL', 'FR', 'RL', 'RR'];
      for (let i = 0; i < keys.length; i++) {
        const off = dims.wheelOffsets[keys[i]];
        if (!off) continue;
        const w = this.wheels[i];
        const hubY = Math.max(0.18, off.y || this.wheelRadius);
        w.hubY = hubY;
        w.localPos.set(off.x, hubY + (this.suspensionRestLength - this.staticSag), off.z);
      }
      this.wheelbase = Math.max(1.8, Math.abs(this.wheels[0].localPos.z - this.wheels[2].localPos.z));
      this.trackWidth = Math.max(1.2, Math.abs(this.wheels[0].localPos.x - this.wheels[1].localPos.x));
    } else {
      this.wheelbase = this.length * 0.62;
      this.trackWidth = this.width * 0.82;
    }

    this._recalcSuspension();
  }

  setColliders(colliders) {
    this.colliders = colliders;
  }

  // ── Pacejka-inspired Magic Formula lateral force ──────────────────────────────
  // Returns normalised lateral force [0..1] given normalised slip ratio
  _pacejkaLateral(slip) {
    // Approximate: peak at slip ≈ 0.3, then drops off
    const B = 10.5, C = 1.9, D = 1.0, E = 0.5;
    return D * Math.sin(C * Math.atan(B * slip - E * (B * slip - Math.atan(B * slip))));
  }

  // ── Engine torque curve (broad flat twin-turbo luxury sedan torque band) ────
  _engineTorqueFactor(rpm) {
    const peak = 0.62;
    const t = (rpm - peak) / 0.45;
    return Math.max(0.58, 1.0 - t * t * 0.42);
  }

  update(dt, worldHeightMap = null) {
    if (dt <= 0) return;
    const clampedDt = Math.min(0.08, dt);
    const maxStep = 1 / 60;
    const steps = Math.min(4, Math.max(1, Math.ceil(clampedDt / maxStep)));
    const subDt = clampedDt / steps;

    for (let s = 0; s < steps; s++) {
      this._step(subDt, worldHeightMap);
    }
  }

  _step(dt, worldHeightMap = null) {

    // 1. Update orientation vectors (Three.js +Z forward, +Y up, +X left, -X right)
    this.forward.set(0, 0, 1).applyQuaternion(this.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.quaternion);
    this.left.set(1, 0, 0).applyQuaternion(this.quaternion);
    this.right.set(-1, 0, 0).applyQuaternion(this.quaternion);

    // 2. Compute local velocities
    const forwardVel = this.linearVelocity.dot(this.forward);
    this.speed = this.linearVelocity.length();
    this.speedMPH = this.speed * 2.23694;

    // Progressive speed-sensitive steering (crisp at low speed, stable & composed at high speed)
    const steerSpeedFactor = clamp(1.0 - (this.speed / this.topSpeed) * 0.66, 0.32, 1.0);
    const targetSteerAngle = this.steeringInput * this.maxSteerAngle * steerSpeedFactor;
    const steerRate = Math.abs(this.steeringInput) < 0.05 ? 11.5 : 8.5;
    this.currentSteerAngle = lerp(this.currentSteerAngle, targetSteerAngle, clamp(dt * steerRate, 0, 1));

    // 3. Gravity and Aerodynamic Drag (Zero per-frame allocations)
    const totalForces = this._totalForces.set(0, -9.81 * this.mass, 0);

    // Drag force (Air resistance)
    if (this.speed > 0.1) {
      const dragMag = 0.5 * 1.225 * this.dragCoeff * (this.width * this.height) * (this.speed * this.speed);
      this._dragForce.copy(this.linearVelocity).normalize().multiplyScalar(-dragMag);
      totalForces.add(this._dragForce);
    }

    // Downforce (increases with speed squared, pushes car onto road)
    const downforceMag = this.downforceCoeff * this.mass * this.speed * this.speed;
    totalForces.y -= downforceMag;

    // Rolling resistance (smooth low-speed ramp, realistic ~0.015 Crr tire drag)
    if (this.isGrounded && this.speed > 0.05) {
      const rollFactor = clamp(this.speed / 1.5, 0, 1);
      this._rollForce.copy(this.linearVelocity).normalize().multiplyScalar(-this.rollingResistance * this.mass * 0.016 * rollFactor);
      totalForces.add(this._rollForce);
    }

    // 4. Weight transfer calculation
    const halfWheelbase = this.wheelbase * 0.5;
    const halfTrack = this.trackWidth * 0.5;

    const wtFwd = (this.mass * 9.81 * this.cgHeight * (this.brakeInput > 0 ? 1 : -this.throttleInput * 0.55)) / (halfWheelbase * 2);
    const wtSide = (this.mass * 9.81 * this.cgHeight * this.currentSteerAngle * 0.38) / (halfTrack * 2);

    this.weightTransferFwd = lerp(this.weightTransferFwd, clamp(wtFwd, -950, 950), clamp(dt * 6, 0, 1));
    this.weightTransferSide = lerp(this.weightTransferSide, clamp(wtSide, -700, 700), clamp(dt * 6, 0, 1));

    // 5. Wheel suspension & Ground interaction
    let groundedWheelCount = 0;
    let totalDriftSlip = 0;
    const wheelWorldPos = this._wheelWorldPos;
    const wheelForward = this._wheelForward;
    const wheelLeft = this._wheelLeft;

    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      const isFrontWheel = w.isFront;
      const isLeftWheel = w.isLeft;

      // World position of upper strut mount
      wheelWorldPos.copy(w.localPos).applyQuaternion(this.quaternion).add(this.position);

      // Raycast down to find ground elevation (query from strut height so ramps & elevated decks track cleanly)
      let groundY = 0;
      if (worldHeightMap) {
        groundY = worldHeightMap(wheelWorldPos.x, wheelWorldPos.z, wheelWorldPos.y + 0.35);
      }
      w.groundY = groundY;

      const hubR = w.hubY || this.wheelRadius;
      const rayLength = this.suspensionRestLength + hubR;
      const distToGround = wheelWorldPos.y - groundY;

      if (distToGround < rayLength) {
        w.grounded = true;
        groundedWheelCount++;

        // Spring compression with smooth damping + progressive bump stop
        const compression = clamp(rayLength - distToGround, 0, rayLength);
        const bumpExtra = Math.max(0, compression - (this.staticSag + 0.11));
        const springForce = compression * this.suspensionStiffness + bumpExtra * this.suspensionStiffness * 1.4;

        const wheelVel = this.linearVelocity.y;
        const damperForce = -wheelVel * this.suspensionDamping;

        let normalForce = Math.max(0, springForce + damperForce);

        if (isFrontWheel) normalForce += this.weightTransferFwd;
        else normalForce -= this.weightTransferFwd;
        if (isLeftWheel) normalForce -= this.weightTransferSide;
        else normalForce += this.weightTransferSide;

        // Anti-roll bar
        const rollFactor = isLeftWheel ? -this.weightTransferSide : this.weightTransferSide;
        normalForce += rollFactor * 0.35;

        normalForce = Math.max(80, normalForce);
        w.normalForce = normalForce;

        totalForces.y += normalForce;
        w.suspensionLength = clamp(distToGround - hubR, 0.04, this.suspensionRestLength);

        // Tire rotation (+X rotation rolls top of tire forward toward +Z when moving forward)
        w.rotation += (forwardVel / hubR) * dt;

        // Grip & Traction
        let frictionCoeff = 1.24;
        if (this.handbrake && !isFrontWheel) {
          frictionCoeff = 0.30; // Locked rear wheels for controlled drift
        }

        // ── Longitudinal Drive/Brake ──
        let drive = 0;
        if (this.throttleInput > 0) {
          const torqueCurve = this._engineTorqueFactor(this.rpm);
          const gearMultiplier = this.gear === 1 ? 2.45 : (this.gear === 2 ? 1.75 : (this.gear === 3 ? 1.35 : (this.gear === 4 ? 1.1 : 1.0)));
          const speedFalloff = Math.max(0.18, 1.0 - (this.speed / this.topSpeed));
          drive = (this.throttleInput * (this.enginePower / 4)) * gearMultiplier * speedFalloff * torqueCurve;

          // Luxury AWD/RWD bias: 30% front, 70% rear for poised corner exits and crisp launch
          drive *= isFrontWheel ? 0.6 : 1.4;
        } else if (this.throttleInput < 0) {
          const revSpeedFalloff = Math.max(0.2, 1.0 - (Math.abs(forwardVel) / 18.0));
          drive = (this.throttleInput * (this.reverseForce / 4)) * revSpeedFalloff;
        }

        if (this.brakeInput > 0) {
          if (Math.abs(forwardVel) > 0.35) {
            const brakeSign = forwardVel > 0 ? -1 : 1;
            drive += brakeSign * (this.brakeInput * this.brakeForce / 4);
          } else {
            this.linearVelocity.multiplyScalar(0.75);
          }
        }

        wheelForward.copy(this.forward);
        wheelLeft.copy(this.left);
        if (isFrontWheel) {
          wheelForward.applyAxisAngle(this.up, this.currentSteerAngle);
          wheelLeft.applyAxisAngle(this.up, this.currentSteerAngle);
        }

        totalForces.addScaledVector(wheelForward, drive);

        // ── Lateral Cornering Force — Pacejka Magic Formula ──
        const wheelLateralSpeed = this.linearVelocity.dot(wheelLeft);
        const slipAngle = Math.abs(wheelLateralSpeed) / (Math.abs(forwardVel) + 1.0);
        w.slip = slipAngle;

        const pacejkaFactor = this._pacejkaLateral(slipAngle);
        const maxLatForce = (normalForce + 850) * frictionCoeff;
        const maxNoOvershoot = (Math.abs(wheelLateralSpeed) * (this.mass * 0.25)) / Math.max(dt, 0.016);
        const lateralGripMag = Math.min(pacejkaFactor * maxLatForce, maxNoOvershoot);
        const lateralGrip = -Math.sign(wheelLateralSpeed) * lateralGripMag;

        totalForces.addScaledVector(wheelLeft, lateralGrip);

        if (!isFrontWheel && (slipAngle > 0.22 || (this.handbrake && this.speed > 4.0))) {
          totalDriftSlip += slipAngle;
        }
      } else {
        w.grounded = false;
        w.suspensionLength = this.suspensionRestLength;
        w.slip = 0;
        w.normalForce = 0;
      }
    }

    this.isGrounded = groundedWheelCount >= 2;
    this.driftIntensity = clamp(totalDriftSlip / 2, 0, 1.0);
    this.isDrifting = this.driftIntensity > 0.25 && this.speed > 4.0;

    // 6. Angular Dynamics (Steering yaw torque & terrain pitch/roll alignment)
    if (this.isGrounded) {
      const gripLimit = clamp(1.0 - this.driftIntensity * 0.38, 0.42, 1.0);
      const turnSpeed = this.currentSteerAngle * forwardVel * 0.43 * gripLimit;
      this.angularVelocity.y = lerp(this.angularVelocity.y, turnSpeed, clamp(dt * 9, 0, 1));

      this.angularVelocity.x *= Math.pow(0.06, dt);
      this.angularVelocity.z *= Math.pow(0.06, dt);
    } else {
      this.angularVelocity.multiplyScalar(Math.pow(0.5, dt));
    }

    // 7. Integrate Linear and Angular Velocity
    const acceleration = this._acceleration.copy(totalForces).divideScalar(this.mass);
    this.linearVelocity.addScaledVector(acceleration, dt);

    // Clamp extreme velocities & guard NaN/Infinity so crashes never freeze scene transforms
    const speedSq = this.linearVelocity.lengthSq();
    if (!Number.isFinite(speedSq) || speedSq > 110 * 110) {
      if (!Number.isFinite(speedSq)) this.linearVelocity.set(0, 0, 0);
      else this.linearVelocity.multiplyScalar(110 / Math.sqrt(speedSq));
    }

    // Prevent stationary micro-creep when parked on flat ground
    if (this.isGrounded && Math.abs(this.throttleInput) < 0.05 && this.speed < 0.30) {
      this.linearVelocity.x *= Math.pow(0.015, dt);
      this.linearVelocity.z *= Math.pow(0.015, dt);
    }

    this.position.addScaledVector(this.linearVelocity, dt);
    if (!Number.isFinite(this.position.x) || !Number.isFinite(this.position.y) || !Number.isFinite(this.position.z)) {
      this.position.set(0, 0.2, 0);
      this.linearVelocity.set(0, 0, 0);
    }

    // Apply angular velocity to quaternion
    this._rotEuler.set(
      this.angularVelocity.x * dt,
      this.angularVelocity.y * dt,
      this.angularVelocity.z * dt,
      'YXZ'
    );
    this._rotDelta.setFromEuler(this._rotEuler);
    this.quaternion.multiply(this._rotDelta);

    // Align chassis smoothly to road slope / curb transitions & keep wheels flush on road
    if (this.isGrounded) {
      const euler = this._chassisEuler.setFromQuaternion(this.quaternion, 'YXZ');

      if (groundedWheelCount >= 3) {
        const frontAvgY = 0.5 * (this.wheels[0].groundY + this.wheels[1].groundY);
        const rearAvgY = 0.5 * (this.wheels[2].groundY + this.wheels[3].groundY);
        const leftAvgY = 0.5 * (this.wheels[0].groundY + this.wheels[2].groundY);
        const rightAvgY = 0.5 * (this.wheels[1].groundY + this.wheels[3].groundY);

        const targetRoadPitch = clamp(-Math.atan2(frontAvgY - rearAvgY, this.wheelbase), -0.35, 0.35);
        const targetRoadRoll = clamp(Math.atan2(leftAvgY - rightAvgY, this.trackWidth), -0.25, 0.25);

        euler.x = lerp(euler.x, targetRoadPitch, clamp(dt * 12, 0, 1));
        euler.z = lerp(euler.z, targetRoadRoll, clamp(dt * 12, 0, 1));
      } else {
        euler.x = clamp(euler.x, -0.38, 0.38);
        euler.z = clamp(euler.z, -0.38, 0.38);
      }
      this.quaternion.setFromEuler(euler);

      let centerGroundY = 0;
      if (worldHeightMap) {
        centerGroundY = worldHeightMap(this.position.x, this.position.z, this.position.y + 0.45);
      }
      if (this.position.y < centerGroundY - 0.06) {
        this.position.y = centerGroundY - 0.06;
        if (this.linearVelocity.y < 0) this.linearVelocity.y = 0;
      }
    }

    // 8. Visual Body Lean (Subtle luxury suspension squat, brake dive, and corner roll)
    const forwardAccel = clamp(acceleration.dot(this.forward), -40, 40);
    const leftAccel = clamp(acceleration.dot(this.left), -40, 40);
    const targetPitch = clamp(-forwardAccel * 0.0045, -0.065, 0.065);
    const targetRoll = clamp(leftAccel * 0.0042, -0.08, 0.08);
    this.pitchLean = lerp(this.pitchLean, targetPitch, clamp(dt * 7.5, 0, 1));
    this.rollLean = lerp(this.rollLean, targetRoll, clamp(dt * 7.5, 0, 1));

    // 9. Transmission & RPM Simulation (6 Gears)
    this.updateTransmission();
  }

  updateTransmission() {
    // Realistic speed thresholds for each gear (in m/s)
    const gearSpeedLimits = [0, 7.5, 15.5, 25.0, 36.0, 49.0, 75.0];
    const maxGear = 6;

    const forwardVel = this.linearVelocity.dot(this.forward);
    if (this.throttleInput < 0 || forwardVel < -0.3) {
      this.gear = -1; // Reverse gear
      const revProgress = clamp(Math.abs(forwardVel) / 16.0, 0, 1.0);
      this.rpm = clamp(0.22 + revProgress * 0.72, 0.22, 0.95);
      return;
    }

    // Determine current gear from speed brackets
    let currentGear = 1;
    for (let g = 1; g <= maxGear; g++) {
      if (this.speed >= gearSpeedLimits[g - 1]) {
        currentGear = g;
      }
    }
    this.gear = currentGear;

    // RPM climbs naturally within the current gear and drops on each upshift
    const gearMinSpeed = gearSpeedLimits[this.gear - 1];
    const gearMaxSpeed = gearSpeedLimits[this.gear];
    const gearProgress = clamp((this.speed - gearMinSpeed) / (gearMaxSpeed - gearMinSpeed), 0, 1.0);

    const idleRpm = 0.18;
    let targetRpm = idleRpm + gearProgress * 0.74;
    if (this.throttleInput > 0) {
      targetRpm += 0.1 * this.throttleInput;
    }
    this.rpm = lerp(this.rpm, clamp(targetRpm, idleRpm, 0.98), 0.08);
  }

  applyImpulse(impulseVector, hitPoint = null) {
    this._deltaV.copy(impulseVector).divideScalar(this.mass);
    this.linearVelocity.add(this._deltaV);

    if (hitPoint) {
      this._hitR.copy(hitPoint).sub(this.position);
      this._torque.copy(this._hitR).cross(impulseVector).divideScalar(this.mass * 2.5);
      this.angularVelocity.add(this._torque);
    }
  }

  reset(x = 0, y = 0, z = 0, rotY = 0) {
    this.position.set(x, y, z);
    this.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    this.linearVelocity.set(0, 0, 0);
    this.angularVelocity.set(0, 0, 0);
    this.pitchLean = 0;
    this.rollLean = 0;
    this.currentSteerAngle = 0;
    this.weightTransferFwd = 0;
    this.weightTransferSide = 0;
    this.forward.set(0, 0, 1).applyQuaternion(this.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.quaternion);
    this.left.set(1, 0, 0).applyQuaternion(this.quaternion);
    this.right.set(-1, 0, 0).applyQuaternion(this.quaternion);
    const eqLen = this.suspensionRestLength - this.staticSag;
    for (let i = 0; i < this.wheels.length; i++) {
      this.wheels[i].groundY = y;
      this.wheels[i].suspensionLength = eqLen;
      this.wheels[i].rotation = 0;
      this.wheels[i].grounded = true;
    }
  }
}

