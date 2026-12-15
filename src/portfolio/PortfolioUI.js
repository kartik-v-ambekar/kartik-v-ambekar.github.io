import { PORTFOLIO_DATA } from './portfolioData.js';

/**
 * PortfolioUI: Premium Contextual Modals, Full-Screen ESC Navigation Menu & Fast Travel
 */
export class PortfolioUI {
  constructor(game) {
    this.game = game;
    this.data = PORTFOLIO_DATA;
    this.activeModal = null;
    this.currentNearbyLocation = null;

    this.createDOM();
    this.bindEvents();
  }

  // ─── 1. DOM STRUCTURE INJECTION ───────────────────────────────────────────
  createDOM() {
    // 1. Main Glassmorphic Portfolio Detail Modal Container
    const modalContainer = document.createElement('div');
    modalContainer.id = 'portfolio-modal-container';
    modalContainer.className = 'portfolio-modal-container hidden';
    modalContainer.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-dialog">
        <div class="modal-header">
          <div class="modal-header-info">
            <span class="modal-icon" id="modal-icon">🏢</span>
            <div>
              <h2 class="modal-title" id="modal-title">LOCATION TITLE</h2>
              <p class="modal-subtitle" id="modal-subtitle">Location Subtitle</p>
            </div>
          </div>
          <div class="modal-header-actions">
            <button class="btn-fast-travel" id="modal-fast-travel-btn">⚡ FAST TRAVEL HERE</button>
            <button class="btn-close-modal" id="modal-close-btn" title="Close [ESC]">✕</button>
          </div>
        </div>
        <div class="modal-body" id="modal-body">
          <!-- Dynamic Content Rendered Here -->
        </div>
      </div>
    `;
    document.body.appendChild(modalContainer);
    this.modalContainer = modalContainer;
    this.modalBody = document.getElementById('modal-body');
    this.modalTitle = document.getElementById('modal-title');
    this.modalSubtitle = document.getElementById('modal-subtitle');
    this.modalIcon = document.getElementById('modal-icon');
    this.modalFastTravelBtn = document.getElementById('modal-fast-travel-btn');

    // 2. Screen Transition Curtain (for Fast Travel Teleportation)
    const curtain = document.createElement('div');
    curtain.id = 'teleport-curtain';
    curtain.className = 'teleport-curtain';
    document.body.appendChild(curtain);
    this.curtain = curtain;

    // 3. Connect existing ESC menu from index.html
    this.escMenuContainer = document.getElementById('esc-navigation-menu');
    this.activeArticleId = null;
  }

  // ─── 2. EVENT BINDINGS ────────────────────────────────────────────────────
  bindEvents() {
    // Close Detail Modal Button & Backdrop Click
    const modalCloseBtn = document.getElementById('modal-close-btn');
    if (modalCloseBtn) {
      modalCloseBtn.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        this.closeModal(true);
      });
    }
    this.modalContainer.querySelector('.modal-backdrop').addEventListener('click', () => this.closeModal(true));

    // Modal Fast Travel Button
    if (this.modalFastTravelBtn) {
      this.modalFastTravelBtn.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        if (this.activeModal) {
          const locId = this.activeModal.id;
          this.closeModal(false);
          this.fastTravelTo(locId);
        }
      });
    }

    // Top Left Identity HUD Menu Trigger
    const btnOpenMenu = document.getElementById('btn-open-menu-hud');
    if (btnOpenMenu) {
      btnOpenMenu.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        this.openEscMenu();
      });
    }

    // ESC Menu Return / Close Buttons
    const btnCloseEsc = document.getElementById('btn-close-esc-menu');
    if (btnCloseEsc) {
      btnCloseEsc.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        this.closeEscMenu(true);
      });
    }
    const btnReturnCityBottom = document.getElementById('btn-return-city-bottom');
    if (btnReturnCityBottom) {
      btnReturnCityBottom.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        this.closeEscMenu(true);
      });
    }
    if (this.escMenuContainer) {
      const escBackdrop = this.escMenuContainer.querySelector('.esc-menu-backdrop');
      if (escBackdrop) {
        escBackdrop.addEventListener('click', () => this.closeEscMenu(true));
      }
    }

    // ESC Menu Card Actions
    if (this.escMenuContainer) {
      this.escMenuContainer.querySelectorAll('.btn-view-loc').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          e.currentTarget?.blur?.();
          const locId = btn.getAttribute('data-loc-id');
          this.closeEscMenu(false);
          this.openModal(locId);
        });
      });

      this.escMenuContainer.querySelectorAll('.btn-teleport-loc').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          e.currentTarget?.blur?.();
          const locId = btn.getAttribute('data-loc-id');
          this.closeEscMenu(true);
          this.fastTravelTo(locId);
        });
      });
    }

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (!this.game.isStarted) return;

      // ESC: Toggle Navigation Menu or close open modal (ignore simultaneous pointerlock exit)
      if (e.code === 'Escape' && !e.repeat) {
        if (performance.now() - (this.game._lastPointerUnlockTime || 0) < 180) {
          return;
        }
        if (this.activeModal) {
          this.closeModal();
          e.stopPropagation();
        } else if (this.isEscMenuOpen()) {
          this.closeEscMenu(true);
          e.stopPropagation();
        } else {
          this.openEscMenu();
          e.stopPropagation();
        }
      }

      // 'P': Toggle Navigation Menu
      if (e.code === 'KeyP' && !e.repeat) {
        if (this.activeModal) {
          this.closeModal();
        } else if (this.isEscMenuOpen()) {
          this.closeEscMenu(true);
        } else {
          this.openEscMenu();
        }
      }

      // 'E': Open Nearby Location
      if (e.code === 'KeyE' && !e.repeat) {
        if (!this.isAnyMenuOrModalOpen() && this.currentNearbyLocation) {
          this.openModal(this.currentNearbyLocation.id);
        }
      }
    });
  }

  // ─── 3. PROXIMITY HUD PROMPTS ─────────────────────────────────────────────
  updateProximity(playerPosition) {
    if (!playerPosition || this.isAnyMenuOrModalOpen()) {
      this.currentNearbyLocation = null;
      return;
    }

    let nearest = null;
    let minDist = Infinity;

    this.data.locations.forEach(loc => {
      const marker = loc.markerPosition;
      const dx = playerPosition.x - marker.x;
      const dz = playerPosition.z - marker.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < loc.interactionRadius && dist < minDist) {
        minDist = dist;
        nearest = loc;
      }
    });

    this.currentNearbyLocation = nearest;
  }

  isEscMenuOpen() {
    return this.escMenuContainer && !this.escMenuContainer.classList.contains('hidden');
  }

  isAnyMenuOrModalOpen() {
    return Boolean(this.activeModal || this.isEscMenuOpen());
  }

  // ─── 4. ESC NAVIGATION MENU ───────────────────────────────────────────────
  openEscMenu() {
    if (this.activeModal) {
      this.closeModal(false);
    }
    this.game.resetInputs?.();
    if (document.exitPointerLock && document.pointerLockElement === document.body) {
      try { document.exitPointerLock(); } catch (_) {}
    }
    if (this.escMenuContainer) {
      this.escMenuContainer.classList.remove('hidden');
    }
    if (this.game.sounds && this.game.sounds.playGunCock) {
      this.game.sounds.playGunCock();
    }
  }

  closeEscMenu(relock = false) {
    if (this.escMenuContainer) {
      this.escMenuContainer.classList.add('hidden');
    }
    if (relock) {
      this.game.requestLock?.();
    }
  }

  // ─── 5. OPEN & RENDER PORTFOLIO DETAIL MODAL ──────────────────────────────
  openModal(locId) {
    const loc = this.data.locations.find(l => l.id === locId);
    if (!loc) return;

    this.activeModal = loc;
    if (loc.id !== 'blogs_pavilion') {
      this.activeArticleId = null;
    }

    this.game.resetInputs?.();
    if (this.isEscMenuOpen()) {
      this.closeEscMenu(false);
    }

    // Release pointer lock so user can interact with links and controls
    if (document.exitPointerLock && document.pointerLockElement === document.body) {
      try { document.exitPointerLock(); } catch (_) {}
    }

    // Header updates
    this.modalIcon.textContent = loc.icon;
    this.modalTitle.textContent = loc.name;
    this.modalSubtitle.textContent = loc.tagline;
    this.modalTitle.style.color = loc.accentColor;

    // Render specific section content
    this.modalBody.innerHTML = this.renderLocationContent(loc);

    // Bind dynamic tabs inside modal body
    this.bindModalBodyEvents(loc);

    // Show modal with animation
    this.modalContainer.classList.remove('hidden');

    // Play UI Sound
    if (this.game.sounds && this.game.sounds.playGunCock) {
      this.game.sounds.playGunCock();
    }
  }

  closeModal(relock = true) {
    this.activeModal = null;
    this.activeArticleId = null;
    this.modalContainer.classList.add('hidden');
    if (relock) {
      this.game.requestLock?.();
    }
  }

  // ─── 6. FAST TRAVEL TELEPORTATION ─────────────────────────────────────────
  fastTravelTo(locId) {
    const loc = this.data.locations.find(l => l.id === locId);
    if (!loc) return;

    const targetPos = loc.markerPosition;

    // Trigger screen curtain fade
    this.curtain.classList.add('active');

    setTimeout(() => {
      // Reposition player cleanly onto ground or platform top
      const spawnZ = targetPos.z + 1.5;
      const groundY = this.game.physics ? this.game.physics.getHeightAt(targetPos.x, spawnZ, 2.0) : targetPos.y;
      this.game.player.position.set(targetPos.x, groundY + 0.05, spawnZ);
      this.game.player.velocity.set(0, 0, 0);

      // Aim player camera toward the landmark
      const dx = loc.landmarkPosition.x - targetPos.x;
      const dz = loc.landmarkPosition.z - targetPos.z;
      this.game.player.yaw = Math.atan2(dx, dz) + Math.PI;

      // In-game banner notification
      this.game.hud.showBanner(
        `ARRIVED AT ${loc.name}`,
        loc.bannerText,
        4000
      );

      // Fade curtain back out
      setTimeout(() => {
        this.curtain.classList.remove('active');
      }, 250);
    }, 400);
  }

  // ─── 7. DYNAMIC CONTENT BUILDERS ──────────────────────────────────────────
  renderLocationContent(loc) {
    switch (loc.id) {
      case 'headquarters':
        return this.renderHeadquartersContent(loc);
      case 'ai_district':
        return this.renderAIDistrictContent(loc);
      case 'research_institute':
        return this.renderResearchContent(loc);
      case 'tech_center':
        return this.renderTechCenterContent(loc);
      case 'skyline_viewpoint':
        return this.renderSkylineContent(loc);
      case 'blogs_pavilion':
        return this.renderBlogsContent(loc);
      case 'contact_center':
        return this.renderContactContent(loc);
      default:
        return `<p>${loc.summary}</p>`;
    }
  }

  renderHeadquartersContent(loc) {
    return `
      <div class="portfolio-section">
        <div class="section-intro">
          <p class="lead-text">${loc.summary}</p>
        </div>
        <div class="timeline-container">
          ${loc.entries.map(entry => `
            <div class="timeline-item">
              <div class="timeline-badge" style="background: ${entry.badgeColor};">${entry.badge}</div>
              <div class="timeline-content">
                <div class="timeline-header">
                  <div>
                    <h3 class="role-title">${entry.role}</h3>
                    <div class="company-name">${entry.company} &bull; <span class="location-span">${entry.location}</span></div>
                  </div>
                  <div class="period-pill">${entry.period}</div>
                </div>
                <p class="entry-overview">${entry.overview}</p>
                <ul class="bullet-list">
                  ${entry.bullets.map(b => `<li>${b}</li>`).join('')}
                </ul>
                <div class="tech-tag-group">
                  ${entry.technologies.map(t => `<span class="tech-pill">${t}</span>`).join('')}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderAIDistrictContent(loc) {
    return `
      <div class="portfolio-section">
        <div class="section-intro">
          <p class="lead-text">${loc.summary}</p>
        </div>
        <div class="projects-grid">
          ${loc.projects.map(p => `
            <div class="project-card ${p.featured ? 'featured' : ''}">
              <div class="project-card-header">
                <div>
                  <span class="project-category">${p.category}</span>
                  <h3 class="project-title">${p.title}</h3>
                </div>
                ${p.metrics ? `<div class="project-metrics-badge">${p.metrics}</div>` : ''}
              </div>
              <p class="project-desc">${p.description}</p>
              <div class="project-highlights">
                ${p.highlights.map(h => `<div class="highlight-item">✓ ${h}</div>`).join('')}
              </div>
              <div class="tech-tag-group">
                ${p.technologies.map(t => `<span class="tech-pill">${t}</span>`).join('')}
              </div>
              <div class="project-links">
                ${p.links.map(link => `
                  <a href="${link.url}" target="_blank" rel="noopener noreferrer" class="link-btn link-${link.type}">
                    <span>${link.label}</span>
                    <span class="external-icon">↗</span>
                  </a>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderResearchContent(loc) {
    const edu = loc.education;
    return `
      <div class="portfolio-section">
        <div class="section-intro">
          <p class="lead-text">${loc.summary}</p>
        </div>

        <!-- Featured IEEE Publication -->
        <div class="research-block publication-block">
          <div class="block-label">PEER-REVIEWED SCIENTIFIC PUBLICATION</div>
          ${loc.publications.map(pub => `
            <div class="pub-card">
              <h3 class="pub-title">${pub.title}</h3>
              <div class="pub-authors"><strong>Authors:</strong> ${pub.authors}</div>
              <div class="pub-conf"><strong>Conference:</strong> ${pub.conference} &bull; <em>${pub.publisher} (${pub.date})</em></div>
              <div class="pub-abstract">
                <p>${pub.abstract}</p>
              </div>
              <div class="pub-keywords">
                ${pub.keywords.map(k => `<span class="kw-pill">${k}</span>`).join('')}
              </div>
              <div class="pub-actions">
                <a href="${pub.url}" target="_blank" rel="noopener noreferrer" class="link-btn link-ieee">
                  <span>📄 VIEW ON IEEE XPLORE</span>
                  <span class="external-icon">↗</span>
                </a>
              </div>
            </div>
          `).join('')}
        </div>

        <!-- Academic Foundation -->
        <div class="research-block education-block">
          <div class="block-label">ACADEMIC FOUNDATION & EDUCATION</div>
          <div class="edu-card">
            <div class="edu-header">
              <div>
                <h3 class="edu-inst">${edu.institution}</h3>
                <div class="edu-degree">${edu.degree}</div>
              </div>
              <div class="edu-score-badge">
                <span class="score-val">${edu.gpa}</span>
                <span class="score-label">CGPA / 10.0</span>
                <span class="score-distinction">${edu.distinction}</span>
              </div>
            </div>
            <div class="edu-meta">${edu.period} &bull; ${edu.location}</div>
            <div class="coursework-section">
              <h4>Key Coursework:</h4>
              <div class="coursework-grid">
                ${edu.coursework.map(c => `<span class="course-pill">${c}</span>`).join('')}
              </div>
            </div>
          </div>
        </div>

        <!-- Certifications -->
        <div class="research-block cert-block">
          <div class="block-label">TECHNICAL CERTIFICATIONS</div>
          <div class="cert-grid">
            ${loc.certifications.map(cert => `
              <div class="cert-item">
                <div class="cert-icon">📜</div>
                <div>
                  <div class="cert-name">${cert.name}</div>
                  <div class="cert-issuer">${cert.issuer} &bull; ${cert.date}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  renderTechCenterContent(loc) {
    return `
      <div class="portfolio-section">
        <div class="section-intro">
          <p class="lead-text">${loc.summary}</p>
        </div>

        <div class="tech-category-tabs" id="tech-tabs">
          <button class="tech-tab active" data-cat="all">ALL SKILLS</button>
          ${loc.categories.map((c, i) => `
            <button class="tech-tab" data-cat="cat-${i}">${c.icon} ${c.name}</button>
          `).join('')}
        </div>

        <div class="tech-categories-container">
          ${loc.categories.map((c, i) => `
            <div class="tech-category-card" data-cat-id="cat-${i}">
              <div class="cat-header" style="border-left: 4px solid ${c.color};">
                <div class="cat-title">${c.icon} ${c.name}</div>
                <div class="cat-desc">${c.description}</div>
              </div>
              <div class="skills-grid">
                ${c.skills.map(s => `
                  <div class="skill-meter-card">
                    <div class="skill-name-row">
                      <span class="s-name">${s.name}</span>
                      <span class="s-tag">${s.tag}</span>
                    </div>
                    <div class="meter-bar-track">
                      <div class="meter-bar-fill" style="width: ${s.level}%; background: ${c.color};"></div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderSkylineContent(loc) {
    const p = loc.profile;
    const personal = this.data.personal;
    return `
      <div class="portfolio-section">
        <div class="profile-hero-card">
          <div class="hero-left">
            <div class="avatar-ring">
              <span class="avatar-initials">KA</span>
            </div>
          </div>
          <div class="hero-right">
            <div class="hero-name">${personal.name}</div>
            <div class="hero-title">${personal.title}</div>
            <div class="hero-location">📍 ${personal.location}</div>
            <p class="hero-bio">${p.bio}</p>
            <div class="hero-actions">
              <a href="${p.resume.url}" target="_blank" download class="btn-download-resume">
                <span>📄 DOWNLOAD RESUME (PDF)</span>
                <span class="resume-size">${p.resume.size}</span>
              </a>
              <a href="${personal.linkedin}" target="_blank" rel="noopener noreferrer" class="link-btn link-linkedin">
                <span>LinkedIn</span>
                <span class="external-icon">↗</span>
              </a>
              <a href="${personal.github}" target="_blank" rel="noopener noreferrer" class="link-btn link-github">
                <span>GitHub</span>
                <span class="external-icon">↗</span>
              </a>
            </div>
          </div>
        </div>

        <div class="strengths-grid">
          ${p.strengths.map(s => `
            <div class="strength-card">
              <h4>${s.title}</h4>
              <p>${s.desc}</p>
            </div>
          `).join('')}
        </div>

        <div class="quick-stats-row">
          ${personal.highlights.map(h => `
            <div class="stat-pill">
              <span class="stat-label">${h.label}</span>
              <span class="stat-val">${h.val}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderBlogsContent(loc) {
    if (this.activeArticleId) {
      const article = loc.articles.find(a => a.id === this.activeArticleId);
      if (article) {
        return this.renderFullArticleView(article, loc);
      }
    }

    return `
      <div class="portfolio-section">
        <div class="section-intro">
          <p class="lead-text">${loc.summary}</p>
        </div>

        <div class="blogs-grid">
          ${loc.articles.map(art => `
            <div class="blog-post-card ${art.featured ? 'featured' : ''}">
              <div class="blog-card-top">
                <span class="blog-category-badge">${art.category}</span>
                <div class="blog-meta-right">
                  <span class="blog-date">📅 ${art.date}</span>
                  <span class="blog-read-time">⏱️ ${art.readTime}</span>
                </div>
              </div>
              <h3 class="blog-title">${art.title}</h3>
              <p class="blog-desc">${art.description}</p>
              
              <div class="blog-takeaways">
                <div class="takeaway-label">Key Insights:</div>
                <ul class="takeaway-list">
                  ${art.keyTakeaways.map(t => `<li>${t}</li>`).join('')}
                </ul>
              </div>

              <div class="tech-tag-group">
                ${art.tags.map(t => `<span class="tech-pill">${t}</span>`).join('')}
              </div>

              <div class="blog-card-footer">
                <button class="btn-read-blog btn-open-in-city" data-article-id="${art.id}">
                  <span>READ IN-CITY 📖</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="blog-external-banner">
          <div class="blog-banner-info">
            <h4>📖 Engineering Publications & Research Articles</h4>
            <p>Authored by Kartik V Ambekar • Interactive deep dives available directly inside the city.</p>
          </div>
          <button class="btn-visit-blog btn-open-in-city" data-article-id="${loc.articles[0].id}">
            <span>START READING FEATURED POST 📖</span>
          </button>
        </div>
      </div>
    `;
  }

  renderFullArticleView(art, loc) {
    const full = art.fullArticle || {};
    const currentIndex = loc.articles.findIndex(a => a.id === art.id);
    const nextArticle = loc.articles[(currentIndex + 1) % loc.articles.length];

    return `
      <div class="portfolio-section article-reader-view">
        <!-- Navigation Bar -->
        <div class="reader-top-bar">
          <button class="btn-back-to-blogs">
            <span>← ALL ARTICLES</span>
          </button>
          <div class="reader-meta-chips">
            <span class="reader-badge-cat">${art.category}</span>
            <span class="reader-chip">📅 ${art.date}</span>
            <span class="reader-chip">⏱️ ${art.readTime}</span>
          </div>
          <button class="btn-nav-article next-btn" data-article-id="${nextArticle.id}">
            <span>NEXT ARTICLE →</span>
          </button>
        </div>

        <!-- Article Hero Header -->
        <div class="reader-hero">
          <h1 class="reader-title">${art.title}</h1>
          ${full.subtitle ? `<h2 class="reader-subtitle">${full.subtitle}</h2>` : ''}
          <div class="reader-author-strip">
            <div class="author-avatar">👨‍💻</div>
            <div class="author-info">
              <span class="author-name">Kartik V Ambekar</span>
              <span class="author-title">Data Engineer & AI Researcher</span>
            </div>
            ${full.publishedIn ? `<span class="reader-publication-badge">🏛️ ${full.publishedIn}</span>` : ''}
          </div>
        </div>

        <!-- Executive Abstract Box -->
        ${full.abstract ? `
          <div class="reader-abstract-box">
            <div class="abstract-label">EXECUTIVE SUMMARY</div>
            <p class="abstract-text">${full.abstract}</p>
          </div>
        ` : ''}

        <!-- Key Insights Callout -->
        <div class="reader-takeaways-box">
          <div class="takeaways-header">⚡ Core Architectural Takeaways</div>
          <ul class="reader-bullet-list">
            ${art.keyTakeaways.map(t => `<li>${t}</li>`).join('')}
          </ul>
        </div>

        <!-- Structured Article Body Sections -->
        <div class="reader-sections-container">
          ${(full.sections || []).map(sec => `
            <div class="reader-section">
              <h3 class="section-heading">${sec.heading}</h3>
              ${(sec.paragraphs || []).map(p => `<p class="reader-paragraph">${p}</p>`).join('')}
              ${sec.callout ? `
                <div class="reader-quote-callout">
                  <div class="quote-bar"></div>
                  <p class="quote-text">${sec.callout}</p>
                </div>
              ` : ''}
              ${sec.bulletPoints ? `
                <ul class="reader-section-bullets">
                  ${sec.bulletPoints.map(bp => `<li>${bp}</li>`).join('')}
                </ul>
              ` : ''}
            </div>
          `).join('')}
        </div>

        <!-- Conclusion -->
        ${full.conclusion ? `
          <div class="reader-conclusion-box">
            <h3 class="conclusion-heading">🎯 Synthesis & Outlook</h3>
            <p class="conclusion-text">${full.conclusion}</p>
            ${full.citation ? `<div class="reader-citation"><strong>Citation:</strong> ${full.citation}</div>` : ''}
          </div>
        ` : ''}

        <!-- Tags -->
        <div class="reader-tags-strip">
          <span class="tags-label">TAGS:</span>
          ${art.tags.map(t => `<span class="tech-pill">${t}</span>`).join('')}
        </div>

        <!-- Bottom Action Bar -->
        <div class="reader-footer-actions">
          <button class="btn-back-to-blogs">
            <span>← BACK TO ALL ARTICLES</span>
          </button>
          <button class="btn-nav-article btn-next-bottom" data-article-id="${nextArticle.id}">
            <span>NEXT: ${nextArticle.title.substring(0, 32)}... →</span>
          </button>
        </div>
      </div>
    `;
  }

  renderContactContent(loc) {
    return `
      <div class="portfolio-section">
        <div class="section-intro">
          <p class="lead-text">${loc.summary}</p>
        </div>

        <div class="contact-cards-grid">
          ${loc.channels.map(ch => `
            <div class="contact-channel-card">
              <div class="channel-icon">${ch.icon}</div>
              <div class="channel-info">
                <div class="channel-name">${ch.name}</div>
                <div class="channel-value">${ch.value}</div>
              </div>
              <div class="channel-actions">
                ${ch.copyable ? `
                  <button class="btn-copy-email" data-email="${ch.value}">📋 COPY</button>
                ` : ''}
                <a href="${ch.href}" target="_blank" rel="noopener noreferrer" class="channel-btn">
                  <span>${ch.actionText}</span>
                  <span class="external-icon">↗</span>
                </a>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="contact-message-box">
          <h3>💬 Direct Inquiry / Connect</h3>
          <p>Reach out directly via email at <strong style="color: #00f2fe;">${this.data.personal.email}</strong> or on LinkedIn.</p>
          <div class="direct-email-action">
            <a href="mailto:${this.data.personal.email}?subject=Portfolio%20Inquiry%20-%20Kartik%20Ambekar" class="btn-send-email">
              ✉️ COMPOSE EMAIL TO KARTIK
            </a>
          </div>
        </div>
      </div>
    `;
  }

  // ─── 8. MODAL BODY INTERACTION BINDINGS ───────────────────────────────────
  bindModalBodyEvents(loc) {
    // In-City Blog Reader Click Handlers
    const openInCityBtns = this.modalBody.querySelectorAll('.btn-open-in-city');
    openInCityBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const articleId = btn.getAttribute('data-article-id');
        this.activeArticleId = articleId;
        this.modalBody.innerHTML = this.renderBlogsContent(loc);
        this.bindModalBodyEvents(loc);
        this.modalBody.scrollTop = 0;
      });
    });

    const backToBlogsBtns = this.modalBody.querySelectorAll('.btn-back-to-blogs');
    backToBlogsBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.activeArticleId = null;
        this.modalBody.innerHTML = this.renderBlogsContent(loc);
        this.bindModalBodyEvents(loc);
        this.modalBody.scrollTop = 0;
      });
    });

    const nextArticleBtns = this.modalBody.querySelectorAll('.btn-nav-article');
    nextArticleBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const articleId = btn.getAttribute('data-article-id');
        this.activeArticleId = articleId;
        this.modalBody.innerHTML = this.renderBlogsContent(loc);
        this.bindModalBodyEvents(loc);
        this.modalBody.scrollTop = 0;
      });
    });

    const copyBtns = this.modalBody.querySelectorAll('.btn-copy-email');
    copyBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const email = btn.getAttribute('data-email');
        if (navigator.clipboard) {
          navigator.clipboard.writeText(email).then(() => {
            btn.textContent = 'COPIED! ✓';
            setTimeout(() => { btn.textContent = '📋 COPY'; }, 2000);
          });
        }
      });
    });

    const techTabs = this.modalBody.querySelectorAll('#tech-tabs .tech-tab');
    if (techTabs.length > 0) {
      techTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          techTabs.forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          const cat = tab.getAttribute('data-cat');
          const catCards = this.modalBody.querySelectorAll('.tech-category-card');
          catCards.forEach(card => {
            if (cat === 'all' || card.getAttribute('data-cat-id') === cat) {
              card.style.display = 'block';
            } else {
              card.style.display = 'none';
            }
          });
        });
      });
    }
  }
}
