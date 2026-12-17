/**
 * =============================================================================
 * CONTROLLER HELPER: LD Cloud Motion & Scroll Choreography
 * =============================================================================
 *
 * Replicates the exact interactive motion language across desktop AND mobile:
 *   1. Bidirectional smooth scroll reveals (`expo.out` 1.05s–1.15s) when
 *      scrolling both down and back up
 *   2. Sticky header auto-hide on downward scroll (>160px) and reveal on scroll up
 *   3. Cursor spotlight (`--mx` / `--my`) on desktop + ambient & touch/scroll
 *      spotlight parity on mobile/touch viewports
 *   4. Magnetic hover nudge on desktop CTAs + tactile touch feedback on mobile
 *   5. Gentle hero scroll parallax on both desktop and mobile
 */

'use client';

import { useEffect } from 'react';

export function useScrollReveal({ motionPaused = false, dependencyKey = '' } = {}) {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const targets = [...document.querySelectorAll('[data-reveal], .reveal-heading')];
    const header = document.querySelector('.site-header');
    const heroEl = document.querySelector('.repo-hero');
    const heroCopy = document.querySelector('.repo-hero .hero-copy');
    const spotlightEls = [
      ...document.querySelectorAll(
        '.repo-hero, .repo-card, .usage-card, .hero-stat-box, .ldcloud-fact-chip'
      ),
    ];

    if (motionPaused || prefersReduced) {
      targets.forEach((el) => {
        el.classList.add('is-visible');
        el.setAttribute('data-revealed', 'true');
      });
      if (header) header.classList.remove('is-hidden');
      if (heroCopy) {
        heroCopy.style.transform = '';
        heroCopy.style.opacity = '';
      }
      spotlightEls.forEach((el) => {
        el.classList.remove('is-touched');
      });
      return undefined;
    }

    const markVisible = (el) => {
      el.classList.add('is-visible');
      el.setAttribute('data-revealed', 'true');
    };

    const markHidden = (el) => {
      el.classList.remove('is-visible');
      el.removeAttribute('data-revealed');
    };

    const revealInitialVisible = () => {
      const vh = window.innerHeight || 900;
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top - 40 < vh * 0.98 && rect.bottom > 0) {
          markVisible(el);
        }
      });
    };

    // Double-rAF guarantees initial hidden transform/opacity is painted before
    // transitioning in, so hero & above-the-fold reveals animate on every screen size.
    let mountRaf1 = 0;
    let mountRaf2 = 0;
    mountRaf1 = window.requestAnimationFrame(() => {
      mountRaf2 = window.requestAnimationFrame(revealInitialVisible);
    });

    // Bidirectional IntersectionObserver for slow, smooth scroll-down & scroll-up reveals
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target;
          if (entry.isIntersecting) {
            markVisible(el);
          } else {
            const rect = entry.boundingClientRect;
            if (rect.top > window.innerHeight + 60 || rect.bottom < -60) {
              markHidden(el);
            }
          }
        }
      },
      {
        threshold: [0, 0.02],
        rootMargin: '40px 0px 0px 0px',
      }
    );

    targets.forEach((el) => observer.observe(el));

    // Sticky header slide, hero scroll parallax & mobile scroll-driven card spotlight
    let lastScrollY = window.scrollY;
    let ticking = false;
    const scrollGlowEls = [
      ...document.querySelectorAll('.repo-card, .usage-card, .hero-stat-box, .ldcloud-fact-chip'),
    ];

    function updateScrollEffects() {
      const y = window.scrollY;
      const vh = window.innerHeight || 900;

      if (header) {
        if (y <= 160 || y < lastScrollY) {
          header.classList.remove('is-hidden');
        } else if (y > lastScrollY + 4 && y > 160) {
          header.classList.add('is-hidden');
        }
      }

      if (heroCopy) {
        const heroH = heroEl ? heroEl.offsetHeight : 540;
        const effectiveSpan = Math.max(300, Math.min(heroH, 640));
        const progress = Math.max(0, Math.min(1, y / effectiveSpan));
        const shift = window.innerWidth <= 760 ? 18 : 26;
        heroCopy.style.transform = `translate3d(0, ${(-progress * shift).toFixed(1)}px, 0)`;
        heroCopy.style.opacity = String(Math.max(0.35, 1 - progress * 0.65));
      }

      // Ensure rapid mobile flick-scrolls never leave visible targets unrevealed
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top - 40 < vh * 0.98 && rect.bottom > 10) {
          markVisible(el);
        }
      });

      // On touch/small screens without fine hover cursor, sweep card spotlight softly as user scrolls
      if (!finePointer) {
        for (const el of scrollGlowEls) {
          if (el.classList.contains('is-touched')) continue;
          const rect = el.getBoundingClientRect();
          if (rect.bottom < 0 || rect.top > vh) continue;
          const ratio = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
          const mx = (rect.width * (0.2 + ratio * 0.65)).toFixed(1);
          const my = (rect.height * (0.85 - ratio * 0.65)).toFixed(1);
          el.style.setProperty('--mx', `${mx}px`);
          el.style.setProperty('--my', `${my}px`);
        }
      }

      lastScrollY = y;
      ticking = false;
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(updateScrollEffects);
    }

    updateScrollEffects();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    const cleanupFns = [];

    if (finePointer) {
      spotlightEls.forEach((el) => {
        const onMove = (e) => {
          const rect = el.getBoundingClientRect();
          el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
          el.style.setProperty('--my', `${e.clientY - rect.top}px`);
        };
        const onLeave = () => {
          el.style.setProperty('--mx', '-999px');
          el.style.setProperty('--my', '-999px');
        };
        el.addEventListener('pointermove', onMove, { passive: true });
        el.addEventListener('pointerleave', onLeave, { passive: true });
        cleanupFns.push(() => {
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerleave', onLeave);
        });
      });

      const magneticBtns = document.querySelectorAll(
        '.repo-hero .btn.lime, .repo-hero .btn.outline, #add-repository-btn'
      );
      magneticBtns.forEach((btn) => {
        const onMove = (e) => {
          const rect = btn.getBoundingClientRect();
          const dx = ((e.clientX - rect.left - rect.width / 2) * 0.18).toFixed(2);
          const dy = ((e.clientY - rect.top - rect.height / 2) * 0.25).toFixed(2);
          btn.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        };
        const onLeave = () => {
          btn.style.transform = '';
        };
        btn.addEventListener('pointermove', onMove, { passive: true });
        btn.addEventListener('pointerleave', onLeave, { passive: true });
        cleanupFns.push(() => {
          btn.removeEventListener('pointermove', onMove);
          btn.removeEventListener('pointerleave', onLeave);
        });
      });
    } else {
      // Mobile / Touch Parity:
      // 1. Ambient orbital spotlight on the dark hero so it breathes on mobile
      let heroOnScreen = true;
      let heroAmbientRaf = 0;
      let lastTouchAt = -1e9;
      let heroVisObs = null;

      if (heroEl) {
        heroVisObs = new IntersectionObserver((entries) => {
          heroOnScreen = entries[0]?.isIntersecting ?? true;
        });
        heroVisObs.observe(heroEl);

        const animateHeroSpotlight = (t) => {
          heroAmbientRaf = window.requestAnimationFrame(animateHeroSpotlight);
          if (!heroOnScreen || document.hidden || t - lastTouchAt < 2500) return;
          const xPct = 52 + 34 * Math.sin(t / 3400);
          const yPct = 36 + 22 * Math.cos(t / 2700);
          heroEl.style.setProperty('--mx', `${xPct.toFixed(1)}%`);
          heroEl.style.setProperty('--my', `${yPct.toFixed(1)}%`);
        };
        heroAmbientRaf = window.requestAnimationFrame(animateHeroSpotlight);

        cleanupFns.push(() => {
          window.cancelAnimationFrame(heroAmbientRaf);
          heroVisObs?.disconnect();
        });
      }

      // 2. Touch-tracked spotlight + desktop-equivalent lift/arrow feedback on tap
      const touchInteractiveEls = [
        ...document.querySelectorAll(
          '.repo-hero, .repo-card, .usage-card, .hero-stat-box, .ldcloud-fact-chip, .btn'
        ),
      ];

      touchInteractiveEls.forEach((el) => {
        let touchTimer = 0;

        const updateTouchCoords = (e) => {
          const rect = el.getBoundingClientRect();
          el.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
          el.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
        };

        const onPointerDown = (e) => {
          if (el === heroEl) lastTouchAt = performance.now();
          updateTouchCoords(e);
          if (touchTimer) window.clearTimeout(touchTimer);
          el.classList.add('is-touched');
        };

        const onPointerMove = (e) => {
          if (!el.classList.contains('is-touched')) return;
          if (el === heroEl) lastTouchAt = performance.now();
          updateTouchCoords(e);
        };

        const onPointerRelease = () => {
          if (touchTimer) window.clearTimeout(touchTimer);
          touchTimer = window.setTimeout(() => {
            el.classList.remove('is-touched');
          }, 260);
        };

        el.addEventListener('pointerdown', onPointerDown, { passive: true });
        el.addEventListener('pointermove', onPointerMove, { passive: true });
        el.addEventListener('pointerup', onPointerRelease, { passive: true });
        el.addEventListener('pointercancel', onPointerRelease, { passive: true });
        el.addEventListener('pointerleave', onPointerRelease, { passive: true });

        cleanupFns.push(() => {
          if (touchTimer) window.clearTimeout(touchTimer);
          el.classList.remove('is-touched');
          el.removeEventListener('pointerdown', onPointerDown);
          el.removeEventListener('pointermove', onPointerMove);
          el.removeEventListener('pointerup', onPointerRelease);
          el.removeEventListener('pointercancel', onPointerRelease);
          el.removeEventListener('pointerleave', onPointerRelease);
        });
      });
    }

    return () => {
      window.cancelAnimationFrame(mountRaf1);
      window.cancelAnimationFrame(mountRaf2);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cleanupFns.forEach((fn) => fn());
    };
  }, [motionPaused, dependencyKey]);
}
