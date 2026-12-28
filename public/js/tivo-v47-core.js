(function () {
  'use strict';

  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';
  const platform = isStudio ? 'studio' : 'shop';
  const isNativeApp = Boolean(
    isStudio
      ? (window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent))
      : (window.TivoAndroid || /TIVOApp\//i.test(navigator.userAgent))
  );
  const surface = isNativeApp ? 'app' : 'web';

  // ---------------- FULL 4-LANGUAGE I18N ENGINE (MY / EN / TH / ZH) ----------------
  const I18N = {
    my: {
      installBtn: 'သွင်းရန်', studioWebBtn: 'TIVO STUDIO ဝဘ်ဆိုက်',
      shopAppSub: 'Google Play ပုံစံ တိုက်ရိုက်သွင်းရန် • TIVO-SHOP.apk',
      studioAppSub: 'Google Play ပုံစံ တိုက်ရိုက်သွင်းရန် • TIVO-STUDIO.apk',
      sendGift: 'လက်ဆောင်ပေးမည်', superLike: 'လက်မပေးမည်', tiktokView: 'TikTok View',
      reportBtn: 'တိုင်ကြားမည်', appealBtn: 'အကောင့်ပိတ် အယူခံတင်မည်',
      blueMarkBtn: 'Blue Mark အတည်ပြုချက် (100% လုံခြုံမှု)',
      close: 'ပိတ်မည်', submit: 'ပေးပို့မည်', walletTab: 'TIVO Wallet', bankTab: 'ဘဏ် / Pay လွှဲ',
      stickerTab: 'စတစ်ကာ လက်ဆောင်', gameTab: 'စိန် / UC လက်ဆောင်',
      loginNeed: 'အကောင့် အရင်ဝင်ရောက်ပါ',
    },
    en: {
      installBtn: 'Install', studioWebBtn: 'TIVO STUDIO Web',
      shopAppSub: 'Play Store Direct Install • TIVO-SHOP.apk',
      studioAppSub: 'Play Store Direct Install • TIVO-STUDIO.apk',
      sendGift: 'Send Gift', superLike: 'Super Like', tiktokView: 'TikTok View',
      reportBtn: 'Report', appealBtn: 'Submit Ban Appeal',
      blueMarkBtn: 'Blue Mark Verification (100% Secure)',
      close: 'Close', submit: 'Submit', walletTab: 'TIVO Wallet', bankTab: 'Bank / Mobile Pay',
      stickerTab: 'Sticker Gifts', gameTab: 'Diamonds / UC',
      loginNeed: 'Please sign in first',
    },
    th: {
      installBtn: 'ติดตั้ง', studioWebBtn: 'เว็บไซต์ TIVO STUDIO',
      shopAppSub: 'ติดตั้งตรงสไตล์ Play Store • TIVO-SHOP.apk',
      studioAppSub: 'ติดตั้งตรงสไตล์ Play Store • TIVO-STUDIO.apk',
      sendGift: 'ส่งของขวัญ', superLike: 'ถูกใจ', tiktokView: 'โหมด TikTok',
      reportBtn: 'รายงาน', appealBtn: 'ยื่นอุทธรณ์บัญชี',
      blueMarkBtn: 'ยืนยัน Blue Mark (ปลอดภัย 100%)',
      close: 'ปิด', submit: 'ส่งข้อมูล', walletTab: 'TIVO Wallet', bankTab: 'โอนธนาคาร',
      stickerTab: 'ของขวัญสติ๊กเกอร์', gameTab: 'เพชร / UC',
      loginNeed: 'กรุณาเข้าสู่ระบบก่อน',
    },
    zh: {
      installBtn: '安装', studioWebBtn: 'TIVO STUDIO 网页',
      shopAppSub: 'Play 商店风格直装 • TIVO-SHOP.apk',
      studioAppSub: 'Play 商店风格直装 • TIVO-STUDIO.apk',
      sendGift: '赠送礼物', superLike: '点赞', tiktokView: '全屏模式',
      reportBtn: '举报', appealBtn: '账号申诉',
      blueMarkBtn: '蓝标认证 (100% 高安全)',
      close: '关闭', submit: '提交', walletTab: 'TIVO 钱包', bankTab: '银行转账',
      stickerTab: '礼物贴纸', gameTab: '钻石 / UC 礼物',
      loginNeed: '请先登录账号',
    },
  };
  let curLang = localStorage.getItem('tivo_v47_lang') || localStorage.getItem('tcg_lang') || 'my';
  if (!I18N[curLang]) curLang = 'my';
  const t = (k) => (I18N[curLang] && I18N[curLang][k]) || I18N.my[k] || k;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtMMSS = (sec) => { const s = Math.max(0, Math.floor(Number(sec || 0))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const getToken = () => isStudio ? (localStorage.getItem('tivo_studio_token') || '') : ((window.TCG?.getToken?.()) || localStorage.getItem('tivo_token') || localStorage.getItem('tcg_token') || '');
  const authHdr = () => { const tk = getToken(); return tk ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` } : { 'Content-Type': 'application/json' }; };

  const SVG_HEART = '<svg width="24" height="24" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  const SVG_THUMB = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>';
  const SVG_GIFT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/></svg>';
  const SVG_FLAG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
  const SVG_SHIELD = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';

  function toast(msg, ok = true) {
    document.querySelector('.v47-toast')?.remove();
    const d = document.createElement('div'); d.className = 'v47-toast'; d.style.borderColor = ok ? '#10B981' : '#F43F5E'; d.textContent = String(msg || '');
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  }

  // ---------------- 12-SEASON & FESTIVAL DYNAMIC THEME APPLICATOR ----------------
  let activeThemeObj = null;
  function applySeasonalTheme(th, enableSeasonalButtons = true) {
    if (!th) return;
    activeThemeObj = th;
    const r = document.documentElement.style;
    r.setProperty('--v47-accent', th.accent || '#38BDF8');
    r.setProperty('--v47-accent2', th.accent2 || '#2563EB');
    r.setProperty('--v47-glow', th.glow || 'rgba(56,189,248,0.34)');
    document.body.classList.toggle('v47-seasonal-on', Boolean(enableSeasonalButtons));
    const pill = document.getElementById('v47SeasonPill');
    if (pill) pill.textContent = `${th.badge || 'TIVO'} • ${curLang === 'my' ? (th.nameMy || th.nameEn) : (th.nameEn || th.nameMy)}`;
  }

  async function loadSeasonalTheme() {
    try {
      const d = await (await fetch(api('/api/v47/theme'), { cache: 'no-store' })).json();
      if (d?.ok && d.activeTheme) applySeasonalTheme(d.activeTheme, d.themeConfig?.enableSeasonalButtons !== false);
    } catch (_) {}
  }

  function setLanguage(lang) {
    if (!I18N[lang]) return;
    curLang = lang;
    localStorage.setItem('tivo_v47_lang', lang);
    localStorage.setItem('tcg_lang', lang);
    if (window.setLang && typeof window.setLang === 'function') { try { window.setLang(lang); } catch (_) {} }
    document.querySelectorAll('[data-v47-t]').forEach((el) => { el.textContent = t(el.dataset.v47T); });
    if (activeThemeObj) applySeasonalTheme(activeThemeObj, true);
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
        if (btn) btn.textContent = `${t('installBtn')} (${pct}%)`;
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const bUrl = URL.createObjectURL(xhr.response);
        const a = document.createElement('a'); a.href = bUrl; a.download = fileName || (isStudio ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk');
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(bUrl), 8000);
        if (btn) { btn.disabled = false; btn.textContent = 'Download ပြီး — ဖွင့်၍ Install လုပ်ပါ'; }
        toast('APK ဖိုင်ကို ဖုန်း Download ဖိုဒါထဲ ဒေါင်းလုဒ်ပြီးပါပြီ');
      } else { if (btn) { btn.disabled = false; btn.textContent = t('installBtn'); } window.location.href = api(url); }
    };
    xhr.onerror = () => { if (btn) { btn.disabled = false; btn.textContent = t('installBtn'); } window.location.href = api(url); };
    xhr.send();
  }

  function trackAd(id, event) {
    if (!id) return;
    fetch(api(`/api/v47/ads/${encodeURIComponent(id)}/track`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {});
  }

  function openPlayStoreInstallModal(ad, isManual = false) {
    if (!ad) return;
    trackAd(ad.id, 'impression');
    document.getElementById('v47GpOv')?.remove();
    const ov = document.createElement('div'); ov.id = 'v47GpOv'; ov.className = 'v47-gp-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl;
    const skipSecs = isManual ? 0 : Math.max(0, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
    const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=470' : '/assets/images/tivo-logo.png?v=470');
    ov.innerHTML = `<div class="v47-gp-sheet"><div class="v47-gp-top"><span class="v47-pill">${isManual ? 'OFFICIAL APP' : 'SPONSORED'}</span><button type="button" id="v47GpSkip" class="v47-gp-skip" ${skipSecs > 0 ? 'disabled' : ''}>${skipSecs > 0 ? fmtMMSS(skipSecs) : t('close')}</button></div><div class="v47-gp-body"><div class="v47-gp-head"><img src="${esc(ico)}" class="v47-gp-ico" alt=""/><div style="min-width:0;flex:1;"><h2 style="margin:0;font-size:18px;font-weight:900;color:#F8FAFC;">${esc(ad.title)}</h2>${ad.subtitle ? `<div style="font-size:12.5px;color:#BDC1C6;margin-top:3px;">${esc(ad.subtitle)}</div>` : ''}<div style="font-size:11.5px;color:#9AA0A6;margin-top:5px;">Google Play Style • Official Verified</div></div></div><div class="v47-gp-meta"><div><small>Rating</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div><div><small>Category</small><strong>${esc(ad.appCategory || 'App')}</strong></div><div><small>Developer</small><strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ad.appDeveloper || 'TIVO Official')}</strong></div></div><div class="v47-gp-media">${isVid ? `<video src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline controls></video>` : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=470'))}" alt=""/>`}</div>${ad.promoHeadline ? `<div class="v47-gp-headline">${esc(ad.promoHeadline)}</div>` : ''}</div><div class="v47-gp-foot"><div class="v47-prog-wrap"><div class="v47-prog-fill" id="v47GpProg"></div></div>${hasFile ? `<button type="button" id="v47GpDl" class="v47-gp-install">${esc(ad.fileLabel || t('installBtn'))}</button>` : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" class="v47-gp-install" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'Open')}</a>` : '')}${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" style="display:inline-block;margin-top:8px;color:#A8C7FA;font-size:12.5px;font-weight:700;text-decoration:none;" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'Website')}</a>` : ''}</div></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    let tmr = null; const skipBtn = ov.querySelector('#v47GpSkip');
    const close = () => { clearInterval(tmr); ov.querySelector('video')?.pause?.(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 180); };
    if (skipSecs > 0) { let rem = skipSecs; tmr = setInterval(() => { rem -= 1; if (rem <= 0) { clearInterval(tmr); skipBtn.disabled = false; skipBtn.textContent = t('close'); } else skipBtn.textContent = fmtMMSS(rem); }, 1000); }
    skipBtn.onclick = () => { if (!skipBtn.disabled) close(); };
    ov.querySelector('#v47GpDl')?.addEventListener('click', (e) => { trackAd(ad.id, 'click'); downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, ov.querySelector('#v47GpProg')); });
  }

  // ---------------- STRICT PLATFORM SEPARATION + CLEAN UTILITY BAR ----------------
  function mountTopUtilityAndAppStrip() {
    if (isAdmin) return;
    // Remove legacy v46 duplicate bars/buttons first!
    document.querySelectorAll('#v46InstallStrip, #v46OpenBmBtn').forEach((el) => el.remove());

    if (isStudio) {
      document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('#stInstallPwaBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => { el.style.display = 'none'; });
    } else {
      // Strictly remove Studio APK download inside TIVO SHOP!
      document.querySelectorAll('#userStudioApkBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"], .pwa-install-banner, #pwaInstallBanner').forEach((el) => { el.style.display = 'none'; });
    }

    const header = document.querySelector('header, .topbar');
    const insertAfterHeader = (node) => {
      if (header?.parentNode) header.parentNode.insertBefore(node, header.nextSibling);
      else document.body.insertBefore(node, document.body.firstChild);
    };

    // Compact Seasonal + 4-Language + Studio Web Link bar (zero clutter!)
    if (!document.getElementById('v47UtilBar') && !pathLow.includes('auth.html')) {
      const bar = document.createElement('div'); bar.id = 'v47UtilBar'; bar.className = 'v47-util-bar';
      bar.innerHTML = `<span id="v47SeasonPill" class="v47-season-pill">TIVO v47.0</span>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${isStudio ? '<a href="/" class="v47-btn v47-btn-sm">TIVO SHOP</a>' : '<a href="/studio.html" class="v47-btn v47-btn-sm v47-btn-primary" data-v47-t="studioWebBtn">' + t('studioWebBtn') + '</a>'}
          <select id="v47LangSel" class="v47-lang-sel" aria-label="Language">
            <option value="my">မြန်မာ (MY)</option><option value="en">English (EN)</option><option value="th">ไทย (TH)</option><option value="zh">中文 (ZH)</option>
          </select>
        </div>`;
      insertAfterHeader(bar);
      const sel = bar.querySelector('#v47LangSel'); sel.value = curLang;
      sel.onchange = () => setLanguage(sel.value);
    }

    // Play Store Direct App Download Strip (Web Only — NEVER shows cross-platform APK!)
    if (!isNativeApp && !isLivePage && !pathLow.includes('auth.html') && sessionStorage.getItem(`v47_dismiss_strip_${platform}`) !== '1' && !document.getElementById('v47InstallStrip')) {
      const strip = document.createElement('div'); strip.id = 'v47InstallStrip'; strip.className = 'v47-install-strip';
      const ico = isStudio ? '/assets/images/studio-logo.png?v=470' : '/assets/images/tivo-logo.png?v=470';
      const title = isStudio ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App';
      const subKey = isStudio ? 'studioAppSub' : 'shopAppSub';
      strip.innerHTML = `<div class="v47-install-meta"><img src="${ico}" class="v47-install-ico" alt="${title}"/><div class="v47-install-txt"><strong>${title}</strong><small data-v47-t="${subKey}">${t(subKey)}</small></div></div><div style="display:flex;gap:6px;flex-shrink:0;"><button type="button" id="v47StripDl" class="v47-btn v47-btn-primary v47-btn-sm" data-v47-t="installBtn">${t('installBtn')}</button><button type="button" id="v47StripX" class="v47-btn v47-btn-sm">✕</button></div>`;
      const util = document.getElementById('v47UtilBar');
      if (util?.parentNode) util.parentNode.insertBefore(strip, util.nextSibling); else insertAfterHeader(strip);
      strip.querySelector('#v47StripX').onclick = () => { sessionStorage.setItem(`v47_dismiss_strip_${platform}`, '1'); strip.remove(); };
      strip.querySelector('#v47StripDl').onclick = () => openPlayStoreInstallModal({
        title, subtitle: t(subKey),
        promoHeadline: isStudio ? 'TIVO-STUDIO.apk ကို ဖုန်းထဲ တိုက်ရိုက်ဒေါင်းလုဒ်သွင်းယူပါ' : 'TIVO-SHOP.apk ကို ဖုန်းထဲ တိုက်ရိုက်ဒေါင်းလုဒ်သွင်းယူပါ',
        appIconUrl: ico, mediaType: 'image', mediaUrl: isStudio ? '/assets/images/studio-og.png?v=470' : '/assets/images/og-banner.png?v=470',
        appRating: '4.9', appCategory: isStudio ? 'Video Tools' : 'Shopping', appDeveloper: 'TIVO Official',
        fileUrl: isStudio ? '/api/studio-apk' : '/api/app-apk',
        fileName: isStudio ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk',
        fileLabel: `${t('installBtn')} (${isStudio ? 'TIVO STUDIO APK' : 'TIVO SHOP APK'})`, skipSeconds: 0,
      }, true);
    }
  }

  // ---------------- QUEUED AI VOICE TTS READER ----------------
  const ttsQueue = []; let ttsBusy = false;
  function speakGiftVoice(text, cfg = {}) {
    if (!text || cfg.enabled === false || !('speechSynthesis' in window)) return;
    ttsQueue.push({ text: String(text), cfg });
    const pump = () => {
      if (ttsBusy || !ttsQueue.length) return;
      ttsBusy = true;
      const item = ttsQueue.shift();
      try {
        const u = new SpeechSynthesisUtterance(item.text);
        u.lang = /[\u1000-\u109F]/.test(item.text) ? 'my-MM' : (/[\u0E00-\u0E7F]/.test(item.text) ? 'th-TH' : 'en-US');
        u.rate = Number(item.cfg?.rate || 1); u.pitch = Number(item.cfg?.pitch || 1);
        u.onend = () => { ttsBusy = false; setTimeout(pump, 180); };
        u.onerror = () => { ttsBusy = false; setTimeout(pump, 180); };
        window.speechSynthesis.speak(u);
      } catch (_) { ttsBusy = false; }
    };
    pump();
  }

  // ---------------- TIERED DURATION GIFT MODAL (STICKER + CREATOR-GATED DIAMOND/UC) ----------------
  async function openGiftModal() {
    if (!getToken()) return toast(t('loginNeed'), false);
    document.getElementById('v47GiftModal')?.remove();
    const roomId = window._tivoActiveViewerRoomId || document.querySelector('#regRoomStrip .ml-room-chip.active')?.dataset?.rid || '';
    let data = { gifts: [], gameGiftsEnabled: false, gameGifts: [], creatorGameTarget: null, banks: [] };
    try { const r = await (await fetch(api(`/api/v47/gifts/catalog?roomId=${encodeURIComponent(roomId)}`), { cache: 'no-store' })).json(); if (r.ok) data = r; } catch (_) {}

    const gifts = data.gifts || [];
    const gameGifts = data.gameGiftsEnabled ? (data.gameGifts || []) : [];
    const banks = data.banks?.length ? data.banks : [{ name: 'KBZPay', accountNumber: '' }, { name: 'WavePay', accountNumber: '' }];
    let giftKind = 'sticker';
    let selItem = gifts[0] || null;
    let payMethod = 'wallet';
    let slipB64 = '';
    const u = window.TCG?.getUser?.() || {};

    const ov = document.createElement('div'); ov.id = 'v47GiftModal'; ov.className = 'v47-modal-ov open';
    ov.innerHTML = `<div class="v47-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div><strong style="font-size:15.5px;">${t('sendGift')}</strong><div style="font-size:11.5px;color:#94A3B8;">TIVO Wallet: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div></div>
        <button type="button" id="v47GClose" class="v47-btn v47-btn-sm">✕</button>
      </div>
      ${gameGifts.length ? `<div class="v47-tab-row"><button type="button" class="v47-tab-btn active" data-gk="sticker">${t('stickerTab')}</button><button type="button" class="v47-tab-btn" data-gk="game">${t('gameTab')} (${esc(data.creatorGameTarget?.game || 'ID')})</button></div>` : ''}
      ${gameGifts.length ? `<div id="v47GameTargetNote" style="display:none;padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.4);font-size:12px;margin-bottom:10px;">Streamer Game ID: <strong>${esc(data.creatorGameTarget?.game)} — ${esc(data.creatorGameTarget?.gameId)}</strong> ${data.creatorGameTarget?.serverId ? '(' + esc(data.creatorGameTarget.serverId) + ')' : ''}</div>` : ''}
      <div class="v47-tab-row"><button type="button" class="v47-tab-btn active" data-pm="wallet">${t('walletTab')}</button><button type="button" class="v47-tab-btn" data-pm="bank">${t('bankTab')}</button></div>
      <div id="v47GGrid" class="v47-gift-grid"></div>
      <div id="v47GBank" style="display:none;padding:10px;border-radius:12px;background:#070C18;border:1px solid rgba(148,163,184,0.22);margin-bottom:10px;">
        <label class="v47-lbl" style="margin-top:0;">ဘဏ် / Pay ရွေးချယ်ပါ</label>
        <select id="v47GBankSel" class="v47-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} ${b.accountNumber ? '— ' + esc(b.accountNumber) : ''}</option>`).join('')}</select>
        <label class="v47-lbl">Transaction ID *</label><input id="v47GTx" class="v47-input" placeholder="01234567890"/>
        <label class="v47-lbl">ပြေစာပုံ (Optional)</label><input id="v47GSlip" type="file" accept="image/*" class="v47-input"/>
      </div>
      <label class="v47-lbl">Live စခရင်ပေါ်ပြ + AI အသံဖြင့် ဖတ်ပြမည့်စာ (Optional)</label>
      <input id="v47GMsg" class="v47-input" maxlength="140" placeholder="အားပေးနေပါတယ်..." style="margin-bottom:12px;"/>
      <button type="button" id="v47GSend" class="v47-btn v47-btn-gold v47-btn-block">${t('sendGift')}</button>
    </div>`;
    document.body.appendChild(ov);

    const drawItems = () => {
      const list = giftKind === 'game' ? gameGifts : gifts;
      if (!selItem || !list.some((x) => x.id === selItem.id)) selItem = list[0] || null;
      const gEl = ov.querySelector('#v47GGrid');
      gEl.innerHTML = list.map((g) => `<button type="button" class="v47-gift-card ${selItem?.id === g.id ? 'active' : ''}" data-gid="${esc(g.id)}"><strong style="display:block;font-size:12px;color:${esc(g.color || '#FACC15')};">${esc(giftKind === 'game' ? g.title : (curLang === 'my' ? g.labelMy : g.labelEn))}</strong><small style="display:block;color:#E2E8F0;margin-top:2px;">${Number(g.priceMmk || 0) === 0 ? 'FREE' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small><small style="color:#94A3B8;font-size:10.5px;">${g.durationSec || 5}s Alert</small></button>`).join('');
      gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selItem = list.find((x) => x.id === b.dataset.gid); drawItems(); }; });
    };
    drawItems();

    ov.querySelector('#v47GClose').onclick = () => ov.remove();
    ov.querySelectorAll('[data-gk]').forEach((b) => {
      b.onclick = () => {
        giftKind = b.dataset.gk;
        ov.querySelectorAll('[data-gk]').forEach((x) => x.classList.toggle('active', x === b));
        const nt = ov.querySelector('#v47GameTargetNote'); if (nt) nt.style.display = giftKind === 'game' ? 'block' : 'none';
        drawItems();
      };
    });
    ov.querySelectorAll('[data-pm]').forEach((b) => {
      b.onclick = () => { payMethod = b.dataset.pm; ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === b)); ov.querySelector('#v47GBank').style.display = payMethod === 'bank' ? 'block' : 'none'; };
    });
    ov.querySelector('#v47GSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) { slipB64 = ''; return; } const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v47GSend').onclick = async () => {
      if (!selItem) return;
      const btn = ov.querySelector('#v47GSend'); btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/v47/live/gift'), {
          method: 'POST', headers: authHdr(),
          body: JSON.stringify({ roomId, giftKind, giftId: selItem.id, message: ov.querySelector('#v47GMsg').value.trim(), paymentMethod: payMethod, bankName: ov.querySelector('#v47GBankSel').value, txId: ov.querySelector('#v47GTx').value.trim(), slipBase64: slipB64 }),
        })).json();
        if (d.ok) { toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
      } finally { btn.disabled = false; btn.textContent = t('sendGift'); }
    };
  }

  // ---------------- REPORT MODAL (SELECTABLE REASONS + CUSTOM TEXT) & BAN APPEAL MODAL ----------------
  function openReportModal(roomInfo = {}) {
    document.getElementById('v47RepModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v47RepModal'; ov.className = 'v47-modal-ov open';
    ov.innerHTML = `<div class="v47-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">${t('reportBtn')}</strong>
        <button type="button" id="v47RCls" class="v47-btn v47-btn-sm">✕</button>
      </div>
      <label class="v47-lbl">တိုင်ကြားလိုသည့် အကြောင်းအရင်း ရွေးချယ်ပါ</label>
      <select id="v47RCat" class="v47-select">
        <option value="လိမ်လည်မှု / ငွေကြေးမသမာမှု">လိမ်လည်မှု / ငွေကြေးမသမာမှု (Scam)</option>
        <option value="ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု">ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု (Harassment)</option>
        <option value="မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို">မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို (Inappropriate)</option>
        <option value="အတုအယောင်အကောင့် / Spam">အတုအယောင်အကောင့် / Spam</option>
        <option value="အခြားအကြောင်းအရင်း">အခြားအကြောင်းအရင်း (Other)</option>
      </select>
      <label class="v47-lbl">ကိုယ်တိုင် အသေးစိတ် ရေးသားတိုင်ကြားရန် *</label>
      <textarea id="v47RTxt" class="v47-textarea" rows="3" placeholder="ဖြစ်ပွားပုံအသေးစိတ်ကို ရေးသားပေးပါ..."></textarea>
      <button type="button" id="v47RSend" class="v47-btn v47-btn-danger v47-btn-block" style="margin-top:12px;">${t('submit')}</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v47RCls').onclick = () => ov.remove();
    ov.querySelector('#v47RSend').onclick = async () => {
      const roomId = roomInfo.roomId || window._tivoActiveViewerRoomId || '';
      const d = await (await fetch(api('/api/v47/reports'), {
        method: 'POST', headers: authHdr(),
        body: JSON.stringify({ roomId, roomTitle: roomInfo.roomTitle || document.getElementById('regLiveTitle')?.textContent || 'Live Stream', targetId: roomInfo.targetId || '', targetName: roomInfo.targetName || document.getElementById('regChannelName')?.textContent || '', category: ov.querySelector('#v47RCat').value, customText: ov.querySelector('#v47RTxt').value.trim() }),
      })).json();
      if (d.ok) { toast('တိုင်ကြားချက်ကို Admin ထံ အသေးစိတ် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  function openAppealModal() {
    document.getElementById('v47AplModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v47AplModal'; ov.className = 'v47-modal-ov open';
    ov.innerHTML = `<div class="v47-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">${t('appealBtn')}</strong>
        <button type="button" id="v47ACls" class="v47-btn v47-btn-sm">✕</button>
      </div>
      <div class="v47-card" style="font-size:12px;color:#CBD5E1;">အကောင့်ပိတ်ခံထားရပါက သင့် TV-ID (သို့) ST-ID နှင့် ရှင်းလင်းချက်ကို Admin ထံ တိုက်ရိုက် အယူခံစာ ပေးပို့နိုင်ပါသည်။</div>
      <label class="v47-lbl">အကောင့် ID (TV-XXXXXX သို့ ST-XXXXXX) *</label>
      <input id="v47AId" class="v47-input" placeholder="TV-123456"/>
      <label class="v47-lbl">ဆက်သွယ်ရန် Email / ဖုန်း *</label>
      <input id="v47ACon" class="v47-input" placeholder="you@gmail.com / 09..."/>
      <label class="v47-lbl">အယူခံစာ အသေးစိတ် *</label>
      <textarea id="v47AMsg" class="v47-textarea" rows="3" placeholder="အကောင့်ပြန်ဖွင့်ပေးရန် ရှင်းလင်းတင်ပြချက်..."></textarea>
      <button type="button" id="v47ASend" class="v47-btn v47-btn-primary v47-btn-block" style="margin-top:12px;">${t('submit')}</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v47ACls').onclick = () => ov.remove();
    ov.querySelector('#v47ASend').onclick = async () => {
      const d = await (await fetch(api('/api/v47/appeals'), {
        method: 'POST', headers: authHdr(),
        body: JSON.stringify({ accountId: ov.querySelector('#v47AId').value.trim(), contact: ov.querySelector('#v47ACon').value.trim(), message: ov.querySelector('#v47AMsg').value.trim() }),
      })).json();
      if (d.ok) { toast(d.message || 'အယူခံစာ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  // ---------------- SINGLE CONSOLIDATED 100% HIGH-SECURITY BLUE MARK MODAL (ZERO DUPLICATES!) ----------------
  async function openBlueMarkModal() {
    if (!getToken()) return toast(t('loginNeed'), false);
    document.getElementById('v47BmModal')?.remove();
    let stInfo = null;
    try { const d = await (await fetch(api('/api/v47/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json(); if (d.ok) stInfo = d; } catch (_) {}
    const cfg = stInfo?.config || { allowFreeApplication: true, allowPaidApplication: true, paidPriceMmk: 15000, requireSecurityPin: true };
    const apps = stInfo?.applications || [];
    let planType = cfg.allowFreeApplication ? 'free' : 'paid_wallet';
    let slipB64 = '';

    const ov = document.createElement('div'); ov.id = 'v47BmModal'; ov.className = 'v47-modal-ov open';
    ov.innerHTML = `<div class="v47-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div><strong style="font-size:15.5px;">${t('blueMarkBtn')}</strong><div style="font-size:11.5px;color:#38BDF8;">Zero-ID (မှတ်ပုံတင်မလို) • 6-Digit Security PIN Lock • Free / Paid</div></div>
        <button type="button" id="v47BmCls" class="v47-btn v47-btn-sm">✕</button>
      </div>
      ${stInfo?.verified ? '<div class="v47-pill v47-pill-green" style="margin-bottom:10px;">VERIFIED ACCOUNT (100% PROTECTED)</div>' : ''}
      <div class="v47-tab-row">
        ${cfg.allowFreeApplication ? '<button type="button" class="v47-tab-btn active" data-bmp="free">အခမဲ့ လျှောက်မည်</button>' : ''}
        ${cfg.allowPaidApplication ? `<button type="button" class="v47-tab-btn ${!cfg.allowFreeApplication ? 'active' : ''}" data-bmp="paid_wallet">Wallet (${Number(cfg.paidPriceMmk).toLocaleString()} K)</button><button type="button" class="v47-tab-btn" data-bmp="paid_bank">ဘဏ်လွှဲ (${Number(cfg.paidPriceMmk).toLocaleString()} K)</button>` : ''}
      </div>
      <label class="v47-lbl">အမည် / Channel အမည် *</label><input id="v47BmNm" class="v47-input" placeholder="TIVO Pro Creator"/>
      <label class="v47-lbl">Handle (@username) *</label><input id="v47BmHd" class="v47-input" placeholder="tivo_creator"/>
      <label class="v47-lbl">Official Social Link (YouTube / Facebook / TikTok) *</label><input id="v47BmSoc" class="v47-input" placeholder="https://www.youtube.com/@..."/>
      <div class="v47-grid-2">
        <div><label class="v47-lbl">Email *</label><input id="v47BmEm" class="v47-input" type="email"/></div>
        <div><label class="v47-lbl">Phone *</label><input id="v47BmPh" class="v47-input"/></div>
      </div>
      <label class="v47-lbl">100% Account Protection — ဂဏန်း ၆ လုံး Security PIN *</label>
      <input id="v47BmPin" type="password" maxlength="6" class="v47-input" placeholder="ဥပမာ - 246810"/>
      <div id="v47BmBankBox" style="display:none;margin-top:8px;padding:10px;border-radius:10px;background:#070C18;border:1px solid rgba(148,163,184,0.2);">
        <label class="v47-lbl" style="margin-top:0;">Transaction ID *</label><input id="v47BmTx" class="v47-input"/>
        <label class="v47-lbl">ပြေစာပုံ (Optional)</label><input id="v47BmSlip" type="file" accept="image/*" class="v47-input"/>
      </div>
      <label style="display:flex;gap:8px;margin:12px 0;font-size:12px;color:#CBD5E1;cursor:pointer;"><input type="checkbox" id="v47BmOk"/><span>မှတ်ပုံတင်မလိုသော လုံခြုံရေးစည်းကမ်းချက်များကို သဘောတူပါသည်။</span></label>
      <button type="button" id="v47BmGo" class="v47-btn v47-btn-primary v47-btn-block">${t('submit')}</button>
      ${apps.length ? `<div style="margin-top:10px;border-top:1px solid rgba(148,163,184,0.2);padding-top:8px;font-size:12px;">${apps.map((a) => `<div>@${esc(a.handle)} • <strong>${esc(a.status)}</strong> (${esc(a.planType)}) • Risk ${esc(a.riskLevel)}</div>`).join('')}</div>` : ''}
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v47BmCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-bmp]').forEach((b) => {
      b.onclick = () => {
        planType = b.dataset.bmp;
        ov.querySelectorAll('[data-bmp]').forEach((x) => x.classList.toggle('active', x === b));
        ov.querySelector('#v47BmBankBox').style.display = planType === 'paid_bank' ? 'block' : 'none';
      };
    });
    ov.querySelector('#v47BmSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v47BmGo').onclick = async () => {
      const d = await (await fetch(api('/api/v47/bluemark/apply'), {
        method: 'POST', headers: authHdr(),
        body: JSON.stringify({
          planType, channelName: ov.querySelector('#v47BmNm').value.trim(), handle: ov.querySelector('#v47BmHd').value.trim(),
          socialProofUrl: ov.querySelector('#v47BmSoc').value.trim(), contactEmail: ov.querySelector('#v47BmEm').value.trim(),
          contactPhone: ov.querySelector('#v47BmPh').value.trim(), securityPin: ov.querySelector('#v47BmPin').value.trim(),
          txId: ov.querySelector('#v47BmTx').value.trim(), slipBase64: slipB64, pledgeAccepted: ov.querySelector('#v47BmOk').checked,
          deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}`,
        }),
      })).json();
      if (d.ok) { toast('Blue Mark လျှောက်လွှာကို Admin ထံ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  // ---------------- LIVE WATCH ENHANCER (TAP-HEART + THUMBS-UP + TIERED GIFT + TIKTOK FULLSCREEN) ----------------
  function enhanceLiveWatch() {
    if (!isLivePage) return;
    // Remove duplicate old report button if present
    document.getElementById('regReportBtn')?.remove();

    const stage = document.getElementById('regVideoStage');
    const spawnHeart = (x, y) => {
      if (!stage) return;
      const sp = document.createElement('span'); sp.className = 'v47-heart-burst'; sp.innerHTML = SVG_HEART;
      sp.style.left = `${x ?? (stage.clientWidth - 40)}px`; sp.style.top = `${y ?? (stage.clientHeight - 40)}px`;
      stage.appendChild(sp); setTimeout(() => sp.remove(), 980);
    };
    let lastTap = 0;
    if (stage && !stage.dataset.v47Tap) {
      stage.dataset.v47Tap = '1';
      stage.addEventListener('click', (ev) => {
        if (ev.target.closest('button, a, input, form')) return;
        const now = Date.now();
        if (now - lastTap < 360) {
          const r = stage.getBoundingClientRect();
          spawnHeart(ev.clientX - r.left, ev.clientY - r.top);
          document.getElementById('regLikeBtn')?.click();
        }
        lastTap = now;
      });
    }

    const strip = document.querySelector('.yt-action-strip');
    if (strip) {
      let gBtn = document.getElementById('regOpenGiftBtn');
      if (!gBtn) { gBtn = document.createElement('button'); gBtn.type = 'button'; gBtn.id = 'regOpenGiftBtn'; gBtn.className = 'yt-act-pill'; strip.appendChild(gBtn); }
      const gCl = gBtn.cloneNode(false); gCl.innerHTML = `${SVG_GIFT}<span data-v47-t="sendGift">${t('sendGift')}</span>`;
      gBtn.replaceWith(gCl); gCl.onclick = openGiftModal;

      if (!document.getElementById('v47ThumbBtn')) {
        const tb = document.createElement('button'); tb.type = 'button'; tb.id = 'v47ThumbBtn'; tb.className = 'yt-act-pill';
        tb.innerHTML = `${SVG_THUMB}<span data-v47-t="superLike">${t('superLike')}</span>`;
        tb.onclick = () => { spawnHeart(); document.getElementById('regLikeBtn')?.click(); toast('လက်မ Super Like ပေးပြီးပါပြီ'); };
        strip.appendChild(tb);
      }

      if (!document.getElementById('v47RepOpenBtn')) {
        const rb = document.createElement('button'); rb.type = 'button'; rb.id = 'v47RepOpenBtn'; rb.className = 'yt-act-pill';
        rb.style.color = '#FDA4AF';
        rb.innerHTML = `${SVG_FLAG}<span data-v47-t="reportBtn">${t('reportBtn')}</span>`;
        rb.onclick = () => openReportModal({});
        strip.appendChild(rb);
      }
    }

    // Deduplicated Tiered Duration Gift Alert + AI Voice TTS
    const seen = new Set();
    if (typeof io === 'function') {
      try {
        const sock = io(API_BASE || undefined);
        sock.on('live:room-gift', (g) => {
          if (!g || !g.id || seen.has(g.id)) return;
          seen.add(g.id);
          const durMs = Math.max(3000, Math.min(30000, Number(g.durationSec || 6) * 1000));
          if (stage) {
            stage.querySelector('.v47-gift-banner')?.remove();
            const b = document.createElement('div'); b.className = 'v47-gift-banner'; b.style.borderColor = g.color || '#FACC15';
            b.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png?v=470')}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:2px solid ${esc(g.color || '#FACC15')};flex-shrink:0;" alt=""/><div style="min-width:0;flex:1;"><strong style="font-size:13px;display:block;">${esc(g.senderName)} → ${esc(g.giftName)}</strong>${g.gameTarget ? `<div style="font-size:11px;color:#38BDF8;">Game ID: ${esc(g.gameTarget.gameId)}</div>` : ''}${g.message ? `<div style="font-size:12px;color:#FDE047;">${esc(g.message)}</div>` : ''}</div>${Number(g.amountMmk || 0) > 0 ? `<span class="v47-pill v47-pill-gold">${Number(g.amountMmk).toLocaleString()} K</span>` : ''}<div class="v47-gift-timer-bar" style="width:100%;"></div>`;
            stage.appendChild(b);
            requestAnimationFrame(() => { const tb = b.querySelector('.v47-gift-timer-bar'); if (tb) { tb.style.transitionDuration = `${durMs}ms`; tb.style.width = '0%'; } });
            setTimeout(() => b.remove(), durMs + 200);
          }
          spawnHeart();
          speakGiftVoice(`${g.senderName || 'Viewer'} က ${g.giftName || 'Gift'} ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
        });
        sock.on('v47:theme-updated', (th) => applySeasonalTheme(th, true));
      } catch (_) {}
    }
  }

  // ---------------- DEDUPLICATED BLUE MARK + APPEAL ENTRY IN PROFILE ----------------
  function mountConsolidatedProfileActions() {
    if (!pathLow.includes('profile.html')) return;
    // Remove duplicate old Blue Mark buttons so ONLY ONE clean button exists!
    document.querySelectorAll('[id*="BlueMark"], [id*="blueMark"], #v46OpenBmBtn').forEach((el) => {
      if (el.id !== 'v47SingleBmBtn') el.style.display = 'none';
    });
    if (document.getElementById('v47ProfActions')) return;
    const host = document.querySelector('main .section-block, main');
    if (!host) return;
    const box = document.createElement('div'); box.id = 'v47ProfActions';
    box.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin:12px 0;';
    box.innerHTML = `<button type="button" id="v47SingleBmBtn" class="v47-btn v47-btn-primary v47-btn-block">${SVG_SHIELD}<span data-v47-t="blueMarkBtn">${t('blueMarkBtn')}</span></button>
      <button type="button" id="v47AppealBtn" class="v47-btn v47-btn-sm v47-btn-block" data-v47-t="appealBtn">${t('appealBtn')}</button>`;
    host.appendChild(box);
    box.querySelector('#v47SingleBmBtn').onclick = openBlueMarkModal;
    box.querySelector('#v47AppealBtn').onclick = openAppealModal;
  }

  async function mountDailyAds() {
    if (isAdmin || isLivePage || pathLow.includes('auth.html')) return;
    const forcePreview = new URLSearchParams(location.search).has('preview_ad');
    try {
      const d = await (await fetch(api(`/api/v47/ads?platform=${platform}&surface=${surface}&placement=all`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const fsAds = d.ads.filter((a) => a.placement === 'interstitial' || a.placement === 'all');
      if (!fsAds.length) return;
      const dayKey = `v47_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
      const count = Number(localStorage.getItem(dayKey) || 0), cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
      if (forcePreview || (count < cap && sessionStorage.getItem(`v47_tab_ad_${platform}`) !== '1')) {
        if (!forcePreview) { localStorage.setItem(dayKey, String(count + 1)); sessionStorage.setItem(`v47_tab_ad_${platform}`, '1'); }
        setTimeout(() => { if (!document.getElementById('stFsHud')?.closest('.is-fullscreen')) openPlayStoreInstallModal(fsAds[0], false); }, 1100);
      }
    } catch (_) {}
  }

  window.TIVO_V47 = {
    api, esc, t, toast, platform, surface, isNativeApp,
    getToken, authHdr, setLanguage, speakGiftVoice,
    openPlayStoreInstallModal, openBlueMarkModal, openGiftModal, openReportModal, openAppealModal,
  };

  function boot() {
    loadSeasonalTheme();
    mountTopUtilityAndAppStrip();
    enhanceLiveWatch();
    mountDailyAds();
    setTimeout(mountConsolidatedProfileActions, 650);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
