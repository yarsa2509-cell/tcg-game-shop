(function () {
  'use strict';

  document.body.classList.add('v50-admin-page');
  let memPin = '', data = null;
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const u = typeof input === 'string' ? input : (input?.url || '');
    const res = await origFetch(input, init);
    if (u.includes('/api/admin/login') && res.ok) {
      try {
        const j = await res.clone().json();
        if (j?.ok && init?.body) {
          const p = JSON.parse(String(init.body));
          if (p.pin) { memPin = String(p.pin); setTimeout(() => { mountNativeAdminV50(); loadV50Admin(); }, 150); }
        }
      } catch (_) {}
    }
    return res;
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('#admLockTopBtn, #admLockSideBtn')) { memPin = ''; data = null; }
  });

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': memPin });
  const COUNTRIES = ['MM', 'TH', 'CN', 'US', 'SG', 'MY', 'VN', 'ID', 'JP', 'KR', 'IN', 'GB', 'RU'];
  const admToast = (msg, ok = true) => { document.querySelector('.v50-toast')?.remove(); const d = document.createElement('div'); d.className = 'v50-toast'; d.style.borderColor = ok ? '#10B981' : '#EF4444'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 3600); };

  const V50_TABS = [
    ['v50-perms',    'Master ခွင့်ပြုချက်များ',          'global'],
    ['v50-alerts',   'သတိပေးချက် & မသင်္ကာစလစ်',          'global'],
    ['v50-bluemark', 'Blue Mark (Face Scan • ၁ လ)',      'global'],
    ['v50-finance',  'လက်ဆောင်လဲ & ဘဏ်ငွေထုတ်',         'studio'],
    ['v50-reports',  'တိုင်ကြားမှု (ယာယီ Ban) & အယူခံ',  'global'],
    ['v50-geo',      'နိုင်ငံ/ဒေသ ဘန်း (Geo)',           'global'],
    ['v50-theme',    '၁၂ ရာသီ/ပွဲတော် UI',               'global'],
  ];

  function activatePanel(panelId) {
    document.querySelectorAll('.adm-nav-btn, .v50-qbar-btn').forEach((b) => {
      const match = b.dataset.panel === panelId;
      b.classList.toggle('active', match);
      if (b.classList.contains('v50-qbar-btn')) b.classList.toggle('v50-btn-primary', match);
    });
    document.querySelectorAll('.adm-panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${panelId}`));
    document.querySelector('.admin-sidebar, #admSidebar')?.classList.remove('open');
    document.getElementById('admBackdrop')?.classList.remove('open');
    if (panelId.startsWith('v50-') || panelId === 'ads') loadV50Admin();
  }

  function mountNativeAdminV50() {
    document.querySelectorAll('#v46AdmLauncher, #v46AdmOv, #v47AdmLauncher, #v47AdmOv, #v48NativeSidebarGroup').forEach((el) => el.remove());
    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
    const main = document.querySelector('.admin-main, .adm-main, main');
    if (!sidebar || !main) return;

    // 1. DEDUPLICATE & CLEAN EXISTING SIDEBAR: remove obsolete Auto-Update button & any duplicate panel buttons!
    const seenPanels = new Set();
    sidebar.querySelectorAll('.adm-nav-btn[data-panel]').forEach((b) => {
      const pid = String(b.dataset.panel || '');
      const tx = (b.textContent || '').trim();
      // Remove duplicate buttons with same data-panel OR old auto-update / duplicate v48 panels
      if (seenPanels.has(pid) || pid.startsWith('v48-') || /အပ်ဒိတ်|App Update/i.test(tx) && pid === 'updates') {
        b.remove();
        return;
      }
      seenPanels.add(pid);
      b.style.display = 'flex'; // Ensure EVERY valid existing button is 100% visible!
    });

    // 2. Inject crisp, non-duplicated v50 Master Control buttons directly into Sidebar
    if (!document.getElementById('v50SidebarGrp')) {
      const grp = document.createElement('div');
      grp.id = 'v50SidebarGrp';
      grp.style.cssText = 'margin-top:8px;padding-top:8px;border-top:1px solid rgba(56,189,248,0.28);display:flex;flex-direction:column;gap:4px;';
      grp.innerHTML = `<div style="font-size:10.5px;font-weight:900;letter-spacing:0.06em;color:#38BDF8;padding:4px 8px;">PRO MASTER CONTROLS v50</div>` +
        V50_TABS.map(([id, lbl, ws]) => `<button type="button" class="adm-nav-btn" data-panel="${id}" data-ws="${ws}"><span>${lbl}</span><span id="bd-${id}" class="v50-pill v50-pill-red" style="display:none;">0</span></button>`).join('');
      const lockFooter = sidebar.querySelector('#admLockSideBtn')?.parentElement;
      if (lockFooter && lockFooter.parentElement === sidebar) sidebar.insertBefore(grp, lockFooter);
      else sidebar.appendChild(grp);
    }

    // 3. Inject 1-Tap Horizontal Quick-Access Bar at the top of Admin Main so ALL key buttons are ALWAYS visible without hunting!
    if (!document.getElementById('v50AdmQuickbar')) {
      const qb = document.createElement('div');
      qb.id = 'v50AdmQuickbar';
      qb.className = 'v50-adm-quickbar';
      const quickItems = [
        ['overview', 'ခြုံငုံ'],
        ['v50-perms', 'Master ခွင့်ပြုချက်'],
        ['v50-alerts', 'သတိပေး & စလစ်'],
        ['v50-bluemark', 'Blue Mark (Face Scan)'],
        ['v50-finance', 'Gift လဲ & ဘဏ်ထုတ်'],
        ['v50-reports', 'တိုင်ကြား & အယူခံ'],
        ['ads', 'Google Ads'],
        ['v50-geo', 'နိုင်ငံ/ဒေသ ဘန်း'],
        ['v50-theme', '၁၂ ရာသီ UI'],
      ];
      qb.innerHTML = quickItems.map(([pid, lbl]) => `<button type="button" class="v50-btn v50-btn-sm v50-qbar-btn" data-panel="${pid}">${lbl}</button>`).join('');
      main.prepend(qb);
      qb.querySelectorAll('.v50-qbar-btn').forEach((b) => {
        b.onclick = () => {
          if (b.dataset.panel === 'overview' || b.dataset.panel === 'ads') {
            sidebar.querySelector(`.adm-nav-btn[data-panel="${b.dataset.panel}"]`)?.click();
            if (b.dataset.panel === 'ads') setTimeout(renderAdsPanel, 80);
          } else activatePanel(b.dataset.panel);
        };
      });
    }

    // 4. Create native <section class="adm-panel"> elements right inside Admin main
    for (const [id] of V50_TABS) {
      if (!document.getElementById(`panel-${id}`)) {
        const sec = document.createElement('section'); sec.id = `panel-${id}`; sec.className = 'adm-panel';
        sec.innerHTML = '<div class="v50-card">Loading...</div>';
        main.appendChild(sec);
      }
    }

    // Wire sidebar clicks cleanly
    sidebar.querySelectorAll('.adm-nav-btn[data-panel]').forEach((btn) => {
      if (btn.dataset.panel.startsWith('v50-')) {
        btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); activatePanel(btn.dataset.panel); };
      } else {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.adm-panel[id^="panel-v50-"]').forEach((p) => p.classList.remove('active'));
          if (btn.dataset.panel === 'ads') setTimeout(renderAdsPanel, 80);
        });
      }
    });

    if (typeof io === 'function') {
      try {
        const s = io();
        s.on('admin:v50-alert', (al) => { if (!memPin) return; admToast(`ALERT: ${al.title}`, al.severity !== 'danger'); loadV50Admin(); });
      } catch (_) {}
    }
  }

  async function loadV50Admin() {
    if (!memPin) return;
    try {
      const d = await (await origFetch('/api/v50/admin/state', { headers: hdr(), cache: 'no-store' })).json();
      if (!d.ok) return;
      data = d;
      const c = d.counts || {};
      const setBd = (id, n) => { const el = document.getElementById(`bd-${id}`); if (el) { el.textContent = String(n || 0); el.style.display = n > 0 ? 'inline-flex' : 'none'; } };
      setBd('v50-alerts', c.unreadAlerts);
      setBd('v50-bluemark', c.pendingBlueMarks);
      setBd('v50-finance', (c.pendingExchanges || 0) + (c.pendingWithdrawals || 0) + (c.pendingGiftSlips || 0));
      setBd('v50-reports', (c.openReports || 0) + (c.pendingAppeals || 0));
      renderAll();
    } catch (_) {}
  }

  function renderAdsPanel() {
    if (!data) return;
    const host = document.getElementById('panel-ads'); if (!host) return;
    const s = data.state.adSettings || {}, ads = data.state.ads || [];
    host.innerHTML = `<div class="v50-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <strong style="font-size:15px;">Google Play 2-Stage ကြော်ငြာစနစ် (Countdown ပြီးမှ ✕ နှိပ်ထွက်ရမည်)</strong>
        <div style="display:flex;gap:6px;"><a href="/?preview_ad=1" target="_blank" class="v50-btn v50-btn-success v50-btn-sm">Shop နမူနာ</a><a href="/studio.html?preview_ad=1" target="_blank" class="v50-btn v50-btn-sm">Studio နမူနာ</a></div>
      </div>
      <div class="v50-grid-2">
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v50AdEn" ${s.enabled !== false ? 'checked' : ''}/> ကြော်ငြာစနစ် ဖွင့်မည်</label>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v50AdEnd" ${s.autoShowInstallCardOnEnd !== false ? 'checked' : ''}/> ပြီးလျှင် Play Store Sheet တက်မည်</label>
        <div><label class="v50-lbl" style="margin-top:0;">Daily Cap (တစ်နေ့ အကြိမ်)</label><input id="v50AdCap" type="number" class="v50-input" value="${Number(s.dailyLimit || 2)}"/></div>
        <div style="display:flex;align-items:flex-end;"><button type="button" id="v50AdSv" class="v50-btn v50-btn-primary v50-btn-sm">Settings သိမ်း</button></div>
      </div>
    </div>
    <div class="v50-card"><strong>ကြော်ငြာ Campaign အသစ် ထည့်မည်</strong>
      <div class="v50-grid-2" style="margin-top:8px;">
        <select id="v50APl" class="v50-select"><option value="shop">TIVO SHOP သီးသန့်</option><option value="studio">TIVO STUDIO သီးသန့်</option><option value="both">၂ ခုလုံး</option></select>
        <select id="v50ASf" class="v50-select"><option value="web">Website သီးသန့်</option><option value="app">Native App သီးသန့်</option><option value="both">Web + App</option></select>
        <select id="v50AMt" class="v50-select"><option value="image">Image Banner</option><option value="video">Video (MP4/WebM)</option></select>
        <input id="v50ATi" class="v50-input" placeholder="App / ကြော်ငြာ ခေါင်းစဉ် *"/>
        <input id="v50ASb" class="v50-input" placeholder="အကျဉ်းချုပ်"/>
        <input id="v50ASec" type="number" value="5" class="v50-input" placeholder="Countdown စက္ကန့်"/>
        <input id="v50AMu" class="v50-input" placeholder="Media URL"/>
        <input id="v50AFu" class="v50-input" placeholder="APK / File URL"/>
        <input id="v50ACu" class="v50-input" placeholder="Website URL"/>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <label class="v50-btn v50-btn-sm">Media တင်<input id="v50AUpM" type="file" accept="image/*,video/*" style="display:none;"/></label>
        <label class="v50-btn v50-btn-sm">APK/File တင်<input id="v50AUpF" type="file" style="display:none;"/></label>
        <button type="button" id="v50AAdd" class="v50-btn v50-btn-primary v50-btn-sm">Campaign ထည့်မည်</button>
      </div>
    </div>
    <div class="v50-card"><strong>ကြော်ငြာစာရင်း (${ads.length})</strong>
      ${ads.map((a) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid rgba(148,163,184,0.16);font-size:12.5px;"><div><strong>${esc(a.title)}</strong> <span class="v50-pill">${esc(a.platform)}/${esc(a.surface)}</span><div style="font-size:11px;color:#94A3B8;">${a.skipSeconds}s • Views ${a.impressions || 0} • Clicks ${a.clicks || 0}</div></div><button type="button" class="v50-btn v50-btn-sm v50-btn-danger v50-adel" data-id="${esc(a.id)}">ဖျက်</button></div>`).join('')}
    </div>`;
    host.querySelector('#v50AdSv').onclick = async () => { await origFetch('/api/v50/admin/ads/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: host.querySelector('#v50AdEn').checked, autoShowInstallCardOnEnd: host.querySelector('#v50AdEnd').checked, dailyLimit: Number(host.querySelector('#v50AdCap').value || 2) }) }); admToast('Saved'); loadV50Admin(); };
    const up = (f, sel, pf) => { if (!f) return; const r = new FileReader(); r.onload = async () => { const d = await (await origFetch('/api/v50/admin/upload', { method: 'POST', headers: hdr(), body: JSON.stringify({ dataUrl: r.result, prefix: pf }) })).json(); if (d.ok) { host.querySelector(sel).value = d.url; admToast('Upload OK'); } }; r.readAsDataURL(f); };
    host.querySelector('#v50AUpM').onchange = (e) => up(e.target.files?.[0], '#v50AMu', 'ad-m');
    host.querySelector('#v50AUpF').onchange = (e) => up(e.target.files?.[0], '#v50AFu', 'ad-f');
    host.querySelector('#v50AAdd').onclick = async () => { const d = await (await origFetch('/api/v50/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify({ platform: host.querySelector('#v50APl').value, surface: host.querySelector('#v50ASf').value, mediaType: host.querySelector('#v50AMt').value, title: host.querySelector('#v50ATi').value.trim(), subtitle: host.querySelector('#v50ASb').value.trim(), skipSeconds: Number(host.querySelector('#v50ASec').value || 5), mediaUrl: host.querySelector('#v50AMu').value.trim(), fileUrl: host.querySelector('#v50AFu').value.trim(), ctaUrl: host.querySelector('#v50ACu').value.trim() }) })).json(); if (d.ok) { admToast('Campaign ထည့်ပြီး'); loadV50Admin(); } };
    host.querySelectorAll('.v50-adel').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v50/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: hdr() }); loadV50Admin(); }; });
  }

  function renderAll() {
    if (!data) return;
    const st = data.state, p = st.adminPermissions || {};
    renderAdsPanel();

    // 1. MASTER ADMIN PERMISSIONS & SYSTEM CONTROLS
    const pPm = document.getElementById('panel-v50-perms');
    if (pPm) {
      const checks = [
        ['blueMarkTrialEnabled',       'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံး ခွင့်ပြုမည်'],
        ['blueMarkPromoBannerEnabled', 'Blue Mark ၁ လ အခမဲ့ ကြော်ငြာ UI ပြသမည် (Shop+Studio)'],
        ['blueMarkPaidRenewalEnabled', '၁ လပြည့်ပြီးနောက် ငွေချေသက်တမ်းတိုး ခွင့်ပြုမည်'],
        ['blueMarkRequireFaceScan',    'Blue Mark အဆင့် ၂ — မျက်နှာစကန် မဖြစ်မနေစစ်မည်'],
        ['blueMarkRequireSecurityPin', 'Blue Mark အဆင့် ၃ — ၆ လုံး PIN Lock မဖြစ်မနေထည့်မည်'],
        ['blueMarkAutoApproveTrial',   '၁ လ အခမဲ့ အစမ်းသုံးကို ချက်ချင်း Auto-Approve လုပ်မည်'],
        ['giftExchangeEnabled',        'Studio လက်ဆောင် → TIVO SHOP Wallet လဲလှယ်ခွင့်'],
        ['giftExchangeAutoApprove',    'Studio လက်ဆောင်လဲလှယ်မှု ချက်ချင်း Auto-Approve'],
        ['shopBankWithdrawEnabled',    'TIVO SHOP Wallet → ကိုယ်ပိုင်ဘဏ် ငွေထုတ်ယူခွင့်'],
        ['diamondUcGiftsEnabled',      'Streamer Game ID ဖြင့် စိန်/UC လက်ဆောင်ပေးခွင့်'],
        ['aiVoiceEnabled',             'Live AI Voice လက်ဆောင်အသံဖတ်ပြစနစ်'],
        ['adsEnabled',                 'Google 2-Stage ကြော်ငြာစနစ် ဖွင့်မည်'],
        ['liveStreamingEnabled',       'TIVO STUDIO Live ထုတ်လွှင့်ခွင့် ဖွင့်မည်'],
        ['reportsEnabled',             'User တိုင်ကြားမှုစနစ် ဖွင့်မည်'],
        ['appealsEnabled',             'အကောင့်ပိတ်ခံရသူ အယူခံတင်ခွင့် ဖွင့်မည်'],
        ['seasonalThemeEnabled',       '၁၂ ရာသီနှင့် ပွဲတော် UI ဒီဇိုင်းစနစ်'],
      ];
      pPm.innerHTML = `<div class="v50-card">
        <strong style="font-size:15.5px;display:block;margin-bottom:10px;">Admin Master ခွင့်ပြုချက်များနှင့် စနစ်ကန့်သတ်ချက်များ</strong>
        <div class="v50-perm-grid">
          ${checks.map(([k, lbl]) => `<label class="v50-perm-item"><span>${lbl}</span><input type="checkbox" data-pk="${k}" ${p[k] ? 'checked' : ''} style="width:18px;height:18px;"/></label>`).join('')}
        </div>
        <div class="v50-grid-2" style="margin-top:12px;">
          <div><label class="v50-lbl">Blue Mark အနည်းဆုံးအသက် (Age)</label><input id="pmAge" type="number" class="v50-input" value="${Number(p.blueMarkMinAge || 16)}"/></div>
          <div><label class="v50-lbl">Blue Mark အစမ်းသုံးရက် (Days)</label><input id="pmTDay" type="number" class="v50-input" value="${Number(p.blueMarkTrialDays || 30)}"/></div>
          <div><label class="v50-lbl">Blue Mark သက်တမ်းတိုးဈေး (MMK)</label><input id="pmBPr" type="number" class="v50-input" value="${Number(p.blueMarkPaidPriceMmk || 15000)}"/></div>
          <div><label class="v50-lbl">Blue Mark ငွေချေရက် (Days)</label><input id="pmPDay" type="number" class="v50-input" value="${Number(p.blueMarkPaidDays || 30)}"/></div>
          <div><label class="v50-lbl">Gift → SHOP Wallet လဲလှယ်နှုန်း (%)</label><input id="pmGRate" type="number" class="v50-input" value="${Number(p.giftExchangeRatePercent ?? 90)}"/></div>
          <div><label class="v50-lbl">Gift လဲ အနည်းဆုံး (MMK)</label><input id="pmGMin" type="number" class="v50-input" value="${Number(p.giftExchangeMinMmk || 1000)}"/></div>
          <div><label class="v50-lbl">ဘဏ်ထုတ် အနည်းဆုံး (MMK)</label><input id="pmWMin" type="number" class="v50-input" value="${Number(p.withdrawMinMmk || 10000)}"/></div>
          <div><label class="v50-lbl">တစ်နေ့ အများဆုံး ဘဏ်ထုတ် (MMK)</label><input id="pmWMax" type="number" class="v50-input" value="${Number(p.withdrawMaxDailyMmk || 500000)}"/></div>
          <div><label class="v50-lbl">ဘဏ်ထုတ် ဝန်ဆောင်ခ (%)</label><input id="pmWFee" type="number" class="v50-input" value="${Number(p.withdrawFeePercent ?? 5)}"/></div>
        </div>
        <button type="button" id="pmSaveBtn" class="v50-btn v50-btn-primary" style="margin-top:14px;">Master ခွင့်ပြုချက်အားလုံး သိမ်းဆည်းမည်</button>
      </div>`;
      pPm.querySelector('#pmSaveBtn').onclick = async () => {
        const body = {
          blueMarkMinAge: Number(pPm.querySelector('#pmAge').value || 16),
          blueMarkTrialDays: Number(pPm.querySelector('#pmTDay').value || 30),
          blueMarkPaidPriceMmk: Number(pPm.querySelector('#pmBPr').value || 15000),
          blueMarkPaidDays: Number(pPm.querySelector('#pmPDay').value || 30),
          giftExchangeRatePercent: Number(pPm.querySelector('#pmGRate').value || 90),
          giftExchangeMinMmk: Number(pPm.querySelector('#pmGMin').value || 1000),
          withdrawMinMmk: Number(pPm.querySelector('#pmWMin').value || 10000),
          withdrawMaxDailyMmk: Number(pPm.querySelector('#pmWMax').value || 500000),
          withdrawFeePercent: Number(pPm.querySelector('#pmWFee').value || 5),
        };
        pPm.querySelectorAll('[data-pk]').forEach((c) => { body[c.dataset.pk] = c.checked; });
        const d = await (await origFetch('/api/v50/admin/permissions', { method: 'POST', headers: hdr(), body: JSON.stringify(body) })).json();
        if (d.ok) { admToast('Admin ခွင့်ပြုချက်များ အောင်မြင်စွာ သိမ်းဆည်းပြီးပါပြီ'); loadV50Admin(); }
      };
    }

    // 2. ALERTS & SUSPICIOUS SLIPS
    const pAl = document.getElementById('panel-v50-alerts');
    if (pAl) {
      const sus = data.suspiciousSlips || [], al = st.adminAlerts || [];
      pAl.innerHTML = `<div class="v50-card"><strong style="color:#FCA5A5;">မသင်္ကာဖွယ် စလစ်စစ်ဆေးချက် (${sus.length})</strong>
        <div style="margin-top:8px;">${sus.length ? sus.map((x) => `<div style="padding:9px;margin-bottom:6px;border-radius:10px;background:#070C17;border:1px solid rgba(239,68,68,0.45);font-size:12px;"><strong>[${esc(x.source)}] ${esc(x.userName)} — ${Number(x.amountMmk).toLocaleString()} MMK</strong><div style="color:#FCA5A5;">${esc(x.reasons.join(' • '))}</div><div style="color:#94A3B8;">${esc(x.bankName)} • TX: ${esc(x.txId)} ${x.slipUrl ? `<a href="${esc(x.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div></div>`).join('') : '<div style="color:#6EE7B7;font-size:12.5px;">မသင်္ကာဖွယ် စလစ် မတွေ့ပါ။</div>'}</div>
      </div>
      <div class="v50-card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>Real-Time Admin သတိပေးချက်များ (${al.length})</strong><button type="button" id="v50RdAll" class="v50-btn v50-btn-sm">အားလုံးဖတ်ပြီးမှတ်</button></div>
        ${al.slice(0, 40).map((a) => `<div style="padding:8px;margin-bottom:5px;border-radius:9px;background:#070C17;border-left:4px solid ${a.severity === 'danger' ? '#EF4444' : a.severity === 'warn' ? '#FACC15' : '#38BDF8'};font-size:12px;"><strong>${esc(a.title)}</strong> ${!a.read ? '<span class="v50-pill v50-pill-red">NEW</span>' : ''}<div style="color:#94A3B8;margin-top:2px;">${esc(a.detail)}</div></div>`).join('') || '<div style="color:#94A3B8;">သတိပေးချက် မရှိသေးပါ။</div>'}
      </div>`;
      pAl.querySelector('#v50RdAll').onclick = async () => { await origFetch('/api/v50/admin/alerts/read-all', { method: 'POST', headers: hdr() }); loadV50Admin(); };
    }

    // 3. BLUE MARK 3-STEP QUEUE (WITH FACE SCAN PREVIEW + AGE + DIRECT GRANT / REVOKE)
    const pBm = document.getElementById('panel-v50-bluemark');
    if (pBm) {
      const q = st.blueMarkQueue || [];
      pBm.innerHTML = `<div class="v50-card"><strong>Admin တိုက်ရိုက် Free Blue Mark ပေးမည် / ပြန်ဖြုတ်မည်</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <input id="bmDid" class="v50-input" style="flex:1;min-width:160px;" placeholder="TV-XXXXXX သို့ ST-XXXXXX"/>
          <input id="bmDdays" type="number" class="v50-input" style="width:110px;" value="30" placeholder="ရက်"/>
          <button type="button" id="bmGr" class="v50-btn v50-btn-success v50-btn-sm">Free Blue Mark ပေး</button>
          <button type="button" id="bmRv" class="v50-btn v50-btn-danger v50-btn-sm">ပြန်ဖြုတ်မည်</button>
        </div>
      </div>
      <div class="v50-card"><strong>Blue Mark ၃ ဆင့် လျှောက်လွှာတန်း (${q.length})</strong>
        ${q.map((a) => `<div style="padding:11px;margin-top:8px;border-radius:12px;background:#070C17;border:1px solid ${a.riskLevel === 'HIGH' ? 'rgba(239,68,68,0.5)' : 'rgba(56,189,248,0.28)'};display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;">
          ${a.faceScanUrl ? `<a href="${esc(a.faceScanUrl)}" target="_blank"><img src="${esc(a.faceScanUrl)}" style="width:74px;height:74px;border-radius:50%;object-fit:cover;border:2px solid #10B981;" alt="Face"/></a>` : '<div style="width:74px;height:74px;border-radius:50%;background:#13203A;display:flex;align-items:center;justify-content:center;font-size:10px;color:#94A3B8;">No Face</div>'}
          <div style="flex:1;min-width:210px;font-size:12px;">
            <div><strong>${esc(a.channelName)} (@${esc(a.handle)})</strong> <span class="v50-pill">${esc(a.actorId)}</span> <span class="v50-pill ${a.planType === 'trial_30d' ? 'v50-pill-green' : 'v50-pill-gold'}">${a.planType === 'trial_30d' ? '1-MONTH FREE TRIAL' : esc(a.planType)}</span></div>
            <div style="color:#CBD5E1;margin:4px 0;">အသက်: <strong>${esc(a.age || 'N/A')}</strong> • ${esc(a.gender || '')} • ${esc(a.city || '')} • Risk: <strong style="color:${a.riskLevel === 'HIGH' ? '#FCA5A5' : '#6EE7B7'};">${esc(a.riskLevel)} (${a.riskScore})</strong> • Status: <strong>${esc(a.status)}</strong></div>
            <div style="color:#94A3B8;">${esc(a.contactEmail)} • ${esc(a.contactPhone)} • Social: ${esc(a.socialProofUrl)}</div>
            ${a.txId ? `<div style="color:#FDE047;margin-top:2px;">Paid Renewal: ${esc(a.bankName)} • TX: ${esc(a.txId)} (${Number(a.paidAmountMmk || 0).toLocaleString()} K) ${a.slipUrl ? `<a href="${esc(a.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px;">
              <button type="button" class="v50-btn v50-btn-sm v50-btn-success bmd" data-id="${esc(a.id)}" data-d="APPROVED_TRIAL_30D" data-days="30">အတည်ပြု (၃၀ ရက်)</button>
              <button type="button" class="v50-btn v50-btn-sm v50-btn-primary bmd" data-id="${esc(a.id)}" data-d="APPROVED_PAID" data-days="90">အတည်ပြု (၉၀ ရက်)</button>
              <button type="button" class="v50-btn v50-btn-sm v50-btn-danger bmd" data-id="${esc(a.id)}" data-d="REJECTED">ပယ်ချ</button>
            </div>
          </div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12.5px;margin-top:8px;">Blue Mark လျှောက်လွှာ မရှိသေးပါ။</div>'}
      </div>`;
      const dir = async (grant) => { const d = await (await origFetch('/api/v50/admin/bluemark/direct', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetId: pBm.querySelector('#bmDid').value.trim(), grant, days: Number(pBm.querySelector('#bmDdays').value || 30) }) })).json(); admToast(d.ok ? (grant ? 'Free Blue Mark ပေးပြီးပါပြီ' : 'Blue Mark ဖြုတ်ပြီးပါပြီ') : (d.error || 'Error'), d.ok); loadV50Admin(); };
      pBm.querySelector('#bmGr').onclick = () => dir(true); pBm.querySelector('#bmRv').onclick = () => dir(false);
      pBm.querySelectorAll('.bmd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v50/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: b.dataset.d, days: Number(b.dataset.days || 30) }) }); admToast('Updated'); loadV50Admin(); }; });
    }

    // 4. STAGE 1 GIFT EXCHANGES + STAGE 2 BANK WITHDRAWALS + LIVE GIFT SLIPS & DURATIONS
    const pFin = document.getElementById('panel-v50-finance');
    if (pFin) {
      const exs = st.giftExchanges || [], wds = st.shopWithdrawals || [], gords = st.giftOrders || [], cat = st.giftCatalog || [];
      pFin.innerHTML = `<div class="v50-card"><strong>အဆင့် ၁ — Studio Gift → TIVO SHOP Wallet လဲလှယ်တောင်းဆိုမှု (${exs.length})</strong>
        ${exs.slice(0, 20).map((e) => `<div style="padding:9px;margin-top:6px;border-radius:10px;background:#070C17;font-size:12px;"><strong>${esc(e.channelName)} (${esc(e.studioId)}) → ${esc(e.shopUserId)}</strong> • ${Number(e.grossMmk).toLocaleString()} K → <strong style="color:#6EE7B7;">${Number(e.netToShopMmk).toLocaleString()} MMK</strong> (${e.ratePct}%) • <strong>${esc(e.status)}</strong> ${e.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="v50-btn v50-btn-sm v50-btn-success exd" data-id="${esc(e.id)}" data-ok="1">Wallet ထဲလွှဲပေး</button><button type="button" class="v50-btn v50-btn-sm v50-btn-danger exd" data-id="${esc(e.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}
      </div>
      <div class="v50-card"><strong>အဆင့် ၂ — TIVO SHOP Wallet → ဘဏ်သို့ ငွေထုတ်ယူမှုများ (${wds.length})</strong>
        ${wds.slice(0, 20).map((w) => `<div style="padding:9px;margin-top:6px;border-radius:10px;background:#070C17;font-size:12px;"><strong>${esc(w.userName)} (${esc(w.userId)}) — လွှဲရန်: <span style="color:#FDE047;">${Number(w.netMmk).toLocaleString()} MMK</span></strong> (Gross ${Number(w.amountMmk).toLocaleString()} K • Fee ${w.feePct}%) • <strong>${esc(w.status)}</strong><div style="color:#38BDF8;">${esc(w.bankName)} • ${esc(w.accountNumber)} (${esc(w.accountName)})</div>${w.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="v50-btn v50-btn-sm v50-btn-success wdd" data-id="${esc(w.id)}" data-ok="1">ဘဏ်လွှဲပြီး (PAID)</button><button type="button" class="v50-btn v50-btn-sm v50-btn-danger wdd" data-id="${esc(w.id)}" data-ok="0">ပယ်ချ (Wallet ပြန်အမ်း)</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}
      </div>
      <div class="v50-card"><strong>Live Gift ဘဏ်စလစ်များ (${gords.length})</strong>
        ${gords.slice(0, 15).map((o) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> • TX: ${esc(o.txId)} (${esc(o.status)}) ${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v50-btn v50-btn-sm v50-btn-success god" data-id="${esc(o.id)}" data-ok="1">Approve &amp; Live ပေါ်ပြ</button><button type="button" class="v50-btn v50-btn-sm v50-btn-danger god" data-id="${esc(o.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}
      </div>
      <div class="v50-card"><strong>Gift ဈေးနှုန်းနှင့် စက္ကန့်ကြာချိန် (Duration Sec)</strong>
        ${cat.map((g, i) => `<div style="display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:6px;margin-top:6px;font-size:12px;"><span>${esc(g.labelMy || g.name)}</span><input class="v50-input gp" data-i="${i}" type="number" value="${g.priceMmk}"/><input class="v50-input gd" data-i="${i}" type="number" value="${g.durationSec || 6}"/></div>`).join('')}
        <button type="button" id="v50GCfgSv" class="v50-btn v50-btn-primary v50-btn-sm" style="margin-top:8px;">Gift Catalog သိမ်းမည်</button>
      </div>`;
      pFin.querySelectorAll('.exd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v50/admin/exchanges/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV50Admin(); }; });
      pFin.querySelectorAll('.wdd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v50/admin/withdrawals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV50Admin(); }; });
      pFin.querySelectorAll('.god').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v50/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV50Admin(); }; });
      pFin.querySelector('#v50GCfgSv').onclick = async () => { const nc = cat.map((g, i) => ({ ...g, priceMmk: Number(pFin.querySelector(`.gp[data-i="${i}"]`)?.value || g.priceMmk), durationSec: Number(pFin.querySelector(`.gd[data-i="${i}"]`)?.value || g.durationSec) })); await origFetch('/api/v50/admin/gifts/config', { method: 'POST', headers: hdr(), body: JSON.stringify({ giftCatalog: nc }) }); admToast('Gift Catalog သိမ်းပြီး'); loadV50Admin(); };
    }

    // 5. REPORTS (TEMP BAN 24H/3D/7D/30D + PERM BAN) & APPEALS
    const pRep = document.getElementById('panel-v50-reports');
    if (pRep) {
      const reps = st.reports || [], apls = st.appeals || [];
      pRep.innerHTML = `<div class="v50-card"><strong>တိုင်ကြားမှုများ — ယာယီ Ban / အပြီး Ban (${reps.length})</strong>
        ${reps.map((r) => `<div style="padding:10px;margin-top:8px;border-radius:11px;background:#070C17;border:1px solid rgba(239,68,68,0.4);font-size:12px;"><div><strong>[${esc(r.category)}]</strong> • <strong>${esc(r.status)}</strong> ${r.adminAction ? `<span class="v50-pill v50-pill-gold">${esc(r.adminAction)}</span>` : ''}</div><div style="color:#38BDF8;margin-top:3px;">တိုင်သူ: <strong>${esc(r.reporterName)}</strong> → တိုင်ခံရသူ: <strong style="color:#FCA5A5;">${esc(r.targetName)}</strong> (${esc(r.targetId || 'N/A')})</div><div style="color:#FDE047;margin:4px 0;">"${esc(r.customText)}"</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;"><select class="v50-select rep-hrs" data-id="${esc(r.id)}" style="width:auto;padding:5px 8px;font-size:11.5px;"><option value="24">ယာယီ Ban 24h</option><option value="72">ယာယီ Ban 3d</option><option value="168">ယာယီ Ban 7d</option><option value="720">ယာယီ Ban 30d</option></select><button type="button" class="v50-btn v50-btn-sm v50-btn-gold rep-act" data-id="${esc(r.id)}" data-a="temp_ban">ယာယီ Ban</button><button type="button" class="v50-btn v50-btn-sm v50-btn-danger rep-act" data-id="${esc(r.id)}" data-a="ban_target">အပြီး Ban</button><button type="button" class="v50-btn v50-btn-sm rep-act" data-id="${esc(r.id)}" data-a="stop_live">Live ရပ်</button><button type="button" class="v50-btn v50-btn-sm rep-act" data-id="${esc(r.id)}" data-a="dismiss">ပယ်ဖျက်</button></div></div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}
      </div>
      <div class="v50-card"><strong>အကောင့်ပိတ်ခံရသူများ၏ အယူခံစာများ (${apls.length})</strong>
        ${apls.map((a) => `<div style="padding:10px;margin-top:8px;border-radius:11px;background:#070C17;font-size:12px;"><strong>${esc(a.accountId)} (${esc(a.name)})</strong> • ${esc(a.status)}<div style="margin:4px 0;">${esc(a.message)}</div>${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;"><button type="button" class="v50-btn v50-btn-sm v50-btn-success apl-d" data-id="${esc(a.id)}" data-ok="1">Unban (လက်ခံ)</button><button type="button" class="v50-btn v50-btn-sm v50-btn-danger apl-d" data-id="${esc(a.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}
      </div>`;
      pRep.querySelectorAll('.rep-act').forEach((b) => { b.onclick = async () => { const hrs = b.dataset.a === 'temp_ban' ? Number(pRep.querySelector(`.rep-hrs[data-id="${b.dataset.id}"]`)?.value || 24) : 0; await origFetch(`/api/v50/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a, tempHours: hrs }) }); admToast('အရေးယူပြီး'); loadV50Admin(); }; });
      pRep.querySelectorAll('.apl-d').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v50/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV50Admin(); }; });
    }

    // 6. GEO BLOCKING
    const pGeo = document.getElementById('panel-v50-geo');
    if (pGeo) {
      const g = st.geoRules || {}, sel = new Set((g.countries || []).map((x) => x.toUpperCase()));
      pGeo.innerHTML = `<div class="v50-card"><strong>Real Server-Side နိုင်ငံ/ဒေသ ဘန်း (HTTP 451 + Socket.IO)</strong>
        <div class="v50-grid-2" style="margin-top:8px;"><label><input type="checkbox" id="geEn" ${g.enabled ? 'checked' : ''}/> Geo-Block ဖွင့်မည်</label><select id="geMd" class="v50-select"><option value="blacklist" ${g.mode !== 'whitelist' ? 'selected' : ''}>Blacklist (ရွေးထားသောနိုင်ငံ ပိတ်)</option><option value="whitelist" ${g.mode === 'whitelist' ? 'selected' : ''}>Whitelist (ရွေးထားသောနိုင်ငံသာ ဖွင့်)</option></select></div>
        <div id="geCh" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;">${COUNTRIES.map((c) => `<button type="button" class="v50-chip ${sel.has(c) ? 'active' : ''}" data-cc="${c}">${c}</button>`).join('')}</div>
        <input id="geC" class="v50-input" value="${esc((g.countries || []).join(', '))}" placeholder="Country ISO e.g. TH, CN"/>
        <input id="geR" class="v50-input" style="margin-top:8px;" value="${esc((g.regions || []).join(', '))}" placeholder="Region / City"/>
        <div class="v50-grid-2" style="margin-top:8px;"><input id="geI" class="v50-input" value="${esc((g.blockedIps || []).join(', '))}" placeholder="Blocked IP/CIDR"/><input id="geA" class="v50-input" value="${esc((g.allowlistIps || []).join(', '))}" placeholder="Admin Allowlist IP"/></div>
        <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" id="geSv" class="v50-btn v50-btn-danger v50-btn-sm">Geo Policy သိမ်း</button><input id="geTC" class="v50-input" style="max-width:130px;" placeholder="Test TH"/><button type="button" id="geTB" class="v50-btn v50-btn-primary v50-btn-sm">Dry-Run စစ်</button></div>
        <div id="geTO" style="margin-top:8px;font-size:12px;"></div>
      </div>`;
      pGeo.querySelectorAll('#geCh [data-cc]').forEach((b) => { b.onclick = () => { b.classList.toggle('active'); pGeo.querySelector('#geC').value = [...pGeo.querySelectorAll('#geCh .active')].map((x) => x.dataset.cc).join(', '); }; });
      pGeo.querySelector('#geSv').onclick = async () => { await origFetch('/api/v50/admin/geo', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: pGeo.querySelector('#geEn').checked, mode: pGeo.querySelector('#geMd').value, countries: pGeo.querySelector('#geC').value, regions: pGeo.querySelector('#geR').value, blockedIps: pGeo.querySelector('#geI').value, allowlistIps: pGeo.querySelector('#geA').value }) }); admToast('Geo Policy သိမ်းပြီး'); loadV50Admin(); };
      pGeo.querySelector('#geTB').onclick = async () => { const d = await (await origFetch(`/api/v50/admin/geo/test?country=${encodeURIComponent(pGeo.querySelector('#geTC').value.trim())}`, { headers: hdr() })).json(); if (d.ok) pGeo.querySelector('#geTO').innerHTML = `Your IP: <strong>${esc(d.liveGeo.ip)} (${esc(d.liveGeo.country || 'N/A')})</strong> • <strong style="color:${d.verdict.blocked ? '#FCA5A5' : '#6EE7B7'};">${d.verdict.blocked ? 'BLOCKED (451)' : 'ALLOWED'}</strong> (${esc(d.verdict.reason)})`; };
    }

    // 7. 12-SEASON UI THEME
    const pTh = document.getElementById('panel-v50-theme');
    if (pTh) {
      const tc = st.themeConfig || {}, cat = data.themeCatalog || [], act = data.activeTheme || {};
      pTh.innerHTML = `<div class="v50-card"><strong>၁၂ ရာသီနှင့် အထင်ကရ ပွဲတော်နေ့ရက် UI ခလုတ်ဒီဇိုင်း</strong>
        <div style="font-size:12px;color:#38BDF8;margin:6px 0;">လက်ရှိ Theme: <strong>${esc(act.nameMy || act.id)}</strong> (${esc(act.mode)})</div>
        <select id="thSel" class="v50-select" style="margin:8px 0;"><option value="auto" ${tc.override === 'auto' ? 'selected' : ''}>Auto Calendar (အလိုအလျောက်ပြောင်းမည်)</option>${cat.map((c) => `<option value="${esc(c.id)}" ${tc.override === c.id ? 'selected' : ''}>${esc(c.badge)} — ${esc(c.nameMy)}</option>`).join('')}</select>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:10px;"><input type="checkbox" id="thBtn" ${tc.enableSeasonalButtons !== false ? 'checked' : ''}/> UI ခလုတ်အရောင်များ ရာသီအလိုက် ပြောင်းမည်</label>
        <button type="button" id="thSv" class="v50-btn v50-btn-primary v50-btn-sm">Seasonal UI သိမ်းမည်</button>
      </div>`;
      pTh.querySelector('#thSv').onclick = async () => { await origFetch('/api/v50/admin/theme', { method: 'POST', headers: hdr(), body: JSON.stringify({ override: pTh.querySelector('#thSel').value, enableSeasonalButtons: pTh.querySelector('#thBtn').checked }) }); admToast('Seasonal UI ပြောင်းပြီး'); loadV50Admin(); };
    }
  }
})();
