import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges static non-excluded Mesh children within a Group by shared
 * (material, castShadow, receiveShadow, renderOrder) key.
 * Cuts GPU draw calls dramatically while keeping identical materials, shadows, and transforms.
 */
export function mergeStaticGroupByMaterial(rootGroup, excludeSet = new Set()) {
  if (!rootGroup) return;
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

  const isExcluded = (obj) => {
    let cur = obj;
    while (cur && cur !== rootGroup) {
      if (excludeSet.has(cur)) return true;
      cur = cur.parent;
    }
    return excludeSet.has(obj);
  };

  const buckets = new Map();
  const matIds = new Map();
  let nextMatId = 1;
  const toRemove = [];

  rootGroup.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh || !obj.geometry) return;
    if (isExcluded(obj)) return;
    if (Array.isArray(obj.material)) return; // Preserve multi-material box faces cleanly
    const mat = obj.material;
    if (!mat) return;

    let matId = matIds.get(mat);
    if (!matId) {
      matId = nextMatId++;
      matIds.set(mat, matId);
    }

    const key = `${matId}_${obj.castShadow ? 1 : 0}_${obj.receiveShadow ? 1 : 0}_${obj.renderOrder || 0}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        renderOrder: obj.renderOrder || 0,
        items: []
      });
    }
    buckets.get(key).items.push(obj);
  });

  const localMat = new THREE.Matrix4();
  for (const bucket of buckets.values()) {
    if (bucket.items.length < 2) continue;

    const prepared = [];
    let commonAttrs = null;

    for (const obj of bucket.items) {
      let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      if (!g.attributes.position || g.attributes.position.count === 0) {
        g.dispose();
        continue;
      }
      localMat.multiplyMatrices(invRoot, obj.matrixWorld);
      g.applyMatrix4(localMat);

      if (!g.attributes.normal) g.computeVertexNormals();
      const attrNames = Object.keys(g.attributes).filter(k => k === 'position' || k === 'normal' || k === 'uv');
      if (commonAttrs === null) {
        commonAttrs = new Set(attrNames);
      } else {
        for (const k of commonAttrs) {
          if (!attrNames.includes(k)) commonAttrs.delete(k);
        }
      }
      prepared.push(g);
    }

    if (prepared.length < 2 || !commonAttrs || !commonAttrs.has('position')) {
      prepared.forEach(g => g.dispose());
      continue;
    }

    const keep = [...commonAttrs];
    for (const g of prepared) {
      for (const attr of Object.keys(g.attributes)) {
        if (!keep.includes(attr)) g.deleteAttribute(attr);
      }
    }

    const mergedGeo = mergeGeometries(prepared, false);
    prepared.forEach(g => g.dispose());
    if (!mergedGeo) continue;

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    if (bucket.renderOrder) mergedMesh.renderOrder = bucket.renderOrder;
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();
    rootGroup.add(mergedMesh);

    for (const obj of bucket.items) {
      toRemove.push(obj);
    }
  }

  const disposedGeos = new Set();
  for (const obj of toRemove) {
    if (obj.parent) obj.parent.remove(obj);
    if (obj.geometry && !disposedGeos.has(obj.geometry)) {
      disposedGeos.add(obj.geometry);
      obj.geometry.dispose();
    }
  }
}
