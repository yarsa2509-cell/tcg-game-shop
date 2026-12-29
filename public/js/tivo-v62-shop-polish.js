(function () {
  'use strict';

  const CURRENT_VER = '62.0.0';
  const V = window.TIVO_V52;
  const pathLow = location.pathname.toLowerCase();
  const isWallet = pathLow.includes('wallet.html');
  const isLive = pathLow.includes('live.html') || pathLow === '/live';
  const isProfile = pathLow.includes('profile.html');
  const isStudio = pathLow.includes('studio');
  const isAdmin = pathLow.includes('admin');
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);

  function cmpVer(a, b) {
    const pa = String(a || '0').replace(/^v/i, '').split('.').map(Number);
    const pb = String(b || '0').replace(/^v/i, '').split('.').map(Number);
    for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d !== 0) return d; }
    return 0;
  }

  // Admin-Controlled Manual Update Checker (NEVER auto-triggers — ONLY on manual button click!)
  async function openManualUpdateChecker(targetPl) {
    const pl = targetPl || (isStudio ? 'studio' : 'shop'), isSt = pl === 'studio';
    document.getElementById('v62UpdModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v62UpdModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">${isSt ? 'TIVO STUDIO' : 'TIVO SHOP'} အပ်ဒိတ်စစ်ဆေးရန်</strong>
        <button type="button" id="v62UpdX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div id="v62UpdBody" style="font-size:13px;color:#CBD5E1;">Admin ခွင့်ပြုထားသော ဗာရှင်းကို စစ်ဆေးနေသည်...</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v62UpdX').onclick = () => ov.remove();

    try {
      const d = await (await fetch(api(`/api/v52/release-info?platform=${pl}`), { cache: 'no-store' })).json();
      const rel = d?.release || null, body = ov.querySelector('#v62UpdBody');
      const hasNewer = Boolean(d?.ok && rel && rel.enabled && cmpVer(rel.latestVersion, CURRENT_VER) > 0);
      if (!hasNewer) {
        body.innerHTML = `<div class="v52-card" style="border-color:rgba(16,185,129,0.4);background:rgba(16,185,129,0.10);">
          <strong style="color:#6EE7B7;display:block;font-size:14px;">နောက်ဆုံးဗာရှင်း ဖြစ်နေပါပြီ (v${CURRENT_VER})</strong>
          <div style="font-size:12px;color:#CBD5E1;margin-top:4px;">အော်တိုအပ်ဒိတ် မလုပ်ပါ — Admin မှ ဗာရှင်းအသစ် ခွင့်ပြုထုတ်ပြန်မှသာ ဤနေရာတွင် အပ်ဒိတ်သွင်းနိုင်ပါမည်။</div>
        </div>`;
        return;
      }
      body.innerHTML = `<div class="v52-card" style="border-color:#38BDF8;background:rgba(37,99,235,0.16);">
        <strong style="font-size:14.5px;color:#FFFFFF;display:block;">${V.esc(rel.title || `v${rel.latestVersion}`)} (Admin Approved)</strong>
        <div style="font-size:12px;color:#94A3B8;margin-top:4px;">v${CURRENT_VER} → <strong style="color:#38BDF8;">v${V.esc(rel.latestVersion)}</strong></div>
        ${rel.notes ? `<div style="margin-top:8px;padding:8px 10px;border-radius:9px;background:#070C17;font-size:12px;">${V.esc(rel.notes)}</div>` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="v62UpdApk" class="v52-btn v52-btn-primary" style="flex:1.4;">အပ်ဒိတ် APK သွင်းမည် (v${V.esc(rel.latestVersion)})</button>
        <button type="button" id="v62UpdWeb" class="v52-btn" style="flex:1;">Web Refresh</button>
      </div>`;
      body.querySelector('#v62UpdApk').onclick = () => {
        ov.remove();
        V?.openPlayStoreInstallSheet?.({
          title: rel.title || (isSt ? 'TIVO STUDIO' : 'TIVO SHOP'), appDeveloper: 'TIVO Official', appRating: '4.9',
          appCategory: isSt ? 'Video Tools' : 'Shopping', appSize: '15 MB',
          appIconUrl: isSt ? '/assets/images/studio-logo.png?v=620' : '/assets/images/tivo-logo.png?v=620',
          fileUrl: rel.apkUrl || (isSt ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk'),
          fileName: isSt ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk', fileLabel: `သွင်းရန် (v${rel.latestVersion})`,
        });
      };
      body.querySelector('#v62UpdWeb').onclick = () => { location.href = `${location.pathname}?reset_cache=1&v=${Date.now()}`; };
    } catch (e) { ov.querySelector('#v62UpdBody').textContent = 'စစ်ဆေးမရပါ: ' + e.message; }
  }
  if (V) V.openManualUpdateChecker = openManualUpdateChecker;

  // 1. WALLET FIX (00:18 in video): Move Bank Withdrawal Card ABOVE Social Channels & clear TIVO AI overlap!
  function fixWalletPlacement() {
    if (!isWallet) return;
    const wd = document.getElementById('v52WalletWdCard');
    if (!wd) return;
    const socialSec = document.querySelector('[id*="social" i], .social-card, .social-contact') ||
      Array.from(document.querySelectorAll('section, div')).find((el) => el.children.length < 10 && /တရားဝင်\s*ဆက်သွယ်ရေးလမ်းကြောင်းများ/.test(el.textContent || '') && !el.contains(wd));
    if (socialSec && socialSec.parentElement && socialSec.previousElementSibling !== wd) {
      socialSec.parentElement.insertBefore(wd, socialSec);
    }
    wd.style.marginBottom = '16px';
  }

  // 2. LIVE PAGE FIX (00:20 in video): Hydrate real username in Header chip & avoid duplicate Highlights section!
  async function fixLivePage() {
    if (!isLive) return;
    // Hydrate real username in top-right "Member" chip
    const u = V?.getCachedUser?.();
    const chip = document.getElementById('headerUserName');
    if (chip && /Member/i.test(chip.textContent.trim())) {
      if (u?.name) chip.textContent = u.name;
      else if (V?.getToken?.()) {
        try {
          const r = await (await fetch(api('/api/v52/me'), { headers: V.authHdr(), cache: 'no-store' })).json();
          if (r?.user?.name) chip.textContent = r.user.name;
        } catch (_) {}
      }
    }
    // Hide duplicate bottom video feed while "Live" tab is active; show it cleanly ONLY when Highlights tab is active!
    const feed = document.getElementById('v52VideoFeedWrap');
    if (feed) {
      const hlTab = Array.from(document.querySelectorAll('button')).find((b) => /Highlights/i.test(b.textContent || ''));
      const liveTab = Array.from(document.querySelectorAll('button')).find((b) => /တိုက်ရိုက်\s*Live/i.test(b.textContent || ''));
      if (hlTab && liveTab && !feed.dataset.v62Synced) {
        feed.dataset.v62Synced = '1';
        feed.style.display = hlTab.classList.contains('active') ? 'block' : 'none';
        hlTab.addEventListener('click', () => { feed.style.display = 'block'; });
        liveTab.addEventListener('click', () => { feed.style.display = 'none'; });
      }
    }
  }

  // 3. PROFILE PAGE FIX (00:24-00:32 in video): Fix v54.0.0 -> v62.0.0 & mount ONE clean Admin Update row!
  function fixShopProfile() {
    if (!isProfile) return;
    // Replace any lingering v54.0.0 text cleanly with v62.0.0
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue && /v5[0-9]\.\d\.\d/i.test(n.nodeValue)) {
        n.nodeValue = n.nodeValue.replace(/v5[0-9]\.\d\.\d/gi, `v${CURRENT_VER}`);
      }
    }
    // Mount ONE clean Manual Admin Update Check row right under Blue Mark
    const bmRow = document.getElementById('openBlueMarkBtn');
    if (bmRow && !document.getElementById('v62ShopUpdBtn')) {
      const row = document.createElement('button');
      row.type = 'button'; row.id = 'v62ShopUpdBtn';
      row.className = bmRow.className || 'profile-menu-item';
      row.style.cssText = 'width:100%;display:flex;align-items:center;gap:12px;padding:13px 15px;border-radius:14px;border:1px solid rgba(148,163,184,0.18);background:#0E172A;color:#F8FAFC;text-align:left;cursor:pointer;margin:8px 0;';
      row.innerHTML = `<span style="width:36px;height:36px;border-radius:10px;background:rgba(37,99,235,0.18);color:#38BDF8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></span>
        <span style="flex:1;min-width:0;"><strong style="display:block;font-size:13.5px;">အပ်ဒိတ်စစ်ဆေးရန် (Admin Update)</strong><small style="display:block;font-size:11.5px;color:#94A3B8;">Admin ခွင့်ပြုမှသာ အပ်ဒိတ်သွင်းနိုင်သည် • v${CURRENT_VER}</small></span>
        <span style="color:#64748B;font-weight:800;">›</span>`;
      row.onclick = () => openManualUpdateChecker('shop');
      bmRow.parentElement?.insertBefore(row, bmRow.nextSibling);
    }
  }

  function runAll() {
    if (isAdmin) return;
    fixWalletPlacement();
    fixLivePage();
    fixShopProfile();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(runAll, 450); setTimeout(runAll, 1400); });
  else { setTimeout(runAll, 450); setTimeout(runAll, 1400); }
})();
