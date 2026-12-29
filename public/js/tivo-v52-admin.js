(function () {
  'use strict';

  document.body.classList.add('v52-admin-page');
  let memPin = '', data = null;
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const u = typeof input === 'string' ? input : (input?.url || '');
    try { const h = init?.headers; if (h) { const hp = typeof h.get === 'function' ? h.get('x-admin-pin') : (h['x-admin-pin'] || h['X-Admin-Pin']); if (hp && !memPin) memPin = String(hp); } } catch (_) {}
    const res = await origFetch(input, init);
    if (u.includes('/api/admin/login') && res.ok) {
      try { const j = await res.clone().json(); if (j?.ok && init?.body) { const p = JSON.parse(String(init.body)); if (p.pin) { memPin = String(p.pin); setTimeout(() => { mountNativeAdmin(); loadV52Admin(); }, 120); } } } catch (_) {}
    }
    return res;
  };
  document.addEventListener('submit', (e) => { const pi = e.target?.querySelector?.('#admPinInput, #adminPinInput, input[type="password"]'); if (pi && pi.value) memPin = String(pi.value).trim(); }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('#admLockTopBtn, #admLockSideBtn')) { memPin = ''; data = null; } });

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': memPin });
  const COUNTRIES = ['MM', 'TH', 'CN', 'US', 'SG', 'MY', 'VN', 'ID', 'JP', 'KR', 'IN', 'GB', 'RU'];
  const admToast = (msg, ok = true) => {
    document.querySelector('.v52-toast')?.remove();
    const d = document.createElement('div'); d.className = `v52-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="v52-toast-dot"></span><span>${esc(msg)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  };

  const ICONS = {
    'v52-bluemark': '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>',
    'v52-finance':  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    'v52-reports':  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
    'v52-perms':    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    'v52-geo':      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    'v52-theme':    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/></svg>',
    'v54-updates':  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  };

  const TABS = [
    ['v52-bluemark', 'Blue Mark (Face Scan • ၁ လ)',     'global'],
    ['v52-finance',  'Gift/View လဲ & ဘဏ်ငွေထုတ်',       'studio'],
    ['v52-reports',  'တိုင်ကြားမှု (ယာယီ Ban) & အယူခံ', 'global'],
    ['v52-perms',    'Master ခွင့်ပြုချက် & နှုန်းထား',  'global'],
    ['v52-geo',      'နိုင်ငံ/ဒေသ ဘန်း (Geo Block)',     'global'],
    ['v52-theme',    '၁၂ ရာသီ/ပွဲတော် UI ဒီဇိုင်း',      'global'],
    ['v54-updates',  'Admin အပ်ဒိတ် ခွင့်ပြုချက်',        'global'],
  ];

  const getPanelParent = () => document.getElementById('panel-overview')?.parentElement || document.querySelector('.admin-content, .adm-content, .admin-main, .adm-main, main') || document.body;
  function getAllPanels() {
    const s = new Set(), p = getPanelParent();
    Array.from(p.children).forEach((el) => { if ((el.id && el.id.startsWith('panel-')) || el.matches('section, .adm-panel, .admin-panel')) s.add(el); });
    document.querySelectorAll('[id^="panel-"], .adm-panel, .admin-panel').forEach((el) => s.add(el));
    return Array.from(s);
  }

  function closeDrawer() {
    document.getElementById('adminSidebar')?.classList.remove('open', 'show', 'active');
    const bd = document.getElementById('admSidebarBackdrop');
    if (bd) { bd.classList.remove('open', 'show', 'active'); bd.style.removeProperty('display'); }
    document.querySelectorAll('.admin-sidebar, #admSidebar, aside').forEach((s) => s.classList.remove('open', 'show', 'active'));
    document.querySelectorAll('.adm-sidebar-backdrop, #admBackdrop, .adm-backdrop, .sidebar-backdrop').forEach((b) => b.classList.remove('open', 'show', 'active'));
    document.body.classList.remove('sidebar-open', 'drawer-open');
  }

  function activatePanel(pid) {
    const target = document.getElementById(`panel-${pid}`);
    document.querySelectorAll('.adm-nav-btn, .v52-side-btn, [data-panel]').forEach((b) => b.classList.toggle('active', (b.dataset.panel || '') === pid));
    getAllPanels().forEach((el) => {
      if (el === target) { el.classList.add('active'); el.style.setProperty('display', 'block', 'important'); }
      else { el.classList.remove('active'); el.style.setProperty('display', 'none', 'important'); }
    });
    closeDrawer();
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (pid.startsWith('v52-') || pid === 'ads' || pid === 'suspicious') { if (data) renderAll(); loadV52Admin(); }
  }

  function buildDedicatedUpdateApprovalPanel(parent) {
    let sec = document.getElementById('panel-v54-updates');
    if (!sec) {
      sec = document.createElement('section');
      sec.id = 'panel-v54-updates';
      sec.style.setProperty('display', 'none', 'important');
      sec.innerHTML = `<div class="v52-card" style="margin-bottom:10px;">
        <strong style="font-size:15px;display:block;">Admin အပ်ဒိတ် ခွင့်ပြုချက် (Manual Approval Only — Auto-Update ပိတ်ထားသည်)</strong>
        <div style="font-size:12px;color:#94A3B8;margin-top:4px;">အသုံးပြုသူများထံ အလိုအလျောက် Auto-Update မဖြစ်ပါ — ဤနေရာမှ Admin ကိုယ်တိုင် ခွင့်ပြုဖွင့်ပေးမှသာ ရွေးချယ်ထားသူ (သို့) အားလုံးထံ အပ်ဒိတ်ခလုတ် ပေါ်လာပါမည်။</div>
        <div class="v52-tab-row" style="margin-top:10px;margin-bottom:0;">
          <button type="button" class="v52-tab-btn active" data-updt="user">၁။ TIVO SHOP (User App အပ်ဒိတ်)</button>
          <button type="button" class="v52-tab-btn" data-updt="studio">၂။ TIVO STUDIO (Live Studio အပ်ဒိတ်)</button>
        </div>
      </div>
      <div id="v54UpdUserHost"></div>
      <div id="v54UpdStudioHost" style="display:none;"></div>`;
      parent.appendChild(sec);
    }
    const uPane = document.getElementById('bsub-user_upd'), sPane = document.getElementById('bsub-studio_upd');
    if (uPane && uPane.parentElement !== sec.querySelector('#v54UpdUserHost')) { uPane.style.display = 'block'; uPane.classList.add('active'); sec.querySelector('#v54UpdUserHost').appendChild(uPane); }
    if (sPane && sPane.parentElement !== sec.querySelector('#v54UpdStudioHost')) { sPane.style.display = 'block'; sPane.classList.add('active'); sec.querySelector('#v54UpdStudioHost').appendChild(sPane); }
    sec.querySelectorAll('[data-updt]').forEach((b) => {
      b.onclick = () => {
        const isUser = b.dataset.updt === 'user';
        sec.querySelectorAll('[data-updt]').forEach((x) => x.classList.toggle('active', x === b));
        sec.querySelector('#v54UpdUserHost').style.display = isUser ? 'block' : 'none';
        sec.querySelector('#v54UpdStudioHost').style.display = isUser ? 'none' : 'block';
      };
    });
  }

  function mountNativeAdmin() {
    document.querySelectorAll('#v51SidebarGrp, #v51AdmQuickbar, #v50SidebarGrp, #v50AdmQuickbar, #v48NativeSidebarGroup').forEach((el) => el.remove());
    const sidebar = document.getElementById('adminSidebar') || document.querySelector('.admin-sidebar, aside');
    const parent = getPanelParent();
    if (!sidebar || !parent) return;

    const seen = new Set();
    sidebar.querySelectorAll('button[data-panel], .adm-nav-btn').forEach((b) => {
      const pid = String(b.dataset.panel || '');
      if (!pid || b.classList.contains('v52-side-btn')) return;
      if (seen.has(pid) || /^v(?:48|50|51)-/.test(pid) || pid === 'updates') { b.remove(); return; }
      seen.add(pid);
      if (pid === 'backup') {
        const sp = b.querySelector('[data-ai18n="nav_backup"]') || b.querySelector('span:last-child');
        if (sp) sp.textContent = 'TIVO AI & စနစ် Backup';
      }
      if (!b.dataset.v54Bound) {
        b.dataset.v54Bound = '1';
        b.addEventListener('click', () => setTimeout(() => { activatePanel(pid); if (pid === 'ads') renderAds(); }, 20));
      }
    });

    const bkPanel = document.getElementById('panel-backup');
    if (bkPanel) {
      bkPanel.querySelector('[data-bsub="user_upd"]')?.remove();
      bkPanel.querySelector('[data-bsub="studio_upd"]')?.remove();
      bkPanel.querySelector('[data-bsub="country_ban"]')?.remove();
      const cbPane = document.getElementById('bsub-country_ban');
      if (cbPane) cbPane.style.display = 'none';
      const aiBtn = bkPanel.querySelector('[data-bsub="ai_ctrl"]'), aiPane = document.getElementById('bsub-ai_ctrl');
      if (aiBtn && aiPane && !bkPanel.querySelector('.adm-subtab-btn.active')) { aiBtn.classList.add('active'); aiPane.classList.add('active'); }
    }

    if (!document.getElementById('v52SidebarGrp')) {
      const grp = document.createElement('div'); grp.id = 'v52SidebarGrp'; grp.className = 'v52-side-grp';
      grp.innerHTML = `<div class="v52-side-hdr">DEDICATED PRO SCREENS</div>` +
        TABS.map(([id, lbl, ws]) => `<button type="button" class="v52-side-btn" data-panel="${id}" data-ws="${ws}"><span class="v52-side-left">${ICONS[id] || ''}<span>${lbl}</span></span><span id="bd-${id}" class="v52-pill v52-pill-red" style="display:none;">0</span></button>`).join('');
      const lock = sidebar.querySelector('#admLockSideBtn')?.parentElement || sidebar.querySelector('#admLangSideBtn');
      if (lock && lock.parentElement === sidebar) sidebar.insertBefore(grp, lock); else sidebar.appendChild(grp);
      grp.querySelectorAll('.v52-side-btn').forEach((btn) => { btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); activatePanel(btn.dataset.panel); }; });
    }

    buildDedicatedUpdateApprovalPanel(parent);
    for (const [id, lbl] of TABS) {
      if (id === 'v54-updates') continue;
      let sec = document.getElementById(`panel-${id}`);
      if (!sec) { sec = document.createElement('section'); sec.id = `panel-${id}`; sec.style.setProperty('display', 'none', 'important'); sec.innerHTML = `<div class="v52-card"><strong>${esc(lbl)}</strong></div>`; parent.appendChild(sec); }
      else if (sec.parentElement !== parent) parent.appendChild(sec);
    }

    if (typeof io === 'function' && !window._v52AdmSock) {
      window._v52AdmSock = true;
      try { const s = io(); s.on('admin:v52-alert', (al) => { if (!memPin) return; admToast(`${al.title}`, al.severity !== 'danger'); loadV52Admin(); }); } catch (_) {}
    }
  }

  async function loadV52Admin() {
    if (!memPin) return;
    try {
      const r = await origFetch('/api/v52/admin/state', { headers: hdr(), cache: 'no-store' });
      const d = await r.json(); if (!r.ok || !d.ok) return;
      data = d; const c = d.counts || {};
      const sb = (id, n) => { const el = document.getElementById(`bd-${id}`); if (el) { el.textContent = String(n || 0); el.style.display = n > 0 ? 'inline-flex' : 'none'; } };
      sb('v52-bluemark', c.pendingBlueMarks);
      sb('v52-finance', (c.pendingExchanges || 0) + (c.pendingWithdrawals || 0) + (c.pendingGiftSlips || 0));
      sb('v52-reports', (c.openReports || 0) + (c.pendingAppeals || 0));
      renderAll();
    } catch (_) {}
  }

  function renderAds() {
    if (!data) return;
    const host = document.getElementById('panel-ads'); if (!host) return;
    const s = data.state.adSettings || {}, ads = data.state.ads || [];
    host.innerHTML = `<div class="v52-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;"><strong>Google Play 2-Stage ကြော်ငြာစနစ် (စက္ကန့်မခုန် • ✕ နှိပ်မှထွက်)</strong><div style="display:flex;gap:6px;"><a href="/?preview_ad=1" target="_blank" class="v52-btn v52-btn-success v52-btn-sm">Shop နမူနာ</a><a href="/studio.html?preview_ad=1" target="_blank" class="v52-btn v52-btn-sm">Studio နမူနာ</a></div></div><div class="v52-grid-2"><label><input type="checkbox" id="aEn" ${s.enabled !== false ? 'checked' : ''}/> ဖွင့်မည်</label><label><input type="checkbox" id="aEnd" ${s.autoShowInstallCardOnEnd !== false ? 'checked' : ''}/> End-Card တက်မည်</label><input id="aCap" type="number" class="v52-input" value="${Number(s.dailyLimit || 2)}"/><button type="button" id="aSv" class="v52-btn v52-btn-primary v52-btn-sm">Settings သိမ်း</button></div></div>
    <div class="v52-card"><strong>Campaign အသစ်</strong><div class="v52-grid-2" style="margin-top:8px;"><select id="aPl" class="v52-select"><option value="shop">TIVO SHOP</option><option value="studio">TIVO STUDIO</option><option value="both">Both</option></select><select id="aSf" class="v52-select"><option value="web">Web</option><option value="app">App</option><option value="both">Both</option></select><select id="aMt" class="v52-select"><option value="image">Image</option><option value="video">Video</option></select><input id="aTi" class="v52-input" placeholder="ခေါင်းစဉ် *"/><input id="aSb" class="v52-input" placeholder="အကျဉ်းချုပ်"/><input id="aSc" type="number" value="5" class="v52-input"/><input id="aMu" class="v52-input" placeholder="Media URL"/><input id="aFu" class="v52-input" placeholder="APK URL"/><input id="aCu" class="v52-input" placeholder="Website URL"/></div><div style="display:flex;gap:8px;margin-top:8px;"><label class="v52-btn v52-btn-sm">Media တင်<input id="aUm" type="file" accept="image/*,video/*" style="display:none;"/></label><label class="v52-btn v52-btn-sm">APK တင်<input id="aUf" type="file" style="display:none;"/></label><button type="button" id="aAdd" class="v52-btn v52-btn-primary v52-btn-sm">Campaign ထည့်</button></div></div>
    <div class="v52-card">${ads.map((a) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(148,163,184,0.14);font-size:12.5px;"><span><strong>${esc(a.title)}</strong> [${esc(a.platform)}/${esc(a.surface)}] • ${a.skipSeconds}s</span><button type="button" class="v52-btn v52-btn-sm v52-btn-danger adel" data-id="${esc(a.id)}">ဖျက်</button></div>`).join('')}</div>`;
    host.querySelector('#aSv').onclick = async () => { await origFetch('/api/v52/admin/ads/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: host.querySelector('#aEn').checked, autoShowInstallCardOnEnd: host.querySelector('#aEnd').checked, dailyLimit: Number(host.querySelector('#aCap').value || 2) }) }); admToast('Saved'); loadV52Admin(); };
    const up = (f, sel, pf) => { if (!f) return; const r = new FileReader(); r.onload = async () => { const d = await (await origFetch('/api/v52/admin/upload', { method: 'POST', headers: hdr(), body: JSON.stringify({ dataUrl: r.result, prefix: pf }) })).json(); if (d.ok) { host.querySelector(sel).value = d.url; admToast('Upload OK'); } }; r.readAsDataURL(f); };
    host.querySelector('#aUm').onchange = (e) => up(e.target.files?.[0], '#aMu', 'ad-m'); host.querySelector('#aUf').onchange = (e) => up(e.target.files?.[0], '#aFu', 'ad-f');
    host.querySelector('#aAdd').onclick = async () => { const d = await (await origFetch('/api/v52/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify({ platform: host.querySelector('#aPl').value, surface: host.querySelector('#aSf').value, mediaType: host.querySelector('#aMt').value, title: host.querySelector('#aTi').value.trim(), subtitle: host.querySelector('#aSb').value.trim(), skipSeconds: Number(host.querySelector('#aSc').value || 5), mediaUrl: host.querySelector('#aMu').value.trim(), fileUrl: host.querySelector('#aFu').value.trim(), ctaUrl: host.querySelector('#aCu').value.trim() }) })).json(); if (d.ok) { admToast('Added'); loadV52Admin(); } };
    host.querySelectorAll('.adel').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: hdr() }); loadV52Admin(); }; });
  }

  function renderAll() {
    if (!data) return;
    const st = data.state, p = st.adminPermissions || {};
    renderAds();

    let pSl = document.getElementById('v53UnifiedSlipsMount');
    if (!pSl && document.getElementById('panel-suspicious')) { pSl = document.createElement('div'); pSl.id = 'v53UnifiedSlipsMount'; pSl.style.marginBottom = '12px'; document.getElementById('panel-suspicious').prepend(pSl); }
    if (pSl) {
      const slips = data.unifiedSlips || [], sus = data.suspiciousSlips || [], al = st.adminAlerts || [];
      pSl.innerHTML = `<div class="v52-card"><strong style="color:#FCA5A5;">မသင်္ကာဖွယ် စလစ်စစ်ဆေးချက် (${sus.length})</strong>${sus.map((x) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>[${esc(x.source)}] ${esc(x.userName)} — ${Number(x.amountMmk).toLocaleString()} MMK</strong><div style="color:#FCA5A5;">${esc(x.reasons.join(' • '))}</div></div>`).join('') || '<div style="color:#6EE7B7;font-size:12px;margin-top:6px;">မသင်္ကာဖွယ် စလစ် မတွေ့ပါ။</div>'}</div>
      <div class="v52-card"><strong>ဘဏ်စလစ်နှင့် ငွေလွှဲ/ငွေထုတ် မှတ်တမ်းအားလုံး (${slips.length})</strong><div style="max-height:280px;overflow-y:auto;margin-top:8px;">${slips.slice(0, 50).map((s) => `<div style="padding:8px;margin-bottom:5px;border-radius:9px;background:#070C17;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;"><div><span class="v52-pill ${s.direction === 'OUT' ? 'v52-pill-red' : s.direction === 'TRANSFER' ? 'v52-pill-gold' : 'v52-pill-green'}">${esc(s.source)}</span> <strong style="margin-left:5px;">${esc(s.userName)}</strong><div style="color:#94A3B8;margin-top:2px;">${esc(s.bankName)} • TX: ${esc(s.txId)} ${s.slipUrl ? `<a href="${esc(s.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div></div><div style="text-align:right;"><strong>${Number(s.amountMmk).toLocaleString()} MMK</strong><div style="font-size:11px;color:#38BDF8;">${esc(s.status)}</div></div></div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div></div>
      <div class="v52-card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>Admin သတိပေးချက်များ (${al.length})</strong><button type="button" id="rdAll" class="v52-btn v52-btn-sm">အားလုံးဖတ်ပြီးမှတ်</button></div>${al.slice(0, 25).map((a) => `<div style="padding:7px 9px;margin-bottom:4px;border-radius:8px;background:#070C17;font-size:12px;"><strong>${esc(a.title)}</strong> ${!a.read ? '<span class="v52-pill v52-pill-red">NEW</span>' : ''}<div style="color:#94A3B8;">${esc(a.detail)}</div></div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>`;
      pSl.querySelector('#rdAll').onclick = async () => { await origFetch('/api/v52/admin/alerts/read-all', { method: 'POST', headers: hdr() }); loadV52Admin(); };
    }

    const pBm = document.getElementById('panel-v52-bluemark');
    if (pBm) {
      const q = st.blueMarkQueue || [];
      pBm.innerHTML = `<div class="v52-card"><strong>Admin တိုက်ရိုက် Free Blue Mark ပေး / ဖြုတ်</strong><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;"><input id="bmDid" class="v52-input" style="flex:1;min-width:150px;" placeholder="TV-XXXXXX / ST-XXXXXX"/><input id="bmDdays" type="number" class="v52-input" style="width:90px;" value="30"/><button type="button" id="bmGr" class="v52-btn v52-btn-success v52-btn-sm">Free ပေး</button><button type="button" id="bmRv" class="v52-btn v52-btn-danger v52-btn-sm">ဖြုတ်မည်</button></div></div>
      <div class="v52-card"><strong>Blue Mark ၃ ဆင့် လျှောက်လွှာတန်း (${q.length})</strong>
        ${q.map((a) => `<div style="padding:11px;margin-top:8px;border-radius:12px;background:#070C17;display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;">
          ${a.faceScanUrl ? `<a href="${esc(a.faceScanUrl)}" target="_blank"><img src="${esc(a.faceScanUrl)}" style="width:74px;height:74px;border-radius:50%;object-fit:cover;border:2px solid #10B981;" alt="Face"/></a>` : ''}
          <div style="flex:1;min-width:210px;font-size:12px;">
            <div><strong>${esc(a.channelName)} (@${esc(a.handle)})</strong> <span class="v52-pill ${a.nameMatchesAccount ? 'v52-pill-green' : 'v52-pill-red'}">${a.nameMatchesAccount ? 'NAME MATCHED' : 'MISMATCH'}</span> <span class="v52-pill v52-pill-gold">${a.planType === 'trial_30d' ? '1-MO FREE' : esc(a.planType)}</span></div>
            <div style="color:#CBD5E1;margin:4px 0;">Age: <strong>${esc(a.age)}</strong> • Sharpness: <strong>${a.faceSharpnessScore || 0}</strong> • Head Yaw: <strong>${a.faceYawDelta || 0}</strong> • Status: <strong>${esc(a.status)}</strong></div>
            <div style="color:#94A3B8;">${esc(a.contactEmail)} • ${esc(a.contactPhone)}</div>
            ${a.txId ? `<div style="color:#FDE047;">Paid Slip: ${esc(a.bankName)} • TX: ${esc(a.txId)} ${a.slipUrl ? `<a href="${esc(a.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
            <div style="display:flex;gap:6px;margin-top:7px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success bmd" data-id="${esc(a.id)}" data-d="APPROVED_TRIAL_30D" data-days="30">အတည်ပြု (၃၀ ရက်)</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger bmd" data-id="${esc(a.id)}" data-d="REJECTED">ပယ်ချ</button></div>
          </div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">မရှိသေးပါ။</div>'}
      </div>`;
      const dir = async (grant) => { const d = await (await origFetch('/api/v52/admin/bluemark/direct', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetId: pBm.querySelector('#bmDid').value.trim(), grant, days: Number(pBm.querySelector('#bmDdays').value || 30) }) })).json(); admToast(d.ok ? (grant ? 'Free Blue Mark ပေးပြီး' : 'ဖြုတ်ပြီး') : (d.error || 'Error'), d.ok); loadV52Admin(); };
      pBm.querySelector('#bmGr').onclick = () => dir(true); pBm.querySelector('#bmRv').onclick = () => dir(false);
      pBm.querySelectorAll('.bmd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: b.dataset.d, days: Number(b.dataset.days || 30) }) }); admToast('Updated'); loadV52Admin(); }; });
    }

    const pFin = document.getElementById('panel-v52-finance');
    if (pFin) {
      const exs = st.giftExchanges || [], wds = st.shopWithdrawals || [], gords = st.giftOrders || [], cat = st.giftCatalog || [];
      pFin.innerHTML = `<div class="v52-card"><strong>အဆင့် ၁ — Studio ဝင်ငွေ → TIVO SHOP Wallet (${exs.length})</strong>${exs.slice(0, 20).map((e) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(e.channelName)} → ${esc(e.shopUserId)}</strong> • ${Number(e.netToShopMmk).toLocaleString()} MMK (${esc(e.status)}) ${e.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success exd" data-id="${esc(e.id)}" data-ok="1">Approve</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger exd" data-id="${esc(e.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>အဆင့် ၂ — TIVO SHOP Wallet → ဘဏ်ငွေထုတ် (${wds.length})</strong>${wds.slice(0, 20).map((w) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(w.userName)} — <span style="color:#FDE047;">${Number(w.netMmk).toLocaleString()} MMK</span></strong> (${esc(w.bankName)} • ${esc(w.accountNumber)}) • <strong>${esc(w.status)}</strong> ${w.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success wdd" data-id="${esc(w.id)}" data-ok="1">ဘဏ်လွှဲပြီး (PAID)</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger wdd" data-id="${esc(w.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>Live Gift ဘဏ်စလစ် (${gords.length})</strong>${gords.slice(0, 15).map((o) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> • TX: ${esc(o.txId)} (${esc(o.status)}) ${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success god" data-id="${esc(o.id)}" data-ok="1">Approve</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger god" data-id="${esc(o.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>Gift ဈေးနှုန်း &amp; စက္ကန့်ကြာချိန်</strong>${cat.map((g, i) => `<div style="display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:6px;margin-top:5px;font-size:12px;"><span>${esc(g.labelMy || g.name)}</span><input class="v52-input gp" data-i="${i}" type="number" value="${g.priceMmk}"/><input class="v52-input gd" data-i="${i}" type="number" value="${g.durationSec || 6}"/></div>`).join('')}<button type="button" id="gSv" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">Gift Catalog သိမ်း</button></div>`;
      pFin.querySelectorAll('.exd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/exchanges/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV52Admin(); }; });
      pFin.querySelectorAll('.wdd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/withdrawals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV52Admin(); }; });
      pFin.querySelectorAll('.god').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV52Admin(); }; });
      pFin.querySelector('#gSv').onclick = async () => { const nc = cat.map((g, i) => ({ ...g, priceMmk: Number(pFin.querySelector(`.gp[data-i="${i}"]`)?.value || g.priceMmk), durationSec: Number(pFin.querySelector(`.gd[data-i="${i}"]`)?.value || g.durationSec) })); await origFetch('/api/v52/admin/gifts/config', { method: 'POST', headers: hdr(), body: JSON.stringify({ giftCatalog: nc }) }); admToast('Saved'); loadV52Admin(); };
    }

    const pRep = document.getElementById('panel-v52-reports');
    if (pRep) {
      const reps = st.reports || [], apls = st.appeals || [];
      pRep.innerHTML = `<div class="v52-card"><strong>တိုင်ကြားမှုများ (${reps.length})</strong>${reps.map((r) => `<div style="padding:9px;margin-top:7px;border-radius:10px;background:#070C17;font-size:12px;"><strong>[${esc(r.category)}]</strong> ${esc(r.reporterName)} → <strong style="color:#FCA5A5;">${esc(r.targetName)}</strong> (${esc(r.status)})<div style="color:#FDE047;">"${esc(r.customText)}"</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;"><select class="v52-select rh" data-id="${esc(r.id)}" style="width:auto;padding:5px 8px;font-size:11.5px;"><option value="24">24h</option><option value="72">3d</option><option value="168">7d</option><option value="720">30d</option></select><button type="button" class="v52-btn v52-btn-sm v52-btn-gold ra" data-id="${esc(r.id)}" data-a="temp_ban">ယာယီ Ban</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger ra" data-id="${esc(r.id)}" data-a="ban_target">အပြီး Ban</button><button type="button" class="v52-btn v52-btn-sm ra" data-id="${esc(r.id)}" data-a="stop_live">Live ရပ်</button></div></div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>အယူခံစာများ (${apls.length})</strong>${apls.map((a) => `<div style="padding:9px;margin-top:7px;border-radius:10px;background:#070C17;font-size:12px;"><strong>${esc(a.accountId)}</strong> (${esc(a.status)}) — ${esc(a.message)} ${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success ad" data-id="${esc(a.id)}" data-ok="1">Unban</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger ad" data-id="${esc(a.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>`;
      pRep.querySelectorAll('.ra').forEach((b) => { b.onclick = async () => { const hrs = b.dataset.a === 'temp_ban' ? Number(pRep.querySelector(`.rh[data-id="${b.dataset.id}"]`)?.value || 24) : 0; await origFetch(`/api/v52/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a, tempHours: hrs }) }); admToast('Done'); loadV52Admin(); }; });
      pRep.querySelectorAll('.ad').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Done'); loadV52Admin(); }; });
    }

    const pPm = document.getElementById('panel-v52-perms');
    if (pPm) {
      const checks = [
        ['creatorRewardEnabled',       'View & Like အလိုက် Creator ပိုက်ဆံပေးစနစ်'],
        ['videoUploadsEnabled',        'YouTube Style Video & Highlight တင်ခွင့်'],
        ['requireLinkedShopForLive',   'TIVO SHOP ချိတ်မှ Live လွှင့်ခွင့်ပြုမည်'],
        ['blueMarkTrialEnabled',       'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံး ခွင့်ပြုမည်'],
        ['blueMarkPromoBannerEnabled', 'Blue Mark ၁ လ အခမဲ့ ကြော်ငြာ UI ပြသမည်'],
        ['blueMarkRequireNameMatch',   'Blue Mark — အကောင့်အမည် တိုက်စစ်မည်'],
        ['blueMarkRequireFaceScan',    'Blue Mark — မျက်နှာစကန် အစစ် စစ်မည်'],
        ['giftExchangeEnabled',        'Studio ဝင်ငွေ → TIVO SHOP Wallet လဲခွင့်'],
        ['shopBankWithdrawEnabled',    'TIVO SHOP Wallet → ကိုယ်ပိုင်ဘဏ် ငွေထုတ်ခွင့်'],
        ['diamondUcGiftsEnabled',      'Streamer Game ID စိန်/UC လက်ဆောင်စနစ်'],
        ['aiVoiceEnabled',             'Live AI Voice အသံဖတ်ပြစနစ်'],
        ['adsEnabled',                 'Google 2-Stage ကြော်ငြာစနစ်'],
      ];
      pPm.innerHTML = `<div class="v52-card"><strong style="font-size:15px;">Master ခွင့်ပြုချက်နှင့် View/Like ဝင်ငွေနှုန်းထားများ</strong>
        <div class="v52-perm-grid" style="margin-top:10px;">${checks.map(([k, lbl]) => `<label class="v52-perm-item"><span>${lbl}</span><input type="checkbox" data-pk="${k}" ${p[k] ? 'checked' : ''} style="width:18px;height:18px;"/></label>`).join('')}</div>
        <div class="v52-grid-2" style="margin-top:10px;">
          <div><label class="v52-lbl">1K Views (MMK)</label><input id="pmRv" type="number" class="v52-input" value="${Number(p.rewardMmkPer1kViews ?? 1500)}"/></div>
          <div><label class="v52-lbl">100 Likes (MMK)</label><input id="pmRl" type="number" class="v52-input" value="${Number(p.rewardMmkPer100Likes ?? 500)}"/></div>
          <div><label class="v52-lbl">Blue Mark ဈေး (MMK)</label><input id="pmBPr" type="number" class="v52-input" value="${Number(p.blueMarkPaidPriceMmk || 15000)}"/></div>
          <div><label class="v52-lbl">Gift လဲနှုန်း (%)</label><input id="pmGR" type="number" class="v52-input" value="${Number(p.giftExchangeRatePercent ?? 90)}"/></div>
          <div><label class="v52-lbl">ဘဏ်ထုတ် အနည်းဆုံး</label><input id="pmWMin" type="number" class="v52-input" value="${Number(p.withdrawMinMmk || 10000)}"/></div>
          <div><label class="v52-lbl">ဘဏ်ထုတ် ဝန်ဆောင်ခ (%)</label><input id="pmWFee" type="number" class="v52-input" value="${Number(p.withdrawFeePercent ?? 5)}"/></div>
        </div>
        <button type="button" id="pmSave" class="v52-btn v52-btn-primary" style="margin-top:12px;">Master ခွင့်ပြုချက်များ သိမ်းမည်</button>
      </div>`;
      pPm.querySelector('#pmSave').onclick = async () => {
        const body = { rewardMmkPer1kViews: Number(pPm.querySelector('#pmRv').value || 1500), rewardMmkPer100Likes: Number(pPm.querySelector('#pmRl').value || 500), blueMarkPaidPriceMmk: Number(pPm.querySelector('#pmBPr').value || 15000), giftExchangeRatePercent: Number(pPm.querySelector('#pmGR').value || 90), withdrawMinMmk: Number(pPm.querySelector('#pmWMin').value || 10000), withdrawFeePercent: Number(pPm.querySelector('#pmWFee').value || 5) };
        pPm.querySelectorAll('[data-pk]').forEach((c) => { body[c.dataset.pk] = c.checked; });
        await origFetch('/api/v52/admin/permissions', { method: 'POST', headers: hdr(), body: JSON.stringify(body) });
        admToast('Master ခွင့်ပြုချက်များ သိမ်းပြီး'); loadV52Admin();
      };
    }

    const pGeo = document.getElementById('panel-v52-geo');
    if (pGeo) {
      const g = st.geoRules || {}, sel = new Set((g.countries || []).map((x) => x.toUpperCase()));
      pGeo.innerHTML = `<div class="v52-card"><strong style="font-size:15px;">နိုင်ငံ / ဒေသ ဘန်းစနစ် (HTTP 451 + Socket.IO)</strong>
        <div class="v52-grid-2" style="margin-top:10px;"><label><input type="checkbox" id="geEn" ${g.enabled ? 'checked' : ''}/> Geo-Block ဖွင့်မည်</label><select id="geMd" class="v52-select"><option value="blacklist" ${g.mode !== 'whitelist' ? 'selected' : ''}>Blacklist (ရွေးထားသောနိုင်ငံ ပိတ်)</option><option value="whitelist" ${g.mode === 'whitelist' ? 'selected' : ''}>Whitelist (ရွေးထားသောနိုင်ငံသာ ဖွင့်)</option></select></div>
        <div id="geCh" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;">${COUNTRIES.map((c) => `<button type="button" class="v52-chip ${sel.has(c) ? 'active' : ''}" data-cc="${c}">${c}</button>`).join('')}</div>
        <div class="v52-grid-2"><input id="geC" class="v52-input" value="${esc((g.countries || []).join(', '))}" placeholder="Country ISO e.g. TH, CN"/><input id="geR" class="v52-input" value="${esc((g.regions || []).join(', '))}" placeholder="Region/City"/></div>
        <div class="v52-grid-2" style="margin-top:8px;"><input id="geI" class="v52-input" value="${esc((g.blockedIps || []).join(', '))}" placeholder="Blocked IP/CIDR"/><input id="geA" class="v52-input" value="${esc((g.allowlistIps || []).join(', '))}" placeholder="Admin Allowlist IP"/></div>
        <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" id="geSv" class="v52-btn v52-btn-danger v52-btn-sm">Geo Policy သိမ်း</button><input id="geTC" class="v52-input" style="max-width:120px;" placeholder="Test TH"/><button type="button" id="geTB" class="v52-btn v52-btn-primary v52-btn-sm">Dry-Run စစ်</button></div>
        <div id="geTO" style="margin-top:8px;font-size:12px;"></div>
      </div>`;
      pGeo.querySelectorAll('#geCh [data-cc]').forEach((b) => { b.onclick = () => { b.classList.toggle('active'); pGeo.querySelector('#geC').value = [...pGeo.querySelectorAll('#geCh .active')].map((x) => x.dataset.cc).join(', '); }; });
      pGeo.querySelector('#geSv').onclick = async () => { await origFetch('/api/v52/admin/geo', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: pGeo.querySelector('#geEn').checked, mode: pGeo.querySelector('#geMd').value, countries: pGeo.querySelector('#geC').value, regions: pGeo.querySelector('#geR').value, blockedIps: pGeo.querySelector('#geI').value, allowlistIps: pGeo.querySelector('#geA').value }) }); admToast('Geo Policy သိမ်းပြီး'); loadV52Admin(); };
      pGeo.querySelector('#geTB').onclick = async () => { const d = await (await origFetch(`/api/v52/admin/geo/test?country=${encodeURIComponent(pGeo.querySelector('#geTC').value.trim())}`, { headers: hdr() })).json(); if (d.ok) pGeo.querySelector('#geTO').innerHTML = `IP: <strong>${esc(d.liveGeo.ip)} (${esc(d.liveGeo.country || 'N/A')})</strong> • <strong style="color:${d.verdict.blocked ? '#FCA5A5' : '#6EE7B7'};">${d.verdict.blocked ? 'BLOCKED (451)' : 'ALLOWED'}</strong>`; };
    }

    const pTh = document.getElementById('panel-v52-theme');
    if (pTh) {
      const tc = st.themeConfig || {}, cat = data.themeCatalog || [], act = data.activeTheme || {};
      pTh.innerHTML = `<div class="v52-card"><strong style="font-size:15px;">၁၂ ရာသီနှင့် ပွဲတော်နေ့ရက် UI ဒီဇိုင်း</strong>
        <div style="font-size:12px;color:#38BDF8;margin:8px 0;">လက်ရှိ Theme: <strong>${esc(act.nameMy || act.id)}</strong> (${esc(act.mode)})</div>
        <select id="thSel" class="v52-select" style="margin:8px 0;"><option value="auto" ${tc.override === 'auto' ? 'selected' : ''}>Auto Calendar (၁၂ ရာသီ အလိုအလျောက်)</option>${cat.map((c) => `<option value="${esc(c.id)}" ${tc.override === c.id ? 'selected' : ''}>${esc(c.badge)} — ${esc(c.nameMy)}</option>`).join('')}</select>
        <button type="button" id="thSv" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:6px;">Seasonal UI သိမ်းမည်</button>
      </div>`;
      pTh.querySelector('#thSv').onclick = async () => { await origFetch('/api/v52/admin/theme', { method: 'POST', headers: hdr(), body: JSON.stringify({ override: pTh.querySelector('#thSel').value, enableSeasonalButtons: true }) }); admToast('Seasonal UI ပြောင်းပြီး'); loadV52Admin(); };
    }
  }
})();
