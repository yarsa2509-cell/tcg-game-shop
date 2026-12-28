(function () {
  'use strict';

  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const pathLow = location.pathname.toLowerCase();
  if (pathLow.includes('admin')) return;

  const isStudio = pathLow.includes('studio');
  const platform = isStudio ? 'studio' : 'shop';
  const isNativeApp = Boolean(
    isStudio
      ? (window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent))
      : (window.TivoAndroid || /TIVOApp\//i.test(navigator.userAgent))
  );
  const surface = isNativeApp ? 'app' : 'web';
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtMMSS = (sec) => { const s = Math.max(0, Math.floor(Number(sec || 0))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const getToken = () => {
    if (isStudio) return localStorage.getItem('tivo_studio_token') || '';
    try { return (window.TCG && window.TCG.getToken && window.TCG.getToken()) || localStorage.getItem('tivo_token') || localStorage.getItem('tcg_token') || ''; } catch (_) { return ''; }
  };
  const authHdr = () => {
    const t = getToken();
    return t ? { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` } : { 'Content-Type': 'application/json' };
  };

  const SVG_HEART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  const SVG_GIFT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>';
  const SVG_CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5"/></svg>';
  const SVG_DL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
  const SVG_CLOSE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  const SVG_PLAYSTORE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z" fill="#34A853"/><path d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="#FBBC04"/><path d="M16.1 15.5L12.9 12.3 3.6 21.6c.4.4 1 .4 1.7 0l10.8-6.1z" fill="#EA4335"/><path d="M16.1 9.3L5.3 3.2C4.6 2.8 4 2.8 3.6 3.2l9.3 9.3 3.2-3.2z" fill="#4285F4"/></svg>';

  function toast(msg, ok = true) {
    document.querySelector('.v46-toast')?.remove();
    const d = document.createElement('div');
    d.className = 'v46-toast';
    d.style.borderColor = ok ? '#10B981' : '#F43F5E';
    d.textContent = String(msg || '');
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3400);
  }

  function downloadFileWithProgress(url, fileName, btn, barEl) {
    if (!url) return;
    const progWrap = barEl ? barEl.parentElement : null;
    if (progWrap) progWrap.style.display = 'block';
    if (btn) { btn.disabled = true; btn.textContent = 'ဒေါင်းလုဒ်ဆွဲနေသည်...'; }
    const xhr = new XMLHttpRequest();
    xhr.open('GET', api(url), true);
    xhr.responseType = 'blob';
    xhr.onprogress = (ev) => {
      if (ev.lengthComputable && barEl) {
        const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
        barEl.style.width = `${pct}%`;
        if (btn) btn.textContent = `သွင်းရန် ပြင်ဆင်နေသည် (${pct}%)`;
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const blobUrl = URL.createObjectURL(xhr.response);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName || (isStudio ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk');
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
        if (btn) { btn.disabled = false; btn.textContent = 'ဖုန်း Download ထဲ သိမ်းပြီး — ဖွင့်၍ Install လုပ်ပါ'; }
        toast('APK ဖိုင်ကို ဖုန်း Download ဖိုဒါထဲ ဒေါင်းလုဒ်ပြီးပါပြီ');
      } else {
        if (btn) { btn.disabled = false; btn.textContent = 'သွင်းရန် (ထပ်စမ်းမည်)'; }
        window.location.href = api(url);
      }
    };
    xhr.onerror = () => { if (btn) { btn.disabled = false; btn.textContent = 'သွင်းရန်'; } window.location.href = api(url); };
    xhr.send();
  }

  function trackAd(id, event) {
    if (!id) return;
    fetch(api(`/api/v46/ads/${encodeURIComponent(id)}/track`), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }),
    }).catch(() => {});
  }

  function enforceAppDownloadSeparation() {
    if (isStudio) {
      document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('#stInstallPwaBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => { el.style.display = 'none'; });
      return;
    }
    document.querySelectorAll('#userStudioApkBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => el.remove());
    const oldGuideBtn = document.getElementById('userStudioGuideBtn');
    if (oldGuideBtn) {
      oldGuideBtn.textContent = 'TIVO STUDIO လမ်းညွှန်';
      oldGuideBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); toast('TIVO STUDIO ကို ဝဘ်ဆိုက် (/studio.html) မှ တိုက်ရိုက်ဖွင့်ပြီး Live လွှင့်နိုင်ပါသည်'); };
    }
    if (isNativeApp) {
      document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"], .pwa-install-banner, #pwaInstallBanner').forEach((el) => { el.style.display = 'none'; });
      return;
    }
    if (!isLivePage && !sessionStorage.getItem('v46_dismiss_install_shop') && !document.getElementById('v46InstallStrip')) {
      const strip = document.createElement('div');
      strip.id = 'v46InstallStrip';
      strip.className = 'v46-install-strip';
      strip.innerHTML = `<div class="v46-install-meta"><img src="/assets/images/tivo-logo.png?v=460" class="v46-install-ico" alt="TIVO SHOP" /><div class="v46-install-txt"><strong>TIVO SHOP Official App</strong><small>Google Play ပုံစံ တိုက်ရိုက်ဒေါင်းလုဒ် • APK</small></div></div><div class="v46-install-actions"><button type="button" id="v46InstallStripBtn" class="v46-btn v46-btn-primary v46-btn-sm">${SVG_DL}<span>သွင်းရန်</span></button><button type="button" id="v46InstallStripClose" class="v46-btn v46-btn-sm" aria-label="Close" style="padding:6px 8px;">${SVG_CLOSE}</button></div>`;
      const header = document.querySelector('header, .topbar');
      if (header && header.parentNode) header.parentNode.insertBefore(strip, header.nextSibling);
      else document.body.insertBefore(strip, document.body.firstChild);
      strip.querySelector('#v46InstallStripClose').onclick = () => { sessionStorage.setItem('v46_dismiss_install_shop', '1'); strip.remove(); };
      strip.querySelector('#v46InstallStripBtn').onclick = () => {
        openPlayStoreInstallModal({
          title: 'TIVO SHOP Official App', subtitle: 'ဂိမ်းစိန်၊ UC၊ Wallet နှင့် Live ကြည့်ရှုမှု တိုက်ရိုက်သုံးရန်',
          promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-SHOP.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
          appIconUrl: '/assets/images/tivo-logo.png?v=460', mediaType: 'image', mediaUrl: '/assets/images/og-banner.png?v=460',
          appRating: '4.9', appCategory: 'Shopping', appDeveloper: 'TIVO Official',
          fileUrl: '/api/app-apk', fileName: 'TIVO-SHOP.apk', fileLabel: 'သွင်းရန် (TIVO SHOP APK)', skipSeconds: 0,
        }, true);
      };
    }
  }

  function openPlayStoreInstallModal(ad, isManual = false, onDone) {
    if (!ad) return;
    trackAd(ad.id, 'impression');
    document.getElementById('v46GpOverlay')?.remove();
    const ov = document.createElement('div');
    ov.id = 'v46GpOverlay';
    ov.className = 'v46-gp-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl;
    const skipSecs = isManual ? 0 : Math.max(0, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
    const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=460' : '/assets/images/tivo-logo.png?v=460');
    ov.innerHTML = `<div class="v46-gp-sheet"><div class="v46-gp-top"><span class="v46-gp-badge">${isManual ? 'OFFICIAL APP' : 'SPONSORED'}</span><button type="button" id="v46GpSkip" class="v46-gp-skip" ${skipSecs > 0 ? 'disabled' : ''}>${skipSecs > 0 ? fmtMMSS(skipSecs) : 'ပိတ်မည်'}</button></div><div class="v46-gp-body"><div class="v46-gp-head"><img src="${esc(ico)}" class="v46-gp-ico" alt="" /><div style="min-width:0;flex:1;"><h2 class="v46-gp-title">${esc(ad.title)}</h2>${ad.subtitle ? `<div class="v46-gp-sub">${esc(ad.subtitle)}</div>` : ''}<div class="v46-gp-verified">${SVG_PLAYSTORE}<span>Google Play Style • Verified</span></div></div></div><div class="v46-gp-meta"><div><small>အဆင့်သတ်မှတ်ချက်</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div><div><small>အမျိုးအစား</small><strong>${esc(ad.appCategory || 'App')}</strong></div><div><small>ထုတ်လုပ်သူ</small><strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px;">${esc(ad.appDeveloper || 'TIVO Official')}</strong></div></div><div class="v46-gp-media">${isVid ? `<video id="v46GpVid" src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline controls preload="metadata"></video>` : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=460'))}" alt="" />`}</div>${ad.promoHeadline ? `<div class="v46-gp-headline">${esc(ad.promoHeadline)}</div>` : ''}</div><div class="v46-gp-foot"><div class="v46-prog-wrap"><div class="v46-prog-fill" id="v46GpProg"></div></div>${hasFile ? `<button type="button" id="v46GpInstall" class="v46-gp-install">${SVG_DL}<span>${esc(ad.fileLabel || 'သွင်းရန်')}</span></button>` : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" id="v46GpCta" class="v46-gp-install" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'ဖွင့်ကြည့်ရန်')}</a>` : '')}${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" id="v46GpSec" class="v46-gp-sec-link" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ကြည့်ရန်')}</a>` : ''}</div></div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('open'));
    let tmr = null;
    const skipBtn = ov.querySelector('#v46GpSkip');
    const close = () => { clearInterval(tmr); ov.querySelector('video')?.pause?.(); ov.classList.remove('open'); setTimeout(() => { ov.remove(); if (onDone) onDone(); }, 180); };
    if (skipSecs > 0) {
      let rem = skipSecs;
      tmr = setInterval(() => { rem -= 1; if (rem <= 0) { clearInterval(tmr); skipBtn.disabled = false; skipBtn.textContent = 'ပိတ်မည်'; } else skipBtn.textContent = fmtMMSS(rem); }, 1000);
    }
    skipBtn.onclick = () => { if (!skipBtn.disabled) close(); };
    ov.querySelector('#v46GpInstall')?.addEventListener('click', (e) => { trackAd(ad.id, 'click'); downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, ov.querySelector('#v46GpProg')); });
    ov.querySelector('#v46GpCta')?.addEventListener('click', () => trackAd(ad.id, 'click'));
    ov.querySelector('#v46GpSec')?.addEventListener('click', () => trackAd(ad.id, 'click'));
  }

  window.TIVO_V46 = { openPlayStoreInstallModal, downloadFileWithProgress, toast, platform, surface, isNativeApp };

  async function mountV46Ads() {
    if (isLivePage || pathLow.includes('auth.html')) return;
    const forcePreview = new URLSearchParams(location.search).has('preview_ad');
    try {
      const d = await (await fetch(api(`/api/v46/ads?platform=${platform}&surface=${surface}&placement=all`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const topAd = d.ads.find((a) => a.placement === 'top_banner');
      if (topAd && !document.getElementById('v46TopBanner')) {
        const b = document.createElement('div');
        b.id = 'v46TopBanner'; b.className = 'v46-top-banner';
        b.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>${esc(topAd.title)}</strong>${topAd.subtitle ? ` • ${esc(topAd.subtitle)}` : ''}</span><div style="display:flex;gap:6px;flex-shrink:0;"><a href="${esc(topAd.ctaUrl || '#')}" class="v46-btn v46-btn-primary v46-btn-sm">${esc(topAd.ctaLabel || 'ဖွင့်မည်')}</a><button type="button" class="v46-btn v46-btn-sm" id="v46TopBnX" style="padding:4px 8px;">${SVG_CLOSE}</button></div>`;
        document.body.insertBefore(b, document.body.firstChild);
        trackAd(topAd.id, 'impression');
        b.querySelector('#v46TopBnX').onclick = () => b.remove();
        b.querySelector('a')?.addEventListener('click', () => trackAd(topAd.id, 'click'));
      }
      const dockAd = d.ads.find((a) => a.placement === 'bottom_dock');
      if (dockAd && !document.getElementById('v46BottomDock') && !sessionStorage.getItem('v46_dock_closed')) {
        const dk = document.createElement('div');
        dk.id = 'v46BottomDock'; dk.className = 'v46-bottom-dock';
        dk.innerHTML = `<div style="min-width:0;flex:1;"><strong style="display:block;font-size:12.5px;">${esc(dockAd.title)}</strong><small style="color:#94A3B8;font-size:11px;">${esc(dockAd.subtitle || '')}</small></div><button type="button" class="v46-btn v46-btn-primary v46-btn-sm" id="v46DockGo">${esc(dockAd.fileUrl ? dockAd.fileLabel : dockAd.ctaLabel)}</button><button type="button" class="v46-btn v46-btn-sm" id="v46DockX" style="padding:4px 8px;">${SVG_CLOSE}</button>`;
        document.body.appendChild(dk);
        trackAd(dockAd.id, 'impression');
        dk.querySelector('#v46DockX').onclick = () => { sessionStorage.setItem('v46_dock_closed', '1'); dk.remove(); };
        dk.querySelector('#v46DockGo').onclick = () => { trackAd(dockAd.id, 'click'); if (dockAd.fileUrl) openPlayStoreInstallModal(dockAd, true); else if (dockAd.ctaUrl) location.href = dockAd.ctaUrl; };
      }
      const fsAds = d.ads.filter((a) => a.placement === 'interstitial' || a.placement === 'all');
      if (fsAds.length) {
        const dayKey = `v46_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
        const count = Number(localStorage.getItem(dayKey) || 0);
        const cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
        const shownInTab = sessionStorage.getItem(`v46_tab_ad_${platform}`) === '1';
        if (forcePreview || (count < cap && !shownInTab)) {
          if (!forcePreview) { localStorage.setItem(dayKey, String(count + 1)); sessionStorage.setItem(`v46_tab_ad_${platform}`, '1'); }
          setTimeout(() => { if (!document.getElementById('stFsHud')?.closest('.is-fullscreen')) openPlayStoreInstallModal(fsAds[0], false); }, 1100);
        }
      }
    } catch (_) {}
  }

  function enhanceLiveViewerPage() {
    if (!isLivePage) return;
    document.getElementById('regReportBtn')?.remove();
    const stage = document.getElementById('regVideoStage');
    let lastTap = 0;
    if (stage && !stage.dataset.v46TapBound) {
      stage.dataset.v46TapBound = '1';
      stage.addEventListener('click', (ev) => {
        if (ev.target.closest('button, a, input, form')) return;
        const now = Date.now();
        if (now - lastTap < 360) {
          const r = stage.getBoundingClientRect();
          const burst = document.createElement('span');
          burst.className = 'v46-tt-heart-burst';
          burst.innerHTML = SVG_HEART;
          burst.style.left = `${ev.clientX - r.left}px`;
          burst.style.top = `${ev.clientY - r.top}px`;
          stage.appendChild(burst);
          setTimeout(() => burst.remove(), 980);
          document.getElementById('regLikeBtn')?.click();
        }
        lastTap = now;
      });
    }
    let giftBtn = document.getElementById('regOpenGiftBtn');
    const actStrip = document.querySelector('.yt-action-strip');
    if (!giftBtn && actStrip) {
      giftBtn = document.createElement('button');
      giftBtn.type = 'button'; giftBtn.id = 'regOpenGiftBtn'; giftBtn.className = 'yt-act-pill';
      giftBtn.innerHTML = `${SVG_GIFT}<span>လက်ဆောင်ပေးမည်</span>`;
      actStrip.appendChild(giftBtn);
    }
    if (giftBtn) {
      const cloned = giftBtn.cloneNode(true);
      giftBtn.replaceWith(cloned);
      cloned.addEventListener('click', openDualPaymentGiftModal);
    }
    const ttsQueue = []; let ttsBusy = false;
    window._v46SpeakSafe = (text) => {
      if (!text || !('speechSynthesis' in window)) return;
      ttsQueue.push(String(text));
      const pump = () => {
        if (ttsBusy || !ttsQueue.length) return;
        ttsBusy = true;
        const msg = ttsQueue.shift();
        try {
          const u = new SpeechSynthesisUtterance(msg);
          u.lang = /[\u1000-\u109F]/.test(msg) ? 'my-MM' : 'en-US';
          u.onend = () => { ttsBusy = false; setTimeout(pump, 180); };
          u.onerror = () => { ttsBusy = false; setTimeout(pump, 180); };
          window.speechSynthesis.speak(u);
        } catch (_) { ttsBusy = false; }
      };
      pump();
    };
    const seenGifts = new Set();
    if (typeof io === 'function') {
      try {
        const gSock = io(API_BASE || undefined);
        gSock.on('live:room-gift', (g) => {
          if (!g || !g.id || seenGifts.has(g.id)) return;
          seenGifts.add(g.id);
          if (stage) {
            stage.querySelector('.v46-gift-toast-bar')?.remove();
            const bar = document.createElement('div');
            bar.className = 'v46-gift-toast-bar';
            bar.style.cssText = `position:absolute;left:10px;right:10px;top:52px;z-index:28;display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;background:rgba(7,12,24,0.92);backdrop-filter:blur(10px);border:1.5px solid ${esc(g.color || '#F59E0B')};color:#F8FAFC;pointer-events:none;`;
            bar.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png?v=460')}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid ${esc(g.color || '#F59E0B')};flex-shrink:0;" alt=""/><div style="min-width:0;flex:1;"><strong style="font-size:13px;display:block;">${esc(g.senderName)} → ${esc(g.giftName)}</strong>${g.message ? `<span style="font-size:12px;color:#FDE047;">${esc(g.message)}</span>` : ''}</div>${Number(g.amountMmk || 0) > 0 ? `<span style="font-size:11px;font-weight:900;color:#FDE047;">${Number(g.amountMmk).toLocaleString()} K</span>` : ''}`;
            stage.appendChild(bar);
            setTimeout(() => bar.remove(), 5500);
          }
          window._v46SpeakSafe?.(`${g.senderName || 'Viewer'} က ${g.giftName || 'Gift'} ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
        });
      } catch (_) {}
    }
  }

  async function openDualPaymentGiftModal() {
    if (!getToken()) { toast('လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ', false); return; }
    document.getElementById('v46GiftModal')?.remove();
    let catalog = [], banks = [];
    try { const d = await (await fetch(api('/api/v46/gifts/catalog'), { cache: 'no-store' })).json(); if (d.ok) { catalog = d.gifts || []; banks = d.banks || []; } } catch (_) {}
    if (!catalog.length) catalog = [{ id: 'heart_free', name: 'Heart Burst', label: 'အသဲစတစ်ကာ (အခမဲ့)', priceMmk: 0, color: '#FB7185' }, { id: 'rose', name: 'Rose', label: 'နှင်းဆီပန်း', priceMmk: 100, color: '#F43F5E' }];
    if (!banks.length) banks = [{ name: 'KBZPay', accountName: 'TIVO Official', accountNumber: 'Admin ထံ စစ်ဆေးပါ' }, { name: 'WavePay', accountName: 'TIVO Official', accountNumber: 'Admin ထံ စစ်ဆေးပါ' }];
    let selGift = catalog[0], payMethod = 'wallet', slipB64 = '';
    const userObj = (window.TCG && window.TCG.getUser && window.TCG.getUser()) || {};
    const ov = document.createElement('div');
    ov.id = 'v46GiftModal'; ov.className = 'v46-modal-ov open';
    ov.innerHTML = `<div class="v46-modal-box"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;"><div><strong style="font-size:15.5px;">လက်ဆောင်နှင့် စတစ်ကာ ပေးပို့မည်</strong><div style="font-size:11.5px;color:#94A3B8;margin-top:2px;">Wallet လက်ကျန်: ${Number(userObj.walletBalanceMmk || 0).toLocaleString()} MMK</div></div><button type="button" id="v46GClose" class="v46-btn v46-btn-sm">${SVG_CLOSE}</button></div><div class="v46-tab-row"><button type="button" class="v46-tab-btn active" data-pm="wallet">TIVO Wallet မှ ဖြတ်မည်</button><button type="button" class="v46-tab-btn" data-pm="bank">ဘဏ် / Pay ဖြင့် လွှဲမည်</button></div><div id="v46GGrid" class="v46-gift-grid"></div><div id="v46GBankPane" style="display:none;padding:10px;border-radius:12px;background:#070C18;border:1px solid rgba(148,163,184,0.22);margin-bottom:10px;"><label class="v46-lbl" style="margin-top:0;">ဘဏ် / Mobile Pay ရွေးချယ်ပါ</label><select id="v46GBankSel" class="v46-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} — ${esc(b.accountNumber || '')} (${esc(b.accountName || '')})</option>`).join('')}</select><label class="v46-lbl">ငွေလွှဲ Transaction ID *</label><input id="v46GTxId" class="v46-input" placeholder="ဥပမာ - 01234567890" /><label class="v46-lbl">ပြေစာပုံ (Optional)</label><input id="v46GSlip" type="file" accept="image/*" class="v46-input" /></div><label class="v46-lbl">Live စခရင်ပေါ်ပြ / ဖတ်ပြမည့် စာသား (Optional)</label><input id="v46GMsg" class="v46-input" maxlength="140" placeholder="အားပေးနေပါတယ်..." style="margin-bottom:12px;" /><button type="button" id="v46GSendBtn" class="v46-btn v46-btn-primary v46-btn-block">လက်ဆောင် ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov);
    const drawGifts = () => {
      const gEl = ov.querySelector('#v46GGrid');
      gEl.innerHTML = catalog.map((g) => `<button type="button" class="v46-gift-card ${g.id === selGift.id ? 'active' : ''}" data-gid="${esc(g.id)}"><div style="font-size:12px;font-weight:900;color:${esc(g.color || '#F59E0B')};margin-bottom:4px;">${esc(g.tier || 'GIFT').toUpperCase()}</div><strong style="font-size:12.5px;display:block;">${esc(g.label || g.name)}</strong><small style="color:#94A3B8;font-size:11px;">${Number(g.priceMmk || 0) === 0 ? 'အခမဲ့' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small></button>`).join('');
      gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selGift = catalog.find((x) => x.id === b.dataset.gid) || selGift; drawGifts(); }; });
    };
    drawGifts();
    ov.querySelector('#v46GClose').onclick = () => ov.remove();
    ov.querySelectorAll('[data-pm]').forEach((tb) => {
      tb.onclick = () => { payMethod = tb.dataset.pm; ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === tb)); ov.querySelector('#v46GBankPane').style.display = payMethod === 'bank' ? 'block' : 'none'; };
    });
    ov.querySelector('#v46GSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) { slipB64 = ''; return; } const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v46GSendBtn').onclick = async () => {
      const btn = ov.querySelector('#v46GSendBtn');
      const roomId = window._tivoActiveViewerRoomId || document.querySelector('#regRoomStrip .ml-room-chip.active')?.dataset?.rid || 'general';
      btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/v46/live/gift'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId, giftId: selGift.id, message: ov.querySelector('#v46GMsg').value.trim(), paymentMethod: payMethod, bankName: ov.querySelector('#v46GBankSel').value, txId: ov.querySelector('#v46GTxId').value.trim(), slipBase64: slipB64 }) })).json();
        if (d.ok) { toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'ပေးပို့မရပါ', false);
      } catch (_) { toast('ကွန်ရက် အခက်အခဲရှိပါသည်', false); }
      finally { btn.disabled = false; btn.textContent = 'လက်ဆောင် ပေးပို့မည်'; }
    };
  }

  async function openZeroIdBlueMarkModal() {
    if (!getToken()) { toast('Blue Mark လျှောက်ရန် အကောင့် အရင်ဝင်ပါ', false); return; }
    document.getElementById('v46BmModal')?.remove();
    let statusInfo = null;
    try { const d = await (await fetch(api('/api/v46/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json(); if (d.ok) statusInfo = d; } catch (_) {}
    const ov = document.createElement('div');
    ov.id = 'v46BmModal'; ov.className = 'v46-modal-ov open';
    const apps = statusInfo?.applications || [];
    ov.innerHTML = `<div class="v46-modal-box"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;"><div><strong style="font-size:15.5px;">Blue Mark အတည်ပြုချက် (မှတ်ပုံတင် မလိုပါ)</strong><div style="font-size:11.5px;color:#38BDF8;margin-top:2px;">Zero-ID High-Security Verification • Admin တိုက်ရိုက်စိစစ်မှု</div></div><button type="button" id="v46BmClose" class="v46-btn v46-btn-sm">${SVG_CLOSE}</button></div>${statusInfo?.verified ? `<div class="v46-card" style="border-color:#10B981;color:#6EE7B7;">${SVG_CHECK} ဤအကောင့်သည် Verified အဖြစ် အတည်ပြုပြီးသားဖြစ်ပါသည်။</div>` : ''}<div class="v46-card" style="font-size:12px;color:#CBD5E1;line-height:1.55;">မှတ်ပုံတင်၊ Passport သို့မဟုတ် အထောက်အထားပုံ တင်ရန် လုံးဝမလိုပါ။ လုံခြုံရေးအတွက် Handle၊ Official Social Link၊ အီးမေးလ်/ဖုန်းနှင့် စက်လုံခြုံရေး Hash တို့ကို Server မှ စစ်ဆေးပါမည်။</div><label class="v46-lbl">အမည် / Channel အမည် *</label><input id="v46BmName" class="v46-input" placeholder="ဥပမာ - TIVO Pro Caster" /><label class="v46-lbl">Handle (@username) *</label><input id="v46BmHandle" class="v46-input" placeholder="tivo_pro_caster" /><label class="v46-lbl">အမျိုးအစား</label><select id="v46BmCat" class="v46-select"><option value="Gaming Creator">Gaming Creator</option><option value="Esports Team">Esports Team / Caster</option><option value="Official Store Partner">Official Store Partner</option><option value="Community Member">Community Member</option></select><label class="v46-lbl">တရားဝင် Social Link (YouTube / Facebook / TikTok) *</label><input id="v46BmSocial" class="v46-input" placeholder="https://www.youtube.com/@..." /><div class="v46-grid-2"><div><label class="v46-lbl">Contact Email *</label><input id="v46BmEmail" class="v46-input" type="email" placeholder="you@gmail.com" /></div><div><label class="v46-lbl">Contact Phone *</label><input id="v46BmPhone" class="v46-input" placeholder="09..." /></div></div><label class="v46-lbl">မှတ်ချက် (Optional)</label><textarea id="v46BmNote" class="v46-textarea" rows="2"></textarea><label style="display:flex;align-items:flex-start;gap:8px;margin:12px 0;font-size:12px;color:#CBD5E1;cursor:pointer;"><input type="checkbox" id="v46BmPledge" style="margin-top:3px;" /><span>အချက်အလက်များ မှန်ကန်ကြောင်းနှင့် အတုအယောင်ပြုလုပ်ပါက အကောင့်ပိတ်ခံရမည်ကို သဘောတူပါသည်။</span></label><button type="button" id="v46BmSubmit" class="v46-btn v46-btn-primary v46-btn-block">လျှောက်လွှာ ပေးပို့မည်</button>${apps.length ? `<div style="margin-top:12px;border-top:1px solid rgba(148,163,184,0.2);padding-top:10px;font-size:12px;"><strong>မှတ်တမ်း:</strong>${apps.map((a) => `<div style="padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.12);">@${esc(a.handle)} • <strong>${esc(a.status)}</strong> • Risk: ${esc(a.riskLevel)} (${a.riskScore})</div>`).join('')}</div>` : ''}</div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v46BmClose').onclick = () => ov.remove();
    ov.querySelector('#v46BmSubmit').onclick = async () => {
      const btn = ov.querySelector('#v46BmSubmit');
      btn.disabled = true; btn.textContent = 'စစ်ဆေးပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/v46/bluemark/apply'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ channelName: ov.querySelector('#v46BmName').value.trim(), handle: ov.querySelector('#v46BmHandle').value.trim(), category: ov.querySelector('#v46BmCat').value, socialProofUrl: ov.querySelector('#v46BmSocial').value.trim(), contactEmail: ov.querySelector('#v46BmEmail').value.trim(), contactPhone: ov.querySelector('#v46BmPhone').value.trim(), note: ov.querySelector('#v46BmNote').value.trim(), pledgeAccepted: ov.querySelector('#v46BmPledge').checked, deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}` }) })).json();
        if (d.ok) { toast('Blue Mark လျှောက်လွှာကို Admin ထံ လုံခြုံစွာ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'လျှောက်ထားမရပါ', false);
      } catch (_) { toast('ကွန်ရက် အခက်အခဲရှိပါသည်', false); }
      finally { btn.disabled = false; btn.textContent = 'လျှောက်လွှာ ပေးပို့မည်'; }
    };
  }
  window.TIVO_V46.openZeroIdBlueMarkModal = openZeroIdBlueMarkModal;

  function mountBlueMarkEntryButton() {
    if (!pathLow.includes('profile.html') && !isStudio) return;
    if (document.getElementById('v46OpenBmBtn')) return;
    const host = document.querySelector('#stScreen-profile .st-card, main .section-block, main');
    if (!host) return;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin:10px 0;';
    wrap.innerHTML = `<button type="button" id="v46OpenBmBtn" class="v46-btn v46-btn-primary v46-btn-block">${SVG_CHECK}<span>Blue Mark အတည်ပြုချက် လျှောက်မည် (မှတ်ပုံတင် မလိုပါ)</span></button>`;
    host.appendChild(wrap);
    wrap.querySelector('#v46OpenBmBtn').onclick = openZeroIdBlueMarkModal;
  }

  function boot() { enforceAppDownloadSeparation(); mountV46Ads(); enhanceLiveViewerPage(); setTimeout(mountBlueMarkEntryButton, 700); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
