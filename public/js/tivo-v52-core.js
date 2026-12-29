(function () {
  'use strict';

  const VERSION = '64.0.0';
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

  // Universal Token Reader (scans ALL legacy & modern storage keys so Profile ID is NEVER blank!)
  function getToken() {
    if (isStudio) {
      return localStorage.getItem('tivo_studio_token') || localStorage.getItem('studio_token') || '';
    }
    try {
      const fromTcg = window.TCG?.getToken?.();
      if (fromTcg) return fromTcg;
    } catch (_) {}
    const keys = ['tcg_auth_token', 'tivo_token', 'tcg_token', 'tcg_user_token', 'tivo_user_token', 'auth_token', 'user_token', 'token'];
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v && v.length > 8) return v;
    }
    return '';
  }
  function getCachedUser() {
    try { const u = window.TCG?.getUser?.(); if (u && (u.userId || u.name)) return u; } catch (_) {}
    for (const k of ['tcg_user_profile', 'tivo_user', 'tcg_user', 'user', 'currentUser']) {
      try { const j = JSON.parse(localStorage.getItem(k) || 'null'); if (j && (j.userId || j.id || j.name)) return j; } catch (_) {}
    }
    return null;
  }
  const authHdr = () => { const tk = getToken(); return tk ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` } : { 'Content-Type': 'application/json' }; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtMMSS = (sec) => { const s = Math.max(0, Math.floor(Number(sec || 0))); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // ---------------- FULL-APP 8-LANGUAGE ENGINE (ZERO MIXED LANGUAGES ANYWHERE!) ----------------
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

  // Canonical phrase table: maps Thai / Myanmar / English variants -> target language cleanly!
  const PHRASES = {
    store:       { my: 'စတိုး', en: 'Store', th: 'ร้านค้า', zh: '商店', id: 'Toko', vi: 'Cửa hàng', ja: 'ストア', ko: '스토어' },
    wallet:      { my: 'ငွေဖြည့်', en: 'Wallet', th: 'เติมเงิน', zh: '充值', id: 'Dompet', vi: 'Ví tiền', ja: 'チャージ', ko: '충전' },
    live:        { my: 'တိုက်ရိုက်', en: 'Live', th: 'ถ่ายทอดสด', zh: '直播', id: 'Live', vi: 'Trực tiếp', ja: 'ライブ', ko: '라이브' },
    arena:       { my: 'ပြိုင်ပွဲ', en: 'Arena', th: 'อารีน่า', zh: '赛事', id: 'Arena', vi: 'Giải đấu', ja: '大会', ko: '대회' },
    profile:     { my: 'ပရိုဖိုင်', en: 'Profile', th: 'โปรไฟล์', zh: '我的', id: 'Profil', vi: 'Hồ sơ', ja: 'プロフィール', ko: '프로필' },
    themeMode:   { my: 'အလင်း / အမှောင် မုဒ်', en: 'Light / Dark Mode', th: 'โหมดหน้าจอ สว่าง / มืด', zh: '浅色 / 深色模式', id: 'Mode Terang / Gelap', vi: 'Chế độ Sáng / Tối', ja: 'ライト / ダークモード', ko: '라이트 / 다크 모드' },
    langTitle:   { my: 'ဘာသာစကား (Language)', en: 'Language', th: 'ภาษา (Language)', zh: '语言设置', id: 'Bahasa', vi: 'Ngôn ngữ', ja: '言語設定', ko: '언어 설정' },
    notifLang:   { my: 'အသိပေးချက်နှင့် ဘာသာစကား', en: 'Notifications & Language', th: 'การแจ้งเตือนและภาษา', zh: '通知与语言', id: 'Notifikasi & Bahasa', vi: 'Thông báo & Ngôn ngữ', ja: '通知と言語', ko: '알림 및 언어' },
    changePass:  { my: 'စကားဝှက် ပြောင်းလဲရန်', en: 'Change Password', th: 'เปลี่ยนรหัสผ่าน', zh: '修改密码', id: 'Ubah Kata Sandi', vi: 'Đổi mật khẩu', ja: 'パスワード変更', ko: '비밀번호 변경' },
    aboutApp:    { my: 'အက်ပ်အကြောင်း (တရားဝင်)', en: 'About App (Official)', th: 'เกี่ยวกับแอป (ระบบทางการ)', zh: '关于应用 (官方)', id: 'Tentang Aplikasi', vi: 'Về ứng dụng', ja: 'アプリ情報', ko: '앱 정보' },
    editProfile: { my: 'ပရိုဖိုင်နှင့် ဂိမ်း ID များ ပြင်ဆင်ရန်', en: 'Edit Profile & Game IDs', th: 'แก้ไขโปรไฟล์และไอดีเกม', zh: '编辑资料与游戏 ID', id: 'Edit Profil & ID Game', vi: 'Sửa hồ sơ & ID Game', ja: 'プロフィール・ゲームID編集', ko: '프로필 및 게임 ID 수정' },
    shopInstall: { my: 'TIVO SHOP ထည့်သွင်းရန်', en: 'Install TIVO SHOP App', th: 'ติดตั้งแอป TIVO SHOP', zh: '安装 TIVO SHOP 应用', id: 'Pasang TIVO SHOP', vi: 'Cài đặt TIVO SHOP', ja: 'TIVO SHOP をインストール', ko: 'TIVO SHOP 설치' },
    blueMark:    { my: 'တရားဝင် Blue Mark လျှောက်ထားရန်', en: 'Official Blue Mark Verification', th: 'สมัครยืนยันตัวตน Blue Mark', zh: '申请官方蓝标认证', id: 'Verifikasi Blue Mark Resmi', vi: 'Xác minh Blue Mark chính thức', ja: '公式ブルーマーク認証', ko: '공식 블루마크 인증' },
    supportBtn:  { my: 'အကူအညီ ဆက်သွယ်ရန်', en: 'Contact Support', th: 'ติดต่อฝ่ายบริการ', zh: '联系客服', id: 'Hubungi Dukungan', vi: 'Liên hệ hỗ trợ', ja: 'サポート連絡', ko: '고객센터 문의' },
    logoutBtn:   { my: 'အကောင့်မှ ထွက်မည်', en: 'Sign Out', th: 'ออกจากระบบ', zh: '退出登录', id: 'Keluar', vi: 'Đăng xuất', ja: 'ログアウト', ko: '로그아웃' },
    officialCh:  { my: 'တရားဝင် ဆက်သွယ်ရေးလမ်းကြောင်းများ', en: 'Official Channels', th: 'ช่องทางทางการ', zh: '官方渠道', id: 'Saluran Resmi', vi: 'Kênh chính thức', ja: '公式チャンネル', ko: '공식 채널' },
    accSettings: { my: 'အကောင့်နှင့် ဆက်တင်များ (Account & Settings)', en: 'Account & Settings', th: 'บัญชีและการตั้งค่า', zh: '账号与设置', id: 'Akun & Pengaturan', vi: 'Tài khoản & Cài đặt', ja: 'アカウントと設定', ko: '계정 및 설정' },
    topupCard:   { my: 'TIVO Card ထဲ ငွေဖြည့်သွင်းမည်', en: 'Top Up TIVO Card', th: 'เติมเงินเข้า TIVO Card', zh: 'TIVO 钱包充值', id: 'Isi Saldo TIVO Card', vi: 'Nạp tiền TIVO Card', ja: 'TIVOカードにチャージ', ko: 'TIVO 카드 충전' },
  };

  const MATCH_RULES = [
    [/^(?:โหมดหน้าจอ\s*สว่าง\s*\/\s*มืด|Light\s*\/\s*Dark\s*Mode|အလင်း\s*\/\s*အမှောင်(?:\s*မုဒ်)?|Appearance Theme)$/i, 'themeMode'],
    [/^(?:การแจ้งเตือนและภาษา|Notifications?\s*&\s*Language|အသိပေးချက်နှင့်\s*ဘာသာစကား)$/i, 'notifLang'],
    [/^(?:เปลี่ยนรหัสผ่าน|Change\s*(?:\/\s*Set\s*)?Password|စကားဝှက်\s*ပြောင်းလဲရန်)$/i, 'changePass'],
    [/^(?:เกี่ยวกับแอป.*|About App.*|အက်ပ်အကြောင်း.*)$/i, 'aboutApp'],
    [/^(?:ပရိုဖိုင်နှင့်\s*ဂိမ်း\s*ID\s*များ\s*ပြင်ဆင်ရန်|Edit Profile\s*&\s*Game IDs|แก้ไขโปรไฟล์และไอดีเกม)$/i, 'editProfile'],
    [/^(?:TIVO SHOP ထည့်သွင်းရန်|Install TIVO SHOP App|ติดตั้งแอป TIVO SHOP)$/i, 'shopInstall'],
    [/^(?:တရားဝင်\s*Blue Mark\s*လျှောက်ထားရန်|Apply for Official Blue Mark|Official Blue Mark Verification|สมัครยืนยันตัวตน Blue Mark)$/i, 'blueMark'],
    [/^(?:ติดต่อฝ่ายบริการ|Contact Support|အကူအညီ\s*ဆက်သွယ်ရန်)$/i, 'supportBtn'],
    [/^(?:ออกจากระบบ|Sign Out|Log\s*Out|အကောင့်မှ\s*ထွက်မည်)$/i, 'logoutBtn'],
    [/^(?:ช่องทางทางการ|Official Channels|တရားဝင်\s*ဆက်သွယ်.*)$/i, 'officialCh'],
    [/^(?:အကောင့်နှင့်\s*(?:စက်တင်|ဆက်တင်)များ.*|Account\s*&\s*Settings|บัญชีและการตั้งค่า)$/i, 'accSettings'],
    [/^(?:TIVO Card ထဲ ငွေဖြည့်သွင်းမည်|Top Up TIVO Card|เติมเงินเข้า TIVO Card)$/i, 'topupCard'],
    [/^(?:ဘာသာစကား\s*\(Language\)|Language|ภาษา\s*\(Language\)|Bahasa)$/i, 'langTitle'],
  ];

  const getLang = () => {
    const l = (window.TCG_I18N ? window.TCG_I18N.detectLang() : null) || localStorage.getItem('tcg_lang_manual') || localStorage.getItem('tivo_lang') || 'my';
    return LANG_LIST.some((x) => x.code === l) ? l : 'my';
  };
  const getLangLabel = (code) => (LANG_LIST.find((x) => x.code === code) || LANG_LIST[0]).label;

  function applyGlobalLanguage(langCode) {
    const code = LANG_LIST.some((x) => x.code === langCode) ? langCode : 'my';
    localStorage.setItem('tivo_lang', code);
    localStorage.setItem('tcg_lang', code);
    localStorage.setItem('studio_lang', code);
    localStorage.setItem('lang', code);
    document.documentElement.lang = code;
    if (window.TCG_I18N && typeof window.TCG_I18N.setLang === 'function') { try { window.TCG_I18N.setLang(code, false); } catch (_) {} } localStorage.setItem('tivo_studio_lang', code); localStorage.setItem('tivo_studio_lang_manual', code);

    // 1. Translate Bottom/Top Nav Labels ONLY (NEVER touch XMAS/Seasonal badge pills!)
    document.querySelectorAll('nav a, .bottom-nav a, .bnav-item, .nav-link').forEach((a) => {
      const h = (a.getAttribute('href') || '').toLowerCase();
      let key = '';
      if (h === '/' || h.endsWith('index.html')) key = 'store';
      else if (h.includes('wallet')) key = 'wallet';
      else if (h.includes('live')) key = 'live';
      else if (h.includes('arena') || h.includes('tournament')) key = 'arena';
      else if (h.includes('profile')) key = 'profile';
      if (!key) return;
      const targetTxt = PHRASES[key][code];
      // Find the text label span that is NOT a badge (ignore .xmas-badge, .season-badge, .nav-badge, .badge, .pill)
      const labelEl = Array.from(a.querySelectorAll('span, div, small')).find((el) =>
        el.children.length === 0 && !el.matches('[class*="badge" i], [class*="pill" i], [class*="xmas" i], [class*="dot" i]')
      );
      if (labelEl) labelEl.textContent = targetTxt;
      else {
        for (const n of a.childNodes) {
          if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = targetTxt; break; }
        }
      }
    });

    // 2. Walk ALL leaf text nodes across the entire page and translate every known mixed-language string cleanly!
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest('script, style, input, textarea, select')) continue;
      const raw = node.nodeValue.trim();
      if (!raw || raw.length > 90) continue;
      if (raw === 'Bahasa Indonesia' || (LANG_LIST.some((l) => l.label === raw) && parent.closest('[id*="lang" i], .menu-row, .profile-menu-item, .st-menu-item'))) {
        node.nodeValue = getLangLabel(code);
        continue;
      }
      for (const [rx, pKey] of MATCH_RULES) {
        if (rx.test(raw)) {
          node.nodeValue = PHRASES[pKey][code];
          break;
        }
      }
    }
  }

  function openLanguagePickerModal() {
    document.getElementById('v52LangModal')?.remove();
    const cur = getLang();
    const ov = document.createElement('div'); ov.id = 'v52LangModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">ဘာသာစကား ရွေးချယ်ပါ (Global 8 Languages)</strong>
        <button type="button" id="v52LgCls" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;">
        ${LANG_LIST.map((l) => `<button type="button" class="v52-btn ${l.code === cur ? 'v52-btn-primary' : ''}" data-lg="${l.code}" style="justify-content:flex-start;">${l.label}</button>`).join('')}
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v52LgCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-lg]').forEach((b) => {
      b.onclick = () => { applyGlobalLanguage(b.dataset.lg); toast(`Language: ${getLangLabel(b.dataset.lg)}`); ov.remove(); };
    });
  }

  const SVG_HEART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  const SVG_BLUE_TICK = '<span class="v52-blue-tick" title="Official Verified"><svg width="16" height="16" viewBox="0 0 24 24" fill="#38BDF8"><path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.7-1.1 3.2 1.1 3.2-3 1.7-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.7 1.1-3.2-1.1-3.2 3-1.7.9-3.3 3.4.5L12 2zm-1.2 13.4l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z"/></svg></span>';
  const SVG_THUMB = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>';
  const SVG_GIFT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/></svg>';
  const SVG_TT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
  const SVG_SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
  const SVG_FLAG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
  const SVG_PLAYSTORE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z" fill="#34A853"/><path d="M16 15.6l-3.1-3.1v-.2L16 9.2l.1.1 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1-.1-.1z" fill="#FBBC04"/><path d="M16.1 15.5L12.9 12.3 3.6 21.6c.4.4 1 .4 1.7 0l10.8-6.1z" fill="#EA4335"/><path d="M16.1 9.3L5.3 3.2C4.6 2.8 4 2.8 3.6 3.2l9.3 9.3 3.2-3.2z" fill="#4285F4"/></svg>';

  // Borderless notification (never boxed!)
  function toast(msg, ok = true) {
    document.querySelector('.v52-toast')?.remove();
    const d = document.createElement('div'); d.className = `v52-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="v52-toast-dot"></span><span>${esc(msg)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3400);
  }

  function applySeasonalTheme(th, enableBtn = true) {
    if (!th) return;
    const r = document.documentElement.style;
    r.setProperty('--v52-accent', th.accent || '#38BDF8');
    r.setProperty('--v52-accent2', th.accent2 || '#2563EB');
    r.setProperty('--v52-glow', th.glow || 'rgba(56,189,248,0.34)');
    document.body.classList.toggle('v52-seasonal-on', Boolean(enableBtn));
    document.querySelectorAll('.season-badge, .xmas-badge').forEach((el) => { if (th.badge) el.textContent = th.badge; });
  }
  async function loadSeasonalTheme() {
    try { const d = await (await fetch(api('/api/v52/theme'), { cache: 'no-store' })).json(); if (d?.ok && d.activeTheme) applySeasonalTheme(d.activeTheme, d.themeConfig?.enableSeasonalButtons !== false); } catch (_) {}
  }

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

  // ---------------- MONOTONIC 2-STAGE GOOGLE ADS (ZERO JUMPING SECONDS + STRICT ✕ EXIT) ----------------
  function trackAd(id, event) { if (id) fetch(api(`/api/v52/ads/${encodeURIComponent(id)}/track`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {}); }

  function openPlayStoreInstallSheet(ad, onDismiss) {
    if (!ad) return;
    document.getElementById('v52GpDrawerBg')?.remove();
    const bg = document.createElement('div'); bg.id = 'v52GpDrawerBg'; bg.className = 'v52-gp-drawer-bg';
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=520' : '/assets/images/tivo-logo.png?v=520');
    const hasFile = Boolean(ad.fileUrl && String(ad.fileUrl).trim()), hasWeb = Boolean(ad.ctaUrl && String(ad.ctaUrl).trim());
    bg.innerHTML = `<div class="v52-gp-drawer"><div style="width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.24);margin:10px auto 2px;"></div><div class="v52-gp-head"><img src="${esc(ico)}" class="v52-gp-ico" alt=""/><div style="min-width:0;flex:1;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><strong style="font-size:17px;color:#F8FAFC;">${esc(ad.title)}</strong><button type="button" id="v52GpSheetX" class="v52-btn v52-btn-sm" style="border-radius:50%;min-height:30px;padding:0 9px;">✕</button></div><div style="font-size:12px;color:#A8C7FA;font-weight:700;margin-top:2px;">${esc(ad.appDeveloper || 'TIVO Official')}</div><div style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#9AA0A6;margin-top:4px;">${SVG_PLAYSTORE}<span>Google Play Protect • Verified App</span></div></div></div><div class="v52-gp-meta"><div><small>Rating</small><strong>${esc(ad.appRating || '4.9')} / 5</strong></div><div><small>Category</small><strong>${esc(ad.appCategory || 'App')}</strong></div><div><small>Size</small><strong>${esc(ad.appSize || 'APK')}</strong></div></div><div class="v52-gp-foot"><div class="v52-prog-wrap"><div class="v52-prog-fill" id="v52SheetProg"></div></div>${hasFile ? `<button type="button" id="v52SheetInstall" class="v52-gp-install-btn">${esc(ad.fileLabel || 'သွင်းရန်')}</button>` : (hasWeb ? `<a href="${esc(ad.ctaUrl)}" class="v52-gp-install-btn">${esc(ad.ctaLabel || 'Open')}</a>` : '')}${hasFile && hasWeb ? `<a href="${esc(ad.ctaUrl)}" style="display:inline-block;margin-top:9px;color:#A8C7FA;font-size:12.5px;font-weight:700;text-decoration:none;">${esc(ad.ctaLabel || 'Website')}</a>` : ''}</div></div>`;
    document.body.appendChild(bg); requestAnimationFrame(() => bg.classList.add('open'));
    const close = () => { bg.classList.remove('open'); setTimeout(() => { bg.remove(); if (onDismiss) onDismiss(); }, 200); };
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    bg.querySelector('#v52GpSheetX').onclick = close;
    bg.querySelector('#v52SheetInstall')?.addEventListener('click', (e) => { trackAd(ad.id, 'click'); downloadFileWithProgress(ad.fileUrl, ad.fileName, e.currentTarget, bg.querySelector('#v52SheetProg')); });
  }

  function playGoogleStyleAd(ad, autoSheetOnEnd = true) {
    if (!ad) return;
    if (window._v52AdTimer) { clearInterval(window._v52AdTimer); window._v52AdTimer = null; }
    trackAd(ad.id, 'impression');
    document.getElementById('v52GadOv')?.remove();
    const ov = document.createElement('div'); ov.id = 'v52GadOv'; ov.className = 'v52-gad-ov';
    const isVid = ad.mediaType === 'video' && ad.mediaUrl, skipSecs = Math.max(1, Math.min(600, Number(ad.skipSeconds ?? 5)));
    const ico = ad.appIconUrl || (isStudio ? '/assets/images/studio-logo.png?v=520' : '/assets/images/tivo-logo.png?v=520');
    ov.innerHTML = `<div class="v52-gad-stage" id="v52GadStage">${isVid ? `<video src="${esc(api(ad.mediaUrl))}" autoplay muted playsinline preload="metadata"></video>` : `<img src="${esc(api(ad.mediaUrl || '/assets/images/og-banner.png?v=520'))}" alt=""/>`}</div>
      <div class="v52-gad-top"><span class="v52-gad-pill"><span class="v52-gad-badge">Ad</span><span id="v52GadTimer">${fmtMMSS(skipSecs)}</span></span><button type="button" id="v52GadSkip" class="v52-gad-skip" disabled>${fmtMMSS(skipSecs)}</button></div>
      <div class="v52-gad-bottom-bar" id="v52GadBar"><img src="${esc(ico)}" class="v52-gad-bico" alt=""/><div style="min-width:0;flex:1;"><strong style="display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ad.title)}</strong><small style="display:block;font-size:11.5px;color:#9AA0A6;">${esc(ad.appRating || '4.9')} ★ • ${esc(ad.appCategory || 'App')} • Google Play</small></div><button type="button" class="v52-gad-bcta">${esc(ad.fileLabel || 'သွင်းရန်')}</button></div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));

    let sheetOpened = false, canClose = false, lastShown = skipSecs;
    const endAt = Date.now() + skipSecs * 1000;
    const skipBtn = ov.querySelector('#v52GadSkip'), timerLbl = ov.querySelector('#v52GadTimer');
    const closeAd = () => { if (!canClose) return; clearInterval(window._v52AdTimer); window._v52AdTimer = null; ov.querySelector('video')?.pause?.(); document.getElementById('v52GpDrawerBg')?.remove(); ov.classList.remove('open'); setTimeout(() => ov.remove(), 200); };
    const triggerSheet = () => { if (sheetOpened) return; sheetOpened = true; ov.querySelector('video')?.pause?.(); openPlayStoreInstallSheet(ad, () => { sheetOpened = false; }); };
    ov.querySelector('#v52GadStage').onclick = triggerSheet;
    ov.querySelector('#v52GadBar').onclick = (e) => { e.stopPropagation(); triggerSheet(); };

    window._v52AdTimer = setInterval(() => {
      const rem = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (rem !== lastShown) {
        lastShown = rem;
        if (rem <= 0) {
          clearInterval(window._v52AdTimer); window._v52AdTimer = null;
          canClose = true; skipBtn.disabled = false;
          skipBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
          timerLbl.textContent = 'Sponsored';
          if (autoSheetOnEnd && !sheetOpened) triggerSheet();
        } else { skipBtn.textContent = fmtMMSS(rem); timerLbl.textContent = fmtMMSS(rem); }
      }
    }, 200);
    skipBtn.onclick = (e) => { e.stopPropagation(); closeAd(); };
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
  // STRICT BIOMETRIC 3-STEP BLUE MARK WIZARD:
  //   - Rejects blurry, dark, covered, or headless camera frames!
  //   - Uses native FaceDetector API (when available) + Laplacian Sharpness +
  //     Eye-Band/Head Presence + Real Left/Right Horizontal Centroid Shift!
  //   - Strictly blocks re-applying when already PENDING / ACTIVE / Trial Used!
  // =========================================================================
  async function openBlueMarkWizard() {
    if (!getToken()) return toast('Blue Mark လျှောက်ထားရန် အကောင့် အရင်ဝင်ရောက်ပါ', false);
    document.getElementById('v52BmModal')?.remove();
    let stInfo = null;
    try { const d = await (await fetch(api('/api/v52/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json(); if (d.ok) stInfo = d; } catch (_) {}

    if (stInfo?.verified) return toast(`သင့်အကောင့်သည် Blue Mark Verified ဖြစ်ပြီးသားဖြစ်ပါသည် (ကျန်ရက် ${stInfo.daysLeft || 30} ရက်)`);
    if (stInfo?.hasPending) return toast('စိစစ်နေဆဲ Blue Mark လျှောက်လွှာ ရှိနေပြီးဖြစ်၍ ထပ်မံလျှောက်ထား၍ မရပါ', false);

    const cfg = stInfo?.config || { blueMarkTrialEnabled: true, blueMarkPaidPriceMmk: 15000, blueMarkTrialDays: 30, blueMarkPaidDays: 30, blueMarkMinAge: 16, blueMarkRequireFaceScan: true, blueMarkRequireNameMatch: true };
    const freeTrialUsed = Boolean(stInfo?.freeTrialUsed);
    const trialEligible = Boolean(stInfo?.trialEligible && !freeTrialUsed);
    const regName = stInfo?.accountName || '';
    const banks = stInfo?.banks?.length ? stInfo.banks : [{ name: 'KBZPay', accountName: 'TIVO Official', accountNumber: 'Admin ထံ စစ်ဆေးပါ' }, { name: 'WavePay', accountName: 'TIVO Official', accountNumber: 'Admin ထံ စစ်ဆေးပါ' }];

    let step = 1, faceStream = null, faceRaf = null, faceScanBase64 = '', faceLivenessPassed = false, faceSharpnessScore = 0, faceYawDelta = 0;
    let planType = trialEligible ? 'trial_30d' : 'paid_wallet', slipB64 = '';
    const form = { fullName: regName, handle: '', age: '', gender: 'Male', city: '', contactEmail: stInfo?.accountEmail || '', contactPhone: stInfo?.accountPhone || '' };

    const stopCam = () => { if (faceRaf) { cancelAnimationFrame(faceRaf); faceRaf = null; } if (faceStream) { faceStream.getTracks().forEach((tr) => tr.stop()); faceStream = null; } };
    const ov = document.createElement('div'); ov.id = 'v52BmModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div><strong style="font-size:15.5px;">Blue Mark အတည်ပြုချက် (အဆင့် ၃ ဆင့်)</strong><div style="font-size:11.5px;color:#38BDF8;">${trialEligible ? `ပထမဆုံးအကြိမ် — ၁ လ (${cfg.blueMarkTrialDays || 30} ရက်) အခမဲ့ အစမ်းသုံး` : `ငွေချေ သက်တမ်းတိုး (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK)`}</div></div>
        <button type="button" id="v52BmCls" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div class="v52-steps">
        <div id="v52Sp1" class="v52-step-pill active">၁။ အကောင့်အမည်</div>
        <div id="v52Sp2" class="v52-step-pill">၂။ မျက်နှာစကန် (အစစ်)</div>
        <div id="v52Sp3" class="v52-step-pill">၃။ ${trialEligible ? '၁ လ အခမဲ့' : 'ငွေချေ'} &amp; PIN</div>
      </div>
      <div id="v52BmBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v52BmCls').onclick = () => { stopCam(); ov.remove(); };

    const renderStep = () => {
      [1, 2, 3].forEach((n) => { ov.querySelector(`#v52Sp${n}`).className = `v52-step-pill ${step === n ? 'active' : (step > n ? 'done' : '')}`; });
      const body = ov.querySelector('#v52BmBody');
      if (step === 1) {
        stopCam();
        const isMatch = !regName || form.fullName.trim().toLowerCase() === regName.toLowerCase();
        body.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;">YouTube / Social Link နှင့် မှတ်ပုံတင်ပုံ ထည့်စရာမလိုပါ။ အကောင့်ဖွင့်ထားသောအမည် (<strong>${esc(regName || 'N/A')}</strong>) နှင့် တိုက်စစ်ပါမည်။</div>
          <label class="v52-lbl">အကောင့်အမည် (ဖွင့်ထားသောအမည်နှင့် တူရမည်) *</label>
          <input id="bmNm" class="v52-input" value="${esc(form.fullName)}"/>
          <div id="bmNmLbl" style="font-size:11.5px;margin-top:4px;font-weight:800;color:${isMatch ? '#6EE7B7' : '#FCA5A5'};">${isMatch ? 'အကောင့်အမည် ကိုက်ညီပါသည်' : `အကောင့်အမည် "${esc(regName)}" နှင့် မကိုက်ညီပါ`}</div>
          <div class="v52-grid-2">
            <div><label class="v52-lbl">Handle (@username) *</label><input id="bmHd" class="v52-input" value="${esc(form.handle)}" placeholder="my_handle"/></div>
            <div><label class="v52-lbl">အသက် (${cfg.blueMarkMinAge || 16}+) *</label><input id="bmAge" type="number" min="${cfg.blueMarkMinAge || 16}" max="99" class="v52-input" value="${esc(form.age)}" placeholder="22"/></div>
          </div>
          <div class="v52-grid-2">
            <div><label class="v52-lbl">ကျား / မ</label><select id="bmGen" class="v52-select"><option value="Male" ${form.gender === 'Male' ? 'selected' : ''}>ကျား (Male)</option><option value="Female" ${form.gender === 'Female' ? 'selected' : ''}>မ (Female)</option><option value="Other" ${form.gender === 'Other' ? 'selected' : ''}>အခြား</option></select></div>
            <div><label class="v52-lbl">မြို့ / နိုင်ငံ *</label><input id="bmCity" class="v52-input" value="${esc(form.city)}" placeholder="Yangon, Myanmar"/></div>
          </div>
          <div class="v52-grid-2">
            <div><label class="v52-lbl">Email *</label><input id="bmEm" type="email" class="v52-input" value="${esc(form.contactEmail)}"/></div>
            <div><label class="v52-lbl">ဖုန်းနံပါတ် *</label><input id="bmPh" class="v52-input" value="${esc(form.contactPhone)}" placeholder="09..."/></div>
          </div>
          <button type="button" id="bmNext1" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:12px;">အဆင့် ၂ (မျက်နှာစကန် အစစ်) သို့ →</button>`;
        const nmI = body.querySelector('#bmNm'), nmL = body.querySelector('#bmNmLbl');
        nmI.oninput = () => { const ok = !regName || nmI.value.trim().toLowerCase() === regName.toLowerCase(); nmL.style.color = ok ? '#6EE7B7' : '#FCA5A5'; nmL.textContent = ok ? 'အကောင့်အမည် ကိုက်ညီပါသည်' : `အကောင့်အမည် "${regName}" နှင့် မကိုက်ညီပါ`; };
        body.querySelector('#bmNext1').onclick = () => {
          form.fullName = nmI.value.trim(); form.handle = body.querySelector('#bmHd').value.trim();
          form.age = body.querySelector('#bmAge').value.trim(); form.gender = body.querySelector('#bmGen').value;
          form.city = body.querySelector('#bmCity').value.trim(); form.contactEmail = body.querySelector('#bmEm').value.trim(); form.contactPhone = body.querySelector('#bmPh').value.trim();
          if (cfg.blueMarkRequireNameMatch && regName && form.fullName.toLowerCase() !== regName.toLowerCase()) return toast(`အကောင့်အမည် "${regName}" နှင့် တူအောင် ထည့်ပါ`, false);
          if (form.handle.length < 3 || Number(form.age) < Number(cfg.blueMarkMinAge || 16) || !form.city || !form.contactEmail.includes('@') || form.contactPhone.length < 7) return toast('အချက်အလက်အားလုံး ပြည့်စုံမှန်ကန်စွာ ထည့်ပါ', false);
          step = 2; renderStep();
        };
      } else if (step === 2) {
        body.innerHTML = `<div style="text-align:center;">
          <div style="font-size:12px;color:#CBD5E1;margin-bottom:6px;">မျက်နှာမကြည်လင်ခြင်း၊ ခေါင်းမပေါ်ခြင်း သို့မဟုတ် ပုံသေပြခြင်း လုံးဝလက်မခံပါ — ခေါင်းနှင့်မျက်နှာတစ်ခုလုံးကို စက်ဝိုင်းအလယ်၌ ကြည်လင်စွာပြပြီး ဘယ်/ညာ တကယ်လှည့်ပါ။</div>
          <div id="v52FaceRing" class="v52-face-ring ${faceLivenessPassed ? 'passed' : ''}">
            ${faceScanBase64 ? `<img src="${faceScanBase64}" alt="Face"/>` : '<video id="v52FaceVid" autoplay playsinline muted></video>'}
            <div class="v52-face-oval"></div>
          </div>
          <div id="v52FacePrompt" style="font-size:13px;font-weight:900;color:#FACC15;min-height:22px;">${faceLivenessPassed ? 'မျက်နှာကြည်လင်မှုနှင့် လှုပ်ရှားမှု ၃ ဆင့်လုံး အတည်ပြုပြီး!' : 'ကင်မရာဖွင့်၍ မျက်နှာစကန် စတင်ပါ'}</div>
          <div class="v52-motion-bar"><div id="v52MotionFill" class="v52-motion-fill" style="width:${faceLivenessPassed ? '100%' : '0%'};"></div></div>
        </div>
        <div id="v52Lc1" class="v52-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၁။ ခေါင်းနှင့် မျက်နှာကြည်လင်မှု (Clarity &amp; Head Check)</span><strong>${faceLivenessPassed ? 'PASS' : '...'}</strong></div>
        <div id="v52Lc2" class="v52-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၂။ မျက်နှာ ဘယ်ဘက်သို့ တကယ်လှည့်ပြခြင်း (Turn Left)</span><strong>${faceLivenessPassed ? 'PASS' : '...'}</strong></div>
        <div id="v52Lc3" class="v52-live-chk ${faceLivenessPassed ? 'ok' : ''}"><span>၃။ မျက်နှာ ညာဘက်သို့ လှည့်ပြပြီး ရှေ့ပြန်ကြည့်ခြင်း (Turn Right)</span><strong>${faceLivenessPassed ? 'PASS' : '...'}</strong></div>
        <button type="button" id="bmStartFace" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:8px;">${faceLivenessPassed ? 'ပြန်လည်စကန်ဖတ်မည်' : 'ကင်မရာဖွင့်၍ မျက်နှာစကန် (အစစ်) စတင်မည်'}</button>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button type="button" id="bmBack1" class="v52-btn" style="flex:1;">← နောက်သို့</button>
          <button type="button" id="bmNext2" class="v52-btn v52-btn-success" style="flex:1.5;" ${cfg.blueMarkRequireFaceScan && !faceLivenessPassed ? 'disabled' : ''}>အဆင့် ၃ သို့ →</button>
        </div>`;
        body.querySelector('#bmBack1').onclick = () => { stopCam(); step = 1; renderStep(); };
        body.querySelector('#bmNext2').onclick = () => { stopCam(); step = 3; renderStep(); };
        body.querySelector('#bmStartFace').onclick = async () => {
          faceLivenessPassed = false; faceScanBase64 = ''; faceSharpnessScore = 0; faceYawDelta = 0;
          body.querySelector('#bmNext2').disabled = true;
          const ring = body.querySelector('#v52FaceRing'), pr = body.querySelector('#v52FacePrompt'), bar = body.querySelector('#v52MotionFill');
          ring.classList.remove('passed', 'warn');
          ring.innerHTML = '<video id="v52FaceVid" autoplay playsinline muted></video><div class="v52-face-oval"></div>';
          [1, 2, 3].forEach((n) => { body.querySelector(`#v52Lc${n}`).classList.remove('ok'); body.querySelector(`#v52Lc${n} strong`).textContent = '...'; });
          const vid = ring.querySelector('#v52FaceVid');
          try {
            stopCam();
            faceStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false });
            vid.srcObject = faceStream; await vid.play().catch(() => {});

            const detector = ('FaceDetector' in window) ? new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }) : null;
            const work = document.createElement('canvas'); work.width = 96; work.height = 96;
            const wctx = work.getContext('2d', { willReadFrequently: true });

            let stage = 1, sharpFrames = 0, baseCentroidX = 48, minX = 96, maxX = 0, turnedLeft = false, turnedRight = false, holdStill = 0, lastMs = 0;
            const analyze = async (ts) => {
              if (!faceStream) return;
              if (ts - lastMs < 130) { faceRaf = requestAnimationFrame(analyze); return; }
              lastMs = ts;
              if (vid.readyState < 2) { faceRaf = requestAnimationFrame(analyze); return; }

              wctx.drawImage(vid, 0, 0, 96, 96);
              const full = wctx.getImageData(0, 0, 96, 96).data;

              // 1. Sharpness (Laplacian edge gradient inside face oval) + Brightness + Skin Centroid X
              let lumaSum = 0, edgeSum = 0, skinCount = 0, skinXSum = 0, topHeadDark = 0, roiPx = 0;
              const lumaAt = (x, y) => { const idx = (y * 96 + x) * 4; return 0.299 * full[idx] + 0.587 * full[idx + 1] + 0.114 * full[idx + 2]; };

              for (let y = 16; y < 80; y++) {
                for (let x = 22; x < 74; x++) {
                  const idx = (y * 96 + x) * 4, r = full[idx], g = full[idx + 1], b = full[idx + 2];
                  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                  lumaSum += lum; roiPx += 1;
                  // Laplacian edge sharpness check
                  const lap = Math.abs(4 * lum - lumaAt(x - 1, y) - lumaAt(x + 1, y) - lumaAt(x, y - 1) - lumaAt(x, y + 1));
                  edgeSum += lap;
                  if (r > 70 && g > 38 && b > 22 && r > g && r > b && (r - Math.min(g, b)) > 14) {
                    skinCount += 1; skinXSum += x;
                  }
                  if (y < 28 && lum < 120) topHeadDark += 1;
                }
              }
              const meanLuma = lumaSum / roiPx;
              const sharpness = edgeSum / roiPx;
              const skinRatio = skinCount / roiPx;
              const centroidX = skinCount > 30 ? (skinXSum / skinCount) : 48;

              // Native FaceDetector check when browser supports it!
              let nativeFaceOk = true;
              let nativeBox = null;
              if (detector) {
                try {
                  const faces = await detector.detect(work);
                  if (!faces || !faces.length) nativeFaceOk = false;
                  else {
                    nativeBox = faces[0].boundingBox;
                    // Reject if head/face is cut off or too small
                    if (nativeBox.width < 26 || nativeBox.height < 26 || nativeBox.y < 2) nativeFaceOk = false;
                  }
                } catch (_) {}
              }

              const headPresent = nativeFaceOk && meanLuma >= 42 && meanLuma <= 228 && sharpness >= 18 && skinRatio >= 0.20;
              if (!headPresent) {
                ring.classList.add('warn');
                pr.style.color = '#FCA5A5';
                if (meanLuma < 42) pr.textContent = 'အလင်းရောင် မှောင်နေပါသည် — အလင်းရှိရာတွင် မျက်နှာပြပါ';
                else if (sharpness < 18) pr.textContent = 'မျက်နှာ မကြည်လင်ပါ (Blurry) — ကင်မရာကို ငြိမ်ငြိမ်ထား၍ ရှင်းလင်းစွာပြပါ';
                else pr.textContent = 'ခေါင်းနှင့် မျက်နှာတစ်ခုလုံး မပေါ်သေးပါ — စက်ဝိုင်းအလယ်တွင် အပြည့်ထားပါ';
                sharpFrames = Math.max(0, sharpFrames - 1);
                faceRaf = requestAnimationFrame(analyze);
                return;
              }

              ring.classList.remove('warn');
              pr.style.color = '#FACC15';
              const trackX = nativeBox ? (nativeBox.x + nativeBox.width / 2) : centroidX;

              if (stage === 1) {
                sharpFrames += 1;
                baseCentroidX = (baseCentroidX * 0.7) + (trackX * 0.3);
                faceSharpnessScore = Math.max(faceSharpnessScore, sharpness);
                bar.style.width = `${Math.min(33, sharpFrames * 5)}%`;
                pr.textContent = `၁/၃ — ခေါင်းနှင့်မျက်နှာ ကြည်လင်မှု စစ်ဆေးနေသည် (${Math.round(sharpness)})...`;
                if (sharpFrames >= 7) {
                  body.querySelector('#v52Lc1').classList.add('ok'); body.querySelector('#v52Lc1 strong').textContent = 'PASS';
                  stage = 2; minX = baseCentroidX; maxX = baseCentroidX;
                  pr.textContent = '၂/၃ — အခု ခေါင်းကို ဘယ်ဘက်သို့ သိသိသာသာ လှည့်ပြပါ!';
                }
              } else if (stage === 2) {
                minX = Math.min(minX, trackX); maxX = Math.max(maxX, trackX);
                const leftShift = Math.abs(trackX - baseCentroidX);
                bar.style.width = `${Math.min(66, 33 + Math.round((leftShift / 4.2) * 33))}%`;
                if (leftShift >= 3.8) {
                  turnedLeft = true;
                  body.querySelector('#v52Lc2').classList.add('ok'); body.querySelector('#v52Lc2 strong').textContent = 'PASS';
                  stage = 3;
                  pr.textContent = '၃/၃ — အခု ဆန့်ကျင်ဘက်သို့ လှည့်ပြီး ရှေ့တည့်တည့် ပြန်ကြည့်ပါ!';
                }
              } else if (stage === 3) {
                minX = Math.min(minX, trackX); maxX = Math.max(maxX, trackX);
                faceYawDelta = maxX - minX;
                if (!turnedRight && faceYawDelta >= 5.2) turnedRight = true;
                if (turnedRight && Math.abs(trackX - baseCentroidX) <= 4.5 && sharpness >= 18) holdStill += 1;
                bar.style.width = `${Math.min(100, 66 + (turnedRight ? 20 : 8) + holdStill * 4)}%`;
                if (turnedRight && holdStill >= 4) {
                  const snap = document.createElement('canvas'); snap.width = 400; snap.height = 400;
                  const sctx = snap.getContext('2d'), vw = vid.videoWidth || 400, vh = vid.videoHeight || 400, sz = Math.min(vw, vh);
                  sctx.drawImage(vid, (vw - sz) / 2, (vh - sz) / 2, sz, sz, 0, 0, 400, 400);
                  faceScanBase64 = snap.toDataURL('image/jpeg', 0.86);
                  faceLivenessPassed = true;
                  stopCam();
                  body.querySelector('#v52Lc3').classList.add('ok'); body.querySelector('#v52Lc3 strong').textContent = 'PASS';
                  ring.classList.add('passed');
                  ring.innerHTML = `<img src="${faceScanBase64}" alt="Verified Face"/><div class="v52-face-oval"></div>`;
                  pr.style.color = '#6EE7B7';
                  pr.textContent = 'မျက်နှာကြည်လင်မှုနှင့် ဘယ်/ညာ စကန် ၃ ဆင့်လုံး အောင်မြင်ပါပြီ!';
                  body.querySelector('#bmNext2').disabled = false;
                  return;
                }
              }
              faceRaf = requestAnimationFrame(analyze);
            };
            faceRaf = requestAnimationFrame(analyze);
          } catch (e) { pr.style.color = '#FCA5A5'; pr.textContent = 'ကင်မရာဖွင့်ခွင့် ပေးပါ: ' + e.message; }
        };
      } else {
        body.innerHTML = trialEligible
          ? `<div class="v52-card" style="background:rgba(16,185,129,0.14);border-color:#10B981;"><strong style="font-size:14.5px;color:#6EE7B7;display:block;">၁ လ (${cfg.blueMarkTrialDays || 30} ရက်) အခမဲ့ အစမ်းသုံးပါ (0 MMK)</strong><div style="font-size:12px;color:#E2E8F0;margin-top:4px;">ပထမဆုံးအကြိမ်ဖြစ်၍ ငွေပေးချေရန်မလိုပါ။ တစ်ကြိမ်လျှောက်ပြီးပါက အခမဲ့ထပ်လျှောက်၍ မရတော့ဘဲ ၁ လပြည့်လျှင် ငွေချေသက်တမ်းတိုးစနစ် ပြောင်းသွားပါမည်။</div></div>`
          : `<div class="v52-card" style="border-color:#FACC15;"><strong style="font-size:14px;color:#FDE047;display:block;">Blue Mark သက်တမ်းတိုး ငွေပေးချေမှု (${Number(cfg.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK / ${cfg.blueMarkPaidDays || 30} ရက်)</strong><div style="font-size:12px;color:#CBD5E1;margin-top:3px;">ကိုယ်ပိုင် TIVO SHOP Wallet (လက်ကျန် ${Number(stInfo?.walletBalanceMmk || 0).toLocaleString()} MMK) သို့မဟုတ် ဘဏ်တိုက်ရိုက် ရွေးချယ်ပေးချေပါ။</div></div>
            <div class="v52-tab-row"><button type="button" class="v52-tab-btn active" data-bmp="paid_wallet">ကိုယ်ပိုင် TIVO Wallet</button><button type="button" class="v52-tab-btn" data-bmp="paid_bank">ဘဏ်တိုက်ရိုက် (KBZ/Wave/AYA)</button></div>
            <div id="v52BmBank" style="display:none;padding:10px;border-radius:10px;background:#070C17;margin-bottom:10px;"><select id="bmBankSel" class="v52-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} — ${esc(b.accountNumber)} (${esc(b.accountName)})</option>`).join('')}</select><label class="v52-lbl">Transaction ID *</label><input id="bmTxId" class="v52-input" placeholder="01234567890"/><label class="v52-lbl">ဘဏ်ပြေစာပုံ (Slip Screenshot) *</label><input id="bmSlip" type="file" accept="image/*" class="v52-input"/></div>`;
        body.innerHTML += `<label class="v52-lbl">100% Protection — ဂဏန်း ၆ လုံး Security PIN *</label><input id="bmPin" type="password" maxlength="6" class="v52-input" placeholder="246810"/><label style="display:flex;gap:8px;margin:12px 0;font-size:12px;color:#CBD5E1;cursor:pointer;"><input type="checkbox" id="bmPledge"/><span>အချက်အလက်နှင့် မျက်နှာစကန် မှန်ကန်ကြောင်း သဘောတူပါသည်။</span></label><div style="display:flex;gap:8px;"><button type="button" id="bmBack2" class="v52-btn" style="flex:1;">← နောက်သို့</button><button type="button" id="bmGo" class="v52-btn v52-btn-primary" style="flex:1.6;">${trialEligible ? '၁ လ အခမဲ့ လျှောက်မည်' : 'ငွေချေ၍ သက်တမ်းတိုးမည်'}</button></div>`;
        body.querySelector('#bmBack2').onclick = () => { step = 2; renderStep(); };
        body.querySelectorAll('[data-bmp]').forEach((b) => { b.onclick = () => { planType = b.dataset.bmp; body.querySelectorAll('[data-bmp]').forEach((x) => x.classList.toggle('active', x === b)); const bb = body.querySelector('#v52BmBank'); if (bb) bb.style.display = planType === 'paid_bank' ? 'block' : 'none'; }; });
        body.querySelector('#bmSlip')?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); });
        body.querySelector('#bmGo').onclick = async () => {
          const btn = body.querySelector('#bmGo'); btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
          try {
            const d = await (await fetch(api('/api/v52/bluemark/apply'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ ...form, age: Number(form.age), faceLivenessPassed, faceScanBase64, faceSharpnessScore, faceYawDelta, planType: trialEligible ? 'trial_30d' : planType, securityPin: body.querySelector('#bmPin').value.trim(), bankName: body.querySelector('#bmBankSel')?.value || 'KBZPay', txId: body.querySelector('#bmTxId')?.value.trim() || '', slipBase64: slipB64, pledgeAccepted: body.querySelector('#bmPledge').checked, deviceSeed: `${navigator.platform}|${screen.width}x${screen.height}` }) })).json();
            if (d.ok) { toast(d.message || 'Blue Mark လျှောက်လွှာ ပေးပို့ပြီးပါပြီ'); ov.remove(); mountBlueMarkPromoBanner(); } else toast(d.error || 'Error', false);
          } finally { btn.disabled = false; btn.textContent = trialEligible ? '၁ လ အခမဲ့ လျှောက်မည်' : 'ငွေချေ၍ သက်တမ်းတိုးမည်'; }
        };
      }
    };
    renderStep();
  }

  // ---------------- BLUE MARK 1-MONTH FREE TRIAL PROMO BANNER ----------------
  async function mountBlueMarkPromoBanner() {
    if (isAdmin || isAuthPage || isLivePage) return;
    if (!isHomePage && !isProfilePage && !isStudio) return;
    if (sessionStorage.getItem(`v52_bm_promo_x_${platform}`) === '1') return;
    try {
      const d = await (await fetch(api('/api/v52/bluemark/status'), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok || d.promoBannerEnabled === false || d.verified || d.hasPending) { document.getElementById('v52BmPromo')?.remove(); return; }
      document.getElementById('v52BmPromo')?.remove();
      const exp = Boolean(d.trialExpired);
      const card = document.createElement('div'); card.id = 'v52BmPromo'; card.className = `v52-bm-promo ${exp ? 'expired' : ''}`;
      card.innerHTML = `<div style="min-width:0;flex:1;"><strong style="display:block;font-size:13.5px;">${exp ? 'Blue Mark ၁ လ သက်တမ်းကုန်ဆုံးပြီး — ငွေချေသက်တမ်းတိုးပါ' : 'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံးကြည့်လိုက်ပါ'}</strong><small style="color:#CBD5E1;font-size:11.5px;">${exp ? `${Number(d.config?.blueMarkPaidPriceMmk || 15000).toLocaleString()} MMK • TIVO Wallet / ဘဏ်တိုက်ရိုက်` : 'အဆင့် ၃ ဆင့် (အကောင့်အမည် + မျက်နှာစကန် အစစ် + PIN)'}</small></div><div style="display:flex;gap:6px;flex-shrink:0;"><button type="button" id="v52BmGo" class="v52-btn ${exp ? 'v52-btn-gold' : 'v52-btn-primary'} v52-btn-sm">${exp ? 'သက်တမ်းတိုးမည်' : '၁ လ အခမဲ့ လျှောက်မည်'}</button><button type="button" id="v52BmX" class="v52-btn v52-btn-sm">✕</button></div>`;
      const top = document.querySelector('header, .topbar');
      if (top?.parentNode) top.parentNode.insertBefore(card, top.nextSibling); else document.body.prepend(card);
      card.querySelector('#v52BmGo').onclick = openBlueMarkWizard;
      card.querySelector('#v52BmX').onclick = () => { sessionStorage.setItem(`v52_bm_promo_x_${platform}`, '1'); card.remove(); };
    } catch (_) {}
  }

  // ---------------- GUARANTEED TIVO SHOP PROFILE HYDRATION (FIXES "Member / ID: -"!) ----------------
  async function fixTivoShopProfile() {
    if (!isProfilePage) return;
    let userObj = getCachedUser();
    if (getToken()) {
      for (const ep of ['/api/v52/me', '/api/auth/me', '/api/me']) {
        try {
          const r = await (await fetch(api(ep), { headers: authHdr(), cache: 'no-store' })).json();
          const u = r?.user || (r?.userId ? r : null);
          if (u && (u.userId || u.name)) { userObj = u; break; }
        } catch (_) {}
      }
    }
    if (userObj) {
      const uid = userObj.userId || userObj.id || userObj.uid || '';
      const uname = userObj.name || userObj.displayName || userObj.username || 'Member';
      const uemail = userObj.email || '';
      const verified = Boolean(userObj.verified || userObj.blueMark);

      // Update profile Name, ID pill & Email cleanly without touching click listeners!
      document.querySelectorAll('h1, h2, h3, strong, span, div, p, small').forEach((el) => {
        if (el.children.length > 0) return;
        const tx = el.textContent.trim();
        if (tx === 'Member' || tx === 'Guest') {
          el.innerHTML = `${esc(uname)}${verified ? SVG_BLUE_TICK : ''}`;
          if (uemail && !document.getElementById('v52ProfEmailLine')) {
            const em = document.createElement('div'); em.id = 'v52ProfEmailLine';
            em.style.cssText = 'font-size:12px;color:#94A3B8;margin-top:3px;';
            em.textContent = `${uemail}${userObj.phone ? ' • ' + userObj.phone : ''}`;
            el.parentElement?.appendChild(em);
          }
        } else if (/^ID:\s*-?$/i.test(tx) && uid) {
          el.textContent = `ID: ${uid}`;
        }
      });
    }

    // Wire Profile menu buttons cleanly (NEVER replace innerHTML of menu buttons!)
    document.querySelectorAll('button, a, .profile-menu-item, .menu-row, .list-item').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (!tx || tx.length > 180) return;
      if (/TIVO STUDIO|Live Studio APK/i.test(tx) && /APK|ဒေါင်းလုဒ်|လမ်းညွှန်|download/i.test(tx)) { el.remove(); return; }
      if (el.id !== 'v63ShopUpdBtn' && el.id !== 'opt1RowUpd' && /အက်ပ် အပ်ဒိတ်|App Update/i.test(tx)) { el.remove(); return; }
      if (el.id === 'openLanguageBtn' || (/ဘာသာစကား|Language|ภาษา/i.test(tx) && !/Push|အသိပေး|การแจ้งเตือน/i.test(tx))) {
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openLanguagePickerModal(); };
      }
      if (/Blue Mark/i.test(tx)) {
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openBlueMarkWizard(); };
      }
      if (/TIVO SHOP ထည့်သွင်းရန်|Install TIVO SHOP/i.test(tx)) {
        if (isNativeApp) el.style.display = 'none';
        else el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openPlayStoreInstallSheet({ title: 'TIVO SHOP Official App', appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: 'Shopping', appSize: '14 MB', appIconUrl: '/assets/images/tivo-logo.png?v=520', fileUrl: '/api/v48/download-shop-apk', fileName: 'TIVO-SHOP.apk', fileLabel: 'သွင်းရန်' }); };
      }
    });

    if (getToken()) {
      try {
        const st = await (await fetch(api('/api/v52/account-ban-status'), { headers: authHdr(), cache: 'no-store' })).json();
        if (st?.ok && st.banned && !document.getElementById('v52BanBanner')) {
          const b = document.createElement('div'); b.id = 'v52BanBanner'; b.className = 'v52-ban-banner';
          b.innerHTML = `<strong>အကောင့်ပိတ်ခံထားရပါသည် (${esc(st.accountId)})</strong><div style="font-size:12.5px;color:#FCA5A5;">${esc(st.reason)}</div><button type="button" class="v52-btn v52-btn-danger v52-btn-sm">အကောင့်ပိတ် အယူခံတင်မည်</button>`;
          b.querySelector('button').onclick = () => openAppealModal(st.accountId);
          (document.querySelector('main') || document.body).prepend(b);
        }
      } catch (_) {}
    }
  }

  // ---------------- YOUTUBE VIDEO FEED, LIVE WATCH, GIFTS, REPORT, APPEAL & WALLET WITHDRAW ----------------
  async function renderYouTubeVideoFeed() {
    let wrap = document.getElementById('v52VideoFeedWrap');
    if (!wrap) { wrap = document.createElement('section'); wrap.id = 'v52VideoFeedWrap'; wrap.style.cssText = 'max-width:1360px;margin:14px auto;padding:0 12px;'; (document.querySelector('main') || document.body).appendChild(wrap); }
    try {
      const d = await (await fetch(api('/api/v52/videos'), { headers: authHdr(), cache: 'no-store' })).json();
      const vids = d?.videos || [];
      wrap.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;"><strong style="font-size:15.5px;">Videos &amp; Highlights (YouTube Style)</strong></div>
      ${vids.length ? `<div class="v52-vid-grid">${vids.map((v) => `<article class="v52-vid-card" data-vid="${esc(v.id)}"><div class="v52-vid-media"><video src="${esc(api(v.videoUrl))}" poster="${esc(api(v.thumbUrl || ''))}" controls playsinline preload="metadata"></video></div><div class="v52-vid-body"><strong style="display:block;font-size:14px;">${esc(v.title)}</strong><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;"><div style="display:flex;align-items:center;gap:7px;min-width:0;"><img src="${esc(v.channelAvatar || '/assets/images/studio-logo.png?v=520')}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;" alt=""/><div style="min-width:0;"><div style="font-size:12.5px;font-weight:800;">${esc(v.channelName)}${v.channelVerified ? SVG_BLUE_TICK : ''}</div><small style="font-size:11px;color:#94A3B8;"><span class="v52-vcnt">${v.views || 0}</span> views • ${esc(v.kind.toUpperCase())}</small></div></div><div style="display:flex;gap:5px;"><button type="button" class="v52-btn v52-btn-sm v52-vh" data-id="${esc(v.id)}" style="${v.likedByMe ? 'border-color:#F43F5E;color:#FDA4AF;' : ''}">${SVG_HEART}<span class="v52-vhc">${v.likesCount || 0}</span></button><button type="button" class="v52-btn v52-btn-sm ${v.followingByMe ? 'v52-btn-success' : 'v52-btn-primary'} v52-vf" data-ch="${esc(v.ownerId)}">${v.followingByMe ? 'Following' : 'Follow'}</button></div></div></div></article>`).join('')}</div>` : '<div class="v52-card" style="text-align:center;color:#94A3B8;font-size:13px;">Creator များ Video / Highlight တင်လိုက်သည်နှင့် ဤနေရာတွင် ပေါ်လာပါမည်။</div>'}`;
      wrap.querySelectorAll('video').forEach((vd) => { vd.addEventListener('play', () => { if (vd.dataset.counted) return; vd.dataset.counted = '1'; const c = vd.closest('[data-vid]'); if (c) fetch(api(`/api/v52/videos/${encodeURIComponent(c.dataset.vid)}/view`), { method: 'POST' }).then((r) => r.json()).then((res) => { if (res.ok) c.querySelector('.v52-vcnt').textContent = String(res.views); }).catch(() => {}); }); });
      wrap.querySelectorAll('.v52-vh').forEach((b) => { b.onclick = async () => { const r = await (await fetch(api(`/api/v52/videos/${encodeURIComponent(b.dataset.id)}/heart`), { method: 'POST', headers: authHdr() })).json(); if (r.ok) { b.querySelector('.v52-vhc').textContent = String(r.likesCount); b.style.borderColor = r.liked ? '#F43F5E' : ''; } else toast(r.error || 'Login required', false); }; });
      wrap.querySelectorAll('.v52-vf').forEach((b) => { b.onclick = async () => { const r = await (await fetch(api(`/api/v52/channels/${encodeURIComponent(b.dataset.ch)}/follow`), { method: 'POST', headers: authHdr() })).json(); if (r.ok) { b.textContent = r.following ? 'Following' : 'Follow'; b.classList.toggle('v52-btn-success', r.following); b.classList.toggle('v52-btn-primary', !r.following); toast(r.following ? 'Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); } else toast(r.error || 'Login required', false); }; });
    } catch (_) {}
  }

  async function openGiftModal() {
    if (!getToken()) return toast('လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ', false);
    document.getElementById('v52GiftModal')?.remove();
    const roomId = window._tivoActiveViewerRoomId || '';
    let data = { gifts: [], gameGiftsEnabled: false, gameGifts: [], creatorGameTarget: null, banks: [] };
    try { const r = await (await fetch(api(`/api/v52/gifts/catalog?roomId=${encodeURIComponent(roomId)}`), { cache: 'no-store' })).json(); if (r.ok) data = r; } catch (_) {}
    const gifts = data.gifts || [], gameGifts = data.gameGiftsEnabled ? (data.gameGifts || []) : [];
    const banks = data.banks?.length ? data.banks : [{ name: 'KBZPay', accountNumber: '' }, { name: 'WavePay', accountNumber: '' }];
    let giftKind = 'sticker', selItem = gifts[0] || null, payMethod = 'wallet', slipB64 = '';
    const u = getCachedUser() || {};
    const ov = document.createElement('div'); ov.id = 'v52GiftModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><div><strong style="font-size:15.5px;">လက်ဆောင်ပေးပို့မည်</strong><div style="font-size:11.5px;color:#94A3B8;">TIVO Wallet: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div></div><button type="button" id="v52GCls" class="v52-btn v52-btn-sm">✕</button></div>${gameGifts.length ? `<div class="v52-tab-row"><button type="button" class="v52-tab-btn active" data-gk="sticker">စတစ်ကာ</button><button type="button" class="v52-tab-btn" data-gk="game">စိန် / UC (${esc(data.creatorGameTarget?.game || 'ID')})</button></div>` : ''}<div class="v52-tab-row"><button type="button" class="v52-tab-btn active" data-pm="wallet">TIVO Wallet</button><button type="button" class="v52-tab-btn" data-pm="bank">Bank Pay</button></div><div id="v52GGrid" class="v52-gift-grid"></div><div id="v52GBank" style="display:none;padding:10px;border-radius:10px;background:#070C17;margin-bottom:10px;"><select id="v52GBankSel" class="v52-select">${banks.map((b) => `<option value="${esc(b.name)}">${esc(b.name)} ${b.accountNumber ? '— ' + esc(b.accountNumber) : ''}</option>`).join('')}</select><label class="v52-lbl">Transaction ID *</label><input id="v52GTx" class="v52-input"/><label class="v52-lbl">ပြေစာပုံ</label><input id="v52GSlip" type="file" accept="image/*" class="v52-input"/></div><label class="v52-lbl">Live စခရင်ပေါ်ပြ + AI အသံဖတ်ပြမည့်စာ (Optional)</label><input id="v52GMsg" class="v52-input" maxlength="140" style="margin-bottom:12px;"/><button type="button" id="v52GSend" class="v52-btn v52-btn-gold v52-btn-block">လက်ဆောင် ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov);
    const draw = () => { const list = giftKind === 'game' ? gameGifts : gifts; if (!selItem || !list.some((x) => x.id === selItem.id)) selItem = list[0] || null; const gEl = ov.querySelector('#v52GGrid'); gEl.innerHTML = list.map((g) => `<button type="button" class="v52-gift-card ${selItem?.id === g.id ? 'active' : ''}" data-gid="${esc(g.id)}"><strong style="display:block;font-size:12px;color:${esc(g.color || '#FACC15')};">${esc(giftKind === 'game' ? g.title : g.labelMy)}</strong><small style="display:block;color:#E2E8F0;margin-top:2px;">${Number(g.priceMmk || 0) === 0 ? 'FREE' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small><small style="color:#94A3B8;font-size:10.5px;">${g.durationSec || 5}s</small></button>`).join(''); gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selItem = list.find((x) => x.id === b.dataset.gid); draw(); }; }); };
    draw();
    ov.querySelector('#v52GCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-gk]').forEach((b) => { b.onclick = () => { giftKind = b.dataset.gk; ov.querySelectorAll('[data-gk]').forEach((x) => x.classList.toggle('active', x === b)); draw(); }; });
    ov.querySelectorAll('[data-pm]').forEach((b) => { b.onclick = () => { payMethod = b.dataset.pm; ov.querySelectorAll('[data-pm]').forEach((x) => x.classList.toggle('active', x === b)); ov.querySelector('#v52GBank').style.display = payMethod === 'bank' ? 'block' : 'none'; }; });
    ov.querySelector('#v52GSlip').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f); };
    ov.querySelector('#v52GSend').onclick = async () => {
      if (!selItem) return; const btn = ov.querySelector('#v52GSend'); btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
      try { const d = await (await fetch(api('/api/v52/live/gift'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId, giftKind, giftId: selItem.id, message: ov.querySelector('#v52GMsg').value.trim(), paymentMethod: payMethod, bankName: ov.querySelector('#v52GBankSel').value, txId: ov.querySelector('#v52GTx').value.trim(), slipBase64: slipB64 }) })).json(); if (d.ok) { toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false); }
      finally { btn.disabled = false; btn.textContent = 'လက်ဆောင် ပေးပို့မည်'; }
    };
  }

  function openReportModal(info = {}) {
    document.getElementById('v52RepModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v52RepModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>တိုင်ကြားမည်</strong><button type="button" id="v52RCls" class="v52-btn v52-btn-sm">✕</button></div><select id="v52RCat" class="v52-select"><option value="လိမ်လည်မှု / ငွေကြေးမသမာမှု">လိမ်လည်မှု / ငွေကြေးမသမာမှု</option><option value="ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု">ဆဲဆိုရိုင်းစိုင်းမှု / နှောင့်ယှက်မှု</option><option value="မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို">မသင့်လျော်သော ရုပ်ပုံ/ဗီဒီယို</option><option value="အခြားအကြောင်းအရင်း">အခြားအကြောင်းအရင်း</option></select><label class="v52-lbl">ကိုယ်တိုင် အသေးစိတ် ရေးသားရန် *</label><textarea id="v52RTxt" class="v52-textarea" rows="3"></textarea><button type="button" id="v52RSend" class="v52-btn v52-btn-danger v52-btn-block" style="margin-top:12px;">ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov); ov.querySelector('#v52RCls').onclick = () => ov.remove();
    ov.querySelector('#v52RSend').onclick = async () => { const d = await (await fetch(api('/api/v52/reports'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ roomId: info.roomId || window._tivoActiveViewerRoomId || '', roomTitle: document.getElementById('regLiveTitle')?.textContent || 'Live', targetName: document.getElementById('regChannelName')?.textContent || '', category: ov.querySelector('#v52RCat').value, customText: ov.querySelector('#v52RTxt').value.trim() }) })).json(); if (d.ok) { toast('တိုင်ကြားချက် ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false); };
  }

  function openAppealModal(prefillId = '') {
    document.getElementById('v52AplModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v52AplModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>အကောင့်ပိတ် အယူခံတင်မည်</strong><button type="button" id="v52ACls" class="v52-btn v52-btn-sm">✕</button></div><label class="v52-lbl">အကောင့် ID *</label><input id="v52AId" class="v52-input" value="${esc(prefillId)}"/><label class="v52-lbl">Email / ဖုန်း *</label><input id="v52ACon" class="v52-input"/><label class="v52-lbl">အယူခံစာ *</label><textarea id="v52AMsg" class="v52-textarea" rows="3"></textarea><button type="button" id="v52ASend" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:12px;">ပေးပို့မည်</button></div>`;
    document.body.appendChild(ov); ov.querySelector('#v52ACls').onclick = () => ov.remove();
    ov.querySelector('#v52ASend').onclick = async () => { const d = await (await fetch(api('/api/v52/appeals'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ accountId: ov.querySelector('#v52AId').value.trim(), contact: ov.querySelector('#v52ACon').value.trim(), message: ov.querySelector('#v52AMsg').value.trim() }) })).json(); if (d.ok) { toast(d.message || 'အယူခံစာ ပေးပို့ပြီးပါပြီ'); ov.remove(); } else toast(d.error || 'Error', false); };
  }

  async function mountWalletBankWithdraw() {
    if (!isWalletPage || !getToken() || document.getElementById('v52WalletWdCard')) return;
    try {
      const d = await (await fetch(api('/api/v52/wallet/withdrawals'), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok || d.permissions?.shopBankWithdrawEnabled === false) return;
      const p = d.permissions || {}, list = d.withdrawals || [], host = document.querySelector('main, .page-wrap, .container') || document.body;
      const box = document.createElement('section'); box.id = 'v52WalletWdCard'; box.className = 'v52-wallet-wd-card';
      box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;"><div><strong style="font-size:15.5px;display:block;">TIVO SHOP Wallet မှ ကိုယ်ပိုင်ဘဏ်သို့ ငွေထုတ်ယူမည်</strong><small style="color:#94A3B8;font-size:12px;">လက်ကျန်: ${Number(d.walletBalanceMmk || 0).toLocaleString()} MMK</small></div><span class="v52-pill v52-pill-gold">အနည်းဆုံး ${Number(p.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${p.withdrawFeePercent ?? 5}%</span></div>
      <div class="v52-grid-2"><input id="v52WAmt" type="number" class="v52-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/><select id="v52WBk" class="v52-select"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select><input id="v52WNm" class="v52-input" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/><input id="v52WNo" class="v52-input" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/></div>
      <button type="button" id="v52WGo" class="v52-btn v52-btn-success v52-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
      ${list.length ? `<div style="margin-top:10px;font-size:12px;">${list.slice(0, 8).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${esc(w.bankName)} (${esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} MMK</span><strong>${esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
      host.appendChild(box);
      box.querySelector('#v52WGo').onclick = async () => { const r = await (await fetch(api('/api/v52/wallet/withdraw'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ amountMmk: Number(box.querySelector('#v52WAmt').value || 0), bankName: box.querySelector('#v52WBk').value, accountName: box.querySelector('#v52WNm').value.trim(), accountNumber: box.querySelector('#v52WNo').value.trim() }) })).json(); if (r.ok) { toast(r.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); box.remove(); mountWalletBankWithdraw(); } else toast(r.error || 'Error', false); };
    } catch (_) {}
  }

  function upgradeLiveWatch() {
    if (!isLivePage) return;
    document.body.classList.add('v52-live-page');
    document.querySelectorAll('#regReportBtn').forEach((el) => el.remove());
    const stage = document.getElementById('regVideoStage');
    const spawnHeart = (box, x, y) => { const tg = box || stage; if (!tg) return; const sp = document.createElement('span'); sp.className = 'v52-heart-burst'; sp.innerHTML = SVG_HEART; sp.style.left = `${x ?? (tg.clientWidth - 44)}px`; sp.style.top = `${y ?? (tg.clientHeight - 44)}px`; tg.appendChild(sp); setTimeout(() => sp.remove(), 980); };
    let lastTap = 0;
    if (stage && !stage.dataset.v52Tap) { stage.dataset.v52Tap = '1'; stage.addEventListener('click', (ev) => { if (ev.target.closest('button, a, input, form')) return; const now = Date.now(); if (now - lastTap < 360) { const r = stage.getBoundingClientRect(); spawnHeart(stage, ev.clientX - r.left, ev.clientY - r.top); document.getElementById('regLikeBtn')?.click(); } lastTap = now; }); }
    const strip = document.querySelector('.yt-action-strip');
    if (strip && !strip.dataset.v52Built) {
      strip.dataset.v52Built = '1';
      const origLike = document.getElementById('regLikeBtn'), origShare = document.getElementById('regShareBtn');
      strip.innerHTML = `<button type="button" id="v52ALike" class="yt-act-pill">${SVG_THUMB}<span>Like</span></button><button type="button" id="regOpenGiftBtn" class="yt-act-pill">${SVG_GIFT}<span>Send Gift</span></button><button type="button" id="v52ATt" class="yt-act-pill">${SVG_TT}<span>TikTok View</span></button><button type="button" id="v52AShare" class="yt-act-pill">${SVG_SHARE}<span>Share</span></button><button type="button" id="v52ARep" class="yt-act-pill" style="color:#FCA5A5;">${SVG_FLAG}<span>Report</span></button>`;
      strip.querySelector('#v52ALike').onclick = () => { spawnHeart(stage); origLike?.click(); toast('Like ပေးပြီးပါပြီ'); };
      strip.querySelector('#regOpenGiftBtn').onclick = openGiftModal;
      strip.querySelector('#v52AShare').onclick = () => { if (origShare) origShare.click(); else { navigator.clipboard?.writeText(location.href).catch(() => {}); toast('Link Copied'); } };
      strip.querySelector('#v52ARep').onclick = () => openReportModal({});
      strip.querySelector('#v52ATt').onclick = () => { const p = document.getElementById('regPlayerContainer'), h = document.getElementById('v52TtHost'), ov = document.getElementById('v52TtOv'); if (!p || !h || !ov) return; while (p.firstChild) h.appendChild(p.firstChild); ov.classList.add('open'); };
    }
    if (!document.getElementById('v52TtOv')) {
      const ov = document.createElement('div'); ov.id = 'v52TtOv'; ov.className = 'v52-tt-ov';
      ov.innerHTML = `<div class="v52-tt-stage" id="v52TtStage"><div id="v52TtHost" style="width:100%;height:100%;"></div><div class="v52-tt-top"><strong style="font-size:13px;color:#FFF;">TIVO Live</strong><div style="display:flex;gap:6px;"><span class="v52-pill v52-pill-red" style="background:#EF4444;color:#FFF;">LIVE</span><button type="button" id="v52TtCls" class="v52-btn v52-btn-sm" style="border-radius:50%;min-height:30px;padding:0 9px;">✕</button></div></div><div class="v52-tt-rail"><button type="button" id="v52TtH" class="v52-tt-rbtn">${SVG_HEART}<span>Heart</span></button><button type="button" id="v52TtG" class="v52-tt-rbtn" style="color:#FDE047;">${SVG_GIFT}<span>Gift</span></button><button type="button" id="v52TtYt" class="v52-tt-rbtn">${SVG_TT}<span>YT View</span></button><button type="button" id="v52TtR" class="v52-tt-rbtn" style="color:#FCA5A5;">${SVG_FLAG}<span>Report</span></button></div><div class="v52-tt-bottom"><button type="button" id="v52TtQG" class="v52-btn v52-btn-gold v52-btn-sm v52-btn-block">Send Gift (Wallet / Bank Pay)</button></div></div>`;
      document.body.appendChild(ov);
      const cls = () => { const p = document.getElementById('regPlayerContainer'), h = document.getElementById('v52TtHost'); if (p && h) while (h.firstChild) p.appendChild(h.firstChild); ov.classList.remove('open'); };
      ov.querySelector('#v52TtCls').onclick = cls; ov.querySelector('#v52TtYt').onclick = cls;
      ov.querySelector('#v52TtH').onclick = () => { spawnHeart(ov.querySelector('#v52TtStage')); document.getElementById('regLikeBtn')?.click(); };
      ov.querySelector('#v52TtG').onclick = openGiftModal; ov.querySelector('#v52TtQG').onclick = openGiftModal; ov.querySelector('#v52TtR').onclick = () => openReportModal({});
    }
    const seen = new Set();
    if (typeof io === 'function') {
      try {
        const s = io(API_BASE || undefined);
        s.on('live:room-gift', (g) => {
          if (!g || !g.id || seen.has(g.id)) return; seen.add(g.id);
          const durMs = Math.max(3000, Math.min(30000, Number(g.durationSec || 6) * 1000));
          const hostBox = document.getElementById('v52TtOv')?.classList.contains('open') ? document.getElementById('v52TtStage') : stage;
          if (hostBox) {
            hostBox.querySelector('.v52-gift-banner')?.remove();
            const b = document.createElement('div'); b.className = 'v52-gift-banner'; b.style.borderColor = g.color || '#FACC15';
            b.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png?v=520')}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;" alt=""/><div style="min-width:0;flex:1;"><strong style="font-size:13px;display:block;">${esc(g.senderName)} sent <span style="color:#FACC15;">${esc(g.giftName)}</span></strong>${g.message ? `<div style="font-size:12px;">${esc(g.message)}</div>` : ''}</div>${Number(g.amountMmk || 0) > 0 ? `<span class="v52-pill v52-pill-gold">+${Number(g.amountMmk).toLocaleString()} MMK</span>` : ''}<div class="v52-gift-timer" style="width:100%;"></div>`;
            hostBox.appendChild(b);
            requestAnimationFrame(() => { const tb = b.querySelector('.v52-gift-timer'); if (tb) { tb.style.transitionDuration = `${durMs}ms`; tb.style.width = '0%'; } });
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
    document.querySelectorAll('button, a').forEach((el) => { const tx = (el.textContent || '').trim(); if (el.id !== 'v63ShopUpdBtn' && el.id !== 'opt1RowUpd' && tx.length < 180 && /Studio APK နှင့် လမ်းညွှန်|Check Studio Update|အက်ပ် အပ်ဒိတ်/i.test(tx)) el.remove(); });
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
      const d = await (await fetch(api(`/api/v52/ads?platform=${platform}&surface=${surface}`), { cache: 'no-store' })).json();
      if (!d?.ok || !d.adSettings?.enabled || !Array.isArray(d.ads) || !d.ads.length) return;
      const dayKey = `v52_ad_cap_${platform}_${new Date().toISOString().slice(0, 10)}`;
      const count = Number(localStorage.getItem(dayKey) || 0), cap = Math.max(1, Number(d.adSettings.dailyLimit || 2));
      if (forcePreview || (count < cap && sessionStorage.getItem(`v52_tab_ad_${platform}`) !== '1')) {
        if (!forcePreview) { localStorage.setItem(dayKey, String(count + 1)); sessionStorage.setItem(`v52_tab_ad_${platform}`, '1'); }
        setTimeout(() => { if (!document.getElementById('stFsHud')?.closest('.is-fullscreen')) playGoogleStyleAd(d.ads[0], d.adSettings.autoShowInstallCardOnEnd !== false); }, 1200);
      }
    } catch (_) {}
  }

  window.TIVO_V52 = {
    VERSION, api, esc, toast, platform, surface, isNativeApp, getToken, getCachedUser, authHdr, getLang, getLangLabel,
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
    }, 300);
    // Second pass after async legacy scripts finish rendering
    setTimeout(() => {
      applyGlobalLanguage(getLang());
      fixTivoShopProfile();
    }, 1100);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // === V54_COMPLETE_SUBTITLE_I18N ===
  const V54_FULL_DICT = [
    [/^အမည်၊\s*ဖုန်း၊\s*MLBB\s*\/\s*PUBG\s*\/\s*Free Fire ID$/i, { my: 'အမည်၊ ဖုန်း၊ MLBB / PUBG / Free Fire ID', en: 'Name, Phone, MLBB / PUBG / Free Fire ID', th: 'ชื่อ, เบอร์โทร, ไอดีเกม MLBB / PUBG / Free Fire', zh: '姓名、电话、MLBB / PUBG / Free Fire ID' }],
    [/^အမှောင်\s*\(Dark Blue\)$/i, { my: 'အမှောင် (Dark Blue)', en: 'Dark Blue Mode', th: 'โหมดมืด (Dark Blue)', zh: '深蓝深色模式' }],
    [/^အလင်း\s*\(Light\)$/i, { my: 'အလင်း (Light)', en: 'Light Mode', th: 'โหมดสว่าง (Light)', zh: '浅色模式' }],
    [/^ရွှေရောင်\s*\(Gold\)$/i, { my: 'ရွှေရောင် (Gold)', en: 'Gold Mode', th: 'โหมดสีทอง (Gold)', zh: '尊享金色模式' }],
    [/^Background Push.*$/i, { my: 'Background Push • အော်ဒါ • Live • ပြိုင်ပွဲ', en: 'Background Push • Orders • Live • Arena', th: 'แจ้งเตือนพื้นหลัง • ออเดอร์ • ไลฟ์ • ทัวร์นาเมนต์', zh: '后台推送 • 订单 • 直播 • 赛事' }],
    [/^အကောင့်လုံခြုံရေး\s*စကားဝှက်.*$/i, { my: 'အကောင့်လုံခြုံရေး စကားဝှက်အသစ် သတ်မှတ်ရန်', en: 'Update your account security password', th: 'ตั้งรหัสผ่านความปลอดภัยบัญชีใหม่', zh: '设置新的账号安全密码' }],
    [/^ဖုန်းထဲ\s*ထည့်သွင်းခြင်းနှင့်\s*APK\s*ဒေါင်းလုဒ်$/i, { my: 'ဖုန်းထဲ ထည့်သွင်းခြင်းနှင့် APK ဒေါင်းလုဒ်', en: 'Install directly on phone & APK download', th: 'ติดตั้งลงมือถือโดยตรงและดาวน์โหลด APK', zh: '手机直接安装与 APK 下载' }],
    [/^၁ လ အခမဲ့ အစမ်းသုံး.*Zero-ID\)$/i, { my: '၁ လ အခမဲ့ အစမ်းသုံး • မျက်နှာစကန် ၃ ဆင့် (Zero-ID)', en: '1-Month Free Trial • 3-Step Face Scan (Zero-ID)', th: 'ทดลองใช้ฟรี 1 เดือน • สแกนใบหน้า 3 ขั้นตอน', zh: '首月免费试用 • 3步人脸活体认证' }],
    [/^Channel အမည်၊\s*ဖုန်းနံပါတ်.*$/i, { my: 'Channel အမည်၊ ဖုန်းနံပါတ်၊ Game ID၊ Studio Bio', en: 'Channel Name, Phone, Game ID & Studio Bio', th: 'ชื่อช่อง, เบอร์โทร, Game ID และคำอธิบาย', zh: '频道名称、电话、游戏ID与简介' }],
    [/^Live အရည်အသွေးနှင့်\s*ထုတ်လွှင့်မှု\s*Setting$/i, { my: 'Live အရည်အသွေးနှင့် ထုတ်လွှင့်မှု Setting', en: 'Stream Quality & Broadcast Settings', th: 'ตั้งค่าความชัดและระบบถ่ายทอดสด', zh: '直播画质与推流设置' }],
    [/^စာ၊\s*ပုံ၊\s*Website Link.*$/i, { my: 'စာ၊ ပုံ၊ Website Link နှင့် အသံဖြင့် အကူအညီရယူရန်', en: 'Get help via text, image, link & voice', th: 'รับความช่วยเหลือด้วยข้อความ รูปภาพ ลิงก์ และเสียง', zh: '支持文字、图片、链接与语音助手' }],
    [/^TIVO STUDIO Web App ထည့်မည်$/i, { my: 'TIVO STUDIO Web App ထည့်မည်', en: 'Add TIVO STUDIO Web App', th: 'เพิ่ม TIVO STUDIO Web App', zh: '添加 TIVO STUDIO 网页应用' }],
    [/^ဖုန်း Home Screen ပေါ်.*$/i, { my: 'ဖုန်း Home Screen ပေါ် တိုက်ရိုက်ထည့်သွင်းရန်', en: 'Add shortcut directly to phone home screen', th: 'เพิ่มลงหน้าจอหลักมือถือโดยตรง', zh: '直接添加到手机主屏幕' }],
    [/^TIVO-STUDIO\.apk ဒေါင်းလုဒ်$/i, { my: 'TIVO-STUDIO.apk ဒေါင်းလုဒ်', en: 'Download TIVO-STUDIO.apk', th: 'ดาวน์โหลด TIVO-STUDIO.apk', zh: '下载 TIVO-STUDIO.apk' }],
    [/^လမ်းညွှန်များနှင့်\s*Support Team.*$/i, { my: 'လမ်းညွှန်များနှင့် Support Team ဆက်သွယ်ရန်', en: 'Guides & Contact Support Team', th: 'คู่มือการใช้งานและติดต่อทีมงาน', zh: '使用指南与联系客服团队' }],
    [/^TIVO STUDIO အကြောင်း.*$/i, { my: 'TIVO STUDIO အကြောင်း (Official About)', en: 'About TIVO STUDIO (Official)', th: 'เกี่ยวกับ TIVO STUDIO (ทางการ)', zh: '关于 TIVO STUDIO (官方)' }],
    [/^လက်ရှိ Studio Session ပိတ်မည်$/i, { my: 'လက်ရှိ Studio Session ပိတ်မည်', en: 'End current Studio session', th: 'ออกจากระบบ Studio ปัจจุบัน', zh: '退出当前 Studio 会话' }],
    [/^Video \/ Highlight တင်$/i, { my: 'Video / Highlight တင်', en: 'Upload Video / Highlight', th: 'อัปโหลดวิดีโอ / ไฮไลท์', zh: '上传视频 / 精彩集锦' }],
    [/^လက်ဆောင်လဲ & ဘဏ်ထုတ်$/i, { my: 'လက်ဆောင်လဲ & ဘဏ်ထုတ်', en: 'Gift Exchange & Bank Cashout', th: 'แลกของขวัญ & ถอนเข้าธนาคาร', zh: '礼物兑换与银行提现' }],
    [/^TIVO SHOP ချိတ်ရန်$/i, { my: 'TIVO SHOP ချိတ်ရန်', en: 'Link TIVO SHOP', th: 'เชื่อมต่อ TIVO SHOP', zh: '绑定 TIVO SHOP' }],
    [/^စောင့်ကြည့်သူ$/i, { my: 'စောင့်ကြည့်သူ', en: 'Followers', th: 'ผู้ติดตาม', zh: '粉丝' }],
    [/^စောင့်နေသူ$/i, { my: 'စောင့်နေသူ', en: 'Following', th: 'กำลังติดตาม', zh: '关注中' }],
    [/^စခရင်ပေါ်ပြမည့် ပုံ \/ Banner$/i, { my: 'စခရင်ပေါ်ပြမည့် ပုံ / Banner', en: 'On-Screen Banner / Sponsor Image', th: 'แบนเนอร์ / โลโก้บนหน้าจอ', zh: '屏幕横幅 / 赞助商图片' }],
    [/^စခရင်ပေါ်ပြမည့် စာသား \/ Ticker$/i, { my: 'စခရင်ပေါ်ပြမည့် စာသား / Ticker', en: 'Scrolling Ticker Text', th: 'ข้อความวิ่งบนหน้าจอ (Ticker)', zh: '屏幕滚动字幕' }],
    [/^Logo တင်မည်$/i, { my: 'Logo တင်မည်', en: 'Upload Logo', th: 'อัปโหลดโลโก้', zh: '上传徽标' }],
    [/^Blue Mark ၁ လ အခမဲ့ အစမ်းသုံးကြည့်လိုက်ပါ$/i, { my: 'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံးကြည့်လိုက်ပါ', en: 'Try Blue Mark Free for 1 Month', th: 'ทดลองใช้ Blue Mark ฟรี 1 เดือน', zh: '免费试用 1 个月官方蓝标' }],
    [/^၁ လ အခမဲ့ လျှောက်မည်$/i, { my: '၁ လ အခမဲ့ လျှောက်မည်', en: 'Start 1-Month Free', th: 'สมัครฟรี 1 เดือน', zh: '免费申请1个月' }],
  ];
  function translateAllSubtitlesV54() {
    const code = getLang();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const p = n.parentElement;
      if (!p || p.closest('script, style, input, textarea, select')) continue;
      const raw = n.nodeValue.trim();
      if (!raw || raw.length > 140) continue;
      for (const [rx, map] of V54_FULL_DICT) {
        if (rx.test(raw)) {
          const out = map[code] || map.en || map.my;
          if (out && n.nodeValue.trim() !== out) n.nodeValue = out;
          break;
        }
      }
    }
  }
  window.addEventListener('tivo:langchange', () => setTimeout(translateAllSubtitlesV54, 120));
  const _origApplyLang = window.TIVO_V52.applyGlobalLanguage;
  window.TIVO_V52.applyGlobalLanguage = function (c) { _origApplyLang(c); setTimeout(translateAllSubtitlesV54, 60); };
  setTimeout(translateAllSubtitlesV54, 450);
  setTimeout(translateAllSubtitlesV54, 1400);
})();
