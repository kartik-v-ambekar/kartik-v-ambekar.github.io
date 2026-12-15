import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Props } from './Props.js';
import { TextureGenerator } from './TextureGenerator.js';

/**
 * High-Performance Instanced Rendering Manager for Urban Props & Street Furniture
 * Batches thousands of detailed multi-part streetlights, ground light pools, benches,
 * bins, bollards, tree grates, palms, and beach furniture into minimal draw calls.
 */
export class InstancedPropsManager {
  constructor(scene) {
    this.scene = scene;

    // Instance transform collectors
    this.palmInstances = [];
    this.bollardPostInstances = [];
    this.bollardLampInstances = [];
    this.steelBollardInstances = [];
    this.treeGrateInstances = [];
    this.streetLightInstances = [];
    this.storefrontLightInstances = [];
    this.benchInstances = [];
    this.trashBinInstances = [];
    this.loungerInstances = [];
    this.parasolInstances = [];

    this.instancedMeshes = [];

    // Shared Materials
    this.bollardMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.85 });
    this.bollardLightMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b3,
      emissive: 0xffb74d,
      emissiveIntensity: 0.45,
      roughness: 0.25
    });

    this.steelMat = new THREE.MeshStandardMaterial({ color: 0x20262e, metalness: 0.85, roughness: 0.32 });
    this.ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.78, roughness: 0.48 });
    this.benchMat = new THREE.MeshStandardMaterial({ color: 0x6d4c32, roughness: 0.72 });
    this.binMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.38 });
    this.fabricMat = new THREE.MeshStandardMaterial({ color: 0x0288d1, roughness: 0.85 });
    this.loungerWoodMat = new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.75 });

    // Streetlight LED lens & soft quadratic ground light-pool materials (animated by WeatherSystem)
    this.streetLampLensMat = new THREE.MeshBasicMaterial({
      color: 0xfff0cc
    });

    this.lightPoolTex = TextureGenerator.createLightPoolTexture();
    this.lightPoolMat = new THREE.MeshBasicMaterial({
      map: this.lightPoolTex,
      color: 0xffc66e,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
  }

  // ─── COLLECTORS ────────────────────────────────────────────────────────────

  addPalm(x, y, z, height = 12, rotY = 0, leanFactor = 1.0) {
    this.palmInstances.push({ x, y, z, height, rotY, leanFactor });
  }

  addBollard(x, y, z) {
    this.bollardPostInstances.push({ x, y: y + 0.45, z });
    this.bollardLampInstances.push({ x, y: y + 0.82, z });
  }

  addSteelBollard(x, y, z) {
    this.steelBollardInstances.push({ x, y, z });
  }

  addTreeGrate(x, y, z) {
    this.treeGrateInstances.push({ x, y, z });
  }

  addStreetLight(x, y, z, rotY = 0) {
    this.streetLightInstances.push({ x, y, z, rotY });
  }

  addStorefrontLightPool(x, y, z) {
    this.storefrontLightInstances.push({ x, y, z });
  }

  addBench(x, y, z, rotY = 0) {
    this.benchInstances.push({ x, y, z, rotY });
  }

  addTrashBin(x, y, z) {
    this.trashBinInstances.push({ x, y, z });
  }

  addLounger(x, y, z, rotY = 0) {
    this.loungerInstances.push({ x, y, z, rotY });
  }

  addParasol(x, y, z, rotY = 0) {
    this.parasolInstances.push({ x, y, z, rotY });
  }

  // ─── BUILD INSTANCED MESHES ────────────────────────────────────────────────
  build() {
    this.buildBollards();
    this.buildSteelBollards();
    this.buildTreeGrates();
    this.buildPalms();
    this.buildStreetLights();
    this.buildLightPools();
    this.buildBenches();
    this.buildTrashBins();
    this.buildBeachFurniture();
  }

  buildBollards() {
    const count = this.bollardPostInstances.length;
    if (count === 0) return;

    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.9, 8);
    const postMesh = new THREE.InstancedMesh(postGeo, this.bollardMat, count);
    postMesh.receiveShadow = true;

    const lampGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.15, 8);
    const lampMesh = new THREE.InstancedMesh(lampGeo, this.bollardLightMat, count);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const p = this.bollardPostInstances[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postMesh.setMatrixAt(i, dummy.matrix);

      const l = this.bollardLampInstances[i];
      dummy.position.set(l.x, l.y, l.z);
      dummy.updateMatrix();
      lampMesh.setMatrixAt(i, dummy.matrix);
    }

    postMesh.instanceMatrix.needsUpdate = true;
    lampMesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(postMesh, this.bollardPostInstances);
    this.computeAccurateBounding(lampMesh, this.bollardLampInstances);

    this.scene.add(postMesh, lampMesh);
    this.instancedMeshes.push(postMesh, lampMesh);
  }

  buildSteelBollards() {
    const count = this.steelBollardInstances.length;
    if (count === 0) return;

    const base = new THREE.CylinderGeometry(0.11, 0.13, 0.08, 10);
    base.translate(0, 0.04, 0);
    const shaft = new THREE.CylinderGeometry(0.08, 0.085, 0.85, 10);
    shaft.translate(0, 0.46, 0);
    const cap = new THREE.SphereGeometry(0.08, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
    cap.translate(0, 0.88, 0);

    const geo = mergeGeometries([base, shaft, cap], false);
    const mesh = new THREE.InstancedMesh(geo, this.steelMat, count);
    mesh.castShadow = false;
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const b = this.steelBollardInstances[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(mesh, this.steelBollardInstances);
    this.scene.add(mesh);
    this.instancedMeshes.push(mesh);
  }

  buildTreeGrates() {
    const count = this.treeGrateInstances.length;
    if (count === 0) return;

    const frame = new THREE.BoxGeometry(2.1, 0.04, 2.1);
    frame.translate(0, 0.02, 0);
    const collar = new THREE.CylinderGeometry(0.55, 0.58, 0.06, 12);
    collar.translate(0, 0.03, 0);

    const geo = mergeGeometries([frame, collar], false);
    const mesh = new THREE.InstancedMesh(geo, this.ironMat, count);
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const g = this.treeGrateInstances[i];
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(mesh, this.treeGrateInstances);
    this.scene.add(mesh);
    this.instancedMeshes.push(mesh);
  }

  buildPalms() {
    const palmCount = this.palmInstances.length;
    if (palmCount === 0) return;

    const curvePoints = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.12, 2.4, 0.1),
      new THREE.Vector3(0.35, 5.5, 0.28),
      new THREE.Vector3(0.65, 8.8, 0.52),
      new THREE.Vector3(0.85, 11.2, 0.72),
      new THREE.Vector3(0.95, 12.5, 0.82)
    ];
    const curve = new THREE.CatmullRomCurve3(curvePoints);
    const trunkGeo = new THREE.TubeGeometry(curve, 20, 0.35, 8, false);

    const barkTex = Props.getPalmBarkTexture();
    const trunkMat = new THREE.MeshStandardMaterial({
      map: barkTex,
      roughness: 0.9,
      metalness: 0.05
    });

    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;

    const frondsPerPalm = 11;
    const frondGeo = new THREE.PlaneGeometry(1.45, 5.8, 2, 6);
    frondGeo.translate(0, 2.9, 0);
    const pos = frondGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / 5.8));
      const droop = Math.pow(t, 1.85) * 3.1;
      pos.setZ(i, -droop);
    }
    frondGeo.computeVertexNormals();

    const textures = Props.getPalmFrondTextures();
    // Cutout alphaTest without transparent blending puts fronds into fast opaque early-Z pass
    const frondMat = new THREE.MeshStandardMaterial({
      map: textures.greenTex,
      alphaTest: 0.35,
      transparent: false,
      side: THREE.DoubleSide,
      roughness: 0.45,
      metalness: 0.1
    });

    const totalFronds = palmCount * frondsPerPalm;
    const frondMesh = new THREE.InstancedMesh(frondGeo, frondMat, totalFronds);
    frondMesh.castShadow = false;
    frondMesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const frondDummy = new THREE.Object3D();

    let frondIdx = 0;
    for (let i = 0; i < palmCount; i++) {
      const palm = this.palmInstances[i];
      const scaleY = palm.height / 12.5;

      dummy.position.set(palm.x, palm.y, palm.z);
      dummy.rotation.set(0, palm.rotY, 0);
      dummy.scale.set(1.0, scaleY, 1.0);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      const crownTop = new THREE.Vector3(0.95, 12.5 * scaleY, 0.82)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), palm.rotY)
        .add(new THREE.Vector3(palm.x, palm.y, palm.z));

      for (let f = 0; f < frondsPerPalm; f++) {
        const ang = (f / frondsPerPalm) * Math.PI * 2 + palm.rotY;
        const pitch = 0.96 + (f % 3) * 0.24;

        frondDummy.position.copy(crownTop);
        frondDummy.rotation.set(0, 0, 0);
        frondDummy.rotation.y = ang;
        frondDummy.rotateX(pitch);
        frondDummy.scale.set(scaleY, scaleY, scaleY);
        frondDummy.updateMatrix();

        frondMesh.setMatrixAt(frondIdx++, frondDummy.matrix);
      }
    }

    trunkMesh.instanceMatrix.needsUpdate = true;
    frondMesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(trunkMesh, this.palmInstances);
    this.computeAccurateBounding(frondMesh, this.palmInstances);

    this.scene.add(trunkMesh, frondMesh);
    this.instancedMeshes.push(trunkMesh, frondMesh);
  }

  buildStreetLights() {
    const count = this.streetLightInstances.length;
    if (count === 0) return;

    // 1. Detailed Pole + Curved Swan-Neck Cantilever Arm + Housing (merged into 1 geometry!)
    const basePlinth = new THREE.CylinderGeometry(0.24, 0.30, 0.45, 10);
    basePlinth.translate(0, 0.225, 0);
    const pole = new THREE.CylinderGeometry(0.08, 0.16, 8.6, 10);
    pole.translate(0, 4.7, 0);
    const arm1 = new THREE.CylinderGeometry(0.06, 0.075, 1.6, 8);
    arm1.rotateZ(-1.15);
    arm1.translate(0.72, 9.15, 0);
    const arm2 = new THREE.CylinderGeometry(0.055, 0.06, 1.35, 8);
    arm2.rotateZ(-1.42);
    arm2.translate(1.98, 9.38, 0);
    const head = new THREE.BoxGeometry(0.85, 0.18, 0.42);
    head.translate(2.75, 9.32, 0);

    const poleGeo = mergeGeometries([basePlinth, pole, arm1, arm2, head], false);
    const lightMesh = new THREE.InstancedMesh(poleGeo, this.steelMat, count);
    lightMesh.castShadow = false;

    // 2. Warm LED Luminaire Lens underneath Cobra-Head Housing
    const bulbGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 10);
    bulbGeo.translate(2.75, 9.21, 0);
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, this.streetLampLensMat, count);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const s = this.streetLightInstances[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lightMesh.setMatrixAt(i, dummy.matrix);
      bulbMesh.setMatrixAt(i, dummy.matrix);
    }

    lightMesh.instanceMatrix.needsUpdate = true;
    bulbMesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(lightMesh, this.streetLightInstances);
    this.computeAccurateBounding(bulbMesh, this.streetLightInstances);

    this.scene.add(lightMesh, bulbMesh);
    this.instancedMeshes.push(lightMesh, bulbMesh);
  }

  buildLightPools() {
    // Soft warm amber ground pools under streetlamps & glowing kiosks/storefronts
    const pools = [];
    this.streetLightInstances.forEach(s => {
      const lx = s.x + Math.cos(s.rotY) * 2.75;
      const lz = s.z - Math.sin(s.rotY) * 2.75;
      pools.push({ x: lx, y: 0.032, z: lz, scale: 17.5 });
    });
    this.storefrontLightInstances.forEach(sf => {
      pools.push({ x: sf.x, y: 0.155, z: sf.z, scale: 10.5 });
    });

    if (pools.length === 0) return;

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.InstancedMesh(geo, this.lightPoolMat, pools.length);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < pools.length; i++) {
      const p = pools[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(p.scale, 1, p.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(mesh, pools);
    this.lightPoolMesh = mesh;
    this.scene.add(mesh);
    this.instancedMeshes.push(mesh);
  }

  buildBenches() {
    const count = this.benchInstances.length;
    if (count === 0) return;

    const woodParts = [];
    for (const sz of [-0.18, 0, 0.18]) {
      const slat = new THREE.BoxGeometry(1.9, 0.055, 0.13);
      slat.translate(0, 0.45, sz);
      woodParts.push(slat);
    }
    for (const by of [0.66, 0.84]) {
      const back = new THREE.BoxGeometry(1.9, 0.12, 0.055);
      back.rotateX(-0.15);
      back.translate(0, by, -0.28);
      woodParts.push(back);
    }

    const metalParts = [];
    for (const lx of [-0.82, 0.82]) {
      const legF = new THREE.BoxGeometry(0.06, 0.46, 0.06);
      legF.translate(lx, 0.23, 0.2);
      const legB = new THREE.BoxGeometry(0.06, 0.9, 0.06);
      legB.translate(lx, 0.45, -0.25);
      const arm = new THREE.BoxGeometry(0.06, 0.05, 0.5);
      arm.translate(lx, 0.64, -0.02);
      const armPost = new THREE.BoxGeometry(0.05, 0.2, 0.05);
      armPost.translate(lx, 0.54, 0.2);
      metalParts.push(legF, legB, arm, armPost);
    }

    const woodMesh = new THREE.InstancedMesh(mergeGeometries(woodParts, false), this.benchMat, count);
    const metalMesh = new THREE.InstancedMesh(mergeGeometries(metalParts, false), this.ironMat, count);
    woodMesh.castShadow = false;
    metalMesh.castShadow = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const b = this.benchInstances[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      woodMesh.setMatrixAt(i, dummy.matrix);
      metalMesh.setMatrixAt(i, dummy.matrix);
    }

    woodMesh.instanceMatrix.needsUpdate = true;
    metalMesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(woodMesh, this.benchInstances);
    this.computeAccurateBounding(metalMesh, this.benchInstances);

    this.scene.add(woodMesh, metalMesh);
    this.instancedMeshes.push(woodMesh, metalMesh);
  }

  buildTrashBins() {
    const count = this.trashBinInstances.length;
    if (count === 0) return;

    const plinth = new THREE.CylinderGeometry(0.29, 0.31, 0.08, 12);
    plinth.translate(0, 0.04, 0);
    const body = new THREE.CylinderGeometry(0.28, 0.26, 0.78, 12);
    body.translate(0, 0.47, 0);
    const collar = new THREE.CylinderGeometry(0.30, 0.30, 0.08, 12);
    collar.translate(0, 0.86, 0);
    const post1 = new THREE.BoxGeometry(0.04, 0.18, 0.04);
    post1.translate(-0.22, 0.96, 0);
    const post2 = new THREE.BoxGeometry(0.04, 0.18, 0.04);
    post2.translate(0.22, 0.96, 0);
    const hood = new THREE.CylinderGeometry(0.24, 0.31, 0.12, 12);
    hood.translate(0, 1.08, 0);

    const binGeo = mergeGeometries([plinth, body, collar, post1, post2, hood], false);
    const binMesh = new THREE.InstancedMesh(binGeo, this.binMat, count);
    binMesh.castShadow = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const b = this.trashBinInstances[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      binMesh.setMatrixAt(i, dummy.matrix);
    }

    binMesh.instanceMatrix.needsUpdate = true;
    this.computeAccurateBounding(binMesh, this.trashBinInstances);

    this.scene.add(binMesh);
    this.instancedMeshes.push(binMesh);
  }

  buildBeachFurniture() {
    const loungerCount = this.loungerInstances.length;
    if (loungerCount > 0) {
      const lGeo = new THREE.BoxGeometry(0.85, 0.32, 2.0);
      lGeo.translate(0, 0.16, 0);

      const lMesh = new THREE.InstancedMesh(lGeo, this.loungerWoodMat, loungerCount);
      lMesh.castShadow = false;

      const dummy = new THREE.Object3D();
      for (let i = 0; i < loungerCount; i++) {
        const l = this.loungerInstances[i];
        dummy.position.set(l.x, l.y, l.z);
        dummy.rotation.set(0, l.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lMesh.setMatrixAt(i, dummy.matrix);
      }
      lMesh.instanceMatrix.needsUpdate = true;
      this.computeAccurateBounding(lMesh, this.loungerInstances);
      this.scene.add(lMesh);
      this.instancedMeshes.push(lMesh);
    }

    const parasolCount = this.parasolInstances.length;
    if (parasolCount > 0) {
      const pGeo = new THREE.ConeGeometry(1.6, 0.7, 12);
      pGeo.translate(0, 2.4, 0);

      const pMesh = new THREE.InstancedMesh(pGeo, this.fabricMat, parasolCount);
      pMesh.castShadow = false;

      const dummy = new THREE.Object3D();
      for (let i = 0; i < parasolCount; i++) {
        const p = this.parasolInstances[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pMesh.setMatrixAt(i, dummy.matrix);
      }
      pMesh.instanceMatrix.needsUpdate = true;
      this.computeAccurateBounding(pMesh, this.parasolInstances);
      this.scene.add(pMesh);
      this.instancedMeshes.push(pMesh);
    }
  }

  // Ensures InstancedMesh frustum culling uses an accurate world-space bounding box
  computeAccurateBounding(instancedMesh, instanceList) {
    if (!instanceList || instanceList.length === 0) return;

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    instanceList.forEach(pt => {
      minX = Math.min(minX, pt.x - 16);
      maxX = Math.max(maxX, pt.x + 16);
      minY = Math.min(minY, (pt.y || 0) - 5);
      maxY = Math.max(maxY, (pt.y || 0) + 25);
      minZ = Math.min(minZ, pt.z - 16);
      maxZ = Math.max(maxZ, pt.z + 16);
    });

    const box = new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ));
    instancedMesh.geometry.boundingBox = box;
    instancedMesh.geometry.boundingSphere = new THREE.Sphere();
    box.getBoundingSphere(instancedMesh.geometry.boundingSphere);
    instancedMesh.frustumCulled = true;
  }

  dispose() {
    this.instancedMeshes.forEach(mesh => {
      if (mesh.geometry) mesh.geometry.dispose();
      this.scene.remove(mesh);
    });
    this.instancedMeshes = [];
  }
}
