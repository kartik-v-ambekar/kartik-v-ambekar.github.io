import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Loads, normalizes, optimizes, and caches high-detail GLTF/GLB vehicle assets.
 * Automatically grounds tire bottoms to y = 0, aligns forward heading to +Z,
 * builds axis-aligned steer/spin wheel rigs with stationary brake calipers,
 * batches static chassis sub-meshes per material to keep draw calls low,
 * keeps LOD0 exterior body/trim/wheels 100% factory smooth with hidden-interior culling,
 * builds border-locked smooth mid-LOD and low-LOD geometries for high FPS at Tier Ultra,
 * and maps headlights, DRLs, taillights, brake lights, reverse lamps, and L/R indicators.
 */
export class VehicleAssetManager {
  static _cache = new Map();
  static _pending = new Map();
  static _loadingPromise = null;
  static _loader = null;

  static MODEL_SPECS = {
    hero_sedan: {
      url: '/models/hero_sedan.glb',
      rotateY: 0,
      scale: 1.0,
      hiddenPattern: /engine|radiator|frame-|shock-absorber|spring|suspension-|car-bottom|windshield wiper/i,
      lod0PaintKeep: 0.56,
      lod0TrimKeep: 0.42
    },
    luxury_coupe: {
      url: '/models/luxury_sedan.glb',
      rotateY: 0,
      scale: 0.90,
      hiddenPattern: /^Engine$|InteriorPedal|InteriorFloormats|BodyWindshieldWipers|BrakePad|BodyHoodInterior|BodyUnderside|InteriorFloor|InteriorCage|BodyHoodUnder|InteriorRearHatch|InteriorRearPanels|InteriorSeatsFrame|InteriorMid/i,
      lod0PaintKeep: 0.52,
      lod0TrimKeep: 0.34
    },
    supercar: {
      url: '/models/supercar.glb',
      rotateY: Math.PI,
      scale: 1.05,
      hiddenPattern: /carpet|interior_light|interior_dark|steering_|^brakes$|leather/i,
      lod0PaintKeep: 0.36,
      lod0TrimKeep: 0.28
    }
  };

  static _getLoader() {
    if (!VehicleAssetManager._loader) {
      const draco = new DRACOLoader();
      draco.setDecoderPath('/draco/gltf/');
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      VehicleAssetManager._loader = loader;
    }
    return VehicleAssetManager._loader;
  }

  static preloadAll() {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return Promise.resolve();
    }
    if (!VehicleAssetManager._loadingPromise) {
      VehicleAssetManager._loadingPromise = Promise.all(
        Object.entries(VehicleAssetManager.MODEL_SPECS).map(([key, spec]) =>
          VehicleAssetManager.loadTemplate(key, spec).catch((err) => {
            console.warn(`Could not load vehicle GLB '${key}':`, err);
            return null;
          })
        )
      );
    }
    return VehicleAssetManager._loadingPromise;
  }

  static async loadTemplate(key, spec = VehicleAssetManager.MODEL_SPECS[key]) {
    if (!spec) throw new Error(`Unknown vehicle template key '${key}'`);
    if (VehicleAssetManager._cache.has(key)) {
      return VehicleAssetManager._cache.get(key);
    }
    if (typeof window === 'undefined') return null;

    if (VehicleAssetManager._pending.has(key)) {
      return VehicleAssetManager._pending.get(key);
    }

    const promise = (async () => {
      const loader = VehicleAssetManager._getLoader();
      const gltf = await loader.loadAsync(spec.url);
      const template = await VehicleAssetManager._buildTemplate(key, gltf.scene, spec);
      VehicleAssetManager._cache.set(key, template);
      VehicleAssetManager._pending.delete(key);
      return template;
    })().catch((err) => {
      VehicleAssetManager._pending.delete(key);
      throw err;
    });

    VehicleAssetManager._pending.set(key, promise);
    return promise;
  }

  static async _simplifySmooth(geo, keepRatio, maxError = 0.012, minTris = 900) {
    if (!geo || !geo.attributes?.position) return geo;
    const rawTris = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
    if (rawTris <= minTris) return geo;

    let working = null;
    try {
      await MeshoptSimplifier.ready;
      working = geo.getIndex() === null ? mergeVertices(geo) : geo;
      const index = working.getIndex();
      const posAttr = working.getAttribute('position');
      if (!index || !posAttr || posAttr.count === 0) {
        if (working !== geo) working.dispose();
        return geo;
      }

      const positions = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        positions[i * 3] = posAttr.getX(i);
        positions[i * 3 + 1] = posAttr.getY(i);
        positions[i * 3 + 2] = posAttr.getZ(i);
      }

      const targetIndexCount = Math.max(3, Math.floor((index.count * keepRatio) / 3) * 3);
      const normAttr = working.getAttribute('normal');
      const uvAttr = working.getAttribute('uv');
      const stride = (normAttr ? 3 : 0) + (uvAttr ? 2 : 0);

      let indices;
      if (stride > 0) {
        const attrs = new Float32Array(posAttr.count * stride);
        const weights = [];
        if (normAttr) weights.push(0.35, 0.35, 0.35);
        if (uvAttr) weights.push(0.5, 0.5);
        for (let i = 0, o = 0; i < posAttr.count; i++) {
          if (normAttr) {
            attrs[o++] = normAttr.getX(i);
            attrs[o++] = normAttr.getY(i);
            attrs[o++] = normAttr.getZ(i);
          }
          if (uvAttr) {
            attrs[o++] = uvAttr.getX(i);
            attrs[o++] = uvAttr.getY(i);
          }
        }
        indices = MeshoptSimplifier.simplifyWithAttributes(
          index.array,
          positions,
          3,
          attrs,
          stride,
          weights,
          null,
          targetIndexCount,
          maxError,
          ['LockBorder']
        )[0];
      } else {
        indices = MeshoptSimplifier.simplify(
          index.array,
          positions,
          3,
          targetIndexCount,
          maxError,
          ['LockBorder']
        )[0];
      }

      const [remap, unique] = MeshoptSimplifier.compactMesh(indices);
      if (unique <= 0 || indices.length === 0) {
        if (working !== geo) working.dispose();
        return geo;
      }

      const out = new THREE.BufferGeometry();
      for (const name in working.attributes) {
        const attr = working.attributes[name];
        const sz = attr.itemSize;
        const nextAttr = new THREE.BufferAttribute(new attr.array.constructor(unique * sz), sz, attr.normalized);
        for (let i = 0; i < remap.length; i++) {
          const target = remap[i];
          if (target === 0xffffffff) continue;
          for (let k = 0; k < sz; k++) {
            nextAttr.setComponent(target, k, attr.getComponent(i, k));
          }
        }
        out.setAttribute(name, nextAttr);
      }
      out.setIndex(new THREE.BufferAttribute(indices, 1));
      if (working !== geo) working.dispose();
      return out;
    } catch (_) {
      if (working && working !== geo) working.dispose();
    }
    return geo;
  }

  static getTemplateSync(key) {
    return VehicleAssetManager._cache.get(key) || null;
  }

  static getTemplateKeyForType(type) {
    if (type === 'supercar') return 'supercar';
    if (type === 'convertible' || type === 'muscle') return 'luxury_coupe';
    // 'luxury_sedan', 'sedan', 'suv', 'taxi', 'police', 'van' use the 4-door executive GLB sedan
    return 'hero_sedan';
  }

  // Split a BufferGeometry cleanly by vertex X > 0 (Left in +Z-fwd space) vs X < 0 (Right)
  static _splitGeometryLeftRight(worldGeo) {
    const g = worldGeo.index ? worldGeo.toNonIndexed() : worldGeo.clone();
    const pos = g.attributes.position;
    if (!pos) return { left: null, right: null };

    const attrNames = Object.keys(g.attributes);
    const leftData = Object.fromEntries(attrNames.map(k => [k, []]));
    const rightData = Object.fromEntries(attrNames.map(k => [k, []]));

    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
      const target = cx >= 0 ? leftData : rightData;
      for (const name of attrNames) {
        const attr = g.attributes[name];
        const sz = attr.itemSize;
        for (let v = 0; v < 3; v++) {
          const idx = (i + v) * sz;
          for (let c = 0; c < sz; c++) {
            target[name].push(attr.array[idx + c]);
          }
        }
      }
    }

    const buildPart = (data) => {
      if (data.position.length === 0) return null;
      const out = new THREE.BufferGeometry();
      for (const name of attrNames) {
        out.setAttribute(name, new THREE.Float32BufferAttribute(data[name], g.attributes[name].itemSize));
      }
      return out;
    };

    const res = { left: buildPart(leftData), right: buildPart(rightData) };
    g.dispose();
    return res;
  }

  static _mergeNormalized(geos) {
    if (!geos || geos.length === 0) return null;
    if (geos.length === 1) return geos[0];

    const nonIdx = geos.map(g => (g.index ? g.toNonIndexed() : g.clone()));
    const commonAttrs = Object.keys(nonIdx[0].attributes).filter(attr =>
      nonIdx.every(g => Boolean(g.attributes[attr]) && g.attributes[attr].itemSize === nonIdx[0].attributes[attr].itemSize)
    );

    for (const g of nonIdx) {
      for (const attr of Object.keys(g.attributes)) {
        if (!commonAttrs.includes(attr)) g.deleteAttribute(attr);
      }
    }

    const merged = mergeGeometries(nonIdx, false);
    nonIdx.forEach(g => g.dispose());
    geos.forEach(g => g.dispose());
    return merged;
  }

  static _tuneMaterial(mat, role, key = '') {
    // Eliminate KHR_materials_transmission / iridescence so WebGLRenderer skips full-scene transmission double-render!
    if ('transmission' in mat) mat.transmission = 0;
    if ('thickness' in mat) mat.thickness = 0;
    if ('iridescence' in mat) mat.iridescence = 0;

    mat.envMapIntensity = Math.max(mat.envMapIntensity || 1.0, role === 'glass' ? 2.0 : 1.45);
    if (role === 'paint' && mat.isMeshStandardMaterial) {
      mat.metalness = Math.max(mat.metalness ?? 0.5, 0.55);
      mat.roughness = Math.min(mat.roughness ?? 0.25, 0.22);
      if ('clearcoat' in mat) {
        mat.clearcoat = 1.0;
        mat.clearcoatRoughness = 0.08;
      }
      mat.envMapIntensity = 2.35;
    } else if (role === 'tail_glass' && mat.isMeshStandardMaterial) {
      mat.transparent = true;
      mat.opacity = 0.28;
      mat.depthWrite = false;
      mat.roughness = 0.06;
      mat.metalness = 0.1;
      mat.color.setHex(0x8a0914);
      if ('emissive' in mat) {
        mat.emissive.setHex(0x450005);
        mat.emissiveIntensity = 0.22;
      }
      mat.envMapIntensity = 2.0;
    } else if (role === 'glass' && mat.isMeshStandardMaterial) {
      mat.roughness = 0.06;
      mat.metalness = key === 'supercar' ? 0.35 : 0.2;
      mat.envMapIntensity = 2.1;
      mat.transparent = true;
      if (key === 'supercar') {
        mat.color.setHex(0x0b1018);
        mat.opacity = 0.78;
      } else {
        mat.opacity = Math.min(mat.opacity ?? 0.52, 0.52);
      }
      mat.depthWrite = false;
    } else if (mat.isMeshStandardMaterial) {
      if ('clearcoat' in mat) mat.clearcoat = 0;
    }
    return mat;
  }

  static _classifyNodeRole(key, nodeName, matName) {
    const n = `${nodeName || ''} ${matName || ''}`;

    // Wheels
    if (key === 'hero_sedan') {
      if (/brake-caliper/i.test(nodeName)) return 'caliper';
      if (/Wheel_(LF|RF|LR|RR)|generic-tire|generic-wheel|brake-disc|Name-Wheel/i.test(nodeName)) return 'wheel';
    } else if (key === 'luxury_coupe') {
      if (/BrakePad/i.test(nodeName)) return 'caliper';
      if (/Wheel(Front|Rear)[LR]/i.test(nodeName) || /Tireside|Tiretread|Rim/i.test(matName)) return 'wheel';
    } else if (key === 'supercar') {
      if (/brake$/i.test(nodeName)) return 'caliper';
      if (/wheel_(fl|fr|rl|rr)|^wheel$|^tire$|^rim_|^centre$|^nuts$/i.test(nodeName)) return 'wheel';
    }

    // Specific lighting roles
    if (key === 'hero_sedan') {
      if (/headlights-led-(l|r)_/i.test(nodeName)) return 'indicator_front';
      if (/headlight-projector|headlights-drl/i.test(nodeName)) return 'headlight';
      if (/taillight-lens-/i.test(nodeName)) return 'tail_glass';
      if (/taillight-trim-01-/i.test(nodeName)) return 'indicator_rear';
      if (/taillight-led-02/i.test(nodeName)) return 'reverse_light';
      if (/taillight-led-(l|r)|taillight-trim-(top|l|r)|taillight-back/i.test(nodeName)) return 'taillight_brake';
    } else if (key === 'luxury_coupe') {
      if (/Headlight/i.test(n)) return 'headlight';
      if (/Turnsignal|Signallight/i.test(n)) return 'indicator_rear';
      if (/Taillight|Brakelight/i.test(n)) return 'taillight_brake';
    } else if (key === 'supercar') {
      if (/^lights$/i.test(nodeName) || /Projector_Glass/i.test(matName)) return 'headlight';
      if (/Turn_Signal_LED|^leds$/i.test(n)) return 'indicator_split';
      if (/Taillight_Glass|lights_red|^brakes$/i.test(n)) return 'taillight_brake';
    }

    // Exterior paint vs glass vs dark trim
    if (/Car_Paint|Paint 1|Body_Color/i.test(matName)) return 'paint_primary';
    if (/Paint 2|yellow_trim/i.test(matName)) return 'paint_secondary';
    if (/Glass_ext|Glass_Gray|^Glass$|windshield|window/i.test(n) && !/Red|Headlight/i.test(n)) return 'glass';
    return 'static';
  }

  static _detectWheelSlot(x, z) {
    if (z >= 0) return x >= 0 ? 'FL' : 'FR';
    return x >= 0 ? 'RL' : 'RR';
  }

  static async _buildTemplate(key, rawScene, spec) {
    const rootWrap = new THREE.Group();
    if (spec.rotateY) rawScene.rotation.y = spec.rotateY;
    rawScene.scale.setScalar(spec.scale);
    rootWrap.add(rawScene);
    rootWrap.updateMatrixWorld(true);

    // Measure true tire floor bottom so tires touch y = 0.000 exactly
    const fullBox = new THREE.Box3();
    const wheelHubBoxes = { FL: new THREE.Box3(), FR: new THREE.Box3(), RL: new THREE.Box3(), RR: new THREE.Box3() };
    const wheelMeshesTemp = { FL: [], FR: [], RL: [], RR: [] };
    const caliperMeshesTemp = { FL: [], FR: [], RL: [], RR: [] };

    const collectInfo = [];
    rawScene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      // Walk up ancestors to check parent naming (crucial when child mesh is named "Object_241")
      let semanticName = obj.name || '';
      let p = obj.parent;
      while (p && p !== rawScene) {
        if (p.name && !/^Object_|^RootNode|^GLTF_|^Sketchfab/i.test(p.name)) {
          semanticName = `${p.name} ${semanticName}`;
        }
        p = p.parent;
      }

      if (spec.hiddenPattern && (spec.hiddenPattern.test(obj.name || '') || spec.hiddenPattern.test(obj.parent?.name || ''))) return;

      const worldBox = new THREE.Box3().setFromObject(obj);
      fullBox.union(worldBox);

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const matName = mats.map(m => m?.name || '').join(' ');
      const role = VehicleAssetManager._classifyNodeRole(key, semanticName, matName);

      // Assign wheel/caliper to its corner slot by world position
      const center = worldBox.getCenter(new THREE.Vector3());
      if (role === 'wheel' || role === 'caliper') {
        const slot = VehicleAssetManager._detectWheelSlot(center.x, center.z);
        if (role === 'wheel') {
          wheelHubBoxes[slot].union(worldBox);
          wheelMeshesTemp[slot].push({ obj, worldMat: obj.matrixWorld.clone(), mat: mats[0] });
        } else {
          caliperMeshesTemp[slot].push({ obj, worldMat: obj.matrixWorld.clone(), mat: mats[0] });
        }
        return;
      }

      collectInfo.push({ obj, worldMat: obj.matrixWorld.clone(), mats, role, semanticName, worldBox });
    });

    // Ground offset brings lowest tire point cleanly to y = 0.000
    let tireMinY = Infinity;
    for (const slot of ['FL', 'FR', 'RL', 'RR']) {
      if (!wheelHubBoxes[slot].isEmpty()) {
        tireMinY = Math.min(tireMinY, wheelHubBoxes[slot].min.y);
      }
    }
    const groundYShift = Number.isFinite(tireMinY) ? -tireMinY : -fullBox.min.y;
    const shiftMat = new THREE.Matrix4().makeTranslation(0, groundYShift, 0);

    fullBox.min.y += groundYShift;
    fullBox.max.y += groundYShift;

    // Build shared baked wheel geometry slots (centered at wheel hub so steer/spin axes are pure car +Y / +X)
    const wheelSlots = {};
    let avgWheelRadius = 0.35;
    let wheelCount = 0;

    for (const slot of ['FL', 'FR', 'RL', 'RR']) {
      const box = wheelHubBoxes[slot].clone();
      box.min.y += groundYShift;
      box.max.y += groundYShift;

      const hub = box.getCenter(new THREE.Vector3());
      const radius = Math.max(0.28, (box.max.y - box.min.y) * 0.5);
      if (!box.isEmpty()) {
        avgWheelRadius += radius;
        wheelCount++;
      }

      const hubInv = new THREE.Matrix4().makeTranslation(-hub.x, -hub.y, -hub.z);
      const bakeRelative = async (items, keepRatio = 0.45) => {
        const byMat = new Map();
        for (const it of items) {
          const g = it.obj.geometry.clone();
          g.applyMatrix4(it.worldMat);
          g.applyMatrix4(shiftMat);
          g.applyMatrix4(hubInv);
          const m = it.mat;
          if (!byMat.has(m)) byMat.set(m, []);
          byMat.get(m).push(g);
        }
        const parts = [];
        for (const [mat, geos] of byMat.entries()) {
          let merged = VehicleAssetManager._mergeNormalized(geos);
          if (merged) {
            if (keepRatio < 0.99) {
              const simplified = await VehicleAssetManager._simplifySmooth(merged, keepRatio, 0.005, 1100);
              if (simplified !== merged) {
                merged.dispose();
                merged = simplified;
              }
            }
            VehicleAssetManager._tuneMaterial(mat, 'wheel', key);
            parts.push({ geometry: merged, material: mat });
          }
        }
        return parts;
      };

      const wheelKeep = key === 'supercar' ? 0.30 : (key === 'luxury_coupe' ? 0.28 : 0.48);
      wheelSlots[slot] = {
        hub: new THREE.Vector3(hub.x, radius, hub.z),
        radius,
        spinParts: await bakeRelative(wheelMeshesTemp[slot], wheelKeep),
        caliperParts: await bakeRelative(caliperMeshesTemp[slot], 0.30)
      };
    }

    if (wheelCount > 0) avgWheelRadius /= (wheelCount + 1); // blend cleanly -> actually exact mean:
    const exactAvgRadius = wheelCount > 0
      ? ['FL', 'FR', 'RL', 'RR'].reduce((s, k) => s + wheelSlots[k].radius, 0) / wheelCount
      : 0.35;

    // Group chassis static parts & lighting meshes cleanly by (role, material)
    const staticBuckets = new Map();
    const paintPrimaryGeos = [];
    const paintSecondaryGeos = [];
    const headlightGeos = [];
    const taillightGeos = [];
    const reverseGeos = [];
    const indLeftGeos = [];
    const indRightGeos = [];

    for (const item of collectInfo) {
      const prims = item.obj.geometry.groups?.length && Array.isArray(item.obj.material)
        ? null
        : [{ mat: item.mats[0], geo: item.obj.geometry }];

      const bakeWorldGeo = (srcGeo) => {
        const g = srcGeo.clone();
        g.applyMatrix4(item.worldMat);
        g.applyMatrix4(shiftMat);
        return g;
      };

      if (item.role === 'paint_primary') {
        paintPrimaryGeos.push(bakeWorldGeo(item.obj.geometry));
      } else if (item.role === 'paint_secondary') {
        paintSecondaryGeos.push(bakeWorldGeo(item.obj.geometry));
      } else if (item.role === 'headlight') {
        headlightGeos.push(bakeWorldGeo(item.obj.geometry));
      } else if (item.role === 'reverse_light' || item.role === 'reverse_or_brake') {
        reverseGeos.push(bakeWorldGeo(item.obj.geometry));
        if (item.role === 'reverse_or_brake') {
          taillightGeos.push(bakeWorldGeo(item.obj.geometry));
        }
      } else if (item.role === 'taillight_brake') {
        taillightGeos.push(bakeWorldGeo(item.obj.geometry));
      } else if (item.role === 'indicator_front' || item.role === 'indicator_rear') {
        const g = bakeWorldGeo(item.obj.geometry);
        const cx = item.worldBox.getCenter(new THREE.Vector3()).x;
        if (cx >= 0) indLeftGeos.push(g);
        else indRightGeos.push(g);
      } else if (item.role === 'indicator_split') {
        const { left, right } = VehicleAssetManager._splitGeometryLeftRight(bakeWorldGeo(item.obj.geometry));
        if (left) indLeftGeos.push(left);
        if (right) indRightGeos.push(right);
      } else {
        const mat = prims ? prims[0].mat : item.mats[0];
        if (!mat) continue;
        VehicleAssetManager._tuneMaterial(mat, item.role, key);
        if (!staticBuckets.has(mat)) staticBuckets.set(mat, { role: item.role, geos: [] });
        staticBuckets.get(mat).geos.push(bakeWorldGeo(item.obj.geometry));
      }
    }

    // Gentle border-locked LOD0 optimization preserves factory curvature while slashing GPU vertex load 3x-5x
    const staticParts = [];
    const midDarkParts = [];
    const midGlassParts = [];
    const trimKeep = spec.lod0TrimKeep ?? 0.45;
    const paintKeep = spec.lod0PaintKeep ?? 0.55;

    for (const [mat, bucket] of staticBuckets.entries()) {
      let merged = VehicleAssetManager._mergeNormalized(bucket.geos);
      if (merged) {
        if (bucket.role !== 'glass' && bucket.role !== 'tail_glass' && trimKeep < 0.99) {
          const opt = await VehicleAssetManager._simplifySmooth(merged, trimKeep, 0.005, 1100);
          if (opt !== merged) {
            merged.dispose();
            merged = opt;
          }
        }
        staticParts.push({
          geometry: merged,
          material: mat,
          // Main body paint meshes already cast clean car shadow; skip micro trim/lights/glass in shadow map
          castShadow: false,
          receiveShadow: bucket.role !== 'tail_glass',
          renderOrder: bucket.role === 'glass' || bucket.role === 'tail_glass' ? 1 : 0
        });
        if (bucket.role === 'glass') {
          midGlassParts.push(merged.clone());
        } else if (bucket.role !== 'tail_glass') {
          midDarkParts.push(merged.clone());
        }
      }
    }

    let paintPrimaryGeo = VehicleAssetManager._mergeNormalized(paintPrimaryGeos);
    if (paintPrimaryGeo && paintKeep < 0.99) {
      const optP = await VehicleAssetManager._simplifySmooth(paintPrimaryGeo, paintKeep, 0.004, 1800);
      if (optP !== paintPrimaryGeo) {
        paintPrimaryGeo.dispose();
        paintPrimaryGeo = optP;
      }
    }

    let paintSecondaryGeo = VehicleAssetManager._mergeNormalized(paintSecondaryGeos);
    if (paintSecondaryGeo && paintKeep < 0.99) {
      const optS = await VehicleAssetManager._simplifySmooth(paintSecondaryGeo, paintKeep, 0.004, 1200);
      if (optS !== paintSecondaryGeo) {
        paintSecondaryGeo.dispose();
        paintSecondaryGeo = optS;
      }
    }

    const lowLod = VehicleAssetManager.buildSculptedSilhouetteGeos({
      width: fullBox.max.x - fullBox.min.x,
      height: fullBox.max.y - fullBox.min.y,
      length: fullBox.max.z - fullBox.min.z,
      wheelSlots,
      isSupercar: key === 'supercar'
    });

    // Build smooth Mid-LOD (38m..110m) preserving body curves, glass & wheels
    const midPaintGeo = paintPrimaryGeo
      ? await VehicleAssetManager._simplifySmooth(paintPrimaryGeo, 0.36, 0.010, 900)
      : null;
    const midSecGeo = paintSecondaryGeo
      ? await VehicleAssetManager._simplifySmooth(paintSecondaryGeo, 0.36, 0.010, 600)
      : null;

    let midGlassGeo = midGlassParts.length ? VehicleAssetManager._mergeNormalized(midGlassParts) : null;
    if (midGlassGeo) {
      const gOpt = await VehicleAssetManager._simplifySmooth(midGlassGeo, 0.45, 0.010, 500);
      if (gOpt !== midGlassGeo) {
        midGlassGeo.dispose();
        midGlassGeo = gOpt;
      }
    }

    let midTrimGeo = midDarkParts.length ? VehicleAssetManager._mergeNormalized(midDarkParts) : null;
    if (midTrimGeo) {
      const d = await VehicleAssetManager._simplifySmooth(midTrimGeo, 0.28, 0.012, 700);
      if (d !== midTrimGeo) {
        midTrimGeo.dispose();
        midTrimGeo = d;
      }
    }
    const midDarkGeos = [];
    if (midTrimGeo) midDarkGeos.push(midTrimGeo);
    if (lowLod.lowWheelsGeo) midDarkGeos.push(lowLod.lowWheelsGeo.clone());
    const midDarkGeo = midDarkGeos.length ? VehicleAssetManager._mergeNormalized(midDarkGeos) : null;

    return {
      key,
      bounds: {
        width: fullBox.max.x - fullBox.min.x,
        height: fullBox.max.y - fullBox.min.y,
        length: fullBox.max.z - fullBox.min.z,
        min: fullBox.min.clone(),
        max: fullBox.max.clone()
      },
      wheelRadius: exactAvgRadius,
      wheelSlots,
      staticParts,
      paintPrimaryGeo,
      paintSecondaryGeo,
      headlightGeo: VehicleAssetManager._mergeNormalized(headlightGeos),
      taillightGeo: VehicleAssetManager._mergeNormalized(taillightGeos),
      reverseGeo: VehicleAssetManager._mergeNormalized(reverseGeos),
      indLeftGeo: VehicleAssetManager._mergeNormalized(indLeftGeos),
      indRightGeo: VehicleAssetManager._mergeNormalized(indRightGeos),
      midLod: { paintGeo: midPaintGeo, secGeo: midSecGeo, glassGeo: midGlassGeo, darkGeo: midDarkGeo },
      lowLod
    };
  }

  /**
   * Generates a sleek curved aerodynamic ExtrudeGeometry car silhouette (replaces blocky 2-box placeholders).
   * Used both for distant LOD2 (>110m) and instant async placeholder during initial GLB stream.
   */
  static buildSculptedSilhouetteGeos({ width = 1.98, height = 1.38, length = 4.68, wheelSlots = null, isSupercar = false } = {}) {
    const w = Math.max(1.6, width);
    const h = Math.max(1.05, height);
    const l = Math.max(3.4, length);

    // 2D Side profile (x_2d = forward +Z, y_2d = up +Y)
    const bodyShape = new THREE.Shape();
    const ySkirt = Math.max(0.14, h * 0.14);
    const yHood = isSupercar ? h * 0.44 : h * 0.50;
    const yCowl = isSupercar ? h * 0.54 : h * 0.59;
    const yRoof = h * 0.94;
    const yTrunk = isSupercar ? h * 0.58 : h * 0.62;

    bodyShape.moveTo(-l * 0.45, ySkirt);
    bodyShape.lineTo(l * 0.46, ySkirt);
    bodyShape.quadraticCurveTo(l * 0.51, ySkirt + 0.08, l * 0.49, yHood * 0.72);
    bodyShape.quadraticCurveTo(l * 0.46, yHood, l * 0.21, yCowl);
    bodyShape.quadraticCurveTo(l * 0.08, yRoof, -l * 0.02, yRoof);
    bodyShape.quadraticCurveTo(-l * 0.20, yRoof, -l * 0.34, yTrunk * 1.15);
    bodyShape.quadraticCurveTo(-l * 0.46, yTrunk, -l * 0.50, yTrunk * 0.78);
    bodyShape.quadraticCurveTo(-l * 0.51, ySkirt + 0.06, -l * 0.45, ySkirt);

    const bevelT = Math.min(0.14, w * 0.065);
    const bodyDepth = Math.max(0.8, w * 0.94 - bevelT * 2);
    const lowPaintGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: bodyDepth,
      bevelEnabled: true,
      bevelThickness: bevelT,
      bevelSize: 0.055,
      bevelSegments: 2,
      curveSegments: 5
    });
    lowPaintGeo.translate(0, 0, -bodyDepth * 0.5);
    lowPaintGeo.rotateY(-Math.PI / 2);

    // Wraparound tinted greenhouse glass band seated cleanly over cabin pillars
    const glassShape = new THREE.Shape();
    glassShape.moveTo(-l * 0.32, yCowl + 0.03);
    glassShape.lineTo(l * 0.20, yCowl + 0.02);
    glassShape.quadraticCurveTo(l * 0.06, yRoof - 0.02, -l * 0.02, yRoof - 0.02);
    glassShape.quadraticCurveTo(-l * 0.18, yRoof - 0.03, -l * 0.32, yCowl + 0.03);

    const glassDepth = Math.max(0.6, w * 0.80);
    const lowGlassGeo = new THREE.ExtrudeGeometry(glassShape, {
      depth: glassDepth,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.025,
      bevelSegments: 1,
      curveSegments: 4
    });
    lowGlassGeo.translate(0, 0, -glassDepth * 0.5);
    lowGlassGeo.rotateY(-Math.PI / 2);

    // Dark lower aero splitter/diffuser + 4 sculpted cylindrical wheels
    const darkParts = [];
    const underTray = new THREE.BoxGeometry(w * 0.90, 0.10, l * 0.94);
    underTray.translate(0, ySkirt * 0.72, 0);
    darkParts.push(underTray);

    const wheelGeos = [];
    const rimParts = [];
    const defaultHalfW = w * 0.43;
    const defaultHalfL = l * 0.31;
    const fallbackHubs = {
      FL: { hub: new THREE.Vector3(defaultHalfW, 0.33, defaultHalfL), radius: 0.33 },
      FR: { hub: new THREE.Vector3(-defaultHalfW, 0.33, defaultHalfL), radius: 0.33 },
      RL: { hub: new THREE.Vector3(defaultHalfW, 0.33, -defaultHalfL), radius: 0.33 },
      RR: { hub: new THREE.Vector3(-defaultHalfW, 0.33, -defaultHalfL), radius: 0.33 }
    };

    for (const slot of ['FL', 'FR', 'RL', 'RR']) {
      const sd = wheelSlots?.[slot] || fallbackHubs[slot];
      if (!sd) continue;
      const r = sd.radius || 0.33;
      const cyl = new THREE.CylinderGeometry(r, r, 0.25, 14);
      cyl.rotateZ(Math.PI / 2);
      cyl.translate(sd.hub.x, sd.hub.y, sd.hub.z);
      wheelGeos.push(cyl);
      darkParts.push(cyl.clone());

      const rim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.265, 10);
      rim.rotateZ(Math.PI / 2);
      rim.translate(sd.hub.x, sd.hub.y, sd.hub.z);
      rimParts.push(rim);
    }

    const lowWheelsGeo = VehicleAssetManager._mergeNormalized(wheelGeos);
    const lowDarkGeo = VehicleAssetManager._mergeNormalized(darkParts);
    const lowRimGeo = VehicleAssetManager._mergeNormalized(rimParts);

    const hlL = new THREE.BoxGeometry(w * 0.20, 0.10, 0.08);
    hlL.translate(w * 0.33, yHood * 0.78, l * 0.49);
    const hlR = new THREE.BoxGeometry(w * 0.20, 0.10, 0.08);
    hlR.translate(-w * 0.33, yHood * 0.78, l * 0.49);
    const lowHeadGeo = VehicleAssetManager._mergeNormalized([hlL, hlR]);

    const tlL = new THREE.BoxGeometry(w * 0.24, 0.11, 0.08);
    tlL.translate(w * 0.33, yTrunk * 0.84, -l * 0.49);
    const tlR = new THREE.BoxGeometry(w * 0.24, 0.11, 0.08);
    tlR.translate(-w * 0.33, yTrunk * 0.84, -l * 0.49);
    const lowTailGeo = VehicleAssetManager._mergeNormalized([tlL, tlR]);

    return { lowPaintGeo, lowGlassGeo, lowDarkGeo, lowRimGeo, lowWheelsGeo, lowHeadGeo, lowTailGeo };
  }
}
