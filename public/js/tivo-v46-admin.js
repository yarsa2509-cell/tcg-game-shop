(function () {
  'use strict';
  let memPin = '', state = null, activeTab = 'ads';
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : (input?.url || '');
    const res = await origFetch(input, init);
    if (urlStr.includes('/api/admin/login') && res.ok) {
      try {
        const d = await res.clone().json();
        if (d?.ok && init?.body) { const p = JSON.parse(String(init.body)); if (p.pin) { memPin = String(p.pin); document.getElementById('v46AdmLauncher')?.classList.add('show'); } }
      } catch (_) {}
    }
    return res;
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('#admLockTopBtn, #admLockSideBtn')) { memPin = ''; document.getElementById('v46AdmLauncher')?.classList.remove('show'); document.getElementById('v46AdmOv')?.classList.remove('open'); }
  });

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const admHdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': memPin });
  const COUNTRIES = ['MM', 'TH', 'CN', 'US', 'SG', 'MY', 'VN', 'ID', 'JP', 'KR', 'IN', 'GB', 'RU'];
  const admToast = (msg, ok = true) => { document.querySelector('.v46-toast')?.remove(); const d = document.createElement('div'); d.className = 'v46-toast'; d.style.borderColor = ok ? '#10B981' : '#F43F5E'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); };

  async function loadState() {
    if (!memPin) return;
    const d = await (await origFetch('/api/v46/admin/state', { headers: admHdr(), cache: 'no-store' })).json();
    if (d.ok) { state = d.state; renderTab(); }
  }

  function mount() {
    if (document.getElementById('v46AdmLauncher')) return;
    const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'v46AdmLauncher'; btn.className = 'v46-adm-launcher'; btn.textContent = 'v46 Control Center';
    btn.onclick = () => { document.getElementById('v46AdmOv').classList.add('open'); loadState(); };
    document.body.appendChild(btn);

    const ov = document.createElement('div'); ov.id = 'v46AdmOv'; ov.className = 'v46-adm-ov';
    ov.innerHTML = `<div class="v46-adm-shell"><div class="v46-adm-head"><div><strong style="font-size:16px;">TIVO v46 Control Center</strong><div style="font-size:11.5px;color:#94A3B8;">Google Ads • Real Geo/Region Block • Zero-ID Blue Mark • Live Gift Slips</div></div><div style="display:flex;gap:8px;"><button type="button" id="v46Ref" class="v46-btn v46-btn-sm">Refresh</button><button type="button" id="v46Cls" class="v46-btn v46-btn-sm">ပိတ်မည်</button></div></div><div class="v46-adm-tabs"><button type="button" class="v46-btn v46-btn-sm v46-btn-primary" data-t="ads">ကြော်ငြာ (Google Ads)</button><button type="button" class="v46-btn v46-btn-sm" data-t="geo">နိုင်ငံ/ဒေသ ဘန်း</button><button type="button" class="v46-btn v46-btn-sm" data-t="bm">Blue Mark (Zero-ID)</button><button type="button" class="v46-btn v46-btn-sm" data-t="gifts">Live Gifts စလစ်</button></div><div id="v46AdmBody" class="v46-adm-body">Loading...</div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v46Cls').onclick = () => ov.classList.remove('open');
    ov.querySelector('#v46Ref').onclick = loadState;
    ov.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { activeTab = b.dataset.t; ov.querySelectorAll('[data-t]').forEach((x) => x.classList.toggle('v46-btn-primary', x === b)); renderTab(); }; });
  }

  function renderTab() {
    const body = document.getElementById('v46AdmBody'); if (!body || !state) return;
    if (activeTab === 'ads') {
      const s = state.adSettings || {}, ads = state.ads || [];
      body.innerHTML = `<div class="v46-card"><div class="v46-grid-2"><label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v46AdEn" ${s.enabled !== false ? 'checked' : ''}/> ကြော်ငြာစနစ် ဖွင့်မည်</label><div><label class="v46-lbl" style="margin-top:0;">တစ်နေ့ပြသမည့် အကြိမ်</label><input id="v46AdCap" type="number" min="1" max="20" class="v46-input" value="${Number(s.dailyLimit || 2)}"/></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;"><button type="button" id="v46AdCfgSave" class="v46-btn v46-btn-primary v46-btn-sm">Settings သိမ်း</button><a href="/?preview_ad=1" target="_blank" class="v46-btn v46-btn-success v46-btn-sm">Shop နမူနာ</a><a href="/studio.html?preview_ad=1" target="_blank" class="v46-btn v46-btn-sm">Studio နမူနာ</a></div></div>
      <div class="v46-card"><strong>Campaign အသစ် ထည့်မည်</strong><div class="v46-grid-2" style="margin-top:8px;"><div><label class="v46-lbl">Platform</label><select id="v46Pl" class="v46-select"><option value="shop">TIVO SHOP သီးသန့်</option><option value="studio">TIVO STUDIO သီးသန့်</option><option value="both">၂ ခုလုံး</option></select></div><div><label class="v46-lbl">Surface</label><select id="v46Sf" class="v46-select"><option value="web">Website သီးသန့်</option><option value="app">Native App သီးသန့်</option><option value="both">Web + App</option></select></div><div><label class="v46-lbl">ခေါင်းစဉ် *</label><input id="v46Ti" class="v46-input"/></div><div><label class="v46-lbl">အကျဉ်းချုပ်</label><input id="v46Sb" class="v46-input"/></div><div><label class="v46-lbl">မိနစ် / စက္ကန့်</label><div style="display:flex;gap:6px;"><input id="v46Mn" type="number" value="0" class="v46-input"/><input id="v46Sc" type="number" value="5" class="v46-input"/></div></div><div><label class="v46-lbl">Media URL</label><input id="v46Mu" class="v46-input" placeholder="/assets/images/og-banner.png"/></div><div><label class="v46-lbl">APK / File URL</label><input id="v46Fu" class="v46-input" placeholder="/api/app-apk"/></div><div><label class="v46-lbl">Website Link</label><input id="v46Cu" class="v46-input"/></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;"><label class="v46-btn v46-btn-sm">Media တင်<input id="v46UpM" type="file" accept="image/*,video/*" style="display:none;"/></label><label class="v46-btn v46-btn-sm">APK/File တင်<input id="v46UpF" type="file" style="display:none;"/></label><button type="button" id="v46AddAd" class="v46-btn v46-btn-primary v46-btn-sm">Campaign ထည့်မည်</button></div></div>
      <div class="v46-card">${ads.map((a) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid rgba(148,163,184,0.15);"><div><strong>${esc(a.title)}</strong> <small style="color:#38BDF8;">[${esc(a.platform)}/${esc(a.surface)}]</small><div style="font-size:11px;color:#94A3B8;">${a.skipSeconds}s • Views: ${a.impressions || 0} • Clicks: ${a.clicks || 0}</div></div><button type="button" class="v46-btn v46-btn-sm v46-btn-danger ad-rm" data-id="${esc(a.id)}">ဖျက်</button></div>`).join('')}</div>`;
      body.querySelector('#v46AdCfgSave').onclick = async () => { await origFetch('/api/v46/admin/ads/settings', { method: 'POST', headers: admHdr(), body: JSON.stringify({ enabled: body.querySelector('#v46AdEn').checked, dailyLimit: Number(body.querySelector('#v46AdCap').value || 2) }) }); admToast('သိမ်းပြီး'); loadState(); };
      const up = (f, sel, pf) => { if (!f) return; const r = new FileReader(); r.onload = async () => { const d = await (await origFetch('/api/v46/admin/upload', { method: 'POST', headers: admHdr(), body: JSON.stringify({ dataUrl: r.result, prefix: pf }) })).json(); if (d.ok) { body.querySelector(sel).value = d.url; admToast('Upload OK'); } }; r.readAsDataURL(f); };
      body.querySelector('#v46UpM').onchange = (e) => up(e.target.files?.[0], '#v46Mu', 'ad-m');
      body.querySelector('#v46UpF').onchange = (e) => up(e.target.files?.[0], '#v46Fu', 'ad-f');
      body.querySelector('#v46AddAd').onclick = async () => {
        const secs = Number(body.querySelector('#v46Mn').value || 0) * 60 + Number(body.querySelector('#v46Sc').value || 5);
        const d = await (await origFetch('/api/v46/admin/ads', { method: 'POST', headers: admHdr(), body: JSON.stringify({ platform: body.querySelector('#v46Pl').value, surface: body.querySelector('#v46Sf').value, title: body.querySelector('#v46Ti').value.trim(), subtitle: body.querySelector('#v46Sb').value.trim(), skipSeconds: secs, mediaUrl: body.querySelector('#v46Mu').value.trim(), fileUrl: body.querySelector('#v46Fu').value.trim(), ctaUrl: body.querySelector('#v46Cu').value.trim() }) })).json();
        if (d.ok) { admToast('ထည့်ပြီး'); loadState(); } else admToast(d.error || 'Error', false);
      };
      body.querySelectorAll('.ad-rm').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v46/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: admHdr() }); loadState(); }; });
    } else if (activeTab === 'geo') {
      const g = state.geoRules || {}, sel = new Set((g.countries || []).map((x) => x.toUpperCase()));
      body.innerHTML = `<div class="v46-card"><strong>Real Server-Side နိုင်ငံ/ဒေသ ဘန်းစနစ် (HTTP 451 + Socket.IO)</strong><div class="v46-grid-2" style="margin-top:8px;"><label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="v46GEn" ${g.enabled ? 'checked' : ''}/> Geo-Block ဖွင့်မည်</label><select id="v46GMd" class="v46-select"><option value="blacklist" ${g.mode !== 'whitelist' ? 'selected' : ''}>Blacklist (ရွေးထားသောနိုင်ငံ ပိတ်)</option><option value="whitelist" ${g.mode === 'whitelist' ? 'selected' : ''}>Whitelist (ရွေးထားသောနိုင်ငံသာ ဖွင့်)</option></select></div><div id="v46GChips" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;">${COUNTRIES.map((c) => `<button type="button" class="v46-chip ${sel.has(c) ? 'active' : ''}" data-cc="${c}">${c}</button>`).join('')}</div><label class="v46-lbl">နိုင်ငံကုဒ်များ (e.g. TH, CN, US)</label><input id="v46GC" class="v46-input" value="${esc((g.countries || []).join(', '))}"/><label class="v46-lbl">ဒေသ / မြို့ (Region/City)</label><input id="v46GR" class="v46-input" value="${esc((g.regions || []).join(', '))}"/><div class="v46-grid-2"><div><label class="v46-lbl">Blocked IP/CIDR</label><input id="v46GI" class="v46-input" value="${esc((g.blockedIps || []).join(', '))}"/></div><div><label class="v46-lbl">Admin Allowlist IP</label><input id="v46GA" class="v46-input" value="${esc((g.allowlistIps || []).join(', '))}"/></div></div><button type="button" id="v46GSave" class="v46-btn v46-btn-danger v46-btn-sm" style="margin-top:10px;">Geo Policy သိမ်းမည်</button></div><div class="v46-card"><strong>Live Dry-Run စမ်းသပ်စစ်ဆေးစက်</strong><div class="v46-grid-2" style="margin-top:8px;"><input id="v46GTC" class="v46-input" placeholder="Test Country (e.g. TH)"/><button type="button" id="v46GTBtn" class="v46-btn v46-btn-primary v46-btn-sm">စစ်ဆေးမည်</button></div><div id="v46GTOut" style="margin-top:8px;font-size:12px;"></div></div>`;
      body.querySelectorAll('#v46GChips [data-cc]').forEach((b) => { b.onclick = () => { b.classList.toggle('active'); body.querySelector('#v46GC').value = [...body.querySelectorAll('#v46GChips .active')].map((x) => x.dataset.cc).join(', '); }; });
      body.querySelector('#v46GSave').onclick = async () => { await origFetch('/api/v46/admin/geo', { method: 'POST', headers: admHdr(), body: JSON.stringify({ enabled: body.querySelector('#v46GEn').checked, mode: body.querySelector('#v46GMd').value, countries: body.querySelector('#v46GC').value, regions: body.querySelector('#v46GR').value, blockedIps: body.querySelector('#v46GI').value, allowlistIps: body.querySelector('#v46GA').value }) }); admToast('Geo Policy သိမ်းပြီး'); loadState(); };
      body.querySelector('#v46GTBtn').onclick = async () => { const d = await (await origFetch(`/api/v46/admin/geo/test?country=${encodeURIComponent(body.querySelector('#v46GTC').value.trim())}`, { headers: admHdr() })).json(); if (d.ok) body.querySelector('#v46GTOut').innerHTML = `Your IP: <strong>${esc(d.liveGeo.ip)} (${esc(d.liveGeo.country || 'N/A')})</strong> • Result: <strong style="color:${d.verdict.blocked ? '#FB7185' : '#34D399'};">${d.verdict.blocked ? 'BLOCKED (451)' : 'ALLOWED'}</strong> (${esc(d.verdict.reason)})`; };
    } else if (activeTab === 'bm') {
      const q = state.blueMarkQueue || [];
      body.innerHTML = `<div class="v46-card">${q.length ? q.map((a) => `<div style="padding:10px;margin-bottom:8px;border-radius:10px;background:#070C18;"><strong>${esc(a.channelName)} (@${esc(a.handle)}) • RISK ${esc(a.riskLevel)} (${a.riskScore}) • ${esc(a.status)}</strong><div style="font-size:11.5px;color:#94A3B8;margin:4px 0;">${esc(a.socialProofUrl)} • ${esc(a.contactEmail)}</div><div style="display:flex;gap:6px;"><button type="button" class="v46-btn v46-btn-sm v46-btn-success bm-d" data-id="${esc(a.id)}" data-d="APPROVED_BLUE">Blue Mark</button><button type="button" class="v46-btn v46-btn-sm v46-btn-primary bm-d" data-id="${esc(a.id)}" data-d="APPROVED_CREATOR">Creator Tick</button><button type="button" class="v46-btn v46-btn-sm v46-btn-danger bm-d" data-id="${esc(a.id)}" data-d="REJECTED">ပယ်ချ</button></div></div>`).join('') : '<div style="color:#94A3B8;">လျှောက်လွှာ မရှိသေးပါ။</div>'}</div>`;
      body.querySelectorAll('.bm-d').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v46/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: admHdr(), body: JSON.stringify({ decision: b.dataset.d }) }); admToast('Updated'); loadState(); }; });
    } else {
      const orders = state.giftOrders || [];
      body.innerHTML = `<div class="v46-card">${orders.length ? orders.map((o) => `<div style="padding:10px;margin-bottom:8px;border-radius:10px;background:#070C18;"><strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk || 0).toLocaleString()} MMK)</strong><div style="font-size:11.5px;color:#94A3B8;">${esc(o.bankName)} • TX: ${esc(o.txId)} • ${esc(o.status)}</div>${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="v46-btn v46-btn-sm v46-btn-success go-d" data-id="${esc(o.id)}" data-ok="1">Approve &amp; Live ပေါ်ပြ</button><button type="button" class="v46-btn v46-btn-sm v46-btn-danger go-d" data-id="${esc(o.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') : '<div style="color:#94A3B8;">စောင့်ဆိုင်းနေသော ဘဏ်လက်ဆောင်စလစ် မရှိပါ။</div>'}</div>`;
      body.querySelectorAll('.go-d').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v46/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: admHdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadState(); }; });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
