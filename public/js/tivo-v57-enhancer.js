(function () {
  'use strict';
  const CURRENT_VER = '57.0.0';
  const V = window.TIVO_V52;
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const platform = isStudio ? 'studio' : 'shop';
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);

  function cmpVer(a, b) {
    const pa = String(a || '0').replace(/^v/i, '').split('.').map(Number);
    const pb = String(b || '0').replace(/^v/i, '').split('.').map(Number);
    for (let i = 0; i < 3; i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d !== 0) return d;
    }
    return 0;
  }

  function enforceStudioProfileContainment() {
    if (!isStudio) return;
    const profSec = document.getElementById('stScreen-profile');
    if (!profSec) return;

    const editBtn = document.getElementById('stOpenEditProfBtn');
    if (editBtn && !profSec.contains(editBtn)) {
      let container = editBtn.parentElement;
      while (container && container.parentElement && !container.parentElement.matches('main, #stAppShell, body')) {
        if (container.id && container.id.startsWith('stScreen-')) break;
        container = container.parentElement;
      }
      if (container && container !== profSec && !container.id?.startsWith('stScreen-')) profSec.appendChild(container);
    }

    const profGrp = document.getElementById('v56ProfGroup');
    if (profGrp && !profSec.contains(profGrp)) {
      const editHost = document.getElementById('stOpenEditProfBtn')?.closest('div, section');
      if (editHost && profSec.contains(editHost)) editHost.parentElement.insertBefore(profGrp, editHost);
      else profSec.appendChild(profGrp);
    }

    const signOut = document.getElementById('stSignOutBtn');
    if (signOut && !profSec.contains(signOut)) {
      const box = signOut.closest('div') || signOut;
      if (!box.id?.startsWith('stScreen-')) profSec.appendChild(box);
    }

    const screens = Array.from(document.querySelectorAll('.st-screen'));
    let active = screens.find((s) => s.classList.contains('active'));
    if (!active && screens.length) {
      active = document.getElementById('stScreen-broadcast') || screens[0];
      active.classList.add('active');
    }
    screens.forEach((s) => {
      if (s === active) s.style.removeProperty('display');
      else { s.classList.remove('active'); s.style.setProperty('display', 'none', 'important'); }
    });
  }

  const DEEP_DICT = {
    stSrcTitle:   { my: 'Camera, Screen & Audio Mixer', en: 'Camera, Screen & Audio Mixer', th: 'กล้อง หน้าจอ และมิกเซอร์เสียง', zh: '摄像头、屏幕与调音台', id: 'Kamera, Layar & Mixer Audio', vi: 'Camera, Màn hình & Trộn âm thanh', ja: 'カメラ・画面・オーディオミキサー', ko: '카메라, 화면 및 오디오 믹서' },
    stCamOpen:    { my: 'ဤဖုန်း ကင်မရာဖွင့်', en: 'Open Phone Camera', th: 'เปิดกล้องมือถือนี้', zh: '开启手机摄像头', id: 'Buka Kamera Ponsel', vi: 'Mở camera điện thoại', ja: 'カメラを開く', ko: '카메라 열기' },
    stScrOpen:    { my: 'ဖုန်း/PC စခရင်ဖမ်း', en: 'Capture Screen', th: 'จับภาพหน้าจอ', zh: '捕获屏幕画面', id: 'Tangkap Layar', vi: 'Quay màn hình', ja: '画面キャプチャ', ko: '화면 캡처' },
    stDualTitle:  { my: '၂။ ဖုန်း ၂ လုံး ချိတ်လွှင့်စနစ်', en: '2. Dual-Phone Wireless Link', th: '2. เชื่อมต่อมือถือ 2 เครื่อง', zh: '2. 双手机无线连麦推流', id: '2. Tautan 2 Ponsel', vi: '2. Kết nối 2 điện thoại', ja: '2. 2台スマホ無線連携', ko: '2. 듀얼 폰 무선 연결' },
    stBgTitle:    { my: '၄။ ကင်မရာ နောက်ခံဖျက် / Blur / Virtual Studio', en: '4. Camera Background Blur / Virtual Studio', th: '4. เบลอพื้นหลัง / สตูดิโอเสมือน', zh: '4. 摄像头背景虚化 / 虚拟演播室', id: '4. Blur Latar / Studio Virtual', vi: '4. Xóa phông / Trường quay ảo', ja: '4. 背景ぼかし / バーチャル背景', ko: '4. 배경 블러 / 가상 스튜디오' },
    stMixerTitle: { my: '၃။ Independent Audio Mixer', en: '3. Independent Audio Mixer', th: '3. มิกเซอร์เสียงแยกอิสระ', zh: '3. 独立音频调音台', id: '3. Mixer Audio Independen', vi: '3. Bộ trộn âm thanh độc lập', ja: '3. 独立オーディオミキサー', ko: '3. 독립 오디오 믹서' },
    stNavLive:    { my: 'တိုက်ရိုက်', en: 'Live', th: 'ไลฟ์สด', zh: '直播', id: 'Live', vi: 'Trực tiếp', ja: 'ライブ', ko: '라이브' },
    stNavSrc:     { my: 'ရင်းမြစ်', en: 'Sources', th: 'แหล่งภาพ', zh: '画面源', id: 'Sumber', vi: 'Nguồn phát', ja: 'ソース', ko: '소스' },
    stNavMatch:   { my: 'ပြိုင်ပွဲ', en: 'Match', th: 'แมตช์', zh: '赛事', id: 'Laga', vi: 'Trận đấu', ja: 'マッチ', ko: '매치' },
    stNavProf:    { my: 'ပရိုဖိုင်', en: 'Profile', th: 'โปรไฟล์', zh: '我的', id: 'Profil', vi: 'Hồ sơ', ja: 'プロフィール', ko: '프로필' },
    crExTitle:    { my: 'လက်ဆောင်လဲလှယ် & ဘဏ်ငွေထုတ်', en: 'Gift Exchange & Bank Cashout', th: 'แลกของขวัญและถอนเข้าธนาคาร', zh: '礼物兑换与银行提现', id: 'Tukar Hadiah & Tarik Bank', vi: 'Đổi quà & Rút về ngân hàng', ja: 'ギフト交換・銀行出金', ko: '선물 환전 및 은행 출금' },
    crVidTitle:   { my: 'Videos & Highlights စီမံရန်', en: 'Manage Videos & Highlights', th: 'จัดการวิดีโอและไฮไลท์', zh: '管理视频与精彩集锦', id: 'Kelola Video & Sorotan', vi: 'Quản lý Video & Highlight', ja: '動画・ハイライト管理', ko: '동영상 및 하이라이트 관리' },
    crFolTitle:   { my: 'Followers & Follow Back', en: 'Followers & Follow Back', th: 'ผู้ติดตามและติดตามกลับ', zh: '粉丝列表与互关', id: 'Pengikut & Ikuti Balik', vi: 'Người theo dõi & Theo dõi lại', ja: 'フォロワー・フォローバック', ko: '팔로워 및 맞팔로우' },
    crLkTitle:    { my: 'TIVO SHOP အကောင့် ချိတ်ဆက်မှု', en: 'TIVO SHOP Account Link', th: 'เชื่อมต่อบัญชี TIVO SHOP', zh: '绑定 TIVO SHOP 账号', id: 'Tautkan Akun TIVO SHOP', vi: 'Liên kết tài khoản TIVO SHOP', ja: 'TIVO SHOP アカウント連携', ko: 'TIVO SHOP 계정 연결' },
  };
  const DEEP_MATCH = [
    [/^Camera,\s*Screen\s*&\s*Audio\s*Mixer$|^กล้อง.*มิกเซอร์เสียง$/i, 'stSrcTitle'],
    [/^ဤဖုန်း\s*ကင်မရာဖွင့်$|^Open Phone Camera$|^เปิดกล้องมือถือนี้$/i, 'stCamOpen'],
    [/^ဖုန်း\/PC\s*စခရင်ဖမ်း$|^Capture Screen$|^จับภาพหน้าจอ$/i, 'stScrOpen'],
    [/^၂။\s*ဖုန်း\s*၂\s*လုံး\s*ချိတ်လွှင့်စနစ်$|^2\.\s*Dual-Phone/i, 'stDualTitle'],
    [/^၄။\s*ကင်မရာ\s*နောက်ခံဖျက်|^4\.\s*Camera Background/i, 'stBgTitle'],
    [/^၃။\s*Independent Audio Mixer$|^3\.\s*Independent Audio/i, 'stMixerTitle'],
    [/^လက်ဆောင်လဲလှယ်\s*&\s*ဘဏ်ငွေထုတ်$|^Gift Exchange\s*&\s*Bank Cashout$/i, 'crExTitle'],
    [/^Videos\s*&\s*Highlights\s*စီမံရန်$|^Manage Videos\s*&\s*Highlights$/i, 'crVidTitle'],
    [/^Followers\s*&\s*Follow Back$|^ผู้ติดตามและติดตามกลับ$/i, 'crFolTitle'],
    [/^TIVO SHOP\s*အကောင့်\s*ချိတ်ဆက်မှု$|^TIVO SHOP Account Link$/i, 'crLkTitle'],
  ];

  function applyDeepLanguage(langOverride) {
    const code = langOverride || V?.getLang?.() || localStorage.getItem('tivo_lang') || 'my';
    if (!DEEP_DICT.stSrcTitle[code]) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const p = node.parentElement;
      if (!p || p.closest('script, style, input, textarea, select')) continue;
      const raw = node.nodeValue.trim();
      if (!raw || raw.length > 100) continue;
      for (const [rx, key] of DEEP_MATCH) {
        if (rx.test(raw)) { node.nodeValue = DEEP_DICT[key][code]; break; }
      }
    }
    if (isStudio) {
      const navMap = { broadcast: 'stNavLive', sources: 'stNavSrc', match: 'stNavMatch', profile: 'stNavProf' };
      document.querySelectorAll('[data-st-nav]').forEach((btn) => {
        const k = btn.getAttribute('data-st-nav');
        if (!navMap[k]) return;
        const lbl = Array.from(btn.querySelectorAll('span, small, div')).find((el) => el.children.length === 0);
        if (lbl) lbl.textContent = DEEP_DICT[navMap[k]][code];
      });
    }
  }

  document.addEventListener('click', (e) => {
    const lb = e.target.closest('[data-lg], [data-lang]');
    if (lb) { const c = lb.getAttribute('data-lg') || lb.getAttribute('data-lang'); if (c) setTimeout(() => applyDeepLanguage(c), 120); }
    if (e.target.closest('[data-st-nav]')) setTimeout(enforceStudioProfileContainment, 60);
  }, true);

  async function checkAdminPublishedUpdate() {
    if (isAdmin || pathLow.includes('auth.html') || pathLow.includes('live.html')) return;
    if (sessionStorage.getItem(`v57_upd_dismiss_${platform}`) === '1') return;
    try {
      const d = await (await fetch(api(`/api/v52/release-info?platform=${platform}`), { cache: 'no-store' })).json();
      const rel = d?.release;
      if (!d?.ok || !rel || !rel.enabled || cmpVer(rel.latestVersion, CURRENT_VER) <= 0) return;
      if (document.getElementById('v57UpdBar')) return;
      const bar = document.createElement('div');
      bar.id = 'v57UpdBar'; bar.className = 'v57-upd-bar';
      bar.innerHTML = `<div style="min-width:0;flex:1;"><strong style="display:block;font-size:13.5px;">${V.esc(rel.title || `Update Available (v${rel.latestVersion})`)}</strong><small style="display:block;font-size:11.5px;color:#CBD5E1;">${V.esc(rel.notes || `ဗာရှင်းအသစ် v${rel.latestVersion} ထွက်ရှိနေပါပြီ`)}</small></div><div style="display:flex;gap:6px;flex-shrink:0;"><button type="button" id="v57UpdDl" class="v52-btn v52-btn-primary v52-btn-sm">အပ်ဒိတ်သွင်းမည်</button><button type="button" id="v57UpdX" class="v52-btn v52-btn-sm">✕</button></div>`;
      const top = document.querySelector('header, .topbar');
      if (top?.parentNode) top.parentNode.insertBefore(bar, top.nextSibling); else document.body.prepend(bar);
      bar.querySelector('#v57UpdX').onclick = () => { sessionStorage.setItem(`v57_upd_dismiss_${platform}`, '1'); bar.remove(); };
      bar.querySelector('#v57UpdDl').onclick = () => {
        V?.openPlayStoreInstallSheet?.({
          title: rel.title || (isStudio ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App'),
          appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: isStudio ? 'Video Tools' : 'Shopping', appSize: '15 MB',
          appIconUrl: isStudio ? '/assets/images/studio-logo.png?v=570' : '/assets/images/tivo-logo.png?v=570',
          promoHeadline: rel.notes || `v${rel.latestVersion} တရားဝင် APK သွင်းယူပါ`,
          fileUrl: rel.apkUrl || (isStudio ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk'),
          fileName: isStudio ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk', fileLabel: `သွင်းရန် (v${rel.latestVersion})`,
        });
      };
    } catch (_) {}
  }

  function injectAdminUpdateControl() {
    if (!isAdmin) return;
    const masterPanel = document.getElementById('panel-v52-master');
    if (!masterPanel || document.getElementById('v57AdminReleaseCard')) return;
    const card = document.createElement('div');
    card.id = 'v57AdminReleaseCard'; card.className = 'v52-card';
    card.innerHTML = `<strong style="font-size:14.5px;display:block;margin-bottom:8px;">App &amp; Studio Manual Update Control (Admin ခွင့်ပြုမှ ပို့မည်)</strong>
      <div class="v52-grid-2">
        <div>
          <label class="v52-lbl" style="margin-top:0;">TIVO SHOP Update</label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:6px;"><input type="checkbox" id="v57ShEn"/> Shop Update Banner ဖွင့်မည်</label>
          <input id="v57ShVer" class="v52-input" value="${CURRENT_VER}" placeholder="Latest Version e.g. 57.1.0"/>
          <input id="v57ShNote" class="v52-input" style="margin-top:6px;" placeholder="Shop Release Notes"/>
        </div>
        <div>
          <label class="v52-lbl" style="margin-top:0;">TIVO STUDIO Update</label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:6px;"><input type="checkbox" id="v57StEn"/> Studio Update Banner ဖွင့်မည်</label>
          <input id="v57StVer" class="v52-input" value="${CURRENT_VER}" placeholder="Latest Version e.g. 57.1.0"/>
          <input id="v57StNote" class="v52-input" style="margin-top:6px;" placeholder="Studio Release Notes"/>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;">
        <button type="button" id="v57RelSave" class="v52-btn v52-btn-primary v52-btn-sm">Update Release သိမ်းဆည်းမည်</button>
        <small style="color:#94A3B8;font-size:11.5px;">လက်ရှိဗာရှင်း (${CURRENT_VER}) ထက် ကြီးသောဗာရှင်း ထည့်မှသာ User/Studio တွင် ပေါ်ပါမည်။</small>
      </div>`;
    masterPanel.prepend(card);

    fetch('/api/v52/release-info?platform=all', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.ok || !d.releases) return;
        const sh = d.releases.shop || {}, st = d.releases.studio || {};
        card.querySelector('#v57ShEn').checked = Boolean(sh.enabled);
        card.querySelector('#v57ShVer').value = sh.latestVersion || CURRENT_VER;
        card.querySelector('#v57ShNote').value = sh.notes || '';
        card.querySelector('#v57StEn').checked = Boolean(st.enabled);
        card.querySelector('#v57StVer').value = st.latestVersion || CURRENT_VER;
        card.querySelector('#v57StNote').value = st.notes || '';
      }).catch(() => {});

    card.querySelector('#v57RelSave').onclick = async () => {
      const pinInp = document.querySelector('#admPinInput, #adminPinInput, input[type="password"]');
      const pin = window._v57AdminPin || pinInp?.value || '';
      const body = {
        shop: { enabled: card.querySelector('#v57ShEn').checked, latestVersion: card.querySelector('#v57ShVer').value.trim() || CURRENT_VER, notes: card.querySelector('#v57ShNote').value.trim(), apkUrl: '/api/v48/download-shop-apk' },
        studio: { enabled: card.querySelector('#v57StEn').checked, latestVersion: card.querySelector('#v57StVer').value.trim() || CURRENT_VER, notes: card.querySelector('#v57StNote').value.trim(), apkUrl: '/api/v48/download-studio-apk' },
      };
      const resp = await fetch('/api/v52/admin/release-info', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin }, body: JSON.stringify(body) });
      const res = await resp.json();
      if (res.ok) V?.toast?.('Admin Update Release သိမ်းဆည်းပြီးပါပြီ');
      else V?.toast?.(res.error || 'Admin PIN လိုအပ်ပါသည်', false);
    };
  }

  if (isAdmin) {
    const of = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const h = init?.headers;
      try { const p = h && (typeof h.get === 'function' ? h.get('x-admin-pin') : (h['x-admin-pin'] || h['X-Admin-Pin'])); if (p) window._v57AdminPin = String(p); } catch (_) {}
      const res = await of(input, init);
      const u = typeof input === 'string' ? input : (input?.url || '');
      if (u.includes('/api/v52/admin/state') && res.ok) setTimeout(injectAdminUpdateControl, 250);
      return res;
    };
  }

  function boot() {
    enforceStudioProfileContainment();
    applyDeepLanguage();
    checkAdminPublishedUpdate();
    if (isAdmin) setTimeout(injectAdminUpdateControl, 600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(boot, 320); setTimeout(enforceStudioProfileContainment, 900); });
  else { setTimeout(boot, 320); setTimeout(enforceStudioProfileContainment, 900); }
})();
