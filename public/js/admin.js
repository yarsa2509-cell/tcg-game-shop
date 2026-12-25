(function () {
  const urlRemote = new URLSearchParams(location.search).get('remote') || '';
  let adminPin = sessionStorage.getItem('tivo_pin') || '';
  let remoteToken = urlRemote || sessionStorage.getItem('tivo_remote') || '';
  let dash = null, selThread = null, trnPostersB64 = [];

  const socket = io(window.TCG_API_BASE || undefined);
  const toast = (m) => { const t = document.getElementById('admToast'); t.textContent = m; t.style.display = 'block'; setTimeout(() => (t.style.display = 'none'), 4500); };

  async function api(path, opts = {}) {
    return (await fetch(window.TCG.api(path), {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(adminPin ? { 'x-admin-pin': adminPin } : {}), ...(remoteToken ? { 'x-remote-token': remoteToken } : {}), ...(opts.headers || {}) },
    })).json();
  }

  async function login(pin, rt = '') {
    const d = await (await fetch(window.TCG.api('/api/admin/login'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin, remoteToken: rt }) })).json();
    if (!d.ok) return (document.getElementById('adminLoginErr').textContent = d.error);
    if (pin) { adminPin = pin; sessionStorage.setItem('tivo_pin', pin); }
    if (rt) { remoteToken = rt; sessionStorage.setItem('tivo_remote', rt); }
    document.getElementById('pinScreen').style.display = 'none';
    document.getElementById('adminShell').style.display = 'grid';
    load();
  }

  document.getElementById('adminLoginBtn').onclick = () => login(document.getElementById('adminPinInput').value.trim());
  document.getElementById('admLogoutBtn').onclick = () => { sessionStorage.clear(); location.href = '/admin.html'; };
  document.getElementById('enableAdminPushBtn').onclick = async () => {
    const r = await window.TCG.enableWebPush({ role: 'admin', adminPin });
    toast(r.ok ? 'Admin နိုတီ ဖွင့်ပြီးပါပြီ!' : r.error);
  };

  const sb = document.getElementById('admSidebar'), ov = document.getElementById('sidebarOverlay');
  document.getElementById('admMenuBtn').onclick = () => { sb.classList.add('open'); ov.classList.add('open'); };
  ov.onclick = () => { sb.classList.remove('open'); ov.classList.remove('open'); };
  document.querySelectorAll('.adm-nav-btn').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('.adm-nav-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      document.querySelectorAll('.adm-view').forEach((v) => (v.style.display = v.id === `view-${b.dataset.view}` ? 'block' : 'none'));
      sb.classList.remove('open'); ov.classList.remove('open');
    };
  });

  async function load() {
    const d = await api('/api/admin/dashboard');
    if (!d.ok) return;
    dash = d;
    document.getElementById('navPendingCount').textContent = d.orders.filter((o) => o.status === 'PENDING_VERIFICATION').length;
    document.getElementById('navRegCount').textContent = d.registrations.filter((r) => r.status === 'PENDING_REVIEW').length;
    document.getElementById('navEscCount').textContent = d.supportThreads.filter((t) => t.escalated || t.unreadByAdmin > 0).length;
    document.getElementById('admViewers').textContent = d.viewerCount || 0;
    document.getElementById('envGroqBadge').textContent = d.envStatus.groqReady ? 'Groq AI: ချိတ်ဆက်ပြီး' : 'Groq AI: Render Env ထည့်ရန်';
    document.getElementById('kpiRev').textContent = window.TCG.formatMmk(d.finance.totalRevenueMmk);
    document.getElementById('kpiPend').textContent = window.TCG.formatMmk(d.finance.pendingMmk);
    renderDeposits(); renderOrders(); renderPricing(); renderGameEventForm(); renderLive(); renderTrns(); renderSupport(); renderUsers(); renderHls(); renderSettings();
  }

  document.getElementById('refBtn').onclick = load;


  function renderDeposits() {
    const w = document.getElementById('depositsTableWrap');
    const list = dash.deposits || [];
    w.innerHTML = list.length
      ? `<div class="table-scroll"><table><thead><tr><th>ID</th><th>User</th><th>ပမာဏ</th><th>Slip</th><th>Status</th><th>လုပ်ဆောင်ရန်</th></tr></thead><tbody>${list.map((d) => `<tr><td><strong>${d.id}</strong></td><td>${window.TCG.escapeHtml(d.userName)} (${d.userId})</td><td><strong>${window.TCG.escapeHtml(d.paidDisplay || window.TCG.formatMmk(d.amountMmk))}</strong><br><small style='color:#6EE7B7;'>Wallet: ${window.TCG.formatMmk(d.amountMmk)}</small><br><small>${d.bankName} • ${d.txnId}</small></td><td>${d.slipUrl ? `<a href="${d.slipUrl}" target="_blank" class="adm-btn adm-btn-ghost">ကြည့်မည်</a>` : '-'}</td><td><span class="status-pill status-${d.status}">${d.status}</span></td><td>${d.status === 'PENDING_VERIFICATION' ? `<button class="adm-btn adm-btn-green dap" data-id="${d.id}">အတည်ပြု (Wallet ထည့်)</button> <button class="adm-btn adm-btn-red drj" data-id="${d.id}">ပယ်ချ</button>` : 'ပြီးစီး'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div style="color:var(--adm-muted);font-size:12.5px;">Wallet ငွေဖြည့်တောင်းဆိုမှု မရှိသေးပါ။</div>';
    w.querySelectorAll('.dap').forEach((b) => (b.onclick = async () => { await api(`/api/admin/deposits/${b.dataset.id}/approve`, { method: 'POST' }); toast('Wallet ထဲ ငွေထည့်သွင်းပြီးပါပြီ!'); load(); }));
    w.querySelectorAll('.drj').forEach((b) => (b.onclick = async () => { const r = prompt('ပယ်ချရသည့်အကြောင်းအရင်း:', 'ပြေစာအတု သို့မဟုတ် ငွေမဝင်ရောက်ပါ'); if (r) { await api(`/api/admin/deposits/${b.dataset.id}/reject`, { method: 'POST', body: JSON.stringify({ reason: r }) }); load(); } }));
  }

  function renderOrders() {
    const w = document.getElementById('ordersTableWrap');
    w.innerHTML = dash.orders.length
      ? `<div class="table-scroll"><table><thead><tr><th>Order</th><th>Game/ID</th><th>Package</th><th>Slip</th><th>Status</th><th>လုပ်ဆောင်ရန်</th></tr></thead><tbody>${dash.orders.map((o) => `<tr><td><strong>${o.id}</strong></td><td>${o.gameName} (${o.gameId})</td><td>${o.packageTitle}<br>${window.TCG.formatMmk(o.priceMmk)}</td><td>${o.slipUrl ? `<a href="${o.slipUrl}" target="_blank" class="adm-btn adm-btn-ghost">ကြည့်မည်</a>` : '-'}</td><td><span class="status-pill status-${o.status}">${o.status}</span></td><td>${o.status === 'PENDING_VERIFICATION' ? `<button class="adm-btn adm-btn-green ap" data-id="${o.id}">အတည်ပြု</button> <button class="adm-btn adm-btn-red rj" data-id="${o.id}">ပယ်ချ</button>` : 'ပြီးစီး'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div style="color:var(--adm-muted);">အော်ဒါမရှိသေးပါ။</div>';
    w.querySelectorAll('.ap').forEach((b) => (b.onclick = async () => { await api(`/api/admin/orders/${b.dataset.id}/approve`, { method: 'POST' }); load(); }));
    w.querySelectorAll('.rj').forEach((b) => (b.onclick = async () => { const r = prompt('ပယ်ချရသည့်အကြောင်းအရင်း:'); if (r) { await api(`/api/admin/orders/${b.dataset.id}/reject`, { method: 'POST', body: JSON.stringify({ reason: r }) }); load(); } }));
  }

  document.getElementById('pricingGameSelect').onchange = () => renderPricing();
  function renderPricing() {
    const gKey = document.getElementById('pricingGameSelect').value;
    const g = dash.games.find((x) => x.key === gKey);
    const w = document.getElementById('pricingTableWrap');
    w.innerHTML = `<div class="table-scroll"><table><thead><tr><th>Package</th><th>ဈေးနှုန်း (MMK)</th><th>လျှော့ဈေး %</th><th>သိမ်းမည်</th></tr></thead><tbody>${g.packages.map((p) => `<tr><td><strong>${p.title}</strong></td><td><input type="number" class="adm-input pp" data-id="${p.id}" value="${p.priceMmk}" style="width:110px;" /></td><td><input type="number" class="adm-input pd" data-id="${p.id}" value="${p.discountPct || 0}" style="width:75px;" /></td><td><button class="adm-btn adm-btn-green sp" data-id="${p.id}">သိမ်းမည်</button></td></tr>`).join('')}</tbody></table></div>`;
    w.querySelectorAll('.sp').forEach((b) => (b.onclick = async () => {
      await api('/api/admin/pricing/package', { method: 'POST', body: JSON.stringify({ gameKey: gKey, id: b.dataset.id, priceMmk: Number(w.querySelector(`.pp[data-id="${b.dataset.id}"]`).value), discountPct: Number(w.querySelector(`.pd[data-id="${b.dataset.id}"]`).value) }) });
      toast('ဈေးနှုန်းသိမ်းပြီးပါပြီ!'); load();
    }));
  }
  document.getElementById('applyGlobalDiscBtn').onclick = async () => {
    await api('/api/admin/pricing/game-discount', { method: 'POST', body: JSON.stringify({ gameKey: document.getElementById('pricingGameSelect').value, discountPct: Number(document.getElementById('globalDiscInput').value || 0) }) });
    toast('လျှော့ဈေး % သတ်မှတ်ပြီးပါပြီ!'); load();
  };


  let evtPosterB64 = '';
  function renderGameEventForm() {
    const g = dash.games.find((x) => x.key === document.getElementById('evtGameSel').value);
    if (!g) return;
    document.getElementById('evtTagIn').value = g.eventTag || '';
    document.getElementById('evtTitleIn').value = g.eventTitle || '';
    document.getElementById('evtSubIn').value = g.eventSubtitle || '';
  }
  document.getElementById('evtGameSel').onchange = renderGameEventForm;
  document.getElementById('evtPosterIn').onchange = async (e) => { if (e.target.files?.[0]) evtPosterB64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('saveEvtBtn').onclick = async () => {
    await api('/api/admin/game-event', { method: 'POST', body: JSON.stringify({ gameKey: document.getElementById('evtGameSel').value, eventTag: document.getElementById('evtTagIn').value, eventTitle: document.getElementById('evtTitleIn').value, eventSubtitle: document.getElementById('evtSubIn').value, eventPosterBase64: evtPosterB64 }) });
    evtPosterB64 = '';
    toast('Game Event Banner သိမ်းဆည်းပြီးပါပြီ!');
    load();
  };

  function renderLive() {
    const lm = dash.liveMatch;
    document.getElementById('remotePairLink').value = `${location.origin}/admin.html?remote=${dash.remotePairToken}`;
    document.getElementById('admStreamType').value = lm.streamType || 'youtube';
    const ss = lm.streamSources || {};
    document.getElementById('admYtUrl').value = ss.youtube || (lm.streamType === 'youtube' ? lm.streamUrl || '' : '');
    document.getElementById('admFbUrl').value = ss.facebook || (lm.streamType === 'facebook' ? lm.streamUrl || '' : '');
    document.getElementById('admTtUrl').value = ss.tiktok || (lm.streamType === 'tiktok' ? lm.streamUrl || '' : '');
    document.getElementById('admStreamUrl').value = ss.hls || (lm.streamType === 'hls' ? lm.streamUrl || '' : '');
    document.getElementById('admMatchTitle').value = lm.matchTitle || '';
    document.getElementById('admTeamAName').value = lm.teamA.name || '';
    document.getElementById('admTeamBName').value = lm.teamB.name || '';
    document.getElementById('scA').textContent = lm.teamA.score;
    document.getElementById('scB').textContent = lm.teamB.score;
    const t = document.getElementById('goLiveToggleBtn');
    t.classList.toggle('offline', !lm.isLive);
    document.getElementById('goLiveLabel').textContent = lm.isLive ? 'LIVE ဖွင့်ထားသည်' : 'Live ပိတ်ထားသည်';
    document.getElementById('admStreamPill').textContent = lm.isLive ? 'Live: ဖွင့်ထား' : 'Live: ပိတ်ထား';
  }
  const patchLive = async (p) => { await api('/api/admin/live', { method: 'POST', body: JSON.stringify(p) }); load(); };
  document.getElementById('copyPairBtn').onclick = () => { navigator.clipboard?.writeText(document.getElementById('remotePairLink').value); toast('ဒုတိယဖုန်း Link ကူးပြီးပါပြီ!'); };
  document.getElementById('goLiveToggleBtn').onclick = () => patchLive({ isLive: !dash.liveMatch.isLive });
  document.getElementById('aPlus').onclick = () => patchLive({ teamAScore: dash.liveMatch.teamA.score + 1 });
  document.getElementById('aMin').onclick = () => patchLive({ teamAScore: Math.max(0, dash.liveMatch.teamA.score - 1) });
  document.getElementById('bPlus').onclick = () => patchLive({ teamBScore: dash.liveMatch.teamB.score + 1 });
  document.getElementById('bMin').onclick = () => patchLive({ teamBScore: Math.max(0, dash.liveMatch.teamB.score - 1) });
  document.getElementById('saveLiveBtn').onclick = () => {
    const stype = document.getElementById('admStreamType').value;
    const sources = {
      youtube: document.getElementById('admYtUrl').value.trim(),
      facebook: document.getElementById('admFbUrl').value.trim(),
      tiktok: document.getElementById('admTtUrl').value.trim(),
      hls: document.getElementById('admStreamUrl').value.trim(),
    };
    const primaryUrl = sources[stype] || sources.youtube || sources.facebook || sources.tiktok || sources.hls || '';
    patchLive({ streamType: stype, streamUrl: primaryUrl, streamSources: sources, matchTitle: document.getElementById('admMatchTitle').value, teamAName: document.getElementById('admTeamAName').value, teamBName: document.getElementById('admTeamBName').value });
  };

  document.getElementById('trnPosters').onchange = async (e) => {
    trnPostersB64 = [];
    for (const f of Array.from(e.target.files || [])) trnPostersB64.push(await window.TCG.fileToBase64(f));
  };
  document.getElementById('pubTrnBtn').onclick = async () => {
    const r = await api('/api/admin/tournaments', { method: 'POST', body: JSON.stringify({ title: document.getElementById('trnTitle').value, prizePool: document.getElementById('trnPrize').value, entryFeeMmk: Number(document.getElementById('trnFee').value || 0), description: document.getElementById('trnDesc').value, postersBase64: trnPostersB64 }) });
    if (!r.ok) return alert(r.error);
    trnPostersB64 = []; document.getElementById('trnTitle').value = ''; document.getElementById('trnDesc').value = '';
    toast('ပြိုင်ပွဲတင်ပြီး ဖောင်ဖွင့်ပေးလိုက်ပါပြီ!'); load();
  };

  function renderTrns() {
    document.getElementById('admTrnList').innerHTML = dash.tournaments.map((t) => `<div class="mod-item" style="display:flex;justify-content:space-between;align-items:center;"><div><strong>${window.TCG.escapeHtml(t.title)}</strong> (${t.prizePool})</div><div><button class="adm-btn adm-btn-amber tg-t" data-id="${t.id}">${t.active ? 'ပိတ်မည်' : 'ဖွင့်မည်'}</button> <button class="adm-btn adm-btn-red dl-t" data-id="${t.id}">ဖျက်မည်</button></div></div>`).join('');
    document.querySelectorAll('.tg-t').forEach((b) => (b.onclick = async () => { await api(`/api/admin/tournaments/${b.dataset.id}/toggle`, { method: 'POST' }); load(); }));
    document.querySelectorAll('.dl-t').forEach((b) => (b.onclick = async () => { await api(`/api/admin/tournaments/${b.dataset.id}`, { method: 'DELETE' }); load(); }));

    document.getElementById('admRegsList').innerHTML = dash.registrations.length
      ? dash.registrations.map((r) => `<div class="mod-item">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div><strong>${window.TCG.escapeHtml(r.squadName)}</strong> • TG: ${window.TCG.escapeHtml(r.leaderTelegram)} • ဖုန်း: ${window.TCG.escapeHtml(r.leaderPhone)}</div>
            <span class="status-pill status-${r.status}">${r.status}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <button class="adm-btn adm-btn-green rg-ok" data-id="${r.id}">အတည်ပြုမည်</button>
            <button class="adm-btn adm-btn-blue rg-m" data-id="${r.id}">ပြိုင်ဘက် &amp; အချိန်ပို့မည်</button>
            <button class="adm-btn adm-btn-ghost rg-lv" data-id="${r.id}" data-s="A">→ Team A</button>
            <button class="adm-btn adm-btn-ghost rg-lv" data-id="${r.id}" data-s="B">→ Team B</button>
          </div>
        </div>`).join('')
      : '<div style="color:var(--adm-muted);">စာရင်းသွင်းထားသော အသင်းမရှိသေးပါ။</div>';
    document.querySelectorAll('.rg-ok').forEach((b) => (b.onclick = async () => { await api(`/api/admin/registrations/${b.dataset.id}/status`, { method: 'POST', body: JSON.stringify({ status: 'APPROVED' }) }); load(); }));
    document.querySelectorAll('.rg-m').forEach((b) => (b.onclick = async () => {
      const opponent = prompt('တွေ့ရမည့် ပြိုင်ဘက်အသင်းနာမည်:');
      const matchTime = prompt('ကစားရမည့် နေ့ရက်နှင့် အချိန် (ဥပမာ ည ၈:၀၀ နာရီ):');
      if (!opponent || !matchTime) return;
      await api(`/api/admin/registrations/${b.dataset.id}/matchup`, { method: 'POST', body: JSON.stringify({ opponent, matchTime }) });
      toast('ပွဲစဉ်အချိန် သီးသန့်ပို့ပြီးပါပြီ!'); load();
    }));
    document.querySelectorAll('.rg-lv').forEach((b) => (b.onclick = async () => { await api(`/api/admin/registrations/${b.dataset.id}/send-to-live`, { method: 'POST', body: JSON.stringify({ side: b.dataset.s }) }); toast('Live Scoreboard ပေါ် တင်ပြီးပါပြီ!'); }));
  }

  function renderSupport() {
    const list = dash.supportThreads || [];
    const lEl = document.getElementById('admThreadList');
    if (!list.length) { lEl.innerHTML = '<div style="padding:12px;color:var(--adm-muted);">စကားပြောခန်း မရှိသေးပါ။</div>'; return; }
    if (!selThread || !list.find((t) => t.id === selThread)) selThread = list[0].id;
    lEl.innerHTML = list.map((t) => `<div class="adm-thread-item ${t.id === selThread ? 'active' : ''} ${t.escalated ? 'escalated' : ''}" data-id="${t.id}"><strong>${window.TCG.escapeHtml(t.userName)}</strong> (${t.userId})</div>`).join('');
    lEl.querySelectorAll('.adm-thread-item').forEach((e) => (e.onclick = () => { selThread = e.dataset.id; renderSupport(); }));
    const active = list.find((t) => t.id === selThread);
    const mEl = document.getElementById('admChatMsgs');
    mEl.innerHTML = active.messages.map((m) => `<div style="align-self:${m.sender === 'admin' ? 'flex-end' : 'flex-start'};padding:8px 12px;border-radius:10px;background:${m.sender === 'admin' ? '#10B981' : 'var(--adm-panel)'};color:${m.sender === 'admin' ? '#052E16' : '#FFF'};max-width:82%;">${window.TCG.escapeHtml(m.text)}</div>`).join('');
    mEl.scrollTop = mEl.scrollHeight;
  }
  document.getElementById('admSupForm').onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById('admSupIn');
    if (!selThread || !inp.value.trim()) return;
    await api(`/api/admin/support/${selThread}/reply`, { method: 'POST', body: JSON.stringify({ text: inp.value.trim() }) });
    inp.value = ''; load();
  };

  function renderUsers(q = '') {
    const list = (dash.users || []).filter((u) => !q || `${u.userId} ${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
    const w = document.getElementById('admUsersWrap');
    w.innerHTML = list.length ? list.map((u) => `
      <div class="mod-item" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div><strong>${window.TCG.escapeHtml(u.name)}</strong> • ID: <code>${u.userId}</code></div>
        <div style="display:flex;gap:6px;">
          <button class="adm-btn adm-btn-ghost cp-uid" data-id="${u.userId}">ID ကူးမည်</button>
          <button class="adm-btn adm-btn-blue nt-uid" data-id="${u.userId}">နိုတီပို့မည်</button>
        </div>
      </div>`).join('') : '<div style="color:var(--adm-muted);">အသုံးပြုသူ မတွေ့ပါ။</div>';
    w.querySelectorAll('.cp-uid').forEach((b) => (b.onclick = () => { navigator.clipboard?.writeText(b.dataset.id); toast(`ID ${b.dataset.id} ကူးပြီးပါပြီ!`); }));
    w.querySelectorAll('.nt-uid').forEach((b) => (b.onclick = async () => {
      const body = prompt(`User ${b.dataset.id} ထံ သီးသန့်ပို့မည့် သတိပေးစာ:`);
      if (!body) return;
      await api('/api/admin/notify-user', { method: 'POST', body: JSON.stringify({ targetUserId: b.dataset.id, title: 'TIVO Gaming Shop', body }) });
      toast('သီးသန့်သတိပေးချက် ပို့ပြီးပါပြီ!');
    }));
  }
  document.getElementById('userSearchIn').oninput = (e) => renderUsers(e.target.value.trim());
  document.getElementById('broadcastAllBtn').onclick = async () => {
    const body = prompt('အသုံးပြုသူအားလုံးထံ ပို့မည့် သတိပေးစာ (Broadcast):');
    if (!body) return;
    await api('/api/admin/notify-user', { method: 'POST', body: JSON.stringify({ targetUserId: '', title: 'TIVO Gaming Shop', body }) });
    toast('အသုံးပြုသူအားလုံးထံ သတိပေးချက် ပို့ပြီးပါပြီ!');
  };

  document.getElementById('pubHlBtn').onclick = async () => {
    await api('/api/admin/highlights', { method: 'POST', body: JSON.stringify({ title: document.getElementById('hlTitle').value, videoUrl: document.getElementById('hlUrl').value, summary: document.getElementById('hlSum').value }) });
    document.getElementById('hlTitle').value = ''; document.getElementById('hlUrl').value = ''; document.getElementById('hlSum').value = '';
    load();
  };
  function renderHls() {
    document.getElementById('admHlList').innerHTML = dash.highlights.map((h) => `<div class="mod-item" style="display:flex;justify-content:space-between;"><span>${window.TCG.escapeHtml(h.title)}</span><button class="adm-btn adm-btn-red dl-hl" data-id="${h.id}">ဖျက်မည်</button></div>`).join('');
    document.querySelectorAll('.dl-hl').forEach((b) => (b.onclick = async () => { await api(`/api/admin/highlights/${b.dataset.id}`, { method: 'DELETE' }); load(); }));
  }

  function renderSettings() {
    document.getElementById('socTg').value = dash.socialLinks.telegram || '';
    document.getElementById('socFb').value = dash.socialLinks.facebook || '';
    document.getElementById('socTt').value = dash.socialLinks.tiktok || '';
    document.getElementById('socVb').value = dash.socialLinks.viber || '';
    if (dash.exchangeRates) { document.getElementById('rateThbIn').value = dash.exchangeRates.thbToMmk || 130; document.getElementById('rateUsdIn').value = dash.exchangeRates.usdToMmk || 4500; }
    document.getElementById('admBanksWrap').innerHTML = dash.banks.map((b, i) => `
      <div class="mod-item">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong>${window.TCG.escapeHtml(b.name)} (${b.currency || 'MMK'})</strong>
          ${b.qrUrl ? `<a href="${b.qrUrl}" target="_blank" style="font-size:11.5px;color:#6EE7B7;">QR ပုံတင်ပြီး ✓ (ကြည့်မည်)</a>` : '<span style="font-size:11px;color:var(--adm-muted);">QR ပုံမတင်ရသေး (Auto QR သုံးနေ)</span>'}
        </div>
        <div class="adm-form-row" style="margin-bottom:8px;">
          <input class="adm-input bn" data-i="${i}" value="${window.TCG.escapeHtml(b.accountName)}" placeholder="Account Name" />
          <input class="adm-input bnum" data-i="${i}" value="${window.TCG.escapeHtml(b.accountNumber)}" placeholder="Account Number" />
        </div>
        ${b.key === 'krungthai' ? `<div style="margin-bottom:8px;"><input class="adm-input bpp" data-i="${i}" value="${window.TCG.escapeHtml(b.promptPayId || '')}" placeholder="Thai PromptPay Phone/ID (QR Auto-Generate အတွက်)" /></div>` : ''}
        ${b.key !== 'visa' ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><label class="adm-label" style="margin:0;">QR Code ဓာတ်ပုံတင်ရန်:</label><input type="file" accept="image/*" class="adm-input bqr-in" data-key="${b.key}" style="max-width:240px;padding:6px;" /></div>` : ''}
      </div>`).join('');
    document.querySelectorAll('.bqr-in').forEach((inp) => {
      inp.onchange = async (e) => {
        if (!e.target.files?.[0]) return;
        const b64 = await window.TCG.fileToBase64(e.target.files[0]);
        const r = await api('/api/admin/banks/qr', { method: 'POST', body: JSON.stringify({ bankKey: inp.dataset.key, qrBase64: b64 }) });
        if (r.ok) { toast(`${inp.dataset.key} QR Code တင်ပြီးပါပြီ!`); load(); }
      };
    });
    document.getElementById('envStatusText').innerHTML = `Groq AI Key: <strong>${dash.envStatus.groqReady ? 'ချိတ်ဆက်ပြီး ✓' : 'Render Env (GROQ_API_KEY) တွင်ထည့်ပါ'}</strong><br>Google Login ID: <strong>${dash.envStatus.googleReady ? 'ချိတ်ဆက်ပြီး ✓' : 'Render Env (GOOGLE_CLIENT_ID) တွင်ထည့်ပါ'}</strong><br>Auto Top-Up API: <strong>${dash.envStatus.supplierLive ? 'Live API ချိတ်ဆက်ပြီး ✓' : 'Manual Verified Mode'}</strong><br>Stripe Visa Gateway: <strong>${dash.envStatus.stripeReady ? 'Live Stripe Visa ချိတ်ဆက်ပြီး ✓' : 'Render Env (STRIPE_SECRET_KEY) ထည့်လျှင် Auto Visa ရမည်'}</strong>`;
  }
  document.getElementById('saveSocBtn').onclick = async () => {
    await api('/api/admin/social-links', { method: 'POST', body: JSON.stringify({ telegram: document.getElementById('socTg').value, facebook: document.getElementById('socFb').value, tiktok: document.getElementById('socTt').value, viber: document.getElementById('socVb').value }) });
    toast('ဆိုရှယ်လင့်ခ်များ သိမ်းဆည်းပြီးပါပြီ!');
  };
  document.getElementById('saveRatesBtn').onclick = async () => {
    await api('/api/admin/exchange-rates', { method: 'POST', body: JSON.stringify({ thbToMmk: Number(document.getElementById('rateThbIn').value), usdToMmk: Number(document.getElementById('rateUsdIn').value) }) });
    toast('ငွေလဲနှုန်း သိမ်းဆည်းပြီးပါပြီ!');
  };
  document.getElementById('testGroqBtn').onclick = async () => {
    const out = document.getElementById('testGroqResult');
    out.textContent = 'Groq AI စမ်းသပ်နေပါသည်...';
    const r = await api('/api/admin/test-groq');
    out.innerHTML = r.ok
      ? `<span style="color:#6EE7B7;">✓ Groq AI အလုပ်လုပ်နေပါသည်! (Model: <strong>${r.model}</strong>)</span>`
      : `<span style="color:#FCA5A5;">✕ Groq AI မရသေးပါ: ${window.TCG.escapeHtml(r.error)}</span>`;
  };
  document.getElementById('saveBanksBtn').onclick = async () => {
    const banks = dash.banks.map((b, i) => ({ ...b, accountName: document.querySelector(`.bn[data-i="${i}"]`).value, accountNumber: document.querySelector(`.bnum[data-i="${i}"]`).value, ...(document.querySelector(`.bpp[data-i="${i}"]`) ? { promptPayId: document.querySelector(`.bpp[data-i="${i}"]`).value.trim() } : {}) }));
    await api('/api/admin/banks', { method: 'POST', body: JSON.stringify({ banks }) });
    toast('ဘဏ်အချက်အလက် သိမ်းဆည်းပြီးပါပြီ!');
  };

  socket.on('admin:new-order', () => { if (adminPin || remoteToken) { toast('အော်ဒါအသစ် ဝင်လာပါသည်!'); load(); } });
  socket.on('admin:new-deposit', () => { if (adminPin || remoteToken) { toast('Wallet ငွေဖြည့်ပြေစာအသစ် ဝင်လာပါသည်!'); load(); } });
  socket.on('admin:new-registration', () => { if (adminPin || remoteToken) { toast('ပြိုင်ပွဲစာရင်းအသစ် ဝင်လာပါသည်!'); load(); } });
  socket.on('admin:support-escalated', (e) => { if (adminPin || remoteToken) { toast(`အရေးကြီး အကူအညီ: ${e.userName}`); load(); } });
  socket.on('live:viewers', (n) => { const el = document.getElementById('admViewers'); if (el) el.textContent = n; });

  if (remoteToken) login('', remoteToken);
  else if (adminPin) login(adminPin);
})();
