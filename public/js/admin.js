(function () {
  'use strict';
  const T = window.TIVO;
  // STRICT ZERO AUTO-LOGIN: PIN lives ONLY in volatile RAM!
  try { localStorage.removeItem('tivo_admin_pin'); sessionStorage.removeItem('tivo_admin_pin'); } catch (_) {}
  let adminPin = '';
  let dash = null;
  let idleTimer = null;
  const COUNTRIES = ['MM', 'TH', 'CN', 'US', 'SG', 'MY', 'VN', 'ID', 'JP', 'KR', 'IN', 'GB', 'RU'];

  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': adminPin });

  function lockAdmin(msg = '') {
    clearTimeout(idleTimer);
    adminPin = ''; dash = null;
    document.getElementById('admPinInput').value = '';
    document.getElementById('admPinErr').textContent = msg;
    document.getElementById('admApp').style.display = 'none';
    document.getElementById('admPinGate').style.display = 'flex';
  }
  function resetIdle() {
    clearTimeout(idleTimer);
    if (!adminPin) return;
    const mins = Math.max(1, Number(document.getElementById('admIdleSel').value || 10));
    idleTimer = setTimeout(() => lockAdmin(`လုံခြုံရေးအတွက် ${mins} မိနစ် အသုံးမပြုသဖြင့် Auto-Lock ချလိုက်ပါသည်`), mins * 60 * 1000);
  }
  ['click', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => { if (adminPin) resetIdle(); }, { passive: true }));
  document.getElementById('admIdleSel').onchange = resetIdle;
  document.getElementById('admLockTopBtn').onclick = () => lockAdmin('Admin Panel Lock ချပြီးပါပြီ');
  document.getElementById('admLockSideBtn').onclick = () => lockAdmin('Admin Panel Lock ချပြီးပါပြီ');

  document.getElementById('admLoginForm').onsubmit = async (e) => {
    e.preventDefault();
    const pin = document.getElementById('admPinInput').value.trim();
    const d = await (await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) })).json();
    if (!d.ok) { document.getElementById('admPinErr').textContent = d.error || 'PIN မမှန်ကန်ပါ'; return; }
    adminPin = pin;
    document.getElementById('admPinErr').textContent = '';
    document.getElementById('admPinGate').style.display = 'none';
    document.getElementById('admApp').style.display = 'block';
    resetIdle();
    loadDashboard();
  };

  // Sidebar & Workspace Filter
  const closeSb = () => { document.getElementById('admSidebar').classList.remove('open'); document.getElementById('admBackdrop').classList.remove('open'); };
  document.getElementById('admMenuBtn').onclick = () => { document.getElementById('admSidebar').classList.add('open'); document.getElementById('admBackdrop').classList.add('open'); };
  document.getElementById('admBackdrop').onclick = closeSb;

  document.querySelectorAll('.adm-nav-btn').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('.adm-nav-btn').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('.adm-panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${b.dataset.panel}`));
      closeSb();
    };
  });
  document.querySelectorAll('.adm-ws-btn').forEach((w) => {
    w.onclick = () => {
      const f = w.dataset.ws;
      document.querySelectorAll('.adm-ws-btn').forEach((x) => x.classList.toggle('active', x === w));
      document.querySelectorAll('.adm-nav-btn').forEach((b) => { b.style.display = (f === 'all' || b.dataset.ws === f) ? 'flex' : 'none'; });
      document.querySelectorAll('.adm-grp').forEach((g) => { g.style.display = (f === 'all' || g.dataset.wsgrp === f) ? 'block' : 'none'; });
    };
  });

  async function loadDashboard() {
    if (!adminPin) return;
    const d = await (await fetch('/api/admin/dashboard', { headers: hdr(), cache: 'no-store' })).json();
    if (!d.ok) return lockAdmin('Session expired — PIN ပြန်ဝင်ပါ');
    dash = d;
    renderAll();
  }
  document.getElementById('admRefreshBtn').onclick = loadDashboard;

  function renderAll() {
    const st = dash.stats || {};
    document.getElementById('bdUsers').textContent = String(st.users || 0);
    document.getElementById('bdSlips').textContent = String((st.pendingDeposits || 0) + (st.pendingOrders || 0));
    document.getElementById('bdLives').textContent = String(st.activeLives || 0);
    document.getElementById('bdGifts').textContent = String(st.pendingGiftOrders || 0);
    document.getElementById('bdBm').textContent = String(st.pendingBlueMarks || 0);
    const geoPill = document.getElementById('bdGeo');
    geoPill.textContent = dash.geoRules?.enabled ? 'ON' : 'OFF';
    geoPill.className = `pill ${dash.geoRules?.enabled ? 'pill-red' : ''}`;

    document.getElementById('admKpiGrid').innerHTML = [
      ['TIVO SHOP Users', st.users || 0],
      ['TIVO STUDIO Creators', st.studios || 0],
      ['Active Live Rooms', st.activeLives || 0],
      ['Pending Slips', (st.pendingDeposits || 0) + (st.pendingOrders || 0)],
      ['Pending Blue Marks', st.pendingBlueMarks || 0],
      ['Pending Bank Gifts', st.pendingGiftOrders || 0],
    ].map(([l, v]) => `<div class="adm-kpi"><small>${l}</small><strong>${v}</strong></div>`).join('');

    document.getElementById('admLogsList').innerHTML = (dash.logs || []).map((l) => `<div style="padding:6px 9px;border-radius:8px;background:var(--card);border:1px solid var(--border);"><span class="pill ${l.level === 'WARN' ? 'pill-amber' : 'pill-blue'}">${T.esc(l.level)}</span> <span style="margin-left:6px;">${T.esc(l.message)}</span></div>`).join('') || '<div style="color:var(--sub);">No logs yet</div>';

    renderUsers();
    renderSlips();
    renderStudioLive();
    renderGifts();
    renderAds();
    renderGeo();
    renderBlueMark();
    renderBanksTrn();

    document.getElementById('updShopMin').value = dash.appUpdate?.minSupportedVersion || '45.0.0';
    document.getElementById('updShopBlock').checked = Boolean(dash.appUpdate?.blockLegacyVersions);
    document.getElementById('updStudioMin').value = dash.studioUpdate?.minSupportedVersion || '45.0.0';
    document.getElementById('updStudioBlock').checked = Boolean(dash.studioUpdate?.blockLegacyVersions);
  }

  function renderUsers() {
    const q = (document.getElementById('admUserSearch').value || '').trim().toLowerCase();
    const list = (dash.users || []).filter((u) => !q || `${u.name} ${u.email} ${u.userId}`.toLowerCase().includes(q));
    const el = document.getElementById('admUsersList');
    el.innerHTML = list.map((u) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;">
      <div><strong>${T.esc(u.name)}</strong> <span class="pill pill-blue">${T.esc(u.userId)}</span> ${u.verified ? '<span class="pill pill-green">Verified</span>' : ''} ${u.banned ? '<span class="pill pill-red">BANNED</span>' : ''}
      <div style="font-size:11.5px;color:var(--sub);margin-top:2px;">${T.esc(u.email)} • Wallet: <strong>${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</strong></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-primary u-wal" data-id="${T.esc(u.userId)}">Wallet +/-</button>
        <button type="button" class="btn btn-sm btn-success u-ver" data-id="${T.esc(u.userId)}">${u.verified ? 'Unverify' : 'Verify'}</button>
        <button type="button" class="btn btn-sm btn-danger u-ban" data-id="${T.esc(u.userId)}" data-b="${u.banned ? '1' : '0'}">${u.banned ? 'Unban' : 'Ban'}</button>
      </div>
    </div>`).join('') || '<div style="color:var(--sub);font-size:12.5px;">User မရှိသေးပါ။</div>';
    el.querySelectorAll('.u-wal').forEach((b) => { b.onclick = async () => { const v = prompt('Wallet ပမာဏ (+5000 သို့ -5000):', '5000'); if (!v) return; await fetch(`/api/admin/users/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'wallet', amountMmk: Number(v) }) }); loadDashboard(); }; });
    el.querySelectorAll('.u-ver').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/users/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'verify' }) }); loadDashboard(); }; });
    el.querySelectorAll('.u-ban').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/users/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.b === '1' ? 'unban' : 'ban' }) }); loadDashboard(); }; });
  }
  document.getElementById('admUserSearch').oninput = () => { if (dash) renderUsers(); };

  function renderSlips() {
    const depEl = document.getElementById('admDepositsList');
    depEl.innerHTML = (dash.deposits || []).map((d) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
      <div><strong>${T.esc(d.userName)} — ${Number(d.amountMmk).toLocaleString()} MMK</strong><div style="font-size:11.5px;color:var(--sub);">${T.esc(d.bankName)} • TX: ${T.esc(d.txId)} • ${T.esc(d.status)}</div>${d.slipUrl ? `<a href="${T.esc(d.slipUrl)}" target="_blank" style="font-size:11.5px;color:var(--cyan);">စလစ်ကြည့်ရန်</a>` : ''}</div>
      ${d.status === 'PENDING' ? `<div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm btn-success dep-dec" data-id="${T.esc(d.id)}" data-ok="1">Approve</button><button type="button" class="btn btn-sm btn-danger dep-dec" data-id="${T.esc(d.id)}" data-ok="0">Reject</button></div>` : ''}
    </div>`).join('') || '<div style="color:var(--sub);font-size:12.5px;">ငွေဖြည့်စလစ် မရှိသေးပါ။</div>';
    depEl.querySelectorAll('.dep-dec').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/deposits/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); loadDashboard(); }; });

    const ordEl = document.getElementById('admOrdersList');
    ordEl.innerHTML = (dash.orders || []).map((o) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
      <div><strong>${T.esc(o.gameName)} — ${T.esc(o.packageTitle)}</strong><div style="font-size:11.5px;color:var(--sub);">${T.esc(o.userName)} • ID: ${T.esc(o.playerId)} • ${Number(o.priceMmk).toLocaleString()} MMK • ${T.esc(o.status)}</div></div>
      ${(o.status === 'PENDING' || o.status === 'PAID_WALLET') ? `<div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm btn-success ord-dec" data-id="${T.esc(o.id)}" data-ok="1">Complete</button><button type="button" class="btn btn-sm btn-danger ord-dec" data-id="${T.esc(o.id)}" data-ok="0">Reject</button></div>` : ''}
    </div>`).join('') || '<div style="color:var(--sub);font-size:12.5px;">အော်ဒါ မရှိသေးပါ။</div>';
    ordEl.querySelectorAll('.ord-dec').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); loadDashboard(); }; });
  }

  function renderStudioLive() {
    document.getElementById('stPolReqShop').checked = dash.studioConfig?.requireTivoShopAccount !== false;
    document.getElementById('stPolMax').value = String(dash.studioConfig?.maxConcurrentLives || 20);
    const lvEl = document.getElementById('admLivesList');
    const lives = (dash.liveRooms || []).filter((r) => r.isLive);
    lvEl.innerHTML = (lives.map((r) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;align-items:center;"><div><span class="pill pill-red">LIVE</span> <strong style="margin-left:6px;">${T.esc(r.title)}</strong> (${T.esc(r.channelName)})</div><button type="button" class="btn btn-sm btn-danger lv-stop" data-id="${T.esc(r.id)}">Force Stop</button></div>`).join('') || '<div style="color:var(--sub);font-size:12.5px;">လက်ရှိ Live ခန်း မရှိပါ။</div>') +
      ((dash.liveReports || []).length ? `<div style="margin-top:8px;font-size:12px;"><strong>Reports:</strong>${dash.liveReports.slice(0, 10).map((r) => `<div style="padding:5px 0;border-bottom:1px solid var(--border);">${T.esc(r.roomTitle)} — ${T.esc(r.reason)} (${T.esc(r.reporterName)})</div>`).join('')}</div>` : '');
    lvEl.querySelectorAll('.lv-stop').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/live/${encodeURIComponent(b.dataset.id)}/stop`, { method: 'POST', headers: hdr() }); T.toast('Live ရပ်တန့်ပြီးပါပြီ'); loadDashboard(); }; });

    const stEl = document.getElementById('admStudiosList');
    stEl.innerHTML = (dash.studioAccounts || []).map((a) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
      <div><strong>${T.esc(a.channelName)}</strong> <span class="pill pill-blue">${T.esc(a.studioId)}</span> ${a.studioVerified ? '<span class="pill pill-green">Creator Tick</span>' : ''} ${a.banned ? '<span class="pill pill-red">BANNED</span>' : ''}
      <div style="font-size:11.5px;color:var(--sub);">${T.esc(a.email)} • Followers: ${a.followersCount || 0} • Gifts: ${Number(a.giftEarningsMmk || 0).toLocaleString()} MMK</div></div>
      <div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm btn-success sa-ver" data-id="${T.esc(a.studioId)}">${a.studioVerified ? 'Unverify' : 'Verify'}</button><button type="button" class="btn btn-sm btn-danger sa-ban" data-id="${T.esc(a.studioId)}" data-b="${a.banned ? '1' : '0'}">${a.banned ? 'Unban' : 'Ban'}</button></div>
    </div>`).join('') || '<div style="color:var(--sub);font-size:12.5px;">Studio အကောင့် မရှိသေးပါ။</div>';
    stEl.querySelectorAll('.sa-ver').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/studio-accounts/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'verify' }) }); loadDashboard(); }; });
    stEl.querySelectorAll('.sa-ban').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/studio-accounts/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.b === '1' ? 'unban' : 'ban' }) }); loadDashboard(); }; });
  }
  document.getElementById('stPolSaveBtn').onclick = async () => {
    await fetch('/api/admin/studio-config', { method: 'POST', headers: hdr(), body: JSON.stringify({ requireTivoShopAccount: document.getElementById('stPolReqShop').checked, maxConcurrentLives: Number(document.getElementById('stPolMax').value || 20) }) });
    T.toast('Studio Policy သိမ်းဆည်းပြီးပါပြီ'); loadDashboard();
  };

  function renderGifts() {
    const oEl = document.getElementById('admGiftOrdersList');
    oEl.innerHTML = (dash.giftOrders || []).map((o) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
      <div><strong>${T.esc(o.senderName)} → ${T.esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} MMK)</strong><div style="font-size:11.5px;color:var(--sub);">${T.esc(o.bankName)} • TX: ${T.esc(o.txId)} • ${T.esc(o.status)}</div>${o.slipUrl ? `<a href="${T.esc(o.slipUrl)}" target="_blank" style="font-size:11.5px;color:var(--cyan);">စလစ်ကြည့်ရန်</a>` : ''}</div>
      ${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm btn-success go-dec" data-id="${T.esc(o.id)}" data-ok="1">Approve &amp; Live ပေါ်ပြ</button><button type="button" class="btn btn-sm btn-danger go-dec" data-id="${T.esc(o.id)}" data-ok="0">Reject</button></div>` : ''}
    </div>`).join('') || '<div style="color:var(--sub);font-size:12.5px;">စောင့်ဆိုင်းနေသော ဘဏ်လက်ဆောင်စလစ် မရှိပါ။</div>';
    oEl.querySelectorAll('.go-dec').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); T.toast('အတည်ပြုပြီးပါပြီ'); loadDashboard(); }; });
    document.getElementById('admGiftLedgerList').innerHTML = (dash.giftLedger || []).map((g) => `<div style="padding:6px 0;border-bottom:1px solid var(--border);">${T.esc(g.senderName)} → <strong>${T.esc(g.giftName)}</strong> (${Number(g.amountMmk).toLocaleString()} MMK • ${T.esc(g.paymentMethod)})</div>`).join('') || '<div style="color:var(--sub);">မှတ်တမ်း မရှိသေးပါ။</div>';
  }

  function renderAds() {
    document.getElementById('adSetEn').checked = dash.adSettings?.enabled !== false;
    document.getElementById('adSetCap').value = String(dash.adSettings?.dailyLimit || 2);
    const el = document.getElementById('admAdsList');
    el.innerHTML = (dash.ads || []).map((a) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
      <div><strong>${T.esc(a.title)}</strong> <span class="pill pill-blue">${T.esc(a.platform.toUpperCase())} / ${T.esc(a.surface.toUpperCase())}</span><div style="font-size:11.5px;color:var(--sub);margin-top:2px;">Timer: ${a.skipSeconds}s • Views: ${a.impressions || 0} • Clicks: ${a.clicks || 0} • ${a.active !== false ? 'ACTIVE' : 'PAUSED'}</div></div>
      <div style="display:flex;gap:6px;"><button type="button" class="btn btn-sm ad-tog" data-id="${T.esc(a.id)}">${a.active !== false ? 'Pause' : 'Resume'}</button><button type="button" class="btn btn-sm btn-danger ad-del" data-id="${T.esc(a.id)}">ဖျက်မည်</button></div>
    </div>`).join('');
    el.querySelectorAll('.ad-tog').forEach((b) => { b.onclick = async () => { const a = dash.ads.find((x) => x.id === b.dataset.id); if (!a) return; await fetch('/api/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify({ ...a, active: !a.active }) }); loadDashboard(); }; });
    el.querySelectorAll('.ad-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: hdr() }); T.toast('ကြော်ငြာ ဖျက်ပြီးပါပြီ'); loadDashboard(); }; });
  }
  document.getElementById('adSetSaveBtn').onclick = async () => {
    await fetch('/api/admin/ads/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: document.getElementById('adSetEn').checked, dailyLimit: Number(document.getElementById('adSetCap').value || 2) }) });
    T.toast('Ad Settings သိမ်းဆည်းပြီးပါပြီ'); loadDashboard();
  };
  const upTo = (file, inpId, nameId, prefix) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = async () => {
      T.toast('Upload တင်နေသည်...');
      const d = await (await fetch('/api/admin/upload', { method: 'POST', headers: hdr(), body: JSON.stringify({ dataUrl: r.result, prefix }) })).json();
      if (d.ok) { document.getElementById(inpId).value = d.url; if (nameId) document.getElementById(nameId).value = file.name; T.toast('Upload အောင်မြင်ပါပြီ'); }
      else T.toast(d.error || 'Upload error', false);
    };
    r.readAsDataURL(file);
  };
  document.getElementById('adUpMedia').onchange = (e) => upTo(e.target.files?.[0], 'adMediaUrl', '', 'ad-media');
  document.getElementById('adUpFile').onchange = (e) => upTo(e.target.files?.[0], 'adFileUrl', 'adFileName', 'ad-apk');
  document.getElementById('adCreateBtn').onclick = async () => {
    const secs = Number(document.getElementById('adMins').value || 0) * 60 + Number(document.getElementById('adSecs').value || 5);
    const d = await (await fetch('/api/admin/ads', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        platform: document.getElementById('adPlat').value, surface: document.getElementById('adSurf').value,
        mediaType: document.getElementById('adMType').value, title: document.getElementById('adTitle').value.trim(),
        subtitle: document.getElementById('adSub').value.trim(), promoHeadline: document.getElementById('adHead').value.trim(),
        skipSeconds: secs, appRating: document.getElementById('adRating').value.trim(), appCategory: document.getElementById('adCat').value.trim(),
        appDeveloper: document.getElementById('adDev').value.trim(), mediaUrl: document.getElementById('adMediaUrl').value.trim(),
        fileUrl: document.getElementById('adFileUrl').value.trim(), fileName: document.getElementById('adFileName').value.trim(),
        ctaUrl: document.getElementById('adCtaUrl').value.trim(),
      }),
    })).json();
    if (d.ok) { T.toast('Campaign အသစ် ထည့်ပြီးပါပြီ'); loadDashboard(); } else T.toast(d.error || 'Error', false);
  };

  function renderGeo() {
    const g = dash.geoRules || {};
    document.getElementById('geoEnChk').checked = Boolean(g.enabled);
    document.getElementById('geoModeSel').value = g.mode === 'whitelist' ? 'whitelist' : 'blacklist';
    document.getElementById('geoCountriesInp').value = (g.countries || []).join(', ');
    document.getElementById('geoRegionsInp').value = (g.regions || []).join(', ');
    document.getElementById('geoBlockIpsInp').value = (g.blockedIps || []).join(', ');
    document.getElementById('geoAllowIpsInp').value = (g.allowlistIps || []).join(', ');
    document.getElementById('geoMsgMyInp').value = g.blockMessageMy || '';
    const sel = new Set((g.countries || []).map((x) => x.toUpperCase()));
    const cw = document.getElementById('geoChipsWrap');
    cw.innerHTML = COUNTRIES.map((c) => `<button type="button" class="geo-chip ${sel.has(c) ? 'active' : ''}" data-cc="${c}">${c}</button>`).join('');
    cw.querySelectorAll('.geo-chip').forEach((b) => {
      b.onclick = () => {
        b.classList.toggle('active');
        const picked = [...cw.querySelectorAll('.geo-chip.active')].map((x) => x.dataset.cc);
        document.getElementById('geoCountriesInp').value = picked.join(', ');
      };
    });
  }
  document.getElementById('geoSaveBtn').onclick = async () => {
    const d = await (await fetch('/api/admin/geo', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        enabled: document.getElementById('geoEnChk').checked, mode: document.getElementById('geoModeSel').value,
        countries: document.getElementById('geoCountriesInp').value, regions: document.getElementById('geoRegionsInp').value,
        blockedIps: document.getElementById('geoBlockIpsInp').value, allowlistIps: document.getElementById('geoAllowIpsInp').value,
        blockMessageMy: document.getElementById('geoMsgMyInp').value,
      }),
    })).json();
    if (d.ok) { T.toast('Geo-Blocking Policy သိမ်းဆည်းပြီးပါပြီ'); loadDashboard(); }
  };
  document.getElementById('geoTestBtn').onclick = async () => {
    const c = document.getElementById('geoTestCountry').value.trim(), r = document.getElementById('geoTestRegion').value.trim();
    const d = await (await fetch(`/api/admin/geo/test?country=${encodeURIComponent(c)}&region=${encodeURIComponent(r)}`, { headers: hdr() })).json();
    if (d.ok) document.getElementById('geoTestOut').innerHTML = `Your IP: <strong>${T.esc(d.liveGeo.ip)} (${T.esc(d.liveGeo.country || 'N/A')})</strong> • Result: <strong style="color:${d.verdict.blocked ? '#FB7185' : '#34D399'};">${d.verdict.blocked ? 'BLOCKED (451)' : 'ALLOWED'}</strong> (${T.esc(d.verdict.reason)})`;
  };

  function renderBlueMark() {
    const el = document.getElementById('admBmList');
    el.innerHTML = (dash.blueMarkQueue || []).map((a) => `<div style="padding:11px;border-radius:12px;background:var(--card);border:1px solid ${a.riskLevel === 'HIGH' ? 'rgba(244,63,94,0.5)' : 'var(--border)'};">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><strong>${T.esc(a.channelName)} (@${T.esc(a.handle)}) • ${T.esc(a.actorType.toUpperCase())}</strong><span class="pill ${a.riskLevel === 'HIGH' ? 'pill-red' : a.riskLevel === 'MEDIUM' ? 'pill-amber' : 'pill-green'}">RISK: ${T.esc(a.riskLevel)} (${a.riskScore}/100) • ${T.esc(a.status)}</span></div>
      <div style="font-size:11.5px;color:var(--sub);margin:4px 0;">Email: ${T.esc(a.contactEmail)} • Phone: ${T.esc(a.contactPhone)} • Device: ${T.esc(a.deviceHash)}</div>
      <div style="font-size:11.5px;color:var(--cyan);margin-bottom:8px;">Social: ${T.esc(a.socialProofUrl)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="btn btn-sm btn-success bm-dec" data-id="${T.esc(a.id)}" data-dec="APPROVED_BLUE">Blue Mark ပေး</button><button type="button" class="btn btn-sm btn-primary bm-dec" data-id="${T.esc(a.id)}" data-dec="APPROVED_CREATOR">Creator Tick ပေး</button><button type="button" class="btn btn-sm btn-danger bm-dec" data-id="${T.esc(a.id)}" data-dec="REJECTED">ပယ်ချ</button></div>
    </div>`).join('') || '<div style="color:var(--sub);font-size:12.5px;">စိစစ်ရန် Blue Mark လျှောက်လွှာ မရှိသေးပါ။</div>';
    el.querySelectorAll('.bm-dec').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: b.dataset.dec }) }); T.toast(`Updated: ${b.dataset.dec}`); loadDashboard(); }; });
  }

  function renderBanksTrn() {
    const bEl = document.getElementById('admBanksList');
    bEl.innerHTML = (dash.banks || []).map((b) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:var(--card);border:1px solid var(--border);font-size:12.5px;"><span><strong>${T.esc(b.name)}</strong> — ${T.esc(b.accountNumber)} (${T.esc(b.accountName)})</span><button type="button" class="btn btn-sm btn-danger bk-del" data-id="${T.esc(b.id)}">ဖျက်</button></div>`).join('');
    bEl.querySelectorAll('.bk-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/banks/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
    document.getElementById('admTrnList').innerHTML = (dash.tournaments || []).map((t) => `<div style="padding:8px 10px;border-radius:10px;background:var(--card);border:1px solid var(--border);font-size:12.5px;"><strong>${T.esc(t.title)}</strong> (${T.esc(t.game)}) • ${T.esc(t.prizePool)}</div>`).join('');
  }
  document.getElementById('bkAddBtn').onclick = async () => {
    const d = await (await fetch('/api/admin/banks', { method: 'POST', headers: hdr(), body: JSON.stringify({ name: document.getElementById('bkNameInp').value.trim(), accountName: document.getElementById('bkHolderInp').value.trim(), accountNumber: document.getElementById('bkNumInp').value.trim() }) })).json();
    if (d.ok) { T.toast('ဘဏ်အသစ် ထည့်ပြီးပါပြီ'); loadDashboard(); } else T.toast(d.error || 'Error', false);
  };
  document.getElementById('trnAddBtn').onclick = async () => {
    const d = await (await fetch('/api/admin/tournaments', { method: 'POST', headers: hdr(), body: JSON.stringify({ title: document.getElementById('trnTitleInp').value.trim(), game: document.getElementById('trnGameInp').value.trim(), prizePool: document.getElementById('trnPrizeInp').value.trim() }) })).json();
    if (d.ok) { T.toast('ပြိုင်ပွဲအသစ် ဖွင့်ပြီးပါပြီ'); loadDashboard(); } else T.toast(d.error || 'Error', false);
  };

  document.getElementById('updShopSaveBtn').onclick = async () => {
    await fetch('/api/admin/updates', { method: 'POST', headers: hdr(), body: JSON.stringify({ target: 'shop', minSupportedVersion: document.getElementById('updShopMin').value.trim(), blockLegacyVersions: document.getElementById('updShopBlock').checked }) });
    T.toast('Shop Update Policy သိမ်းပြီး'); loadDashboard();
  };
  document.getElementById('updStudioSaveBtn').onclick = async () => {
    await fetch('/api/admin/updates', { method: 'POST', headers: hdr(), body: JSON.stringify({ target: 'studio', minSupportedVersion: document.getElementById('updStudioMin').value.trim(), blockLegacyVersions: document.getElementById('updStudioBlock').checked }) });
    T.toast('Studio Update Policy သိမ်းပြီး'); loadDashboard();
  };
  document.getElementById('admBackupBtn').onclick = async () => {
    const res = await fetch('/api/admin/backup', { headers: hdr() });
    const blob = await res.blob();
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = u; a.download = `tivo-backup-v46.0-${Date.now()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
  };
})();
