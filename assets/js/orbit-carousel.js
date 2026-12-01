/**
 * 3D Orbit Showcase Engine for Shafayet Hussain Portfolio
 * Displays 7 Dynamic Interactive Showcases orbiting in true 3D depth
 * Cards pass behind Shafayet's head at the top and in front of his torso at the bottom
 */

class OrbitCarousel {
  constructor(options) {
    this.container = options.container;
    this.interactiveZone = options.interactiveZone || this.container.parentElement;
    this.projects = options.projects || [];
    this.onActiveChange = options.onActiveChange || (() => {});
    this.onItemClick = options.onItemClick || (() => {});

    this.numProjects = this.projects.length || 7;
    this.slotCount = this.numProjects;
    this.slotStep = (2 * Math.PI) / this.slotCount;

    this.currentIndex = 0;
    // Start with index 0 (Premiere Pro) centered at top-front or top
    this.currentAngle = -Math.PI / 2;
    this.targetAngle = -Math.PI / 2;
    this.velocity = 0;

    this.isDragging = false;
    this.dragStartAngle = 0;
    this.lastPointerAngle = 0;
    this.lastTime = 0;
    this.totalDragDist = 0;
    this.hasDragged = false;

    this.autoPlay = false;
    this.autoPlaySpeed = 0.0010;

    // Dimensions
    this.radiusX = 520;
    this.radiusY = 370;
    this.radiusZ = 130;

    this.slots = [];
    this.animFrameId = null;

    this.init();
  }

  init() {
    this.updateDimensions();
    window.addEventListener("resize", () => this.updateDimensions());

    this.createSlots();
    this.bindEvents();
    this.animate();
    this.initSlideshows();
  }

  initSlideshows() {
    // 1. Image Slideshows: Illustrator, Photoshop, Canva (cycle every 2.8s)
    setInterval(() => {
      const tracks = this.container.querySelectorAll(".monitor-image-slideshow .slideshow-track");
      tracks.forEach(track => {
        const slides = track.querySelectorAll(".slide-item");
        if (slides.length <= 1) return;
        let activeIdx = -1;
        slides.forEach((s, idx) => {
          if (s.classList.contains("active")) activeIdx = idx;
        });
        if (activeIdx !== -1) {
          slides[activeIdx].classList.remove("active");
          const nextIdx = (activeIdx + 1) % slides.length;
          slides[nextIdx].classList.add("active");
        }
      });
    }, 2800);

    // 2. Video & Animated Scene Slideshows: Premiere, AE, Motion, Colorgrade (cycle every 4.0s)
    setInterval(() => {
      const vidScreens = this.container.querySelectorAll(".monitor-video-slideshow");
      vidScreens.forEach(screen => {
        const scenes = screen.querySelectorAll(".slide-scene");
        if (scenes.length <= 1) return;
        let activeIdx = -1;
        scenes.forEach((s, idx) => {
          if (s.classList.contains("active")) activeIdx = idx;
        });
        if (activeIdx !== -1) {
          scenes[activeIdx].classList.remove("active");
          const nextIdx = (activeIdx + 1) % scenes.length;
          const nextScene = scenes[nextIdx];
          nextScene.classList.add("active");
          if (nextScene.tagName === "VIDEO") {
            nextScene.currentTime = 0;
            nextScene.play().catch(() => {});
          }
        }
      });
    }, 4000);
  }

  updateDimensions() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const zoneHeight = this.interactiveZone ? this.interactiveZone.clientHeight : 0;

    let cardW;
    let cardH;
    if (width <= 640) {
      // Matches CSS: width clamp(112px, 31vw, 156px), height clamp(78px, 21.5vw, 108px)
      cardW = Math.min(Math.max(width * 0.31, 112), 156);
      cardH = Math.min(Math.max(width * 0.215, 78), 108);
    } else if (width <= 1024) {
      // Matches CSS tablet: width clamp(160px, 21vw, 230px), height clamp(108px, 14vw, 155px)
      cardW = Math.min(Math.max(width * 0.21, 160), 230);
      cardH = Math.min(Math.max(width * 0.14, 108), 155);
    } else {
      // Matches CSS desktop: width clamp(230px, 18.5vw, 290px), height clamp(150px, 12.2vw, 185px)
      cardW = Math.min(Math.max(width * 0.185, 230), 290);
      cardH = Math.min(Math.max(width * 0.122, 150), 185);
    }

    const cardHalfW = (cardW / 2) * 1.14;
    const cardHalfH = (cardH / 2) * 1.18;

    if (width <= 640) {
      // Mobile screen: fit strictly within viewport width with 10px side breathing room
      const maxSafeRadiusX = Math.max(76, (width / 2) - cardHalfW - 10);
      this.radiusX = Math.min(width * 0.36, maxSafeRadiusX);
      this.radiusY = Math.min(height * 0.20, 145);
      this.radiusZ = 40;
    } else if (width <= 1024) {
      // Tablet screen
      const maxSafeRadiusX = Math.max(160, (width / 2) - cardHalfW - 16);
      this.radiusX = Math.min(width * 0.34, maxSafeRadiusX, 340);
      this.radiusY = Math.min(height * 0.22, 195);
      this.radiusZ = 75;
    } else {
      // Desktop: Balanced orbit ring framing Shafayet with zero bottom overlap
      this.radiusX = Math.min(width * 0.34, 470);
      this.radiusY = Math.min(height * 0.24, 215);
      this.radiusZ = 120;
    }

    if (zoneHeight > 0) {
      const maxSafeRadiusY = Math.max(82, (zoneHeight / 2) - cardHalfH - 12);
      this.radiusY = Math.min(this.radiusY, maxSafeRadiusY);
    }
  }

  getBoxTemplate(proj) {
    if (proj.type === "premiere") {
      return `
        <div class="box-monitor premiere-monitor">
          <div class="monitor-header">
            <span class="app-tag tag-pr">Pr</span>
            <span class="live-rec-dot"></span>
          </div>
          <div class="monitor-screen monitor-video-screen monitor-video-slideshow">
            <video class="box-video-player slide-scene active" src="./assets/videos/premiere-1.mp4" autoplay loop muted playsinline></video>
            <div class="box-scene-canvas slide-scene scene-premiere-cut">
              <div class="pr-cut-grid">
                <div class="pr-cam-box cam-a"><div class="cam-pulse"></div></div>
                <div class="pr-cam-box cam-b"><div class="cam-pulse delay"></div></div>
              </div>
              <div class="pr-waveform-strip">
                <span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span>
              </div>
            </div>
            <div class="footage-overlay-grid"></div>
            <div class="cinematic-bars"></div>
          </div>
          <div class="monitor-timeline">
            <div class="timeline-tracks">
              <div class="track-row v2"><div class="clip c1"></div><div class="clip c2"></div></div>
              <div class="track-row v1"><div class="clip c3"></div><div class="clip c4"></div><div class="clip c5"></div></div>
              <div class="track-row a1"><div class="clip audio1"></div><div class="clip audio2"></div></div>
            </div>
            <div class="timeline-playhead"></div>
            <div class="audio-meters">
              <span class="bar b1"></span><span class="bar b2"></span><span class="bar b3"></span><span class="bar b4"></span>
            </div>
          </div>
        </div>
      `;
    } else if (proj.type === "aftereffects") {
      return `
        <div class="box-monitor ae-monitor">
          <div class="monitor-header">
            <span class="app-tag tag-ae">Ae</span>
            <span class="live-rec-dot" style="background:#D291FF;box-shadow:0 0 8px #D291FF;"></span>
          </div>
          <div class="monitor-screen ae-screen monitor-video-slideshow">
            <video class="box-video-player slide-scene active" src="./assets/videos/ae-1.mp4" autoplay loop muted playsinline></video>
            <div class="box-scene-canvas slide-scene scene-ae-tracker">
              <div class="ae-track-grid"></div>
              <svg class="ae-bezier-svg" viewBox="0 0 240 120" fill="none">
                <path class="ae-motion-path" d="M20,95 C70,15 160,105 220,25" stroke="#D291FF" stroke-width="2" stroke-dasharray="6 4" />
                <circle class="ae-track-node n1" cx="20" cy="95" r="4" fill="#00E5FF" />
                <circle class="ae-track-node n2" cx="120" cy="60" r="5" fill="#D291FF" />
                <circle class="ae-track-node n3" cx="220" cy="25" r="4" fill="#00E5FF" />
              </svg>
            </div>
            <div class="box-scene-canvas slide-scene scene-ae-hud">
              <div class="ae-hud-radar">
                <div class="radar-sweep"></div>
                <div class="radar-ring r1"></div>
                <div class="radar-ring r2"></div>
              </div>
              <div class="ae-glitch-bars">
                <span></span><span></span><span></span>
              </div>
            </div>
            <div class="box-scene-canvas slide-scene scene-ae-orb">
              <div class="ae-particle-orb">
                <div class="orb-ring ring1"></div>
                <div class="orb-ring ring2"></div>
                <div class="orb-ring ring3"></div>
                <div class="orb-core"></div>
              </div>
            </div>
          </div>
          <div class="monitor-timeline ae-timeline">
            <div class="ram-preview-bar"></div>
            <div class="keyframe-track">
              <span class="kf kf1">◆</span><span class="kf kf2">◆</span><span class="kf kf3">◆</span><span class="kf kf4">◆</span>
            </div>
          </div>
        </div>
      `;
    } else if (proj.type === "illustrator") {
      return `
        <div class="box-monitor ai-monitor">
          <div class="monitor-header">
            <span class="app-tag tag-ai">Ai</span>
          </div>
          <div class="monitor-screen ai-screen monitor-image-slideshow">
            <div class="slideshow-track">
              <div class="slide-item active"><img src="./assets/images/illustrator/ai-1.jpg" alt="Illustrator Stroke Art" /></div>
              <div class="slide-item"><img src="./assets/images/illustrator/ai-2.jpg" alt="Illustrator Spiral Vectors" /></div>
              <div class="slide-item"><img src="./assets/images/illustrator/ai-3.jpg" alt="Illustrator Geometric Design" /></div>
            </div>
            <div class="vector-grid-guide"></div>
          </div>
          <div class="monitor-swatches">
            <span class="swatch sw1"></span><span class="swatch sw2"></span><span class="swatch sw3"></span><span class="swatch sw4"></span>
          </div>
        </div>
      `;
    } else if (proj.type === "photoshop") {
      return `
        <div class="box-monitor ps-monitor">
          <div class="monitor-header">
            <span class="app-tag tag-ps">Ps</span>
          </div>
          <div class="monitor-screen ps-screen monitor-image-slideshow">
            <div class="slideshow-track">
              <div class="slide-item active"><img src="./assets/images/photoshop/ps-1.jpg" alt="Photoshop Double Exposure" /></div>
              <div class="slide-item"><img src="./assets/images/photoshop/ps-2.jpg" alt="Photoshop Just Do It" /></div>
              <div class="slide-item"><img src="./assets/images/photoshop/ps-3.jpg" alt="Photoshop Concept Lightbulb" /></div>
            </div>
            <div class="neon-layer-glow"></div>
          </div>
          <div class="monitor-footer ps-footer"></div>
        </div>
      `;
    } else if (proj.type === "canva") {
      return `
        <div class="box-monitor canva-monitor">
          <div class="monitor-header">
            <span class="app-tag tag-canva">Canva</span>
          </div>
          <div class="monitor-screen canva-screen monitor-image-slideshow">
            <div class="slideshow-track">
              <div class="slide-item active"><img src="./assets/images/canva/canva-1.webp" alt="Canva Design 1" /></div>
              <div class="slide-item"><img src="./assets/images/canva/canva-2.jpg" alt="Canva Design 2" /></div>
              <div class="slide-item"><img src="./assets/images/canva/canva-3.jpg" alt="Canva Design 3" /></div>
            </div>
          </div>
          <div class="monitor-footer canva-footer">
            <span class="canva-page-dots">● ● ●</span>
          </div>
        </div>
      `;
    } else if (proj.type === "motion") {
      return `
        <div class="box-monitor motion-monitor">
          <div class="monitor-header">
            <span class="app-tag tag-mg">MG</span>
          </div>
          <div class="monitor-screen motion-screen monitor-video-slideshow">
            <video class="box-video-player slide-scene active" src="./assets/videos/motion-1.mp4" autoplay loop muted playsinline></video>
            <video class="box-video-player slide-scene" src="./assets/videos/motion-2.mp4" autoplay loop muted playsinline></video>
            <div class="box-scene-canvas slide-scene scene-mg-kinetic">
              <div class="mg-iso-stage">
                <div class="mg-iso-block b1"></div>
                <div class="mg-iso-block b2"></div>
                <div class="mg-iso-block b3"></div>
              </div>
              <div class="mg-stagger-bars">
                <span></span><span></span><span></span><span></span><span></span>
              </div>
            </div>
            <div class="box-scene-canvas slide-scene scene-mg-type">
              <div class="kinetic-3d-text-wrap" style="pointer-events:none;">
                <span class="k-word word-1">CREATE</span>
                <span class="k-word word-2">MOTION</span>
                <span class="k-word word-3">IMPACT</span>
              </div>
            </div>
            <div class="kinetic-speed-lines"></div>
          </div>
          <div class="monitor-footer mg-footer"></div>
        </div>
      `;
    } else {
      // Color grading & VFX
      return `
        <div class="box-monitor vfx-monitor">
          <div class="monitor-header">
            <span class="app-tag tag-vfx">VFX</span>
          </div>
          <div class="monitor-screen vfx-screen monitor-video-slideshow">
            <video class="box-video-player slide-scene active" src="./assets/videos/colorgrade-1.mp4" autoplay loop muted playsinline></video>
            <video class="box-video-player slide-scene" src="./assets/videos/colorgrade-2.mp4" autoplay loop muted playsinline></video>
            <div class="waveform-scopes" style="z-index: 3;">
              <span class="rgb-col r-col"></span>
              <span class="rgb-col g-col"></span>
              <span class="rgb-col b-col"></span>
            </div>
          </div>
          <div class="monitor-footer vfx-footer"></div>
        </div>
      `;
    }
  }

  createSlots() {
    this.container.innerHTML = "";
    this.slots = [];

    for (let k = 0; k < this.slotCount; k++) {
      const proj = this.projects[k];
      const card = document.createElement("div");
      card.className = "ferris-card";
      card.dataset.slot = k;
      card.dataset.projectIndex = k;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");

      card.innerHTML = `
        <div class="card-inner">
          ${this.getBoxTemplate(proj)}
          <div class="card-glow-overlay"></div>
        </div>
        <!-- Tooltip: ONLY visible on hover - showing app/workflow title only -->
        <div class="card-hover-tooltip" style="--accent-card: ${proj.badgeColor}">
          <span class="tooltip-badge-icon" style="background:${proj.badgeColor}">${proj.icon}</span>
          <div class="tooltip-text-group">
            <span class="tooltip-box-name">${proj.title}</span>
          </div>
        </div>
      `;

      card.addEventListener("click", () => {
        if (this.hasDragged) return;
        this.goToIndex(k);
        this.onItemClick(proj);
      });

      this.container.appendChild(card);
      this.slots.push({
        element: card,
        project: proj,
        projIdx: k
      });
    }

    this.updateActiveProject(0, true);
  }

  bindEvents() {
    const getZoneCenter = () => {
      const zone = this.interactiveZone || document.getElementById("orbitInteractiveZone") || document.getElementById("heroStage");
      const rect = zone.getBoundingClientRect();
      return {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2
      };
    };

    const getAngleFromCenter = (clientX, clientY) => {
      const { cx, cy } = getZoneCenter();
      return Math.atan2(clientY - cy, clientX - cx);
    };

    const onStart = (clientX, clientY) => {
      this.isDragging = true;
      this.dragStartAngle = getAngleFromCenter(clientX, clientY);
      this.lastPointerAngle = this.dragStartAngle;
      this.lastTime = performance.now();
      this.velocity = 0;
      this.totalDragDist = 0;
      this.hasDragged = false;
      document.body.classList.add("carousel-dragging");
    };

    const onMove = (clientX, clientY) => {
      if (!this.isDragging) return;
      const now = performance.now();
      const dt = Math.max(now - this.lastTime, 16);
      const angle = getAngleFromCenter(clientX, clientY);

      let delta = angle - this.lastPointerAngle;
      if (delta > Math.PI) delta -= Math.PI * 2;
      else if (delta < -Math.PI) delta += Math.PI * 2;

      this.totalDragDist += Math.abs(delta);
      if (this.totalDragDist > 0.04) {
        this.hasDragged = true;
      }

      this.targetAngle += delta;
      this.currentAngle += delta;
      this.velocity = delta / (dt / 16);

      this.lastPointerAngle = angle;
      this.lastTime = now;

      if (window.soundManager && Math.abs(delta) > 0.08) {
        window.soundManager.playTick(460 + Math.random() * 80);
      }
    };

    const onEnd = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      document.body.classList.remove("carousel-dragging");

      if (this.hasDragged) {
        this.snapToClosest();
      }
      setTimeout(() => {
        this.hasDragged = false;
      }, 60);
    };

    // Pointer events on cards (mouse/pen only; touch uses axis-locked swipe handler below)
    this.slots.forEach(slot => {
      slot.element.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch") return;
        onStart(e.clientX, e.clientY);
      });
    });

    // Touch swipe support anywhere on the orbit zone (horizontal swipe rotates, vertical swipe scrolls page)
    if (this.interactiveZone) {
      let touchStartX = 0;
      let touchStartY = 0;
      let touchLastX = 0;
      let touchAxis = null; // 'x' | 'y' | null

      this.interactiveZone.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1 || this.isDragging) return;
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchLastX = t.clientX;
        touchAxis = null;
        this.hasDragged = false;
      }, { passive: true });

      this.interactiveZone.addEventListener("touchmove", (e) => {
        if (e.touches.length !== 1 || this.isDragging) return;
        const t = e.touches[0];
        const dxTotal = t.clientX - touchStartX;
        const dyTotal = t.clientY - touchStartY;

        if (!touchAxis && (Math.abs(dxTotal) > 10 || Math.abs(dyTotal) > 10)) {
          touchAxis = Math.abs(dxTotal) > Math.abs(dyTotal) ? "x" : "y";
        }

        if (touchAxis === "x") {
          e.preventDefault();
          const dx = t.clientX - touchLastX;
          const angleDelta = dx * 0.0085;
          this.targetAngle += angleDelta;
          this.currentAngle += angleDelta;
          this.velocity = angleDelta * 0.6;
          this.hasDragged = true;
          touchLastX = t.clientX;
        }
      }, { passive: false });

      const finishTouch = () => {
        if (touchAxis === "x") {
          this.snapToClosest();
          setTimeout(() => {
            this.hasDragged = false;
          }, 60);
        }
        touchAxis = null;
      };

      this.interactiveZone.addEventListener("touchend", finishTouch, { passive: true });
      this.interactiveZone.addEventListener("touchcancel", finishTouch, { passive: true });
    }

    window.addEventListener("pointermove", (e) => {
      if (this.isDragging) {
        onMove(e.clientX, e.clientY);
      }
    });

    window.addEventListener("pointerup", () => {
      if (this.isDragging) onEnd();
    });

    window.addEventListener("pointercancel", () => {
      if (this.isDragging) onEnd();
    });

    // =========================================================================
    // Wheel event: Rotates carousel when pointer is over any box or orbit ring
    // =========================================================================
    const isPointerOverWheelRing = (clientX, clientY) => {
      const zone = this.interactiveZone || document.getElementById("orbitInteractiveZone") || document.getElementById("heroStage");
      if (!zone) return false;
      const rect = zone.getBoundingClientRect();
      if (clientY < rect.top || clientY > rect.bottom) return false;

      const elem = document.elementFromPoint(clientX, clientY);
      if (elem && (elem.closest(".ferris-card") || elem.closest(".ferris-wheel-track"))) {
        return true;
      }

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const normDist = Math.sqrt((dx / this.radiusX) ** 2 + (dy / this.radiusY) ** 2);
      return normDist >= 0.85 && normDist <= 1.15;
    };

    window.addEventListener("wheel", (e) => {
      if (document.body.classList.contains("modal-open")) return;
      const hero = document.getElementById("heroStage");
      if (!hero) return;
      const heroRect = hero.getBoundingClientRect();

      if (heroRect.bottom <= 120) return;

      if (isPointerOverWheelRing(e.clientX, e.clientY)) {
        e.preventDefault();
        const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        const speedFactor = 0.0018;
        const angleChange = delta * speedFactor;

        this.targetAngle += angleChange;
        this.velocity = angleChange * 0.45;

        if (window.soundManager && Math.abs(delta) > 10) {
          window.soundManager.playTick(500 + Math.random() * 60);
        }

        this.snapDebounced();
      }
    }, { passive: false });

    // Keyboard navigation
    window.addEventListener("keydown", (e) => {
      if (document.body.classList.contains("modal-open")) return;
      const heroRect = document.getElementById("heroStage").getBoundingClientRect();
      if (heroRect.bottom > 150) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          this.prev();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          this.next();
        }
      }
    });
  }

  snapDebounced() {
    clearTimeout(this._snapTimer);
    this._snapTimer = setTimeout(() => {
      this.snapToClosest();
    }, 160);
  }

  snapToClosest() {
    // Focus at top-front (-PI/2)
    const offset = -this.targetAngle - (Math.PI / 2);
    let closestIndex = Math.round(offset / this.slotStep) % this.numProjects;
    closestIndex = (closestIndex + this.numProjects) % this.numProjects;

    this.goToIndex(closestIndex);
  }

  goToIndex(index) {
    this.currentIndex = (index + this.numProjects) % this.numProjects;

    const desired = - (this.currentIndex * this.slotStep) - (Math.PI / 2);
    const twoPi = Math.PI * 2;
    const diff = desired - this.currentAngle;
    const wrappedDiff = ((diff % twoPi) + twoPi * 1.5) % twoPi - Math.PI;
    this.targetAngle = this.currentAngle + wrappedDiff;

    this.updateActiveProject(this.currentIndex);
    if (window.soundManager) window.soundManager.playSelect();
  }

  next() {
    this.goToIndex(this.currentIndex + 1);
  }

  prev() {
    this.goToIndex(this.currentIndex - 1);
  }

  updateActiveProject(idx, immediate = false) {
    const activeProj = this.projects[idx];
    if (activeProj) {
      this.onActiveChange(activeProj, idx, immediate);
    }
  }

  animate() {
    if (!this.isDragging) {
      if (this.autoPlay) {
        this.targetAngle += this.autoPlaySpeed;
      }

      if (Math.abs(this.velocity) > 0.0001) {
        this.targetAngle += this.velocity;
        this.velocity *= 0.91;
      }

      this.currentAngle += (this.targetAngle - this.currentAngle) * 0.14;
    }

    const twoPi = Math.PI * 2;

    const focusOffset = -this.currentAngle - (Math.PI / 2);
    let liveActiveIndex = Math.round(focusOffset / this.slotStep) % this.numProjects;
    liveActiveIndex = (liveActiveIndex + this.numProjects) % this.numProjects;

    if (liveActiveIndex !== this.currentIndex && !this.isDragging) {
      this.currentIndex = liveActiveIndex;
      this.updateActiveProject(this.currentIndex);
    }

    // Update positions and 3D depth layering for the 7 slots
    for (let k = 0; k < this.slotCount; k++) {
      const slot = this.slots[k];
      const theta = this.currentAngle + (k * this.slotStep);

      const x = Math.cos(theta) * this.radiusX;
      const y = Math.sin(theta) * this.radiusY;

      // 3D Depth calculation:
      // When y < -30 (upper arc), card is behind Shafayet's head (z < 0)
      // When y >= -30 (lower arc), card is in front of Shafayet (z > 0)
      const sinTheta = Math.sin(theta);
      const z = sinTheta * this.radiusZ;

      // Subtle 3D perspective pitch & yaw so cards face user naturally
      const yaw = x * -0.045; // rotateY
      const pitch = y * 0.035; // rotateX

      // Angle from top focus point (-PI/2)
      const angleFromTop = ((theta + Math.PI / 2) % twoPi + twoPi * 1.5) % twoPi - Math.PI;
      const absDiff = Math.abs(angleFromTop);
      const isTopActive = absDiff < (this.slotStep * 0.52);

      // Depth Layering:
      // Shafayet's cutout has z-index: 15.
      // Upper cards: z-index 5-8 (BEHIND HEAD)
      // Lower cards: z-index 22-26 (IN FRONT OF TORSO/BENCH)
      let zIndex = 10;
      if (y < -(this.radiusY * 0.16)) {
        // Upper arc: passes BEHIND Shafayet's head!
        zIndex = 6;
      } else {
        // Lower arc: passes IN FRONT of Shafayet!
        zIndex = 24;
      }

      // If card is top active, boost slightly or keep behind head if at apex
      // The user specifically commanded: "মাথার পিছন দিয়ে যেন উপরের সাইডটা যেন ঘোরে এবং মাথাটা যেন উপরের দিকে থাকে।"
      // So at the very apex, the card MUST remain behind his head!
      if (y < -(this.radiusY * 0.45)) {
        zIndex = 6; // strictly behind head!
      }

      // True 3D perspective scale:
      // Cards in front are larger (scale ~1.05 - 1.12), cards behind head are slightly smaller (scale ~0.88 - 0.94)
      const normalizedDepth = (sinTheta + 1) / 2; // 0 (back) to 1 (front)
      let scale = 0.88 + (normalizedDepth * 0.22);
      if (isTopActive) {
        scale = Math.max(scale, 0.98);
        slot.element.classList.add("is-active-top");
      } else {
        slot.element.classList.remove("is-active-top");
      }

      // Apply transform and z-index
      slot.element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      slot.element.style.zIndex = zIndex;
    }

    this.animFrameId = requestAnimationFrame(() => this.animate());
  }

  destroy() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
  }
}

window.OrbitCarousel = OrbitCarousel;
