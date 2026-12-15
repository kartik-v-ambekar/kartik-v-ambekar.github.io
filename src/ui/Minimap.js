/**
 * Sophisticated Digital Vector City Map for Kartik V Ambekar
 * Renders roads, ocean shoreline, player navigation chevron with FOV cone,
 * and glowing portfolio destinations with discovery tracking.
 */
export class Minimap {
  constructor(canvasElement, roadNetwork) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.roads = roadNetwork;

    this.w = 220;
    this.h = 160;
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.mapScale = 0.58; // Pixels per world meter

    this.discoveredLocations = new Set();
    this.coordsEl = document.getElementById('minimap-coords');
    this.discoveryEl = document.getElementById('minimap-discovery-badge');
    this.frameCounter = 0;
    this._lastDiscoveryText = '';
    this._lastCoordsText = '';
  }

  render(player, trafficVehicles = [], policeUnits = [], portfolioLocations = []) {
    this.frameCounter++;
    if (this.frameCounter % 2 !== 0) return; // 30 FPS map update for ultra-high performance

    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const cx = w / 2;
    const cy = h / 2;

    const px = player.position.x;
    const pz = player.position.z;

    // Calculate player's forward vector and rotation angle on 2D map
    let fwdX = 0;
    let fwdZ = -1;
    if (player.inVehicle && player.currentVehicle) {
      fwdX = player.currentVehicle.physics.forward.x;
      fwdZ = player.currentVehicle.physics.forward.z;
    } else {
      fwdX = -Math.sin(player.yaw);
      fwdZ = -Math.cos(player.yaw);
    }
    // Dynamic angle where 0 rad = facing North (up on screen), PI/2 = East (right), etc.
    const playerAngle = Math.atan2(fwdX, -fwdZ);

    // Track landmark discovery when player approaches within 28m
    if (portfolioLocations && portfolioLocations.length) {
      portfolioLocations.forEach(loc => {
        const dx = px - loc.markerPosition.x;
        const dz = pz - loc.markerPosition.z;
        if (Math.sqrt(dx * dx + dz * dz) < 28) {
          this.discoveredLocations.add(loc.id);
        }
      });

      if (this.discoveryEl) {
        const nextDiscovery = `${this.discoveredLocations.size} / ${portfolioLocations.length} EXPLORED`;
        if (this._lastDiscoveryText !== nextDiscovery) {
          this._lastDiscoveryText = nextDiscovery;
          this.discoveryEl.textContent = nextDiscovery;
        }
      }
    }

    if (this.coordsEl) {
      const nextCoords = `X: ${Math.round(px)} • Z: ${Math.round(pz)}`;
      if (this._lastCoordsText !== nextCoords) {
        this._lastCoordsText = nextCoords;
        this.coordsEl.textContent = nextCoords;
      }
    }

    ctx.clearRect(0, 0, w, h);

    // 1. Clip map to modern rounded rectangle
    ctx.save();
    this.roundRect(ctx, 0, 0, w, h, 14);
    ctx.clip();

    // Map Base Grid Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#090d16');
    bgGrad.addColorStop(1, '#0e1524');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle fine coordinate grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 20) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 20) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // 2. Translate cartographic elements relative to player position (Stable North-Up Map)
    ctx.save();
    ctx.translate(cx, cy);

    // Draw Ocean Water (East of x: 175)
    const oceanGrad = ctx.createLinearGradient(0, -300, 300, 300);
    oceanGrad.addColorStop(0, '#07182c');
    oceanGrad.addColorStop(1, '#0a2748');
    ctx.fillStyle = oceanGrad;
    const oceanX = (175 - px) * this.mapScale;
    ctx.fillRect(oceanX, -400, 450, 800);

    // Shoreline luminous aqua fringe
    ctx.strokeStyle = 'rgba(0, 242, 254, 0.4)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(oceanX, -400);
    ctx.lineTo(oceanX, 400);
    ctx.stroke();

    // Draw Beach Buffer (x: 140 to 175)
    ctx.fillStyle = 'rgba(180, 150, 110, 0.08)';
    const beachX = (140 - px) * this.mapScale;
    const beachW = (175 - 140) * this.mapScale;
    ctx.fillRect(beachX, -400, beachW, 800);

    // Draw Roads (Clean, crisp digital cartography)
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 13 * this.mapScale;
    ctx.lineCap = 'round';
    this.roads.roads.forEach(r => {
      const rx1 = (r.startX - px) * this.mapScale;
      const rz1 = (r.startZ - pz) * this.mapScale;
      const rx2 = (r.endX - px) * this.mapScale;
      const rz2 = (r.endZ - pz) * this.mapScale;

      ctx.beginPath();
      ctx.moveTo(rx1, rz1);
      ctx.lineTo(rx2, rz2);
      ctx.stroke();
    });

    // Inner Road Guidelines
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5 * this.mapScale;
    this.roads.roads.forEach(r => {
      const rx1 = (r.startX - px) * this.mapScale;
      const rz1 = (r.startZ - pz) * this.mapScale;
      const rx2 = (r.endX - px) * this.mapScale;
      const rz2 = (r.endZ - pz) * this.mapScale;

      ctx.beginPath();
      ctx.moveTo(rx1, rz1);
      ctx.lineTo(rx2, rz2);
      ctx.stroke();
    });

    // Draw Civilian Vehicles (Subtle, muted dots)
    trafficVehicles.forEach(v => {
      if (v === player.currentVehicle) return;
      const vx = (v.physics.position.x - px) * this.mapScale;
      const vz = (v.physics.position.z - pz) * this.mapScale;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.beginPath();
      ctx.arc(vx, vz, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw Portfolio Landmark Destinations
    if (portfolioLocations && portfolioLocations.length) {
      const now = Date.now() * 0.003;
      portfolioLocations.forEach((loc, idx) => {
        const lx = (loc.markerPosition.x - px) * this.mapScale;
        const lz = (loc.markerPosition.z - pz) * this.mapScale;
        const isDiscovered = this.discoveredLocations.has(loc.id);

        // Pulsing halo
        const pulse = 1.0 + Math.sin(now + idx) * 0.18;
        ctx.fillStyle = loc.accentColor;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(lx, lz, 7.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        // Solid Pin
        ctx.fillStyle = loc.accentColor;
        ctx.beginPath();
        ctx.arc(lx, lz, 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Discovered white core
        if (isDiscovered) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(lx, lz, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Monogram / Short Tag
        const tag = loc.id === 'headquarters' ? 'HQ'
                  : loc.id === 'ai_district' ? 'AI'
                  : loc.id === 'research_institute' ? 'RES'
                  : loc.id === 'tech_center' ? 'TECH'
                  : loc.id === 'skyline_viewpoint' ? 'VIEW'
                  : loc.id === 'blogs_pavilion' ? 'BLOG' : 'MAIL';

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 8px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(tag, lx, lz - 7);
      });
    }

    ctx.restore(); // Restore map translation

    // 3. Draw Center Player Navigation Marker & Forward FOV Light Cone (Rotating with Player Heading)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(playerAngle);

    // Forward FOV Cone (illuminates in player's forward direction)
    const fovGrad = ctx.createRadialGradient(0, 0, 2, 0, -32, 34);
    fovGrad.addColorStop(0, 'rgba(0, 242, 254, 0.45)');
    fovGrad.addColorStop(0.7, 'rgba(0, 242, 254, 0.12)');
    fovGrad.addColorStop(1, 'rgba(0, 242, 254, 0.0)');

    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 34, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
    ctx.closePath();
    ctx.fill();

    // Player Directional Chevron (rotates dynamically as player turns)
    ctx.fillStyle = '#00f2fe';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 6);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-6.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // 4. North Compass Indicator in Top-Right (North is always UP on North-Up radar)
    const compassX = w - 18;
    const compassY = 18;
    ctx.fillStyle = '#ff7675';
    ctx.beginPath();
    ctx.moveTo(compassX, compassY - 6);
    ctx.lineTo(compassX + 3.5, compassY + 4);
    ctx.lineTo(compassX, compassY + 2);
    ctx.lineTo(compassX - 3.5, compassY + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 7px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', compassX, compassY + 12);

    ctx.restore(); // Restore rounded rect clip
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
}
