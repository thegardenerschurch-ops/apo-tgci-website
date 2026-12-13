/* ==========================================================================
   APO MINISTRIES & TGCI — Complete GSAP, Lenis & Botanical Motion Engine
   Faithfully implements every choreography sequence of eugeniagrab.com/en
   ========================================================================== */

(function () {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasScrollTrigger = hasGSAP && typeof window.ScrollTrigger !== 'undefined';

  if (hasScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  let lenis = null;
  let heroEntranceCallback = null;

  /* ------------------------------------------------------------------------
     Utility: Split text into per-character masks (preserves word wrapping)
     ------------------------------------------------------------------------ */
  function splitIntoCharMasks(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.trim().length > 0) {
        textNodes.push(node);
      }
    }

    const chars = [];
    textNodes.forEach((tn) => {
      const frag = document.createDocumentFragment();
      const parts = tn.nodeValue.split(/(\s+)/);
      parts.forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(' '));
        } else {
          const wordSpan = document.createElement('span');
          wordSpan.className = 'word-wrap';
          [...part].forEach((ch) => {
            const mask = document.createElement('span');
            mask.className = 'char-mask';
            const inner = document.createElement('span');
            inner.className = 'char-mask__inner';
            inner.textContent = ch;
            mask.appendChild(inner);
            wordSpan.appendChild(mask);
            chars.push(inner);
          });
          frag.appendChild(wordSpan);
        }
      });
      tn.parentNode.replaceChild(frag, tn);
    });
    return chars;
  }

  /* ------------------------------------------------------------------------
     1. Smooth Scroll (Lenis + GSAP ScrollTrigger Ticker Sync)
     ------------------------------------------------------------------------ */
  function initSmoothScroll() {
    if (prefersReduced || typeof window.Lenis === 'undefined') return;

    lenis = new window.Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    });

    window.__lenis = lenis;

    if (hasScrollTrigger) {
      lenis.on('scroll', window.ScrollTrigger.update);
      window.gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => {
        lenis.raf(t);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    }

    // Smooth internal anchor scrolling
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const id = anchor.getAttribute('href');
        if (!id || id === '#') return;
        const target = document.querySelector(id);
        if (target && lenis) {
          e.preventDefault();
          lenis.scrollTo(target, { offset: -64 });
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     2. 5-Row Letter-Grid Preloader + Brand Convergence + Radial Ink Reveal
     ------------------------------------------------------------------------ */
  function initPreloader() {
    const loader = document.querySelector('.page-loader');
    if (!loader) {
      if (heroEntranceCallback) heroEntranceCallback();
      return;
    }

    if (prefersReduced || !hasGSAP) {
      loader.classList.add('is-done');
      if (heroEntranceCallback) heroEntranceCallback();
      return;
    }

    const gsap = window.gsap;
    const randomGlyphs = Array.from(loader.querySelectorAll('[data-loader-random]'));
    const brandGlyphs = Array.from(loader.querySelectorAll('[data-loader-brand]'));
    const gapMid = loader.querySelector('.page-loader__gap--mid');
    const gapTrail = loader.querySelector('.page-loader__gap--trail');

    if (lenis) lenis.stop();
    document.body.style.overflow = 'hidden';

    gsap.set([...randomGlyphs, ...brandGlyphs], { autoAlpha: 0, xPercent: -120 });

    const inkState = { radius: -14 };
    const applyInkMask = (r) => {
      if (r <= -13.5) {
        loader.style.webkitMaskImage = 'none';
        loader.style.maskImage = 'none';
        return;
      }
      const inner = Math.max(0, r);
      const outer = Math.max(0.1, r + 14);
      const grad = `radial-gradient(circle at 50% 50%, transparent ${inner.toFixed(2)}%, #000 ${outer.toFixed(2)}%)`;
      loader.style.webkitMaskImage = grad;
      loader.style.maskImage = grad;
    };
    applyInkMask(-14);

    let heroTriggered = false;
    const finishLoader = () => {
      if (!heroTriggered) {
        heroTriggered = true;
        if (heroEntranceCallback) heroEntranceCallback();
      }
      loader.classList.add('is-done');
      document.body.style.overflow = '';
      if (lenis) lenis.start();
      if (hasScrollTrigger) window.ScrollTrigger.refresh();
    };

    const tl = gsap.timeline({ onComplete: finishLoader });

    // 1. Random grid glyphs slide in horizontally from left mask
    tl.to(randomGlyphs, {
      xPercent: 0,
      autoAlpha: 1,
      duration: 0.78,
      ease: 'power2.out',
      stagger: { amount: 0.45, from: 'random' },
    }, 0.06);

    // 2. Center brand glyphs (APO MINISTRIES) slide in crisply
    tl.to(brandGlyphs, {
      xPercent: 0,
      autoAlpha: 1,
      duration: 0.8,
      ease: 'power2.out',
      stagger: 0.032,
    }, 0.22);

    // 3. Random letters dim softly to pale parchment grey
    tl.to(randomGlyphs, {
      color: '#ded6ce',
      duration: 0.55,
      ease: 'sine.inOut',
      stagger: { amount: 0.42, from: 'random' },
    }, '+=0.18');

    // 4. Random glyphs exit right while mid & trail gaps collapse so APO MINISTRIES converges
    tl.addLabel('converge', '+=0.12');
    tl.to(randomGlyphs, {
      xPercent: 120,
      autoAlpha: 0,
      duration: 0.8,
      ease: 'power2.inOut',
      stagger: { amount: 0.24, from: 'random' },
    }, 'converge');

    if (gapMid) {
      tl.to(gapMid, { width: '0.42em', duration: 0.85, ease: 'power2.inOut' }, 'converge');
    }
    if (gapTrail) {
      tl.to(gapTrail, { width: '0px', duration: 0.85, ease: 'power2.inOut' }, 'converge');
    }

    // 5. Hold converged APO MINISTRIES briefly, then exit right
    tl.to(brandGlyphs, {
      xPercent: 120,
      autoAlpha: 0,
      duration: 0.68,
      ease: 'power2.inOut',
      stagger: 0.02,
    }, '+=0.34');

    // 6. Smooth 60fps Radial Ink Reveal parting directly into the blooming Hero
    tl.add(() => {
      loader.classList.add('is-non-blocking');
      document.body.style.overflow = '';
      if (lenis) lenis.start();
    });

    tl.to(inkState, {
      radius: 135,
      duration: 1.5,
      ease: 'sine.inOut',
      onUpdate: function () {
        applyInkMask(inkState.radius);
        if (!heroTriggered && this.progress() >= 0.16) {
          heroTriggered = true;
          if (heroEntranceCallback) heroEntranceCallback();
        }
      },
    }, '-=0.14');
  }

  /* ------------------------------------------------------------------------
     3. Header & Footer Wordmark Dual-Span Slide + Kinetic Animated Links
     ------------------------------------------------------------------------ */
  function initWordmarksAndLinks() {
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
          curr.style.transitionDelay = `${i * 0.02}s`;

          const next = document.createElement('span');
          next.className = 'header-logo__next';
          next.textContent = char;
          next.style.transitionDelay = `${i * 0.02}s`;

          wrap.appendChild(curr);
          wrap.appendChild(next);
        }
        el.appendChild(wrap);
      });
    });

    // Kinetic per-character hover roll on top nav & footer nav links
    if (prefersReduced || !hasGSAP) return;
    const gsap = window.gsap;

    document.querySelectorAll('.header-nav__link, .footer__nav .animated-link').forEach((link) => {
      const text = link.textContent.trim();
      if (!text || link.children.length > 0) return;

      link.setAttribute('aria-label', text);
      const roller = document.createElement('span');
      roller.className = 'animated-link__roller';
      roller.setAttribute('aria-hidden', 'true');

      const lineCurr = document.createElement('span');
      lineCurr.className = 'animated-link__line animated-link__line--current';

      const lineNext = document.createElement('span');
      lineNext.className = 'animated-link__line animated-link__line--next';

      [...text].forEach((ch) => {
        const s1 = document.createElement('span');
        s1.className = 'animated-link__char';
        s1.innerHTML = ch === ' ' ? '&nbsp;' : ch;
        lineCurr.appendChild(s1);

        const s2 = document.createElement('span');
        s2.className = 'animated-link__char';
        s2.innerHTML = ch === ' ' ? '&nbsp;' : ch;
        lineNext.appendChild(s2);
      });

      roller.appendChild(lineCurr);
      roller.appendChild(lineNext);
      link.textContent = '';
      link.appendChild(roller);

      const currChars = Array.from(lineCurr.children);
      const nextChars = Array.from(lineNext.children);

      gsap.set(nextChars, {
        y: '0.6em',
        scaleY: 0.35,
        autoAlpha: 0,
        filter: 'blur(2px)',
        transformOrigin: '50% 100%',
      });

      const hoverTl = gsap.timeline({ paused: true });
      hoverTl.to(currChars, {
        x: '0.18em',
        y: '-0.55em',
        scaleY: 0.35,
        autoAlpha: 0,
        filter: 'blur(2px)',
        transformOrigin: '50% 0%',
        duration: 0.45,
        ease: 'sine.inOut',
        stagger: { amount: 0.16, from: 'end' },
      }, 0);

      hoverTl.to(nextChars, {
        y: '0em',
        scaleY: 1,
        autoAlpha: 1,
        filter: 'blur(0px)',
        duration: 0.48,
        ease: 'sine.inOut',
        stagger: { amount: 0.16, from: 'end' },
      }, 0.06);

      link.addEventListener('mouseenter', () => hoverTl.play());
      link.addEventListener('mouseleave', () => hoverTl.reverse());
    });
  }

  /* ------------------------------------------------------------------------
     4. Mobile Navigation Drawer (GSAP staggered open choreography)
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    const toggleBtn = document.querySelector('[data-mobile-toggle]');
    const drawer = document.querySelector('[data-mobile-drawer]');
    if (!toggleBtn || !drawer) return;

    const links = Array.from(drawer.querySelectorAll('.mobile-drawer__link'));
    const footItems = Array.from(drawer.querySelectorAll('.mobile-drawer__foot > *'));

    // Add animated bottom hairlines if missing
    links.forEach((link) => {
      if (!link.querySelector('.mobile-drawer__line')) {
        const line = document.createElement('span');
        line.className = 'mobile-drawer__line';
        link.appendChild(line);
      }
    });

    const lines = Array.from(drawer.querySelectorAll('.mobile-drawer__line'));

    const setOpen = (open) => {
      drawer.classList.toggle('is-open', open);
      toggleBtn.textContent = open ? 'Close' : 'Menu';
      toggleBtn.setAttribute('aria-expanded', String(open));
      if (lenis) open ? lenis.stop() : lenis.start();
      document.body.style.overflow = open ? 'hidden' : '';

      if (hasGSAP && !prefersReduced) {
        const gsap = window.gsap;
        if (open) {
          gsap.to(drawer, { autoAlpha: 1, duration: 0.55, ease: 'power2.out' });
          gsap.fromTo(
            links,
            { x: -28, autoAlpha: 0 },
            { x: 0, autoAlpha: 1, duration: 0.75, stagger: 0.09, ease: 'power3.out', delay: 0.1 }
          );
          gsap.fromTo(
            lines,
            { scaleX: 0 },
            { scaleX: 1, duration: 0.9, stagger: 0.09, ease: 'power3.out', delay: 0.15 }
          );
          gsap.fromTo(
            footItems,
            { y: 14, autoAlpha: 0, filter: 'blur(4px)' },
            { y: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.8, stagger: 0.08, ease: 'power3.out', delay: 0.3 }
          );
        } else {
          gsap.to(drawer, { autoAlpha: 0, duration: 0.4, ease: 'power2.in' });
        }
      } else {
        drawer.style.opacity = open ? '1' : '0';
      }
    };

    toggleBtn.addEventListener('click', () => setOpen(!drawer.classList.contains('is-open')));
    links.forEach((l) => l.addEventListener('click', () => setOpen(false)));
  }

  /* ------------------------------------------------------------------------
     5. Magnetic Circle CTA Buttons (Pointer pull + Radial ink origin)
     ------------------------------------------------------------------------ */
  function initMagneticCircleButtons() {
    document.querySelectorAll('.circle-button').forEach((btn) => {
      const label = btn.querySelector('.circle-button__label');

      const setOrigin = (e) => {
        const rect = btn.getBoundingClientRect();
        btn.style.setProperty('--x', `${e.clientX - rect.left}px`);
        btn.style.setProperty('--y', `${e.clientY - rect.top}px`);
      };

      btn.addEventListener('pointerenter', setOrigin);
      btn.addEventListener('pointermove', (e) => {
        setOrigin(e);
        if (prefersReduced || !hasGSAP || window.innerWidth <= 768) return;
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
        window.gsap.to(btn, {
          x: dx,
          y: dy,
          scale: 1.045,
          duration: 0.45,
          ease: 'power2.out',
          overwrite: 'auto',
        });
        if (label) {
          window.gsap.to(label, {
            x: dx * 0.35,
            y: dy * 0.35,
            duration: 0.55,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        }
      });

      btn.addEventListener('pointerleave', (e) => {
        setOrigin(e);
        if (prefersReduced || !hasGSAP) return;
        window.gsap.to(btn, {
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.85,
          ease: 'power3.out',
          overwrite: 'auto',
        });
        if (label) {
          window.gsap.to(label, {
            x: 0,
            y: 0,
            duration: 0.9,
            ease: 'power3.out',
            overwrite: 'auto',
          });
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Hero Choreography:
        - Character-by-character masked line entrance
        - Interactive trailing cursor optical lens on Calla Lily
        - Floating stipple pollen canvas
        - Scroll-scrubbed character exit & floral mist dissolve
     ------------------------------------------------------------------------ */
  function initHero() {
    const hero = document.querySelector('.hero');
    const sticky = document.querySelector('.hero__sticky');
    const title = document.querySelector('.hero__title');
    const media = document.querySelector('.hero__media');
    const flowerStage = document.querySelector('.hero__flower-stage');
    const lensImg = document.querySelector('.hero__flower-lens');
    const canvas = document.querySelector('.hero__canvas');
    const scrollHint = document.querySelector('.hero__scroll-hint');

    if (!hero || !title) {
      heroEntranceCallback = null;
      return;
    }

    const lines = Array.from(title.querySelectorAll('.hero__line'));
    const allLineChars = lines.map((line) => splitIntoCharMasks(line));
    const flatChars = allLineChars.flat();

    if (hasGSAP && !prefersReduced) {
      const gsap = window.gsap;
      gsap.set(flatChars, { xPercent: -115, autoAlpha: 0 });
      if (media) gsap.set(media, { scale: 0.94, opacity: 0.45, filter: 'blur(8px)' });

      heroEntranceCallback = () => {
        const introTl = gsap.timeline({ delay: 0.08 });
        let cursorTime = 0;

        allLineChars.forEach((chars) => {
          introTl.to(chars, {
            xPercent: 0,
            autoAlpha: 1,
            duration: 0.78,
            ease: 'power2.out',
            stagger: 0.016,
          }, cursorTime);
          cursorTime += Math.min(0.28, chars.length * 0.013 + 0.03);
        });

        if (media) {
          introTl.to(media, {
            scale: 1,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 2.0,
            ease: 'power2.out',
          }, 0);
        }
      };

      // Scroll-scrubbed exit choreography (0% -> 100% of .hero)
      if (hasScrollTrigger && window.innerWidth > 768) {
        const exitTl = gsap.timeline({
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1.35,
          },
        });

        exitTl.to(flatChars, {
          xPercent: 115,
          autoAlpha: 0,
          duration: 0.95,
          ease: 'power2.in',
          stagger: Math.min(0.06, 0.72 / Math.max(1, flatChars.length - 1)),
        }, 0.02);

        if (scrollHint) {
          exitTl.to(scrollHint, { autoAlpha: 0, y: 16, duration: 0.3 }, 0);
        }

        if (media) {
          exitTl.to(media, {
            scale: 1.18,
            opacity: 0.08,
            filter: 'blur(14px)',
            duration: 1.5,
            ease: 'sine.inOut',
          }, 0.14);
        }
      }
    } else {
      heroEntranceCallback = null;
    }

    // Interactive Trailing Cursor Optical Lens
    if (sticky && flowerStage && lensImg && !prefersReduced) {
      let targetX = 0.5;
      let targetY = 0.5;
      let currX = 0.5;
      let currY = 0.5;
      let active = false;

      sticky.addEventListener('pointermove', (e) => {
        const rect = flowerStage.getBoundingClientRect();
        targetX = (e.clientX - rect.left) / Math.max(1, rect.width);
        targetY = (e.clientY - rect.top) / Math.max(1, rect.height);
        if (!active) {
          active = true;
          sticky.classList.add('is-lens-active');
        }
      });

      sticky.addEventListener('pointerleave', () => {
        active = false;
        sticky.classList.remove('is-lens-active');
      });

      const tickLens = () => {
        currX += (targetX - currX) * 0.11;
        currY += (targetY - currY) * 0.11;
        lensImg.style.setProperty('--lens-x', `${(currX * 100).toFixed(2)}%`);
        lensImg.style.setProperty('--lens-y', `${(currY * 100).toFixed(2)}%`);
        requestAnimationFrame(tickLens);
      };
      requestAnimationFrame(tickLens);
    }

    // Subtle drifting archival dust / luminous specks over hero
    if (canvas && !prefersReduced) {
      const ctx = canvas.getContext('2d');
      let w = 0;
      let h = 0;
      const specks = Array.from({ length: 42 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.7 + Math.random() * 1.45,
        vx: (Math.random() - 0.5) * 0.00014,
        vy: -0.00008 - Math.random() * 0.00018,
        a: 0.12 + Math.random() * 0.22,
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

      const drawSpecks = () => {
        ctx.clearRect(0, 0, w, h);
        specks.forEach((s) => {
          s.x = (s.x + s.vx + 1) % 1;
          s.y = (s.y + s.vy + 1) % 1;
          ctx.beginPath();
          ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(147, 110, 108, ${s.a})`;
          ctx.fill();
        });
        requestAnimationFrame(drawSpecks);
      };
      requestAnimationFrame(drawSpecks);
    }
  }

  /* ------------------------------------------------------------------------
     7. ScrollDraw (SVG Arrows & Vertical Dividers) + Scrubbed Text & Title Reveals
     ------------------------------------------------------------------------ */
  function initScrollChoreography() {
    if (prefersReduced || !hasScrollTrigger) return;
    const gsap = window.gsap;

    // Subhero masked character reveal on inner pages (tgci, music, contact)
    document.querySelectorAll('.subhero__title').forEach((el) => {
      const chars = splitIntoCharMasks(el);
      gsap.fromTo(
        chars,
        { xPercent: -110, autoAlpha: 0 },
        { xPercent: 0, autoAlpha: 1, duration: 0.85, ease: 'power2.out', stagger: 0.015, delay: 0.12 }
      );
    });

    // Horizontal arrows draw left-to-right on viewport entry
    document.querySelectorAll('.section-kicker__arrow, .profile__block-arrow').forEach((arrow) => {
      gsap.fromTo(
        arrow,
        { clipPath: 'inset(0% 100% 0% 0%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 1.55,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: arrow,
            start: 'top 88%',
            once: true,
          },
        }
      );
    });

    // Editorial Intro Title scrubbed character reveal
    document.querySelectorAll('.editorial-intro__title[data-scrub-heading]').forEach((titleEl) => {
      const chars = splitIntoCharMasks(titleEl);
      gsap.fromTo(
        chars,
        { xPercent: -110, autoAlpha: 0 },
        {
          xPercent: 0,
          autoAlpha: 1,
          duration: 1,
          ease: 'power2.out',
          stagger: 0.018,
          scrollTrigger: {
            trigger: titleEl,
            start: 'top 76%',
            end: 'top 38%',
            scrub: 1.15,
          },
        }
      );
    });

    // Vertical dividers draw continuously top-to-bottom on scroll
    document.querySelectorAll('.editorial-intro__divider').forEach((div) => {
      gsap.fromTo(
        div,
        { clipPath: 'inset(0% 0% 100% 0%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          ease: 'none',
          scrollTrigger: {
            trigger: div,
            start: 'top 78%',
            end: 'top 46%',
            scrub: 1.1,
          },
        }
      );
    });

    // Editorial Intro paragraphs scrubbed blur-to-sharp reveal
    document.querySelectorAll('.editorial-intro__text').forEach((p, idx) => {
      gsap.fromTo(
        p,
        { autoAlpha: 0.12, filter: 'blur(6px)', y: 28 },
        {
          autoAlpha: 1,
          filter: 'blur(0px)',
          y: 0,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: p,
            start: idx === 0 ? 'top 78%' : 'top 82%',
            end: 'top 46%',
            scrub: 1.1,
          },
        }
      );
    });

    // Scrubbed Portrait & Editorial Image Parallax (gentle scale 1.08 so heads & faces stay cleanly framed)
    document.querySelectorAll('.profile__portrait, .split-editorial__img').forEach((img) => {
      gsap.fromTo(
        img,
        { scale: 1.08, yPercent: -4 },
        {
          scale: 1.08,
          yPercent: 4,
          ease: 'none',
          scrollTrigger: {
            trigger: img.parentElement,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
    });

    // General .fade-up elements (blur-to-sharp entrance)
    document.querySelectorAll('.fade-up').forEach((el) => {
      gsap.fromTo(
        el,
        { autoAlpha: 0, y: 28, filter: 'blur(6px)' },
        {
          autoAlpha: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.95,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        }
      );
    });

    // Staggered editorial cards & track rows
    document.querySelectorAll('.editorial-grid, .track-list, .months-grid').forEach((grid) => {
      const items = Array.from(grid.children);
      if (!items.length) return;
      gsap.fromTo(
        items,
        { autoAlpha: 0, y: 26, filter: 'blur(5px)' },
        {
          autoAlpha: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.85,
          stagger: 0.08,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: grid,
            start: 'top 84%',
            once: true,
          },
        }
      );
    });
  }

  /* ------------------------------------------------------------------------
     8. 5-Specimen Botanical Canvas (Dandelion + 4 Morphing Flowers) &
        Continuous Radial-Wipe Sticky Cards + Slot-Machine Counter
     ------------------------------------------------------------------------ */
  function initBotanicalStoryAndCards() {
    const story = document.querySelector('.dandelion-story');
    const canvas = document.querySelector('#dandelionCanvas');
    const cardsSection = document.querySelector('.cards');
    if (!story || !cardsSection) return;

    const cards = Array.from(cardsSection.querySelectorAll('.cards-card'));
    const cardTitleChars = cards.map((card) => {
      const h = card.querySelector('.cards-card__title');
      return h ? splitIntoCharMasks(h) : [];
    });
    const bgLayers = Array.from(cardsSection.querySelectorAll('.cards__bg-layer'));
    const digits = Array.from(cardsSection.querySelectorAll('.cards-counter__digit'));
    const rings = Array.from(cardsSection.querySelectorAll('.cards-progress__ring'));
    const dots = Array.from(cardsSection.querySelectorAll('.cards-progress__dot'));
    const countEl = cardsSection.querySelector('.cards-progress__count');
    const total = cards.length;

    let activeCardIndex = 0;
    const cardsScrollState = { progress: 0 }; // 0..4 continuous across 5 cards
    let mouseNX = 0;
    let mouseNY = 0;
    let smoothMX = 0;
    let smoothMY = 0;

    window.addEventListener('pointermove', (e) => {
      mouseNX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseNY = (e.clientY / window.innerHeight - 0.5) * 2;
    });

    function setActiveCard(nextIdx) {
      if (nextIdx === activeCardIndex && cards[nextIdx].classList.contains('is-active')) return;
      const prevIdx = activeCardIndex;
      activeCardIndex = nextIdx;

      cards.forEach((c, i) => c.classList.toggle('is-active', i === nextIdx));
      dots.forEach((d, i) => d.classList.toggle('is-active', i === nextIdx));
      rings.forEach((ring) => {
        const step = Number(ring.dataset.ringStep || 0);
        if (step > 1) {
          ring.classList.toggle('is-consumed', nextIdx + 1 >= step);
        }
      });

      if (countEl) countEl.textContent = `${nextIdx + 1}/${total}`;

      // Slot-machine digit clip transition
      digits.forEach((d, i) => {
        d.classList.remove('is-active', 'is-exiting');
        if (i === nextIdx) d.classList.add('is-active');
        else if (i === prevIdx) d.classList.add('is-exiting');
      });

      // Trigger per-character masked title entrance on incoming card
      if (hasGSAP && !prefersReduced && cardTitleChars[nextIdx] && cardTitleChars[nextIdx].length) {
        window.gsap.fromTo(
          cardTitleChars[nextIdx],
          { xPercent: -110, autoAlpha: 0 },
          {
            xPercent: 0,
            autoAlpha: 1,
            duration: 0.9,
            ease: 'power2.out',
            stagger: Math.min(0.032, 0.48 / cardTitleChars[nextIdx].length),
            overwrite: true,
          }
        );
      }
    }

    // Continuous radial clip-path wipe originating from exact bottom-right ring centers
    function getRingOrigin(stepIndex) {
      const stickyEl = cardsSection.querySelector('.cards__sticky');
      const stickyRect = stickyEl.getBoundingClientRect();
      const ring = cardsSection.querySelector(`.cards-progress__ring--${stepIndex}`);
      if (!ring) {
        return {
          cx: stickyRect.width - 96,
          cy: stickyRect.height - 86,
          r0: 24,
          rMax: Math.hypot(stickyRect.width, stickyRect.height) + 40,
        };
      }
      const rRect = ring.getBoundingClientRect();
      const cx = rRect.left - stickyRect.left + rRect.width / 2;
      const cy = rRect.top - stickyRect.top + rRect.height / 2;
      const r0 = Math.min(rRect.width, rRect.height) / 2;
      const maxDx = Math.max(cx, stickyRect.width - cx);
      const maxDy = Math.max(cy, stickyRect.height - cy);
      return { cx, cy, r0, rMax: Math.hypot(maxDx, maxDy) + 32 };
    }

    function updateContinuousWipes(p04) {
      // p04 runs continuously from 0 to 4 across the 5 cards
      cardsScrollState.progress = p04;
      const idx = Math.min(total - 1, Math.max(0, Math.round(p04)));
      setActiveCard(idx);

      for (let layerIdx = 1; layerIdx < total; layerIdx++) {
        const layer = bgLayers[layerIdx];
        if (!layer) continue;
        // Layer `layerIdx` (bg-layer--2..5) wipes in as p04 moves from (layerIdx - 0.72) to (layerIdx + 0.02)
        const startP = layerIdx - 0.72;
        const endP = layerIdx + 0.02;
        const t = Math.min(1, Math.max(0, (p04 - startP) / (endP - startP)));
        // Smooth cubic ease in-out
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const { cx, cy, r0, rMax } = getRingOrigin(layerIdx + 1);
        const radius = eased <= 0.001 ? 0 : r0 + (rMax - r0) * eased;
        layer.style.clipPath = `circle(${radius.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
      }
    }

    if (hasScrollTrigger && window.innerWidth > 768) {
      window.ScrollTrigger.create({
        trigger: cardsSection,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1.0,
        onUpdate: (self) => {
          updateContinuousWipes(self.progress * (total - 1));
        },
      });
    }

    // Click dots to scroll smoothly to card
    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const scrollable = Math.max(1, cardsSection.offsetHeight - window.innerHeight);
        const targetY = cardsSection.getBoundingClientRect().top + window.scrollY + (i / (total - 1)) * scrollable;
        if (lenis) lenis.scrollTo(targetY);
        else window.scrollTo({ top: targetY, behavior: 'smooth' });
      });
    });

    setActiveCard(0);

    // ----------------------------------------------------------------------
    // High-DPI 5-Specimen Botanical Canvas Renderer
    // ----------------------------------------------------------------------
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;

    function mulberry32(a) {
      return function () {
        let t = (a += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    const rand = mulberry32(20260712);

    // Dandelion florets (Specimen 0)
    const florets = Array.from({ length: 64 }, (_, i) => {
      const angle = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const layer = Math.sqrt((i + 0.5) / 64);
      const dotsArr = Array.from({ length: 16 }, () => ({
        spread: (rand() - 0.5) * 0.52,
        dist: 0.45 + rand() * 0.58,
        size: 0.6 + rand() * 1.1,
      }));
      return {
        angle,
        radiusFactor: 0.72 + layer * 0.3,
        detachAt: angle > -Math.PI * 0.65 && angle < Math.PI * 0.25 ? 0.18 + rand() * 0.45 : 0.52 + rand() * 0.38,
        driftX: 0.5 + rand() * 1.1,
        driftY: -0.45 - rand() * 0.85,
        rotSpeed: (rand() - 0.5) * 1.8,
        dots: dotsArr,
      };
    });

    // Intro drifting parachute seeds
    const introSeeds = Array.from({ length: 8 }, (_, i) => ({
      baseX: [0.2, 0.46, 0.75, 0.28, 0.66, 0.15, 0.82, 0.52][i],
      baseY: [0.28, 0.18, 0.34, 0.62, 0.55, 0.76, 0.68, 0.44][i],
      scale: 0.75 + rand() * 0.45,
      tilt: (rand() - 0.5) * 0.55,
      waveFreq: 1.5 + rand() * 0.8,
      phase: rand() * Math.PI * 2,
    }));

    // Globe Thistle / Mordovnik spikes (Specimen 1)
    const thistleSpikes = Array.from({ length: 92 }, (_, i) => {
      const ga = i * 2.3999632;
      const r = Math.sqrt((i + 0.5) / 92);
      return { angle: ga, r, len: 16 + rand() * 24, shade: 0.25 + rand() * 0.55 };
    });

    // Hydrangea florets (Specimen 2)
    const hydrangeaBlooms = Array.from({ length: 34 }, (_, i) => {
      const ga = i * 2.3999632;
      const r = Math.sqrt((i + 0.5) / 34);
      return {
        ox: Math.cos(ga) * r,
        oy: Math.sin(ga) * r * 0.88,
        size: 16 + (1 - r * 0.35) * 14,
        rot: rand() * Math.PI,
        alpha: 0.28 + (1 - r * 0.45) * 0.42,
      };
    });

    // Echinacea disc dots (Specimen 4)
    const coneDots = Array.from({ length: 110 }, (_, i) => {
      const ga = i * 2.3999632;
      const r = Math.sqrt((i + 0.5) / 110);
      return { ox: Math.cos(ga) * r, oy: Math.sin(ga) * r, s: 1.1 + rand() * 1.4 };
    });

    function drawParachuteSeed(cx, cy, angle, length, alpha) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;

      ctx.beginPath();
      ctx.ellipse(0, 0, 2.2, 7.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#142022';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(2.4, -length * 0.5, 0, -length);
      ctx.strokeStyle = 'rgba(20, 32, 34, 0.72)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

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
        ctx.fillStyle = 'rgba(20, 32, 34, 0.52)';
        ctx.fillRect(ex - 0.7, ey - 0.7, 1.4, 1.4);
      }
      ctx.restore();
    }

    function drawStem(cx, cy, sway) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 8);
      ctx.quadraticCurveTo(cx + 14 + sway * 0.4, cy + (h - cy) * 0.52, cx + 26, h + 16);
      ctx.strokeStyle = '#142022';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    function drawDandelion(cx, cy, headR, detachProgress, alpha, t) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sway = Math.sin(t * 0.018) * 6;
      drawStem(cx + sway * 0.3, cy, sway);

      const gx = cx + sway * 0.3;
      const coreGrad = ctx.createRadialGradient(gx, cy, 2, gx, cy, headR * 0.25);
      coreGrad.addColorStop(0, 'rgba(20, 32, 34, 0.92)');
      coreGrad.addColorStop(0.55, 'rgba(20, 32, 34, 0.42)');
      coreGrad.addColorStop(1, 'rgba(20, 32, 34, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(gx, cy, headR * 0.25, 0, Math.PI * 2);
      ctx.fill();

      florets.forEach((f) => {
        const detached = Math.max(0, (detachProgress - f.detachAt) * 2.3);
        if (detached > 0.02) {
          const sx = gx + Math.cos(f.angle) * headR * 0.8 + detached * w * 0.22 * f.driftX + Math.sin(t * 0.02 + f.angle) * 12;
          const sy = cy + Math.sin(f.angle) * headR * 0.8 + detached * h * 0.32 * f.driftY;
          const sa = Math.max(0, alpha * (1 - detached * 0.85));
          if (sa > 0.02) drawParachuteSeed(sx, sy, f.angle + Math.PI / 2 + detached * f.rotSpeed, 52, sa);
        } else {
          const len = headR * f.radiusFactor;
          const ex = gx + Math.cos(f.angle) * len;
          const ey = cy + Math.sin(f.angle) * len;
          ctx.beginPath();
          ctx.moveTo(gx + Math.cos(f.angle) * 10, cy + Math.sin(f.angle) * 10);
          ctx.lineTo(ex, ey);
          ctx.strokeStyle = 'rgba(20, 32, 34, 0.26)';
          ctx.lineWidth = 0.65;
          ctx.stroke();

          f.dots.forEach((d) => {
            const a = f.angle + d.spread * 0.35;
            const r = len * (0.72 + d.dist * 0.36);
            ctx.fillStyle = 'rgba(20, 32, 34, 0.4)';
            ctx.fillRect(gx + Math.cos(a) * r, cy + Math.sin(a) * r, d.size, d.size);
          });
        }
      });
      ctx.restore();
    }

    function drawGlobeThistle(cx, cy, headR, alpha, t) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sway = Math.sin(t * 0.016 + 1) * 7;
      const gx = cx + sway * 0.35;
      drawStem(gx, cy, sway);

      const coreR = headR * 0.62;
      const grad = ctx.createRadialGradient(gx - coreR * 0.2, cy - coreR * 0.2, 4, gx, cy, coreR);
      grad.addColorStop(0, 'rgba(96, 61, 59, 0.22)');
      grad.addColorStop(0.6, 'rgba(20, 32, 34, 0.45)');
      grad.addColorStop(1, 'rgba(20, 32, 34, 0.12)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      thistleSpikes.forEach((s) => {
        const bx = gx + Math.cos(s.angle) * s.r * coreR;
        const by = cy + Math.sin(s.angle) * s.r * coreR;
        const ex = gx + Math.cos(s.angle) * (s.r * coreR + s.len * (0.75 + s.r * 0.5));
        const ey = cy + Math.sin(s.angle) * (s.r * coreR + s.len * (0.75 + s.r * 0.5));
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = `rgba(20, 32, 34, ${s.shade * 0.62})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Tiny floret star at tip
        ctx.fillStyle = `rgba(96, 61, 59, ${s.shade * 0.85})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.7, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawHydrangea(cx, cy, headR, alpha, t) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sway = Math.sin(t * 0.015 + 2) * 8;
      const gx = cx + sway * 0.35;
      drawStem(gx, cy + headR * 0.22, sway);

      hydrangeaBlooms.forEach((b) => {
        const bx = gx + b.ox * headR * 0.86;
        const by = cy + b.oy * headR * 0.82;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(b.rot + Math.sin(t * 0.012 + b.rot) * 0.05);

        // 4 delicate overlapping petals per hydrangea floret
        for (let p = 0; p < 4; p++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.ellipse(b.size * 0.48, 0, b.size * 0.52, b.size * 0.36, 0, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(147, 110, 108, ${b.alpha * 0.24})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(20, 32, 34, ${b.alpha * 0.65})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(96, 61, 59, 0.72)';
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }

    function drawArtichokeLotus(cx, cy, headR, alpha, t) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sway = Math.sin(t * 0.014 + 3) * 6;
      const gx = cx + sway * 0.3;
      drawStem(gx, cy + headR * 0.35, sway);

      // Layered sculptural botanical bracts
      const layers = [
        { count: 7, spread: 0.78, hScale: 1.02, wScale: 0.32, fill: 'rgba(147, 110, 108, 0.16)' },
        { count: 5, spread: 0.48, hScale: 0.94, wScale: 0.3, fill: 'rgba(96, 61, 59, 0.18)' },
        { count: 3, spread: 0.22, hScale: 0.82, wScale: 0.26, fill: 'rgba(20, 32, 34, 0.15)' },
      ];

      layers.forEach((ly) => {
        for (let i = 0; i < ly.count; i++) {
          const norm = ly.count === 1 ? 0 : (i / (ly.count - 1) - 0.5) * 2;
          const angle = norm * ly.spread;
          ctx.save();
          ctx.translate(gx, cy + headR * 0.38);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(
            -headR * ly.wScale, -headR * ly.hScale * 0.45,
            -headR * ly.wScale * 0.65, -headR * ly.hScale * 0.92,
            0, -headR * ly.hScale * 1.15
          );
          ctx.bezierCurveTo(
            headR * ly.wScale * 0.65, -headR * ly.hScale * 0.92,
            headR * ly.wScale, -headR * ly.hScale * 0.45,
            0, 0
          );
          ctx.fillStyle = ly.fill;
          ctx.fill();
          ctx.strokeStyle = 'rgba(20, 32, 34, 0.64)';
          ctx.lineWidth = 1.0;
          ctx.stroke();

          // Delicate central vein
          ctx.beginPath();
          ctx.moveTo(0, -8);
          ctx.lineTo(0, -headR * ly.hScale * 1.0);
          ctx.strokeStyle = 'rgba(96, 61, 59, 0.35)';
          ctx.lineWidth = 0.65;
          ctx.stroke();
          ctx.restore();
        }
      });
      ctx.restore();
    }

    function drawConeflower(cx, cy, headR, alpha, t) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sway = Math.sin(t * 0.017 + 4) * 7;
      const gx = cx + sway * 0.35;
      drawStem(gx, cy + 16, sway);

      // Graceful drooping Echinacea petals
      const petalCount = 14;
      for (let i = 0; i < petalCount; i++) {
        const a = (i / petalCount) * Math.PI * 2 + Math.sin(t * 0.01 + i) * 0.025;
        const droop = Math.sin(a) > 0 ? 1.18 : 0.72;
        const len = headR * 0.96 * droop;
        ctx.save();
        ctx.translate(gx, cy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(headR * 0.24, 0);
        ctx.quadraticCurveTo(len * 0.58, -11, len, 0);
        ctx.quadraticCurveTo(len * 0.58, 11, headR * 0.24, 0);
        ctx.fillStyle = 'rgba(96, 61, 59, 0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 32, 34, 0.62)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }

      // Raised stippled cone disc
      const discR = headR * 0.32;
      const dg = ctx.createRadialGradient(gx - 6, cy - 6, 3, gx, cy, discR);
      dg.addColorStop(0, 'rgba(96, 61, 59, 0.85)');
      dg.addColorStop(1, 'rgba(20, 32, 34, 0.92)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(gx, cy, discR, 0, Math.PI * 2);
      ctx.fill();

      coneDots.forEach((d) => {
        ctx.fillStyle = 'rgba(250, 245, 238, 0.55)';
        ctx.fillRect(gx + d.ox * discR * 0.88, cy + d.oy * discR * 0.88, d.s, d.s);
      });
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

    function renderBotanicals() {
      ctx.clearRect(0, 0, w, h);

      if (window.innerWidth > 768) {
        smoothMX += (mouseNX - smoothMX) * 0.05;
        smoothMY += (mouseNY - smoothMY) * 0.05;

        const rect = story.getBoundingClientRect();
        const totalScroll = Math.max(1, story.offsetHeight - window.innerHeight);
        const storyP = Math.min(1, Math.max(0, -rect.top / totalScroll));

        // Phase A: Floating wind-borne dandelion seeds across Editorial Intro
        const introAlpha = storyP < 0.24 ? Math.max(0, 1 - storyP / 0.24) : 0;
        if (introAlpha > 0.01) {
          introSeeds.forEach((s, idx) => {
            const sx = s.baseX * w + Math.sin(time * 0.012 + s.phase) * 24 + smoothMX * 18;
            const sy = s.baseY * h + Math.cos(time * 0.01 * s.waveFreq + s.phase) * 16 - storyP * (180 + idx * 36) + smoothMY * 12;
            const tilt = s.tilt + Math.sin(time * 0.015 + s.phase) * 0.12;
            drawParachuteSeed(sx, sy, tilt, 62 * s.scale, introAlpha * 0.82);
          });
        }

        // Phase B: Active specimen on left side across the 5 Sticky Cards
        let masterAlpha = storyP > 0.11 ? Math.min(1, (storyP - 0.11) / 0.1) : 0;
        if (storyP > 0.94) {
          masterAlpha *= Math.max(0, 1 - (storyP - 0.94) / 0.06);
        }

        if (masterAlpha > 0.01) {
          const cx = w * 0.23 + smoothMX * 14;
          const cy = h * 0.56 + smoothMY * 10;
          const headR = Math.min(w, h) * 0.185;
          const cp = cardsScrollState.progress; // continuous 0..4

          // Smooth cross-dissolve weights for all 5 specimens
          const w0 = Math.max(0, 1 - Math.abs(cp - 0) * 1.35) * masterAlpha;
          const w1 = Math.max(0, 1 - Math.abs(cp - 1) * 1.35) * masterAlpha;
          const w2 = Math.max(0, 1 - Math.abs(cp - 2) * 1.35) * masterAlpha;
          const w3 = Math.max(0, 1 - Math.abs(cp - 3) * 1.35) * masterAlpha;
          const w4 = Math.max(0, 1 - Math.abs(cp - 4) * 1.35) * masterAlpha;

          drawDandelion(cx, cy, headR, Math.min(1, cp * 1.2), w0, time);
          drawGlobeThistle(cx, cy, headR, w1, time);
          drawHydrangea(cx, cy, headR, w2, time);
          drawArtichokeLotus(cx, cy, headR, w3, time);
          drawConeflower(cx, cy, headR, w4, time);
        }
      }

      if (!prefersReduced) {
        time += 1;
        requestAnimationFrame(renderBotanicals);
      }
    }

    requestAnimationFrame(renderBotanicals);
  }

  /* ------------------------------------------------------------------------
     9. Interactive 6-Letter Vision Stage (GSAP Sliding Letter Mask + Copy Swap)
     ------------------------------------------------------------------------ */
  function initVisionStage() {
    const stage = document.querySelector('[data-vision-stage]');
    if (!stage) return;

    const letterEl = stage.querySelector('[data-vision-letter]');
    const kickerEl = stage.querySelector('[data-vision-kicker]');
    const titleEl = stage.querySelector('[data-vision-title]');
    const leadEl = stage.querySelector('[data-vision-lead]');
    const copyEl = stage.querySelector('[data-vision-copy]');
    const animTargets = [kickerEl, titleEl, leadEl, copyEl].filter(Boolean);
    const buttons = Array.from(stage.querySelectorAll('[data-vision-item]'));
    if (!buttons.length) return;

    let activeTl = null;

    function activate(btn) {
      if (btn.classList.contains('is-active')) return;
      buttons.forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });

      const applyContent = () => {
        letterEl.textContent = btn.dataset.letter;
        kickerEl.textContent = btn.dataset.kicker;
        titleEl.textContent = btn.dataset.title;
        leadEl.textContent = btn.dataset.lead;
        const paragraphs = (btn.dataset.copy || '').split('|');
        copyEl.innerHTML = paragraphs.map((p) => `<p>${p.trim()}</p>`).join('');
      };

      if (!hasGSAP || prefersReduced) {
        applyContent();
        return;
      }

      const gsap = window.gsap;
      if (activeTl) activeTl.kill();

      activeTl = gsap.timeline();
      // Giant letter slides right out of clipped window; panel copy blurs out right
      activeTl.to(letterEl, {
        xPercent: 108,
        autoAlpha: 0,
        duration: 0.42,
        ease: 'power2.inOut',
      }, 0);

      activeTl.to(animTargets, {
        x: 20,
        autoAlpha: 0,
        filter: 'blur(4px)',
        duration: 0.34,
        stagger: 0.025,
        ease: 'power2.in',
      }, 0);

      activeTl.add(() => {
        applyContent();
        gsap.set(letterEl, { xPercent: -108, autoAlpha: 0 });
        gsap.set(animTargets, { x: -24, autoAlpha: 0, filter: 'blur(4px)' });
      });

      // Incoming giant letter slides cleanly into place; copy unblurs from left
      activeTl.to(letterEl, {
        xPercent: 0,
        autoAlpha: 1,
        duration: 0.62,
        ease: 'power3.out',
      });

      activeTl.to(animTargets, {
        x: 0,
        autoAlpha: 1,
        filter: 'blur(0px)',
        duration: 0.72,
        stagger: 0.075,
        ease: 'power3.out',
      }, '-=0.45');
    }

    buttons.forEach((btn) => btn.addEventListener('click', () => activate(btn)));
  }

  /* ------------------------------------------------------------------------
     10. Scroll-Driven HARVEST Letter Convergence + Crimson Peony Bloom +
         140 Luminous Particles & Cursor-Repelled Floating Rose Petals
     ------------------------------------------------------------------------ */
  function initHarvestBloomStage() {
    const section = document.querySelector('.harvest-stage');
    const flowerWrap = document.querySelector('.harvest-stage__flower-wrap');
    const chars = Array.from(document.querySelectorAll('.harvest-stage__char'));
    const canvas = document.querySelector('.harvest-stage__canvas');
    if (!section || !flowerWrap) return;

    // GSAP 2-Stage Scrubbed Convergence & Bloom Choreography
    if (hasScrollTrigger && !prefersReduced) {
      const gsap = window.gsap;

      // Initial scattered coordinates for H-A-R-V-E-S-T letters
      const scatterOffsets = [
        { x: -340, y: -150, scale: 2.3 },
        { x: -210, y: 170, scale: 1.9 },
        { x: -95, y: -185, scale: 2.1 },
        { x: 10, y: 195, scale: 1.8 },
        { x: 115, y: -160, scale: 2.0 },
        { x: 230, y: 165, scale: 1.9 },
        { x: 350, y: -135, scale: 2.2 },
      ];

      chars.forEach((ch, i) => {
        const s = scatterOffsets[i % scatterOffsets.length];
        gsap.set(ch, {
          x: s.x,
          y: s.y,
          scale: s.scale,
          color: '#603d3b',
          autoAlpha: 0,
          filter: 'blur(8px)',
        });
      });

      gsap.set(flowerWrap, { scale: 0.78, autoAlpha: 0.05, filter: 'blur(15px)', y: 40 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.7,
        },
      });

      // Stage 1 (0 -> 0.5): Peony sharpens & blooms; letters converge into centered white HARVEST
      tl.to(flowerWrap, {
        scale: 1.03,
        autoAlpha: 1,
        filter: 'blur(0px)',
        y: 0,
        duration: 0.45,
        ease: 'power2.out',
      }, 0);

      tl.to(chars, {
        x: 0,
        y: 0,
        scale: 1,
        color: '#ffffff',
        autoAlpha: 1,
        filter: 'blur(0px)',
        duration: 0.45,
        stagger: 0.025,
        ease: 'power2.inOut',
      }, 0.02);

      // Hold gently at peak bloom (0.48 -> 0.62)
      tl.to(flowerWrap, { scale: 1.08, duration: 0.16, ease: 'none' }, 0.46);

      // Stage 2 (0.64 -> 1.0): Letters unfocus & scatter; Peony rises toward camera & dissolves
      tl.to(chars, {
        autoAlpha: 0,
        filter: 'blur(14px)',
        scale: 1.12,
        duration: 0.25,
        stagger: { amount: 0.06, from: 'random' },
        ease: 'power2.in',
      }, 0.65);

      tl.to(flowerWrap, {
        scale: 1.38,
        y: -120,
        autoAlpha: 0,
        filter: 'blur(10px)',
        duration: 0.34,
        ease: 'sine.inOut',
      }, 0.66);
    }

    // Floating Luminous Particles + Cursor-Repelled Rose Petals Canvas
    if (!canvas || prefersReduced) return;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let pointerX = -9999;
    let pointerY = -9999;

    const particles = Array.from({ length: 120 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 2.0,
      vx: (Math.random() - 0.5) * 0.00022,
      vy: -0.0001 - Math.random() * 0.00028,
      a: 0.14 + Math.random() * 0.32,
    }));

    const petals = Array.from({ length: 6 }, (_, i) => ({
      x: (0.15 + (i / 6) * 0.72) * 1440,
      y: Math.random() * 900,
      vx: 0,
      vy: 0.45 + Math.random() * 0.55,
      size: 11 + Math.random() * 10,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.015,
      phase: Math.random() * Math.PI * 2,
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

    section.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      pointerY = e.clientY - rect.top;
    });
    section.addEventListener('pointerleave', () => {
      pointerX = -9999;
      pointerY = -9999;
    });

    let tick = 0;
    function drawBloomAtmosphere() {
      ctx.clearRect(0, 0, w, h);
      tick += 0.016;

      // 120 luminous pollen / dust particles
      particles.forEach((p) => {
        p.x = (p.x + p.vx + 1) % 1;
        p.y = (p.y + p.vy + 1) % 1;
        const px = p.x * w;
        const py = p.y * h;
        const g = ctx.createRadialGradient(px, py, 0, px, py, p.r * 2.2);
        g.addColorStop(0, `rgba(255, 245, 242, ${p.a * 1.4})`);
        g.addColorStop(0.5, `rgba(181, 118, 126, ${p.a * 0.8})`);
        g.addColorStop(1, 'rgba(181, 118, 126, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // 6 falling rose petals with sinusoidal sway + cursor repulsion physics
      petals.forEach((pt) => {
        const dx = pt.x - pointerX;
        const dy = pt.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 140 && dist > 1) {
          const push = ((140 - dist) / 140) * 1.4;
          pt.vx += (dx / dist) * push;
          pt.vy += (dy / dist) * push * 0.5;
        }
        pt.vx *= 0.94;
        pt.x += pt.vx + Math.sin(tick + pt.phase) * 0.65;
        pt.y += pt.vy;
        pt.vy = Math.min(1.4, Math.max(0.35, pt.vy * 0.98 + 0.02));
        pt.rot += pt.vRot;

        if (pt.y > h + 40) {
          pt.y = -30;
          pt.x = Math.random() * w;
        }
        if (pt.x < -40) pt.x = w + 30;
        if (pt.x > w + 40) pt.x = -30;

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        const pg = ctx.createLinearGradient(-pt.size, -pt.size, pt.size, pt.size);
        pg.addColorStop(0, 'rgba(228, 132, 149, 0.72)');
        pg.addColorStop(1, 'rgba(116, 46, 62, 0.78)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      requestAnimationFrame(drawBloomAtmosphere);
    }
    requestAnimationFrame(drawBloomAtmosphere);
  }

  /* ------------------------------------------------------------------------
     11. Accordion (Staggered Child Unblur + ScrollTrigger Refresh)
     ------------------------------------------------------------------------ */
  function initAccordions() {
    document.querySelectorAll('[data-accordion]').forEach((group) => {
      const items = Array.from(group.querySelectorAll('.expect-accordion__item'));
      items.forEach((item) => {
        const contentChildren = Array.from(item.querySelectorAll('.expect-accordion__content > *'));
        contentChildren.forEach((child, idx) => child.style.setProperty('--expect-idx', String(idx)));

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
          if (hasScrollTrigger) {
            window.setTimeout(() => window.ScrollTrigger.refresh(), 1050);
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     12. Reveal-Under Footer (Height Sync + Scrubbed Parallax & Unblur)
     ------------------------------------------------------------------------ */
  function initRevealFooter() {
    const footer = document.querySelector('.footer');
    const placeholder = document.querySelector('.footer-placeholder');
    const inner = document.querySelector('.footer__inner');
    if (!footer || !placeholder) return;

    const sync = () => {
      if (window.innerWidth <= 768) {
        placeholder.style.height = '0px';
      } else {
        placeholder.style.height = `${footer.offsetHeight}px`;
      }
      if (hasScrollTrigger) window.ScrollTrigger.refresh();
    };

    sync();
    window.addEventListener('resize', sync);
    if ('ResizeObserver' in window) {
      let rafId = null;
      new ResizeObserver(() => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(sync);
      }).observe(footer);
    }

    if (hasScrollTrigger && inner && !prefersReduced && window.innerWidth > 768) {
      const gsap = window.gsap;
      const title = footer.querySelector('.footer__title');
      const navLinks = Array.from(footer.querySelectorAll('.footer__nav a'));
      const contact = footer.querySelector('.footer__contact');
      const socials = footer.querySelector('.footer__socials');
      const bottom = footer.querySelector('.footer-bottom');

      gsap.fromTo(
        inner,
        { yPercent: -38 },
        {
          yPercent: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: placeholder,
            start: 'top bottom',
            end: 'bottom bottom',
            scrub: true,
          },
        }
      );

      const revealTl = gsap.timeline({
        scrollTrigger: {
          trigger: placeholder,
          start: 'top bottom',
          end: 'bottom bottom',
          scrub: true,
        },
      });

      if (bottom) {
        revealTl.fromTo(bottom, { autoAlpha: 0, filter: 'blur(12px)', y: 18 }, { autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: 0.4, ease: 'power1.out' }, 0.15);
      }
      if (socials) {
        revealTl.fromTo(socials, { autoAlpha: 0, filter: 'blur(14px)', y: 20 }, { autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: 0.4, ease: 'power1.out' }, 0.25);
      }
      if (contact) {
        revealTl.fromTo(contact, { autoAlpha: 0, filter: 'blur(14px)', y: 22 }, { autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: 0.4, ease: 'power1.out' }, 0.35);
      }
      if (navLinks.length) {
        revealTl.fromTo(navLinks, { autoAlpha: 0, filter: 'blur(16px)', y: 22 }, { autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: 0.4, stagger: 0.05, ease: 'power1.out' }, 0.42);
      }
      if (title) {
        revealTl.fromTo(title, { autoAlpha: 0, filter: 'blur(20px)', y: 28 }, { autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: 0.45, ease: 'power1.out' }, 0.5);
      }
    }
  }

  /* ------------------------------------------------------------------------
     13. Archive Year Tabs & Forms
     ------------------------------------------------------------------------ */
  function initArchiveTabs() {
    document.querySelectorAll('[data-tabs]').forEach((root) => {
      const tabs = Array.from(root.querySelectorAll('[data-tab-target]'));
      const panels = Array.from(root.querySelectorAll('[data-tab-panel]'));
      tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          const target = tab.dataset.tabTarget;
          tabs.forEach((t) => {
            const active = t === tab;
            t.classList.toggle('is-active', active);
            t.setAttribute('aria-selected', String(active));
          });
          panels.forEach((p) => {
            p.hidden = p.dataset.tabPanel !== target;
          });
          if (hasScrollTrigger) window.ScrollTrigger.refresh();
        });
      });
    });
  }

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
     14. Editorial Photo Gallery Lightbox
     ------------------------------------------------------------------------ */
  function initGalleryLightbox() {
    const cards = Array.from(document.querySelectorAll('[data-gallery-item]'));
    if (!cards.length) return;

    const lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Photo viewer');
    lb.innerHTML = `
      <button type="button" class="lightbox__close" data-lb-close>Close</button>
      <img class="lightbox__img" src="" alt="">
      <div class="lightbox__bar">
        <button type="button" class="lightbox__nav" data-lb-prev>&larr; Prev</button>
        <span class="lightbox__caption"></span>
        <button type="button" class="lightbox__nav" data-lb-next>Next &rarr;</button>
      </div>
    `;
    document.body.appendChild(lb);

    const imgEl = lb.querySelector('.lightbox__img');
    const capEl = lb.querySelector('.lightbox__caption');
    let current = 0;

    const show = (idx) => {
      current = (idx + cards.length) % cards.length;
      const card = cards[current];
      const img = card.querySelector('img');
      imgEl.src = img.getAttribute('src');
      imgEl.alt = img.getAttribute('alt') || '';
      capEl.textContent = card.dataset.caption || img.alt || '';
    };

    const open = (idx) => {
      show(idx);
      lb.classList.add('is-open');
      if (lenis) lenis.stop();
      document.body.style.overflow = 'hidden';
    };

    const close = () => {
      lb.classList.remove('is-open');
      if (lenis) lenis.start();
      document.body.style.overflow = '';
    };

    cards.forEach((card, i) => {
      card.addEventListener('click', () => open(i));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open(i);
        }
      });
    });

    lb.querySelector('[data-lb-close]').addEventListener('click', close);
    lb.querySelector('[data-lb-prev]').addEventListener('click', () => show(current - 1));
    lb.querySelector('[data-lb-next]').addEventListener('click', () => show(current + 1));
    lb.addEventListener('click', (e) => {
      if (e.target === lb) close();
    });
    document.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(current + 1);
      else if (e.key === 'ArrowLeft') show(current - 1);
    });
  }

  /* ------------------------------------------------------------------------
     15. User Sign-In / Member Portal (signin.html + header indicator)
     ------------------------------------------------------------------------ */
  function initAuthPortal() {
    const STORAGE_KEY = 'apo_member_session';

    const getUser = () => {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      } catch {
        return null;
      }
    };

    // Update header Sign In badge across all pages if signed in
    const syncHeaderBadge = () => {
      const user = getUser();
      document.querySelectorAll('[data-signin-label]').forEach((el) => {
        el.textContent = user ? user.name.split(' ')[0] : 'Sign In';
      });
    };
    syncHeaderBadge();

    const portal = document.querySelector('[data-auth-portal]');
    if (!portal) return;

    const tabs = Array.from(portal.querySelectorAll('[data-auth-tab]'));
    const panels = Array.from(portal.querySelectorAll('[data-auth-panel]'));
    const authTabsWrap = portal.querySelector('.auth-tabs');
    const memberPanel = portal.querySelector('[data-member-panel]');
    const memberNameEl = portal.querySelector('[data-member-name]');
    const memberEmailEl = portal.querySelector('[data-member-email]');

    const switchTab = (name) => {
      tabs.forEach((t) => {
        const active = t.dataset.authTab === name;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      panels.forEach((p) => {
        p.hidden = p.dataset.authPanel !== name;
      });
    };

    const renderSession = () => {
      const user = getUser();
      if (user && memberPanel) {
        if (authTabsWrap) authTabsWrap.hidden = true;
        panels.forEach((p) => (p.hidden = true));
        memberPanel.hidden = false;
        if (memberNameEl) memberNameEl.textContent = user.name;
        if (memberEmailEl) memberEmailEl.textContent = user.email;
      } else {
        if (authTabsWrap) authTabsWrap.hidden = false;
        if (memberPanel) memberPanel.hidden = true;
        switchTab('signin');
      }
      syncHeaderBadge();
    };

    tabs.forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.authTab)));

    portal.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = btn.previousElementSibling;
        if (!input) return;
        const isPw = input.type === 'password';
        input.type = isPw ? 'text' : 'password';
        btn.textContent = isPw ? 'Hide' : 'Show';
      });
    });

    const forgotLink = portal.querySelector('[data-forgot-trigger]');
    if (forgotLink) {
      forgotLink.addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('reset');
      });
    }

    const backToSignIn = portal.querySelector('[data-back-signin]');
    if (backToSignIn) {
      backToSignIn.addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('signin');
      });
    }

    const signInForm = portal.querySelector('[data-auth-form="signin"]');
    if (signInForm) {
      signInForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = signInForm.querySelector('[name="email"]').value.trim();
        const fallbackName = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: fallbackName || 'Member', email }));
        renderSession();
      });
    }

    const registerForm = portal.querySelector('[data-auth-form="register"]');
    if (registerForm) {
      registerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = registerForm.querySelector('[name="name"]').value.trim();
        const email = registerForm.querySelector('[name="email"]').value.trim();
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: name || 'Member', email }));
        renderSession();
      });
    }

    const resetForm = portal.querySelector('[data-auth-form="reset"]');
    if (resetForm) {
      resetForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fb = resetForm.querySelector('.form-feedback');
        if (fb) fb.textContent = 'If an account matches that email, a password reset link has been sent.';
        resetForm.reset();
      });
    }

    const signOutBtn = portal.querySelector('[data-signout-btn]');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        renderSession();
      });
    }

    renderSession();
  }

  /* ------------------------------------------------------------------------
     Boot Sequence
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initSmoothScroll();
    initWordmarksAndLinks();
    initMobileMenu();
    initMagneticCircleButtons();
    initHero();
    initPreloader(); // kicks off heroEntranceCallback when ink reveal crosses 16%
    initScrollChoreography();
    initBotanicalStoryAndCards();
    initVisionStage();
    initHarvestBloomStage();
    initAccordions();
    initRevealFooter();
    initArchiveTabs();
    initForms();
    initGalleryLightbox();
    initAuthPortal();
  });
})();
