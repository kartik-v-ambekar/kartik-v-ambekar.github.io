import * as THREE from 'three';

/**
 * Clean Stylized Architectural PBR Texture Generator
 * Produces velvety satin asphalt, crisp architectural concrete & sidewalk slabs,
 * smooth neutral wall cladding (allowing clean crimson/olive/plum/slate tinting),
 * luminous glass curtain walls, warm storefront displays, streetlight pools,
 * and volumetric headlight beam decals without noisy grit or muddiness.
 */
export class TextureGenerator {
  static _seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  static heightToNormal(heightCtx, width, height, strength = 1.0) {
    const imgData = heightCtx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const normalCanvas = document.createElement('canvas');
    normalCanvas.width = width;
    normalCanvas.height = height;
    const nCtx = normalCanvas.getContext('2d');
    const nImgData = nCtx.createImageData(width, height);
    const nData = nImgData.data;

    const getH = (x, y) => {
      const px = (x + width) % width;
      const py = (y + height) % height;
      const idx = (py * width + px) * 4;
      return (data[idx] + data[idx + 1] + data[idx + 2]) / (3 * 255);
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const tl = getH(x - 1, y - 1);
        const l  = getH(x - 1, y);
        const bl = getH(x - 1, y + 1);
        const t  = getH(x, y - 1);
        const b  = getH(x, y + 1);
        const tr = getH(x + 1, y - 1);
        const r  = getH(x + 1, y);
        const br = getH(x + 1, y + 1);

        const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
        const dZ = 1.0 / strength;

        const len = Math.sqrt(dX * dX + dY * dY + dZ * dZ);
        const nx = (-dX / len) * 0.5 + 0.5;
        const ny = (-dY / len) * 0.5 + 0.5;
        const nz = (dZ / len) * 0.5 + 0.5;

        const idx = (y * width + x) * 4;
        nData[idx]     = Math.floor(nx * 255);
        nData[idx + 1] = Math.floor(ny * 255);
        nData[idx + 2] = Math.floor(nz * 255);
        nData[idx + 3] = 255;
      }
    }

    nCtx.putImageData(nImgData, 0, 0);
    const tex = new THREE.CanvasTexture(normalCanvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  // ─── 1. VELVETY SATIN DARK CHARCOAL ASPHALT ─────────────────────────────────
  static createAsphaltMaps() {
    const size = 256;
    const rand = TextureGenerator._seededRandom(101);

    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');

    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    const rCanvas = document.createElement('canvas');
    rCanvas.width = size; rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d');

    aCtx.fillStyle = '#151921';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#848484';
    rCtx.fillRect(0, 0, size, size);

    const aImg = aCtx.getImageData(0, 0, size, size);
    const hImg = hCtx.getImageData(0, 0, size, size);
    const rImg = rCtx.getImageData(0, 0, size, size);

    // Smooth dark surface with subtle satin driving-lane sheen (zero speckled grit)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const fine = (rand() - 0.5) * 4;
        const wave = Math.sin(x * 0.03) * Math.cos(y * 0.03) * 2;

        const nx = x / size;
        const wear1 = Math.exp(-Math.pow((nx - 0.28) / 0.1, 2));
        const wear2 = Math.exp(-Math.pow((nx - 0.72) / 0.1, 2));
        const wear = Math.max(wear1, wear2);

        const base = 24 + fine + wave - wear * 2;
        aImg.data[i]     = Math.max(14, Math.min(38, base * 0.92));
        aImg.data[i + 1] = Math.max(16, Math.min(42, base * 0.98));
        aImg.data[i + 2] = Math.max(20, Math.min(48, base * 1.15));

        const hVal = Math.max(115, Math.min(142, 128 + fine * 1.2));
        hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hVal;

        const rVal = Math.max(76, Math.min(155, 132 - wear * 44 + fine));
        rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      }
    }
    aCtx.putImageData(aImg, 0, 0);
    hCtx.putImageData(hImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;

    const roughnessMap = new THREE.CanvasTexture(rCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;

    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 0.55);

    return { albedoMap, normalMap, roughnessMap };
  }

  // ─── 2. CLEAN COOL-GREY SIDEWALK & ARCHITECTURAL BASE PAVING ───────────────
  static createConcreteMaps() {
    const size = 256;
    const rand = TextureGenerator._seededRandom(202);
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');

    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    aCtx.fillStyle = '#7e8692';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    const gridSize = size / 4;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const delta = Math.floor((rand() - 0.5) * 6);
        aCtx.fillStyle = `rgb(${126 + delta}, ${134 + delta}, ${146 + delta})`;
        aCtx.fillRect(gx * gridSize + 1, gy * gridSize + 1, gridSize - 2, gridSize - 2);
      }
    }

    aCtx.strokeStyle = 'rgba(38, 44, 54, 0.45)';
    aCtx.lineWidth = 1.5;
    hCtx.strokeStyle = 'rgb(70, 70, 70)';
    hCtx.lineWidth = 2;

    for (let c = 0; c <= size; c += gridSize) {
      aCtx.beginPath(); aCtx.moveTo(c, 0); aCtx.lineTo(c, size); aCtx.stroke();
      aCtx.beginPath(); aCtx.moveTo(0, c); aCtx.lineTo(size, c); aCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(c, 0); hCtx.lineTo(c, size); hCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(0, c); hCtx.lineTo(size, c); hCtx.stroke();
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 1.2);
    return { albedoMap, normalMap };
  }

  // Dark matte block plaza paving (contrasts cleanly with bright grey sidewalks)
  static createUrbanPavingMaps() {
    const size = 256;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');

    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    aCtx.fillStyle = '#232832';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    const step = 64;
    aCtx.strokeStyle = 'rgba(12, 16, 22, 0.5)';
    aCtx.lineWidth = 1.5;
    hCtx.strokeStyle = '#585858';
    hCtx.lineWidth = 2;
    for (let p = 0; p <= size; p += step) {
      aCtx.beginPath(); aCtx.moveTo(p, 0); aCtx.lineTo(p, size); aCtx.stroke();
      aCtx.beginPath(); aCtx.moveTo(0, p); aCtx.lineTo(size, p); aCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(p, 0); hCtx.lineTo(p, size); hCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(0, p); hCtx.lineTo(size, p); hCtx.stroke();
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 0.9);
    return { albedoMap, normalMap };
  }

  // ─── 3. SMOOTH DIORAMA FACADE MATERIALS (CLEAN ARCHITECTURAL FINISHES) ─────
  static createFacadeConcreteMaps() {
    const size = 256;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');
    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    // Clean bright neutral tintable matte surface
    aCtx.fillStyle = '#f2f1ed';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    const panel = 64;
    aCtx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    aCtx.lineWidth = 1.2;
    hCtx.strokeStyle = '#6c6c6c';
    hCtx.lineWidth = 1.5;

    for (let y = 0; y <= size; y += panel) {
      aCtx.beginPath(); aCtx.moveTo(0, y); aCtx.lineTo(size, y); aCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(0, y); hCtx.lineTo(size, y); hCtx.stroke();
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 0.8);
    return { albedoMap, normalMap };
  }

  static createMasonryMaps() {
    const size = 256;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');
    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    // Neutral clean matte masonry base so MeshStandardMaterial.color renders crisp crimson/plum/olive
    aCtx.fillStyle = '#efece8';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    aCtx.strokeStyle = 'rgba(0, 0, 0, 0.07)';
    aCtx.lineWidth = 1;
    hCtx.strokeStyle = '#6e6e6e';
    hCtx.lineWidth = 1.2;
    for (let y = 0; y <= size; y += 32) {
      aCtx.beginPath(); aCtx.moveTo(0, y); aCtx.lineTo(size, y); aCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(0, y); hCtx.lineTo(size, y); hCtx.stroke();
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 0.9);
    return { albedoMap, normalMap };
  }

  static createMetalCladdingMaps() {
    const size = 256;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');
    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    aCtx.fillStyle = '#dbe2ea';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    aCtx.strokeStyle = 'rgba(15, 25, 38, 0.16)';
    aCtx.lineWidth = 1.5;
    hCtx.strokeStyle = '#5c5c5c';
    hCtx.lineWidth = 2;
    for (let p = 0; p <= size; p += 64) {
      aCtx.beginPath(); aCtx.moveTo(0, p); aCtx.lineTo(size, p); aCtx.stroke();
      aCtx.beginPath(); aCtx.moveTo(p, 0); aCtx.lineTo(p, size); aCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(0, p); hCtx.lineTo(size, p); hCtx.stroke();
      hCtx.beginPath(); hCtx.moveTo(p, 0); hCtx.lineTo(p, size); hCtx.stroke();
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 1.0);
    return { albedoMap, normalMap };
  }

  // ─── 4. CLEAN STYLIZED WINDOW & STOREFRONT MAPS ────────────────────────────
  static createCurtainWallMaps(type = 'tower', variant = 0) {
    const size = 512;
    const rand = TextureGenerator._seededRandom(700 + variant * 97 + (type === 'hotel' ? 5000 : 0));

    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');

    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    const eCanvas = document.createElement('canvas');
    eCanvas.width = size; eCanvas.height = size;
    const eCtx = eCanvas.getContext('2d');

    const rCanvas = document.createElement('canvas');
    rCanvas.width = size; rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d');

    aCtx.fillStyle = type === 'hotel' ? '#131d28' : '#0f1c28';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#181818';
    rCtx.fillRect(0, 0, size, size);

    const cols = type === 'hotel' ? 6 : [4, 6, 5, 6][variant % 4];
    const rows = type === 'hotel' ? 10 : [10, 12, 10, 14][variant % 4];
    const cellW = size / cols;
    const cellH = size / rows;
    const mullionW = type === 'hotel' ? 5 : 4;

    const cyanPalette = ['#38f4ff', '#2ce8b5', '#5cf2ff'];
    const warmPalette = ['#ffbe55', '#ffd778', '#ff9e5e', '#f5e19e'];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cellW;
        const y = r * cellH;
        const innerX = x + mullionW;
        const innerY = y + mullionW;
        const innerW = cellW - mullionW * 2;
        const innerH = cellH - mullionW * 2;

        const isLit = type === 'hotel' ? (rand() < 0.30) : (rand() < 0.36);
        aCtx.fillStyle = isLit ? '#1c3448' : '#0b141e';
        aCtx.fillRect(innerX, innerY, innerW, innerH);

        if (isLit) {
          const palette = type === 'hotel' ? warmPalette : (variant % 2 === 0 ? cyanPalette : warmPalette);
          const colHex = palette[Math.floor(rand() * palette.length)];
          const brightness = 0.55 + rand() * 0.45;
          eCtx.save();
          eCtx.globalAlpha = brightness;
          eCtx.fillStyle = colHex;
          eCtx.fillRect(innerX + 1, innerY + 1, innerW - 2, innerH - 2);
          eCtx.restore();
        }
        hCtx.fillStyle = '#686868';
        hCtx.fillRect(innerX, innerY, innerW, innerH);
      }
    }

    aCtx.fillStyle = '#1f2936';
    hCtx.fillStyle = '#d4d4d4';
    rCtx.fillStyle = '#686868';

    for (let c = 0; c <= size; c += cellW) {
      aCtx.fillRect(c - mullionW * 0.5, 0, mullionW, size);
      hCtx.fillRect(c - mullionW * 0.5, 0, mullionW, size);
      rCtx.fillRect(c - mullionW * 0.5, 0, mullionW, size);
    }
    for (let r = 0; r <= size; r += cellH) {
      aCtx.fillRect(0, r - mullionW * 0.65, size, mullionW * 1.3);
      hCtx.fillRect(0, r - mullionW * 0.65, size, mullionW * 1.3);
      rCtx.fillRect(0, r - mullionW * 0.65, size, mullionW * 1.3);
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;

    const emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.RepeatWrapping;

    const roughnessMap = new THREE.CanvasTexture(rCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;

    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 1.8);

    return { albedoMap, emissiveMap, normalMap, roughnessMap };
  }

  static createStorefrontMaps(warmTint = '#ffcf7a') {
    const w = 256;
    const h = 128;
    const aCanvas = document.createElement('canvas');
    aCanvas.width = w; aCanvas.height = h;
    const aCtx = aCanvas.getContext('2d');

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w; eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d');

    aCtx.fillStyle = '#1d2632';
    aCtx.fillRect(0, 0, w, h);

    const aGrad = aCtx.createLinearGradient(0, 0, 0, h);
    aGrad.addColorStop(0, '#ffd996');
    aGrad.addColorStop(0.55, '#c98842');
    aGrad.addColorStop(1, '#36271e');
    aCtx.fillStyle = aGrad;
    aCtx.fillRect(6, 6, w - 12, h - 12);

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);
    const eGrad = eCtx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.55, w * 0.65);
    eGrad.addColorStop(0, warmTint);
    eGrad.addColorStop(0.7, 'rgba(240, 175, 90, 0.52)');
    eGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    eCtx.fillStyle = eGrad;
    eCtx.fillRect(6, 6, w - 12, h - 12);

    aCtx.fillStyle = '#161b22';
    eCtx.fillStyle = 'rgba(0,0,0,0.65)';
    for (const mx of [w * 0.33, w * 0.67]) {
      aCtx.fillRect(mx - 2, 0, 4, h);
      eCtx.fillRect(mx - 2, 0, 4, h);
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    const emissiveMap = new THREE.CanvasTexture(eCanvas);
    return { albedoMap, emissiveMap };
  }

  // Soft warm amber light pool under streetlamps & kiosks
  static createLightPoolTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size / 2;

    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 224, 155, 0.96)');
    grad.addColorStop(0.28, 'rgba(255, 198, 118, 0.58)');
    grad.addColorStop(0.62, 'rgba(255, 172, 92, 0.16)');
    grad.addColorStop(1.0, 'rgba(255, 160, 75, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return new THREE.CanvasTexture(canvas);
  }

  // Soft volumetric conical headlight beam decal projected along dark road
  static createHeadlightBeamTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.95, 4, size * 0.5, size * 0.55, size * 0.85);
    grad.addColorStop(0.0, 'rgba(255, 248, 225, 0.68)');
    grad.addColorStop(0.35, 'rgba(255, 238, 200, 0.28)');
    grad.addColorStop(0.75, 'rgba(220, 235, 255, 0.07)');
    grad.addColorStop(1.0, 'rgba(200, 225, 255, 0.0)');

    ctx.beginPath();
    ctx.moveTo(size * 0.34, size);
    ctx.lineTo(size * 0.66, size);
    ctx.lineTo(size * 0.98, size * 0.02);
    ctx.lineTo(size * 0.02, size * 0.02);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    return new THREE.CanvasTexture(canvas);
  }

  // Clean dark helipad circle with crisp white 'H' mark
  static createHelipadTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#d5dce4';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.40, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#e5ebf2';
    ctx.fillRect(size * 0.33, size * 0.26, size * 0.09, size * 0.48);
    ctx.fillRect(size * 0.58, size * 0.26, size * 0.09, size * 0.48);
    ctx.fillRect(size * 0.33, size * 0.455, size * 0.34, size * 0.09);

    return new THREE.CanvasTexture(canvas);
  }

  // ─── 5. TROPICAL BEACH SAND PBR MAPS ────────────────────────────────────────
  static createSandMaps() {
    const size = 512;
    const rand = TextureGenerator._seededRandom(808);
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');

    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    aCtx.fillStyle = '#b88c52';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    const aImg = aCtx.getImageData(0, 0, size, size);
    const hImg = hCtx.getImageData(0, 0, size, size);
    for (let i = 0; i < size * size * 4; i += 4) {
      const n = (rand() - 0.5) * 14;
      aImg.data[i]     = Math.max(135, Math.min(195, 172 + n));
      aImg.data[i + 1] = Math.max(108, Math.min(165, 138 + n));
      aImg.data[i + 2] = Math.max(64,  Math.min(115, 88 + n * 0.8));
      hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = 128 + n * 1.4;
    }
    aCtx.putImageData(aImg, 0, 0);
    hCtx.putImageData(hImg, 0, 0);

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 1.4);
    return { albedoMap, normalMap };
  }

  // ─── 6. MULTI-OCTAVE WATER WAVE NORMAL MAP ──────────────────────────────────
  static createWaterNormalMap(size = 512) {
    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    const hImg = hCtx.getImageData(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * Math.PI * 2;
        const ny = (y / size) * Math.PI * 2;
        const w1 = Math.sin(nx * 4.0 + ny * 2.5);
        const w2 = Math.sin(nx * 8.0 - ny * 6.0) * 0.5;
        const w3 = Math.sin(nx * 16.0 + ny * 14.0) * 0.25;
        const w4 = Math.sin(nx * 32.0 - ny * 28.0) * 0.125;
        const combined = (w1 + w2 + w3 + w4) / 1.875;

        const val = Math.floor(128 + combined * 110);
        const idx = (y * size + x) * 4;
        hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = val;
      }
    }
    hCtx.putImageData(hImg, 0, 0);

    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 3.8);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    return normalMap;
  }

  // ─── 7. BOARDWALK TIMBER ────────────────────────────────────────────────────
  static createBoardwalkMaps() {
    const size = 512;
    const rand = TextureGenerator._seededRandom(909);
    const aCanvas = document.createElement('canvas');
    aCanvas.width = size; aCanvas.height = size;
    const aCtx = aCanvas.getContext('2d');

    const hCanvas = document.createElement('canvas');
    hCanvas.width = size; hCanvas.height = size;
    const hCtx = hCanvas.getContext('2d');

    aCtx.fillStyle = '#997f60';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    const plankH = 32;
    for (let y = 0; y < size; y += plankH) {
      const plankTone = 148 + Math.floor((rand() - 0.5) * 20);
      aCtx.fillStyle = `rgb(${plankTone + 14}, ${plankTone}, ${plankTone - 20})`;
      aCtx.fillRect(0, y, size, plankH - 2);
      hCtx.fillStyle = '#303030';
      hCtx.fillRect(0, y + plankH - 2, size, 2);
    }

    const albedoMap = new THREE.CanvasTexture(aCanvas);
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    const normalMap = TextureGenerator.heightToNormal(hCtx, size, size, 1.8);
    return { albedoMap, normalMap };
  }
}
