/**
 * Main Application Orchestrator
 * Portfolio Experience inspired by GoFundMe: The Kind 50 (Awwwards)
 * Designed & Engineered for Hameem Mahmud
 */

document.addEventListener("DOMContentLoaded", () => {
  const projects = window.PORTFOLIO_PROJECTS || [];

  // DOM Elements
  const ferrisTrack = document.getElementById("ferrisWheelTrack");
  const interactiveZone = document.getElementById("orbitInteractiveZone");
  
  // Hero Story Preview Elements
  const activeNumEl = document.getElementById("activeNum");
  const totalNumEl = document.getElementById("totalNum");
  const heroCategoryEl = document.getElementById("heroCategory");
  const heroBadgeNumEl = document.getElementById("heroBadgeNum");
  const heroTitleEl = document.getElementById("heroTitle");
  const heroTaglineEl = document.getElementById("heroTagline");
  const heroImpactEl = document.getElementById("heroImpact");
  const viewStoryBtn = document.getElementById("viewStoryBtn");
  const progressRing = document.getElementById("progressRingCircle");
  
  // Controls
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const autoplayBtn = document.getElementById("autoplayBtn");
  const soundToggleBtn = document.getElementById("soundToggleBtn");
  const openIndexBtn = document.getElementById("openIndexBtn");
  const closeIndexBtn = document.getElementById("closeIndexBtn");
  const indexDrawer = document.getElementById("indexDrawer");
  const indexList = document.getElementById("indexList");
  const indexSearch = document.getElementById("indexSearch");
  const categoryFilters = document.getElementById("categoryFilters");
  
  // Showcase Grid Elements
  const showcaseGridCards = document.getElementById("showcaseGridCards");
  const gridSearchInput = document.getElementById("gridSearchInput");
  const gridCategoryPills = document.getElementById("gridCategoryPills");

  // Modal Elements
  const storyModal = document.getElementById("storyModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const modalNumber = document.getElementById("modalNumber");
  const modalCategory = document.getElementById("modalCategory");
  const modalTitle = document.getElementById("modalTitle");
  const modalTagline = document.getElementById("modalTagline");
  const modalClient = document.getElementById("modalClient");
  const modalRole = document.getElementById("modalRole");
  const modalYear = document.getElementById("modalYear");
  const modalImpact = document.getElementById("modalImpact");
  const modalDescription = document.getElementById("modalDescription");
  const modalImage = document.getElementById("modalImage");
  const modalHighlights = document.getElementById("modalHighlights");
  const modalPrevBtn = document.getElementById("modalPrevBtn");
  const modalNextBtn = document.getElementById("modalNextBtn");
  const modalLiveLinkBtn = document.getElementById("modalLiveLinkBtn");

  // Contact Modal & Toast Elements
  const contactModal = document.getElementById("contactModal");
  const contactHeaderBtn = document.getElementById("contactHeaderBtn");
  const closeContactBtn = document.getElementById("closeContactBtn");
  const contactDoneBtn = document.getElementById("contactDoneBtn");
  const toastBox = document.getElementById("toastBox");
  const footerBackToTop = document.getElementById("footerBackToTop");
  const contactForm = document.getElementById("portfolioContactForm");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const headerActions = document.getElementById("headerActions");

  // Mobile Header Navigation Toggle
  function closeMobileMenu() {
    if (!mobileMenuBtn || !headerActions) return;
    headerActions.classList.remove("is-mobile-open");
    mobileMenuBtn.classList.remove("is-open");
    mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  if (mobileMenuBtn && headerActions) {
    mobileMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !headerActions.classList.contains("is-mobile-open");
      headerActions.classList.toggle("is-mobile-open", willOpen);
      mobileMenuBtn.classList.toggle("is-open", willOpen);
      mobileMenuBtn.setAttribute("aria-expanded", String(willOpen));
    });

    headerActions.querySelectorAll("a, button").forEach((item) => {
      item.addEventListener("click", closeMobileMenu);
    });

    document.addEventListener("click", (e) => {
      if (
        headerActions.classList.contains("is-mobile-open") &&
        !headerActions.contains(e.target) &&
        !mobileMenuBtn.contains(e.target)
      ) {
        closeMobileMenu();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 640) {
        closeMobileMenu();
      }
    });
  }

  // Custom Cursor
  const cursorFollower = document.getElementById("cursorFollower");
  const cursorText = document.getElementById("cursorText");

  // Audio Manager
  const soundManager = new SoundManager();
  window.soundManager = soundManager;

  let activeProject = projects[0] || null;
  let activeModalIndex = 0;
  if (totalNumEl) {
    totalNumEl.textContent = `${projects.length < 10 ? '0' : ''}${projects.length}`;
  }

  // =========================================================================
  // INITIALIZE 3D CIRCULAR FERRIS WHEEL CAROUSEL
  // =========================================================================
  const carousel = new OrbitCarousel({
    container: ferrisTrack,
    interactiveZone: interactiveZone,
    projects: projects,
    onActiveChange: (proj, idx, immediate) => {
      activeProject = proj;
      updateActiveHero(proj, idx, immediate);
    },
    onItemClick: (proj) => {
      openStoryModal(proj);
    }
  });
  window.carousel = carousel;

  // সেন্ট্রাল হিরো ইনফো আপডেট
  function updateActiveHero(proj, idx, immediate = false) {
    if (!proj) return;
    if (activeNumEl) activeNumEl.textContent = proj.number;
    if (heroBadgeNumEl) heroBadgeNumEl.textContent = `#${proj.number}`;
    if (heroCategoryEl) heroCategoryEl.textContent = proj.category;
    if (heroTitleEl) heroTitleEl.textContent = proj.title;
    if (heroTaglineEl) heroTaglineEl.textContent = proj.tagline;
    if (heroImpactEl) heroImpactEl.innerHTML = `<strong>ইমপ্যাক্ট:</strong> ${proj.impact}`;

    // সার্কুলার প্রগ্রেস বার আপডেট
    if (progressRing) {
      const radius = 18;
      const circumference = 2 * Math.PI * radius;
      const progress = (idx + 1) / projects.length;
      const offset = circumference - (progress * circumference);
      progressRing.style.strokeDashoffset = offset;
    }
  }

  // =========================================================================
  // CONTROLS & NAVIGATION
  // =========================================================================
  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      carousel.prev();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      carousel.next();
    });
  }

  if (autoplayBtn) {
    autoplayBtn.addEventListener("click", () => {
      carousel.autoPlay = !carousel.autoPlay;
      autoplayBtn.classList.toggle("is-active", carousel.autoPlay);
      const label = autoplayBtn.querySelector(".btn-label");
      if (label) {
        label.textContent = carousel.autoPlay ? "PAUSE ORBIT" : "AUTO ORBIT";
      }
      showToast(carousel.autoPlay ? "Auto 3D rotation enabled" : "Auto rotation paused");
    });
  }

  const heroCenterStoryPill = document.getElementById("heroCenterStoryPill");
  if (heroCenterStoryPill) {
    heroCenterStoryPill.addEventListener("click", () => {
      if (activeProject) {
        openStoryModal(activeProject);
      }
    });
    heroCenterStoryPill.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (activeProject) openStoryModal(activeProject);
      }
    });
  }

  if (viewStoryBtn) {
    viewStoryBtn.addEventListener("click", () => {
      if (activeProject) {
        openStoryModal(activeProject);
      }
    });
  }

  // Tahmid & World Interactive Audio triggers
  const giantTahmid = document.getElementById("giantTahmid");
  const giantWorld = document.getElementById("giantWorld");
  if (giantTahmid) {
    giantTahmid.addEventListener("mouseenter", () => {
      if (window.soundManager) window.soundManager.playTahmidWorldSound('tahmid');
    });
    giantTahmid.addEventListener("click", () => {
      if (window.soundManager) window.soundManager.playTahmidWorldSound('tahmid');
    });
  }
  if (giantWorld) {
    giantWorld.addEventListener("mouseenter", () => {
      if (window.soundManager) window.soundManager.playTahmidWorldSound('world');
    });
    giantWorld.addEventListener("click", () => {
      if (window.soundManager) window.soundManager.playTahmidWorldSound('world');
    });
  }

  // Sound toggle
  if (soundToggleBtn) {
    soundToggleBtn.addEventListener("click", () => {
      const isAudible = soundManager.toggleMute();
      soundToggleBtn.classList.toggle("is-active", isAudible);
      const textSpan = soundToggleBtn.querySelector(".sound-text");
      if (textSpan) {
        textSpan.textContent = isAudible ? "SOUND ON" : "SOUND OFF";
      }
      showToast(isAudible ? "Interactive Audio Enabled 🔊" : "Audio Muted 🔇");
    });
  }

  // ব্যাক টু টপ
  if (footerBackToTop) {
    footerBackToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // =========================================================================
  // TOAST HELPER
  // =========================================================================
  let toastTimer = null;
  function showToast(message) {
    if (!toastBox) return;
    toastBox.textContent = message;
    toastBox.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastBox.classList.remove("is-visible");
    }, 3200);
  }

  // =========================================================================
  // THE 50 SHOWCASE GRID (Section 3)
  // =========================================================================
  let currentGridFilter = "all";
  let currentGridSearch = "";

  function renderShowcaseGrid() {
    if (!showcaseGridCards) return;
    showcaseGridCards.innerHTML = "";

    const filtered = projects.filter(p => {
      const matchesCat = currentGridFilter === "all" || p.category.toLowerCase() === currentGridFilter.toLowerCase();
      const matchesSearch = !currentGridSearch || 
        p.title.toLowerCase().includes(currentGridSearch) ||
        p.tagline.toLowerCase().includes(currentGridSearch) ||
        p.category.toLowerCase().includes(currentGridSearch) ||
        p.number.includes(currentGridSearch);
      return matchesCat && matchesSearch;
    });

    if (filtered.length === 0) {
      showcaseGridCards.innerHTML = `
        <div class="empty-results-box" style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; color: var(--text-muted);">
          <p style="font-size: 16px; font-weight: 600;">No showcases found.</p>
          <p style="font-size: 13px; margin-top: 6px;">Try adjusting your filter or search query.</p>
        </div>
      `;
      return;
    }

    filtered.forEach(proj => {
      const card = document.createElement("article");
      card.className = "grid-project-card";
      card.innerHTML = `
        <div class="card-thumb-wrap">
          <img src="${proj.image}" alt="${proj.title}" loading="lazy" />
          <span class="grid-num-badge">#${proj.number}</span>
          <span class="grid-cat-pill">${proj.category}</span>
        </div>
        <div class="card-body">
          <h3 class="grid-card-title">${proj.title}</h3>
          <p class="grid-card-tagline">${proj.tagline}</p>
          <div class="grid-card-impact">
            <strong>Impact:</strong> ${proj.impact}
          </div>
          <div class="grid-card-footer">
            <span class="grid-client-text">${proj.client}</span>
            <button class="grid-view-link">View Details ↗</button>
          </div>
        </div>
      `;

      card.addEventListener("click", () => {
        openStoryModal(proj);
      });

      showcaseGridCards.appendChild(card);
    });
  }

  // গ্রিড ক্যাটাগরি ফিল্টার হ্যান্ডলার
  if (gridCategoryPills) {
    gridCategoryPills.addEventListener("click", (e) => {
      const btn = e.target.closest(".cat-pill");
      if (!btn) return;
      gridCategoryPills.querySelectorAll(".cat-pill").forEach(b => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      currentGridFilter = btn.dataset.cat;
      renderShowcaseGrid();
      if (soundManager) soundManager.playSelect();
    });
  }

  // গ্রিড সার্চ হ্যান্ডলার
  if (gridSearchInput) {
    gridSearchInput.addEventListener("input", (e) => {
      currentGridSearch = e.target.value.trim().toLowerCase();
      renderShowcaseGrid();
    });
  }

  renderShowcaseGrid();

  // স্পটলাইট কেস স্টাডি বাটনগুলো
  document.querySelectorAll(".open-story-trigger").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const id = parseInt(btn.dataset.id, 10);
      const proj = projects.find(p => p.id === id) || projects[0];
      if (proj) openStoryModal(proj);
    });
  });

  // =========================================================================
  // STORY CASE STUDY MODAL
  // =========================================================================
  function openStoryModal(proj) {
    if (!proj || !storyModal) return;
    activeModalIndex = projects.findIndex(p => p.id === proj.id);
    if (activeModalIndex === -1) activeModalIndex = 0;

    modalNumber.textContent = `#${proj.number}`;
    modalCategory.textContent = proj.category;
    modalTitle.textContent = proj.title;
    modalTagline.textContent = proj.tagline;
    modalClient.textContent = proj.client || "Global Enterprise";
    modalRole.textContent = proj.role || "Lead Architect";
    modalYear.textContent = proj.year || "2026";
    modalImpact.textContent = proj.impact;
    modalDescription.textContent = proj.description;
    modalImage.src = proj.image;
    modalImage.alt = proj.title;

    modalHighlights.innerHTML = "";
    if (proj.highlights) {
      proj.highlights.forEach(tag => {
        const span = document.createElement("span");
        span.className = "highlight-chip";
        span.textContent = tag;
        modalHighlights.appendChild(span);
      });
    }

    storyModal.classList.add("is-open");
    document.body.classList.add("modal-open");
    if (soundManager) soundManager.playSwoosh();
  }

  function closeStoryModal() {
    if (!storyModal) return;
    storyModal.classList.remove("is-open");
    document.body.classList.remove("modal-open");
  }

  if (closeModalBtn) closeModalBtn.addEventListener("click", closeStoryModal);
  if (storyModal) {
    storyModal.addEventListener("click", (e) => {
      if (e.target === storyModal) closeStoryModal();
    });
  }

  if (modalPrevBtn) {
    modalPrevBtn.addEventListener("click", () => {
      activeModalIndex = (activeModalIndex - 1 + projects.length) % projects.length;
      openStoryModal(projects[activeModalIndex]);
      carousel.goToIndex(activeModalIndex);
    });
  }

  if (modalNextBtn) {
    modalNextBtn.addEventListener("click", () => {
      activeModalIndex = (activeModalIndex + 1) % projects.length;
      openStoryModal(projects[activeModalIndex]);
      carousel.goToIndex(activeModalIndex);
    });
  }

  if (modalLiveLinkBtn) {
    modalLiveLinkBtn.addEventListener("click", () => {
      showToast("লাইভ ডিপ্লয়মেন্ট প্রিভিউ লোড হচ্ছে...");
    });
  }

  // =========================================================================
  // THE 50 INDEX DRAWER
  // =========================================================================
  function renderIndexList(filterCat = "all", searchQuery = "") {
    if (!indexList) return;
    indexList.innerHTML = "";

    const filtered = projects.filter(p => {
      const matchesCat = filterCat === "all" || p.category.toLowerCase() === filterCat.toLowerCase();
      const matchesSearch = !searchQuery || 
        p.title.toLowerCase().includes(searchQuery) ||
        p.category.toLowerCase().includes(searchQuery) ||
        p.number.includes(searchQuery);
      return matchesCat && matchesSearch;
    });

    filtered.forEach((proj, i) => {
      const item = document.createElement("div");
      item.className = "index-item";
      item.dataset.index = projects.indexOf(proj);

      item.innerHTML = `
        <div class="item-left">
          <span class="item-num">${proj.number}</span>
          <div class="item-text">
            <h4>${proj.title}</h4>
            <span class="item-cat">${proj.category}</span>
          </div>
        </div>
        <div class="item-right">
          <span class="item-year">${proj.year}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </div>
      `;

      item.addEventListener("click", () => {
        const idx = parseInt(item.dataset.index, 10);
        carousel.goToIndex(idx);
        closeDrawer();
        openStoryModal(projects[idx]);
      });

      indexList.appendChild(item);
    });
  }

  function openDrawer() {
    if (!indexDrawer) return;
    renderIndexList();
    indexDrawer.classList.add("is-open");
    document.body.classList.add("modal-open");
    if (soundManager) soundManager.playSwoosh();
  }

  function closeDrawer() {
    if (!indexDrawer) return;
    indexDrawer.classList.remove("is-open");
    document.body.classList.remove("modal-open");
  }

  if (openIndexBtn) openIndexBtn.addEventListener("click", openDrawer);
  if (closeIndexBtn) closeIndexBtn.addEventListener("click", closeDrawer);

  if (categoryFilters) {
    categoryFilters.addEventListener("click", (e) => {
      const btn = e.target.closest(".cat-btn");
      if (!btn) return;
      categoryFilters.querySelectorAll(".cat-btn").forEach(b => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const cat = btn.dataset.category;
      const query = indexSearch ? indexSearch.value.trim().toLowerCase() : "";
      renderIndexList(cat, query);
    });
  }

  if (indexSearch) {
    indexSearch.addEventListener("input", (e) => {
      const query = e.target.value.trim().toLowerCase();
      const activeBtn = categoryFilters ? categoryFilters.querySelector(".cat-btn.is-active") : null;
      const cat = activeBtn ? activeBtn.dataset.category : "all";
      renderIndexList(cat, query);
    });
  }

  // =========================================================================
  // CONTACT MODAL & FORM SUBMISSION
  // =========================================================================
  function openContact() {
    if (!contactModal) return;
    contactModal.classList.add("is-open");
    document.body.classList.add("modal-open");
    if (soundManager) soundManager.playSwoosh();
  }

  function closeContact() {
    if (!contactModal) return;
    contactModal.classList.remove("is-open");
    document.body.classList.remove("modal-open");
  }

  if (contactHeaderBtn) contactHeaderBtn.addEventListener("click", openContact);
  if (closeContactBtn) closeContactBtn.addEventListener("click", closeContact);
  if (contactDoneBtn) contactDoneBtn.addEventListener("click", closeContact);
  if (contactModal) {
    contactModal.addEventListener("click", (e) => {
      if (e.target === contactModal) closeContact();
    });
  }

  if (contactForm) {
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("contactName");
      const name = nameInput ? nameInput.value.trim() : "Friend";
      
      showToast(`Thank you ${name}! Your inquiry has been sent successfully. I will be in touch soon.`);
      contactForm.reset();
      if (soundManager) soundManager.playSelect();
    });
  }

  // ESC কী প্রেস করলে মডাল বা ড্রয়ার বন্ধ
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeStoryModal();
      closeDrawer();
      closeContact();
      closeMobileMenu();
    }
  });

  // =========================================================================
  // AMBIENT STAR/PARTICLE CANVAS BACKGROUND
  // =========================================================================
  const canvas = document.getElementById("ambientCanvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    const particles = [];
    const count = 45;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.5 + 0.5,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        alpha: Math.random() * 0.5 + 0.2
      });
    }

    function renderAmbient() {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "rgba(187, 243, 126, 0.6)"; // লাইম গ্রীন স্টাইলিশ এম্বিয়েন্ট ডাস্ট

      for (let p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.globalAlpha = p.alpha;
        ctx.fill();
      }
      requestAnimationFrame(renderAmbient);
    }
    renderAmbient();
  }

  // =========================================================================
  // CUSTOM CURSOR FOLLOWER
  // =========================================================================
  if (cursorFollower) {
    let mouseX = -100;
    let mouseY = -100;
    let curX = -100;
    let curY = -100;

    window.addEventListener("pointermove", (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    function updateCursor() {
      curX += (mouseX - curX) * 0.18;
      curY += (mouseY - curY) * 0.18;
      cursorFollower.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
      requestAnimationFrame(updateCursor);
    }
    updateCursor();

    // হোভার ইন্টার‍্যাকশন
    document.querySelectorAll("button, a, .ferris-card, .grid-project-card, .cat-btn, .cat-pill").forEach(el => {
      el.addEventListener("mouseenter", () => {
        cursorFollower.classList.add("is-hovering");
      });
      el.addEventListener("mouseleave", () => {
        cursorFollower.classList.remove("is-hovering");
      });
    });
  }

});
