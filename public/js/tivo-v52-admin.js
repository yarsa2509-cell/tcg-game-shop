(function () {
  'use strict';

  document.body.classList.add('v52-admin-page');
  const CURRENT_VER = '65.0.0';
  let memPin = '', data = null, activePermTab = 'live';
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
  const admToast = (msg, ok = true) => {
    document.querySelector('.v52-toast')?.remove();
    const d = document.createElement('div'); d.className = `v52-toast ${ok ? '' : 'err'}`;
    d.innerHTML = `<span class="v52-toast-dot"></span><span style="white-space:nowrap;">${esc(msg)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  };

  const ICONS = {
    'v52-notifs':   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    'v52-updates':  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    'v52-perms':    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    'v52-bluemark': '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>',
    'v52-finance':  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    'v52-reports':  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
    'v52-theme':    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/></svg>',
  };

  // 7 DEDICATED CLEAN SCREENS WITH PROPER MULTI-WORKSPACE TAGS
  const TABS = [
    ['v52-notifs',   'နိုတီပို့ & သတိပေးချက်',  'shop,studio,global'],
    ['v52-updates',  'အပ်ဒိတ် ထုတ်ပြန်ရန်',      'shop,studio,global'],
    ['v52-perms',    'စနစ် ခွင့်ပြုချက်များ',     'shop,studio,global'],
    ['v52-bluemark', 'Blue Mark (Face Scan)',   'shop,studio,global'],
    ['v52-finance',  'Gift/View လဲ & ဘဏ်ထုတ်', 'studio'],
    ['v52-reports',  'တိုင်ကြားမှု & အယူခံ',    'shop,studio,global'],
    ['v52-theme',    '၁၂ ရာသီ/ပွဲတော် UI',     'global'],
  ];

  const getPanelParent = () => document.getElementById('panel-overview')?.parentElement || document.querySelector('.admin-content, .adm-content, .admin-main, .adm-main, main') || document.body;
  function getAllPanels() {
    const s = new Set(), p = getPanelParent();
    Array.from(p.children).forEach((el) => { if ((el.id && el.id.startsWith('panel-')) || el.matches('section, .adm-panel, .admin-panel')) s.add(el); });
    document.querySelectorAll('[id^="panel-"], .adm-panel, .admin-panel').forEach((el) => s.add(el));
    return Array.from(s);
  }
  function closeDrawer() {
    document.querySelectorAll('.admin-sidebar, #admSidebar, aside').forEach((s) => s.classList.remove('open', 'show', 'active'));
    document.querySelectorAll('#admBackdrop, .adm-backdrop, .sidebar-backdrop').forEach((b) => { b.classList.remove('open', 'show', 'active'); if (getComputedStyle(b).position === 'fixed') b.style.display = 'none'; });
  }
  function activatePanel(pid) {
    const target = document.getElementById(`panel-${pid}`);
    document.querySelectorAll('.adm-nav-btn, .v52-side-btn, [data-panel]').forEach((b) => b.classList.toggle('active', (b.dataset.panel || '') === pid));
    getAllPanels().forEach((el) => {
      if (el === target) { el.classList.add('active'); el.style.setProperty('display', 'block', 'important'); }
      else { el.classList.remove('active'); el.style.setProperty('display', 'none', 'important'); }
    });
    closeDrawer(); window.scrollTo({ top: 0, behavior: 'instant' });
    if (pid.startsWith('v52-') || pid === 'ads') { if (data) renderAll(); loadV52Admin(); }
  }

  function applyWorkspaceFilter(ws) {
    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
    if (!sidebar) return;
    sidebar.querySelectorAll('.v52-side-btn').forEach((b) => {
      const tags = (b.getAttribute('data-ws') || 'global').split(',');
      b.style.display = (ws === 'all' || tags.includes(ws)) ? 'flex' : 'none';
    });
  }

  function mountNativeAdmin() {
    document.querySelectorAll('#v51SidebarGrp, #v51AdmQuickbar, #v50SidebarGrp, #v50AdmQuickbar, #v48NativeSidebarGroup').forEach((el) => el.remove());
    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside'), parent = getPanelParent();
    if (!sidebar || !parent) return;

    const topBar = document.querySelector('.adm-topbar, header');
    if (topBar && !document.getElementById('v65AdmBellBtn')) {
      document.getElementById('v63AdmBellBtn')?.remove();
      const bell = document.createElement('button');
      bell.type = 'button'; bell.id = 'v65AdmBellBtn'; bell.className = 'v52-btn v52-btn-sm';
      bell.style.cssText = 'position:relative;min-height:34px;padding:5px 10px;';
      bell.innerHTML = `${ICONS['v52-notifs']}<span id="v65AdmBellCnt" class="v52-pill v52-pill-red" style="display:none;margin-left:3px;">0</span>`;
      bell.onclick = () => { window.TIVO_V65?.requestOsNotifPermission?.(); activatePanel('v52-notifs'); };
      const rightAnchor = topBar.querySelector('#admLockTopBtn');
      if (rightAnchor && rightAnchor.parentElement) rightAnchor.parentElement.insertBefore(bell, rightAnchor);
      else topBar.appendChild(bell);
    }

    sidebar.querySelectorAll('[data-ws-filter], .ws-tab, .adm-ws-btn').forEach((wBtn) => {
      if (wBtn.dataset.v64Ws) return;
      wBtn.dataset.v64Ws = '1';
      wBtn.addEventListener('click', () => {
        const tx = (wBtn.textContent || '').toLowerCase();
        const ws = tx.includes('shop') ? 'shop' : tx.includes('studio') ? 'studio' : tx.includes('global') ? 'global' : 'all';
        setTimeout(() => applyWorkspaceFilter(ws), 20);
      });
    });

    const seen = new Set();
    sidebar.querySelectorAll('button[data-panel], .adm-nav-btn').forEach((b) => {
      const pid = String(b.dataset.panel || '');
      if (!pid || b.classList.contains('v52-side-btn')) return;
      if (seen.has(pid) || /^v(?:48|50|51)-/.test(pid) || pid === 'updates') { b.remove(); return; }
      seen.add(pid);
      if (/အပ်ဒိတ်နှင့် Backup/i.test(b.textContent || '')) b.innerHTML = b.innerHTML.replace(/အပ်ဒိတ်နှင့် Backup/gi, 'TIVO AI & Backup');
      if (!b.dataset.v52Bound) { b.dataset.v52Bound = '1'; b.addEventListener('click', () => setTimeout(() => { activatePanel(pid); if (pid === 'ads') renderAds(); }, 20)); }
    });

    sidebar.querySelectorAll('.v52-side-btn, #v52SidebarGrp').forEach((el) => el.remove());
    const grp = document.createElement('div'); grp.id = 'v52SidebarGrp'; grp.className = 'v52-side-grp';
    grp.innerHTML = `<div class="v52-side-hdr">MASTER CONTROLS</div>` + TABS.map(([id, lbl, ws]) => `<button type="button" class="v52-side-btn" data-panel="${id}" data-ws="${ws}"><span class="v52-side-left">${ICONS[id] || ''}<span>${lbl}</span></span><span id="bd-${id}" class="v52-pill v52-pill-red" style="display:none;">0</span></button>`).join('');
    const lock = sidebar.querySelector('#admLockSideBtn')?.parentElement;
    if (lock && lock.parentElement === sidebar) sidebar.insertBefore(grp, lock); else sidebar.appendChild(grp);
    grp.querySelectorAll('.v52-side-btn').forEach((btn) => { btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); activatePanel(btn.dataset.panel); }; });
    if (typeof window._v65UnifySidebar === 'function') window._v65UnifySidebar();

    for (const [id, lbl] of TABS) {
      let sec = document.getElementById(`panel-${id}`);
      if (!sec) { sec = document.createElement('section'); sec.id = `panel-${id}`; sec.style.setProperty('display', 'none', 'important'); sec.innerHTML = `<div class="v52-card"><strong>${esc(lbl)}</strong></div>`; parent.appendChild(sec); }
      else if (sec.parentElement !== parent) parent.appendChild(sec);
    }

    if (typeof io === 'function' && !window._v52AdmSock) {
      window._v52AdmSock = true;
      try {
        const s = io();
        s.on('admin:v52-alert', (al) => {
          if (!memPin || !al) return;
          window.TIVO_V65?.playNotifChime?.();
          window.TIVO_V65?.sendOsNotification?.(al.title || 'TIVO Alert', al.detail || '', '/admin.html');
          admToast(al.title || 'New Alert', al.severity !== 'danger');
          loadV52Admin();
        });
      } catch (_) {}
    }
  }

  async function loadV52Admin() {
    if (!memPin) return;
    try {
      const r = await origFetch('/api/v52/admin/state', { headers: hdr(), cache: 'no-store' });
      const d = await r.json(); if (!r.ok || !d.ok) return;
      data = d; const c = d.counts || {};
      const sb = (id, n) => { const el = document.getElementById(`bd-${id}`); if (el) { el.textContent = String(n || 0); el.style.display = n > 0 ? 'inline-flex' : 'none'; } };
      sb('v52-notifs', c.unreadAlerts);
      sb('v52-bluemark', c.pendingBlueMarks);
      sb('v52-finance', (c.pendingExchanges || 0) + (c.pendingWithdrawals || 0) + (c.pendingGiftSlips || 0));
      sb('v52-reports', (c.openReports || 0) + (c.pendingAppeals || 0));
      const bellCnt = document.getElementById('v65AdmBellCnt');
      if (bellCnt) { bellCnt.textContent = String(c.unreadAlerts || 0); bellCnt.style.display = (c.unreadAlerts || 0) > 0 ? 'inline-flex' : 'none'; }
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
    host.querySelector('#aSv').onclick = async () => { await origFetch('/api/v52/admin/ads/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: host.querySelector('#aEn').checked, autoShowInstallCardOnEnd: host.querySelector('#aEnd').checked, dailyLimit: Number(host.querySelector('#aCap').value || 2) }) }); admToast('သိမ်းဆည်းပြီးပါပြီ'); loadV52Admin(); };
    const up = (f, sel, pf) => { if (!f) return; const r = new FileReader(); r.onload = async () => { const d = await (await origFetch('/api/v52/admin/upload', { method: 'POST', headers: hdr(), body: JSON.stringify({ dataUrl: r.result, prefix: pf }) })).json(); if (d.ok) { host.querySelector(sel).value = d.url; admToast('Upload အောင်မြင်ပါသည်'); } }; r.readAsDataURL(f); };
    host.querySelector('#aUm').onchange = (e) => up(e.target.files?.[0], '#aMu', 'ad-m'); host.querySelector('#aUf').onchange = (e) => up(e.target.files?.[0], '#aFu', 'ad-f');
    host.querySelector('#aAdd').onclick = async () => { const d = await (await origFetch('/api/v52/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify({ platform: host.querySelector('#aPl').value, surface: host.querySelector('#aSf').value, mediaType: host.querySelector('#aMt').value, title: host.querySelector('#aTi').value.trim(), subtitle: host.querySelector('#aSb').value.trim(), skipSeconds: Number(host.querySelector('#aSc').value || 5), mediaUrl: host.querySelector('#aMu').value.trim(), fileUrl: host.querySelector('#aFu').value.trim(), ctaUrl: host.querySelector('#aCu').value.trim() }) })).json(); if (d.ok) { admToast('Campaign ထည့်ပြီးပါပြီ'); loadV52Admin(); } };
    host.querySelectorAll('.adel').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: hdr() }); loadV52Admin(); }; });
  }

  function renderAll() {
    if (!data) return;
    const st = data.state, p = st.adminPermissions || {};
    renderAds();

    // SCREEN 1: UNIFIED NOTIFICATION BROADCAST + REAL-TIME ALERTS + UNIFIED SLIP LEDGER
    const pNf = document.getElementById('panel-v52-notifs');
    if (pNf) {
      const al = st.adminAlerts || [];
      pNf.innerHTML = `<div class="v52-card" style="border-color:rgba(56,189,248,0.38);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <strong style="font-size:15px;">User နှင့် Studio သို့ နိုတီ တိုက်ရိုက်ပို့မည် (Real-Time + OS Push)</strong>
          <button type="button" id="nfAskOs" class="v52-btn v52-btn-sm">ဖုန်းနိုတီ ဖွင့်မည်</button>
        </div>
        <div class="v52-grid-2">
          <select id="nfTarget" class="v52-select"><option value="all">TIVO SHOP + TIVO STUDIO (၂ ခုလုံး)</option><option value="shop">TIVO SHOP Users သီးသန့်</option><option value="studio">TIVO STUDIO Creators သီးသန့်</option></select>
          <select id="nfSev" class="v52-select"><option value="info">သတင်းအချက်အလက် (Info)</option><option value="success">အောင်မြင်မှု / ပရိုမိုးရှင်း</option><option value="danger">အရေးကြီး သတိပေးချက်</option></select>
          <input id="nfTitle" class="v52-input" placeholder="နိုတီ ခေါင်းစဉ် *"/>
          <input id="nfUserId" class="v52-input" placeholder="သီးသန့်ပို့လိုလျှင် TV-ID / ST-ID (Optional)"/>
        </div>
        <textarea id="nfMsg" class="v52-textarea" rows="2" style="margin-top:8px;" placeholder="User နှင့် Studio နိုတီခေါင်းလောင်းတွင် ပေါ်စေလိုသော စာသား *"></textarea>
        <button type="button" id="nfSendBtn" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">နိုတီ ချက်ချင်းပေးပို့မည်</button>
      </div>
      <div class="v52-card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>Real-Time စနစ်သတိပေးချက်များ (${al.length})</strong><button type="button" id="rdAll" class="v52-btn v52-btn-sm">အားလုံးဖတ်ပြီးမှတ်</button></div>
        <div style="max-height:220px;overflow-y:auto;">${al.slice(0, 30).map((a) => `<div style="padding:7px 9px;margin-bottom:5px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(a.title)}</strong> ${!a.read ? '<span class="v52-pill v52-pill-red">NEW</span>' : ''}<div style="color:#94A3B8;margin-top:2px;">${esc(a.detail)}</div></div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">သတိပေးချက် မရှိသေးပါ။</div>'}</div>
      </div>
      `;
      pNf.querySelector('#nfAskOs').onclick = async () => { const ok = await window.TIVO_V65?.requestOsNotifPermission?.(); admToast(ok ? 'ဖုန်းနိုတီ ဖွင့်ပြီးပါပြီ' : 'Browser တွင် Notification ခွင့်ပြုပါ', ok); };
      pNf.querySelector('#rdAll').onclick = async () => { await origFetch('/api/v52/admin/alerts/read-all', { method: 'POST', headers: hdr() }); loadV52Admin(); };
      pNf.querySelector('#nfSendBtn').onclick = async () => {
        const title = pNf.querySelector('#nfTitle').value.trim(), message = pNf.querySelector('#nfMsg').value.trim();
        if (!title || !message) return admToast('ခေါင်းစဉ်နှင့် စာသား အပြည့်အစုံ ရေးပါ', false);
        const d = await (await origFetch('/api/v52/admin/notifications/broadcast', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetPlatform: pNf.querySelector('#nfTarget').value, severity: pNf.querySelector('#nfSev').value, targetActorId: pNf.querySelector('#nfUserId').value.trim(), title, message }) })).json();
        if (d.ok) { admToast('နိုတီ ချက်ချင်းပေးပို့ပြီးပါပြီ'); pNf.querySelector('#nfTitle').value = ''; pNf.querySelector('#nfMsg').value = ''; } else admToast(d.error || 'Error', false);
      };
    }

    // SCREEN 2: DEDICATED MANUAL UPDATE PUBLISHER (ZERO AUTO-RELOAD!)
    const pUp = document.getElementById('panel-v52-updates');
    if (pUp) {
      const rel = st.manualReleases || { shop: { enabled: false, latestVersion: CURRENT_VER, notes: '' }, studio: { enabled: false, latestVersion: CURRENT_VER, notes: '' } };
      pUp.innerHTML = `<div class="v52-card" style="border-color:rgba(56,189,248,0.42);">
        <strong style="font-size:15.5px;display:block;margin-bottom:6px;">တရားဝင် အပ်ဒိတ် ထုတ်ပြန်ရန် (Auto-Update ပိတ်ထားပြီး)</strong>
        <div style="font-size:12.5px;color:#94A3B8;margin-bottom:12px;">ဤနေရာမှ ဖွင့်၍ ထုတ်ပြန်လိုက်သည်နှင့် TIVO SHOP နှင့် TIVO STUDIO တွင် အပ်ဒိတ် UI Card + နိုတီ ချက်ချင်းပေါ်လာမည် (အော်တို Refresh မလုပ်ဘဲ အသုံးပြုသူနှိပ်မှ သွင်းမည်)။</div>
        <div class="v52-grid-2">
          <div style="padding:12px;border-radius:12px;background:#070C17;border:1px solid ${rel.shop?.enabled ? 'rgba(16,185,129,0.5)' : 'rgba(148,163,184,0.18)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="color:#38BDF8;">TIVO SHOP Update</strong><span class="v52-pill ${rel.shop?.enabled ? 'v52-pill-green' : ''}">${rel.shop?.enabled ? 'PUBLISHED' : 'OFF'}</span></div>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:8px;cursor:pointer;"><input type="checkbox" id="relShEn" ${rel.shop?.enabled ? 'checked' : ''} style="width:18px;height:18px;"/> Shop Update ခွင့်ပြုဖွင့်မည်</label>
            <div style="display:flex;gap:6px;"><input id="relShVer" class="v52-input" value="${esc(rel.shop?.latestVersion || CURRENT_VER)}"/><button type="button" id="relShBump" class="v52-btn v52-btn-sm">+0.1</button></div>
            <textarea id="relShNote" class="v52-textarea" rows="2" style="margin-top:7px;" placeholder="ပြင်ဆင်ထားသော အချက်များ...">${esc(rel.shop?.notes || '')}</textarea>
          </div>
          <div style="padding:12px;border-radius:12px;background:#070C17;border:1px solid ${rel.studio?.enabled ? 'rgba(16,185,129,0.5)' : 'rgba(148,163,184,0.18)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="color:#38BDF8;">TIVO STUDIO Update</strong><span class="v52-pill ${rel.studio?.enabled ? 'v52-pill-green' : ''}">${rel.studio?.enabled ? 'PUBLISHED' : 'OFF'}</span></div>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:8px;cursor:pointer;"><input type="checkbox" id="relStEn" ${rel.studio?.enabled ? 'checked' : ''} style="width:18px;height:18px;"/> Studio Update ခွင့်ပြုဖွင့်မည်</label>
            <div style="display:flex;gap:6px;"><input id="relStVer" class="v52-input" value="${esc(rel.studio?.latestVersion || CURRENT_VER)}"/><button type="button" id="relStBump" class="v52-btn v52-btn-sm">+0.1</button></div>
            <textarea id="relStNote" class="v52-textarea" rows="2" style="margin-top:7px;" placeholder="ပြင်ဆင်ထားသော အချက်များ...">${esc(rel.studio?.notes || '')}</textarea>
          </div>
        </div>
        <button type="button" id="relSaveBtn" class="v52-btn v52-btn-primary" style="margin-top:12px;">အပ်ဒိတ် ထုတ်ပြန်ပြီး နိုတီပို့မည်</button>
      </div>`;
      const bump = (inp) => { const ps = String(inp.value || CURRENT_VER).split('.').map(Number); ps[2] = (ps[2] || 0) + 1; inp.value = `${ps[0] || 65}.${ps[1] || 0}.${ps[2]}`; };
      pUp.querySelector('#relShBump').onclick = () => bump(pUp.querySelector('#relShVer'));
      pUp.querySelector('#relStBump').onclick = () => bump(pUp.querySelector('#relStVer'));
      pUp.querySelector('#relSaveBtn').onclick = async () => {
        const body = {
          shop: { enabled: pUp.querySelector('#relShEn').checked, latestVersion: pUp.querySelector('#relShVer').value.trim() || CURRENT_VER, notes: pUp.querySelector('#relShNote').value.trim(), apkUrl: '/api/v48/download-shop-apk' },
          studio: { enabled: pUp.querySelector('#relStEn').checked, latestVersion: pUp.querySelector('#relStVer').value.trim() || CURRENT_VER, notes: pUp.querySelector('#relStNote').value.trim(), apkUrl: '/api/v48/download-studio-apk' },
        };
        const d = await (await origFetch('/api/v52/admin/release-info', { method: 'POST', headers: hdr(), body: JSON.stringify(body) })).json();
        if (d.ok) { admToast('အပ်ဒိတ် ထုတ်ပြန်ပြီးပါပြီ'); loadV52Admin(); } else admToast(d.error || 'Error', false);
      };
    }

    // SCREEN 3: DEDICATED PERMISSIONS (3 CLEAN SUB-TABS)
    const pPm = document.getElementById('panel-v52-perms');
    if (pPm) {
      const groups = {
        live: [
          ['liveStreamingEnabled', 'TIVO STUDIO Live ထုတ်လွှင့်ခွင့် ဖွင့်မည်'],
          ['requireLinkedShopForLive', 'TIVO SHOP ချိတ်မှ Live လွှင့်ခွင့်ပြုမည်'],
          ['videoUploadsEnabled', 'YouTube Style Video & Highlight တင်ခွင့်'],
          ['creatorRewardEnabled', 'View & Like အလိုက် Creator ပိုက်ဆံပေးစနစ်'],
          ['diamondUcGiftsEnabled', 'Streamer Game ID စိန်/UC လက်ဆောင်စနစ်'],
          ['aiVoiceEnabled', 'Live AI Voice အသံဖတ်ပြစနစ်'],
          ['adsEnabled', 'Google 2-Stage ကြော်ငြာစနစ်'],
        ],
        bluemark: [
          ['blueMarkTrialEnabled', 'Blue Mark ၁ လ အခမဲ့ အစမ်းသုံး ခွင့်ပြုမည်'],
          ['blueMarkPromoBannerEnabled', 'Blue Mark ၁ လ အခမဲ့ ကြော်ငြာ Banner ပြသမည်'],
          ['blueMarkPaidRenewalEnabled', 'Blue Mark ငွေချေသက်တမ်းတိုး ခွင့်ပြုမည်'],
          ['blueMarkRequireNameMatch', 'Blue Mark — အကောင့်အမည် တိုက်စစ်မည်'],
          ['blueMarkRequireFaceScan', 'Blue Mark — မျက်နှာစကန် အစစ် စစ်မည်'],
          ['blueMarkRequireSecurityPin', 'Blue Mark — ၆ လုံး Security PIN မဖြစ်မနေထည့်မည်'],
          ['blueMarkAutoApproveTrial', 'Blue Mark ၁ လ အခမဲ့ကို Auto-Approve လုပ်မည်'],
        ],
        finance: [
          ['giftExchangeEnabled', 'Studio ဝင်ငွေ → TIVO SHOP Wallet လဲခွင့်'],
          ['giftExchangeAutoApprove', 'Studio ဝင်ငွေလဲလှယ်မှု Auto-Approve လုပ်မည်'],
          ['shopBankWithdrawEnabled', 'TIVO SHOP Wallet → ကိုယ်ပိုင်ဘဏ် ငွေထုတ်ခွင့်'],
          ['reportsEnabled', 'User တိုင်ကြားမှုစနစ် ဖွင့်မည်'],
          ['appealsEnabled', 'အကောင့်ပိတ် အယူခံတင်ခွင့် ဖွင့်မည်'],
        ],
      };
      pPm.innerHTML = `<div class="v52-card">
        <strong style="font-size:15px;display:block;margin-bottom:10px;">စနစ် ခွင့်ပြုချက်များနှင့် နှုန်းထားများ</strong>
        <div class="v52-tab-row v63-scroll-tabs">
          <button type="button" class="v52-tab-btn ${activePermTab === 'live' ? 'active' : ''}" data-pt="live">Live &amp; Creator</button>
          <button type="button" class="v52-tab-btn ${activePermTab === 'bluemark' ? 'active' : ''}" data-pt="bluemark">Blue Mark</button>
          <button type="button" class="v52-tab-btn ${activePermTab === 'finance' ? 'active' : ''}" data-pt="finance">Finance &amp; Safety</button>
        </div>
        <div class="v52-perm-grid">${(groups[activePermTab] || groups.live).map(([k, lbl]) => `<label class="v52-perm-item"><span>${lbl}</span><input type="checkbox" data-pk="${k}" ${p[k] ? 'checked' : ''} style="width:18px;height:18px;"/></label>`).join('')}</div>
        <div class="v52-grid-2" style="margin-top:12px;">
          ${activePermTab === 'live' ? `<div><label class="v52-lbl">1K Views (MMK)</label><input id="pmRv" type="number" class="v52-input" value="${Number(p.rewardMmkPer1kViews ?? 1500)}"/></div><div><label class="v52-lbl">100 Likes (MMK)</label><input id="pmRl" type="number" class="v52-input" value="${Number(p.rewardMmkPer100Likes ?? 500)}"/></div>` : ''}
          ${activePermTab === 'bluemark' ? `<div><label class="v52-lbl">Min Age</label><input id="pmAge" type="number" class="v52-input" value="${Number(p.blueMarkMinAge ?? 16)}"/></div><div><label class="v52-lbl">Trial Days</label><input id="pmTD" type="number" class="v52-input" value="${Number(p.blueMarkTrialDays ?? 30)}"/></div><div><label class="v52-lbl">Renewal Price (MMK)</label><input id="pmBPr" type="number" class="v52-input" value="${Number(p.blueMarkPaidPriceMmk ?? 15000)}"/></div><div><label class="v52-lbl">Paid Days</label><input id="pmPD" type="number" class="v52-input" value="${Number(p.blueMarkPaidDays ?? 30)}"/></div>` : ''}
          ${activePermTab === 'finance' ? `<div><label class="v52-lbl">Gift → SHOP Wallet (%)</label><input id="pmGR" type="number" class="v52-input" value="${Number(p.giftExchangeRatePercent ?? 90)}"/></div><div><label class="v52-lbl">Gift Min (MMK)</label><input id="pmGM" type="number" class="v52-input" value="${Number(p.giftExchangeMinMmk ?? 1000)}"/></div><div><label class="v52-lbl">Withdraw Min (MMK)</label><input id="pmWMin" type="number" class="v52-input" value="${Number(p.withdrawMinMmk ?? 10000)}"/></div><div><label class="v52-lbl">Daily Max (MMK)</label><input id="pmWMax" type="number" class="v52-input" value="${Number(p.withdrawMaxDailyMmk ?? 500000)}"/></div><div><label class="v52-lbl">Withdraw Fee (%)</label><input id="pmWFee" type="number" class="v52-input" value="${Number(p.withdrawFeePercent ?? 5)}"/></div>` : ''}
        </div>
        <button type="button" id="pmSave" class="v52-btn v52-btn-primary" style="margin-top:12px;">ခွင့်ပြုချက်များ သိမ်းဆည်းမည်</button>
      </div>`;
      pPm.querySelectorAll('[data-pt]').forEach((tb) => { tb.onclick = () => { activePermTab = tb.dataset.pt; renderAll(); }; });
      pPm.querySelector('#pmSave').onclick = async () => {
        const body = { ...p };
        pPm.querySelectorAll('[data-pk]').forEach((c) => { body[c.dataset.pk] = c.checked; });
        const num = (id, key) => { const el = pPm.querySelector(`#${id}`); if (el) body[key] = Number(el.value || 0); };
        num('pmRv', 'rewardMmkPer1kViews'); num('pmRl', 'rewardMmkPer100Likes'); num('pmAge', 'blueMarkMinAge');
        num('pmTD', 'blueMarkTrialDays'); num('pmBPr', 'blueMarkPaidPriceMmk'); num('pmPD', 'blueMarkPaidDays');
        num('pmGR', 'giftExchangeRatePercent'); num('pmGM', 'giftExchangeMinMmk'); num('pmWMin', 'withdrawMinMmk');
        num('pmWMax', 'withdrawMaxDailyMmk'); num('pmWFee', 'withdrawFeePercent');
        const d = await (await origFetch('/api/v52/admin/permissions', { method: 'POST', headers: hdr(), body: JSON.stringify(body) })).json();
        if (d.ok) { admToast('သိမ်းဆည်းပြီးပါပြီ'); loadV52Admin(); } else admToast(d.error || 'Error', false);
      };
    }

    // SCREEN 4: BLUE MARK
    const pBm = document.getElementById('panel-v52-bluemark');
    if (pBm) {
      const q = st.blueMarkQueue || [];
      pBm.innerHTML = `<div class="v52-card"><strong>တိုက်ရိုက် Free Blue Mark ပေး / ဖြုတ်</strong><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;"><input id="bmDid" class="v52-input" style="flex:1;min-width:150px;" placeholder="TV-XXXXXX / ST-XXXXXX"/><input id="bmDdays" type="number" class="v52-input" style="width:90px;" value="30"/><button type="button" id="bmGr" class="v52-btn v52-btn-success v52-btn-sm">Free ပေး</button><button type="button" id="bmRv" class="v52-btn v52-btn-danger v52-btn-sm">ဖြုတ်မည်</button></div></div>
      <div class="v52-card"><strong>Blue Mark ၃ ဆင့် လျှောက်လွှာတန်း (${q.length})</strong>
        ${q.map((a) => `<div style="padding:11px;margin-top:8px;border-radius:12px;background:#070C17;display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;">
          ${a.faceScanUrl ? `<a href="${esc(a.faceScanUrl)}" target="_blank"><img src="${esc(a.faceScanUrl)}" style="width:74px;height:74px;border-radius:50%;object-fit:cover;border:2px solid #10B981;" alt="Face"/></a>` : ''}
          <div style="flex:1;min-width:210px;font-size:12px;">
            <div><strong>${esc(a.channelName)} (@${esc(a.handle)})</strong> <span class="v52-pill ${a.nameMatchesAccount ? 'v52-pill-green' : 'v52-pill-red'}">${a.nameMatchesAccount ? 'NAME MATCHED' : 'MISMATCH'}</span> <span class="v52-pill v52-pill-gold">${a.planType === 'trial_30d' ? '1-MO FREE' : esc(a.planType)}</span></div>
            <div style="color:#CBD5E1;margin:4px 0;">Age: <strong>${esc(a.age)}</strong> • Sharpness: <strong>${a.faceSharpnessScore || 0}</strong> • Status: <strong>${esc(a.status)}</strong></div>
            <div style="color:#94A3B8;">${esc(a.contactEmail)} • ${esc(a.contactPhone)}</div>
            ${a.txId ? `<div style="color:#FDE047;">Paid Slip: ${esc(a.bankName)} • TX: ${esc(a.txId)} ${a.slipUrl ? `<a href="${esc(a.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
            <div style="display:flex;gap:6px;margin-top:7px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success bmd" data-id="${esc(a.id)}" data-d="APPROVED_TRIAL_30D" data-days="30">အတည်ပြု (၃၀ ရက်)</button><button type="button" class="v52-btn v52-btn-sm v52-btn-primary bmd" data-id="${esc(a.id)}" data-d="APPROVED_PAID" data-days="90">အတည်ပြု (၉၀ ရက်)</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger bmd" data-id="${esc(a.id)}" data-d="REJECTED">ပယ်ချ</button></div>
          </div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;margin-top:6px;">မရှိသေးပါ။</div>'}
      </div>`;
      const dir = async (grant) => { const d = await (await origFetch('/api/v52/admin/bluemark/direct', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetId: pBm.querySelector('#bmDid').value.trim(), grant, days: Number(pBm.querySelector('#bmDdays').value || 30) }) })).json(); admToast(d.ok ? (grant ? 'Free Blue Mark ပေးပြီးပါပြီ' : 'ဖြုတ်ပြီးပါပြီ') : (d.error || 'Error'), d.ok); loadV52Admin(); };
      pBm.querySelector('#bmGr').onclick = () => dir(true); pBm.querySelector('#bmRv').onclick = () => dir(false);
      pBm.querySelectorAll('.bmd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: b.dataset.d, days: Number(b.dataset.days || 30) }) }); admToast('အတည်ပြုပြီးပါပြီ'); loadV52Admin(); }; });
    }

    // SCREEN 5: CREATOR FINANCE
    const pFin = document.getElementById('panel-v52-finance');
    if (pFin) {
      const exs = st.giftExchanges || [], wds = st.shopWithdrawals || [], gords = st.giftOrders || [], cat = st.giftCatalog || [];
      pFin.innerHTML = `<div class="v52-card"><strong>အဆင့် ၁ — Studio ဝင်ငွေ → TIVO SHOP Wallet (${exs.length})</strong>${exs.slice(0, 20).map((e) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(e.channelName)} → ${esc(e.shopUserId)}</strong> • ${Number(e.netToShopMmk).toLocaleString()} MMK (${esc(e.status)}) ${e.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success exd" data-id="${esc(e.id)}" data-ok="1">Approve</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger exd" data-id="${esc(e.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>အဆင့် ၂ — TIVO SHOP Wallet → ဘဏ်ငွေထုတ် (${wds.length})</strong>${wds.slice(0, 20).map((w) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(w.userName)} — <span style="color:#FDE047;">${Number(w.netMmk).toLocaleString()} MMK</span></strong> (${esc(w.bankName)} • ${esc(w.accountNumber)}) • <strong>${esc(w.status)}</strong> ${w.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success wdd" data-id="${esc(w.id)}" data-ok="1">ဘဏ်လွှဲပြီး (PAID)</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger wdd" data-id="${esc(w.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>Live Gift ဘဏ်စလစ် (${gords.length})</strong>${gords.slice(0, 15).map((o) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:12px;"><strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> • TX: ${esc(o.txId)} (${esc(o.status)}) ${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success god" data-id="${esc(o.id)}" data-ok="1">Approve</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger god" data-id="${esc(o.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>Gift ဈေးနှုန်း &amp; စက္ကန့်ကြာချိန်</strong>${cat.map((g, i) => `<div style="display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:6px;margin-top:5px;font-size:12px;"><span>${esc(g.labelMy || g.name)}</span><input class="v52-input gp" data-i="${i}" type="number" value="${g.priceMmk}"/><input class="v52-input gd" data-i="${i}" type="number" value="${g.durationSec || 6}"/></div>`).join('')}<button type="button" id="gSv" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">Gift Catalog သိမ်း</button></div>`;
      pFin.querySelectorAll('.exd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/exchanges/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('အတည်ပြုပြီးပါပြီ'); loadV52Admin(); }; });
      pFin.querySelectorAll('.wdd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/withdrawals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('အတည်ပြုပြီးပါပြီ'); loadV52Admin(); }; });
      pFin.querySelectorAll('.god').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('အတည်ပြုပြီးပါပြီ'); loadV52Admin(); }; });
      pFin.querySelector('#gSv').onclick = async () => { const nc = cat.map((g, i) => ({ ...g, priceMmk: Number(pFin.querySelector(`.gp[data-i="${i}"]`)?.value || g.priceMmk), durationSec: Number(pFin.querySelector(`.gd[data-i="${i}"]`)?.value || g.durationSec) })); await origFetch('/api/v52/admin/gifts/config', { method: 'POST', headers: hdr(), body: JSON.stringify({ giftCatalog: nc }) }); admToast('သိမ်းဆည်းပြီးပါပြီ'); loadV52Admin(); };
    }

    // SCREEN 6: REPORTS & APPEALS
    const pRep = document.getElementById('panel-v52-reports');
    if (pRep) {
      const reps = st.reports || [], apls = st.appeals || [];
      pRep.innerHTML = `<div class="v52-card"><strong>တိုင်ကြားမှုများ (${reps.length})</strong>${reps.map((r) => `<div style="padding:9px;margin-top:7px;border-radius:10px;background:#070C17;font-size:12px;"><strong>[${esc(r.category)}]</strong> ${esc(r.reporterName)} → <strong style="color:#FCA5A5;">${esc(r.targetName)}</strong> (${esc(r.status)})<div style="color:#FDE047;">"${esc(r.customText)}"</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;"><select class="v52-select rh" data-id="${esc(r.id)}" style="width:auto;padding:5px 8px;font-size:11.5px;"><option value="24">24h</option><option value="72">3d</option><option value="168">7d</option><option value="720">30d</option></select><button type="button" class="v52-btn v52-btn-sm v52-btn-gold ra" data-id="${esc(r.id)}" data-a="temp_ban">ယာယီ Ban</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger ra" data-id="${esc(r.id)}" data-a="ban_target">အပြီး Ban</button><button type="button" class="v52-btn v52-btn-sm ra" data-id="${esc(r.id)}" data-a="stop_live">Live ရပ်</button></div></div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>
      <div class="v52-card"><strong>အယူခံစာများ (${apls.length})</strong>${apls.map((a) => `<div style="padding:9px;margin-top:7px;border-radius:10px;background:#070C17;font-size:12px;"><strong>${esc(a.accountId)}</strong> (${esc(a.status)}) — ${esc(a.message)} ${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v52-btn v52-btn-sm v52-btn-success ad" data-id="${esc(a.id)}" data-ok="1">Unban</button><button type="button" class="v52-btn v52-btn-sm v52-btn-danger ad" data-id="${esc(a.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}</div>`;
      pRep.querySelectorAll('.ra').forEach((b) => { b.onclick = async () => { const hrs = b.dataset.a === 'temp_ban' ? Number(pRep.querySelector(`.rh[data-id="${b.dataset.id}"]`)?.value || 24) : 0; await origFetch(`/api/v52/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a, tempHours: hrs }) }); admToast('လုပ်ဆောင်ပြီးပါပြီ'); loadV52Admin(); }; });
      pRep.querySelectorAll('.ad').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v52/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('လုပ်ဆောင်ပြီးပါပြီ'); loadV52Admin(); }; });
    }

    // SCREEN 7: 12-SEASON UI THEME
    const pTh = document.getElementById('panel-v52-theme');
    if (pTh) {
      const tc = st.themeConfig || {}, cat = data.themeCatalog || [], act = data.activeTheme || {};
      pTh.innerHTML = `<div class="v52-card"><strong>၁၂ ရာသီနှင့် ပွဲတော်နေ့ရက် UI ဒီဇိုင်း</strong>
        <div style="font-size:12.5px;color:#38BDF8;margin:6px 0 10px;">လက်ရှိ Theme: <strong>${esc(act.nameMy || act.id)}</strong> (${esc(act.mode || 'auto')})</div>
        <select id="thSel" class="v52-select" style="margin-bottom:10px;"><option value="auto" ${tc.override === 'auto' ? 'selected' : ''}>Auto Calendar (၁၂ ရာသီ အလိုအလျောက်)</option>${cat.map((c) => `<option value="${esc(c.id)}" ${tc.override === c.id ? 'selected' : ''}>${esc(c.badge)} — ${esc(c.nameMy)}</option>`).join('')}</select>
        <button type="button" id="thSv" class="v52-btn v52-btn-primary v52-btn-sm">Seasonal UI သိမ်းမည်</button>
      </div>`;
      pTh.querySelector('#thSv').onclick = async () => { await origFetch('/api/v52/admin/theme', { method: 'POST', headers: hdr(), body: JSON.stringify({ override: pTh.querySelector('#thSel').value, enableSeasonalButtons: true }) }); admToast('Seasonal UI ပြောင်းပြီးပါပြီ'); loadV52Admin(); };
    }
  }

  // === V65_SINGLE_UNIFIED_ADMIN_ENGINE ===
  function unifyAdminSidebarAndDedupe() {
    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
    if (!sidebar) return;

    const WS_MAP = {
      overview: 'shop,studio,global', users: 'shop', orders: 'shop', suspicious: 'shop',
      tournaments: 'shop', wagers: 'shop', games: 'shop', banks: 'shop', support: 'shop',
      'studio-accounts': 'studio', live: 'studio', highlights: 'studio',
      ads: 'shop,studio,global', backup: 'global',
    };
    sidebar.querySelectorAll('button[data-panel]').forEach((b) => {
      const pid = b.getAttribute('data-panel') || '';
      if (WS_MAP[pid]) b.setAttribute('data-ws', WS_MAP[pid]);
      if (pid === 'support') {
        const sp = Array.from(b.querySelectorAll('span')).find((x) => x.children.length === 0 && /အကူအညီ|Support/i.test(x.textContent || ''));
        if (sp) sp.textContent = 'Customer Support (စကားပြော)';
      }
      if (pid === 'backup') {
        const sp = Array.from(b.querySelectorAll('span')).find((x) => x.children.length === 0 && /Backup|အပ်ဒိတ်|TIVO AI/i.test(x.textContent || ''));
        if (sp) sp.textContent = 'TIVO AI & Backup';
      }
    });

    // MERGE bottom MASTER CONTROLS directly into matching top sidebar groups (0 split!)
    const grp = document.getElementById('v52SidebarGrp');
    if (grp) {
      const moveAfter = (targetPanel, masterPanel) => {
        const btn = grp.querySelector(`[data-panel="${masterPanel}"]`);
        const anchor = sidebar.querySelector(`button[data-panel="${targetPanel}"]:not(.v52-side-btn)`);
        if (btn && anchor && anchor.parentNode) {
          btn.classList.add('adm-nav-btn');
          anchor.parentNode.insertBefore(btn, anchor.nextSibling);
        }
      };
      moveAfter('highlights', 'v52-finance');
      moveAfter('backup', 'v52-theme');
      moveAfter('backup', 'v52-reports');
      moveAfter('backup', 'v52-bluemark');
      moveAfter('backup', 'v52-perms');
      moveAfter('backup', 'v52-updates');
      moveAfter('backup', 'v52-notifs');
      if (!grp.querySelector('[data-panel]')) grp.remove();
      else grp.querySelector('.v52-side-hdr')?.remove();
    }

    // Hide duplicate legacy notification sender card inside #panel-support (KEEP Customer Support Messages!)
    const pSup = document.getElementById('panel-support');
    if (pSup) {
      Array.from(pSup.querySelectorAll('.adm-card, .card, .panel-card, .section-card, section, > div')).forEach((c) => {
        if (c === pSup || c.id === 'v65NotifHint') return;
        const txt = c.textContent || '';
        const hasInbox = /Customer Support Messages/i.test(txt);
        const isOldSender = (/အလိုအလျောက်\s*ဘာသာပြန်ပို့|နိုတီ\s*အကူအညီစာ\s*ပို့မည်|Support Chat ထဲသို့ တစ်ခါတည်း ပို့မည်/.test(txt)) ||
          (/အားလုံးဆီ\s*ပို့မည်/.test(txt) && /နိုတီ\s*ပေးပို့မည်/.test(txt));
        if (isOldSender && !hasInbox) {
          c.setAttribute('data-v65-dedup', 'old-notif-sender');
          c.style.setProperty('display', 'none', 'important');
        }
      });
      if (!document.getElementById('v65NotifHint')) {
        const hint = document.createElement('div');
        hint.id = 'v65NotifHint';
        hint.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;margin-bottom:12px;border-radius:12px;background:rgba(37,99,235,0.14);border:1px solid rgba(56,189,248,0.32);font-size:12.5px;color:#E0F2FE;';
        hint.innerHTML = '<span>User နှင့် Studio နိုတီပို့စနစ်ကို တစ်နေရာတည်း စုစည်းထားပါသည်။</span><button type="button" id="v65GoNotifBtn" class="v52-btn v52-btn-primary v52-btn-sm">နိုတီပို့ရန် သွားမည်</button>';
        pSup.prepend(hint);
        hint.querySelector('#v65GoNotifBtn').onclick = () => activatePanel('v52-notifs');
      }
    }

    // Hide duplicate legacy Update boxes inside #panel-backup (KEEP TIVO AI, Country Ban & Backup!)
    const pBak = document.getElementById('panel-backup');
    if (pBak) {
      ['updForceChk', 'sUpdForceChk', 'sUpdVersion', 'sUpdTitle', 'updVersion', 'appUpdVersion'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const box = el.closest('.adm-card, .card, .panel-card, .section-card, form');
        if (!box || box === pBak) return;
        const txt = box.textContent || '';
        if (/TIVO AI|နိုင်ငံအလိုက်|Database Backup|JSON Backup/i.test(txt)) return;
        box.setAttribute('data-v65-dedup', 'old-update-box');
        box.style.setProperty('display', 'none', 'important');
      });
      if (!document.getElementById('v65UpdHint')) {
        const hint = document.createElement('div');
        hint.id = 'v65UpdHint';
        hint.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;margin-bottom:12px;border-radius:12px;background:rgba(37,99,235,0.14);border:1px solid rgba(56,189,248,0.32);font-size:12.5px;color:#E0F2FE;';
        hint.innerHTML = '<span>အပ်ဒိတ် ထုတ်ပြန်ရန် စနစ်ကို တစ်နေရာတည်း စုစည်းထားပါသည်။</span><button type="button" id="v65GoUpdBtn" class="v52-btn v52-btn-primary v52-btn-sm">အပ်ဒိတ်ထုတ်ပြန်ရန်</button>';
        pBak.prepend(hint);
        hint.querySelector('#v65GoUpdBtn').onclick = () => activatePanel('v52-updates');
      }
    }
  }
  window._v65UnifySidebar = unifyAdminSidebarAndDedupe;

  // Bridge User/Studio Detail Modal one-to-one notify & upgrade buttons into v65 real-time engine
  if (!window._v65FetchBridged) {
    window._v65FetchBridged = true;
    const prevFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const u = typeof input === 'string' ? input : (input?.url || '');
      const res = await prevFetch(input, init);
      try {
        if (res.ok && memPin && init?.method === 'POST' && init?.body) {
          const body = JSON.parse(String(init.body));
          if (u.includes('/api/admin/notify-user')) {
            const targets = Array.isArray(body.targetUserIds) ? body.targetUserIds : [];
            const actor = targets.length === 1 ? String(targets[0]) : '';
            await origFetch('/api/v52/admin/notifications/broadcast', {
              method: 'POST', headers: hdr(),
              body: JSON.stringify({
                targetPlatform: actor.startsWith('ST-') ? 'studio' : (actor.startsWith('TV-') ? 'shop' : 'all'),
                targetActorId: actor, severity: 'info',
                title: String(body.title || 'TIVO အသိပေးချက်'),
                message: String(body.message || body.body || body.text || ''),
              }),
            }).catch(() => {});
          } else if (u.includes('/api/admin/app-update') || u.includes('/api/admin/studio-update')) {
            const isSt = u.includes('studio-update');
            const curRel = data?.state?.manualReleases || { shop: { enabled: false, latestVersion: CURRENT_VER, notes: '' }, studio: { enabled: false, latestVersion: CURRENT_VER, notes: '' } };
            const next = {
              shop: isSt ? curRel.shop : { enabled: body.enabled !== false, latestVersion: String(body.latestVersion || CURRENT_VER), notes: String(body.changelog || body.notes || body.title || ''), apkUrl: '/api/v48/download-shop-apk' },
              studio: isSt ? { enabled: body.enabled !== false, latestVersion: String(body.latestVersion || CURRENT_VER), notes: String(body.changelog || body.notes || body.title || ''), apkUrl: '/api/v48/download-studio-apk' } : curRel.studio,
            };
            await origFetch('/api/v52/admin/release-info', { method: 'POST', headers: hdr(), body: JSON.stringify(next) }).catch(() => {});
          }
        }
      } catch (_) {}
      return res;
    };
  }

  // Real ALL | SHOP | STUDIO | GLOBAL filter across EVERY button + section heading in Admin Sidebar!
  document.addEventListener('click', (e) => {
    const wb = e.target.closest('[data-ws-filter], .ws-tab, .adm-ws-btn');
    if (!wb) return;
    const tx = (wb.textContent || '').toLowerCase();
    const ws = tx.includes('shop') ? 'shop' : tx.includes('studio') ? 'studio' : tx.includes('global') ? 'global' : 'all';
    setTimeout(() => {
      unifyAdminSidebarAndDedupe();
      const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
      if (!sidebar) return;
      sidebar.querySelectorAll('button[data-panel]').forEach((b) => {
        const tags = (b.getAttribute('data-ws') || 'global').split(',');
        b.style.display = (ws === 'all' || tags.includes(ws)) ? 'flex' : 'none';
      });
      // Hide section headings whose group does not match selected workspace
      sidebar.querySelectorAll('.adm-nav-sec, .nav-section-title, .sidebar-section-title, .adm-sec-lbl').forEach((hdrEl) => {
        const ht = (hdrEl.textContent || '').toLowerCase();
        const show = ws === 'all' ||
          (ws === 'shop' && ht.includes('shop')) ||
          (ws === 'studio' && ht.includes('studio')) ||
          (ws === 'global' && ht.includes('global'));
        hdrEl.style.display = show ? '' : 'none';
      });
    }, 45);
  }, true);

  setTimeout(unifyAdminSidebarAndDedupe, 350);
  setTimeout(unifyAdminSidebarAndDedupe, 1200);
})();
