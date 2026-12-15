import * as THREE from 'three';
import { Props } from './Props.js';
import { AmbientProps } from './AmbientProps.js';
import { TextureGenerator } from './TextureGenerator.js';
import { InstancedPropsManager } from './InstancedPropsManager.js';
import { SectorManager } from './SectorManager.js';
import { BuildingGenerator } from './BuildingGenerator.js';
import { mergeStaticGroupByMaterial } from '../utils/BatchUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Coastal Metropolis City Builder
 * Multi-material architectural buildings (concrete, masonry, metal, recessed glass),
 * segmented city-block sidewalks with corner curb returns and tactile ADA ramps,
 * weathered road surfaces with crisp markings, detailed street furniture,
 * and pooled local nighttime illumination.
 */
export class CityBuilder {
  constructor(scene, physicsWorld, roadNetwork, signalSystem = null) {
    this.scene = scene;
    this.physics = physicsWorld;
    this.roads = roadNetwork;
    this.signalSystem = signalSystem;

    this.instancedProps = new InstancedPropsManager(this.scene);
    this.sectorManager = new SectorManager(this.scene);

    this.neonMaterials = [];
    this.streetLights = [];
    this.trafficLights = [];
    this.explosivePumps = [];
    this.hydrants = [];
    this.windowMaterials = [];
    this.storefrontMaterials = [];
    this.beaconMeshes = [];
    this.localLightAnchors = [];
    this.lightPool = [];

    // 1. Procedural PBR Texture Maps & Multi-Variant Facade Assets
    this.towerVariants = [0, 1, 2, 3].map(v => TextureGenerator.createCurtainWallMaps('tower', v));
    this.hotelVariants = [0, 1, 2, 3].map(v => TextureGenerator.createCurtainWallMaps('hotel', v));
    this.towerMaps = this.towerVariants[0];
    this.hotelMaps = this.hotelVariants[0];

    this.asphaltMaps = TextureGenerator.createAsphaltMaps();
    this.concreteMaps = TextureGenerator.createConcreteMaps();
    this.urbanPavingMaps = TextureGenerator.createUrbanPavingMaps();
    this.concreteFacadeMaps = TextureGenerator.createFacadeConcreteMaps();
    this.masonryMaps = TextureGenerator.createMasonryMaps();
    this.metalMaps = TextureGenerator.createMetalCladdingMaps();
    this.storefrontMaps = TextureGenerator.createStorefrontMaps();
    this.sandMaps = TextureGenerator.createSandMaps();
    this.boardwalkMaps = TextureGenerator.createBoardwalkMaps();

    this.urbanPavingMaps.albedoMap.repeat.set(48, 48);
    this.urbanPavingMaps.normalMap.repeat.set(48, 48);

    this.concreteMaps.albedoMap.repeat.set(22, 22);
    this.concreteMaps.normalMap.repeat.set(22, 22);

    this.concreteFacadeMaps.albedoMap.repeat.set(3, 3);
    this.concreteFacadeMaps.normalMap.repeat.set(3, 3);
    this.masonryMaps.albedoMap.repeat.set(3, 3);
    this.masonryMaps.normalMap.repeat.set(3, 3);
    this.metalMaps.albedoMap.repeat.set(3, 3);
    this.metalMaps.normalMap.repeat.set(3, 3);

    this.sandMaps.albedoMap.repeat.set(25, 50);
    this.sandMaps.normalMap.repeat.set(25, 50);

    this.boardwalkMaps.albedoMap.repeat.set(1, 24);
    this.boardwalkMaps.normalMap.repeat.set(1, 24);

    this.buildingGen = new BuildingGenerator({
      towerVariants: this.towerVariants,
      hotelVariants: this.hotelVariants,
      concreteFacadeMaps: this.concreteFacadeMaps,
      masonryMaps: this.masonryMaps,
      metalMaps: this.metalMaps,
      storefrontMaps: this.storefrontMaps
    });

    // Avenue and cross-street geometry constants
    this.nsAvenues = [
      { x: -140, halfW: 11 },
      { x: -40, halfW: 10 },
      { x: 40, halfW: 10 },
      { x: 120, halfW: 9 }
    ];
    this.ewStreets = [-260, -130, 0, 130, 260];
    this.ewHalfW = 9;
    this.sidewalkW = 5.5;
  }

  build() {
    this.createGround();
    this.createRoadGrid();
    this.createRoadMarkings();
    this.createCurbsAndDrainage();
    this.createBeachDistrict();
    this.createArtDecoStrip();
    this.createDowntownSkyscrapers();
    this.createElevatedHighway();
    this.createGasStation();
    this.createIndustrialDocks();
    this.createStreetFurniture();
    this.createAmbientStreetActivity();
    this.createSmallBuildings();
    this.createDistantSkyline();
    this.setupDynamicLightPool();

    // Finalize GPU Batched InstancedMesh buffers (including ground illumination pools)
    this.instancedProps.build();
  }

  // Computes segmented Z ranges between E-W streets (never crossing asphalt intersections)
  _getNSBlockRanges() {
    const bounds = [-350];
    this.ewStreets.forEach(ez => {
      bounds.push(ez - this.ewHalfW, ez + this.ewHalfW);
    });
    bounds.push(350);
    const ranges = [];
    for (let i = 0; i < bounds.length; i += 2) {
      ranges.push([bounds[i], bounds[i + 1]]);
    }
    return ranges;
  }

  // Computes segmented X ranges between N-S avenues' sidewalks
  _getEWBlockRanges(includeSidewalkWidth = true) {
    const pad = includeSidewalkWidth ? this.sidewalkW : 0;
    const bounds = [-180];
    this.nsAvenues.forEach(av => {
      bounds.push(av.x - av.halfW - pad, av.x + av.halfW + pad);
    });
    bounds.push(140);
    const ranges = [];
    for (let i = 0; i < bounds.length; i += 2) {
      if (bounds[i + 1] - bounds[i] > 2) {
        ranges.push([bounds[i], bounds[i + 1]]);
      }
    }
    return ranges;
  }

  // ─── 1. URBAN PAVING GROUND, SEGMENTED SIDEWALKS & BEACH SURFACE ───────────
  createGround() {
    // City Urban Stone Block Paving Ground (distinct from dark road asphalt)
    const cityGeo = new THREE.PlaneGeometry(850, 850);
    cityGeo.rotateX(-Math.PI / 2);
    const cityMat = new THREE.MeshStandardMaterial({
      map: this.urbanPavingMaps.albedoMap,
      normalMap: this.urbanPavingMaps.normalMap,
      roughness: 0.88,
      metalness: 0.04
    });
    const cityGround = new THREE.Mesh(cityGeo, cityMat);
    cityGround.receiveShadow = true;
    this.scene.add(cityGround);

    // Segmented City-Block Sidewalks (N-S, E-W & Corner Returns — cleanly framing every block)
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.concreteMaps.albedoMap,
      normalMap: this.concreteMaps.normalMap,
      roughness: 0.78,
      metalness: 0.04
    });

    const swGeos = [];
    const nsRanges = this._getNSBlockRanges();
    const ewRanges = this._getEWBlockRanges(true);
    const sw = this.sidewalkW;

    // 1. N-S Avenue Sidewalk Strips per city block
    this.nsAvenues.forEach(av => {
      nsRanges.forEach(([z0, z1]) => {
        const len = z1 - z0;
        const cz = (z0 + z1) / 2;
        for (const side of [-1, 1]) {
          const cx = av.x + side * (av.halfW + sw / 2);
          const g = new THREE.BoxGeometry(sw, 0.14, len);
          g.translate(cx, 0.07, cz);
          swGeos.push(g);
        }
      });
    });

    // 2. E-W Cross-Street Sidewalk Strips strictly between avenues
    this.ewStreets.forEach(ez => {
      ewRanges.forEach(([x0, x1]) => {
        const len = x1 - x0;
        const cx = (x0 + x1) / 2;
        for (const side of [-1, 1]) {
          const cz = ez + side * (this.ewHalfW + sw / 2);
          const g = new THREE.BoxGeometry(len, 0.14, sw);
          g.translate(cx, 0.07, cz);
          swGeos.push(g);
        }
      });
    });

    if (swGeos.length > 0) {
      const mergedSw = mergeGeometries(swGeos, false);
      swGeos.forEach(g => g.dispose());
      const swMesh = new THREE.Mesh(mergedSw, sidewalkMat);
      swMesh.receiveShadow = true;
      this.scene.add(swMesh);
    }

    // Dry Sandy Beach (starts east of boardwalk at x: 148, spans to x: 430)
    const sandGeo = new THREE.PlaneGeometry(282, 820);
    sandGeo.rotateX(-Math.PI / 2);
    const sandMat = new THREE.MeshStandardMaterial({
      map: this.sandMaps.albedoMap,
      normalMap: this.sandMaps.normalMap,
      roughness: 0.94,
      metalness: 0.02
    });
    const sandMesh = new THREE.Mesh(sandGeo, sandMat);
    sandMesh.position.set(289, 0.012, 0);
    sandMesh.receiveShadow = true;
    this.scene.add(sandMesh);

    // Wet Sand Shoreline Band (Glistening low-tide transition near ocean, x: 430 to 460)
    const wetSandGeo = new THREE.PlaneGeometry(30, 820);
    wetSandGeo.rotateX(-Math.PI / 2);
    const wetSandMat = new THREE.MeshStandardMaterial({
      map: this.sandMaps.albedoMap,
      normalMap: this.sandMaps.normalMap,
      color: 0x8a6d45,
      roughness: 0.22,
      metalness: 0.35,
      envMapIntensity: 1.5
    });
    const wetSandMesh = new THREE.Mesh(wetSandGeo, wetSandMat);
    wetSandMesh.position.set(445, 0.014, 0);
    wetSandMesh.receiveShadow = true;
    this.scene.add(wetSandMesh);
  }

  // ─── 2. 3D CURBS, ADA TACTILE CURB RAMPS, CATCH BASINS & MANHOLES ──────────
  createCurbsAndDrainage() {
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x828a96,
      normalMap: this.concreteMaps.normalMap,
      roughness: 0.72,
      metalness: 0.08
    });
    const cornerPaintMat = new THREE.MeshStandardMaterial({
      color: 0xc99326, // Subtle weathered yellow no-parking curb return accent
      roughness: 0.72
    });
    const tactileMat = new THREE.MeshStandardMaterial({
      color: 0xc8a142, // ADA tactile truncated-dome curb ramp pad
      roughness: 0.82
    });
    const grateMat = new THREE.MeshStandardMaterial({
      color: 0x22252a,
      metalness: 0.88,
      roughness: 0.44
    });
    const manholeMat = new THREE.MeshStandardMaterial({
      color: 0x2c2f34,
      metalness: 0.85,
      roughness: 0.46
    });

    const curbGeos = [];
    const cornerPaintGeos = [];
    const tactileGeos = [];
    const grateGeos = [];
    const manholeGeos = [];

    const nsRanges = this._getNSBlockRanges();
    const ewCurbRanges = this._getEWBlockRanges(false);

    // 1. N-S Curbs + Storm Drain Catch Basins along every block (cleanly broken at intersections)
    this.nsAvenues.forEach(av => {
      nsRanges.forEach(([z0, z1]) => {
        const len = z1 - z0;
        const cz = (z0 + z1) / 2;
        for (const side of [-1, 1]) {
          const cx = av.x + side * av.halfW;
          const curbG = new THREE.BoxGeometry(0.32, 0.16, len);
          curbG.translate(cx, 0.08, cz);
          curbGeos.push(curbG);

          // Yellow corner curb paint accents near intersection ends
          if (len > 30) {
            for (const endZ of [z0 + 2.0, z1 - 2.0]) {
              const pG = new THREE.BoxGeometry(0.34, 0.165, 3.6);
              pG.translate(cx, 0.082, endZ);
              cornerPaintGeos.push(pG);
            }
          }

          // Recessed slotted catch-basin storm drain grates along gutter
          for (let z = z0 + 18; z <= z1 - 18; z += 48) {
            const frameG = new THREE.BoxGeometry(0.95, 0.02, 1.35);
            frameG.translate(cx - side * 0.62, 0.022, z);
            grateGeos.push(frameG);
          }
        }
      });
    });

    // 2. E-W Curbs along cross-street blocks (flush to N-S curb corners) + Tactile ADA Curb Ramps
    this.ewStreets.forEach(ez => {
      ewCurbRanges.forEach(([x0, x1]) => {
        const len = x1 - x0;
        const cx = (x0 + x1) / 2;
        for (const side of [-1, 1]) {
          const cz = ez + side * this.ewHalfW;
          const curbG = new THREE.BoxGeometry(len, 0.16, 0.32);
          curbG.translate(cx, 0.08, cz);
          curbGeos.push(curbG);
        }
      });

      // ADA Tactile Curb Ramps + Corner Grates at each intersection
      this.nsAvenues.forEach(av => {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const cornerX = av.x + sx * (av.halfW + 1.8);
            const cornerZ = ez + sz * (this.ewHalfW + 1.8);

            const rampNS = new THREE.BoxGeometry(2.2, 0.07, 1.2);
            rampNS.rotateX(-sz * 0.09);
            rampNS.translate(cornerX, 0.085, ez + sz * (this.ewHalfW + 0.65));
            tactileGeos.push(rampNS);

            const rampEW = new THREE.BoxGeometry(1.2, 0.07, 2.2);
            rampEW.rotateZ(sx * 0.09);
            rampEW.translate(av.x + sx * (av.halfW + 0.65), 0.085, cornerZ);
            tactileGeos.push(rampEW);
          }
        }
      });
    });

    // 3. Detailed Manhole Covers with Raised Iron Rim Rings along avenues
    this.nsAvenues.forEach(av => {
      for (let z = -310; z <= 310; z += 75) {
        if (this.ewStreets.some(ez => Math.abs(z - ez) < 13)) continue;
        const mx = av.x + 4.0;
        const collar = new THREE.CylinderGeometry(0.68, 0.72, 0.022, 16);
        collar.translate(mx, 0.021, z);
        const lid = new THREE.CylinderGeometry(0.56, 0.56, 0.028, 16);
        lid.translate(mx, 0.023, z);
        manholeGeos.push(collar, lid);
      }
    });

    if (curbGeos.length > 0) {
      const m = new THREE.Mesh(mergeGeometries(curbGeos, false), curbMat);
      curbGeos.forEach(g => g.dispose());
      m.receiveShadow = true;
      this.scene.add(m);
    }
    if (cornerPaintGeos.length > 0) {
      const m = new THREE.Mesh(mergeGeometries(cornerPaintGeos, false), cornerPaintMat);
      cornerPaintGeos.forEach(g => g.dispose());
      m.receiveShadow = true;
      this.scene.add(m);
    }
    if (tactileGeos.length > 0) {
      const m = new THREE.Mesh(mergeGeometries(tactileGeos, false), tactileMat);
      tactileGeos.forEach(g => g.dispose());
      m.receiveShadow = true;
      this.scene.add(m);
    }
    if (grateGeos.length > 0) {
      const m = new THREE.Mesh(mergeGeometries(grateGeos, false), grateMat);
      grateGeos.forEach(g => g.dispose());
      this.scene.add(m);
    }
    if (manholeGeos.length > 0) {
      const m = new THREE.Mesh(mergeGeometries(manholeGeos, false), manholeMat);
      manholeGeos.forEach(g => g.dispose());
      this.scene.add(m);
    }
  }

  // ─── 3. CRISP ROAD MARKINGS, STOP BARS, LANE ARROWS & ZEBRA CROSSINGS ───────
  createRoadMarkings() {
    // Crisp thermoplastic road paint contrasting cleanly with satin dark asphalt
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      roughness: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4
    });
    const yelMat = new THREE.MeshStandardMaterial({
      color: 0xdca828,
      roughness: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4
    });

    const yellowGeos = [];
    const whiteGeos = [];

    const addMark = (arr, w, l, x, z, y = 0.025, rotY = 0) => {
      const g = new THREE.PlaneGeometry(w, l);
      g.rotateX(-Math.PI / 2);
      if (rotY) g.rotateY(rotY);
      g.translate(x, y, z);
      arr.push(g);
    };

    const addLaneArrow = (x, z, rotY) => {
      // Stem + arrowhead chevron
      const stem = new THREE.PlaneGeometry(0.28, 2.2);
      stem.rotateX(-Math.PI / 2);
      stem.translate(0, 0, 0.4);
      const tipL = new THREE.PlaneGeometry(0.28, 1.0);
      tipL.rotateX(-Math.PI / 2);
      tipL.rotateY(0.65);
      tipL.translate(-0.26, 0, -0.8);
      const tipR = new THREE.PlaneGeometry(0.28, 1.0);
      tipR.rotateX(-Math.PI / 2);
      tipR.rotateY(-0.65);
      tipR.translate(0.26, 0, -0.8);
      [stem, tipL, tipR].forEach(g => {
        if (rotY) g.rotateY(rotY);
        g.translate(x, 0.026, z);
        whiteGeos.push(g);
      });
    };

    const nsRanges = this._getNSBlockRanges();
    const ewRoadRanges = this._getEWBlockRanges(false);

    // 1. N-S Avenues: Double Yellow Centerlines, Dashed Lane Dividers & Solid Edge Lines
    this.nsAvenues.forEach(av => {
      nsRanges.forEach(([z0, z1]) => {
        const len = z1 - z0;
        const cz = (z0 + z1) / 2;
        if (len < 6) return;

        // Solid Double Yellow Centerline
        addMark(yellowGeos, 0.16, len - 2, av.x - 0.16, cz);
        addMark(yellowGeos, 0.16, len - 2, av.x + 0.16, cz);

        // Outer Solid White Road Edge Guides
        addMark(whiteGeos, 0.18, len - 2, av.x - av.halfW + 0.5, cz);
        addMark(whiteGeos, 0.18, len - 2, av.x + av.halfW - 0.5, cz);

        // Dashed White Lane Dividers (for multi-lane feel)
        for (let z = z0 + 6; z < z1 - 6; z += 7.5) {
          addMark(whiteGeos, 0.15, 3.0, av.x - av.halfW * 0.5, z);
          addMark(whiteGeos, 0.15, 3.0, av.x + av.halfW * 0.5, z);
        }
      });
    });

    // 2. E-W Cross Streets: Double Yellow Centerlines, Edge Lines & Dashed Dividers
    this.ewStreets.forEach(ez => {
      ewRoadRanges.forEach(([x0, x1]) => {
        const len = x1 - x0;
        const cx = (x0 + x1) / 2;
        if (len < 6) return;

        addMark(yellowGeos, len - 2, 0.15, cx, ez - 0.15);
        addMark(yellowGeos, len - 2, 0.15, cx, ez + 0.15);

        addMark(whiteGeos, len - 2, 0.18, cx, ez - this.ewHalfW + 0.5);
        addMark(whiteGeos, len - 2, 0.18, cx, ez + this.ewHalfW - 0.5);

        for (let x = x0 + 6; x < x1 - 6; x += 7.5) {
          addMark(whiteGeos, 3.0, 0.14, x, ez - 4.4);
          addMark(whiteGeos, 3.0, 0.14, x, ez + 4.4);
        }
      });
    });

    // 3. Intersection Zebra Crossings, Stop Bars & Approach Arrows
    this.nsAvenues.forEach(av => {
      this.ewStreets.forEach(ez => {
        const halfA = av.halfW;
        const halfE = this.ewHalfW;

        // North & South Crisp Zebra Crossings across N-S Avenue
        for (let s = -halfA + 1.6; s <= halfA - 1.6; s += 1.85) {
          addMark(whiteGeos, 0.92, 3.0, av.x + s, ez + halfE + 1.6, 0.026);
          addMark(whiteGeos, 0.92, 3.0, av.x + s, ez - halfE - 1.6, 0.026);
        }
        // East & West Crisp Zebra Crossings across E-W Street
        for (let s = -halfE + 1.6; s <= halfE - 1.6; s += 1.85) {
          addMark(whiteGeos, 3.0, 0.92, av.x + halfA + 1.6, ez + s, 0.026);
          addMark(whiteGeos, 3.0, 0.92, av.x - halfA - 1.6, ez + s, 0.026);
        }

        // White Stop Bars ahead of Crosswalks (on approaching half of each street)
        addMark(whiteGeos, halfA - 1.0, 0.5, av.x + halfA * 0.5, ez + halfE + 3.8, 0.026);
        addMark(whiteGeos, halfA - 1.0, 0.5, av.x - halfA * 0.5, ez - halfE - 3.8, 0.026);
        addMark(whiteGeos, 0.5, halfE - 1.0, av.x - halfA - 3.8, ez + halfE * 0.5, 0.026);
        if (av.x < 120) {
          addMark(whiteGeos, 0.5, halfE - 1.0, av.x + halfA + 3.8, ez - halfE * 0.5, 0.026);
        }

        // Approach Directional Lane Arrows
        addLaneArrow(av.x + halfA * 0.48, ez + halfE + 9.5, 0);
        addLaneArrow(av.x - halfA * 0.48, ez - halfE - 9.5, Math.PI);
        addLaneArrow(av.x - halfA - 9.5, ez + halfE * 0.48, -Math.PI / 2);
        if (av.x < 120) {
          addLaneArrow(av.x + halfA + 9.5, ez - halfE * 0.48, Math.PI / 2);
        }
      });
    });

    if (yellowGeos.length > 0) {
      const yellowMesh = new THREE.Mesh(mergeGeometries(yellowGeos, false), yelMat);
      yellowGeos.forEach(g => g.dispose());
      this.scene.add(yellowMesh);
    }

    if (whiteGeos.length > 0) {
      const whiteMesh = new THREE.Mesh(mergeGeometries(whiteGeos, false), dashMat);
      whiteGeos.forEach(g => g.dispose());
      this.scene.add(whiteMesh);
    }
  }

  createRoadGrid() {
    this.roads.createRoadSegment(120, -350, 120, 350, 18);
    this.roads.createRoadSegment(40, -350, 40, 350, 20);
    this.roads.createRoadSegment(-40, -350, -40, 350, 20);
    this.roads.createRoadSegment(-140, -350, -140, 350, 22);

    this.ewStreets.forEach(z => {
      this.roads.createRoadSegment(-180, z, 140, z, 18);
      this.nsAvenues.forEach(av => {
        this.roads.createIntersection(av.x, z, Math.max(20, av.halfW * 2));
      });
    });

    this.roads.finalize();
  }

  // ─── 4. HIGH-END BEACH DISTRICT & MIAMI BOARDWALK ───────────────────────────
  createBeachDistrict() {
    const bwalkMat = new THREE.MeshStandardMaterial({
      map: this.boardwalkMaps.albedoMap,
      normalMap: this.boardwalkMaps.normalMap,
      roughness: 0.78,
      metalness: 0.06
    });

    const bwalk = new THREE.Mesh(new THREE.BoxGeometry(10, 0.28, 710), bwalkMat);
    bwalk.position.set(142, 0.14, 0);
    bwalk.receiveShadow = true;
    bwalk.castShadow = false;
    this.scene.add(bwalk);

    for (let z = -340; z <= 340; z += 24) {
      for (let bx of [137.4, 146.6]) {
        this.instancedProps.addBollard(bx, 0, z);
      }
    }

    for (let z = -340; z <= 340; z += 18) {
      const p1X = 136.0;
      const p1Z = z + (Math.sin(z * 0.1) * 1.5);
      const h1 = 12.0 + (Math.cos(z * 0.2) * 1.5);
      this.instancedProps.addPalm(p1X, 0, p1Z, h1, Math.random() * Math.PI * 2);
      this.physics.createBuildingCollider(p1X, p1Z, 0.9, 0.9, 12);

      const p2X = 147.5;
      const p2Z = z + 9 + (Math.sin(z * 0.15) * 1.5);
      const nearContact = Math.hypot(p2X - 155, p2Z - (-115)) < 11.5;
      const nearBlogs = Math.hypot(p2X - 160, p2Z - 25) < 16.5;
      if (!nearContact && !nearBlogs) {
        const h2 = 13.5 + (Math.sin(z * 0.25) * 1.5);
        this.instancedProps.addPalm(p2X, 0, p2Z, h2, Math.random() * Math.PI * 2);
        this.physics.createBuildingCollider(p2X, p2Z, 0.9, 0.9, 13);
      }
    }

    const towerConfigs = [
      { z: -220, color: 0x00bcd4, roofColor: 0xff4081 },
      { z: -80, color: 0xff3d00, roofColor: 0xffeb3b },
      { z: 60, color: 0x4caf50, roofColor: 0x29b6f6 },
      { z: 200, color: 0xab47bc, roofColor: 0xffa726 }
    ];
    towerConfigs.forEach(cfg => {
      const tower = this.createArchitecturalLifeguardTower(cfg.color, cfg.roofColor);
      tower.position.set(230, 0, cfg.z);
      mergeStaticGroupByMaterial(tower);
      this.scene.add(tower);
      this.physics.createBuildingCollider(230, cfg.z, 6, 6, 8);
    });

    for (let z = -300; z <= 300; z += 48) {
      const cabZ = z + 12;
      const overlapsViewpoint = cabZ >= -62 && cabZ <= -28;
      if (!overlapsViewpoint) {
        const cabana = this.createBeachCabana();
        cabana.position.set(175, 0, cabZ);
        mergeStaticGroupByMaterial(cabana);
        this.sectorManager.addDetail('beach', cabana);
      }

      for (let i = 0; i < 3; i++) {
        const ux = 195 + i * 14;
        const uz = z + (i - 1) * 8;
        this.instancedProps.addLounger(ux, 0, uz, 0);
        this.instancedProps.addParasol(ux - 1.2, 0, uz, 0);
      }
    }

    this.createVolleyballCourt(195, 110);
  }

  createArchitecturalLifeguardTower(primaryColor, accentColor) {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.85 });
    const primMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.45, metalness: 0.1 });
    const accMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.4, metalness: 0.1 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.5 });

    for (const dx of [-2.0, 2.0]) {
      for (const dz of [-2.0, 2.0]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 8), woodMat);
        pole.position.set(dx, 1.7, dz);
        group.add(pole);
      }
    }

    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, 5.2), primMat);
    deck.position.y = 3.4;
    group.add(deck);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6 });
    const railF = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.8, 0.08), railMat);
    railF.position.set(0, 3.9, 2.55);
    const railB = railF.clone();
    railB.position.z = -2.55;
    group.add(railF, railB);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.8, 3.6), whiteMat);
    cabin.position.y = 4.9;
    cabin.castShadow = false;
    group.add(cabin);

    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.1, metalness: 0.9 });
    const winF = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.0, 0.05), glassMat);
    winF.position.set(0, 5.2, 1.82);
    group.add(winF);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 5.4), accMat);
    roof.position.set(0, 6.4, 0.3);
    roof.rotation.x = -0.12;
    group.add(roof);

    const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.15, 4.4), woodMat);
    ramp.position.set(0, 1.7, 3.8);
    ramp.rotation.x = 0.55;
    group.add(ramp);

    return group;
  }

  createBeachCabana() {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 });
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.7, side: THREE.DoubleSide });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 4.2), woodMat);
    deck.position.y = 0.15;
    group.add(deck);

    for (let x of [-1.9, 1.9]) {
      for (let z of [-1.9, 1.9]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.18), woodMat);
        post.position.set(x, 1.5, z);
        group.add(post);
      }
    }

    const canopy = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.1, 4), canvasMat);
    canopy.position.y = 3.3;
    canopy.rotation.y = Math.PI / 4;
    group.add(canopy);

    return group;
  }

  createVolleyballCourt(x, z) {
    const group = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf57c00, metalness: 0.8 });
    const netMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });

    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8), postMat);
    p1.position.set(-4.5, 1.4, 0);
    const p2 = p1.clone();
    p2.position.x = 4.5;

    const net = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.8, 0.04), netMat);
    net.position.set(0, 2.0, 0);
    group.add(p1, p2, net);

    group.position.set(x, 0, z);
    mergeStaticGroupByMaterial(group);
    this.scene.add(group);
  }

  // ─── 5. OCEAN DRIVE ART DECO & DIORAMA SKYLINE STRIP ────────────────────────
  createArtDecoStrip() {
    const hotels = [
      { name: 'THE PINK FLAMINGO', color: 0x9e4d32, neon: 0xff9d5c, height: 28, z: -300 },
      { name: 'OCEAN ROYALE GRAND', color: 0x26414f, neon: 0x35f2c8, height: 34, z: -200 },
      { name: 'PROFESSIONAL HEADQUARTERS', color: 0xcfd8e3, neon: 0x45f2ff, height: 38, z: -50 },
      { name: 'VICE PALACE RESORT', color: 0x1b2838, neon: 0x35f2ff, height: 38, z: 60 },
      { name: 'SUNSET HORIZON', color: 0x6f455b, neon: 0xffb36b, height: 32, z: 190 },
      { name: 'LEONIDA DREAMS', color: 0x738b66, neon: 0xffd166, height: 36, z: 310 }
    ];

    const artDecoGroup = new THREE.Group();
    hotels.forEach((h, idx) => {
      const { group, entryPos } = this.buildingGen.buildArtDecoHotel(h, idx, {
        windowMaterials: this.windowMaterials,
        storefrontMaterials: this.storefrontMaterials,
        neonMaterials: this.neonMaterials
      });

      artDecoGroup.add(group);
      this.physics.createBuildingCollider(95, h.z, 26, 34, h.height + 8);

      // Record storefront entrance anchor for pooled night lighting + ground wash
      this.localLightAnchors.push({ x: entryPos.x, y: entryPos.y, z: entryPos.z, color: 0xffd296, baseIntensity: 1.5 });
      this.instancedProps.addStorefrontLightPool(entryPos.x, 0, entryPos.z);

      // Sidewalk Palm with Cast-Iron Tree Grate & Planter
      this.instancedProps.addPalm(109.2, 0, h.z + 10, 12 + (Math.random() - 0.5) * 2.5, Math.random() * Math.PI * 2);
      this.instancedProps.addTreeGrate(109.2, 0.145, h.z + 10);
      this.physics.createBuildingCollider(109.2, h.z + 10, 0.9, 0.9, 12);
    });
    mergeStaticGroupByMaterial(artDecoGroup);
    this.scene.add(artDecoGroup);
  }

  // ─── 6. DOWNTOWN CONTEMPORARY SKYSCRAPERS ───────────────────────────────────
  createDowntownSkyscrapers() {
    const towers = [
      { id: 'lumina', name: 'LUMINA MARINA TOWER', x: 0, z: -200, w: 32, l: 32, h: 140, col: 0xa2c8e8, brand: 'SPRUNK' },
      { id: 'apex', name: 'APEX FINANCIAL CENTER', x: -80, z: -200, w: 38, l: 32, h: 115, col: 0x9aa9b8, brand: 'AMMU-NATION' },
      { id: 'whiz', name: 'WHIZ TELECOM TOWER', x: -80, z: 60, w: 32, l: 38, h: 120, col: 0xd4be9c, brand: 'WHIZ MOBILE' },
      { id: 'leonida', name: 'LEONIDA GRAND PLAZA', x: 0, z: 190, w: 36, l: 34, h: 135, col: 0x9ca8d2, brand: 'LEONIDA CAPITAL' },
      { id: 'mazebank', name: 'MAZE BANK TOWER', x: -80, z: 190, w: 40, l: 36, h: 105, col: 0xb0bac4, brand: 'MAZE BANK' }
    ];

    const downtownGroup = new THREE.Group();
    towers.forEach((t, idx) => {
      const { group, entryPos } = this.buildingGen.buildSkyscraper(t, idx, {
        windowMaterials: this.windowMaterials,
        storefrontMaterials: this.storefrontMaterials,
        neonMaterials: this.neonMaterials,
        beaconMeshes: this.beaconMeshes
      });
      downtownGroup.add(group);
      this.physics.createBuildingCollider(t.x, t.z, t.w, t.l, t.h);

      this.localLightAnchors.push({ x: entryPos.x, y: entryPos.y, z: entryPos.z, color: 0xffd79e, baseIntensity: 1.6 });
      this.instancedProps.addStorefrontLightPool(entryPos.x, 0, entryPos.z);
    });
    mergeStaticGroupByMaterial(downtownGroup, new Set(this.beaconMeshes));
    this.scene.add(downtownGroup);
  }

  // ─── 7. ELEVATED HIGHWAY & OVERPASS ─────────────────────────────────────────
  createElevatedHighway() {
    const bridgeGroup = new THREE.Group();
    const deckStartZ = 250;
    const deckEndZ = 390;
    const deckLength = deckEndZ - deckStartZ;
    const deckCenterZ = (deckStartZ + deckEndZ) / 2;
    const rampLength = 36;
    const width = 22;
    const height = 8.0;

    const deckMat = new THREE.MeshStandardMaterial({
      map: this.asphaltMaps.albedoMap,
      normalMap: this.asphaltMaps.normalMap,
      roughnessMap: this.asphaltMaps.roughnessMap,
      roughness: 0.88
    });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.85, roughness: 0.3 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 1.6, deckLength), deckMat);
    deck.position.set(0, height - 0.8, deckCenterZ);
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridgeGroup.add(deck);

    for (const pz of [248, 280, 320, 360, 388]) {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, height - 0.8, 12), concreteMat);
      p1.position.set(-7, (height - 0.8) / 2, pz);
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, height - 0.8, 12), concreteMat);
      p2.position.set(7, (height - 0.8) / 2, pz);
      bridgeGroup.add(p1, p2);
      this.physics.createBuildingCollider(-7, pz, 3, 3, height - 0.8);
      this.physics.createBuildingCollider(7, pz, 3, 3, height - 0.8);
    }

    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, deckLength), railMat);
    railL.position.set(-width / 2 + 0.3, height + 0.7, deckCenterZ);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, deckLength), railMat);
    railR.position.set(width / 2 - 0.3, height + 0.7, deckCenterZ);
    bridgeGroup.add(railL, railR);
    this.physics.createBuildingCollider(-width / 2 + 0.3, deckCenterZ, 0.7, deckLength, 2.6, height - 0.6);
    this.physics.createBuildingCollider(width / 2 - 0.3, deckCenterZ, 0.7, deckLength, 2.6, height - 0.6);

    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0, 0);
    wedgeShape.lineTo(rampLength, 0);
    wedgeShape.lineTo(rampLength, height);
    wedgeShape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: width, bevelEnabled: false });
    wedgeGeo.translate(-rampLength / 2, 0, -width / 2);

    const rampHyp = Math.hypot(rampLength, height);
    const rampAngle = Math.atan2(height, rampLength);

    const southCenterZ = deckStartZ - rampLength / 2;
    const southWedge = new THREE.Mesh(wedgeGeo, concreteMat);
    southWedge.rotation.y = -Math.PI / 2;
    southWedge.position.set(0, 0, southCenterZ);
    southWedge.receiveShadow = true;
    southWedge.castShadow = true;
    bridgeGroup.add(southWedge);

    const southSurface = new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, 0.16, rampHyp), deckMat);
    southSurface.position.set(0, height / 2 - 0.04, southCenterZ);
    southSurface.rotation.x = -rampAngle;
    southSurface.receiveShadow = true;
    bridgeGroup.add(southSurface);

    for (const rx of [-width / 2 + 0.3, width / 2 - 0.3]) {
      const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, rampHyp), railMat);
      sRail.position.set(rx, height / 2 + 0.65, southCenterZ);
      sRail.rotation.x = -rampAngle;
      bridgeGroup.add(sRail);
    }

    const northCenterZ = deckEndZ + rampLength / 2;
    const northWedge = new THREE.Mesh(wedgeGeo, concreteMat);
    northWedge.rotation.y = Math.PI / 2;
    northWedge.position.set(0, 0, northCenterZ);
    northWedge.receiveShadow = true;
    northWedge.castShadow = true;
    bridgeGroup.add(northWedge);

    const northSurface = new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, 0.16, rampHyp), deckMat);
    northSurface.position.set(0, height / 2 - 0.04, northCenterZ);
    northSurface.rotation.x = rampAngle;
    northSurface.receiveShadow = true;
    bridgeGroup.add(northSurface);

    for (const rx of [-width / 2 + 0.3, width / 2 - 0.3]) {
      const nRail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, rampHyp), railMat);
      nRail.position.set(rx, height / 2 + 0.65, northCenterZ);
      nRail.rotation.x = rampAngle;
      bridgeGroup.add(nRail);
    }

    this.physics.createBuildingCollider(0, 238, width - 0.6, 24, 2.0);
    this.physics.createBuildingCollider(0, 243, width - 0.6, 14, 4.2);
    this.physics.createBuildingCollider(0, 247, width - 0.6, 6, 6.0);
    this.physics.createBuildingCollider(0, 402, width - 0.6, 24, 2.0);
    this.physics.createBuildingCollider(0, 397, width - 0.6, 14, 4.2);
    this.physics.createBuildingCollider(0, 393, width - 0.6, 6, 6.0);

    this.physics.addPlatform({
      type: 'ramp', axis: 'z', x: 0, z: southCenterZ, width, length: rampLength, startY: 0, endY: height, requireApproach: true
    });
    this.physics.addPlatform({
      type: 'box', x: 0, z: deckCenterZ, width, length: deckLength, topY: height, minCurrentY: 4.5
    });
    this.physics.addPlatform({
      type: 'ramp', axis: 'z', x: 0, z: northCenterZ, width, length: rampLength, startY: height, endY: 0, requireApproach: true
    });

    mergeStaticGroupByMaterial(bridgeGroup);
    this.scene.add(bridgeGroup);
  }

  // ─── 8. GAS STATION & INDUSTRIAL DOCKS ──────────────────────────────────────
  createGasStation() {
    const group = new THREE.Group();
    const x = -140;
    const z = 0;

    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xb82c2c, roughness: 0.42, metalness: 0.25 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(32, 1.6, 24), canopyMat);
    canopy.position.set(0, 7.5, 0);
    canopy.castShadow = true;
    group.add(canopy);

    const ronSign = this.createNeonSign('RON GASOLINE 24/7', 0xe8c547);
    ronSign.position.set(0, 7.5, 12.2);
    group.add(ronSign);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd9dce0, roughness: 0.55 });
    for (let px of [-12, 12]) {
      for (let pz of [-8, 8]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 7.5, 12), pillarMat);
        pillar.position.set(px, 3.75, pz);
        pillar.castShadow = true;
        group.add(pillar);
        this.physics.createBuildingCollider(x + px, z + pz, 1.5, 1.5, 8);
      }
    }

    const pumpGeo = new THREE.BoxGeometry(1.6, 2.8, 1.2);
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xc94242, roughness: 0.35 });
    for (let pz of [-4, 4]) {
      const pump = new THREE.Mesh(pumpGeo, pumpMat);
      pump.position.set(0, 1.4, pz);
      group.add(pump);

      this.explosivePumps.push({
        position: new THREE.Vector3(x, 1.4, z + pz),
        health: 50,
        exploded: false,
        mesh: pump
      });
      this.physics.createBuildingCollider(x, z + pz, 2, 2, 3);
    }

    const storeMat = new THREE.MeshStandardMaterial({
      color: 0xd6d8dc,
      map: this.concreteFacadeMaps.albedoMap,
      normalMap: this.concreteFacadeMaps.normalMap,
      roughness: 0.72
    });
    const store = new THREE.Mesh(new THREE.BoxGeometry(26, 6, 16), storeMat);
    store.position.set(0, 3, -22);
    store.castShadow = true;
    group.add(store);
    this.physics.createBuildingCollider(x, z - 22, 26, 16, 7);

    this.localLightAnchors.push({ x, y: 6.4, z, color: 0xffe4b5, baseIntensity: 1.5 });
    this.instancedProps.addStorefrontLightPool(x, 0, z);

    group.position.set(x, 0, z);
    mergeStaticGroupByMaterial(group, new Set(this.explosivePumps.map(p => p.mesh)));
    this.scene.add(group);
  }

  createIndustrialDocks() {
    const containerColors = [0x1c548e, 0x992828, 0x2a6632, 0xc46b18];
    const mats = containerColors.map(col => new THREE.MeshStandardMaterial({
      color: col,
      map: this.metalMaps.albedoMap,
      normalMap: this.metalMaps.normalMap,
      roughness: 0.58,
      metalness: 0.45
    }));
    const buckets = [[], [], [], []];

    for (let z = -280; z <= 280; z += 35) {
      const bIdx = Math.floor(Math.random() * containerColors.length);
      const g1 = new THREE.BoxGeometry(6, 4.5, 14);
      g1.translate(-220, 2.25, z);
      buckets[bIdx].push(g1);
      this.physics.createBuildingCollider(-220, z, 6, 14, 5);

      const g2 = new THREE.BoxGeometry(6, 4.5, 14);
      g2.translate(-220, 6.75, z);
      buckets[bIdx].push(g2);
    }

    buckets.forEach((geos, idx) => {
      if (geos.length === 0) return;
      const m = new THREE.Mesh(mergeGeometries(geos, false), mats[idx]);
      geos.forEach(g => g.dispose());
      m.castShadow = false;
      m.receiveShadow = true;
      this.scene.add(m);
    });
  }

  // ─── 9. STREET FURNITURE, COBRA LAMPS, TREE GRATES & SIGNALS ───────────────
  createStreetFurniture() {
    const nsRanges = this._getNSBlockRanges();
    const banyanGroup = new THREE.Group();

    this.nsAvenues.forEach(av => {
      nsRanges.forEach(([z0, z1]) => {
        // Place cobra-head streetlights cleanly along both sidewalks every ~48m (staggered)
        for (let z = z0 + 14; z <= z1 - 14; z += 48) {
          const isOceanDr = av.x === 120;
          const cafeZs = [-230, -170, -110, -50, 70, 190];
          const eastPropZs = [-120, -60, 40, 120, 180];
          const nearCafe = zVal => isOceanDr && cafeZs.some(cz => Math.abs(zVal - cz) < 5);
          const nearEastProp = zVal => isOceanDr && eastPropZs.some(pz => Math.abs(zVal - pz) < 5);

          // West sidewalk lamp pointing East (+X) over road
          const wx = av.x - av.halfW - 0.85;
          if (!nearCafe(z)) {
            this.instancedProps.addStreetLight(wx, 0.14, z, 0);
            this.localLightAnchors.push({ x: wx + 2.75, y: 8.8, z, color: 0xffce85, baseIntensity: 2.1 });
          }

          // East sidewalk lamp staggered +24m pointing West (-X) over road
          const ez = z + 24 <= z1 - 12 ? z + 24 : z;
          const ex = av.x + av.halfW + 0.85;
          this.instancedProps.addStreetLight(ex, 0.14, ez, Math.PI);
          this.localLightAnchors.push({ x: ex - 2.75, y: 8.8, z: ez, color: 0xffce85, baseIntensity: 2.1 });

          // Architectural Bench & Trash Bin along sidewalk edge
          const benchZ = z + 6;
          if (benchZ <= z1 - 8 && !nearEastProp(benchZ)) {
            this.instancedProps.addBench(av.x + av.halfW + 3.2, 0.14, benchZ, -Math.PI / 2);
          }
          const binZ = z + 3;
          if (binZ <= z1 - 6) {
            this.instancedProps.addTrashBin(av.x + av.halfW + 1.4, 0.14, binZ);
            if (!nearCafe(binZ)) {
              this.instancedProps.addTrashBin(av.x - av.halfW - 1.4, 0.14, binZ);
            }
          }

          // Interactive Fire Hydrants on sidewalk curb edge
          if (((Math.abs(z) + Math.abs(av.x)) % 96) < 48) {
            const hydrantMesh = Props.createFireHydrant();
            hydrantMesh.position.set(av.x + av.halfW + 0.9, 0.14, z + 11);
            mergeStaticGroupByMaterial(hydrantMesh);
            this.scene.add(hydrantMesh);

            const hydObj = {
              mesh: hydrantMesh,
              position: hydrantMesh.position.clone(),
              broken: false,
              vel: new THREE.Vector3(),
              geyserMesh: null,
              radius: 1.0,
              takeDamage: () => {
                if (!hydObj.broken) {
                  hydObj.broken = true;
                  hydObj.vel.set((Math.random() - 0.5) * 4, 9, (Math.random() - 0.5) * 4);
                }
              }
            };
            this.hydrants.push(hydObj);
          }

          // Sidewalk Trees with Cast-Iron Tree Grates
          if (av.x < -30 && ((Math.abs(z) / 48) % 2) < 1) {
            const tree = Props.createBanyanTree();
            const tx = av.x + av.halfW + 2.8;
            const tz = z + 14;
            tree.position.set(tx, 0.14, tz);
            tree.rotation.y = Math.random() * Math.PI * 2;
            banyanGroup.add(tree);
            this.instancedProps.addTreeGrate(tx, 0.145, tz);
            this.physics.createBuildingCollider(tx, tz, 1.5, 1.5, 12);
          } else if (av.x === 40) {
            const tx = av.x + av.halfW + 2.8;
            const tz = z + 12;
            this.instancedProps.addPalm(tx, 0.14, tz, 11.5, Math.random() * Math.PI * 2);
            this.instancedProps.addTreeGrate(tx, 0.145, tz);
            this.physics.createBuildingCollider(tx, tz, 0.9, 0.9, 11);
          }
        }
      });
    });

    mergeStaticGroupByMaterial(banyanGroup);
    this.scene.add(banyanGroup);

    // Corner safety bollards & Traffic Lights at intersections (batched into 8 static draw calls)
    const tlGroup = new THREE.Group();
    const nsBulbs = {
      redMat: new THREE.MeshBasicMaterial({ color: 0xff1111 }),
      yelMat: new THREE.MeshBasicMaterial({ color: 0x442200 }),
      grnMat: new THREE.MeshBasicMaterial({ color: 0x003311 })
    };
    const ewBulbs = {
      redMat: new THREE.MeshBasicMaterial({ color: 0xff1111 }),
      yelMat: new THREE.MeshBasicMaterial({ color: 0x442200 }),
      grnMat: new THREE.MeshBasicMaterial({ color: 0x003311 })
    };

    this.nsAvenues.forEach(av => {
      this.ewStreets.forEach(ez => {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            this.instancedProps.addSteelBollard(av.x + sx * (av.halfW + 0.45), 0.14, ez + sz * (this.ewHalfW + 0.45));
          }
        }
      });

      [-130, 0, 130].forEach(z => {
        const tlNS = Props.createTrafficLight(nsBulbs);
        tlNS.group.position.set(av.x + av.halfW + 0.8, 0.14, z + this.ewHalfW + 0.8);
        tlGroup.add(tlNS.group);
        this.trafficLights.push(tlNS);

        const tlEW = Props.createTrafficLight(ewBulbs);
        tlEW.group.position.set(av.x - av.halfW - 0.8, 0.14, z + this.ewHalfW + 0.8);
        tlEW.group.rotation.y = Math.PI / 2;
        tlGroup.add(tlEW.group);
        this.trafficLights.push(tlEW);
      });
    });

    mergeStaticGroupByMaterial(tlGroup);
    this.scene.add(tlGroup);
    if (this.signalSystem) {
      this.signalSystem.registerTrafficLight({ group: tlGroup, ...nsBulbs, orientation: 'NS' });
      this.signalSystem.registerTrafficLight({ group: tlGroup, ...ewBulbs, orientation: 'EW' });
    }
  }

  // ─── AMBIENT STREET ACTIVITY & OUTDOOR DINING ──────────────────────────────
  createAmbientStreetActivity() {
    const northAmbient = new THREE.Group();
    const southAmbient = new THREE.Group();
    const addAmbient = (obj, z) => (z < 0 ? northAmbient : southAmbient).add(obj);

    const cafeConfigs = [
      { z: -230, theme: 'teal' },
      { z: -170, theme: 'coral' },
      { z: -110, theme: 'yellow' },
      { z: -50, theme: 'teal' },
      { z: 70, theme: 'coral' },
      { z: 190, theme: 'yellow' }
    ];

    cafeConfigs.forEach(c => {
      const cafe = AmbientProps.createOutdoorCafe(108.5, c.z, c.theme);
      addAmbient(cafe, c.z);
      this.physics.createBuildingCollider(108.5, c.z, 7.5, 4.0, 1.2);
    });

    const busShelters = [
      { x: 132.5, z: -120, rot: Math.PI },
      { x: 132.5, z: 120, rot: Math.PI },
      { x: 52.5, z: -70, rot: 0 },
      { x: 27.5, z: 70, rot: Math.PI }
    ];
    busShelters.forEach(bs => {
      const shelter = AmbientProps.createBusShelter(bs.x, bs.z, bs.rot);
      shelter.position.y = 0.14;
      addAmbient(shelter, bs.z);
      this.physics.createBuildingCollider(bs.x, bs.z, 4.5, 2.2, 3.0);
    });

    const vendorConfigs = [
      { x: 132.5, z: -60, rot: -Math.PI / 2, type: 'hotdog' },
      { x: 132.5, z: 40, rot: -Math.PI / 2, type: 'gelato' },
      { x: 132.5, z: 180, rot: -Math.PI / 2, type: 'smoothie' },
      { x: 27.5, z: -24, rot: Math.PI / 2, type: 'hotdog' },
      { x: 52.5, z: 108, rot: -Math.PI / 2, type: 'gelato' }
    ];
    vendorConfigs.forEach(vc => {
      const cart = AmbientProps.createStreetVendorCart(vc.x, vc.z, vc.rot, vc.type);
      cart.position.y = 0.14;
      addAmbient(cart, vc.z);
      this.physics.createBuildingCollider(vc.x, vc.z, 2.4, 1.8, 2.6);
      this.localLightAnchors.push({ x: vc.x, y: 2.4, z: vc.z, color: 0xffc66e, baseIntensity: 1.4 });
      this.instancedProps.addStorefrontLightPool(vc.x, 0, vc.z);
    });

    const rentalKiosks = [
      { x: 144, z: -80, rot: -Math.PI / 2 },
      { x: 144, z: 140, rot: -Math.PI / 2 }
    ];
    rentalKiosks.forEach(rk => {
      const kiosk = AmbientProps.createBeachRentalKiosk(rk.x, rk.z, rk.rot);
      addAmbient(kiosk, rk.z);
      this.physics.createBuildingCollider(rk.x, rk.z, 2.6, 2.2, 2.6);
    });

    mergeStaticGroupByMaterial(northAmbient);
    mergeStaticGroupByMaterial(southAmbient);
    this.scene.add(northAmbient, southAmbient);
  }

  // ─── 10. MIDTOWN BUILDINGS, DIORAMA BLOCKS & CONSTRUCTION TOWER ────────────
  createSmallBuildings() {
    const westSmallGroup = new THREE.Group();
    const eastSmallGroup = new THREE.Group();
    const configs = [
      { x: -120, z: -300, w: 18, l: 24, h: 15, col: 0x8f2d2d },
      { x: -120, z: -225, w: 20, l: 20, h: 22, col: 0x738b66 },
      { x: -120, z: -180, w: 22, l: 18, h: 16, col: 0x28424f },
      { x: -120, z: -100, w: 16, l: 22, h: 17, col: 0x9e4d32 },
      { x: -120, z: 20,   w: 18, l: 20, h: 15, col: 0x6f455b },
      { x: -120, z: 100,  w: 20, l: 16, h: 24, col: 0xd6c396 },
      { x: -120, z: 220,  w: 22, l: 24, h: 16, col: 0x8f2d2d },
      { x: 65,   z: -270, w: 14, l: 20, h: 14, col: 0xd6c396 },
      { x: 65,   z: -150, w: 16, l: 18, h: 17, col: 0x6f455b },
      { x: 65,   z: 28,   w: 15, l: 22, h: 16, col: 0x738b66 },
      { x: 65,   z: 155,  w: 18, l: 16, h: 20, col: 0x9e4d32 },
      { x: 65,   z: 288,  w: 14, l: 20, h: 14, col: 0x8f2d2d },
      { x: -170, z: -250, w: 18, l: 22, h: 14, col: 0x6f455b },
      { x: -170, z: -150, w: 20, l: 18, h: 16, col: 0x8f2d2d },
      { x: -170, z: -50,  w: 16, l: 20, h: 15, col: 0x28424f },
      { x: -170, z: 80,   w: 22, l: 18, h: 18, col: 0x9e4d32 },
      { x: -170, z: 200,  w: 18, l: 24, h: 15, col: 0x738b66 }
    ];

    configs.forEach((c, idx) => {
      const { group, entryPos } = this.buildingGen.buildCommercialBuilding(c, idx, {
        windowMaterials: this.windowMaterials,
        storefrontMaterials: this.storefrontMaterials
      });
      (c.x < 0 ? westSmallGroup : eastSmallGroup).add(group);
      this.physics.createBuildingCollider(c.x, c.z, c.w, c.l, c.h + 4);

      this.localLightAnchors.push({ x: entryPos.x, y: entryPos.y, z: entryPos.z, color: 0xffca78, baseIntensity: 1.45 });
      this.instancedProps.addStorefrontLightPool(entryPos.x, 0, entryPos.z);
    });

    // Exposed Concrete Construction Tower & Lattice Crane at Collins & South Beach corner
    const siteCfg = { x: 68, z: 92, w: 18, l: 20 };
    const site = this.buildingGen.buildConstructionSite(siteCfg, {
      windowMaterials: this.windowMaterials,
      storefrontMaterials: this.storefrontMaterials
    });
    eastSmallGroup.add(site.group);
    this.physics.createBuildingCollider(siteCfg.x, siteCfg.z, siteCfg.w, siteCfg.l, 32);
    this.localLightAnchors.push({ x: site.entryPos.x, y: 3.5, z: site.entryPos.z, color: 0xffc66e, baseIntensity: 1.4 });

    mergeStaticGroupByMaterial(westSmallGroup);
    mergeStaticGroupByMaterial(eastSmallGroup);
    this.scene.add(westSmallGroup, eastSmallGroup);
  }

  // ─── 11. DISTANT METROPOLIS SKYLINE & HORIZON DEPTH ────────────────────────
  createDistantSkyline() {
    const distantGroup = new THREE.Group();
    const tones = [0x26354a, 0x202d40, 0x2a3b52, 0x1c2838];
    const distantMats = tones.map(col => new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.88,
      metalness: 0.14
    }));

    // Batch distant towers per material tone into 4 merged meshes for near-zero draw call cost
    const towerBuckets = [[], [], [], []];

    for (let i = 0; i < 34; i++) {
      const dw = 22 + Math.random() * 28;
      const dl = 22 + Math.random() * 28;
      const dh = 75 + Math.random() * 125;
      const dx = -380 - Math.random() * 220;
      const dz = (Math.random() - 0.5) * 860;

      const b = i % 4;
      const main = new THREE.BoxGeometry(dw, dh, dl);
      main.translate(dx, dh / 2, dz);
      towerBuckets[b].push(main);

      if (dh > 125) {
        const crown = new THREE.BoxGeometry(dw * 0.65, 16, dl * 0.65);
        crown.translate(dx, dh + 8, dz);
        towerBuckets[b].push(crown);
      }
    }

    for (let i = 0; i < 16; i++) {
      const dw = 24 + Math.random() * 24;
      const dl = 24 + Math.random() * 24;
      const dh = 70 + Math.random() * 100;
      const dx = (Math.random() - 0.5) * 480;
      const dz = 465 + Math.random() * 190;

      const b = i % 4;
      const main = new THREE.BoxGeometry(dw, dh, dl);
      main.translate(dx, dh / 2, dz);
      towerBuckets[b].push(main);
    }

    towerBuckets.forEach((geos, idx) => {
      if (geos.length > 0) {
        const m = new THREE.Mesh(mergeGeometries(geos, false), distantMats[idx]);
        geos.forEach(g => g.dispose());
        distantGroup.add(m);
      }
    });

    // Distant Coastal Causeway Suspension Bridge
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.8 });
    const pylon1 = new THREE.Mesh(new THREE.BoxGeometry(6, 65, 8), bridgeMat);
    pylon1.position.set(100, 32.5, 480);
    const pylon2 = new THREE.Mesh(new THREE.BoxGeometry(6, 65, 8), bridgeMat);
    pylon2.position.set(280, 32.5, 480);
    const span = new THREE.Mesh(new THREE.BoxGeometry(500, 4, 12), bridgeMat);
    span.position.set(200, 18, 480);
    distantGroup.add(pylon1, pylon2, span);

    // Distant Offshore Cruise Ship
    const shipHullMat = new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.55 });
    const cruiseHull = new THREE.Mesh(new THREE.BoxGeometry(28, 16, 140), shipHullMat);
    cruiseHull.position.set(680, 8, -180);
    const cruiseDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 14, 110), shipHullMat);
    cruiseDeck.position.set(680, 23, -180);
    const cruiseFunnel = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 12, 12), new THREE.MeshStandardMaterial({ color: 0xb02e2e }));
    cruiseFunnel.position.set(680, 35, -170);
    distantGroup.add(cruiseHull, cruiseDeck, cruiseFunnel);

    this.distantSkylineGroup = distantGroup;
    this.scene.add(distantGroup);
  }

  // ─── 12. POOLED LOCAL LIGHT SYSTEM (Realistic Inverse-Square Falloff) ──────
  setupDynamicLightPool() {
    // 3 dynamic PointLights assigned to nearest streetlights/storefronts around player (ground pools handle the rest)
    const poolSize = 3;
    for (let i = 0; i < poolSize; i++) {
      const light = new THREE.PointLight(0xffcf88, 0, 28, 2);
      light.castShadow = false;
      this.scene.add(light);
      this.lightPool.push(light);
    }
    this.localLightFactor = 0; // Driven smoothly by WeatherSystem (0 day .. 1 night)
  }

  updateLocalLighting(playerPosition) {
    if (!playerPosition || this.lightPool.length === 0 || this.localLightAnchors.length === 0) return;

    if (this.localLightFactor <= 0.02) {
      for (let i = 0; i < this.lightPool.length; i++) {
        this.lightPool[i].intensity = 0;
      }
      return;
    }

    // Throttle sort slightly every 6 frames or on each frame over ~120 anchors (sub-0.02ms)
    this._lightSortCounter = (this._lightSortCounter || 0) + 1;
    if (this._lightSortCounter % 4 === 1 || !this._nearestAnchors) {
      const px = playerPosition.x;
      const pz = playerPosition.z;
      const scored = [];
      for (let i = 0; i < this.localLightAnchors.length; i++) {
        const a = this.localLightAnchors[i];
        const dx = a.x - px;
        const dz = a.z - pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < 110 * 110) {
          scored.push({ a, dSq });
        }
      }
      scored.sort((u, v) => u.dSq - v.dSq);
      this._nearestAnchors = scored.slice(0, this.lightPool.length);
    }

    const factor = this.localLightFactor;
    for (let i = 0; i < this.lightPool.length; i++) {
      const light = this.lightPool[i];
      const item = this._nearestAnchors[i];
      if (item) {
        light.position.set(item.a.x, item.a.y, item.a.z);
        light.color.setHex(item.a.color);
        // Smooth distance attenuation near outer radius so lights never pop abruptly
        const dist = Math.sqrt(item.dSq);
        const edgeFade = Math.max(0, Math.min(1, (105 - dist) / 25));
        light.intensity = item.a.baseIntensity * 14.0 * factor * edgeFade;
      } else {
        light.intensity = 0;
      }
    }
  }

  createNeonSign(text, neonColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, 512, 128);

    const hexStr = `#${neonColor.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = hexStr;
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.font = '900 34px "Montserrat", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hexStr;
    ctx.fillText(text, 256, 64);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85 });
    const geo = new THREE.PlaneGeometry(13, 3.2);
    return new THREE.Mesh(geo, mat);
  }

  update(dt, vehicles, sounds, playerPosition = null) {
    if (this.sectorManager && playerPosition) {
      this.sectorManager.update(playerPosition);
    }

    this.updateLocalLighting(playerPosition);

    if (Props._frondShader && Props._frondShader.uniforms.uWindTime) {
      Props._frondShader.uniforms.uWindTime.value += dt;
    }

    if (this.beaconMeshes.length > 0) {
      const flash = Math.sin(Date.now() * 0.005) > 0.15;
      this.beaconMeshes.forEach(b => {
        b.visible = flash;
      });
    }

    for (let i = 0; i < this.hydrants.length; i++) {
      const h = this.hydrants[i];
      if (!h.broken) {
        for (let v of vehicles) {
          if (v && v.physics && v.physics.speed > 4.0) {
            if (v.mesh.position.distanceTo(h.position) < 2.0) {
              h.broken = true;
              h.vel.set((Math.random() - 0.5) * 5, 8.5, (Math.random() - 0.5) * 5);
              if (sounds) sounds.playCrash(0.8);
              break;
            }
          }
        }
      }

      if (h.broken) {
        if (h.mesh.position.y > 0.3) {
          h.vel.y -= 19.6 * dt;
          h.mesh.position.addScaledVector(h.vel, dt);
          h.mesh.rotation.x += dt * 6;
          h.mesh.rotation.z += dt * 5;
        }

        if (!h.geyserMesh) {
          const geyserGeo = new THREE.CylinderGeometry(0.15, 0.45, 6.5, 8);
          geyserGeo.translate(0, 3.25, 0);
          const geyserMat = new THREE.MeshBasicMaterial({
            color: 0x90caf9,
            transparent: true,
            opacity: 0.75
          });
          const geyser = new THREE.Mesh(geyserGeo, geyserMat);
          geyser.position.copy(h.position);
          this.scene.add(geyser);
          h.geyserMesh = geyser;
        } else {
          const spray = 1.0 + Math.sin(Date.now() * 0.015) * 0.15;
          h.geyserMesh.scale.set(spray, spray, spray);
        }
      }
    }
  }

  dispose() {
    if (this.instancedProps) this.instancedProps.dispose();
    if (this.sectorManager) this.sectorManager.dispose();
    this.hydrants.forEach(h => {
      if (h.geyserMesh) {
        if (h.geyserMesh.geometry) h.geyserMesh.geometry.dispose();
        this.scene.remove(h.geyserMesh);
      }
    });
  }
}
