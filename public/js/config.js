(function () {
  if (new URLSearchParams(location.search).has('reset_cache')) {
    (async () => {
      try {
        if ('caches' in window) {
          const ks = await caches.keys();
          await Promise.all(ks.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch (_) {}
      const u = new URL(location.href);
      u.searchParams.delete('reset_cache');
      u.searchParams.set('_upd', String(Date.now()));
      location.replace(u.toString());
    })();
  }
})();
// TIVO_V210_EARLY_BOOT: Synchronous Install Prompt Capture + APK Deep-Link Token Handoff
window.__TIVO_INSTALL_PROMPT = window.__TIVO_INSTALL_PROMPT || null;
(function () {
  try {
    const sp = new URLSearchParams(location.search);
    const apkTok = sp.get('apk_token');
    if (apkTok && apkTok.length >= 16) {
      localStorage.setItem('tcg_auth_token', apkTok);
      sessionStorage.setItem('tivo_app_mode', '1');
      sp.delete('apk_token');
      const cleanQ = sp.toString();
      history.replaceState({}, '', location.pathname + (cleanQ ? '?' + cleanQ : '') + location.hash);
    }
    if (
      sp.get('source') === 'pwa' ||
      Boolean(window.Capacitor) ||
      Boolean(window.TivoAndroid) ||
      /TIVOApp\//i.test(navigator.userAgent || '') ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.navigator.standalone === true ||
      document.referrer.startsWith('android-app://')
    ) {
      sessionStorage.setItem('tivo_app_mode', '1');
    }
  } catch (_) {}

  if (!window.__TIVO_EARLY_INSTALL_HOOKED) {
    window.__TIVO_EARLY_INSTALL_HOOKED = true;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      window.__TIVO_INSTALL_PROMPT = e;
      if (window.TCG) window.TCG._deferredInstallPrompt = e;
      window.dispatchEvent(new CustomEvent('tivo:installready'));
    });
    window.addEventListener('appinstalled', () => {
      window.__TIVO_INSTALL_PROMPT = null;
      if (window.TCG) window.TCG._deferredInstallPrompt = null;
      try { localStorage.setItem('tivo_pwa_installed', '1'); } catch (_) {}
      document.getElementById('storeInstallBanner')?.remove();
      document.getElementById('openInstallAppBtn')?.remove();
      if (window.TCG?.showToast) window.TCG.showToast('TIVO SHOP ကို ဖုန်းထဲ ထည့်သွင်းပြီးပါပြီ ✓');
    });
    if ('serviceWorker' in navigator) {
      // Register once without calling reg.update() on normal loads -> ZERO silent auto-update!
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!sessionStorage.getItem('tivo_sw_reloaded_431')) { sessionStorage.setItem('tivo_sw_reloaded_431', '1'); location.reload(); } });
    navigator.serviceWorker.register('/sw.js').then((reg) => {
        if (window.TCG) window.TCG._waitingSwReg = reg;
      }).catch(() => {});
    }
  }
})();
window.TCG_API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
window.TCG = {
  api(p) { return `${window.TCG_API_BASE}${p}`; },
  getToken() { return localStorage.getItem('tcg_auth_token') || ''; },
  authHeaders(extra = {}) {
    const tok = this.getToken();
    return { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...extra };
  },
  setSession(token, user) {
    if (token) localStorage.setItem('tcg_auth_token', token);
    if (user) localStorage.setItem('tcg_user_profile', JSON.stringify(user));
  },
  async clearSession() {
    try { if (this.getToken()) await fetch(this.api('/api/auth/logout'), { method: 'POST', headers: this.authHeaders() }); } catch (_) {}
    try { window.google?.accounts?.id?.disableAutoSelect(); } catch (_) {}
    localStorage.removeItem('tcg_auth_token');
    localStorage.removeItem('tcg_user_profile');
  },
  async syncAuthSession() {
    const tok = this.getToken();
    if (!tok) return null;
    try {
      const r = await fetch(this.api('/api/auth/me'), { headers: this.authHeaders() });
      if (r.ok) { const d = await r.json(); if (d.ok && d.user) { localStorage.setItem('tcg_user_profile', JSON.stringify(d.user)); return d.user; } }
      if (r.status === 401) { localStorage.removeItem('tcg_auth_token'); localStorage.removeItem('tcg_user_profile'); return null; }
    } catch (_) {}
    return this.getUser().isLoggedIn ? this.getUser() : null;
  },
  getUser() {
    try { const s = JSON.parse(localStorage.getItem('tcg_user_profile') || 'null'); if (s && s.userId && this.getToken()) return { ...s, isLoggedIn: true }; } catch (_) {}
    return { userId: '', name: '', avatar: '/assets/images/tivo-logo.png?v=450', isLoggedIn: false };
  },
  saveUser(p) {
    localStorage.setItem('tcg_user_profile', JSON.stringify(p));
    const av = document.getElementById('headerUserAvatar');
    const nm = document.getElementById('headerUserName');
    if (av && p?.avatar) av.src = p.avatar.startsWith('data:') ? p.avatar : `${p.avatar}${p.avatar.includes('?') ? '&' : '?'}t=${Date.now()}`;
    if (nm && p?.name) nm.textContent = p.name;
  },
  getTheme() {
    const s = localStorage.getItem('tcg_theme');
    if (s && ['light', 'blue', 'gold'].includes(s)) return s;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'blue';
  },
  setTheme(theme) {
    const t = ['light', 'blue', 'gold'].includes(theme) ? theme : 'blue';
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('tcg_theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#FFFFFF' : t === 'gold' ? '#090A0F' : '#060B16');
    document.querySelectorAll('[data-theme-btn]').forEach((b) => b.classList.toggle('active', b.dataset.themeBtn === t));
    window.dispatchEvent(new CustomEvent('tivo:themechange', { detail: { theme: t } }));
  },
  escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
  tgHref(handleOrUrl) {
    const v = String(handleOrUrl || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    return `https://t.me/${v.replace(/^@+/, '')}`;
  },
  linkify(text) {
    const safe = this.escapeHtml(String(text || '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/^\s*#{1,6}\s+/gm, '').replace(/\*/g, ''));
    const tokens = [];
    // 1. Custom hidden-URL links: [Custom Text](https://...) -> shows ONLY custom text in vibrant blue!
    let out = safe.replace(/\[([^\]]{1,80})\]\((https?:\/\/[^\s)]+|t\.me\/[^\s)]+|\/[^\s)]*)\)/gi, (_, lbl, rawUrl) => {
      const isInternal = rawUrl.startsWith('/');
      const href = isInternal ? rawUrl : (/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
      const idx = tokens.length;
      tokens.push(`<a href="${href}" ${isInternal ? '' : 'target="_blank" rel="noopener"'} class="tivo-custom-link-btn">${lbl}${isInternal ? ' →' : ' ↗'}</a>`);
      return `__TIVO_LNK_${idx}__`;
    });
    // 2. Bare URLs -> vibrant blue clickable links
    out = out.replace(/(https?:\/\/[^\s<)]+)/gi, (u) => {
      const idx = tokens.length;
      tokens.push(`<a href="${u}" target="_blank" rel="noopener" class="tivo-blue-link">${u} ↗</a>`);
      return `__TIVO_LNK_${idx}__`;
    });
    // 3. Telegram @username -> vibrant blue direct Telegram link
    out = out.replace(/(^|[\s(])@([a-zA-Z0-9_]{4,32})\b/g, (m, pre, user) => {
      const idx = tokens.length;
      tokens.push(`${pre}<a href="https://t.me/${user}" target="_blank" rel="noopener" class="tivo-blue-link">@${user} ↗</a>`);
      return `__TIVO_LNK_${idx}__`;
    });
    return out.replace(/__TIVO_LNK_(\d+)__/g, (_, i) => tokens[Number(i)] || '');
  },
  formatAiMarkdown(text) {
    let html = this.linkify(text || '');
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/`([^`\n]+)`/g, '<code style="background:rgba(59,130,246,0.16);padding:1px 5px;border-radius:5px;font-size:11.5px;">$1</code>');
    return html;
  },
  renderCompactGallery(images = [], videos = [], fallbackPoster = '') {
    const imgs = (Array.isArray(images) ? images : []).filter(Boolean);
    if (!imgs.length && fallbackPoster) imgs.push(fallbackPoster);
    const vids = (Array.isArray(videos) ? videos : []).filter(Boolean);
    if (!imgs.length && !vids.length) return '';
    const galId = `gal-${Math.random().toString(36).slice(2, 9)}`;
    window._tivoGalleries = window._tivoGalleries || {};
    window._tivoGalleries[galId] = { images: imgs, videos: vids };
    let html = '';
    if (imgs.length === 1) {
      html += `<div class="fb-media-single" onclick="window.TCG.openLightbox('${galId}',0)"><img src="${this.escapeHtml(imgs[0])}" loading="lazy" onerror="this.parentElement.style.display='none'" alt="Photo" /><span class="fb-media-zoom-pill">အပြည့်ကြည့်မည်</span></div>`;
    } else if (imgs.length === 2) {
      html += `<div class="fb-media-grid fb-g2">${imgs.map((u, idx) => `<button type="button" class="fb-tile" onclick="window.TCG.openLightbox('${galId}',${idx})"><img src="${this.escapeHtml(u)}" loading="lazy" alt="Photo ${idx + 1}" /></button>`).join('')}</div>`;
    } else if (imgs.length === 3) {
      html += `<div class="fb-media-grid fb-g3">${imgs.map((u, idx) => `<button type="button" class="fb-tile ${idx === 0 ? 'fb-tile-wide' : ''}" onclick="window.TCG.openLightbox('${galId}',${idx})"><img src="${this.escapeHtml(u)}" loading="lazy" alt="Photo ${idx + 1}" /></button>`).join('')}</div>`;
    } else if (imgs.length >= 4) {
      const show = imgs.slice(0, 4);
      const extra = imgs.length - 4;
      html += `<div class="fb-media-grid fb-g4">${show.map((u, idx) => `<button type="button" class="fb-tile" onclick="window.TCG.openLightbox('${galId}',${idx})"><img src="${this.escapeHtml(u)}" loading="lazy" alt="Photo ${idx + 1}" />${idx === 3 && extra > 0 ? `<span class="fb-more-overlay">+${extra}</span>` : ''}</button>`).join('')}</div>`;
    }
    if (vids.length) {
      html += `<div class="fb-video-stack">${vids.map((v, i) => `<div class="fb-video-card"><video src="${this.escapeHtml(v)}" controls playsinline preload="metadata" class="fb-inline-vid"></video><div class="fb-video-bar"><span>ဗီဒီယို ${i + 1}${vids.length > 1 ? ` / ${vids.length}` : ''}</span><button type="button" class="btn btn-ghost btn-sm" style="padding:4px 10px;font-size:11px;" onclick="window.TCG.openVideoModal('${this.escapeHtml(v)}')">အပြည့်ကြည့်မည် ↗</button></div></div>`).join('')}</div>`;
    }
    return html;
  },
  openLightbox(galId, startIdx = 0) {
    const entry = window._tivoGalleries && window._tivoGalleries[galId];
    const imgs = Array.isArray(entry) ? entry : (entry?.images || []);
    if (!imgs.length) return;
    let cur = Math.max(0, Math.min(imgs.length - 1, Number(startIdx) || 0));
    let touchStartX = 0;
    let ov = document.getElementById('tivoLightboxModal');
    if (!ov) { ov = document.createElement('div'); ov.id = 'tivoLightboxModal'; ov.className = 'sheet-overlay fb-lightbox-overlay'; ov.style.zIndex = '999'; document.body.appendChild(ov); }
    const draw = () => {
      ov.innerHTML = `<div class="fb-lightbox-shell">
        <div class="fb-lb-topbar">
          <strong style="font-size:13.5px;color:#F8FAFC;">ပုံ ${cur + 1} / ${imgs.length}</strong>
          <div style="display:flex;gap:8px;align-items:center;">
            <a href="${this.escapeHtml(imgs[cur])}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="color:#E2E8F0;text-decoration:none;padding:5px 10px;font-size:11.5px;">မူရင်းပုံ ↗</a>
            <button type="button" class="btn btn-ghost btn-sm" id="lbCloseBtn" style="color:#FFF;padding:5px 10px;">✕</button>
          </div>
        </div>
        <div class="fb-lb-stage" id="lbStage">
          ${imgs.length > 1 ? '<button type="button" class="fb-lb-arrow left" id="lbPrevBtn" aria-label="Previous">‹</button>' : ''}
          <img src="${this.escapeHtml(imgs[cur])}" class="fb-lb-img" alt="Full Photo" />
          ${imgs.length > 1 ? '<button type="button" class="fb-lb-arrow right" id="lbNextBtn" aria-label="Next">›</button>' : ''}
        </div>
        ${imgs.length > 1 ? `<div class="fb-lb-thumbs">${imgs.map((u, idx) => `<button type="button" class="fb-lb-thumb ${idx === cur ? 'active' : ''}" data-idx="${idx}"><img src="${this.escapeHtml(u)}" alt="" /></button>`).join('')}</div>` : ''}
      </div>`;
      ov.querySelector('#lbCloseBtn').onclick = () => ov.classList.remove('open');
      ov.querySelector('#lbPrevBtn')?.addEventListener('click', (e) => { e.stopPropagation(); cur = (cur - 1 + imgs.length) % imgs.length; draw(); });
      ov.querySelector('#lbNextBtn')?.addEventListener('click', (e) => { e.stopPropagation(); cur = (cur + 1) % imgs.length; draw(); });
      ov.querySelectorAll('.fb-lb-thumb').forEach((b) => { b.onclick = () => { cur = Number(b.dataset.idx); draw(); }; });
      const stage = ov.querySelector('#lbStage');
      stage.ontouchstart = (e) => { touchStartX = e.touches?.[0]?.clientX || 0; };
      stage.ontouchend = (e) => { const dx = (e.changedTouches?.[0]?.clientX || 0) - touchStartX; if (Math.abs(dx) > 45 && imgs.length > 1) { cur = dx < 0 ? (cur + 1) % imgs.length : (cur - 1 + imgs.length) % imgs.length; draw(); } };
      ov.onclick = (e) => { if (e.target === ov || e.target === stage) ov.classList.remove('open'); };
    };
    draw();
    ov.classList.add('open');
  },
  openVideoModal(videoUrl) {
    if (!videoUrl) return;
    let ov = document.getElementById('tivoVideoModal');
    if (!ov) { ov = document.createElement('div'); ov.id = 'tivoVideoModal'; ov.className = 'sheet-overlay fb-lightbox-overlay'; ov.style.zIndex = '999'; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="fb-lightbox-shell">
      <div class="fb-lb-topbar"><strong style="font-size:13.5px;color:#F8FAFC;">ဗီဒီယို အပြည့်ကြည့်ရန်</strong><button type="button" class="btn btn-ghost btn-sm" id="vmCloseBtn" style="color:#FFF;padding:5px 10px;">✕</button></div>
      <div class="fb-lb-stage"><video src="${this.escapeHtml(videoUrl)}" controls autoplay playsinline style="width:100%;max-width:920px;max-height:80dvh;border-radius:12px;background:#000;"></video></div>
    </div>`;
    const close = () => { const v = ov.querySelector('video'); if (v) { v.pause(); v.src = ''; } ov.classList.remove('open'); };
    ov.querySelector('#vmCloseBtn').onclick = close;
    ov.onclick = (e) => { if (e.target === ov) close(); };
    ov.classList.add('open');
  },

  compressImageFile(file, maxW = 1280) {
    return new Promise((resolve) => {
      if (!file || !file.type.startsWith('image/')) return resolve('');
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxW / (img.width || maxW));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.84));
        };
        img.onerror = () => resolve(reader.result);
        img.src = reader.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  },
  enhanceImageInput(input) {
    if (!input || input.dataset.tivoEnhanced || input.dataset.noDropzone === '1' || input.id === 'avatarInput' || input.closest('.avatar-camera-wrap') || input.closest('label')) return;
    if (input.style.display === 'none') return;
    const acc = String(input.getAttribute('accept') || '').toLowerCase();
    const isImg = acc.includes('image');
    const isVid = acc.includes('video');
    if (!isImg && !isVid) return;
    input.dataset.tivoEnhanced = '1';

    const wrap = document.createElement('div');
    wrap.className = 'tivo-upload-wrap';

    // Real native <label> + full-surface transparent <input type="file"> overlay (works 100% on Android Chrome, iOS & Android APK!)
    const dropLabel = document.createElement('label');
    dropLabel.className = 'tivo-upload-drop';
    dropLabel.innerHTML = isVid
      ? `<svg class="ui-ico" viewBox="0 0 24 24"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg><span class="tivo-upload-lbl">${input.multiple ? 'ဗီဒီယိုများ ရွေးချယ်ရန် နှိပ်ပါ' : 'ဗီဒီယို ရွေးချယ်ရန် နှိပ်ပါ'}</span>`
      : `<svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><span class="tivo-upload-lbl">${input.multiple ? 'ပုံများ ရွေးချယ်ရန် နှိပ်ပါ' : 'ပုံရွေးချယ်ရန် နှိပ်ပါ'}</span>`;

    const previewBox = document.createElement('div');
    previewBox.className = 'tivo-upload-preview';
    previewBox.style.display = 'none';
    previewBox.innerHTML = isVid
      ? `<div class="tivo-up-vid-ico"><svg class="ui-ico" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg></div><div class="tivo-up-meta"><div class="tivo-up-fname"></div><div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="btn btn-danger btn-sm tivo-up-rm" style="padding:4px 9px;font-size:11px;white-space:nowrap;">ဖျက်မည်</button></div></div>`
      : `<img class="tivo-up-thumb" alt="Preview" /><div class="tivo-up-meta"><div class="tivo-up-fname"></div><div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="btn btn-danger btn-sm tivo-up-rm" style="padding:4px 9px;font-size:11px;white-space:nowrap;">ဖျက်မည်</button></div></div>`;

    input.parentNode.insertBefore(wrap, input);
    input.classList.add('tivo-native-file-overlay');
    dropLabel.appendChild(input);
    wrap.appendChild(dropLabel);
    wrap.appendChild(previewBox);

    const thumb = previewBox.querySelector('.tivo-up-thumb');
    const fname = previewBox.querySelector('.tivo-up-fname');
    if (thumb) thumb.onclick = () => { if (thumb.src) window.open(thumb.src, '_blank'); };
    previewBox.querySelector('.tivo-up-rm').onclick = () => {
      input.value = '';
      previewBox.style.display = 'none';
      const lblSpan = dropLabel.querySelector('.tivo-upload-lbl');
      if (lblSpan) lblSpan.textContent = isVid ? (input.multiple ? 'ဗီဒီယိုများ ရွေးချယ်ရန် နှိပ်ပါ' : 'ဗီဒီယို ရွေးချယ်ရန် နှိပ်ပါ') : (input.multiple ? 'ပုံများ ရွေးချယ်ရန် နှိပ်ပါ' : 'ပုံရွေးချယ်ရန် နှိပ်ပါ');
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    input.addEventListener('change', () => {
      const files = [...(input.files || [])];
      if (!files.length) {
        previewBox.style.display = 'none';
        return;
      }
      if (isVid) {
        const names = files.map((f) => `${f.name} (${(f.size / (1024 * 1024)).toFixed(1)} MB)`).join(' • ');
        fname.textContent = names;
        const lblSpan = dropLabel.querySelector('.tivo-upload-lbl');
        if (lblSpan) lblSpan.textContent = `ဗီဒီယို ${files.length} ဖိုင် ရွေးပြီး (ထပ်ပြောင်းရန် နှိပ်ပါ)`;
        previewBox.style.display = 'flex';
      } else {
        const f = files[0];
        const reader = new FileReader();
        reader.onload = () => {
          if (thumb) thumb.src = reader.result;
          fname.textContent = files.length > 1 ? `${files.length} ပုံ ရွေးချယ်ပြီး` : `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`;
          previewBox.style.display = 'flex';
          const lblSpan = dropLabel.querySelector('.tivo-upload-lbl');
          if (lblSpan) lblSpan.textContent = 'ပုံပြောင်းရန် ထပ်နှိပ်ပါ';
        };
        reader.readAsDataURL(f);
      }
    });
  },
  enhanceVideoInput(input) {
    return this.enhanceImageInput(input);
  },
  enhanceAllImageInputs(root = document) {
    root.querySelectorAll('input[type="file"]').forEach((el) => this.enhanceImageInput(el));
  },
  cleanPublicText(s, fb = '') { return String(s || '').replace(/https?:\/\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim() || fb; },
  timeAgo(iso) {
    if (!iso) return '';
    const d = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    return d < 60 ? `${d}s` : d < 3600 ? `${Math.floor(d / 60)}m` : d < 86400 ? `${Math.floor(d / 3600)}h` : `${Math.floor(d / 86400)}d`;
  },
  fileToBase64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); },
  showToast(msg, tone = 'info') {
    let el = document.getElementById('t4Toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 't4Toast';
      el.className = 't4-toast t4-toast-pro';
      document.body.appendChild(el);
    }
    const clean = String(msg || '').replace(/✓/g, '').trim();
    const isErr = tone === 'error' || /(မမှန်|မအောင်မြင်|မရှိပါ|error|fail|ပိတ်ထား)/i.test(clean);
    const ico = isErr
      ? '<svg class="t4-toast-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
      : '<svg class="t4-toast-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
    el.className = `t4-toast t4-toast-pro ${isErr ? 'is-err' : 'is-ok'} is-visible`;
    el.innerHTML = `${ico}<span class="t4-toast-txt">${this.escapeHtml(clean)}</span>`;
    clearTimeout(window.__t4ToastTimer);
    window.__t4ToastTimer = setTimeout(() => { el.classList.remove('is-visible'); }, 3400);
  },

  getLocalizedNotif(n) {
    const lang = window.TCG_I18N ? window.TCG_I18N.detectLang() : 'en';
    const tr = n?.translations?.[lang] || n?.translations?.en || null;
    return {
      title: String(tr?.title || n?.title || 'TIVO SHOP'),
      body: String(tr?.body || n?.body || ''),
    };
  },
  showAppNotificationBanner(entry) {
    if (!entry) return;
    const loc = this.getLocalizedNotif(entry);
    let el = document.getElementById('tivoOsNotifBanner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tivoOsNotifBanner';
      el.className = 'tivo-os-notif';
      document.body.appendChild(el);
    }
    const targetUrl = entry.externalUrl || entry.url || '/';
    el.innerHTML = `
      <a class="tivo-os-notif-link" href="${this.escapeHtml(targetUrl)}" ${entry.externalUrl ? 'target="_blank" rel="noopener"' : ''}>
        <img src="/assets/images/icon-192.png?v=450" class="tivo-os-notif-ico" alt="TIVO" />
        <div class="tivo-os-notif-body">
          <div class="tivo-os-notif-head">
            <strong>${this.escapeHtml(loc.title)}</strong>
            <span>Now</span>
          </div>
          <p>${this.escapeHtml(loc.body)}</p>
        </div>
      </a>
      <button type="button" class="tivo-os-notif-close" aria-label="Dismiss"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
    el.querySelector('.tivo-os-notif-close')?.addEventListener('click', () => el.classList.remove('is-open'));
    requestAnimationFrame(() => el.classList.add('is-open'));
    clearTimeout(window.__tivoOsNotifTmr);
    window.__tivoOsNotifTmr = setTimeout(() => el.classList.remove('is-open'), 5200);
  },
  getBadgeHtml({ userVerified = false, studioVerified = false, isOfficial = false } = {}) {
    if (isOfficial || studioVerified) {
      return '<span class="tivo-creator-tick" title="TIVO STUDIO Official Creator Verified"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8l2.5 2.4 3.4-.5.9 3.3 3 1.7-1 3.3 1 3.3-3 1.7-.9 3.3-3.4-.5L12 22.2l-2.5-2.4-3.4.5-.9-3.3-3-1.7 1-3.3-1-3.3 3-1.7.9-3.3 3.4.5L12 1.8z"/><path fill="#070B14" d="M10.8 15.6l-3-3 1.3-1.3 1.7 1.7 4.1-4.1 1.3 1.3-5.4 5.4z"/></svg></span>';
    }
    if (userVerified) {
      return '<span class="tivo-blue-tick" title="TIVO SHOP Verified User"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-.9 3.1.9 3.1-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6.9-3.1-.9-3.1 2.8-1.6.9-3.1 3.2.3L12 2zm-1.2 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.8-1.8-1.4 1.4 3.2 3.2z"/></svg></span>';
    }
    return '';
  },
  openStudioDownloadGuideModal() {
    let ov = document.getElementById('tivoStudioGuideModal');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'tivoStudioGuideModal';
      ov.className = 'sheet-overlay';
      ov.style.zIndex = '960';
      document.body.appendChild(ov);
    }
    ov.innerHTML = `<div class="sheet-box" style="max-width:480px;max-height:90dvh;overflow-y:auto;">
      <div class="section-head sheet-sticky-head">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <img src="/assets/images/studio-logo.png?v=450" style="width:40px;height:40px;border-radius:11px;flex-shrink:0;" alt="TIVO STUDIO" />
          <div style="min-width:0;">
            <strong class="section-label" style="display:block;">TIVO STUDIO App ဒေါင်းလုဒ်နှင့် လမ်းညွှန်</strong>
            <div style="font-size:11.5px;color:var(--text-secondary);">Official Live Broadcaster &amp; Esports Studio</div>
          </div>
        </div>
        <button type="button" id="closeStudioGuideBtn" class="btn btn-ghost btn-sm" aria-label="Close"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>

      <div style="padding:12px;border-radius:13px;background:var(--bg-card);border:1px solid var(--border-strong);margin-bottom:12px;">
        <div style="font-size:12.5px;color:var(--text-primary);font-weight:800;margin-bottom:4px;">TIVO STUDIO Android APK ဖြင့် ရရှိမည့် အစွမ်းအစများ</div>
        <div style="font-size:12px;color:var(--text-secondary);line-height:1.6;">
          • TikTok / YouTube / Facebook လို စခရင်အပြည့် HD Live လွှင့်နိုင်ခြင်း<br/>
          • MLBB / PUBG ဂိမ်းထဲထွက်ဆော့ရင်း ဖုန်းအပြင်စခရင် + ဂိမ်းအတွင်းအသံ သီးသန့်ဖမ်းလွှင့်ခြင်း<br/>
          • ဖုန်း ၂ လုံး ချိတ်လွှင့်ခြင်း၊ ကင်မရာနောက်ခံဖျက်/Blur နှင့် ဂိမ်းပေါ် Floating CM ဖတ်ခြင်း
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:11px;">
          <a id="sgModalApkBtn" href="/api/studio-apk" class="btn btn-primary btn-sm" style="flex:1;min-width:155px;text-decoration:none;justify-content:center;">
            <svg class="ui-ico" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span id="sgModalApkTxt">TIVO-STUDIO.apk ဒေါင်းမည်</span>
          </a>
          <a href="/studio.html" class="btn btn-ghost btn-sm" style="flex:1;min-width:140px;text-decoration:none;justify-content:center;">Web Studio ဖွင့်မည်</a>
        </div>
      </div>

      <div class="sg-steps-list">
        <div class="sg-step"><span class="sg-num">1</span><div><strong>APK ဒေါင်းလုဒ်ဆွဲ၍ ထည့်သွင်းပါ</strong><p>အပေါ်ပါ TIVO-STUDIO.apk ကို ဒေါင်းလုဒ်ဆွဲပြီး ဖုန်း Settings တွင် "Install unknown apps" ခွင့်ပြုကာ Install လုပ်ပါ။</p></div></div>
        <div class="sg-step"><span class="sg-num">2</span><div><strong>အကောင့်ဝင်ရောက်ပါ</strong><p>TIVO STUDIO ဖွင့်ပြီး သီးသန့် Creator အကောင့် (English ID: ST-XXXXXX) ကို Email/Password သို့မဟုတ် Google (Gmail) ဖြင့် ဖွင့်ဝင်ပါ။</p></div></div>
        <div class="sg-step"><span class="sg-num">3</span><div><strong>ကင်မရာ / ဂိမ်းစခရင် / ဖုန်း ၂ လုံး ချိတ်ပါ</strong><p>Sources စခရင်တွင် ရှေ့/နောက် HD ကင်မရာ၊ နောက်ခံ Blur/Chroma Key နှင့် ဖုန်းအပြင်စခရင် (သို့) Phone 2 Pair Code ချိတ်ဆက်ပါ။</p></div></div>
        <div class="sg-step"><span class="sg-num">4</span><div><strong>စခရင်အပြည့် HD Live စတင်လွှင့်ပါ</strong><p>Live စခရင်တွင် "HD Live စမည်" နှိပ်ပြီး စခရင်အပြည့် Mode နှင့် Floating CM ဖြင့် မှတ်ချက်များဖတ်ကာ တိုက်ရိုက်လွှင့်နိုင်ပါပြီ။</p></div></div>
      </div>
    </div>`;
    ov.classList.add('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
    ov.querySelector('#closeStudioGuideBtn')?.addEventListener('click', () => ov.classList.remove('open'));
    fetch(this.api('/api/studio-apk/status'), { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      const tEl = ov.querySelector('#sgModalApkTxt');
      if (tEl && d?.available && d.sizeMb) tEl.textContent = `TIVO-STUDIO.apk (${d.sizeMb} MB)`;
    }).catch(() => {});
  },
  async _downloadAdFileWithProgress(url, fileName, btnEl, progBarEl, pctEl) {
    if (!url || !btnEl) return;
    if (btnEl.dataset.busy === '1') return;
    btnEl.dataset.busy = '1';
    const origHtml = btnEl.innerHTML;
    try {
      if (progBarEl) progBarEl.parentElement.style.display = 'block';
      btnEl.innerHTML = '<span>Downloading 0%</span>';
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const total = Number(res.headers.get('content-length') || 0);
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.length;
          const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : Math.min(95, Math.round((loaded / (1024 * 512)) * 15));
          if (progBarEl) progBarEl.style.width = `${pct}%`;
          if (pctEl) pctEl.textContent = `${pct}%`;
          btnEl.innerHTML = `<span>Downloading ${pct}%</span>`;
        }
        const blob = new Blob(chunks, { type: res.headers.get('content-type') || 'application/octet-stream' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName || url.split('/').pop().split('?')[0] || 'download';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName || '';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      if (progBarEl) progBarEl.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      btnEl.innerHTML = '<span>ဖုန်းထဲ ဒေါင်းလုဒ်ပြီး ✓</span>';
      this.showToast?.('ဖိုင်ကို ဖုန်း Download ဖိုဒါထဲ သိမ်းဆည်းပြီးပါပြီ');
      setTimeout(() => { btnEl.innerHTML = origHtml; btnEl.dataset.busy = '0'; }, 3200);
    } catch (_) {
      // Fallback direct browser download
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || '';
      document.body.appendChild(a);
      a.click();
      a.remove();
      btnEl.innerHTML = origHtml;
      btnEl.dataset.busy = '0';
    }
  },
  _getTodayAdCount() {
    const dayKey = 'tivo_ad_daily_' + new Date().toISOString().slice(0, 10);
    return { dayKey, count: Number(localStorage.getItem(dayKey) || 0) };
  },
  _fmtAdTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60), r = s % 60;
    return m > 0 ? `${m}:${String(r).padStart(2, '0')}` : `0:${String(r).padStart(2, '0')}`;
  },
  openFullscreenAdSequence(list, cfg, placement = 'store', forcePreview = false) { if (window.TIVO_V52) return;
    if (!Array.isArray(list) || !list.length) return;
    const dailyLimit = Math.max(1, Number(cfg?.dailyLimit || 2));
    const { dayKey, count } = this._getTodayAdCount();
    if (!forcePreview) {
      if (count >= dailyLimit) return;
      if (sessionStorage.getItem('tivo_fs_ad_tab_shown') === '1') return;
      sessionStorage.setItem('tivo_fs_ad_tab_shown', '1');
      localStorage.setItem(dayKey, String(count + 1));
    }
    const maxAds = Math.max(1, Math.min(list.length, Number(cfg?.adsPerSequence || 2)));
    const playlist = list.slice(0, maxAds);
    let idx = 0, tmr = null;
    document.getElementById('tivoFsAdOverlay')?.remove();
    const ov = document.createElement('div');
    ov.id = 'tivoFsAdOverlay';
    ov.className = 'tivo-gp-ad-ov';
    document.body.appendChild(ov);

    const closeAll = () => { clearInterval(tmr); ov.querySelector('video')?.pause?.(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 220); };

    const renderStep = () => {
      clearInterval(tmr);
      const ad = playlist[idx], isLast = idx >= playlist.length - 1, isVid = ad.mediaType !== 'image';
      const skipSecs = Math.max(0, Math.min(600, Number(ad.skipSeconds ?? 5)));
      const ico = ad.appIconUrl || '/assets/images/studio-logo.png?v=450';
      const rating = ad.appRating || '4.9';
      const category = ad.appCategory || 'Games';
      const devName = ad.appDeveloper || 'TIVO Official';
      const headline = ad.promoHeadline || ad.subtitle || ad.title || '';
      const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
      const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
      const stepTag = playlist.length > 1 ? `Ad ${idx + 1}/${playlist.length}` : (ad.badge || 'AD');

      ov.innerHTML = `
        <div class="tivo-gp-sheet">
          <div class="tivo-gp-topbar">
            <span class="tivo-gp-tag">${this.escapeHtml(stepTag)}</span>
            <div style="display:flex;align-items:center;gap:7px;">
              ${isVid ? '<button type="button" id="tfsMuteBtn" class="tivo-gp-ico-btn" aria-label="Sound"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg></button>' : ''}
              <button type="button" id="tfsSkipBtn" class="tivo-gp-skip-btn ${skipSecs > 0 ? 'counting' : ''}" ${skipSecs > 0 ? 'disabled' : ''}>
                ${skipSecs > 0 ? this._fmtAdTime(skipSecs) : (isLast ? '✕' : 'Next ▸')}
              </button>
            </div>
          </div>

          <div class="tivo-gp-scroll">
            <!-- GOOGLE PLAY HEADER -->
            <div class="tivo-gp-app-head">
              <img src="${this.escapeHtml(ico)}" class="tivo-gp-app-ico" alt="" />
              <div style="min-width:0;flex:1;">
                <h2 class="tivo-gp-app-title">${this.escapeHtml(ad.title || 'Official App')}</h2>
                ${ad.subtitle ? `<div class="tivo-gp-app-sub">${this.escapeHtml(ad.subtitle)}</div>` : ''}
                <div class="tivo-gp-store-row">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z" fill="#34A853"/><path d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="#FBBC04"/><path d="M16.1 15.5L12.9 12.3 3.6 21.6c.4.4 1 .4 1.7 0l10.8-6.1z" fill="#EA4335"/><path d="M16.1 9.3L5.3 3.2C4.6 2.8 4 2.8 3.6 3.2l9.3 9.3 3.2-3.2z" fill="#4285F4"/></svg>
                  <span>Google Play • Official Verified</span>
                </div>
              </div>
            </div>

            <!-- 3-COLUMN PLAY STORE INFO BAR -->
            <div class="tivo-gp-meta-row">
              <div class="tivo-gp-meta-col">
                <div class="tivo-gp-meta-lbl">အဆင့်သတ်မှတ်ချက်</div>
                <strong class="tivo-gp-meta-val">${this.escapeHtml(rating)}</strong>
                <div class="tivo-gp-stars">★★★★★</div>
              </div>
              <div class="tivo-gp-meta-div"></div>
              <div class="tivo-gp-meta-col">
                <div class="tivo-gp-meta-lbl">အမျိုးအစား</div>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#E8EAED" stroke-width="1.9" style="margin:3px auto;"><rect x="2" y="6" width="20" height="12" rx="3"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/></svg>
                <div class="tivo-gp-meta-txt">${this.escapeHtml(category)}</div>
              </div>
              <div class="tivo-gp-meta-div"></div>
              <div class="tivo-gp-meta-col">
                <div class="tivo-gp-meta-lbl">ထုတ်လုပ်သူ</div>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#E8EAED" stroke-width="1.9" style="margin:3px auto;"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1-2.2 2.8-3.3 5-3.3s4 1.1 5 3.3"/></svg>
                <div class="tivo-gp-meta-txt">${this.escapeHtml(devName)}</div>
              </div>
            </div>

            <!-- FULL-WIDTH 16:9 VIDEO / BANNER SHOWCASE -->
            <div class="tivo-gp-media">
              ${isVid
                ? `<video id="tfsVid" src="${this.escapeHtml(ad.mediaUrl)}" poster="${this.escapeHtml(ad.posterUrl || '/assets/images/og-banner.png?v=450')}" autoplay muted playsinline preload="metadata"></video>`
                : `<img src="${this.escapeHtml(ad.mediaUrl)}" alt="" />`}
              <div class="tivo-fs-ad-prog"><div id="tfsProgFill" class="tivo-fs-ad-prog-fill"></div></div>
            </div>

            <!-- CENTERED PROMO HEADLINE -->
            ${headline ? `<div class="tivo-gp-headline">${this.escapeHtml(headline)}</div>` : ''}
          </div>

          <!-- GOOGLE PLAY LARGE PILL INSTALL CTA -->
          <div class="tivo-gp-footer">
            <div class="tivo-ad-dl-prog" style="display:none;margin-bottom:8px;">
              <div class="tivo-ad-dl-bar" id="tfsDlBar"></div>
              <span class="tivo-ad-dl-pct" id="tfsDlPct">0%</span>
            </div>
            ${hasFile
              ? `<button type="button" id="tfsInstallBtn" class="tivo-gp-install-btn">${this.escapeHtml(ad.fileLabel || 'သွင်းရန် (Install APK)')}</button>`
              : (hasWeb ? `<a href="${this.escapeHtml(ad.ctaUrl)}" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''} class="tivo-gp-install-btn" style="text-decoration:none;">${this.escapeHtml(ad.ctaLabel || 'သွင်းရန် / ဖွင့်မည်')}</a>` : '')}
            ${hasFile && hasWeb ? `<a href="${this.escapeHtml(ad.ctaUrl)}" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''} class="tivo-gp-web-link">${this.escapeHtml(ad.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ကြည့်ရန်')} ↗</a>` : ''}
          </div>
        </div>`;

      const v = ov.querySelector('#tfsVid'), skipBtn = ov.querySelector('#tfsSkipBtn'), muteBtn = ov.querySelector('#tfsMuteBtn'), progFill = ov.querySelector('#tfsProgFill');
      const unlockSkip = () => {
        clearInterval(tmr); if (!skipBtn) return;
        skipBtn.disabled = false; skipBtn.classList.remove('counting');
        skipBtn.textContent = isLast ? '✕ ပိတ်မည်' : `နောက်တစ်ပုဒ် (${idx + 2}/${playlist.length})`;
      };
      if (skipSecs > 0) {
        let rem = skipSecs;
        tmr = setInterval(() => { rem -= 1; if (rem <= 0) unlockSkip(); else if (skipBtn) skipBtn.textContent = this._fmtAdTime(rem); }, 1000);
      }
      if (v) {
        v.play?.().catch(() => {});
        v.ontimeupdate = () => { if (progFill && v.duration) progFill.style.width = `${Math.min(100, (v.currentTime / v.duration) * 100)}%`; };
        v.onended = () => { if (!isLast) { idx += 1; renderStep(); } else unlockSkip(); };
      }
      if (v && muteBtn) {
        muteBtn.onclick = () => {
          v.muted = !v.muted; v.play?.().catch(() => {});
          muteBtn.innerHTML = v.muted
            ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
            : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
        };
      }
      if (skipBtn) { skipBtn.onclick = () => { if (skipBtn.disabled) return; if (!isLast) { idx += 1; renderStep(); } else closeAll(); }; }
      ov.querySelector('#tfsInstallBtn')?.addEventListener('click', (e) => {
        this._downloadAdFileWithProgress(ad.fileUrl, ad.fileName || '', e.currentTarget, ov.querySelector('#tfsDlBar'), ov.querySelector('#tfsDlPct'));
      });
    };
    renderStep();
    requestAnimationFrame(() => ov.classList.add('open'));
  },
  async mountPromoAds(containerId, placement = 'store') {
    const slot = document.getElementById(containerId);
    if (!slot || sessionStorage.getItem(`tivo_ad_closed_${placement}`) === '1') return;
    const renderAds = (ads, cfg) => {
      const list = (Array.isArray(ads) ? ads : []).filter((a) => a && a.active !== false);
      if (!list.length || cfg?.enabled === false) { slot.style.display = 'none'; slot.innerHTML = ''; return; }
      slot.style.display = 'block';
      let idx = 0;
      let skipTmr = null;
      const drawOne = () => {
        clearInterval(skipTmr);
        const ad = list[idx] || list[0];
        const isVid = ad.mediaType !== 'image';
        const autoMute = cfg?.autoPlayMuted !== false;
        const iconUrl = ad.appIconUrl || '/assets/images/icon-192.png?v=450';
        const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
        const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
        const webLbl = ad.ctaLabel || 'Open Website';
        const fileLbl = ad.fileLabel || 'Download File';
        const extWeb = /^https?:\/\//i.test(ad.ctaUrl || '');
        const skipSecs = isVid ? Math.max(0, Math.min(15, Number(ad.skipSeconds ?? 5))) : 0;

        const webBtnHtml = hasWeb
          ? `<a href="${this.escapeHtml(ad.ctaUrl)}" ${extWeb ? 'target="_blank" rel="noopener"' : ''} class="btn ${hasFile ? 'btn-ghost' : 'btn-primary'} btn-sm tivo-ad-cta-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              <span>${this.escapeHtml(webLbl)}</span>
            </a>`
          : '';
        const fileBtnHtml = hasFile
          ? `<button type="button" class="btn btn-primary btn-sm tivo-ad-cta-btn tivo-ad-dl-trigger" data-furl="${this.escapeHtml(ad.fileUrl)}" data-fname="${this.escapeHtml(ad.fileName || '')}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              <span>${this.escapeHtml(fileLbl)}</span>
            </button>`
          : '';

        slot.innerHTML = `
          <div class="tivo-ad-card tivo-ad-169">
            <div class="tivo-ad-media tivo-ad-media-169">
              ${isVid
                ? `<video id="tivoAdVid_${containerId}" src="${this.escapeHtml(ad.mediaUrl)}" poster="${this.escapeHtml(ad.posterUrl || '/assets/images/og-banner.png?v=450')}" ${autoMute ? 'autoplay muted' : ''} ${ad.showPlayStoreEndCard !== false ? '' : 'loop'} playsinline preload="metadata"></video>
                   <div class="tivo-ad-prog-track"><div id="tivoAdProg_${containerId}" class="tivo-ad-prog-fill"></div></div>`
                : `<img src="${this.escapeHtml(ad.mediaUrl)}" alt="${this.escapeHtml(ad.title)}" />`}
              <span class="tivo-ad-badge">${this.escapeHtml(ad.badge || 'SPONSORED')}</span>
              <button type="button" class="tivo-ad-skip-pill ${skipSecs > 0 ? 'is-counting' : ''}" id="tivoAdClose_${containerId}" ${skipSecs > 0 ? 'disabled' : ''} aria-label="Close Ad">
                ${skipSecs > 0 ? `<span id="tivoAdSkipTxt_${containerId}">${skipSecs}s</span>` : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M18 6 6 18M6 6l12 12"/></svg>`}
              </button>
              ${isVid ? `<button type="button" class="tivo-ad-mute-btn" id="tivoAdMute_${containerId}" aria-label="Toggle Sound">
                <svg class="ad-snd-off" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
                <svg class="ad-snd-on" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="display:none;"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
              </button>` : ''}

              ${isVid && ad.showPlayStoreEndCard !== false ? `
              <div class="tivo-ad-endcard" id="tivoAdEnd_${containerId}">
                <img src="${this.escapeHtml(iconUrl)}" class="tivo-ad-end-ico" alt="" />
                <strong>${this.escapeHtml(ad.title || 'Sponsored')}</strong>
                ${ad.subtitle ? `<p>${this.escapeHtml(ad.subtitle)}</p>` : ''}
                <div class="tivo-ad-end-btns">
                  ${fileBtnHtml || webBtnHtml}
                  <button type="button" class="btn btn-ghost btn-sm" id="tivoAdReplay_${containerId}" style="border-radius:999px;">ပြန်ကြည့်မည်</button>
                </div>
              </div>` : ''}
            </div>

            <div class="tivo-ad-body tivo-ad-body-pro">
              <div class="tivo-ad-brand-row">
                <img src="${this.escapeHtml(iconUrl)}" alt="" class="tivo-ad-mini-logo" />
                <div class="tivo-ad-text">
                  <strong>${this.escapeHtml(ad.title || 'Sponsored')}</strong>
                  ${ad.subtitle ? `<p>${this.escapeHtml(ad.subtitle)}</p>` : ''}
                  ${ad.fileName || ad.fileSizeLabel ? `<div class="tivo-ad-file-meta"><span>${this.escapeHtml(ad.fileName || 'Official File')}</span>${ad.fileSizeLabel ? ` • <strong>${this.escapeHtml(ad.fileSizeLabel)}</strong>` : ''}</div>` : ''}
                </div>
              </div>
              <div class="tivo-ad-dl-prog" style="display:none;">
                <div class="tivo-ad-dl-bar" id="tivoAdDlBar_${containerId}"></div>
                <span class="tivo-ad-dl-pct" id="tivoAdDlPct_${containerId}">0%</span>
              </div>
              <div class="tivo-ad-actions">
                ${fileBtnHtml}
                ${webBtnHtml}
              </div>
              ${list.length > 1 ? `<div class="tivo-ad-dots">${list.map((_, i) => `<button type="button" class="tivo-ad-dot ${i === idx ? 'active' : ''}" data-adidx="${i}" aria-label="Ad ${i + 1}"></button>`).join('')}</div>` : ''}
            </div>
          </div>`;

        const v = slot.querySelector(`#tivoAdVid_${containerId}`);
        const mb = slot.querySelector(`#tivoAdMute_${containerId}`);
        const pFill = slot.querySelector(`#tivoAdProg_${containerId}`);
        const endCard = slot.querySelector(`#tivoAdEnd_${containerId}`);
        const closeBtn = slot.querySelector(`#tivoAdClose_${containerId}`);

        // TikTok / Play Store countdown timer (5..4..3..2..1 -> X Close!)
        if (skipSecs > 0 && closeBtn) {
          let rem = skipSecs;
          skipTmr = setInterval(() => {
            rem -= 1;
            if (rem <= 0) {
              clearInterval(skipTmr);
              closeBtn.disabled = false;
              closeBtn.classList.remove('is-counting');
              closeBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M18 6 6 18M6 6l12 12"/></svg>';
            } else {
              const st = slot.querySelector(`#tivoAdSkipTxt_${containerId}`);
              if (st) st.textContent = `${rem}s`;
            }
          }, 1000);
        }

        if (v) {
          v.play?.().catch(() => {});
          v.ontimeupdate = () => {
            if (pFill && v.duration) pFill.style.width = `${Math.min(100, (v.currentTime / v.duration) * 100)}%`;
          };
          v.onended = () => {
            if (endCard) endCard.classList.add('open');
            if (closeBtn && closeBtn.disabled) {
              clearInterval(skipTmr);
              closeBtn.disabled = false;
              closeBtn.classList.remove('is-counting');
              closeBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M18 6 6 18M6 6l12 12"/></svg>';
            }
          };
        }
        if (v && mb) {
          mb.onclick = () => {
            v.muted = !v.muted;
            v.play?.().catch(() => {});
            mb.querySelector('.ad-snd-off').style.display = v.muted ? 'block' : 'none';
            mb.querySelector('.ad-snd-on').style.display = v.muted ? 'none' : 'block';
          };
        }
        slot.querySelectorAll('.tivo-ad-dl-trigger').forEach((btn) => {
          btn.onclick = () => this._downloadAdFileWithProgress(
            btn.dataset.furl,
            btn.dataset.fname,
            btn,
            slot.querySelector(`#tivoAdDlBar_${containerId}`),
            slot.querySelector(`#tivoAdDlPct_${containerId}`)
          );
        });
        slot.querySelector(`#tivoAdReplay_${containerId}`)?.addEventListener('click', () => {
          if (endCard) endCard.classList.remove('open');
          if (v) { v.currentTime = 0; v.play?.().catch(() => {}); }
        });
        closeBtn?.addEventListener('click', () => {
          if (closeBtn.disabled) return;
          clearInterval(skipTmr);
          if (v) { try { v.pause(); } catch (_) {} }
          slot.style.display = 'none';
          sessionStorage.setItem(`tivo_ad_closed_${placement}`, '1');
        });
        slot.querySelectorAll('[data-adidx]').forEach((b) => { b.onclick = () => { idx = Number(b.dataset.adidx); drawOne(); }; });
      };
      drawOne();
    };
    try {
      const d = await (await fetch(this.api(`/api/ads?placement=${encodeURIComponent(placement)}`), { cache: 'no-store' })).json();
      if (d?.ok) { const mode = d.adConfig?.displayMode || 'fullscreen'; if (mode !== 'fullscreen') renderAds(d.ads, d.adConfig); else { slot.style.display = 'none'; slot.innerHTML = ''; } if (d.adConfig?.enabled !== false && (mode === 'both' || mode === 'fullscreen') && Array.isArray(d.ads) && d.ads.length) setTimeout(() => this.openFullscreenAdSequence(d.ads, d.adConfig, placement), 900); }
    } catch (_) {}
  },
  _ensureDialog() {
    let ov = document.getElementById('t4DialogOverlay');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 't4DialogOverlay'; ov.className = 't4-dialog-overlay';
      ov.innerHTML = `<div class="t4-dialog-box" style="max-width:440px;"><div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;"><img src="/assets/images/tivo-logo.png?v=450" style="width:28px;height:28px;" /><strong id="t4DlgTitle" style="font-size:15.5px;font-weight:900;">TIVO</strong></div><p id="t4DlgMsg" style="font-size:13.5px;color:var(--text-secondary);margin-bottom:14px;"></p><input id="t4DlgInput" class="field-input" style="display:none;margin-bottom:14px;" /><div style="display:flex;gap:10px;justify-content:flex-end;"><button type="button" class="btn btn-ghost btn-sm" id="t4DlgCancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="t4DlgOk">OK</button></div></div>`;
      document.body.appendChild(ov);
    }
    return ov;
  },
  confirm(message = '', title = 'အတည်ပြုပါ', danger = true) {
    return this.confirmDialog({ title, message, confirmText: danger ? 'ဖျက်မည်' : 'အတည်ပြုမည်', cancelText: 'မလုပ်တော့ပါ', danger });
  },
  confirmDialog({ title = 'TIVO SHOP', message = '', confirmText = 'အတည်ပြုမည်', cancelText = 'မလုပ်တော့ပါ', danger = false } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialog();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      document.getElementById('t4DlgInput').style.display = 'none';
      const c = document.getElementById('t4DlgCancel'), o = document.getElementById('t4DlgOk');
      c.style.display = 'inline-flex'; c.textContent = cancelText; o.textContent = confirmText;
      o.className = danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';
      ov.classList.add('open');
      c.onclick = () => { ov.classList.remove('open'); resolve(false); };
      o.onclick = () => { ov.classList.remove('open'); resolve(true); };
    });
  },
  alertDialog({ title = 'TIVO', message = '', okText = 'OK' } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialog();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      document.getElementById('t4DlgInput').style.display = 'none';
      document.getElementById('t4DlgCancel').style.display = 'none';
      const o = document.getElementById('t4DlgOk'); o.textContent = okText; o.className = 'btn btn-primary btn-sm';
      ov.classList.add('open');
      o.onclick = () => { ov.classList.remove('open'); resolve(true); };
    });
  },
  promptDialog({ title = 'TIVO', message = '', placeholder = '', defaultValue = '', confirmText = 'OK' } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialog();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      const inp = document.getElementById('t4DlgInput'); inp.style.display = 'block'; inp.placeholder = placeholder; inp.value = defaultValue;
      const c = document.getElementById('t4DlgCancel'), o = document.getElementById('t4DlgOk');
      c.style.display = 'inline-flex'; o.textContent = confirmText; o.className = 'btn btn-primary btn-sm';
      ov.classList.add('open');
      setTimeout(() => inp.focus(), 40);
      c.onclick = () => { ov.classList.remove('open'); resolve(null); };
      o.onclick = () => { ov.classList.remove('open'); resolve(inp.value.trim()); };
    });
  },
  openShareSheet({ title = 'TIVO', text = '', url = location.href } = {}) {
    let ov = document.getElementById('t4ShareSheet');
    if (!ov) { ov = document.createElement('div'); ov.id = 't4ShareSheet'; ov.className = 'sheet-overlay'; ov.style.zIndex = '950'; document.body.appendChild(ov); }
    const encU = encodeURIComponent(url), encT = encodeURIComponent(`${title} — ${text}`);
    ov.innerHTML = `<div class="sheet-box" style="max-width:460px;">
      <div class="section-head"><strong class="section-label">${this.escapeHtml(window.TCG_I18N.t('fb_share', 'Share'))}</strong><button type="button" class="btn btn-ghost btn-sm" id="closeShareBtn"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encU}"><img src="/assets/images/social-facebook.svg" style="width:32px;height:32px;border-radius:8px;" alt="Facebook"/><span style="font-size:11.5px;">Facebook</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encU}&text=${encT}"><img src="/assets/images/social-telegram.svg" style="width:32px;height:32px;border-radius:8px;" alt="Telegram"/><span style="font-size:11.5px;">Telegram</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="fb-messenger://share/?link=${encU}"><img src="/assets/images/social-messenger.svg" style="width:32px;height:32px;border-radius:8px;" alt="Messenger"/><span style="font-size:11.5px;">Messenger</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://www.tiktok.com/"><img src="/assets/images/social-tiktok.svg" style="width:32px;height:32px;border-radius:8px;" alt="TikTok"/><span style="font-size:11.5px;">TikTok</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://www.youtube.com/"><img src="/assets/images/social-youtube.svg" style="width:32px;height:32px;border-radius:8px;" alt="YouTube"/><span style="font-size:11.5px;">YouTube</span></a>
        <button type="button" class="btn btn-ghost" id="copyShareLinkBtn" style="flex-direction:column;padding:12px;"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span style="font-size:11.5px;">Copy Link</span></button>
      </div>
    </div>`;
    ov.classList.add('open');
    ov.querySelector('#closeShareBtn').onclick = () => ov.classList.remove('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
    ov.querySelector('#copyShareLinkBtn').onclick = async () => { try { await navigator.clipboard.writeText(url); } catch (_) {} this.showToast('Link Copied!'); ov.classList.remove('open'); };
  },
  normalizeSocialHref(kind, raw) {
    const v = String(raw || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (kind === 'viber' && /^viber:\/\//i.test(v)) return v;
    const clean = v.replace(/^@+/, '').replace(/^\/+/, '');
    if (kind === 'telegram') return /^(t\.me|telegram\.me)\//i.test(clean) ? `https://${clean}` : `https://t.me/${clean}`;
    if (kind === 'tiktok') return /tiktok\.com/i.test(clean) ? `https://${clean}` : `https://www.tiktok.com/@${clean}`;
    if (kind === 'facebook') return /(facebook\.com|fb\.com|fb\.me)/i.test(clean) ? `https://${clean}` : `https://www.facebook.com/${clean}`;
    if (kind === 'messenger') return /(m\.me|messenger\.com)/i.test(clean) ? `https://${clean}` : `https://m.me/${clean}`;
    if (kind === 'youtube') return /(youtube\.com|youtu\.be)/i.test(clean) ? `https://${clean}` : `https://www.youtube.com/@${clean}`;
    return `https://${clean}`;
  },
  renderSocialLogos(container, socialUrls, socialLogos = {}) {
    if (!container || !socialUrls) return false;
    const defs = [
      ['facebook', 'Facebook', '#1877F2', '/assets/images/social-facebook.svg'],
      ['tiktok', 'TikTok', '#FE2C55', '/assets/images/social-tiktok.svg'],
      ['telegram', 'Telegram', '#26A5E4', '/assets/images/social-telegram.svg'],
      ['messenger', 'Messenger', '#0084FF', '/assets/images/social-messenger.svg'],
      ['youtube', 'YouTube', '#FF0000', '/assets/images/social-youtube.svg'],
      ['viber', 'Viber', '#7360F2', '/assets/images/social-viber.svg'],
    ];
    const active = defs.filter(([k]) => socialUrls[k] && String(socialUrls[k]).trim());
    if (!active.length) { container.innerHTML = ''; return false; }
    container.innerHTML = `<div class="official-social-row">${active.map(([k, l, c, fb]) => {
      const href = this.normalizeSocialHref(k, socialUrls[k]);
      const ico = (socialLogos && socialLogos[k]) || fb;
      return `<a href="${this.escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="official-social-pill" style="--soc-c:${c};"><img src="${this.escapeHtml(ico)}" onerror="this.src='${fb}'" alt="${l}" /><span>${l}</span><span class="soc-ext-arr">↗</span></a>`;
    }).join('')}</div>`;
    return true;
  },
  _aiFlags: { enabled: true, visionEnabled: true, orderLookup: true, voiceEnabled: true, voiceRate: 1.0, voicePitch: 1.0 },
  getVoicePrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem('tivo_ai_voice_prefs') || '{}');
      return {
        enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : (this._aiFlags.voiceEnabled !== false),
        autoSpeak: raw.autoSpeak !== undefined ? Boolean(raw.autoSpeak) : false,
        rate: Number(raw.rate) || Number(this._aiFlags.voiceRate) || 1.0,
        pitch: Number(raw.pitch) || Number(this._aiFlags.voicePitch) || 1.0,
        volume: raw.volume !== undefined ? Number(raw.volume) : 1.0,
        voiceName: String(raw.voiceName || ''),
      };
    } catch (_) {
      return { enabled: true, autoSpeak: false, rate: 1.0, pitch: 1.0, volume: 1.0, voiceName: '' };
    }
  },
  saveVoicePrefs(patch = {}) {
    const next = { ...this.getVoicePrefs(), ...patch };
    try { localStorage.setItem('tivo_ai_voice_prefs', JSON.stringify(next)); } catch (_) {}
    return next;
  },
  _cleanTextForSpeech(raw) {
    return String(raw || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[*_`#>~•]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 750);
  },
  _aiAudioEl: null,
  _aiAudioUrl: '',
  _unlockAiAudio() {
    try {
      if (!this._aiAudioEl) {
        this._aiAudioEl = new Audio();
        this._aiAudioEl.setAttribute('playsinline', '');
      }
      // Prime audio element silently inside user gesture so mobile browsers allow async MP3 playback!
      if (!this._aiAudioUnlocked) {
        this._aiAudioUnlocked = true;
        this._aiAudioEl.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        this._aiAudioEl.volume = 0.01;
        this._aiAudioEl.play().then(() => { this._aiAudioEl.pause(); }).catch(() => {});
      }
    } catch (_) {}
  },
  stopAiVoice() {
    try {
      if (this._aiAudioEl) {
        this._aiAudioEl.pause();
        this._aiAudioEl.currentTime = 0;
      }
      if (this._aiAudioUrl) {
        URL.revokeObjectURL(this._aiAudioUrl);
        this._aiAudioUrl = '';
      }
    } catch (_) {}
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (_) {}
    document.getElementById('tivoVoiceLiveOrb')?.classList.remove('is-speaking');
    const st = document.getElementById('tivoVoiceLiveState');
    if (st && (st.dataset.mode === 'speaking' || st.dataset.mode === 'loading')) {
      st.textContent = 'အဝိုင်းကို နှိပ်ပြီး စကားပြောပါ';
      st.dataset.mode = 'idle';
    }
  },
  _speakViaBrowserFallback(clean, vp, onEnd) {
    if (!('speechSynthesis' in window)) { if (onEnd) onEnd(); return false; }
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      const utt = new SpeechSynthesisUtterance(clean);
      const voices = window.speechSynthesis.getVoices() || [];
      const hasMy = /[\u1000-\u109F]/.test(clean);
      const hasTh = /[\u0E00-\u0E7F]/.test(clean);
      const targetLang = hasMy ? 'my-MM' : hasTh ? 'th-TH' : 'en-US';
      utt.lang = targetLang;
      utt.rate = Math.min(1.8, Math.max(0.6, Number(vp.rate) || 1.0));
      utt.pitch = Math.min(1.4, Math.max(0.7, Number(vp.pitch) || 1.0));
      utt.volume = Math.min(1.0, Math.max(0.0, Number(vp.volume ?? 1.0)));
      let picked = vp.voiceName ? voices.find((v) => v.name === vp.voiceName) : null;
      if (!picked) {
        const lp = targetLang.slice(0, 2);
        const matches = voices.filter((v) => String(v.lang || '').toLowerCase().startsWith(lp));
        picked = matches.find((v) => /(google|natural|neural)/i.test(v.name)) || matches[0] || voices[0] || null;
      }
      if (picked) utt.voice = picked;
      utt.onstart = () => { document.getElementById('tivoVoiceLiveOrb')?.classList.add('is-speaking'); };
      utt.onend = () => { document.getElementById('tivoVoiceLiveOrb')?.classList.remove('is-speaking'); if (onEnd) onEnd(); };
      utt.onerror = () => { document.getElementById('tivoVoiceLiveOrb')?.classList.remove('is-speaking'); if (onEnd) onEnd(); };
      window.speechSynthesis.speak(utt);
      return true;
    } catch (_) {
      if (onEnd) onEnd();
      return false;
    }
  },
  async speakAiText(text, onEnd = null) {
    const vp = this.getVoicePrefs();
    if (!vp.enabled || this._aiFlags.voiceEnabled === false) { if (onEnd) onEnd(); return false; }
    const clean = this._cleanTextForSpeech(text);
    if (!clean) { if (onEnd) onEnd(); return false; }

    this.stopAiVoice();

    // If user explicitly picked a local device voice AND text is not Burmese, use device voice directly
    const hasMy = /[\u1000-\u109F]/.test(clean);
    if (vp.voiceName && !hasMy && 'speechSynthesis' in window) {
      return this._speakViaBrowserFallback(clean, vp, onEnd);
    }

    // PRIMARY: Real Multi-Language Server MP3 TTS (/api/ai/tts — guaranteed Burmese, Thai & English voice on ALL Android/iOS/APK!)
    const liveSt = document.getElementById('tivoVoiceLiveState');
    if (liveSt && liveSt.dataset.mode === 'speaking') {
      liveSt.textContent = 'အသံပြင်ဆင်နေသည်...';
      liveSt.dataset.mode = 'loading';
    }
    try {
      const lang = hasMy ? 'my' : (/[\u0E00-\u0E7F]/.test(clean) ? 'th' : 'en');
      const resp = await fetch(this.api('/api/ai/tts'), {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({ text: clean, lang }),
      });
      if (!resp.ok) throw new Error('Server TTS unavailable');
      const blob = await resp.blob();
      if (!blob || blob.size < 250) throw new Error('Empty audio');

      if (!this._aiAudioEl) {
        this._aiAudioEl = new Audio();
        this._aiAudioEl.setAttribute('playsinline', '');
      }
      if (this._aiAudioUrl) { try { URL.revokeObjectURL(this._aiAudioUrl); } catch (_) {} }
      this._aiAudioUrl = URL.createObjectURL(blob);
      const audio = this._aiAudioEl;
      audio.src = this._aiAudioUrl;
      audio.volume = Math.min(1.0, Math.max(0.0, Number(vp.volume ?? 1.0)));

      // Apply Speed (rate) + Pitch seamlessly!
      const baseRate = Math.min(1.8, Math.max(0.6, Number(vp.rate) || 1.0));
      const pitchVal = Math.min(1.4, Math.max(0.7, Number(vp.pitch) || 1.0));
      if (Math.abs(pitchVal - 1.0) >= 0.04) {
        if ('preservesPitch' in audio) audio.preservesPitch = false;
        if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = false;
        if ('mozPreservesPitch' in audio) audio.mozPreservesPitch = false;
        audio.playbackRate = Math.min(1.85, Math.max(0.6, baseRate * (0.7 + 0.3 * pitchVal)));
      } else {
        if ('preservesPitch' in audio) audio.preservesPitch = true;
        if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
        if ('mozPreservesPitch' in audio) audio.mozPreservesPitch = true;
        audio.playbackRate = baseRate;
      }

      audio.onplay = () => {
        document.getElementById('tivoVoiceLiveOrb')?.classList.add('is-speaking');
        if (liveSt && document.getElementById('tivoVoiceLivePane')?.style.display !== 'none') {
          liveSt.textContent = 'TIVO AI ပြောနေသည်...';
          liveSt.dataset.mode = 'speaking';
        }
      };
      audio.onended = () => {
        document.getElementById('tivoVoiceLiveOrb')?.classList.remove('is-speaking');
        if (onEnd) onEnd();
      };
      audio.onerror = () => {
        document.getElementById('tivoVoiceLiveOrb')?.classList.remove('is-speaking');
        this._speakViaBrowserFallback(clean, vp, onEnd);
      };
      await audio.play();
      return true;
    } catch (_) {
      return this._speakViaBrowserFallback(clean, vp, onEnd);
    }
  },
  _applyAiFlags(flags = {}) {
    this._aiFlags = {
      enabled: flags.enabled !== false, visionEnabled: flags.visionEnabled !== false, orderLookup: flags.orderLookup !== false,
      voiceEnabled: flags.voiceEnabled !== false, voiceRate: Number(flags.voiceRate) || 1.0, voicePitch: Number(flags.voicePitch) || 1.0,
    };
    const fab = document.getElementById('tivoAiFab');
    const drawer = document.getElementById('tivoAiDrawer');
    const attach = document.querySelector('.tivo-ai-attach-btn');
    const liveBtn = document.getElementById('tivoAiLiveVoiceBtn');
    const micBtn = document.getElementById('tivoAiMicBtn');
    if (fab) fab.style.display = this._aiFlags.enabled ? 'inline-flex' : 'none';
    if (drawer && !this._aiFlags.enabled) { this.stopAiVoice(); drawer.classList.remove('open'); }
    if (attach) attach.style.display = this._aiFlags.visionEnabled ? 'inline-flex' : 'none';
    if (liveBtn) liveBtn.style.display = this._aiFlags.voiceEnabled ? 'inline-flex' : 'none';
    if (micBtn) micBtn.style.display = this._aiFlags.voiceEnabled ? 'inline-flex' : 'none';
  },
  _initSiteWideAi(user) {
    if (!user || document.getElementById('tivoAiFab')) return;
    const p = location.pathname.toLowerCase();
    const pageKey = p.includes('wallet') ? 'wallet' : p.includes('arena') ? 'arena' : p.includes('live') ? 'live' : p.includes('profile') ? 'profile' : p.includes('support') ? 'support' : 'store';

    const fab = document.createElement('button');
    fab.type = 'button'; fab.id = 'tivoAiFab'; fab.className = 'tivo-ai-fab tivo-ai-living-fab'; fab.setAttribute('aria-label', 'Open TIVO AI');
    fab.innerHTML = `<span class="tivo-orb-wrap" aria-hidden="true"><span class="tivo-orb-aura"></span><span class="tivo-orb-ring"></span><span class="tivo-orb-core"><svg class="tivo-orb-spark" viewBox="0 0 24 24"><path d="M12 2.5l2.3 5.2L19.5 10l-5.2 2.3L12 17.5l-2.3-5.2L4.5 10l5.2-2.3L12 2.5z" fill="currentColor"/><circle cx="18.5" cy="18" r="1.7" fill="#FEF08A"/></svg></span><span class="tivo-orb-live-dot"></span></span><span class="tivo-fab-text"><strong>TIVO AI</strong><small>Voice</small></span>`;
    document.body.appendChild(fab);

    const drawer = document.createElement('div');
    drawer.id = 'tivoAiDrawer'; drawer.className = 'sheet-overlay tivo-ai-overlay';
    drawer.innerHTML = `<div class="sheet-box tivo-ai-sheet">
      <div class="tivo-ai-head">
        <div class="tivo-ai-head-left">
          <span class="tivo-orb-wrap sm" id="tivoAiHeaderOrb" aria-hidden="true"><span class="tivo-orb-aura"></span><span class="tivo-orb-ring"></span><span class="tivo-orb-core"><svg class="tivo-orb-spark" viewBox="0 0 24 24"><path d="M12 2.5l2.3 5.2L19.5 10l-5.2 2.3L12 17.5l-2.3-5.2L4.5 10l5.2-2.3L12 2.5z" fill="currentColor"/></svg></span></span>
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;"><strong style="font-size:15px;line-height:1.25;color:var(--text-primary);">TIVO AI</strong><span class="tivo-ai-online-pill">Voice</span></div>
            <span id="tivoAiStatusSub" style="font-size:11px;color:var(--text-secondary);display:block;line-height:1.35;">စာ၊ ပုံ၊ Website Link နှင့် အသံဖြင့် မေးမြန်းနိုင်သည်</span>
          </div>
        </div>
        <div class="tivo-ai-head-actions">
          <button type="button" class="btn btn-primary btn-sm" id="tivoAiLiveVoiceBtn" style="padding:5px 9px;font-size:11px;white-space:nowrap;">Live Voice</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tivoAiVoiceSetBtn" title="အသံစက်တင်" style="padding:5px 8px;">⚙</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tivoAiClearBtn" style="padding:5px 8px;font-size:11px;white-space:nowrap;">အသစ်</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tivoAiCloseBtn" aria-label="Close" style="padding:5px 8px;">✕</button>
        </div>
      </div>

      <div id="tivoAiVoiceSettings" class="tivo-voice-settings" style="display:none;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="font-size:12.5px;">AI အသံစနစ် စက်တင်များ (Voice Settings)</strong><button type="button" class="btn btn-ghost btn-sm" id="tivoVsCloseBtn" style="padding:2px 7px;font-size:11px;">ပိတ်</button></div>
        <div class="tivo-vs-toggles">
          <label class="tivo-vs-chk"><input type="checkbox" id="vsVoiceEnabled" checked /><span>အသံစနစ် ဖွင့်မည်</span></label>
          <label class="tivo-vs-chk"><input type="checkbox" id="vsAutoSpeak" /><span>အဖြေ အော်တိုဖတ်ပြမည်</span></label>
        </div>
        <div class="tivo-vs-slider-row"><div style="display:flex;justify-content:space-between;font-size:11.5px;"><span>စကားပြောနှုန်း (Speed)</span><strong id="vsRateVal">1.0x</strong></div><input type="range" id="vsRateSlider" min="0.6" max="1.8" step="0.1" value="1.0" /></div>
        <div class="tivo-vs-slider-row"><div style="display:flex;justify-content:space-between;font-size:11.5px;"><span>အသံအနိမ့်/အမြင့် (Pitch)</span><strong id="vsPitchVal">1.0</strong></div><input type="range" id="vsPitchSlider" min="0.7" max="1.4" step="0.05" value="1.0" /></div>
        <div class="tivo-vs-slider-row"><div style="display:flex;justify-content:space-between;font-size:11.5px;"><span>အသံအတိုး/အကျယ် (Volume)</span><strong id="vsVolVal">100%</strong></div><input type="range" id="vsVolSlider" min="0" max="1" step="0.1" value="1" /></div>
        <div style="display:flex;gap:6px;align-items:center;margin-top:6px;"><select id="vsVoiceSelect" class="field-select" style="flex:1;padding:6px 8px;font-size:11.5px;"><option value="">Auto (အကောင်းဆုံးအသံ)</option></select><button type="button" class="btn btn-primary btn-sm" id="vsTestBtn" style="white-space:nowrap;padding:6px 10px;font-size:11.5px;">အသံစမ်းမည်</button></div>
      </div>

      <div id="tivoVoiceLivePane" class="tivo-voice-live-pane" style="display:none;">
        <div style="font-size:12px;font-weight:800;color:#38BDF8;letter-spacing:0.06em;">TIVO LIVE VOICE</div>
        <button type="button" id="tivoVoiceLiveOrb" class="tivo-live-orb-btn" aria-label="Tap to speak">
          <span class="tivo-live-orb-ring r1"></span><span class="tivo-live-orb-ring r2"></span>
          <span class="tivo-live-orb-core"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg></span>
        </button>
        <div id="tivoVoiceLiveState" data-mode="idle" style="font-size:14px;font-weight:900;color:var(--text-primary);">အဝိုင်းကို နှိပ်ပြီး စကားပြောပါ</div>
        <div id="tivoVoiceLiveCaption" class="tivo-live-caption">စကားပြောမေးမြန်းနိုင်ပါတယ် — ဂိမ်းဈေးနှုန်း၊ အော်ဒါ၊ ပြိုင်ပွဲအကြောင်း မေးကြည့်ပါ။</div>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button type="button" class="btn btn-danger btn-sm" id="tivoVoiceStopSpeakBtn">အသံရပ်မည်</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tivoVoiceExitBtn">စာရိုက်ခန်းပြန်မည်</button>
        </div>
      </div>

      <div id="tivoAiMessages" class="tivo-ai-feed-pro">
        <div class="tivo-ai-msg ai"><strong>မင်္ဂလာပါ ${this.escapeHtml(user.name || 'Member')}!</strong><br/>ဂိမ်းနှင့် AI Plan ဈေးနှုန်းများ၊ သင့်အော်ဒါနှင့် လက်ကျန်ငွေ၊ ပြိုင်ပွဲများအကြောင်း စာဖြင့်ဖြစ်စေ <strong>Live Voice</strong> အသံဖြင့်ဖြစ်စေ မေးမြန်းနိုင်ပါတယ်။</div>
      </div>

      <div id="tivoAiImgPrevBar" class="tivo-ai-prevbar" style="display:none;">
        <img id="tivoAiImgPrevThumb" style="width:44px;height:44px;border-radius:8px;object-fit:cover;flex-shrink:0;" alt="Preview" />
        <span style="font-size:12px;color:var(--text-secondary);flex:1;min-width:0;">ပုံရွေးချယ်ပြီး — မေးခွန်းရေး၍ ပို့နိုင်ပါသည်</span>
        <button type="button" class="btn btn-danger btn-sm" id="tivoAiImgRmBtn" style="padding:4px 8px;flex-shrink:0;">✕</button>
      </div>

      <form id="tivoAiForm" class="tivo-ai-inputbar">
        <label class="btn btn-ghost btn-sm tivo-ai-attach-btn" title="ပုံတင်ရန်" style="position:relative;overflow:hidden;">
          <svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
          <input type="file" id="tivoAiImgInp" accept="image/*" data-no-dropzone="1" class="tivo-native-file-overlay" />
        </label>
        <button type="button" class="btn btn-ghost btn-sm" id="tivoAiMicBtn" title="အသံဖြင့် မေးမည်" style="padding:7px 9px;flex-shrink:0;">
          <svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>
        </button>
        <input id="tivoAiInp" class="field-input tivo-ai-inp" placeholder="မေးခွန်းရေးပါ (သို့) Mic နှိပ်ပြောပါ..." autocomplete="off" />
        <button type="submit" class="btn btn-primary btn-sm tivo-ai-send" id="tivoAiSendBtn">ပို့မည်</button>
      </form>
    </div>`;
    document.body.appendChild(drawer);

    fetch(this.api('/api/bootstrap'), { cache: 'no-store' }).then((r) => r.json()).then((b) => { if (b?.aiFlags) this._applyAiFlags(b.aiFlags); }).catch(() => {});
    if (typeof io !== 'undefined' && !window._tivoAiFlagSocket) {
      window._tivoAiFlagSocket = true;
      io(window.TCG_API_BASE || undefined).on('ai:config-updated', (flags) => { if (flags) this._applyAiFlags(flags); });
    }

    const history = [];
    let pendingImgB64 = '', isLiveVoiceOpen = false, activeRecog = null;
    const feed = drawer.querySelector('#tivoAiMessages'), inp = drawer.querySelector('#tivoAiInp'), sendBtn = drawer.querySelector('#tivoAiSendBtn');
    const imgInp = drawer.querySelector('#tivoAiImgInp'), prevBar = drawer.querySelector('#tivoAiImgPrevBar'), prevThumb = drawer.querySelector('#tivoAiImgPrevThumb');
    const hdrOrb = drawer.querySelector('#tivoAiHeaderOrb'), statusSub = drawer.querySelector('#tivoAiStatusSub'), vsPanel = drawer.querySelector('#tivoAiVoiceSettings');
    const livePane = drawer.querySelector('#tivoVoiceLivePane'), liveOrb = drawer.querySelector('#tivoVoiceLiveOrb'), liveState = drawer.querySelector('#tivoVoiceLiveState'), liveCaption = drawer.querySelector('#tivoVoiceLiveCaption');

    const populateVoices = () => {
      const sel = drawer.querySelector('#vsVoiceSelect');
      if (!sel || !('speechSynthesis' in window)) return;
      const vp = this.getVoicePrefs();
      const list = window.speechSynthesis.getVoices() || [];
      sel.innerHTML = '<option value="">Auto (အကောင်းဆုံးအသံ)</option>' + list.slice(0, 40).map((v) => `<option value="${this.escapeHtml(v.name)}" ${v.name === vp.voiceName ? 'selected' : ''}>${this.escapeHtml(v.name)} (${this.escapeHtml(v.lang)})</option>`).join('');
    };
    if ('speechSynthesis' in window) { populateVoices(); window.speechSynthesis.onvoiceschanged = populateVoices; }
    const syncVoiceSettingsUi = () => {
      const vp = this.getVoicePrefs();
      drawer.querySelector('#vsVoiceEnabled').checked = vp.enabled;
      drawer.querySelector('#vsAutoSpeak').checked = vp.autoSpeak;
      drawer.querySelector('#vsRateSlider').value = vp.rate; drawer.querySelector('#vsRateVal').textContent = `${Number(vp.rate).toFixed(1)}x`;
      drawer.querySelector('#vsPitchSlider').value = vp.pitch; drawer.querySelector('#vsPitchVal').textContent = Number(vp.pitch).toFixed(2);
      drawer.querySelector('#vsVolSlider').value = vp.volume; drawer.querySelector('#vsVolVal').textContent = `${Math.round(vp.volume * 100)}%`;
      populateVoices();
    };
    drawer.querySelector('#tivoAiVoiceSetBtn').onclick = () => { this._unlockAiAudio(); const show = vsPanel.style.display === 'none'; if (show && isLiveVoiceOpen) setLivePane(false); vsPanel.style.display = show ? 'block' : 'none'; sheetBox?.classList.toggle('mode-voice-settings', show); if (show) syncVoiceSettingsUi(); };
    drawer.querySelector('#tivoVsCloseBtn').onclick = () => { vsPanel.style.display = 'none'; sheetBox?.classList.remove('mode-voice-settings'); };
    drawer.querySelector('#vsVoiceEnabled').onchange = (e) => { this.saveVoicePrefs({ enabled: e.target.checked }); if (!e.target.checked) this.stopAiVoice(); };
    drawer.querySelector('#vsAutoSpeak').onchange = (e) => this.saveVoicePrefs({ autoSpeak: e.target.checked });
    drawer.querySelector('#vsRateSlider').oninput = (e) => { const v = Number(e.target.value); drawer.querySelector('#vsRateVal').textContent = `${v.toFixed(1)}x`; this.saveVoicePrefs({ rate: v }); };
    drawer.querySelector('#vsPitchSlider').oninput = (e) => { const v = Number(e.target.value); drawer.querySelector('#vsPitchVal').textContent = v.toFixed(2); this.saveVoicePrefs({ pitch: v }); };
    drawer.querySelector('#vsVolSlider').oninput = (e) => { const v = Number(e.target.value); drawer.querySelector('#vsVolVal').textContent = `${Math.round(v * 100)}%`; this.saveVoicePrefs({ volume: v }); };
    drawer.querySelector('#vsVoiceSelect').onchange = (e) => this.saveVoicePrefs({ voiceName: e.target.value });
    drawer.querySelector('#vsTestBtn').onclick = () => {
      this._unlockAiAudio();
      this.saveVoicePrefs({ enabled: true }); drawer.querySelector('#vsVoiceEnabled').checked = true;
      this.showToast('AI အသံ စမ်းသပ်ဖွင့်နေသည်...');
      this.speakAiText('မင်္ဂလာပါ၊ ကျွန်တော် TIVO AI ပါ။ အသံနှုန်းနှင့် အသံအနေအထား အဆင်ပြေပါသလား။');
    };

    const stopRecog = () => { try { if (activeRecog) activeRecog.stop(); } catch (_) {} activeRecog = null; liveOrb.classList.remove('is-listening'); drawer.querySelector('#tivoAiMicBtn')?.classList.remove('mic-recording'); };
    const startSpeechListen = (onResultText, forLive = false) => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { this.showToast('ဤ Browser တွင် အသံဖမ်းစနစ် မပံ့ပိုးသေးပါ — Chrome ဖြင့် သုံးကြည့်ပါ'); return; }
      this.stopAiVoice(); stopRecog();
      const rec = new SR(); activeRecog = rec;
      const curLang = window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my';
      rec.lang = curLang === 'en' ? 'en-US' : curLang === 'th' ? 'th-TH' : 'my-MM';
      rec.interimResults = true; rec.continuous = false;
      let finalStr = '';
      if (forLive) { liveOrb.classList.add('is-listening'); liveState.textContent = 'နားထောင်နေသည်... ပြောပါ'; liveState.dataset.mode = 'listening'; }
      else { drawer.querySelector('#tivoAiMicBtn')?.classList.add('mic-recording'); }
      rec.onresult = (ev) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) { const t = ev.results[i][0]?.transcript || ''; if (ev.results[i].isFinal) finalStr += t; else interim += t; }
        const shown = (finalStr + ' ' + interim).trim();
        if (forLive && shown) liveCaption.textContent = shown;
        if (!forLive && shown) inp.value = shown;
      };
      rec.onerror = () => { stopRecog(); if (forLive) { liveState.textContent = 'အသံမကြားလိုက်ပါ — ထပ်နှိပ်ပြောပါ'; liveState.dataset.mode = 'idle'; } };
      rec.onend = () => {
        stopRecog();
        const spoken = finalStr.trim() || (!forLive ? inp.value.trim() : '');
        if (spoken && onResultText) onResultText(spoken);
        else if (forLive) { liveState.textContent = 'အဝိုင်းကို နှိပ်ပြီး စကားပြောပါ'; liveState.dataset.mode = 'idle'; }
      };
      try { rec.start(); } catch (_) { stopRecog(); }
    };

    const sheetBox = drawer.querySelector('.tivo-ai-sheet');
    const setLivePane = (open) => {
      isLiveVoiceOpen = open;
      sheetBox?.classList.toggle('mode-live-voice', open);
      if (open) {
        vsPanel.style.display = 'none';
        sheetBox?.classList.remove('mode-voice-settings');
      }
      livePane.style.display = open ? 'flex' : 'none';
      if (!open) { stopRecog(); this.stopAiVoice(); }
    };
    drawer.querySelector('#tivoAiLiveVoiceBtn').onclick = () => {
      this._unlockAiAudio();
      setLivePane(!isLiveVoiceOpen);
      if (isLiveVoiceOpen) {
        this.saveVoicePrefs({ enabled: true });
        liveState.textContent = 'အဝိုင်းကို နှိပ်ပြီး စကားပြောပါ';
      }
    };
    drawer.querySelector('#tivoVoiceExitBtn').onclick = () => setLivePane(false);
    drawer.querySelector('#tivoVoiceStopSpeakBtn').onclick = () => { stopRecog(); this.stopAiVoice(); liveState.textContent = 'အသံရပ်လိုက်ပါပြီ — ထပ်ပြောရန် နှိပ်ပါ'; };
    liveOrb.onclick = () => { this._unlockAiAudio(); if (activeRecog) { stopRecog(); return; } startSpeechListen((spoken) => askAi(spoken, '', true), true); };
    drawer.querySelector('#tivoAiMicBtn').onclick = () => { this._unlockAiAudio(); if (activeRecog) { stopRecog(); return; } startSpeechListen((spoken) => { inp.value = ''; askAi(spoken, '', false); }, false); };

    fab.onclick = () => { if (!this._aiFlags.enabled) return; drawer.classList.add('open'); setTimeout(() => { feed.scrollTop = feed.scrollHeight; }, 50); };
    const closeDrawer = () => { stopRecog(); this.stopAiVoice(); setLivePane(false); drawer.classList.remove('open'); };
    drawer.querySelector('#tivoAiCloseBtn').onclick = closeDrawer;
    drawer.onclick = (e) => { if (e.target === drawer) closeDrawer(); };
    drawer.querySelector('#tivoAiClearBtn').onclick = () => { this.stopAiVoice(); history.length = 0; feed.innerHTML = '<div class="tivo-ai-msg ai">စကားဝိုင်းအသစ် စတင်ပြီးပါပြီ — စာ သို့မဟုတ် အသံဖြင့် မေးမြန်းနိုင်ပါသည်။</div>'; };
    imgInp.onchange = async (e) => { if (!this._aiFlags.visionEnabled) return; const f = e.target.files?.[0]; if (!f) return; pendingImgB64 = await this.compressImageFile(f, 1024); if (pendingImgB64) { prevThumb.src = pendingImgB64; prevBar.style.display = 'flex'; } };
    drawer.querySelector('#tivoAiImgRmBtn').onclick = () => { pendingImgB64 = ''; imgInp.value = ''; prevBar.style.display = 'none'; };

    const setThinking = (on) => { hdrOrb?.classList.toggle('is-thinking', on); fab.classList.toggle('is-thinking', on); if (statusSub) statusSub.textContent = on ? 'စဉ်းစားနေသည်...' : 'စာနှင့် အသံဖြင့် မေးမြန်းနိုင်သည်'; sendBtn.disabled = on; };
    const askAi = async (txt, imgData = '', voiceMode = false) => {
      const q = String(txt || '').trim();
      const useImg = this._aiFlags.visionEnabled ? (imgData || pendingImgB64) : '';
      if (!q && !useImg) return;
      pendingImgB64 = ''; imgInp.value = ''; prevBar.style.display = 'none'; this.stopAiVoice();

      history.push({ role: 'user', text: q || '[Image]' });
      const uEl = document.createElement('div'); uEl.className = 'tivo-ai-msg user';
      uEl.innerHTML = `${useImg ? `<img src="${useImg}" style="max-width:200px;max-height:160px;border-radius:8px;display:block;margin-bottom:6px;cursor:zoom-in;" onclick="window.open(this.src,'_blank')" />` : ''}${q ? `<div>${this.escapeHtml(q)}</div>` : ''}`;
      feed.appendChild(uEl);
      const waitEl = document.createElement('div'); waitEl.className = 'tivo-ai-msg ai';
      waitEl.innerHTML = '<div class="tivo-ai-thinking-row"><div class="tivo-ai-wave"><span></span><span></span><span></span><span></span><span></span></div><span>စဉ်းစားနေသည်...</span></div>';
      feed.appendChild(waitEl); feed.scrollTop = feed.scrollHeight;
      if (voiceMode) { liveState.textContent = 'TIVO AI စဉ်းစားနေသည်...'; liveState.dataset.mode = 'thinking'; }
      setThinking(true);
      try {
        const res = await (await fetch(this.api('/api/ai/assist'), {
          method: 'POST', headers: this.authHeaders(),
          body: JSON.stringify({ text: q, imageBase64: useImg, page: pageKey, voiceMode, lang: window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my', history: history.slice(-6) }),
        })).json();
        const ans = res.reply || res.error || 'ခဏအကြာ ထပ်မံမေးမြန်းပေးပါ။';
        waitEl.innerHTML = `<div>${this.formatAiMarkdown(ans)}</div><div class="ai-msg-tools"><button type="button" class="ai-copy-btn ai-speak-btn">🔊 နားထောင်</button><button type="button" class="ai-copy-btn ai-cp-btn">ကူးယူမည်</button></div>`;
        waitEl.querySelector('.ai-cp-btn')?.addEventListener('click', () => { navigator.clipboard?.writeText(ans); this.showToast('စာသား ကူးယူပြီးပါပြီ'); });
        waitEl.querySelector('.ai-speak-btn')?.addEventListener('click', (ev) => {
          this._unlockAiAudio();
          const b = ev.currentTarget;
          if (b.dataset.playing === '1') { this.stopAiVoice(); b.dataset.playing = '0'; b.textContent = '🔊 နားထောင်'; return; }
          b.dataset.playing = '1'; b.textContent = '⏹ ရပ်မည်';
          this.speakAiText(ans, () => { b.dataset.playing = '0'; b.textContent = '🔊 နားထောင်'; });
        });
        if (res.socialUrls && /(facebook|fb|tiktok|telegram|tg|link|ဆက်သွယ်|လင့်|လင့်)/i.test(q)) {
          const cardDock = document.createElement('div'); cardDock.style.marginTop = '8px';
          if (this.renderSocialLogos(cardDock, res.socialUrls, res.socialLogos || {})) waitEl.appendChild(cardDock);
        }
        history.push({ role: 'assistant', text: ans });
        const vp = this.getVoicePrefs();
        if (voiceMode) {
          liveCaption.textContent = this._cleanTextForSpeech(ans);
          liveState.textContent = 'TIVO AI ပြောနေသည်...'; liveState.dataset.mode = 'speaking';
          this.speakAiText(ans, () => { if (isLiveVoiceOpen) { liveState.textContent = 'အဝိုင်းကို နှိပ်ပြီး ဆက်ပြောပါ'; liveState.dataset.mode = 'idle'; } });
        } else if (vp.enabled && vp.autoSpeak) { this.speakAiText(ans); }
      } catch (_) {
        waitEl.textContent = 'ချိတ်ဆက်မှု ခဏနှေးနေပါသည် — ထပ်မံကြိုးစားပါ။';
        if (voiceMode) liveState.textContent = 'ချိတ်ဆက်မှု ခဏနှေးနေပါသည်';
      } finally { setThinking(false); feed.scrollTop = feed.scrollHeight; }
    };
    drawer.querySelector('#tivoAiForm').onsubmit = (e) => { e.preventDefault(); this._unlockAiAudio(); const v = inp.value.trim(); if (!v && !pendingImgB64) return; inp.value = ''; askAi(v, pendingImgB64, false); };
  },

  // =========================================================================
  // v20.0 STRICT ADMIN-GATED UPDATE ENGINE + CLEAN APP / SIGNED APK INSTALLER
  // =========================================================================
  _deferredInstallPrompt: null,
  _latestUpdateInfo: null,
  _waitingSwReg: null,
  isNativeApk() {
    return Boolean(window.Capacitor) || Boolean(window.TivoAndroid) || /TIVOApp\//i.test(navigator.userAgent || '');
  },
  isStandaloneApp() {
    if (this.isNativeApk()) return true;
    if (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches) return true;
    if (window.navigator.standalone === true || document.referrer.startsWith('android-app://')) return true;
    try { if (sessionStorage.getItem('tivo_app_mode') === '1') return true; } catch (_) {}
    return false;
  },
  getClientVersion() {
    let v = localStorage.getItem('tivo_client_version'); if (!v || this._cmpVer(v, '62.0.0') < 0) { v = '62.0.0'; localStorage.setItem('tivo_client_version', v); }
    if (!v) {
      v = '53.0.0';
      localStorage.setItem('tivo_client_version', v);
    }
    return v;
  },
  getClientReleaseId() {
    return localStorage.getItem('tivo_client_release_id') || '';
  },
  _cmpVer(a, b) {
    const pa = String(a || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      if ((pa[i] || 0) > (pb[i] || 0)) return 1;
      if ((pa[i] || 0) < (pb[i] || 0)) return -1;
    }
    return 0;
  },
  _setProgressVisual(pct, barEl, pctEl, ringCircle) {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    const circLen = 2 * Math.PI * 36;
    if (barEl) barEl.style.width = `${p}%`;
    if (pctEl) pctEl.textContent = `${p}%`;
    if (ringCircle) {
      ringCircle.style.strokeDasharray = `${circLen}`;
      ringCircle.style.strokeDashoffset = `${circLen * (1 - p / 100)}`;
    }
  },
  _runProgress(barEl, pctEl, statusEl, steps, onDone, ringCircle = null) {
    let pct = 0;
    this._setProgressVisual(0, barEl, pctEl, ringCircle);
    const stepTimer = setInterval(() => {
      const inc = pct < 35 ? 6 : pct < 75 ? 4 : pct < 94 ? 3 : 2;
      pct = Math.min(100, pct + inc);
      this._setProgressVisual(pct, barEl, pctEl, ringCircle);
      if (statusEl && steps?.length) {
        const idx = Math.min(steps.length - 1, Math.floor((pct / 100) * steps.length));
        statusEl.textContent = steps[idx];
      }
      if (pct >= 100) {
        clearInterval(stepTimer);
        setTimeout(() => { if (onDone) onDone(); }, 260);
      }
    }, 60);
  },
  async _streamDownloadApk(url, filename, barEl, pctEl, statusEl, ringCircle, onComplete, onFail) {
    try {
      if (statusEl) statusEl.textContent = 'ဖိုင်ချိတ်ဆက်နေသည်...';
      this._setProgressVisual(4, barEl, pctEl, ringCircle);
      const resp = await fetch(url, { cache: 'no-store' });
      if (!resp.ok) throw new Error('APK_UNAVAILABLE');
      const total = Number(resp.headers.get('content-length') || 0);
      if (!resp.body || !total) {
        const blob = await resp.blob();
        this._setProgressVisual(100, barEl, pctEl, ringCircle);
        if (statusEl) statusEl.textContent = 'ဒေါင်းလုဒ်ပြီးဆုံးပါပြီ';
        const bUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = bUrl; a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(bUrl), 4000);
        if (onComplete) onComplete();
        return;
      }
      const reader = resp.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        const pct = Math.min(99, Math.round((received / total) * 100));
        this._setProgressVisual(pct, barEl, pctEl, ringCircle);
        if (statusEl) {
          const mbDone = (received / (1024 * 1024)).toFixed(1);
          const mbTot = (total / (1024 * 1024)).toFixed(1);
          statusEl.textContent = `ဒေါင်းလုဒ်ဆွဲနေသည် (${mbDone} / ${mbTot} MB)`;
        }
      }
      this._setProgressVisual(100, barEl, pctEl, ringCircle);
      if (statusEl) statusEl.textContent = 'ဒေါင်းလုဒ်ပြီးဆုံး — ဖိုင်ဖွင့်ပြီး ထည့်သွင်းပါ';
      const blob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });
      const bUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = bUrl; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(bUrl), 5000);
      if (onComplete) onComplete();
    } catch (e) {
      if (onFail) onFail(e);
    }
  },
  _isTargetedForMe(upd) {
    if (!upd || !upd.enabled) return false;
    if (upd.targetMode !== 'selected') return true;
    const u = this.getUser();
    const uid = u?.userId || '';
    return Boolean(uid && Array.isArray(upd.targetUserIds) && upd.targetUserIds.includes(uid));
  },
  async autoMountGlobalEntryAd() {
    const p = location.pathname.toLowerCase();
    if (p.includes('live.html') || p.includes('admin.html') || p.includes('auth.html')) return;
    const place = p.includes('arena') ? 'arena' : (p.includes('wallet') ? 'wallet' : (p.includes('profile') ? 'profile' : 'store'));
    try {
      const d = await (await fetch(this.api(`/api/ads?placement=${place}`), { cache: 'no-store' })).json();
      if (d?.ok && d.adConfig?.enabled !== false && (d.adConfig?.displayMode || 'fullscreen') !== 'inline' && Array.isArray(d.ads) && d.ads.length) {
        this.openFullscreenAdSequence(d.ads, d.adConfig, place, new URLSearchParams(location.search).has('preview_ad'));
      }
    } catch (_) {}
  },
  async checkAppUpdate({ manual = false } = {}) {
    try {
      const d = await (await fetch(this.api('/api/app-update'), { headers: this.authHeaders(), cache: 'no-store' })).json();
      if (!d.ok || !d.update) return null;
      this._latestUpdateInfo = { ...d.update, apkAvailable: Boolean(d.apkAvailable), apkSizeMb: d.apkSizeMb || '' };
      const curVer = this.getClientVersion();
      const curRel = this.getClientReleaseId();
      const latest = d.update.latestVersion || d.serverVersion || '45.0.0';
      const relId = d.update.releaseId || '';
      // STRICT GATE: Update is ONLY active when Admin explicitly turns it ON for all or this user!
      const eligible = Boolean(d.eligible);
      const hasNew = eligible && (this._cmpVer(latest, curVer) > 0 || (Boolean(relId) && relId !== curRel));
      const skippedKey = `tivo_skip_rel_${relId || latest}`;
      window.dispatchEvent(new CustomEvent('tivo:updateinfo', { detail: { update: this._latestUpdateInfo, hasNew, eligible, curVer } }));
      this._renderUserUpgradeBanner(hasNew, curVer, this._latestUpdateInfo);
      if (manual) {
        this.openUpdateModal(this._latestUpdateInfo, hasNew);
      } else if (hasNew && (d.update.forceUpdate || sessionStorage.getItem(skippedKey) !== '1')) {
        this.openUpdateModal(this._latestUpdateInfo, true);
      }
      return { update: this._latestUpdateInfo, hasNew, eligible, curVer };
    } catch (_) {
      return null;
    }
  },
  _renderUserUpgradeBanner(hasNew, curVer, info) {
    const main = document.querySelector('main.page-container');
    if (!main) return;
    let ban = document.getElementById('tivoUserUpdateBanner');
    if (!hasNew || !info) { if (ban) ban.remove(); return; }
    if (!ban) {
      ban = document.createElement('section');
      ban.id = 'tivoUserUpdateBanner';
      ban.className = 'tivo-user-upd-banner';
      main.prepend(ban);
    }
    ban.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
        <img src="/assets/images/tivo-logo.png?v=450" style="width:36px;height:36px;border-radius:10px;flex-shrink:0;" alt="TIVO" />
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:13px;color:#34D399;">${this.escapeHtml(info.title || `TIVO SHOP v${info.latestVersion}`)}</strong>
            <span class="status-pill pill-green" style="font-size:10px;padding:1px 7px;">v${this.escapeHtml(curVer)} → v${this.escapeHtml(info.latestVersion)}</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">ဗားရှင်းအသစ် ရရှိနေပါပြီ — နှိပ်၍ အပ်ဒိတ်တင်ပါ</div>
        </div>
      </div>
      <button type="button" id="tivoUserUpdBanBtn" class="btn btn-primary btn-sm" style="border-radius:999px;flex-shrink:0;">အပ်ဒိတ်ယူမည်</button>`;
    ban.querySelector('#tivoUserUpdBanBtn')?.addEventListener('click', () => this.openUpdateModal(info, true));
  },
  openUpdateModal(upd, hasNew = false) {
    const info = upd || this._latestUpdateInfo || { releaseId: '', latestVersion: '45.0.0', title: 'TIVO', changelog: '', forceUpdate: false, apkAvailable: false, apkSizeMb: '' };
    const curVer = this.getClientVersion();
    const isForce = Boolean(info.forceUpdate) && hasNew;
    const skipKey = `tivo_skip_rel_${info.releaseId || info.latestVersion}`;
    let ov = document.getElementById('tivoUpdateModal');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'tivoUpdateModal';
      ov.className = 'sheet-overlay'; ov.style.zIndex = '950';
      ov.style.zIndex = '245';
      document.body.appendChild(ov);
    }
    ov.innerHTML = `<div class="sheet-box tivo-upd-box" style="max-width:420px;">
      <div class="tivo-upd-hero">
        <div class="ps-icon-ring-wrap">
          <svg class="ps-ring-svg" viewBox="0 0 84 84"><circle class="ps-ring-bg" cx="42" cy="42" r="36" /><circle class="ps-ring-fg" id="tivoUpdRing" cx="42" cy="42" r="36" /></svg>
          <img src="/assets/images/tivo-logo.png?v=450" class="ps-ring-logo" alt="TIVO" />
        </div>
        <span class="status-pill ${hasNew ? 'pill-green' : 'pill-blue'}" style="margin-bottom:6px;">${hasNew ? `ဗားရှင်းအသစ် v${this.escapeHtml(info.latestVersion)}` : `နောက်ဆုံးဗားရှင်း v${this.escapeHtml(curVer)}`}</span>
        <h3 style="font-size:17px;font-weight:900;line-height:1.35;">${hasNew ? this.escapeHtml(info.title || `TIVO v${info.latestVersion}`) : 'နောက်ဆုံးဗားရှင်း ဖြစ်နေပါသည်'}</h3>
        <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${hasNew ? `လက်ရှိ v${this.escapeHtml(curVer)} → v${this.escapeHtml(info.latestVersion)}` : 'လက်ရှိတွင် အပ်ဒိတ်အသစ် မရှိသေးပါ။'}</div>
      </div>

      ${hasNew && info.changelog ? `<div class="tivo-upd-notes">${this.linkify(info.changelog)}</div>` : ''}

      <div id="tivoUpdProgWrap" class="tivo-prog-wrap" style="display:none;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span id="tivoUpdStatusTxt" style="font-size:12px;font-weight:800;color:#34D399;">အပ်ဒိတ် စတင်နေသည်...</span>
          <strong id="tivoUpdPctTxt" style="font-size:13.5px;color:#34D399;">0%</strong>
        </div>
        <div class="tivo-prog-track"><div id="tivoUpdBarFill" class="tivo-prog-fill ps-green-fill" style="width:0%;"></div></div>
      </div>

      <div id="tivoUpdBtns" style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
        ${hasNew ? `<button type="button" id="tivoStartOtaBtn" class="btn btn-success ps-install-primary" style="width:100%;">အပ်ဒိတ်တင်မည်</button>` : ''}
        ${hasNew && info.apkAvailable ? `<button type="button" id="tivoUpdApkBtn" class="btn btn-primary" style="width:100%;border-radius:999px;">Android APK ဒေါင်းလုဒ်${info.apkSizeMb ? ` (${this.escapeHtml(info.apkSizeMb)} MB)` : ''}</button>` : ''}
        ${!isForce ? `<button type="button" id="tivoSkipUpdBtn" class="btn btn-ghost" style="width:100%;border-radius:999px;">${hasNew ? 'နောက်မှ' : 'ပိတ်မည်'}</button>` : ''}
      </div>
    </div>`;

    ov.classList.add('open');
    if (!isForce) {
      ov.onclick = (e) => {
        if (e.target === ov) {
          if (hasNew) sessionStorage.setItem(skipKey, '1');
          ov.classList.remove('open');
        }
      };
    } else {
      ov.onclick = null;
    }

    ov.querySelector('#tivoSkipUpdBtn')?.addEventListener('click', () => {
      if (hasNew) sessionStorage.setItem(skipKey, '1');
      ov.classList.remove('open');
    });

    const startProgressUi = () => {
      ov.querySelector('#tivoUpdBtns').style.display = 'none';
      ov.querySelector('#tivoUpdProgWrap').style.display = 'block';
      ov.querySelector('.ps-icon-ring-wrap')?.classList.add('is-downloading');
    };

    ov.querySelector('#tivoStartOtaBtn')?.addEventListener('click', async () => {
      startProgressUi();
      try {
        if ('serviceWorker' in navigator) {
          const reg = this._waitingSwReg || await navigator.serviceWorker.getRegistration('/sw.js');
          if (reg) {
            reg.active?.postMessage({ type: 'APPLY_ADMIN_UPDATE' });
            await reg.update().catch(() => {});
            reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
          }
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.filter((k) => !k.includes('studio')).map((k) => caches.delete(k)));
        }
      } catch (_) {}

      this._runProgress(
        ov.querySelector('#tivoUpdBarFill'),
        ov.querySelector('#tivoUpdPctTxt'),
        ov.querySelector('#tivoUpdStatusTxt'),
        [
          'ဗားရှင်းအသစ် ချိတ်ဆက်နေသည်...',
          'စနစ်ဖိုင်များ ဒေါင်းလုဒ်ဆွဲနေသည်...',
          'အဆင့်မြှင့်တင်မှု ထည့်သွင်းနေသည်...',
          'အပ်ဒိတ်ပြီးဆုံးပါပြီ — ပြန်လည်ဖွင့်နေသည်...'
        ],
        () => {
          localStorage.setItem('tivo_client_version', String(info.latestVersion || '45.0.0'));
          if (info.releaseId) localStorage.setItem('tivo_client_release_id', String(info.releaseId));
          sessionStorage.removeItem(skipKey);
          this.showToast(`TIVO v${info.latestVersion} အပ်ဒိတ်ပြီးပါပြီ`);
          setTimeout(() => { location.replace(`${location.pathname}?_upd=${encodeURIComponent(info.releaseId || Date.now())}${location.hash}`); }, 300);
        },
        ov.querySelector('#tivoUpdRing')
      );
    });

    ov.querySelector('#tivoUpdApkBtn')?.addEventListener('click', () => {
      startProgressUi();
      this._streamDownloadApk(
        this.api('/api/app-apk'),
        `TIVO-v${info.latestVersion || '45.0.0'}.apk`,
        ov.querySelector('#tivoUpdBarFill'),
        ov.querySelector('#tivoUpdPctTxt'),
        ov.querySelector('#tivoUpdStatusTxt'),
        ov.querySelector('#tivoUpdRing'),
        () => {
          localStorage.setItem('tivo_client_version', String(info.latestVersion || '45.0.0'));
          if (info.releaseId) localStorage.setItem('tivo_client_release_id', String(info.releaseId));
          this.showToast('APK ဒေါင်းလုဒ်ပြီးပါပြီ — ဖွင့်ပြီး ထည့်သွင်းပါ');
          setTimeout(() => ov.classList.remove('open'), 900);
        },
        () => {
          ov.querySelector('.ps-icon-ring-wrap')?.classList.remove('is-downloading');
          ov.querySelector('#tivoUpdProgWrap').style.display = 'none';
          ov.querySelector('#tivoUpdBtns').style.display = 'flex';
          this.showToast('APK ဖိုင် ပြင်ဆင်နေဆဲဖြစ်ပါသည်');
        }
      );
    });
  },

  // DEDICATED ANDROID APK INSTALL SHEET (STRICTLY SEPARATED FROM CHROME WEB INSTALL)
  async openAppInstallModal() {
    if (this.isStandaloneApp()) return;
    let apkStatus = { available: false, downloadUrl: '', sizeMb: '' };
    try {
      const r = await (await fetch(this.api('/api/app-apk/status'), { cache: 'no-store' })).json();
      if (r.ok) apkStatus = r;
    } catch (_) {}

    const hasApk = Boolean(apkStatus.available);
    const sizeLabel = hasApk && apkStatus.sizeMb ? `${apkStatus.sizeMb} MB` : 'v43.0';

    let ov = document.getElementById('tivoInstallModal');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'tivoInstallModal';
      ov.className = 'sheet-overlay ps-sheet-overlay';
      ov.style.zIndex = '240';
      document.body.appendChild(ov);
    }

    ov.innerHTML = `<div class="sheet-box ps-store-sheet">
      <div class="ps-sheet-handle"></div>
      <div class="ps-store-header">
        <div class="ps-icon-ring-wrap" id="psRingWrap">
          <svg class="ps-ring-svg" viewBox="0 0 84 84"><circle class="ps-ring-bg" cx="42" cy="42" r="36" /><circle class="ps-ring-fg" id="psInstallRing" cx="42" cy="42" r="36" /></svg>
          <img src="/assets/images/tivo-logo.png?v=450" class="ps-ring-logo" alt="TIVO SHOP" />
        </div>
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:17.5px;font-weight:900;line-height:1.2;">TIVO SHOP</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="tivoInstCloseBtn" style="padding:4px 9px;">✕</button>
          </div>
          <div style="font-size:12px;color:#34D399;font-weight:800;margin-top:2px;">Official Android APK • Verified</div>
          <div class="ps-meta-row">
            <span>4.9 ★</span>
            <span>•</span>
            <span>${this.escapeHtml(sizeLabel)}</span>
            <span>•</span>
            <span>အခမဲ့</span>
          </div>
        </div>
      </div>

      <div class="ps-stat-strip">
        <div><strong>4.9 ★</strong><span>အဆင့်သတ်မှတ်ချက်</span></div>
        <div><strong>${this.escapeHtml(sizeLabel)}</strong><span>Android APK</span></div>
        <div><strong>24/7</strong><span>တိုက်ရိုက်ဝန်ဆောင်မှု</span></div>
      </div>

      <div id="tivoInstProgWrap" class="tivo-prog-wrap" style="display:none;margin-top:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span id="tivoInstStatusTxt" style="font-size:12px;font-weight:800;color:#34D399;">TIVO-SHOP.apk ဒေါင်းလုဒ်ဆွဲနေသည်...</span>
          <strong id="tivoInstPctTxt" style="font-size:13.5px;color:#34D399;">0%</strong>
        </div>
        <div class="tivo-prog-track"><div id="tivoInstBarFill" class="tivo-prog-fill ps-green-fill" style="width:0%;"></div></div>
      </div>

      <div id="tivoInstBtns" style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
        ${hasApk
          ? `<button type="button" id="tivoDownloadApkBtn" class="btn btn-success ps-install-primary" style="width:100%;">Android APK ဒေါင်းလုဒ်ဆွဲ ထည့်သွင်းမည် (${this.escapeHtml(apkStatus.sizeMb)} MB)</button>`
          : '<button type="button" id="tivoRecheckApkBtn" class="btn btn-primary ps-install-primary" style="width:100%;">APK အခြေအနေ ပြန်လည်စစ်ဆေးမည်</button>'}
      </div>
    </div>`;

    ov.classList.add('open');
    ov.querySelector('#tivoInstCloseBtn').onclick = () => ov.classList.remove('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
    ov.querySelector('#tivoRecheckApkBtn')?.addEventListener('click', () => this.openAppInstallModal());

    const showProg = () => {
      ov.querySelector('#tivoInstBtns').style.display = 'none';
      ov.querySelector('#tivoInstProgWrap').style.display = 'block';
      ov.querySelector('#psRingWrap')?.classList.add('is-downloading');
    };
    const resetProg = () => {
      ov.querySelector('#psRingWrap')?.classList.remove('is-downloading');
      ov.querySelector('#tivoInstProgWrap').style.display = 'none';
      ov.querySelector('#tivoInstBtns').style.display = 'flex';
    };

    ov.querySelector('#tivoDownloadApkBtn')?.addEventListener('click', () => {
      showProg();
      const targetUrl = apkStatus.downloadUrl.startsWith('http') ? apkStatus.downloadUrl : this.api(apkStatus.downloadUrl || '/api/app-apk');
      this._streamDownloadApk(
        targetUrl,
        'TIVO-SHOP.apk',
        ov.querySelector('#tivoInstBarFill'),
        ov.querySelector('#tivoInstPctTxt'),
        ov.querySelector('#tivoInstStatusTxt'),
        ov.querySelector('#psInstallRing'),
        () => {
          this.showToast('TIVO-SHOP.apk ဒေါင်းလုဒ်ပြီးပါပြီ — ဖွင့်ပြီး Install နှိပ်ပါ');
          setTimeout(() => ov.classList.remove('open'), 1000);
        },
        () => {
          resetProg();
          location.href = targetUrl;
        }
      );
    });
  },
  _initPwaAndUpdateWatcher() {
    if (window.__TIVO_INSTALL_PROMPT && !this._deferredInstallPrompt) {
      this._deferredInstallPrompt = window.__TIVO_INSTALL_PROMPT;
    }
    if (this.isStandaloneApp()) {
      document.getElementById('storeInstallBanner')?.remove();
      document.getElementById('openInstallAppBtn')?.remove();
    }
    setTimeout(() => this.checkAppUpdate({ manual: false }), 1400);
      // Managed by v53 monotonic Google 2-stage Ad
    // Keep Background Phone Push Subscription automatically synced with server VAPID key
    if (this.getToken() && 'Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator && 'PushManager' in window && !window._tivoPushSynced) {
      window._tivoPushSynced = true;
      setTimeout(async () => {
        try {
          const reg = await navigator.serviceWorker.ready;
          const keyRes = await (await fetch(this.api('/api/push/vapid-public-key'), { cache: 'no-store' })).json();
          if (!keyRes?.publicKey) return;
          let sub = await reg.pushManager.getSubscription();
          const savedPub = localStorage.getItem('tivo_vapid_pub') || '';
          if (!sub || (savedPub && savedPub !== keyRes.publicKey)) {
            if (sub) { try { await sub.unsubscribe(); } catch (_) {} }
            sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this._urlBase64ToUint8Array(keyRes.publicKey) });
          }
          localStorage.setItem('tivo_vapid_pub', keyRes.publicKey);
          const u = this.getUser();
          await fetch(this.api('/api/push/subscribe'), {
            method: 'POST', headers: this.authHeaders(),
            body: JSON.stringify({ subscription: sub, role: 'user', userId: u?.userId || '', lang: window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my', prefs: u?.notifyPrefs || { enabled: true, live: true, orders: true, tournaments: true } }),
          });
        } catch (_) {}
      }, 1400);
    }
    if (typeof io !== 'undefined' && !window._tivoUpdSocketBound) {
      window._tivoUpdSocketBound = true;
      const su = io(window.TCG_API_BASE || undefined);
      su.on('app:update-available', (upd) => {
        if (!upd) return;
        this._latestUpdateInfo = upd;
        if (this._isTargetedForMe(upd)) {
          sessionStorage.removeItem(`tivo_skip_rel_${upd.releaseId || upd.latestVersion}`);
          this.openUpdateModal(upd, true);
        }
      });
      su.on('app:update-disabled', () => {
        document.getElementById('tivoUpdateModal')?.classList.remove('open');
      });
    }
  },

  // DEDICATED FULL-SCREEN BAN / SUSPENSION & APPEAL SYSTEM
  _banCountdownTimer: null,
  _renderBanOverlay(user, ban, latestAppeal = null) {
    let ov = document.getElementById('tivoBanScreenOverlay');
    if (!ban) {
      if (this._banCountdownTimer) { clearInterval(this._banCountdownTimer); this._banCountdownTimer = null; }
      if (ov) ov.remove();
      return;
    }
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'tivoBanScreenOverlay';
      ov.className = 'tivo-ban-screen';
      document.body.appendChild(ov);
    }
    const isPerm = Boolean(ban.permanent);
    const expDate = ban.expiresAt ? new Date(ban.expiresAt) : null;
    const isPendingAppeal = latestAppeal && latestAppeal.status === 'PENDING';
    const isRejectedAppeal = latestAppeal && latestAppeal.status === 'REJECTED';

    ov.innerHTML = `
      <div class="tivo-ban-card">
        <div style="text-align:center;margin-bottom:14px;">
          <div class="tivo-ban-shield">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4M12 16h.01"/></svg>
          </div>
          <span class="status-pill ${isPerm ? 'pill-red' : 'pill-amber'}" style="margin-bottom:8px;">${isPerm ? 'အမြဲတမ်း ပိတ်ထားသည် (PERMANENT BLOCK)' : 'ယာယီ ပိတ်ထားသည် (TEMPORARY BLOCK)'}</span>
          <h1 style="font-size:18px;font-weight:900;margin-top:6px;">သင့်အကောင့်ကို ကန့်သတ်ထားပါသည်</h1>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">Account: <strong>${this.escapeHtml(user.name)}</strong> (${this.escapeHtml(user.userId)})</div>
        </div>

        <div class="tivo-ban-info-box">
          <div style="font-size:11px;font-weight:900;color:#EF4444;letter-spacing:0.06em;">ချိုးဖောက်မှု အကြောင်းပြချက် (VIOLATION REASON)</div>
          <div style="font-size:14px;font-weight:800;margin-top:4px;line-height:1.5;">${this.escapeHtml(ban.reason || 'TIVO စည်းကမ်းချက် ချိုးဖောက်မှု')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);font-size:11.5px;">
            <div><span style="color:var(--text-muted);display:block;">ပိတ်လိုက်သည့်အချိန်</span><strong>${ban.createdAt ? new Date(ban.createdAt).toLocaleString() : '-'}</strong></div>
            <div><span style="color:var(--text-muted);display:block;">ပြန်ပွင့်မည့်အချိန်</span><strong style="color:${isPerm ? '#EF4444' : '#F59E0B'};">${isPerm ? 'အမြဲတမ်း (အယူခံအောင်မြင်မှ)' : (expDate ? expDate.toLocaleString() : '-')}</strong></div>
          </div>
          ${!isPerm && expDate ? `<div style="margin-top:10px;padding:9px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.4);text-align:center;"><span style="font-size:11px;color:var(--text-secondary);display:block;">ကျန်ရှိနေသော စောင့်ဆိုင်းချိန်</span><strong id="tivoBanCountdown" style="font-size:18px;color:#F59E0B;letter-spacing:0.06em;">--:--:--</strong></div>` : ''}
        </div>

        ${isPendingAppeal ? `
          <div class="tivo-appeal-status-box pending">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
              <strong style="color:#F59E0B;font-size:13.5px;">အယူခံ စစ်ဆေးစောင့်ဆိုင်းနေသည် (PENDING REVIEW)</strong>
              <span class="status-pill pill-amber">${this.escapeHtml(latestAppeal.id)}</span>
            </div>
            <p style="font-size:12.5px;color:var(--text-secondary);line-height:1.55;">သင်တင်သွင်းထားသော အယူခံကို TIVO စစ်ဆေးရေးအဖွဲ့မှ စစ်ဆေးနေပါသည်။ အဖြေထွက်သည်နှင့် ဤစခရင်တွင် အလိုအလျောက် ပြောင်းလဲပေးပါမည်။</p>
            <div style="margin-top:8px;padding:8px 10px;border-radius:9px;background:var(--bg-surface);font-size:12px;">
              <strong>သင့်အယူခံစာ:</strong> ${this.escapeHtml(latestAppeal.message)}
              ${latestAppeal.proofUrl ? `<div style="margin-top:6px;"><img src="${this.escapeHtml(latestAppeal.proofUrl)}" style="max-width:160px;border-radius:8px;cursor:zoom-in;" onclick="window.open('${this.escapeHtml(latestAppeal.proofUrl)}','_blank')" /></div>` : ''}
            </div>
            <button type="button" id="tivoAppealRefreshBtn" class="btn btn-primary btn-sm" style="width:100%;margin-top:10px;">↻ စစ်ဆေးမှုအခြေအနေ ပြန်စစ်မည်</button>
          </div>
        ` : `
          ${isRejectedAppeal ? `
            <div class="alert alert-danger" style="margin-bottom:10px;font-size:12px;">
              <strong>ယခင်အယူခံ ရလဒ် (${this.escapeHtml(latestAppeal.id)}):</strong> ${this.escapeHtml(latestAppeal.adminNote || 'လက်မခံနိုင်ပါ')}
            </div>` : ''}
          <div class="tivo-appeal-form-box">
            <strong style="font-size:14px;display:block;margin-bottom:6px;">အယူခံဝင်မည် (Submit Ban Appeal)</strong>
            <p style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;">မှားယွင်းပိတ်မိသည်ဟု ယူဆပါက အကြောင်းပြချက်နှင့် သက်သေပုံ (Screenshot) တင်၍ အယူခံဝင်နိုင်ပါသည်။</p>
            <div id="tivoAppealAlert"></div>
            <div style="margin-bottom:8px;">
              <label class="field-label">အယူခံ အကြောင်းပြချက် *</label>
              <textarea id="tivoAppealMsg" rows="3" class="field-textarea" placeholder="ဖြစ်စဉ်အသေးစိတ်နှင့် အယူခံဝင်ရသည့် အကြောင်းပြချက်ကို ရေးပါ..."></textarea>
            </div>
            <div style="margin-bottom:8px;">
              <label class="field-label">ဆက်သွယ်ရန် ဖုန်း / Telegram</label>
              <input id="tivoAppealContact" class="field-input" value="${this.escapeHtml(user.phone || user.email || '')}" placeholder="09... / @username" />
            </div>
            <div style="margin-bottom:10px;">
              <label class="field-label">သက်သေပုံ / Screenshot (Optional)</label>
              <input id="tivoAppealProof" type="file" accept="image/*" class="field-input" />
            </div>
            <button type="button" id="tivoAppealSubmitBtn" class="btn btn-gold" style="width:100%;">အယူခံ တင်သွင်းမည်</button>
          </div>
        `}

        <div style="display:flex;justify-content:center;gap:10px;margin-top:14px;">
          <button type="button" id="tivoBanLogoutBtn" class="btn btn-ghost btn-sm">အကောင့်ထွက်မည် (Logout)</button>
        </div>
      </div>`;

    if (this._banCountdownTimer) clearInterval(this._banCountdownTimer);
    if (!isPerm && expDate) {
      const tick = () => {
        const diff = expDate.getTime() - Date.now();
        const el = document.getElementById('tivoBanCountdown');
        if (!el) return;
        if (diff <= 0) {
          el.textContent = 'အချိန်ပြည့်ပြီး — Refresh လုပ်ပါ';
          clearInterval(this._banCountdownTimer);
          setTimeout(() => location.reload(), 1500);
          return;
        }
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        el.textContent = `${d > 0 ? `${d}d ` : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      };
      tick();
      this._banCountdownTimer = setInterval(tick, 1000);
    }

    const proofInp = ov.querySelector('#tivoAppealProof');
    if (proofInp) this.enhanceImageInput(proofInp);

    ov.querySelector('#tivoAppealRefreshBtn')?.addEventListener('click', async () => {
      const d = await (await fetch(this.api('/api/appeals/me'), { headers: this.authHeaders() })).json();
      if (!d.ban) { this._renderBanOverlay(user, null, null); location.reload(); }
      else this._renderBanOverlay(user, d.ban, (d.appeals || [])[0] || null);
    });

    ov.querySelector('#tivoAppealSubmitBtn')?.addEventListener('click', async () => {
      const btn = ov.querySelector('#tivoAppealSubmitBtn');
      const al = ov.querySelector('#tivoAppealAlert');
      const message = ov.querySelector('#tivoAppealMsg')?.value.trim() || '';
      const contact = ov.querySelector('#tivoAppealContact')?.value.trim() || '';
      if (!message) { al.innerHTML = '<div class="alert alert-danger">အယူခံ အကြောင်းပြချက် ရေးထည့်ပါ။</div>'; return; }
      btn.disabled = true; btn.textContent = 'တင်သွင်းနေသည်...';
      try {
        const f = proofInp?.files?.[0];
        const proofBase64 = f ? await this.compressImageFile(f, 1200) : '';
        const d = await (await fetch(this.api('/api/appeals'), {
          method: 'POST', headers: this.authHeaders(),
          body: JSON.stringify({ message, contact, proofBase64 }),
        })).json();
        if (!d.ok) { al.innerHTML = `<div class="alert alert-danger">${this.escapeHtml(d.error || 'Error')}</div>`; return; }
        this._renderBanOverlay(user, ban, d.appeal);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'အယူခံ တင်သွင်းမည်'; }
      }
    });

    ov.querySelector('#tivoBanLogoutBtn')?.addEventListener('click', async () => {
      await this.clearSession();
      location.replace('/auth.html');
    });
  },

  _initBanGate(user) {
    if (!user) return;
    if (user.ban) {
      this._renderBanOverlay(user, user.ban, user.latestAppeal || null);
    }
    if (typeof io !== 'undefined' && !window._tivoBanSocketBound) {
      window._tivoBanSocketBound = true;
      const s = io(window.TCG_API_BASE || undefined);
      s.on('live:user-banned', (ban) => {
        if (ban && ban.userId === user.userId) this._renderBanOverlay(user, ban, null);
      });
      s.on('live:user-unbanned', ({ userId }) => {
        if (userId === user.userId) {
          this._renderBanOverlay(user, null, null);
          this.showToast('သင့်အကောင့်ကို ပြန်လည်ဖွင့်ပေးလိုက်ပါပြီ!');
          setTimeout(() => location.reload(), 900);
        }
      });
      s.on('appeals:updated', (apl) => {
        if (apl && apl.userId === user.userId && document.getElementById('tivoBanScreenOverlay')) {
          fetch(this.api('/api/appeals/me'), { headers: this.authHeaders() }).then((r) => r.json()).then((d) => {
            this._renderBanOverlay(user, d.ban || null, (d.appeals || [])[0] || apl);
          }).catch(() => {});
        }
      });
    }
  },

  _urlBase64ToUint8Array(b64) {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
  },
  async enableWebPush({ role = 'user', prefs = {} } = {}) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return { ok: false, error: 'Background Push not supported on this browser.' };
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return { ok: false, error: 'Notification permission denied.' };
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const keyRes = await (await fetch(this.api('/api/push/vapid-public-key'))).json();
    const oldSub = await reg.pushManager.getSubscription();
    if (oldSub) { try { await oldSub.unsubscribe(); } catch (_) {} }
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this._urlBase64ToUint8Array(keyRes.publicKey) });
    try { localStorage.setItem('tivo_vapid_pub', keyRes.publicKey); } catch (_) {}
    const u = this.getUser();
    await fetch(this.api('/api/push/subscribe'), { method: 'POST', headers: this.authHeaders(), body: JSON.stringify({ subscription: sub, role, userId: u.userId, lang: window.TCG_I18N.detectLang(), prefs }) });
    return { ok: true };
  },
  async disableWebPush() {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) { await fetch(this.api('/api/push/unsubscribe'), { method: 'POST', headers: this.authHeaders(), body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
  },
  _openInboxModal(items) {
    let ov = document.getElementById('t4InboxModal');
    if (!ov) { ov = document.createElement('div'); ov.id = 't4InboxModal'; ov.className = 'sheet-overlay'; ov.style.zIndex = '950'; document.body.appendChild(ov); }
    const rows = Array.isArray(items) ? items : [];
    const fmtTime = (iso) => {
      if (!iso) return '';
      try { return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; }
    };
    const isOnline = navigator.onLine !== false;
    const notifPerm = ('Notification' in window) ? Notification.permission : 'unsupported';
    const deviceLabel = this.isNativeApk() ? 'Android App Connected' : (window.innerWidth <= 640 ? 'Mobile Web Connected' : 'Desktop/Tablet Connected');
    ov.innerHTML = `<div class="sheet-box tivo-inbox-sheet" style="max-width:460px;">
      <div class="section-head sheet-sticky-head" style="margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <strong class="section-label">${this.escapeHtml(window.TCG_I18N ? window.TCG_I18N.t('inbox_title') : 'အသိပေးချက်များ')}</strong>
          <span class="status-pill pill-blue" style="font-size:10.5px;padding:2px 7px;">${rows.length}</span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="closeInboxBtn" aria-label="Close"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>

      <div class="tivo-conn-bar">
        <div style="display:flex;align-items:center;gap:7px;min-width:0;">
          <span class="tivo-conn-dot ${isOnline ? 'ok' : 'off'}"></span>
          <span style="font-size:11.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${isOnline ? deviceLabel : 'Offline'}</span>
        </div>
        ${notifPerm === 'granted'
          ? '<span class="status-pill pill-green" style="font-size:10px;padding:2px 8px;">Push Active</span>'
          : (notifPerm === 'default'
              ? '<button type="button" id="inboxEnablePushBtn" class="btn btn-primary btn-sm" style="padding:4px 10px;font-size:11px;border-radius:999px;">ဖုန်းနိုတီ ဖွင့်မည်</button>'
              : '<span class="status-pill" style="font-size:10px;padding:2px 8px;">In-App Ready</span>')}
      </div>

      <div class="tivo-inbox-list">${rows.length ? rows.map((n) => `
        <a href="${this.escapeHtml(n.externalUrl || n.url || '/')}" ${n.externalUrl ? 'target="_blank" rel="noopener"' : ''} class="tivo-inbox-item ${n.read ? '' : 'is-unread'}">
          <span class="tivo-inbox-dot"></span>
          <div class="tivo-inbox-body">
            <div class="tivo-inbox-top">
              <strong>${this.escapeHtml(this.getLocalizedNotif(n).title)}</strong>
              <span>${this.escapeHtml(fmtTime(n.createdAt))}</span>
            </div>
            <p>${this.escapeHtml(this.getLocalizedNotif(n).body)}</p>
          </div>
        </a>`).join('') : '<div style="text-align:center;color:var(--text-secondary);padding:28px 12px;font-size:13px;">အသိပေးချက်အသစ် မရှိသေးပါ</div>'}
      </div>
    </div>`;
    ov.classList.add('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
    ov.querySelector('#closeInboxBtn').onclick = () => ov.classList.remove('open');
    ov.querySelector('#inboxEnablePushBtn')?.addEventListener('click', async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          await this.subscribePushNotifications?.();
          this.showToast('ဖုန်း Notification ချိတ်ဆက်ဖွင့်လိုက်ပါပြီ');
          ov.classList.remove('open');
        }
      } catch (_) {}
    });
  },
  async initShell({ requireAuth = false } = {}) {
    this.setTheme(this.getTheme());
    document.querySelectorAll('[data-theme-btn]').forEach((b) => { b.onclick = () => this.setTheme(b.dataset.themeBtn); });
    if (window.TCG_I18N) window.TCG_I18N.applyDOM();
    const langBtn = document.getElementById('headerLangBtn');
    if (langBtn && window.TCG_I18N) {
      langBtn.onclick = () => {
        const order = ['my', 'en', 'th'];
        const next = order[(order.indexOf(window.TCG_I18N.detectLang()) + 1) % order.length];
        window.TCG_I18N.setLang(next, false);
        this.showToast(`${window.TCG_I18N.meta[next].name}`);
      };
    }
    if (window.TIVO_MOTION) {
      fetch(this.api('/api/season?app=user'), { headers: this.authHeaders(), cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => { if (d?.season) window.TIVO_MOTION.initSeasonCanvas(d.season); else window.TIVO_MOTION.initSeasonCanvas(); })
        .catch(() => window.TIVO_MOTION.initSeasonCanvas());
      if (typeof io !== 'undefined' && !window._tivoSeasonSocketBound) {
        window._tivoSeasonSocketBound = true;
        io(window.TCG_API_BASE || undefined).on('season:updated', (payload) => {
          if (!payload) return;
          const curU = this.getUser();
          const uid = curU?.userId || '';
          const ovId = uid && payload.userOverrides ? payload.userOverrides[uid] : '';
          const nextSeason = ovId && payload.themes?.[ovId] ? { ...payload.themes[ovId], isPersonalOverride: true } : (payload.globalSeason || payload);
          if (nextSeason && window.TIVO_MOTION?.applyFestivalTheme) window.TIVO_MOTION.applyFestivalTheme(nextSeason);
        });
      }
    }
    const user = await this.syncAuthSession();
    if (requireAuth && !user) { location.replace('/auth.html'); return null; }
    if (user) {
      const av = document.getElementById('headerUserAvatar'), nm = document.getElementById('headerUserName');
      if (av) av.src = user.avatar || '/assets/images/tivo-logo.png?v=450';
      if (nm) nm.textContent = user.name || 'Member';
      const bell = document.getElementById('headerInboxBtn'), badge = document.getElementById('headerInboxBadge');
      if (bell) {
        const loadInbox = async () => {
          try {
            const d = await (await fetch(this.api(`/api/notifications?lang=${encodeURIComponent(window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my')}`), { headers: this.authHeaders() })).json();
            if (d.ok && badge) { badge.style.display = d.unread > 0 ? 'flex' : 'none'; badge.textContent = d.unread > 9 ? '9+' : String(d.unread); }
            return d.items || [];
          } catch (_) { return []; }
        };
        loadInbox();
        bell.onclick = async () => { const items = await loadInbox(); this._openInboxModal(items); fetch(this.api('/api/notifications/read'), { method: 'POST', headers: this.authHeaders() }).catch(() => {}); if (badge) badge.style.display = 'none'; };
      }
    }
    this.enhanceAllImageInputs();
    this._initPwaAndUpdateWatcher();
    if (user) { this._initSiteWideAi(user); this._initBanGate(user); }
    return user;
  },
};


// GLOBAL DIRECT TELEGRAM GROUP / ADMIN DEEP-LINK INTERCEPTOR (APK + MOBILE CHROME)
(function () {
  if (window.__TIVO_TG_LINK_HOOKED) return;
  window.__TIVO_TG_LINK_HOOKED = true;

  function toTelegramDeepLink(raw) {
    const url = String(raw || '').trim().split('?')[0].replace(/\/+$/, '');
    const inv = url.match(/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/(?:\+|joinchat\/)([A-Za-z0-9_\-]+)/i);
    if (inv) return `tg://join?invite=${encodeURIComponent(inv[1])}`;
    const pub = url.match(/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/([A-Za-z0-9_]{3,})(?:\/(\d+))?$/i);
    if (pub) return `tg://resolve?domain=${encodeURIComponent(pub[1])}${pub[2] ? `&post=${pub[2]}` : ''}`;
    return '';
  }

  document.addEventListener('click', (e) => {
    const a = e.target?.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const href = String(a.getAttribute('href') || '').trim();
    if (!href || href.startsWith('#') || href.startsWith('/') || href.startsWith('javascript:')) return;
    const isTg = /^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\//i.test(href) || /^tg:\/\//i.test(href);
    const isExtHttp = /^https?:\/\//i.test(href) && !href.startsWith(location.origin);

    // 1. Inside Android APK: ALWAYS route external & Telegram links via Native MainActivity.openExternalUrl()
    if (window.TivoAndroid && typeof window.TivoAndroid.openExternalUrl === 'function' && (isTg || isExtHttp)) {
      e.preventDefault();
      window.TivoAndroid.openExternalUrl(href);
      return;
    }

    // 2. On Android Mobile Chrome: launch exact `tg://join?invite=...` or `tg://resolve?domain=...` so Telegram jumps STRAIGHT to the Group/Admin page!
    if (isTg && /android/i.test(navigator.userAgent || '')) {
      const deep = href.startsWith('tg://') ? href : toTelegramDeepLink(href);
      if (deep) {
        e.preventDefault();
        location.href = deep;
        // Fallback to https://t.me/... if Telegram app is not installed
        const started = Date.now();
        setTimeout(() => {
          if (!document.hidden && Date.now() - started < 1900) {
            window.open(href, '_blank', 'noopener');
          }
        }, 1200);
      }
    }
  }, true);
})();
