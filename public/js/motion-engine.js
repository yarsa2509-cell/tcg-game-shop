(function () {
  const state = { particles: [], rafId: null, w: 0, h: 0, initialized: false, festivalId: 'dec_christmas', particleMode: 'christmas', festivalMeta: null };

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
      setTimeout(() => ripple.remove(), 550);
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

  function makeParticles(mode, w, h) {
    const count = mode === 'rain' ? Math.min(52, Math.max(24, Math.floor(w / 22))) : (mode === 'lanterns' || mode === 'balloons') ? Math.min(20, Math.max(10, Math.floor(w / 55))) : Math.min(34, Math.max(16, Math.floor(w / 34)));
    return Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * w, y: Math.random() * h, size: 0.7 + Math.random() * 0.9,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (mode === 'lanterns' || mode === 'balloons' || mode === 'fireworks' || mode === 'hearts') ? -(0.28 + Math.random() * 0.45) : (mode === 'rain' ? (4.2 + Math.random() * 3.0) : (0.38 + Math.random() * 0.65)),
      rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.03, phase: Math.random() * Math.PI * 2, ci: idx, kind: idx % 2,
    }));
  }

  function drawLantern(ctx, x, y, s, flicker, isBalloon) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    grad.addColorStop(0, `rgba(254, 240, 138, ${0.42 * flicker})`);
    grad.addColorStop(0.5, `rgba(249, 115, 22, ${0.20 * flicker})`);
    grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    if (isBalloon) ctx.ellipse(0, -2, 10, 13, 0, 0, Math.PI * 2);
    else if (ctx.roundRect) ctx.roundRect(-8, -10, 16, 20, 6);
    else ctx.rect(-8, -10, 16, 20);
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 12);
    bodyGrad.addColorStop(0, '#FEF08A'); bodyGrad.addColorStop(0.55, '#F97316'); bodyGrad.addColorStop(1, '#DC2626');
    ctx.fillStyle = bodyGrad; ctx.globalAlpha = 0.82 * flicker; ctx.fill();
    ctx.fillStyle = '#FACC15'; ctx.fillRect(-5, -12, 10, 2.5); ctx.fillRect(-4, 10, 8, 2.2);
    ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 19); ctx.stroke();
    ctx.restore();
  }
  function drawSnowflake(ctx, x, y, r, rot, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = '#E0F2FE'; ctx.globalAlpha = alpha; ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.stroke(); }
    ctx.restore();
  }
  function drawWaterDrop(ctx, x, y, s, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath();
    ctx.moveTo(0, -8); ctx.bezierCurveTo(6, 0, 6, 7, 0, 8); ctx.bezierCurveTo(-6, 7, -6, 0, 0, -8);
    ctx.fillStyle = '#38BDF8'; ctx.globalAlpha = alpha; ctx.fill(); ctx.restore();
  }
  function drawPetal(ctx, x, y, s, rot, color, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); ctx.beginPath();
    ctx.ellipse(0, 0, 6.5, 3.6, 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.fill(); ctx.restore();
  }
  function drawHeart(ctx, x, y, s, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.65, s * 0.65); ctx.beginPath();
    ctx.moveTo(0, 4); ctx.bezierCurveTo(0, 0, -8, 0, -8, 5); ctx.bezierCurveTo(-8, 10, 0, 14, 0, 17); ctx.bezierCurveTo(0, 14, 8, 10, 8, 5); ctx.bezierCurveTo(8, 0, 0, 0, 0, 4);
    ctx.fillStyle = '#FB7185'; ctx.globalAlpha = alpha; ctx.fill(); ctx.restore();
  }
  function drawStar(ctx, x, y, r, rot, color, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.beginPath();
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.moveTo(0, -r); ctx.lineTo(r * 0.25, -r * 0.25); ctx.lineTo(r, 0); ctx.lineTo(r * 0.25, r * 0.25); }
    ctx.fill(); ctx.restore();
  }

  function renderFestivalRibbon(season) {
    if (!season || !season.name) return;
    if (document.body.classList.contains('auth-body-pro') || location.pathname.includes('admin')) return;
    let bar = document.getElementById('tivoFestivalRibbon');
    const main = document.querySelector('main.page-container');
    if (!main) return;
    if (!bar) { bar = document.createElement('div'); bar.id = 'tivoFestivalRibbon'; bar.className = 'tivo-festival-ribbon'; main.prepend(bar); }
    bar.style.setProperty('--fest-c1', season.accent || '#38BDF8');
    bar.style.setProperty('--fest-c2', season.accent2 || '#FACC15');
    bar.innerHTML = `<span class="fest-dot"></span><span class="fest-name">${String(season.banner || season.name).replace(/</g, '&lt;')}</span>`;
  }

  function applyFestivalTheme(season) {
    if (!season) return;
    state.festivalId = season.id || 'dec_christmas';
    state.particleMode = season.particle || 'christmas';
    state.festivalMeta = season;
    document.documentElement.setAttribute('data-festival', state.festivalId);
    if (season.accent) document.documentElement.style.setProperty('--fest-accent', season.accent);
    if (season.accent2) document.documentElement.style.setProperty('--fest-accent-2', season.accent2);
    if (state.w && state.h) state.particles = makeParticles(state.particleMode, state.w, state.h);
    renderFestivalRibbon(season);
  }

  function initSeasonCanvas(seasonOrId) {
    ensureAuroraLayer();
    if (seasonOrId && typeof seasonOrId === 'object') applyFestivalTheme(seasonOrId);
    else if (typeof seasonOrId === 'string') state.festivalId = seasonOrId;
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
      state.w = window.innerWidth; state.h = window.innerHeight;
      canvas.width = Math.round(state.w * dpr); canvas.height = Math.round(state.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.particles = makeParticles(state.particleMode, state.w, state.h);
    }
    resize();
    window.addEventListener('resize', resize);

    function draw() {
      ctx.clearRect(0, 0, state.w, state.h);
      const mode = state.particleMode || 'christmas';
      const fwCols = ['#FACC15', '#38BDF8', '#F43F5E', '#10B981', '#C084FC'];
      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        p.phase += 0.025; p.rot += p.vrot;
        if (mode === 'rain') { p.x -= 1.2; p.y += p.vy; }
        else if (mode === 'lanterns' || mode === 'balloons' || mode === 'hearts') { p.x += Math.sin(p.phase * 0.7) * 0.35; p.y += p.vy; }
        else { p.x += p.vx + Math.sin(p.phase * 0.6) * 0.25; p.y += p.vy; }
        if (p.y < -30) { p.y = state.h + 26; p.x = Math.random() * state.w; }
        if (p.y > state.h + 30) { p.y = -26; p.x = Math.random() * state.w; }
        if (p.x < -30) p.x = state.w + 26;
        if (p.x > state.w + 30) p.x = -26;
        const pulse = 0.62 + 0.38 * Math.sin(p.phase);

        if (mode === 'lanterns' || mode === 'balloons') drawLantern(ctx, p.x, p.y, p.size * 0.85, pulse, mode === 'balloons');
        else if (mode === 'thingyan') { if (p.kind === 0) drawWaterDrop(ctx, p.x, p.y, p.size * 0.9, 0.52 * pulse); else drawPetal(ctx, p.x, p.y, p.size, p.rot, '#FACC15', 0.65 * pulse); }
        else if (mode === 'christmas') { if (p.kind === 0) drawSnowflake(ctx, p.x, p.y, 4.5 + p.size * 3.5, p.rot, 0.58 * pulse); else drawStar(ctx, p.x, p.y, 4 + p.size * 2.5, p.rot, p.ci % 3 === 0 ? '#EF4444' : '#FACC15', 0.55 * pulse); }
        else if (mode === 'fireworks') drawStar(ctx, p.x, p.y, 4.5 + p.size * 3.5, p.rot, fwCols[p.ci % fwCols.length], 0.68 * pulse);
        else if (mode === 'hearts') drawHeart(ctx, p.x, p.y, p.size, 0.52 * pulse);
        else if (mode === 'blossom') drawPetal(ctx, p.x, p.y, p.size, p.rot, p.kind === 0 ? '#FDE047' : '#F59E0B', 0.58 * pulse);
        else if (mode === 'leaves') drawPetal(ctx, p.x, p.y, p.size * 1.1, p.rot, p.kind === 0 ? '#10B981' : '#34D399', 0.55 * pulse);
        else if (mode === 'rain') { ctx.save(); ctx.strokeStyle = '#7DD3FC'; ctx.globalAlpha = 0.34; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 4, p.y + 13); ctx.stroke(); ctx.restore(); }
        else if (mode === 'lotus') drawPetal(ctx, p.x, p.y, p.size, p.rot, p.kind === 0 ? '#F472B6' : '#FDE047', 0.55 * pulse);
        else if (mode === 'stars') drawStar(ctx, p.x, p.y, 3.5 + p.size * 3, p.rot, p.kind === 0 ? '#FDE047' : '#A5B4FC', 0.62 * pulse);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, 1.5 + p.size * 1.6, 0, Math.PI * 2); ctx.fillStyle = p.kind === 0 ? '#38BDF8' : '#A855F7'; ctx.globalAlpha = 0.55 * pulse; ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      state.rafId = requestAnimationFrame(draw);
    }
    draw();
  }

  function clashBurst(x = window.innerWidth / 2, y = window.innerHeight / 2) {
    const colors = ['#38BDF8', '#FACC15', '#F43F5E', '#10B981', '#A855F7'];
    for (let i = 0; i < 18; i++) {
      const dot = document.createElement('div');
      dot.className = 'tivo-spark-burst';
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() * 0.3);
      const dist = 48 + Math.random() * 88;
      dot.style.left = `${x}px`; dot.style.top = `${y}px`; dot.style.background = colors[i % colors.length];
      dot.style.setProperty('--tx', `${Math.cos(angle) * dist}px`); dot.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 700);
    }
  }

  window.TIVO_MOTION = { initSeasonCanvas, applyFestivalTheme, clashBurst };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { initRipples(); initSeasonCanvas(); });
  else { initRipples(); initSeasonCanvas(); }
})();
