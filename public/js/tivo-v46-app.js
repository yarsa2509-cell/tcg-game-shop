(function () {
  'use strict';
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const pathLow = location.pathname.toLowerCase();
  if (pathLow.includes('admin')) return;

  const isStudio = pathLow.includes('studio');
  const platform = isStudio ? 'studio' : 'shop';
  const isNativeApp = Boolean(isStudio ? (window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent)) : (window.TivoAndroid || /TIVOApp\//i.test(navigator.userAgent)));
  const surface = isNativeApp ? 'app' : 'web';
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtMMSS = (sec) => { const s = Math.max(0, Math.floor(Number(sec || 0))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const getToken = () => isStudio ? (localStorage.getItem('tivo_studio_token') || '') : ((window.TCG?.getToken?.()) || localStorage.getItem('tivo_token') || localStorage.getItem('tcg_token') || '');
  const authHdr = () => { const t = getToken(); return t ? { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` } : { 'Content-Type': 'application/json' }; };

  const SVG_HEART = '<svg width="24" height="24" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';

  function toast(msg, ok = true) {
    document.querySelector('.v46-toast')?.remove();
    const d = document.createElement('div'); d.className = 'v46-toast'; d.style.borderColor = ok ? '#10B981' : '#F43F5E'; d.textContent = String(msg || '');
    document.body.appendChild(d); setTimeout(() => d.remove(), 3400);
  }

  function downloadFileWithProgress(url, fileName, btn, barEl) {
    if (!url) return;
    if (barEl?.parentElement) barEl.parentElement.style.display = 'block';
    if (btn) { btn.disabled = true; btn.textContent = 'ဒေါင်းလုဒ်ဆွဲနေသည်...'; }
    const xhr = new XMLHttpRequest();
    xhr.open('GET', api(url), true); xhr.responseType = 'blob';
    xhr.onprogress = (ev) => {
      if (ev.lengthComputable && barEl) {
        const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
        barEl.style.width = `${pct}%`;
        if (btn) btn.textContent = `သွင်းရန် ပြင်ဆင်နေသည် (${pct}%)`;
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const bUrl = URL.createObjectURL(xhr.response);
        const a = document.createElement('a'); a.href = bUrl; a.download = fileName || (isStudio ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk');
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(bUrl), 8000);
        if (btn) { btn.disabled = false; btn.textContent = 'Download ထဲ သိမ်းပြီး — ဖွင့်၍ Install လုပ်ပါ'; }
        toast('APK ဖိုင်ကို ဖုန်း Download ဖိုဒါထဲ ဒေါင်းလုဒ်ပြီးပါပြီ');
      } else { if (btn) { btn.disabled = false; btn.textContent = 'သွင်းရန်'; } window.location.href = api(url); }
    };
    xhr.onerror = () => { if (btn) { btn.disabled = false; btn.textContent = 'သွင်းရန်'; } window.location.href = api(url); };
    xhr.send();
  }

  function trackAd(id, event) {
    if (!id) return;
    fetch(api(`/api/v46/ads/${encodeURIComponent(id)}/track`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {});
  }

  function openPlayStoreInstallModal(ad, isManual = false) {
    if (!ad) return;
    trackAd(ad.id, 'impression');
    document.getElementById('v46GpOverlay')?.remove();
    const ov = document.createElement('div'); ov.id = 'v46GpOverlay'; ov.className = 'v46-gp-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl;
    const skipSecs = isManual ? 0 : Math.max(0, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
    const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=461' : '/assets/images/tivo-logo.png?v=461');
    ov.innerHTML = `<div class="v46-gp-sheet"><div class="v46-gp-top"><span style="font-size:11px;font-weight:800;color:#A8C7FA;">${isManual ? 'OFFICIAL APP' : 'SPONSORED'}</span><button type="button" id="v46GpSkip" class="v46-gp-skip" ${skipSecs > 0 ? 'disabled' : ''}>${skipSecs > 0 ? fmtMMSS(skipSecs) : 'ပိတ်မည်'}</button></div><div class="v46-gp-body"><div class="v46-gp-head"><img src="${esc(ico)}" class="v46-gp-ico" alt=""/><div style="min-width:0;flex:1;"><h2 style="margin:0;font-size:18px;font-weight:800;color:#F8FAFC;">${esc(ad.title)}</h2>${ad.subtitle ? `<div style="font-size:12.5px;color:#BDC1C6;margin-top:3px;">${esc(ad.subtitle)}</div>` : ''}<div style="font-size:11.5px;color:#9AA0A6;margin-top:5px;">Google Play Style • Official Verified</div></div></div><div class="v46-gp-meta"><div><small>အဆင့်သတ်မှတ်ချက်</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div><div><small>အမျိုးအစား</small><strong>${esc(ad.appCategory || 'App')}</strong></div><div><small>ထုတ်လုပ်သူ</small><strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ad.appDeveloper || 'TIVO Official')}</strong></div></div><div class="v46-gp-media">${isVid ? `<video src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline controls></video>` : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=461'))}" alt=""/>`}</div>${ad.promoHeadline ? `<div class="v46-gp-headline">${esc(ad.promoHeadline)}</div>` : ''}</div><div class="v46-gp-foot"><div class="v46-prog-wrap"><div class="v46-prog-fill" id="v46GpProg"></div></div>${hasFile ? `<button type="button" id="v46GpInstall" class="v46-gp-install">${esc(ad.fileLabel || 'သွင်းရန်')}</button>` : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" class="v46-gp-install" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'ဖွင့်ကြည့်ရန်')}</a>` : '')}${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" style="display:inline-block;margin-top:8px;color:#A8C7FA;font-size:12.5px;font-weight:700;text-decoration:none;" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ကြည့်ရန်')}</a>` : ''}</div></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    let tmr = null; const skipBtn = ov.querySelector('#v46GpSkip');
    const close = () => { clearInterval(tmr); ov.querySelector('video')?.pause?.(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 180); };
    if (skipSecs > 0) { let rem = skipSecs; tmr = setInterval(() => { rem -= 1; if (rem <= 0) { clearInterval(tmr); skipBtn.disabled = false; skipBtn.textContent = 'ပိတ်မည်'; } else skipBtn.textContent = fmtMMSS(rem); }, 1000); }
    skipBtn.onclick = () => { if (!skipBtn.disabled) close(); };
    ov.querySelector('#v46GpInstall')?.addEventListener('click', (e) => { trackAd(ad.id, 'click'); downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, ov.querySelector('#v46GpProg')); });
  }

  // 1. Strict Shop vs Studio Download Separation (Web -> own APK ONLY; Native App -> hide self-download!)
  function enforceAppDownloadSeparation() {
    if (isStudio) {
      document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('#stInstallPwaBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => { el.style.display = 'none'; });
      return;
    }
    document.querySelectorAll('#userStudioApkBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => el.remove());
    const guideBtn = document.getElementById('userStudioGuideBtn');
    if (guideBtn) {
      guideBtn.textContent = 'TIVO STUDIO လမ်းညွှန်';
      guideBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); toast('TIVO STUDIO ကို ဝဘ်ဆိုက် (/studio.html) မှ တိုက်ရိုက်ဖွင့်ပြီး Live လွှင့်နိုင်ပါသည်'); };
    }
    if (isNativeApp) {
      document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"], .pwa-install-banner, #pwaInstallBanner').forEach((el) => { el.style.display = 'none'; });
      return;
    }
    if (!isLivePage && !sessionStorage.getItem('v46_dismiss_shop_strip') && !document.getElementById('v46InstallStrip')) {
      const strip = document.createElement('div'); strip.id = 'v46InstallStrip'; strip.className = 'v46-install-strip';
      strip.innerHTML = `<div class="v46-install-meta"><img src="/assets/images/tivo-logo.png?v=461" class="v46-install-ico" alt="TIVO SHOP"/><div class="v46-install-txt"><strong>TIVO SHOP Official App</strong><small>Google Play ပုံစံ တိုက်ရိုက်ဒေါင်းလုဒ် • TIVO-SHOP.apk</small></div></div><div style="display:flex;gap:6px;flex-shrink:0;"><button type="button" id="v46ShopDlBtn" class="v46-btn v46-btn-primary v46-btn-sm">သွင်းရန်</button><button type="button" id="v46ShopDlX" class="v46-btn v46-btn-sm">✕</button></div>`;
      const top = document.querySelector('header, .topbar');
      if (top?.parentNode) top.parentNode.insertBefore(strip, top.nextSibling); else document.body.insertBefore(strip, document.body.firstChild);
      strip.querySelector('#v46ShopDlX').onclick = () => { sessionStorage.setItem('v46_dismiss_shop_strip', '1'); strip.remove(); };
      strip.querySelector('#v46ShopDlBtn').onclick = () => openPlayStoreInstallModal({
        title: 'TIVO SHOP Official App', subtitle: 'ဂိမ်းစိန်၊ UC၊ Wallet နှင့် Live ကြည့်ရှုမှု တိုက်ရိုက်သုံးရန်',
        promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-SHOP.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
        appIconUrl: '/assets/images/tivo-logo.png?v=461', mediaType: 'image', mediaUrl: '/assets/images/og-banner.png?v=461',
        appRating: '4.9', appCategory: 'Shopping', appDeveloper: 'TIVO Official',
        fileUrl: '/api/app-apk', fileName: 'TIVO-SHOP.apk', fileLabel: 'သွင်းရန် (TIVO SHOP APK)', skipSeconds: 0,
      }, true);
    }
  }

  // 2. Daily-Capped Platform-Isolated Google Ads
  async function mountV46Ads() {
    if (isLivePage || pathLow.includes('auth.html')) return;
    const forcePreview = new URLSearchParams(location.search).has('preview_ad');
    try {
      const d = await (await fetch(api(`/api/v46/ads?platform=${platform}&surface=${surface}&placement=all`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const fsAds = d.ads.filter((a) => a.placement === 'interstitial' || a.placement === 'all');
      if (!fsAds.length) return;
      const dayKey = `v46_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
      const count = Number(localStorage.getItem(dayKey) || 0), cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
      if (forcePreview || (count < cap && sessionStorage.getItem(`v46_tab_ad_${platform}`) !== '1')) {
        if (!forcePreview) { localStorage.setItem(dayKey, String(count + 1)); sessionStorage.setItem(`v46_tab_ad_${platform}`, '1'); }
        setTimeout(() => { if (!document.getElementById('stFsHud')?.closest('.is-fullscreen')) openPlayStoreInstallModal(fsAds[0], false); }, 1100);
      }
    } catch (_) {}
  }

  // 3. Live Viewer: Double-Tap Heart + Dual-Payment Gifts (Wallet OR Bank Transfer) + Clean Single Report
  function enhanceLiveViewer() {
    if (!isLivePage) return;
    document.getElementById('regReportBtn')?.remove();
    const stage = document.getElementById('regVideoStage');
    let lastTap = 0;
    if (stage && !stage.dataset.v46Tap) {
      stage.dataset.v46Tap = '1';
      stage.addEventListener('click', (ev) => {
        if (ev.target.closest('button, a, input, form')) return;
        const now = Date.now();
        if (now - lastTap < 360) {
          const r = stage.getBoundingClientRect();
          const sp = document.createElement('span'); sp.className = 'v46-heart-burst'; sp.innerHTML = SVG_HEART;
          sp.style.left = `${ev.clientX - r.left}px`; sp.style.top = `${ev.clientY - r.top}px`;
          stage.appendChild(sp); setTimeout(() => sp.remove(), 980);
          document.getElementById('regLikeBtn')?.click();
        }
        lastTap = now;
      });
    }
    let giftBtn = document.getElementById('regOpenGiftBtn');
    const strip = document.querySelector('.yt-action-strip');
    if (!giftBtn && strip) {
      giftBtn = document.createElement('button'); giftBtn.type = 'button'; giftBtn.id = 'regOpenGiftBtn'; giftBtn.className = 'yt-act-pill'; giftBtn.textContent = 'လက်ဆောင်ပေးမည်';
      strip.appendChild(giftBtn);
    }
    if (giftBtn) { const c = giftBtn.cloneNode(true); giftBtn.replaceWith(c); c.addEventListener('click', openDualPaymentGiftModal); }
  }

  async function openDualPaymentGiftModal() {
    if (!getToken()) return toast('လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ', false);
    document.getElementById('v46GiftModal')?.remove();
    let catalog = [], banks = [];
    try { const d = await (await fetch(api('/api/v46/gifts/catalog'), { cache: 'no-store' })).json(); if (d.ok) { catalog = d.gifts || []; banks = d.banks || []; } } catch (_) {}
    if (!catalog.length) catalog = [{ id: 'heart_free', name: 'Heart Burst', label: 'အသဲစတစ်ကာ (အခမဲ့)', priceMmk: 0, color: '#FB7185' }, { id: 'rose', name: 'Rose', label: 'နှင်းဆီပန်း', priceMmk: 100, color: '#F43F5E' }];
    if (!banks.length) banks = [{ name: 'KBZPay', accountName: 'TIVO Official', accountNumber: '' }, { name: 'WavePay', accountName: 'TIVO Official', accountNumber: '' }];
    let selGift = catalog[0], payMethod = 'wallet', slipB64 = '';
    const u = window.TCG?.getUser?.() || {};
    const ov = document.createElement('div'); ov.id = 'v46GiftModal'; ov.className = 'v46-modal-ov open';
    ov.innerHTML = `<div class="v46-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><div><strong style="font-size:15.5px;">လက်ဆောင်နှင့် စတစ်ကာ ပေးပို့မည်</strong><div style="font-size:11.5px;color:#94A3B8;">Wallet လက်ကျန်: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div></div><button type="button" id="v46GClose" class="v46-btn v46-btn-sm">✕</button></div><div class="v46-tab-row"><button type="button" class="v46-tab-btn active" data-pm="wallet">TIVO Wallet မှ ဖြတ်မည်</button><button type="button" class="v46-tab-btn" data-pm="bank">ဘဏ် / Pay ဖြင့် လွှဲမည်</button></div><div id="v46GGrid" class="v46-gift-grid"></div><div id="v46GBankPane" style="display:none;padding:10px;border-radius:12px;background:#070C18;border:1px solid rgba(148,163,184,0.22);margin-bottom:10px;"><label class="v46-lbl" style="margin-top:0;">ဘဏ်ရွေးချယ်ပါ</label><select id="v46GBankSel" class="v46-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} ${b.accountNumber ? '— ' + esc(b.accountNumber) : ''}</option>`).join('')}</select><label class="v46-lbl">Transaction ID *</label><input id="v46GTxId" class="v46-input" placeholder="01234567890"/><label class="v46-lbl">ပြေစာပုံ (Optional)</label><input id="v46GSlip" type="file" accept="image/*" class="v46-input"/></div><label class="v46-lbl">Live စခရင်ပေါ်ပြ / ဖတ်ပြမည့် စာသား (Optional)</label><input id="v46GMsg" class="v46-input" maxlength="140" style="margin-bottom:12px;"/><button type="button" id="v46GSendBtn" class="v46-btn v46-btn-primary v46-btn-block">လက်ဆောင် ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov);
    const draw = () => {
      const gEl = ov.querySelector('#v46GGrid');
      gEl.innerHTML = catalog.map((g) => `<button type="button" class="v46-gift-card ${g.id === selGift.id ? 'active' : ''}" data-gid="${esc(g.id)}"><strong style="display:block;font-size:12.5px;color:${esc(g.color || '#F59E0B')};">${esc(g.label || g.name)}</strong><small style="color:#94A3B8;">${Number(g.priceMmk || 0) === 0 ? 'အခမဲ့' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small></button>`).join('');
      gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selGift = catalog.find((x) => x.id === b.dataset.gid) || selGift; draw(); }; });
    };
    draw();
    ov.querySelector('#v46GClose').onclick = () => ov.remove();
    ov.querySelectorAll('[data-pm]').forEach((tb) => { tb.onclick = () => { payMethod = tb.dataset.pm; ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === tb)); ov.querySelector('#v46GBankPane').style.display = payMethod === 'bank' ? 'block' : 'none'; }; });
    ov.querySelector('#v46GSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) { slipB64 = ''; return; } const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v46GSendBtn').onclick = async () => {
      const btn = ov.querySelector('#v46GSendBtn');
      const roomId = window._tivoActiveViewerRoomId || document.querySelector('#regRoomStrip .ml-room-chip.active')?.dataset?.rid || 'general';
      btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/v46/live/gift'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId, giftId: selGift.id, message: ov.querySelector('#v46GMsg').value.trim(), paymentMethod: payMethod, bankName: ov.querySelector('#v46GBankSel').value, txId: ov.querySelector('#v46GTxId').value.trim(), slipBase64: slipB64 }) })).json();
        if (d.ok) { toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'ပေးပို့မရပါ', false);
      } finally { btn.disabled = false; btn.textContent = 'လက်ဆောင် ပေးပို့မည်'; }
    };
  }

  // 4. Zero-ID High-Security Blue Mark Modal (NO NRC/ID Upload!)
  async function openZeroIdBlueMarkModal() {
    if (!getToken()) return toast('Blue Mark လျှောက်ရန် အကောင့် အရင်ဝင်ပါ', false);
    document.getElementById('v46BmModal')?.remove();
    let stInfo = null;
    try { const d = await (await fetch(api('/api/v46/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json(); if (d.ok) stInfo = d; } catch (_) {}
    const ov = document.createElement('div'); ov.id = 'v46BmModal'; ov.className = 'v46-modal-ov open';
    const apps = stInfo?.applications || [];
    ov.innerHTML = `<div class="v46-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><div><strong style="font-size:15.5px;">Blue Mark အတည်ပြုချက် (မှတ်ပုံတင် မလိုပါ)</strong><div style="font-size:11.5px;color:#38BDF8;">Zero-ID High-Security Verification</div></div><button type="button" id="v46BmClose" class="v46-btn v46-btn-sm">✕</button></div><div class="v46-card" style="font-size:12px;color:#CBD5E1;">မှတ်ပုံတင်/Passport ပုံ တင်ရန် လုံးဝမလိုပါ။ Handle၊ Official Social Link၊ Email/Phone နှင့် Device Risk Hash တို့ဖြင့် Admin မှ လုံခြုံစွာ စိစစ်ပါမည်။</div><label class="v46-lbl">အမည် / Channel အမည် *</label><input id="v46BmName" class="v46-input"/><label class="v46-lbl">Handle (@username) *</label><input id="v46BmHandle" class="v46-input" placeholder="tivo_creator"/><label class="v46-lbl">Official Social Link (YouTube/Facebook/TikTok) *</label><input id="v46BmSocial" class="v46-input" placeholder="https://www.youtube.com/@..."/><div class="v46-grid-2"><div><label class="v46-lbl">Email *</label><input id="v46BmEmail" class="v46-input" type="email"/></div><div><label class="v46-lbl">Phone *</label><input id="v46BmPhone" class="v46-input"/></div></div><label style="display:flex;gap:8px;margin:12px 0;font-size:12px;color:#CBD5E1;cursor:pointer;"><input type="checkbox" id="v46BmPledge"/><span>အချက်အလက်များ မှန်ကန်ပြီး လုံခြုံရေးစည်းကမ်းကို သဘောတူပါသည်။</span></label><button type="button" id="v46BmSubmit" class="v46-btn v46-btn-primary v46-btn-block">လျှောက်လွှာ ပေးပို့မည်</button>${apps.length ? `<div style="margin-top:10px;font-size:12px;">${apps.map((a) => `<div>@${esc(a.handle)} • <strong>${esc(a.status)}</strong> • Risk: ${esc(a.riskLevel)} (${a.riskScore})</div>`).join('')}</div>` : ''}</div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v46BmClose').onclick = () => ov.remove();
    ov.querySelector('#v46BmSubmit').onclick = async () => {
      const d = await (await fetch(api('/api/v46/bluemark/apply'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ channelName: ov.querySelector('#v46BmName').value.trim(), handle: ov.querySelector('#v46BmHandle').value.trim(), socialProofUrl: ov.querySelector('#v46BmSocial').value.trim(), contactEmail: ov.querySelector('#v46BmEmail').value.trim(), contactPhone: ov.querySelector('#v46BmPhone').value.trim(), pledgeAccepted: ov.querySelector('#v46BmPledge').checked, deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}` }) })).json();
      if (d.ok) { toast('Blue Mark လျှောက်လွှာ Admin ထံ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  window.TIVO_V46 = { openPlayStoreInstallModal, openZeroIdBlueMarkModal, toast, platform, surface, isNativeApp };

  function boot() {
    enforceAppDownloadSeparation();
    mountV46Ads();
    enhanceLiveViewer();
    if ((pathLow.includes('profile.html') || isStudio) && !document.getElementById('v46OpenBmBtn')) {
      const host = document.querySelector('#stScreen-profile .st-card, main .section-block, main');
      if (host) {
        const w = document.createElement('div'); w.style.margin = '10px 0';
        w.innerHTML = '<button type="button" id="v46OpenBmBtn" class="v46-btn v46-btn-primary v46-btn-block">Blue Mark လျှောက်မည် (မှတ်ပုံတင် မလိုပါ)</button>';
        host.appendChild(w);
        w.querySelector('#v46OpenBmBtn').onclick = openZeroIdBlueMarkModal;
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
