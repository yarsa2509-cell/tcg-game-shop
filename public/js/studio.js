(function () {
  if (new URLSearchParams(location.search).has('reset_cache')) {
    (async () => {
      try {
        if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); }
        if ('serviceWorker' in navigator) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map((r) => r.unregister())); }
      } catch (_) {}
      const u = new URL(location.href); u.searchParams.delete('reset_cache'); u.searchParams.set('_supd', String(Date.now()));
      location.replace(u.toString());
    })();
  }
})();
(function () {
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => `${API_BASE}${p}`;
  const socket = io(API_BASE || undefined);
  const qs = new URLSearchParams(location.search);

  let userToken = localStorage.getItem('tivo_studio_token') || '';
  let streamerKey = qs.get('key') || sessionStorage.getItem('tivo_streamer_key') || '';
  if (qs.get('key')) { streamerKey = qs.get('key').trim().toUpperCase(); sessionStorage.setItem('tivo_streamer_key', streamerKey); }
  const apkTokParam = qs.get('apk_token');
  if (apkTokParam && apkTokParam.length >= 16) { userToken = apkTokParam; localStorage.setItem('tivo_studio_token', userToken); history.replaceState({}, '', location.pathname); }
  const pairParam = qs.get('pair') || '';

  const BLUE_TICK_SVG = '<span class="st-blue-tick" title="Verified Member"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-.9 3.1.9 3.1-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6.9-3.1-.9-3.1 2.8-1.6.9-3.1 3.2.3L12 2zm-1.2 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.8-1.8-1.4 1.4 3.2 3.2z"/></svg></span>';
  const CREATOR_TICK_SVG = '<span class="st-creator-tick" title="TIVO STUDIO Official Creator"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8l2.5 2.4 3.4-.5.9 3.3 3 1.7-1 3.3 1 3.3-3 1.7-.9 3.3-3.4-.5L12 22.2l-2.5-2.4-3.4.5-.9-3.3-3-1.7 1-3.3-1-3.3 3-1.7.9-3.3 3.4.5L12 1.8z"/><path fill="#070B14" d="M10.8 15.6l-3-3 1.3-1.3 1.7 1.7 4.1-4.1 1.3 1.3-5.4 5.4z"/></svg></span>';
  const ICO_PIN = '<svg class="st-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
  const ICO_DEL = '<svg class="st-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const ICO_OK = '<svg class="st-ico-sm" style="color:#10B981;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg>';
  const ICO_NO = '<svg class="st-ico-sm" style="color:#EF4444;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const getDeviceLabel = () => (window.TivoAndroid ? 'Studio Android APK' : (/Android|iPhone|iPad/i.test(navigator.userAgent) ? (window.innerWidth >= 700 ? 'Tablet Web' : 'Mobile Web') : 'Desktop Web'));
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-studio-version': getStudioVer(), 'x-studio-device': getDeviceLabel(), ...(streamerKey ? { 'x-streamer-key': streamerKey } : {}), ...(userToken ? { Authorization: `Bearer ${userToken}`, 'x-studio-token': userToken } : {}) });

  function showBanner(msg, ok = true, targetId = 'stBanner') {
    const el = document.getElementById(targetId) || document.getElementById('stBanner');
    if (!el) return;
    el.textContent = String(msg || '');
    el.className = `st-toast-bar show ${ok ? '' : 'err'}`.trim();
    clearTimeout(el._tmr);
    el._tmr = setTimeout(() => { el.classList.remove('show'); }, 4500);
  }
  function fileToB64(blob) { return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(''); r.readAsDataURL(blob); }); }
  function compressLogoToDataUrl(file, maxDim = 256) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          const sc = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          c.width = Math.max(64, Math.round((img.width || maxDim) * sc));
          c.height = Math.max(64, Math.round((img.height || maxDim) * sc));
          const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, c.width, c.height); resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => resolve(String(reader.result || ''));
        img.src = reader.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  const THEMES = ['blue', 'gold', 'light'];
  const THEME_LABELS = { blue: 'Blue Dark', gold: 'Gold', light: 'Light' };
  let studioTheme = localStorage.getItem('tivo_studio_theme') || localStorage.getItem('tivo_theme') || 'blue';
  function applyStudioTheme(t) {
    studioTheme = THEMES.includes(t) ? t : 'blue';
    localStorage.setItem('tivo_studio_theme', studioTheme);
    document.documentElement.setAttribute('data-theme', studioTheme);
    const gl = document.getElementById('stGateThemeLbl'); if (gl) gl.textContent = studioTheme === 'gold' ? 'Gold' : (studioTheme === 'light' ? 'Light' : 'Blue');
    const ps = document.getElementById('stThemeSubLbl'); if (ps) ps.textContent = THEME_LABELS[studioTheme];
  }
  applyStudioTheme(studioTheme);
  function openThemeScreen() {
    document.querySelectorAll('[data-st-theme]').forEach((b) => b.classList.toggle('active', b.dataset.stTheme === studioTheme));
    openModal('stThemeModal');
  }
  document.querySelectorAll('[data-st-theme]').forEach((b) => {
    b.addEventListener('click', () => {
      applyStudioTheme(b.dataset.stTheme);
      document.querySelectorAll('[data-st-theme]').forEach((x) => x.classList.toggle('active', x === b));
      closeModal('stThemeModal');
      showBanner(`Theme: ${THEME_LABELS[studioTheme]}`);
    });
  });
  document.getElementById('stGateThemeBtn')?.addEventListener('click', openThemeScreen);
  document.getElementById('stThemeCycleBtn')?.addEventListener('click', openThemeScreen);
  document.getElementById('stOpenThemeBtn')?.addEventListener('click', openThemeScreen);

  const ST_DICT = {
    my: { lang_lbl: 'မြန်မာ (Myanmar)', lang_short: 'မြန်မာ', back_live: 'Live', gate_sub: 'TIVO SHOP အကောင့်၊ Google (Gmail) သို့မဟုတ် Email/Password ဖြင့် Creator Live Studio သို့ ဝင်ရောက်ပါ', btn_tivo_login: 'TIVO SHOP အကောင့်ဖြင့် ဝင်မည်', btn_google_login: 'Google (Gmail) ဖြင့် ဆက်လုပ်ရန်', or_email: 'သို့မဟုတ် Email နှင့် Password', auth_tab_in: 'အကောင့်ဝင်မည်', auth_tab_up: 'အကောင့်သစ်ဖွင့်မည်', lbl_ch_name: 'Channel / Creator အမည် *', lbl_phone: 'ဖုန်းနံပါတ်', lbl_email: 'Gmail / Email လိပ်စာ *', lbl_pass: 'Password *', lbl_pass2: 'Password အတည်ပြုပါ *', btn_email_in: 'Email ဖြင့် Studio ဝင်မည်', btn_email_up: 'အကောင့်သစ်ဖွင့်ပြီး Studio ဝင်မည်', caster_opt_lbl: 'Caster Key သို့မဟုတ် Phone 2 ချိတ်ဆက်ရန်', btn_key_go: 'ဝင်မည်', btn_p2_go: 'ချိတ်မည်', nav_broadcast: 'Live', nav_sources: 'Sources', nav_match: 'Match', nav_chat: 'Live CM', nav_help: 'အကူအညီ', nav_profile: 'ပရိုဖိုင်', sc_bcast_title: 'Live Broadcast Monitor', sc_sources_title: 'Camera, Screen & Audio Mixer', sc_match_title: 'Match Scoreboard & Overlays', sc_chat_title: 'Live Comments & Active Streams', sc_help_title: 'အကူအညီနှင့် Support စင်တာ', stage_hint: 'ကင်မရာအကွက် / ပုံကို လက်ဖြင့်ဆွဲရွှေ့ပြီး ညာအောက်ထောင့်မှ ချဲ့/ကျုံ့နိုင်သည်', btn_go_live: 'HD Live စမည်', btn_stop_live: 'ရပ်မည်', btn_swap: 'ဖုန်း ၁ နှင့် ၂ လဲမည်', btn_flip_cam: 'ရှေ့/နောက်', audio_live_lbl: 'Live Audio Signal', btn_open_mixer: 'Mixer ညှိမည်', quick_links_lbl: 'အမြန်ဖွင့်ရန်', stat_lives: 'ပြီးစီးသော Live', stat_followers: 'Followers', stat_status: 'အဆင့်', stat_ver: 'Studio Version', m_edit_prof: 'ပရိုဖိုင်နှင့် Bio ပြင်ဆင်ရန်', m_theme: 'မျက်နှာပြင် အလင်း/အမှောင် (Theme)', m_lang: 'ဘာသာစကား (Language)', m_bluemark: 'Official Blue Mark လျှောက်ထားရန်', m_update: 'Studio အပ်ဒိတ် စစ်ဆေးရန်', m_pw: 'Password ပြောင်းရန် / သတ်မှတ်ရန်', m_help: 'အကူအညီနှင့် Support', m_logout: 'အကောင့်မှ ထွက်မည်' },
    en: { lang_lbl: 'English', lang_short: 'EN', back_live: 'Live', gate_sub: 'Sign in with your TIVO SHOP account, Google (Gmail), or Email & Password to open Creator Live Studio', btn_tivo_login: 'Continue with TIVO SHOP Account', btn_google_login: 'Continue with Google (Gmail)', or_email: 'or Email & Password', auth_tab_in: 'Sign In', auth_tab_up: 'Create Account', lbl_ch_name: 'Channel / Creator Name *', lbl_phone: 'Phone Number', lbl_email: 'Gmail / Email *', lbl_pass: 'Password *', lbl_pass2: 'Confirm Password *', btn_email_in: 'Sign In to Studio', btn_email_up: 'Create Account & Enter', caster_opt_lbl: 'Caster Invite Key or Phone 2 Pair Code', btn_key_go: 'Enter', btn_p2_go: 'Link', nav_broadcast: 'Live', nav_sources: 'Sources', nav_match: 'Match', nav_chat: 'Live CM', nav_help: 'Help', nav_profile: 'Profile', sc_bcast_title: 'Live Broadcast Monitor', sc_sources_title: 'Camera, Screen & Audio Mixer', sc_match_title: 'Match Scoreboard & Overlays', sc_chat_title: 'Live Comments & Active Streams', sc_help_title: 'Help & Support Center', stage_hint: 'Drag camera box or banner to move; drag bottom-right corner to resize', btn_go_live: 'Go Live HD', btn_stop_live: 'Stop', btn_swap: 'Swap Phone 1 & 2', btn_flip_cam: 'Flip Cam', audio_live_lbl: 'Live Audio Signal', btn_open_mixer: 'Open Mixer', quick_links_lbl: 'Quick Links', stat_lives: 'Lives Done', stat_followers: 'Followers', stat_status: 'Badge Tier', stat_ver: 'Studio Version', m_edit_prof: 'Edit Profile & Bio', m_theme: 'Appearance Theme', m_lang: 'Language', m_bluemark: 'Apply for Official Blue Mark', m_update: 'Check Studio Update', m_pw: 'Change / Set Password', m_help: 'Help & Support', m_logout: 'Sign Out' },
    th: { lang_lbl: 'ไทย (Thai)', lang_short: 'ไทย', back_live: 'ไลฟ์', gate_sub: 'เข้าสู่ระบบด้วยบัญชี TIVO SHOP, Google (Gmail) หรืออีเมลและรหัสผ่านเพื่อใช้งาน Creator Live Studio', btn_tivo_login: 'เข้าสู่ระบบด้วยบัญชี TIVO SHOP', btn_google_login: 'ดำเนินการต่อด้วย Google (Gmail)', or_email: 'หรืออีเมลและรหัสผ่าน', auth_tab_in: 'เข้าสู่ระบบ', auth_tab_up: 'สร้างบัญชีใหม่', lbl_ch_name: 'ชื่อช่อง / ครีเอเตอร์ *', lbl_phone: 'เบอร์โทรศัพท์', lbl_email: 'Gmail / อีเมล *', lbl_pass: 'รหัสผ่าน *', lbl_pass2: 'ยืนยันรหัสผ่าน *', btn_email_in: 'เข้าสู่ Studio ด้วยอีเมล', btn_email_up: 'สร้างบัญชีและเข้าสู่ Studio', caster_opt_lbl: 'รหัส Caster Key หรือ Pair Code เครื่องที่ 2', btn_key_go: 'เข้า', btn_p2_go: 'เชื่อม', nav_broadcast: 'ไลฟ์', nav_sources: 'แหล่งภาพ', nav_match: 'สกอร์', nav_chat: 'แชทสด', nav_help: 'ช่วยเหลือ', nav_profile: 'โปรไฟล์', sc_bcast_title: 'จอควบคุมไลฟ์สด', sc_sources_title: 'กล้อง, หน้าจอ และมิกเซอร์เสียง', sc_match_title: 'สกอร์บอร์ดและโอเวอร์เลย์', sc_chat_title: 'คอมเมนต์สดและห้องที่กำลังไลฟ์', sc_help_title: 'ศูนย์ช่วยเหลือและติดต่อทีมงาน', stage_hint: 'ลากกล่องกล้องหรือแบนเนอร์เพื่อย้าย ลากมุมขวาล่างเพื่อย่อ/ขยาย', btn_go_live: 'เริ่มไลฟ์ HD', btn_stop_live: 'หยุด', btn_swap: 'สลับเครื่อง 1 และ 2', btn_flip_cam: 'สลับกล้อง', audio_live_lbl: 'สัญญาณเสียงสด', btn_open_mixer: 'ตั้งค่าเสียง', quick_links_lbl: 'ลิงก์ด่วน', stat_lives: 'ไลฟ์ที่เสร็จ', stat_followers: 'ผู้ติดตาม', stat_status: 'สถานะ', stat_ver: 'เวอร์ชัน', m_edit_prof: 'แก้ไขโปรไฟล์และคำอธิบาย', m_theme: 'ธีมการแสดงผล', m_lang: 'ภาษา (Language)', m_bluemark: 'ขอเครื่องหมาย Blue Mark', m_update: 'ตรวจสอบอัปเดต Studio', m_pw: 'เปลี่ยน / ตั้งรหัสผ่าน', m_help: 'ช่วยเหลือและติดต่อ', m_logout: 'ออกจากระบบ' },
  };
  const ST_LANG_LIST = ['my', 'en', 'th', 'zh', 'ja', 'ko', 'vi', 'id', 'ms', 'hi', 'es', 'fr'];
  const ST_LANG_META = {
    my: { short: 'မြန်မာ', lbl: 'မြန်မာ (Myanmar)' }, en: { short: 'EN', lbl: 'English' }, th: { short: 'ไทย', lbl: 'ไทย (Thai)' },
    zh: { short: '中文', lbl: '中文 (Chinese)' }, ja: { short: '日本語', lbl: '日本語 (Japanese)' }, ko: { short: '한국어', lbl: '한국어 (Korean)' },
    vi: { short: 'VI', lbl: 'Tiếng Việt' }, id: { short: 'ID', lbl: 'Bahasa Indonesia' }, ms: { short: 'MS', lbl: 'Bahasa Melayu' },
    hi: { short: 'HI', lbl: 'हिन्दी (Hindi)' }, es: { short: 'ES', lbl: 'Español' }, fr: { short: 'FR', lbl: 'Français' },
  };
  function detectPhoneLang() {
    const ls = (Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map((x) => String(x || '').toLowerCase());
    for (const l of ls) { const c = l.split('-')[0]; if (ST_LANG_LIST.includes(c)) return c; }
    return 'en';
  }
  let studioLang = localStorage.getItem('tivo_studio_lang') || localStorage.getItem('tcg_lang_manual') || detectPhoneLang();
  function applyStudioLang(lang) {
    studioLang = ST_LANG_LIST.includes(lang) ? lang : detectPhoneLang();
    localStorage.setItem('tivo_studio_lang', studioLang);
    document.documentElement.lang = studioLang;
    const d = ST_DICT[studioLang] || ST_DICT.en;
    const meta = ST_LANG_META[studioLang] || ST_LANG_META.en;
    const gl = document.getElementById('stGateLangLbl'); if (gl) gl.textContent = meta.short;
    const pl = document.getElementById('stLangSubLbl'); if (pl) pl.textContent = meta.lbl;
    document.querySelectorAll('[data-st-i18n]').forEach((el) => { const k = el.getAttribute('data-st-i18n'); if (d[k]) el.textContent = d[k]; });
  }
  applyStudioLang(studioLang);
  const ST_FLAGS = {
    my: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="6.67" fill="#FECB00"/><rect y="6.67" width="28" height="6.67" fill="#34B233"/><rect y="13.33" width="28" height="6.67" fill="#EA2839"/><polygon points="14,3.8 15.5,8.3 20.2,8.3 16.4,11.1 17.8,15.6 14,12.8 10.2,15.6 11.6,11.1 7.8,8.3 12.5,8.3" fill="#FFF"/></svg>',
    en: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="20" fill="#012169"/><path d="M0 0L28 20M28 0L0 20" stroke="#FFF" stroke-width="3.4"/><path d="M0 0L28 20M28 0L0 20" stroke="#C8102E" stroke-width="1.6"/><path d="M14 0V20M0 10H28" stroke="#FFF" stroke-width="5.6"/><path d="M14 0V20M0 10H28" stroke="#C8102E" stroke-width="3.2"/></svg>',
    th: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="20" fill="#A51931"/><rect y="3.33" width="28" height="13.34" fill="#F4F5F8"/><rect y="6.67" width="28" height="6.66" fill="#2D2A4A"/></svg>',
    zh: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="20" fill="#DE2910"/><polygon points="5.5,3.2 6.2,5.4 8.5,5.4 6.6,6.8 7.3,9 5.5,7.6 3.7,9 4.4,6.8 2.5,5.4 4.8,5.4" fill="#FFDE00"/></svg>',
    ja: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="20" fill="#FFF"/><circle cx="14" cy="10" r="5.5" fill="#BC002D"/></svg>',
    ko: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="20" fill="#FFF"/><circle cx="14" cy="10" r="5" fill="#CD2E3A"/><path d="M9 10a5 5 0 0 0 10 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 0-5 0z" fill="#0047A0"/></svg>',
    vi: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="20" fill="#DA251D"/><polygon points="14,4.2 15.4,8.6 20,8.6 16.3,11.3 17.7,15.7 14,13 10.3,15.7 11.7,11.3 8,8.6 12.6,8.6" fill="#FFFF00"/></svg>',
    id: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="10" fill="#CE1126"/><rect y="10" width="28" height="10" fill="#FFF"/></svg>',
    ms: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="20" fill="#CC0001"/><rect y="3" width="28" height="3" fill="#FFF"/><rect y="9" width="28" height="3" fill="#FFF"/><rect y="15" width="28" height="3" fill="#FFF"/><rect width="13" height="11" fill="#010066"/></svg>',
    hi: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="6.67" fill="#FF9933"/><rect y="6.67" width="28" height="6.67" fill="#FFF"/><rect y="13.33" width="28" height="6.67" fill="#138808"/></svg>',
    es: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="28" height="5" fill="#AA151B"/><rect y="5" width="28" height="10" fill="#F1BF00"/><rect y="15" width="28" height="5" fill="#AA151B"/></svg>',
    fr: '<svg class="st-flag-svg" viewBox="0 0 28 20"><rect width="9.33" height="20" fill="#002395"/><rect x="9.33" width="9.34" height="20" fill="#FFF"/><rect x="18.67" width="9.33" height="20" fill="#ED2939"/></svg>',
  };
  function openLangScreen() {
    const grid = document.getElementById('stLangGrid'); if (!grid) return;
    const isAuto = !localStorage.getItem('tivo_studio_lang_manual');
    grid.innerHTML = `<button type="button" class="st-lang-tile full ${isAuto ? 'active' : ''}" data-pick-lang="auto"><svg class="st-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/></svg><span>ဖုန်းစတင်ဘာသာစကားအတိုင်း (Auto)</span></button>`
      + ST_LANG_LIST.map((code) => `<button type="button" class="st-lang-tile ${!isAuto && studioLang === code ? 'active' : ''}" data-pick-lang="${code}">${ST_FLAGS[code] || ''}<span>${ST_LANG_META[code]?.short || code.toUpperCase()}</span></button>`).join('');
    grid.querySelectorAll('[data-pick-lang]').forEach((btn) => {
      btn.onclick = () => {
        const pick = btn.dataset.pickLang;
        if (pick === 'auto') { localStorage.removeItem('tivo_studio_lang_manual'); applyStudioLang(detectPhoneLang()); }
        else { localStorage.setItem('tivo_studio_lang_manual', pick); applyStudioLang(pick); }
        if (userToken) fetch(api('/api/studio/profile'), { method: 'POST', headers: hdr(), body: JSON.stringify({ lang: studioLang }) }).catch(() => {});
        closeModal('stLangModal');
        showBanner(`Language: ${ST_LANG_META[studioLang]?.lbl || studioLang}`);
      };
    });
    openModal('stLangModal');
  }
  document.getElementById('stGateLangBtn')?.addEventListener('click', openLangScreen);
  document.getElementById('stOpenLangBtn')?.addEventListener('click', openLangScreen);

  document.querySelectorAll('[data-st-pw]').forEach((btn) => { btn.addEventListener('click', () => { const inp = document.getElementById(btn.dataset.stPw); if (inp) inp.type = inp.type === 'password' ? 'text' : 'password'; }); });
  const openModal = (id) => document.getElementById(id)?.classList.add('open');
  const closeModal = (id) => document.getElementById(id)?.classList.remove('open');
  document.querySelectorAll('[data-st-close]').forEach((b) => { b.addEventListener('click', () => closeModal(b.dataset.stClose)); });
  document.querySelectorAll('.st-modal-ov').forEach((ov) => { ov.addEventListener('click', (e) => { if (e.target === ov && ov.id !== 'stUpdateModal') ov.classList.remove('open'); }); });

  let activeScreen = 'broadcast', stCmUnread = 0;
  function goScreen(name) {
    const valid = ['broadcast', 'sources', 'match', 'chat', 'help', 'profile'];
    activeScreen = valid.includes(name) ? name : 'broadcast';
    valid.forEach((s) => document.getElementById(`stScreen-${s}`)?.classList.toggle('active', s === activeScreen));
    document.querySelectorAll('[data-st-nav]').forEach((b) => {
      if (b.classList.contains('st-nav-btn') || b.classList.contains('st-mbn-btn') || b.classList.contains('st-icon-btn')) b.classList.toggle('active', b.dataset.stNav === activeScreen);
    });
    if (activeScreen === 'chat') { stCmUnread = 0; ['stDesktopCmBadge', 'stMobileCmBadge'].forEach((id) => { const el = document.getElementById(id); if (el) el.style.display = 'none'; }); }
    if (activeScreen === 'help') loadSupportThread();
    if (activeScreen === 'profile') loadStudioBlueMark();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('[data-st-nav]').forEach((btn) => { btn.addEventListener('click', (e) => { if (btn.tagName === 'A') e.preventDefault(); goScreen(btn.dataset.stNav); }); });

  if ('serviceWorker' in navigator) { navigator.serviceWorker.addEventListener('controllerchange', () => { if (!sessionStorage.getItem('tivo_st_sw_reloaded_431')) { sessionStorage.setItem('tivo_st_sw_reloaded_431', '1'); location.reload(); } }); navigator.serviceWorker.register('/sw.js').then((r) => r.update?.().catch(() => {})).catch(() => {}); }
  let deferredStudioPwa = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredStudioPwa = e; const pb = document.getElementById('stInstallPwaBtn'); if (pb) pb.style.display = 'flex'; });
  document.getElementById('stInstallPwaBtn')?.addEventListener('click', async () => {
    if (!deferredStudioPwa) return showBanner('Browser Menu မှ "Add to Home Screen" ဖြင့် ထည့်သွင်းနိုင်ပါသည်');
    deferredStudioPwa.prompt(); try { await deferredStudioPwa.userChoice; } catch (_) {}
    deferredStudioPwa = null; document.getElementById('stInstallPwaBtn').style.display = 'none';
  });

  const isStudioApk = Boolean(window.TivoAndroid && typeof window.TivoAndroid.isStudioApk === 'function');
  const apkBadge = document.getElementById('stApkCapBadge');
  if (apkBadge) { const hasNative = Boolean(window.TivoAndroid && typeof window.TivoAndroid.startPhoneScreenCapture === 'function'); apkBadge.textContent = hasNative ? 'APK Screen Ready' : 'Web Studio'; apkBadge.className = `st-pill ${hasNative ? 'ok' : 'blue'}`; }
  if (!isStudioApk) {
    fetch(api('/api/studio-apk/status'), { cache: 'no-store' }).then((r) => r.json()).then((d) => { const sub = document.getElementById('stApkSubLbl'); if (sub && d?.available && d.sizeMb) sub.textContent = `Signed Android APK (${d.sizeMb} MB) • ဂိမ်းစခရင်ဖမ်း & Floating CM`; }).catch(() => {});
  } else { const b = document.getElementById('stProfApkBtn'); if (b) b.style.display = 'none'; }
  const floatBtn = document.getElementById('stFloatCmBtn');
  if (floatBtn && window.TivoAndroid && typeof window.TivoAndroid.showFloatingCmBubble === 'function') {
    floatBtn.style.display = 'inline-flex';
    floatBtn.onclick = () => { window.TivoAndroid.showFloatingCmBubble(); showBanner('ဂိမ်းပေါ်တွင် ပေါ်မည့် Floating Live CM Bubble ဖွင့်လိုက်ပါပြီ'); };
  }

  function drawSourceTransformed(ctx, src, x, y, w, h, opts = {}) {
    const isVid = src && src.tagName === 'VIDEO';
    const sw = isVid ? src.videoWidth : (src && src.naturalWidth ? src.naturalWidth : 0);
    const sh = isVid ? src.videoHeight : (src && src.naturalHeight ? src.naturalHeight : 0);
    if (!sw || !sh) return false;
    const rotDeg = ((Number(opts.rot) || 0) % 360 + 360) % 360;
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (opts.filter && opts.filter !== 'none') ctx.filter = opts.filter;
    ctx.beginPath();
    if (opts.shape === 'circle') ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
    else if (opts.shape === 'rounded' && ctx.roundRect) ctx.roundRect(x, y, w, h, 18);
    else ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x + w / 2, y + h / 2);
    if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.scale(opts.mirrorH ? -1 : 1, opts.flipV ? -1 : 1);
    const effW = (rotDeg === 90 || rotDeg === 270) ? h : w;
    const effH = (rotDeg === 90 || rotDeg === 270) ? w : h;
    const sc = opts.fit === 'contain' ? Math.min(effW / sw, effH / sh) : Math.max(effW / sw, effH / sh);
    ctx.drawImage(src, -(sw * sc) / 2, -(sh * sc) / 2, sw * sc, sh * sc);
    ctx.restore();
    return true;
  }

  let nativeScreenImg = new Image(), nativeScreenActive = false, nativeScreenLastTs = 0;
  window.__onNativeScreenFrame = (dataUrl) => { if (!dataUrl) return; const img = new Image(); img.onload = () => { nativeScreenImg = img; nativeScreenActive = true; nativeScreenLastTs = Date.now(); }; img.src = dataUrl; };
  window.__onNativeScreenStatus = (status, msg) => {
    if (status === 'started') { nativeScreenActive = true; showBanner('ဖုန်းအပြင်စခရင် ဖမ်းယူမှု စတင်ပြီးပါပြီ'); }
    else if (status === 'stopped') { nativeScreenActive = false; showBanner(msg || 'ဖုန်းစခရင် ဖမ်းယူမှု ရပ်လိုက်ပါပြီ'); }
    else if (status === 'error') { nativeScreenActive = false; showBanner(msg || 'ဖုန်းစခရင် ခွင့်ပြုချက် မရရှိပါ', false); }
  };

  document.getElementById('stPhone2QuickGoBtn')?.addEventListener('click', () => {
    const code = document.getElementById('stPhone2QuickCode')?.value.trim();
    if (!code) return showBanner('Phone 1 မှ Pair Code ၆ လုံး ထည့်ပါ', false, 'stGateAlert');
    location.href = '/studio.html?pair=' + encodeURIComponent(code);
  });

  if (pairParam) {
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stPhone2Pane').style.display = 'block';
    document.getElementById('p2CodeInp').value = pairParam;
    let p2RawStream = null, p2Pc = null, p2HostId = '', p2Rot = 0, p2Mirror = false;
    const p2Vid = document.createElement('video'); p2Vid.muted = true; p2Vid.playsInline = true;
    const p2Ctx = document.getElementById('p2OutCanvas').getContext('2d');
    const p2Draw = () => {
      p2Ctx.fillStyle = '#060A14'; p2Ctx.fillRect(0, 0, 1280, 720);
      const src = (nativeScreenActive && Date.now() - nativeScreenLastTs < 4000) ? nativeScreenImg : (p2Vid.readyState >= 2 ? p2Vid : null);
      if (src) { const isScr = document.getElementById('p2SourceSel').value === 'screen_internal'; drawSourceTransformed(p2Ctx, src, 0, 0, 1280, 720, { rot: p2Rot, mirrorH: p2Mirror, fit: isScr ? 'contain' : 'cover', filter: isScr ? 'none' : 'brightness(1.05) contrast(1.08)' }); }
      else { p2Ctx.fillStyle = '#94A3B8'; p2Ctx.font = 'bold 22px system-ui'; p2Ctx.textAlign = 'center'; p2Ctx.fillText('Phone 2 Source စောင့်ဆိုင်းနေသည်...', 640, 360); }
      requestAnimationFrame(p2Draw);
    };
    requestAnimationFrame(p2Draw);
    document.getElementById('p2RotBtn').onclick = () => { p2Rot = (p2Rot + 90) % 360; document.getElementById('p2RotBtn').textContent = `${p2Rot}°`; };
    document.getElementById('p2MirBtn').onclick = () => { p2Mirror = !p2Mirror; document.getElementById('p2MirBtn').classList.toggle('is-on', p2Mirror); };
    const stopP2 = () => {
      if (p2Pc) { try { p2Pc.close(); } catch (_) {} p2Pc = null; }
      if (p2RawStream) { p2RawStream.getTracks().forEach((t) => t.stop()); p2RawStream = null; }
      if (nativeScreenActive && window.TivoAndroid?.stopPhoneScreenCapture) { try { window.TivoAndroid.stopPhoneScreenCapture(); } catch (_) {} }
      nativeScreenActive = false;
      document.getElementById('p2StatusPill').textContent = 'ရပ်ထားသည်'; document.getElementById('p2StatusPill').className = 'st-pill warn';
      document.getElementById('p2StopBtn').disabled = true; document.getElementById('p2ConnectBtn').disabled = false;
    };
    document.getElementById('p2ConnectBtn').onclick = async () => {
      const code = document.getElementById('p2CodeInp').value.trim(); if (!code) return showBanner('Pair Code ထည့်ပါ', false, 'p2Toast');
      const srcMode = document.getElementById('p2SourceSel').value, audMode = document.getElementById('p2AudioSel').value;
      try {
        stopP2(); let audioTracks = [];
        if (srcMode === 'screen_internal') {
          if (window.TivoAndroid && typeof window.TivoAndroid.startPhoneScreenCapture === 'function') {
            window.TivoAndroid.startPhoneScreenCapture();
            if (audMode === 'mic_clear') { try { audioTracks = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false })).getAudioTracks(); } catch (_) {} }
          } else if (navigator.mediaDevices?.getDisplayMedia) {
            p2RawStream = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: 30 }, audio: audMode !== 'mute' });
            p2Vid.srcObject = p2RawStream; await p2Vid.play().catch(() => {}); if (audMode !== 'mute') audioTracks = p2RawStream.getAudioTracks();
          } else return showBanner('ဖုန်းစခရင်ဖမ်းရန် TIVO-STUDIO.apk ထဲမှ ဖွင့်ပါ (သို့) ကင်မရာကို ရွေးပါ', false, 'p2Toast');
        } else {
          const facing = srcMode === 'rear_cam' ? 'environment' : 'user'; p2Mirror = facing === 'user'; document.getElementById('p2MirBtn').classList.toggle('is-on', p2Mirror);
          p2RawStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: audMode === 'mic_clear' ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false });
          p2Vid.srcObject = p2RawStream; await p2Vid.play().catch(() => {}); if (audMode === 'mic_clear') audioTracks = p2RawStream.getAudioTracks();
        }
        const outStream = new MediaStream([...document.getElementById('p2OutCanvas').captureStream(30).getVideoTracks(), ...audioTracks]);
        socket.emit('studio:pair-join', { pairCode: code, label: srcMode === 'screen_internal' ? 'Phone 2 Screen' : 'Phone 2 Cam' }, async (ack) => {
          if (!ack?.ok) { stopP2(); return showBanner(ack?.error || 'ချိတ်ဆက်မရပါ', false, 'p2Toast'); }
          p2HostId = ack.hostSocketId; p2Pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
          outStream.getTracks().forEach((tr) => p2Pc.addTrack(tr, outStream));
          p2Pc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('studio:webrtc-signal', { targetSocketId: p2HostId, pairCode: code, signal: { candidate: ev.candidate } }); };
          const offer = await p2Pc.createOffer(); await p2Pc.setLocalDescription(offer);
          socket.emit('studio:webrtc-signal', { targetSocketId: p2HostId, pairCode: code, signal: { sdp: p2Pc.localDescription } });
          document.getElementById('p2StatusPill').textContent = 'LIVE LINKED'; document.getElementById('p2StatusPill').className = 'st-pill ok';
          document.getElementById('p2StopBtn').disabled = false; document.getElementById('p2ConnectBtn').disabled = true;
          showBanner('Phone 1 Studio နှင့် ချိတ်ဆက်ပို့နေပါပြီ', true, 'p2Toast');
        });
      } catch (e) { showBanner(`Error: ${e.message}`, false, 'p2Toast'); }
    };
    document.getElementById('p2FlipBtn').onclick = () => { const s = document.getElementById('p2SourceSel'); s.value = s.value === 'front_cam' ? 'rear_cam' : 'front_cam'; if (p2RawStream) document.getElementById('p2ConnectBtn').click(); };
    document.getElementById('p2StopBtn').onclick = stopP2;
    socket.on('studio:webrtc-signal', async ({ fromSocketId, signal }) => { if (!p2Pc || fromSocketId !== p2HostId) return; try { if (signal.sdp) await p2Pc.setRemoteDescription(new RTCSessionDescription(signal.sdp)); if (signal.candidate) await p2Pc.addIceCandidate(new RTCIceCandidate(signal.candidate)); } catch (_) {} });
    return;
  }

  let currentRoomId = '', pairCode = '', camFacing = 'user', aspectMode = 'landscape';
  let camRot = 0, camMirrorH = true, camFlipV = false, mainRot = 0, mainMirrorH = false;
  let teamALogoB64 = '', teamBLogoB64 = '';
  let onScreenTexts = [{ id: 'ot-1', text: 'TIVO STUDIO Official Live', position: 'bottom_ticker', color: '#38BDF8', active: true }];
  let stRoomComments = [], canvasLoopStarted = false;
  const pipBox = { x: 460, y: 24, w: 360, h: 210 };
  const gfxBox = { x: 24, y: 540, w: 280, h: 140, img: null, active: false };
  let activeDrag = null, matchStream = null, camStream = null, remoteStream = null, micStream = null, broadcastStream = null;
  const matchVid = document.createElement('video'); matchVid.muted = true; matchVid.playsInline = true;
  const camVid = document.createElement('video'); camVid.muted = true; camVid.playsInline = true;
  const remoteVid = document.createElement('video'); remoteVid.muted = true; remoteVid.playsInline = true;
  const pairPcs = new Map(), viewerPcs = new Map();
  let audioCtx = null, intGain = null, micGain = null, meterTimer = null;
  let mediaRec = null, recChunks = [], lastRecBlob = null, lastRecUrl = '', liveStartedAt = 0;

  async function tryEnterStudio() {
    if (!userToken && !streamerKey) return false;
    try {
      if (userToken) {
        const me = await (await fetch(api('/api/studio/auth/me'), { headers: hdr(), cache: 'no-store' })).json();
        if (me.ok && me.studioAccount) {
          window._stCurrentAccount = me.studioAccount;
          bindStudioRealtimeEvents(me.studioAccount.studioId);
          renderStudioInbox(me.inbox || []);
          if (me.ban) {
            showStudioBlockedScreen(me.studioAccount, me.ban, me.pendingAppeal);
            return true;
          }
        }
      }
      const res = await (await fetch(api('/api/studio/auth-check'), { headers: hdr(), cache: 'no-store' })).json();
      if (!res.ok) {
        if (res.studioBanned && res.ban && window._stCurrentAccount) {
          showStudioBlockedScreen(window._stCurrentAccount, res.ban, null);
          return true;
        }
        if (res.error) showBanner(res.error, false, 'stGateAlert');
        return false;
      }
      document.getElementById('stAuthGate').style.display = 'none';
      document.getElementById('stAppShell').style.display = 'block';
      document.getElementById('stRoleLabel').textContent = res.role === 'guest' ? 'OFFICIAL CASTER' : 'CREATOR STUDIO';
      document.getElementById('stHeaderBlueTick').innerHTML = (res.studioVerified || res.verified) ? CREATOR_TICK_SVG : (res.userVerified ? BLUE_TICK_SVG : '');
      document.getElementById('stTopUserName').textContent = res.channelName || 'Creator';
      document.getElementById('stTopAvatar').src = res.avatar || '/assets/images/studio-logo.png?v=450';
      document.getElementById('stCasterInp').value = res.channelName || 'Creator Channel';
      hydrateStudioProfile(res); renderTextsEditor(); renderRoomsList(res.rooms || []);
      if (!canvasLoopStarted) { canvasLoopStarted = true; startCanvasLoop(); createPairCode(); }
      if (typeof checkStudioUpdate === 'function') checkStudioUpdate(false);
      if (typeof syncStudioSeasonTheme === 'function') syncStudioSeasonTheme();
      return true;
    } catch (_) { return false; }
  }

  let stAuthMode = 'login';
  document.getElementById('stTabEmailLogin')?.addEventListener('click', () => {
    stAuthMode = 'login'; document.getElementById('stTabEmailLogin').classList.add('active'); document.getElementById('stTabEmailReg').classList.remove('active');
    ['stRegNameWrap', 'stRegHandleWrap', 'stRegCatWrap', 'stRegPhoneWrap', 'stRegPw2Wrap'].forEach((id) => { document.getElementById(id).style.display = 'none'; });
    document.getElementById('stEmailSubmitBtn').textContent = ST_DICT[studioLang].btn_email_in;
  });
  document.getElementById('stTabEmailReg')?.addEventListener('click', () => {
    stAuthMode = 'register'; document.getElementById('stTabEmailReg').classList.add('active'); document.getElementById('stTabEmailLogin').classList.remove('active');
    ['stRegNameWrap', 'stRegHandleWrap', 'stRegCatWrap', 'stRegPhoneWrap', 'stRegPw2Wrap'].forEach((id) => { document.getElementById(id).style.display = 'block'; });
    document.getElementById('stEmailSubmitBtn').textContent = ST_DICT[studioLang].btn_email_up;
  });
  document.getElementById('stEmailAuthForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('stEmailInp').value.trim(), password = document.getElementById('stPassInp').value;
    if (stAuthMode === 'register') {
      if (password.length < 6) return showBanner('Password အနည်းဆုံး ၆ လုံး ထည့်ပါ', false, 'stGateAlert');
      if (password !== document.getElementById('stPass2Inp').value) return showBanner('Password နှစ်ကြောင်း တူညီမှုမရှိပါ', false, 'stGateAlert');
    }
    const ep = stAuthMode === 'register' ? '/api/studio/auth/register' : '/api/studio/auth/login';
    const body = stAuthMode === 'register' ? { channelName: document.getElementById('stRegNameInp').value.trim() || email.split('@')[0], handle: document.getElementById('stRegHandleInp')?.value.trim() || '', category: document.getElementById('stRegCatSel')?.value || 'Gaming Creator', phone: document.getElementById('stRegPhoneInp').value.trim(), email, password, lang: studioLang } : { email, password };
    const btn = document.getElementById('stEmailSubmitBtn'); btn.disabled = true;
    try {
      const d = await (await fetch(api(ep), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
      if (d.ok && d.token) { userToken = d.token; localStorage.setItem('tivo_studio_token', userToken); await tryEnterStudio(); }
      else showBanner(d.error || 'Email သို့မဟုတ် Password မမှန်ကန်ပါ', false, 'stGateAlert');
    } finally { btn.disabled = false; }
  });
  async function exchangeGoogleToken(payload) {
    const d = await (await fetch(api('/api/studio/auth/google'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, lang: studioLang }) })).json();
    if (d.ok && d.token) { userToken = d.token; localStorage.setItem('tivo_studio_token', userToken); await tryEnterStudio(); }
    else showBanner(d.error || 'Google ဝင်ရောက်မှု မအောင်မြင်ပါ', false, 'stGateAlert');
  }
  window.__onNativeGoogleIdToken = (tok) => { if (tok) exchangeGoogleToken({ credential: tok }); };
  document.getElementById('stLoginGoogleBtn')?.addEventListener('click', async () => {
    try {
      const boot = await (await fetch(api('/api/bootstrap'), { cache: 'no-store' })).json();
      const cid = String(boot.googleClientId || '').trim();
      if (window.TivoAndroid && typeof window.TivoAndroid.nativeGoogleSignIn === 'function' && cid) { window.TivoAndroid.nativeGoogleSignIn(cid); return; }
      if (cid && window.google?.accounts?.id) {
        window.google.accounts.id.initialize({ client_id: cid, callback: (resp) => resp?.credential && exchangeGoogleToken({ credential: resp.credential }) });
        const w = document.getElementById('stGoogleGsiBtnWrap'); w.style.display = 'flex'; w.innerHTML = '';
        window.google.accounts.id.renderButton(w, { theme: 'outline', size: 'large', width: 280 }); window.google.accounts.id.prompt();
      } else location.href = '/auth.html?next=' + encodeURIComponent('/studio.html');
    } catch (_) { location.href = '/auth.html?next=' + encodeURIComponent('/studio.html'); }
  });
  document.getElementById('stAuthSubmitBtn')?.addEventListener('click', async () => {
    const k = document.getElementById('stAuthCodeInp').value.trim().toUpperCase();
    if (!k) return showBanner('Caster Invite Key ထည့်ပါ', false, 'stGateAlert');
    streamerKey = k; sessionStorage.setItem('tivo_streamer_key', streamerKey);
    if (!(await tryEnterStudio())) { streamerKey = ''; sessionStorage.removeItem('tivo_streamer_key'); showBanner('Caster Key မမှန်ကန်ပါ', false, 'stGateAlert'); }
  });
  document.getElementById('stSignOutBtn')?.addEventListener('click', () => openModal('stLogoutModal'));
  document.getElementById('stConfirmLogoutBtn')?.addEventListener('click', () => { localStorage.removeItem('tivo_studio_token'); sessionStorage.removeItem('tivo_streamer_key'); location.reload(); });

  const syncOrientBtns = () => {
    document.getElementById('stCamRotLbl').textContent = `${camRot}°`;
    document.getElementById('stCamMirBtn').classList.toggle('is-on', camMirrorH);
    document.getElementById('stCamFlipVBtn').classList.toggle('is-on', camFlipV);
    document.getElementById('stMainRotBtn').textContent = `Main လှည့်: ${mainRot}°`;
    document.getElementById('stMainMirBtn').classList.toggle('is-on', mainMirrorH);
  };
  syncOrientBtns();
  document.getElementById('stCamRotBtn').onclick = () => { camRot = (camRot + 90) % 360; syncOrientBtns(); };
  document.getElementById('stCamMirBtn').onclick = () => { camMirrorH = !camMirrorH; syncOrientBtns(); };
  document.getElementById('stCamFlipVBtn').onclick = () => { camFlipV = !camFlipV; syncOrientBtns(); };
  document.getElementById('stMainRotBtn').onclick = () => { mainRot = (mainRot + 90) % 360; syncOrientBtns(); };
  document.getElementById('stMainMirBtn').onclick = () => { mainMirrorH = !mainMirrorH; syncOrientBtns(); };
  document.getElementById('stAspectToggleBtn').onclick = () => {
    aspectMode = aspectMode === 'landscape' ? 'portrait' : 'landscape';
    const w = document.getElementById('stCanvasWrap');
    w.style.aspectRatio = aspectMode === 'portrait' ? '9 / 16' : '16 / 9';
    w.style.maxWidth = aspectMode === 'portrait' ? '360px' : '100%';
    w.style.margin = aspectMode === 'portrait' ? '0 auto' : '0';
    document.getElementById('stAspectToggleBtn').textContent = aspectMode === 'portrait' ? '9:16 TikTok' : '16:9 YouTube';
    if (currentRoomId) syncRoomMetadata(false);
  };

  const updateRoleTag = () => {
    const m = document.getElementById('stMainSrcSel').value, p = document.getElementById('stPipSrcSel').value;
    const lm = m === 'remote' ? 'Phone 2' : (m === 'local_cam' ? 'ဖုန်း ၁ ကင်မရာ' : (m === 'local_screen' ? 'ဖုန်း ၁ စခရင်' : 'Auto စခရင်'));
    const lp = p === 'off' ? 'ပိတ်' : (p === 'remote' ? 'Phone 2' : (p === 'local_cam' ? 'ဖုန်း ၁ ကင်မရာ' : 'Auto ကင်မရာ'));
    const sh = document.getElementById('stStreamHealthSub'); if (sh) sh.textContent = `${lm} + ${lp} • HD 30 FPS`;
  };
  document.getElementById('stMainSrcSel').onchange = updateRoleTag; document.getElementById('stPipSrcSel').onchange = updateRoleTag;
  document.getElementById('stSwapRolesBtn').onclick = () => {
    const mEl = document.getElementById('stMainSrcSel'), pEl = document.getElementById('stPipSrcSel');
    if (mEl.value === 'remote' && pEl.value === 'local_cam') { mEl.value = 'local_screen'; pEl.value = 'remote'; } else { mEl.value = 'remote'; pEl.value = 'local_cam'; }
    updateRoleTag(); showBanner('ဖုန်း ၁ နှင့် ဖုန်း ၂ နေရာ လဲလှယ်ပြီးပါပြီ');
  };

  function applyPreset(name) {
    if (name === 'top_center') { pipBox.w = 360; pipBox.h = 210; pipBox.x = 460; pipBox.y = 22; }
    else if (name === 'bottom_right') { pipBox.w = 340; pipBox.h = 200; pipBox.x = 916; pipBox.y = 496; }
    else if (name === 'bottom_left') { pipBox.w = 340; pipBox.h = 200; pipBox.x = 24; pipBox.y = 496; }
    else if (name === 'split_right') { pipBox.w = 430; pipBox.h = 720; pipBox.x = 850; pipBox.y = 0; }
    else if (name === 'full_pip') { pipBox.w = 580; pipBox.h = 340; pipBox.x = 350; pipBox.y = 190; }
    const pct = Math.round((pipBox.w / 1280) * 100);
    document.getElementById('stPipScaleSlider').value = Math.min(75, Math.max(15, pct));
    document.getElementById('stPipScaleLbl').textContent = `${pct}%`;
  }
  document.querySelectorAll('[data-preset]').forEach((b) => { b.onclick = () => { document.querySelectorAll('[data-preset]').forEach((x) => x.classList.toggle('is-on', x === b)); applyPreset(b.dataset.preset); }; });
  document.getElementById('stPipScaleSlider').oninput = (e) => {
    const pct = Number(e.target.value); document.getElementById('stPipScaleLbl').textContent = `${pct}%`;
    const newW = Math.round((1280 * pct) / 100), ratio = pipBox.h / Math.max(1, pipBox.w);
    pipBox.w = newW; pipBox.h = Math.min(700, Math.round(newW * (ratio > 1.2 ? 0.58 : ratio)));
    pipBox.x = Math.max(0, Math.min(1280 - pipBox.w, pipBox.x)); pipBox.y = Math.max(0, Math.min(720 - pipBox.h, pipBox.y));
  };
  document.getElementById('stResetLayoutBtn').onclick = () => { camRot = 0; camFlipV = false; mainRot = 0; mainMirrorH = false; syncOrientBtns(); applyPreset('top_center'); showBanner('မူလအတိုင်း ပြန်ညှိပြီးပါပြီ'); };

  const canvasWrap = document.getElementById('stCanvasWrap');
  const getPt = (ev) => { const r = canvasWrap.getBoundingClientRect(); const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left, cy = (ev.touches ? ev.touches[0].clientY : ev.clientY) - r.top; return { x: (cx / r.width) * 1280, y: (cy / r.height) * 720 }; };
  const hit = (pt, box) => { if (pt.x >= box.x + box.w - 44 && pt.x <= box.x + box.w + 18 && pt.y >= box.y + box.h - 44 && pt.y <= box.y + box.h + 18) return 'resize'; if (pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h) return 'move'; return null; };
  const dragStart = (ev) => {
    const pt = getPt(ev);
    if (gfxBox.active) { const m = hit(pt, gfxBox); if (m) { activeDrag = { target: gfxBox, mode: m, ox: pt.x, oy: pt.y, sx: gfxBox.x, sy: gfxBox.y, sw: gfxBox.w, sh: gfxBox.h, kind: 'gfx' }; canvasWrap.classList.add('dragging'); ev.preventDefault(); return; } }
    if (document.getElementById('stPipSrcSel').value !== 'off') { const m = hit(pt, pipBox); if (m) { activeDrag = { target: pipBox, mode: m, ox: pt.x, oy: pt.y, sx: pipBox.x, sy: pipBox.y, sw: pipBox.w, sh: pipBox.h, kind: 'pip' }; canvasWrap.classList.add('dragging'); ev.preventDefault(); } }
  };
  const dragMove = (ev) => {
    if (!activeDrag) return; ev.preventDefault();
    const pt = getPt(ev), b = activeDrag.target;
    if (activeDrag.mode === 'move') { b.x = Math.max(0, Math.min(1280 - b.w, Math.round(activeDrag.sx + pt.x - activeDrag.ox))); b.y = Math.max(0, Math.min(720 - b.h, Math.round(activeDrag.sy + pt.y - activeDrag.oy))); }
    else { b.w = Math.max(120, Math.min(1280 - b.x, Math.round(activeDrag.sw + pt.x - activeDrag.ox))); b.h = activeDrag.kind === 'gfx' && gfxBox.img ? Math.round(b.w * (gfxBox.img.naturalHeight / Math.max(1, gfxBox.img.naturalWidth))) : Math.max(90, Math.min(720 - b.y, Math.round(activeDrag.sh + pt.y - activeDrag.oy))); }
  };
  const dragEnd = () => { activeDrag = null; canvasWrap.classList.remove('dragging'); };
  canvasWrap.addEventListener('mousedown', dragStart); window.addEventListener('mousemove', dragMove); window.addEventListener('mouseup', dragEnd);
  canvasWrap.addEventListener('touchstart', (function(__fn){ return function(__ev){ if (!document.body.classList.contains('v49-drag-on')) return; return __fn.call(this, __ev); }; })(dragStart), { passive: false }); window.addEventListener('touchmove', (function(__fn){ return function(__ev){ if (!document.body.classList.contains('v49-drag-on')) return; return __fn.call(this, __ev); }; })(dragMove), { passive: false }); window.addEventListener('touchend', dragEnd);

  document.getElementById('stGfxImgFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return; const im = new Image();
    im.onload = () => { gfxBox.img = im; gfxBox.active = true; const p = Number(document.getElementById('stGfxScaleSlider').value || 24); gfxBox.w = Math.round(1280 * p / 100); gfxBox.h = Math.round(gfxBox.w * (im.naturalHeight / Math.max(1, im.naturalWidth))); document.getElementById('stClearGfxImgBtn').style.display = 'inline-flex'; showBanner('Overlay ပုံတင်ပြီးပါပြီ'); };
    im.src = await fileToB64(f);
  };
  document.getElementById('stGfxScaleSlider').oninput = (e) => { const p = Number(e.target.value); document.getElementById('stGfxScaleLbl').textContent = `${p}%`; if (gfxBox.img) { gfxBox.w = Math.round(1280 * p / 100); gfxBox.h = Math.round(gfxBox.w * (gfxBox.img.naturalHeight / Math.max(1, gfxBox.img.naturalWidth))); } };
  document.getElementById('stClearGfxImgBtn').onclick = () => { gfxBox.img = null; gfxBox.active = false; document.getElementById('stGfxImgFile').value = ''; document.getElementById('stClearGfxImgBtn').style.display = 'none'; };
  document.getElementById('stTeamALogoFile').onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; teamALogoB64 = await compressLogoToDataUrl(f, 256); document.getElementById('stTeamALogoPrev').src = teamALogoB64; if (currentRoomId) syncRoomMetadata(true); };
  document.getElementById('stTeamBLogoFile').onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; teamBLogoB64 = await compressLogoToDataUrl(f, 256); document.getElementById('stTeamBLogoPrev').src = teamBLogoB64; if (currentRoomId) syncRoomMetadata(true); };
  const bump = (id, d) => { const el = document.getElementById(id); el.value = Math.max(0, (Number(el.value) || 0) + d); if (currentRoomId) syncRoomMetadata(false); };
  document.getElementById('stScoreAMinus').onclick = () => bump('stScoreAVal', -1); document.getElementById('stScoreAPlus').onclick = () => bump('stScoreAVal', 1);
  document.getElementById('stScoreBMinus').onclick = () => bump('stScoreBVal', -1); document.getElementById('stScoreBPlus').onclick = () => bump('stScoreBVal', 1);

  function renderTextsEditor() {
    const box = document.getElementById('stTextsList');
    box.innerHTML = onScreenTexts.map((it, idx) => `<div class="st-txt-row"><input class="st-input st-t-val" data-i="${idx}" value="${esc(it.text)}" placeholder="စာသား..." /><select class="st-select st-t-pos" data-i="${idx}" style="padding:6px;font-size:11.5px;"><option value="bottom_ticker" ${it.position === 'bottom_ticker' ? 'selected' : ''}>အောက်ပြေးစာ</option><option value="promo_bar" ${it.position === 'promo_bar' ? 'selected' : ''}>Promo ဘား</option><option value="top_banner" ${it.position === 'top_banner' ? 'selected' : ''}>အပေါ်ဘား</option></select><input type="color" class="st-t-col" data-i="${idx}" value="${esc(it.color || '#38BDF8')}" style="width:36px;height:32px;border:none;background:none;cursor:pointer;" /><button type="button" class="st-btn st-btn-sm st-btn-danger st-t-rm" data-i="${idx}" aria-label="Remove">${ICO_DEL}</button></div>`).join('');
    box.querySelectorAll('.st-t-val').forEach((el) => { el.oninput = () => { onScreenTexts[Number(el.dataset.i)].text = el.value; }; });
    box.querySelectorAll('.st-t-pos').forEach((el) => { el.onchange = () => { onScreenTexts[Number(el.dataset.i)].position = el.value; }; });
    box.querySelectorAll('.st-t-col').forEach((el) => { el.oninput = () => { onScreenTexts[Number(el.dataset.i)].color = el.value; }; });
    box.querySelectorAll('.st-t-rm').forEach((el) => { el.onclick = () => { onScreenTexts.splice(Number(el.dataset.i), 1); renderTextsEditor(); }; });
  }
  document.getElementById('stAddTextBtn').onclick = () => { onScreenTexts.push({ id: `ot-${Date.now()}`, text: '', position: 'promo_bar', color: '#FACC15', active: true }); renderTextsEditor(); };

  const applyMixer = () => { if (intGain) intGain.gain.value = document.getElementById('stIntAudToggle').checked ? Number(document.getElementById('stIntAudVol').value) : 0; if (micGain) micGain.gain.value = document.getElementById('stMicAudToggle').checked ? Number(document.getElementById('stMicAudVol').value) : 0; };
  document.getElementById('stIntAudToggle').onchange = applyMixer; document.getElementById('stIntAudVol').oninput = applyMixer;
  document.getElementById('stMicAudToggle').onchange = applyMixer; document.getElementById('stMicAudVol').oninput = applyMixer;

  function createPairCode() { const code = String(Math.floor(100000 + Math.random() * 900000)); socket.emit('studio:pair-host', { pairCode: code }, (ack) => { if (ack?.ok) { pairCode = ack.pairCode; document.getElementById('stPairCodePill').textContent = `Code: ${pairCode}`; } }); }
  document.getElementById('stGenPairBtn').onclick = createPairCode;
  document.getElementById('stCopyPairLinkBtn').onclick = () => { navigator.clipboard?.writeText(`${location.origin}/studio.html?pair=${encodeURIComponent(pairCode)}`); showBanner(`Phone 2 Link Copy ကူးပြီးပါပြီ (${pairCode})`); };

  socket.on('studio:pair-guest-joined', ({ guestSocketId, label }) => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); pairPcs.set(guestSocketId, pc);
    pc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('studio:webrtc-signal', { targetSocketId: guestSocketId, pairCode, signal: { candidate: ev.candidate } }); };
    pc.ontrack = (ev) => {
      if (ev.streams?.[0]) {
        remoteStream = ev.streams[0]; remoteVid.srcObject = remoteStream; remoteVid.play().catch(() => {});
        const b = document.getElementById('stRemoteCamBadge'); b.textContent = `Phone 2 ချိတ်ပြီး (${label || 'HD'})`; b.className = 'st-pill ok';
        if (String(label || '').toLowerCase().includes('screen')) { document.getElementById('stMainSrcSel').value = 'remote'; document.getElementById('stPipSrcSel').value = 'local_cam'; updateRoleTag(); }
        showBanner('Phone 2 တိုက်ရိုက်ချိတ်ဆက်ပြီးပါပြီ');
      }
    };
  });
  socket.on('studio:webrtc-signal', async ({ fromSocketId, signal }) => {
    const pc = pairPcs.get(fromSocketId); if (!pc) return;
    try { if (signal.sdp) { await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp)); if (signal.sdp.type === 'offer') { const ans = await pc.createAnswer(); await pc.setLocalDescription(ans); socket.emit('studio:webrtc-signal', { targetSocketId: fromSocketId, pairCode, signal: { sdp: pc.localDescription } }); } } if (signal.candidate) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)); } catch (_) {}
  });

  document.getElementById('stPickScreenBtn').onclick = async () => {
    try {
      if (window.TivoAndroid && typeof window.TivoAndroid.startPhoneScreenCapture === 'function') { window.TivoAndroid.startPhoneScreenCapture(); return; }
      if (!navigator.mediaDevices?.getDisplayMedia) return showBanner('ဖုန်းအပြင်စခရင်ဖမ်းရန် TIVO-STUDIO.apk သို့မဟုတ် PC Chrome ဖြင့် ဖွင့်ပါ', false);
      if (matchStream) matchStream.getTracks().forEach((t) => t.stop());
      matchStream = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: 30 }, audio: true });
      matchVid.srcObject = matchStream; await matchVid.play().catch(() => {}); showBanner('စခရင် ချိတ်ဆက်ပြီးပါပြီ');
    } catch (e) { showBanner(`Screen Error: ${e.message}`, false); }
  };
  async function openLocalCam() {
    try {
      if (camStream) camStream.getTracks().forEach((t) => t.stop());
      camMirrorH = camFacing === 'user'; syncOrientBtns();
      try { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: camFacing }, width: { ideal: 1920, min: 720 }, height: { ideal: 1080, min: 480 }, frameRate: { ideal: 30 } }, audio: false }); } catch (_) { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: camFacing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
      camVid.srcObject = camStream; await camVid.play().catch(() => {}); showBanner(`${camFacing === 'user' ? 'ရှေ့ကင်မရာ' : 'နောက်ကင်မရာ'} HD ဖွင့်ပြီးပါပြီ`);
    } catch (e) { showBanner(`Camera Error: ${e.message}`, false); }
  }
  document.getElementById('stPickCamBtn').onclick = openLocalCam;
  document.getElementById('stFlipCamBtn').onclick = () => { camFacing = camFacing === 'user' ? 'environment' : 'user'; openLocalCam(); };


  // ---- REAL-TIME CAMERA BACKGROUND REMOVAL (CHROMA KEY) & STUDIO PORTRAIT BLUR ----
  let camBgCustomImg = null;
  const chromaCanvas = document.createElement('canvas'); chromaCanvas.width = 320; chromaCanvas.height = 180;
  const chromaCtx = chromaCanvas.getContext('2d', { willReadFrequently: true });
  document.getElementById('stCamBgImgFile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const im = new Image();
    im.onload = () => { camBgCustomImg = im; document.getElementById('stCamVirtualBgSel').value = 'custom'; showBanner('Virtual Background ပုံတင်ပြီးပါပြီ'); };
    im.src = await fileToB64(f);
  });
  document.getElementById('stChromaSensSlider')?.addEventListener('input', (e) => {
    document.getElementById('stChromaSensLbl').textContent = e.target.value;
  });
  const syncBgBadge = () => {
    const m = document.getElementById('stCamBgModeSel')?.value || 'off';
    const b = document.getElementById('stBgModeBadge');
    const lbl = m === 'blur' ? 'Blur' : (m === 'chroma_green' ? 'Green Key' : (m === 'chroma_blue' ? 'Blue Key' : 'Off'));
    if (b) b.textContent = lbl;
    const fl = document.getElementById('stFsBgLbl'); if (fl) fl.textContent = lbl;
    document.getElementById('stFsBgCycleBtn')?.classList.toggle('active', m !== 'off');
  };
  document.getElementById('stCamBgModeSel')?.addEventListener('change', syncBgBadge);

  function drawCameraWithBgFx(ctx, src, x, y, w, h, opts = {}) {
    const bgMode = document.getElementById('stCamBgModeSel')?.value || 'off';
    if (bgMode === 'off' || src !== camVid) {
      return drawSourceTransformed(ctx, src, x, y, w, h, opts);
    }
    if (bgMode === 'blur') {
      // Studio Soft Portrait Blur: blurred full frame + crisp soft-feathered foreground subject!
      drawSourceTransformed(ctx, src, x, y, w, h, { ...opts, filter: `${opts.filter && opts.filter !== 'none' ? opts.filter + ' ' : ''}blur(10px)` });
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h * 0.56, w * 0.34, h * 0.44, 0, 0, Math.PI * 2);
      ctx.clip();
      drawSourceTransformed(ctx, src, x, y, w, h, opts);
      ctx.restore();
      return true;
    }
    // Real-Time Pixel Chroma Key Removal (Green Screen / Blue Screen)
    const vBg = document.getElementById('stCamVirtualBgSel')?.value || 'transparent';
    if (vBg !== 'transparent') {
      ctx.save();
      ctx.beginPath();
      if (opts.shape === 'circle') ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
      else if (opts.shape === 'rounded' && ctx.roundRect) ctx.roundRect(x, y, w, h, 18);
      else ctx.rect(x, y, w, h);
      ctx.clip();
      if (vBg === 'custom' && camBgCustomImg) {
        drawSourceTransformed(ctx, camBgCustomImg, x, y, w, h, { fit: 'cover' });
      } else {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        if (vBg === 'neon_esports') { g.addColorStop(0, '#0F172A'); g.addColorStop(0.5, '#1D4ED8'); g.addColorStop(1, '#BE123C'); }
        else { g.addColorStop(0, '#070B14'); g.addColorStop(1, '#1E293B'); }
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
    }
    if (src.readyState >= 2 && src.videoWidth) {
      chromaCtx.clearRect(0, 0, 320, 180);
      drawSourceTransformed(chromaCtx, src, 0, 0, 320, 180, { ...opts, shape: 'sharp' });
      const frameData = chromaCtx.getImageData(0, 0, 320, 180);
      const d = frameData.data;
      const sens = Number(document.getElementById('stChromaSensSlider')?.value || 48);
      const isBlue = bgMode === 'chroma_blue';
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const dom = isBlue ? (b - Math.max(r, g)) : (g - Math.max(r, b));
        if (dom > (95 - sens) && (isBlue ? b > 75 : g > 75)) {
          d[i + 3] = 0;
        } else if (dom > (75 - sens)) {
          d[i + 3] = Math.round(d[i + 3] * 0.35);
        }
      }
      chromaCtx.putImageData(frameData, 0, 0);
      ctx.save();
      ctx.beginPath();
      if (opts.shape === 'circle') ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
      else if (opts.shape === 'rounded' && ctx.roundRect) ctx.roundRect(x, y, w, h, 18);
      else ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.drawImage(chromaCanvas, x, y, w, h);
      ctx.restore();
    }
    return true;
  }

  function startCanvasLoop() {
    const cvEl = document.getElementById('studioCanvas'), ctx = cvEl.getContext('2d'); let W = cvEl.width || 1280, H = cvEl.height || 720;
    const resolveMain = () => {
      const m = document.getElementById('stMainSrcSel').value;
      const localScr = (nativeScreenActive && Date.now() - nativeScreenLastTs < 4500) ? nativeScreenImg : (matchVid.readyState >= 2 ? matchVid : null);
      const rem = remoteVid.readyState >= 2 ? remoteVid : null, locCam = camVid.readyState >= 2 ? camVid : null;
      return m === 'remote' ? (rem || localScr) : (m === 'local_screen' ? localScr : (m === 'local_cam' ? locCam : (localScr || rem || locCam)));
    };
    const resolvePip = (mainSrc) => {
      const p = document.getElementById('stPipSrcSel').value; if (p === 'off') return null;
      const rem = remoteVid.readyState >= 2 ? remoteVid : null, locCam = camVid.readyState >= 2 ? camVid : null;
      const pick = p === 'local_cam' ? locCam : (p === 'remote' ? rem : (locCam || rem));
      return pick && pick !== mainSrc ? pick : null;
    };
    const frame = () => {
      const wantW = aspectMode === 'portrait' ? 720 : 1280;
      const wantH = aspectMode === 'portrait' ? 1280 : 720;
      if (cvEl.width !== wantW || cvEl.height !== wantH) { cvEl.width = wantW; cvEl.height = wantH; W = wantW; H = wantH; }
      ctx.fillStyle = '#050912'; ctx.fillRect(0, 0, W, H);
      if (activeBroadcastScene === 'brb_slate') {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#070B14'); g.addColorStop(0.5, '#172554'); g.addColorStop(1, '#4C0519');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 46px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(document.getElementById('stTitleInp')?.value.trim() || 'TIVO STUDIO LIVE', W / 2, H / 2 - 22);
        ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 24px system-ui';
        ctx.fillText('STARTING SOON  •  BE RIGHT BACK', W / 2, H / 2 + 30);
        requestAnimationFrame(frame); return;
      }
      const fm = document.getElementById('stFaceFilterSel').value;
      const ff = fm === 'bright' ? 'brightness(1.13) contrast(1.08)' : (fm === 'crisp' ? 'brightness(1.05) contrast(1.1)' : 'none');
      const mainSrc = resolveMain(), pipSrc = resolvePip(mainSrc);
      if (mainSrc) { const isCam = mainSrc === camVid; (isCam ? drawCameraWithBgFx : drawSourceTransformed)(ctx, mainSrc, 0, 0, W, H, { rot: isCam ? camRot : mainRot, mirrorH: isCam ? camMirrorH : mainMirrorH, flipV: isCam ? camFlipV : false, fit: isCam ? 'cover' : 'contain', filter: isCam ? ff : 'none' }); }
      else { ctx.fillStyle = '#64748B'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Sources စခရင်မှ ကင်မရာ သို့မဟုတ် စခရင်ဖွင့်ပြီး HD Live စတင်နိုင်သည်', W / 2, H / 2); }
      if (pipSrc) {
        const shape = document.getElementById('stPipShapeSel').value, isLoc = pipSrc === camVid;
        (isLoc ? drawCameraWithBgFx : drawSourceTransformed)(ctx, pipSrc, pipBox.x, pipBox.y, pipBox.w, pipBox.h, { rot: isLoc ? camRot : 0, mirrorH: isLoc ? camMirrorH : false, flipV: isLoc ? camFlipV : false, shape, fit: 'cover', filter: ff });
        if (camFrameStyle !== 'none') {
          ctx.save();
          const fColors = { neon: '#38BDF8', gold: '#FACC15', crimson: '#F43F5E', glass: 'rgba(255,255,255,0.62)' };
          ctx.strokeStyle = fColors[camFrameStyle] || '#38BDF8';
          ctx.lineWidth = camFrameStyle === 'glass' ? 2.5 : 4;
          if (camFrameStyle === 'neon' || camFrameStyle === 'gold' || camFrameStyle === 'crimson') {
            ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
          }
          ctx.beginPath();
          if (shape === 'circle') ctx.arc(pipBox.x + pipBox.w / 2, pipBox.y + pipBox.h / 2, Math.min(pipBox.w, pipBox.h) / 2, 0, Math.PI * 2);
          else if (shape === 'rounded' && ctx.roundRect) ctx.roundRect(pipBox.x, pipBox.y, pipBox.w, pipBox.h, 18);
          else ctx.rect(pipBox.x, pipBox.y, pipBox.w, pipBox.h);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        if (!currentRoomId || activeDrag) { ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(pipBox.x + pipBox.w - 4, pipBox.y + pipBox.h - 4, 11, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      if (gfxBox.active && gfxBox.img) {
        drawSourceTransformed(ctx, gfxBox.img, gfxBox.x, gfxBox.y, gfxBox.w, gfxBox.h, { fit: 'contain' });
        if (!currentRoomId || activeDrag) { ctx.save(); ctx.strokeStyle = 'rgba(250,204,21,0.85)'; ctx.lineWidth = 2; ctx.strokeRect(gfxBox.x, gfxBox.y, gfxBox.w, gfxBox.h); ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.arc(gfxBox.x + gfxBox.w, gfxBox.y + gfxBox.h, 10, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      }

      // v45.0 PRO DRAGGABLE & RESIZABLE LIVE CANVAS OVERLAYS (ZERO STUDIO LOGO, REAL TEAM A/B LOGOS, TICKER & GIFT ALERT!)
      const ovL = window._stOvLayout || (window._stOvLayout = {
        scoreboard: { x: 0.5, y: 0.055, scale: 1.0 },
        ticker: { x: 0.5, y: 0.84, scale: 1.0 },
        wm: { x: 0.09, y: 0.08, scale: 1.0 },
      });

      // 1. Custom Creator Logo (ONLY if creator uploaded one — NEVER TIVO STUDIO app logo!)
      if (window._stWmVisible && window._stWmImg && window._stWmImg.complete && window._stWmImg.naturalWidth > 0) {
        const s = Math.round(W * (aspectMode === 'portrait' ? 0.14 : 0.08) * (ovL.wm.scale || 1));
        const wx = Math.round(ovL.wm.x * W - s / 2), wy = Math.round(ovL.wm.y * H - s / 2);
        ovL.wm._rect = { x: wx, y: wy, w: s, h: s };
        ctx.save(); ctx.globalAlpha = 0.95;
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(wx, wy, s, s, 14); ctx.clip(); }
        ctx.drawImage(window._stWmImg, wx, wy, s, s);
        ctx.restore();
      } else { ovL.wm._rect = null; }

      // 2. Tournament Scoreboard WITH REAL TEAM A & TEAM B LOGOS + WINNER BANNER (Draggable & Resizable!)
      if (document.getElementById('stRoomKindSel')?.value === 'tournament') {
        const sc = ovL.scoreboard.scale || 1;
        const tA = (document.getElementById('stTeamAName')?.value || 'TEAM A').slice(0, 14);
        const tB = (document.getElementById('stTeamBName')?.value || 'TEAM B').slice(0, 14);
        const sA = document.getElementById('stScoreAVal')?.value || '0';
        const sB = document.getElementById('stScoreBVal')?.value || '0';
        const imgA = document.getElementById('stTeamALogoPrev');
        const imgB = document.getElementById('stTeamBLogoPrev');
        const bw = Math.min(W - 20, Math.round((aspectMode === 'portrait' ? 640 : 740) * sc));
        const bh = Math.round(68 * sc);
        const bx = Math.max(8, Math.min(W - bw - 8, Math.round(ovL.scoreboard.x * W - bw / 2)));
        const by = Math.max(8, Math.min(H - bh - 8, Math.round(ovL.scoreboard.y * H - bh / 2)));
        ovL.scoreboard._rect = { x: bx, y: by, w: bw, h: bh };
        const logoSz = Math.round(bh - 14);

        ctx.save();
        ctx.fillStyle = 'rgba(7,12,24,0.90)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14 * sc); ctx.fill(); } else ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = 'rgba(56,189,248,0.72)'; ctx.lineWidth = 2; ctx.stroke();

        // Draw Team A Logo (left)
        if (imgA && imgA.complete && imgA.naturalWidth > 0) {
          ctx.save();
          if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx + 8, by + 7, logoSz, logoSz, 10); ctx.clip(); }
          ctx.drawImage(imgA, bx + 8, by + 7, logoSz, logoSz);
          ctx.restore();
        }
        // Draw Team B Logo (right)
        if (imgB && imgB.complete && imgB.naturalWidth > 0) {
          ctx.save();
          if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx + bw - logoSz - 8, by + 7, logoSz, logoSz, 10); ctx.clip(); }
          ctx.drawImage(imgB, bx + bw - logoSz - 8, by + 7, logoSz, logoSz);
          ctx.restore();
        }

        ctx.fillStyle = '#38BDF8'; ctx.font = `bold ${Math.round(20 * sc)}px system-ui`; ctx.textAlign = 'right';
        ctx.fillText(tA, bx + bw / 2 - Math.round(58 * sc), by + Math.round(bh * 0.62));
        ctx.fillStyle = '#F8FAFC'; ctx.font = `900 ${Math.round(28 * sc)}px system-ui`; ctx.textAlign = 'center';
        ctx.fillText(`${sA} : ${sB}`, bx + bw / 2, by + Math.round(bh * 0.64));
        ctx.fillStyle = '#F87171'; ctx.font = `bold ${Math.round(20 * sc)}px system-ui`; ctx.textAlign = 'left';
        ctx.fillText(tB, bx + bw / 2 + Math.round(58 * sc), by + Math.round(bh * 0.62));

        if (window._stWinnerSide === 'A' || window._stWinnerSide === 'B') {
          const wTxt = `${window._stWinnerSide === 'A' ? tA : tB}  WINS!`;
          ctx.fillStyle = window._stWinnerSide === 'A' ? 'rgba(16,185,129,0.95)' : 'rgba(225,29,72,0.95)';
          const ww = Math.round(300 * sc), wh = Math.round(38 * sc), wx = Math.round(bx + (bw - ww) / 2), wy = by + bh + 8;
          if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 999); ctx.fill(); } else ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = '#FFF'; ctx.font = `900 ${Math.round(18 * sc)}px system-ui`; ctx.textAlign = 'center';
          ctx.fillText(wTxt, wx + ww / 2, wy + Math.round(wh * 0.68));
        }
        ctx.restore();
      } else { ovL.scoreboard._rect = null; }

      // 3. Custom On-Screen Ticker / Announcement Text (Draggable & Resizable!)
      const tickTxt = (window._stLiveTicker || '').trim();
      if (tickTxt && document.getElementById('stShowGiftsOnStageChk')?.checked !== false) {
        const sc = ovL.ticker.scale || 1;
        const tw = Math.min(W - 24, Math.round(W * 0.90 * Math.min(1.1, sc))), th = Math.round(46 * sc);
        const tx = Math.max(12, Math.min(W - tw - 12, Math.round(ovL.ticker.x * W - tw / 2)));
        const ty = Math.max(12, Math.min(H - th - 12, Math.round(ovL.ticker.y * H - th / 2)));
        ovL.ticker._rect = { x: tx, y: ty, w: tw, h: th };
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 10); ctx.fill(); } else ctx.fillRect(tx, ty, tw, th);
        ctx.fillStyle = '#FACC15'; ctx.fillRect(tx, ty, 6, th);
        ctx.fillStyle = '#F8FAFC'; ctx.font = `bold ${Math.round(19 * sc)}px system-ui`; ctx.textAlign = 'left';
        ctx.fillText(tickTxt.slice(0, 72), tx + 18, ty + Math.round(th * 0.65));
        ctx.restore();
      } else { ovL.ticker._rect = null; }

      // 4. Live Gift Alert Banner WITH SENDER PROFILE AVATAR + NAME + MESSAGE directly on Live Video!
      const ga = window._stActiveGiftAlert;
      if (ga && Date.now() < ga.expiresAt && document.getElementById('stShowGiftsOnStageChk')?.checked !== false) {
        const gw = Math.min(W - 32, 560), gh = ga.message ? 88 : 66;
        const gx = Math.round((W - gw) / 2), gy = Math.round(H * 0.16);
        ctx.save();
        ctx.fillStyle = 'rgba(7,12,24,0.92)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 16); ctx.fill(); } else ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = ga.color || '#FACC15'; ctx.lineWidth = 3; ctx.stroke();
        if (ga._avImg && ga._avImg.complete && ga._avImg.naturalWidth > 0) {
          ctx.save(); ctx.beginPath(); ctx.arc(gx + 36, gy + gh / 2, 24, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(ga._avImg, gx + 12, gy + gh / 2 - 24, 48, 48); ctx.restore();
        }
        ctx.fillStyle = '#F8FAFC'; ctx.font = '900 20px system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`${ga.senderName} → ${ga.giftName}${ga.amountMmk > 0 ? ` (${Number(ga.amountMmk).toLocaleString()} K)` : ''}`, gx + 72, gy + 34);
        if (ga.message) {
          ctx.fillStyle = '#FDE047'; ctx.font = 'bold 17px system-ui';
          ctx.fillText(ga.message.slice(0, 48), gx + 72, gy + 64);
        }
        ctx.restore();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  async function syncRoomMetadata(toast = true) {
    const payload = {
      id: currentRoomId || undefined, kind: document.getElementById('stRoomKindSel').value === 'tournament' ? 'tournament' : 'regular', aspectMode, isLive: true,
      title: document.getElementById('stTitleInp').value.trim() || 'TIVO Creator Live', game: document.getElementById('stGameInp').value.trim() || 'Mobile Legends: Bang Bang',
      seriesLabel: document.getElementById('stSeriesInp').value.trim(), casterName: document.getElementById('stCasterInp').value.trim(), channelName: document.getElementById('stCasterInp').value.trim() || 'Creator Channel',
      teamAName: document.getElementById('stTeamAName').value.trim(), teamBName: document.getElementById('stTeamBName').value.trim(),
      teamAScore: Number(document.getElementById('stScoreAVal').value) || 0, teamBScore: Number(document.getElementById('stScoreBVal').value) || 0,
      ...(teamALogoB64 ? { teamALogoBase64: teamALogoB64 } : {}), ...(teamBLogoB64 ? { teamBLogoBase64: teamBLogoB64 } : {}),
      onScreenTexts: onScreenTexts.filter((x) => x.text.trim()),
      winnerSide: window._stWinnerSide || '',
      liveTicker: window._stLiveTicker || '',
    };
    const d = await (await fetch(api('/api/studio/rooms'), { method: 'POST', headers: hdr(), body: JSON.stringify(payload) })).json();
    if (d.ok && d.room) { currentRoomId = d.room.id; teamALogoB64 = ''; teamBLogoB64 = ''; if (toast) showBanner('Scoreboard, Team Logo & စာသားများ ချက်ချင်း Sync လုပ်ပြီးပါပြီ'); refreshRooms(); return d.room; }
    if (toast) showBanner(d.error || 'Sync မအောင်မြင်ပါ', false);
    return null;
  }
  document.getElementById('stSyncOverlayBtn').onclick = () => syncRoomMetadata(true);

  async function attachViewerPeer(viewerSocketId) {
    if (!broadcastStream || !currentRoomId) return;
    if (viewerPcs.has(viewerSocketId)) { try { viewerPcs.get(viewerSocketId).close(); } catch (_) {} viewerPcs.delete(viewerSocketId); }
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); viewerPcs.set(viewerSocketId, pc);
    broadcastStream.getTracks().forEach((tr) => pc.addTrack(tr, broadcastStream));
    pc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { candidate: ev.candidate } }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { viewerPcs.delete(viewerSocketId); document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`; } };
    try {
      const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { sdp: pc.localDescription } });
      document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`;
      if (window.TivoAndroid?.updateFloatingStats) { try { window.TivoAndroid.updateFloatingStats(viewerPcs.size); } catch (_) {} }
    } catch (_) {}
  }
  socket.on('studio:viewer-joined', ({ roomId, viewerSocketId }) => { if (roomId === currentRoomId && viewerSocketId) attachViewerPeer(viewerSocketId); });
  socket.on('studio:viewer-left', ({ viewerSocketId }) => { const pc = viewerPcs.get(viewerSocketId); if (pc) { try { pc.close(); } catch (_) {} viewerPcs.delete(viewerSocketId); } document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`; });
  socket.on('live:webrtc-signal', async ({ fromSocketId, roomId, signal }) => { if (roomId !== currentRoomId) return; const pc = viewerPcs.get(fromSocketId); if (!pc || !signal) return; try { if (signal.sdp) await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp)); if (signal.candidate) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)); } catch (_) {} });

  document.getElementById('stGoLiveBtn').onclick = async () => {
    try {
      if (!matchStream && !camStream && !remoteStream && !nativeScreenActive) await openLocalCam();
      const rm = await syncRoomMetadata(false); if (!rm) return showBanner('Live Room ဖန်တီးမရပါ', false);
      if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
      if (document.getElementById('stMicAudToggle').checked) { try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); } catch (_) {} }
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination(), analyser = audioCtx.createAnalyser(); analyser.fftSize = 256;
      intGain = audioCtx.createGain(); micGain = audioCtx.createGain(); const comp = audioCtx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 6; const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 95; intGain.connect(dest); intGain.connect(analyser); micGain.connect(hp); hp.connect(comp); comp.connect(dest); comp.connect(analyser); applyMixer();
      if (matchStream?.getAudioTracks().length) audioCtx.createMediaStreamSource(matchStream).connect(intGain);
      if (remoteStream?.getAudioTracks().length) audioCtx.createMediaStreamSource(remoteStream).connect(intGain);
      if (micStream?.getAudioTracks().length) audioCtx.createMediaStreamSource(micStream).connect(micGain);
      broadcastStream = new MediaStream([...document.getElementById('studioCanvas').captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      meterTimer = setInterval(() => { analyser.getByteFrequencyData(dataArr); document.getElementById('stAudioMeter').style.width = `${Math.min(100, Math.round((dataArr.reduce((a, b) => a + b, 0) / dataArr.length) * 1.8))}%`; }, 90);
      recChunks = []; lastRecBlob = null; liveStartedAt = Date.now(); document.getElementById('stPostLiveCard').style.display = 'none';
      const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || 'video/webm';
      try { mediaRec = new MediaRecorder(broadcastStream, { mimeType, videoBitsPerSecond: 3200000, audioBitsPerSecond: 128000 }); mediaRec.ondataavailable = (ev) => { if (ev.data?.size) recChunks.push(ev.data); }; mediaRec.start(1000); } catch (_) { mediaRec = null; }
      socket.emit('live:room-join', { roomId: rm.id });
      socket.emit('studio:broadcast-start', { roomId: rm.id, streamerKey, userToken }, (ack) => {
        if (!ack?.ok) return showBanner(ack?.error || 'Live စတင်မရပါ', false);
        const b = document.getElementById('stLiveBadge'); b.innerHTML = `<span class="st-live-dot"></span><span>${ack.pending ? 'PENDING REVIEW' : 'ON AIR HD'}</span>`; b.className = `st-pill ${ack.pending ? 'warn' : 'live'}`;
        document.getElementById('stGoLiveBtn').style.display = 'none'; document.getElementById('stStopLiveBtn').style.display = 'inline-flex'; const _saSlot = document.getElementById('studioPromoAdSlot'); if (_saSlot) _saSlot.style.display = 'none';
        showBanner(ack.pending ? 'Live တောင်းဆိုမှု ပို့ပြီးပါပြီ — စိစစ်အတည်ပြုပြီးသည်နှင့် User ဘက်တန်းပေါ်ပါမည်' : 'WebRTC HD Live စတင်ထုတ်လွှင့်နေပါပြီ');
      });
    } catch (e) { showBanner(`Live Error: ${e.message}`, false); }
  };

  document.getElementById('stStopLiveBtn').onclick = () => {
    const durSec = Math.max(1, Math.round((Date.now() - liveStartedAt) / 1000));
    const durText = `${String(Math.floor(durSec / 60)).padStart(2, '0')}:${String(durSec % 60).padStart(2, '0')}`;
    const finalize = () => {
      if (recChunks.length) {
        lastRecBlob = new Blob(recChunks, { type: 'video/webm' }); if (lastRecUrl) { try { URL.revokeObjectURL(lastRecUrl); } catch (_) {} }
        lastRecUrl = URL.createObjectURL(lastRecBlob); document.getElementById('stRecPreviewVid').src = lastRecUrl;
        document.getElementById('stRecDurBadge').textContent = durText; document.getElementById('stHlTitleInp').value = document.getElementById('stTitleInp').value.trim() || 'TIVO Highlight';
        document.getElementById('stHlGameInp').value = document.getElementById('stGameInp').value.trim() || 'MLBB';
        document.getElementById('stPostLiveCard').style.display = 'block'; window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    if (mediaRec && mediaRec.state !== 'inactive') { mediaRec.onstop = finalize; try { mediaRec.stop(); } catch (_) { finalize(); } } else finalize();
    viewerPcs.forEach((pc) => { try { pc.close(); } catch (_) {} }); viewerPcs.clear(); broadcastStream = null;
    if (nativeScreenActive && window.TivoAndroid?.stopPhoneScreenCapture) { try { window.TivoAndroid.stopPhoneScreenCapture(); } catch (_) {} }
    nativeScreenActive = false; clearInterval(meterTimer); document.getElementById('stAudioMeter').style.width = '0%';
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; intGain = null; micGain = null; }
    socket.emit('studio:broadcast-stop', { roomId: currentRoomId, removeRoom: true }, () => {
      currentRoomId = ''; const b = document.getElementById('stLiveBadge'); b.innerHTML = '<span class="st-live-dot"></span><span>OFFLINE</span>'; b.className = 'st-pill';
      document.getElementById('stViewerBadge').textContent = '0 ကြည့်ရှုနေ'; document.getElementById('stGoLiveBtn').style.display = 'inline-flex'; document.getElementById('stStopLiveBtn').style.display = 'none';
      showBanner('Live ရပ်တန့်ပြီးပါပြီ'); refreshRooms();
    });
  };
  document.getElementById('stDownloadRecBtn').onclick = () => { if (!lastRecUrl) return; const a = document.createElement('a'); a.href = lastRecUrl; a.download = `TIVO-LIVE-${Date.now()}.webm`; document.body.appendChild(a); a.click(); a.remove(); };
  document.getElementById('stUploadHlBtn').onclick = async () => {
    if (!lastRecBlob) return showBanner('Record ဗီဒီယို မရှိပါ', false);
    if (lastRecBlob.size > 48 * 1024 * 1024) return showBanner('48MB ထက်ကြီးနေ၍ ဖုန်းထဲသိမ်းပြီး YouTube မှတင်ပေးပါ', false);
    const btn = document.getElementById('stUploadHlBtn'); btn.disabled = true;
    try {
      const d = await (await fetch(api('/api/studio/highlights'), { method: 'POST', headers: hdr(), body: JSON.stringify({ title: document.getElementById('stHlTitleInp').value.trim() || 'TIVO Highlight', game: document.getElementById('stHlGameInp').value.trim() || 'MLBB', duration: document.getElementById('stRecDurBadge').textContent || '', videoBase64: await fileToB64(lastRecBlob) }) })).json();
      if (d.ok) { document.getElementById('stPostLiveCard').style.display = 'none'; showBanner('Highlights ထဲ တင်ပြီးပါပြီ'); } else showBanner(d.error || 'တင်မရပါ', false);
    } finally { btn.disabled = false; }
  };
  document.getElementById('stDismissRecBtn').onclick = () => { document.getElementById('stPostLiveCard').style.display = 'none'; };

  function renderStudioCmFeed() {
    const box = document.getElementById('stLiveCmFeed'); if (!box) return;
    box.innerHTML = stRoomComments.slice(-100).map((c) => `<div class="st-cm-item ${c.isHost ? 'host' : ''}"><img src="${esc(c.avatar || '/assets/images/studio-logo.png?v=450')}" onerror="this.src='/assets/images/studio-logo.png?v=450'" alt="" /><div class="st-cm-body"><strong>${esc(c.name)}</strong>${(c.isOfficial || c.isStudioVerified) ? ' ' + CREATOR_TICK_SVG : (c.isUserVerified || c.isVerified ? ' ' + BLUE_TICK_SVG : '')}${c.isOfficial ? ' <span class="st-pill blue" style="padding:0 5px;font-size:9px;">Official</span>' : (c.isHost ? ' <span class="st-pill warn" style="padding:0 5px;font-size:9px;">Host</span>' : '')}<span style="margin-left:5px;">${esc(c.text)}</span></div><div style="display:flex;gap:4px;flex-shrink:0;"><button type="button" class="st-btn st-btn-sm st-cm-pin" data-cid="${esc(c.id)}" style="padding:4px 6px;" title="Pin">${ICO_PIN}</button><button type="button" class="st-btn st-btn-sm st-btn-danger st-cm-del" data-cid="${esc(c.id)}" style="padding:4px 6px;" title="Delete">${ICO_DEL}</button></div></div>`).join('') || '<div style="text-align:center;color:var(--st-muted);font-size:12px;padding:24px;">Live မှတ်ချက် မရှိသေးပါ</div>';
    box.scrollTop = box.scrollHeight;
    box.querySelectorAll('.st-cm-pin').forEach((b) => { b.onclick = () => { if (currentRoomId) socket.emit('live:room-pin-comment', { roomId: currentRoomId, commentId: b.dataset.cid, token: userToken, streamerKey }); }; });
    box.querySelectorAll('.st-cm-del').forEach((b) => { b.onclick = () => { if (currentRoomId) socket.emit('live:room-delete-comment', { roomId: currentRoomId, commentId: b.dataset.cid, token: userToken, streamerKey }); }; });
  }
  document.getElementById('stHostCmForm').onsubmit = (e) => {
    e.preventDefault(); const inp = document.getElementById('stHostCmInp'), text = inp.value.trim(); if (!text) return;
    if (!currentRoomId) return showBanner('Live စတင်ပြီးမှ မှတ်ချက်ပြန်ရေးနိုင်ပါသည်', false);
    inp.value = ''; socket.emit('live:room-comment', { roomId: currentRoomId, token: userToken, streamerKey, text });
  };
  document.getElementById('stUnpinCmBtn').onclick = () => { if (currentRoomId) socket.emit('live:room-pin-comment', { roomId: currentRoomId, commentId: '', token: userToken, streamerKey }); };
  socket.on('live:room-new-comment', (c) => {
    if (!c || (currentRoomId && c.roomId !== currentRoomId)) return;
    stRoomComments.push(c); if (stRoomComments.length > 120) stRoomComments = stRoomComments.slice(-120);
    renderStudioCmFeed();
    if (typeof renderFsChat === 'function') renderFsChat();
    if (typeof window._stRenderInlineCm === 'function') window._stRenderInlineCm();
    if (window.TivoAndroid?.pushFloatingCm) { try { window.TivoAndroid.pushFloatingCm(`${c.name}: ${c.text}`); } catch (_) {} }
    if (activeScreen !== 'chat') { stCmUnread++; ['stDesktopCmBadge', 'stMobileCmBadge'].forEach((id) => { const el = document.getElementById(id); if (el) { el.textContent = stCmUnread > 99 ? '99+' : String(stCmUnread); el.style.display = 'inline-flex'; } }); }
    if (document.getElementById('stTtsReadCmChk')?.checked && !c.isHost && 'speechSynthesis' in window) { try { const u = new SpeechSynthesisUtterance(`${c.name} says ${c.text}`); u.lang = /[\u1000-\u109F]/.test(c.text) ? 'my-MM' : 'en-US'; window.speechSynthesis.speak(u); } catch (_) {} }
  });
  socket.on('live:room-pinned', ({ roomId, pinnedComment }) => { if (roomId !== currentRoomId) return; const pv = document.getElementById('stPinnedCmView'), pt = document.getElementById('stPinnedCmTxt'); if (pinnedComment?.text) { pv.style.display = 'flex'; pt.textContent = `${pinnedComment.name}: ${pinnedComment.text}`; } else pv.style.display = 'none'; });
  socket.on('live:room-comment-deleted', ({ roomId, commentId }) => { if (roomId === currentRoomId) { stRoomComments = stRoomComments.filter((x) => x.id !== commentId); renderStudioCmFeed(); } });
  socket.on('studio:approved', ({ roomId }) => { if (roomId === currentRoomId) { const b = document.getElementById('stLiveBadge'); b.innerHTML = '<span class="st-live-dot"></span><span>ON AIR HD</span>'; b.className = 'st-pill live'; showBanner('Live လွှင့်ခွင့် အတည်ပြုပြီးပါပြီ — User ဘက်တွင် တိုက်ရိုက်ပေါ်နေပါပြီ'); } });
  socket.on('studio:force-stop', ({ roomId, reason }) => { if (!roomId || roomId === currentRoomId) { document.getElementById('stStopLiveBtn')?.click(); showBanner(reason || 'ဤ Live ကို ပိတ်သိမ်းလိုက်ပါပြီ', false); } });
  socket.on('studio:admin-warning', ({ message }) => { showBanner(`Official သတိပေးချက်: ${message || 'Live စည်းကမ်းချက်များကို လိုက်နာပါ'}`, false); });
  window.addEventListener('pagehide', () => { if (currentRoomId) { try { navigator.sendBeacon(api(`/api/studio/rooms/${encodeURIComponent(currentRoomId)}/stop-beacon`)); } catch (_) {} } });

  async function refreshRooms() { const d = await (await fetch(api('/api/live/rooms'), { cache: 'no-store' })).json(); renderRoomsList(d.rooms || []); }
  function renderRoomsList(rooms) {
    const box = document.getElementById('stActiveRoomsList');
    box.innerHTML = rooms.map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;border-radius:11px;background:var(--st-card);border:1px solid var(--st-border);flex-wrap:wrap;"><div style="min-width:0;"><strong style="font-size:12.5px;display:block;">${esc(r.title)}</strong><span style="font-size:11px;color:var(--st-sub);">${esc(r.channelName)} • ${esc((r.activePlatform || 'HD').toUpperCase())} • ${esc(r.teamA?.name || '')} ${r.teamA?.score ?? 0}:${r.teamB?.score ?? 0} ${esc(r.teamB?.name || '')}</span></div><button type="button" class="st-btn st-btn-sm st-btn-danger st-rm-room" data-id="${esc(r.id)}">ရပ်မည်</button></div>`).join('') || '<div style="font-size:12px;color:var(--st-muted);">လက်ရှိ လွှင့်နေသော Live မရှိသေးပါ</div>';
    box.querySelectorAll('.st-rm-room').forEach((b) => { b.onclick = async () => { await fetch(api(`/api/studio/rooms/${b.dataset.id}`), { method: 'DELETE', headers: hdr() }); showBanner('Live ဖျက်ချပြီးပါပြီ'); refreshRooms(); }; });
  }
  socket.on('live:rooms-updated', (p) => renderRoomsList(p?.rooms || []));

  async function loadSupportThread() {
    const box = document.getElementById('stSupportFeed'); if (!box) return;
    if (!userToken) { box.innerHTML = '<div style="text-align:center;color:var(--st-muted);font-size:12px;padding:20px;">Support Team သို့ တိုက်ရိုက်စာပို့ရန် အကောင့်ဖြင့် ဝင်ရောက်ပါ</div>'; return; }
    try {
      const d = await (await fetch(api('/api/studio/support/thread'), { headers: hdr(), cache: 'no-store' })).json();
      if (d.ok && d.thread?.messages) { box.innerHTML = d.thread.messages.map((m) => `<div class="st-sup-msg ${m.sender === 'user' ? 'user' : 'other'}"><div style="font-size:10px;opacity:0.75;margin-bottom:2px;font-weight:800;">${esc(m.senderName || (m.sender === 'user' ? 'You' : 'TIVO Support'))}</div><div>${esc(m.text || '')}</div></div>`).join(''); box.scrollTop = box.scrollHeight; }
    } catch (_) {}
  }
  document.getElementById('stSupportForm')?.addEventListener('submit', async (e) => {
    e.preventDefault(); if (!userToken) return showBanner('Support စာပို့ရန် အကောင့်ဝင်ထားရန် လိုအပ်ပါသည်', false);
    const inp = document.getElementById('stSupportInp'), text = inp.value.trim(); if (!text) return; inp.value = '';
    const d = await (await fetch(api('/api/studio/support/message'), { method: 'POST', headers: hdr(), body: JSON.stringify({ text }) })).json();
    if (d.ok) { loadSupportThread(); showBanner('Support Team ထံ စာပို့ပြီးပါပြီ'); } else showBanner(d.error || 'ပို့မရပါ', false);
  });


  function hydrateStudioProfile(res) {
    const p = res.profile || {};
    document.getElementById('stProfAvatar').src = p.avatar || res.avatar || '/assets/images/studio-logo.png?v=450';
    const _stName = p.channelName || p.name || res.channelName || 'Creator';
    const _stId = p.studioId || p.userId || res.userId || 'ST-000000';
    document.getElementById('stProfNameLbl').textContent = _stName;
    document.getElementById('stProfBlueTick').innerHTML = (p.studioVerified || res.studioVerified) ? CREATOR_TICK_SVG : (p.userVerified ? BLUE_TICK_SVG : '');
    document.getElementById('stProfUidPill').textContent = _stId;
    const abVer = document.getElementById('stAboutVerVal'); if (abVer) abVer.textContent = 'v' + getStudioVer();
    const abId = document.getElementById('stAboutIdVal'); if (abId) abId.textContent = _stId;
    const abSub = document.getElementById('stAboutRowSub'); if (abSub) abSub.textContent = `TIVO STUDIO • v${getStudioVer()} • ${_stId}`;
    const abSec = document.getElementById('stAboutSecVal'); if (abSec) abSec.textContent = (p.studioVerified || res.studioVerified) ? 'Verified Shield Active' : 'Encrypted Session';
    document.getElementById('stProfEmailLbl').textContent = p.email || 'Official Caster Key';
    document.getElementById('stProfBioLbl').textContent = p.studioBio || '';
    document.getElementById('stProfNameInp').value = _stName;
    document.getElementById('stProfPhoneInp').value = p.phone || '';
    document.getElementById('stProfMlbbInp').value = p.mlbbId || '';
    document.getElementById('stProfBioInp').value = p.studioBio || '';
    if (p.lang && ST_DICT[p.lang]) applyStudioLang(p.lang);
    document.getElementById('stStatLives').textContent = String(p.completedLives || 0);
    document.getElementById('stStatFollowers').textContent = String(res.followersCount || 0);
    document.getElementById('stStatBlue').textContent = (p.verified || res.verified) ? 'Verified' : 'Standard';
    document.getElementById('stStatVer').textContent = 'v' + getStudioVer();
    loadStudioBlueMark();
  }

  document.getElementById('stOpenEditProfBtn').onclick = () => openModal('stEditProfModal');
  document.getElementById('stOpenPwBtn').onclick = () => openModal('stPwModal');
  document.getElementById('stOpenBlueMarkBtn').onclick = () => { openModal('stBlueMarkModal'); loadStudioBlueMark(); };
  document.getElementById('stProfAvatarFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f || !userToken) return;
    const d = await (await fetch(api('/api/studio/profile'), { method: 'POST', headers: hdr(), body: JSON.stringify({ avatarBase64: await compressLogoToDataUrl(f, 320) }) })).json();
    const np = d.studioAccount || d.profile; if (d.ok && np) { document.getElementById('stProfAvatar').src = np.avatar; document.getElementById('stTopAvatar').src = np.avatar; showBanner('ပရိုဖိုင်ပုံ ပြောင်းလဲပြီးပါပြီ'); loadStudioBlueMark(); }
  };
  document.getElementById('stProfSaveBtn').onclick = async () => {
    if (!userToken) return showBanner('အကောင့်ဝင်ထားမှ ပြင်ဆင်နိုင်ပါသည်', false);
    const d = await (await fetch(api('/api/studio/profile'), { method: 'POST', headers: hdr(), body: JSON.stringify({ name: document.getElementById('stProfNameInp').value.trim(), phone: document.getElementById('stProfPhoneInp').value.trim(), mlbbId: document.getElementById('stProfMlbbInp').value.trim(), studioBio: document.getElementById('stProfBioInp').value.trim(), lang: studioLang }) })).json();
    const np2 = d.studioAccount || d.profile; if (d.ok && np2) { const cname = np2.channelName || np2.name || 'Creator'; document.getElementById('stProfNameLbl').textContent = cname; document.getElementById('stTopUserName').textContent = cname; document.getElementById('stProfBioLbl').textContent = np2.studioBio || ''; document.getElementById('stCasterInp').value = cname; closeModal('stEditProfModal'); showBanner('ပရိုဖိုင် သိမ်းဆည်းပြီးပါပြီ'); loadStudioBlueMark(); }
    else showBanner(d.error || 'Error', false);
  };
  document.getElementById('stSavePwBtn').onclick = async () => {
    if (!userToken) return showBanner('အကောင့်ဝင်ထားမှ Password ပြောင်းနိုင်ပါသည်', false);
    const newPassword = document.getElementById('stNewPwInp').value; if (!newPassword || newPassword.length < 6) return showBanner('Password အသစ် အနည်းဆုံး ၆ လုံး ထည့်ပါ', false);
    const d = await (await fetch(api('/api/studio/change-password'), { method: 'POST', headers: hdr(), body: JSON.stringify({ currentPassword: document.getElementById('stCurPwInp').value, newPassword }) })).json();
    if (d.ok) { document.getElementById('stCurPwInp').value = ''; document.getElementById('stNewPwInp').value = ''; closeModal('stPwModal'); showBanner('Password ပြောင်းလဲပြီးပါပြီ'); }
    else showBanner(d.error || 'Password မမှန်ကန်ပါ', false);
  };

  let stBmFront = '', stBmBack = '', stBmSelfie = '', stBmChProof = '';
  const bindStKyc = (inpId, prevId, setter) => {
    document.getElementById(inpId)?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const b64 = await compressLogoToDataUrl(f, 900);
      setter(b64);
      const pv = document.getElementById(prevId); if (pv) { pv.src = b64; pv.style.display = 'block'; }
    });
  };
  bindStKyc('stBmFrontFile', 'stBmFrontPrev', (v) => { stBmFront = v; });
  bindStKyc('stBmBackFile', 'stBmBackPrev', (v) => { stBmBack = v; });
  bindStKyc('stBmSelfieFile', 'stBmSelfiePrev', (v) => { stBmSelfie = v; });
  bindStKyc('stBmChProofFile', 'stBmChProofPrev', (v) => { stBmChProof = v; });

  async function loadStudioBlueMark() {
    if (!userToken) { document.getElementById('stBmBanner').textContent = 'Studio Creator Mark လျှောက်ထားရန် အကောင့်ဖြင့် ဝင်ရောက်ထားရန် လိုအပ်ပါသည်။'; return; }
    try {
      const d = await (await fetch(api('/api/verification/status?type=studio'), { headers: hdr(), cache: 'no-store' })).json(); if (!d.ok) return;
      const ban = document.getElementById('stBmBanner'), frm = document.getElementById('stBmForm');
      document.getElementById('stStatBlue').textContent = d.verified ? 'Creator Mark' : (d.pendingRequest ? 'Pending' : 'Standard');
      document.getElementById('stBmSubLbl').textContent = d.verified ? `Official Creator (${d.verifiedCode || 'Verified'})` : (d.pendingRequest ? '18+ Creator KYC စိစစ်နေဆဲ' : 'တရားဝင် Studio Creator Mark (18+ KYC)');
      if (d.verified) { ban.innerHTML = `<strong style="color:#FACC15;">TIVO STUDIO Official Creator Mark + Security Shield Active</strong><div style="font-size:11.5px;color:var(--st-sub);margin-top:4px;">Verified ID: ${esc(d.verifiedCode || 'OFFICIAL')} • Anti-Impersonation Lock & Real-Time Login Alerts Active</div>`; frm.style.display = 'none'; }
      else if (d.pendingRequest) { ban.innerHTML = `<div style="display:flex;align-items:center;gap:11px;"><span class="bm-spin-ring"></span><div><strong style="color:#FBBF24;">Studio Creator Mark လျှောက်ထားနေသည် (Pending Review)</strong><div style="font-size:11.5px;color:var(--st-sub);margin-top:2px;">Channel: ${esc(d.pendingRequest.channelName)} • စိစစ်အတည်ပြုပြီးမှသာ Creator Mark အမှန်ခြစ် ပေါ်လာပါမည်။</div></div></div>`; frm.style.display = 'none'; }
      else if (d.cooldownDaysLeft > 0) { ban.innerHTML = `<strong style="color:#F87171;">ပယ်ချခံထားရပါသည် (${esc(d.lastRejectionReason || '')}) — ${d.cooldownDaysLeft} ရက်အကြာ ပြန်လျှောက်နိုင်ပါမည်။</strong>`; frm.style.display = 'none'; }
      else { ban.innerHTML = '<strong>Studio Creator Mark (18+ KYC) စည်းကမ်းချက်များ:</strong><div style="color:var(--st-sub);margin-top:3px;">အသက် ၁၈ နှစ်ပြည့်ပြီးသူဖြစ်ရမည်။ မှတ်ပုံတင် အရှေ့/အနောက် + မှတ်ပုံတင်ကိုင် Selfie + Channel ပိုင်ဆိုင်ကြောင်း Screenshot ၄ ပုံလုံး စိစစ်အတည်ပြုမှသာ ရရှိပါမည်။</div>'; frm.style.display = d.canApply ? 'flex' : 'none'; }
      
    } catch (_) {}
  }

  document.getElementById('stBmForm').onsubmit = async (e) => {
    e.preventDefault();
    if (!stBmFront) return showBanner('မှတ်ပုံတင် / Passport ဓာတ်ပုံ ၁ ပုံ တင်ပေးပါ', false);
    const btn = document.getElementById('stBmSubmitBtn'); btn.disabled = true;
    try {
      const d = await (await fetch(api('/api/verification/apply'), {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({
          badgeType: 'studio',
          fullName: document.getElementById('stBmFullName').value.trim(),
          dob: document.getElementById('stBmDob').value,
          idType: document.getElementById('stBmIdType').value,
          idNumber: document.getElementById('stBmIdNumber').value.trim(),
          channelName: document.getElementById('stBmChannel').value.trim(),
          region: document.getElementById('stBmRegion').value.trim(),
          category: document.getElementById('stBmCategory').value,
          socialUrl: document.getElementById('stBmSocialUrl').value.trim(),
          externalFollowers: document.getElementById('stBmExtFol').value.trim(),
          reason: document.getElementById('stBmReason').value.trim(),
          agreeDeclaration: Boolean(document.getElementById('stBmDeclareChk').checked),
          idFrontBase64: stBmFront,
          idBackBase64: stBmBack,
          selfieWithIdBase64: stBmSelfie,
          channelProofBase64: stBmChProof,
        }),
      })).json();
      if (d.ok) { showBanner('Studio Creator Mark (18+ KYC) လျှောက်လွှာ တင်သွင်းပြီးပါပြီ'); loadStudioBlueMark(); }
      else showBanner(d.error || 'လျှောက်ထားမရပါ', false);
    } finally { btn.disabled = false; }
  };

  // ---- FULL-SCREEN IMMERSIVE BROADCAST CONTROLLER (TIKTOK / YOUTUBE / FACEBOOK LIVE STYLE) ----
  let fsTimerInterval = null;
  const syncFsHudState = () => {
    const isLive = Boolean(currentRoomId);
    const lp = document.getElementById('stFsLivePill');
    const lt = document.getElementById('stFsLiveTxt');
    const gLbl = document.getElementById('stFsGoStopLbl');
    if (lp) lp.classList.toggle('on-air', isLive);
    if (lt) lt.textContent = isLive ? 'LIVE HD' : 'PREVIEW';
    if (gLbl) gLbl.textContent = isLive ? 'STOP' : 'LIVE';
    const fv = document.getElementById('stFsViewers');
    if (fv) fv.textContent = String(viewerPcs.size);
    const micOn = Boolean(document.getElementById('stMicAudToggle')?.checked);
    document.getElementById('stFsMicBtn')?.classList.toggle('active', micOn);
    const ml = document.getElementById('stFsMicLbl'); if (ml) ml.textContent = micOn ? 'Mic On' : 'Muted';
    const al = document.getElementById('stFsAspectLbl'); if (al) al.textContent = aspectMode === 'portrait' ? '9:16' : '16:9';
    syncBgBadge();
  };
  const renderFsChat = () => {
    const box = document.getElementById('stFsChatFeed'); if (!box) return;
    box.innerHTML = stRoomComments.slice(-12).map((c) => `<div class="st-fs-cm"><img src="${esc(c.avatar || '/assets/images/studio-logo.png?v=450')}" onerror="this.src='/assets/images/studio-logo.png?v=450'" alt="" /><span><strong>${esc(c.name)}</strong>: ${esc(c.text)}</span></div>`).join('');
    box.scrollTop = box.scrollHeight;
  };
  const setFullScreenLive = (open) => {
    const shell = document.getElementById('stMonitorShell');
    if (!shell) return;
    shell.classList.toggle('is-fullscreen', open);
    document.body.style.overflow = open ? 'hidden' : '';
    clearInterval(fsTimerInterval);
    if (open) {
      syncFsHudState(); renderFsChat();
      fsTimerInterval = setInterval(() => {
        const el = document.getElementById('stFsTimerPill');
        if (!el) return;
        if (!currentRoomId || !liveStartedAt) { el.textContent = '00:00'; return; }
        const sec = Math.max(0, Math.floor((Date.now() - liveStartedAt) / 1000));
        el.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
        syncFsHudState();
      }, 1000);
    }
  };
  document.getElementById('stFullScreenLiveBtn')?.addEventListener('click', () => setFullScreenLive(true));
  document.getElementById('stFsExitBtn')?.addEventListener('click', () => setFullScreenLive(false));
  document.getElementById('stFsGoStopBtn')?.addEventListener('click', () => {
    if (currentRoomId) document.getElementById('stStopLiveBtn')?.click();
    else document.getElementById('stGoLiveBtn')?.click();
    setTimeout(syncFsHudState, 400);
  });
  document.getElementById('stFsFlipCamBtn')?.addEventListener('click', () => document.getElementById('stFlipCamBtn')?.click());
  document.getElementById('stFsMicBtn')?.addEventListener('click', () => {
    const chk = document.getElementById('stMicAudToggle');
    if (chk) { chk.checked = !chk.checked; applyMixer(); syncFsHudState(); }
  });
  document.getElementById('stFsBgCycleBtn')?.addEventListener('click', () => {
    const sel = document.getElementById('stCamBgModeSel');
    if (!sel) return;
    const order = ['off', 'blur', 'chroma_green', 'chroma_blue'];
    sel.value = order[(order.indexOf(sel.value) + 1) % order.length];
    syncBgBadge();
  });
  document.getElementById('stFsAspectBtn')?.addEventListener('click', () => {
    document.getElementById('stAspectToggleBtn')?.click();
    syncFsHudState();
  });
  document.getElementById('stFsCmForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('stFsCmInp'), text = inp.value.trim(); if (!text) return;
    if (!currentRoomId) return showBanner('Live စတင်ပြီးမှ မှတ်ချက်ရေးနိုင်ပါသည်', false);
    inp.value = ''; socket.emit('live:room-comment', { roomId: currentRoomId, token: userToken, streamerKey, text });
  });


  // ---- v35.0 LIVE-SWITCHABLE MONITOR CONTROLS, CAMERA FRAME BORDERS & DEVICE STATUS STRIP ----
  let camFrameStyle = 'neon';
  let activeBroadcastScene = 'game_pip';
  const FRAME_ORDER = ['neon', 'gold', 'crimson', 'glass', 'none'];
  const FRAME_NAMES = { neon: 'ဘောင်: Neon', gold: 'ဘောင်: Gold', crimson: 'ဘောင်: Live', glass: 'ဘောင်: Glass', none: 'ဘောင်: Off' };

  function updateStudioDeviceStrip() {
    const sck = document.getElementById('stSocketConnPill');
    const camP = document.getElementById('stCamConnPill');
    const scrP = document.getElementById('stScrConnPill');
    const p2P = document.getElementById('stP2ConnPill');
    const camOn = Boolean(camStream && camStream.getVideoTracks().some((t) => t.readyState === 'live'));
    const scrOn = Boolean((nativeScreenActive && Date.now() - nativeScreenLastTs < 4500) || (matchStream && matchStream.getVideoTracks().some((t) => t.readyState === 'live')));
    const p2On = Boolean(remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live'));
    if (sck) { sck.className = `st-conn-chip ${socket.connected ? 'ok' : ''}`; sck.lastElementChild.textContent = socket.connected ? 'Server: Online' : 'Server: Reconnecting'; }
    if (camP) { camP.className = `st-conn-chip ${camOn ? 'live' : ''}`; camP.lastElementChild.textContent = camOn ? 'Cam: HD Active' : 'Cam: Off'; }
    if (scrP) { scrP.className = `st-conn-chip ${scrOn ? 'live' : ''}`; scrP.lastElementChild.textContent = scrOn ? 'Screen: Active' : 'Screen: Off'; }
    if (p2P) { p2P.className = `st-conn-chip ${p2On ? 'ok' : ''}`; p2P.lastElementChild.textContent = p2On ? 'Phone 2: Linked' : 'Phone 2: Standby'; }
    const qcLbl = document.getElementById('stQuickCamLbl');
    if (qcLbl) qcLbl.textContent = camOn ? 'ကင်မရာ ပိတ်' : 'ကင်မရာ ဖွင့်';
    document.getElementById('stQuickCamBtn')?.classList.toggle('is-on', camOn);
    document.getElementById('stQuickScreenBtn')?.classList.toggle('is-on', scrOn);
  }
  socket.on('connect', updateStudioDeviceStrip);
  socket.on('disconnect', updateStudioDeviceStrip);
  setInterval(updateStudioDeviceStrip, 2000);

  document.getElementById('stQuickCamBtn')?.addEventListener('click', async () => {
    const camOn = Boolean(camStream && camStream.getVideoTracks().some((t) => t.readyState === 'live'));
    if (camOn) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null; camVid.srcObject = null;
      showBanner('ကင်မရာ ပိတ်လိုက်ပါပြီ');
    } else {
      await openLocalCam();
    }
    updateStudioDeviceStrip();
  });
  document.getElementById('stQuickScreenBtn')?.addEventListener('click', () => {
    document.getElementById('stPickScreenBtn')?.click();
    setTimeout(updateStudioDeviceStrip, 1200);
  });
  document.getElementById('stCamFrameBtn')?.addEventListener('click', () => {
    camFrameStyle = FRAME_ORDER[(FRAME_ORDER.indexOf(camFrameStyle) + 1) % FRAME_ORDER.length];
    const b = document.getElementById('stCamFrameBtn');
    if (b) { b.textContent = FRAME_NAMES[camFrameStyle]; b.classList.toggle('is-on', camFrameStyle !== 'none'); }
  });
  document.getElementById('stQuickBgBtn')?.addEventListener('click', () => {
    const sel = document.getElementById('stCamBgModeSel'); if (!sel) return;
    const order = ['off', 'blur', 'chroma_green', 'chroma_blue'];
    sel.value = order[(order.indexOf(sel.value) + 1) % order.length];
    syncBgBadge();
    const qb = document.getElementById('stQuickBgBtn');
    const lbl = sel.value === 'blur' ? 'BG: Blur' : (sel.value === 'chroma_green' ? 'BG: Green' : (sel.value === 'chroma_blue' ? 'BG: Blue' : 'BG: Off'));
    if (qb) { qb.textContent = lbl; qb.classList.toggle('is-on', sel.value !== 'off'); }
  });


  document.querySelectorAll('[data-scene]').forEach((b) => {
    b.addEventListener('click', () => {
      activeBroadcastScene = b.dataset.scene || 'game_pip';
      document.querySelectorAll('[data-scene]').forEach((x) => x.classList.toggle('active', x === b));
      const mSel = document.getElementById('stMainSrcSel'), pSel = document.getElementById('stPipSrcSel');
      if (activeBroadcastScene === 'cam_full') {
        if (mSel) mSel.value = 'local_cam';
        if (pSel) pSel.value = 'off';
      } else if (activeBroadcastScene === 'split_dual') {
        if (mSel) mSel.value = 'auto';
        if (pSel) pSel.value = 'auto';
        applyPreset('split_right');
      } else if (activeBroadcastScene === 'game_pip') {
        if (mSel) mSel.value = 'auto';
        if (pSel) pSel.value = 'auto';
        applyPreset('top_center');
      }
      updateRoleTag();
    });
  });


  // ---- v37.0 DEDICATED STUDIO TOOLS MODAL, TIVO AI STUDIO ASSISTANT, MANUAL STUDIO UPDATE & HOLIDAY THEME ----
  document.getElementById('stOpenToolsModalBtn')?.addEventListener('click', () => openModal('stToolsModal'));
  document.getElementById('stOpenAiBtn')?.addEventListener('click', () => openModal('stAiModal'));
  document.getElementById('stProfAiRowBtn')?.addEventListener('click', () => openModal('stAiModal'));

  async function syncStudioSeasonTheme() {
    try {
      const d = await (await fetch(api('/api/season?app=studio'), { headers: hdr(), cache: 'no-store' })).json();
      const s = d?.season;
      if (s && s.id) {
        document.documentElement.setAttribute('data-festival', s.id);
        if (s.accent) document.documentElement.style.setProperty('--fest-accent', s.accent);
        if (s.btnGrad) document.documentElement.style.setProperty('--fest-btn-grad', s.btnGrad);
        if (s.btnGlow) document.documentElement.style.setProperty('--fest-btn-glow', s.btnGlow);
        if (window.TIVO_MOTION?.initSeasonCanvas) window.TIVO_MOTION.initSeasonCanvas(s); else if (window.TIVO_MOTION?.applyFestivalTheme) window.TIVO_MOTION.applyFestivalTheme(s);
      }
    } catch (_) {}
  }

  // Built-In TIVO AI Assistant inside Live Studio (Text + Image Vision + Multilingual Human Voice + External Links!)
  let stAiImgB64 = '', stAiVoiceOn = true, stAiHistory = [];
  document.getElementById('stAiVoiceToggleBtn')?.addEventListener('click', () => {
    stAiVoiceOn = !stAiVoiceOn;
    const b = document.getElementById('stAiVoiceToggleBtn');
    if (b) { b.textContent = stAiVoiceOn ? 'Voice On' : 'Voice Off'; b.classList.toggle('is-on', stAiVoiceOn); }
    if (!stAiVoiceOn && window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (_) {} }
  });
  document.getElementById('stAiImgInput')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    stAiImgB64 = await compressLogoToDataUrl(f, 800);
    document.getElementById('stAiImgThumb').src = stAiImgB64;
    document.getElementById('stAiImgBar').style.display = 'flex';
  });
  document.getElementById('stAiClearImgBtn')?.addEventListener('click', () => {
    stAiImgB64 = ''; document.getElementById('stAiImgInput').value = '';
    document.getElementById('stAiImgBar').style.display = 'none';
  });
  async function speakStudioAi(text) {
    if (!stAiVoiceOn || !text) return;
    const clean = String(text).replace(/[*#_`~]/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!clean) return;
    try {
      const r = await fetch(api('/api/studio/tts'), { method: 'POST', headers: hdr(), body: JSON.stringify({ text: clean, lang: studioLang }) });
      if (r.ok && (r.headers.get('content-type') || '').includes('audio')) {
        const blob = await r.blob();
        const url = URL.createObjectURL(blob);
        const a = new Audio(url);
        a.onended = () => URL.revokeObjectURL(url);
        a.play().catch(() => {});
        return;
      }
    } catch (_) {}
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.rate = 0.98; u.pitch = 1.02;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }
  document.getElementById('stAiForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = document.getElementById('stAiInp'), text = inp.value.trim();
    if (!text && !stAiImgB64) return;
    if (!userToken && !streamerKey) return showBanner('TIVO AI သုံးရန် Studio အကောင့်ဝင်ထားရန် လိုအပ်ပါသည်', false);
    const feed = document.getElementById('stAiFeed');
    const imgToSend = stAiImgB64;
    inp.value = ''; stAiImgB64 = ''; document.getElementById('stAiImgBar').style.display = 'none';
    feed.insertAdjacentHTML('beforeend', `<div class="st-sup-msg user">${imgToSend ? `<img src="${imgToSend}" style="width:120px;border-radius:8px;margin-bottom:4px;display:block;" />` : ''}<div>${esc(text || 'ပုံစစ်ဆေးပေးပါ')}</div></div>`);
    const loadId = `ai-l-${Date.now()}`;
    feed.insertAdjacentHTML('beforeend', `<div id="${loadId}" class="st-sup-msg other"><strong>TIVO AI</strong><div>စဉ်းစားနေသည်...</div></div>`);
    feed.scrollTop = feed.scrollHeight;
    try {
      const d = await (await fetch(api('/api/studio/ai'), {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({ text, imageBase64: imgToSend, page: 'studio', lang: studioLang, history: stAiHistory.slice(-8) }),
      })).json();
      const reply = String(d.reply || d.error || 'အဖြေမရရှိပါ').replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*/g, '');
      const lEl = document.getElementById(loadId);
      if (lEl) lEl.innerHTML = `<strong>TIVO AI</strong><div style="white-space:pre-line;">${esc(reply)}</div>`;
      stAiHistory.push({ role: 'user', content: text || 'Image' }, { role: 'assistant', content: reply });
      feed.scrollTop = feed.scrollHeight;
      speakStudioAi(reply);
    } catch (_) {
      const lEl = document.getElementById(loadId);
      if (lEl) lEl.innerHTML = '<strong>TIVO AI</strong><div>ချိတ်ဆက်မှု အမှားဖြစ်နေသည် — ထပ်မံကြိုးစားပါ</div>';
    }
  });

  // Admin-Gated Manual Studio Update Checker (0% -> 100%, ZERO Silent Auto-Update!)
  function getStudioVer() { let v = localStorage.getItem('tivo_studio_version'); if (!v) { v = '45.0.0'; localStorage.setItem('tivo_studio_version', v); } return v; }
  function getStudioRel() { return localStorage.getItem('tivo_studio_release_id') || ''; }
  function cmpVer(a, b) { const pa = String(a || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0), pb = String(b || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0); for (let i = 0; i < Math.max(pa.length, pb.length); i++) { if ((pa[i] || 0) > (pb[i] || 0)) return 1; if ((pa[i] || 0) < (pb[i] || 0)) return -1; } return 0; }
  function openStudioUpdateModal(info, hasNew) {
    const curVer = getStudioVer(), isForce = Boolean(info?.forceUpdate) && hasNew;
    document.getElementById('stUpdVerPill').textContent = hasNew ? `v${info.latestVersion}` : `v${curVer}`;
    document.getElementById('stUpdModalTitle').textContent = hasNew ? (info.title || `TIVO STUDIO v${info.latestVersion}`) : 'နောက်ဆုံးဗားရှင်း ဖြစ်နေပါသည်';
    document.getElementById('stUpdModalSub').textContent = hasNew ? `လက်ရှိ v${curVer} → v${info.latestVersion}` : 'Admin မှ Studio အပ်ဒိတ်အသစ် မဖွင့်ရသေးပါ။';
    const notes = document.getElementById('stUpdNotesBox'); notes.style.display = hasNew && info?.changelog ? 'block' : 'none'; notes.textContent = info?.changelog || '';
    document.getElementById('stUpdProgWrap').style.display = 'none'; document.getElementById('stUpdBtnRow').style.display = 'flex';
    document.getElementById('stUpdStartBtn').style.display = hasNew ? 'inline-flex' : 'none';
    const apkL = document.getElementById('stUpdApkLink'); apkL.style.display = hasNew && info?.apkAvailable ? 'inline-flex' : 'none';
    if (info?.apkSizeMb) apkL.textContent = `TIVO-STUDIO.apk (${info.apkSizeMb} MB)`;
    const closeBtn = document.getElementById('stUpdCloseBtn'); closeBtn.style.display = isForce ? 'none' : 'inline-flex'; closeBtn.textContent = hasNew ? 'နောက်မှ' : 'ပိတ်မည်';
    openModal('stUpdateModal');
    const skipKey = `tivo_studio_skip_${info?.releaseId || info?.latestVersion || ''}`;
    closeBtn.onclick = () => { if (hasNew) sessionStorage.setItem(skipKey, '1'); closeModal('stUpdateModal'); };
    document.getElementById('stUpdStartBtn').onclick = async () => {
      document.getElementById('stUpdBtnRow').style.display = 'none'; document.getElementById('stUpdProgWrap').style.display = 'block';
      try {
        if ('serviceWorker' in navigator) { const reg = await navigator.serviceWorker.getRegistration('/sw.js'); reg?.active?.postMessage({ type: 'APPLY_STUDIO_UPDATE' }); await reg?.update?.().catch(() => {}); reg?.waiting?.postMessage({ type: 'SKIP_WAITING' }); }
        if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.filter((k) => k.includes('studio')).map((k) => caches.delete(k))); }
      } catch (_) {}
      let pct = 0; const bar = document.getElementById('stUpdProgBar'), pEl = document.getElementById('stUpdProgPct'), lbl = document.getElementById('stUpdProgLbl');
      const steps = ['ချိတ်ဆက်နေသည်...', 'ဖိုင်များ ဒေါင်းလုဒ်ဆွဲနေသည်...', 'ထည့်သွင်းနေသည်...', 'ပြန်ဖွင့်နေသည်...'];
      const tmr = setInterval(() => {
        pct = Math.min(100, pct + 10); bar.style.width = `${pct}%`; pEl.textContent = `${pct}%`; lbl.textContent = steps[Math.min(3, Math.floor((pct / 100) * 4))];
        if (pct >= 100) {
          clearInterval(tmr); localStorage.setItem('tivo_studio_version', String(info.latestVersion || '45.0.0'));
          if (info.releaseId) localStorage.setItem('tivo_studio_release_id', String(info.releaseId));
          sessionStorage.removeItem(skipKey);
          setTimeout(() => { location.replace(`/studio.html?_supd=${encodeURIComponent(info.releaseId || Date.now())}`); }, 260);
        }
      }, 150);
    };
  }
  let _latestStudioUpdInfo = null, _latestStudioHasNew = false;
  function paintAllStudioVersions() {
    const v = getStudioVer();
    ['stGateVerBadge', 'stTopVerPill', 'stStatVer', 'stAboutVerVal'].forEach((id) => {
      const el = document.getElementById(id); if (el) el.textContent = `v${v}`;
    });
    const rSub = document.getElementById('stProfUpdStatusLbl');
    if (rSub && !_latestStudioHasNew) rSub.textContent = `လက်ရှိဗားရှင်း v${v} — Admin-Controlled`;
  }
  async function checkStudioUpdate(manual = false) { return; 
  
  // =========================================================================
  // v44.0 MOBILE-FIRST FULL-SCREEN PORTRAIT + ON-AIR PRO DRAWER + MODERATION
  // =========================================================================
  window._stWmVisible = false;
  window._stWinnerSide = '';
  window._stLiveTicker = '';
  window._stWmImg = new Image(); window._stWmVisible = false;
  window._stActiveGiftAlert = null;
  window._stGiftTotalMmk = 0;

  function initV44OnAirProControls() {
    // Auto-default to Portrait 9:16 Full-Screen on mobile phones so Live is NEVER half-screen!
    if (window.innerWidth <= 768 && aspectMode !== 'portrait') {
      document.getElementById('stAspectToggleBtn')?.click();
    }
    const shell = document.getElementById('stMonitorShell');
    const syncAspectClass = () => {
      shell?.classList.toggle('landscape-fit', aspectMode !== 'portrait');
      const lbl = document.getElementById('stFsAspectLbl');
      if (lbl) lbl.textContent = aspectMode === 'portrait' ? '9:16' : '16:9';
    };
    syncAspectClass();
    document.getElementById('stAspectToggleBtn')?.addEventListener('click', () => setTimeout(syncAspectClass, 20));

    const drawer = document.getElementById('stFsDrawer');
    const openPane = (name, title) => {
      if (!drawer) return;
      const isSame = drawer.classList.contains('open') && drawer.dataset.pane === name;
      if (isSame) { drawer.classList.remove('open'); return; }
      drawer.dataset.pane = name;
      document.getElementById('stFsDrawerTitle').textContent = title;
      ['match', 'logotxt', 'audio', 'mod'].forEach((k) => {
        const el = document.getElementById('stFsPane-' + k);
        if (el) el.style.display = k === name ? 'block' : 'none';
      });
      if (name === 'match') {
        document.getElementById('stLiveTeamAInp').value = document.getElementById('stTeamAName')?.value || 'TEAM ALPHA';
        document.getElementById('stLiveTeamBInp').value = document.getElementById('stTeamBName')?.value || 'TEAM OMEGA';
        document.getElementById('stLiveScADisp').textContent = document.getElementById('stScoreAVal')?.value || '0';
        document.getElementById('stLiveScBDisp').textContent = document.getElementById('stScoreBVal')?.value || '0';
      }
      if (name === 'logotxt') {
        document.getElementById('stLiveTitleEditInp').value = document.getElementById('stTitleInp')?.value || '';
        document.getElementById('stLiveTickerInp').value = window._stLiveTicker || '';
      }
      if (name === 'mod') renderFsModList();
      drawer.classList.add('open');
    };
    document.getElementById('stFsDrawerCloseBtn')?.addEventListener('click', () => drawer?.classList.remove('open'));
    document.getElementById('stFsOpenMatchBtn')?.addEventListener('click', () => openPane('match', 'ပြိုင်ပွဲ Live & ရမှတ် / အနိုင်ရှုံး'));
    document.getElementById('stFsOpenLogoTxtBtn')?.addEventListener('click', () => openPane('logotxt', 'လိုဂိုနှင့် စခရင်ပေါ် စာသား Live ပြောင်းရန်'));
    document.getElementById('stFsOpenAudioBtn')?.addEventListener('click', () => openPane('audio', 'Pro Audio Mixer'));
    document.getElementById('stFsOpenModBtn')?.addEventListener('click', () => openPane('mod', 'Viewer ထိန်းချုပ်မှု (Mute / Ban)'));
    document.getElementById('stFsOpenAiBtn')?.addEventListener('click', () => { drawer?.classList.remove('open'); openModal('stAiModal'); });

    // Match / Score / Winner Controls LIVE!
    const bumpScore = (side, delta) => {
      const inp = document.getElementById(side === 'A' ? 'stScoreAVal' : 'stScoreBVal');
      const disp = document.getElementById(side === 'A' ? 'stLiveScADisp' : 'stLiveScBDisp');
      const v = Math.max(0, (Number(inp?.value) || 0) + delta);
      if (inp) inp.value = String(v);
      if (disp) disp.textContent = String(v);
      if (currentRoomId) syncRoomMetadata(false);
    };
    document.getElementById('stQuickRegLiveBtn')?.addEventListener('click', () => { document.getElementById('stRoomKindSel').value = 'regular'; if (currentRoomId) syncRoomMetadata(false); showBanner('ရိုးရိုး Live ပုံစံ ပြောင်းပြီးပါပြီ'); });
    document.getElementById('stQuickTrnLiveBtn')?.addEventListener('click', () => { document.getElementById('stRoomKindSel').value = 'tournament'; if (currentRoomId) syncRoomMetadata(false); showBanner('ပြိုင်ပွဲ Live (Scoreboard) ဖွင့်ပြီးပါပြီ'); });
    document.getElementById('stLiveScAPlus')?.addEventListener('click', () => bumpScore('A', 1));
    document.getElementById('stLiveScAMinus')?.addEventListener('click', () => bumpScore('A', -1));
    document.getElementById('stLiveScBPlus')?.addEventListener('click', () => bumpScore('B', 1));
    document.getElementById('stLiveScBMinus')?.addEventListener('click', () => bumpScore('B', -1));
    document.getElementById('stLiveWinABtn')?.addEventListener('click', () => { document.getElementById('stRoomKindSel').value = 'tournament'; window._stWinnerSide = 'A'; if (currentRoomId) syncRoomMetadata(false); showBanner('Team A အနိုင်ကြေညာပြီးပါပြီ'); });
    document.getElementById('stLiveWinBBtn')?.addEventListener('click', () => { document.getElementById('stRoomKindSel').value = 'tournament'; window._stWinnerSide = 'B'; if (currentRoomId) syncRoomMetadata(false); showBanner('Team B အနိုင်ကြေညာပြီးပါပြီ'); });
    document.getElementById('stLiveWinClrBtn')?.addEventListener('click', () => { window._stWinnerSide = ''; if (currentRoomId) syncRoomMetadata(false); showBanner('အနိုင်ရှုံး ကြေညာချက် ရှင်းပြီးပါပြီ'); });
    document.getElementById('stLiveApplyMatchBtn')?.addEventListener('click', () => {
      document.getElementById('stTeamAName').value = document.getElementById('stLiveTeamAInp').value.trim() || 'TEAM ALPHA';
      document.getElementById('stTeamBName').value = document.getElementById('stLiveTeamBInp').value.trim() || 'TEAM OMEGA';
      if (currentRoomId) syncRoomMetadata(true); else showBanner('Scoreboard အချက်အလက် အဆင်သင့်ဖြစ်ပါပြီ');
    });

    // Logo & Text Live Controls!
    document.getElementById('stLiveWmToggle')?.addEventListener('change', (e) => { window._stWmVisible = e.target.checked; });
    document.getElementById('stLiveWmFile')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const b64 = await compressLogoToDataUrl(f, 256);
      if (b64) { window._stWmImg = new Image(); window._stWmImg.src = b64; showBanner('Channel Logo ချက်ချင်းပြောင်းပြီးပါပြီ'); }
    });
    document.getElementById('stLiveApplyLogoTxtBtn')?.addEventListener('click', () => {
      const t = document.getElementById('stLiveTitleEditInp')?.value.trim();
      if (t && document.getElementById('stTitleInp')) document.getElementById('stTitleInp').value = t;
      window._stLiveTicker = document.getElementById('stLiveTickerInp')?.value.trim() || '';
      if (currentRoomId) syncRoomMetadata(true); else showBanner('လိုဂိုနှင့် စာသား ပြောင်းလဲပြီးပါပြီ');
    });

    // Pro Audio Controls Live!
    document.getElementById('stProMicBoost')?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      document.getElementById('stProMicPct').textContent = `${Math.round(v * 100)}%`;
      if (micGain) micGain.gain.value = v;
    });
    document.getElementById('stProIntVol')?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      document.getElementById('stProIntPct').textContent = `${Math.round(v * 100)}%`;
      if (intGain) intGain.gain.value = v;
    });

    // Live Moderation (Mute / Ban Viewers directly from Live HUD!)
    function renderFsModList() {
      const box = document.getElementById('stFsModList'); if (!box) return;
      const seen = new Map();
      (stRoomComments || []).forEach((c) => { if (c && !c.isHost && c.userId && c.userId !== 'guest') seen.set(c.userId, c.name || c.userId); });
      if (!seen.size) { box.innerHTML = '<div style="font-size:12px;color:#94A3B8;padding:8px 0;">မှတ်ချက်ရေးထားသော Viewer မရှိသေးပါ</div>'; return; }
      box.innerHTML = [...seen.entries()].map(([uid, name]) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-radius:9px;background:rgba(255,255,255,0.06);"><span style="font-size:12px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(name)}</span><div style="display:flex;gap:5px;"><button type="button" class="st-btn st-btn-sm st-mod-act" data-uid="${esc(uid)}" data-nm="${esc(name)}" data-act="mute" style="padding:3px 8px;font-size:11px;">Mute</button><button type="button" class="st-btn st-btn-sm st-btn-danger st-mod-act" data-uid="${esc(uid)}" data-nm="${esc(name)}" data-act="ban" style="padding:3px 8px;font-size:11px;">Ban</button></div></div>`).join('');
      box.querySelectorAll('.st-mod-act').forEach((b) => {
        b.onclick = () => {
          if (!currentRoomId) return showBanner('Live စတင်ပြီးမှ ထိန်းချုပ်နိုင်သည်', false);
          socket.emit('live:room-mod', { roomId: currentRoomId, targetUserId: b.dataset.uid, targetName: b.dataset.nm, action: b.dataset.act, token: userToken, streamerKey }, (ack) => {
            showBanner(ack?.ok ? `${b.dataset.nm} ကို ${b.dataset.act === 'ban' ? 'Ban ပြီးပါပြီ' : 'Mute ပြီးပါပြီ'}` : (ack?.error || 'Error'), Boolean(ack?.ok));
          });
        };
      });
    }
  }


  // =========================================================================
  // v45.0 UNIVERSAL DRAG & RESIZE FOR ALL LAYERS + INLINE LIVE CM + GIFT TTS
  // =========================================================================
  function initV45ProLiveStage() {
    const cv = document.getElementById('studioCanvas');
    const wrap = document.getElementById('stCanvasWrap');
    let ovDrag = null;

    const getCanvasCoords = (ev) => {
      const r = cv.getBoundingClientRect();
      const t = ev.touches ? ev.touches[0] : ev;
      return { x: ((t.clientX - r.left) / Math.max(1, r.width)) * cv.width, y: ((t.clientY - r.top) / Math.max(1, r.height)) * cv.height };
    };
    const inRect = (pt, rc) => rc && pt.x >= rc.x && pt.x <= rc.x + rc.w && pt.y >= rc.y && pt.y <= rc.y + rc.h;

    const onDown = (ev) => {
      const ovL = window._stOvLayout; if (!ovL) return;
      const pt = getCanvasCoords(ev);
      for (const key of ['wm', 'scoreboard', 'ticker']) {
        if (inRect(pt, ovL[key]?._rect)) {
          ovDrag = { key, sx: pt.x, sy: pt.y, ox: ovL[key].x, oy: ovL[key].y };
          const sel = document.getElementById('stResizeLayerSel'); if (sel) sel.value = key;
          const sl = document.getElementById('stUniversalScaleSlider'); if (sl) { sl.value = String(Math.round((ovL[key].scale || 1) * 100)); document.getElementById('stUniversalScaleLbl').textContent = sl.value + '%'; }
          const pill = document.getElementById('stDragTargetPill'); if (pill) pill.textContent = 'ရွှေ့နေသည်: ' + key;
          ev.preventDefault();
          return;
        }
      }
    };
    const onMove = (ev) => {
      if (!ovDrag) return;
      ev.preventDefault();
      const pt = getCanvasCoords(ev), ovL = window._stOvLayout[ovDrag.key];
      ovL.x = Math.max(0.06, Math.min(0.94, ovDrag.ox + (pt.x - ovDrag.sx) / Math.max(1, cv.width)));
      ovL.y = Math.max(0.05, Math.min(0.94, ovDrag.oy + (pt.y - ovDrag.sy) / Math.max(1, cv.height)));
    };
    const onUp = () => { ovDrag = null; };
    wrap?.addEventListener('mousedown', onDown); window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
    wrap?.addEventListener('touchstart', (function(__fn){ return function(__ev){ if (!document.body.classList.contains('v49-drag-on')) return; return __fn.call(this, __ev); }; })(onDown), { passive: false }); window.addEventListener('touchmove', (function(__fn){ return function(__ev){ if (!document.body.classList.contains('v49-drag-on')) return; return __fn.call(this, __ev); }; })(onMove), { passive: false }); window.addEventListener('touchend', onUp);

    // Universal Size Slider for ALL 5 Layers!
    document.getElementById('stUniversalScaleSlider')?.addEventListener('input', (e) => {
      const pct = Number(e.target.value), key = document.getElementById('stResizeLayerSel')?.value || 'scoreboard';
      document.getElementById('stUniversalScaleLbl').textContent = pct + '%';
      if (['scoreboard', 'ticker', 'wm'].includes(key) && window._stOvLayout?.[key]) {
        window._stOvLayout[key].scale = pct / 100;
      } else if (key === 'gfx' && gfxBox.img) {
        const w = Math.round((cv.width * pct) / 400);
        gfxBox.w = Math.max(60, w); gfxBox.h = Math.round(gfxBox.w * (gfxBox.img.height / Math.max(1, gfxBox.img.width)));
      } else if (key === 'pip') {
        pipBox.w = Math.round((cv.width * pct) / 360); pipBox.h = Math.round(pipBox.w * 0.65);
      }
    });

    // Team A & Team B Logo Upload inside On-Air Drawer (instantly updates scoreboard on live video!)
    const bindTeamLogo = (inpId, prevId, isA) => {
      document.getElementById(inpId)?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const b64 = await compressLogoToDataUrl(f, 256);
        if (!b64) return;
        const prev = document.getElementById(prevId); if (prev) prev.src = b64;
        if (isA) teamALogoB64 = b64; else teamBLogoB64 = b64;
        if (currentRoomId) syncRoomMetadata(false);
        showBanner(`${isA ? 'Team A' : 'Team B'} Logo ချက်ချင်းပြောင်းပြီးပါပြီ`);
      });
    };
    bindTeamLogo('stLiveTeamALogoFile', 'stTeamALogoPrev', true);
    bindTeamLogo('stLiveTeamBLogoFile', 'stTeamBLogoPrev', false);

    // Ensure custom logo upload automatically enables watermark visibility
    document.getElementById('stLiveWmFile')?.addEventListener('change', () => {
      window._stWmVisible = false;
      const chk = document.getElementById('stLiveWmToggle'); if (chk) chk.checked = true;
    });

    // Quick Stage Control Buttons (no screen switching needed!)
    document.getElementById('stStageModeRegBtn')?.addEventListener('click', () => { document.getElementById('stRoomKindSel').value = 'regular'; if (currentRoomId) syncRoomMetadata(false); showBanner('ရိုးရိုး Live ပြောင်းပြီးပါပြီ'); });
    document.getElementById('stStageModeTrnBtn')?.addEventListener('click', () => { document.getElementById('stRoomKindSel').value = 'tournament'; if (currentRoomId) syncRoomMetadata(false); showBanner('ပြိုင်ပွဲ Live (Team Logo + Scoreboard) ဖွင့်ပြီးပါပြီ'); });
    document.getElementById('stStageOpenMatchBtn')?.addEventListener('click', () => { setFullScreenLive(true); setTimeout(() => document.getElementById('stFsOpenMatchBtn')?.click(), 60); });
    document.getElementById('stStageOpenTxtBtn')?.addEventListener('click', () => { setFullScreenLive(true); setTimeout(() => document.getElementById('stFsOpenLogoTxtBtn')?.click(), 60); });
    document.getElementById('stStageOpenModBtn')?.addEventListener('click', () => { setFullScreenLive(true); setTimeout(() => document.getElementById('stFsOpenModBtn')?.click(), 60); });

    // Inline Live Chat directly on Screen 1 (mirrors stRoomComments in real-time!)
    window._stRenderInlineCm = () => {
      const box = document.getElementById('stInlineCmFeed'); if (!box) return;
      if (!stRoomComments.length) { box.innerHTML = '<div style="font-size:12px;color:var(--st-sub);padding:6px 0;">Live မှတ်ချက်များ ဤနေရာတွင် တိုက်ရိုက်ပေါ်ပါမည်...</div>'; return; }
      box.innerHTML = stRoomComments.slice(-40).map((c) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 9px;border-radius:9px;background:var(--st-input);font-size:12px;"><div style="min-width:0;flex:1;"><strong style="color:${c.isHost ? '#38BDF8' : '#FACC15'};">${esc(c.name)}:</strong> <span>${esc(c.text)}</span></div>${!c.isHost && c.userId && c.userId !== 'guest' ? `<button type="button" class="st-btn st-btn-sm st-inl-ban" data-uid="${esc(c.userId)}" data-nm="${esc(c.name)}" style="padding:2px 7px;font-size:10.5px;color:#FB7185;">Ban</button>` : ''}</div>`).join('');
      box.scrollTop = box.scrollHeight;
      box.querySelectorAll('.st-inl-ban').forEach((b) => {
        b.onclick = () => {
          if (!currentRoomId) return;
          socket.emit('live:room-mod', { roomId: currentRoomId, targetUserId: b.dataset.uid, targetName: b.dataset.nm, action: 'ban', token: userToken, streamerKey }, (ack) => {
            showBanner(ack?.ok ? `${b.dataset.nm} ကို Ban ပြီးပါပြီ` : (ack?.error || 'Error'), Boolean(ack?.ok));
          });
        };
      });
    };
    window._stRenderInlineCm();
    document.getElementById('stInlineCmForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('stInlineCmInp'), text = inp?.value.trim(); if (!text) return;
      if (!currentRoomId) return showBanner('Live စတင်ပြီးမှ မှတ်ချက်ပြန်ရေးနိုင်သည်', false);
      inp.value = ''; socket.emit('live:room-comment', { roomId: currentRoomId, token: userToken, streamerKey, text });
    });

    // Receive Live Gifts on Studio -> Show on Canvas + Read Aloud via TTS!
    const speakText = (txt) => {
      if (!txt || document.getElementById('stReadGiftsTtsChk')?.checked === false || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(txt);
        u.lang = /[\u1000-\u109F]/.test(txt) ? 'my-MM' : 'en-US';
        u.rate = 1.0;
        window.speechSynthesis.speak(u);
      } catch (_) {}
    };
    socket.on('live:room-gift', (g) => {
      if (!g || (currentRoomId && g.roomId !== currentRoomId)) return;
      window._stGiftTotalMmk = (window._stGiftTotalMmk || 0) + Number(g.amountMmk || 0);
      const pill = document.getElementById('stInlineGiftTotPill'); if (pill) pill.textContent = `Gifts: ${window._stGiftTotalMmk.toLocaleString()} MMK`;
      const im = new Image(); im.crossOrigin = 'anonymous'; im.src = g.senderAvatar || '/assets/images/tivo-logo.png?v=450';
      window._stActiveGiftAlert = { ...g, _avImg: im, expiresAt: Date.now() + 6500 };
      const msgPart = g.message ? `, ${g.message}` : '';
      speakText(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${msgPart}`);
      showBanner(`★ ${g.senderName} → ${g.giftName}${g.message ? ' — ' + g.message : ''}`);
    });
  }

  initV44OnAirProControls();
  initV45ProLiveStage();
  paintAllStudioVersions();
    try {
      const d = await (await fetch(api('/api/studio-update'), { headers: hdr(), cache: 'no-store' })).json(); if (!d.ok || !d.update) return;
      const info = { ...d.update, apkAvailable: Boolean(d.apkAvailable), apkSizeMb: d.apkSizeMb || '' };
      const curVer = getStudioVer(), curRel = getStudioRel();
      const hasNew = Boolean(d.eligible) && (cmpVer(info.latestVersion, curVer) > 0 || (Boolean(info.releaseId) && info.releaseId !== curRel));
      _latestStudioUpdInfo = info; _latestStudioHasNew = hasNew;

      paintAllStudioVersions();
      const rSub = document.getElementById('stProfUpdStatusLbl');
      if (rSub) rSub.textContent = hasNew ? `အပ်ဒိတ်အသစ် v${info.latestVersion} ယူရန် အသင့်ရှိသည်` : `လက်ရှိဗားရှင်း v${curVer} — Admin-Controlled`;
      const dot = document.getElementById('stProfUpdDot'); if (dot) dot.style.display = hasNew ? 'inline-flex' : 'none';

      const topBtn = document.getElementById('stTopUpdBtn');
      const topLbl = document.getElementById('stTopUpdLbl');
      const ban = document.getElementById('stUpdateBanner');
      if (topBtn) topBtn.style.display = hasNew ? 'inline-flex' : 'none';
      if (topLbl && hasNew) topLbl.textContent = `v${info.latestVersion} ယူမည်`;
      if (ban) {
        ban.style.display = hasNew ? 'flex' : 'none';
        if (hasNew) {
          document.getElementById('stUpdBanTitle').textContent = info.title || `TIVO STUDIO v${info.latestVersion} အပ်ဒိတ်အသစ်`;
          document.getElementById('stUpdBanVerPill').textContent = `v${curVer} → v${info.latestVersion}`;
          document.getElementById('stUpdBanSub').textContent = info.changelog ? String(info.changelog).split('\n')[0] : 'Admin မှ ဗားရှင်းအသစ် ဖွင့်ပေးလိုက်ပါပြီ — နှိပ်၍ မြှင့်တင်ပါ';
        }
      }

      const skipKey = `tivo_studio_skip_${info.releaseId || info.latestVersion}`;
      if (manual) openStudioUpdateModal(info, hasNew);
      else if (hasNew && (info.forceUpdate || sessionStorage.getItem(skipKey) !== '1')) openStudioUpdateModal(info, true);
    } catch (_) {}
  }
  document.getElementById('stTopUpdBtn')?.addEventListener('click', () => { if (_latestStudioUpdInfo) openStudioUpdateModal(_latestStudioUpdInfo, true); else checkStudioUpdate(true); });
  document.getElementById('stUpdBanGoBtn')?.addEventListener('click', () => { if (_latestStudioUpdInfo) openStudioUpdateModal(_latestStudioUpdInfo, true); else checkStudioUpdate(true); });
  document.getElementById('stCheckUpdBtn')?.addEventListener('click', () => checkStudioUpdate(true));
  socket.on('studio:update-available', () => checkStudioUpdate(false));
  socket.on('studio:config-updated', (cfg) => {
    if (cfg?.accessMode === 'closed') {
      if (currentRoomId) document.getElementById('stStopLiveBtn')?.click();
      showBanner('TIVO Live Studio ကို ခဏထိန်းသိမ်းပိတ်ထားပါသည်', false);
    } else if (cfg?.accessMode === 'approval') {
      showBanner('Live လွှင့်မှုအတွက် Admin စိစစ်အတည်ပြုချက် လိုအပ်ပါသည်');
    }
  });


  // =========================================================================
  // v39.0 STUDIO BLOCK / TEMP-BLOCK COUNTDOWN, APPEALS, INBOX & ABOUT MODAL
  // =========================================================================
  let stBlockTimer = null, stInboxItems = [], stBoundSid = '', stAppealProofB64 = '';

  function showStudioBlockedScreen(acc, ban, pendingAppeal) {
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stAppShell').style.display = 'none';
    document.getElementById('stBlockedScreen').style.display = 'flex';
    document.getElementById('stBlockIdLine').textContent = `${acc.channelName || 'Creator'} • ${acc.studioId}`;
    document.getElementById('stBlockTypePill').textContent = ban.permanent ? 'PERMANENT BLOCK' : `TEMP BLOCK (${ban.hours || 24}H)`;
    document.getElementById('stBlockTitle').textContent = ban.permanent ? 'Studio အကောင့် အမြဲတမ်းပိတ်ထားပါသည်' : 'Studio အကောင့် ယာယီပိတ်ထားပါသည်';
    document.getElementById('stBlockReasonTxt').textContent = ban.reason || 'Studio စည်းကမ်းချိုးဖောက်မှု';

    clearInterval(stBlockTimer);
    const cdBox = document.getElementById('stBlockCountdownBox');
    const cdVal = document.getElementById('stBlockCountdownVal');
    if (ban.permanent || !ban.expiresAt) {
      cdBox.style.display = 'none';
    } else {
      cdBox.style.display = 'block';
      const tick = () => {
        const diff = new Date(ban.expiresAt).getTime() - Date.now();
        if (diff <= 0) { clearInterval(stBlockTimer); location.reload(); return; }
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        cdVal.textContent = `${d > 0 ? d + 'd ' : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      };
      tick();
      stBlockTimer = setInterval(tick, 1000);
    }

    const apStat = document.getElementById('stBlockAppealStatus');
    const apForm = document.getElementById('stAppealForm');
    if (pendingAppeal) {
      apStat.style.display = 'block';
      apStat.innerHTML = `<strong style="color:#FBBF24;">အယူခံတင်သွင်းပြီးပါပြီ (Pending Review)</strong><div style="margin-top:3px;color:var(--st-sub);">${esc(pendingAppeal.message)}</div>`;
      apForm.style.display = 'none';
    } else {
      apStat.style.display = 'none';
      apForm.style.display = 'flex';
      document.getElementById('stAppealContactInp').value = acc.phone || acc.email || '';
    }
  }

  document.getElementById('stAppealProofFile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    stAppealProofB64 = await compressLogoToDataUrl(f, 900);
  });
  document.getElementById('stAppealForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = document.getElementById('stAppealMsgInp').value.trim();
    if (!message) return;
    const btn = document.getElementById('stAppealSubmitBtn'); btn.disabled = true;
    try {
      const d = await (await fetch(api('/api/studio/appeal'), {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({ message, contact: document.getElementById('stAppealContactInp').value.trim(), proofBase64: stAppealProofB64 }),
      })).json();
      if (d.ok) {
        document.getElementById('stAppealForm').style.display = 'none';
        const apStat = document.getElementById('stBlockAppealStatus');
        apStat.style.display = 'block';
        apStat.innerHTML = `<strong style="color:#34D399;">Admin ထံ အယူခံတင်သွင်းပြီးပါပြီ</strong><div style="margin-top:3px;">စစ်ဆေးပြီးသည်နှင့် အသိပေးချက် ဝင်လာပါမည်။</div>`;
      } else showBanner(d.error || 'Error', false);
    } finally { btn.disabled = false; }
  });
  document.getElementById('stBlockedLogoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem('tivo_studio_token');
    sessionStorage.removeItem('tivo_streamer_key');
    location.reload();
  });

  function getLocalizedStudioNotif(n) {
    const tr = n?.translations?.[studioLang] || n?.translations?.en || null;
    return { title: String(tr?.title || n?.title || 'TIVO STUDIO'), body: String(tr?.body || n?.body || '') };
  }
  function showStudioOsBanner(entry) {
    const loc = getLocalizedStudioNotif(entry);
    showBanner(`${loc.title} — ${loc.body}`, entry?.type !== 'security');
  }
  function renderStudioInbox(items) {
    stInboxItems = Array.isArray(items) ? items : [];
    const unread = stInboxItems.filter((n) => !n.read).length;
    const b = document.getElementById('stInboxBadge');
    if (b) { b.textContent = unread > 99 ? '99+' : String(unread); b.style.display = unread > 0 ? 'inline-flex' : 'none'; }
    const list = document.getElementById('stInboxList');
    if (!list) return;
    list.innerHTML = stInboxItems.map((n) => {
      const loc = getLocalizedStudioNotif(n);
      const dt = n.createdAt ? new Date(n.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      return `<div style="padding:10px 12px;border-radius:11px;background:var(--st-card);border:1px solid ${n.read ? 'var(--st-border)' : 'var(--st-border-strong)'};">
        <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;"><strong style="font-size:13px;">${esc(loc.title)}</strong><span style="font-size:10.5px;color:var(--st-sub);white-space:nowrap;">${esc(dt)}</span></div>
        <div style="font-size:12px;color:var(--st-sub);line-height:1.45;">${esc(loc.body)}</div>
      </div>`;
    }).join('') || '<div style="text-align:center;color:var(--st-muted);padding:24px;font-size:12.5px;">အသိပေးချက်အသစ် မရှိသေးပါ</div>';
  }
  document.getElementById('stInboxBtn')?.addEventListener('click', () => {
    openModal('stInboxModal');
    renderStudioInbox(stInboxItems);
    if (userToken) {
      fetch(api('/api/studio/inbox/read'), { method: 'POST', headers: hdr() }).catch(() => {});
      stInboxItems.forEach((n) => { n.read = true; });
      const b = document.getElementById('stInboxBadge'); if (b) b.style.display = 'none';
    }
  });
  document.getElementById('stOpenAboutBtn')?.addEventListener('click', () => {
    const abVer = document.getElementById('stAboutVerVal'); if (abVer) abVer.textContent = 'v' + getStudioVer();
    openModal('stAboutModal');
  });

  function bindStudioRealtimeEvents(sid) {
    if (!sid || stBoundSid === sid) return;
    stBoundSid = sid;
    socket.on(`studio-inbox:${sid}`, (entry) => {
      stInboxItems.unshift(entry);
      renderStudioInbox(stInboxItems);
      showStudioOsBanner(entry);
    });
    socket.on(`studio:account-banned:${sid}`, (ban) => {
      if (currentRoomId) document.getElementById('stStopLiveBtn')?.click();
      if (window._stCurrentAccount) showStudioBlockedScreen(window._stCurrentAccount, ban, null);
    });
    socket.on(`studio:account-unbanned:${sid}`, () => { location.reload(); });
    socket.on(`studio:followers-updated:${sid}`, (p) => { const fEl = document.getElementById('stStatFollowers'); if (fEl && p && typeof p.count === 'number') fEl.textContent = String(p.count); });
    socket.on(`studio:permissions-updated:${sid}`, (perms) => {
      if (perms?.canGoLive === false) showBanner('သင့် Studio အကောင့်၏ Live လွှင့်ခွင့်ကို ယာယီပိတ်ထားပါသည်', false);
      else if (perms?.canUseAi === false) showBanner('သင့် Studio အကောင့်အတွက် TIVO AI သုံးခွင့်ကို ယာယီပိတ်ထားပါသည်', false);
      else showBanner('Studio အကောင့် ခွင့်ပြုချက်များကို Admin မှ ပြင်ဆင်ပြီးပါပြီ');
    });
  }


  // ---- v41.0 GITHUB-STYLE OAUTH: "CONTINUE WITH TIVO SHOP" -> DISTINCT ST-ID CREATOR PROFILE ----
  async function startTivoOauthConsent() {
    const tivoTok = localStorage.getItem('tcg_auth_token') || '';
    if (!tivoTok) {
      location.href = '/auth.html?next=' + encodeURIComponent('/studio.html?oauth=tivo');
      return;
    }
    try {
      const d = await (await fetch(api('/api/studio/auth/tivo-oauth-preview'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tivoToken: tivoTok }),
      })).json();
      if (!d.ok) {
        location.href = '/auth.html?next=' + encodeURIComponent('/studio.html?oauth=tivo');
        return;
      }
      document.getElementById('stOauthUserAv').src = d.tivoUser?.avatar || '/assets/images/tivo-logo.png?v=450';
      document.getElementById('stOauthUserName').textContent = d.tivoUser?.name || 'TIVO User';
      document.getElementById('stOauthUserEmail').textContent = d.tivoUser?.email || '';
      document.getElementById('stOauthUserIdPill').textContent = d.tivoUser?.userId || 'TV-ID';
      const newWrap = document.getElementById('stOauthNewFields');
      if (d.linkedStudio) {
        newWrap.style.display = 'none';
        document.getElementById('stOauthDescTxt').textContent = `ချိတ်ဆက်ထားပြီးသော သီးသန့် Studio အကောင့်: ${d.linkedStudio.channelName} (${d.linkedStudio.studioId}) ဖြင့် တန်းဝင်ပါမည်။`;
      } else {
        newWrap.style.display = 'flex';
        document.getElementById('stOauthChNameInp').value = d.suggestedChannelName || '';
        document.getElementById('stOauthHandleInp').value = d.suggestedHandle || '';
      }
      openModal('stTivoOauthModal');
    } catch (_) {
      showBanner('TIVO SHOP ချိတ်ဆက်မှု မအောင်မြင်ပါ', false, 'stGateAlert');
    }
  }
  document.getElementById('stOauthTivoBtn')?.addEventListener('click', startTivoOauthConsent);
  document.getElementById('stOauthConfirmBtn')?.addEventListener('click', async () => {
    const tivoTok = localStorage.getItem('tcg_auth_token') || '';
    if (!tivoTok) return;
    const btn = document.getElementById('stOauthConfirmBtn'); btn.disabled = true;
    try {
      const d = await (await fetch(api('/api/studio/auth/tivo-oauth-authorize'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tivoToken: tivoTok,
          channelName: document.getElementById('stOauthChNameInp')?.value.trim() || '',
          handle: document.getElementById('stOauthHandleInp')?.value.trim() || '',
        }),
      })).json();
      if (d.ok && d.token) {
        userToken = d.token;
        localStorage.setItem('tivo_studio_token', userToken);
        closeModal('stTivoOauthModal');
        history.replaceState({}, '', '/studio.html');
        await tryEnterStudio();
      } else showBanner(d.error || 'OAuth ဝင်ရောက်မရပါ', false, 'stGateAlert');
    } finally { btn.disabled = false; }
  });
  if (qs.get('oauth') === 'tivo' && !userToken) {
    setTimeout(startTivoOauthConsent, 200);
  }

  // Quick Prompt Chips inside TIVO AI Studio Modal
  document.querySelectorAll('.st-ai-chip').forEach((b) => {
    b.addEventListener('click', () => {
      const inp = document.getElementById('stAiInp');
      if (inp) { inp.value = b.dataset.q || ''; document.getElementById('stAiForm')?.dispatchEvent(new Event('submit', { cancelable: true })); }
    });
  });


  // ---- v42.0 STREAM QUALITY & BROADCAST SETTINGS SCREEN ----
  function loadStreamSettings() {
    try { return { res: '720p', fps: '30', autoRec: true, noise: true, ...JSON.parse(localStorage.getItem('tivo_studio_stream_cfg') || '{}') }; }
    catch (_) { return { res: '720p', fps: '30', autoRec: true, noise: true }; }
  }
  function paintStreamSettingsSub() {
    const c = loadStreamSettings();
    const el = document.getElementById('stStreamCfgSubLbl');
    if (el) el.textContent = `${c.res} • ${c.fps} FPS • Auto-Record ${c.autoRec ? 'On' : 'Off'}`;
  }
  paintStreamSettingsSub();
  document.getElementById('stOpenStreamCfgBtn')?.addEventListener('click', () => {
    const c = loadStreamSettings();
    if (document.getElementById('stCfgResSel')) document.getElementById('stCfgResSel').value = c.res;
    if (document.getElementById('stCfgFpsSel')) document.getElementById('stCfgFpsSel').value = c.fps;
    if (document.getElementById('stCfgAutoRecChk')) document.getElementById('stCfgAutoRecChk').checked = c.autoRec !== false;
    if (document.getElementById('stCfgNoiseChk')) document.getElementById('stCfgNoiseChk').checked = c.noise !== false;
    openModal('stStreamSettingsModal');
  });
  document.getElementById('stSaveStreamCfgBtn')?.addEventListener('click', () => {
    const cfg = {
      res: document.getElementById('stCfgResSel')?.value || '720p',
      fps: document.getElementById('stCfgFpsSel')?.value || '30',
      autoRec: Boolean(document.getElementById('stCfgAutoRecChk')?.checked),
      noise: Boolean(document.getElementById('stCfgNoiseChk')?.checked),
    };
    localStorage.setItem('tivo_studio_stream_cfg', JSON.stringify(cfg));
    paintStreamSettingsSub();
    closeModal('stStreamSettingsModal');
    showBanner(`Live Setting (${cfg.res} • ${cfg.fps} FPS) သိမ်းဆည်းပြီးပါပြီ`);
  });

  // ---- v42.0 TIKTOK / PLAY STORE SPONSORED AD PLAYER FOR STUDIO HOME (NEVER WHILE LIVE!) ----
  async function mountStudioPromoAds() {
    const slot = document.getElementById('studioPromoAdSlot');
    if (slot) { slot.style.display = 'none'; slot.innerHTML = ''; }
    if (currentRoomId || sessionStorage.getItem('tivo_fs_ad_shown_studio') === '1') return;
    try {
      const d = await (await fetch(api('/api/ads?placement=studio'), { cache: 'no-store' })).json();
      const list = (d?.ok && Array.isArray(d.ads)) ? d.ads.filter((a) => a && a.active !== false) : [];
      if (!list.length || d?.adConfig?.enabled === false) return;
      sessionStorage.setItem('tivo_fs_ad_shown_studio', '1');
      const maxAds = Math.max(1, Math.min(list.length, Number(d.adConfig?.adsPerSequence || 2)));
      const playlist = list.slice(0, maxAds);
      let idx = 0, tmr = null;
      document.getElementById('stFsAdOv')?.remove();
      const ov = document.createElement('div');
      ov.id = 'stFsAdOv';
      ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(3,6,14,0.95);backdrop-filter:blur(12px);display:flex;align-items:flex-end;justify-content:center;';
      document.body.appendChild(ov);
      const closeAll = () => { clearInterval(tmr); ov.querySelector('video')?.pause?.(); ov.remove(); };
      const draw = () => {
        clearInterval(tmr);
        if (currentRoomId) return closeAll();
        const ad = playlist[idx], isLast = idx >= playlist.length - 1, isVid = ad.mediaType !== 'image';
        const skipSecs = isVid ? Math.max(0, Math.min(15, Number(ad.skipSeconds ?? 5))) : 3;
        const ico = ad.appIconUrl || '/assets/images/studio-logo.png?v=450';
        const hasFile = Boolean(ad.fileUrl), hasWeb = Boolean(ad.ctaUrl);
        ov.innerHTML = `<div style="width:100%;max-width:480px;height:100dvh;background:#060B16;display:flex;flex-direction:column;overflow:hidden;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:rgba(2,6,23,0.92);">
            <span style="padding:4px 10px;border-radius:999px;font-size:11px;font-weight:900;background:rgba(250,204,21,0.16);color:#FDE047;border:1px solid rgba(250,204,21,0.45);">${playlist.length > 1 ? `Ad ${idx + 1}/${playlist.length}` : 'SPONSORED'}</span>
            <button type="button" id="stFsSkipBtn" ${skipSecs > 0 ? 'disabled' : ''} style="min-height:32px;padding:0 13px;border-radius:999px;border:1px solid rgba(255,255,255,0.34);background:rgba(15,23,42,0.9);color:${skipSecs > 0 ? '#FDE047' : '#FFF'};font-size:12px;font-weight:900;cursor:pointer;">${skipSecs > 0 ? `${skipSecs}s` : (isLast ? 'Skip / ပိတ်မည်' : 'နောက်တစ်ပုဒ်')}</button>
          </div>
          <div style="position:relative;flex:1;min-height:0;background:#000;display:flex;align-items:center;justify-content:center;">
            ${isVid ? `<video id="stFsVid" src="${esc(ad.mediaUrl)}" poster="${esc(ad.posterUrl || '/assets/images/studio-og.png?v=450')}" autoplay muted playsinline style="width:100%;height:100%;object-fit:contain;"></video>` : `<img src="${esc(ad.mediaUrl)}" style="width:100%;height:100%;object-fit:contain;" alt="" />`}
          </div>
          <div style="padding:14px 16px 18px;background:#0F172A;border-top:1px solid rgba(148,163,184,0.22);">
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="${esc(ico)}" style="width:48px;height:48px;border-radius:12px;object-fit:cover;border:1.5px solid rgba(56,189,248,0.48);" alt="" />
              <div style="min-width:0;flex:1;"><strong style="font-size:14.5px;color:#F8FAFC;display:block;">${esc(ad.title)}</strong><div style="font-size:11.5px;color:#94A3B8;">${esc(ad.appRating || '4.9')} ★ Verified ${ad.fileName ? `• ${esc(ad.fileName)}` : ''}</div></div>
            </div>
            <div style="display:flex;gap:8px;margin-top:10px;">
              ${hasFile ? `<button type="button" id="stFsDlBtn" class="st-btn st-btn-primary" style="flex:1.4;min-height:40px;">${esc(ad.fileLabel || 'Install / Download APK')}</button>` : ''}
              ${hasWeb ? `<a href="${esc(ad.ctaUrl)}" ${/^https?:\/\//i.test(ad.ctaUrl) ? 'target="_blank" rel="noopener"' : ''} class="st-btn" style="flex:1;min-height:40px;text-decoration:none;">${esc(ad.ctaLabel || 'Open Website')}</a>` : ''}
            </div>
          </div>
        </div>`;
        const v = document.getElementById('stFsVid'), sb = document.getElementById('stFsSkipBtn');
        const unlock = () => { clearInterval(tmr); if (!sb) return; sb.disabled = false; sb.style.color = '#FFF'; sb.textContent = isLast ? 'Skip / ပိတ်မည်' : `နောက်တစ်ပုဒ် (${idx + 2}/${playlist.length})`; };
        if (skipSecs > 0) { let r = skipSecs; tmr = setInterval(() => { r -= 1; if (r <= 0) unlock(); else if (sb) sb.textContent = `${r}s`; }, 1000); }
        if (v) { v.play?.().catch(() => {}); v.onended = () => { if (!isLast) { idx += 1; draw(); } else unlock(); }; }
        if (sb) sb.onclick = () => { if (sb.disabled) return; if (!isLast) { idx += 1; draw(); } else closeAll(); };
        document.getElementById('stFsDlBtn')?.addEventListener('click', () => { const a = document.createElement('a'); a.href = ad.fileUrl; a.download = ad.fileName || ''; document.body.appendChild(a); a.click(); a.remove(); showBanner('ဖိုင်ကို ဖုန်း Download ဖိုဒါထဲ ဒေါင်းလုဒ်စတင်လိုက်ပါပြီ'); });
      };
      draw();
    } catch (_) {}
  }

  // Boot Studio after ALL variables, modals, and handlers are initialized
  paintAllStudioVersions();
  tryEnterStudio().then((ok) => { if (ok) setTimeout(mountStudioPromoAds, 450); });
})();
