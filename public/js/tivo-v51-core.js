(function () {
  'use strict';

  const VERSION = '51.0.0';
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
  const isNativeApp = Boolean(isStudio ? (window.TivoStudioAndroid || /TIVOStudioApp\//i.test(navigator.userAgent)) : (window.TivoAndroid || /TIVOApp\//i.test(navigator.userAgent)));
  const surface = isNativeApp ? 'app' : 'web';

  // ---------------- GLOBAL 8-LANGUAGE ENGINE (MY / EN / TH / ZH / ID / VI / JA / KO) ----------------
  const LANG_LIST = [
    { code: 'my', label: 'မြန်မာ (Myanmar)' },
    { code: 'en', label: 'English (Global)' },
    { code: 'th', label: 'ภาษาไทย (Thai)' },
    { code: 'zh', label: '中文 (Chinese)' },
    { code: 'id', label: 'Bahasa Indonesia' },
    { code: 'vi', label: 'Tiếng Việt (Vietnamese)' },
    { code: 'ja', label: '日本語 (Japanese)' },
    { code: 'ko', label: '한국어 (Korean)' },
  ];
  const NAV_DICT = {
    my: { store: 'စတိုး', wallet: 'ငွေဖြည့်', live: 'တိုက်ရိုက်', arena: 'ပြိုင်ပွဲ', profile: 'ပရိုဖိုင်', theme: 'အလင်း / အမှောင်', lang: 'ဘာသာစကား', notif: 'အသိပေးချက်နှင့် ဘာသာစကား', pass: 'စကားဝှက်ပြောင်းရန်', about: 'အက်ပ်အကြောင်း', logout: 'ထွက်မည်', support: 'အကူအညီ' },
    en: { store: 'Store', wallet: 'Wallet', live: 'Live', arena: 'Arena', profile: 'Profile', theme: 'Light / Dark Mode', lang: 'Language', notif: 'Notifications & Language', pass: 'Change Password', about: 'About App', logout: 'Sign Out', support: 'Support' },
    th: { store: 'ร้านค้า', wallet: 'เติมเงิน', live: 'ถ่ายทอดสด', arena: 'อารีน่า', profile: 'โปรไฟล์', theme: 'โหมดหน้าจอ สว่าง / มืด', lang: 'ภาษา (Language)', notif: 'การแจ้งเตือนและภาษา', pass: 'เปลี่ยนรหัสผ่าน', about: 'เกี่ยวกับแอป', logout: 'ออกจากระบบ', support: 'ติดต่อฝ่ายบริการ' },
    zh: { store: '商店', wallet: '充值', live: '直播', arena: '赛事', profile: '我的', theme: '浅色 / 深色模式', lang: '语言设置', notif: '通知与语言', pass: '修改密码', about: '关于应用', logout: '退出登录', support: '联系客服' },
    id: { store: 'Toko', wallet: 'Dompet', live: 'Live', arena: 'Arena', profile: 'Profil', theme: 'Mode Terang / Gelap', lang: 'Bahasa', notif: 'Notifikasi & Bahasa', pass: 'Ubah Kata Sandi', about: 'Tentang Aplikasi', logout: 'Keluar', support: 'Bantuan' },
    vi: { store: 'Cửa hàng', wallet: 'Ví tiền', live: 'Trực tiếp', arena: 'Giải đấu', profile: 'Hồ sơ', theme: 'Chế độ Sáng / Tối', lang: 'Ngôn ngữ', notif: 'Thông báo & Ngôn ngữ', pass: 'Đổi mật khẩu', about: 'Về ứng dụng', logout: 'Đăng xuất', support: 'Hỗ trợ' },
    ja: { store: 'ストア', wallet: 'チャージ', live: 'ライブ', arena: '大会', profile: 'プロフィール', theme: 'ライト / ダーク', lang: '言語設定', notif: '通知と言語', pass: 'パスワード変更', about: 'アプリ情報', logout: 'ログアウト', support: 'サポート' },
    ko: { store: '스토어', wallet: '충전', live: '라이브', arena: '대회', profile: '프로필', theme: '라이트 / 다크', lang: '언어 설정', notif: '알림 및 언어', pass: '비밀번호 변경', about: '앱 정보', logout: '로그아웃', support: '고객센터' },
  };
  const getLang = () => {
    const l = localStorage.getItem('tivo_lang') || localStorage.getItem('tcg_lang') || 'my';
    return NAV_DICT[l] ? l : 'my';
  };
  const getLangLabel = (code) => (LANG_LIST.find((x) => x.code === code) || LANG_LIST[0]).label;

  function applyGlobalLanguage(langCode) {
    const code = NAV_DICT[langCode] ? langCode : 'my';
    localStorage.setItem('tivo_lang', code);
    localStorage.setItem('tcg_lang', code);
    localStorage.setItem('studio_lang', code);
    document.documentElement.lang = code;
    if (typeof window.setLang === 'function') { try { window.setLang(code); } catch (_) {} }
    const d = NAV_DICT[code];

    // Translate bottom nav & desktop nav cleanly by href (NEVER breaks listeners!)
    document.querySelectorAll('nav a, .bottom-nav a, .bnav-item, .nav-link').forEach((a) => {
      const h = (a.getAttribute('href') || '').toLowerCase();
      const span = a.querySelector('span:last-of-type') || a;
      if (span.children.length > 0 && span !== a) return;
      const setLbl = (txt) => {
        if (span !== a) span.textContent = txt;
        else { for (const n of a.childNodes) { if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = txt; break; } } }
      };
      if (h === '/' || h.endsWith('index.html')) setLbl(d.store);
      else if (h.includes('wallet')) setLbl(d.wallet);
      else if (h.includes('live')) setLbl(d.live);
      else if (h.includes('arena') || h.includes('tournament')) setLbl(d.arena);
      else if (h.includes('profile')) setLbl(d.profile);
    });

    // Update Language row subtitle cleanly (both Shop Profile & Studio Profile!)
    document.querySelectorAll('button, a, .profile-menu-item, .menu-row, .st-menu-item, .list-item').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (!tx || tx.length > 160) return;
      if (/Language|ဘာသာစကား|ภาษา|Bahasa Indonesia/i.test(tx) && !/Push|Notification|အသိပေး/i.test(tx)) {
        const sub = el.querySelector('small, .menu-sub, .item-sub, p, span:last-child');
        if (sub && sub !== el && sub.children.length === 0) sub.textContent = getLangLabel(code);
      }
      // Also normalize mixed Thai/Myanmar headings cleanly via text-node updates (ZERO innerHTML overwrite!)
      const titleEl = el.querySelector('strong, .menu-title, .item-title, h4, h3, .title');
      if (titleEl && titleEl.children.length === 0) {
        const tt = titleEl.textContent.trim();
        if (/โหมดหน้าจอ|Light.*Dark|အလင်း.*အမှောင်/i.test(tt)) titleEl.textContent = d.theme;
        else if (/การแจ้งเตือนและภาษา|Notification.*Language/i.test(tt)) titleEl.textContent = d.notif;
        else if (/เปลี่ยนรหัสผ่าน|Change.*Password/i.test(tt)) titleEl.textContent = d.pass;
        else if (/เกี่ยวกับแอป|About App/i.test(tt)) titleEl.textContent = d.about;
      }
    });
  }

  function openLanguagePickerModal() {
    document.getElementById('v51LangModal')?.remove();
    const cur = getLang();
    const ov = document.createElement('div'); ov.id = 'v51LangModal'; ov.className = 'v51-modal-ov open';
    ov.innerHTML = `<div class="v51-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">ဘာသာစကား ရွေးချယ်ပါ (Global Languages)</strong>
        <button type="button" id="v51LgCls" class="v51-btn v51-btn-sm">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;">
        ${LANG_LIST.map((l) => `<button type="button" class="v51-btn ${l.code === cur ? 'v51-btn-primary' : ''}" data-lg="${l.code}" style="justify-content:flex-start;">${l.label}</button>`).join('')}
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v51LgCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-lg]').forEach((b) => {
      b.onclick = () => {
        applyGlobalLanguage(b.dataset.lg);
        toast(`Language: ${getLangLabel(b.dataset.lg)}`);
        ov.remove();
      };
    });
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtMMSS = (sec) => { const s = Math.max(0, Math.floor(Number(sec || 0))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const getToken = () => isStudio ? (localStorage.getItem('tivo_studio_token') || '') : ((window.TCG?.getToken?.()) || localStorage.getItem('tivo_token') || localStorage.getItem('tcg_token') || '');
  const authHdr = () => { const tk = getToken(); return tk ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` } : { 'Content-Type': 'application/json' }; };

  const SVG_HEART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  const SVG_BLUE_TICK = '<span class="v51-blue-tick" title="Official Verified"><svg width="16" height="16" viewBox="0 0 24 24" fill="#38BDF8"><path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.7-1.1 3.2 1.1 3.2-3 1.7-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.7 1.1-3.2-1.1-3.2 3-1.7.9-3.3 3.4.5L12 2zm-1.2 13.4l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z"/></svg></span>';
  const SVG_THUMB = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>';
  const SVG_GIFT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/></svg>';
  const SVG_TT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
  const SVG_SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  const SVG_FLAG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
  const SVG_PLAYSTORE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z" fill="#34A853"/><path d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="#FBBC04"/><path d="M16.1 15.5L12.9 12.3 3.6 21.6c.4.4 1 .4 1.7 0l10.8-6.1z" fill="#EA4335"/><path d="M16.1 9.3L5.3 3.2C4.6 2.8 4 2.8 3.6 3.2l9.3 9.3 3.2-3.2z" fill="#4285F4"/></svg>';

  // Borderless sleek toast (zero heavy border frame!)
  function toast(msg, ok = true) {
    document.querySelector('.v51-toast')?.remove();
    const d = document.createElement('div');
    d.className = `v51-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="v51-toast-dot"></span><span>${esc(msg)}</span>`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3400);
  }

  // ---------------- THEME ----------------
  function applySeasonalTheme(th, enableBtn = true) {
    if (!th) return;
    const r = document.documentElement.style;
    r.setProperty('--v51-accent', th.accent || '#38BDF8');
    r.setProperty('--v51-accent2', th.accent2 || '#2563EB');
    r.setProperty('--v51-glow', th.glow || 'rgba(56,189,248,0.34)');
    document.body.classList.toggle('v51-seasonal-on', Boolean(enableBtn));
    document.querySelectorAll('.season-badge, .xmas-badge').forEach((el) => { if (th.badge) el.textContent = th.badge; });
  }
  async function loadSeasonalTheme() {
    try { const d = await (await fetch(api('/api/v51/theme'), { cache: 'no-store' })).json(); if (d?.ok && d.activeTheme) applySeasonalTheme(d.activeTheme, d.themeConfig?.enableSeasonalButtons !== false); } catch (_) {}
  }

  // ---------------- RELIABLE APK DOWNLOAD ----------------
  function downloadFileWithProgress(url, fileName, btn, barEl) {
    if (!url) return;
    let targetUrl = String(url);
    if (targetUrl.includes('/api/studio-apk')) targetUrl = '/api/v48/download-studio-apk';
    else if (targetUrl.includes('/api/app-apk')) targetUrl = '/api/v48/download-shop-apk';
    const fullUrl = api(targetUrl), fname = fileName || (targetUrl.includes('studio') ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk');
    if (barEl?.parentElement) barEl.parentElement.style.display = 'block';
    if (barEl) barEl.style.width = '35%';
    if (btn) { btn.disabled = true; btn.textContent = 'ဒေါင်းလုဒ်ဆွဲနေသည်...'; }
    const a = document.createElement('a'); a.href = fullUrl; a.setAttribute('download', fname); a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { if (barEl) barEl.style.width = '100%'; }, 450);
    setTimeout(() => { if (btn) { btn.disabled = false; btn.textContent = 'Download ပြီး — Install လုပ်ပါ'; } toast(`${fname} ကို Download ထဲ စတင်ဆွဲနေပါပြီ`); }, 900);
  }

  // ---------------- MONOTONIC 2-STAGE GOOGLE ADS (NO JUMPING SECONDS + STRICT ✕ EXIT!) ----------------
  function trackAd(id, event) { if (id) fetch(api(`/api/v51/ads/${encodeURIComponent(id)}/track`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {}); }

  function openPlayStoreInstallSheet(ad, onDismiss) {
    if (!ad) return;
    document.getElementById('v51GpDrawerBg')?.remove();
    const bg = document.createElement('div'); bg.id = 'v51GpDrawerBg'; bg.className = 'v51-gp-drawer-bg';
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=510' : '/assets/images/tivo-logo.png?v=510');
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim()), hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    bg.innerHTML = `<div class="v51-gp-drawer"><div style="width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.24);margin:10px auto 2px;"></div><div class="v51-gp-head"><img src="${esc(ico)}" class="v51-gp-ico" alt=""/><div style="min-width:0;flex:1;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><strong style="font-size:17px;color:#F8FAFC;">${esc(ad.title)}</strong><button type="button" id="v51GpSheetX" class="v51-btn v51-btn-sm" style="border-radius:50%;min-height:30px;padding:0 9px;">✕</button></div><div style="font-size:12px;color:#A8C7FA;font-weight:700;margin-top:2px;">${esc(ad.appDeveloper || 'TIVO Official')}</div><div style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#9AA0A6;margin-top:4px;">${SVG_PLAYSTORE}<span>Google Play Protect • Verified App</span></div></div></div><div class="v51-gp-meta"><div><small>Rating</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div><div><small>Category</small><strong>${esc(ad.appCategory || 'App')}</strong></div><div><small>Size</small><strong>${esc(ad.appSize || 'APK')}</strong></div></div><div class="v51-gp-foot"><div class="v51-prog-wrap"><div class="v51-prog-fill" id="v51SheetProg"></div></div>${hasFile ? `<button type="button" id="v51SheetInstall" class="v51-gp-install-btn">${esc(ad.fileLabel || 'သွင်းရန်')}</button>` : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" class="v51-gp-install-btn">${esc(ad.ctaLabel || 'Open')}</a>` : '')}${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" style="display:inline-block;margin-top:9px;color:#A8C7FA;font-size:12.5px;font-weight:700;text-decoration:none;">${esc(ad.ctaLabel || 'Website')}</a>` : ''}</div></div>`;
    document.body.appendChild(bg); requestAnimationFrame(() => bg.classList.add('open'));
    const close = () => { bg.classList.remove('open'); setTimeout(() => { bg.remove(); if (onDismiss) onDismiss(); }, 200); };
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    bg.querySelector('#v51GpSheetX').onclick = close;
    bg.querySelector('#v51SheetInstall')?.addEventListener('click', (e) => { trackAd(ad.id, 'click'); downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, bg.querySelector('#v51SheetProg')); });
  }

  function playGoogleStyleAd(ad, autoSheetOnEnd = true) {
    if (!ad) return;
    if (window._v51AdTimer) { clearInterval(window._v51AdTimer); window._v51AdTimer = null; }
    trackAd(ad.id, 'impression');
    document.getElementById('v51GadOv')?.remove();
    const ov = document.createElement('div'); ov.id = 'v51GadOv'; ov.className = 'v51-gad-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl;
    const skipSecs = Math.max(1, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=510' : '/assets/images/tivo-logo.png?v=510');
    ov.innerHTML = `<div class="v51-gad-stage" id="v51GadStage">${isVid ? `<video src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline preload="metadata"></video>` : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=510'))}" alt=""/>`}</div>
      <div class="v51-gad-top"><span class="v51-gad-pill"><span class="v51-gad-badge">Ad</span><span id="v51GadTimer">${fmtMMSS(skipSecs)}</span></span><button type="button" id="v51GadSkip" class="v51-gad-skip" disabled>${fmtMMSS(skipSecs)}</button></div>
      <div class="v51-gad-bottom-bar" id="v51GadBar"><img src="${esc(ico)}" class="v51-gad-bico" alt=""/><div style="min-width:0;flex:1;"><strong style="display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ad.title)}</strong><small style="display:block;font-size:11.5px;color:#9AA0A6;">${esc(ad.appRating || '4.9')} ★ • ${esc(ad.appCategory || 'App')} • Google Play</small></div><button type="button" class="v51-gad-bcta">${esc(ad.fileLabel || 'သွင်းရန်')}</button></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));

    let sheetOpened = false, canClose = false;
    const endAt = Date.now() + skipSecs * 1000;
    let lastDisplayed = skipSecs;
    const skipBtn = ov.querySelector('#v51GadSkip'), timerLbl = ov.querySelector('#v51GadTimer');
    const closeAdOnlyByUser = () => { if (!canClose) return; clearInterval(window._v51AdTimer); window._v51AdTimer = null; ov.querySelector('video')?.pause?.(); document.getElementById('v51GpDrawerBg')?.remove(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 200); };
    const triggerSheet = () => { if (sheetOpened) return; sheetOpened = true; ov.querySelector('video')?.pause?.(); openPlayStoreInstallSheet(ad, () => { sheetOpened = false; }); };
    ov.querySelector('#v51GadStage').onclick = triggerSheet;
    ov.querySelector('#v51GadBar').onclick = (e) => { e.stopPropagation(); triggerSheet(); };

    // Monotonic clock check every 200ms -> ZERO skipped/jumping seconds!
    window._v51AdTimer = setInterval(() => {
      const rem = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (rem !== lastDisplayed) {
        lastDisplayed = rem;
        if (rem <= 0) {
          clearInterval(window._v51AdTimer); window._v51AdTimer = null;
          canClose = true; skipBtn.disabled = false;
          skipBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
          timerLbl.textContent = 'Sponsored';
          if (autoSheetOnEnd && !sheetOpened) triggerSheet();
        } else {
          skipBtn.textContent = fmtMMSS(rem);
          timerLbl.textContent = fmtMMSS(rem);
        }
      }
    }, 200);
    skipBtn.onclick = (e) => { e.stopPropagation(); closeAdOnlyByUser(); };
  }

  // ---------------- QUEUED AI VOICE TTS ----------------
  const ttsQueue = []; let ttsBusy = false;
  function speakGiftVoice(text, cfg = {}) {
    if (!text || cfg.enabled === false || !('speechSynthesis' in window)) return;
    ttsQueue.push({ text: String(text), cfg });
    const pump = () => {
      if (ttsBusy || !ttsQueue.length) return;
      ttsBusy = true; const item = ttsQueue.shift();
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
  // REAL 3-STEP BLUE MARK WIZARD
  //   Step 1: Account Name Match Check + Age + Personal Details (ZERO YouTube Links!)
  //   Step 2: REAL Pixel Motion Face Liveness Scanner (NO fake timer!)
  //   Step 3: 1st-time = ONLY "၁ လ အခမဲ့ အစမ်းသုံးပါ (0 MMK)" | Renewal = Wallet OR Direct Bank!
  // =========================================================================
  async function openBlueMarkWizard() {
    if (!getToken()) return toast('Blue Mark လျှောက်ထားရန် အကောင့် အရင်ဝင်ရောက်ပါ', false);
    document.getElementById('v51BmModal')?.remove();
    let stInfo = null;
    try { const d = await (await fetch(api('/api/v51/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json(); if (d.ok) stInfo = d; } catch (_) {}
    const cfg = stInfo?.config || { blueMarkTrialEnabled: true, blueMarkPaidRenewalEnabled: true, blueMarkPaidPriceMmk: 15000, blueMarkTrialDays: 30, blueMarkPaidDays: 30, blueMarkMinAge: 16, blueMarkRequireFaceScan: true, blueMarkRequireNameMatch: true };
    const freeTrialUsed = Boolean(stInfo?.freeTrialUsed);
    const trialEligible = Boolean(stInfo?.trialEligible && !freeTrialUsed);
    const regName = stInfo?.accountName || '';
    const banks = stInfo?.banks?.length ? stInfo.banks : [{ name: 'KBZPay', accountName: 'TIVO Official', accountNumber: 'Admin ထံ စစ်ဆေးပါ' }, { name: 'WavePay', accountName: 'TIVO Official', accountNumber: 'Admin ထံ စစ်ဆေးပါ' }];

    let step = 1, faceStream = null, faceRaf = null, faceScanBase64 = '', faceLivenessPassed = false, livenessMotionScore = 0;
    let planType = trialEligible ? 'trial_30d' : 'paid_wallet', slipB64 = '';
    const form = { fullName: regName, handle: '', age: '', gender: 'Male', city: '', bio: '', contactEmail: stInfo?.accountEmail || '', contactPhone: stInfo?.accountPhone || '' };

    const stopCam = () => {
      if (faceRaf) { cancelAnimationFrame(faceRaf); faceRaf = null; }
      if (faceStream) { faceStream.getTracks().forEach((tr) => tr.stop()); faceStream = null; }
    };
    const ov = document.createElement('div'); ov.id = 'v51BmModal'; ov.className = 'v51-modal-ov open';
    ov.innerHTML = `<div class="v51-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div><strong style="font-size:15.5px;">Blue Mark အတည်ပြုချက် (အဆင့် ၃ ဆင့်)</strong><div style="font-size:11.5px;color:#38BDF8;">${trialEligible ? `ပထမဆုံးအကြိမ် — ၁ လ (${cfg.blueMarkTrialDays || 30} ရက်) အခမဲ့ အစမ်းသုံးပါ` : `ငွေချေ သက်တမ်းတိုး (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK)`}</div></div>
        <button type="button" id="v51BmCls" class="v51-btn v51-btn-sm">✕</button>
      </div>
      ${stInfo?.verified ? `<div class="v51-pill v51-pill-green" style="margin-bottom:8px;">VERIFIED ACTIVE • ကျန်ရက်: ${stInfo.daysLeft || 30} ရက်</div>` : ''}
      <div class="v51-steps">
        <div id="v51Sp1" class="v51-step-pill active">၁။ အကောင့်အမည် &amp; အသက်</div>
        <div id="v51Sp2" class="v51-step-pill">၂။ မျက်နှာစကန် (အစစ်)</div>
        <div id="v51Sp3" class="v51-step-pill">၃။ ${trialEligible ? '၁ လ အခမဲ့' : 'ငွေပေးချေ'} &amp; PIN</div>
      </div>
      <div id="v51BmBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v51BmCls').onclick = () => { stopCam(); ov.remove(); };

    const renderStep = () => {
      [1, 2, 3].forEach((n) => { ov.querySelector(`#v51Sp${n}`).className = `v51-step-pill ${step === n ? 'active' : (step > n ? 'done' : '')}`; });
      const body = ov.querySelector('#v51BmBody');
      if (step === 1) {
        stopCam();
        const isMatch = regName && form.fullName.trim().toLowerCase() === regName.toLowerCase();
        body.innerHTML = `<div class="v51-card" style="font-size:12px;color:#CBD5E1;">YouTube / Social Link နှင့် မှတ်ပုံတင်ပုံ ထည့်စရာမလိုပါ။ အကောင့်ဖွင့်ထားသောအမည် (<strong>${esc(regName || 'N/A')}</strong>) နှင့် ကိုက်ညီမှုရှိ/မရှိ စနစ်မှ တိုက်ရိုက်စစ်ဆေးပါမည်။</div>
          <label class="v51-lbl">အကောင့်အမည် (ဖွင့်ထားသောအမည်နှင့် ကိုက်ညီရမည်) *</label>
          <input id="bmNm" class="v51-input" value="${esc(form.fullName)}"/>
          <div id="bmNameMatchLbl" style="font-size:11.5px;margin-top:4px;font-weight:800;color:${isMatch ? '#6EE7B7' : '#FCA5A5'};">${isMatch ? 'အကောင့်ဖွင့်ထားသောအမည်နှင့် ကိုက်ညီပါသည်' : `အကောင့်အမည် "${esc(regName)}" နှင့် မကိုက်ညီသေးပါ`}</div>
          <div class="v51-grid-2">
            <div><label class="v51-lbl">Handle (@username) *</label><input id="bmHd" class="v51-input" value="${esc(form.handle)}" placeholder="my_handle"/></div>
            <div><label class="v51-lbl">အသက် (${cfg.blueMarkMinAge || 16}+) *</label><input id="bmAge" type="number" min="${cfg.blueMarkMinAge || 16}" max="99" class="v51-input" value="${esc(form.age)}" placeholder="22"/></div>
          </div>
          <div class="v51-grid-2">
            <div><label class="v51-lbl">ကျား / မ</label><select id="bmGen" class="v51-select"><option value="Male" ${form.gender === 'Male' ? 'selected' : ''}>ကျား (Male)</option><option value="Female" ${form.gender === 'Female' ? 'selected' : ''}>မ (Female)</option><option value="Other" ${form.gender === 'Other' ? 'selected' : ''}>အခြား</option></select></div>
            <div><label class="v51-lbl">မြို့ / နိုင်ငံ *</label><input id="bmCity" class="v51-input" value="${esc(form.city)}" placeholder="Yangon, Myanmar"/></div>
          </div>
          <div class="v51-grid-2">
            <div><label class="v51-lbl">Email *</label><input id="bmEm" type="email" class="v51-input" value="${esc(form.contactEmail)}"/></div>
            <div><label class="v51-lbl">ဖုန်းနံပါတ် *</label><input id="bmPh" class="v51-input" value="${esc(form.contactPhone)}" placeholder="09..."/></div>
          </div>
          <label class="v51-lbl">ကိုယ်ရေးအကျဉ်း (Bio — Optional)</label>
          <textarea id="bmBio" class="v51-textarea" rows="2" placeholder="TIVO Creator / Gamer...">${esc(form.bio)}</textarea>
          <button type="button" id="bmNext1" class="v51-btn v51-btn-primary v51-btn-block" style="margin-top:12px;">အဆင့် ၂ (မျက်နှာစကန် အစစ်) သို့ →</button>`;

        const nmInp = body.querySelector('#bmNm'), nmLbl = body.querySelector('#bmNameMatchLbl');
        nmInp.oninput = () => {
          const ok = !regName || nmInp.value.trim().toLowerCase() === regName.toLowerCase();
          nmLbl.style.color = ok ? '#6EE7B7' : '#FCA5A5';
          nmLbl.textContent = ok ? 'အကောင့်ဖွင့်ထားသောအမည်နှင့် ကိုက်ညီပါသည်' : `အကောင့်အမည် "${regName}" နှင့် မကိုက်ညီသေးပါ`;
        };
        body.querySelector('#bmNext1').onclick = () => {
          form.fullName = nmInp.value.trim(); form.handle = body.querySelector('#bmHd').value.trim();
          form.age = body.querySelector('#bmAge').value.trim(); form.gender = body.querySelector('#bmGen').value;
          form.city = body.querySelector('#bmCity').value.trim(); form.contactEmail = body.querySelector('#bmEm').value.trim();
          form.contactPhone = body.querySelector('#bmPh').value.trim(); form.bio = body.querySelector('#bmBio').value.trim();
          if (cfg.blueMarkRequireNameMatch && regName && form.fullName.toLowerCase() !== regName.toLowerCase()) {
            return toast(`အကောင့်ဖွင့်ထားသောအမည် ("${regName}") နှင့် အတိအကျတူအောင် ထည့်ပါ`, false);
          }
          if (form.handle.length < 3) return toast('Handle အနည်းဆုံး ၃ လုံး ထည့်ပါ', false);
          if (Number(form.age) < Number(cfg.blueMarkMinAge || 16)) return toast(`အသက် အနည်းဆုံး ${cfg.blueMarkMinAge || 16} နှစ် ပြည့်ရပါမည်`, false);
          if (!form.city || !form.contactEmail.includes('@') || form.contactPhone.length < 7) return toast('မြို့/နိုင်ငံ၊ Email နှင့် ဖုန်းနံပါတ် ပြည့်စုံစွာ ထည့်ပါ', false);
          step = 2; renderStep();
        };
      } else if (step === 2) {
        body.innerHTML = `<div style="text-align:center;">
          <div style="font-size:12px;color:#CBD5E1;margin-bottom:6px;">တကယ့်မျက်နှာလှုပ်ရှားမှု (Real Motion Detection) ဖြင့် စစ်ဆေးပါမည် — ကင်မရာပိတ်ထားခြင်း သို့မဟုတ် ပုံသေပြထားခြင်း လက်မခံပါ။</div>
          <div id="v51FaceRing" class="v51-face-ring ${faceLivenessPassed ? 'passed' : ''}">
            ${faceScanBase64 ? `<img src="${faceScanBase64}" alt="Face"/>` : '<video id="v51FaceVid" autoplay playsinline muted></video>'}
            <div class="v51-face-guide"></div>
          </div>
          <div id="v51FacePrompt" style="font-size:13px;font-weight:900;color:#FACC15;min-height:22px;">${faceLivenessPassed ? 'မျက်နှာလှုပ်ရှားမှု ၃ ဆင့်လုံး အစစ်အတည်ပြုပြီး!' : 'ကင်မရာဖွင့်၍ မျက်နှာစကန် စတင်ပါ'}</div>
          <div class="v51-motion-bar"><div id="v51MotionFill" class="v51-motion-fill" style="width:${faceLivenessPassed ? '100%' : '0%'};"></div></div>
        </div>
        <div id="v51Lc1" class="v51-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၁။ စက်ဝိုင်းထဲ မျက်နှာအလင်းရောင်နှင့် ပုံရိပ်စစ်ဆေးမှု</span><strong>${faceLivenessPassed ? 'PASS' : '...'}</strong></div>
        <div id="v51Lc2" class="v51-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၂။ ခေါင်း ဘယ်/ညာ တကယ်လှည့်ပြမှု စစ်ဆေးခြင်း</span><strong>${faceLivenessPassed ? 'PASS' : '...'}</strong></div>
        <div id="v51Lc3" class="v51-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၃။ ခေါင်းငြိမ့် / ပြုံးပြမှု အတည်ပြုပြီး ဓာတ်ပုံရိုက်ယူခြင်း</span><strong>${faceLivenessPassed ? 'PASS' : '...'}</strong></div>
        <button type="button" id="bmStartFace" class="v51-btn v51-btn-primary v51-btn-block" style="margin-top:8px;">${faceLivenessPassed ? 'ပြန်လည်စကန်ဖတ်မည်' : 'ကင်မရာဖွင့်၍ မျက်နှာစကန် (အစစ်) စတင်မည်'}</button>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button type="button" id="bmBack1" class="v51-btn" style="flex:1;">← နောက်သို့</button>
          <button type="button" id="bmNext2" class="v51-btn v51-btn-success" style="flex:1.5;" ${cfg.blueMarkRequireFaceScan && !faceLivenessPassed ? 'disabled' : ''}>အဆင့် ၃ သို့ →</button>
        </div>`;

        body.querySelector('#bmBack1').onclick = () => { stopCam(); step = 1; renderStep(); };
        body.querySelector('#bmNext2').onclick = () => { stopCam(); step = 3; renderStep(); };
        body.querySelector('#bmStartFace').onclick = async () => {
          faceLivenessPassed = false; faceScanBase64 = ''; livenessMotionScore = 0;
          body.querySelector('#bmNext2').disabled = true;
          const ring = body.querySelector('#v51FaceRing'), pr = body.querySelector('#v51FacePrompt'), bar = body.querySelector('#v51MotionFill');
          ring.classList.remove('passed');
          ring.innerHTML = '<video id="v51FaceVid" autoplay playsinline muted></video><div class="v51-face-guide"></div>';
          [1, 2, 3].forEach((n) => { body.querySelector(`#v51Lc${n}`).classList.remove('ok'); body.querySelector(`#v51Lc${n} strong`).textContent = '...'; });
          const vid = ring.querySelector('#v51FaceVid');
          try {
            stopCam();
            faceStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } }, audio: false });
            vid.srcObject = faceStream;
            await vid.play().catch(() => {});

            // REAL Pixel-Level Motion & Skin/Lighting Liveness Analyzer on 80x80 work canvas!
            const work = document.createElement('canvas'); work.width = 80; work.height = 80;
            const wctx = work.getContext('2d', { willReadFrequently: true });
            let stage = 1, prevFrame = null, stage1Frames = 0, turnAccum = 0, nodAccum = 0, lastSampleMs = 0;
            pr.style.color = '#FACC15';
            pr.textContent = '၁/၃ — အလင်းရောင်ကောင်းသောနေရာတွင် မျက်နှာကို စက်ဝိုင်းအလယ်တည့်တည့်ထားပါ...';

            const analyze = (ts) => {
              if (!faceStream) return;
              if (ts - lastSampleMs < 110) { faceRaf = requestAnimationFrame(analyze); return; }
              lastSampleMs = ts;
              if (vid.readyState < 2) { faceRaf = requestAnimationFrame(analyze); return; }

              wctx.drawImage(vid, 0, 0, 80, 80);
              const img = wctx.getImageData(16, 14, 48, 52).data; // Center oval ROI
              let lumaSum = 0, lumaSq = 0, skinPx = 0, pxCount = img.length / 4;
              for (let i = 0; i < img.length; i += 4) {
                const r = img[i], g = img[i + 1], b = img[i + 2];
                const y = 0.299 * r + 0.587 * g + 0.114 * b;
                lumaSum += y; lumaSq += y * y;
                if (r > 65 && g > 35 && b > 20 && r > g && r > b && (r - Math.min(g, b)) > 12) skinPx += 1;
              }
              const mean = lumaSum / pxCount, variance = Math.max(0, lumaSq / pxCount - mean * mean), skinRatio = skinPx / pxCount;

              // Frame-to-frame motion delta (detects real head movement vs static picture!)
              let diffAvg = 0;
              if (prevFrame) {
                let dSum = 0;
                for (let i = 0; i < img.length; i += 4) {
                  dSum += Math.abs(img[i] - prevFrame[i]) + Math.abs(img[i + 1] - prevFrame[i + 1]) + Math.abs(img[i + 2] - prevFrame[i + 2]);
                }
                diffAvg = dSum / (pxCount * 3);
              }
              prevFrame = new Uint8ClampedArray(img);

              if (stage === 1) {
                if (mean < 32 || variance < 110 || skinRatio < 0.14) {
                  pr.textContent = 'မျက်နှာမမြင်ရပါ — အလင်းရောင်ရှိရာတွင် မျက်နှာကို စက်ဝိုင်းအလယ် ထားပါ';
                  stage1Frames = Math.max(0, stage1Frames - 1);
                } else {
                  stage1Frames += 1;
                  bar.style.width = `${Math.min(33, stage1Frames * 6)}%`;
                  if (stage1Frames >= 6) {
                    body.querySelector('#v51Lc1').classList.add('ok'); body.querySelector('#v51Lc1 strong').textContent = 'PASS';
                    stage = 2;
                    pr.textContent = '၂/၃ — အခု ခေါင်းကို ဘယ်နှင့်ညာ ဖြည်းဖြည်းချင်း လှည့်ပြပါ!';
                  }
                }
              } else if (stage === 2) {
                if (diffAvg > 7.5 && mean >= 30 && skinRatio >= 0.10) {
                  turnAccum += Math.min(18, diffAvg);
                  livenessMotionScore += diffAvg;
                }
                bar.style.width = `${Math.min(68, 33 + Math.round((turnAccum / 65) * 35))}%`;
                if (turnAccum >= 65) {
                  body.querySelector('#v51Lc2').classList.add('ok'); body.querySelector('#v51Lc2 strong').textContent = 'PASS';
                  stage = 3;
                  pr.textContent = '၃/၃ — အခု ရှေ့ပြန်ကြည့်ပြီး ခေါင်းငြိမ့် / ပြုံးပြပါ!';
                }
              } else if (stage === 3) {
                if (diffAvg > 6.5 && mean >= 30 && skinRatio >= 0.12) {
                  nodAccum += Math.min(16, diffAvg);
                  livenessMotionScore += diffAvg;
                }
                bar.style.width = `${Math.min(100, 68 + Math.round((nodAccum / 45) * 32))}%`;
                if (nodAccum >= 45) {
                  const snap = document.createElement('canvas'); snap.width = 360; snap.height = 360;
                  const sctx = snap.getContext('2d');
                  const vw = vid.videoWidth || 360, vh = vid.videoHeight || 360, sz = Math.min(vw, vh);
                  sctx.drawImage(vid, (vw - sz) / 2, (vh - sz) / 2, sz, sz, 0, 0, 360, 360);
                  faceScanBase64 = snap.toDataURL('image/jpeg', 0.84);
                  faceLivenessPassed = true;
                  stopCam();
                  body.querySelector('#v51Lc3').classList.add('ok'); body.querySelector('#v51Lc3 strong').textContent = 'PASS';
                  ring.classList.add('passed');
                  ring.innerHTML = `<img src="${faceScanBase64}" alt="Verified Face"/><div class="v51-face-guide"></div>`;
                  pr.style.color = '#6EE7B7';
                  pr.textContent = 'မျက်နှာလှုပ်ရှားမှု အစစ် ၃ ဆင့်လုံး အောင်မြင်ပါပြီ!';
                  body.querySelector('#bmNext2').disabled = false;
                  return;
                }
              }
              faceRaf = requestAnimationFrame(analyze);
            };
            faceRaf = requestAnimationFrame(analyze);
          } catch (e) {
            pr.style.color = '#FCA5A5'; pr.textContent = 'ကင်မရာဖွင့်ခွင့် ပေးပါ: ' + e.message;
          }
        };
      } else {
        // Step 3: 1st-time shows ONLY 1-Month Free Trial! Renewal shows Wallet OR Direct Bank!
        body.innerHTML = trialEligible
          ? `<div class="v51-card" style="background:rgba(16,185,129,0.14);border-color:#10B981;">
              <strong style="font-size:14.5px;color:#6EE7B7;display:block;">၁ လ (${cfg.blueMarkTrialDays || 30} ရက်) အခမဲ့ အစမ်းသုံးပါ (0 MMK)</strong>
              <div style="font-size:12px;color:#E2E8F0;margin-top:4px;">ပထမဆုံးအကြိမ်ဖြစ်သဖြင့် ငွေပေးချေရန် မလိုပါ။ ၁ လပြည့်ပြီး သက်တမ်းကုန်မှသာ ငွေချေသက်တမ်းတိုးစနစ် ပေါ်လာပါမည်။</div>
            </div>`
          : `<div class="v51-card" style="border-color:#FACC15;">
              <strong style="font-size:14px;color:#FDE047;display:block;">Blue Mark သက်တမ်းတိုး ငွေပေးချေမှု (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK / ${cfg.blueMarkPaidDays || 30} ရက်)</strong>
              <div style="font-size:12px;color:#CBD5E1;margin-top:3px;">ကိုယ်ပိုင် TIVO SHOP Wallet (လက်ကျန် ${Number(stInfo?.walletBalanceMmk || 0).toLocaleString()} MMK) သို့မဟုတ် ဘဏ်တိုက်ရိုက် ရွေးချယ်ပေးချေပါ။</div>
            </div>
            <div class="v51-tab-row">
              <button type="button" class="v51-tab-btn active" data-bmp="paid_wallet">ကိုယ်ပိုင် TIVO Wallet</button>
              <button type="button" class="v51-tab-btn" data-bmp="paid_bank">ဘဏ်တိုက်ရိုက် (KBZ/Wave/AYA)</button>
            </div>
            <div id="v51BmBankBox" style="display:none;padding:10px;border-radius:10px;background:#070C17;margin-bottom:10px;">
              <label class="v51-lbl" style="margin-top:0;">ငွေလွှဲမည့် TIVO တရားဝင်ဘဏ် ရွေးချယ်ပါ</label>
              <select id="bmBankSel" class="v51-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} — ${esc(b.accountNumber)} (${esc(b.accountName)})</option>`).join('')}</select>
              <label class="v51-lbl">ငွေလွှဲ Transaction ID *</label><input id="bmTxId" class="v51-input" placeholder="01234567890"/>
              <label class="v51-lbl">ဘဏ်ပြေစာပုံ (Slip Screenshot) *</label><input id="bmSlip" type="file" accept="image/*" class="v51-input"/>
            </div>`;

        body.innerHTML += `
          <label class="v51-lbl">100% Account Protection — ဂဏန်း ၆ လုံး Security PIN *</label>
          <input id="bmPin" type="password" maxlength="6" class="v51-input" placeholder="246810"/>
          <label style="display:flex;gap:8px;margin:12px 0;font-size:12px;color:#CBD5E1;cursor:pointer;"><input type="checkbox" id="bmPledge"/><span>အချက်အလက်နှင့် မျက်နှာစကန် မှန်ကန်ကြောင်း သဘောတူပါသည်။</span></label>
          <div style="display:flex;gap:8px;">
            <button type="button" id="bmBack2" class="v51-btn" style="flex:1;">← နောက်သို့</button>
            <button type="button" id="bmGo" class="v51-btn v51-btn-primary" style="flex:1.6;">${trialEligible ? '၁ လ အခမဲ့ စတင်သုံးမည်' : 'ငွေချေ၍ သက်တမ်းတိုးမည်'}</button>
          </div>`;

        body.querySelector('#bmBack2').onclick = () => { step = 2; renderStep(); };
        body.querySelectorAll('[data-bmp]').forEach((b) => {
          b.onclick = () => {
            planType = b.dataset.bmp;
            body.querySelectorAll('[data-bmp]').forEach((x) => x.classList.toggle('active', x === b));
            const bb = body.querySelector('#v51BmBankBox'); if (bb) bb.style.display = planType === 'paid_bank' ? 'block' : 'none';
          };
        });
        body.querySelector('#bmSlip')?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); });
        body.querySelector('#bmGo').onclick = async () => {
          const btn = body.querySelector('#bmGo'); btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
          try {
            const d = await (await fetch(api('/api/v51/bluemark/apply'), {
              method: 'POST', headers: authHdr(),
              body: JSON.stringify({
                ...form, age: Number(form.age), faceLivenessPassed, faceScanBase64, livenessMotionScore,
                planType: trialEligible ? 'trial_30d' : planType,
                securityPin: body.querySelector('#bmPin').value.trim(),
                bankName: body.querySelector('#bmBankSel')?.value || 'KBZPay',
                txId: body.querySelector('#bmTxId')?.value.trim() || '',
                slipBase64: slipB64, pledgeAccepted: body.querySelector('#bmPledge').checked,
                deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}`,
              }),
            })).json();
            if (d.ok) { toast(d.message || 'Blue Mark လျှောက်လွှာ ပေးပို့ပြီးပါပြီ'); ov.remove(); mountBlueMarkPromoBanner(); }
            else toast(d.error || 'Error', false);
          } finally { btn.disabled = false; btn.textContent = trialEligible ? '၁ လ အခမဲ့ စတင်သုံးမည်' : 'ငွေချေ၍ သက်တမ်းတိုးမည်'; }
        };
      }
    };
    renderStep();
  }

  // ---------------- BLUE MARK PROMO BANNER (Shop + Studio) ----------------
  async function mountBlueMarkPromoBanner() {
    if (isAdmin || isAuthPage || isLivePage) return;
    if (!isHomePage && !isProfilePage && !isStudio) return;
    if (sessionStorage.getItem(`v51_bm_promo_x_${platform}`) === '1') return;
    try {
      const d = await (await fetch(api('/api/v51/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok || d.promoBannerEnabled === false || d.verified) { document.getElementById('v51BmPromo')?.remove(); return; }
      document.getElementById('v51BmPromo')?.remove();
      const exp = Boolean(d.trialExpired);
      const card = document.createElement('div'); card.id = 'v51BmPromo'; card.className = `v51-bm-promo ${exp ? 'expired' : ''}`;
      card.innerHTML = `<div style="min-width:0;flex:1;"><strong style="display:block;font-size:13.5px;">${exp ? 'Blue Mark ၁ လ သက်တမ်းကုန်ဆုံးပြီး — ငွေချေသက်တမ်းတိုးပါ' : 'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံးကြည့်လိုက်ပါ'}</strong><small style="color:#CBD5E1;font-size:11.5px;">${exp ? `${Number(d.config?.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK • TIVO Wallet သို့မဟုတ် ဘဏ်တိုက်ရိုက်` : 'အဆင့် ၃ ဆင့် (အကောင့်အမည် + မျက်နှာစကန် အစစ် + PIN)'}</small></div><div style="display:flex;gap:6px;flex-shrink:0;"><button type="button" id="v51BmGo" class="v51-btn ${exp ? 'v51-btn-gold' : 'v51-btn-primary'} v51-btn-sm">${exp ? 'သက်တမ်းတိုးမည်' : '၁ လ အခမဲ့ လျှောက်မည်'}</button><button type="button" id="v51BmX" class="v51-btn v51-btn-sm">✕</button></div>`;
      const top = document.querySelector('header, .topbar');
      if (top?.parentNode) top.parentNode.insertBefore(card, top.nextSibling); else document.body.prepend(card);
      card.querySelector('#v51BmGo').onclick = openBlueMarkWizard;
      card.querySelector('#v51BmX').onclick = () => { sessionStorage.setItem(`v51_bm_promo_x_${platform}`, '1'); card.remove(); };
    } catch (_) {}
  }

  // ---------------- FIX TIVO SHOP PROFILE (HYDRATE REAL ID + DETAILS + REAL LANGUAGE PICKER + NO INNERHTML DESTRUCTION!) ----------------
  async function fixTivoShopProfile() {
    if (!isProfilePage) return;
    // 1. Hydrate real user ID, Name, Email, Verified Blue Tick directly from /api/auth/me!
    if (getToken()) {
      try {
        const res = await (await fetch(api('/api/auth/me'), { headers: authHdr(), cache: 'no-store' })).json();
        const u = res?.user || res;
        if (u && (u.userId || u.name)) {
          // Update Name & ID pills safely without breaking any DOM listeners!
          const nameEl = document.querySelector('#profName, #profileName, .profile-name, h2, h3');
          if (nameEl && /Member|Guest|User/i.test(nameEl.textContent.trim())) {
            nameEl.innerHTML = `${esc(u.name || 'Member')}${u.verified || u.blueMark ? SVG_BLUE_TICK : ''}`;
          }
          document.querySelectorAll('span, div, small, p').forEach((el) => {
            if (el.children.length > 0) return;
            const tx = el.textContent.trim();
            if (/^ID:\s*-?$/i.test(tx)) el.textContent = `ID: ${u.userId || '-'}`;
          });
        }
      } catch (_) {}
    }

    // 2. Wire Language button & Blue Mark button cleanly (NEVER replace innerHTML of menu buttons!)
    document.querySelectorAll('button, a, .profile-menu-item, .menu-row, .list-item').forEach((el) => {
      const txt = (el.textContent || '').trim();
      if (!txt || txt.length > 180) return;
      if (/TIVO STUDIO|Live Studio APK/i.test(txt) && /APK|ဒေါင်းလုဒ်|လမ်းညွှန်|download/i.test(txt)) { el.remove(); return; }
      if (/အက်ပ် အပ်ဒိတ်|App Update/i.test(txt)) { el.remove(); return; }
      if (/ဘာသာစကား|Language/i.test(txt) && !/Push|အသိပေး/i.test(txt)) {
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openLanguagePickerModal(); };
      }
      if (/Blue Mark/i.test(txt)) {
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openBlueMarkWizard(); };
      }
      if (/TIVO SHOP ထည့်သွင်းရန်|Install TIVO SHOP/i.test(txt)) {
        if (isNativeApp) el.style.display = 'none';
        else el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openPlayStoreInstallSheet({ title: 'TIVO SHOP Official App', appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: 'Shopping', appSize: '14 MB', appIconUrl: '/assets/images/tivo-logo.png?v=510', fileUrl: '/api/v48/download-shop-apk', fileName: 'TIVO-SHOP.apk', fileLabel: 'သွင်းရန်' }); };
      }
    });

    // 3. Banned-only Appeal banner
    if (getToken()) {
      try {
        const st = await (await fetch(api('/api/v51/account-ban-status'), { headers: authHdr(), cache: 'no-store' })).json();
        if (st?.ok && st.banned && !document.getElementById('v51BanBanner')) {
          const b = document.createElement('div'); b.id = 'v51BanBanner'; b.className = 'v51-ban-banner';
          b.innerHTML = `<strong>အကောင့်ပိတ်ခံထားရပါသည် (${esc(st.accountId)})</strong><div style="font-size:12.5px;color:#FCA5A5;">${esc(st.reason)}</div><button type="button" class="v51-btn v51-btn-danger v51-btn-sm">အကောင့်ပိတ် အယူခံတင်မည်</button>`;
          b.querySelector('button').onclick = () => openAppealModal(st.accountId);
          (document.querySelector('main') || document.body).prepend(b);
        }
      } catch (_) {}
    }
  }

  // ---------------- YOUTUBE-STYLE VIDEO & HIGHLIGHT FEED + LIVE WATCH ENHANCER (/live.html) ----------------
  async function renderYouTubeVideoFeed() {
    let wrap = document.getElementById('v51VideoFeedWrap');
    if (!wrap) {
      wrap = document.createElement('section'); wrap.id = 'v51VideoFeedWrap'; wrap.style.cssText = 'max-width:1360px;margin:14px auto;padding:0 12px;';
      (document.querySelector('main') || document.body).appendChild(wrap);
    }
    try {
      const d = await (await fetch(api('/api/v51/videos'), { headers: authHdr(), cache: 'no-store' })).json();
      const vids = d?.videos || [];
      wrap.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <strong style="font-size:15.5px;">Videos &amp; Highlights (YouTube Style)</strong>
        <a href="/studio.html" class="v51-btn v51-btn-primary v51-btn-sm">Video / Highlight တင်မည် (Studio)</a>
      </div>
      ${vids.length ? `<div class="v51-vid-grid">${vids.map((v) => `<article class="v51-vid-card" data-vid="${esc(v.id)}">
        <div class="v51-vid-media"><video src="${esc(api(v.videoUrl))}" poster="${esc(api(v.thumbUrl || ''))}" controls playsinline preload="metadata"></video></div>
        <div class="v51-vid-body">
          <strong style="display:block;font-size:14px;line-height:1.35;">${esc(v.title)}</strong>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;">
            <div style="display:flex;align-items:center;gap:7px;min-width:0;">
              <img src="${esc(v.channelAvatar || '/assets/images/studio-logo.png?v=510')}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;" alt=""/>
              <div style="min-width:0;"><div style="font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(v.channelName)}${v.channelVerified ? SVG_BLUE_TICK : ''}</div><small style="font-size:11px;color:#94A3B8;"><span class="v51-vcnt">${v.views || 0}</span> views • ${esc(v.kind.toUpperCase())}</small></div>
            </div>
            <div style="display:flex;gap:5px;flex-shrink:0;">
              <button type="button" class="v51-btn v51-btn-sm v51-vheart" data-id="${esc(v.id)}" style="${v.likedByMe ? 'border-color:#F43F5E;color:#FDA4AF;' : ''}">${SVG_HEART}<span class="v51-vhcnt">${v.likesCount || 0}</span></button>
              <button type="button" class="v51-btn v51-btn-sm ${v.followingByMe ? 'v51-btn-success' : 'v51-btn-primary'} v51-vfol" data-ch="${esc(v.ownerId)}">${v.followingByMe ? 'Following' : 'Follow'}</button>
            </div>
          </div>
        </div>
      </article>`).join('')}</div>` : '<div class="v51-card" style="text-align:center;color:#94A3B8;font-size:13px;">Creator များ Video / Highlight တင်လိုက်သည်နှင့် ဤနေရာတွင် YouTube ပုံစံ ပေါ်လာပါမည်။</div>'}`;

      wrap.querySelectorAll('video').forEach((vd) => {
        vd.addEventListener('play', () => {
          if (vd.dataset.counted) return;
          vd.dataset.counted = '1';
          const card = vd.closest('[data-vid]');
          if (!card) return;
          fetch(api(`/api/v51/videos/${encodeURIComponent(card.dataset.vid)}/view`), { method: 'POST' })
            .then((r) => r.json()).then((res) => { if (res.ok) card.querySelector('.v51-vcnt').textContent = String(res.views); }).catch(() => {});
        });
      });
      wrap.querySelectorAll('.v51-vheart').forEach((b) => {
        b.onclick = async () => {
          const r = await (await fetch(api(`/api/v51/videos/${encodeURIComponent(b.dataset.id)}/heart`), { method: 'POST', headers: authHdr() })).json();
          if (r.ok) { b.querySelector('.v51-vhcnt').textContent = String(r.likesCount); b.style.borderColor = r.liked ? '#F43F5E' : ''; }
          else toast(r.error || 'Login required', false);
        };
      });
      wrap.querySelectorAll('.v51-vfol').forEach((b) => {
        b.onclick = async () => {
          const r = await (await fetch(api(`/api/v51/channels/${encodeURIComponent(b.dataset.ch)}/follow`), { method: 'POST', headers: authHdr() })).json();
          if (r.ok) { b.textContent = r.following ? 'Following' : 'Follow'; b.classList.toggle('v51-btn-success', r.following); b.classList.toggle('v51-btn-primary', !r.following); toast(r.following ? 'Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); }
          else toast(r.error || 'Login required', false);
        };
      });
    } catch (_) {}
  }

  // ---------------- MODALS: GIFT, REPORT, APPEAL & WALLET BANK WITHDRAW ----------------
  async function openGiftModal() {
    if (!getToken()) return toast('လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ', false);
    document.getElementById('v51GiftModal')?.remove();
    const roomId = window._tivoActiveViewerRoomId || '';
    let data = { gifts: [], gameGiftsEnabled: false, gameGifts: [], creatorGameTarget: null, banks: [] };
    try { const r = await (await fetch(api(`/api/v51/gifts/catalog?roomId=${encodeURIComponent(roomId)}`), { cache: 'no-store' })).json(); if (r.ok) data = r; } catch (_) {}
    const gifts = data.gifts || [], gameGifts = data.gameGiftsEnabled ? (data.gameGifts || []) : [];
    const banks = data.banks?.length ? data.banks : [{ name: 'KBZPay', accountNumber: '' }, { name: 'WavePay', accountNumber: '' }];
    let giftKind = 'sticker', selItem = gifts[0] || null, payMethod = 'wallet', slipB64 = '';
    const u = window.TCG?.getUser?.() || {};
    const ov = document.createElement('div'); ov.id = 'v51GiftModal'; ov.className = 'v51-modal-ov open';
    ov.innerHTML = `<div class="v51-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><div><strong style="font-size:15.5px;">လက်ဆောင်ပေးပို့မည်</strong><div style="font-size:11.5px;color:#94A3B8;">TIVO Wallet: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div></div><button type="button" id="v51GCls" class="v51-btn v51-btn-sm">✕</button></div>
      ${gameGifts.length ? `<div class="v51-tab-row"><button type="button" class="v51-tab-btn active" data-gk="sticker">စတစ်ကာ</button><button type="button" class="v51-tab-btn" data-gk="game">စိန် / UC (${esc(data.creatorGameTarget?.game || 'ID')})</button></div>` : ''}
      <div class="v51-tab-row"><button type="button" class="v51-tab-btn active" data-pm="wallet">TIVO Wallet</button><button type="button" class="v51-tab-btn" data-pm="bank">Bank Pay</button></div>
      <div id="v51GGrid" class="v51-gift-grid"></div>
      <div id="v51GBank" style="display:none;padding:10px;border-radius:10px;background:#070C17;margin-bottom:10px;"><select id="v51GBankSel" class="v51-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} ${b.accountNumber ? '— ' + esc(b.accountNumber) : ''}</option>`).join('')}</select><label class="v51-lbl">Transaction ID *</label><input id="v51GTx" class="v51-input"/><label class="v51-lbl">ပြေစာပုံ</label><input id="v51GSlip" type="file" accept="image/*" class="v51-input"/></div>
      <label class="v51-lbl">Live စခရင်ပေါ်ပြ + AI အသံဖတ်ပြမည့်စာ (Optional)</label><input id="v51GMsg" class="v51-input" maxlength="140" style="margin-bottom:12px;"/>
      <button type="button" id="v51GSend" class="v51-btn v51-btn-gold v51-btn-block">လက်ဆောင် ပေးပို့မည်</button>
    </div>`;
    document.body.appendChild(ov);
    const draw = () => {
      const list = giftKind === 'game' ? gameGifts : gifts;
      if (!selItem || !list.some((x) => x.id === selItem.id)) selItem = list[0] || null;
      const gEl = ov.querySelector('#v51GGrid');
      gEl.innerHTML = list.map((g) => `<button type="button" class="v51-gift-card ${selItem?.id === g.id ? 'active' : ''}" data-gid="${esc(g.id)}"><strong style="display:block;font-size:12px;color:${esc(g.color || '#FACC15')};">${esc(giftKind === 'game' ? g.title : g.labelMy)}</strong><small style="display:block;color:#E2E8F0;margin-top:2px;">${Number(g.priceMmk || 0) === 0 ? 'FREE' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small><small style="color:#94A3B8;font-size:10.5px;">${g.durationSec || 5}s</small></button>`).join('');
      gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selItem = list.find((x) => x.id === b.dataset.gid); draw(); }; });
    };
    draw();
    ov.querySelector('#v51GCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-gk]').forEach((b) => { b.onclick = () => { giftKind = b.dataset.gk; ov.querySelectorAll('[data-gk]').forEach((x) => x.classList.toggle('active', x === b)); draw(); }; });
    ov.querySelectorAll('[data-pm]').forEach((b) => { b.onclick = () => { payMethod = b.dataset.pm; ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === b)); ov.querySelector('#v51GBank').style.display = payMethod === 'bank' ? 'block' : 'none'; }; });
    ov.querySelector('#v51GSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v51GSend').onclick = async () => {
      if (!selItem) return; const btn = ov.querySelector('#v51GSend'); btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try {
        const d = await (await fetch(api('/api/v51/live/gift'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId, giftKind, giftId: selItem.id, message: ov.querySelector('#v51GMsg').value.trim(), paymentMethod: payMethod, bankName: ov.querySelector('#v51GBankSel').value, txId: ov.querySelector('#v51GTx').value.trim(), slipBase64: slipB64 }) })).json();
        if (d.ok) { toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
      } finally { btn.disabled = false; btn.textContent = 'လက်ဆောင် ပေးပို့မည်'; }
    };
  }

  function openReportModal(info = {}) {
    document.getElementById('v51RepModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v51RepModal'; ov.className = 'v51-modal-ov open';
    ov.innerHTML = `<div class="v51-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>တိုင်ကြားမည်</strong><button type="button" id="v51RCls" class="v51-btn v51-btn-sm">✕</button></div><select id="v51RCat" class="v51-select"><option value="လိမ်လည်မှု / ငွေကြေးမသမာမှု">လိမ်လည်မှု / ငွေကြေးမသမာမှု</option><option value="ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု">ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု</option><option value="မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို">မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို</option><option value="အခြားအကြောင်းအရင်း">အခြားအကြောင်းအရင်း</option></select><label class="v51-lbl">ကိုယ်တိုင် အသေးစိတ် ရေးသားရန် *</label><textarea id="v51RTxt" class="v51-textarea" rows="3"></textarea><button type="button" id="v51RSend" class="v51-btn v51-btn-danger v51-btn-block" style="margin-top:12px;">ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v51RCls').onclick = () => ov.remove();
    ov.querySelector('#v51RSend').onclick = async () => {
      const d = await (await fetch(api('/api/v51/reports'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId: info.roomId || window._tivoActiveViewerRoomId || '', roomTitle: document.getElementById('regLiveTitle')?.textContent || 'Live', targetName: document.getElementById('regChannelName')?.textContent || '', category: ov.querySelector('#v51RCat').value, customText: ov.querySelector('#v51RTxt').value.trim() }) })).json();
      if (d.ok) { toast('တိုင်ကြားချက် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  function openAppealModal(prefillId = '') {
    document.getElementById('v51AplModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v51AplModal'; ov.className = 'v51-modal-ov open';
    ov.innerHTML = `<div class="v51-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>အကောင့်ပိတ် အယူခံတင်မည်</strong><button type="button" id="v51ACls" class="v51-btn v51-btn-sm">✕</button></div><label class="v51-lbl">အကောင့် ID *</label><input id="v51AId" class="v51-input" value="${esc(prefillId)}"/><label class="v51-lbl">Email / ဖုန်း *</label><input id="v51ACon" class="v51-input"/><label class="v51-lbl">အယူခံစာ *</label><textarea id="v51AMsg" class="v51-textarea" rows="3"></textarea><button type="button" id="v51ASend" class="v51-btn v51-btn-primary v51-btn-block" style="margin-top:12px;">ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v51ACls').onclick = () => ov.remove();
    ov.querySelector('#v51ASend').onclick = async () => {
      const d = await (await fetch(api('/api/v51/appeals'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ accountId: ov.querySelector('#v51AId').value.trim(), contact: ov.querySelector('#v51ACon').value.trim(), message: ov.querySelector('#v51AMsg').value.trim() }) })).json();
      if (d.ok) { toast(d.message || 'အယူခံစာ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false);
    };
  }

  async function mountWalletBankWithdraw() {
    if (!isWalletPage || !getToken() || document.getElementById('v51WalletWdCard')) return;
    try {
      const d = await (await fetch(api('/api/v51/wallet/withdrawals'), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok || d.permissions?.shopBankWithdrawEnabled === false) return;
      const p = d.permissions || {}, list = d.withdrawals || [];
      const host = document.querySelector('main, .page-wrap, .container') || document.body;
      const box = document.createElement('section'); box.id = 'v51WalletWdCard'; box.className = 'v51-wallet-wd-card';
      box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div><strong style="font-size:15.5px;display:block;">TIVO SHOP Wallet မှ ကိုယ်ပိုင်ဘဏ်သို့ ငွေထုတ်ယူမည်</strong><small style="color:#94A3B8;font-size:12px;">လက်ကျန်: ${Number(d.walletBalanceMmk || 0).toLocaleString()} MMK • Studio ဝင်ငွေလွှဲထားသောငွေများ ထုတ်ယူနိုင်သည်</small></div>
        <span class="v51-pill v51-pill-gold">အနည်းဆုံး ${Number(p.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${p.withdrawFeePercent ?? 5}%</span>
      </div>
      <div class="v51-grid-2">
        <input id="v51WAmt" type="number" class="v51-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
        <select id="v51WBk" class="v51-select"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
        <input id="v51WNm" class="v51-input" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
        <input id="v51WNo" class="v51-input" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
      </div>
      <button type="button" id="v51WGo" class="v51-btn v51-btn-success v51-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
      ${list.length ? `<div style="margin-top:10px;font-size:12px;">${list.slice(0, 8).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${esc(w.bankName)} (${esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} MMK</span><strong>${esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
      host.appendChild(box);
      box.querySelector('#v51WGo').onclick = async () => {
        const r = await (await fetch(api('/api/v51/wallet/withdraw'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ amountMmk: Number(box.querySelector('#v51WAmt').value || 0), bankName: box.querySelector('#v51WBk').value, accountName: box.querySelector('#v51WNm').value.trim(), accountNumber: box.querySelector('#v51WNo').value.trim() }) })).json();
        if (r.ok) { toast(r.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); box.remove(); mountWalletBankWithdraw(); } else toast(r.error || 'Error', false);
      };
    } catch (_) {}
  }

  function upgradeLiveWatch() {
    if (!isLivePage) return;
    document.body.classList.add('v51-live-page');
    document.querySelectorAll('#regReportBtn').forEach((el) => el.remove());
    const stage = document.getElementById('regVideoStage');
    const spawnHeart = (box, x, y) => { const tg = box || stage; if (!tg) return; const sp = document.createElement('span'); sp.className = 'v51-heart-burst'; sp.innerHTML = SVG_HEART; sp.style.left = `${x ?? (tg.clientWidth - 44)}px`; sp.style.top = `${y ?? (tg.clientHeight - 44)}px`; tg.appendChild(sp); setTimeout(() => sp.remove(), 980); };
    let lastTap = 0;
    if (stage && !stage.dataset.v51Tap) { stage.dataset.v51Tap = '1'; stage.addEventListener('click', (ev) => { if (ev.target.closest('button, a, input, form')) return; const now = Date.now(); if (now - lastTap < 360) { const r = stage.getBoundingClientRect(); spawnHeart(stage, ev.clientX - r.left, ev.clientY - r.top); document.getElementById('regLikeBtn')?.click(); } lastTap = now; }); }
    const strip = document.querySelector('.yt-action-strip');
    if (strip && !strip.dataset.v51Built) {
      strip.dataset.v51Built = '1';
      const origLike = document.getElementById('regLikeBtn'), origShare = document.getElementById('regShareBtn');
      strip.innerHTML = `<button type="button" id="v51ALike" class="yt-act-pill">${SVG_THUMB}<span>Like</span></button><button type="button" id="regOpenGiftBtn" class="yt-act-pill">${SVG_GIFT}<span>Send Gift</span></button><button type="button" id="v51ATt" class="yt-act-pill">${SVG_TT}<span>TikTok View</span></button><button type="button" id="v51AShare" class="yt-act-pill">${SVG_SHARE}<span>Share</span></button><button type="button" id="v51ARep" class="yt-act-pill" style="color:#FCA5A5;">${SVG_FLAG}<span>Report</span></button>`;
      strip.querySelector('#v51ALike').onclick = () => { spawnHeart(stage); origLike?.click(); toast('Like ပေးပြီးပါပြီ'); };
      strip.querySelector('#regOpenGiftBtn').onclick = openGiftModal;
      strip.querySelector('#v51AShare').onclick = () => { if (origShare) origShare.click(); else { navigator.clipboard?.writeText(location.href).catch(() => {}); toast('Link Copied'); } };
      strip.querySelector('#v51ARep').onclick = () => openReportModal({});
      strip.querySelector('#v51ATt').onclick = () => { const p = document.getElementById('regPlayerContainer'), h = document.getElementById('v51TtHost'), ov = document.getElementById('v51TtOv'); if (!p || !h || !ov) return; while (p.firstChild) h.appendChild(p.firstChild); ov.classList.add('open'); };
    }
    if (!document.getElementById('v51TtOv')) {
      const ov = document.createElement('div'); ov.id = 'v51TtOv'; ov.className = 'v51-tt-ov';
      ov.innerHTML = `<div class="v51-tt-stage" id="v51TtStage"><div id="v51TtHost" style="width:100%;height:100%;"></div><div class="v51-tt-top"><strong style="font-size:13px;color:#FFF;">TIVO Live</strong><div style="display:flex;gap:6px;"><span class="v51-pill v51-pill-red" style="background:#EF4444;color:#FFF;">LIVE</span><button type="button" id="v51TtCls" class="v51-btn v51-btn-sm" style="border-radius:50%;min-height:30px;padding:0 9px;">✕</button></div></div><div class="v51-tt-rail"><button type="button" id="v51TtH" class="v51-tt-rbtn">${SVG_HEART}<span>Heart</span></button><button type="button" id="v51TtG" class="v51-tt-rbtn" style="color:#FDE047;">${SVG_GIFT}<span>Gift</span></button><button type="button" id="v51TtYt" class="v51-tt-rbtn">${SVG_TT}<span>YT View</span></button><button type="button" id="v51TtR" class="v51-tt-rbtn" style="color:#FCA5A5;">${SVG_FLAG}<span>Report</span></button></div><div class="v51-tt-bottom"><button type="button" id="v51TtQG" class="v51-btn v51-btn-gold v51-btn-sm v51-btn-block">Send Gift (Wallet / Bank Pay)</button></div></div>`;
      document.body.appendChild(ov);
      const cls = () => { const p = document.getElementById('regPlayerContainer'), h = document.getElementById('v51TtHost'); if (p && h) while (h.firstChild) p.appendChild(h.firstChild); ov.classList.remove('open'); };
      ov.querySelector('#v51TtCls').onclick = cls; ov.querySelector('#v51TtYt').onclick = cls;
      ov.querySelector('#v51TtH').onclick = () => { spawnHeart(ov.querySelector('#v51TtStage')); document.getElementById('regLikeBtn')?.click(); };
      ov.querySelector('#v51TtG').onclick = openGiftModal; ov.querySelector('#v51TtQG').onclick = openGiftModal; ov.querySelector('#v51TtR').onclick = () => openReportModal({});
    }
    const seen = new Set();
    if (typeof io === 'function') {
      try {
        const s = io(API_BASE || undefined);
        s.on('live:room-gift', (g) => {
          if (!g || !g.id || seen.has(g.id)) return; seen.add(g.id);
          const durMs = Math.max(3000, Math.min(30000, Number(g.durationSec || 6) * 1000));
          const hostBox = document.getElementById('v51TtOv')?.classList.contains('open') ? document.getElementById('v51TtStage') : stage;
          if (hostBox) {
            hostBox.querySelector('.v51-gift-banner')?.remove();
            const b = document.createElement('div'); b.className = 'v51-gift-banner'; b.style.borderColor = g.color || '#FACC15';
            b.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png?v=510')}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;" alt=""/><div style="min-width:0;flex:1;"><strong style="font-size:13px;display:block;">${esc(g.senderName)} sent <span style="color:#FACC15;">${esc(g.giftName)}</span></strong>${g.message ? `<div style="font-size:12px;">${esc(g.message)}</div>` : ''}</div>${Number(g.amountMmk || 0) > 0 ? `<span class="v51-pill v51-pill-gold">+${Number(g.amountMmk).toLocaleString()} MMK</span>` : ''}<div class="v51-gift-timer" style="width:100%;"></div>`;
            hostBox.appendChild(b);
            requestAnimationFrame(() => { const tb = b.querySelector('.v51-gift-timer'); if (tb) { tb.style.transitionDuration = `${durMs}ms`; tb.style.width = '0%'; } });
            setTimeout(() => b.remove(), durMs + 200);
          }
          spawnHeart(hostBox); speakGiftVoice(`${g.senderName || 'Viewer'} က ${g.giftName || 'Gift'} ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
        });
      } catch (_) {}
    }
    renderYouTubeVideoFeed();
  }

  async function initAdsAndCleanup() {
    if (isAdmin) return;
    try { window.checkAppUpdate = () => {}; window.checkStudioUpdate = () => {}; window.showOfficialAd = () => {}; } catch (_) {}
    document.querySelectorAll('#appUpdateModal, #studioUpdateModal, #forceUpdateOverlay, #userAppUpdateBtn, #stCheckUpdateBtn, #userStudioGuideBtn, #userStudioApkBtn, #userStudioGuideModal, #tivoOfficialAdOverlay').forEach((el) => el.remove());
    document.querySelectorAll('button, a').forEach((el) => { const tx = (el.textContent || '').trim(); if (tx.length < 180 && /Studio APK နှင့် လမ်းညွှန်|Check Studio Update|အက်ပ် အပ်ဒိတ်/i.test(tx)) el.remove(); });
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
      const d = await (await fetch(api(`/api/v51/ads?platform=${platform}&surface=${surface}`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const dayKey = `v51_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
      const count = Number(localStorage.getItem(dayKey) || 0), cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
      if (forcePreview || (count < cap && sessionStorage.getItem(`v51_tab_ad_${platform}`) !== '1')) {
        if (!forcePreview) { localStorage.setItem(dayKey, String(count + 1)); sessionStorage.setItem(`v51_tab_ad_${platform}`, '1'); }
        setTimeout(() => { if (!document.getElementById('stFsHud')?.closest('.is-fullscreen')) playGoogleStyleAd(d.ads[0], d.adSettings.autoShowInstallCardOnEnd !== false); }, 1200);
      }
    } catch (_) {}
  }

  window.TIVO_V51 = {
    VERSION, api, esc, toast, platform, surface, isNativeApp, getToken, authHdr, getLang, getLangLabel,
    applyGlobalLanguage, openLanguagePickerModal, speakGiftVoice, SVG_BLUE_TICK,
    openPlayStoreInstallSheet, playGoogleStyleAd, openBlueMarkWizard, openGiftModal, openReportModal, openAppealModal, mountBlueMarkPromoBanner,
  };

  function boot() {
    loadSeasonalTheme();
    initAdsAndCleanup();
    upgradeLiveWatch();
    setTimeout(() => {
      applyGlobalLanguage(getLang());
      fixTivoShopProfile();
      mountBlueMarkPromoBanner();
      mountWalletBankWithdraw();
    }, 350);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
