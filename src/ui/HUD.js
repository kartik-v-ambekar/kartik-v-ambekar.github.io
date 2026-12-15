/**
 * Sophisticated Digital Portfolio HUD for Kartik V Ambekar
 * Translucent glass panels, dynamic district tracking, contextual interaction hints, and subtle notifications.
 */
export class HUD {
  constructor(radioPlayer) {
    this.radio = radioPlayer;

    // DOM Elements - Identity & District
    this.districtNameEl = document.getElementById('district-name');
    this.districtCoordsEl = document.getElementById('district-coords');
    this.timeBadgeEl = document.getElementById('hud-time-badge');

    // DOM Elements - Contextual Hint (Bottom Right)
    this.hintPanel = document.getElementById('hud-bottom-right');
    this.hintBadge = document.getElementById('hint-key-badge');
    this.hintAction = document.getElementById('hint-action');
    this.hintLabel = document.getElementById('hint-label');

    // Notifications & Banners
    this.banner = document.getElementById('notification-banner');
    this.bannerTitle = document.getElementById('banner-title');
    this.bannerSubtitle = document.getElementById('banner-subtitle');

    this.radioBanner = document.getElementById('radio-banner');
    this.radioStationName = document.getElementById('radio-station-name');
    this.radioGenre = document.getElementById('radio-genre');

    this.bannerTimeout = null;
    this.radioTimeout = null;

    this._lastTimeText = '';
    this._lastHintKey = '';
    this._lastHintAction = '';
    this._lastHintLabel = '';
    this._lastHintVisible = null;
  }

  showBanner(title, subtitle, duration = 4000) {
    if (this.bannerTimeout) clearTimeout(this.bannerTimeout);
    if (!this.banner) return;
    this.bannerTitle.textContent = title;
    this.bannerSubtitle.textContent = subtitle;
    this.banner.classList.add('visible');
    this.bannerTimeout = setTimeout(() => {
      this.banner.classList.remove('visible');
    }, duration);
  }

  showRadioChange(station) {
    if (this.radioTimeout) clearTimeout(this.radioTimeout);
    if (!this.radioBanner) return;
    this.radioStationName.textContent = station.name;
    this.radioGenre.textContent = station.genre;
    this.radioBanner.classList.add('visible');
    this.radioTimeout = setTimeout(() => {
      this.radioBanner.classList.remove('visible');
    }, 2800);
  }

  update(player, weather = null, portfolioLocations = [], nearbyVehicle = null, isModalOpen = false) {
    if (!player) return;

    // 1. Dynamic District & Location Computation
    let districtName = 'OCEAN DRIVE PROMENADE';
    let districtCoords = `LEONIDA • 25.76°N, 80.19°W • ELEV ${Math.max(1, Math.round(player.position.y * 3))}M`;

    // Check proximity to portfolio locations
    let nearestLandmark = null;
    let minDist = Infinity;
    if (portfolioLocations && portfolioLocations.length) {
      portfolioLocations.forEach(loc => {
        const dx = player.position.x - loc.markerPosition.x;
        const dz = player.position.z - loc.markerPosition.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 32 && dist < minDist) {
          minDist = dist;
          nearestLandmark = loc;
        }
      });
    }

    if (nearestLandmark && minDist < 28) {
      districtName = nearestLandmark.name;
      districtCoords = `${nearestLandmark.tagline} • WAYPOINT`;
    } else {
      const px = player.position.x;
      if (px > 145) {
        districtName = 'SOUTH BEACH & COASTAL SHORELINE';
      } else if (px >= 110) {
        districtName = 'OCEAN DRIVE PROMENADE';
      } else if (px >= 65) {
        districtName = 'ART DECO HISTORIC DISTRICT';
      } else if (px >= 20) {
        districtName = 'COLLINS AVENUE CORRIDOR';
      } else if (px >= -60) {
        districtName = 'DOWNTOWN FINANCIAL METROPOLIS';
      } else {
        districtName = 'WESTSIDE BOULEVARD & HIGHWAY';
      }
    }

    if (this.districtNameEl && this.districtNameEl.textContent !== districtName) {
      this.districtNameEl.textContent = districtName;
    }
    if (this.districtCoordsEl && this.districtCoordsEl.textContent !== districtCoords) {
      this.districtCoordsEl.textContent = districtCoords;
    }

    // Time of day badge (only mutate DOM when text actually changes)
    if (this.timeBadgeEl && weather) {
      const exactHour = weather.timeOfDay ?? 23;
      const h = Math.floor(exactHour);
      const m = Math.floor((exactHour % 1) * 60).toString().padStart(2, '0');
      let period = 'NIGHT';
      if (exactHour >= 6.0 && exactHour < 10.0) period = 'MORNING';
      else if (exactHour >= 10.0 && exactHour < 16.5) period = 'AFTERNOON';
      else if (exactHour >= 16.5 && exactHour < 18.8) period = 'GOLDEN HOUR';
      else if (exactHour >= 18.8 && exactHour < 20.3) period = 'SUNSET & DUSK';
      else period = 'NIGHT';
      const nextTimeText = `${period} • ${h}:${m}`;
      if (this._lastTimeText !== nextTimeText) {
        this._lastTimeText = nextTimeText;
        this.timeBadgeEl.textContent = nextTimeText;
      }
    }

    // 2. Contextual Interaction Hints (Bottom Right)
    if (isModalOpen) {
      if (this.hintPanel && this._lastHintVisible !== false) {
        this._lastHintVisible = false;
        this.hintPanel.classList.add('hidden');
      }
      return;
    }

    if (nearestLandmark && minDist < nearestLandmark.interactionRadius) {
      this.setHint('E', 'INTERACTION AVAILABLE', `EXPLORE ${nearestLandmark.name}`, true);
    } else if (player.inVehicle && player.currentVehicle) {
      const displayNames = {
        luxury_sedan: 'LUXURY SEDAN',
        supercar: 'SUPERCAR',
        suv: 'EXECUTIVE SUV',
        taxi: 'EXECUTIVE TAXI',
        convertible: 'GRAND COUPE',
        police: 'INTERCEPTOR',
        muscle: 'SPORTS SEDAN',
        van: 'EXECUTIVE VAN'
      };
      const vName = displayNames[player.currentVehicle.type] || (player.currentVehicle.type || 'VEHICLE').toUpperCase();
      this.setHint('F', 'VEHICLE ACTIVE', `EXIT ${vName}  •  [SPACE] DRIFT  •  [Z/C] SIGNALS  •  [X] HAZARDS`, true);
    } else if (nearbyVehicle) {
      const vName = (nearbyVehicle.type || 'VEHICLE').toUpperCase();
      this.setHint('F', 'VEHICLE NEARBY', `ENTER ${vName}`, true);
    } else {
      this.setHint('ESC', 'PORTFOLIO NAVIGATION', 'MENU  •  [P] DIRECTORY', true);
    }
  }

  setHint(key, action, label, visible = true) {
    if (!this.hintPanel) return;
    if (!visible) {
      if (this._lastHintVisible !== false) {
        this._lastHintVisible = false;
        this.hintPanel.classList.add('hidden');
      }
      return;
    }
    if (this._lastHintVisible !== true) {
      this._lastHintVisible = true;
      this.hintPanel.classList.remove('hidden');
    }
    if (this.hintBadge && this._lastHintKey !== key) {
      this._lastHintKey = key;
      this.hintBadge.textContent = key;
    }
    if (this.hintAction && this._lastHintAction !== action) {
      this._lastHintAction = action;
      this.hintAction.textContent = action;
    }
    if (this.hintLabel && this._lastHintLabel !== label) {
      this._lastHintLabel = label;
      this.hintLabel.textContent = label;
    }
  }
}
