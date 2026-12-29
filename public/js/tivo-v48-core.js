(function () {
  'use strict';

  const VERSION = '49.0.0';
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';
  const isProfilePage = pathLow.includes('profile.html');
  const isAuthPage = pathLow.includes('auth.html');
  const platform = isStudio ? 'studio' : 'shop';
  const isNativeApp = Boolean(
    isStudio
      ? (window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent))
      : (window.TivoAndroid || /TIVOApp\//i.test(navigator.userAgent))
  );
  const surface = isNativeApp ? 'app' : 'web';

  const I18N = {
    my: {
      installBtn: 'သွင်းရန်', close: 'ပိတ်မည်', submit: 'ပေးပို့မည်',
      appUpdateTitle: 'အက်ပ် အပ်ဒိတ် (App Update)', appUpdateSub: `နောက်ဆုံး Version ဖြစ်နေပါပြီ (v${VERSION}) • ပြန်စစ်ရန် နှိပ်ပါ`,
      shopInstallTitle: 'TIVO SHOP ထည့်သွင်းရန်', shopInstallSub: 'Google Play ပုံစံ TIVO-SHOP.apk တိုက်ရိုက်သွင်းယူရန်',
      studioWebTitle: 'TIVO STUDIO (Live ဝဘ်ဆိုက်)', studioWebSub: 'တိုက်ရိုက် HD Live လွှင့်ရန် TIVO STUDIO ဝဘ်ဆိုက် ဖွင့်မည်',
      bmTitle: 'Blue Mark အတည်ပြုချက်', bmSub: 'မှတ်ပုံတင်မလို • 100% လုံခြုံရေး PIN • အခမဲ့ / ဝယ်ယူ',
      like: 'Like', sendGift: 'Send Gift', tiktokView: 'TikTok View', share: 'Share', report: 'Report',
      walletTab: 'TIVO Wallet', bankTab: 'Bank Pay', stickerTab: 'စတစ်ကာ', gameTab: 'စိန် / UC',
      appealTitle: 'အကောင့်ပိတ်ခံထားရပါသည်', appealBtn: 'အကောင့်ပိတ် အယူခံတင်မည်',
      loginNeed: 'အကောင့် အရင်ဝင်ရောက်ပါ',
    },
    en: {
      installBtn: 'Install', close: 'Close', submit: 'Submit',
      appUpdateTitle: 'App Update', appUpdateSub: `Up to date (v${VERSION}) • Tap to check`,
      shopInstallTitle: 'Install TIVO SHOP App', shopInstallSub: 'Direct Play Store-style TIVO-SHOP.apk install',
      studioWebTitle: 'TIVO STUDIO (Live Website)', studioWebSub: 'Open TIVO STUDIO official web portal to broadcast live',
      bmTitle: 'Blue Mark Verification', bmSub: 'Zero-ID • 100% Security PIN Lock • Free / Paid',
      like: 'Like', sendGift: 'Send Gift', tiktokView: 'TikTok View', share: 'Share', report: 'Report',
      walletTab: 'TIVO Wallet', bankTab: 'Bank Pay', stickerTab: 'Stickers', gameTab: 'Diamonds / UC',
      appealTitle: 'Account Restricted', appealBtn: 'Submit Ban Appeal',
      loginNeed: 'Please sign in first',
    },
    th: {
      installBtn: 'ติดตั้ง', close: 'ปิด', submit: 'ส่งข้อมูล',
      appUpdateTitle: 'อัปเดตแอป (App Update)', appUpdateSub: `เวอร์ชันล่าสุดแล้ว (v${VERSION}) • แตะเพื่อตรวจสอบ`,
      shopInstallTitle: 'ติดตั้งแอป TIVO SHOP', shopInstallSub: 'ดาวน์โหลดและติดตั้ง TIVO-SHOP.apk โดยตรง',
      studioWebTitle: 'TIVO STUDIO (เว็บไซต์ไลฟ์)', studioWebSub: 'เปิดเว็บไซต์ TIVO STUDIO เพื่อถ่ายทอดสด',
      bmTitle: 'ยืนยัน Blue Mark', bmSub: 'ไม่ต้องใช้บัตร • ล็อก PIN ปลอดภัย 100% • ฟรี / ซื้อ',
      like: 'ถูกใจ', sendGift: 'ส่งของขวัญ', tiktokView: 'TikTok View', share: 'แชร์', report: 'รายงาน',
      walletTab: 'TIVO Wallet', bankTab: 'โอนธนาคาร', stickerTab: 'สติ๊กเกอร์', gameTab: 'เพชร / UC',
      appealTitle: 'บัญชีถูกระงับ', appealBtn: 'ยื่นอุทธรณ์ปลดแบน',
      loginNeed: 'กรุณาเข้าสู่ระบบก่อน',
    },
    zh: {
      installBtn: '安装', close: '关闭', submit: '提交',
      appUpdateTitle: '应用更新 (App Update)', appUpdateSub: `已是最新版本 (v${VERSION}) • 点击检查`,
      shopInstallTitle: '安装 TIVO SHOP 应用', shopInstallSub: 'Play 商店风格直装 TIVO-SHOP.apk',
      studioWebTitle: 'TIVO STUDIO (直播网页)', studioWebSub: '打开 TIVO STUDIO 官方网站进行高清直播',
      bmTitle: 'Blue Mark 蓝标认证', bmSub: '免身份证 • 100% 安全 PIN 锁 • 免费 / 付费',
      like: '点赞', sendGift: '送礼物', tiktokView: '全屏模式', share: '分享', report: '举报',
      walletTab: 'TIVO 钱包', bankTab: '银行转账', stickerTab: '贴纸礼物', gameTab: '钻石 / UC',
      appealTitle: '账号已被限制', appealBtn: '提交解封申诉',
      loginNeed: '请先登录账号',
    },
  };
  const getLang = () => {
    const l = localStorage.getItem('tcg_lang') || localStorage.getItem('tivo_lang') || 'my';
    return I18N[l] ? l : 'my';
  };
  const t = (k) => (I18N[getLang()] && I18N[getLang()][k]) || I18N.my[k] || k;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtMMSS = (sec) => { const s = Math.max(0, Math.floor(Number(sec || 0))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const getToken = () => isStudio ? (localStorage.getItem('tivo_studio_token') || '') : ((window.TCG?.getToken?.()) || localStorage.getItem('tivo_token') || localStorage.getItem('tcg_token') || '');
  const authHdr = () => { const tk = getToken(); return tk ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` } : { 'Content-Type': 'application/json' }; };

  const SVG_HEART = '<svg width="24" height="24" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  const SVG_THUMB = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>';
  const SVG_GIFT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/></svg>';
  const SVG_TT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
  const SVG_SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  const SVG_FLAG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
  const SVG_SHIELD = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';
  const SVG_PLAYSTORE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z" fill="#34A853"/><path d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="#FBBC04"/><path d="M16.1 15.5L12.9 12.3 3.6 21.6c.4.4 1 .4 1.7 0l10.8-6.1z" fill="#EA4335"/><path d="M16.1 9.3L5.3 3.2C4.6 2.8 4 2.8 3.6 3.2l9.3 9.3 3.2-3.2z" fill="#4285F4"/></svg>';

  function toast(msg, ok = true) {
    document.querySelector('.v48-toast')?.remove();
    const d = document.createElement('div'); d.className = 'v48-toast'; d.style.borderColor = ok ? '#10B981' : '#EF4444'; d.textContent = String(msg || '');
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  }

  // ---------------- 12-SEASON & FESTIVAL THEME ----------------
  function applySeasonalTheme(th, enableBtn = true) {
    if (!th) return;
    const r = document.documentElement.style;
    r.setProperty('--v48-accent', th.accent || '#38BDF8');
    r.setProperty('--v48-accent2', th.accent2 || '#2563EB');
    r.setProperty('--v48-glow', th.glow || 'rgba(56,189,248,0.34)');
    document.body.classList.toggle('v48-seasonal-on', Boolean(enableBtn));
    // Update existing seasonal badge cleanly (e.g. XMAS pill) without adding any extra top bar!
    document.querySelectorAll('.season-badge, .xmas-badge').forEach((el) => {
      if (th.badge) el.textContent = th.badge;
    });
  }
  async function loadSeasonalTheme() {
    try {
      const d = await (await fetch(api('/api/v48/theme'), { cache: 'no-store' })).json();
      if (d?.ok && d.activeTheme) applySeasonalTheme(d.activeTheme, d.themeConfig?.enableSeasonalButtons !== false);
    } catch (_) {}
  }

  // ---------------- APK DIRECT DOWNLOAD WITH PROGRESS ----------------
  function downloadFileWithProgress(url, fileName, btn, barEl) {
    if (!url) return;
    let targetUrl = String(url);
    if (targetUrl.includes('/api/v48/download-studio-apk')) targetUrl = '/api/v48/download-studio-apk';
    else if (targetUrl.includes('/api/v48/download-shop-apk')) targetUrl = '/api/v48/download-shop-apk';
    const fullUrl = api(targetUrl);
    const fname = fileName || (targetUrl.includes('studio') ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk');
    if (barEl?.parentElement) barEl.parentElement.style.display = 'block';
    if (barEl) barEl.style.width = '30%';
    if (btn) { btn.disabled = true; btn.textContent = 'ဖုန်း Download ထဲ စတင်ဆွဲနေသည်...'; }
    const a = document.createElement('a');
    a.href = fullUrl;
    a.setAttribute('download', fname);
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { if (barEl) barEl.style.width = '100%'; }, 450);
    setTimeout(() => {
      if (btn) { btn.disabled = false; btn.textContent = 'Download ထဲ ဆွဲနေပြီ — ဖွင့်၍ Install လုပ်ပါ'; }
      toast(fname + ' ကို ဖုန်း Download ဖိုဒါထဲ စတင်ဒေါင်းလုဒ်ဆွဲနေပါပြီ');
    }, 900);
  }

  function trackAd(id, event) {
    if (!id) return;
    fetch(api(`/api/v48/ads/${encodeURIComponent(id)}/track`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {});
  }

  // =========================================================================
  // REAL 2-STAGE GOOGLE PLAY AD SYSTEM:
  //   Stage 1: Ad Video/Image plays full-screen with countdown ("Ad • 0:05")
  //   Stage 2: Tapping the ad OR when countdown finishes -> slides up genuine
  //            Google Play Store Install Sheet! NEVER downloads on tap!
  // =========================================================================
  function openPlayStoreInstallSheet(ad, onDismiss) {
    if (!ad) return;
    document.getElementById('v48GpDrawerBg')?.remove();
    const bg = document.createElement('div'); bg.id = 'v48GpDrawerBg'; bg.className = 'v48-gp-drawer-bg';
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=480' : '/assets/images/tivo-logo.png?v=480');
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
    const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    bg.innerHTML = `<div class="v48-gp-drawer">
      <div class="v48-gp-handle"></div>
      <div class="v48-gp-head">
        <img src="${esc(ico)}" class="v48-gp-ico" alt=""/>
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:17px;color:#F8FAFC;line-height:1.25;">${esc(ad.title)}</strong>
            <button type="button" id="v48GpSheetX" class="v48-btn v48-btn-sm" style="border-radius:50%;min-height:30px;padding:0 9px;">✕</button>
          </div>
          <div style="font-size:12px;color:#A8C7FA;font-weight:700;margin-top:2px;">${esc(ad.appDeveloper || 'TIVO Official')}</div>
          <div style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#9AA0A6;margin-top:4px;">${SVG_PLAYSTORE}<span>Google Play Protect • Verified App</span></div>
        </div>
      </div>
      <div class="v48-gp-meta">
        <div><small>အဆင့်သတ်မှတ်ချက်</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div>
        <div><small>အမျိုးအစား</small><strong>${esc(ad.appCategory || 'App')}</strong></div>
        <div><small>ဖိုင်ဆိုဒ်</small><strong>${esc(ad.appSize || 'APK')}</strong></div>
      </div>
      ${ad.promoHeadline || ad.subtitle ? `<div style="padding:0 18px 12px;font-size:13px;color:#CBD5E1;text-align:center;">${esc(ad.promoHeadline || ad.subtitle)}</div>` : ''}
      <div class="v48-gp-foot">
        <div class="v48-prog-wrap"><div class="v48-prog-fill" id="v48SheetProg"></div></div>
        ${hasFile
          ? `<button type="button" id="v48SheetInstall" class="v48-gp-install-btn">${esc(ad.fileLabel || t('installBtn'))}</button>`
          : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" id="v48SheetWeb" class="v48-gp-install-btn" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'Open')}</a>` : '')}
        ${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" style="display:inline-block;margin-top:9px;color:#A8C7FA;font-size:12.5px;font-weight:700;text-decoration:none;" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'Website')}</a>` : ''}
      </div>
    </div>`;
    document.body.appendChild(bg);
    requestAnimationFrame(() => bg.classList.add('open'));

    const close = () => { bg.classList.remove('open'); setTimeout(() => { bg.remove(); if (onDismiss) onDismiss(); }, 200); };
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    bg.querySelector('#v48GpSheetX').onclick = close;
    bg.querySelector('#v48SheetInstall')?.addEventListener('click', (e) => {
      trackAd(ad.id, 'click');
      downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, bg.querySelector('#v48SheetProg'));
    });
    bg.querySelector('#v48SheetWeb')?.addEventListener('click', () => trackAd(ad.id, 'click'));
  }

  function playGoogleStyleAd(ad, autoSheetOnEnd = true) {
    if (!ad) return;
    trackAd(ad.id, 'impression');
    document.getElementById('v48GadOv')?.remove();
    const ov = document.createElement('div'); ov.id = 'v48GadOv'; ov.className = 'v48-gad-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl;
    const skipSecs = Math.max(1, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=481' : '/assets/images/tivo-logo.png?v=481');

    ov.innerHTML = `
      <div class="v48-gad-stage" id="v48GadStage">
        ${isVid
          ? `<video id="v48GadVid" src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline preload="metadata"></video>`
          : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=481'))}" alt=""/>`}
      </div>
      <div class="v48-gad-top">
        <span class="v48-gad-pill"><span class="v48-gad-badge">Ad</span><span id="v48GadTimer">${fmtMMSS(skipSecs)}</span></span>
        <button type="button" id="v48GadSkip" class="v48-gad-skip" disabled aria-label="Close Ad">${fmtMMSS(skipSecs)}</button>
      </div>
      <div class="v48-gad-bottom-bar" id="v48GadBar">
        <img src="${esc(ico)}" class="v48-gad-bico" alt=""/>
        <div style="min-width:0;flex:1;">
          <strong style="display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ad.title)}</strong>
          <small style="display:block;font-size:11.5px;color:#9AA0A6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ad.appRating || '4.9')} ★ • ${esc(ad.appCategory || 'App')} • Google Play</small>
        </div>
        <button type="button" class="v48-gad-bcta">${esc(ad.fileLabel || t('installBtn'))}</button>
      </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('open'));

    let tmr = null, sheetOpened = false, canClose = false;
    const skipBtn = ov.querySelector('#v48GadSkip');
    const timerLbl = ov.querySelector('#v48GadTimer');
    const closeAdOnlyByUser = () => {
      if (!canClose) return;
      clearInterval(tmr);
      ov.querySelector('video')?.pause?.();
      document.getElementById('v48GpDrawerBg')?.remove();
      ov.classList.remove('open');
      setTimeout(() => ov.remove(), 200);
    };
    const triggerPlaySheet = () => {
      if (sheetOpened) return;
      sheetOpened = true;
      ov.querySelector('video')?.pause?.();
      // Closing Play Store Sheet NEVER exits the Ad — user must click ✕ to exit!
      openPlayStoreInstallSheet(ad, () => { sheetOpened = false; });
    };

    ov.querySelector('#v48GadStage').onclick = triggerPlaySheet;
    ov.querySelector('#v48GadBar').onclick = (e) => { e.stopPropagation(); triggerPlaySheet(); };

    let rem = skipSecs;
    tmr = setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        clearInterval(tmr);
        canClose = true;
        skipBtn.disabled = false;
        skipBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        skipBtn.style.cssText = 'min-width:36px;width:36px;height:36px;padding:0;display:inline-flex;align-items:center;justify-content:center;background:rgba(15,23,42,0.92);border-color:rgba(255,255,255,0.65);color:#FFFFFF;';
        timerLbl.textContent = 'Sponsored';
        if (autoSheetOnEnd && !sheetOpened) triggerPlaySheet();
      } else {
        skipBtn.textContent = fmtMMSS(rem);
        timerLbl.textContent = fmtMMSS(rem);
      }
    }, 1000);

    skipBtn.onclick = (e) => { e.stopPropagation(); closeAdOnlyByUser(); };
  }

  // ---------------- QUEUED AI VOICE TTS ----------------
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

  // ---------------- MODALS: GIFT (STICKER + CREATOR-GATED DIAMOND/UC), REPORT, APPEAL, BLUE MARK ----------------
  async function openGiftModal() {
    if (!getToken()) return toast(t('loginNeed'), false);
    document.getElementById('v48GiftModal')?.remove();
    const roomId = window._tivoActiveViewerRoomId || document.querySelector('#regRoomStrip .ml-room-chip.active')?.dataset?.rid || '';
    let data = { gifts: [], gameGiftsEnabled: false, gameGifts: [], creatorGameTarget: null, banks: [] };
    try { const r = await (await fetch(api(`/api/v48/gifts/catalog?roomId=${encodeURIComponent(roomId)}`), { cache: 'no-store' })).json(); if (r.ok) data = r; } catch (_) {}

    const gifts = data.gifts || [];
    const gameGifts = data.gameGiftsEnabled ? (data.gameGifts || []) : [];
    const banks = data.banks?.length ? data.banks : [{ name: 'KBZPay', accountNumber: '' }, { name: 'WavePay', accountNumber: '' }];
    let giftKind = 'sticker', selItem = gifts[0] || null, payMethod = 'wallet', slipB64 = '';
    const u = window.TCG?.getUser?.() || {};

    const ov = document.createElement('div'); ov.id = 'v48GiftModal'; ov.className = 'v48-modal-ov open';
    ov.innerHTML = `<div class="v48-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div><strong style="font-size:15.5px;">${t('sendGift')}</strong><div style="font-size:11.5px;color:#94A3B8;">TIVO Wallet: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div></div>
        <button type="button" id="v48GCls" class="v48-btn v48-btn-sm">✕</button>
      </div>
      ${gameGifts.length ? `<div class="v48-tab-row"><button type="button" class="v48-tab-btn active" data-gk="sticker">${t('stickerTab')}</button><button type="button" class="v48-tab-btn" data-gk="game">${t('gameTab')} (${esc(data.creatorGameTarget?.game || 'ID')})</button></div><div id="v48GgTarget" style="display:none;padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.4);font-size:12px;margin-bottom:10px;">Streamer Game ID: <strong>${esc(data.creatorGameTarget?.game)} — ${esc(data.creatorGameTarget?.gameId)}</strong> ${data.creatorGameTarget?.serverId ? '(' + esc(data.creatorGameTarget.serverId) + ')' : ''}</div>` : ''}
      <div class="v48-tab-row"><button type="button" class="v48-tab-btn active" data-pm="wallet">${t('walletTab')}</button><button type="button" class="v48-tab-btn" data-pm="bank">${t('bankTab')}</button></div>
      <div id="v48GGrid" class="v48-gift-grid"></div>
      <div id="v48GBank" style="display:none;padding:10px;border-radius:12px;background:#070C18;border:1px solid rgba(148,163,184,0.22);margin-bottom:10px;">
        <select id="v48GBankSel" class="v48-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} ${b.accountNumber ? '— ' + esc(b.accountNumber) : ''}</option>`).join('')}</select>
        <label class="v48-lbl">Transaction ID *</label><input id="v48GTx" class="v48-input" placeholder="01234567890"/>
        <label class="v48-lbl">ပြေစာပုံ (Optional)</label><input id="v48GSlip" type="file" accept="image/*" class="v48-input"/>
      </div>
      <label class="v48-lbl">Live စခရင်ပေါ်ပြ + AI အသံဖြင့် ဖတ်ပြမည့်စာ (Optional)</label>
      <input id="v48GMsg" class="v48-input" maxlength="140" placeholder="အားပေးနေပါတယ်..." style="margin-bottom:12px;"/>
      <button type="button" id="v48GSend" class="v48-btn v48-btn-gold v48-btn-block">${t('sendGift')}</button>
    </div>`;
    document.body.appendChild(ov);

    const draw = () => {
      const list = giftKind === 'game' ? gameGifts : gifts;
      if (!selItem || !list.some((x) => x.id === selItem.id)) selItem = list[0] || null;
      const gEl = ov.querySelector('#v48GGrid');
      gEl.innerHTML = list.map((g) => `<button type="button" class="v48-gift-card ${selItem?.id === g.id ? 'active' : ''}" data-gid="${esc(g.id)}"><strong style="display:block;font-size:12px;color:${esc(g.color || '#FACC15')};">${esc(giftKind === 'game' ? g.title : (getLang() === 'my' ? g.labelMy : g.labelEn))}</strong><small style="display:block;color:#E2E8F0;margin-top:2px;">${Number(g.priceMmk || 0) === 0 ? 'FREE' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small><small style="color:#94A3B8;font-size:10.5px;">${g.durationSec || 5}s</small></button>`).join('');
      gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selItem = list.find((x) => x.id === b.dataset.gid); draw(); }; });
    };
    draw();
    ov.querySelector('#v48GCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-gk]').forEach((b) => { b.onclick = () => { giftKind = b.dataset.gk; ov.querySelectorAll('[data-gk]').forEach((x) => x.classList.toggle('active', x === b)); const nt = ov.querySelector('#v48GgTarget'); if (nt) nt.style.display = giftKind === 'game' ? 'block' : 'none'; draw(); }; });
    ov.querySelectorAll('[data-pm]').forEach((b) => { b.onclick = () => { payMethod = b.dataset.pm; ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === b)); ov.querySelector('#v48GBank').style.display = payMethod === 'bank' ? 'block' : 'none'; }; });
    ov.querySelector('#v48GSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v48GSend').onclick = async () => {
      if (!selItem) return;
      const btn = ov.querySelector('#v48GSend'); btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/v48/live/gift'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId, giftKind, giftId: selItem.id, message: ov.querySelector('#v48GMsg').value.trim(), paymentMethod: payMethod, bankName: ov.querySelector('#v48GBankSel').value, txId: ov.querySelector('#v48GTx').value.trim(), slipBase64: slipB64 }) })).json();
        if (d.ok) { toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
      } finally { btn.disabled = false; btn.textContent = t('sendGift'); }
    };
  }

  function openReportModal(info = {}) {
    document.getElementById('v48RepModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v48RepModal'; ov.className = 'v48-modal-ov open';
    ov.innerHTML = `<div class="v48-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="font-size:15.5px;">${t('report')}</strong><button type="button" id="v48RCls" class="v48-btn v48-btn-sm">✕</button></div>
      <label class="v48-lbl">တိုင်ကြားလိုသည့် အကြောင်းအရင်း ရွေးချယ်ပါ</label>
      <select id="v48RCat" class="v48-select"><option value="လိမ်လည်မှု / ငွေကြေးမသမာမှု">လိမ်လည်မှု / ငွေကြေးမသမာမှု</option><option value="ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု">ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု</option><option value="မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို">မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို</option><option value="အတုအယောင်အကောင့် / Spam">အတုအယောင်အကောင့် / Spam</option><option value="အခြားအကြောင်းအရင်း">အခြားအကြောင်းအရင်း</option></select>
      <label class="v48-lbl">ကိုယ်တိုင် အသေးစိတ် ရေးသားတိုင်ကြားရန် *</label>
      <textarea id="v48RTxt" class="v48-textarea" rows="3" placeholder="ဖြစ်ပွားပုံအသေးစိတ်..."></textarea>
      <button type="button" id="v48RSend" class="v48-btn v48-btn-danger v48-btn-block" style="margin-top:12px;">${t('submit')}</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v48RCls').onclick = () => ov.remove();
    ov.querySelector('#v48RSend').onclick = async () => {
      const d = await (await fetch(api('/api/v48/reports'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId: info.roomId || window._tivoActiveViewerRoomId || '', roomTitle: document.getElementById('regLiveTitle')?.textContent || 'Live', targetName: document.getElementById('regChannelName')?.textContent || '', category: ov.querySelector('#v48RCat').value, customText: ov.querySelector('#v48RTxt').value.trim() }) })).json();
      if (d.ok) { toast('တိုင်ကြားချက်ကို Admin ထံ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  function openAppealModal(prefillId = '') {
    document.getElementById('v48AplModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v48AplModal'; ov.className = 'v48-modal-ov open';
    ov.innerHTML = `<div class="v48-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="font-size:15.5px;">${t('appealBtn')}</strong><button type="button" id="v48ACls" class="v48-btn v48-btn-sm">✕</button></div>
      <label class="v48-lbl">အကောင့် ID (TV-XXXXXX / ST-XXXXXX) *</label><input id="v48AId" class="v48-input" value="${esc(prefillId)}"/>
      <label class="v48-lbl">Email / ဖုန်း *</label><input id="v48ACon" class="v48-input"/>
      <label class="v48-lbl">အယူခံစာ အသေးစိတ် *</label><textarea id="v48AMsg" class="v48-textarea" rows="3"></textarea>
      <button type="button" id="v48ASend" class="v48-btn v48-btn-primary v48-btn-block" style="margin-top:12px;">${t('submit')}</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v48ACls').onclick = () => ov.remove();
    ov.querySelector('#v48ASend').onclick = async () => {
      const d = await (await fetch(api('/api/v48/appeals'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ accountId: ov.querySelector('#v48AId').value.trim(), contact: ov.querySelector('#v48ACon').value.trim(), message: ov.querySelector('#v48AMsg').value.trim() }) })).json();
      if (d.ok) { toast(d.message || 'အယူခံစာ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  async function openBlueMarkModal() {
    if (!getToken()) return toast(t('loginNeed'), false);
    document.getElementById('v48BmModal')?.remove();
    let stInfo = null;
    try { const d = await (await fetch(api('/api/v48/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json(); if (d.ok) stInfo = d; } catch (_) {}
    const cfg = stInfo?.config || { allowFreeApplication: true, allowPaidApplication: true, paidPriceMmk: 15000 };
    const apps = stInfo?.applications || [];
    let planType = cfg.allowFreeApplication ? 'free' : 'paid_wallet', slipB64 = '';
    const ov = document.createElement('div'); ov.id = 'v48BmModal'; ov.className = 'v48-modal-ov open';
    ov.innerHTML = `<div class="v48-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div><strong style="font-size:15.5px;">${t('bmTitle')}</strong><div style="font-size:11.5px;color:#38BDF8;">${t('bmSub')}</div></div>
        <button type="button" id="v48BmCls" class="v48-btn v48-btn-sm">✕</button>
      </div>
      ${stInfo?.verified ? '<div class="v48-pill v48-pill-green" style="margin-bottom:10px;">VERIFIED ACCOUNT (100% PROTECTED)</div>' : ''}
      <div class="v48-tab-row">
        ${cfg.allowFreeApplication ? '<button type="button" class="v48-tab-btn active" data-bmp="free">အခမဲ့ လျှောက်မည်</button>' : ''}
        ${cfg.allowPaidApplication ? `<button type="button" class="v48-tab-btn ${!cfg.allowFreeApplication ? 'active' : ''}" data-bmp="paid_wallet">Wallet (${Number(cfg.paidPriceMmk).toLocaleString()} K)</button><button type="button" class="v48-tab-btn" data-bmp="paid_bank">ဘဏ်လွှဲ (${Number(cfg.paidPriceMmk).toLocaleString()} K)</button>` : ''}
      </div>
      <label class="v48-lbl">အမည် / Channel အမည် *</label><input id="v48BmNm" class="v48-input"/>
      <label class="v48-lbl">Handle (@username) *</label><input id="v48BmHd" class="v48-input" placeholder="tivo_creator"/>
      <label class="v48-lbl">Official Social Link (YouTube/Facebook/TikTok) *</label><input id="v48BmSoc" class="v48-input" placeholder="https://www.youtube.com/@..."/>
      <div class="v48-grid-2"><div><label class="v48-lbl">Email *</label><input id="v48BmEm" class="v48-input" type="email"/></div><div><label class="v48-lbl">Phone *</label><input id="v48BmPh" class="v48-input"/></div></div>
      <label class="v48-lbl">100% Protection — ဂဏန်း ၆ လုံး Security PIN *</label><input id="v48BmPin" type="password" maxlength="6" class="v48-input" placeholder="246810"/>
      <div id="v48BmBank" style="display:none;margin-top:8px;padding:10px;border-radius:10px;background:#070C18;"><label class="v48-lbl" style="margin-top:0;">Transaction ID *</label><input id="v48BmTx" class="v48-input"/><label class="v48-lbl">ပြေစာပုံ</label><input id="v48BmSlip" type="file" accept="image/*" class="v48-input"/></div>
      <label style="display:flex;gap:8px;margin:12px 0;font-size:12px;color:#CBD5E1;cursor:pointer;"><input type="checkbox" id="v48BmOk"/><span>မှတ်ပုံတင်မလိုသော လုံခြုံရေးစည်းကမ်းကို သဘောတူပါသည်။</span></label>
      <button type="button" id="v48BmGo" class="v48-btn v48-btn-primary v48-btn-block">${t('submit')}</button>
      ${apps.length ? `<div style="margin-top:10px;border-top:1px solid rgba(148,163,184,0.2);padding-top:8px;font-size:12px;">${apps.map((a) => `<div>@${esc(a.handle)} • <strong>${esc(a.status)}</strong> (${esc(a.planType)})</div>`).join('')}</div>` : ''}
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v48BmCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-bmp]').forEach((b) => { b.onclick = () => { planType = b.dataset.bmp; ov.querySelectorAll('[data-bmp]').forEach((x) => x.classList.toggle('active', x === b)); ov.querySelector('#v48BmBank').style.display = planType === 'paid_bank' ? 'block' : 'none'; }; });
    ov.querySelector('#v48BmSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v48BmGo').onclick = async () => {
      const d = await (await fetch(api('/api/v48/bluemark/apply'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ planType, channelName: ov.querySelector('#v48BmNm').value.trim(), handle: ov.querySelector('#v48BmHd').value.trim(), socialProofUrl: ov.querySelector('#v48BmSoc').value.trim(), contactEmail: ov.querySelector('#v48BmEm').value.trim(), contactPhone: ov.querySelector('#v48BmPh').value.trim(), securityPin: ov.querySelector('#v48BmPin').value.trim(), txId: ov.querySelector('#v48BmTx').value.trim(), slipBase64: slipB64, pledgeAccepted: ov.querySelector('#v48BmOk').checked, deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}` }) })).json();
      if (d.ok) { toast('Blue Mark လျှောက်လွှာကို Admin ထံ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  // ---------------- IN-PLACE CLEAN PROFILE UPGRADE (MATCHING 1000025672.jpg!) ----------------
  async function upgradeExistingProfileInPlace() {
    if (!isProfilePage) return;
    // Remove any legacy duplicate bolt-on buttons!
    document.querySelectorAll('#v47ProfActions, #v46OpenBmBtn, #v47UtilBar, #v47InstallStrip, #userStudioGuideBtn, #userStudioApkBtn, #userStudioGuideModal').forEach((el) => el.remove());

    // 1. Cleanly upgrade existing Profile menu rows (consistent language, v48.0.0 version, NO Studio APK inside Shop!)
    document.querySelectorAll('button, a, .profile-menu-item, .menu-row, .list-item').forEach((el) => {
      const txt = (el.textContent || '').trim();
      if (/TIVO STUDIO|Live Studio APK/i.test(txt) && (/APK|ဒေါင်းလုဒ်|လမ်းညွှန်|download|guide/i.test(txt)) && el.matches('button, a, .profile-menu-item, .menu-row, .list-item') && txt.length < 180) { el.remove(); return; }
      // Upgrade TIVO SHOP Install row to open Google Play Install Sheet directly (hide if inside native APK!)
      if (/TIVO SHOP ထည့်သွင်းရန်|Install TIVO SHOP/i.test(txt)) {
        if (isNativeApp) { el.style.display = 'none'; }
        else {
          const strong = el.querySelector('strong, .menu-title, .item-title');
          const sub = el.querySelector('small, p, .menu-sub, .item-sub');
          if (strong) strong.textContent = t('shopInstallTitle');
          if (sub && sub !== strong) sub.textContent = t('shopInstallSub');
          el.onclick = (e) => {
            e.preventDefault(); e.stopPropagation();
            openPlayStoreInstallSheet({
              title: 'TIVO SHOP Official App', appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: 'Shopping', appSize: '14 MB',
              appIconUrl: '/assets/images/tivo-logo.png?v=480', promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-SHOP.apk ကို ဖုန်း Download ထဲ တန်းသွင်းပေးပါမည်',
              fileUrl: '/api/v48/download-shop-apk', fileName: 'TIVO-SHOP.apk', fileLabel: t('installBtn'),
            });
          };
        }
      }
      // Sync version number & consistent translation on App Update / About rows
      if (/v4[0-7]\.\d\.\d/i.test(el.innerHTML)) {
        el.innerHTML = el.innerHTML.replace(/v4[0-7]\.\d\.\d/g, `v${VERSION}`);
      }
    });

    // 2. Insert ONE native Blue Mark menu row right inside the existing Profile menu list (zero extra bottom clutter!)
    if (!document.getElementById('v48NativeBmRow')) {
      const existingBm = document.querySelector('[id*="blueMark" i], [id*="bluemark" i]');
      if (existingBm) {
        existingBm.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openBlueMarkModal(); };
      } else {
        const anchor = document.querySelector('#userStudioGuideBtn, [id*="appUpdate" i], [id*="changePass" i]')?.closest('button, a, div');
        const listParent = anchor?.parentElement || document.querySelector('.profile-list, .settings-list, main .card, main');
        if (listParent) {
          const row = document.createElement('button');
          row.type = 'button'; row.id = 'v48NativeBmRow'; row.className = 'v48-prof-row';
          row.innerHTML = `<span class="v48-prof-ico">${SVG_SHIELD}</span><span class="v48-prof-txt"><strong>${t('bmTitle')}</strong><small>${t('bmSub')}</small></span><span class="v48-prof-arr">›</span>`;
          row.onclick = openBlueMarkModal;
          if (anchor && anchor.parentElement === listParent) listParent.insertBefore(row, anchor.nextSibling);
          else listParent.appendChild(row);
        }
      }
    }

    // 3. Ban Appeal ONLY appears if account is ACTUALLY banned!
    if (getToken()) {
      try {
        const st = await (await fetch(api('/api/v48/account-ban-status'), { headers: authHdr(), cache: 'no-store' })).json();
        if (st?.ok && st.banned && !document.getElementById('v48BanBanner')) {
          const b = document.createElement('div'); b.id = 'v48BanBanner'; b.className = 'v48-ban-banner';
          b.innerHTML = `<strong>${t('appealTitle')} (${esc(st.accountId)})</strong><div style="font-size:12.5px;color:#FCA5A5;">${esc(st.reason || 'Account suspended')}${st.bannedUntil ? ` • ပြန်ဖွင့်မည့်အချိန်: ${new Date(st.bannedUntil).toLocaleString()}` : ''}</div><button type="button" id="v48BannedAppealBtn" class="v48-btn v48-btn-danger v48-btn-sm">${t('appealBtn')}</button>`;
          const main = document.querySelector('main') || document.body;
          main.insertBefore(b, main.firstChild);
          b.querySelector('#v48BannedAppealBtn').onclick = () => openAppealModal(st.accountId);
        }
      } catch (_) {}
    }
  }

  // Also intercept banned 403 responses on auth.html / studio.html so ONLY banned users see the Appeal link!
  function watchBannedLoginErrors() {
    if (!isAuthPage && !isStudio) return;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const res = await origFetch(input, init);
      const u = typeof input === 'string' ? input : (input?.url || '');
      if (res.status === 403 && (u.includes('/auth/login') || u.includes('/auth/google'))) {
        try {
          const j = await res.clone().json();
          if (j?.error && !document.getElementById('v48LoginAppealBar')) {
            const bar = document.createElement('div'); bar.id = 'v48LoginAppealBar'; bar.className = 'v48-ban-banner';
            bar.innerHTML = `<strong>${esc(j.error)}</strong><button type="button" class="v48-btn v48-btn-danger v48-btn-sm">${t('appealBtn')}</button>`;
            bar.querySelector('button').onclick = () => openAppealModal('');
            (document.querySelector('form')?.parentElement || document.body).appendChild(bar);
          }
        } catch (_) {}
      }
      return res;
    };
  }

  // ---------------- EXACT 4-MOCKUP LIVE WATCH UI (YouTube Pro + TikTok Full-Screen) ----------------
  function upgradeLiveWatchUI() {
    if (!isLivePage) return;
    document.body.classList.add('v48-live-page', 'v49-live-page');
    // Remove duplicate old buttons
    document.querySelectorAll('#regReportBtn, #v47ThumbBtn, #v47RepOpenBtn').forEach((el) => el.remove());

    const stage = document.getElementById('regVideoStage');
    const spawnHeart = (container, x, y) => {
      const target = container || stage; if (!target) return;
      const sp = document.createElement('span'); sp.className = 'v48-heart-burst'; sp.innerHTML = SVG_HEART;
      sp.style.left = `${x ?? (target.clientWidth - 44)}px`; sp.style.top = `${y ?? (target.clientHeight - 44)}px`;
      target.appendChild(sp); setTimeout(() => sp.remove(), 980);
    };

    // Double-Tap Heart Burst
    let lastTap = 0;
    if (stage && !stage.dataset.v48Tap) {
      stage.dataset.v48Tap = '1';
      stage.addEventListener('click', (ev) => {
        if (ev.target.closest('button, a, input, form')) return;
        const now = Date.now();
        if (now - lastTap < 360) {
          const r = stage.getBoundingClientRect();
          spawnHeart(stage, ev.clientX - r.left, ev.clientY - r.top);
          document.getElementById('regLikeBtn')?.click();
        }
        lastTap = now;
      });
    }

    // Build exact 5-tile Action Row matching 1000025669.jpg (Like / Send Gift / TikTok View / Share / Report)
    const strip = document.querySelector('.yt-action-strip');
    if (strip && !strip.dataset.v48Built) {
      strip.dataset.v48Built = '1';
      const origLike = document.getElementById('regLikeBtn');
      const origShare = document.getElementById('regShareBtn');
      const likeCountTxt = origLike?.textContent?.replace(/[^\d.,K]/g, '') || '';
      strip.innerHTML = `
        <button type="button" id="v48ActLike" class="yt-act-pill">${SVG_THUMB}<span>${t('like')}${likeCountTxt ? ' ' + likeCountTxt : ''}</span></button>
        <button type="button" id="regOpenGiftBtn" class="yt-act-pill">${SVG_GIFT}<span>${t('sendGift')}</span></button>
        <button type="button" id="v48ActTikTok" class="yt-act-pill">${SVG_TT}<span>${t('tiktokView')}</span></button>
        <button type="button" id="v48ActShare" class="yt-act-pill">${SVG_SHARE}<span>${t('share')}</span></button>
        <button type="button" id="v48ActReport" class="yt-act-pill" style="color:#FCA5A5;">${SVG_FLAG}<span>${t('report')}</span></button>`;
      strip.querySelector('#v48ActLike').onclick = () => { spawnHeart(stage); origLike?.click(); toast('Like ပေးပြီးပါပြီ'); };
      strip.querySelector('#regOpenGiftBtn').onclick = openGiftModal;
      strip.querySelector('#v48ActShare').onclick = () => { if (origShare) origShare.click(); else { navigator.clipboard?.writeText(location.href).catch(() => {}); toast('Live Link Copy ပြီးပါပြီ'); } };
      strip.querySelector('#v48ActReport').onclick = () => openReportModal({});
      strip.querySelector('#v48ActTikTok').onclick = openTikTokFullScreenView;
    }

    // Build Exact TikTok Full-Screen Overlay matching 1000025671.jpg
    if (!document.getElementById('v48TtOv')) {
      const ov = document.createElement('div'); ov.id = 'v48TtOv'; ov.className = 'v48-tt-ov';
      ov.innerHTML = `<div class="v48-tt-stage" id="v48TtStage">
        <div id="v48TtHost" style="width:100%;height:100%;"></div>
        <div class="v48-tt-top">
          <div class="v48-tt-chan-pill">
            <img id="v48TtAv" src="/assets/images/studio-logo.png?v=480" style="width:34px;height:34px;border-radius:50%;object-fit:cover;" alt=""/>
            <div style="min-width:0;"><strong id="v48TtName" style="display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">TIVO Studio</strong><button type="button" id="v48TtFollow" style="border:none;background:#FACC15;color:#090D16;font-size:10px;font-weight:900;border-radius:999px;padding:1px 8px;cursor:pointer;">+ Follow</button></div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="v48-pill v48-pill-red" style="background:#EF4444;color:#FFF;">LIVE</span>
            <button type="button" id="v48TtClose" class="v48-btn v48-btn-sm" style="border-radius:50%;min-height:32px;padding:0 10px;">✕</button>
          </div>
        </div>
        <div class="v48-tt-rail">
          <button type="button" id="v48TtHeart" class="v48-tt-rbtn">${SVG_HEART}<span>Heart</span></button>
          <button type="button" id="v48TtGift" class="v48-tt-rbtn" style="color:#FDE047;">${SVG_GIFT}<span>Gift</span></button>
          <button type="button" id="v48TtShare" class="v48-tt-rbtn">${SVG_SHARE}<span>Share</span></button>
          <button type="button" id="v48TtYt" class="v48-tt-rbtn">${SVG_TT}<span>YT View</span></button>
          <button type="button" id="v48TtRep" class="v48-tt-rbtn" style="color:#FCA5A5;">${SVG_FLAG}<span>Report</span></button>
        </div>
        <div id="v48TtChat" class="v48-tt-chat"></div>
        <div class="v48-tt-bottom">
          <form id="v48TtChatForm" style="display:flex;gap:6px;">
            <input id="v48TtChatInp" class="v48-input" placeholder="Say something..." style="border-radius:999px;padding:8px 14px;"/>
            <button type="submit" class="v48-btn v48-btn-primary v48-btn-sm" style="border-radius:999px;">Send</button>
          </form>
          <div class="v48-tt-quickbar">
            <button type="button" class="v48-btn v48-btn-sm" id="v48TtQWal">TIVO Wallet</button>
            <button type="button" class="v48-btn v48-btn-sm" id="v48TtQBank">Bank Pay</button>
            <button type="button" class="v48-btn v48-btn-sm v48-btn-gold" id="v48TtQGift" style="margin-left:auto;">Send Gift</button>
          </div>
        </div>
      </div>`;
      document.body.appendChild(ov);
      const closeTt = () => {
        const pHost = document.getElementById('regPlayerContainer'), ttHost = document.getElementById('v48TtHost');
        if (pHost && ttHost) while (ttHost.firstChild) pHost.appendChild(ttHost.firstChild);
        ov.classList.remove('open');
      };
      ov.querySelector('#v48TtClose').onclick = closeTt;
      ov.querySelector('#v48TtYt').onclick = closeTt;
      ov.querySelector('#v48TtHeart').onclick = () => { spawnHeart(ov.querySelector('#v48TtStage')); document.getElementById('regLikeBtn')?.click(); };
      ov.querySelector('#v48TtGift').onclick = openGiftModal;
      ov.querySelector('#v48TtQWal').onclick = openGiftModal;
      ov.querySelector('#v48TtQBank').onclick = openGiftModal;
      ov.querySelector('#v48TtQGift').onclick = openGiftModal;
      ov.querySelector('#v48TtFollow').onclick = () => document.getElementById('regFollowBtn')?.click();
      ov.querySelector('#v48TtShare').onclick = () => { navigator.clipboard?.writeText(location.href).catch(() => {}); toast('Link Copied'); };
      ov.querySelector('#v48TtRep').onclick = () => openReportModal({});
      ov.querySelector('#v48TtChatForm').onsubmit = (e) => {
        e.preventDefault();
        const val = ov.querySelector('#v48TtChatInp').value.trim(); if (!val) return;
        ov.querySelector('#v48TtChatInp').value = '';
        const origInp = document.getElementById('regChatInput');
        const origForm = document.getElementById('regChatForm');
        if (origInp && origForm) { origInp.value = val; origForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
      };
    }

    // Deduplicated Golden Gift Alert + AI Voice TTS
    const seen = new Set();
    if (typeof io === 'function') {
      try {
        const sock = io(API_BASE || undefined);
        sock.on('live:room-gift', (g) => {
          if (!g || !g.id || seen.has(g.id)) return;
          seen.add(g.id);
          const durMs = Math.max(3000, Math.min(30000, Number(g.durationSec || 6) * 1000));
          const ttOpen = document.getElementById('v48TtOv')?.classList.contains('open');
          const hostBox = ttOpen ? document.getElementById('v48TtStage') : stage;
          if (hostBox) {
            hostBox.querySelector('.v48-gift-banner')?.remove();
            const b = document.createElement('div'); b.className = 'v48-gift-banner';
            if (ttOpen) { b.style.bottom = 'auto'; b.style.top = '72px'; }
            b.style.borderColor = g.color || '#FACC15';
            b.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png?v=480')}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid ${esc(g.color || '#FACC15')};flex-shrink:0;" alt=""/><div style="min-width:0;flex:1;"><strong style="font-size:13px;display:block;">${esc(g.senderName)} sent <span style="color:#FACC15;">${esc(g.giftName)}</span></strong>${g.message ? `<div style="font-size:12px;color:#E2E8F0;">${esc(g.message)}</div>` : ''}</div>${Number(g.amountMmk || 0) > 0 ? `<span class="v48-pill v48-pill-gold">+${Number(g.amountMmk).toLocaleString()} MMK</span>` : ''}<div class="v48-gift-timer" style="width:100%;"></div>`;
            hostBox.appendChild(b);
            requestAnimationFrame(() => { const tb = b.querySelector('.v48-gift-timer'); if (tb) { tb.style.transitionDuration = `${durMs}ms`; tb.style.width = '0%'; } });
            setTimeout(() => b.remove(), durMs + 200);
          }
          spawnHeart(hostBox);
          speakGiftVoice(`${g.senderName || 'Viewer'} က ${g.giftName || 'Gift'} ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
        });
        sock.on('live:room-new-comment', (c) => {
          const tc = document.getElementById('v48TtChat'); if (!tc || !c) return;
          const m = document.createElement('div'); m.className = 'v48-tt-chat-msg';
          m.innerHTML = `<strong style="color:${c.isHost ? '#38BDF8' : '#FACC15'};">${esc(c.name)}:</strong> ${esc(c.text)}`;
          tc.appendChild(m); tc.scrollTop = tc.scrollHeight;
          while (tc.children.length > 20) tc.firstChild.remove();
        });
        sock.on('v48:theme-updated', (th) => applySeasonalTheme(th, true));
      } catch (_) {}
    }
  }

  function openTikTokFullScreenView() {
    const pHost = document.getElementById('regPlayerContainer'), ttHost = document.getElementById('v48TtHost'), ov = document.getElementById('v48TtOv');
    if (!pHost || !ttHost || !ov) return;
    const chName = document.getElementById('regChannelName')?.textContent || 'TIVO Studio';
    const chAv = document.getElementById('regChannelAvatar')?.src || '/assets/images/studio-logo.png?v=480';
    ov.querySelector('#v48TtName').textContent = chName;
    ov.querySelector('#v48TtAv').src = chAv;
    while (pHost.firstChild) ttHost.appendChild(pHost.firstChild);
    ov.classList.add('open');
  }

  // ---------------- STRICT PLATFORM ISOLATION + DAILY GOOGLE-STYLE ADS ----------------
  async function initAdsAndPlatformPolicy() {
    if (isAdmin) return;
    // Remove legacy v46/v47 bolt-on strips
    document.querySelectorAll('#v46InstallStrip, #v47InstallStrip, #v47UtilBar').forEach((el) => el.remove());

    if (isStudio) {
      document.querySelectorAll('a[href*="/api/v48/download-shop-apk"], a[href*="TIVO-SHOP.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('#stInstallPwaBtn, a[href*="/api/v48/download-studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => { el.style.display = 'none'; });
    } else {
      document.querySelectorAll('#userStudioApkBtn, a[href*="/api/v48/download-studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('a[href*="/api/v48/download-shop-apk"], a[href*="TIVO-SHOP.apk"], .pwa-install-banner, #pwaInstallBanner').forEach((el) => { el.style.display = 'none'; });
    }

    if (isLivePage || isAuthPage) return;
    const forcePreview = new URLSearchParams(location.search).has('preview_ad');
    try {
      const d = await (await fetch(api(`/api/v48/ads?platform=${platform}&surface=${surface}&placement=all`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const dayKey = `v48_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
      const count = Number(localStorage.getItem(dayKey) || 0), cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
      if (forcePreview || (count < cap && sessionStorage.getItem(`v48_tab_ad_${platform}`) !== '1')) {
        if (!forcePreview) { localStorage.setItem(dayKey, String(count + 1)); sessionStorage.setItem(`v48_tab_ad_${platform}`, '1'); }
        setTimeout(() => {
          if (!document.getElementById('stFsHud')?.closest('.is-fullscreen')) {
            playGoogleStyleAd(d.ads[0], d.adSettings.autoShowInstallCardOnEnd !== false);
          }
        }, 1200);
      }
    } catch (_) {}
  }

  window.TIVO_V48 = {
    VERSION, api, esc, t, toast, platform, surface, isNativeApp,
    getToken, authHdr, speakGiftVoice,
    openPlayStoreInstallSheet, playGoogleStyleAd, openBlueMarkModal, openGiftModal, openReportModal, openAppealModal,
  };

  try { window.showOfficialAd = () => {}; document.getElementById('tivoOfficialAdOverlay')?.remove(); } catch (_) {}
  // V49_NO_AUTO_UPDATE
  try { window.checkAppUpdate = () => {}; window.checkStudioUpdate = () => {}; } catch (_) {}
  function boot() {
    document.querySelectorAll('#appUpdateModal, #studioUpdateModal, #forceUpdateOverlay, #userAppUpdateBtn, #stCheckUpdateBtn').forEach((el) => el.remove());
    document.querySelectorAll('button, a').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (/^(?:အက်ပ် အပ်ဒိတ်|App Update|Check Studio Update|Studio APK နှင့် လမ်းညွှန်)/i.test(tx)) el.remove();
    });
    watchBannedLoginErrors();
    loadSeasonalTheme();
    initAdsAndPlatformPolicy();
    upgradeLiveWatchUI();
    setTimeout(upgradeExistingProfileInPlace, 450);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // === V491_SHOP_VIDEO_BUGFIXES ===
  function applyV49ShopFixes() {
    try { window.checkAppUpdate = () => {}; window.checkStudioUpdate = () => {}; } catch (_) {}
    document.querySelectorAll('#appUpdateModal, #studioUpdateModal, #forceUpdateOverlay, #userAppUpdateBtn, #stCheckUpdateBtn, #userStudioGuideBtn, #userStudioApkBtn, #userStudioGuideModal').forEach((el) => el.remove());

    document.querySelectorAll('button, a, .profile-menu-item, .menu-row, .list-item').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (!tx || tx.length > 180) return;
      if (/Studio APK နှင့် လမ်းညွှန်|Live Studio APK|TIVO STUDIO ဒေါင်းလုဒ်/i.test(tx)) { el.remove(); return; }
      if (/အက်ပ် အပ်ဒိတ်|App Update|Check Studio Update/i.test(tx)) { el.remove(); return; }
    });

    if (isProfilePage) {
      document.querySelectorAll('main, .page-wrap, .profile-wrap, .container').forEach((el) => {
        if (getComputedStyle(el).display === 'none') el.style.display = 'block';
        el.style.visibility = 'visible';
        el.style.opacity = '1';
      });
    }

    if (pathLow.includes('arena.html') || pathLow.includes('tournaments.html')) {
      setTimeout(() => {
        const list = document.querySelector('#tournamentsGrid, #tournamentsList, #arenaTournaments, .tournaments-grid');
        if (list && list.children.length === 0) {
          list.innerHTML = '<div class="v48-card" style="text-align:center;padding:24px;"><strong style="font-size:15px;display:block;margin-bottom:6px;">လက်ရှိ ဖွင့်လှစ်ထားသော Official ပြိုင်ပွဲ မရှိသေးပါ</strong><p style="font-size:12.5px;color:#94A3B8;margin-bottom:12px;">ပြိုင်ပွဲအသစ်များ ဖွင့်လှစ်သည်နှင့် ဤနေရာတွင် ချက်ချင်းပေါ်လာပါမည်။</p><a href="/live.html" class="v48-btn v48-btn-primary v48-btn-sm">Live ကြည့်ရှုမည်</a></div>';
        }
      }, 1200);
    }

    const lang = getLang();
    if (lang !== 'my') {
      const MAP = {
        th: [
          ['TIVO Card ထဲ ငွေဖြည့်သွင်းမည်', 'เติมเงินเข้า TIVO Card'],
          ['မြန်မာကျပ် (MMK)', 'จ๊าดเมียนมา (MMK)'],
          ['ထိုင်းဘတ် (THB)', 'บาทไทย (THB)'],
          ['ငွေလွှဲပြေစာ တင်မည်', 'ส่งสลิปโอนเงิน'],
          ['ငွေလွှဲသူအမည်', 'ชื่อผู้โอน'],
          ['ငွေလွှဲပြေစာပုံ နှိပ်ပါ', 'แนบสลิปการโอนเงิน'],
          ['စေတနာရှင် နှင့် ဝယ်ယူမှုမှတ်တမ်းများ', 'ประวัติการเติมเงินและคำสั่งซื้อ'],
          ['မှတ်တမ်း မရှိသေးပါ။', 'ยังไม่มีประวัติ'],
          ['တရားဝင် ဆက်သွယ်ရန်', 'ช่องทางติดต่อทางการ'],
          ['တိုက်ရိုက် Live များ', 'ไลฟ์สดทั้งหมด'],
          ['လက်ရှိ တိုက်ရိုက် Live မရှိသေးပါ', 'ยังไม่มีไลฟ์สดในขณะนี้'],
          ['Live လွှင့်မည်', 'เริ่มไลฟ์สด'],
          ['ပြိုင်ပွဲများ', 'ทัวร์นาเมนต์'],
          ['ကြေးပွဲများ', 'แมตช์เดิมพัน'],
          ['ဖုန်းထဲ တိုက်ရိုက်သွင်းယူရန်', 'ติดตั้งลงมือถือโดยตรง'],
        ],
        en: [
          ['TIVO Card ထဲ ငွေဖြည့်သွင်းမည်', 'Top Up TIVO Card'],
          ['မြန်မာကျပ် (MMK)', 'Myanmar Kyat (MMK)'],
          ['ထိုင်းဘတ် (THB)', 'Thai Baht (THB)'],
          ['ငွေလွှဲပြေစာ တင်မည်', 'Submit Deposit Slip'],
          ['ငွေလွှဲသူအမည်', 'Sender Name'],
          ['ငွေလွှဲပြေစာပုံ နှိပ်ပါ', 'Upload Slip Screenshot'],
          ['စေတနာရှင် နှင့် ဝယ်ယူမှုမှတ်တမ်းများ', 'Deposit & Order History'],
          ['မှတ်တမ်း မရှိသေးပါ။', 'No history yet.'],
          ['တရားဝင် ဆက်သွယ်ရန်', 'Official Channels'],
          ['တိုက်ရိုက် Live များ', 'Live Streams'],
          ['လက်ရှိ တိုက်ရိုက် Live မရှိသေးပါ', 'No active live streams right now'],
          ['Live လွှင့်မည်', 'Go Live'],
          ['ပြိုင်ပွဲများ', 'Tournaments'],
          ['ကြေးပွဲများ', 'Wagers'],
          ['ဖုန်းထဲ တိုက်ရိုက်သွင်းယူရန်', 'Direct Mobile Install'],
        ],
        zh: [
          ['TIVO Card ထဲ ငွေဖြည့်သွင်းမည်', 'TIVO 钱包充值'],
          ['မြန်မာကျပ် (MMK)', '缅币 (MMK)'],
          ['ထိုင်းဘတ် (THB)', '泰铢 (THB)'],
          ['ငွေလွှဲပြေစာ တင်မည်', '提交充值凭证'],
          ['ငွေလွှဲသူအမည်', '转账人姓名'],
          ['တရားဝင် ဆက်သွယ်ရန်', '官方联系渠道'],
          ['တိုက်ရိုက် Live များ', '全部直播'],
          ['Live လွှင့်မည်', '开始直播'],
          ['ပြိုင်ပွဲများ', '官方赛事'],
          ['ကြေးပွဲများ', '对战房间'],
        ],
      };
      const dict = MAP[lang] || [];
      if (dict.length) {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          let val = node.nodeValue;
          if (!val || !/[\u1000-\u109F]/.test(val)) continue;
          let changed = false;
          for (const [src, dst] of dict) {
            if (val.includes(src)) { val = val.split(src).join(dst); changed = true; }
          }
          if (changed) node.nodeValue = val;
        }
      }
    }
    if (isStudio) {
      document.querySelectorAll('small, span, div').forEach((el) => {
        if (el.childNodes.length === 1 && el.textContent.trim() === 'Bahasa Indonesia' && lang !== 'id') {
          el.textContent = lang === 'th' ? 'ภาษาไทย (Thai)' : lang === 'en' ? 'English' : lang === 'zh' ? '中文' : 'မြန်မာ (Myanmar)';
        }
      });
    }
    if (isLivePage) document.body.classList.add('v49-live-page');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(applyV49ShopFixes, 300));
  else setTimeout(applyV49ShopFixes, 300);
})();
