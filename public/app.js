/* ==========================================================================
   Feliz Navidad — Interactive Enhancements
   1. Sticky header scroll treatment & gentle scroll reveals
   2. Optional gentle snowfall canvas (respects prefers-reduced-motion)
   3. Warm Web Audio celesta/music-box rendition of "Feliz Navidad"
   4. Accessible gallery lightbox with keyboard navigation
   5. Live holiday stationery composer with clipboard copy & print
   ========================================================================== */

(() => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     1. Header Scroll State & Scroll Reveal
     ------------------------------------------------------------------------ */
  const header = document.getElementById("site-header");
  const updateHeader = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 36);
  };
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  const revealEls = document.querySelectorAll(".reveal");
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ------------------------------------------------------------------------
     2. Gentle Snowfall Canvas
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById("snow-canvas");
  const snowToggle = document.getElementById("snow-toggle");
  const snowLabel = document.getElementById("snow-label");
  const ctx = canvas.getContext("2d");

  let snowActive = !prefersReducedMotion;
  let flakes = [];
  let animFrameId = null;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initFlakes() {
    const count = Math.min(Math.floor(window.innerWidth / 22), 64);
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.1 + Math.random() * 2.4,
      speedY: 0.35 + Math.random() * 0.75,
      drift: (Math.random() - 0.5) * 0.35,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.28 + Math.random() * 0.45,
    }));
  }

  function renderSnow() {
    if (!snowActive) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    for (const f of flakes) {
      f.phase += 0.012;
      f.y += f.speedY;
      f.x += f.drift + Math.sin(f.phase) * 0.32;

      if (f.y > h + 8) {
        f.y = -8;
        f.x = Math.random() * w;
      }
      if (f.x > w + 8) f.x = -8;
      if (f.x < -8) f.x = w + 8;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(252, 247, 236, ${f.alpha.toFixed(2)})`;
      ctx.fill();
    }

    animFrameId = window.requestAnimationFrame(renderSnow);
  }

  function syncSnowUI() {
    snowToggle.setAttribute("aria-pressed", String(snowActive));
    snowLabel.textContent = snowActive ? "Snowfall On" : "Snowfall Off";
    canvas.classList.toggle("is-paused", !snowActive);

    if (snowActive) {
      if (!animFrameId) renderSnow();
    } else if (animFrameId) {
      window.cancelAnimationFrame(animFrameId);
      animFrameId = null;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  resizeCanvas();
  initFlakes();
  syncSnowUI();

  window.addEventListener("resize", () => {
    resizeCanvas();
    initFlakes();
  });

  snowToggle.addEventListener("click", () => {
    snowActive = !snowActive;
    syncSnowUI();
  });

  /* ------------------------------------------------------------------------
     3. Warm Music Box ("Feliz Navidad" Motif via Web Audio API)
     ------------------------------------------------------------------------ */
  const musicToggle = document.getElementById("music-toggle");
  const musicLabel = document.getElementById("music-label");
  let audioCtx = null;
  let musicPlaying = false;
  let musicTimer = null;
  let stepIndex = 0;

  // Classic cheerful "Feliz Navidad" melody motif (Key of D major)
  // [frequency in Hz (0 = rest), duration in seconds]
  const NOTES = {
    REST: 0,
    A4: 440.0,
    B4: 493.88,
    Cs5: 554.37,
    D5: 587.33,
    E5: 659.25,
    Fs5: 739.99,
    G5: 783.99,
    A5: 880.0,
  };

  const MELODY = [
    // "Fe-liz Na-vi-dad"
    [NOTES.A4, 0.24],
    [NOTES.D5, 0.24],
    [NOTES.Cs5, 0.24],
    [NOTES.D5, 0.24],
    [NOTES.B4, 0.68],
    [NOTES.REST, 0.36],
    // "Fe-liz Na-vi-dad"
    [NOTES.B4, 0.24],
    [NOTES.E5, 0.24],
    [NOTES.D5, 0.24],
    [NOTES.Cs5, 0.24],
    [NOTES.A4, 0.68],
    [NOTES.REST, 0.36],
    // "Fe-liz Na-vi-dad"
    [NOTES.A4, 0.24],
    [NOTES.D5, 0.24],
    [NOTES.Cs5, 0.24],
    [NOTES.D5, 0.24],
    [NOTES.B4, 0.6],
    [NOTES.REST, 0.18],
    // "Prós-pe-ro A-ño y Fe-li-ci-dad"
    [NOTES.B4, 0.22],
    [NOTES.B4, 0.22],
    [NOTES.E5, 0.24],
    [NOTES.E5, 0.24],
    [NOTES.D5, 0.24],
    [NOTES.Cs5, 0.24],
    [NOTES.B4, 0.24],
    [NOTES.Cs5, 0.24],
    [NOTES.D5, 0.9],
    [NOTES.REST, 0.65],
  ];

  function playChimeNote(freq, duration) {
    if (!audioCtx || freq <= 0) return;
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const overtone = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const overtoneGain = audioCtx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(duration + 0.45, 0.65));

    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.025, now + 0.02);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + Math.max(duration + 0.55, 0.75));
    overtone.stop(now + 0.4);
  }

  function scheduleNextNote() {
    if (!musicPlaying) return;
    const [freq, dur] = MELODY[stepIndex];
    playChimeNote(freq, dur);
    stepIndex = (stepIndex + 1) % MELODY.length;
    musicTimer = window.setTimeout(scheduleNextNote, dur * 1000);
  }

  musicToggle.addEventListener("click", async () => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    musicPlaying = !musicPlaying;
    musicToggle.setAttribute("aria-pressed", String(musicPlaying));
    musicLabel.textContent = musicPlaying ? "Pause Chimes" : "Play Chimes";

    if (musicPlaying) {
      stepIndex = 0;
      scheduleNextNote();
    } else if (musicTimer) {
      window.clearTimeout(musicTimer);
      musicTimer = null;
    }
  });

  /* ------------------------------------------------------------------------
     4. Accessible Lightbox Viewer
     ------------------------------------------------------------------------ */
  const PHOTOS = [
    {
      src: "/images/hero-nochebuena.jpg",
      title: "Farolitos in the Courtyard",
      desc: "Glowing paper lanterns, evergreen garlands, and red poinsettias lining a twilight stone courtyard. Original license-free artwork.",
    },
    {
      src: "/images/holiday-ornaments.jpg",
      title: "Heirloom Glass & Spice",
      desc: "Blown-glass crimson and gold ornaments with pine sprigs, dried citrus, cinnamon sticks, and beeswax candles. Original license-free artwork.",
    },
    {
      src: "/images/festive-table.jpg",
      title: "Chocolate & Buñuelos",
      desc: "Steaming spiced Mexican hot chocolate paired with crisp sugar-dusted buñuelos on a candlelit Nochebuena table. Original license-free artwork.",
    },
    {
      src: "/images/winter-village.jpg",
      title: "Twilight Cobblestones",
      desc: "A snow-dusted cobblestone street at dusk with golden arched windows and evergreen holiday wreaths. Original license-free artwork.",
    },
  ];

  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxDesc = document.getElementById("lightbox-desc");
  const btnPrev = document.getElementById("lightbox-prev");
  const btnNext = document.getElementById("lightbox-next");
  const btnClose = document.getElementById("lightbox-close");

  let activePhotoIdx = 0;
  let lastTriggerEl = null;

  function renderLightbox(index) {
    activePhotoIdx = (index + PHOTOS.length) % PHOTOS.length;
    const item = PHOTOS[activePhotoIdx];
    lightboxImg.src = item.src;
    lightboxImg.alt = item.desc;
    lightboxTitle.textContent = item.title;
    lightboxDesc.textContent = item.desc;
  }

  function openLightbox(index, triggerEl) {
    lastTriggerEl = triggerEl || document.activeElement;
    renderLightbox(index);
    lightbox.hidden = false;
    window.requestAnimationFrame(() => {
      lightbox.classList.add("is-open");
      btnClose.focus();
    });
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    document.body.style.overflow = "";
    window.setTimeout(() => {
      lightbox.hidden = true;
      if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
        lastTriggerEl.focus();
      }
    }, 200);
  }

  document.querySelectorAll("[data-lightbox-index]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const idx = Number(trigger.getAttribute("data-lightbox-index"));
      openLightbox(idx, trigger);
    });
  });

  btnPrev.addEventListener("click", () => renderLightbox(activePhotoIdx - 1));
  btnNext.addEventListener("click", () => renderLightbox(activePhotoIdx + 1));
  btnClose.addEventListener("click", closeLightbox);

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  document.addEventListener("keydown", (event) => {
    if (lightbox.hidden) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") renderLightbox(activePhotoIdx - 1);
    if (event.key === "ArrowRight") renderLightbox(activePhotoIdx + 1);
  });

  /* ------------------------------------------------------------------------
     5. Interactive Holiday Stationery Composer
     ------------------------------------------------------------------------ */
  const PRESETS = {
    bilingual: {
      heading: "¡Feliz Navidad!",
      toPrefix: "For",
      toDefault: "Dear Friend",
      fromDefault: "With warmth & joy",
      message:
        "¡Feliz Navidad y Próspero Año Nuevo! Wishing you peace, bright lanterns, and joyful moments with everyone you love.",
    },
    es: {
      heading: "¡Feliz Navidad!",
      toPrefix: "Para",
      toDefault: "Querida Familia",
      fromDefault: "Con todo mi cariño",
      message:
        "Que esta Nochebuena llene tu hogar de luz, alegría y paz. ¡Feliz Navidad y un Próspero Año Nuevo lleno de salud y felicidad!",
    },
    en: {
      heading: "Feliz Navidad",
      toPrefix: "For",
      toDefault: "Dear Friend",
      fromDefault: "Warmest wishes",
      message:
        "May the season bring glowing candlelight, cozy gatherings, and a bright new year ahead. Wishing you every happiness this Christmas.",
    },
  };

  let currentLang = "bilingual";
  let userEditedMessage = false;

  const inputTo = document.getElementById("input-to");
  const inputFrom = document.getElementById("input-from");
  const inputMessage = document.getElementById("input-message");
  const previewTo = document.getElementById("preview-to");
  const previewHeading = document.getElementById("preview-heading");
  const previewMessage = document.getElementById("preview-message");
  const previewFrom = document.getElementById("preview-from");
  const copyBtn = document.getElementById("copy-wish-btn");
  const printBtn = document.getElementById("print-wish-btn");
  const copyFeedback = document.getElementById("copy-feedback");
  const langTabs = document.querySelectorAll(".lang-tab");

  function updateCardPreview() {
    const preset = PRESETS[currentLang];
    const toVal = inputTo.value.trim() || preset.toDefault;
    const fromVal = inputFrom.value.trim() || preset.fromDefault;
    const msgVal = inputMessage.value.trim() || preset.message;

    previewHeading.textContent = preset.heading;
    previewTo.textContent = `${preset.toPrefix} ${toVal}`;
    previewMessage.textContent = msgVal;
    previewFrom.textContent = `— ${fromVal}`;
  }

  langTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const nextLang = tab.getAttribute("data-lang");
      if (!PRESETS[nextLang]) return;

      const prevPreset = PRESETS[currentLang];
      currentLang = nextLang;
      const nextPreset = PRESETS[currentLang];

      langTabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));

      if (inputTo.value.trim() === prevPreset.toDefault) {
        inputTo.value = nextPreset.toDefault;
      }
      if (inputFrom.value.trim() === prevPreset.fromDefault) {
        inputFrom.value = nextPreset.fromDefault;
      }
      if (!userEditedMessage || inputMessage.value.trim() === prevPreset.message) {
        inputMessage.value = nextPreset.message;
        userEditedMessage = false;
      }

      updateCardPreview();
    });
  });

  inputTo.addEventListener("input", updateCardPreview);
  inputFrom.addEventListener("input", updateCardPreview);
  inputMessage.addEventListener("input", () => {
    userEditedMessage = true;
    updateCardPreview();
  });

  let feedbackTimer = null;
  copyBtn.addEventListener("click", async () => {
    const formatted = `${previewTo.textContent},\n\n${previewHeading.textContent}\n${previewMessage.textContent}\n\n${previewFrom.textContent}`;
    try {
      await navigator.clipboard.writeText(formatted);
      copyFeedback.textContent = "Copied to clipboard!";
    } catch {
      copyFeedback.textContent = "Ready to share!";
    }
    copyFeedback.classList.add("is-visible");
    window.clearTimeout(feedbackTimer);
    feedbackTimer = window.setTimeout(() => {
      copyFeedback.classList.remove("is-visible");
    }, 2600);
  });

  printBtn.addEventListener("click", () => window.print());

  updateCardPreview();
})();
