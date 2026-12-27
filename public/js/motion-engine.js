(function () {
  const state = { particles: [], rafId: null, w: 0, h: 0, initialized: false };

  function initRipples() {
    document.addEventListener('pointerdown', (e) => {
      const target = e.target.closest('.btn, .adm-btn, .game-card, .pkg-card, .mode-chip, .lh-tab-btn, .mbn-item, .prof-menu-row');
      if (!target || target.disabled || target.tagName === 'LABEL' || target.querySelector('input[type="file"]')) return;
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 1.45;
      const ripple = document.createElement('span');
      ripple.className = 'tivo-touch-ripple';
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      const prevPos = getComputedStyle(target).position;
      if (prevPos === 'static') target.style.position = 'relative';
      target.style.overflow = 'hidden';
      target.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    }, { passive: true });
  }

  function initCardTilt() {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.wager-card, .hero-detail-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -5;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 5;
      card.style.transform = `perspective(760px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
    }, { passive: true });
    document.addEventListener('pointerout', (e) => {
      const card = e.target.closest('.wager-card, .hero-detail-card');
      if (card) card.style.transform = '';
    }, { passive: true });
  }

  function ensureAuroraLayer() {
    if (document.getElementById('tivoAuroraBg')) return;
    const bg = document.createElement('div');
    bg.id = 'tivoAuroraBg';
    bg.className = 'tivo-aurora-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<span class="tivo-aurora-orb orb-1"></span><span class="tivo-aurora-orb orb-2"></span><span class="tivo-aurora-orb orb-3"></span><span class="tivo-aurora-grid"></span>';
    document.body.prepend(bg);
  }

  function getThemePalette() {
    const th = document.documentElement.getAttribute('data-theme') || 'blue';
    if (th === 'gold') return { dots: ['#FDE047', '#F59E0B', '#FFFBEB'], line: 'rgba(250, 204, 21, 0.13)', glow: 'rgba(245, 158, 11, 0.55)' };
    if (th === 'light') return { dots: ['#2563EB', '#0EA5E9', '#6366F1'], line: 'rgba(37, 99, 235, 0.10)', glow: 'rgba(59, 130, 246, 0.35)' };
    return { dots: ['#38BDF8', '#818CF8', '#E0F2FE', '#60A5FA'], line: 'rgba(56, 189, 248, 0.13)', glow: 'rgba(56, 189, 248, 0.55)' };
  }

  function initSeasonCanvas() {
    ensureAuroraLayer();
    if (state.initialized) return;
    state.initialized = true;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let canvas = document.getElementById('tivoSeasonCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'tivoSeasonCanvas';
      canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:0;';
      document.body.prepend(canvas);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      state.w = window.innerWidth;
      state.h = window.innerHeight;
      canvas.width = Math.round(state.w * dpr);
      canvas.height = Math.round(state.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(36, Math.max(18, Math.floor(state.w / 38)));
    state.particles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * state.w,
      y: Math.random() * state.h,
      r: 1.1 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.36,
      vy: -0.18 - Math.random() * 0.32,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.015 + Math.random() * 0.02,
      ci: idx,
    }));

    function draw() {
      ctx.clearRect(0, 0, state.w, state.h);
      const pal = getThemePalette();
      const maxLinkDist = state.w < 520 ? 92 : 128;

      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.phase += p.twinkleSpeed;
        if (p.y < -12) { p.y = state.h + 12; p.x = Math.random() * state.w; }
        if (p.x < -12) p.x = state.w + 12;
        if (p.x > state.w + 12) p.x = -12;

        for (let j = i + 1; j < state.particles.length; j++) {
          const q = state.particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxLinkDist) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = pal.line;
            ctx.globalAlpha = (1 - dist / maxLinkDist) * 0.85;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }

        const alpha = 0.25 + (Math.sin(p.phase) * 0.5 + 0.5) * 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = pal.dots[p.ci % pal.dots.length];
        ctx.globalAlpha = alpha;
        ctx.fill();

        if (p.r > 2.2) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.8, 0, Math.PI * 2);
          ctx.fillStyle = pal.glow;
          ctx.globalAlpha = alpha * 0.16;
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      state.rafId = requestAnimationFrame(draw);
    }
    draw();
  }

  function clashBurst(x = window.innerWidth / 2, y = window.innerHeight / 2) {
    const colors = ['#38BDF8', '#FACC15', '#F43F5E', '#10B981', '#A855F7'];
    for (let i = 0; i < 20; i++) {
      const dot = document.createElement('div');
      dot.className = 'tivo-spark-burst';
      const angle = (Math.PI * 2 * i) / 20 + (Math.random() * 0.3);
      const dist = 48 + Math.random() * 88;
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      dot.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 750);
    }
  }

  window.TIVO_MOTION = { initSeasonCanvas, clashBurst };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { initRipples(); initCardTilt(); initSeasonCanvas(); });
  } else {
    initRipples(); initCardTilt(); initSeasonCanvas();
  }
})();
