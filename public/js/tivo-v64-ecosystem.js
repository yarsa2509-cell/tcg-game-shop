(function () {
  'use strict';

  const CURRENT_VER = '64.0.0';
  const V = window.TIVO_V52;
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const isWallet = pathLow.includes('wallet.html');
  const isLive = pathLow.includes('live.html') || pathLow === '/live';
  const isProfile = pathLow.includes('profile.html');
  const isAuth = pathLow.includes('auth.html');
  const platform = isAdmin ? 'admin' : (isStudio ? 'studio' : 'shop');
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  function getToken() {
    if (isStudio) return localStorage.getItem('tivo_studio_token') || localStorage.getItem('studio_token') || '';
    if (V?.getToken) return V.getToken();
    for (const k of ['tivo_token', 'tcg_token', 'tcg_user_token', 'auth_token']) {
      const v = localStorage.getItem(k); if (v && v.length > 8) return v;
    }
    return '';
  }
  const authHdr = () => { const tk = getToken(); return tk ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` } : { 'Content-Type': 'application/json' }; };

  const toast = (m, ok = true) => {
    document.querySelector('.v52-toast')?.remove();
    const d = document.createElement('div'); d.className = `v52-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="v52-toast-dot"></span><span style="white-space:nowrap;">${esc(m)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3400);
  };

  // Subtle WebAudio notification chime (works on Phone + PC without external MP3)
  function playNotifChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.29);
    } catch (_) {}
  }

  // Real OS / Lock-Screen Notification via Service Worker or Web Notification API
  async function sendOsNotification(title, body, urlPath) {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const icon = isStudio ? '/assets/images/studio-logo.png?v=640' : '/assets/images/tivo-logo.png?v=640';
      const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, { body, icon, badge: icon, tag: 'tivo-live-notif', renotify: true, data: { url: urlPath || location.pathname } });
      } else {
        new Notification(title, { body, icon });
      }
    } catch (_) {}
  }

  async function requestOsNotifPermission() {
    try {
      if (typeof Notification === 'undefined') return false;
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'default') {
        const res = await Notification.requestPermission();
        return res === 'granted';
      }
    } catch (_) {}
    return false;
  }

  // Deep 8-Language Dictionary for Common Ecosystem UI
  const ECO_I18N = {
    my: { updTitle: 'စနစ် အပ်ဒိတ်စစ်ဆေးရန်', updSubOk: `နောက်ဆုံးဗာရှင်း v${CURRENT_VER} ဖြစ်နေပါပြီ`, updSubNew: 'ဗာရှင်းအသစ် ထွက်ရှိနေပါပြီ', updBtn: 'အပ်ဒိတ်သွင်းမည်', recheck: 'ပြန်စစ်ရန်', latestMsg: `နောက်ဆုံးဗာရှင်း ဖြစ်နေပါပြီ (v${CURRENT_VER})`, latestDesc: 'လက်ရှိတွင် နောက်ဆုံးဗာရှင်းကို အသုံးပြုနေပါသည်။ ဗာရှင်းအသစ် ထွက်ရှိပါက ဤနေရာတွင် ပေါ်လာပါမည်။', nfTitle: 'အသိပေးချက်များ', nfReadAll: 'အားလုံးဖတ်ပြီး', nfEnableOs: 'ဖုန်းနိုတီ ဖွင့်မည်', nfEmpty: 'လက်ရှိ အသိပေးချက် မရှိသေးပါ။', openUpd: 'အပ်ဒိတ်ဖွင့်မည်' },
    en: { updTitle: 'Check System Update', updSubOk: `Up to date • v${CURRENT_VER}`, updSubNew: 'New version available', updBtn: 'Install Update', recheck: 'Re-check', latestMsg: `You are up to date (v${CURRENT_VER})`, latestDesc: 'You are running the latest official release. New updates will appear here when published.', nfTitle: 'Notifications', nfReadAll: 'Mark all read', nfEnableOs: 'Enable Push', nfEmpty: 'No notifications yet.', openUpd: 'Open Update' },
    th: { updTitle: 'ตรวจสอบอัปเดตระบบ', updSubOk: `เวอร์ชันล่าสุด v${CURRENT_VER}`, updSubNew: 'มีเวอร์ชันใหม่พร้อมใช้งาน', updBtn: 'ติดตั้งอัปเดต', recheck: 'ตรวจสอบอีกครั้ง', latestMsg: `เป็นเวอร์ชันล่าสุดแล้ว (v${CURRENT_VER})`, latestDesc: 'คุณกำลังใช้งานเวอร์ชันล่าสุดอยู่ เมื่อมีอัปเดตใหม่จะแสดงที่นี่', nfTitle: 'การแจ้งเตือน', nfReadAll: 'อ่านทั้งหมด', nfEnableOs: 'เปิดแจ้งเตือน', nfEmpty: 'ยังไม่มีการแจ้งเตือน', openUpd: 'เปิดอัปเดต' },
    zh: { updTitle: '检查系统更新', updSubOk: `已是最新版本 v${CURRENT_VER}`, updSubNew: '发现新版本可更新', updBtn: '立即更新', recheck: '重新检查', latestMsg: `当前已是最新版本 (v${CURRENT_VER})`, latestDesc: '您正在使用最新正式版本，新版本发布后将在此显示。', nfTitle: '消息通知', nfReadAll: '全部已读', nfEnableOs: '开启推送', nfEmpty: '暂无新通知', openUpd: '查看更新' },
    id: { updTitle: 'Periksa Pembaruan', updSubOk: `Versi terbaru v${CURRENT_VER}`, updSubNew: 'Versi baru tersedia', updBtn: 'Pasang Pembaruan', recheck: 'Periksa Lagi', latestMsg: `Sudah versi terbaru (v${CURRENT_VER})`, latestDesc: 'Anda menggunakan rilis resmi terbaru. Pembaruan baru akan tampil di sini.', nfTitle: 'Notifikasi', nfReadAll: 'Tandai dibaca', nfEnableOs: 'Aktifkan Notif', nfEmpty: 'Belum ada notifikasi.', openUpd: 'Buka Pembaruan' },
    vi: { updTitle: 'Kiểm tra cập nhật', updSubOk: `Phiên bản mới nhất v${CURRENT_VER}`, updSubNew: 'Có phiên bản mới', updBtn: 'Cài đặt cập nhật', recheck: 'Kiểm tra lại', latestMsg: `Đang ở phiên bản mới nhất (v${CURRENT_VER})`, latestDesc: 'Bạn đang sử dụng phiên bản chính thức mới nhất.', nfTitle: 'Thông báo', nfReadAll: 'Đọc tất cả', nfEnableOs: 'Bật thông báo', nfEmpty: 'Chưa có thông báo nào.', openUpd: 'Mở cập nhật' },
    ja: { updTitle: 'アップデート確認', updSubOk: `最新バージョン v${CURRENT_VER}`, updSubNew: '新しいバージョンがあります', updBtn: 'アップデート', recheck: '再確認', latestMsg: `最新バージョンです (v${CURRENT_VER})`, latestDesc: '最新の公式バージョンをご利用中です。新しい更新はここに表示されます。', nfTitle: 'お知らせ', nfReadAll: 'すべて既読', nfEnableOs: '通知を許可', nfEmpty: 'お知らせはありません。', openUpd: '更新を開く' },
    ko: { updTitle: '업데이트 확인', updSubOk: `최신 버전 v${CURRENT_VER}`, updSubNew: '새 버전 사용 가능', updBtn: '업데이트 설치', recheck: '다시 확인', latestMsg: `최신 버전입니다 (v${CURRENT_VER})`, latestDesc: '현재 최신 공식 버전을 사용 중입니다. 새 업데이트가 출시되면 여기에 표시됩니다.', nfTitle: '알림', nfReadAll: '모두 읽음', nfEnableOs: '알림 켜기', nfEmpty: '알림이 없습니다.', openUpd: '업데이트 열기' },
  };
  const t = (k) => {
    const code = V?.getLang?.() || localStorage.getItem('tivo_lang') || 'my';
    return (ECO_I18N[code] || ECO_I18N.en)[k] || ECO_I18N.en[k] || k;
  };

  function cmpVer(a, b) {
    const pa = String(a || '0').replace(/^v/i, '').split('.').map(Number);
    const pb = String(b || '0').replace(/^v/i, '').split('.').map(Number);
    for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d !== 0) return d; }
    return 0;
  }

  function isUpdatePublished(rel, pl) {
    if (!rel || !rel.enabled) return false;
    const ackId = localStorage.getItem(`tivo_upd_done_${pl}`) || '';
    const relKey = String(rel.releaseId || rel.updatedAt || rel.latestVersion || '');
    if (cmpVer(rel.latestVersion, CURRENT_VER) > 0) return true;
    return Boolean(relKey && ackId !== relKey);
  }

  // =========================================================================
  // 1. OFFICIAL MANUAL UPDATE MODAL + UPDATE CARD (ZERO AUTO-RELOAD!)
  //    Includes Re-Check Button + Close (✕) + APK Install + Web Refresh
  // =========================================================================
  async function openOfficialUpdateModal(targetPl) {
    const pl = targetPl || (isStudio ? 'studio' : 'shop'), isSt = pl === 'studio';
    document.getElementById('v64UpdModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v64UpdModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <strong style="font-size:15.5px;">${isSt ? 'TIVO STUDIO' : 'TIVO SHOP'} • ${esc(t('updTitle'))}</strong>
        <div style="display:flex;gap:6px;">
          <button type="button" id="v64UpdRecheck" class="v52-btn v52-btn-sm">${esc(t('recheck'))}</button>
          <button type="button" id="v64UpdX" class="v52-btn v52-btn-sm">✕</button>
        </div>
      </div>
      <div id="v64UpdBody" style="font-size:13px;color:#CBD5E1;">...</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v64UpdX').onclick = () => ov.remove();

    const loadCheck = async () => {
      const body = ov.querySelector('#v64UpdBody');
      body.innerHTML = '<div style="padding:16px;text-align:center;color:#94A3B8;">စစ်ဆေးနေသည်...</div>';
      try {
        const d = await (await fetch(api(`/api/v52/release-info?platform=${pl}&t=${Date.now()}`), { cache: 'no-store' })).json();
        const rel = d?.release || null;
        const active = Boolean(d?.ok && isUpdatePublished(rel, pl));

        if (!active) {
          body.innerHTML = `<div class="v52-card" style="border-color:rgba(16,185,129,0.42);background:rgba(16,185,129,0.10);">
            <strong style="color:#6EE7B7;display:block;font-size:14px;">${esc(t('latestMsg'))}</strong>
            <div style="font-size:12px;color:#CBD5E1;margin-top:4px;line-height:1.45;">${esc(t('latestDesc'))}</div>
          </div>`;
          return;
        }

        const relKey = String(rel.releaseId || rel.updatedAt || rel.latestVersion || '');
        body.innerHTML = `<div class="v52-card" style="border-color:#38BDF8;background:rgba(37,99,235,0.18);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:15px;color:#FFFFFF;">${esc(rel.title || `Version ${rel.latestVersion}`)}</strong>
            <span class="st-upd-badge has-new">Official Release</span>
          </div>
          <div style="font-size:12px;color:#CBD5E1;margin-top:5px;">v${CURRENT_VER} → <strong style="color:#38BDF8;">v${esc(rel.latestVersion)}</strong></div>
          ${rel.notes ? `<div style="margin-top:8px;padding:9px 11px;border-radius:9px;background:#070C17;font-size:12.5px;color:#E2E8F0;white-space:pre-line;">${esc(rel.notes)}</div>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="v64UpdApk" class="v52-btn v52-btn-primary" style="flex:1.4;">${esc(t('updBtn'))} APK (v${esc(rel.latestVersion)})</button>
          <button type="button" id="v64UpdWeb" class="v52-btn v52-btn-success" style="flex:1;">Web Refresh</button>
        </div>`;

        body.querySelector('#v64UpdApk').onclick = () => {
          localStorage.setItem(`tivo_upd_done_${pl}`, relKey);
          document.getElementById('v64UpdBanner')?.remove();
          ov.remove();
          V?.openPlayStoreInstallSheet?.({
            title: rel.title || (isSt ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App'),
            appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: isSt ? 'Video Tools' : 'Shopping', appSize: '15 MB',
            appIconUrl: isSt ? '/assets/images/studio-logo.png?v=640' : '/assets/images/tivo-logo.png?v=640',
            promoHeadline: rel.notes || `Official Release v${rel.latestVersion}`,
            fileUrl: rel.apkUrl || (isSt ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk'),
            fileName: isSt ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk', fileLabel: `${t('updBtn')} (v${rel.latestVersion})`,
          });
        };
        body.querySelector('#v64UpdWeb').onclick = () => {
          localStorage.setItem(`tivo_upd_done_${pl}`, relKey);
          location.href = `${location.pathname}?reset_cache=1&v=${Date.now()}`;
        };
      } catch (e) { body.textContent = 'Error: ' + e.message; }
    };

    ov.querySelector('#v64UpdRecheck').onclick = () => { loadCheck(); syncReleaseState(); };
    loadCheck();
  }

  function renderUpdateCard(rel) {
    if (isAdmin || isAuth || !rel || !isUpdatePublished(rel, platform)) {
      document.getElementById('v64UpdBanner')?.remove();
      return;
    }
    const relKey = String(rel.releaseId || rel.updatedAt || rel.latestVersion || '');
    if (sessionStorage.getItem(`v64_upd_x_${platform}_${relKey}`) === '1') return;
    document.getElementById('v64UpdBanner')?.remove();
    const bar = document.createElement('div');
    bar.id = 'v64UpdBanner'; bar.className = 'v64-upd-banner';
    bar.innerHTML = `<div style="min-width:0;flex:1;">
      <strong style="display:block;font-size:13.5px;">${esc(rel.title || `TIVO v${rel.latestVersion}`)} • ${esc(t('updSubNew'))}</strong>
      <small style="display:block;font-size:11.5px;color:#E0F2FE;margin-top:2px;">${esc(rel.notes || 'ဗာရှင်းအသစ်ကို နှိပ်၍ သွင်းယူနိုင်ပါသည်')}</small>
    </div>
    <div style="display:flex;gap:6px;flex-shrink:0;">
      <button type="button" id="v64UpdOpen" class="v52-btn v52-btn-primary v52-btn-sm">${esc(t('updBtn'))}</button>
      <button type="button" id="v64UpdDismiss" class="v52-btn v52-btn-sm" aria-label="Close">✕</button>
    </div>`;
    const anchor = document.querySelector('header, .st-header, .topbar');
    if (anchor?.parentNode) anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    else document.body.prepend(bar);
    bar.querySelector('#v64UpdOpen').onclick = () => openOfficialUpdateModal(platform);
    bar.querySelector('#v64UpdDismiss').onclick = () => { sessionStorage.setItem(`v64_upd_x_${platform}_${relKey}`, '1'); bar.remove(); };
  }

  async function syncReleaseState() {
    if (isAdmin) return;
    try {
      const d = await (await fetch(api(`/api/v52/release-info?platform=${platform}`), { cache: 'no-store' })).json();
      const rel = d?.release;
      const active = Boolean(d?.ok && isUpdatePublished(rel, platform));
      renderUpdateCard(rel);
      const badges = [document.getElementById('v64ShopUpdBadge'), document.getElementById('opt1UpdBadge')].filter(Boolean);
      const subs = [document.getElementById('v64ShopUpdSub'), document.getElementById('opt1UpdSub')].filter(Boolean);
      badges.forEach((b) => { b.textContent = active ? `NEW v${rel.latestVersion}` : `v${CURRENT_VER}`; b.classList.toggle('has-new', active); });
      subs.forEach((s) => { s.textContent = active ? `${t('updSubNew')} (v${rel.latestVersion})` : t('updSubOk'); });
    } catch (_) {}
  }

  // =========================================================================
  // 2. UNIFIED REAL-TIME NOTIFICATION CENTER (WITH OS PUSH + CHIME!)
  // =========================================================================
  let cachedNotifs = [];

  async function fetchNotifications() {
    if (isAdmin || isAuth) return;
    try {
      const d = await (await fetch(api(`/api/v52/notifications?platform=${platform}`), { headers: authHdr(), cache: 'no-store' })).json();
      if (!d?.ok) return;
      cachedNotifs = d.notifications || [];
      const unread = Number(d.unreadCount || 0);
      const badge = document.getElementById(isStudio ? 'stInboxBadge' : 'headerInboxBadge');
      if (badge) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.classList.toggle('hidden', unread <= 0);
        badge.style.display = unread > 0 ? 'inline-flex' : 'none';
      }
    } catch (_) {}
  }

  async function openUnifiedNotifCenter() {
    await fetchNotifications();
    const canAskOs = typeof Notification !== 'undefined' && Notification.permission !== 'granted';
    document.getElementById('v64NotifModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v64NotifModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <strong style="font-size:15.5px;">${esc(t('nfTitle'))}</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${canAskOs ? `<button type="button" id="v64NfOs" class="v52-btn v52-btn-primary v52-btn-sm">${esc(t('nfEnableOs'))}</button>` : ''}
          <button type="button" id="v64NfReadAll" class="v52-btn v52-btn-sm">${esc(t('nfReadAll'))}</button>
          <button type="button" id="v64NfX" class="v52-btn v52-btn-sm">✕</button>
        </div>
      </div>
      <div id="v64NfList" style="display:flex;flex-direction:column;gap:8px;max-height:62dvh;overflow-y:auto;">
        ${cachedNotifs.length ? cachedNotifs.map((n) => `<div class="v52-card" style="margin:0;padding:11px 12px;border-left:3.5px solid ${n.type === 'update' ? '#38BDF8' : n.severity === 'danger' ? '#EF4444' : n.severity === 'success' ? '#10B981' : '#FACC15'};">
          <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
            <strong style="font-size:13px;">${esc(n.title)}</strong>
            ${!n.read ? '<span class="v52-pill v52-pill-red">NEW</span>' : ''}
          </div>
          <div style="font-size:12px;color:#CBD5E1;margin-top:4px;line-height:1.45;">${esc(n.message)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
            <small style="font-size:10.5px;color:#64748B;">${new Date(n.createdAt).toLocaleString()}</small>
            ${n.type === 'update' ? `<button type="button" class="v52-btn v52-btn-primary v52-btn-sm v64-nf-upd">${esc(t('openUpd'))}</button>` : ''}
          </div>
        </div>`).join('') : `<div style="text-align:center;color:#94A3B8;padding:28px 10px;font-size:13px;">${esc(t('nfEmpty'))}</div>`}
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v64NfX').onclick = () => ov.remove();
    ov.querySelector('#v64NfOs')?.addEventListener('click', async () => {
      const ok = await requestOsNotifPermission();
      toast(ok ? 'ဖုန်းနိုတီ ဖွင့်ပြီးပါပြီ' : 'Browser Settings တွင် Notification ခွင့်ပြုပေးပါ', ok);
      if (ok) ov.querySelector('#v64NfOs')?.remove();
    });
    ov.querySelector('#v64NfReadAll').onclick = async () => {
      await fetch(api('/api/v52/notifications/read-all'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ platform }) });
      await fetchNotifications();
      toast('အားလုံးဖတ်ပြီးမှတ်လိုက်ပါပြီ');
      ov.remove();
    };
    ov.querySelectorAll('.v64-nf-upd').forEach((b) => { b.onclick = () => { ov.remove(); openOfficialUpdateModal(platform); }; });
  }

  function wireRealTimeNotifications() {
    if (isAdmin) return;
    const bell = document.getElementById(isStudio ? 'stInboxBtn' : 'headerInboxBtn');
    if (bell && !bell.dataset.v64Bell) {
      bell.dataset.v64Bell = '1';
      bell.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); openUnifiedNotifCenter(); }, true);
    }
    if (typeof io === 'function' && !window._v64NotifSock) {
      window._v64NotifSock = true;
      try {
        const s = io(API_BASE || undefined);
        const onIncoming = (n) => {
          if (!n) return;
          if (n.targetPlatform !== 'all' && n.targetPlatform !== platform) return;
          playNotifChime();
          toast(`${n.title}`, n.severity !== 'danger');
          sendOsNotification(n.title, n.message, isStudio ? '/studio.html' : '/');
          fetchNotifications();
          if (n.type === 'update') syncReleaseState();
        };
        s.on('v64:notification', onIncoming);
        s.on('v63:notification', onIncoming);
        const onUpd = (payload) => {
          const rel = payload?.[platform];
          if (rel && rel.enabled) {
            playNotifChime();
            syncReleaseState();
            fetchNotifications();
          }
        };
        s.on('v64:update-published', onUpd);
        s.on('v63:update-published', onUpd);
      } catch (_) {}
    }
  }

  // =========================================================================
  // 3. TIVO SHOP POLISH (WALLET PLACEMENT, LIVE HEADER NAME, PROFILE UPDATE ROW)
  // =========================================================================
  function polishShopPages() {
    if (isAdmin || isStudio) return;
    if (isWallet) {
      const wd = document.getElementById('v52WalletWdCard');
      if (wd) {
        const soc = document.querySelector('[id*="social" i], .social-card, .social-contact') ||
          Array.from(document.querySelectorAll('section, div')).find((el) => el.children.length < 10 && /တရားဝင်\s*ဆက်သွယ်ရေးလမ်းကြောင်းများ/.test(el.textContent || '') && !el.contains(wd));
        if (soc && soc.parentElement && soc.previousElementSibling !== wd) soc.parentElement.insertBefore(wd, soc);
      }
    }
    if (isLive) {
      const chip = document.getElementById('headerUserName');
      const u = V?.getCachedUser?.();
      if (chip && /Member/i.test(chip.textContent.trim())) {
        if (u?.name) chip.textContent = u.name;
        else if (getToken()) fetch(api('/api/v52/me'), { headers: authHdr(), cache: 'no-store' }).then((r) => r.json()).then((res) => { if (res?.user?.name) chip.textContent = res.user.name; }).catch(() => {});
      }
      const feed = document.getElementById('v52VideoFeedWrap');
      if (feed && !feed.dataset.v64Tab) {
        const hlTab = Array.from(document.querySelectorAll('button')).find((b) => /Highlights/i.test(b.textContent || ''));
        const liveTab = Array.from(document.querySelectorAll('button')).find((b) => /တိုက်ရိုက်\s*Live/i.test(b.textContent || ''));
        if (hlTab && liveTab) {
          feed.dataset.v64Tab = '1';
          feed.style.display = hlTab.classList.contains('active') ? 'block' : 'none';
          hlTab.addEventListener('click', () => { feed.style.display = 'block'; });
          liveTab.addEventListener('click', () => { feed.style.display = 'none'; });
        }
      }
    }
    if (isProfile) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue && /v(?:5\d|6[0-3])\.\d\.\d/i.test(n.nodeValue)) {
          n.nodeValue = n.nodeValue.replace(/v(?:5\d|6[0-3])\.\d\.\d/gi, `v${CURRENT_VER}`);
        }
      }
      document.querySelectorAll('#v62ShopUpdBtn, #v63ShopUpdBtn').forEach((el) => el.remove());
      const bmRow = document.getElementById('openBlueMarkBtn');
      if (bmRow && !document.getElementById('v64ShopUpdBtn')) {
        const row = document.createElement('button');
        row.type = 'button'; row.id = 'v64ShopUpdBtn';
        row.style.cssText = 'width:100%;display:flex;align-items:center;gap:12px;padding:13px 15px;border-radius:14px;border:1px solid rgba(148,163,184,0.18);background:#0E172A;color:#F8FAFC;text-align:left;cursor:pointer;margin:8px 0;';
        row.innerHTML = `<span style="width:36px;height:36px;border-radius:10px;background:rgba(37,99,235,0.18);color:#38BDF8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></span>
          <span style="flex:1;min-width:0;"><strong id="v64ShopUpdTitle" style="display:block;font-size:13.5px;">${esc(t('updTitle'))}</strong><small id="v64ShopUpdSub" style="display:block;font-size:11.5px;color:#94A3B8;">${esc(t('updSubOk'))}</small></span>
          <span id="v64ShopUpdBadge" class="st-upd-badge">v${CURRENT_VER}</span>`;
        row.onclick = () => openOfficialUpdateModal('shop');
        bmRow.parentElement?.insertBefore(row, bmRow.nextSibling);
      }
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-lg], [data-lang]')) {
      setTimeout(() => {
        const tt = document.getElementById('v64ShopUpdTitle');
        if (tt) tt.textContent = t('updTitle');
        syncReleaseState();
      }, 150);
    }
  }, true);

  window.TIVO_V64 = { CURRENT_VER, openOfficialUpdateModal, openUnifiedNotifCenter, fetchNotifications, syncReleaseState, playNotifChime, sendOsNotification, requestOsNotifPermission };
  window.TIVO_V63 = window.TIVO_V64;
  if (V) V.openManualUpdateChecker = openOfficialUpdateModal;

  function boot() {
    wireRealTimeNotifications();
    polishShopPages();
    fetchNotifications();
    syncReleaseState();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(boot, 350); setTimeout(polishShopPages, 1200); });
  else { setTimeout(boot, 350); setTimeout(polishShopPages, 1200); }
})();
