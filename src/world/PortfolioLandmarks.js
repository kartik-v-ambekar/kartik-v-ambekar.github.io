import * as THREE from 'three';
import { mergeStaticGroupByMaterial } from '../utils/BatchUtils.js';

/**
 * 3D Architectural Landmarks, Environmental Storytelling & Interactive Beacons
 * for Kartik V Ambekar's Digital Metropolis Portfolio.
 */
export class PortfolioLandmarks {
  constructor(scene, physicsWorld, locationsData) {
    this.scene = scene;
    this.physics = physicsWorld;
    this.locations = locationsData;

    this.beacons = [];
    this.animatedStoryObjects = [];
    this.dataPackets = [];
    this.billboardGroups = [];
    this.skylineGroup = null;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.buildAllLandmarks();
    this.buildEnvironmentalStorytelling();
    this._batchStaticLandmarkGeometry();
  }

  _batchStaticLandmarkGeometry() {
    const exclude = new Set();
    if (this.aiRing) exclude.add(this.aiRing);
    this.beacons.forEach(b => exclude.add(b.group));
    this.dataPackets.forEach(p => exclude.add(p.mesh));
    this.animatedStoryObjects.forEach(o => {
      if (o.outerRing) exclude.add(o.outerRing);
      if (o.innerRing) exclude.add(o.innerRing);
      if (o.core) exclude.add(o.core);
      if (o.beam) exclude.add(o.beam);
    });

    for (const child of this.group.children) {
      if (child.isGroup && !exclude.has(child)) {
        mergeStaticGroupByMaterial(child, exclude);
      }
    }
  }

  buildAllLandmarks() {
    this.locations.forEach(loc => {
      this.buildLandmarkStructure(loc);
      this.createInteractiveBeacon(loc);
    });
  }

  // ─── 1. ARCHITECTURAL FACADES & LANDMARK INSTALLATIONS ─────────────────────
  buildLandmarkStructure(loc) {
    const pos = loc.landmarkPosition;

    if (loc.id === 'headquarters') {
      // 1. Corporate Entrance Portico for Professional HQ (Safe Art Deco Plaza)
      const hqGroup = new THREE.Group();
      hqGroup.position.set(pos.x, pos.y, pos.z);

      const archMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.3, metalness: 0.8 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x00f2fe,
        roughness: 0.1,
        metalness: 0.9,
        transparent: true,
        opacity: 0.65
      });

      // Solid Granite Portico Plaza Base (walkable)
      const porticoPad = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.24, 15), archMat);
      porticoPad.position.set(-8.75, 0.12, 0);
      porticoPad.receiveShadow = true;
      hqGroup.add(porticoPad);

      // Canopy Slab extending west toward pedestrian plaza
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 14), archMat);
      canopy.position.set(-8, 6.2, 0);
      canopy.castShadow = true;
      hqGroup.add(canopy);

      // Support Columns
      for (const cz of [-5.5, 5.5]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 6.2, 16), archMat);
        col.position.set(-15, 3.1, cz);
        col.castShadow = true;
        hqGroup.add(col);
      }

      // Revolving Glass Atrium Entrance
      const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.6, 14), glassMat);
      glassWall.position.set(0, 2.8, 0);
      hqGroup.add(glassWall);

      // High-Visibility Illuminated 3D Facade Sign facing plaza (flush on canopy)
      const signMesh = this.createEmissiveBillboard(
        'PROFESSIONAL HEADQUARTERS',
        'Enterprise Data Engineering • AI / ML • Distributed Systems',
        '#00f2fe',
        18,
        3.2,
        false
      );
      signMesh.position.set(-8, 8.1, 7.1);
      signMesh.rotation.y = 0;
      hqGroup.add(signMesh);

      // Enterprise Architecture Plaque (flush on canopy)
      const archPlaque = this.createEmissiveBillboard(
        'DATA & AI ARCHITECTURE',
        'High-Throughput Pipelines • Lakehouse • Distributed Systems',
        '#ffffff',
        14,
        2.2,
        false
      );
      archPlaque.position.set(-8, 7.6, -7.1);
      archPlaque.rotation.y = Math.PI;
      hqGroup.add(archPlaque);

      this.group.add(hqGroup);

      if (this.physics) {
        this.physics.addPlatform({
          type: 'box',
          x: pos.x - 8.75,
          z: pos.z,
          width: 17.5,
          length: 15,
          topY: 0.24,
          rampMargin: 0.9
        });
        if (this.physics.createBuildingCollider) {
          this.physics.createBuildingCollider(pos.x + 13, pos.z, 26, 34, 38);
          for (const cz of [-5.5, 5.5]) {
            this.physics.createBuildingCollider(pos.x - 15, pos.z + cz, 1.1, 1.1, 6.5);
          }
        }
      }

    } else if (loc.id === 'ai_district') {
      // 2. Futuristic AI Pavilion & Neural Network Installation (Midtown Quad)
      const aiGroup = new THREE.Group();
      aiGroup.position.set(pos.x, pos.y, pos.z);

      const cyberMat = new THREE.MeshStandardMaterial({ color: 0x111625, roughness: 0.25, metalness: 0.85 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xe056fd });

      // Circular Plaza Base + outer beveled step ring
      const plazaStep = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 0.2, 32), cyberMat);
      plazaStep.position.y = 0.1;
      plazaStep.receiveShadow = true;
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 0.4, 32), cyberMat);
      plaza.position.y = 0.2;
      plaza.receiveShadow = true;
      aiGroup.add(plazaStep, plaza);

      // Central Neural Emitter Pedestal
      const emitterPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 0.8, 24), cyberMat);
      emitterPedestal.position.y = 0.4;
      emitterPedestal.castShadow = true;
      aiGroup.add(emitterPedestal);

      // 4 Cyber Obelisks / Data Monoliths
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const ox = Math.cos(angle) * 11;
        const oz = Math.sin(angle) * 11;

        const obelisk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 11, 1.8), cyberMat);
        obelisk.position.set(ox, 5.5, oz);
        obelisk.castShadow = true;

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 10.5, 1.85), glowMat);
        stripe.position.set(0, 0, 0);
        obelisk.add(stripe);

        aiGroup.add(obelisk);
      }

      // Central Hologram Ring Frame
      const ringGeo = new THREE.TorusGeometry(6.0, 0.28, 12, 48);
      const ringMesh = new THREE.Mesh(ringGeo, glowMat);
      ringMesh.position.set(0, 9.5, 0);
      ringMesh.rotation.x = Math.PI / 2;
      aiGroup.add(ringMesh);
      this.aiRing = ringMesh;

      // 3D Neural Network Graph Visualization inside Pavilion
      this.createNeuralNetworkGraph(aiGroup);

      // Illuminated Marquee Billboard anchored across the two front obelisks
      const frontZ = Math.sin(Math.PI / 4) * 11; // ~7.78
      const marqueeBeam = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.6, 0.8), cyberMat);
      marqueeBeam.position.set(0, 9.2, frontZ);
      aiGroup.add(marqueeBeam);

      const aiSign = this.createEmissiveBillboard(
        'AI INNOVATION DISTRICT',
        'DermaDetect • ConvoGene • Vision & LLMs',
        '#e056fd',
        20,
        3.4
      );
      aiSign.position.set(0, 10.5, frontZ + 0.45);
      aiGroup.add(aiSign);

      this.group.add(aiGroup);

      if (this.physics) {
        this.physics.addPlatform({
          type: 'cylinder',
          x: pos.x,
          z: pos.z,
          innerRadius: 15,
          outerRadius: 17,
          topY: 0.4
        });
        if (this.physics.createBuildingCollider) {
          this.physics.createBuildingCollider(pos.x, pos.z, 3.8, 3.8, 2.2);
          for (let i = 0; i < 4; i++) {
            const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
            const ox = Math.cos(angle) * 11;
            const oz = Math.sin(angle) * 11;
            this.physics.createBuildingCollider(pos.x + ox, pos.z + oz, 2.2, 2.2, 11);
          }
        }
      }

    } else if (loc.id === 'research_institute') {
      // 3. Academic Colonnade & DermaDetect Rotunda (Academic District)
      const resGroup = new THREE.Group();
      resGroup.position.set(pos.x, pos.y, pos.z);

      const marbleMat = new THREE.MeshStandardMaterial({ color: 0xecf0f1, roughness: 0.35, metalness: 0.15 });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xf39c12,
        roughness: 0.1,
        metalness: 0.8,
        transparent: true,
        opacity: 0.6
      });

      // Elevated Academic Podium
      const podium = new THREE.Mesh(new THREE.BoxGeometry(28, 0.8, 20), marbleMat);
      podium.position.y = 0.4;
      podium.receiveShadow = true;
      resGroup.add(podium);

      // Classical Front Entrance Marble Stairs (4 broad steps spanning z: 10..12.8)
      const stairCount = 4;
      for (let s = 0; s < stairCount; s++) {
        const stepH = 0.8 * ((stairCount - s) / stairCount);
        const step = new THREE.Mesh(new THREE.BoxGeometry(18, stepH, 0.7), marbleMat);
        step.position.set(0, stepH / 2, 10.35 + s * 0.7);
        step.receiveShadow = true;
        step.castShadow = true;
        resGroup.add(step);
      }

      // Colonnade Pillars framing wide central grand entrance
      for (const x of [-11, -5.5, 5.5, 11]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 9.0, 16), marbleMat);
        pillar.position.set(x, 4.9, 9);
        pillar.castShadow = true;
        resGroup.add(pillar);
      }

      // Classical Architrave / Entablature
      const architrave = new THREE.Mesh(new THREE.BoxGeometry(28, 1.5, 3.8), marbleMat);
      architrave.position.set(0, 10.15, 9);
      architrave.castShadow = true;
      resGroup.add(architrave);

      // Glass Research Rotunda
      const rotunda = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 8.0, 24), glassMat);
      rotunda.position.set(0, 4.8, -1);
      resGroup.add(rotunda);

      // Scientific Research Poster Exhibition Wall
      this.createResearchExhibitionWall(resGroup);

      // Signboard
      const resSign = this.createEmissiveBillboard(
        'RESEARCH INSTITUTE',
        'M.S. Ramaiah University (9.48 GPA) • IEEE Publication',
        '#f39c12',
        22,
        3.4
      );
      resSign.position.set(0, 11.8, 9.2);
      resGroup.add(resSign);

      this.group.add(resGroup);

      if (this.physics) {
        // Walkable elevated podium + front stairs
        this.physics.addPlatform({
          type: 'box',
          x: pos.x,
          z: pos.z,
          width: 28,
          length: 20,
          topY: 0.8,
          minCurrentY: 0.35
        });
        this.physics.addPlatform({
          type: 'ramp',
          axis: 'z',
          x: pos.x,
          z: pos.z + 11.4,
          width: 18,
          length: 2.8,
          startY: 0.8,
          endY: 0,
          requireApproach: false
        });
        if (this.physics.createBuildingCollider) {
          // Solid podium side/back walls (height 0.85 blocks ground entry except via front stairs, clears player standing on top at y=0.8)
          this.physics.createBuildingCollider(pos.x - 13.7, pos.z, 0.8, 20, 0.85);
          this.physics.createBuildingCollider(pos.x + 13.7, pos.z, 0.8, 20, 0.85);
          this.physics.createBuildingCollider(pos.x, pos.z - 9.7, 28, 0.8, 0.85);
          this.physics.createBuildingCollider(pos.x - 11.5, pos.z + 9.7, 5, 0.8, 0.85);
          this.physics.createBuildingCollider(pos.x + 11.5, pos.z + 9.7, 5, 0.8, 0.85);
          // Full Glass Rotunda circular approximation at (pos.x, pos.z - 1, r=7.5)
          this.physics.createBuildingCollider(pos.x, pos.z - 1, 13.5, 13.5, 10);
          this.physics.createBuildingCollider(pos.x, pos.z - 1, 15.0, 9.0, 10);
          this.physics.createBuildingCollider(pos.x, pos.z - 1, 9.0, 15.0, 10);
          for (const x of [-11, -5.5, 5.5, 11]) {
            this.physics.createBuildingCollider(pos.x + x, pos.z + 9, 1.2, 1.2, 9.5);
          }
        }
      }

    } else if (loc.id === 'tech_center') {
      // 4. Technology Center Digital Data Hub (Tech Quad)
      const techGroup = new THREE.Group();
      techGroup.position.set(pos.x, pos.y, pos.z);

      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.9 });
      const neonGreen = new THREE.MeshBasicMaterial({ color: 0x00e676 });

      // Stepped Digital Platform + Perimeter Access Apron
      const baseStep = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.22, 24.4), darkMat);
      baseStep.position.y = 0.11;
      baseStep.receiveShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(26, 0.5, 22), darkMat);
      base.position.y = 0.25;
      base.receiveShadow = true;
      techGroup.add(baseStep, base);

      // 5 Data Rack Towers (representing 5 skill categories)
      const categories = ['DATA ENG', 'AI / ML', 'CODING', 'BACKEND', 'TOOLS'];
      categories.forEach((cat, idx) => {
        const tx = -10 + idx * 5;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.0, 2.6), darkMat);
        tower.position.set(tx, 4.25, 0);
        tower.castShadow = true;

        for (let y = 1; y < 7.5; y += 1.2) {
          const led = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 0.1), neonGreen);
          led.position.set(0, y - 4.0, 1.32);
          tower.add(led);
        }

        techGroup.add(tower);
      });

      // Digital Canopy Header (flush on top of towers)
      const header = new THREE.Mesh(new THREE.BoxGeometry(26, 1.3, 3.4), darkMat);
      header.position.set(0, 8.9, 0);
      techGroup.add(header);

      // Interactive Skill Pedestals
      this.createSkillPedestals(techGroup);

      const techSign = this.createEmissiveBillboard(
        'TECHNOLOGY CENTER',
        'Data Engineering • AI/ML • Full-Stack • Cloud',
        '#00e676',
        22,
        3.4
      );
      techSign.position.set(0, 10.8, 1.9);
      techGroup.add(techSign);

      this.group.add(techGroup);

      if (this.physics) {
        this.physics.addPlatform({
          type: 'box',
          x: pos.x,
          z: pos.z,
          width: 26,
          length: 22,
          topY: 0.5,
          rampMargin: 1.4
        });
        if (this.physics.createBuildingCollider) {
          categories.forEach((cat, idx) => {
            const tx = -10 + idx * 5;
            this.physics.createBuildingCollider(pos.x + tx, pos.z, 2.8, 2.8, 9);
          });
          for (const sx of [-8, -2.6, 2.6, 8]) {
            this.physics.createBuildingCollider(pos.x + sx, pos.z + 6.0, 2.8, 2.8, 3.0);
          }
        }
      }

    } else if (loc.id === 'blogs_pavilion') {
      // 5. Blogs & Publications Pavilion (Coastal Promenade Reading Atrium)
      const blogGroup = new THREE.Group();
      blogGroup.position.set(pos.x, pos.y, pos.z);

      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x2c2621, roughness: 0.35, metalness: 0.75 });
      const amberGlass = new THREE.MeshStandardMaterial({
        color: 0xf0932b,
        roughness: 0.1,
        metalness: 0.85,
        transparent: true,
        opacity: 0.65
      });
      const amberGlow = new THREE.MeshBasicMaterial({ color: 0xf0932b });

      // Circular Teak & Stone Terrace + outer step ring
      const terraceStep = new THREE.Mesh(new THREE.CylinderGeometry(15, 16.2, 0.22, 32), bronzeMat);
      terraceStep.position.y = 0.11;
      terraceStep.receiveShadow = true;
      const terrace = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 0.5, 32), bronzeMat);
      terrace.position.y = 0.25;
      terrace.receiveShadow = true;
      blogGroup.add(terraceStep, terrace);

      // Cantilevered Bronze Ring Roof
      const roofRing = new THREE.Mesh(new THREE.TorusGeometry(12, 0.5, 12, 32), bronzeMat);
      roofRing.rotation.x = Math.PI / 2;
      roofRing.position.y = 7.5;
      blogGroup.add(roofRing);

      // Amber Glass Skylight Dome (seated cleanly on roofRing)
      const dome = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), amberGlass);
      dome.scale.set(1, 0.45, 1);
      dome.position.y = 7.5;
      blogGroup.add(dome);

      // Support Columns
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const cx = Math.cos(ang) * 11.5;
        const cz = Math.sin(ang) * 11.5;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 7.5, 12), bronzeMat);
        col.position.set(cx, 3.75, cz);
        col.castShadow = true;
        blogGroup.add(col);
      }

      // Central Publication Totem & Article Display Kiosks
      this.createBlogPublicationDisplays(blogGroup);

      // Illuminated Marquee Billboard seated flush on roofRing
      const blogSign = this.createEmissiveBillboard(
        'BLOGS & PUBLICATIONS PAVILION',
        'DermaDetect CNNs • Streaming Pipelines • RAG • WebGL',
        '#f0932b',
        22,
        3.4
      );
      blogSign.position.set(0, 9.2, 11);
      blogGroup.add(blogSign);

      this.group.add(blogGroup);

      if (this.physics) {
        this.physics.addPlatform({
          type: 'cylinder',
          x: pos.x,
          z: pos.z,
          innerRadius: 14,
          outerRadius: 16.2,
          topY: 0.5
        });
        if (this.physics.createBuildingCollider) {
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2;
            const cx = Math.cos(ang) * 11.5;
            const cz = Math.sin(ang) * 11.5;
            this.physics.createBuildingCollider(pos.x + cx, pos.z + cz, 1.2, 1.2, 8);
          }
          this.physics.createBuildingCollider(pos.x, pos.z, 3.5, 3.5, 6.5);
          for (const [bx, bz] of [[-6, -2], [6, -2], [-6, 4], [6, 4]]) {
            this.physics.createBuildingCollider(pos.x + bx, pos.z + bz, 4.4, 0.9, 3.2);
          }
        }
      }

    } else if (loc.id === 'skyline_viewpoint') {
      // 6. Scenic Observation Deck on Ocean Beach (Safe Pedestrian Pier)
      const viewGroup = new THREE.Group();
      viewGroup.position.set(pos.x, pos.y, pos.z);

      const deckMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7 });
      const glassRail = new THREE.MeshStandardMaterial({
        color: 0x81d4fa,
        roughness: 0.05,
        metalness: 0.9,
        transparent: true,
        opacity: 0.65
      });
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.9, roughness: 0.2 });

      // Elevated Promenade Platform (Overlooking beach & waves)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(20, 0.6, 24), deckMat);
      deck.position.set(0, 0.3, 0);
      deck.receiveShadow = true;
      viewGroup.add(deck);

      // Sloped Wooden Beach Access Steps/Ramp on West Entrance (x: -12.6..-10.0, full width between railings)
      const westRampSteps = 4;
      for (let s = 0; s < westRampSteps; s++) {
        const sh = 0.6 * ((s + 1) / westRampSteps);
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.65, sh, 23.4), deckMat);
        step.position.set(-12.275 + s * 0.65, sh / 2, 0);
        step.receiveShadow = true;
        viewGroup.add(step);
      }

      // Glass Railings around perimeter
      const railFront = new THREE.Mesh(new THREE.BoxGeometry(20, 1.1, 0.1), glassRail);
      railFront.position.set(0, 1.1, 12);
      const railBack = railFront.clone();
      railBack.position.set(0, 1.1, -12);
      const railEast = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 24), glassRail);
      railEast.position.set(10, 1.1, 0);
      viewGroup.add(railFront, railBack, railEast);

      // Dual Observation Telescopes
      for (const tz of [-6, 6]) {
        const scopeGroup = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.2, 12), steelMat);
        base.position.y = 0.6;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.1, 12), steelMat);
        barrel.rotation.z = Math.PI / 2;
        barrel.rotation.y = 0.2;
        barrel.position.set(0, 1.25, 0);
        scopeGroup.add(base, barrel);
        scopeGroup.position.set(9.0, 0.6, tz);
        viewGroup.add(scopeGroup);
      }

      // Journey Timeline Promenade along deck
      this.createJourneyTimelinePromenade(viewGroup);

      // Skyline Viewpoint Signboard + Grounded Steel Support Posts (seated cleanly under bottom frame)
      for (const px of [-6.5, 6.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.1, 12), steelMat);
        post.position.set(px, 1.65, -11.8);
        post.castShadow = true;
        viewGroup.add(post);
      }
      const viewSign = this.createEmissiveBillboard(
        'SKYLINE VIEWPOINT',
        'Kartik V Ambekar • Profile, Philosophy & Resume',
        '#ff7675',
        18,
        3.0
      );
      viewSign.position.set(0, 4.2, -11.8);
      viewGroup.add(viewSign);

      this.skylineGroup = viewGroup;
      this.group.add(viewGroup);

      if (this.physics) {
        this.physics.addPlatform({
          type: 'box',
          x: pos.x,
          z: pos.z,
          width: 20,
          length: 24,
          topY: 0.6,
          minCurrentY: 0.25
        });
        this.physics.addPlatform({
          type: 'ramp',
          axis: 'x',
          x: pos.x - 11.3,
          z: pos.z,
          width: 2.6,
          length: 23.4,
          startY: 0,
          endY: 0.6,
          requireApproach: false
        });
        if (this.physics.createBuildingCollider) {
          this.physics.createBuildingCollider(pos.x, pos.z + 12, 20, 0.7, 2.0);
          this.physics.createBuildingCollider(pos.x, pos.z - 12, 20, 0.7, 2.0);
          this.physics.createBuildingCollider(pos.x + 10, pos.z, 0.7, 24, 2.0);
          for (const tz of [-6, 6]) {
            this.physics.createBuildingCollider(pos.x + 9.0, pos.z + tz, 1.0, 1.0, 2.0);
          }
          // Colliders for the 5 timeline plaques flanking North & South deck edges (West entrance stays wide open)
          for (const [mx, mz] of [[-5, -10.5], [0, -10.5], [5, -10.5], [-3.5, 10.5], [3.5, 10.5]]) {
            this.physics.createBuildingCollider(pos.x + mx, pos.z + mz, 3.8, 0.8, 2.5);
          }
        }
      }

    } else if (loc.id === 'contact_center') {
      // 7. Coastal Networking Pavilion (Safe Seaside Terrace)
      const contactGroup = new THREE.Group();
      contactGroup.position.set(pos.x, pos.y, pos.z);

      const pavilionMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.8 });
      const azureMat = new THREE.MeshBasicMaterial({ color: 0x00c6ff });

      const deckStep = new THREE.Mesh(new THREE.CylinderGeometry(10, 11, 0.2, 24), pavilionMat);
      deckStep.position.y = 0.1;
      deckStep.receiveShadow = true;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 0.4, 24), pavilionMat);
      deck.position.y = 0.2;
      deck.receiveShadow = true;
      contactGroup.add(deckStep, deck);

      const canopy = new THREE.Mesh(new THREE.ConeGeometry(9.8, 2.5, 6), pavilionMat);
      canopy.position.y = 5.2;
      contactGroup.add(canopy);

      // Central Mast grounded cleanly onto deck at y=0.4
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 10.0, 12), azureMat);
      mast.position.y = 5.4;
      contactGroup.add(mast);

      // 6 Visible Support Columns matching perimeter colliders
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const cx = Math.cos(ang) * 8.5;
        const cz = Math.sin(ang) * 8.5;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.0, 10), pavilionMat);
        col.position.set(cx, 2.4, cz);
        col.castShadow = true;
        contactGroup.add(col);
      }

      const contactSign = this.createEmissiveBillboard(
        'CONTACT CENTER',
        'Email • GitHub • LinkedIn • Bengaluru, India',
        '#00c6ff',
        18,
        3.0
      );
      contactSign.position.set(0, 4.2, 9.2);
      contactGroup.add(contactSign);

      this.group.add(contactGroup);

      if (this.physics) {
        this.physics.addPlatform({
          type: 'cylinder',
          x: pos.x,
          z: pos.z,
          innerRadius: 9.5,
          outerRadius: 11.0,
          topY: 0.4
        });
        if (this.physics.createBuildingCollider) {
          this.physics.createBuildingCollider(pos.x, pos.z, 1.0, 1.0, 10.0);
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2;
            const cx = Math.cos(ang) * 8.5;
            const cz = Math.sin(ang) * 8.5;
            this.physics.createBuildingCollider(pos.x + cx, pos.z + cz, 0.8, 0.8, 5);
          }
        }
      }
    }
  }

  // ─── 2. ENVIRONMENTAL STORYTELLING & CITY-WIDE INSTALLATIONS ───────────────
  buildEnvironmentalStorytelling() {
    this.createGiantDataNetworkSculpture();
    this.createDataPipelineInstallation();
    this.createGlassAITower();
    this.createDigitalBillboards();
    this.createArchitecturalBuildingSignage();
  }

  // A. Giant Illuminated Data Network Sculpture (Midtown South Quad, clear of 5th St)
  createGiantDataNetworkSculpture() {
    const group = new THREE.Group();
    const sculptX = 0;
    const sculptZ = 24;
    group.position.set(sculptX, 0, sculptZ);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0b1329, roughness: 0.2, metalness: 0.9 });
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x00f2fe });

    // Multi-tier dark plinth
    const plinth1 = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 0.6, 32), baseMat);
    plinth1.position.y = 0.3;
    const plinth2 = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 0.8, 32), baseMat);
    plinth2.position.y = 1.0;
    group.add(plinth1, plinth2);

    // Outer kinetic glowing gold ring
    const outerRingGeo = new THREE.TorusGeometry(6.2, 0.22, 16, 64);
    const outerRing = new THREE.Mesh(outerRingGeo, goldMat);
    outerRing.position.y = 8.5;
    group.add(outerRing);

    // Inner counter-rotating cyan ring
    const innerRingGeo = new THREE.TorusGeometry(4.2, 0.18, 16, 64);
    const innerRing = new THREE.Mesh(innerRingGeo, cyanMat);
    innerRing.position.y = 8.5;
    group.add(innerRing);

    // Central pulsing energy dodecahedron core
    const coreGeo = new THREE.DodecahedronGeometry(1.8, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x00f2fe,
      emissive: 0x00f2fe,
      emissiveIntensity: 0.9,
      roughness: 0.1,
      metalness: 0.9
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = 8.5;
    group.add(core);

    // Vertical atmospheric light beam cylinder
    const beamGeo = new THREE.CylinderGeometry(0.8, 1.6, 45, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x00f2fe,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 26;
    group.add(beam);

    // Title Plaque
    const plaque = this.createEmissiveBillboard(
      'DATA NEXUS MONUMENT',
      'Unified Architecture • Scalability & Innovation',
      '#ffb703',
      12,
      2.2
    );
    plaque.position.set(0, 2.2, 6.5);
    group.add(plaque);

    this.group.add(group);

    this.animatedStoryObjects.push({
      type: 'kinetic_sculpture',
      outerRing,
      innerRing,
      core,
      beam
    });

    if (this.physics && this.physics.createBuildingCollider) {
      this.physics.createBuildingCollider(sculptX, sculptZ, 17, 17, 12);
    }
  }

  // B. Physical 3D Data Pipeline Installation (Midtown North Quad, clear of 5th St)
  createDataPipelineInstallation() {
    const group = new THREE.Group();
    const pipeX = 0;
    const pipeZ = -24;
    group.position.set(pipeX, 0, pipeZ);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.85 });
    const glassCyan = new THREE.MeshStandardMaterial({ color: 0x00f2fe, transparent: true, opacity: 0.6, roughness: 0.1 });
    const glassViolet = new THREE.MeshStandardMaterial({ color: 0x9b59b6, transparent: true, opacity: 0.6, roughness: 0.1 });
    const glassGreen = new THREE.MeshStandardMaterial({ color: 0x2ecc71, transparent: true, opacity: 0.6, roughness: 0.1 });

    // Grounded Equipment Pad under all 3 pipeline stages
    const pad = new THREE.Mesh(new THREE.BoxGeometry(23, 0.4, 5.4), steelMat);
    pad.position.set(0, 0.2, 0);
    pad.receiveShadow = true;
    group.add(pad);

    const addStage = (xPos, mat, title, sub, accent) => {
      const stageBase = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.5, 16), steelMat);
      stageBase.position.set(xPos, 0.45, 0);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 3.2, 16), mat);
      cyl.position.set(xPos, 2.1, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.25, 16), steelMat);
      cap.position.set(xPos, 3.7, 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.8, 8), steelMat);
      post.position.set(xPos, 4.1, 0);
      const sign = this.createEmissiveBillboard(title, sub, accent, 6, 1.4);
      sign.position.set(xPos, 4.7, 0);
      group.add(stageBase, cyl, cap, post, sign);
    };

    // Station 1: Ingestion (Kafka / Event Hubs)
    addStage(-9, glassCyan, 'STAGE 1: INGESTION', 'Kafka • Real-Time Stream Topics', '#00f2fe');
    // Station 2: Processing (Databricks & Spark)
    addStage(0, glassViolet, 'STAGE 2: SPARK PROCESSING', 'Databricks Lakehouse & Airflow DAGs', '#9b59b6');
    // Station 3: Storage & Serving (Delta Lake & Vector DB)
    addStage(9, glassGreen, 'STAGE 3: DELTA & PINECONE', 'ACID Lakehouse & Semantic Vector Search', '#2ecc71');

    // Translucent glowing conduits connecting stations
    const conduitGeo1 = new THREE.CylinderGeometry(0.22, 0.22, 9, 12);
    conduitGeo1.rotateZ(Math.PI / 2);
    const conduitMat = new THREE.MeshBasicMaterial({ color: 0x00f2fe, transparent: true, opacity: 0.75 });
    const pipe1 = new THREE.Mesh(conduitGeo1, conduitMat);
    pipe1.position.set(-4.5, 2.3, 0);

    const conduitGeo2 = conduitGeo1.clone();
    const pipe2 = new THREE.Mesh(conduitGeo2, conduitMat);
    pipe2.position.set(4.5, 2.3, 0);
    group.add(pipe1, pipe2);

    // Animated data packet particles traveling along pipes
    const packetGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 12; i++) {
      const pkt = new THREE.Mesh(packetGeo, packetMat);
      pkt.position.set(-9 + (i / 12) * 18, 2.3, 0);
      group.add(pkt);
      this.dataPackets.push({
        mesh: pkt,
        speed: 3.5 + Math.random() * 0.5,
        startX: -9,
        endX: 9
      });
    }

    this.group.add(group);

    if (this.physics && this.physics.createBuildingCollider) {
      this.physics.createBuildingCollider(pipeX, pipeZ, 23, 5.4, 5);
    }
  }

  // C. Glass AI Research Tower (Academic District Landmark)
  createGlassAITower() {
    const group = new THREE.Group();
    group.position.set(-85, 0, -105);

    const darkCore = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x00f2fe,
      roughness: 0.08,
      metalness: 0.95,
      transparent: true,
      opacity: 0.55
    });
    const neonFinMat = new THREE.MeshBasicMaterial({ color: 0x00f2fe });

    // Tower Core
    const core = new THREE.Mesh(new THREE.BoxGeometry(16, 56, 16), darkCore);
    core.position.y = 28;
    core.castShadow = true;
    core.receiveShadow = true;

    // Translucent Glass Curtain Outer Wall
    const glassShell = new THREE.Mesh(new THREE.BoxGeometry(18, 54, 18), glassMat);
    glassShell.position.y = 27;

    // Vertical illuminated corner fins
    for (const fx of [-9.2, 9.2]) {
      for (const fz of [-9.2, 9.2]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 58, 0.3), neonFinMat);
        fin.position.set(fx, 29, fz);
        group.add(fin);
      }
    }

    // Illuminated Crown Spire
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.6, 14, 12), neonFinMat);
    spire.position.y = 63;
    group.add(spire);

    // Tower Entrance Signboard
    const towerSign = this.createEmissiveBillboard(
      'AI RESEARCH TOWER',
      'Center for Deep Learning, Computer Vision & Healthcare Diagnostics',
      '#00f2fe',
      18,
      3.2,
      false
    );
    towerSign.position.set(0, 6.0, 9.4);
    group.add(towerSign);

    group.add(core, glassShell);
    this.group.add(group);

    if (this.physics && this.physics.createBuildingCollider) {
      this.physics.createBuildingCollider(-85, -105, 20, 20, 60);
    }
  }

  // D. Large Digital Billboards Advertising Featured Projects & Technical Themes (Double-Sided with Grounded Bases)
  createDigitalBillboards() {
    const billboards = [
      {
        title: 'DERMADETECT AI',
        subtitle: 'Melanoma Early Classification • 96% Accuracy • IEEE CSITSS 2024',
        accent: '#f39c12',
        x: -70, y: 28, z: -20, rotY: Math.PI, w: 24, h: 8
      },
      {
        title: 'CONVOGENE AI PLATFORM',
        subtitle: 'Enterprise RAG & Conversational Analytics • Pinecone & LangSmith',
        accent: '#e056fd',
        x: 94, y: 24, z: -90, rotY: -Math.PI / 2, w: 22, h: 7
      },
      {
        title: 'ENTERPRISE DATA PLATFORMS',
        subtitle: 'High-Throughput Streaming & Lakehouse Architecture • Databricks & Cloud',
        accent: '#00f2fe',
        x: 16, y: 26, z: -165, rotY: 0, w: 24, h: 8
      },
      {
        title: 'SIGN LANGUAGE AI',
        subtitle: 'Real-Time Computer Vision & Gesture Recognition • OpenCV & MediaPipe',
        accent: '#00e676',
        x: -116, y: 16, z: 50, rotY: Math.PI / 2, w: 20, h: 6.5
      },
      {
        title: 'KARTIK V AMBEKAR',
        subtitle: 'Data Engineer • AI/ML Developer • Explore the Interactive Metropolis',
        accent: '#00f2fe',
        x: 94, y: 22, z: 105, rotY: -Math.PI / 2, w: 22, h: 7
      }
    ];

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.9,
      metalness: 0.1
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x242d3d,
      roughness: 0.35,
      metalness: 0.85
    });

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.8
    });

    billboards.forEach(b => {
      const bGroup = new THREE.Group();
      bGroup.position.set(b.x, 0, b.z);
      bGroup.rotation.y = b.rotY;

      const screenCenterY = b.y;
      const screenBottomY = b.y - b.h / 2;
      const pylonHeight = screenBottomY;
      const colRadius = 0.55;
      const colSpread = b.w * 0.28;
      const footingWidth = colSpread * 2 + 3.4;

      // 1. Full-Width Ground Concrete Grade Beam + Twin Column Piers (zero floating gaps)
      const gradeBeam = new THREE.Mesh(new THREE.BoxGeometry(footingWidth, 0.55, 3.8), concreteMat);
      gradeBeam.position.set(0, 0.275, 0);
      gradeBeam.castShadow = true;
      gradeBeam.receiveShadow = true;
      bGroup.add(gradeBeam);

      const centerPlinth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 2.8), concreteMat);
      centerPlinth.position.set(0, 0.55, 0);
      centerPlinth.castShadow = true;
      centerPlinth.receiveShadow = true;
      bGroup.add(centerPlinth);

      // 2. Heavy Structural Steel Columns Seated Directly on Grounded Concrete Piers
      for (const cx of [-colSpread, colSpread]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 3.2), concreteMat);
        pier.position.set(cx, 0.75, 0);
        pier.castShadow = true;
        pier.receiveShadow = true;
        bGroup.add(pier);

        const colMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(colRadius, colRadius * 1.15, pylonHeight - 1.3, 16),
          steelMat
        );
        colMesh.position.set(cx, 1.3 + (pylonHeight - 1.3) / 2, 0);
        colMesh.castShadow = true;
        bGroup.add(colMesh);

        // Flange ring seated flush atop the concrete pier at y = 1.5
        const flangeMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(colRadius * 1.38, colRadius * 1.38, 0.3, 16),
          steelMat
        );
        flangeMesh.position.set(cx, 1.65, 0);
        bGroup.add(flangeMesh);
      }

      // Horizontal cross-trusses & diagonal braces strictly bounded between pier tops (y=1.5) and catwalk
      const trussBaseY = 1.5;
      const trussTopY = screenBottomY - 0.15;
      const trussSpan = Math.max(2.0, trussTopY - trussBaseY);
      const trussBays = Math.max(2, Math.floor(trussSpan / 5));
      const bayH = trussSpan / trussBays;
      for (let i = 0; i < trussBays; i++) {
        const y0 = trussBaseY + i * bayH;
        const y1 = trussBaseY + (i + 1) * bayH;
        if (i > 0) {
          const beamMesh = new THREE.Mesh(new THREE.BoxGeometry(colSpread * 2 + 1.2, 0.35, 0.35), steelMat);
          beamMesh.position.set(0, y0, 0);
          bGroup.add(beamMesh);
        }

        const diagLen = Math.hypot(colSpread * 2, bayH);
        const diagAngle = Math.atan2(colSpread * 2, bayH) * (i % 2 === 0 ? 1 : -1);
        const diagMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, diagLen, 8), steelMat);
        diagMesh.position.set(0, (y0 + y1) / 2, 0);
        diagMesh.rotation.z = diagAngle;
        bGroup.add(diagMesh);
      }

      // 3. Catwalk Inspection Platform below the display
      const catwalkGeo = new THREE.BoxGeometry(b.w + 1.4, 0.3, 2.6);
      const catwalk = new THREE.Mesh(catwalkGeo, steelMat);
      catwalk.position.set(0, screenBottomY - 0.15, 0);
      bGroup.add(catwalk);

      // Catwalk Front & Back Safety Railings
      for (const rz of [-1.2, 1.2]) {
        const railGeo = new THREE.BoxGeometry(b.w + 1.4, 0.08, 0.08);
        const rail = new THREE.Mesh(railGeo, steelMat);
        rail.position.set(0, screenBottomY + 0.9, rz);
        bGroup.add(rail);

        // Rail posts
        for (let rx = -b.w / 2; rx <= b.w / 2; rx += 4.5) {
          const postGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8);
          const post = new THREE.Mesh(postGeo, steelMat);
          post.position.set(rx, screenBottomY + 0.45, rz);
          bGroup.add(post);
        }
      }

      // 4. Billboard Enclosure / Housing Box
      const housingDepth = 1.2;
      const housingGeo = new THREE.BoxGeometry(b.w + 0.8, b.h + 0.8, housingDepth);
      const housingMesh = new THREE.Mesh(housingGeo, frameMat);
      housingMesh.position.set(0, screenCenterY, 0);
      housingMesh.castShadow = true;
      bGroup.add(housingMesh);

      // Emissive Accent Bezel border around housing
      const trimMat = new THREE.MeshBasicMaterial({ color: b.accent });
      const topTrimGeo = new THREE.BoxGeometry(b.w + 0.9, 0.18, housingDepth + 0.04);
      const topTrim = new THREE.Mesh(topTrimGeo, trimMat);
      topTrim.position.set(0, screenCenterY + (b.h + 0.8) / 2, 0);
      const btmTrim = topTrim.clone();
      btmTrim.position.set(0, screenCenterY - (b.h + 0.8) / 2, 0);
      bGroup.add(topTrim, btmTrim);

      // 5. DOUBLE-SIDED READABLE SCREENS (Legible from both sides, zero text mirroring!)
      const texture = this.createBillboardTexture(b.title, b.subtitle, b.accent);
      const screenMat = new THREE.MeshBasicMaterial({
        map: texture,
        side: THREE.FrontSide
      });
      const screenGeo = new THREE.PlaneGeometry(b.w, b.h);

      // Front Face (Facing +Z in local coordinates)
      const frontScreen = new THREE.Mesh(screenGeo, screenMat);
      frontScreen.position.set(0, screenCenterY, housingDepth / 2 + 0.03);
      frontScreen.rotation.set(0, 0, 0);
      bGroup.add(frontScreen);

      // Back Face (Facing -Z in local coordinates with 180° rotation around Y)
      const backScreen = new THREE.Mesh(screenGeo, screenMat);
      backScreen.position.set(0, screenCenterY, -housingDepth / 2 - 0.03);
      backScreen.rotation.set(0, Math.PI, 0);
      bGroup.add(backScreen);

      this.billboardGroups.push(bGroup);
      this.group.add(bGroup);

      // Solid Collision Colliders for Full Ground Footing & Twin Column Piers (orientation-aware)
      if (this.physics && this.physics.createBuildingCollider) {
        const isRotated90 = Math.abs(Math.sin(b.rotY)) > 0.707;
        const beamW = isRotated90 ? 3.8 : footingWidth;
        const beamL = isRotated90 ? footingWidth : 3.8;
        this.physics.createBuildingCollider(b.x, b.z, beamW, beamL, 0.75);

        const cosR = Math.cos(b.rotY);
        const sinR = Math.sin(b.rotY);
        for (const cx of [-colSpread, colSpread]) {
          const wx = b.x + cx * cosR;
          const wz = b.z - cx * sinR;
          this.physics.createBuildingCollider(wx, wz, 3.2, 3.2, b.y);
        }
      }
    });
  }

  // E. Architectural Building Facade Signage Mounted Flush on Building Facades
  createArchitecturalBuildingSignage() {
    const signs = [
      { text: 'DATA ENGINEERING LAB', sub: 'STREAMING & DISTRIBUTED SYSTEMS', color: '#00f2fe', x: 95, y: 20, z: -67.3, rotY: Math.PI },
      { text: 'AI & VISION CENTER', sub: 'DEEP LEARNING RESEARCH', color: '#e056fd', x: -75.7, y: 22, z: -105, rotY: Math.PI / 2 },
      { text: 'DISTRIBUTED SYSTEMS', sub: 'HIGH-THROUGHPUT CLOUD', color: '#00e676', x: -80, y: 22, z: -183.7, rotY: 0 },
      { text: 'DATA LAKEHOUSE FACILITY', sub: 'DELTA & DATABRICKS', color: '#00f2fe', x: -63.4, y: 22, z: 60, rotY: Math.PI / 2 },
      { text: 'PIPELINE ARCHITECTURE', sub: 'APACHE AIRFLOW & STREAMING', color: '#fbc02d', x: 81.7, y: 22, z: 60, rotY: -Math.PI / 2 }
    ];

    signs.forEach(s => {
      const mesh = this.createEmissiveBillboard(s.text, s.sub, s.color, 16, 2.8, false);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.y = s.rotY;
      this.group.add(mesh);
    });
  }

  // F. 3D Neural Network Graph inside AI District
  createNeuralNetworkGraph(parentGroup) {
    const nodeGeo = new THREE.SphereGeometry(0.35, 12, 12);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0xe056fd });
    const lineMat = new THREE.LineBasicMaterial({ color: 0x9b59b6, transparent: true, opacity: 0.6 });

    const layers = [
      [-3, 0, 3],        // Input layer (3 nodes)
      [-4, -1.5, 1.5, 4],// Hidden layer 1 (4 nodes)
      [-3, 0, 3]         // Output layer (3 nodes)
    ];

    const layerPositions = [];
    layers.forEach((layer, layerIdx) => {
      const x = (layerIdx - 1) * 3.5;
      const nodes = [];
      layer.forEach(y => {
        const node = new THREE.Mesh(nodeGeo, nodeMat);
        node.position.set(x, y + 6.0, 0);
        parentGroup.add(node);
        nodes.push(node.position);
      });
      layerPositions.push(nodes);
    });

    // Connect layers with single batched synaptic LineSegments draw call
    const linePoints = [];
    for (let l = 0; l < layerPositions.length - 1; l++) {
      const current = layerPositions[l];
      const next = layerPositions[l + 1];
      current.forEach(p1 => {
        next.forEach(p2 => {
          linePoints.push(p1, p2);
        });
      });
    }
    if (linePoints.length > 0) {
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
      parentGroup.add(new THREE.LineSegments(lineGeo, lineMat));
    }
  }

  // G. Scientific Research Exhibition Wall at Research Institute
  createResearchExhibitionWall(parentGroup) {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const panels = [
      { t: '1. ISIC LESION DATASET', s: '9,000+ Preprocessed Dermoscopic Images & Normalization' },
      { t: '2. CNN ARCHITECTURE', s: 'Custom Convolutional Layers, BatchNorm & Targeted Dropout' },
      { t: '3. 96% ROC VALIDATION', s: 'Clinical Accuracy in Melanoma Skin Cancer Detection' },
      { t: '4. IEEE CSITSS 2024', s: 'Published Paper Indexed on IEEE Xplore Digital Library' }
    ];

    panels.forEach((p, idx) => {
      const x = -10 + idx * 6.5;
      const panelMesh = this.createEmissiveBillboard(p.t, p.s, '#f39c12', 6.0, 2.4, false);
      panelMesh.position.set(x, 4.0, -8.45);
      parentGroup.add(panelMesh);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.6, 0.2), wallMat);
      frame.position.set(x, 4.0, -8.65);
      parentGroup.add(frame);

      for (const lx of [-2.4, 2.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 8), wallMat);
        leg.position.set(x + lx, 1.85, -8.65);
        parentGroup.add(leg);
      }
    });
  }

  // H. Interactive Skill Pedestals at Technology Center
  createSkillPedestals(parentGroup) {
    const skills = [
      { title: 'DATA ENG', sub: 'Databricks • Airflow • SQL', color: '#00f2fe', x: -8 },
      { title: 'AI / ML', sub: 'PyTorch • OpenCV • RAG', color: '#e056fd', x: -2.6 },
      { title: 'LANGUAGES', sub: 'Python • C • JS • SQL', color: '#fbc02d', x: 2.6 },
      { title: 'SYSTEMS', sub: 'FastAPI • Datadog • Docker', color: '#00e676', x: 8 }
    ];

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.8 });
    skills.forEach(s => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 1.6, 16), stoneMat);
      ped.position.set(s.x, 0.8, 6.0);
      parentGroup.add(ped);

      const sign = this.createEmissiveBillboard(s.title, s.sub, s.color, 4.0, 1.2);
      sign.position.set(s.x, 2.2, 6.0);
      parentGroup.add(sign);
    });
  }

  // I. Blogs & Publications Displays at Blogs Pavilion
  createBlogPublicationDisplays(parentGroup) {
    const blogs = [
      { t: 'DERMADETECT CNNs', s: 'Melanoma Diagnosis with Deep Learning (4 min read)', x: -6, z: -2 },
      { t: 'STREAMING PIPELINES', s: 'Databricks Lakehouse & Airflow (6 min read)', x: 6, z: -2 },
      { t: 'RAG ARCHITECTURE', s: 'Hybrid Vector Embeddings with Pinecone (5 min read)', x: -6, z: 4 },
      { t: '3D SPATIAL WEB', s: 'Three.js & WebGL Open-World Engines (7 min read)', x: 6, z: 4 }
    ];

    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e222d, roughness: 0.3, metalness: 0.8 });
    blogs.forEach(b => {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 0.3), darkMat);
      stand.position.set(b.x, 1.2, b.z);
      parentGroup.add(stand);

      const display = this.createEmissiveBillboard(b.t, b.s, '#f0932b', 4.0, 1.5);
      display.position.set(b.x, 2.4, b.z);
      parentGroup.add(display);
    });

    // Central Totem with glowing flame monogram
    const totemMat = new THREE.MeshStandardMaterial({ color: 0x2c2621, roughness: 0.2, metalness: 0.9 });
    const totem = new THREE.Mesh(new THREE.BoxGeometry(1.8, 6.5, 1.8), totemMat);
    totem.position.set(0, 3.25, 0);
    parentGroup.add(totem);

    const totemSign = this.createEmissiveBillboard(
      'KNOWLEDGE REPOSITORY',
      'kartik-ambekar.github.io/blog',
      '#f0932b',
      4.5,
      1.6
    );
    totemSign.position.set(0, 5.2, 1.0);
    parentGroup.add(totemSign);
  }

  // J. Journey Timeline Promenade at Skyline Viewpoint (flanking North/South sides so West entrance stays wide open)
  createJourneyTimelinePromenade(parentGroup) {
    const milestones = [
      { yr: '2021-2025', t: 'MSRUAS UNIVERSITY', s: '9.48 CGPA • B.Tech CSE First Class Distinction', x: -5, z: -10.5, rotY: 0 },
      { yr: '2023', t: 'DOOZIE SOFTWARE', s: 'Software Dev Intern • React & Telemetry Workflows', x: 0, z: -10.5, rotY: 0 },
      { yr: '2024', t: 'INFOBELL IT', s: 'AI-ML Intern • ConvoGene & Vision Sign Language', x: 5, z: -10.5, rotY: 0 },
      { yr: '2024', t: 'IEEE CSITSS 2024', s: 'DermaDetect Research Paper Published on IEEE Xplore', x: -3.5, z: 10.5, rotY: Math.PI },
      { yr: '2025+', t: 'ENTERPRISE DATA ENGINEER', s: 'Databricks Streaming Pipelines & Cloud Architecture', x: 3.5, z: 10.5, rotY: Math.PI }
    ];

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.85
    });

    milestones.forEach(m => {
      const pGroup = new THREE.Group();
      pGroup.position.set(m.x, 0.6, m.z);
      pGroup.rotation.y = m.rotY;

      // Grounded twin posts + double-sided non-mirrored plaque
      for (const px of [-1.4, 1.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.3, 8), frameMat);
        post.position.set(px, 0.65, 0);
        pGroup.add(post);
      }
      const plaque = this.createEmissiveBillboard(`${m.yr} • ${m.t}`, m.s, '#ff7675', 3.6, 1.2, true);
      plaque.position.set(0, 1.35, 0);
      pGroup.add(plaque);

      parentGroup.add(pGroup);
    });
  }

  // ─── 3. INTERACTIVE HOLOGRAPHIC GROUND BEACONS ──────────────────────────────
  createInteractiveBeacon(loc) {
    const pos = loc.markerPosition;
    const colorHex = parseInt(loc.accentColor.replace('#', '0x'), 16);
    const groundY = this.physics ? this.physics.getHeightAt(pos.x, pos.z, 2.0) : 0;

    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(pos.x, groundY + 0.05, pos.z);

    // 1. Pulsing Ground Ring
    const ringGeo = new THREE.RingGeometry(1.8, 2.4, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    beaconGroup.add(ringMesh);

    // Inner Solid Circle
    const innerGeo = new THREE.CircleGeometry(1.4, 32);
    innerGeo.rotateX(-Math.PI / 2);
    const innerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    beaconGroup.add(innerMesh);

    // 2. Vertical Light Cylinder
    const cylGeo = new THREE.CylinderGeometry(1.4, 1.8, 4.5, 24, 1, true);
    const cylMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const cylMesh = new THREE.Mesh(cylGeo, cylMat);
    cylMesh.position.y = 2.25;
    beaconGroup.add(cylMesh);

    // 3. Floating Rotating Crystal / Diamond Beacon
    const diamondGeo = new THREE.OctahedronGeometry(0.85, 0);
    const diamondMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.6,
      roughness: 0.1,
      metalness: 0.9
    });
    const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat);
    diamondMesh.position.y = 3.6;
    diamondMesh.castShadow = true;
    beaconGroup.add(diamondMesh);

    // 4. Floating 3D Text Prompt Sprite: "[E] EXPLORE LOCATION"
    const promptSprite = this.createPromptSprite(loc);
    promptSprite.position.set(0, 4.8, 0);
    beaconGroup.add(promptSprite);

    this.group.add(beaconGroup);

    this.beacons.push({
      id: loc.id,
      location: loc,
      group: beaconGroup,
      ringMesh: ringMesh,
      diamondMesh: diamondMesh,
      cylMesh: cylMesh,
      promptSprite: promptSprite,
      baseY: 3.6,
      colorHex: colorHex
    });
  }

  // ─── 4. TEXTURE BUILDERS FOR BILLBOARDS & SPRITES ───────────────────────────
  createBillboardTexture(title, subtitle, accentColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Dark glassmorphic background
    ctx.fillStyle = '#0a0f1d';
    ctx.fillRect(0, 0, 1024, 256);

    // Glowing border frame
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 1008, 240);

    // Corner decorative accents
    ctx.fillStyle = accentColor;
    ctx.fillRect(8, 8, 36, 10);
    ctx.fillRect(8, 8, 10, 36);
    ctx.fillRect(1024 - 44, 8, 36, 10);
    ctx.fillRect(1024 - 18, 8, 10, 36);
    ctx.fillRect(8, 256 - 18, 36, 10);
    ctx.fillRect(8, 256 - 44, 10, 36);
    ctx.fillRect(1024 - 44, 256 - 18, 36, 10);
    ctx.fillRect(1024 - 18, 256 - 44, 10, 36);

    // Title Text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 50px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 512, 102);

    // Subtitle Text
    ctx.fillStyle = accentColor;
    ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(subtitle, 512, 175);

    const texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    return texture;
  }

  createEmissiveBillboard(title, subtitle, accentColor, width = 16, height = 3, doubleSided = true) {
    const group = new THREE.Group();
    if (!this._sharedHousingMat) {
      this._sharedHousingMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.35,
        metalness: 0.85
      });
    }
    const housing = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, height + 0.16, 0.14), this._sharedHousingMat);
    group.add(housing);

    const texture = this.createBillboardTexture(title, subtitle, accentColor);
    const faceMat = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.FrontSide
    });
    const planeGeo = new THREE.PlaneGeometry(width, height);

    const frontFace = new THREE.Mesh(planeGeo, faceMat);
    frontFace.position.z = 0.08;
    group.add(frontFace);

    if (doubleSided) {
      const backFace = new THREE.Mesh(planeGeo, faceMat);
      backFace.position.z = -0.08;
      backFace.rotation.y = Math.PI;
      group.add(backFace);
    }

    return group;
  }

  createPromptSprite(loc) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    // Rounded Pill Background
    ctx.fillStyle = 'rgba(10, 15, 29, 0.88)';
    this.roundRect(ctx, 16, 16, 480, 96, 24);
    ctx.fill();

    // Glowing Border
    ctx.strokeStyle = loc.accentColor;
    ctx.lineWidth = 4;
    this.roundRect(ctx, 16, 16, 480, 96, 24);
    ctx.stroke();

    // "[E]" Key Badge
    ctx.fillStyle = loc.accentColor;
    this.roundRect(ctx, 36, 32, 60, 64, 12);
    ctx.fill();

    ctx.fillStyle = '#0a0f1d';
    ctx.font = '900 36px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', 66, 64);

    // Location Name Text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`ENTER ${loc.name}`, 115, 64);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(6.4, 1.6, 1);
    return sprite;
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // ─── 5. ANIMATION & TELEMETRY UPDATE TICK ──────────────────────────────────
  update(dt, playerPosition) {
    const time = Date.now() * 0.002;

    // Rotate AI pavilion holographic ring
    if (this.aiRing) {
      this.aiRing.rotation.z += dt * 0.8;
    }

    // Animate kinetic storytelling installations
    this.animatedStoryObjects.forEach(obj => {
      if (obj.type === 'kinetic_sculpture') {
        obj.outerRing.rotation.y += dt * 0.5;
        obj.outerRing.rotation.x += dt * 0.2;
        obj.innerRing.rotation.y -= dt * 0.7;
        obj.innerRing.rotation.z += dt * 0.3;
        const pulse = 1.0 + Math.sin(time * 3.0) * 0.12;
        obj.core.scale.set(pulse, pulse, pulse);
        obj.beam.material.opacity = 0.14 + Math.sin(time * 2.0) * 0.06;
      }
    });

    // Animate data pipeline packets traveling along conduits
    this.dataPackets.forEach(pkt => {
      pkt.mesh.position.x += pkt.speed * dt;
      if (pkt.mesh.position.x > pkt.endX) {
        pkt.mesh.position.x = pkt.startX;
      }
    });

    // Animate all beacons
    this.beacons.forEach(b => {
      b.diamondMesh.rotation.y += dt * 1.5;
      b.diamondMesh.rotation.x = Math.sin(time * 0.8) * 0.2;
      b.diamondMesh.position.y = b.baseY + Math.sin(time * 2.0) * 0.22;

      const pulse = 1.0 + Math.sin(time * 3.0) * 0.12;
      b.ringMesh.scale.set(pulse, pulse, 1);
      b.cylMesh.material.opacity = 0.18 + Math.sin(time * 2.5) * 0.08;

      if (playerPosition) {
        const dist = playerPosition.distanceTo(b.group.position);
        if (dist < 45) {
          b.promptSprite.visible = true;
          const scaleMult = dist < b.location.interactionRadius ? 1.15 : 1.0;
          b.promptSprite.scale.set(6.4 * scaleMult, 1.6 * scaleMult, 1);
        } else {
          b.promptSprite.visible = false;
        }
      }
    });
  }
}
