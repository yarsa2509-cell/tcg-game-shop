(function () {
  'use strict';
  const CURRENT_VER = '59.0.0';
  const V = window.TIVO_V52;
  const pathLow = location.pathname.toLowerCase();
  const isAdmin = pathLow.includes('admin');
  const isStudio = pathLow.includes('studio');
  const isShopProfile = pathLow.includes('profile.html');
  const platform = isStudio ? 'studio' : 'shop';
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);

  function cmpVer(a, b) {
    const pa = String(a || '0').replace(/^v/i, '').split('.').map(Number);
    const pb = String(b || '0').replace(/^v/i, '').split('.').map(Number);
    for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d !== 0) return d; }
    return 0;
  }

  async function openManualUpdateChecker(targetPlatform) {
    const pl = targetPlatform || platform, isSt = pl === 'studio';
    document.getElementById('v59UpdModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v59UpdModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">${isSt ? 'TIVO STUDIO' : 'TIVO SHOP'} အပ်ဒိတ်စစ်ဆေးရန်</strong>
        <button type="button" id="v59UpdX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div id="v59UpdBody" style="font-size:13px;color:#CBD5E1;">Admin မှ ထုတ်ပြန်ထားသော ဗာရှင်းကို စစ်ဆေးနေသည်...</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v59UpdX').onclick = () => ov.remove();

    try {
      const d = await (await fetch(api(`/api/v52/release-info?platform=${pl}`), { cache: 'no-store' })).json();
      const rel = d?.release || null, body = ov.querySelector('#v59UpdBody');
      const hasNewer = Boolean(d?.ok && rel && rel.enabled && cmpVer(rel.latestVersion, CURRENT_VER) > 0);
      if (!hasNewer) {
        body.innerHTML = `<div class="v52-card" style="border-color:rgba(16,185,129,0.4);background:rgba(16,185,129,0.10);">
          <strong style="color:#6EE7B7;display:block;font-size:14px;">နောက်ဆုံးဗာရှင်း ဖြစ်နေပါပြီ (v${CURRENT_VER})</strong>
          <div style="font-size:12px;color:#CBD5E1;margin-top:4px;">Admin မှ အပ်ဒိတ်အသစ် ခွင့်ပြုထုတ်ပြန်မှသာ ဤခလုတ်မှတစ်ဆင့် အပ်ဒိတ်သွင်းနိုင်ပါမည် (Auto-Update မဖြစ်ပါ)။</div>
        </div>
        ${!V?.isNativeApp ? `<button type="button" id="v59DlCurApk" class="v52-btn v52-btn-block">${isSt ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk'} (v${CURRENT_VER}) ဒေါင်းလုဒ်ဆွဲရန်</button>` : ''}`;
        body.querySelector('#v59DlCurApk')?.addEventListener('click', () => {
          ov.remove();
          V?.openPlayStoreInstallSheet?.({
            title: isSt ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App',
            appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: isSt ? 'Video Tools' : 'Shopping', appSize: '15 MB',
            appIconUrl: isSt ? '/assets/images/studio-logo.png?v=590' : '/assets/images/tivo-logo.png?v=590',
            fileUrl: isSt ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk',
            fileName: isSt ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk', fileLabel: `သွင်းရန် (v${CURRENT_VER})`,
          });
        });
        return;
      }
      body.innerHTML = `<div class="v52-card" style="border-color:#38BDF8;background:rgba(37,99,235,0.16);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:14.5px;color:#FFFFFF;">${V.esc(rel.title || `Version ${rel.latestVersion}`)}</strong>
          <span class="opt1-upd-badge">Admin Approved</span>
        </div>
        <div style="font-size:12px;color:#94A3B8;margin-top:4px;">လက်ရှိ: v${CURRENT_VER} → အသစ်: <strong style="color:#38BDF8;">v${V.esc(rel.latestVersion)}</strong></div>
        ${rel.notes ? `<div style="margin-top:8px;padding:8px 10px;border-radius:9px;background:#070C17;font-size:12px;color:#E2E8F0;white-space:pre-line;">${V.esc(rel.notes)}</div>` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="v59UpdApk" class="v52-btn v52-btn-primary" style="flex:1.4;">အပ်ဒိတ် APK သွင်းမည် (v${V.esc(rel.latestVersion)})</button>
        <button type="button" id="v59UpdWeb" class="v52-btn" style="flex:1;">Web Cache Refresh</button>
      </div>`;
      body.querySelector('#v59UpdApk').onclick = () => {
        ov.remove();
        V?.openPlayStoreInstallSheet?.({
          title: rel.title || (isSt ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App'),
          appDeveloper: 'TIVO Official', appRating: '4.9', appCategory: isSt ? 'Video Tools' : 'Shopping', appSize: '15 MB',
          appIconUrl: isSt ? '/assets/images/studio-logo.png?v=590' : '/assets/images/tivo-logo.png?v=590',
          promoHeadline: rel.notes || `Admin Approved v${rel.latestVersion}`,
          fileUrl: rel.apkUrl || (isSt ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk'),
          fileName: isSt ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk', fileLabel: `အပ်ဒိတ်သွင်းရန် (v${rel.latestVersion})`,
        });
      };
      body.querySelector('#v59UpdWeb').onclick = () => { location.href = `${location.pathname}?reset_cache=1&v=${Date.now()}`; };
    } catch (e) { ov.querySelector('#v59UpdBody').textContent = 'အပ်ဒိတ်စစ်ဆေးမရပါ: ' + e.message; }
  }

  async function hydrateUpdateBadge(badgeEl, subEl, pl) {
    try {
      const d = await (await fetch(api(`/api/v52/release-info?platform=${pl}`), { cache: 'no-store' })).json();
      const rel = d?.release;
      if (d?.ok && rel && rel.enabled && cmpVer(rel.latestVersion, CURRENT_VER) > 0) {
        if (badgeEl) { badgeEl.textContent = `NEW v${rel.latestVersion}`; badgeEl.style.display = 'inline-flex'; }
        if (subEl) subEl.textContent = `Admin မှ v${rel.latestVersion} အပ်ဒိတ် ခွင့်ပြုထားပါသည်`;
      } else {
        if (badgeEl) { badgeEl.textContent = `v${CURRENT_VER}`; badgeEl.style.display = 'inline-flex'; }
        if (subEl) subEl.textContent = 'Admin ခွင့်ပြုမှသာ အပ်ဒိတ်တင်မည် (Manual Check)';
      }
    } catch (_) {}
  }

  function mountShopProfileUpdateRow() {
    if (!isShopProfile || document.getElementById('v59ShopUpdRow')) return;
    const bmBtn = document.getElementById('openBlueMarkBtn') || Array.from(document.querySelectorAll('button, a')).find((el) => /Blue Mark/i.test(el.textContent || ''));
    const parent = bmBtn?.parentElement;
    if (!parent) return;
    const row = document.createElement('button');
    row.type = 'button'; row.id = 'v59ShopUpdRow'; row.className = 'opt1-prof-row'; row.style.margin = '8px 0';
    row.innerHTML = `<span class="opt1-prof-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></span><span class="opt1-prof-txt"><strong>အက်ပ် အပ်ဒိတ်စစ်ဆေးရန် (App Update)</strong><small id="v59ShopUpdSub">Admin ခွင့်ပြုမှသာ အပ်ဒိတ်တင်မည် (Manual Check)</small></span><span id="v59ShopUpdBadge" class="opt1-upd-badge">v${CURRENT_VER}</span>`;
    row.onclick = () => openManualUpdateChecker('shop');
    parent.insertBefore(row, bmBtn.nextSibling);
    hydrateUpdateBadge(row.querySelector('#v59ShopUpdBadge'), row.querySelector('#v59ShopUpdSub'), 'shop');
  }

  function mountAdminUpdateControl() {
    if (!isAdmin) return;
    const masterPanel = document.getElementById('panel-v52-master');
    if (!masterPanel || document.getElementById('v59AdminUpdCard')) return;
    const card = document.createElement('div'); card.id = 'v59AdminUpdCard'; card.className = 'v52-card';
    card.innerHTML = `<strong style="font-size:15px;display:block;margin-bottom:8px;">Admin Manual Update Control (Admin ခွင့်ပြုမှသာ User/Studio တွင် အပ်ဒိတ်ပေါ်မည်)</strong>
      <div style="font-size:12px;color:#94A3B8;margin-bottom:10px;">အော်တိုအပ်ဒိတ် လုံးဝမဖြစ်ပါ — အောက်ပါခလုတ်ကို Admin မှ ဖွင့်ပြီး ဗာရှင်းအသစ် ထုတ်ပြန်မှသာ User/Studio Profile ရှိ "App Update" ခလုတ်တွင် အပ်ဒိတ်အသစ် ပေါ်လာပါမည်။</div>
      <div class="v52-grid-2">
        <div style="padding:10px;border-radius:11px;background:#070C17;">
          <strong style="font-size:13px;color:#38BDF8;display:block;margin-bottom:6px;">TIVO SHOP Update</strong>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:6px;cursor:pointer;"><input type="checkbox" id="v59ShEn"/> Shop Update ခွင့်ပြုမည်</label>
          <input id="v59ShVer" class="v52-input" value="${CURRENT_VER}" placeholder="Version e.g. 59.1.0"/>
          <input id="v59ShNote" class="v52-input" style="margin-top:6px;" placeholder="ပြင်ဆင်ထားသော အချက်များ (Release Notes)"/>
        </div>
        <div style="padding:10px;border-radius:11px;background:#070C17;">
          <strong style="font-size:13px;color:#38BDF8;display:block;margin-bottom:6px;">TIVO STUDIO Update</strong>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:6px;cursor:pointer;"><input type="checkbox" id="v59StEn"/> Studio Update ခွင့်ပြုမည်</label>
          <input id="v59StVer" class="v52-input" value="${CURRENT_VER}" placeholder="Version e.g. 59.1.0"/>
          <input id="v59StNote" class="v52-input" style="margin-top:6px;" placeholder="ပြင်ဆင်ထားသော အချက်များ (Release Notes)"/>
        </div>
      </div>
      <button type="button" id="v59RelSave" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:10px;">Admin Update Release သိမ်းဆည်းမည်</button>`;
    masterPanel.prepend(card);

    fetch('/api/v52/release-info?platform=all', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      if (!d?.ok || !d.releases) return;
      const sh = d.releases.shop || {}, st = d.releases.studio || {};
      card.querySelector('#v59ShEn').checked = Boolean(sh.enabled); card.querySelector('#v59ShVer').value = sh.latestVersion || CURRENT_VER; card.querySelector('#v59ShNote').value = sh.notes || '';
      card.querySelector('#v59StEn').checked = Boolean(st.enabled); card.querySelector('#v59StVer').value = st.latestVersion || CURRENT_VER; card.querySelector('#v59StNote').value = st.notes || '';
    }).catch(() => {});

    card.querySelector('#v59RelSave').onclick = async () => {
      const pin = window._v59AdminPin || document.querySelector('#admPinInput, #adminPinInput, input[type="password"]')?.value || '';
      const body = {
        shop: { enabled: card.querySelector('#v59ShEn').checked, latestVersion: card.querySelector('#v59ShVer').value.trim() || CURRENT_VER, notes: card.querySelector('#v59ShNote').value.trim(), apkUrl: '/api/v48/download-shop-apk' },
        studio: { enabled: card.querySelector('#v59StEn').checked, latestVersion: card.querySelector('#v59StVer').value.trim() || CURRENT_VER, notes: card.querySelector('#v59StNote').value.trim(), apkUrl: '/api/v48/download-studio-apk' },
      };
      const r = await (await fetch('/api/v52/admin/release-info', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-pin': pin }, body: JSON.stringify(body) })).json();
      if (r.ok) V?.toast?.('Admin Update Release သိမ်းဆည်းပြီးပါပြီ');
      else V?.toast?.(r.error || 'Admin PIN လိုအပ်ပါသည်', false);
    };
  }

  if (isAdmin) {
    const of = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      try { const h = init?.headers; const p = h && (typeof h.get === 'function' ? h.get('x-admin-pin') : (h['x-admin-pin'] || h['X-Admin-Pin'])); if (p) window._v59AdminPin = String(p); } catch (_) {}
      const res = await of(input, init);
      const u = typeof input === 'string' ? input : (input?.url || '');
      if (u.includes('/api/v52/admin/state') && res.ok) setTimeout(mountAdminUpdateControl, 250);
      return res;
    };
  }

  window.TIVO_V59_UPDATES = { CURRENT_VER, openManualUpdateChecker, hydrateUpdateBadge };
  const boot = () => { mountShopProfileUpdateRow(); if (isAdmin) setTimeout(mountAdminUpdateControl, 600); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 420));
  else setTimeout(boot, 420);
})();
