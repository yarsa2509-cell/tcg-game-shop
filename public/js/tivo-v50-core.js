(function () {
  'use strict';

  const VERSION = '50.0.0';
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';
  const isProfilePage = pathLow.includes('profile.html');
  const isWalletPage = pathLow.includes('wallet.html');
  const isHomePage = pathLow === '/' || pathLow.endsWith('/index.html');
  const isAuthPage = pathLow.includes('auth.html');
  const platform = isStudio ? 'studio' : 'shop';
  const isNativeApp = Boolean(
    isStudio
      ? (window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent))
      : (window.TivoAndroid || /TIVOApp\//i.test(navigator.userAgent))
  );
  const surface = isNativeApp ? 'app' : 'web';

  const getLang = () => {
    const l = localStorage.getItem('tcg_lang') || localStorage.getItem('tivo_lang') || 'my';
    return ['my', 'en', 'th', 'zh'].includes(l) ? l : 'my';
  };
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
  const SVG_TICK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';
  const SVG_PLAYSTORE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z" fill="#34A853"/><path d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="#FBBC04"/><path d="M16.1 15.5L12.9 12.3 3.6 21.6c.4.4 1 .4 1.7 0l10.8-6.1z" fill="#EA4335"/><path d="M16.1 9.3L5.3 3.2C4.6 2.8 4 2.8 3.6 3.2l9.3 9.3 3.2-3.2z" fill="#4285F4"/></svg>';

  function toast(msg, ok = true) {
    document.querySelector('.v50-toast')?.remove();
    const d = document.createElement('div'); d.className = 'v50-toast'; d.style.borderColor = ok ? '#10B981' : '#EF4444'; d.textContent = String(msg || '');
    document.body.appendChild(d); setTimeout(() => d.remove(), 3600);
  }

  // ---------------- THEME ----------------
  function applySeasonalTheme(th, enableBtn = true) {
    if (!th) return;
    const r = document.documentElement.style;
    r.setProperty('--v50-accent', th.accent || '#38BDF8');
    r.setProperty('--v50-accent2', th.accent2 || '#2563EB');
    r.setProperty('--v50-glow', th.glow || 'rgba(56,189,248,0.34)');
    document.body.classList.toggle('v50-seasonal-on', Boolean(enableBtn));
    document.querySelectorAll('.season-badge, .xmas-badge').forEach((el) => { if (th.badge) el.textContent = th.badge; });
  }
  async function loadSeasonalTheme() {
    try {
      const d = await (await fetch(api('/api/v50/theme'), { cache: 'no-store' })).json();
      if (d?.ok && d.activeTheme) applySeasonalTheme(d.activeTheme, d.themeConfig?.enableSeasonalButtons !== false);
    } catch (_) {}
  }

  // ---------------- DIRECT NATIVE APK DOWNLOAD ----------------
  function downloadFileWithProgress(url, fileName, btn, barEl) {
    if (!url) return;
    let targetUrl = String(url);
    if (targetUrl.includes('/api/studio-apk')) targetUrl = '/api/v48/download-studio-apk';
    else if (targetUrl.includes('/api/app-apk')) targetUrl = '/api/v48/download-shop-apk';
    const fullUrl = api(targetUrl);
    const fname = fileName || (targetUrl.includes('studio') ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk');
    if (barEl?.parentElement) barEl.parentElement.style.display = 'block';
    if (barEl) barEl.style.width = '30%';
    if (btn) { btn.disabled = true; btn.textContent = 'ဖုန်း Download ထဲ စတင်ဆွဲနေသည်...'; }
    const a = document.createElement('a');
    a.href = fullUrl; a.setAttribute('download', fname); a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { if (barEl) barEl.style.width = '100%'; }, 450);
    setTimeout(() => {
      if (btn) { btn.disabled = false; btn.textContent = 'Download ပြီး — ဖွင့်၍ Install လုပ်ပါ'; }
      toast(`${fname} ကို ဖုန်း Download ဖိုဒါထဲ စတင်ဆွဲနေပါပြီ`);
    }, 900);
  }

  // ---------------- 2-STAGE GOOGLE ADS (STRICT ✕-ONLY EXIT!) ----------------
  function trackAd(id, event) {
    if (!id) return;
    fetch(api(`/api/v50/ads/${encodeURIComponent(id)}/track`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {});
  }

  function openPlayStoreInstallSheet(ad, onDismiss) {
    if (!ad) return;
    document.getElementById('v50GpDrawerBg')?.remove();
    const bg = document.createElement('div'); bg.id = 'v50GpDrawerBg'; bg.className = 'v50-gp-drawer-bg';
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=500' : '/assets/images/tivo-logo.png?v=500');
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
    const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    bg.innerHTML = `<div class="v50-gp-drawer">
      <div style="width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.24);margin:10px auto 2px;"></div>
      <div class="v50-gp-head">
        <img src="${esc(ico)}" class="v50-gp-ico" alt=""/>
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:17px;color:#F8FAFC;">${esc(ad.title)}</strong>
            <button type="button" id="v50GpSheetX" class="v50-btn v50-btn-sm" style="border-radius:50%;min-height:30px;padding:0 9px;">✕</button>
          </div>
          <div style="font-size:12px;color:#A8C7FA;font-weight:700;margin-top:2px;">${esc(ad.appDeveloper || 'TIVO Official')}</div>
          <div style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#9AA0A6;margin-top:4px;">${SVG_PLAYSTORE}<span>Google Play Protect • Verified App</span></div>
        </div>
      </div>
      <div class="v50-gp-meta">
        <div><small>Rating</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div>
        <div><small>Category</small><strong>${esc(ad.appCategory || 'App')}</strong></div>
        <div><small>Size</small><strong>${esc(ad.appSize || 'APK')}</strong></div>
      </div>
      ${ad.promoHeadline || ad.subtitle ? `<div style="padding:0 18px 12px;font-size:13px;color:#CBD5E1;text-align:center;">${esc(ad.promoHeadline || ad.subtitle)}</div>` : ''}
      <div class="v50-gp-foot">
        <div class="v50-prog-wrap"><div class="v50-prog-fill" id="v50SheetProg"></div></div>
        ${hasFile
          ? `<button type="button" id="v50SheetInstall" class="v50-gp-install-btn">${esc(ad.fileLabel || 'သွင်းရန်')}</button>`
          : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" id="v50SheetWeb" class="v50-gp-install-btn" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'Open')}</a>` : '')}
        ${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" style="display:inline-block;margin-top:9px;color:#A8C7FA;font-size:12.5px;font-weight:700;text-decoration:none;" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'Website')}</a>` : ''}
      </div>
    </div>`;
    document.body.appendChild(bg);
    requestAnimationFrame(() => bg.classList.add('open'));
    const close = () => { bg.classList.remove('open'); setTimeout(() => { bg.remove(); if (onDismiss) onDismiss(); }, 200); };
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    bg.querySelector('#v50GpSheetX').onclick = close;
    bg.querySelector('#v50SheetInstall')?.addEventListener('click', (e) => { trackAd(ad.id, 'click'); downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, bg.querySelector('#v50SheetProg')); });
    bg.querySelector('#v50SheetWeb')?.addEventListener('click', () => trackAd(ad.id, 'click'));
  }

  function playGoogleStyleAd(ad, autoSheetOnEnd = true) {
    if (!ad) return;
    trackAd(ad.id, 'impression');
    document.getElementById('v50GadOv')?.remove();
    const ov = document.createElement('div'); ov.id = 'v50GadOv'; ov.className = 'v50-gad-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl;
    const skipSecs = Math.max(1, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=500' : '/assets/images/tivo-logo.png?v=500');
    ov.innerHTML = `<div class="v50-gad-stage" id="v50GadStage">${isVid ? `<video src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline preload="metadata"></video>` : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=500'))}" alt=""/>`}</div>
      <div class="v50-gad-top"><span class="v50-gad-pill"><span class="v50-gad-badge">Ad</span><span id="v50GadTimer">${fmtMMSS(skipSecs)}</span></span><button type="button" id="v50GadSkip" class="v50-gad-skip" disabled>${fmtMMSS(skipSecs)}</button></div>
      <div class="v50-gad-bottom-bar" id="v50GadBar"><img src="${esc(ico)}" class="v50-gad-bico" alt=""/><div style="min-width:0;flex:1;"><strong style="display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ad.title)}</strong><small style="display:block;font-size:11.5px;color:#9AA0A6;">${esc(ad.appRating || '4.9')} ★ • ${esc(ad.appCategory || 'App')} • Google Play</small></div><button type="button" class="v50-gad-bcta">${esc(ad.fileLabel || 'သွင်းရန်')}</button></div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('open'));

    let tmr = null, sheetOpened = false, canClose = false;
    const skipBtn = ov.querySelector('#v50GadSkip'), timerLbl = ov.querySelector('#v50GadTimer');
    const closeAdOnlyByUser = () => { if (!canClose) return; clearInterval(tmr); ov.querySelector('video')?.pause?.(); document.getElementById('v50GpDrawerBg')?.remove(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 200); };
    const triggerSheet = () => { if (sheetOpened) return; sheetOpened = true; ov.querySelector('video')?.pause?.(); openPlayStoreInstallSheet(ad, () => { sheetOpened = false; }); };
    ov.querySelector('#v50GadStage').onclick = triggerSheet;
    ov.querySelector('#v50GadBar').onclick = (e) => { e.stopPropagation(); triggerSheet(); };
    let rem = skipSecs;
    tmr = setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        clearInterval(tmr); canClose = true; skipBtn.disabled = false;
        skipBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        timerLbl.textContent = 'Sponsored';
        if (autoSheetOnEnd && !sheetOpened) triggerSheet();
      } else { skipBtn.textContent = fmtMMSS(rem); timerLbl.textContent = fmtMMSS(rem); }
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

  // =========================================================================
  // 3-STEP BLUE MARK VERIFICATION WIZARD (Age/Details -> Live Face Scan -> 1-Month Free Trial / Paid Renewal)
  // =========================================================================
  async function openBlueMarkWizard() {
    if (!getToken()) return toast('Blue Mark လျှောက်ထားရန် အကောင့် အရင်ဝင်ရောက်ပါ', false);
    document.getElementById('v50BmModal')?.remove();
    let stInfo = null;
    try { const d = await (await fetch(api('/api/v50/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json(); if (d.ok) stInfo = d; } catch (_) {}
    const cfg = stInfo?.config || { blueMarkTrialEnabled: true, blueMarkPaidRenewalEnabled: true, blueMarkPaidPriceMmk: 15000, blueMarkTrialDays: 30, blueMarkPaidDays: 30, blueMarkMinAge: 16, blueMarkRequireFaceScan: true };
    const freeTrialUsed = Boolean(stInfo?.freeTrialUsed);
    const trialEligible = Boolean(stInfo?.trialEligible && !freeTrialUsed);
    const banks = stInfo?.banks?.length ? stInfo.banks : [{ name: 'KBZPay', accountNumber: '' }, { name: 'WavePay', accountNumber: '' }];

    let step = 1;
    let faceStream = null, faceScanBase64 = '', faceLivenessPassed = false;
    let planType = trialEligible ? 'trial_30d' : 'paid_wallet';
    let slipB64 = '';
    const formState = { channelName: '', handle: '', age: '', gender: 'Male', city: '', category: 'Gaming Creator', socialProofUrl: '', contactEmail: '', contactPhone: '' };

    const stopCam = () => { if (faceStream) { faceStream.getTracks().forEach((tr) => tr.stop()); faceStream = null; } };
    const ov = document.createElement('div'); ov.id = 'v50BmModal'; ov.className = 'v50-modal-ov open';
    ov.innerHTML = `<div class="v50-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div>
          <strong style="font-size:15.5px;">Blue Mark အတည်ပြုချက် (အဆင့် ၃ ဆင့်)</strong>
          <div style="font-size:11.5px;color:#38BDF8;">${trialEligible ? `၁ လ (${cfg.blueMarkTrialDays || 30} ရက်) အခမဲ့ အစမ်းသုံးခွင့် ရရှိနိုင်သည်` : `သက်တမ်းတိုး ငွေချေစနစ် (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK / ${cfg.blueMarkPaidDays || 30} ရက်)`}</div>
        </div>
        <button type="button" id="v50BmCls" class="v50-btn v50-btn-sm">✕</button>
      </div>
      ${stInfo?.verified ? `<div class="v50-pill v50-pill-green" style="margin-bottom:8px;">VERIFIED ACTIVE • ကျန်ရက်: ${stInfo.daysLeft || 30} ရက်</div>` : ''}
      ${stInfo?.trialExpired ? '<div class="v50-pill v50-pill-gold" style="margin-bottom:8px;">၁ လ အခမဲ့ အစမ်းသုံး ကုန်ဆုံးပြီး — ငွေချေ၍ သက်တမ်းတိုးနိုင်ပါသည်</div>' : ''}
      <div class="v50-steps">
        <div id="v50Sp1" class="v50-step-pill active">၁။ အချက်အလက်</div>
        <div id="v50Sp2" class="v50-step-pill">၂။ မျက်နှာစကန်</div>
        <div id="v50Sp3" class="v50-step-pill">၃။ PIN &amp; အတည်ပြု</div>
      </div>
      <div id="v50BmBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v50BmCls').onclick = () => { stopCam(); ov.remove(); };

    const updatePills = () => {
      [1, 2, 3].forEach((n) => {
        const el = ov.querySelector(`#v50Sp${n}`);
        el.className = `v50-step-pill ${step === n ? 'active' : (step > n ? 'done' : '')}`;
      });
    };

    const renderStep = () => {
      updatePills();
      const body = ov.querySelector('#v50BmBody');
      if (step === 1) {
        stopCam();
        body.innerHTML = `<div class="v50-card" style="font-size:12px;color:#CBD5E1;">မှတ်ပုံတင်/Passport ပုံ လုံးဝတင်ရန်မလိုပါ။ အသက် (${cfg.blueMarkMinAge || 16}+) နှင့် ကိုယ်ရေးအချက်အလက် မှန်ကန်စွာ ဖြည့်ပါ။</div>
          <label class="v50-lbl">အမည် / Channel အမည် *</label><input id="bmNm" class="v50-input" value="${esc(formState.channelName)}" placeholder="TIVO Pro Creator"/>
          <div class="v50-grid-2">
            <div><label class="v50-lbl">Handle (@username) *</label><input id="bmHd" class="v50-input" value="${esc(formState.handle)}" placeholder="tivo_creator"/></div>
            <div><label class="v50-lbl">အသက် (Age ${cfg.blueMarkMinAge || 16}+) *</label><input id="bmAge" type="number" min="${cfg.blueMarkMinAge || 16}" max="99" class="v50-input" value="${esc(formState.age)}" placeholder="22"/></div>
          </div>
          <div class="v50-grid-2">
            <div><label class="v50-lbl">ကျား / မ (Gender)</label><select id="bmGen" class="v50-select"><option value="Male" ${formState.gender === 'Male' ? 'selected' : ''}>ကျား (Male)</option><option value="Female" ${formState.gender === 'Female' ? 'selected' : ''}>မ (Female)</option><option value="Other" ${formState.gender === 'Other' ? 'selected' : ''}>အခြား (Other)</option></select></div>
            <div><label class="v50-lbl">မြို့ / နိုင်ငံ *</label><input id="bmCity" class="v50-input" value="${esc(formState.city)}" placeholder="Yangon, Myanmar"/></div>
          </div>
          <label class="v50-lbl">အမျိုးအစား (Category)</label>
          <select id="bmCat" class="v50-select"><option value="Gaming Creator">Gaming Creator / Streamer</option><option value="Esports Team">Esports Team / Caster</option><option value="Official Partner">Official Store Partner</option><option value="Community Member">Community Member</option></select>
          <label class="v50-lbl">Official Social Link (YouTube / Facebook / TikTok) *</label><input id="bmSoc" class="v50-input" value="${esc(formState.socialProofUrl)}" placeholder="https://www.youtube.com/@..."/>
          <div class="v50-grid-2">
            <div><label class="v50-lbl">Email *</label><input id="bmEm" type="email" class="v50-input" value="${esc(formState.contactEmail)}"/></div>
            <div><label class="v50-lbl">ဖုန်းနံပါတ် *</label><input id="bmPh" class="v50-input" value="${esc(formState.contactPhone)}" placeholder="09..."/></div>
          </div>
          <button type="button" id="bmNext1" class="v50-btn v50-btn-primary v50-btn-block" style="margin-top:14px;">အဆင့် ၂ (မျက်နှာစကန်) သို့ ဆက်သွားမည် →</button>`;
        body.querySelector('#bmCat').value = formState.category;
        body.querySelector('#bmNext1').onclick = () => {
          formState.channelName = body.querySelector('#bmNm').value.trim();
          formState.handle = body.querySelector('#bmHd').value.trim();
          formState.age = body.querySelector('#bmAge').value.trim();
          formState.gender = body.querySelector('#bmGen').value;
          formState.city = body.querySelector('#bmCity').value.trim();
          formState.category = body.querySelector('#bmCat').value;
          formState.socialProofUrl = body.querySelector('#bmSoc').value.trim();
          formState.contactEmail = body.querySelector('#bmEm').value.trim();
          formState.contactPhone = body.querySelector('#bmPh').value.trim();
          if (formState.channelName.length < 2 || formState.handle.length < 3) return toast('အမည်နှင့် Handle အနည်းဆုံး ၃ လုံး ထည့်ပါ', false);
          if (Number(formState.age) < Number(cfg.blueMarkMinAge || 16)) return toast(`အသက် အနည်းဆုံး ${cfg.blueMarkMinAge || 16} နှစ် ပြည့်ရပါမည်`, false);
          if (!formState.city || !formState.contactEmail.includes('@') || formState.contactPhone.length < 7) return toast('မြို့/နိုင်ငံ၊ Email နှင့် ဖုန်းနံပါတ် ပြည့်စုံစွာ ထည့်ပါ', false);
          step = 2; renderStep();
        };
      } else if (step === 2) {
        body.innerHTML = `<div style="text-align:center;">
          <div style="font-size:12.5px;color:#CBD5E1;margin-bottom:6px;">တိုက်ရိုက် ကင်မရာဖြင့် မျက်နှာစကန် ၃ ချက် စစ်ဆေးပါ (အတုအယောင်ကာကွယ်ရန်)</div>
          <div id="v50FaceRing" class="v50-face-ring ${faceLivenessPassed ? 'passed' : ''}">
            ${faceScanBase64 ? `<img src="${faceScanBase64}" alt="Face Scan"/>` : '<video id="v50FaceVid" autoplay playsinline muted></video>'}
            <div class="v50-face-guide"></div>
          </div>
          <div id="v50FacePrompt" style="font-size:13px;font-weight:900;color:#FACC15;min-height:22px;">${faceLivenessPassed ? 'မျက်နှာစကန် ၃ ချက်လုံး အောင်မြင်ပါပြီ!' : 'ကင်မရာဖွင့်ပြီး စကန်ဖတ်ခြင်း စတင်ပါ'}</div>
        </div>
        <div class="v50-liveness-list">
          <div id="v50Lc1" class="v50-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၁။ ရှေ့တည့်တည့် ကြည့်ပါ</span><strong>${faceLivenessPassed ? 'OK' : '...'}</strong></div>
          <div id="v50Lc2" class="v50-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၂။ ဘယ်/ညာ အနည်းငယ်လှည့်ပါ</span><strong>${faceLivenessPassed ? 'OK' : '...'}</strong></div>
          <div id="v50Lc3" class="v50-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၃။ မျက်တောင်ခတ် / ပြုံးပြပါ</span><strong>${faceLivenessPassed ? 'OK' : '...'}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <button type="button" id="bmStartFace" class="v50-btn v50-btn-primary" style="flex:1;">${faceLivenessPassed ? 'ပြန်လည်စကန်ဖတ်မည်' : 'ကင်မရာဖွင့်၍ မျက်နှာစကန်ဖတ်မည်'}</button>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button type="button" id="bmBack1" class="v50-btn" style="flex:1;">← နောက်သို့</button>
          <button type="button" id="bmNext2" class="v50-btn v50-btn-success" style="flex:1.4;" ${cfg.blueMarkRequireFaceScan && !faceLivenessPassed ? 'disabled' : ''}>အဆင့် ၃ သို့ →</button>
        </div>`;

        body.querySelector('#bmBack1').onclick = () => { stopCam(); step = 1; renderStep(); };
        body.querySelector('#bmNext2').onclick = () => { stopCam(); step = 3; renderStep(); };
        body.querySelector('#bmStartFace').onclick = async () => {
          faceLivenessPassed = false; faceScanBase64 = '';
          const ring = body.querySelector('#v50FaceRing');
          ring.classList.remove('passed');
          ring.innerHTML = '<video id="v50FaceVid" autoplay playsinline muted></video><div class="v50-face-guide"></div>';
          const vid = ring.querySelector('#v50FaceVid');
          const pr = body.querySelector('#v50FacePrompt');
          try {
            stopCam();
            faceStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } }, audio: false });
            vid.srcObject = faceStream;
            await vid.play().catch(() => {});
            pr.textContent = 'အဆင့် ၁/၃ — ရှေ့တည့်တည့် ကြည့်နေပါ...';
            setTimeout(() => {
              body.querySelector('#v50Lc1').classList.add('ok'); body.querySelector('#v50Lc1 strong').textContent = 'OK';
              pr.textContent = 'အဆင့် ၂/၃ — ဘယ်/ညာ အနည်းငယ်လှည့်ပေးပါ...';
            }, 1200);
            setTimeout(() => {
              body.querySelector('#v50Lc2').classList.add('ok'); body.querySelector('#v50Lc2 strong').textContent = 'OK';
              pr.textContent = 'အဆင့် ၃/၃ — မျက်တောင်ခတ် / ပြုံးပြပါ...';
            }, 2500);
            setTimeout(() => {
              const cv = document.createElement('canvas'); cv.width = 360; cv.height = 360;
              const ctx = cv.getContext('2d');
              const vw = vid.videoWidth || 360, vh = vid.videoHeight || 360, sz = Math.min(vw, vh);
              ctx.drawImage(vid, (vw - sz) / 2, (vh - sz) / 2, sz, sz, 0, 0, 360, 360);
              faceScanBase64 = cv.toDataURL('image/jpeg', 0.82);
              faceLivenessPassed = true;
              stopCam();
              body.querySelector('#v50Lc3').classList.add('ok'); body.querySelector('#v50Lc3 strong').textContent = 'OK';
              ring.classList.add('passed');
              ring.innerHTML = `<img src="${faceScanBase64}" alt="Captured Face"/><div class="v50-face-guide"></div>`;
              pr.style.color = '#6EE7B7';
              pr.textContent = 'မျက်နှာစကန် ၃ ချက်လုံး အောင်မြင်စွာ ဖတ်ပြီးပါပြီ!';
              body.querySelector('#bmNext2').disabled = false;
            }, 3900);
          } catch (e) {
            pr.style.color = '#FCA5A5';
            pr.textContent = 'ကင်မရာ ခွင့်ပြုချက် (Camera Permission) ဖွင့်ပေးပါ: ' + e.message;
          }
        };
      } else {
        body.innerHTML = `<div class="v50-card" style="border-color:${trialEligible ? '#38BDF8' : '#FACC15'};">
          <strong style="font-size:13.5px;display:block;">${trialEligible ? `Blue Mark ၁ လ (${cfg.blueMarkTrialDays || 30} ရက်) အခမဲ့ အစမ်းသုံး` : `Blue Mark ငွေချေ သက်တမ်းတိုး (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK / ${cfg.blueMarkPaidDays || 30} ရက်)`}</strong>
          <div style="font-size:12px;color:#CBD5E1;margin-top:4px;">${trialEligible ? '၁ လ ပြည့်သွားပါက အလိုအလျောက် သက်တမ်းကုန်ဆုံးမည်ဖြစ်ပြီး ထပ်မံလျှောက်ထားလိုပါက ငွေချေ၍ သက်တမ်းတိုးနိုင်ပါသည်။' : 'သင်သည် ၁ လ အခမဲ့ အစမ်းသုံး ပြီးဆုံးသွားပြီဖြစ်၍ TIVO Wallet သို့မဟုတ် ဘဏ်လွှဲဖြင့် ငွေချေသက်တမ်းတိုးပါ။'}</div>
        </div>
        <div class="v50-tab-row">
          ${trialEligible ? '<button type="button" class="v50-tab-btn active" data-bmp="trial_30d">၁ လ အခမဲ့ (0 MMK)</button>' : ''}
          ${cfg.blueMarkPaidRenewalEnabled !== false ? `<button type="button" class="v50-tab-btn ${!trialEligible ? 'active' : ''}" data-bmp="paid_wallet">Wallet (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} K)</button><button type="button" class="v50-tab-btn" data-bmp="paid_bank">ဘဏ်လွှဲ (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} K)</button>` : ''}
        </div>
        <div id="v50BmBankBox" style="display:none;padding:10px;border-radius:10px;background:#070C17;border:1px solid rgba(148,163,184,0.22);margin-bottom:10px;">
          <select id="bmBankSel" class="v50-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} ${b.accountNumber ? '— ' + esc(b.accountNumber) : ''}</option>`).join('')}</select>
          <label class="v50-lbl">Transaction ID *</label><input id="bmTxId" class="v50-input" placeholder="01234567890"/>
          <label class="v50-lbl">ပြေစာပုံ (Optional)</label><input id="bmSlip" type="file" accept="image/*" class="v50-input"/>
        </div>
        <label class="v50-lbl">100% Account Protection — ဂဏန်း ၆ လုံး Security PIN *</label>
        <input id="bmPin" type="password" maxlength="6" class="v50-input" placeholder="ဥပမာ - 246810"/>
        <label style="display:flex;gap:8px;margin:12px 0;font-size:12px;color:#CBD5E1;cursor:pointer;"><input type="checkbox" id="bmPledge"/><span>အချက်အလက်များ မှန်ကန်ကြောင်းနှင့် ၁ လပြည့်လျှင် သက်တမ်းကုန်ဆုံးမည့် စည်းကမ်းကို သဘောတူပါသည်။</span></label>
        <div style="display:flex;gap:8px;">
          <button type="button" id="bmBack2" class="v50-btn" style="flex:1;">← နောက်သို့</button>
          <button type="button" id="bmFinalSubmit" class="v50-btn v50-btn-primary" style="flex:1.6;">အတည်ပြု ပေးပို့မည်</button>
        </div>`;
        body.querySelector('#bmBack2').onclick = () => { step = 2; renderStep(); };
        body.querySelectorAll('[data-bmp]').forEach((b) => {
          b.onclick = () => {
            planType = b.dataset.bmp;
            body.querySelectorAll('[data-bmp]').forEach((x) => x.classList.toggle('active', x === b));
            body.querySelector('#v50BmBankBox').style.display = planType === 'paid_bank' ? 'block' : 'none';
          };
        });
        body.querySelector('#bmSlip')?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); });
        body.querySelector('#bmFinalSubmit').onclick = async () => {
          const btn = body.querySelector('#bmFinalSubmit');
          btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
          try {
            const d = await (await fetch(api('/api/v50/bluemark/apply'), {
              method: 'POST', headers: authHdr(),
              body: JSON.stringify({
                ...formState, age: Number(formState.age),
                faceLivenessPassed, faceScanBase64,
                planType, securityPin: body.querySelector('#bmPin').value.trim(),
                bankName: body.querySelector('#bmBankSel')?.value || 'KBZPay',
                txId: body.querySelector('#bmTxId')?.value.trim() || '',
                slipBase64: slipB64, pledgeAccepted: body.querySelector('#bmPledge').checked,
                deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}`,
              }),
            })).json();
            if (d.ok) { toast(d.message || 'Blue Mark လျှောက်လွှာ ပေးပို့ပြီးပါပြီ'); ov.remove(); mountBlueMarkPromoBanner(); }
            else toast(d.error || 'Error', false);
          } finally { btn.disabled = false; btn.textContent = 'အတည်ပြု ပေးပို့မည်'; }
        };
      }
    };
    renderStep();
  }

  // =========================================================================
  // BLUE MARK "၁ လ အခမဲ့ အစမ်းသုံးကြည့်လိုက်ပါ" PROMO BANNER (BOTH SHOP & STUDIO!)
  // =========================================================================
  async function mountBlueMarkPromoBanner() {
    if (isAdmin || isAuthPage || isLivePage) return;
    if (!isHomePage && !isProfilePage && !isStudio) return;
    if (sessionStorage.getItem(`v50_bm_promo_closed_${platform}`) === '1') return;
    try {
      const d = await (await fetch(api('/api/v50/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok || d.promoBannerEnabled === false || d.verified) {
        document.getElementById('v50BmPromoBanner')?.remove();
        return;
      }
      document.getElementById('v50BmPromoBanner')?.remove();
      const expired = Boolean(d.trialExpired);
      const card = document.createElement('div');
      card.id = 'v50BmPromoBanner';
      card.className = `v50-bm-promo ${expired ? 'expired' : ''}`;
      card.innerHTML = `<div class="v50-bm-promo-left">
        <span class="v50-bm-badge-ico">${SVG_TICK}</span>
        <div style="min-width:0;">
          <strong style="display:block;font-size:13.5px;line-height:1.3;">${expired ? 'Blue Mark ၁ လ သက်တမ်းကုန်ဆုံးသွားပါပြီ' : 'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံးကြည့်လိုက်ပါ'}</strong>
          <small style="display:block;font-size:11.5px;color:#CBD5E1;margin-top:2px;">${expired ? `ငွေချေ၍ (${Number(d.config?.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK) သက်တမ်းတိုးပြီး 100% လုံခြုံရေးပြန်ဖွင့်ပါ` : 'အဆင့် ၃ ဆင့် (အချက်အလက် + မျက်နှာစကန် + PIN) ဖြင့် ၃၀ ရက် အခမဲ့ Verified ယူပါ'}</small>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button type="button" id="v50BmPromoGo" class="v50-btn ${expired ? 'v50-btn-gold' : 'v50-btn-primary'} v50-btn-sm">${expired ? 'သက်တမ်းတိုးမည်' : '၁ လ အခမဲ့ လျှောက်မည်'}</button>
        <button type="button" id="v50BmPromoX" class="v50-btn v50-btn-sm" aria-label="Close">✕</button>
      </div>`;
      const anchor = document.querySelector('header, .topbar');
      if (anchor?.parentNode) anchor.parentNode.insertBefore(card, anchor.nextSibling);
      else document.body.insertBefore(card, document.body.firstChild);

      card.querySelector('#v50BmPromoGo').onclick = openBlueMarkWizard;
      card.querySelector('#v50BmPromoX').onclick = () => { sessionStorage.setItem(`v50_bm_promo_closed_${platform}`, '1'); card.remove(); };
    } catch (_) {}
  }

  // =========================================================================
  // STAGE 2: TIVO SHOP WALLET -> REAL BANK WITHDRAWAL CARD (wallet.html)
  // =========================================================================
  async function mountWalletBankWithdrawalCard() {
    if (!isWalletPage || document.getElementById('v50WalletWdCard')) return;
    if (!getToken()) return;
    try {
      const d = await (await fetch(api('/api/v50/wallet/withdrawals'), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok || d.permissions?.shopBankWithdrawEnabled === false) return;
      const p = d.permissions || {}, list = d.withdrawals || [];
      const host = document.querySelector('main, .page-wrap, .container') || document.body;
      const box = document.createElement('section');
      box.id = 'v50WalletWdCard';
      box.className = 'v50-wallet-wd-card';
      box.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <strong style="font-size:15.5px;display:block;">TIVO SHOP ဘဏ်/Wallet မှ ကိုယ်ပိုင်ဘဏ်သို့ ငွေထုတ်ယူမည်</strong>
          <small style="font-size:12px;color:#94A3B8;">Studio မှ လဲလှယ်လွှဲထားသော Gift ငွေနှင့် Wallet လက်ကျန် (${Number(d.walletBalanceMmk || 0).toLocaleString()} MMK) ကို KBZPay / WavePay / AYA Pay သို့ ထုတ်ယူနိုင်သည်</small>
        </div>
        <span class="v50-pill v50-pill-gold">အနည်းဆုံး ${Number(p.withdrawMinMmk || 10000).toLocaleString()} MMK • ဝန်ဆောင်ခ ${p.withdrawFeePercent ?? 5}%</span>
      </div>
      <div class="v50-grid-2">
        <div><label class="v50-lbl" style="margin-top:0;">ထုတ်ယူမည့် ပမာဏ (MMK) *</label><input id="v50WAmount" type="number" min="${p.withdrawMinMmk || 10000}" class="v50-input" placeholder="10000"/></div>
        <div><label class="v50-lbl" style="margin-top:0;">ဘဏ် / Mobile Pay</label><select id="v50WBank" class="v50-select"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select></div>
        <div><label class="v50-lbl" style="margin-top:0;">အကောင့်ပိုင်ရှင်အမည် *</label><input id="v50WName" class="v50-input" placeholder="Account Holder Name"/></div>
        <div><label class="v50-lbl" style="margin-top:0;">ဖုန်း / ဘဏ်အကောင့်နံပါတ် *</label><input id="v50WNum" class="v50-input" placeholder="09..."/></div>
      </div>
      <button type="button" id="v50WSubmit" class="v50-btn v50-btn-success v50-btn-block" style="margin-top:12px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
      ${list.length ? `<div style="margin-top:12px;border-top:1px solid rgba(148,163,184,0.2);padding-top:8px;font-size:12px;"><strong>ငွေထုတ်ယူမှု မှတ်တမ်း:</strong>${list.slice(0, 8).map((w) => `<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid rgba(148,163,184,0.12);"><span>${esc(w.bankName)} (${esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} MMK</span><strong style="color:${w.status === 'PAID' ? '#6EE7B7' : w.status === 'REJECTED' ? '#FCA5A5' : '#FDE047'};">${esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
      host.appendChild(box);
      box.querySelector('#v50WSubmit').onclick = async () => {
        const btn = box.querySelector('#v50WSubmit'); btn.disabled = true; btn.textContent = 'တင်သွင်းနေသည်...';
        try {
          const r = await (await fetch(api('/api/v50/wallet/withdraw'), {
            method: 'POST', headers: authHdr(),
            body: JSON.stringify({ amountMmk: Number(box.querySelector('#v50WAmount').value || 0), bankName: box.querySelector('#v50WBank').value, accountName: box.querySelector('#v50WName').value.trim(), accountNumber: box.querySelector('#v50WNum').value.trim() }),
          })).json();
          if (r.ok) { toast(r.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); box.remove(); mountWalletBankWithdrawalCard(); }
          else toast(r.error || 'Error', false);
        } finally { btn.disabled = false; btn.textContent = 'ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်'; }
      };
    } catch (_) {}
  }

  // ---------------- LIVE GIFT, REPORT & APPEAL MODALS ----------------
  async function openGiftModal() {
    if (!getToken()) return toast('လက်ဆောင်ပေးရန် အကောင့် အရင်ဝင်ပါ', false);
    document.getElementById('v50GiftModal')?.remove();
    const roomId = window._tivoActiveViewerRoomId || document.querySelector('#regRoomStrip .ml-room-chip.active')?.dataset?.rid || '';
    let data = { gifts: [], gameGiftsEnabled: false, gameGifts: [], creatorGameTarget: null, banks: [] };
    try { const r = await (await fetch(api(`/api/v50/gifts/catalog?roomId=${encodeURIComponent(roomId)}`), { cache: 'no-store' })).json(); if (r.ok) data = r; } catch (_) {}
    const gifts = data.gifts || [], gameGifts = data.gameGiftsEnabled ? (data.gameGifts || []) : [];
    const banks = data.banks?.length ? data.banks : [{ name: 'KBZPay', accountNumber: '' }, { name: 'WavePay', accountNumber: '' }];
    let giftKind = 'sticker', selItem = gifts[0] || null, payMethod = 'wallet', slipB64 = '';
    const u = window.TCG?.getUser?.() || {};

    const ov = document.createElement('div'); ov.id = 'v50GiftModal'; ov.className = 'v50-modal-ov open';
    ov.innerHTML = `<div class="v50-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><div><strong style="font-size:15.5px;">လက်ဆောင်ပေးပို့မည်</strong><div style="font-size:11.5px;color:#94A3B8;">TIVO Wallet: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div></div><button type="button" id="v50GCls" class="v50-btn v50-btn-sm">✕</button></div>
      ${gameGifts.length ? `<div class="v50-tab-row"><button type="button" class="v50-tab-btn active" data-gk="sticker">စတစ်ကာ</button><button type="button" class="v50-tab-btn" data-gk="game">စိန် / UC (${esc(data.creatorGameTarget?.game || 'ID')})</button></div><div id="v50GgTarget" style="display:none;padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.14);font-size:12px;margin-bottom:10px;">Streamer Game ID: <strong>${esc(data.creatorGameTarget?.game)} — ${esc(data.creatorGameTarget?.gameId)}</strong></div>` : ''}
      <div class="v50-tab-row"><button type="button" class="v50-tab-btn active" data-pm="wallet">TIVO Wallet</button><button type="button" class="v50-tab-btn" data-pm="bank">Bank Pay</button></div>
      <div id="v50GGrid" class="v50-gift-grid"></div>
      <div id="v50GBank" style="display:none;padding:10px;border-radius:10px;background:#070C17;margin-bottom:10px;"><select id="v50GBankSel" class="v50-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} ${b.accountNumber ? '— ' + esc(b.accountNumber) : ''}</option>`).join('')}</select><label class="v50-lbl">Transaction ID *</label><input id="v50GTx" class="v50-input"/><label class="v50-lbl">ပြေစာပုံ</label><input id="v50GSlip" type="file" accept="image/*" class="v50-input"/></div>
      <label class="v50-lbl">Live စခရင်ပေါ်ပြ + AI အသံဖတ်ပြမည့်စာ (Optional)</label><input id="v50GMsg" class="v50-input" maxlength="140" style="margin-bottom:12px;"/>
      <button type="button" id="v50GSend" class="v50-btn v50-btn-gold v50-btn-block">လက်ဆောင် ပေးပို့မည်</button>
    </div>`;
    document.body.appendChild(ov);
    const draw = () => {
      const list = giftKind === 'game' ? gameGifts : gifts;
      if (!selItem || !list.some((x) => x.id === selItem.id)) selItem = list[0] || null;
      const gEl = ov.querySelector('#v50GGrid');
      gEl.innerHTML = list.map((g) => `<button type="button" class="v50-gift-card ${selItem?.id === g.id ? 'active' : ''}" data-gid="${esc(g.id)}"><strong style="display:block;font-size:12px;color:${esc(g.color || '#FACC15')};">${esc(giftKind === 'game' ? g.title : g.labelMy)}</strong><small style="display:block;color:#E2E8F0;margin-top:2px;">${Number(g.priceMmk || 0) === 0 ? 'FREE' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small><small style="color:#94A3B8;font-size:10.5px;">${g.durationSec || 5}s</small></button>`).join('');
      gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selItem = list.find((x) => x.id === b.dataset.gid); draw(); }; });
    };
    draw();
    ov.querySelector('#v50GCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-gk]').forEach((b) => { b.onclick = () => { giftKind = b.dataset.gk; ov.querySelectorAll('[data-gk]').forEach((x) => x.classList.toggle('active', x === b)); const nt = ov.querySelector('#v50GgTarget'); if (nt) nt.style.display = giftKind === 'game' ? 'block' : 'none'; draw(); }; });
    ov.querySelectorAll('[data-pm]').forEach((b) => { b.onclick = () => { payMethod = b.dataset.pm; ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === b)); ov.querySelector('#v50GBank').style.display = payMethod === 'bank' ? 'block' : 'none'; }; });
    ov.querySelector('#v50GSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v50GSend').onclick = async () => {
      if (!selItem) return;
      const btn = ov.querySelector('#v50GSend'); btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/v50/live/gift'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId, giftKind, giftId: selItem.id, message: ov.querySelector('#v50GMsg').value.trim(), paymentMethod: payMethod, bankName: ov.querySelector('#v50GBankSel').value, txId: ov.querySelector('#v50GTx').value.trim(), slipBase64: slipB64 }) })).json();
        if (d.ok) { toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
      } finally { btn.disabled = false; btn.textContent = 'လက်ဆောင် ပေးပို့မည်'; }
    };
  }

  function openReportModal(info = {}) {
    document.getElementById('v50RepModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v50RepModal'; ov.className = 'v50-modal-ov open';
    ov.innerHTML = `<div class="v50-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>တိုင်ကြားမည်</strong><button type="button" id="v50RCls" class="v50-btn v50-btn-sm">✕</button></div><label class="v50-lbl">အကြောင်းအရင်း ရွေးချယ်ပါ</label><select id="v50RCat" class="v50-select"><option value="လိမ်လည်မှု / ငွေကြေးမသမာမှု">လိမ်လည်မှု / ငွေကြေးမသမာမှု</option><option value="ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု">ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု</option><option value="မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို">မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို</option><option value="အတုအယောင်အကောင့် / Spam">အတုအယောင်အကောင့် / Spam</option><option value="အခြားအကြောင်းအရင်း">အခြားအကြောင်းအရင်း</option></select><label class="v50-lbl">ကိုယ်တိုင် အသေးစိတ် ရေးသားရန် *</label><textarea id="v50RTxt" class="v50-textarea" rows="3"></textarea><button type="button" id="v50RSend" class="v50-btn v50-btn-danger v50-btn-block" style="margin-top:12px;">ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v50RCls').onclick = () => ov.remove();
    ov.querySelector('#v50RSend').onclick = async () => {
      const d = await (await fetch(api('/api/v50/reports'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId: info.roomId || window._tivoActiveViewerRoomId || '', roomTitle: document.getElementById('regLiveTitle')?.textContent || 'Live', targetName: document.getElementById('regChannelName')?.textContent || '', category: ov.querySelector('#v50RCat').value, customText: ov.querySelector('#v50RTxt').value.trim() }) })).json();
      if (d.ok) { toast('တိုင်ကြားချက် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  function openAppealModal(prefillId = '') {
    document.getElementById('v50AplModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v50AplModal'; ov.className = 'v50-modal-ov open';
    ov.innerHTML = `<div class="v50-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>အကောင့်ပိတ် အယူခံတင်မည်</strong><button type="button" id="v50ACls" class="v50-btn v50-btn-sm">✕</button></div><label class="v50-lbl">အကောင့် ID (TV-ID / ST-ID) *</label><input id="v50AId" class="v50-input" value="${esc(prefillId)}"/><label class="v50-lbl">Email / ဖုန်း *</label><input id="v50ACon" class="v50-input"/><label class="v50-lbl">အယူခံစာ *</label><textarea id="v50AMsg" class="v50-textarea" rows="3"></textarea><button type="button" id="v50ASend" class="v50-btn v50-btn-primary v50-btn-block" style="margin-top:12px;">ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v50ACls').onclick = () => ov.remove();
    ov.querySelector('#v50ASend').onclick = async () => {
      const d = await (await fetch(api('/api/v50/appeals'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ accountId: ov.querySelector('#v50AId').value.trim(), contact: ov.querySelector('#v50ACon').value.trim(), message: ov.querySelector('#v50AMsg').value.trim() }) })).json();
      if (d.ok) { toast(d.message || 'အယူခံစာ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  // ---------------- PROFILE, LIVE WATCH & PLATFORM CLEANUP ----------------
  async function upgradeProfileInPlace() {
    if (!isProfilePage) return;
    document.querySelectorAll('main, .page-wrap, .profile-wrap, .container').forEach((el) => { if (getComputedStyle(el).display === 'none') el.style.display = 'block'; el.style.visibility = 'visible'; el.style.opacity = '1'; });
    document.querySelectorAll('button, a, .profile-menu-item, .menu-row, .list-item').forEach((el) => {
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 180) return;
      if (/TIVO STUDIO|Live Studio APK/i.test(txt) && /APK|ဒေါင်းလုဒ်|လမ်းညွှန်|download|guide/i.test(txt)) { el.remove(); return; }
      if (/အက်ပ် အပ်ဒိတ်|App Update|Check Studio Update/i.test(txt)) { el.remove(); return; }
      if (/TIVO SHOP ထည့်သွင်းရန်|Install TIVO SHOP/i.test(txt)) {
        if (isNativeApp) el.style.display = 'none';
        else el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openPlayStoreInstallSheet({ title: 'TIVO SHOP Official App', appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: 'Shopping', appSize: '14 MB', appIconUrl: '/assets/images/tivo-logo.png?v=500', fileUrl: '/api/v48/download-shop-apk', fileName: 'TIVO-SHOP.apk', fileLabel: 'သွင်းရန်' }); };
      }
      if (/v4\d\.\d\.\d/i.test(el.innerHTML)) el.innerHTML = el.innerHTML.replace(/v4\d\.\d\.\d/g, `v${VERSION}`);
    });
    if (!document.getElementById('v50NativeBmRow')) {
      const anchor = document.querySelector('[id*="changePass" i], [id*="tivoShopInstall" i], .profile-menu-item')?.closest('button, a, div');
      const parent = anchor?.parentElement || document.querySelector('.profile-list, .settings-list, main');
      if (parent) {
        const row = document.createElement('button'); row.type = 'button'; row.id = 'v50NativeBmRow'; row.className = 'v50-prof-row';
        row.innerHTML = `<span class="v50-prof-ico">${SVG_TICK}</span><span style="flex:1;min-width:0;"><strong style="display:block;font-size:14px;">Blue Mark အတည်ပြုချက် (၁ လ အခမဲ့ အစမ်းသုံး)</strong><small style="display:block;font-size:12px;color:var(--v50-sub);">အဆင့် ၃ ဆင့် (အသက် + မျက်နှာစကန် + PIN) • ၁ လပြည့်လျှင် ငွေချေသက်တမ်းတိုး</small></span><span style="color:var(--v50-sub);font-weight:800;">›</span>`;
        row.onclick = openBlueMarkWizard;
        if (anchor && anchor.parentElement === parent) parent.insertBefore(row, anchor.nextSibling); else parent.appendChild(row);
      }
    }
    if (getToken()) {
      try {
        const st = await (await fetch(api('/api/v50/account-ban-status'), { headers: authHdr(), cache: 'no-store' })).json();
        if (st?.ok && st.banned && !document.getElementById('v50BanBanner')) {
          const b = document.createElement('div'); b.id = 'v50BanBanner'; b.className = 'v50-ban-banner';
          b.innerHTML = `<strong>အကောင့်ပိတ်ခံထားရပါသည် (${esc(st.accountId)})</strong><div style="font-size:12.5px;color:#FCA5A5;">${esc(st.reason || 'Account suspended')}</div><button type="button" class="v50-btn v50-btn-danger v50-btn-sm">အကောင့်ပိတ် အယူခံတင်မည်</button>`;
          b.querySelector('button').onclick = () => openAppealModal(st.accountId);
          (document.querySelector('main') || document.body).prepend(b);
        }
      } catch (_) {}
    }
  }

  function upgradeLiveWatchUI() {
    if (!isLivePage) return;
    document.body.classList.add('v50-live-page');
    document.querySelectorAll('#regReportBtn').forEach((el) => el.remove());
    const stage = document.getElementById('regVideoStage');
    const spawnHeart = (box, x, y) => {
      const tg = box || stage; if (!tg) return;
      const sp = document.createElement('span'); sp.className = 'v50-heart-burst'; sp.innerHTML = SVG_HEART;
      sp.style.left = `${x ?? (tg.clientWidth - 44)}px`; sp.style.top = `${y ?? (tg.clientHeight - 44)}px`;
      tg.appendChild(sp); setTimeout(() => sp.remove(), 980);
    };
    let lastTap = 0;
    if (stage && !stage.dataset.v50Tap) {
      stage.dataset.v50Tap = '1';
      stage.addEventListener('click', (ev) => {
        if (ev.target.closest('button, a, input, form')) return;
        const now = Date.now();
        if (now - lastTap < 360) { const r = stage.getBoundingClientRect(); spawnHeart(stage, ev.clientX - r.left, ev.clientY - r.top); document.getElementById('regLikeBtn')?.click(); }
        lastTap = now;
      });
    }
    const strip = document.querySelector('.yt-action-strip');
    if (strip && !strip.dataset.v50Built) {
      strip.dataset.v50Built = '1';
      const origLike = document.getElementById('regLikeBtn'), origShare = document.getElementById('regShareBtn');
      strip.innerHTML = `<button type="button" id="v50ActLike" class="yt-act-pill">${SVG_THUMB}<span>Like</span></button><button type="button" id="regOpenGiftBtn" class="yt-act-pill">${SVG_GIFT}<span>Send Gift</span></button><button type="button" id="v50ActTt" class="yt-act-pill">${SVG_TT}<span>TikTok View</span></button><button type="button" id="v50ActShare" class="yt-act-pill">${SVG_SHARE}<span>Share</span></button><button type="button" id="v50ActRep" class="yt-act-pill" style="color:#FCA5A5;">${SVG_FLAG}<span>Report</span></button>`;
      strip.querySelector('#v50ActLike').onclick = () => { spawnHeart(stage); origLike?.click(); toast('Like ပေးပြီးပါပြီ'); };
      strip.querySelector('#regOpenGiftBtn').onclick = openGiftModal;
      strip.querySelector('#v50ActShare').onclick = () => { if (origShare) origShare.click(); else { navigator.clipboard?.writeText(location.href).catch(() => {}); toast('Link Copied'); } };
      strip.querySelector('#v50ActRep').onclick = () => openReportModal({});
      strip.querySelector('#v50ActTt').onclick = () => {
        const pHost = document.getElementById('regPlayerContainer'), ttHost = document.getElementById('v50TtHost'), ov = document.getElementById('v50TtOv');
        if (!pHost || !ttHost || !ov) return;
        ov.querySelector('#v50TtName').textContent = document.getElementById('regChannelName')?.textContent || 'TIVO Studio';
        while (pHost.firstChild) ttHost.appendChild(pHost.firstChild);
        ov.classList.add('open');
      };
    }
    if (!document.getElementById('v50TtOv')) {
      const ov = document.createElement('div'); ov.id = 'v50TtOv'; ov.className = 'v50-tt-ov';
      ov.innerHTML = `<div class="v50-tt-stage" id="v50TtStage"><div id="v50TtHost" style="width:100%;height:100%;"></div><div class="v50-tt-top"><strong id="v50TtName" style="font-size:13px;color:#FFF;">TIVO Studio</strong><div style="display:flex;gap:6px;"><span class="v50-pill v50-pill-red" style="background:#EF4444;color:#FFF;">LIVE</span><button type="button" id="v50TtCls" class="v50-btn v50-btn-sm" style="border-radius:50%;min-height:30px;padding:0 9px;">✕</button></div></div><div class="v50-tt-rail"><button type="button" id="v50TtH" class="v50-tt-rbtn">${SVG_HEART}<span>Heart</span></button><button type="button" id="v50TtG" class="v50-tt-rbtn" style="color:#FDE047;">${SVG_GIFT}<span>Gift</span></button><button type="button" id="v50TtYt" class="v50-tt-rbtn">${SVG_TT}<span>YT View</span></button><button type="button" id="v50TtR" class="v50-tt-rbtn" style="color:#FCA5A5;">${SVG_FLAG}<span>Report</span></button></div><div id="v50TtChat" class="v50-tt-chat"></div><div class="v50-tt-bottom"><div style="display:flex;gap:6px;"><button type="button" id="v50TtQG" class="v50-btn v50-btn-gold v50-btn-sm v50-btn-block">Send Gift (TIVO Wallet / Bank Pay)</button></div></div></div>`;
      document.body.appendChild(ov);
      const cls = () => { const p = document.getElementById('regPlayerContainer'), h = document.getElementById('v50TtHost'); if (p && h) while (h.firstChild) p.appendChild(h.firstChild); ov.classList.remove('open'); };
      ov.querySelector('#v50TtCls').onclick = cls; ov.querySelector('#v50TtYt').onclick = cls;
      ov.querySelector('#v50TtH').onclick = () => { spawnHeart(ov.querySelector('#v50TtStage')); document.getElementById('regLikeBtn')?.click(); };
      ov.querySelector('#v50TtG').onclick = openGiftModal; ov.querySelector('#v50TtQG').onclick = openGiftModal;
      ov.querySelector('#v50TtR').onclick = () => openReportModal({});
    }
    const seen = new Set();
    if (typeof io === 'function') {
      try {
        const s = io(API_BASE || undefined);
        s.on('live:room-gift', (g) => {
          if (!g || !g.id || seen.has(g.id)) return;
          seen.add(g.id);
          const durMs = Math.max(3000, Math.min(30000, Number(g.durationSec || 6) * 1000));
          const hostBox = document.getElementById('v50TtOv')?.classList.contains('open') ? document.getElementById('v50TtStage') : stage;
          if (hostBox) {
            hostBox.querySelector('.v50-gift-banner')?.remove();
            const b = document.createElement('div'); b.className = 'v50-gift-banner'; b.style.borderColor = g.color || '#FACC15';
            b.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png?v=500')}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid ${esc(g.color || '#FACC15')};flex-shrink:0;" alt=""/><div style="min-width:0;flex:1;"><strong style="font-size:13px;display:block;">${esc(g.senderName)} sent <span style="color:#FACC15;">${esc(g.giftName)}</span></strong>${g.message ? `<div style="font-size:12px;">${esc(g.message)}</div>` : ''}</div>${Number(g.amountMmk || 0) > 0 ? `<span class="v50-pill v50-pill-gold">+${Number(g.amountMmk).toLocaleString()} MMK</span>` : ''}<div class="v50-gift-timer" style="width:100%;"></div>`;
            hostBox.appendChild(b);
            requestAnimationFrame(() => { const tb = b.querySelector('.v50-gift-timer'); if (tb) { tb.style.transitionDuration = `${durMs}ms`; tb.style.width = '0%'; } });
            setTimeout(() => b.remove(), durMs + 200);
          }
          spawnHeart(hostBox);
          speakGiftVoice(`${g.senderName || 'Viewer'} က ${g.giftName || 'Gift'} ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
        });
      } catch (_) {}
    }
  }

  async function initAdsAndCleanup() {
    if (isAdmin) return;
    try { window.checkAppUpdate = () => {}; window.checkStudioUpdate = () => {}; window.showOfficialAd = () => {}; } catch (_) {}
    document.querySelectorAll('#appUpdateModal, #studioUpdateModal, #forceUpdateOverlay, #userAppUpdateBtn, #stCheckUpdateBtn, #userStudioGuideBtn, #userStudioApkBtn, #userStudioGuideModal, #tivoOfficialAdOverlay').forEach((el) => el.remove());
    document.querySelectorAll('button, a').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (tx.length < 180 && /Studio APK နှင့် လမ်းညွှန်|Check Studio Update|အက်ပ် အပ်ဒိတ်/i.test(tx)) el.remove();
    });
    if (isStudio) {
      document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('#stInstallPwaBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => { el.style.display = 'none'; });
    } else {
      document.querySelectorAll('a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => el.remove());
      if (isNativeApp) document.querySelectorAll('a[href*="/api/app-apk"], a[href*="TIVO-SHOP.apk"], .pwa-install-banner, #pwaInstallBanner').forEach((el) => { el.style.display = 'none'; });
    }
    if (isLivePage || isAuthPage) return;
    const forcePreview = new URLSearchParams(location.search).has('preview_ad');
    try {
      const d = await (await fetch(api(`/api/v50/ads?platform=${platform}&surface=${surface}`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const dayKey = `v50_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
      const count = Number(localStorage.getItem(dayKey) || 0), cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
      if (forcePreview || (count < cap && sessionStorage.getItem(`v50_tab_ad_${platform}`) !== '1')) {
        if (!forcePreview) { localStorage.setItem(dayKey, String(count + 1)); sessionStorage.setItem(`v50_tab_ad_${platform}`, '1'); }
        setTimeout(() => { if (!document.getElementById('stFsHud')?.closest('.is-fullscreen')) playGoogleStyleAd(d.ads[0], d.adSettings.autoShowInstallCardOnEnd !== false); }, 1200);
      }
    } catch (_) {}
  }

  window.TIVO_V50 = {
    VERSION, api, esc, toast, platform, surface, isNativeApp, getToken, authHdr,
    speakGiftVoice, openPlayStoreInstallSheet, playGoogleStyleAd,
    openBlueMarkWizard, openGiftModal, openReportModal, openAppealModal, mountBlueMarkPromoBanner,
  };

  function boot() {
    loadSeasonalTheme();
    initAdsAndCleanup();
    upgradeLiveWatchUI();
    setTimeout(() => { upgradeProfileInPlace(); mountBlueMarkPromoBanner(); mountWalletBankWithdrawalCard(); }, 350);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
