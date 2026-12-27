(function () {
  const state = { particles: [], rafId: null, w: 0, h: 0, initialized: false, festivalId: 'dec_christmas', particleMode: 'christmas', festivalMeta: null };

  const FESTIVAL_SVGS = {
    jan_newyear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>',
    feb_union: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
    mar_tabaung: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2 5 4 4v3H6v-3l4-4 2-5z" fill="currentColor" fill-opacity="0.22"/><path d="M4 18h16M3 21h18M8 14v4M16 14v4M12 14v4"/></svg>',
    apr_thingyan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5C12 2.5 6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11.5-6-11.5z" fill="currentColor" fill-opacity="0.28"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/><path d="M18.5 4.5l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z" fill="#FACC15" stroke="none"/></svg>',
    may_kason: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3C7 5.5 4.5 10.5 6 15.5c1.5 2.5 4 3.5 6 3.5s4.5-1 6-3.5C19.5 10.5 17 5.5 12 3z" fill="currentColor" fill-opacity="0.22"/><path d="M12 3v18M12 10l-3.5-2M12 13l3.5-2"/></svg>',
    jun_monsoon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 15h11a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 7.2 6.2 4 4 0 0 0 6.5 15z" fill="currentColor" fill-opacity="0.22"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/></svg>',
    jul_waso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4c2.2 3.2 3 6.2 3 9a3 3 0 0 1-6 0c0-2.8.8-5.8 3-9z" fill="currentColor" fill-opacity="0.28"/><path d="M12 16C7.5 16 4 13.2 3 9.5c3.5.3 6.5 2 9 6.5z" fill="currentColor" fill-opacity="0.16"/><path d="M12 16c4.5 0 8-2.8 9-6.5-3.5.3-6.5 2-9 6.5z" fill="currentColor" fill-opacity="0.16"/><path d="M5 19.5h14"/></svg>',
    aug_esports: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4.5 13.5H11L10 22l9.5-12H13l0-8z"/></svg>',
    sep_midautumn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z" fill="currentColor" fill-opacity="0.26"/><path d="M17 4l.8 1.8L19.6 6.6l-1.8.8L17 9.2l-.8-1.8-1.8-.8 1.8-.8L17 4z" fill="#FDE047" stroke="none"/></svg>',
    oct_thadingyut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v3M8 5h8"/><rect x="6" y="5" width="12" height="12" rx="5.5" fill="currentColor" fill-opacity="0.30"/><path d="M12 5v12M8.5 17h7M12 17v4.5M9.5 19.5l-1 2M14.5 19.5l1 2"/></svg>',
    nov_tazaungdaing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5c-4.5 0-7.5 3.4-7.5 7.4 0 3.2 2.3 5.9 4.5 7.6h6c2.2-1.7 4.5-4.4 4.5-7.6 0-4-3-7.4-7.5-7.4z" fill="currentColor" fill-opacity="0.28"/><path d="M9.5 17.5h5v2.5a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-2.5z"/><path d="M12 2.5v15"/></svg>',
    dec_christmas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l1.1 2.2 2.4.4-1.7 1.7.4 2.4L12 8l-2.2 1.2.4-2.4-1.7-1.7 2.4-.4L12 2.5z" fill="#FACC15" stroke="none"/><path d="M12 7l5 6h-3l4 5.5H6L10 13H7l5-6z" fill="currentColor" fill-opacity="0.28"/><path d="M12 18.5V22M9.5 22h5"/></svg>',
  };

  const FESTIVAL_BADGES = {
    jan_newyear: '2027', feb_union: 'LOVE', mar_tabaung: 'တပေါင်း', apr_thingyan: 'သင်္ကြန်',
    may_kason: 'ကဆုန်', jun_monsoon: 'မိုးဦး', jul_waso: 'ဝါဆို', aug_esports: 'PRO',
    sep_midautumn: 'MOON', oct_thadingyut: 'သီတင်းကျွတ်', nov_tazaungdaing: 'မီးပုံးပျံ', dec_christmas: '2027',
  };

  function getFestivalSvg(id) { return FESTIVAL_SVGS[id] || FESTIVAL_SVGS.dec_christmas; }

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
    bg.id = 'tivoAuroraBg'; bg.className = 'tivo-aurora-bg'; bg.setAttribute('aria-hidden', 'true');
    bg.innerHTML = '<span class="tivo-aurora-orb orb-1"></span><span class="tivo-aurora-orb orb-2"></span><span class="tivo-aurora-orb orb-3"></span><span class="tivo-aurora-grid"></span>';
    document.body.prepend(bg);
  }

  function makeParticles(mode, w, h) {
    const count = mode === 'rain' ? Math.min(52, Math.max(24, Math.floor(w / 22))) : (mode === 'lanterns' || mode === 'balloons') ? Math.min(20, Math.max(10, Math.floor(w / 55))) : Math.min(34, Math.max(16, Math.floor(w / 34)));
    return Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * w, y: Math.random() * h, size: 0.72 + Math.random() * 0.9,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (mode === 'lanterns' || mode === 'balloons' || mode === 'fireworks' || mode === 'hearts') ? -(0.28 + Math.random() * 0.45) : (mode === 'rain' ? (4.2 + Math.random() * 3.0) : (0.38 + Math.random() * 0.65)),
      rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.03, phase: Math.random() * Math.PI * 2, ci: idx, kind: idx % 2,
    }));
  }

  function drawLantern(ctx, x, y, s, flicker, isBalloon) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    grad.addColorStop(0, `rgba(254, 240, 138, ${0.45 * flicker})`);
    grad.addColorStop(0.5, `rgba(249, 115, 22, ${0.22 * flicker})`);
    grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    if (isBalloon) ctx.ellipse(0, -2, 10, 13, 0, 0, Math.PI * 2);
    else if (ctx.roundRect) ctx.roundRect(-8, -10, 16, 20, 6);
    else ctx.rect(-8, -10, 16, 20);
    const bodyGrad = ctx.createLinearGradient(0, -12, 0, 12);
    bodyGrad.addColorStop(0, '#FEF08A'); bodyGrad.addColorStop(0.55, '#F97316'); bodyGrad.addColorStop(1, '#DC2626');
    ctx.fillStyle = bodyGrad; ctx.globalAlpha = 0.86 * flicker; ctx.fill();
    ctx.fillStyle = '#FACC15'; ctx.fillRect(-5, -12, 10, 2.5); ctx.fillRect(-4, 10, 8, 2.2);
    ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, 19); ctx.stroke();
    ctx.restore();
  }
  function drawSnowflake(ctx, x, y, r, rot, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = '#E0F2FE'; ctx.globalAlpha = alpha; ctx.lineWidth = 1.25;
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

  // CAPCUT-STYLE SEASONAL LOGO BADGE + BOTTOM NAV EMBLEM + FLOATING STICKER
  function renderCapCutSeasonalDecor(season) {
    if (!season || !season.name) return;
    if (document.body.classList.contains('auth-body-pro') || location.pathname.includes('admin') || location.pathname.includes('studio')) return;
    const svgIcon = getFestivalSvg(season.id);
    const badgeTxt = season.badge || FESTIVAL_BADGES[season.id] || '2027';
    const accent = season.accent || '#38BDF8';
    const accent2 = season.accent2 || '#FACC15';

    // 1. CapCut-style Seasonal App Logo Ribbon overlaid directly on bottom of Topbar Logo Icon!
    const shieldImg = document.querySelector('.topbar .brand-shield');
    if (shieldImg) {
      let frame = shieldImg.closest('.capcut-logo-frame');
      if (!frame) {
        frame = document.createElement('span');
        frame.className = 'capcut-logo-frame';
        shieldImg.parentNode.insertBefore(frame, shieldImg);
        frame.appendChild(shieldImg);
      }
      frame.style.setProperty('--fest-c1', accent);
      frame.style.setProperty('--fest-c2', accent2);
      let pill = frame.querySelector('.capcut-logo-badge');
      if (!pill) {
        pill = document.createElement('span');
        pill.className = 'capcut-logo-badge';
        frame.appendChild(pill);
      }
      pill.textContent = badgeTxt;
    }

    // 2. CapCut-style Seasonal Festival Ribbon with Glowing SVG Symbols
    const main = document.querySelector('main.page-container');
    if (main) {
      let bar = document.getElementById('tivoFestivalRibbon');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'tivoFestivalRibbon';
        bar.className = 'tivo-festival-ribbon';
        main.prepend(bar);
      }
      bar.style.setProperty('--fest-c1', accent);
      bar.style.setProperty('--fest-c2', accent2);
      bar.innerHTML = `<span class="fest-svg-badge" aria-hidden="true">${svgIcon}</span><span class="fest-name">${String(season.banner || season.name).replace(/</g, '&lt;')}</span><span class="fest-capcut-tag">${String(badgeTxt).replace(/</g, '&lt;')}</span>`;
    }

    // 3. Topbar Brand Seasonal Symbol Badge next to TIVO SHOP
    const brandMain = document.querySelector('.topbar .brand-text-main');
    if (brandMain) {
      let badge = document.getElementById('tivoTopbarFestSymbol');
      if (!badge) {
        badge = document.createElement('span');
        badge.id = 'tivoTopbarFestSymbol';
        badge.className = 'topbar-fest-symbol';
        brandMain.appendChild(badge);
      }
      badge.title = season.name || '';
      badge.innerHTML = svgIcon;
    }

    // 4. CapCut-style Bottom Nav Center Tab Seasonal Mini-Badge (like CapCut's "2027 AI Lab" icon!)
    const navItems = document.querySelectorAll('.mobile-bottom-nav .mbn-item');
    if (navItems.length >= 3) {
      const centerTab = navItems[2];
      centerTab.style.position = 'relative';
      let nBadge = centerTab.querySelector('.mbn-fest-badge');
      if (!nBadge) {
        nBadge = document.createElement('span');
        nBadge.className = 'mbn-fest-badge';
        centerTab.appendChild(nBadge);
      }
      nBadge.style.setProperty('--fest-c1', accent);
      nBadge.style.setProperty('--fest-c2', accent2);
      nBadge.textContent = badgeTxt.slice(0, 6);
    }

    // 5. Profile / Hero Decorative Seasonal Crest
    const heroCard = document.querySelector('.prof-hero-card, .hero-banner-card');
    if (heroCard) {
      let crest = document.getElementById('tivoHeroFestCrest');
      if (!crest) {
        crest = document.createElement('span');
        crest.id = 'tivoHeroFestCrest';
        crest.className = 'hero-fest-crest';
        crest.setAttribute('aria-hidden', 'true');
        heroCard.style.position = 'relative';
        heroCard.appendChild(crest);
      }
      crest.innerHTML = svgIcon;
    }

    // 6. CapCut-style Dismissible Floating Seasonal Sticker (bottom-left above nav so never collides with TIVO AI!)
    const dismissedKey = `tivo_fest_sticker_off_${season.id}`;
    if (sessionStorage.getItem(dismissedKey) !== '1') {
      let stk = document.getElementById('tivoCapCutSticker');
      if (!stk) {
        stk = document.createElement('div');
        stk.id = 'tivoCapCutSticker';
        stk.className = 'capcut-float-sticker';
        document.body.appendChild(stk);
      }
      stk.style.setProperty('--fest-c1', accent);
      stk.style.setProperty('--fest-c2', accent2);
      stk.innerHTML = `
        <button type="button" class="cfs-close" aria-label="Close">✕</button>
        <div class="cfs-body">
          <span class="cfs-ico">${svgIcon}</span>
          <strong class="cfs-txt">${String(badgeTxt).replace(/</g, '&lt;')}</strong>
        </div>`;
      stk.querySelector('.cfs-close').onclick = (e) => {
        e.stopPropagation();
        sessionStorage.setItem(dismissedKey, '1');
        stk.remove();
      };
      stk.querySelector('.cfs-body').onclick = () => {
        if (window.TCG?.showToast) window.TCG.showToast(`${season.banner || season.name}`);
      };
    }
  }

  function applyFestivalTheme(season) {
    if (!season) return;
    state.festivalId = season.id || 'dec_christmas';
    state.particleMode = season.particle || 'christmas';
    state.festivalMeta = season;
    document.documentElement.setAttribute('data-festival', state.festivalId);
    if (season.accent) document.documentElement.style.setProperty('--fest-accent', season.accent);
    if (season.accent2) document.documentElement.style.setProperty('--fest-accent-2', season.accent2);
    if (season.btnGrad) document.documentElement.style.setProperty('--fest-btn-grad', season.btnGrad);
    if (season.btnGlow) document.documentElement.style.setProperty('--fest-btn-glow', season.btnGlow);
    if (state.w && state.h) state.particles = makeParticles(state.particleMode, state.w, state.h);
    renderCapCutSeasonalDecor(season);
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

        if (mode === 'lanterns' || mode === 'balloons') drawLantern(ctx, p.x, p.y, p.size * 0.9, pulse, mode === 'balloons');
        else if (mode === 'thingyan') { if (p.kind === 0) drawWaterDrop(ctx, p.x, p.y, p.size * 0.95, 0.56 * pulse); else drawPetal(ctx, p.x, p.y, p.size, p.rot, '#FACC15', 0.68 * pulse); }
        else if (mode === 'christmas') { if (p.kind === 0) drawSnowflake(ctx, p.x, p.y, 4.5 + p.size * 3.6, p.rot, 0.62 * pulse); else drawStar(ctx, p.x, p.y, 4 + p.size * 2.6, p.rot, p.ci % 3 === 0 ? '#EF4444' : '#FACC15', 0.58 * pulse); }
        else if (mode === 'fireworks') drawStar(ctx, p.x, p.y, 4.5 + p.size * 3.5, p.rot, fwCols[p.ci % fwCols.length], 0.70 * pulse);
        else if (mode === 'hearts') drawHeart(ctx, p.x, p.y, p.size, 0.56 * pulse);
        else if (mode === 'blossom') drawPetal(ctx, p.x, p.y, p.size, p.rot, p.kind === 0 ? '#FDE047' : '#F59E0B', 0.60 * pulse);
        else if (mode === 'leaves') drawPetal(ctx, p.x, p.y, p.size * 1.1, p.rot, p.kind === 0 ? '#10B981' : '#34D399', 0.58 * pulse);
        else if (mode === 'rain') { ctx.save(); ctx.strokeStyle = '#7DD3FC'; ctx.globalAlpha = 0.36; ctx.lineWidth = 1.15; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 4, p.y + 13); ctx.stroke(); ctx.restore(); }
        else if (mode === 'lotus') drawPetal(ctx, p.x, p.y, p.size, p.rot, p.kind === 0 ? '#F472B6' : '#FDE047', 0.58 * pulse);
        else if (mode === 'stars') drawStar(ctx, p.x, p.y, 3.5 + p.size * 3, p.rot, p.kind === 0 ? '#FDE047' : '#A5B4FC', 0.65 * pulse);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, 1.5 + p.size * 1.6, 0, Math.PI * 2); ctx.fillStyle = p.kind === 0 ? '#38BDF8' : '#A855F7'; ctx.globalAlpha = 0.58 * pulse; ctx.fill(); }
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

  window.TIVO_MOTION = { initSeasonCanvas, applyFestivalTheme, getFestivalSvg, clashBurst };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { initRipples(); initSeasonCanvas(); });
  else { initRipples(); initSeasonCanvas(); }
})();
