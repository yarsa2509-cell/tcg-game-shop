(function () {
  'use strict';

  // Volatile RAM-only PIN capture (ZERO localStorage/sessionStorage auto-login!)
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
          if (p.pin) { memPin = String(p.pin); mountNativeAdminPanels(); loadV48Admin(); }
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
  const admToast = (msg, ok = true) => { document.querySelector('.v48-toast')?.remove(); const d = document.createElement('div'); d.className = 'v48-toast'; d.style.borderColor = ok ? '#10B981' : '#EF4444'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); };

  const NATIVE_PANELS = [
    ['v48-alerts',   'သတိပေးချက် & မသင်္ကာစလစ်', 'global'],
    ['v48-reports',  'တိုင်ကြားမှု (ယာယီ Ban) & အယူခံ', 'global'],
    ['v48-bluemark', 'Blue Mark (Free/Paid/ဖြုတ်)', 'global'],
    ['v48-gifts',    'Gifts / AI Voice / ငွေထုတ်', 'studio'],
    ['v48-geo',      'နိုင်ငံ/ဒေသ ဘန်း (Geo)', 'global'],
    ['v48-theme',    '၁၂ ရာသီ/ပွဲတော် UI', 'global'],
  ];

  function activateAdminPanel(panelId) {
    document.querySelectorAll('.adm-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.panel === panelId));
    document.querySelectorAll('.adm-panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${panelId}`));
    // Close mobile sidebar drawer if open
    document.querySelector('.admin-sidebar')?.classList.remove('open');
    document.getElementById('admBackdrop')?.classList.remove('open');
    if (panelId.startsWith('v48-') || panelId === 'ads') loadV48Admin();
  }

  function mountNativeAdminPanels() {
    // Destroy any legacy v46/v47 floating popups!
    document.querySelectorAll('#v46AdmLauncher, #v46AdmOv, #v47AdmLauncher, #v47AdmOv').forEach((el) => el.remove());

    const sidebar = document.querySelector('.admin-sidebar, #admSidebar, aside');
    const main = document.querySelector('.admin-main, .adm-main, main');
    if (!sidebar || !main || document.getElementById('v48NativeSidebarGroup')) return;

    // 1. Add ONE clean section inside existing sidebar (no duplicate existing tabs!)
    const grp = document.createElement('div');
    grp.id = 'v48NativeSidebarGroup';
    grp.style.cssText = 'margin-top:8px;padding-top:8px;border-top:1px solid rgba(148,163,184,0.2);display:flex;flex-direction:column;gap:4px;';
    grp.innerHTML = `<div style="font-size:10px;font-weight:900;letter-spacing:0.08em;color:#38BDF8;padding:4px 8px;">SECURITY • REPORTS • PRO v48</div>` +
      NATIVE_PANELS.map(([id, lbl, ws]) => `<button type="button" class="adm-nav-btn" data-panel="${id}" data-ws="${ws}"><span>${lbl}</span>${id === 'v48-alerts' ? '<span id="v48NavAlertBd" class="v48-pill v48-pill-red" style="display:none;">0</span>' : ''}</button>`).join('');

    const lockFooter = sidebar.querySelector('#admLockSideBtn')?.parentElement;
    if (lockFooter && lockFooter.parentElement === sidebar) sidebar.insertBefore(grp, lockFooter);
    else sidebar.appendChild(grp);

    // 2. Create native <section class="adm-panel"> elements right inside existing Admin main area
    for (const [id] of NATIVE_PANELS) {
      if (!document.getElementById(`panel-${id}`)) {
        const sec = document.createElement('section');
        sec.id = `panel-${id}`;
        sec.className = 'adm-panel';
        sec.innerHTML = '<div class="v48-card">Loading...</div>';
        main.appendChild(sec);
      }
    }

    // Bind native sidebar switching cleanly (works with BOTH existing tabs and new v48 tabs!)
    sidebar.querySelectorAll('.adm-nav-btn[data-panel]').forEach((btn) => {
      if (btn.dataset.panel.startsWith('v48-')) {
        btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); activateAdminPanel(btn.dataset.panel); };
      } else {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.adm-panel[id^="panel-v48-"]').forEach((p) => p.classList.remove('active'));
          if (btn.dataset.panel === 'ads') setTimeout(() => renderGoogleAdsIntoExistingPanel(), 80);
        });
      }
    });

    if (typeof io === 'function') {
      try {
        const s = io();
        s.on('admin:v48-alert', (al) => {
          if (!memPin) return;
          admToast(`ALERT: ${al.title}`, al.severity !== 'danger');
          loadV48Admin();
        });
      } catch (_) {}
    }
  }

  async function loadV48Admin() {
    if (!memPin) return;
    try {
      const d = await (await origFetch('/api/v48/admin/state', { headers: hdr(), cache: 'no-store' })).json();
      if (!d.ok) return;
      data = d;
      const unread = (d.state.adminAlerts || []).filter((a) => !a.read).length;
      const bd = document.getElementById('v48NavAlertBd');
      if (bd) { bd.textContent = String(unread); bd.style.display = unread > 0 ? 'inline-flex' : 'none'; }
      renderAllNativePanels();
    } catch (_) {}
  }

  function renderGoogleAdsIntoExistingPanel() {
    if (!data) return;
    const host = document.getElementById('panel-ads');
    if (!host) return;
    let box = document.getElementById('v48AdsProBox');
    if (!box) {
      box = document.createElement('div'); box.id = 'v48AdsProBox';
      host.innerHTML = ''; // Replace legacy cluttered ads panel cleanly so ZERO duplicate Ad forms exist!
      host.appendChild(box);
    }
    const s = data.state.adSettings || {}, ads = data.state.ads || [];
    box.innerHTML = `<div class="v48-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <strong style="font-size:15px;">Google Play 2-Stage ကြော်ငြာစနစ် (Ad Playback → Tap/End → Install Sheet)</strong>
        <div style="display:flex;gap:6px;"><a href="/?preview_ad=1" target="_blank" class="v48-btn v48-btn-success v48-btn-sm">Shop နမူနာ</a><a href="/studio.html?preview_ad=1" target="_blank" class="v48-btn v48-btn-sm">Studio နမူနာ</a></div>
      </div>
      <div class="v48-grid-2">
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v48AdEn" ${s.enabled !== false ? 'checked' : ''}/> ကြော်ငြာစနစ် ဖွင့်မည်</label>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v48AdAutoEnd" ${s.autoShowInstallCardOnEnd !== false ? 'checked' : ''}/> ကြော်ငြာပြီးလျှင် Play Store Sheet အလိုအလျောက်တက်မည်</label>
        <div><label class="v48-lbl" style="margin-top:0;">တစ်နေ့ပြသမည့် အကြိမ် (Daily Cap)</label><input id="v48AdCap" type="number" class="v48-input" value="${Number(s.dailyLimit || 2)}"/></div>
        <div style="display:flex;align-items:flex-end;"><button type="button" id="v48AdCfgSv" class="v48-btn v48-btn-primary v48-btn-sm">Settings သိမ်းမည်</button></div>
      </div>
    </div>
    <div class="v48-card"><strong>ကြော်ငြာ Campaign အသစ် ထည့်သွင်းမည်</strong>
      <div class="v48-grid-2" style="margin-top:8px;">
        <select id="v48APl" class="v48-select"><option value="shop">TIVO SHOP သီးသန့်</option><option value="studio">TIVO STUDIO သီးသန့်</option><option value="both">၂ ခုလုံး</option></select>
        <select id="v48ASf" class="v48-select"><option value="web">Website သီးသန့်</option><option value="app">Native App သီးသန့်</option><option value="both">Web + App</option></select>
        <select id="v48AMt" class="v48-select"><option value="image">Image Banner</option><option value="video">Video (MP4/WebM)</option></select>
        <input id="v48ATi" class="v48-input" placeholder="App / ကြော်ငြာ ခေါင်းစဉ် *"/>
        <input id="v48ASb" class="v48-input" placeholder="အကျဉ်းချုပ်"/>
        <input id="v48ASec" type="number" value="5" class="v48-input" placeholder="Countdown စက္ကန့်"/>
        <input id="v48AMu" class="v48-input" placeholder="Media URL (Image/Video)"/>
        <input id="v48AFu" class="v48-input" placeholder="APK / File URL"/>
        <input id="v48ACu" class="v48-input" placeholder="Website Link"/>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <label class="v48-btn v48-btn-sm">Media ဖိုင်တင်<input id="v48AUpM" type="file" accept="image/*,video/*" style="display:none;"/></label>
        <label class="v48-btn v48-btn-sm">APK / File တင်<input id="v48AUpF" type="file" style="display:none;"/></label>
        <button type="button" id="v48AAdd" class="v48-btn v48-btn-primary v48-btn-sm">Campaign ထည့်မည်</button>
      </div>
    </div>
    <div class="v48-card"><strong>လက်ရှိ ကြော်ငြာစာရင်း (${ads.length})</strong>
      ${ads.map((a) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid rgba(148,163,184,0.16);font-size:12.5px;"><div><strong>${esc(a.title)}</strong> <span class="v48-pill">${esc(a.platform)}/${esc(a.surface)}</span><div style="font-size:11px;color:#94A3B8;margin-top:2px;">Timer: ${a.skipSeconds}s • Views: ${a.impressions || 0} • Clicks: ${a.clicks || 0}</div></div><button type="button" class="v48-btn v48-btn-sm v48-btn-danger v48-adel" data-id="${esc(a.id)}">ဖျက်</button></div>`).join('')}
    </div>`;

    box.querySelector('#v48AdCfgSv').onclick = async () => { await origFetch('/api/v48/admin/ads/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: box.querySelector('#v48AdEn').checked, autoShowInstallCardOnEnd: box.querySelector('#v48AdAutoEnd').checked, dailyLimit: Number(box.querySelector('#v48AdCap').value || 2) }) }); admToast('Ad Settings သိမ်းပြီး'); loadV48Admin(); };
    const up = (f, sel, pf) => { if (!f) return; const r = new FileReader(); r.onload = async () => { const d = await (await origFetch('/api/v48/admin/upload', { method: 'POST', headers: hdr(), body: JSON.stringify({ dataUrl: r.result, prefix: pf }) })).json(); if (d.ok) { box.querySelector(sel).value = d.url; admToast('Upload OK'); } }; r.readAsDataURL(f); };
    box.querySelector('#v48AUpM').onchange = (e) => up(e.target.files?.[0], '#v48AMu', 'ad-m');
    box.querySelector('#v48AUpF').onchange = (e) => up(e.target.files?.[0], '#v48AFu', 'ad-f');
    box.querySelector('#v48AAdd').onclick = async () => { const d = await (await origFetch('/api/v48/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify({ platform: box.querySelector('#v48APl').value, surface: box.querySelector('#v48ASf').value, mediaType: box.querySelector('#v48AMt').value, title: box.querySelector('#v48ATi').value.trim(), subtitle: box.querySelector('#v48ASb').value.trim(), skipSeconds: Number(box.querySelector('#v48ASec').value || 5), mediaUrl: box.querySelector('#v48AMu').value.trim(), fileUrl: box.querySelector('#v48AFu').value.trim(), ctaUrl: box.querySelector('#v48ACu').value.trim() }) })).json(); if (d.ok) { admToast('Campaign ထည့်ပြီး'); loadV48Admin(); } };
    box.querySelectorAll('.v48-adel').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v48/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: hdr() }); loadV48Admin(); }; });
  }

  function renderAllNativePanels() {
    if (!data) return;
    const st = data.state;
    renderGoogleAdsIntoExistingPanel();

    // 1. Alerts & Suspicious Slips
    const pAl = document.getElementById('panel-v48-alerts');
    if (pAl) {
      const sus = data.suspiciousSlips || [], al = st.adminAlerts || [];
      pAl.innerHTML = `<div class="v48-card"><strong style="color:#FCA5A5;">မသင်္ကာဖွယ် စလစ်စစ်ဆေးချက် (${sus.length})</strong>
        <div style="margin-top:8px;">${sus.length ? sus.map((x) => `<div style="padding:9px;margin-bottom:6px;border-radius:10px;background:#070C18;border:1px solid rgba(239,68,68,0.45);font-size:12px;"><strong>[${esc(x.source)}] ${esc(x.userName)} — ${Number(x.amountMmk).toLocaleString()} MMK</strong><div style="color:#FCA5A5;">Flags: ${esc(x.reasons.join(' • '))}</div><div style="color:#94A3B8;">${esc(x.bankName)} • TX: ${esc(x.txId)} ${x.slipUrl ? `<a href="${esc(x.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div></div>`).join('') : '<div style="color:#6EE7B7;font-size:12.5px;">မသင်္ကာဖွယ် စလစ် မတွေ့ပါ။</div>'}</div>
      </div>
      <div class="v48-card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>Real-Time သတိပေးချက်များ (${al.length})</strong><button type="button" id="v48RdAll" class="v48-btn v48-btn-sm">အားလုံးဖတ်ပြီးမှတ်</button></div>
        ${al.slice(0, 40).map((a) => `<div style="padding:8px;margin-bottom:5px;border-radius:9px;background:#070C18;border-left:4px solid ${a.severity === 'danger' ? '#EF4444' : a.severity === 'warn' ? '#FACC15' : '#38BDF8'};font-size:12px;"><strong>${esc(a.title)}</strong> ${!a.read ? '<span class="v48-pill v48-pill-red">NEW</span>' : ''}<div style="color:#94A3B8;margin-top:2px;">${esc(a.detail)}</div></div>`).join('') || '<div style="color:#94A3B8;">သတိပေးချက် မရှိသေးပါ။</div>'}
      </div>`;
      pAl.querySelector('#v48RdAll').onclick = async () => { await origFetch('/api/v48/admin/alerts/read-all', { method: 'POST', headers: hdr() }); loadV48Admin(); };
    }

    // 2. Reports (WITH TEMPORARY BAN 24h/3d/7d/30d + PERMANENT BAN) & Appeals
    const pRep = document.getElementById('panel-v48-reports');
    if (pRep) {
      const reps = st.reports || [], apls = st.appeals || [];
      pRep.innerHTML = `<div class="v48-card"><strong>တိုင်ကြားမှုများ — တိုင်သူ &amp; တိုင်ခံရသူ + ယာယီ/အပြီး Ban (${reps.length})</strong>
        <div style="margin-top:8px;">${reps.length ? reps.map((r) => `<div style="padding:10px;margin-bottom:8px;border-radius:11px;background:#070C18;border:1px solid rgba(239,68,68,0.4);font-size:12px;">
          <div><strong>[${esc(r.category)}]</strong> • <strong>${esc(r.status)}</strong> ${r.adminAction ? `<span class="v48-pill v48-pill-gold">${esc(r.adminAction)}</span>` : ''}</div>
          <div style="color:#38BDF8;margin-top:3px;">တိုင်သူ: <strong>${esc(r.reporterName)}</strong> (${esc(r.reporterId)}) → တိုင်ခံရသူ: <strong style="color:#FCA5A5;">${esc(r.targetName)}</strong> (${esc(r.targetId || 'N/A')})</div>
          <div style="color:#FDE047;margin:4px 0;">"${esc(r.customText)}"</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;">
            <select class="v48-select rep-hrs" data-id="${esc(r.id)}" style="width:auto;padding:5px 8px;font-size:11.5px;">
              <option value="24">ယာယီ Ban — 24 နာရီ</option><option value="72">ယာယီ Ban — 3 ရက်</option>
              <option value="168">ယာယီ Ban — 7 ရက်</option><option value="720">ယာယီ Ban — 30 ရက်</option>
            </select>
            <button type="button" class="v48-btn v48-btn-sm v48-btn-gold rep-act" data-id="${esc(r.id)}" data-a="temp_ban">ယာယီ Ban</button>
            <button type="button" class="v48-btn v48-btn-sm v48-btn-danger rep-act" data-id="${esc(r.id)}" data-a="ban_target">အပြီး Ban</button>
            <button type="button" class="v48-btn v48-btn-sm rep-act" data-id="${esc(r.id)}" data-a="stop_live">Live ရပ်</button>
            <button type="button" class="v48-btn v48-btn-sm rep-act" data-id="${esc(r.id)}" data-a="dismiss">ပယ်ဖျက်</button>
          </div>
        </div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">တိုင်ကြားမှု မရှိသေးပါ။</div>'}</div>
      </div>
      <div class="v48-card"><strong>အကောင့်ပိတ်ခံရသူများ၏ အယူခံစာများ (${apls.length})</strong>
        <div style="margin-top:8px;">${apls.length ? apls.map((a) => `<div style="padding:10px;margin-bottom:8px;border-radius:11px;background:#070C18;border:1px solid rgba(250,204,21,0.35);font-size:12px;"><strong>${esc(a.accountId)} (${esc(a.name)})</strong> • ${esc(a.contact)} • <strong>${esc(a.status)}</strong><div style="color:#E2E8F0;margin:4px 0;">${esc(a.message)}</div>${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;"><button type="button" class="v48-btn v48-btn-sm v48-btn-success apl-d" data-id="${esc(a.id)}" data-ok="1">အယူခံလက်ခံ (Unban)</button><button type="button" class="v48-btn v48-btn-sm v48-btn-danger apl-d" data-id="${esc(a.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">အယူခံစာ မရှိသေးပါ။</div>'}</div>
      </div>`;
      pRep.querySelectorAll('.rep-act').forEach((b) => {
        b.onclick = async () => {
          const hrs = b.dataset.a === 'temp_ban' ? Number(pRep.querySelector(`.rep-hrs[data-id="${b.dataset.id}"]`)?.value || 24) : 0;
          await origFetch(`/api/v48/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a, tempHours: hrs }) });
          admToast('အရေးယူပြီးပါပြီ'); loadV48Admin();
        };
      });
      pRep.querySelectorAll('.apl-d').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v48/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadV48Admin(); }; });
    }

    // 3. Blue Mark
    const pBm = document.getElementById('panel-v48-bluemark');
    if (pBm) {
      const cfg = st.blueMarkConfig || {}, q = st.blueMarkQueue || [];
      pBm.innerHTML = `<div class="v48-card"><strong>Blue Mark ဈေးနှုန်း &amp; အခမဲ့ စည်းကမ်း</strong>
        <div class="v48-grid-2" style="margin-top:8px;">
          <label><input type="checkbox" id="bmF" ${cfg.allowFreeApplication !== false ? 'checked' : ''}/> အခမဲ့ လျှောက်ခွင့်ဖွင့်</label>
          <label><input type="checkbox" id="bmP" ${cfg.allowPaidApplication !== false ? 'checked' : ''}/> ဝယ်ယူမှုစနစ်ဖွင့်</label>
          <input id="bmPr" type="number" class="v48-input" value="${Number(cfg.paidPriceMmk || 15000)}" placeholder="Price MMK"/>
          <button type="button" id="bmSv" class="v48-btn v48-btn-primary v48-btn-sm">သိမ်းမည်</button>
        </div>
      </div>
      <div class="v48-card"><strong>Admin တိုက်ရိုက် Free Blue Mark ပေးမည် / ပြန်ဖြုတ်မည်</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <input id="bmDid" class="v48-input" style="flex:1;min-width:160px;" placeholder="TV-XXXXXX သို့ ST-XXXXXX"/>
          <button type="button" id="bmGr" class="v48-btn v48-btn-success v48-btn-sm">Free Blue Mark ပေး</button>
          <button type="button" id="bmRv" class="v48-btn v48-btn-danger v48-btn-sm">ပြန်ဖြုတ်မည်</button>
        </div>
      </div>
      <div class="v48-card"><strong>Blue Mark လျှောက်လွှာတန်း (${q.length})</strong>
        ${q.map((a) => `<div style="padding:9px;margin-top:7px;border-radius:10px;background:#070C18;font-size:12px;"><strong>${esc(a.channelName)} (@${esc(a.handle)}) • ${esc(a.planType)} • RISK ${esc(a.riskLevel)}(${a.riskScore}) • ${esc(a.status)}</strong><div style="color:#94A3B8;">${esc(a.socialProofUrl)} • PIN: ${a.securityPinSet ? 'LOCKED' : 'NO'}</div><div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="v48-btn v48-btn-sm v48-btn-success bmd" data-id="${esc(a.id)}" data-d="APPROVED_BLUE">Blue Mark</button><button type="button" class="v48-btn v48-btn-sm v48-btn-primary bmd" data-id="${esc(a.id)}" data-d="APPROVED_CREATOR">Creator Tick</button><button type="button" class="v48-btn v48-btn-sm v48-btn-danger bmd" data-id="${esc(a.id)}" data-d="REJECTED">ပယ်ချ</button></div></div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">လျှောက်လွှာ မရှိသေးပါ။</div>'}
      </div>`;
      pBm.querySelector('#bmSv').onclick = async () => { await origFetch('/api/v48/admin/bluemark/config', { method: 'POST', headers: hdr(), body: JSON.stringify({ allowFreeApplication: pBm.querySelector('#bmF').checked, allowPaidApplication: pBm.querySelector('#bmP').checked, paidPriceMmk: Number(pBm.querySelector('#bmPr').value || 15000) }) }); admToast('Saved'); loadV48Admin(); };
      const dir = async (grant) => { const d = await (await origFetch('/api/v48/admin/bluemark/direct', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetId: pBm.querySelector('#bmDid').value.trim(), grant }) })).json(); admToast(d.ok ? (grant ? 'ပေးပြီး' : 'ဖြုတ်ပြီး') : (d.error || 'Error'), d.ok); loadV48Admin(); };
      pBm.querySelector('#bmGr').onclick = () => dir(true); pBm.querySelector('#bmRv').onclick = () => dir(false);
      pBm.querySelectorAll('.bmd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v48/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: b.dataset.d }) }); loadV48Admin(); }; });
    }

    // 4. Gifts / AI Voice / Cashout Limits
    const pGf = document.getElementById('panel-v48-gifts');
    if (pGf) {
      const wr = st.withdrawalRules || {}, av = st.aiVoiceConfig || {}, wds = st.withdrawals || [], gords = st.giftOrders || [], cat = st.giftCatalog || [];
      pGf.innerHTML = `<div class="v48-card"><strong>Creator ငွေထုတ်ယူမှု ကန့်သတ်ချက်များ</strong>
        <div class="v48-grid-2" style="margin-top:8px;">
          <div><label class="v48-lbl" style="margin-top:0;">အနည်းဆုံး ထုတ်ငွေ (MMK)</label><input id="wMin" type="number" class="v48-input" value="${Number(wr.minMmk || 10000)}"/></div>
          <div><label class="v48-lbl" style="margin-top:0;">တစ်နေ့ အများဆုံး (MMK)</label><input id="wMax" type="number" class="v48-input" value="${Number(wr.maxDailyMmk || 500000)}"/></div>
          <div><label class="v48-lbl" style="margin-top:0;">ဝန်ဆောင်ခ (%)</label><input id="wFee" type="number" class="v48-input" value="${Number(wr.feePercent ?? 5)}"/></div>
          <div style="display:flex;align-items:flex-end;"><button type="button" id="wSv" class="v48-btn v48-btn-primary v48-btn-sm">Limits သိမ်း</button></div>
        </div>
      </div>
      <div class="v48-card"><strong>Gift စက္ကန့်ကြာချိန် &amp; AI Voice</strong>
        <div style="margin:6px 0;"><label style="font-size:12.5px;"><input type="checkbox" id="avOn" ${av.enabled !== false ? 'checked' : ''}/> AI Voice ဖွင့်မည်</label></div>
        ${cat.map((g, i) => `<div style="display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:6px;margin-bottom:5px;font-size:12px;"><span>${esc(g.labelMy || g.name)}</span><input class="v48-input gp" data-i="${i}" type="number" value="${g.priceMmk}"/><input class="v48-input gd" data-i="${i}" type="number" value="${g.durationSec || 6}"/></div>`).join('')}
        <button type="button" id="gSv" class="v48-btn v48-btn-success v48-btn-sm" style="margin-top:6px;">Gift &amp; AI Voice သိမ်း</button>
      </div>
      <div class="v48-card"><strong>Creator ငွေထုတ် တောင်းဆိုမှု (${wds.length})</strong>
        ${wds.slice(0, 15).map((w) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C18;font-size:12px;"><strong>${esc(w.channelName)} • ${Number(w.netMmk).toLocaleString()} MMK</strong> (${esc(w.status)}) — ${esc(w.bankName || w.mode)} ${esc(w.accountNumber || '')} ${w.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v48-btn v48-btn-sm v48-btn-success wdd" data-id="${esc(w.id)}" data-ok="1">Approve</button><button type="button" class="v48-btn v48-btn-sm v48-btn-danger wdd" data-id="${esc(w.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}
      </div>
      <div class="v48-card"><strong>ဘဏ်လွှဲ Gift စလစ် (${gords.length})</strong>
        ${gords.slice(0, 15).map((o) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C18;font-size:12px;"><strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> • TX: ${esc(o.txId)} (${esc(o.status)}) ${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="v48-btn v48-btn-sm v48-btn-success god" data-id="${esc(o.id)}" data-ok="1">Approve</button><button type="button" class="v48-btn v48-btn-sm v48-btn-danger god" data-id="${esc(o.id)}" data-ok="0">Reject</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">မရှိသေးပါ။</div>'}
      </div>`;
      pGf.querySelector('#wSv').onclick = async () => { await origFetch('/api/v48/admin/withdrawal-rules', { method: 'POST', headers: hdr(), body: JSON.stringify({ minMmk: Number(pGf.querySelector('#wMin').value || 10000), maxDailyMmk: Number(pGf.querySelector('#wMax').value || 500000), feePercent: Number(pGf.querySelector('#wFee').value || 5) }) }); admToast('Saved'); loadV48Admin(); };
      pGf.querySelector('#gSv').onclick = async () => { const nc = cat.map((g, i) => ({ ...g, priceMmk: Number(pGf.querySelector(`.gp[data-i="${i}"]`)?.value || g.priceMmk), durationSec: Number(pGf.querySelector(`.gd[data-i="${i}"]`)?.value || g.durationSec) })); await origFetch('/api/v48/admin/gifts/config', { method: 'POST', headers: hdr(), body: JSON.stringify({ giftCatalog: nc, aiVoiceConfig: { enabled: pGf.querySelector('#avOn').checked } }) }); admToast('Saved'); loadV48Admin(); };
      pGf.querySelectorAll('.wdd').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v48/admin/withdrawals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); loadV48Admin(); }; });
      pGf.querySelectorAll('.god').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v48/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); loadV48Admin(); }; });
    }

    // 5. Geo Blocking
    const pGeo = document.getElementById('panel-v48-geo');
    if (pGeo) {
      const g = st.geoRules || {}, sel = new Set((g.countries || []).map((x) => x.toUpperCase()));
      pGeo.innerHTML = `<div class="v48-card"><strong>Real Server-Side နိုင်ငံ/ဒေသ ဘန်း (HTTP 451 + Socket.IO)</strong>
        <div class="v48-grid-2" style="margin-top:8px;"><label><input type="checkbox" id="geEn" ${g.enabled ? 'checked' : ''}/> Geo-Block ဖွင့်မည်</label><select id="geMd" class="v48-select"><option value="blacklist" ${g.mode !== 'whitelist' ? 'selected' : ''}>Blacklist (ရွေးထားသောနိုင်ငံ ပိတ်)</option><option value="whitelist" ${g.mode === 'whitelist' ? 'selected' : ''}>Whitelist (ရွေးထားသောနိုင်ငံသာ ဖွင့်)</option></select></div>
        <div id="geCh" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;">${COUNTRIES.map((c) => `<button type="button" class="v48-chip ${sel.has(c) ? 'active' : ''}" data-cc="${c}">${c}</button>`).join('')}</div>
        <input id="geC" class="v48-input" value="${esc((g.countries || []).join(', '))}" placeholder="Country ISO e.g. TH, CN"/>
        <input id="geR" class="v48-input" style="margin-top:8px;" value="${esc((g.regions || []).join(', '))}" placeholder="Region / City"/>
        <div class="v48-grid-2" style="margin-top:8px;"><input id="geI" class="v48-input" value="${esc((g.blockedIps || []).join(', '))}" placeholder="Blocked IP/CIDR"/><input id="geA" class="v48-input" value="${esc((g.allowlistIps || []).join(', '))}" placeholder="Admin Allowlist IP"/></div>
        <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" id="geSv" class="v48-btn v48-btn-danger v48-btn-sm">Geo Policy သိမ်း</button><input id="geTC" class="v48-input" style="max-width:130px;" placeholder="Test TH"/><button type="button" id="geTB" class="v48-btn v48-btn-primary v48-btn-sm">Dry-Run စစ်</button></div>
        <div id="geTO" style="margin-top:8px;font-size:12px;"></div>
      </div>`;
      pGeo.querySelectorAll('#geCh [data-cc]').forEach((b) => { b.onclick = () => { b.classList.toggle('active'); pGeo.querySelector('#geC').value = [...pGeo.querySelectorAll('#geCh .active')].map((x) => x.dataset.cc).join(', '); }; });
      pGeo.querySelector('#geSv').onclick = async () => { await origFetch('/api/v48/admin/geo', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: pGeo.querySelector('#geEn').checked, mode: pGeo.querySelector('#geMd').value, countries: pGeo.querySelector('#geC').value, regions: pGeo.querySelector('#geR').value, blockedIps: pGeo.querySelector('#geI').value, allowlistIps: pGeo.querySelector('#geA').value }) }); admToast('Geo Policy သိမ်းပြီး'); loadV48Admin(); };
      pGeo.querySelector('#geTB').onclick = async () => { const d = await (await origFetch(`/api/v48/admin/geo/test?country=${encodeURIComponent(pGeo.querySelector('#geTC').value.trim())}`, { headers: hdr() })).json(); if (d.ok) pGeo.querySelector('#geTO').innerHTML = `Your IP: <strong>${esc(d.liveGeo.ip)} (${esc(d.liveGeo.country || 'N/A')})</strong> • <strong style="color:${d.verdict.blocked ? '#FCA5A5' : '#6EE7B7'};">${d.verdict.blocked ? 'BLOCKED (451)' : 'ALLOWED'}</strong> (${esc(d.verdict.reason)})`; };
    }

    // 6. 12-Season UI Theme
    const pTh = document.getElementById('panel-v48-theme');
    if (pTh) {
      const tc = st.themeConfig || {}, cat = data.themeCatalog || [], act = data.activeTheme || {};
      pTh.innerHTML = `<div class="v48-card"><strong>၁၂ ရာသီနှင့် အထင်ကရ ပွဲတော်နေ့ရက် UI ခလုတ်ဒီဇိုင်း</strong>
        <div style="font-size:12px;color:#38BDF8;margin:6px 0;">လက်ရှိ Theme: <strong>${esc(act.nameMy || act.id)}</strong> (${esc(act.mode)})</div>
        <select id="thSel" class="v48-select" style="margin:8px 0;"><option value="auto" ${tc.override === 'auto' ? 'selected' : ''}>Auto Calendar (အလိုအလျောက်ပြောင်းမည်)</option>${cat.map((c) => `<option value="${esc(c.id)}" ${tc.override === c.id ? 'selected' : ''}>${esc(c.badge)} — ${esc(c.nameMy)}</option>`).join('')}</select>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:10px;"><input type="checkbox" id="thBtn" ${tc.enableSeasonalButtons !== false ? 'checked' : ''}/> UI ခလုတ်အရောင်များ ရာသီအလိုက် ပြောင်းမည်</label>
        <button type="button" id="thSv" class="v48-btn v48-btn-primary v48-btn-sm">Seasonal UI သိမ်းမည်</button>
      </div>`;
      pTh.querySelector('#thSv').onclick = async () => { await origFetch('/api/v48/admin/theme', { method: 'POST', headers: hdr(), body: JSON.stringify({ override: pTh.querySelector('#thSel').value, enableSeasonalButtons: pTh.querySelector('#thBtn').checked }) }); admToast('Seasonal UI ပြောင်းပြီး'); loadV48Admin(); };
    }
  }
})();
