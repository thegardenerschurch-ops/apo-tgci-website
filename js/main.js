/* ==========================================================================
   APO MINISTRIES & TGCI — Editorial Interactive & Botanical Motion Engine
   ========================================================================== */

(function () {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     1. Preloader
     ------------------------------------------------------------------------ */
  function initPreloader() {
    const preloader = document.querySelector('.preloader');
    if (!preloader) return;

    const alreadySeen = sessionStorage.getItem('apo_preloader_seen');
    if (alreadySeen || prefersReduced) {
      preloader.classList.add('is-hidden');
      return;
    }

    const wordEl = preloader.querySelector('.preloader__wordmark');
    if (wordEl) {
      const text = wordEl.dataset.text || wordEl.textContent.trim();
      wordEl.textContent = '';
      [...text].forEach((ch, idx) => {
        const span = document.createElement('span');
        span.className = 'preloader__char';
        span.innerHTML = ch === ' ' ? '&nbsp;' : ch;
        span.style.animationDelay = `${idx * 0.035}s`;
        wordEl.appendChild(span);
      });
    }

    const dismiss = () => {
      sessionStorage.setItem('apo_preloader_seen', '1');
      preloader.classList.add('is-hidden');
    };

    window.setTimeout(dismiss, 1150);
  }

  /* ------------------------------------------------------------------------
     2. Animated Character-Slide Header & Footer Wordmarks
     ------------------------------------------------------------------------ */
  function initWordmarkHover() {
    document.querySelectorAll('[data-animated-wordmark]').forEach((el) => {
      const raw = el.textContent.trim();
      el.setAttribute('aria-label', raw);
      el.textContent = '';
      [...raw].forEach((char, i) => {
        const wrap = document.createElement('span');
        wrap.setAttribute('aria-hidden', 'true');
        if (char === ' ') {
          wrap.className = 'header-logo__letter header-logo__letter--space';
          wrap.innerHTML = '&nbsp;';
        } else {
          wrap.className = 'header-logo__letter';
          const curr = document.createElement('span');
          curr.className = 'header-logo__current';
          curr.textContent = char;
          curr.style.transitionDelay = `${i * 0.022}s`;

          const next = document.createElement('span');
          next.className = 'header-logo__next';
          next.textContent = char;
          next.style.transitionDelay = `${i * 0.022}s`;

          wrap.appendChild(curr);
          wrap.appendChild(next);
        }
        el.appendChild(wrap);
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    const toggleBtn = document.querySelector('[data-mobile-toggle]');
    const drawer = document.querySelector('[data-mobile-drawer]');
    if (!toggleBtn || !drawer) return;

    const setOpen = (open) => {
      drawer.classList.toggle('is-open', open);
      toggleBtn.textContent = open ? 'Close' : 'Menu';
      toggleBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    };

    toggleBtn.addEventListener('click', () => {
      setOpen(!drawer.classList.contains('is-open'));
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });
  }

  /* ------------------------------------------------------------------------
     4. Cursor-Origin Radial Ink Fill on Circle Buttons
     ------------------------------------------------------------------------ */
  function initCircleButtons() {
    document.querySelectorAll('.circle-button').forEach((btn) => {
      const updatePos = (e) => {
        const rect = btn.getBoundingClientRect();
        btn.style.setProperty('--x', `${e.clientX - rect.left}px`);
        btn.style.setProperty('--y', `${e.clientY - rect.top}px`);
      };
      btn.addEventListener('mouseenter', updatePos);
      btn.addEventListener('mousemove', updatePos);
    });
  }

  /* ------------------------------------------------------------------------
     5. Reveal-Under Footer Height Sync
     ------------------------------------------------------------------------ */
  function initRevealFooter() {
    const footer = document.querySelector('.footer');
    const placeholder = document.querySelector('.footer-placeholder');
    if (!footer || !placeholder) return;

    const sync = () => {
      if (window.innerWidth <= 768) {
        placeholder.style.height = '0px';
      } else {
        placeholder.style.height = `${footer.offsetHeight}px`;
      }
    };

    sync();
    window.addEventListener('resize', sync);
    if ('ResizeObserver' in window) {
      new ResizeObserver(sync).observe(footer);
    }
  }

  /* ------------------------------------------------------------------------
     6. Scroll-Triggered Blur-to-Sharp Reveals
     ------------------------------------------------------------------------ */
  function initScrollReveals() {
    const targets = document.querySelectorAll('.fade-up, .reveal-blur');
    if (!targets.length) return;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      { threshold: 0.22, rootMargin: '0px 0px -8% 0px' }
    );

    targets.forEach((el) => io.observe(el));
  }

  /* ------------------------------------------------------------------------
     7. Hero Gentle Scroll Zoom + Floating Specks Canvas
     ------------------------------------------------------------------------ */
  function initHeroEffects() {
    const hero = document.querySelector('.hero');
    const flower = document.querySelector('.hero__flower');
    const canvas = document.querySelector('.hero__canvas');

    if (hero && flower && !prefersReduced) {
      const onScroll = () => {
        const rect = hero.getBoundingClientRect();
        const scrollable = Math.max(1, hero.offsetHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, -rect.top / scrollable));
        flower.style.transform = `scale(${1 + progress * 0.14})`;
        flower.style.opacity = `${Math.max(0.45, 0.92 - progress * 0.32)}`;
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    if (canvas && !prefersReduced) {
      const ctx = canvas.getContext('2d');
      let w = 0;
      let h = 0;
      const specks = Array.from({ length: 34 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.4,
        vx: (Math.random() - 0.5) * 0.00014,
        vy: -0.00008 - Math.random() * 0.00018,
        a: 0.14 + Math.random() * 0.24,
      }));

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      window.addEventListener('resize', resize);

      const tick = () => {
        ctx.clearRect(0, 0, w, h);
        specks.forEach((s) => {
          s.x = (s.x + s.vx + 1) % 1;
          s.y = (s.y + s.vy + 1) % 1;
          ctx.beginPath();
          ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(147, 110, 108, ${s.a})`;
          ctx.fill();
        });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  /* ------------------------------------------------------------------------
     8. Stippled Botanical Dandelion & Floating Seeds Canvas
        (Synced to scroll across .dandelion-story)
     ------------------------------------------------------------------------ */
  function initDandelionCanvas() {
    const story = document.querySelector('.dandelion-story');
    const canvas = document.querySelector('#dandelionCanvas');
    if (!story || !canvas) return;

    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;

    // Seeded deterministic PRNG so stippling never flickers
    function mulberry32(a) {
      return function () {
        let t = (a += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    const rand = mulberry32(202607);

    // Pre-generate 62 dandelion florets around the sphere
    const florets = Array.from({ length: 62 }, (_, i) => {
      const goldenAngle = i * 2.3999632;
      const layer = Math.sqrt((i + 0.5) / 62);
      const angle = (i / 62) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const radiusFactor = 0.72 + layer * 0.32;
      // Upper-right seeds detach earliest as scroll progresses
      const detachThreshold =
        angle > -Math.PI * 0.65 && angle < Math.PI * 0.25
          ? 0.28 + rand() * 0.45
          : 0.62 + rand() * 0.35;
      const dots = Array.from({ length: 18 }, () => ({
        spread: (rand() - 0.5) * 0.52,
        dist: 0.45 + rand() * 0.6,
        size: 0.55 + rand() * 1.05,
      }));
      return {
        angle,
        goldenAngle,
        radiusFactor,
        detachThreshold,
        driftX: 0.5 + rand() * 1.1,
        driftY: -0.45 - rand() * 0.85,
        rotSpeed: (rand() - 0.5) * 1.8,
        dots,
      };
    });

    // Floating introductory parachute seeds visible during editorial-intro
    const driftingSeeds = Array.from({ length: 7 }, (_, i) => ({
      baseX: [0.22, 0.48, 0.74, 0.31, 0.64, 0.18, 0.82][i],
      baseY: [0.34, 0.19, 0.37, 0.66, 0.58, 0.78, 0.68][i],
      scale: 0.75 + rand() * 0.45,
      tilt: (rand() - 0.5) * 0.55,
      phase: rand() * Math.PI * 2,
    }));

    function drawParachuteSeed(cx, cy, angle, length, alpha) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;

      // Dark teardrop achene (seed base)
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.2, 7.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#142022';
      ctx.fill();

      // Delicate curved stem
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(2.5, -length * 0.5, 0, -length);
      ctx.strokeStyle = 'rgba(20, 32, 34, 0.68)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      // Stippled feathery pappus crown
      const crownY = -length;
      for (let j = -7; j <= 7; j++) {
        const a = (j / 7) * 0.78;
        const rayLen = 22 + (1 - Math.abs(j) / 9) * 10;
        const ex = Math.sin(a) * rayLen;
        const ey = crownY - Math.cos(a) * rayLen;
        ctx.beginPath();
        ctx.moveTo(0, crownY);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = 'rgba(20, 32, 34, 0.24)';
        ctx.lineWidth = 0.55;
        ctx.stroke();

        // Pointillist tips
        ctx.fillStyle = 'rgba(20, 32, 34, 0.48)';
        ctx.fillRect(ex - 0.7, ey - 0.7, 1.4, 1.4);
        ctx.fillRect(ex * 0.75 - 0.5, crownY - Math.cos(a) * rayLen * 0.75, 1, 1);
      }

      ctx.restore();
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let time = 0;

    function render() {
      ctx.clearRect(0, 0, w, h);

      if (window.innerWidth <= 768) {
        return;
      }

      const rect = story.getBoundingClientRect();
      const totalScroll = Math.max(1, story.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / totalScroll));

      // Phase A (0 -> 0.24): floating individual seeds across the Editorial Intro
      const introAlpha = progress < 0.22 ? Math.max(0, 1 - progress / 0.22) : 0;
      if (introAlpha > 0.01) {
        driftingSeeds.forEach((s, idx) => {
          const sx = s.baseX * w + Math.sin(time * 0.008 + s.phase) * 18;
          const sy =
            s.baseY * h +
            Math.cos(time * 0.007 + s.phase) * 14 -
            progress * (140 + idx * 35);
          const tilt = s.tilt + Math.sin(time * 0.01 + s.phase) * 0.08;
          drawParachuteSeed(sx, sy, tilt, 62 * s.scale, introAlpha * 0.78);
        });
      }

      // Phase B (0.14 -> 0.96): full stippled dandelion clock anchored on the left
      let clockAlpha =
        progress > 0.12 ? Math.min(1, (progress - 0.12) / 0.12) : 0;
      if (progress > 0.92) {
        clockAlpha *= Math.max(0, 1 - (progress - 0.92) / 0.08);
      }

      if (clockAlpha > 0.01) {
        const cx = w * 0.225;
        const cy = h * 0.56;
        const headR = Math.min(w, h) * 0.185;
        const cardsProgress = Math.max(0, (progress - 0.2) / 0.8);

        ctx.save();
        ctx.globalAlpha = clockAlpha;

        // Stem curving gracefully down off the bottom edge
        ctx.beginPath();
        ctx.moveTo(cx, cy + 8);
        ctx.quadraticCurveTo(cx + 12, cy + (h - cy) * 0.55, cx + 26, h + 12);
        ctx.strokeStyle = '#142022';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Central dark core
        const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, headR * 0.26);
        coreGrad.addColorStop(0, 'rgba(20, 32, 34, 0.92)');
        coreGrad.addColorStop(0.55, 'rgba(20, 32, 34, 0.45)');
        coreGrad.addColorStop(1, 'rgba(20, 32, 34, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, headR * 0.26, 0, Math.PI * 2);
        ctx.fill();

        // Florets (either attached to clock or drifting away with scroll)
        florets.forEach((f) => {
          const detached = Math.max(0, (cardsProgress - f.detachThreshold) * 2.4);
          if (detached > 0.02) {
            // Detached parachute seed floating upward-right
            const sx =
              cx +
              Math.cos(f.angle) * headR * 0.8 +
              detached * w * 0.24 * f.driftX +
              Math.sin(time * 0.014 + f.goldenAngle) * 14;
            const sy =
              cy +
              Math.sin(f.angle) * headR * 0.8 +
              detached * h * 0.36 * f.driftY;
            const seedAlpha = Math.max(0, clockAlpha * (1 - detached * 0.82));
            if (seedAlpha > 0.02) {
              drawParachuteSeed(
                sx,
                sy,
                f.angle + Math.PI / 2 + detached * f.rotSpeed,
                54,
                seedAlpha
              );
            }
          } else {
            // Attached ray + stippled pappus cloud
            const len = headR * f.radiusFactor;
            const ex = cx + Math.cos(f.angle) * len;
            const ey = cy + Math.sin(f.angle) * len;

            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(f.angle) * 10, cy + Math.sin(f.angle) * 10);
            ctx.lineTo(ex, ey);
            ctx.strokeStyle = 'rgba(20, 32, 34, 0.26)';
            ctx.lineWidth = 0.65;
            ctx.stroke();

            // Stippled pappus cloud at outer tip
            f.dots.forEach((d) => {
              const a = f.angle + d.spread * 0.35;
              const r = len * (0.72 + d.dist * 0.36);
              const px = cx + Math.cos(a) * r;
              const py = cy + Math.sin(a) * r;
              ctx.fillStyle = 'rgba(20, 32, 34, 0.38)';
              ctx.fillRect(px, py, d.size, d.size);
            });
          }
        });

        ctx.restore();
      }

      if (!prefersReduced) {
        time += 1;
        requestAnimationFrame(render);
      }
    }

    requestAnimationFrame(render);
  }

  /* ------------------------------------------------------------------------
     9. Sticky Scroll-Scrubbed Cards (.cards)
     ------------------------------------------------------------------------ */
  function initStickyCards() {
    const section = document.querySelector('.cards');
    if (!section) return;

    const cards = Array.from(section.querySelectorAll('.cards-card'));
    const bgLayers = Array.from(section.querySelectorAll('.cards__bg-layer'));
    const dots = Array.from(section.querySelectorAll('.cards-progress__dot'));
    const countEl = section.querySelector('.cards-progress__count');
    const total = cards.length;
    if (!total) return;

    let activeIndex = -1;

    function setCard(idx) {
      if (idx === activeIndex) return;
      activeIndex = idx;

      cards.forEach((card, i) => {
        card.classList.toggle('is-active', i === idx);
      });
      bgLayers.forEach((layer, i) => {
        layer.classList.toggle('is-revealed', i <= idx);
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === idx);
      });
      if (countEl) {
        countEl.textContent = `${idx + 1}/${total}`;
      }
    }

    const onScroll = () => {
      if (window.innerWidth <= 768) return;
      const rect = section.getBoundingClientRect();
      const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      const progress = Math.min(0.999, Math.max(0, -rect.top / scrollable));
      const idx = Math.min(total - 1, Math.floor(progress * total));
      setCard(idx);
    };

    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const scrollable = section.offsetHeight - window.innerHeight;
        const targetTop = section.offsetTop + (i / total) * scrollable + 20;
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
      });
    });

    setCard(0);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ------------------------------------------------------------------------
     10. Interactive 6-Letter Vision Stage (.want)
     ------------------------------------------------------------------------ */
  function initVisionStage() {
    const stage = document.querySelector('[data-vision-stage]');
    if (!stage) return;

    const letterEl = stage.querySelector('[data-vision-letter]');
    const kickerEl = stage.querySelector('[data-vision-kicker]');
    const titleEl = stage.querySelector('[data-vision-title]');
    const leadEl = stage.querySelector('[data-vision-lead]');
    const copyEl = stage.querySelector('[data-vision-copy]');
    const panelEl = stage.querySelector('.want__panel');
    const buttons = Array.from(stage.querySelectorAll('[data-vision-item]'));

    if (!buttons.length) return;

    let timer = null;

    function activate(btn) {
      buttons.forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });

      letterEl.classList.add('is-switching');
      panelEl.classList.add('is-switching');

      clearTimeout(timer);
      timer = setTimeout(() => {
        letterEl.textContent = btn.dataset.letter;
        kickerEl.textContent = btn.dataset.kicker;
        titleEl.textContent = btn.dataset.title;
        leadEl.textContent = btn.dataset.lead;
        const paragraphs = (btn.dataset.copy || '').split('|');
        copyEl.innerHTML = paragraphs
          .map((p) => `<p>${p.trim()}</p>`)
          .join('');

        letterEl.classList.remove('is-switching');
        panelEl.classList.remove('is-switching');
      }, 240);
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => activate(btn));
    });
  }

  /* ------------------------------------------------------------------------
     11. Expect / Services Accordion
     ------------------------------------------------------------------------ */
  function initAccordions() {
    document.querySelectorAll('[data-accordion]').forEach((group) => {
      const items = Array.from(group.querySelectorAll('.expect-accordion__item'));
      items.forEach((item) => {
        const trigger = item.querySelector('.expect-accordion__trigger');
        if (!trigger) return;
        trigger.addEventListener('click', () => {
          const isOpen = item.classList.contains('is-open');
          items.forEach((other) => {
            other.classList.remove('is-open');
            const otherBtn = other.querySelector('.expect-accordion__trigger');
            if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          });
          if (!isOpen) {
            item.classList.add('is-open');
            trigger.setAttribute('aria-expanded', 'true');
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     12. Archive Year Tabs (Music & Messages Page)
     ------------------------------------------------------------------------ */
  function initArchiveTabs() {
    document.querySelectorAll('[data-tabs]').forEach((root) => {
      const tabs = Array.from(root.querySelectorAll('[data-tab-target]'));
      const panels = Array.from(root.querySelectorAll('[data-tab-panel]'));
      tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          const target = tab.dataset.tabTarget;
          tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
          panels.forEach((p) => {
            p.hidden = p.dataset.tabPanel !== target;
          });
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     13. Interactive Forms (Newsletter & Contact)
     ------------------------------------------------------------------------ */
  function initForms() {
    document.querySelectorAll('[data-editorial-form]').forEach((form) => {
      const feedback = form.querySelector('.form-feedback');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = form.dataset.editorialForm;
        if (feedback) {
          feedback.textContent =
            type === 'newsletter'
              ? 'Thank you for subscribing. You will receive updates from APO Ministries.'
              : 'Thank you for reaching out. Your message has been received — our ministry team will respond shortly.';
        }
        form.reset();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initPreloader();
    initWordmarkHover();
    initMobileMenu();
    initCircleButtons();
    initRevealFooter();
    initScrollReveals();
    initHeroEffects();
    initDandelionCanvas();
    initStickyCards();
    initVisionStage();
    initAccordions();
    initArchiveTabs();
    initForms();
  });
})();
