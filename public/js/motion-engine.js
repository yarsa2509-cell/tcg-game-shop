(function () {
  const state = { season: 'winter', particles: [], rafId: null };

  // 1. Tactile Touch & Click Ripple Engine across ALL buttons & interactive cards
  function initRipples() {
    document.addEventListener('pointerdown', (e) => {
      const target = e.target.closest('.btn, .adm-btn, .game-card, .pkg-card, .wager-card, .hero-pick-card, .mode-chip, .lh-tab-btn, .mbn-item, .event-banner-card');
      if (!target || target.disabled) return;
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
      setTimeout(() => ripple.remove(), 620);
    }, { passive: true });
  }

  // 2. Interactive 3D Perspective Micro-Tilt on Esports Cards (Desktop & Pointer hover)
  function initCardTilt() {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.wager-card, .event-banner-card, .hero-pick-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -6;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 6;
      card.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    }, { passive: true });
    document.addEventListener('pointerout', (e) => {
      const card = e.target.closest('.wager-card, .event-banner-card, .hero-pick-card');
      if (card) card.style.transform = '';
    }, { passive: true });
  }

  // 3. Seasonal Live Ambient Canvas Particles (Lightweight & Theme-Aware)
  function initSeasonCanvas(seasonId = 'winter') {
    state.season = seasonId || 'winter';
    let canvas = document.getElementById('tivoSeasonCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'tivoSeasonCanvas';
      canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:0;opacity:0.42;';
      document.body.prepend(canvas);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(34, Math.max(16, Math.floor(window.innerWidth / 44)));
    state.particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.4 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * 0.55,
      vy: 0.35 + Math.random() * 0.75,
      a: 0.25 + Math.random() * 0.55,
    }));

    const palette = {
      winter: ['#7DD3FC', '#E0F2FE', '#38BDF8'],
      lunar: ['#FDE047', '#F59E0B', '#FB7185'],
      cyber: ['#C084FC', '#38BDF8', '#34D399'],
      blaze: ['#FB923C', '#FACC15', '#EF4444'],
    };

    if (state.rafId) cancelAnimationFrame(state.rafId);
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const colors = palette[state.season] || palette.winter;
      const rising = state.season === 'blaze' || state.season === 'lunar';
      state.particles.forEach((p, idx) => {
        p.x += p.vx;
        p.y += rising ? -p.vy : p.vy;
        if (p.y > canvas.height + 10) { p.y = -10; p.x = Math.random() * canvas.width; }
        if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = colors[idx % colors.length];
        ctx.globalAlpha = p.a;
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      state.rafId = requestAnimationFrame(draw);
    }
    draw();
  }

  // 4. Celebration Spark Burst (when creating or Auto-Joining a Wager!)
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
    document.addEventListener('DOMContentLoaded', () => { initRipples(); initCardTilt(); });
  } else {
    initRipples(); initCardTilt();
  }
})();
