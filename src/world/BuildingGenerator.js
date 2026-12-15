import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TextureGenerator } from './TextureGenerator.js';

/**
 * Stylized Miniature Urban Building Generator
 * Produces clean matte/satin architectural blocks, cylindrical glass drum towers,
 * chamfered horizontal-band towers, winged helipad complexes, pier-grid tech skyscrapers,
 * real 3D recessed non-repeating window pockets, sunken parapet roofs, and an exposed
 * construction site + lattice crane — batched cleanly per shared material.
 */
export class BuildingGenerator {
  constructor(assets) {
    this.assets = assets;
    this.helipadTex = TextureGenerator.createHelipadTexture();
    this._solidMats = new Map();

    // Shared Structural & Trim Materials (minimizes draw calls & shader compiles)
    this.darkSlateMat = new THREE.MeshStandardMaterial({
      color: 0x1a222d,
      roughness: 0.65,
      metalness: 0.35
    });

    this.charcoalFrameMat = new THREE.MeshStandardMaterial({
      color: 0x222933,
      roughness: 0.52,
      metalness: 0.48
    });

    this.roofDeckMat = new THREE.MeshStandardMaterial({
      color: 0x222730,
      roughness: 0.92,
      metalness: 0.06
    });

    this.hvacMat = new THREE.MeshStandardMaterial({
      color: 0x9aa2ad,
      roughness: 0.62,
      metalness: 0.25
    });

    this.steelLightMat = new THREE.MeshStandardMaterial({
      color: 0xaab4c0,
      roughness: 0.34,
      metalness: 0.78
    });

    this.concreteRawMat = new THREE.MeshStandardMaterial({
      color: 0x8d95a0,
      map: assets.concreteFacadeMaps.albedoMap,
      roughness: 0.86,
      metalness: 0.04
    });

    this.craneYellowMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.42,
      metalness: 0.45
    });

    this.balconyGlassMat = new THREE.MeshStandardMaterial({
      color: 0x62b6cb,
      metalness: 0.82,
      roughness: 0.14,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0.56
    });

    this.lobbyGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffd282,
      emissive: 0xffb84d,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.35
    });

    // Shared Window Panes (non-repeating 3D geometry per pane!)
    this.darkGlassMat = new THREE.MeshStandardMaterial({
      color: 0x121d2b,
      emissive: 0x0a1320,
      emissiveIntensity: 0.04,
      roughness: 0.18,
      metalness: 0.78,
      envMapIntensity: 1.4
    });

    const makeLitGlass = (colorHex, emissiveHex, dayE, goldE, sunsetE, nightE) => {
      const m = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: nightE,
        roughness: 0.22,
        metalness: 0.28,
        envMapIntensity: 1.1
      });
      m.userData.emissiveCurve = { day: dayE, golden: goldE, sunset: sunsetE, night: nightE };
      return m;
    };

    this.warmAmberMat = makeLitGlass(0xffd285, 0xffad42, 0.04, 0.38, 0.74, 0.90);
    this.warmHoneyMat = makeLitGlass(0xffe59e, 0xffd166, 0.04, 0.34, 0.70, 0.86);
    this.warmPeachMat = makeLitGlass(0xffb58a, 0xff8052, 0.04, 0.32, 0.66, 0.82);
    this.cyanGlassMat = makeLitGlass(0x36e6f5, 0x14cee6, 0.06, 0.38, 0.68, 0.78);
    this.mintGlassMat = makeLitGlass(0x38edb6, 0x14d69a, 0.06, 0.38, 0.68, 0.80);

    this.litWindowPool = [
      this.warmAmberMat,
      this.warmHoneyMat,
      this.warmPeachMat,
      this.cyanGlassMat,
      this.mintGlassMat
    ];

    this.sharedStorefrontMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: assets.storefrontMaps.albedoMap,
      emissiveMap: assets.storefrontMaps.emissiveMap,
      emissive: 0xffcb78,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.45,
      envMapIntensity: 1.4
    });
    this.sharedStorefrontMat.userData.emissiveCurve = { day: 0.04, golden: 0.36, sunset: 0.76, night: 0.96 };
  }

  _getSolidMat(color, roughness = 0.78, metalness = 0.1, map = null) {
    const key = `${color}_${roughness}_${metalness}_${map ? map.uuid : 'none'}`;
    let m = this._solidMats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(map ? { map } : {}) });
      this._solidMats.set(key, m);
    }
    return m;
  }

  _registerSharedWindowMats(windowMaterials, storefrontMaterials) {
    if (windowMaterials) {
      for (const m of this.litWindowPool) {
        if (!windowMaterials.includes(m)) windowMaterials.push(m);
      }
    }
    if (storefrontMaterials && !storefrontMaterials.includes(this.sharedStorefrontMat)) {
      storefrontMaterials.push(this.sharedStorefrontMat);
    }
  }

  _seeded(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  _merge(geos) {
    if (!geos || geos.length === 0) return null;
    if (geos.length === 1) return geos[0];
    const merged = mergeGeometries(geos, false);
    geos.forEach(g => g.dispose());
    return merged;
  }

  _addBox(arr, w, h, l, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, l);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    arr.push(g);
  }

  _addCyl(arr, rt, rb, h, segs, x, y, z, rx = 0, ry = 0, rz = 0, radialSegOpen = false) {
    const g = new THREE.CylinderGeometry(rt, rb, h, segs, 1, radialSegOpen);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    arr.push(g);
  }

  _commitBucket(group, geos, mat, castShadow = true, receiveShadow = true) {
    const merged = this._merge(geos);
    if (!merged) return null;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
    return mesh;
  }

  /**
   * Builds real 3D recessed window pockets punched into smooth matte architectural walls.
   * Each individual pane deterministically selects dark glass or 1 of 3 lit buckets
   * so neighboring panes never repeat bitmaps.
   */
  _add3DWindowGrid({
    wallGeos,
    revealGeos,
    darkGeos,
    litBuckets, // Array of geometry arrays matching weights
    w, l,
    yStart, yEnd,
    colsX, colsZ,
    floorH = 3.8,
    pierW = 0.9,
    spandrelH = 0.85,
    recess = 0.28,
    litProb = 0.30,
    seed = 1,
    skipFrontFace = null
  }) {
    const totalH = yEnd - yStart;
    if (totalH <= 0.6) return;
    const floors = Math.max(1, Math.round(totalH / floorH));
    const fh = totalH / floors;
    const rand = this._seeded(seed);

    // Recessed dark structural reveal box inside the building perimeter
    this._addBox(
      revealGeos,
      Math.max(1.2, w - recess * 2.2),
      totalH - 0.1,
      Math.max(1.2, l - recess * 2.2),
      0,
      yStart + totalH / 2,
      0
    );

    // Structural horizontal floor spandrels & parapet ledges
    for (let f = 0; f <= floors; f++) {
      const fy = yStart + f * fh;
      this._addBox(wallGeos, w + 0.04, spandrelH, l + 0.04, 0, fy, 0);
    }

    // Thick corner structural pilasters
    const cornerP = Math.max(pierW * 1.25, 1.0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._addBox(
          wallGeos,
          cornerP,
          totalH,
          cornerP,
          sx * (w / 2 - cornerP / 2 + 0.02),
          yStart + totalH / 2,
          sz * (l / 2 - cornerP / 2 + 0.02)
        );
      }
    }

    const innerSpanX = Math.max(2, w - cornerP * 2);
    const innerSpanZ = Math.max(2, l - cornerP * 2);
    const cellW = innerSpanX / colsX;
    const cellL = innerSpanZ / colsZ;
    const winH = Math.max(0.8, fh - spandrelH - 0.12);
    const paneDepth = 0.12;

    // X-facing facades (+Z and -Z walls)
    for (const sz of [-1, 1]) {
      if (skipFrontFace === (sz > 0 ? '+Z' : '-Z')) continue;
      for (let i = 1; i < colsX; i++) {
        const px = -innerSpanX / 2 + i * cellW;
        this._addBox(wallGeos, pierW, totalH, recess + 0.14, px, yStart + totalH / 2, sz * (l / 2 - (recess + 0.1) / 2));
      }

      for (let f = 0; f < floors; f++) {
        const cy = yStart + (f + 0.5) * fh;
        for (let c = 0; c < colsX; c++) {
          const cx = -innerSpanX / 2 + (c + 0.5) * cellW;
          const paneW = Math.max(0.5, cellW - pierW - 0.12);
          const lit = rand() < litProb;
          const bucket = lit ? litBuckets[Math.floor(rand() * litBuckets.length)] : darkGeos;
          this._addBox(bucket, paneW, winH, paneDepth, cx, cy, sz * (l / 2 - recess));
        }
      }
    }

    // Z-facing facades (+X and -X walls)
    for (const sx of [-1, 1]) {
      if (skipFrontFace === (sx > 0 ? '+X' : '-X')) continue;
      for (let i = 1; i < colsZ; i++) {
        const pz = -innerSpanZ / 2 + i * cellL;
        this._addBox(wallGeos, recess + 0.14, totalH, pierW, sx * (w / 2 - (recess + 0.1) / 2), yStart + totalH / 2, pz);
      }

      for (let f = 0; f < floors; f++) {
        const cy = yStart + (f + 0.5) * fh;
        for (let c = 0; c < colsZ; c++) {
          const cz = -innerSpanZ / 2 + (c + 0.5) * cellL;
          const paneL = Math.max(0.5, cellL - pierW - 0.12);
          const lit = rand() < litProb;
          const bucket = lit ? litBuckets[Math.floor(rand() * litBuckets.length)] : darkGeos;
          this._addBox(bucket, paneDepth, winH, paneL, sx * (w / 2 - recess), cy, cz);
        }
      }
    }
  }

  // Crisp flat sunken roof membrane framed by raised perimeter parapet + neat rooftop equipment
  _addCleanRoof({
    wallGeos,
    roofGeos,
    hvacGeos,
    metalGeos,
    w, l,
    topY,
    seed = 1,
    addWaterTower = false,
    addMast = false,
    paraH = 0.85
  }) {
    const paraT = 0.55;
    // Raised perimeter parapet rim in matching architectural facade tone
    this._addBox(wallGeos, w, paraH, paraT, 0, topY + paraH / 2, l / 2 - paraT / 2);
    this._addBox(wallGeos, w, paraH, paraT, 0, topY + paraH / 2, -l / 2 + paraT / 2);
    this._addBox(wallGeos, paraT, paraH, l - paraT * 2, w / 2 - paraT / 2, topY + paraH / 2, 0);
    this._addBox(wallGeos, paraT, paraH, l - paraT * 2, -w / 2 + paraT / 2, topY + paraH / 2, 0);

    // Clean recessed dark charcoal roof membrane deck
    this._addBox(roofGeos, Math.max(1, w - paraT * 1.8), 0.14, Math.max(1, l - paraT * 1.8), 0, topY + 0.08, 0);

    // Compact stair bulkhead / penthouse box
    const px = ((seed % 2) === 0 ? -1 : 1) * (w * 0.18);
    const pz = ((seed % 3) === 0 ? -1 : 1) * (l * 0.16);
    const pw = Math.min(4.6, w * 0.30);
    const pl = Math.min(4.4, l * 0.28);
    const ph = 1.9 + (seed % 3) * 0.45;
    this._addBox(wallGeos, pw, ph, pl, px, topY + ph / 2, pz);
    this._addBox(roofGeos, pw + 0.2, 0.22, pl + 0.2, px, topY + ph + 0.11, pz);

    // Clean light-grey HVAC cubes
    const hx = -px * 0.78;
    const hz = -pz * 0.65;
    this._addBox(hvacGeos, 2.0, 1.1, 1.5, hx, topY + 0.62, hz);
    if (w >= 16) {
      this._addBox(hvacGeos, 1.4, 0.9, 1.2, hx + 2.2, topY + 0.52, hz * 0.4);
    }

    if (addWaterTower) {
      const tx = -px * 0.7;
      const tz = pz * 0.85;
      for (const lx of [-0.7, 0.7]) {
        for (const lz of [-0.7, 0.7]) {
          this._addBox(metalGeos, 0.15, 1.5, 0.15, tx + lx, topY + 0.75, tz + lz);
        }
      }
      this._addCyl(hvacGeos, 1.25, 1.3, 2.0, 12, tx, topY + 2.4, tz);
      this._addCyl(roofGeos, 0.05, 1.35, 0.7, 12, tx, topY + 3.7, tz);
    }

    if (addMast) {
      this._addCyl(metalGeos, 0.08, 0.22, 11, 8, px, topY + ph + 5.5, pz);
    }
  }

  _addHelipad(group, padY, beaconMeshes, radius = 7.4) {
    const padMat = new THREE.MeshStandardMaterial({
      map: this.helipadTex,
      roughness: 0.72,
      metalness: 0.12
    });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.3, 0.35, 24), padMat);
    pad.position.set(0, padY, 0);
    pad.receiveShadow = true;
    group.add(pad);

    if (beaconMeshes) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 12, 8), this.steelLightMat);
      mast.position.set(-radius * 0.65, padY + 6.0, -radius * 0.45);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b4e }));
      beacon.position.set(-radius * 0.65, padY + 12.1, -radius * 0.45);
      group.add(mast, beacon);
      beaconMeshes.push(beacon);
    }
  }

  // Warm street-level boutique storefront / lobby podium face
  _buildStorefrontFace(group, {
    side, w, l, podiumH = 4.2, style = 'retail', accentColor = 0x8c2d2d, wallColor = 0x3a434f
  }) {
    const frameGeos = [];
    const baseGeos = [];
    const glassGeos = [];
    const doorGlassGeos = [];

    const isXFace = side === '+X' || side === '-X';
    const signDir = (side === '+X' || side === '+Z') ? 1 : -1;
    const faceLen = isXFace ? l : w;
    const faceDist = isXFace ? w / 2 : l / 2;

    const bays = Math.max(3, Math.floor(faceLen / 4.8));
    const bayW = (faceLen - 1.4) / bays;
    const centerBay = Math.floor(bays / 2);

    const pushLocal = (arr, bw, bh, bl, u, y, depthOffset) => {
      if (isXFace) {
        this._addBox(arr, bl, bh, bw, signDir * (faceDist + depthOffset), y, u);
      } else {
        this._addBox(arr, bw, bh, bl, u, y, signDir * (faceDist + depthOffset));
      }
    };

    pushLocal(baseGeos, faceLen + 0.1, 0.42, 0.4, 0, 0.21, 0.08);
    pushLocal(baseGeos, faceLen + 0.24, 0.42, 0.5, 0, podiumH, 0.12);

    for (let i = 0; i <= bays; i++) {
      const u = -faceLen / 2 + 0.7 + i * bayW;
      pushLocal(baseGeos, 0.5, podiumH, 0.48, u, podiumH / 2, 0.1);
    }

    for (let b = 0; b < bays; b++) {
      const u = -faceLen / 2 + 0.7 + (b + 0.5) * bayW;
      const winW = bayW - 0.6;
      if (b === centerBay) {
        pushLocal(frameGeos, winW, 0.16, 0.3, u, 2.75, 0.04);
        pushLocal(frameGeos, 0.08, 2.65, 0.15, u, 1.35, -0.14);
        pushLocal(doorGlassGeos, winW - 0.16, 2.6, 0.08, u, 1.35, -0.16);
        pushLocal(glassGeos, winW - 0.16, 0.9, 0.08, u, 3.3, -0.06);
        pushLocal(frameGeos, winW + 1.2, 0.22, 1.8, u, 3.58, 0.92);
      } else {
        pushLocal(baseGeos, winW, 0.65, 0.32, u, 0.32, 0.04);
        pushLocal(glassGeos, winW - 0.14, 2.75, 0.08, u, 2.08, -0.1);
      }
    }

    if (style === 'retail' || style === 'hotel') {
      const awningGeo = isXFace
        ? new THREE.BoxGeometry(1.4, 0.14, faceLen * 0.7)
        : new THREE.BoxGeometry(faceLen * 0.7, 0.14, 1.4);
      const awningMat = this._getSolidMat(accentColor, 0.65, 0.1);
      const awning = new THREE.Mesh(awningGeo, awningMat);
      if (isXFace) {
        awning.position.set(signDir * (faceDist + 0.7), 3.35, 0);
        awning.rotation.z = -signDir * 0.24;
      } else {
        awning.position.set(0, 3.35, signDir * (faceDist + 0.7));
        awning.rotation.x = signDir * 0.24;
      }
      awning.castShadow = false;
      group.add(awning);
    }

    const baseMat = this._getSolidMat(wallColor, 0.78, 0.1);
    this._commitBucket(group, baseGeos, baseMat, true, true);
    this._commitBucket(group, frameGeos, this.charcoalFrameMat, true, true);
    this._commitBucket(group, doorGlassGeos, this.lobbyGlassMat, false, true);
    this._commitBucket(group, glassGeos, this.sharedStorefrontMat, false, true);

    return isXFace
      ? new THREE.Vector3(signDir * (faceDist + 1.8), 2.8, 0)
      : new THREE.Vector3(0, 2.8, signDir * (faceDist + 1.8));
  }

  // ─── ARCHETYPE A: CYLINDRICAL DRUM GLASS TOWER (with Emerald Neon Crown) ───
  _buildRoundGlassTower({
    radius, height, x, z, seed = 1, neonColor = 0x2ef5b2, neonMaterials, beaconMeshes = null
  }) {
    const group = new THREE.Group();
    const pillarGeos = [];
    const frameGeos = [];
    const roofGeos = [];
    const darkGeos = [];
    const glowPanelGeos = [];
    const rand = this._seeded(seed);

    const baseH = 5.4;
    // Open ground-floor cylindrical glass core + colonnade of perimeter pilotis pillars
    this._addCyl(glowPanelGeos, radius * 0.74, radius * 0.74, baseH - 0.4, 24, 0, baseH / 2, 0);
    const cols = 12;
    for (let i = 0; i < cols; i++) {
      const ang = (i / cols) * Math.PI * 2;
      this._addCyl(pillarGeos, 0.48, 0.52, baseH, 10, Math.cos(ang) * (radius - 0.7), baseH / 2, Math.sin(ang) * (radius - 0.7));
    }

    // Main circular dark slate glass drum
    const drumH = height - baseH;
    this._addCyl(darkGeos, radius - 0.35, radius - 0.35, drumH, 28, 0, baseH + drumH / 2, 0);

    // 3D Cylindrical Floor Rings & Vertical Mullion Cage
    const stories = Math.max(5, Math.round(drumH / 5.2));
    const sh = drumH / stories;
    for (let f = 0; f <= stories; f++) {
      const fy = baseH + f * sh;
      this._addCyl(frameGeos, radius, radius, 0.42, 28, 0, fy, 0);
    }

    const vertSlices = 18;
    for (let v = 0; v < vertSlices; v++) {
      const ang = (v / vertSlices) * Math.PI * 2;
      this._addBox(frameGeos, 0.36, drumH, 0.36, Math.cos(ang) * (radius - 0.16), baseH + drumH / 2, Math.sin(ang) * (radius - 0.16), 0, -ang, 0);

      // Scattered luminous mint/aqua curved facade glass panes wrapping the drum
      for (let f = 0; f < stories; f++) {
        if (rand() < 0.24) {
          const fy = baseH + (f + 0.5) * sh;
          const midAng = ang + Math.PI / vertSlices;
          const chord = (2 * Math.PI * radius) / vertSlices - 0.45;
          this._addBox(
            glowPanelGeos,
            0.22,
            sh - 0.55,
            chord,
            Math.cos(midAng) * (radius - 0.22),
            fy,
            Math.sin(midAng) * (radius - 0.22),
            0,
            -midAng,
            0
          );
        }
      }
    }

    // Recessed circular roof + emerald/aqua neon halo crown + rooftop mechanical core
    this._addCyl(roofGeos, radius * 0.94, radius * 0.94, 0.4, 28, 0, height + 0.2, 0);
    this._addBox(frameGeos, radius * 0.55, 3.2, radius * 0.45, -radius * 0.12, height + 1.8, 0);
    this._addCyl(pillarGeos, radius * 0.12, radius * 0.12, 6.0, 8, radius * 0.22, height + 3.0, -radius * 0.15);

    const ringGeo = new THREE.TorusGeometry(radius - 0.35, 0.42, 10, 32);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: neonColor, transparent: true, opacity: 0.95 });
    if (neonMaterials) neonMaterials.push(ringMat);
    const crownRing = new THREE.Mesh(ringGeo, ringMat);
    crownRing.position.y = height + 0.48;
    group.add(crownRing);

    const frameColorMat = new THREE.MeshStandardMaterial({ color: 0x25424f, roughness: 0.42, metalness: 0.55 });
    this._commitBucket(group, pillarGeos, this.steelLightMat, true, true);
    this._commitBucket(group, frameGeos, frameColorMat, true, true);
    this._commitBucket(group, roofGeos, this.roofDeckMat, true, true);
    this._commitBucket(group, darkGeos, this.darkGlassMat, true, true);
    this._commitBucket(group, glowPanelGeos, this.mintGlassMat, false, true);

    if (beaconMeshes) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a3a }));
      beacon.position.set(radius * 0.22, height + 6.2, -radius * 0.15);
      group.add(beacon);
      beaconMeshes.push(beacon);
    }

    group.position.set(x, 0, z);
    return { group, entryPos: new THREE.Vector3(x, 2.8, z + radius + 1.6) };
  }

  // ─── ARCHETYPE B: CHAMFERED OCTAGONAL HORIZONTAL CYAN-BAND TOWER ───────────
  _buildChamferedBandTower({
    radius, height, x, z, entryDir = '+Z', beaconMeshes = null
  }) {
    const group = new THREE.Group();
    const darkBodyGeos = [];
    const trimGeos = [];
    const bandGlowGeos = [];

    const addTier = (r, y0, y1, floorStep = 5.0) => {
      const h = y1 - y0;
      const stories = Math.max(2, Math.round(h / floorStep));
      const fh = h / stories;

      // Octagonal structural core rotated 22.5 deg for crisp architectural chamfers
      this._addCyl(darkBodyGeos, r, r, h, 8, 0, y0 + h / 2, 0, 0, Math.PI / 8, 0);

      // Luminous horizontal cyan ribbon window floors separated by dark slate spandrels
      for (let f = 0; f < stories; f++) {
        const wy = y0 + (f + 0.52) * fh;
        this._addCyl(bandGlowGeos, r + 0.08, r + 0.08, fh * 0.44, 8, 0, wy, 0, 0, Math.PI / 8, 0);
      }

      // Vertical dark chamfer corner piers framing the luminous horizontal strips
      for (let c = 0; c < 8; c++) {
        const ang = (c / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(ang) * (r * 0.94);
        const pz = Math.sin(ang) * (r * 0.94);
        this._addBox(trimGeos, 1.3, h, 1.3, px, y0 + h / 2, pz, 0, -ang, 0);
      }
    };

    const tier1H = height * 0.65;
    addTier(radius, 0, tier1H, 4.8);
    addTier(radius * 0.78, tier1H, height, 4.8);

    // Roof parapet + dark mechanical penthouse
    this._addCyl(trimGeos, radius * 0.80, radius * 0.80, 0.9, 8, 0, height + 0.45, 0, 0, Math.PI / 8, 0);
    this._addCyl(darkBodyGeos, radius * 0.44, radius * 0.46, 3.4, 8, 0, height + 2.0, 0, 0, Math.PI / 8, 0);

    const bodyMat = this._getSolidMat(0x1b2838, 0.46, 0.52);
    this._commitBucket(group, darkBodyGeos, bodyMat, true, true);
    this._commitBucket(group, trimGeos, this.charcoalFrameMat, true, true);
    this._commitBucket(group, bandGlowGeos, this.cyanGlassMat, false, true);

    if (beaconMeshes) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a3a }));
      beacon.position.set(0, height + 4.2, 0);
      group.add(beacon);
      beaconMeshes.push(beacon);
    }

    group.position.set(x, 0, z);
    const entryOffset = entryDir === '+X'
      ? new THREE.Vector3(radius + 1.5, 2.8, 0)
      : new THREE.Vector3(0, 2.8, radius + 1.5);
    return { group, entryPos: new THREE.Vector3(x + entryOffset.x, entryOffset.y, z + entryOffset.z) };
  }

  // ─── ARCHETYPE C: WINGED MODERN COMPLEX WITH ROOFTOP 'H' HELIPAD ──────────
  _buildWingedComplex({
    w, l, height, x, z, facing = '-X', bodyColor = 0xd2d9e2, beaconMeshes = null, neonMaterials = null, label = null
  }) {
    const group = new THREE.Group();
    const wallGeos = [];
    const roofGeos = [];
    const cyanGeos = [];
    const lobbyGeos = [];

    const wingLen = l * 0.34;
    const centerH = height * 0.82;
    const wingH = height;

    // Two flanking modern wings + recessed central connector block (H/U civic silhouette)
    this._addBox(wallGeos, w, wingH, wingLen, 0, wingH / 2, -l / 2 + wingLen / 2);
    this._addBox(wallGeos, w, wingH, wingLen, 0, wingH / 2, l / 2 - wingLen / 2);
    this._addBox(wallGeos, w * 0.72, centerH, l - wingLen * 1.4, 0, centerH / 2, 0);

    // Luminous horizontal cyan glass window bands across wings
    const wingFloors = Math.max(3, Math.round((wingH - 5) / 5.4));
    const wfh = (wingH - 5.5) / wingFloors;
    for (let f = 0; f < wingFloors; f++) {
      const fy = 5.5 + (f + 0.45) * wfh;
      this._addBox(cyanGeos, w + 0.16, wfh * 0.46, wingLen - 1.6, 0, fy, -l / 2 + wingLen / 2);
      this._addBox(cyanGeos, w + 0.16, wfh * 0.46, wingLen - 1.6, 0, fy, l / 2 - wingLen / 2);
    }

    // Warm golden ground lobby atrium in central recessed court
    const dir = facing === '-X' ? -1 : (facing === '+X' ? 1 : 0);
    const zDir = facing === '+Z' ? 1 : 0;
    this._addBox(lobbyGeos, w * 0.76, 4.4, l * 0.32, dir * w * 0.08, 2.2, zDir * l * 0.08);

    // Roof parapets + dark sunken roofs
    this._addCleanRoof({ wallGeos, roofGeos, hvacGeos: roofGeos, metalGeos: roofGeos, w, l: wingLen, topY: wingH, seed: 3 });
    this._addBox(roofGeos, w * 0.7, 0.2, l - wingLen * 1.5, 0, centerH + 0.1, 0);

    // Rooftop Circular 'H' Helipad atop left/front wing
    const padX = 0;
    const padZ = -l / 2 + wingLen / 2;
    const padMat = new THREE.MeshStandardMaterial({ map: this.helipadTex, roughness: 0.72, metalness: 0.1 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.0, 0.28, 24), padMat);
    pad.position.set(padX, wingH + 0.28, padZ);
    group.add(pad);

    const wallMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      map: this.assets.concreteFacadeMaps.albedoMap,
      roughness: 0.72,
      metalness: 0.06
    });
    this._commitBucket(group, wallGeos, wallMat, true, true);
    this._commitBucket(group, roofGeos, this.roofDeckMat, true, true);
    this._commitBucket(group, cyanGeos, this.cyanGlassMat, false, true);
    this._commitBucket(group, lobbyGeos, this.lobbyGlassMat, false, true);

    if (label && neonMaterials) {
      const sign = this._createArchitecturalSign(label, 0x4fd1e8, neonMaterials);
      const sx = facing === '-X' ? -w * 0.37 : (facing === '+X' ? w * 0.37 : 0);
      sign.position.set(sx, centerH - 2.4, zDir * l * 0.4);
      if (facing === '-X') sign.rotation.y = -Math.PI / 2;
      if (facing === '+X') sign.rotation.y = Math.PI / 2;
      group.add(sign);
    }

    if (beaconMeshes) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a3a }));
      beacon.position.set(0, wingH + 2.6, l / 2 - wingLen / 2);
      group.add(beacon);
      beaconMeshes.push(beacon);
    }

    group.position.set(x, 0, z);
    return {
      group,
      entryPos: new THREE.Vector3(x + dir * (w * 0.45), 2.8, z + zDir * (l * 0.45))
    };
  }

  // ─── ARCHETYPE D: PIER-AND-GRID LUMINOUS CYAN TECH SKYSCRAPER ──────────────
  _buildPanelGridSkyscraper(t, idx, { neonMaterials, beaconMeshes }) {
    const group = new THREE.Group();
    const wallGeos = [];
    const revealGeos = [];
    const darkGeos = [];
    const cyanGeos = [];
    const warmGeos = [];
    const roofGeos = [];
    const hvacGeos = [];
    const metalGeos = [];

    const podiumH = 6.8;
    // Stepped lower & upper volumes with bold structural pier grid + large geometric cyan/dark glass bays
    this._addBox(wallGeos, t.w + 1.2, podiumH, t.l + 1.2, 0, podiumH / 2, 0);
    this._addBox(warmGeos, t.w + 1.4, 4.0, t.l * 0.62, 0, 2.5, 0);
    this._addBox(warmGeos, t.w * 0.62, 4.0, t.l + 1.4, 0, 2.5, 0);

    const midH = t.h * 0.64;
    this._add3DWindowGrid({
      wallGeos, revealGeos, darkGeos,
      litBuckets: [cyanGeos],
      w: t.w, l: t.l,
      yStart: podiumH, yEnd: midH,
      colsX: 3, colsZ: 3,
      floorH: 9.2,
      pierW: 1.5,
      spandrelH: 1.35,
      recess: 0.42,
      litProb: 0.48,
      seed: 91 + idx * 17
    });

    const uw = t.w * 0.76;
    const ul = t.l * 0.76;
    this._add3DWindowGrid({
      wallGeos, revealGeos, darkGeos,
      litBuckets: [cyanGeos],
      w: uw, l: ul,
      yStart: midH, yEnd: t.h,
      colsX: 3, colsZ: 3,
      floorH: 8.6,
      pierW: 1.3,
      spandrelH: 1.2,
      recess: 0.36,
      litProb: 0.52,
      seed: 211 + idx * 19
    });

    this._addCleanRoof({ wallGeos, roofGeos, hvacGeos, metalGeos, w: uw, l: ul, topY: t.h, seed: idx, addMast: idx === 2 });
    if (idx === 0) {
      this._addHelipad(group, t.h + 2.8, beaconMeshes, 6.8);
    }

    const structTones = [0x1c2836, 0x263240, 0x202c3a];
    const structMat = new THREE.MeshStandardMaterial({
      color: structTones[idx % structTones.length],
      roughness: 0.56,
      metalness: 0.42
    });

    this._commitBucket(group, wallGeos, structMat, true, true);
    this._commitBucket(group, revealGeos, this.darkSlateMat, false, true);
    this._commitBucket(group, darkGeos, this.darkGlassMat, false, true);
    this._commitBucket(group, cyanGeos, this.cyanGlassMat, false, true);
    this._commitBucket(group, warmGeos, this.lobbyGlassMat, false, true);
    this._commitBucket(group, roofGeos, this.roofDeckMat, false, true);
    this._commitBucket(group, hvacGeos, this.hvacMat, false, true);
    this._commitBucket(group, metalGeos, this.steelLightMat, false, true);

    if (t.brand && neonMaterials) {
      const sign = this._createArchitecturalSign(t.brand, 0x4ff6ff, neonMaterials);
      sign.scale.set(1.4, 1.4, 1.4);
      sign.position.set(0, t.h * 0.74, ul / 2 + 0.5);
      group.add(sign);
    }

    group.position.set(t.x, 0, t.z);
    return {
      group,
      entryPos: new THREE.Vector3(t.x, 2.8, t.z + t.l / 2 + 2.6)
    };
  }

  // ─── 1. PUBLIC SKYSCRAPER DISPATCHER (4 DISTINCT ICONIC SILHOUETTES) ────────
  buildSkyscraper(t, idx, { windowMaterials, storefrontMaterials, neonMaterials, beaconMeshes }) {
    this._registerSharedWindowMats(windowMaterials, storefrontMaterials);

    if (idx === 3) {
      // LEONIDA GRAND PLAZA: Cylindrical Glass Drum Tower with emerald-aqua top ring
      return this._buildRoundGlassTower({
        radius: 16.5, height: t.h, x: t.x, z: t.z, seed: 42, neonColor: 0x2ef7b8, neonMaterials, beaconMeshes
      });
    }
    if (idx === 1) {
      // APEX FINANCIAL CENTER: Chamfered Dark Octagonal Tower with luminous cyan bands
      return this._buildChamferedBandTower({
        radius: 18.0, height: t.h, x: t.x, z: t.z, entryDir: '+Z', beaconMeshes
      });
    }
    if (idx === 4) {
      // MAZE BANK TOWER: Winged Modern Landmark Complex + Helipad
      return this._buildWingedComplex({
        w: t.w, l: t.l, height: t.h * 0.65, x: t.x, z: t.z, facing: '+X', bodyColor: 0xd0d7e2, beaconMeshes, neonMaterials, label: t.brand
      });
    }
    // LUMINA & WHIZ: Luminous Panel-Grid Cyan Tech Skyscrapers
    return this._buildPanelGridSkyscraper(t, idx, { neonMaterials, beaconMeshes });
  }

  // ─── 2. VARIED ART DECO STRIP & OCEAN DRIVE ARCHETYPES ───────────────────────
  buildArtDecoHotel(h, idx, { windowMaterials, storefrontMaterials, neonMaterials }) {
    this._registerSharedWindowMats(windowMaterials, storefrontMaterials);

    if (idx === 1) {
      // OCEAN ROYALE GRAND: Cylindrical Drum Tower on Ocean Drive
      return this._buildRoundGlassTower({
        radius: 13.0, height: h.height + 10, x: 95, z: h.z, seed: 77, neonColor: 0x35f2c8, neonMaterials
      });
    }
    if (idx === 2) {
      // PROFESSIONAL HEADQUARTERS: Winged Modern Civic Complex connecting seamlessly into west portico
      return this._buildWingedComplex({
        w: 25, l: 34, height: h.height, x: 95, z: h.z, facing: '-X', bodyColor: 0xcfd8e3, neonMaterials
      });
    }
    if (idx === 3) {
      // VICE PALACE RESORT: Chamfered Dark Horizontal-Band Boutique Tower
      return this._buildChamferedBandTower({
        radius: 13.5, height: h.height + 8, x: 95, z: h.z, entryDir: '+X'
      });
    }

    // THE PINK FLAMINGO, SUNSET HORIZON, LEONIDA DREAMS:
    // Smooth matte painted miniature blocks with 3D recessed warm-lit windows, balconies & sunken parapet roof
    const group = new THREE.Group();
    const x = 95;
    const w = 26;
    const l = 34;

    const wallGeos = [];
    const revealGeos = [];
    const darkGeos = [];
    const amberGeos = [];
    const honeyGeos = [];
    const peachGeos = [];
    const trimGeos = [];
    const balcGlassGeos = [];
    const roofGeos = [];
    const hvacGeos = [];
    const metalGeos = [];

    const podiumH = 4.6;
    this._addBox(wallGeos, w, podiumH, l, 0, podiumH / 2, 0);

    this._add3DWindowGrid({
      wallGeos, revealGeos, darkGeos,
      litBuckets: [amberGeos, honeyGeos, peachGeos],
      w, l,
      yStart: podiumH, yEnd: h.height,
      colsX: 5, colsZ: 6,
      floorH: 4.8,
      pierW: 1.0,
      spandrelH: 0.9,
      recess: 0.34,
      litProb: 0.32,
      seed: 310 + idx * 43
    });

    // Clean protruding balconies with glass rails on Ocean Drive (+X) and +Z facades
    for (let f = 7.4; f < h.height - 2.5; f += 4.8) {
      for (const bz of [-l * 0.27, l * 0.27]) {
        const bw = 9.0;
        this._addBox(trimGeos, 1.7, 0.24, bw, w / 2 + 0.85, f, bz);
        this._addBox(balcGlassGeos, 0.08, 0.85, bw - 0.2, w / 2 + 1.65, f + 0.54, bz);
        this._addBox(metalGeos, 0.1, 0.08, bw, w / 2 + 1.65, f + 0.98, bz);
      }
    }

    // Sunken dark roof + matching parapet + neat rooftop equipment
    this._addCleanRoof({ wallGeos, roofGeos, hvacGeos, metalGeos, w, l, topY: h.height, seed: idx + 12 });

    // Restrained neon crown accent line along +X parapet edge
    const neonMat = new THREE.MeshBasicMaterial({ color: h.neon, transparent: true, opacity: 0.88 });
    neonMaterials.push(neonMat);
    const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, l * 0.9), neonMat);
    neonStrip.position.set(w / 2 + 0.12, h.height + 0.65, 0);
    group.add(neonStrip);

    const localEntryOffset = this._buildStorefrontFace(group, {
      side: '+X', w, l, podiumH, style: 'hotel', accentColor: h.neon, wallColor: h.color
    });

    const signMesh = this._createArchitecturalSign(h.name, h.neon, neonMaterials);
    signMesh.position.set(w / 2 + 0.42, 6.2, 0);
    signMesh.rotation.y = Math.PI / 2;
    group.add(signMesh);

    const wallMat = this._getSolidMat(h.color, 0.78, 0.04, this.assets.concreteFacadeMaps.albedoMap);

    this._commitBucket(group, wallGeos, wallMat, true, true);
    this._commitBucket(group, revealGeos, this.darkSlateMat, false, true);
    this._commitBucket(group, darkGeos, this.darkGlassMat, false, true);
    this._commitBucket(group, amberGeos, this.warmAmberMat, false, true);
    this._commitBucket(group, honeyGeos, this.warmHoneyMat, false, true);
    this._commitBucket(group, peachGeos, this.warmPeachMat, false, true);
    this._commitBucket(group, trimGeos, this.hvacMat, false, true);
    this._commitBucket(group, balcGlassGeos, this.balconyGlassMat, false, true);
    this._commitBucket(group, roofGeos, this.roofDeckMat, false, true);
    this._commitBucket(group, hvacGeos, this.hvacMat, false, true);
    this._commitBucket(group, metalGeos, this.charcoalFrameMat, false, true);

    group.position.set(x, 0, h.z);
    return {
      group,
      entryPos: new THREE.Vector3(x + localEntryOffset.x, localEntryOffset.y, h.z + localEntryOffset.z)
    };
  }

  // ─── 3. STYLIZED MIDTOWN COMMERCIAL & APARTMENT BLOCKS ──────────────────────
  buildCommercialBuilding(c, idx, { windowMaterials, storefrontMaterials }) {
    this._registerSharedWindowMats(windowMaterials, storefrontMaterials);

    // Every 4th block becomes a sleek chamfered horizontal-band mini-office to mirror the reference skyline mix
    if (idx % 4 === 2 && c.w >= 15) {
      return this._buildChamferedBandTower({
        radius: Math.min(c.w, c.l) * 0.46,
        height: c.h + 4,
        x: c.x,
        z: c.z,
        entryDir: c.x < 0 ? '+X' : '-X'
      });
    }

    const group = new THREE.Group();
    const wallGeos = [];
    const revealGeos = [];
    const darkGeos = [];
    const amberGeos = [];
    const honeyGeos = [];
    const peachGeos = [];
    const roofGeos = [];
    const hvacGeos = [];
    const metalGeos = [];

    const podiumH = 4.0;
    this._addBox(wallGeos, c.w, podiumH, c.l, 0, podiumH / 2, 0);

    const colsX = Math.max(3, Math.round(c.w / 4.2));
    const colsZ = Math.max(3, Math.round(c.l / 4.2));
    this._add3DWindowGrid({
      wallGeos, revealGeos, darkGeos,
      litBuckets: [amberGeos, honeyGeos, peachGeos],
      w: c.w, l: c.l,
      yStart: podiumH, yEnd: c.h,
      colsX, colsZ,
      floorH: 3.5,
      pierW: 0.82,
      spandrelH: 0.78,
      recess: 0.30,
      litProb: 0.30,
      seed: 500 + idx * 57
    });

    // Subtle window-mounted AC boxes on occasional side walls (adds miniature realism)
    if (idx % 2 === 0) {
      this._addBox(hvacGeos, 0.55, 0.42, 0.75, c.w / 2 + 0.12, podiumH + 2.4, c.l * 0.22);
      this._addBox(hvacGeos, 0.55, 0.42, 0.75, -c.w / 2 - 0.12, podiumH + 5.8, -c.l * 0.18);
    }

    this._addCleanRoof({
      wallGeos, roofGeos, hvacGeos, metalGeos,
      w: c.w, l: c.l, topY: c.h, seed: idx,
      addWaterTower: idx % 5 === 1
    });

    // Ground-floor warm illuminated storefront facing the adjacent avenue
    let frontSide = '+X';
    if (c.x === 65) frontSide = '-X';
    else if (c.x === -120) frontSide = '-X';
    else if (c.x === -170) frontSide = '+X';

    const awningColors = [0x9e2a2b, 0x22577a, 0x386641, 0x9c6644, 0x5c374c];
    const localEntryOffset = this._buildStorefrontFace(group, {
      side: frontSide,
      w: c.w,
      l: c.l,
      podiumH,
      style: 'retail',
      accentColor: awningColors[idx % awningColors.length],
      wallColor: c.col
    });

    const wallMat = this._getSolidMat(c.col, 0.84, 0.04, this.assets.masonryMaps.albedoMap);

    this._commitBucket(group, wallGeos, wallMat, true, true);
    this._commitBucket(group, revealGeos, this.darkSlateMat, false, true);
    this._commitBucket(group, darkGeos, this.darkGlassMat, false, true);
    this._commitBucket(group, amberGeos, this.warmAmberMat, false, true);
    this._commitBucket(group, honeyGeos, this.warmHoneyMat, false, true);
    this._commitBucket(group, peachGeos, this.warmPeachMat, false, true);
    this._commitBucket(group, roofGeos, this.roofDeckMat, false, true);
    this._commitBucket(group, hvacGeos, this.hvacMat, false, true);
    this._commitBucket(group, metalGeos, this.steelLightMat, false, true);

    group.position.set(c.x, 0, c.z);
    return {
      group,
      entryPos: new THREE.Vector3(c.x + localEntryOffset.x, localEntryOffset.y, c.z + localEntryOffset.z)
    };
  }

  // ─── 4. EXPOSED CONCRETE CONSTRUCTION TOWER + LATTICE TOWER CRANE ──────────
  buildConstructionSite(cfg, { windowMaterials, storefrontMaterials }) {
    this._registerSharedWindowMats(windowMaterials, storefrontMaterials);
    const group = new THREE.Group();
    const concreteGeos = [];
    const columnGeos = [];
    const craneSteelGeos = [];
    const craneCabGeos = [];

    const floors = 7;
    const floorH = 3.8;
    const w = cfg.w || 18;
    const l = cfg.l || 20;

    // Stacked open concrete floor slabs with subtle perimeter step & elevator shaft core
    for (let f = 0; f <= floors; f++) {
      const y = f * floorH;
      this._addBox(concreteGeos, w, 0.42, l, 0, y + 0.21, 0);
    }

    // Core elevator shaft & perimeter structural columns
    const totalH = floors * floorH;
    this._addBox(concreteGeos, w * 0.28, totalH + 2.4, l * 0.28, 0, (totalH + 2.4) / 2, 0);
    for (const sx of [-1, 0, 1]) {
      for (const sz of [-1, 0, 1]) {
        if (sx === 0 && sz === 0) continue;
        this._addBox(columnGeos, 0.72, totalH, 0.72, sx * (w * 0.44), totalH / 2, sz * (l * 0.44));
      }
    }

    // Tall Lattice Tower Crane flanking the corner facing Collins Ave
    const cx = -w * 0.56;
    const cz = l * 0.38;
    const mastH = totalH + 14;
    const mastW = 1.6;
    for (const mx of [-mastW / 2, mastW / 2]) {
      for (const mz of [-mastW / 2, mastW / 2]) {
        this._addBox(craneSteelGeos, 0.16, mastH, 0.16, cx + mx, mastH / 2, cz + mz);
      }
    }
    // Horizontal & diagonal lattice cross-ties up the mast
    for (let y = 2.0; y < mastH - 1; y += 2.6) {
      this._addBox(craneSteelGeos, mastW, 0.12, mastW, cx, y, cz);
    }

    // Horizontal Boom Jib + Counterweight Arm + Hanging Hook Cable
    const jibY = mastH - 0.6;
    this._addBox(craneSteelGeos, 24.0, 0.85, 1.3, cx + 6.5, jibY, cz);
    this._addBox(concreteGeos, 3.2, 1.4, 1.6, cx - 4.8, jibY - 0.1, cz); // Counterweight block
    this._addCyl(columnGeos, 0.06, 0.06, 12.0, 6, cx + 13.5, jibY - 6.0, cz); // Hoist cable
    this._addBox(concreteGeos, 1.8, 0.6, 1.4, cx + 13.5, jibY - 12.2, cz); // Suspended beam load

    // Warm Glowing Amber Operator Cab
    this._addBox(craneCabGeos, 1.7, 1.9, 1.7, cx + 1.3, jibY - 0.6, cz + 0.9);

    this._commitBucket(group, concreteGeos, this.concreteRawMat, true, true);
    this._commitBucket(group, columnGeos, this.charcoalFrameMat, true, true);
    this._commitBucket(group, craneSteelGeos, this.craneYellowMat, true, true);
    this._commitBucket(group, craneCabGeos, this.warmAmberMat, false, false);

    group.position.set(cfg.x, 0, cfg.z);
    return {
      group,
      entryPos: new THREE.Vector3(cfg.x - w * 0.55, 2.5, cfg.z)
    };
  }

  _createArchitecturalSign(text, neonColor, neonMaterials) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0c111a';
    ctx.fillRect(0, 0, 512, 128);

    const hexStr = `#${neonColor.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = hexStr;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.font = '800 34px "Montserrat", -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hexStr;
    ctx.fillText(text, 256, 64);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9 });
    neonMaterials.push(mat);
    return new THREE.Mesh(new THREE.PlaneGeometry(12, 2.8), mat);
  }
}
