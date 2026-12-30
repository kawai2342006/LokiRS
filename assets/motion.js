/**
 * LokiRS — 3D Tactile Motion & Living Temporal Ambience
 * Progressive enhancement module: zero data-logic changes, respects reading mode & reduced-motion.
 */

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

const isCalmMode = () =>
  reducedMotion.matches ||
  document.documentElement.dataset.theme === 'reading' ||
  document.documentElement.dataset.theme === 'light';

/* 1. Enhance the Sacred Timeline SVG with living golden energy pulses & nexus ripples */
function initSacredTimeline() {
  const svg = document.querySelector('.timeline-rule svg');
  if (!svg || svg.dataset.enhanced) return;
  svg.dataset.enhanced = 'true';

  const ns = 'http://www.w3.org/2000/svg';
  const mainPath = svg.querySelector('.timeline-main');
  const branchPath = svg.querySelector('.timeline-branch');

  if (branchPath) {
    const energyBranch = document.createElementNS(ns, 'path');
    energyBranch.setAttribute('d', branchPath.getAttribute('d') || '');
    energyBranch.setAttribute('class', 'timeline-energy-branch');
    branchPath.insertAdjacentElement('afterend', energyBranch);
  }

  if (mainPath) {
    const energyMain = document.createElementNS(ns, 'path');
    energyMain.setAttribute('d', mainPath.getAttribute('d') || '');
    energyMain.setAttribute('class', 'timeline-energy-main');
    mainPath.insertAdjacentElement('afterend', energyMain);
  }

  svg.querySelectorAll('circle').forEach(node => {
    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', node.getAttribute('cx') || '0');
    ring.setAttribute('cy', node.getAttribute('cy') || '0');
    ring.setAttribute('r', '3.2');
    ring.setAttribute('class', 'timeline-pulse-ring');
    svg.appendChild(ring);
  });
}

/* 2. Sliding Glowing Brass Active Indicator on Main Nav */
function initNavIndicator() {
  const nav = document.querySelector('.main-nav');
  const itemsWrap = nav?.querySelector('.nav-items');
  if (!nav || !itemsWrap) return;

  const indicator = document.createElement('span');
  indicator.className = 'nav-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  itemsWrap.appendChild(indicator);
  nav.classList.add('has-indicator');

  const sync = () => {
    const active = itemsWrap.querySelector('.nav-item.active');
    if (!active) {
      indicator.style.opacity = '0';
      return;
    }
    const wrapRect = itemsWrap.getBoundingClientRect();
    const itemRect = active.getBoundingClientRect();
    indicator.style.opacity = '1';
    indicator.style.width = `${Math.round(itemRect.width)}px`;
    indicator.style.transform = `translateX(${Math.round(itemRect.left - wrapRect.left)}px)`;
  };

  const observer = new MutationObserver(sync);
  itemsWrap.querySelectorAll('.nav-item').forEach(item => {
    observer.observe(item, { attributes: true, attributeFilter: ['class'] });
  });
  window.addEventListener('resize', sync, { passive: true });
  document.fonts?.ready.then(sync);
  requestAnimationFrame(sync);
}

/* 3. 3D Perspective Tilt & Dynamic Specular Brass Spotlight on Interactive Cards */
const TILT_SELECTOR = [
  '.market-strip > div',
  '.overview-grid > .panel',
  '.leader-panel',
  '.ranking-kpi',
  '.ranking-chart-panel',
  '.home-tile',
  '.home-pulse-card',
  '.home-flow-card',
  '.daily-kpi-tile',
  '.daily-hero-verdict',
  '.heat-card',
  '.sec-hl-box',
  '.catalyst-card',
  '.og-card-btn',
  '.portal-visual-card'
].join(',');

/* Specular brass cursor halo without 3D tilt (keeps wide tables & interactive canvases crisp) */
const GLOW_ONLY_SELECTOR = [
  '.daily-panel',
  '.rrg-full-chart-panel',
  '.news-card'
].join(',');

function initCardTilt() {
  const attach = root => {
    const tiltTargets = root.matches?.(TILT_SELECTOR)
      ? [root]
      : [...(root.querySelectorAll?.(TILT_SELECTOR) || [])];
    tiltTargets.forEach(el => {
      if (el.dataset.tiltReady) return;
      el.dataset.tiltReady = 'true';
      el.classList.add('tilt-card');
    });

    const glowTargets = root.matches?.(GLOW_ONLY_SELECTOR)
      ? [root]
      : [...(root.querySelectorAll?.(GLOW_ONLY_SELECTOR) || [])];
    glowTargets.forEach(el => {
      if (el.dataset.glowReady || el.classList.contains('tilt-card')) return;
      el.dataset.glowReady = 'true';
      el.classList.add('glow-surface');
    });
  };

  attach(document);

  let activeCard = null;
  let activeGlow = null;
  let rafId = 0;
  let pointerX = 0;
  let pointerY = 0;

  const updateSpotlight = (el, doTilt) => {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (pointerX - rect.left) / rect.width;
    const py = (pointerY - rect.top) / rect.height;
    const clampedX = Math.max(0, Math.min(1, px));
    const clampedY = Math.max(0, Math.min(1, py));

    el.style.setProperty('--mx', `${(clampedX * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(clampedY * 100).toFixed(1)}%`);
    el.style.setProperty('--glow-o', '1');

    if (doTilt) {
      // Subtle, crisp 3D angle — larger panels tilt gentler so data stays razor-sharp
      const maxTilt = rect.width > 520 ? 1.6 : rect.width > 300 ? 2.6 : 4.0;
      const ry = ((clampedX - 0.5) * 2 * maxTilt).toFixed(2);
      const rx = ((0.5 - clampedY) * 2 * maxTilt).toFixed(2);
      el.style.setProperty('--rx', `${rx}deg`);
      el.style.setProperty('--ry', `${ry}deg`);
      el.style.setProperty('--lift', '-4px');
    }
  };

  const updateTilt = () => {
    rafId = 0;
    if (isCalmMode() || !finePointer.matches) return;
    if (activeCard) updateSpotlight(activeCard, true);
    if (activeGlow && activeGlow !== activeCard) updateSpotlight(activeGlow, false);
  };

  const resetCard = card => {
    if (!card) return;
    card.classList.remove('is-tilting');
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--lift', '0px');
    card.style.setProperty('--glow-o', '0');
  };

  const resetGlow = el => {
    if (!el) return;
    el.style.setProperty('--glow-o', '0');
  };

  document.addEventListener('pointermove', event => {
    if (isCalmMode() || !finePointer.matches) {
      if (activeCard) { resetCard(activeCard); activeCard = null; }
      if (activeGlow) { resetGlow(activeGlow); activeGlow = null; }
      return;
    }
    const card = event.target.closest?.('.tilt-card');
    if (card !== activeCard) {
      if (activeCard) resetCard(activeCard);
      activeCard = card || null;
      if (activeCard) activeCard.classList.add('is-tilting');
    }
    const glow = event.target.closest?.('.glow-surface');
    if (glow !== activeGlow) {
      if (activeGlow) resetGlow(activeGlow);
      activeGlow = glow || null;
    }
    if (!activeCard && !activeGlow) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!rafId) rafId = requestAnimationFrame(updateTilt);
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    if (activeCard) { resetCard(activeCard); activeCard = null; }
    if (activeGlow) { resetGlow(activeGlow); activeGlow = null; }
  });

  // Watch dynamically rendered content (dashboard KPIs, home tiles, etc.)
  const mutationObserver = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1) attach(node);
      }
    }
  });
  const dashboard = document.getElementById('dashboard');
  if (dashboard) mutationObserver.observe(dashboard, { childList: true, subtree: true });
}

/* 4. Staggered 3D Scroll-Reveal Choreography */
const REVEAL_SELECTOR = [
  '.market-strip > div',
  '.overview-grid > .panel',
  '.leader-panel',
  '.ranking-dashboard',
  '.home-tile',
  '.home-block',
  '.home-pulse-card',
  '.home-flow-card'
].join(',');

function initScrollReveal() {
  if (reducedMotion.matches || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('motion-ready');

  const io = new IntersectionObserver(entries => {
    let stagger = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      el.style.setProperty('--reveal-delay', `${Math.min(stagger * 55, 280)}ms`);
      el.classList.add('is-visible');
      io.unobserve(el);
      stagger += 1;
    }
  }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });

  const register = root => {
    const els = root.matches?.(REVEAL_SELECTOR)
      ? [root]
      : [...(root.querySelectorAll?.(REVEAL_SELECTOR) || [])];
    els.forEach(el => {
      if (el.dataset.revealReady) return;
      el.dataset.revealReady = 'true';
      el.classList.add('reveal-target');
      io.observe(el);
    });
  };

  register(document);

  const dashboard = document.getElementById('dashboard');
  if (dashboard) {
    const mo = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) register(node);
        }
      }
    });
    mo.observe(dashboard, { childList: true, subtree: true });
  }
}

/* 5. Lightweight Ambient Temporal Particle Field (Golden & Emerald Dust Motes) */
function initTemporalField() {
  if (reducedMotion.matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'temporal-field';
  canvas.id = 'temporal-field';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let frame = 0;
  let mouseNX = 0;
  let mouseNY = 0;
  let smoothX = 0;
  let smoothY = 0;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.max(24, Math.min(54, Math.round((width * height) / 34000)));
    particles = Array.from({ length: count }, (_, i) => {
      const layer = 0.35 + (i % 3) * 0.32; // parallax depth layer
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: (0.7 + Math.random() * 1.45) * layer,
        vx: (Math.random() - 0.5) * 0.16 * layer,
        vy: -(0.08 + Math.random() * 0.22) * layer,
        layer,
        phase: Math.random() * Math.PI * 2,
        tone: i % 4 === 0 ? 'emerald' : i % 3 === 0 ? 'amber' : 'brass'
      };
    });
  };

  const draw = now => {
    frame = 0;
    if (document.hidden || isCalmMode()) return;

    smoothX += (mouseNX - smoothX) * 0.04;
    smoothY += (mouseNY - smoothY) * 0.04;
    const scrollShift = (window.scrollY || 0) * 0.06;

    ctx.clearRect(0, 0, width, height);

    const t = now * 0.001;
    // Soft ambient temporal glow behind top-right
    const glowX = width * 0.82 + smoothX * 26;
    const glowY = height * 0.12 + smoothY * 18;
    const aura = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(width * 0.38, 320));
    aura.addColorStop(0, 'rgba(205, 180, 119, 0.055)');
    aura.addColorStop(0.45, 'rgba(72, 146, 88, 0.035)');
    aura.addColorStop(1, 'rgba(3, 10, 7, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -12) { p.y = height + 12; p.x = Math.random() * width; }
      if (p.x < -12) p.x = width + 12;
      if (p.x > width + 12) p.x = -12;

      const px = p.x + smoothX * 22 * p.layer;
      const py = ((p.y - scrollShift * p.layer) % (height + 24) + (height + 24)) % (height + 24) - 12;
      const twinkle = 0.32 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.15 + p.phase));

      const color =
        p.tone === 'emerald'
          ? `rgba(141, 221, 155, ${(twinkle * 0.48).toFixed(3)})`
          : p.tone === 'amber'
            ? `rgba(219, 161, 93, ${(twinkle * 0.55).toFixed(3)})`
            : `rgba(205, 180, 119, ${(twinkle * 0.62).toFixed(3)})`;

      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      // Subtle temporal halo on the closest foreground motes
      if (p.layer > 0.85) {
        ctx.beginPath();
        ctx.arc(px, py, p.r * 3.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(205, 180, 119, ${(twinkle * 0.09).toFixed(3)})`;
        ctx.fill();
      }
    }

    frame = requestAnimationFrame(draw);
  };

  const start = () => {
    if (!frame && !document.hidden && !isCalmMode()) {
      frame = requestAnimationFrame(draw);
    }
  };

  const stop = () => {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    ctx.clearRect(0, 0, width, height);
  };

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', event => {
    if (!width || !height) return;
    mouseNX = (event.clientX / width - 0.5) * 2;
    mouseNY = (event.clientY / height - 0.5) * 2;
  }, { passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  const themeObserver = new MutationObserver(() => (isCalmMode() ? stop() : start()));
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  reducedMotion.addEventListener?.('change', () => (isCalmMode() ? stop() : start()));

  resize();
  start();
}

function boot() {
  initSacredTimeline();
  initNavIndicator();
  initCardTilt();
  initScrollReveal();
  initTemporalField();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
