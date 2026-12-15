import * as THREE from 'three';

/**
 * AmbientProps
 * Constructs environmental activity props:
 * - Outdoor Cafes & Dining Terraces with bistro tables, chairs, striped umbrellas & menu boards
 * - Modern Miami Transit Bus Shelters with illuminated ads & benches
 * - Street Food & Gelato Vendor Carts
 * - Beach Surfboard & Equipment Rental Kiosks
 */
export class AmbientProps {
  static _mats = new Map();

  static _getMat(key, factory) {
    let m = AmbientProps._mats.get(key);
    if (!m) {
      m = factory();
      AmbientProps._mats.set(key, m);
    }
    return m;
  }

  static createOutdoorCafe(x, z, theme = 'teal') {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Shared materials
    const chromeMat = AmbientProps._getMat('chrome', () => new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 0.9, roughness: 0.15 }));
    const tableClothMat = AmbientProps._getMat('tableCloth', () => new THREE.MeshStandardMaterial({ color: 0xfdfdfd, roughness: 0.85 }));
    const chairRattanMat = AmbientProps._getMat('rattan', () => new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8 }));
    const cushionMat = AmbientProps._getMat(`cushion_${theme}`, () => new THREE.MeshStandardMaterial({
      color: theme === 'coral' ? 0xe64a19 : (theme === 'yellow' ? 0xfbc02d : 0x00838f),
      roughness: 0.7
    }));

    const glassMat = AmbientProps._getMat('cafeGlass', () => new THREE.MeshStandardMaterial({ color: 0xe0f7fa, transparent: true, opacity: 0.65, roughness: 0.1 }));

    // 1. Two bistro tables with striped umbrellas
    const tablePositions = [-2.2, 2.2];
    tablePositions.forEach((tx, idx) => {
      const tableGroup = new THREE.Group();
      tableGroup.position.set(tx, 0, 0);

      // Base & pedestal
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.04, 16), chromeMat);
      base.position.y = 0.02;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.76, 10), chromeMat);
      pole.position.y = 0.40;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 18), tableClothMat);
      top.position.y = 0.78;
      tableGroup.add(base, pole, top);

      // Centerpiece: candle glass & cocktail glasses
      const glass1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.14, 8), glassMat);
      glass1.position.set(0.12, 0.87, 0.08);
      const glass2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.14, 8), glassMat);
      glass2.position.set(-0.14, 0.87, -0.06);
      tableGroup.add(glass1, glass2);

      // Large 6-rib patio parasol umbrella
      const umbrellaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 8), chromeMat);
      umbrellaPole.position.y = 1.3;
      tableGroup.add(umbrellaPole);

      const uKey = idx % 2 === 0 ? (theme === 'coral' ? 'coral' : 'teal') : 'yellow';
      const uCol = idx % 2 === 0 ? (theme === 'coral' ? 0xff7043 : 0x00acc1) : 0xffd54f;
      const umbrellaMat = AmbientProps._getMat(`umb_${uKey}`, () => new THREE.MeshStandardMaterial({
        color: uCol,
        roughness: 0.75,
        side: THREE.DoubleSide
      }));
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.45, 8, 1, true), umbrellaMat);
      canopy.position.y = 2.4;
      tableGroup.add(canopy);

      // 4 Cafe Chairs surrounding table
      const chairAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
      chairAngles.forEach(ang => {
        const chair = new THREE.Group();
        chair.position.set(Math.cos(ang) * 0.78, 0, Math.sin(ang) * 0.78);
        chair.rotation.y = -ang - Math.PI / 2;

        // Legs
        const legGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6);
        for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
          const leg = new THREE.Mesh(legGeo, chromeMat);
          leg.position.set(lx, 0.22, lz);
          chair.add(leg);
        }

        // Cushion seat
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), cushionMat);
        seat.position.y = 0.46;
        // Backrest
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.04), chairRattanMat);
        back.position.set(0, 0.68, -0.19);
        chair.add(seat, back);
        tableGroup.add(chair);
      });

      group.add(tableGroup);
    });

    // 2. Terra-cotta Planter Boxes with lush green shrubs framing the terrace
    const planterMat = AmbientProps._getMat('planter', () => new THREE.MeshStandardMaterial({ color: 0xbf360c, roughness: 0.85 }));
    const shrubMat = AmbientProps._getMat('shrub', () => new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 }));
    const flowerMat = AmbientProps._getMat('flower', () => new THREE.MeshBasicMaterial({ color: 0xff4081 }));

    [-3.8, 3.8].forEach(px => {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.5), planterMat);
      planter.position.set(px, 0.25, 0.8);
      const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), shrubMat);
      shrub.position.set(px, 0.65, 0.8);
      // Small flowers
      for (let f = 0; f < 5; f++) {
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.06, 4, 4), flowerMat);
        flower.position.set(px + (Math.random() - 0.5) * 0.5, 0.72 + Math.random() * 0.2, 0.8 + (Math.random() - 0.5) * 0.4);
        group.add(flower);
      }
      group.add(planter, shrub);
    });

    // 3. Chalkboard Menu A-Frame Easel
    const boardWoodMat = AmbientProps._getMat('boardWood', () => new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9 }));
    const boardFaceMat = AmbientProps._getMat('boardFace', () => new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.95 }));
    const chalkFace1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.03), boardFaceMat);
    chalkFace1.position.set(0, 0.45, 1.2);
    chalkFace1.rotation.x = -0.15;
    const chalkFace2 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.03), boardFaceMat);
    chalkFace2.position.set(0, 0.45, 1.35);
    chalkFace2.rotation.x = 0.15;

    // Chalk menu lines
    const chalkMat = AmbientProps._getMat('chalk', () => new THREE.MeshBasicMaterial({ color: 0xffffff }));
    for (let l = 0; l < 4; l++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.38 - l * 0.04, 0.02, 0.01), chalkMat);
      line.position.set(0, 0.65 - l * 0.1, 1.18);
      line.rotation.x = -0.15;
      group.add(line);
    }
    group.add(chalkFace1, chalkFace2);

    return group;
  }

  static createBusShelter(x, z, rotY = 0) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    const steelMat = AmbientProps._getMat('busSteel', () => new THREE.MeshStandardMaterial({ color: 0x1b222c, metalness: 0.72, roughness: 0.35 }));
    const glassMat = AmbientProps._getMat('busGlass', () => new THREE.MeshStandardMaterial({
      color: 0x52f2ff,
      emissive: 0x1be0ff,
      emissiveIntensity: 0.78,
      metalness: 0.35,
      roughness: 0.18,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide
    }));
    const benchWoodMat = AmbientProps._getMat('busBenchWood', () => new THREE.MeshStandardMaterial({ color: 0x7c5a44, roughness: 0.75 }));
    const busAdMat = AmbientProps._getMat('busAd', () => new THREE.MeshBasicMaterial({ color: 0x52f2ff }));
    const busPlateMat = AmbientProps._getMat('busPlate', () => new THREE.MeshBasicMaterial({ color: 0x26e8ff }));

    // Upright steel posts
    const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8);
    for (const [px, pz] of [[-1.9, -0.75], [1.9, -0.75], [-1.9, 0.75], [1.9, 0.75]]) {
      const post = new THREE.Mesh(postGeo, steelMat);
      post.position.set(px, 1.35, pz);
      group.add(post);
    }

    // Illuminated cyan shelter roof & back wall
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.14, 2.0), glassMat);
    roof.position.set(0, 2.76, 0);
    roof.rotation.x = 0.05;
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(4.36, 0.16, 0.1), steelMat);
    roofTrim.position.set(0, 2.76, 0.98);
    group.add(roof, roofTrim);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 0.05), glassMat);
    backWall.position.set(0, 1.25, -0.72);
    group.add(backWall);

    // Illuminated Advertising Lightbox at end
    const adBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 1.4), steelMat);
    adBox.position.set(1.9, 1.2, 0);
    const adPoster = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), busAdMat);
    adPoster.rotation.y = -Math.PI / 2;
    adPoster.position.set(1.77, 1.2, 0);
    group.add(adBox, adPoster);

    // Passenger bench inside shelter
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.42), benchWoodMat);
    bench.position.set(-0.3, 0.48, -0.42);
    for (const bx of [-1.2, 0.6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.4), steelMat);
      leg.position.set(bx, 0.23, -0.42);
      group.add(leg);
    }
    group.add(bench);

    // Bus Stop Sign Post
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 8), steelMat);
    signPole.position.set(-2.5, 1.6, 0.7);
    const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.02), busPlateMat);
    signPlate.position.set(-2.5, 2.9, 0.7);
    group.add(signPole, signPlate);

    return group;
  }

  static createStreetVendorCart(x, z, rotY = 0, type = 'hotdog') {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    const frameMat = AmbientProps._getMat('vendorFrame', () => new THREE.MeshStandardMaterial({ color: 0x222933, roughness: 0.55, metalness: 0.35 }));
    const kioskBaseMat = AmbientProps._getMat(`vendorBase_${type}`, () => new THREE.MeshStandardMaterial({
      color: type === 'gelato' ? 0x6f455b : (type === 'smoothie' ? 0x285648 : 0x8c2e2e),
      roughness: 0.72
    }));
    const warmWindowMat = AmbientProps._getMat('vendorGlowWin', () => new THREE.MeshStandardMaterial({
      color: 0xffd782,
      emissive: 0xffbc54,
      emissiveIntensity: 0.88,
      roughness: 0.22
    }));

    // Warm miniature glowing street kiosk booth (matches diorama street kiosks)
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 1.45), kioskBaseMat);
    lowerWall.position.y = 0.48;

    const glowWindow = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.05, 1.25), warmWindowMat);
    glowWindow.position.y = 1.48;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 1.85), kioskBaseMat);
    roof.position.y = 2.12;
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.9), frameMat);
    roofTrim.position.y = 2.25;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 1.62), frameMat);
    counter.position.y = 0.98;

    group.add(lowerWall, glowWindow, roof, roofTrim, counter);
    return group;
  }

  static createBeachRentalKiosk(x, z, rotY = 0) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    const woodMat = AmbientProps._getMat('kioskWood', () => new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.85 }));
    const signMat = AmbientProps._getMat('kioskSign', () => new THREE.MeshBasicMaterial({ color: 0x00bcd4 }));
    const cutMat = AmbientProps._getMat('kioskCut', () => new THREE.MeshBasicMaterial({ color: 0x111111 }));

    // Wooden kiosk booth
    const booth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 1.8), woodMat);
    booth.position.y = 1.2;

    // Service window opening
    const windowCut = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.2), cutMat);
    windowCut.position.set(0, 1.45, 0.91);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.35), woodMat);
    shelf.position.set(0, 0.96, 1.05);

    // Kiosk sign banner
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 0.06), signMat);
    sign.position.set(0, 2.25, 0.94);
    group.add(booth, windowCut, shelf, sign);

    // Upright surfboards leaning against kiosk side
    const boardColors = [0xff5252, 0xffeb3b, 0x00e676, 0x7c4dff];
    boardColors.forEach((col, idx) => {
      const surfMat = AmbientProps._getMat(`surf_${col}`, () => new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.1 }));
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.1, 0.08), surfMat);
      board.position.set(1.15, 1.05, -0.5 + idx * 0.38);
      board.rotation.z = -0.15;
      group.add(board);
    });

    return group;
  }
}
