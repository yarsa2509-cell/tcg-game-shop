(function () {
  'use strict';

  const VERSION = '46.0.0';
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const pathLow = location.pathname.toLowerCase();
  const isStudio = pathLow.includes('studio');
  const isAdmin = pathLow.includes('admin');
  const isLivePage = pathLow.includes('live.html') || pathLow === '/live';
  const platform = isStudio ? 'studio' : 'shop';
  const isNativeApp = Boolean(
    isStudio
      ? (window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent))
      : (window.TivoAndroid || /TIVOApp\//i.test(navigator.userAgent))
  );
  const surface = isNativeApp ? 'app' : 'web';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtMMSS = (sec) => { const s = Math.max(0, Math.floor(Number(sec || 0))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  const getToken = () => localStorage.getItem('tivo_token') || '';
  const setToken = (t) => { if (t) localStorage.setItem('tivo_token', t); else localStorage.removeItem('tivo_token'); };
  const getStudioToken = () => localStorage.getItem('tivo_studio_token') || '';
  const setStudioToken = (t) => { if (t) localStorage.setItem('tivo_studio_token', t); else localStorage.removeItem('tivo_studio_token'); };
  const getUser = () => { try { return JSON.parse(localStorage.getItem('tivo_user') || 'null'); } catch (_) { return null; } };
  const setUser = (u) => { if (u) localStorage.setItem('tivo_user', JSON.stringify(u)); else localStorage.removeItem('tivo_user'); };

  const authHeaders = (useStudio = false) => {
    const t = useStudio ? getStudioToken() : getToken();
    const h = { 'Content-Type': 'application/json', 'x-client-version': VERSION };
    if (t) h.Authorization = `Bearer ${t}`;
    return h;
  };

  function toast(msg, ok = true) {
    document.querySelector('.toast')?.remove();
    const d = document.createElement('div');
    d.className = 'toast';
    d.style.borderColor = ok ? '#10B981' : '#F43F5E';
    d.textContent = String(msg || '');
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3400);
  }

  function applyTheme(t) {
    const mode = t === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', mode);
    localStorage.setItem('tivo_theme', mode);
  }
  applyTheme(localStorage.getItem('tivo_theme') || 'dark');

  if ('serviceWorker' in navigator && !isAdmin) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  function downloadFileWithProgress(url, fileName, btn, barEl) {
    if (!url) return;
    const wrap = barEl ? barEl.parentElement : null;
    if (wrap) wrap.style.display = 'block';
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
        const bUrl = URL.createObjectURL(xhr.response);
        const a = document.createElement('a');
        a.href = bUrl;
        a.download = fileName || (isStudio ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk');
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(bUrl), 8000);
        if (btn) { btn.disabled = false; btn.textContent = 'Download ထဲ သိမ်းပြီး — ဖွင့်၍ Install လုပ်ပါ'; }
        toast('APK ဖိုင်ကို ဖုန်း Download ဖိုဒါထဲ ဒေါင်းလုဒ်ပြီးပါပြီ');
      } else {
        if (btn) { btn.disabled = false; btn.textContent = 'သွင်းရန်'; }
        window.location.href = api(url);
      }
    };
    xhr.onerror = () => { if (btn) { btn.disabled = false; btn.textContent = 'သွင်းရန်'; } window.location.href = api(url); };
    xhr.send();
  }

  function trackAd(id, event) {
    if (!id) return;
    fetch(api(`/api/ads/${encodeURIComponent(id)}/track`), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }),
    }).catch(() => {});
  }

  // Google Play Full-Screen Interstitial Ad / App Installer Sheet
  function openPlayStoreModal(ad, isManual = false) {
    if (!ad) return;
    trackAd(ad.id, 'impression');
    document.getElementById('tivoGpOverlay')?.remove();
    const ov = document.createElement('div');
    ov.id = 'tivoGpOverlay';
    ov.className = 'gp-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl;
    const skipSecs = isManual ? 0 : Math.max(0, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim());
    const hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=460' : '/assets/images/tivo-logo.png?v=460');

    ov.innerHTML = `<div class="gp-sheet">
      <div class="gp-top">
        <span class="pill pill-blue">${isManual ? 'OFFICIAL APP' : 'SPONSORED'}</span>
        <button type="button" id="gpSkipBtn" class="gp-skip" ${skipSecs > 0 ? 'disabled' : ''}>${skipSecs > 0 ? fmtMMSS(skipSecs) : 'ပိတ်မည်'}</button>
      </div>
      <div class="gp-body">
        <div class="gp-head">
          <img src="${esc(ico)}" class="gp-ico" alt="" />
          <div style="min-width:0;flex:1;">
            <h2 style="font-size:18px;font-weight:900;color:#F8FAFC;line-height:1.25;">${esc(ad.title)}</h2>
            ${ad.subtitle ? `<div style="font-size:12.5px;color:#BDC1C6;margin-top:3px;">${esc(ad.subtitle)}</div>` : ''}
            <div style="display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-size:11.5px;color:#9AA0A6;font-weight:700;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z" fill="#34A853"/><path d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="#FBBC04"/><path d="M16.1 15.5L12.9 12.3 3.6 21.6c.4.4 1 .4 1.7 0l10.8-6.1z" fill="#EA4335"/><path d="M16.1 9.3L5.3 3.2C4.6 2.8 4 2.8 3.6 3.2l9.3 9.3 3.2-3.2z" fill="#4285F4"/></svg>
              <span>Google Play Style • Official Verified</span>
            </div>
          </div>
        </div>
        <div class="gp-meta">
          <div><small>အဆင့်သတ်မှတ်ချက်</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div>
          <div><small>အမျိုးအစား</small><strong>${esc(ad.appCategory || 'App')}</strong></div>
          <div><small>ထုတ်လုပ်သူ</small><strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px;">${esc(ad.appDeveloper || 'TIVO Official')}</strong></div>
        </div>
        <div class="gp-media">
          ${isVid
            ? `<video src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline controls preload="metadata"></video>`
            : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=460'))}" alt="" />`}
        </div>
        ${ad.promoHeadline ? `<div class="gp-headline">${esc(ad.promoHeadline)}</div>` : ''}
      </div>
      <div class="gp-foot">
        <div class="prog-bar"><div class="prog-fill" id="gpProgFill"></div></div>
        ${hasFile
          ? `<button type="button" id="gpInstallBtn" class="gp-install">${esc(ad.fileLabel || 'သွင်းရန်')}</button>`
          : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" id="gpCtaBtn" class="gp-install" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'ဖွင့်ကြည့်ရန်')}</a>` : '')}
        ${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" id="gpSecLink" style="display:inline-block;margin-top:8px;color:#A8C7FA;font-size:12.5px;font-weight:700;" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''}>${esc(ad.ctaLabel || 'ဝဘ်ဆိုက် ဖွင့်ကြည့်ရန်')}</a>` : ''}
      </div>
    </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('open'));

    let tmr = null;
    const skipBtn = ov.querySelector('#gpSkipBtn');
    const close = () => { clearInterval(tmr); ov.querySelector('video')?.pause?.(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 180); };
    if (skipSecs > 0) {
      let rem = skipSecs;
      tmr = setInterval(() => {
        rem -= 1;
        if (rem <= 0) { clearInterval(tmr); skipBtn.disabled = false; skipBtn.textContent = 'ပိတ်မည်'; }
        else skipBtn.textContent = fmtMMSS(rem);
      }, 1000);
    }
    skipBtn.onclick = () => { if (!skipBtn.disabled) close(); };
    ov.querySelector('#gpInstallBtn')?.addEventListener('click', (e) => {
      trackAd(ad.id, 'click');
      downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, ov.querySelector('#gpProgFill'));
    });
    ov.querySelector('#gpCtaBtn')?.addEventListener('click', () => trackAd(ad.id, 'click'));
    ov.querySelector('#gpSecLink')?.addEventListener('click', () => trackAd(ad.id, 'click'));
  }

  // Strict Web-Only Platform-Matched App Download Strip (Shop Web -> Shop APK ONLY; Studio Web -> Studio APK ONLY; Hidden in Native App!)
  function mountPlatformInstallStrip() {
    if (isAdmin || isNativeApp || isLivePage || pathLow.includes('auth.html')) return;
    if (sessionStorage.getItem(`tivo_dismiss_strip_${platform}`) === '1') return;
    if (document.getElementById('tivoInstallStrip')) return;

    const cfg = isStudio ? {
      title: 'TIVO STUDIO Official App',
      sub: 'Google Play ပုံစံ တိုက်ရိုက်သွင်းရန် • TIVO-STUDIO.apk',
      ico: '/assets/images/studio-logo.png?v=460',
      media: '/assets/images/studio-og.png?v=460',
      cat: 'Video Tools',
      dev: 'TIVO STUDIO Official',
      fileUrl: '/api/studio-apk',
      fileName: 'TIVO-STUDIO.apk',
      fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
    } : {
      title: 'TIVO SHOP Official App',
      sub: 'Google Play ပုံစံ တိုက်ရိုက်သွင်းရန် • TIVO-SHOP.apk',
      ico: '/assets/images/tivo-logo.png?v=460',
      media: '/assets/images/og-banner.png?v=460',
      cat: 'Shopping',
      dev: 'TIVO Official',
      fileUrl: '/api/app-apk',
      fileName: 'TIVO-SHOP.apk',
      fileLabel: 'သွင်းရန် (TIVO SHOP APK)',
    };

    const strip = document.createElement('div');
    strip.id = 'tivoInstallStrip';
    strip.className = 'install-strip';
    strip.innerHTML = `<div class="install-strip-meta">
      <img src="${cfg.ico}" class="install-strip-ico" alt="" />
      <div class="install-strip-txt"><strong>${cfg.title}</strong><small>${cfg.sub}</small></div>
    </div>
    <div style="display:flex;gap:6px;flex-shrink:0;">
      <button type="button" id="tivoStripDlBtn" class="btn btn-primary btn-sm">သွင်းရန်</button>
      <button type="button" id="tivoStripXBtn" class="btn btn-sm" aria-label="Close">✕</button>
    </div>`;
    const top = document.querySelector('.topbar');
    if (top && top.parentNode) top.parentNode.insertBefore(strip, top.nextSibling);
    else document.body.insertBefore(strip, document.body.firstChild);

    strip.querySelector('#tivoStripXBtn').onclick = () => { sessionStorage.setItem(`tivo_dismiss_strip_${platform}`, '1'); strip.remove(); };
    strip.querySelector('#tivoStripDlBtn').onclick = () => {
      openPlayStoreModal({
        title: cfg.title, subtitle: cfg.sub,
        promoHeadline: `သွင်းရန် နှိပ်လိုက်သည်နှင့် ${cfg.fileName} ကို ဖုန်း Download ဖိုဒါထဲ တိုက်ရိုက်သွင်းပေးပါမည်`,
        appIconUrl: cfg.ico, mediaType: 'image', mediaUrl: cfg.media,
        appRating: '4.9', appCategory: cfg.cat, appDeveloper: cfg.dev,
        fileUrl: cfg.fileUrl, fileName: cfg.fileName, fileLabel: cfg.fileLabel, skipSeconds: 0,
      }, true);
    };
  }

  // Platform-Isolated Daily-Capped Google Ads Engine
  async function mountDailyAds() {
    if (isAdmin || isLivePage || pathLow.includes('auth.html')) return;
    const forcePreview = new URLSearchParams(location.search).has('preview_ad');
    try {
      const d = await (await fetch(api(`/api/ads?platform=${platform}&surface=${surface}&placement=all`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const fsAds = d.ads.filter((a) => a.placement === 'interstitial' || a.placement === 'all');
      if (!fsAds.length) return;
      const dayKey = `tivo_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
      const count = Number(localStorage.getItem(dayKey) || 0);
      const cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
      const shownInTab = sessionStorage.getItem(`tivo_ad_tab_${platform}`) === '1';
      if (forcePreview || (count < cap && !shownInTab)) {
        if (!forcePreview) {
          localStorage.setItem(dayKey, String(count + 1));
          sessionStorage.setItem(`tivo_ad_tab_${platform}`, '1');
        }
        setTimeout(() => openPlayStoreModal(fsAds[0], false), 1000);
      }
    } catch (_) {}
  }

  // Zero-ID High-Security Blue Mark Application Modal (NO NRC/ID Upload!)
  async function openBlueMarkModal(useStudio = false) {
    const tok = useStudio ? getStudioToken() : getToken();
    if (!tok) return toast('Blue Mark လျှောက်ရန် အကောင့် အရင်ဝင်ပါ', false);
    document.getElementById('tivoBmModal')?.remove();
    let stInfo = null;
    try { const d = await (await fetch(api('/api/bluemark/status'), { headers: authHeaders(useStudio), cache: 'no-store' })).json(); if (d.ok) stInfo = d; } catch (_) {}

    const ov = document.createElement('div');
    ov.id = 'tivoBmModal';
    ov.className = 'modal-ov open';
    const apps = stInfo?.applications || [];
    ov.innerHTML = `<div class="modal-box">
      <div class="card-head">
        <div>
          <strong style="font-size:15.5px;">Blue Mark အတည်ပြုချက် (မှတ်ပုံတင် မလိုပါ)</strong>
          <div style="font-size:11.5px;color:var(--cyan);margin-top:2px;">Zero-ID High-Security Verification • Admin စိစစ်မှု</div>
        </div>
        <button type="button" id="bmCloseBtn" class="btn btn-sm">✕</button>
      </div>
      ${stInfo?.verified ? '<div class="pill pill-green" style="margin-bottom:10px;">Verified Account (အတည်ပြုပြီး)</div>' : ''}
      <div style="font-size:12px;color:var(--sub);padding:10px;border-radius:10px;background:var(--card);border:1px solid var(--border);margin-bottom:10px;">
        မှတ်ပုံတင်၊ Passport သို့မဟုတ် အထောက်အထားပုံ တင်ရန် လုံးဝမလိုအပ်ပါ။ လုံခြုံရေးအတွက် Handle တစ်မူထူးခြားမှု၊ Official Social Link၊ Email/Phone နှင့် Device Risk Score တို့ကို Server မှ အဆင့်မြင့်စစ်ဆေးပါမည်။
      </div>
      <label class="lbl">အမည် / Channel အမည် *</label>
      <input id="bmName" class="input" placeholder="TIVO Pro Creator" />
      <label class="lbl">Handle (@username - အင်္ဂလိပ်စာ) *</label>
      <input id="bmHandle" class="input" placeholder="tivo_creator" />
      <label class="lbl">တရားဝင် Social Link (YouTube / Facebook / TikTok) *</label>
      <input id="bmSocial" class="input" placeholder="https://www.youtube.com/@..." />
      <div class="grid-2">
        <div><label class="lbl">Email *</label><input id="bmEmail" class="input" type="email" /></div>
        <div><label class="lbl">Phone *</label><input id="bmPhone" class="input" placeholder="09..." /></div>
      </div>
      <label class="lbl">မှတ်ချက် (Optional)</label>
      <textarea id="bmNote" class="textarea" rows="2"></textarea>
      <label style="display:flex;align-items:flex-start;gap:8px;margin:12px 0;font-size:12px;color:var(--sub);cursor:pointer;">
        <input type="checkbox" id="bmPledge" style="margin-top:3px;" />
        <span>အချက်အလက်များ မှန်ကန်ပြီး လိမ်လည်မှု/အတုအယောင်ပြုလုပ်ပါက အကောင့်ပိတ်ခံရမည်ကို သဘောတူပါသည်။</span>
      </label>
      <button type="button" id="bmSubmitBtn" class="btn btn-primary btn-block">လျှောက်လွှာ ပေးပို့မည်</button>
      ${apps.length ? `<div style="margin-top:12px;border-top:1px solid var(--border);padding-top:10px;font-size:12px;"><strong>မှတ်တမ်း:</strong>${apps.map((a) => `<div style="padding:5px 0;border-bottom:1px solid var(--border);">@${esc(a.handle)} • <strong>${esc(a.status)}</strong> • Risk: ${esc(a.riskLevel)} (${a.riskScore})</div>`).join('')}</div>` : ''}
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#bmCloseBtn').onclick = () => ov.remove();
    ov.querySelector('#bmSubmitBtn').onclick = async () => {
      const btn = ov.querySelector('#bmSubmitBtn');
      btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/bluemark/apply'), {
          method: 'POST', headers: authHeaders(useStudio),
          body: JSON.stringify({
            channelName: ov.querySelector('#bmName').value.trim(),
            handle: ov.querySelector('#bmHandle').value.trim(),
            socialProofUrl: ov.querySelector('#bmSocial').value.trim(),
            contactEmail: ov.querySelector('#bmEmail').value.trim(),
            contactPhone: ov.querySelector('#bmPhone').value.trim(),
            note: ov.querySelector('#bmNote').value.trim(),
            pledgeAccepted: ov.querySelector('#bmPledge').checked,
            deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}`,
          }),
        })).json();
        if (d.ok) { toast('Blue Mark လျှောက်လွှာကို Admin ထံ ပေးပို့ပြီးပါပြီ'); ov.remove(); }
        else toast(d.error || 'Error', false);
      } catch (_) { toast('ကွန်ရက် အခက်အခဲရှိပါသည်', false); }
      finally { btn.disabled = false; btn.textContent = 'လျှောက်လွှာ ပေးပို့မည်'; }
    };
  }

  async function hydrateHeaderUser() {
    const uChip = document.getElementById('headerUserChip');
    if (!uChip) return;
    if (!getToken()) { uChip.href = '/auth.html'; uChip.innerHTML = '<span>အကောင့်ဝင်မည်</span>'; return; }
    try {
      const d = await (await fetch(api('/api/auth/me'), { headers: authHeaders(), cache: 'no-store' })).json();
      if (d.ok && d.user) {
        setUser(d.user);
        uChip.href = '/profile.html';
        uChip.innerHTML = `<img src="${esc(d.user.avatar || '/assets/images/tivo-logo.png?v=460')}" alt="" /><span>${esc(d.user.name)}</span>`;
      } else {
        setToken(''); setUser(null);
      }
    } catch (_) {}
  }

  window.TIVO = {
    VERSION, api, esc, fmtMMSS, toast, platform, surface, isNativeApp,
    getToken, setToken, getStudioToken, setStudioToken, getUser, setUser, authHeaders,
    applyTheme, downloadFileWithProgress, openPlayStoreModal, openBlueMarkModal, hydrateHeaderUser,
  };

  function init() {
    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    });
    hydrateHeaderUser();
    mountPlatformInstallStrip();
    mountDailyAds();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
