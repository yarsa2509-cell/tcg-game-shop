(function () {
  'use strict';

  const CURRENT_VER = '63.1.0';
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
    if (V?.toast) return V.toast(m, ok);
    document.querySelector('.v52-toast')?.remove();
    const d = document.createElement('div'); d.className = `v52-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="v52-toast-dot"></span><span>${esc(m)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  };

  function cmpVer(a, b) {
    const pa = String(a || '0').replace(/^v/i, '').split('.').map(Number);
    const pb = String(b || '0').replace(/^v/i, '').split('.').map(Number);
    for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d !== 0) return d; }
    return 0;
  }

  // Determine whether an Admin-approved update should display (WORKS IMMEDIATELY when Admin enables!)
  function isAdminUpdateActive(rel, pl) {
    if (!rel || !rel.enabled) return false;
    const ackId = localStorage.getItem(`tivo_upd_done_${pl}`) || '';
    const relKey = String(rel.releaseId || rel.updatedAt || rel.latestVersion || '');
    if (cmpVer(rel.latestVersion, CURRENT_VER) > 0) return true;
    // Even if version matches current, if Admin explicitly enabled & pushed a NEW releaseId not yet acknowledged -> SHOW IT!
    return Boolean(relKey && ackId !== relKey);
  }

  // =========================================================================
  // 1. ADMIN-CONTROLLED UPDATE MODAL + LIVE NOTICE BANNER (USER + STUDIO)
  // =========================================================================
  async function openAdminUpdateModal(targetPl) {
    const pl = targetPl || (isStudio ? 'studio' : 'shop'), isSt = pl === 'studio';
    document.getElementById('v63UpdModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v63UpdModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">${isSt ? 'TIVO STUDIO' : 'TIVO SHOP'} အပ်ဒိတ်စစ်ဆေးရန်</strong>
        <button type="button" id="v63UpdX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div id="v63UpdBody" style="font-size:13px;color:#CBD5E1;">Admin ထုတ်ပြန်ထားသော အပ်ဒိတ်ကို စစ်ဆေးနေသည်...</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v63UpdX').onclick = () => ov.remove();

    try {
      const d = await (await fetch(api(`/api/v52/release-info?platform=${pl}`), { cache: 'no-store' })).json();
      const rel = d?.release || null, body = ov.querySelector('#v63UpdBody');
      const active = Boolean(d?.ok && isAdminUpdateActive(rel, pl));

      if (!active) {
        body.innerHTML = `<div class="v52-card" style="border-color:rgba(16,185,129,0.42);background:rgba(16,185,129,0.10);">
          <strong style="color:#6EE7B7;display:block;font-size:14px;">နောက်ဆုံးဗာရှင်း ဖြစ်နေပါပြီ (v${CURRENT_VER})</strong>
          <div style="font-size:12px;color:#CBD5E1;margin-top:4px;">အော်တိုအပ်ဒိတ် လုံးဝမဖြစ်ပါ — Admin မှ အပ်ဒိတ်အသစ် ခွင့်ပြုဖွင့်ပေးမှသာ ဤနေရာတွင် အပ်ဒိတ်ပေါ်လာပါမည်။</div>
        </div>`;
        return;
      }

      const relKey = String(rel.releaseId || rel.updatedAt || rel.latestVersion || '');
      body.innerHTML = `<div class="v52-card" style="border-color:#38BDF8;background:rgba(37,99,235,0.18);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:15px;color:#FFFFFF;">${esc(rel.title || `Update v${rel.latestVersion}`)}</strong>
          <span class="st-upd-badge has-new">Admin Approved</span>
        </div>
        <div style="font-size:12px;color:#CBD5E1;margin-top:5px;">လက်ရှိ: v${CURRENT_VER} → အသစ်: <strong style="color:#38BDF8;">v${esc(rel.latestVersion)}</strong></div>
        ${rel.notes ? `<div style="margin-top:8px;padding:9px 11px;border-radius:9px;background:#070C17;font-size:12.5px;color:#E2E8F0;white-space:pre-line;">${esc(rel.notes)}</div>` : '<div style="margin-top:6px;font-size:12px;color:#94A3B8;">စနစ်နှင့် UI အသစ်များ အပ်ဒိတ်ပြုလုပ်ရန် အသင့်ဖြစ်နေပါပြီ။</div>'}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="v63UpdApk" class="v52-btn v52-btn-primary" style="flex:1.4;">APK အပ်ဒိတ်သွင်းမည် (v${esc(rel.latestVersion)})</button>
        <button type="button" id="v63UpdWeb" class="v52-btn v52-btn-success" style="flex:1;">Web အပ်ဒိတ်တင်မည်</button>
      </div>`;

      body.querySelector('#v63UpdApk').onclick = () => {
        localStorage.setItem(`tivo_upd_done_${pl}`, relKey);
        document.getElementById('v63UpdBanner')?.remove();
        ov.remove();
        V?.openPlayStoreInstallSheet?.({
          title: rel.title || (isSt ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App'),
          appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: isSt ? 'Video Tools' : 'Shopping', appSize: '15 MB',
          appIconUrl: isSt ? '/assets/images/studio-logo.png?v=630' : '/assets/images/tivo-logo.png?v=630',
          promoHeadline: rel.notes || `Admin Approved v${rel.latestVersion}`,
          fileUrl: rel.apkUrl || (isSt ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk'),
          fileName: isSt ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk', fileLabel: `အပ်ဒိတ်သွင်းရန် (v${rel.latestVersion})`,
        });
      };
      body.querySelector('#v63UpdWeb').onclick = () => {
        localStorage.setItem(`tivo_upd_done_${pl}`, relKey);
        location.href = `${location.pathname}?reset_cache=1&v=${Date.now()}`;
      };
    } catch (e) { ov.querySelector('#v63UpdBody').textContent = 'အပ်ဒိတ်စစ်ဆေးမရပါ: ' + e.message; }
  }

  function renderUpdateNoticeBanner(rel) {
    if (isAdmin || isAuth || !rel || !isAdminUpdateActive(rel, platform)) {
      document.getElementById('v63UpdBanner')?.remove();
      return;
    }
    const relKey = String(rel.releaseId || rel.updatedAt || rel.latestVersion || '');
    if (sessionStorage.getItem(`v63_upd_x_${platform}_${relKey}`) === '1') return;
    document.getElementById('v63UpdBanner')?.remove();
    const bar = document.createElement('div');
    bar.id = 'v63UpdBanner'; bar.className = 'v63-upd-banner';
    bar.innerHTML = `<div style="min-width:0;flex:1;">
      <strong style="display:block;font-size:13.5px;">Admin အပ်ဒိတ်အသစ် ခွင့်ပြုထားပါသည် — v${esc(rel.latestVersion)}</strong>
      <small style="display:block;font-size:11.5px;color:#E0F2FE;margin-top:2px;">${esc(rel.notes || 'နှိပ်၍ အပ်ဒိတ်အသစ်ကို ကိုယ်တိုင်သွင်းယူနိုင်ပါသည်')}</small>
    </div>
    <div style="display:flex;gap:6px;flex-shrink:0;">
      <button type="button" id="v63UpdOpen" class="v52-btn v52-btn-primary v52-btn-sm">အပ်ဒိတ်သွင်းမည်</button>
      <button type="button" id="v63UpdDismiss" class="v52-btn v52-btn-sm">✕</button>
    </div>`;
    const anchor = document.querySelector('header, .st-header, .topbar');
    if (anchor?.parentNode) anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    else document.body.prepend(bar);
    bar.querySelector('#v63UpdOpen').onclick = () => openAdminUpdateModal(platform);
    bar.querySelector('#v63UpdDismiss').onclick = () => { sessionStorage.setItem(`v63_upd_x_${platform}_${relKey}`, '1'); bar.remove(); };
  }

  async function syncAdminReleaseState() {
    if (isAdmin) return;
    try {
      const d = await (await fetch(api(`/api/v52/release-info?platform=${platform}`), { cache: 'no-store' })).json();
      const rel = d?.release;
      const active = Boolean(d?.ok && isAdminUpdateActive(rel, platform));
      renderUpdateNoticeBanner(rel);
      // Sync Profile Update Row Badges on both Shop & Studio
      const badges = [document.getElementById('v63ShopUpdBadge'), document.getElementById('opt1UpdBadge')].filter(Boolean);
      const subs = [document.getElementById('v63ShopUpdSub'), document.getElementById('opt1UpdSub')].filter(Boolean);
      badges.forEach((b) => {
        b.textContent = active ? `NEW v${rel.latestVersion}` : `v${CURRENT_VER}`;
        b.classList.toggle('has-new', active);
      });
      subs.forEach((s) => {
        s.textContent = active ? `Admin မှ v${rel.latestVersion} အပ်ဒိတ် ခွင့်ပြုထားပါသည်` : `နောက်ဆုံးဗာရှင်း v${CURRENT_VER} • Admin ခွင့်ပြုမှ အပ်ဒိတ်တင်မည်`;
      });
    } catch (_) {}
  }

  // =========================================================================
  // 2. UNIFIED REAL-TIME NOTIFICATION CENTER (USER SHOP + STUDIO + ADMIN!)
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
    document.getElementById('v63NotifModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v63NotifModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <strong style="font-size:15.5px;">အသိပေးချက်များ (Notifications)</strong>
        <div style="display:flex;gap:6px;">
          <button type="button" id="v63NfReadAll" class="v52-btn v52-btn-sm">အားလုံးဖတ်ပြီး</button>
          <button type="button" id="v63NfX" class="v52-btn v52-btn-sm">✕</button>
        </div>
      </div>
      <div id="v63NfList" style="display:flex;flex-direction:column;gap:8px;max-height:62dvh;overflow-y:auto;">
        ${cachedNotifs.length ? cachedNotifs.map((n) => `<div class="v52-card" style="margin:0;padding:11px 12px;border-left:3.5px solid ${n.type === 'update' ? '#38BDF8' : n.severity === 'danger' ? '#EF4444' : n.severity === 'success' ? '#10B981' : '#FACC15'};">
          <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
            <strong style="font-size:13px;">${esc(n.title)}</strong>
            ${!n.read ? '<span class="v52-pill v52-pill-red">NEW</span>' : ''}
          </div>
          <div style="font-size:12px;color:#CBD5E1;margin-top:4px;line-height:1.4;">${esc(n.message)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
            <small style="font-size:10.5px;color:#64748B;">${new Date(n.createdAt).toLocaleString()}</small>
            ${n.type === 'update' ? `<button type="button" class="v52-btn v52-btn-primary v52-btn-sm v63-nf-upd">အပ်ဒိတ်ဖွင့်မည်</button>` : ''}
          </div>
        </div>`).join('') : '<div style="text-align:center;color:#94A3B8;padding:28px 10px;font-size:13px;">လက်ရှိ အသိပေးချက် မရှိသေးပါ။</div>'}
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v63NfX').onclick = () => ov.remove();
    ov.querySelector('#v63NfReadAll').onclick = async () => {
      await fetch(api('/api/v52/notifications/read-all'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ platform }) });
      await fetchNotifications();
      toast('အသိပေးချက်အားလုံး ဖတ်ပြီးမှတ်လိုက်ပါပြီ');
      ov.remove();
    };
    ov.querySelectorAll('.v63-nf-upd').forEach((b) => {
      b.onclick = () => { ov.remove(); openAdminUpdateModal(platform); };
    });
  }

  function wireNotificationBell() {
    if (isAdmin) return;
    const bell = document.getElementById(isStudio ? 'stInboxBtn' : 'headerInboxBtn');
    if (bell && !bell.dataset.v63Bell) {
      bell.dataset.v63Bell = '1';
      bell.addEventListener('click', (e) => {
        e.preventDefault(); e.stopImmediatePropagation();
        openUnifiedNotifCenter();
      }, true);
    }
    if (typeof io === 'function' && !window._v63NotifSock) {
      window._v63NotifSock = true;
      try {
        const s = io(API_BASE || undefined);
        s.on('v63:notification', (n) => {
          if (!n) return;
          if (n.targetPlatform !== 'all' && n.targetPlatform !== platform) return;
          toast(`${n.title}: ${n.message}`, n.severity !== 'danger');
          fetchNotifications();
          if (n.type === 'update') syncAdminReleaseState();
        });
        s.on('v63:update-published', (payload) => {
          const rel = payload?.[platform];
          if (rel && rel.enabled) {
            toast(`Admin အပ်ဒိတ်အသစ် v${rel.latestVersion} ထုတ်ပြန်လိုက်ပါပြီ!`);
            syncAdminReleaseState();
            fetchNotifications();
          }
        });
      } catch (_) {}
    }
  }

  // =========================================================================
  // 3. TIVO SHOP POLISH (WALLET PLACEMENT, LIVE HEADER NAME, PROFILE UPDATE ROW)
  // =========================================================================
  function polishShopPages() {
    if (isAdmin || isStudio) return;
    // Wallet: Move Bank Withdraw card ABOVE Social Channels & add safe bottom clearance
    if (isWallet) {
      const wd = document.getElementById('v52WalletWdCard');
      if (wd) {
        const soc = document.querySelector('[id*="social" i], .social-card, .social-contact') ||
          Array.from(document.querySelectorAll('section, div')).find((el) => el.children.length < 10 && /တရားဝင်\s*ဆက်သွယ်ရေးလမ်းကြောင်းများ/.test(el.textContent || '') && !el.contains(wd));
        if (soc && soc.parentElement && soc.previousElementSibling !== wd) soc.parentElement.insertBefore(wd, soc);
      }
    }
    // Live: Hydrate real username in Header chip & show Highlights Video Feed ONLY on Highlights tab
    if (isLive) {
      const chip = document.getElementById('headerUserName');
      const u = V?.getCachedUser?.();
      if (chip && /Member/i.test(chip.textContent.trim())) {
        if (u?.name) chip.textContent = u.name;
        else if (getToken()) fetch(api('/api/v52/me'), { headers: authHdr(), cache: 'no-store' }).then((r) => r.json()).then((res) => { if (res?.user?.name) chip.textContent = res.user.name; }).catch(() => {});
      }
      const feed = document.getElementById('v52VideoFeedWrap');
      if (feed && !feed.dataset.v63Tab) {
        const hlTab = Array.from(document.querySelectorAll('button')).find((b) => /Highlights/i.test(b.textContent || ''));
        const liveTab = Array.from(document.querySelectorAll('button')).find((b) => /တိုက်ရိုက်\s*Live/i.test(b.textContent || ''));
        if (hlTab && liveTab) {
          feed.dataset.v63Tab = '1';
          feed.style.display = hlTab.classList.contains('active') ? 'block' : 'none';
          hlTab.addEventListener('click', () => { feed.style.display = 'block'; });
          liveTab.addEventListener('click', () => { feed.style.display = 'none'; });
        }
      }
    }
    // Shop Profile: Clean version string + ONE Admin Update Row with dynamic badge!
    if (isProfile) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue && /v(?:5\d|6[012])\.\d\.\d/i.test(n.nodeValue)) {
          n.nodeValue = n.nodeValue.replace(/v(?:5\d|6[012])\.\d\.\d/gi, `v${CURRENT_VER}`);
        }
      }
      document.getElementById('v62ShopUpdBtn')?.remove();
      const bmRow = document.getElementById('openBlueMarkBtn');
      if (bmRow && !document.getElementById('v63ShopUpdBtn')) {
        const row = document.createElement('button');
        row.type = 'button'; row.id = 'v63ShopUpdBtn';
        row.style.cssText = 'width:100%;display:flex;align-items:center;gap:12px;padding:13px 15px;border-radius:14px;border:1px solid rgba(148,163,184,0.18);background:#0E172A;color:#F8FAFC;text-align:left;cursor:pointer;margin:8px 0;';
        row.innerHTML = `<span style="width:36px;height:36px;border-radius:10px;background:rgba(37,99,235,0.18);color:#38BDF8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></span>
          <span style="flex:1;min-width:0;"><strong style="display:block;font-size:13.5px;">အပ်ဒိတ်စစ်ဆေးရန် (Admin Update)</strong><small id="v63ShopUpdSub" style="display:block;font-size:11.5px;color:#94A3B8;">နောက်ဆုံးဗာရှင်း v${CURRENT_VER} • Admin ခွင့်ပြုမှ အပ်ဒိတ်တင်မည်</small></span>
          <span id="v63ShopUpdBadge" class="st-upd-badge">v${CURRENT_VER}</span>`;
        row.onclick = () => openAdminUpdateModal('shop');
        bmRow.parentElement?.insertBefore(row, bmRow.nextSibling);
      }
    }
  }

  window.TIVO_V63 = { CURRENT_VER, openAdminUpdateModal, openUnifiedNotifCenter, fetchNotifications, syncAdminReleaseState };
  if (V) V.openManualUpdateChecker = openAdminUpdateModal;

  function boot() {
    wireNotificationBell();
    polishShopPages();
    fetchNotifications();
    syncAdminReleaseState();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(boot, 350); setTimeout(polishShopPages, 1200); });
  else { setTimeout(boot, 350); setTimeout(polishShopPages, 1200); }
})();
