import * as THREE from 'three';

/**
 * QualitySettings: Dynamic Performance Scaler & Accessibility Settings
 * Supports Ultra, High, Medium, and Low tiers, plus reduced motion preferences.
 */
export class QualitySettings {
  constructor(game) {
    this.game = game;

    // Load saved settings or default to ULTRA on desktop
    const savedTier = localStorage.getItem('portfolio_quality_tier');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(navigator.userAgent) || window.innerWidth < 768;

    this.tier = savedTier || (isMobile ? 'medium' : 'ultra');
    this.reducedMotion = prefersReducedMotion;

    // Quality Profiles
    this.profiles = {
      ultra: {
        label: 'ULTRA',
        pixelRatio: Math.min(window.devicePixelRatio || 1, 1.25),
        shadows: true,
        shadowMapSize: 2048,
        shadowType: 'pcfsoft',
        shadowDistance: 75,
        gtao: true,
        gtaoScale: 0.5,
        bloom: true,
        cameraFar: 800,
        lodNear: 240,
        lodFar: 300,
        maxVehicles: 10,
        maxPedestrians: 20
      },
      high: {
        label: 'HIGH',
        pixelRatio: Math.min(window.devicePixelRatio || 1, 1.25),
        shadows: true,
        shadowMapSize: 2048,
        shadowType: 'pcfsoft',
        shadowDistance: 90,
        gtao: true,
        gtaoScale: 0.4,
        bloom: true,
        cameraFar: 650,
        lodNear: 200,
        lodFar: 260,
        maxVehicles: 8,
        maxPedestrians: 18
      },
      medium: {
        label: 'MEDIUM',
        pixelRatio: 1.0,
        shadows: true,
        shadowMapSize: 1024,
        shadowType: 'pcf',
        shadowDistance: 50,
        gtao: false, // Bypassed for huge performance boost on integrated GPUs
        gtaoScale: 0.4,
        bloom: false,
        cameraFar: 450,
        lodNear: 150,
        lodFar: 200,
        maxVehicles: 6,
        maxPedestrians: 12
      },
      low: {
        label: 'PERFORMANCE',
        pixelRatio: 0.85,
        shadows: false, // Disabled for silky smooth 60 FPS on low-power devices
        shadowMapSize: 512,
        shadowType: 'basic',
        shadowDistance: 30,
        gtao: false,
        gtaoScale: 0.4,
        bloom: false,
        cameraFar: 320,
        lodNear: 110,
        lodFar: 150,
        maxVehicles: 4,
        maxPedestrians: 6
      }
    };
  }

  get currentProfile() {
    return this.profiles[this.tier] || this.profiles.ultra;
  }

  setTier(newTier) {
    if (!this.profiles[newTier]) return;
    this.tier = newTier;
    localStorage.setItem('portfolio_quality_tier', newTier);
    this.applySettings();
  }

  setReducedMotion(enabled) {
    this.reducedMotion = Boolean(enabled);
    document.body.classList.toggle('reduce-motion', this.reducedMotion);
  }

  applySettings() {
    const p = this.currentProfile;
    const g = this.game;
    if (!g || !g.renderer) return;

    const w = window.innerWidth;
    const h = window.innerHeight;

    // 1. Pixel Ratio & Composer Resolution Sync
    g.renderer.setPixelRatio(p.pixelRatio);
    if (g.composer) {
      g.composer.setPixelRatio(p.pixelRatio);
      g.composer.setSize(w, h);
    }

    // 2. Camera View Distance
    if (g.camera) {
      g.camera.far = p.cameraFar;
      g.camera.updateProjectionMatrix();
    }

    // 3. Shadow Rendering
    if (g.renderer.shadowMap) {
      const targetShadowType = p.shadowType === 'pcfsoft'
        ? THREE.PCFSoftShadowMap
        : (p.shadowType === 'pcf' ? THREE.PCFShadowMap : THREE.BasicShadowMap);
      if (g.renderer.shadowMap.type !== targetShadowType) {
        g.renderer.shadowMap.type = targetShadowType;
      }
      g.renderer.shadowMap.enabled = p.shadows;
      g.renderer.shadowMap.needsUpdate = true;
    }
    if (g.weather) {
      if (typeof g.weather.updateShadowSettings === 'function') {
        g.weather.updateShadowSettings(p);
      } else if (g.weather.dirLight) {
        g.weather.dirLight.castShadow = p.shadows;
        if (g.weather.dirLight.shadow) {
          g.weather.dirLight.shadow.mapSize.width = p.shadowMapSize;
          g.weather.dirLight.shadow.mapSize.height = p.shadowMapSize;
          if (g.weather.dirLight.shadow.map) {
            g.weather.dirLight.shadow.map.dispose();
            g.weather.dirLight.shadow.map = null;
          }
        }
      }
    }

    // 4. Post-Processing Pipeline Passes (Half-Res GTAO for Tier Ultra 60 FPS)
    if (g.gtaoPass) {
      g.gtaoPass.enabled = p.gtao;
      const gtaoScale = p.gtaoScale || 0.5;
      g.gtaoPass.setSize(
        Math.max(256, Math.floor(w * gtaoScale)),
        Math.max(256, Math.floor(h * gtaoScale))
      );
    }
    if (g.bloomPass) {
      g.bloomPass.enabled = p.bloom;
      g.bloomPass.setSize(
        Math.max(256, Math.floor(w * 0.5)),
        Math.max(256, Math.floor(h * 0.5))
      );
    }

    // 5. LOD Sector Distances & Traffic Entity Caps
    if (g.city && g.city.sectorManager) {
      g.city.sectorManager.setQualityDistances(p.lodNear, p.lodFar);
    }
    if (g.traffic && g.traffic.setQualityCaps) {
      g.traffic.setQualityCaps(p.maxVehicles, p.maxPedestrians);
    }

    // 6. Reduced Motion Body Class
    document.body.classList.toggle('reduce-motion', this.reducedMotion);

    // 7. Update UI Pill Text
    const qBadge = document.getElementById('quality-current-label');
    if (qBadge) {
      qBadge.textContent = p.label;
    }
  }
}
