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
  '.daily-panel:not(.no-panel-glow)',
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
    if (activeCard && !activeCard.isConnected) activeCard = null;
    if (activeGlow && !activeGlow.isConnected) activeGlow = null;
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
    // Never illuminate an enclosing .glow-surface panel while hovering a child .tilt-card
    const glow = activeCard ? null : event.target.closest?.('.glow-surface');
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

/* 5. Temporal Loom (Yggdrasil Strands) + Ambient Golden & Emerald Dust Field */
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
  let strands = [];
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

    const isMob = width < 700;
    const count = Math.max(22, Math.min(54, Math.round((width * height) / 34000)));
    particles = Array.from({ length: count }, (_, i) => {
      const layer = 0.35 + (i % 3) * 0.32;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: (0.7 + Math.random() * 1.45) * layer,
        vx: (Math.random() - 0.5) * 0.16 * layer,
        vy: -(0.08 + Math.random() * 0.22) * layer,
        layer,
        phase: Math.random() * Math.PI * 2,
        tone: i % 3 === 0 ? 'emerald' : i % 4 === 0 ? 'amber' : 'brass'
      };
    });

    // Temporal Loom / Yggdrasil flowing fibers (gold + Loki emerald + amber)
    const strandSpecs = isMob
      ? [
          { yFrac: 0.22, amp: 34, freq: 1.5, speed: 0.28, color: 'rgba(205, 180, 119, 0.11)', glow: '#f3dfaa', w: 1.15, phase: 0.4, depth: 0.6 },
          { yFrac: 0.52, amp: 44, freq: 1.2, speed: 0.22, color: 'rgba(72, 214, 134, 0.11)', glow: '#6ff5a8', w: 1.1, phase: 2.1, depth: 0.9 },
          { yFrac: 0.80, amp: 30, freq: 1.7, speed: 0.31, color: 'rgba(219, 161, 93, 0.09)', glow: '#ffc278', w: 0.95, phase: 4.0, depth: 0.5 }
        ]
      : [
          { yFrac: 0.14, amp: 46, freq: 1.6, speed: 0.26, color: 'rgba(205, 180, 119, 0.12)', glow: '#f5e2ae', w: 1.25, phase: 0.2, depth: 0.55 },
          { yFrac: 0.28, amp: 58, freq: 1.25, speed: 0.21, color: 'rgba(66, 214, 132, 0.12)', glow: '#6ef2a8', w: 1.2, phase: 1.7, depth: 0.85 },
          { yFrac: 0.44, amp: 42, freq: 1.85, speed: 0.30, color: 'rgba(205, 180, 119, 0.095)', glow: '#e8cf8e', w: 1.0, phase: 3.1, depth: 0.45 },
          { yFrac: 0.60, amp: 64, freq: 1.15, speed: 0.19, color: 'rgba(54, 198, 132, 0.11)', glow: '#58e8a8', w: 1.25, phase: 4.3, depth: 1.0 },
          { yFrac: 0.76, amp: 48, freq: 1.55, speed: 0.25, color: 'rgba(219, 161, 93, 0.10)', glow: '#ffc072', w: 1.05, phase: 5.4, depth: 0.7 },
          { yFrac: 0.90, amp: 36, freq: 1.9, speed: 0.29, color: 'rgba(205, 180, 119, 0.085)', glow: '#f3dfaa', w: 0.9, phase: 0.9, depth: 0.4 }
        ];
    strands = strandSpecs;
  };

  const drawLoomStrands = (t, scrollShift) => {
    const segs = 28;
    const dx = width / segs;
    for (let idx = 0; idx < strands.length; idx++) {
      const s = strands[idx];
      const baseY = height * s.yFrac + smoothY * 22 * s.depth - (scrollShift * 0.25 * s.depth) % 140;
      const evalY = (u) => {
        const w1 = Math.sin(u * Math.PI * s.freq + t * s.speed + s.phase) * s.amp;
        const w2 = Math.cos(u * Math.PI * (s.freq * 1.75) - t * (s.speed * 0.72) + s.phase * 1.4) * (s.amp * 0.36);
        const pull = Math.sin(u * Math.PI) * smoothX * 20 * s.depth;
        return baseY + w1 + w2 + pull;
      };

      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = i * dx;
        const y = evalY(u);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.w;
      ctx.stroke();

      // Travelling Nexus Energy Spark gliding along each Temporal Loom strand
      const sparkU = ((t * (0.055 + idx * 0.008) + idx * 0.21) % 1.24) - 0.12;
      if (sparkU > 0.01 && sparkU < 0.99) {
        const sx = sparkU * width;
        const sy = evalY(sparkU);
        const tailStart = Math.max(0, sparkU - 0.065);
        const g = ctx.createLinearGradient(tailStart * width, evalY(tailStart), sx, sy);
        g.addColorStop(0, 'rgba(205, 180, 119, 0)');
        g.addColorStop(1, s.glow);
        ctx.beginPath();
        for (let k = 0; k <= 8; k++) {
          const u = tailStart + (sparkU - tailStart) * (k / 8);
          if (k === 0) ctx.moveTo(u * width, evalY(u));
          else ctx.lineTo(u * width, evalY(u));
        }
        ctx.strokeStyle = g;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = s.w + 0.75;
        ctx.stroke();

        ctx.globalAlpha = 0.55;
        ctx.fillStyle = s.glow;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  const draw = now => {
    frame = 0;
    if (document.hidden || isCalmMode()) return;

    smoothX += (mouseNX - smoothX) * 0.04;
    smoothY += (mouseNY - smoothY) * 0.04;
    const scrollShift = (window.scrollY || 0) * 0.06;

    ctx.clearRect(0, 0, width, height);

    const t = now * 0.001;
    // Soft ambient temporal glow behind top-right + Loki emerald glow bottom-left
    const glowX = width * 0.82 + smoothX * 26;
    const glowY = height * 0.12 + smoothY * 18;
    const aura = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, Math.max(width * 0.38, 320));
    aura.addColorStop(0, 'rgba(205, 180, 119, 0.06)');
    aura.addColorStop(0.45, 'rgba(72, 146, 88, 0.038)');
    aura.addColorStop(1, 'rgba(3, 10, 7, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    const emX = width * 0.16 - smoothX * 22;
    const emY = height * 0.78 - smoothY * 16;
    const emAura = ctx.createRadialGradient(emX, emY, 10, emX, emY, Math.max(width * 0.32, 260));
    emAura.addColorStop(0, 'rgba(54, 198, 126, 0.055)');
    emAura.addColorStop(0.55, 'rgba(24, 96, 62, 0.024)');
    emAura.addColorStop(1, 'rgba(3, 10, 7, 0)');
    ctx.fillStyle = emAura;
    ctx.fillRect(0, 0, width, height);

    // Draw flowing Temporal Loom / Yggdrasil strands
    drawLoomStrands(t, scrollShift);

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
          ? `rgba(110, 238, 162, ${(twinkle * 0.52).toFixed(3)})`
          : p.tone === 'amber'
            ? `rgba(219, 161, 93, ${(twinkle * 0.55).toFixed(3)})`
            : `rgba(205, 180, 119, ${(twinkle * 0.62).toFixed(3)})`;

      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      if (p.layer > 0.85) {
        ctx.beginPath();
        ctx.arc(px, py, p.r * 3.4, 0, Math.PI * 2);
        ctx.fillStyle = p.tone === 'emerald'
          ? `rgba(92, 232, 148, ${(twinkle * 0.1).toFixed(3)})`
          : `rgba(205, 180, 119, ${(twinkle * 0.09).toFixed(3)})`;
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

/* 6. Global Loki Emerald & Brass Cursor Reticle (PC fine pointer only, 0% idle CPU) */
function initLokiCursor() {
  if (reducedMotion.matches || !finePointer.matches) return;

  const cursor = document.createElement('div');
  cursor.id = 'loki-cursor';
  cursor.className = 'loki-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<span class="loki-cursor-ring"></span><span class="loki-cursor-cross"></span><span class="loki-cursor-dot"></span>';
  document.body.appendChild(cursor);

  const ring = cursor.querySelector('.loki-cursor-ring');
  const cross = cursor.querySelector('.loki-cursor-cross');
  const dot = cursor.querySelector('.loki-cursor-dot');

  let tx = -100, ty = -100;
  let rx = -100, ry = -100;
  let visible = false;
  let raf = 0;

  const INTERACTIVE_SEL = 'a,button,select,input,summary,[role="button"],.mag-table tbody tr,.portal-visual-card,.seal';

  const tick = () => {
    raf = 0;
    if (!visible || isCalmMode()) return;
    const dx = tx - rx;
    const dy = ty - ry;
    rx += dx * 0.2;
    ry += dy * 0.2;
    const tStr = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    ring.style.transform = tStr;
    cross.style.transform = tStr;
    if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
      raf = requestAnimationFrame(tick);
    }
  };

  const syncCursorMode = target => {
    const isRadar = Boolean(target?.closest?.('#rrgCanvas'));
    const isInteractive = !isRadar && Boolean(target?.closest?.(INTERACTIVE_SEL));
    cursor.classList.toggle('is-radar', isRadar);
    cursor.classList.toggle('is-hovering', isInteractive);
  };

  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || isCalmMode()) {
      cursor.classList.remove('is-visible');
      visible = false;
      return;
    }
    tx = e.clientX;
    ty = e.clientY;
    dot.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    if (!visible) {
      rx = tx;
      ry = ty;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      cross.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      visible = true;
      cursor.classList.add('is-visible');
    }
    syncCursorMode(e.target);
    if (!raf) raf = requestAnimationFrame(tick);
  }, { passive: true });

  window.addEventListener('scroll', () => {
    if (!visible || isCalmMode()) return;
    syncCursorMode(document.elementFromPoint(tx, ty));
  }, { passive: true });

  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') cursor.classList.add('is-pressed');
  }, { passive: true });

  document.addEventListener('pointerup', () => {
    cursor.classList.remove('is-pressed');
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    visible = false;
    cursor.classList.remove('is-visible', 'is-hovering', 'is-radar', 'is-pressed');
  });

  const themeObs = new MutationObserver(() => {
    if (isCalmMode()) {
      visible = false;
      cursor.classList.remove('is-visible');
    }
  });
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

/* 7. Cinema-Grade 6-Stage TVA Amber-Orange Timedoor Page Transition (Full-Screen PC & Mobile) */
function initTimedoorTransition() {
  if (reducedMotion.matches) return;

  const overlay = document.createElement('div');
  overlay.id = 'tva-timedoor';
  overlay.className = 'tva-timedoor';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <div class="timedoor-ambient"></div>
    <div class="timedoor-slit"></div>
    <div class="timedoor-flare"></div>
    <div class="timedoor-frame">
      <div class="timedoor-haze"></div>
      <div class="timedoor-plasma"></div>
      <div class="timedoor-scan"></div>
      <div class="timedoor-rim"></div>
      <div class="timedoor-embers">
        <i></i><i></i><i></i><i></i><i></i>
        <i></i><i></i><i></i><i></i><i></i>
      </div>
    </div>
    <span class="timedoor-stamp">TVA // TIMEDOOR ACTIVE</span>`;
  document.body.appendChild(overlay);

  // Stage 6 Arrival: Seamless handoff from Frame-0 HTML bridge -> clear open Timedoor ->
  // vertical squash into center horizontal line -> left/right compress into pinpoint flare -> vanish!
  try {
    if (sessionStorage.getItem('tva_timedoor_arriving') === '1' || document.documentElement.dataset.timedoor === 'arriving') {
      sessionStorage.removeItem('tva_timedoor_arriving');
      // Mount pixel-identical hold overlay first, THEN remove Frame-0 bridge in the exact same tick (0ms gap!)
      overlay.classList.add('is-arriving-hold');
      void overlay.offsetWidth;
      delete document.documentElement.dataset.timedoor;

      let started = false;
      const runCollapse = () => {
        if (started) return;
        started = true;
        // Brief hold so the real destination screen sits visibly framed inside the open doorway before zipping shut
        setTimeout(() => {
          overlay.classList.remove('is-arriving-hold');
          void overlay.offsetWidth;
          overlay.classList.add('is-arriving');
          setTimeout(() => {
            overlay.classList.remove('is-arriving');
          }, 760);
        }, 110);
      };

      // Wait briefly until real destination content is painted (daily.html event, rs.html #dashboard unhide, or 450ms cap)
      const isDaily = Boolean(document.body.classList.contains('daily-body'));
      const rsDash = !isDaily ? document.getElementById('dashboard') : null;
      if (isDaily) {
        if (window.__TVA_PAGE_READY__) {
          requestAnimationFrame(runCollapse);
        } else {
          window.addEventListener('tva:page-ready', () => requestAnimationFrame(runCollapse), { once: true });
          setTimeout(runCollapse, 450);
        }
      } else if (rsDash && rsDash.hidden) {
        const mo = new MutationObserver(() => {
          if (!rsDash.hidden) {
            mo.disconnect();
            requestAnimationFrame(runCollapse);
          }
        });
        mo.observe(rsDash, { attributes: true, attributeFilter: ['hidden'] });
        setTimeout(() => { mo.disconnect(); runCollapse(); }, 450);
      } else {
        requestAnimationFrame(() => requestAnimationFrame(runCollapse));
      }
    }
  } catch (e) {}

  // Only clear Timedoor on BFCache back/forward restore (event.persisted === true),
  // NEVER on initial normal page load where pageshow fires right after DOMContentLoaded!
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    delete document.documentElement.dataset.timedoor;
    overlay.classList.remove('is-opening', 'is-arriving-hold', 'is-arriving');
  });

  let navigating = false;
  document.addEventListener('click', event => {
    if (navigating || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    if (link.target === '_blank' || link.hasAttribute('download')) return;
    const rawHref = link.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('javascript:')) return;

    let dest;
    try { dest = new URL(link.href, window.location.href); } catch (e) { return; }
    if (dest.origin !== window.location.origin) return;
    if (dest.pathname === window.location.pathname && dest.search === window.location.search) return;

    event.preventDefault();
    navigating = true;
    try { sessionStorage.setItem('tva_timedoor_arriving', '1'); } catch (e) {}
    // Warm destination HTML in browser cache during the 440ms opening animation for near-instant swap!
    try { fetch(dest.href, { credentials: 'same-origin' }).catch(() => {}); } catch (e) {}
    overlay.classList.remove('is-arriving-hold', 'is-arriving');
    void overlay.offsetWidth;
    overlay.classList.add('is-opening');
    // Navigate right as the opening Timedoor locks open at 100% — held seamlessly across page load by Frame-0 bridge!
    setTimeout(() => {
      window.location.href = dest.href;
    }, 440);
  });
}

/* 8. Time-Slipping Seal Easter Egg & Loki Crown Emerald Magic Flare */
function initTimeSlippingSeal() {
  const seal = document.querySelector('.seal');
  const header = document.querySelector('.site-header');
  const crown = document.querySelector('.brand-symbol');
  if (!seal || !header) return;

  seal.classList.add('is-interactive');
  seal.setAttribute('role', 'button');
  seal.setAttribute('tabindex', '0');
  seal.setAttribute('title', '點擊觸發時間溜滑（Time-Slipping）');
  seal.setAttribute('aria-label', '觸發時間溜滑彩蛋');

  let lastHoverAt = 0;
  let slipTimer = 0;
  let whisperEl = null;

  const showWhisper = (msg) => {
    if (!whisperEl) {
      whisperEl = document.createElement('div');
      whisperEl.className = 'timeslip-whisper';
      whisperEl.setAttribute('role', 'status');
      whisperEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(whisperEl);
    }
    whisperEl.textContent = msg;
    whisperEl.classList.add('visible');
    clearTimeout(whisperEl._hideT);
    whisperEl._hideT = setTimeout(() => whisperEl.classList.remove('visible'), 1800);
  };

  const triggerTimeSlip = (fromClick) => {
    if (reducedMotion.matches) return;
    clearTimeout(slipTimer);
    header.classList.remove('is-timeslipping');
    crown?.classList.remove('is-crown-charged');
    void header.offsetWidth; // restart keyframe cleanly
    header.classList.add('is-timeslipping');
    crown?.classList.add('is-crown-charged');

    // Expanding brass-emerald shockwave ring from seal
    const ripple = document.createElement('span');
    ripple.className = 'seal-ripple';
    seal.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);

    if (fromClick) {
      showWhisper('⚡ TIME-SLIPPING DETECTED // SACRED TIMELINE STABILIZED');
    }

    slipTimer = setTimeout(() => {
      header.classList.remove('is-timeslipping');
      crown?.classList.remove('is-crown-charged');
    }, 520);
  };

  seal.addEventListener('pointerenter', () => {
    if (isCalmMode()) return;
    const now = Date.now();
    if (now - lastHoverAt > 1800) {
      lastHoverAt = now;
      triggerTimeSlip(false);
    }
  });

  seal.addEventListener('click', () => triggerTimeSlip(true));
  seal.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerTimeSlip(true);
    }
  });
}

function boot() {
  initSacredTimeline();
  initNavIndicator();
  initCardTilt();
  initScrollReveal();
  initTemporalField();
  initLokiCursor();
  initTimedoorTransition();
  initTimeSlippingSeal();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
