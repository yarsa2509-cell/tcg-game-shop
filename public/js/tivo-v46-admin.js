(function () {
  'use strict';

  // Volatile RAM-only Admin PIN capture — zero localStorage/sessionStorage persistence
  let memPin = '';
  let state = null;
  let activeTab = 'ads';
  const origFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : (input?.url || '');
    const res = await origFetch(input, init);
    if (urlStr.includes('/api/admin/login') && res.ok) {
      try {
        const data = await res.clone().json();
        if (data && data.ok && init && init.body) {
          const parsed = JSON.parse(String(init.body));
          if (parsed.pin) { memPin = String(parsed.pin); showLauncher(true); }
        }
      } catch (_) {}
    }
    return res;
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const admHdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': memPin });
  const COUNTRY_PRESETS = ['MM', 'TH', 'CN', 'US', 'SG', 'MY', 'VN', 'ID', 'JP', 'KR', 'IN', 'GB', 'RU'];

  function admToast(msg, ok = true) {
    document.querySelector('.v46-toast')?.remove();
    const d = document.createElement('div'); d.className = 'v46-toast'; d.style.borderColor = ok ? '#10B981' : '#F43F5E'; d.textContent = msg;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3400);
  }
  function showLauncher(yes) {
    document.getElementById('v46AdmLauncher')?.classList.toggle('show', Boolean(yes));
    document.querySelectorAll('.adm-nav-btn').forEach((b) => { b.style.flexShrink = '0'; });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#admLockTopBtn, #admLockSideBtn')) { memPin = ''; showLauncher(false); document.getElementById('v46AdmOv')?.classList.remove('open'); }
  });

  async function loadV46State() {
    if (!memPin) return;
    try { const d = await (await origFetch('/api/v46/admin/state', { headers: admHdr(), cache: 'no-store' })).json(); if (d.ok) { state = d.state; renderActiveTab(); } }
    catch (_) { admToast('v46 State ဖတ်မရပါ', false); }
  }

  function mountShell() {
    if (document.getElementById('v46AdmLauncher')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'v46AdmLauncher'; btn.className = 'v46-adm-launcher';
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg><span>v46 Control Center</span>';
    btn.onclick = () => { document.getElementById('v46AdmOv').classList.add('open'); loadV46State(); };
    document.body.appendChild(btn);

    const ov = document.createElement('div'); ov.id = 'v46AdmOv'; ov.className = 'v46-adm-ov';
    ov.innerHTML = `<div class="v46-adm-shell"><div class="v46-adm-head"><div><strong style="font-size:16px;">TIVO v46 Command Center</strong><div style="font-size:11.5px;color:#94A3B8;">Google-Style Ads • Real Geo/Region Block • Zero-ID Blue Mark • Live Gifts</div></div><div style="display:flex;gap:8px;"><button type="button" id="v46AdmRefresh" class="v46-btn v46-btn-sm">Refresh</button><button type="button" id="v46AdmClose" class="v46-btn v46-btn-sm">ပိတ်မည်</button></div></div><div class="v46-adm-tabs"><button type="button" class="v46-btn v46-btn-sm v46-btn-primary" data-v46tab="ads">ကြော်ငြာ (Google Ads)</button><button type="button" class="v46-btn v46-btn-sm" data-v46tab="geo">နိုင်ငံ/ဒေသ ဘန်း (Geo Block)</button><button type="button" class="v46-btn v46-btn-sm" data-v46tab="bluemark">Blue Mark (မှတ်ပုံတင်မလို)</button><button type="button" class="v46-btn v46-btn-sm" data-v46tab="gifts">Live Gifts &amp; ဘဏ်စလစ်</button></div><div id="v46AdmBody" class="v46-adm-body">Loading...</div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v46AdmClose').onclick = () => ov.classList.remove('open');
    ov.querySelector('#v46AdmRefresh').onclick = loadV46State;
    ov.querySelectorAll('[data-v46tab]').forEach((tb) => {
      tb.onclick = () => { activeTab = tb.dataset.v46tab; ov.querySelectorAll('[data-v46tab]').forEach((x) => x.classList.toggle('v46-btn-primary', x === tb)); renderActiveTab(); };
    });
  }

  function renderActiveTab() {
    const body = document.getElementById('v46AdmBody'); if (!body || !state) return;
    if (activeTab === 'ads') renderAdsTab(body);
    else if (activeTab === 'geo') renderGeoTab(body);
    else if (activeTab === 'bluemark') renderBlueMarkTab(body);
    else if (activeTab === 'gifts') renderGiftsTab(body);
  }

  function renderAdsTab(body) {
    const s = state.adSettings || {}, ads = state.ads || [];
    body.innerHTML = `<div class="v46-card"><strong style="font-size:14px;">ကြော်ငြာ စည်းကမ်းချက်များ (Shop vs Studio သီးခြားခွဲခြားမှု)</strong><div class="v46-grid-2" style="margin-top:8px;"><label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v46AdEn" ${s.enabled !== false ? 'checked' : ''}/> ကြော်ငြာစနစ် ဖွင့်မည်</label><label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v46AdIso" ${s.strictPlatformIsolation !== false ? 'checked' : ''}/> Shop/Studio APK မရောထွေးစေရ</label><div><label class="v46-lbl" style="margin-top:0;">တစ်နေ့ပြသမည့် အကြိမ် (Daily Cap)</label><input id="v46AdCap" type="number" min="1" max="20" class="v46-input" value="${Number(s.dailyLimit || 2)}"/></div><div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;"><button type="button" id="v46AdSaveCfg" class="v46-btn v46-btn-primary">Settings သိမ်း</button><a href="/?preview_ad=1" target="_blank" class="v46-btn v46-btn-success">Shop နမူနာ</a><a href="/studio.html?preview_ad=1" target="_blank" class="v46-btn">Studio နမူနာ</a></div></div></div>
    <div class="v46-card"><strong style="font-size:14px;">ကြော်ငြာ / App Download Campaign အသစ်</strong><div class="v46-grid-2" style="margin-top:8px;"><div><label class="v46-lbl">Platform</label><select id="v46NewPlat" class="v46-select"><option value="shop">TIVO SHOP သီးသန့်</option><option value="studio">TIVO STUDIO သီးသန့်</option><option value="both">၂ ခုလုံး</option></select></div><div><label class="v46-lbl">Surface (Web / APK)</label><select id="v46NewSurf" class="v46-select"><option value="web">Website သီးသန့်</option><option value="app">Native App သီးသန့်</option><option value="both">Web + App</option></select></div><div><label class="v46-lbl">နေရာ / ပုံစံ</label><select id="v46NewPlace" class="v46-select"><option value="interstitial">Full-Screen (Google Play Style)</option><option value="top_banner">Top Slim Banner</option><option value="bottom_dock">Bottom Dock Bar</option><option value="all">နေရာအားလုံး</option></select></div><div><label class="v46-lbl">Media အမျိုးအစား</label><select id="v46NewMType" class="v46-select"><option value="image">Image Banner</option><option value="video">Video (MP4/WebM)</option></select></div><div><label class="v46-lbl">ခေါင်းစဉ် / App အမည် *</label><input id="v46NewTitle" class="v46-input" placeholder="App Name"/></div><div><label class="v46-lbl">အကျဉ်းချုပ်</label><input id="v46NewSub" class="v46-input" placeholder="Subtitle"/></div><div><label class="v46-lbl">Countdown (မိနစ်)</label><input id="v46NewMin" type="number" min="0" max="10" value="0" class="v46-input"/></div><div><label class="v46-lbl">Countdown (စက္ကန့်)</label><input id="v46NewSec" type="number" min="0" max="59" value="5" class="v46-input"/></div><div><label class="v46-lbl">Rating</label><input id="v46NewRating" class="v46-input" value="4.9"/></div><div><label class="v46-lbl">Developer</label><input id="v46NewDev" class="v46-input" value="TIVO Official"/></div><div><label class="v46-lbl">Media URL (Image/Video)</label><input id="v46NewMediaUrl" class="v46-input" placeholder="/assets/images/og-banner.png"/></div><div><label class="v46-lbl">APK / File URL (သို့ Upload)</label><input id="v46NewFileUrl" class="v46-input" placeholder="/api/app-apk သို့မဟုတ် URL"/></div><div><label class="v46-lbl">Download File Name</label><input id="v46NewFileName" class="v46-input" placeholder="app.apk"/></div><div><label class="v46-lbl">Website Link</label><input id="v46NewCtaUrl" class="v46-input" placeholder="https://..."/></div><div><label class="v46-lbl">Promo Headline</label><input id="v46NewHead" class="v46-input" placeholder="ဗီဒီယိုအောက် ကြော်ငြာစာသားကြီး"/></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;"><label class="v46-btn v46-btn-sm">Media ဖိုင်တင်မည်<input id="v46UpMedia" type="file" accept="image/*,video/*" style="display:none;"/></label><label class="v46-btn v46-btn-sm">APK / ZIP ဖိုင်တင်မည်<input id="v46UpApk" type="file" style="display:none;"/></label><button type="button" id="v46CreateAdBtn" class="v46-btn v46-btn-primary">Campaign ထည့်သွင်းမည်</button></div></div>
    <div class="v46-card"><strong style="font-size:14px;">လက်ရှိ ကြော်ငြာစာရင်း (${ads.length})</strong><div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;">${ads.map((a) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px;border-radius:11px;background:#070C18;border:1px solid rgba(148,163,184,0.2);"><div style="min-width:0;flex:1;"><strong>${esc(a.title)}</strong> <span style="font-size:11px;color:#38BDF8;">[${esc(a.platform.toUpperCase())} / ${esc(a.surface.toUpperCase())} / ${esc(a.placement)}]</span><div style="font-size:11.5px;color:#94A3B8;margin-top:2px;">Timer: ${a.skipSeconds}s • Views: ${a.impressions || 0} • Clicks: ${a.clicks || 0} • ${a.active !== false ? 'ACTIVE' : 'PAUSED'}</div></div><div style="display:flex;gap:6px;"><button type="button" class="v46-btn v46-btn-sm v46-ad-tog" data-id="${esc(a.id)}">${a.active !== false ? 'Pause' : 'Resume'}</button><button type="button" class="v46-btn v46-btn-sm v46-btn-danger v46-ad-del" data-id="${esc(a.id)}">ဖျက်မည်</button></div></div>`).join('')}</div></div>`;
    body.querySelector('#v46AdSaveCfg').onclick = async () => {
      const d = await (await origFetch('/api/v46/admin/ads/settings', { method: 'POST', headers: admHdr(), body: JSON.stringify({ enabled: body.querySelector('#v46AdEn').checked, strictPlatformIsolation: body.querySelector('#v46AdIso').checked, dailyLimit: Number(body.querySelector('#v46AdCap').value || 2) }) })).json();
      if (d.ok) { admToast('Ad Settings သိမ်းဆည်းပြီးပါပြီ'); loadV46State(); }
    };
    const uploadTo = async (file, inpSel, prefix) => {
      if (!file) return;
      const r = new FileReader();
      r.onload = async () => {
        admToast('ဖိုင် Upload တင်နေသည်...');
        const d = await (await origFetch('/api/v46/admin/upload', { method: 'POST', headers: admHdr(), body: JSON.stringify({ dataUrl: r.result, prefix }) })).json();
        if (d.ok) { body.querySelector(inpSel).value = d.url; if (inpSel === '#v46NewFileUrl' && body.querySelector('#v46NewFileName')) body.querySelector('#v46NewFileName').value = file.name || d.fileName; admToast('ဖိုင် Upload အောင်မြင်ပါပြီ'); }
        else admToast(d.error || 'Upload error', false);
      };
      r.readAsDataURL(file);
    };
    body.querySelector('#v46UpMedia').onchange = (e) => uploadTo(e.target.files?.[0], '#v46NewMediaUrl', 'ad-media');
    body.querySelector('#v46UpApk').onchange = (e) => uploadTo(e.target.files?.[0], '#v46NewFileUrl', 'ad-apk');
    body.querySelector('#v46CreateAdBtn').onclick = async () => {
      const secs = Number(body.querySelector('#v46NewMin').value || 0) * 60 + Number(body.querySelector('#v46NewSec').value || 5);
      const d = await (await origFetch('/api/v46/admin/ads', { method: 'POST', headers: admHdr(), body: JSON.stringify({ platform: body.querySelector('#v46NewPlat').value, surface: body.querySelector('#v46NewSurf').value, placement: body.querySelector('#v46NewPlace').value, mediaType: body.querySelector('#v46NewMType').value, title: body.querySelector('#v46NewTitle').value.trim(), subtitle: body.querySelector('#v46NewSub').value.trim(), promoHeadline: body.querySelector('#v46NewHead').value.trim(), mediaUrl: body.querySelector('#v46NewMediaUrl').value.trim(), fileUrl: body.querySelector('#v46NewFileUrl').value.trim(), fileName: body.querySelector('#v46NewFileName')?.value.trim() || '', ctaUrl: body.querySelector('#v46NewCtaUrl').value.trim(), appRating: body.querySelector('#v46NewRating').value.trim() || '4.9', appDeveloper: body.querySelector('#v46NewDev').value.trim() || 'TIVO Official', skipSeconds: secs }) })).json();
      if (d.ok) { admToast('Campaign အသစ် ထည့်ပြီးပါပြီ'); loadV46State(); } else admToast(d.error || 'Error', false);
    };
    body.querySelectorAll('.v46-ad-tog').forEach((b) => { b.onclick = async () => { const ad = state.ads.find((x) => x.id === b.dataset.id); if (!ad) return; const d = await (await origFetch('/api/v46/admin/ads', { method: 'POST', headers: admHdr(), body: JSON.stringify({ ...ad, active: !ad.active }) })).json(); if (d.ok) loadV46State(); }; });
    body.querySelectorAll('.v46-ad-del').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v46/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: admHdr() }); admToast('ဖျက်ပြီးပါပြီ'); loadV46State(); }; });
  }

  function renderGeoTab(body) {
    const g = state.geoRules || {};
    const selCountries = new Set((g.countries || []).map((x) => String(x).toUpperCase()));
    body.innerHTML = `<div class="v46-card"><strong style="font-size:14px;">တကယ့် Server-Side နိုင်ငံ/ဒေသ ဘန်းစနစ် (HTTP 451 + Socket.IO Guard)</strong><div style="font-size:11.5px;color:#94A3B8;margin:4px 0 10px;">Admin Panel (/admin.html) ကို ကင်းလွတ်ခွင့် ပေးထား၍ Admin Lock မကျနိုင်ပါ။</div><div class="v46-grid-2"><label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="v46GeoEn" ${g.enabled ? 'checked' : ''}/> Geo-Blocking ဖွင့်မည်</label><select id="v46GeoMode" class="v46-select"><option value="blacklist" ${g.mode !== 'whitelist' ? 'selected' : ''}>Blacklist (ရွေးထားသော နိုင်ငံ/ဒေသ ပိတ်မည်)</option><option value="whitelist" ${g.mode === 'whitelist' ? 'selected' : ''}>Whitelist (ရွေးထားသော နိုင်ငံများသာ ဖွင့်မည်)</option></select></div><label class="v46-lbl">အမြန်ရွေးရန် နိုင်ငံကုဒ်များ</label><div class="v46-chip-row" id="v46GeoChips">${COUNTRY_PRESETS.map((c) => `<button type="button" class="v46-chip ${g.mode === 'whitelist' ? 'allow' : ''} ${selCountries.has(c) ? 'active' : ''}" data-cc="${c}">${c}</button>`).join('')}</div><label class="v46-lbl">နိုင်ငံကုဒ်များ (e.g. TH, CN, US)</label><input id="v46GeoCountries" class="v46-input" value="${esc((g.countries || []).join(', '))}"/><label class="v46-lbl">ဒေသ / မြို့ (Region/City e.g. Bangkok, Mandalay)</label><input id="v46GeoRegions" class="v46-input" value="${esc((g.regions || []).join(', '))}"/><div class="v46-grid-2"><div><label class="v46-lbl">Blocked IP / CIDR</label><input id="v46GeoIps" class="v46-input" value="${esc((g.blockedIps || []).join(', '))}" placeholder="1.2.3.4, 10.0.0.0/24"/></div><div><label class="v46-lbl">Admin Allowlist IP</label><input id="v46GeoAllow" class="v46-input" value="${esc((g.allowlistIps || []).join(', '))}"/></div></div><label class="v46-lbl">ပိတ်ပင်ကြောင်း မြန်မာစာ</label><input id="v46GeoMsgMy" class="v46-input" value="${esc(g.blockMessageMy || '')}"/><div style="margin-top:12px;"><button type="button" id="v46GeoSave" class="v46-btn v46-btn-danger">Geo Policy သိမ်းဆည်းမည်</button></div></div>
    <div class="v46-card"><strong style="font-size:14px;">Live Dry-Run စမ်းသပ်စစ်ဆေးစက်</strong><div class="v46-grid-2" style="margin-top:8px;"><input id="v46GeoTC" class="v46-input" placeholder="Test Country (e.g. TH)"/><input id="v46GeoTR" class="v46-input" placeholder="Test Region (Optional)"/></div><button type="button" id="v46GeoTestBtn" class="v46-btn v46-btn-primary v46-btn-sm" style="margin-top:8px;">စစ်ဆေးမည်</button><div id="v46GeoTestOut" style="margin-top:8px;font-size:12px;color:#CBD5E1;"></div></div>`;
    body.querySelectorAll('#v46GeoChips [data-cc]').forEach((chip) => {
      chip.onclick = () => {
        chip.classList.toggle('active');
        const active = [...body.querySelectorAll('#v46GeoChips .active')].map((x) => x.dataset.cc);
        const cur = body.querySelector('#v46GeoCountries').value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
        body.querySelector('#v46GeoCountries').value = [...new Set([...active, ...cur.filter((c) => !COUNTRY_PRESETS.includes(c))])].join(', ');
      };
    });
    body.querySelector('#v46GeoSave').onclick = async () => {
      const d = await (await origFetch('/api/v46/admin/geo', { method: 'POST', headers: admHdr(), body: JSON.stringify({ enabled: body.querySelector('#v46GeoEn').checked, mode: body.querySelector('#v46GeoMode').value, countries: body.querySelector('#v46GeoCountries').value, regions: body.querySelector('#v46GeoRegions').value, blockedIps: body.querySelector('#v46GeoIps').value, allowlistIps: body.querySelector('#v46GeoAllow').value, blockMessageMy: body.querySelector('#v46GeoMsgMy').value }) })).json();
      if (d.ok) { admToast('Geo Policy အတည်ပြုသိမ်းဆည်းပြီးပါပြီ'); loadV46State(); }
    };
    body.querySelector('#v46GeoTestBtn').onclick = async () => {
      const c = body.querySelector('#v46GeoTC').value.trim(), r = body.querySelector('#v46GeoTR').value.trim();
      const d = await (await origFetch(`/api/v46/admin/geo/test?country=${encodeURIComponent(c)}&region=${encodeURIComponent(r)}`, { headers: admHdr() })).json();
      if (d.ok) body.querySelector('#v46GeoTestOut').innerHTML = `Your IP: <strong>${esc(d.liveGeo.ip)} (${esc(d.liveGeo.country || 'N/A')})</strong><br/>Result: <strong style="color:${d.verdict.blocked ? '#FB7185' : '#34D399'};">${d.verdict.blocked ? 'BLOCKED (451)' : 'ALLOWED'}</strong> — ${esc(d.verdict.reason)}`;
    };
  }

  function renderBlueMarkTab(body) {
    const q = state.blueMarkQueue || [];
    body.innerHTML = `<div class="v46-card"><strong style="font-size:14px;">Zero-ID Blue Mark စိစစ်ရေးတန်း (${q.length})</strong><div style="font-size:11.5px;color:#94A3B8;margin:4px 0 10px;">မှတ်ပုံတင်ပုံ မပါဝင်ဘဲ Risk Score၊ Handle၊ Social Link၊ Device Hash တို့ဖြင့်သာ စစ်ဆေးပါသည်။</div>${q.length ? q.map((a) => `<div style="padding:11px;margin-bottom:8px;border-radius:12px;background:#070C18;border:1px solid ${a.riskLevel === 'HIGH' ? 'rgba(244,63,94,0.5)' : 'rgba(56,189,248,0.28)'};"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><strong>${esc(a.channelName)} (@${esc(a.handle)}) • ${esc(a.actorType.toUpperCase())}</strong><span style="font-size:11px;font-weight:900;color:${a.riskLevel === 'HIGH' ? '#FB7185' : a.riskLevel === 'MEDIUM' ? '#FACC15' : '#34D399'};">RISK: ${esc(a.riskLevel)} (${a.riskScore}/100) • ${esc(a.status)}</span></div><div style="font-size:11.5px;color:#94A3B8;margin:4px 0;">Email: ${esc(a.contactEmail)} • Phone: ${esc(a.contactPhone)} • Device: ${esc(a.deviceHash)}</div><div style="font-size:11.5px;color:#38BDF8;margin-bottom:6px;">Social: ${esc(a.socialProofUrl)}</div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="v46-btn v46-btn-sm v46-btn-success v46-bm-dec" data-id="${esc(a.id)}" data-dec="APPROVED_BLUE">Blue Mark ပေး</button><button type="button" class="v46-btn v46-btn-sm v46-btn-primary v46-bm-dec" data-id="${esc(a.id)}" data-dec="APPROVED_CREATOR">Creator Tick ပေး</button><button type="button" class="v46-btn v46-btn-sm v46-btn-danger v46-bm-dec" data-id="${esc(a.id)}" data-dec="REJECTED">ပယ်ချ</button></div></div>`).join('') : '<div style="font-size:12.5px;color:#94A3B8;">စိစစ်ရန် လျှောက်လွှာ မရှိသေးပါ။</div>'}</div>`;
    body.querySelectorAll('.v46-bm-dec').forEach((b) => { b.onclick = async () => { const d = await (await origFetch(`/api/v46/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: admHdr(), body: JSON.stringify({ decision: b.dataset.dec }) })).json(); if (d.ok) { admToast(`Updated: ${b.dataset.dec}`); loadV46State(); } }; });
  }

  function renderGiftsTab(body) {
    const orders = state.giftOrders || [], ledger = state.giftLedger || [];
    body.innerHTML = `<div class="v46-card"><strong style="font-size:14px;">ဘဏ် / Mobile Pay Live Gift စလစ်များ (${orders.length})</strong><div style="margin-top:8px;display:flex;flex-direction:column;gap:8px;">${orders.length ? orders.map((o) => `<div style="padding:10px;border-radius:11px;background:#070C18;border:1px solid rgba(148,163,184,0.2);"><strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk || 0).toLocaleString()} MMK)</strong><div style="font-size:11.5px;color:#94A3B8;margin:3px 0;">${esc(o.bankName)} • TX: ${esc(o.txId)} • Status: <strong>${esc(o.status)}</strong></div>${o.message ? `<div style="font-size:12px;color:#FDE047;">"${esc(o.message)}"</div>` : ''}${o.slipUrl ? `<a href="${esc(o.slipUrl)}" target="_blank" style="font-size:11.5px;color:#38BDF8;">စလစ်ပုံကြည့်ရန်</a>` : ''}${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:7px;"><button type="button" class="v46-btn v46-btn-sm v46-btn-success v46-go-dec" data-id="${esc(o.id)}" data-ok="1">အတည်ပြု &amp; Live ပေါ်ပြ</button><button type="button" class="v46-btn v46-btn-sm v46-btn-danger v46-go-dec" data-id="${esc(o.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') : '<div style="font-size:12.5px;color:#94A3B8;">စောင့်ဆိုင်းနေသော ဘဏ်လက်ဆောင်စလစ် မရှိပါ။</div>'}</div></div><div class="v46-card"><strong style="font-size:14px;">လတ်တလော ပေးပို့ပြီးသော လက်ဆောင်များ (${ledger.length})</strong><div style="margin-top:8px;max-height:220px;overflow-y:auto;font-size:12px;">${ledger.slice(0, 20).map((g) => `<div style="padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.12);">${esc(g.senderName)} → <strong>${esc(g.giftName)}</strong> (${Number(g.amountMmk || 0).toLocaleString()} MMK • ${esc(g.paymentMethod)})</div>`).join('')}</div></div>`;
    body.querySelectorAll('.v46-go-dec').forEach((b) => { b.onclick = async () => { const d = await (await origFetch(`/api/v46/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: admHdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) })).json(); if (d.ok) { admToast(b.dataset.ok === '1' ? 'အတည်ပြုပြီး Live ပေါ်သို့ လွှတ်လိုက်ပါပြီ' : 'ပယ်ချပြီးပါပြီ'); loadV46State(); } }; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountShell);
  else mountShell();
})();
