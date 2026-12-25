(function () {
  const urlParams = new URLSearchParams(location.search);
  const urlRemoteToken = urlParams.get('remote') || '';

  let adminPin = sessionStorage.getItem('tcg_admin_pin') || '';
  let remoteToken = urlRemoteToken || sessionStorage.getItem('tcg_remote_token') || '';
  let dash = null;
  let searchQuery = '';
  let selectedThreadId = null;
  let trnPosterBase64 = null;
  let hlThumbBase64 = null;

  const socket = io(window.TCG_API_BASE || undefined);

  function showToast(msg) {
    const t = document.getElementById('admToast');
    t.textContent = msg;
    t.style.display = 'block';
    setTimeout(() => (t.style.display = 'none'), 5500);
  }

  async function apiAdmin(path, options = {}) {
    const res = await fetch(window.TCG.api(path), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(adminPin ? { 'x-admin-pin': adminPin } : {}),
        ...(remoteToken ? { 'x-remote-token': remoteToken } : {}),
        ...(options.headers || {}),
      },
    });
    return res.json();
  }

  async function tryLogin(pin, rToken = '') {
    const d = await (await fetch(window.TCG.api('/api/admin/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, remoteToken: rToken }),
    })).json();
    if (!d.ok) {
      document.getElementById('adminLoginErr').textContent = d.error;
      return;
    }
    if (pin) { adminPin = pin; sessionStorage.setItem('tcg_admin_pin', pin); }
    if (rToken) { remoteToken = rToken; sessionStorage.setItem('tcg_remote_token', rToken); }
    document.getElementById('pinScreen').style.display = 'none';
    document.getElementById('adminShell').style.display = 'grid';
    await loadDashboard();
    if (d.mode === 'remote') switchView('live');
  }

  document.getElementById('adminLoginBtn').onclick = () => tryLogin(document.getElementById('adminPinInput').value.trim());
  document.getElementById('adminPinInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('adminLoginBtn').click(); });
  document.getElementById('admLogoutBtn').onclick = () => { sessionStorage.clear(); location.href = '/admin.html'; };

  // Enable Admin Background Push Notifications
  document.getElementById('enableAdminPushBtn').onclick = async () => {
    const r = await window.TCG.enableWebPush({ role: 'admin', adminPin });
    if (!r.ok) return alert(r.error || 'Push error');
    document.getElementById('enableAdminPushBtn').textContent = 'Admin Push ON ✓';
    showToast('Admin Background Push Notifications Enabled! You will receive Order, Squad & AI Escalation alerts even when closed.');
  };

  // Sidebar & Navigation
  const sidebar = document.getElementById('admSidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const closeSidebar = () => { sidebar.classList.remove('open'); overlay.classList.remove('open'); };
  document.getElementById('admMenuBtn').onclick = () => { sidebar.classList.add('open'); overlay.classList.add('open'); };
  overlay.onclick = closeSidebar;

  function switchView(viewName) {
    document.querySelectorAll('.adm-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
    document.querySelectorAll('.adm-view').forEach((v) => (v.style.display = v.id === `view-${viewName}` ? 'block' : 'none'));
    closeSidebar();
  }
  document.querySelectorAll('.adm-nav-btn').forEach((b) => (b.onclick = () => switchView(b.dataset.view)));

  // Detail Lightbox Modal
  window.openDetailModal = (title, html) => {
    document.getElementById('detailModalTitle').textContent = title;
    document.getElementById('detailModalBody').innerHTML = html;
    document.getElementById('detailModal').classList.add('open');
  };
  document.getElementById('closeDetailModal').onclick = () => document.getElementById('detailModal').classList.remove('open');
  document.getElementById('detailModal').onclick = (e) => { if (e.target.id === 'detailModal') e.currentTarget.classList.remove('open'); };

  document.getElementById('admSearchInput').oninput = (e) => { searchQuery = e.target.value.trim().toLowerCase(); if (dash) renderOrders(); };
  document.getElementById('refreshOrdersBtn').onclick = loadDashboard;

  async function loadDashboard() {
    const d = await apiAdmin('/api/admin/dashboard');
    if (!d.ok) return;
    dash = d;

    const pendingOrders = d.orders.filter((o) => o.status === 'PENDING_VERIFICATION').length;
    const pendingRegs = (d.registrations || []).filter((r) => r.status === 'PENDING_REVIEW').length;
    const escCount = (d.supportThreads || []).filter((t) => t.escalated || t.unreadByAdmin > 0).length;
    const openReports = d.reports.filter((r) => r.status === 'OPEN').length;

    document.getElementById('navPendingCount').textContent = pendingOrders;
    document.getElementById('navRegCount').textContent = pendingRegs;
    document.getElementById('navEscCount').textContent = escCount;
    document.getElementById('navReportCount').textContent = openReports;
    document.getElementById('admViewers').textContent = d.viewerCount || 0;

    // Finance KPIs
    document.getElementById('kpiTotalRev').textContent = window.TCG.formatMmk(d.finance.totalRevenueMmk + d.finance.tournamentRevenueMmk);
    document.getElementById('kpiTodayRev').textContent = window.TCG.formatMmk(d.finance.todayRevenueMmk);
    document.getElementById('kpiPendingMmk').textContent = window.TCG.formatMmk(d.finance.pendingMmk);
    document.getElementById('kpiPushSubs').textContent = `${d.finance.pushSubscribersUsers} / ${d.finance.pushSubscribersAdmins}`;

    syncLiveUI();
    renderOrders();
    renderPricing();
    renderTournaments();
    renderSupport();
    renderModeration();
    renderHighlights();
    renderSettings();
    renderLogs();
    loadOfficialAssets();
  }

  // ---------------- LIVE + 2-PHONE + MULTISTREAM ----------------
  function syncLiveUI() {
    const lm = dash.liveMatch;
    document.getElementById('ctrlSubTitle').textContent = `${lm.matchTitle} • ${lm.formatLabel}`;
    document.getElementById('quickGameSelect').value = lm.game;
    document.getElementById('ctrlLogoA').src = lm.teamA.logo;
    document.getElementById('ctrlLogoB').src = lm.teamB.logo;
    document.getElementById('ctrlNameA').textContent = lm.teamA.name;
    document.getElementById('ctrlNameB').textContent = lm.teamB.name;
    document.getElementById('ctrlScoreA').textContent = lm.teamA.score;
    document.getElementById('ctrlScoreB').textContent = lm.teamB.score;

    const toggle = document.getElementById('goLiveToggleBtn');
    toggle.classList.toggle('offline', !lm.isLive);
    document.getElementById('goLiveLabel').textContent = lm.isLive ? '[ GO LIVE ]' : '[ OFFLINE ]';
    const sp = document.getElementById('admStreamPill');
    sp.textContent = lm.isLive ? 'Stream: LIVE' : 'Stream: OFFLINE';
    sp.className = lm.isLive ? 't-pill red' : 't-pill';

    // 2-Phone Pair Link
    const pairLink = `${location.origin}/admin.html?remote=${dash.runtimeSettings.remotePairToken}`;
    document.getElementById('remotePairLink').value = pairLink;

    document.getElementById('admMatchTitle').value = lm.matchTitle || '';
    document.getElementById('admFormat').value = lm.formatLabel || '';
    document.getElementById('admTeamAName').value = lm.teamA.name || '';
    document.getElementById('admTeamBName').value = lm.teamB.name || '';
    document.getElementById('admStreamUrl').value = lm.streamUrl || '';
    document.getElementById('admStreamType').value = lm.streamType || 'hls';
    document.getElementById('admAdTitle').value = lm.adBanner?.title || '';
    document.getElementById('admAdSub').value = lm.adBanner?.subtitle || '';

    const ms = lm.multistream || {};
    document.getElementById('msYtOn').checked = Boolean(ms.youtube?.enabled);
    document.getElementById('msYtUrl').value = ms.youtube?.serverUrl || 'rtmp://a.rtmp.youtube.com/live2/';
    document.getElementById('msYtKey').value = ms.youtube?.streamKey || '';
    document.getElementById('msFbOn').checked = Boolean(ms.facebook?.enabled);
    document.getElementById('msFbUrl').value = ms.facebook?.serverUrl || 'rtmps://live-api-s.facebook.com:443/rtmp/';
    document.getElementById('msFbKey').value = ms.facebook?.streamKey || '';
    document.getElementById('msTtOn').checked = Boolean(ms.tiktok?.enabled);
    document.getElementById('msTtUrl').value = ms.tiktok?.serverUrl || '';
    document.getElementById('msTtKey').value = ms.tiktok?.streamKey || '';

    const activeRelays = Object.keys(dash.relayStatus || {});
    document.getElementById('relayStatusOut').textContent = activeRelays.length
      ? `Active Multistream Relays: ${activeRelays.join(', ').toUpperCase()}`
      : 'No active server RTMP relays running.';
  }

  async function patchLive(payload) {
    const r = await apiAdmin('/api/admin/live', { method: 'POST', body: JSON.stringify(payload) });
    if (r.ok) { dash.liveMatch = r.liveMatch; syncLiveUI(); }
  }

  document.getElementById('goLiveToggleBtn').onclick = () => patchLive({ isLive: !dash.liveMatch.isLive });
  document.getElementById('quickGameSelect').onchange = (e) => patchLive({ game: e.target.value });
  document.getElementById('btnAPlus').onclick = () => patchLive({ teamAScore: dash.liveMatch.teamA.score + 1 });
  document.getElementById('btnAMinus').onclick = () => patchLive({ teamAScore: Math.max(0, dash.liveMatch.teamA.score - 1) });
  document.getElementById('btnBPlus').onclick = () => patchLive({ teamBScore: dash.liveMatch.teamB.score + 1 });
  document.getElementById('btnBMinus').onclick = () => patchLive({ teamBScore: Math.max(0, dash.liveMatch.teamB.score - 1) });
  document.getElementById('quickLogoA').onchange = async (e) => { if (e.target.files?.[0]) patchLive({ teamALogoBase64: await window.TCG.fileToBase64(e.target.files[0]) }); };
  document.getElementById('quickLogoB').onchange = async (e) => { if (e.target.files?.[0]) patchLive({ teamBLogoBase64: await window.TCG.fileToBase64(e.target.files[0]) }); };

  document.getElementById('copyPairLinkBtn').onclick = () => {
    navigator.clipboard?.writeText(document.getElementById('remotePairLink').value);
    document.getElementById('copyPairLinkBtn').textContent = 'Copied ✓';
    setTimeout(() => (document.getElementById('copyPairLinkBtn').textContent = 'Copy 2nd Phone Link'), 1800);
  };
  document.getElementById('regenPairBtn').onclick = async () => {
    await apiAdmin('/api/admin/settings', { method: 'POST', body: JSON.stringify({ regeneratePairToken: true }) });
    loadDashboard();
  };

  document.getElementById('saveFullLiveBtn').onclick = async () => {
    await patchLive({
      matchTitle: document.getElementById('admMatchTitle').value,
      formatLabel: document.getElementById('admFormat').value,
      teamAName: document.getElementById('admTeamAName').value,
      teamBName: document.getElementById('admTeamBName').value,
      streamUrl: document.getElementById('admStreamUrl').value,
      streamType: document.getElementById('admStreamType').value,
      adBanner: { title: document.getElementById('admAdTitle').value, subtitle: document.getElementById('admAdSub').value },
    });
    showToast('Live Arena settings updated across all viewers!');
  };

  document.getElementById('startRelayBtn').onclick = async () => {
    const multistream = {
      youtube: { enabled: document.getElementById('msYtOn').checked, serverUrl: document.getElementById('msYtUrl').value, streamKey: document.getElementById('msYtKey').value },
      facebook: { enabled: document.getElementById('msFbOn').checked, serverUrl: document.getElementById('msFbUrl').value, streamKey: document.getElementById('msFbKey').value },
      tiktok: { enabled: document.getElementById('msTtOn').checked, serverUrl: document.getElementById('msTtUrl').value, streamKey: document.getElementById('msTtKey').value },
    };
    const r = await apiAdmin('/api/admin/multistream/start', {
      method: 'POST',
      body: JSON.stringify({ sourceUrl: document.getElementById('admStreamUrl').value, multistream }),
    });
    document.getElementById('relayStatusOut').textContent = r.ok ? `Multistream Response: ${JSON.stringify(r.results)}` : r.error;
  };
  document.getElementById('stopRelayBtn').onclick = async () => {
    await apiAdmin('/api/admin/multistream/stop', { method: 'POST' });
    loadDashboard();
  };

  // ---------------- ORDERS ----------------
  function renderOrders() {
    const wrap = document.getElementById('ordersTableWrap');
    const filtered = dash.orders.filter((o) => !searchQuery || `${o.id} ${o.gameId} ${o.txnId} ${o.gameName} ${o.senderName}`.toLowerCase().includes(searchQuery));
    if (!filtered.length) {
      wrap.innerHTML = '<div style="font-size:12.5px;color:var(--adm-muted);">စစ်ဆေးရန် အော်ဒါမရှိသေးပါ။</div>';
      return;
    }
    wrap.innerHTML = `<div class="table-scroll"><table>
      <thead><tr><th>Order</th><th>Game &amp; ID</th><th>Package / MMK</th><th>Bank / Txn</th><th>Slip</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${filtered
        .map(
          (o) => `<tr>
        <td><strong>${o.id}</strong></td>
        <td>${o.gameName}<br><strong>${o.gameId}${o.serverId ? ` (${o.serverId})` : ''}</strong></td>
        <td>${o.packageTitle}<br><strong style="color:#60A5FA;">${window.TCG.formatMmk(o.priceMmk)}</strong></td>
        <td>${o.bankName}<br><strong>${window.TCG.escapeHtml(o.txnId)}</strong></td>
        <td>${o.slipUrl ? `<img class="slip-mini" src="${o.slipUrl}" onclick="openDetailModal('${o.id} Slip','<img src=\'${o.slipUrl}\' style=\'width:100%;border-radius:8px;\' />')" />` : '-'}</td>
        <td><span class="status-pill status-${o.status}">${o.status.replace('_', ' ')}</span></td>
        <td>${
          o.status === 'PENDING_VERIFICATION'
            ? `<div style="display:flex;flex-direction:column;gap:5px;"><button class="adm-btn adm-btn-green approve-btn" data-id="${o.id}">Approve &amp; Send</button><button class="adm-btn adm-btn-red reject-btn" data-id="${o.id}">Reject Fake</button></div>`
            : `<span style="font-size:11px;color:var(--adm-muted);">${window.TCG.escapeHtml(o.supplierRef || 'Done')}</span>`
        }</td>
      </tr>`
        )
        .join('')}</tbody></table></div>`;
    wrap.querySelectorAll('.approve-btn').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('ဘဏ်ငွေဝင်ကြောင်း စစ်ပြီးပါပြီလား?')) return;
        const r = await apiAdmin(`/api/admin/orders/${b.dataset.id}/approve`, { method: 'POST' });
        if (!r.ok) alert(r.error);
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.reject-btn').forEach((b) => {
      b.onclick = async () => {
        const reason = prompt('ပယ်ချရသည့် အကြောင်းအရင်း:', 'ငွေလွှဲအစစ်အမှန် မဝင်ရောက်ပါ (ပြေစာအတု/မမှန်ကန်ပါ)');
        if (!reason) return;
        await apiAdmin(`/api/admin/orders/${b.dataset.id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) });
        loadDashboard();
      };
    });
  }

  // ---------------- PRICING & DISCOUNT % ----------------
  document.getElementById('pricingGameSelect').onchange = () => renderPricing();
  function renderPricing() {
    const gKey = document.getElementById('pricingGameSelect').value;
    const game = dash.games.find((g) => g.key === gKey);
    if (!game) return;
    const wrap = document.getElementById('pricingTableWrap');
    wrap.innerHTML = `<div class="table-scroll"><table>
      <thead><tr><th>Package</th><th>Base Price (MMK)</th><th>Discount %</th><th>Final Price</th><th>Supplier SKU</th><th>Actions</th></tr></thead>
      <tbody>${game.packages
        .map((p) => {
          const disc = Number(p.discountPct || 0);
          const fin = disc > 0 ? Math.round(p.priceMmk * (1 - disc / 100)) : p.priceMmk;
          return `<tr>
            <td><strong>${window.TCG.escapeHtml(p.title)}</strong><br><span style="font-size:11px;color:var(--adm-muted);">${window.TCG.escapeHtml(p.amount)}</span></td>
            <td><input type="number" class="adm-input p-price" data-id="${p.id}" value="${p.priceMmk}" style="width:110px;" /></td>
            <td><input type="number" min="0" max="80" class="adm-input p-disc" data-id="${p.id}" value="${disc}" style="width:76px;" /></td>
            <td><strong style="color:#6EE7B7;">${window.TCG.formatMmk(fin)}</strong></td>
            <td><input class="adm-input p-sku" data-id="${p.id}" value="${window.TCG.escapeHtml(p.supplierSku || p.id)}" style="width:125px;" /></td>
            <td><div style="display:flex;gap:5px;">
              <button class="adm-btn adm-btn-green save-pkg" data-id="${p.id}">Save</button>
              <button class="adm-btn adm-btn-red del-pkg" data-id="${p.id}">Del</button>
            </div></td>
          </tr>`;
        })
        .join('')}</tbody></table></div>`;

    wrap.querySelectorAll('.save-pkg').forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.id;
        await apiAdmin('/api/admin/pricing/package', {
          method: 'POST',
          body: JSON.stringify({
            gameKey: gKey,
            id,
            priceMmk: Number(wrap.querySelector(`.p-price[data-id="${id}"]`).value),
            discountPct: Number(wrap.querySelector(`.p-disc[data-id="${id}"]`).value),
            supplierSku: wrap.querySelector(`.p-sku[data-id="${id}"]`).value,
          }),
        });
        showToast('Package price & discount saved!');
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.del-pkg').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Delete this package?')) return;
        await apiAdmin(`/api/admin/pricing/package/${gKey}/${b.dataset.id}`, { method: 'DELETE' });
        loadDashboard();
      };
    });
  }

  document.getElementById('applyGlobalDiscBtn').onclick = async () => {
    const gKey = document.getElementById('pricingGameSelect').value;
    const disc = Number(document.getElementById('globalDiscInput').value || 0);
    await apiAdmin('/api/admin/pricing/game-discount', { method: 'POST', body: JSON.stringify({ gameKey: gKey, discountPct: disc }) });
    showToast(`Applied ${disc}% discount to all ${gKey.toUpperCase()} packages!`);
    loadDashboard();
  };

  document.getElementById('addPkgBtn').onclick = async () => {
    const gKey = document.getElementById('pricingGameSelect').value;
    await apiAdmin('/api/admin/pricing/package', {
      method: 'POST',
      body: JSON.stringify({
        gameKey: gKey,
        title: document.getElementById('newPkgTitle').value,
        amount: document.getElementById('newPkgAmount').value,
        priceMmk: Number(document.getElementById('newPkgPrice').value),
        discountPct: Number(document.getElementById('newPkgDisc').value || 0),
        supplierSku: document.getElementById('newPkgSku').value,
      }),
    });
    document.getElementById('newPkgTitle').value = '';
    document.getElementById('newPkgPrice').value = '';
    showToast('New package added!');
    loadDashboard();
  };

  // ---------------- TOURNAMENTS & SQUADS ----------------
  document.getElementById('trnPosterFile').onchange = async (e) => {
    if (e.target.files?.[0]) trnPosterBase64 = await window.TCG.fileToBase64(e.target.files[0]);
  };
  document.getElementById('publishTrnBtn').onclick = async () => {
    const r = await apiAdmin('/api/admin/tournaments', {
      method: 'POST',
      body: JSON.stringify({
        title: document.getElementById('trnTitle').value,
        game: document.getElementById('trnGame').value,
        format: document.getElementById('trnFormat').value,
        prizePool: document.getElementById('trnPrize').value,
        entryFeeMmk: Number(document.getElementById('trnFee').value || 0),
        scheduleText: document.getElementById('trnSchedule').value,
        description: document.getElementById('trnDesc').value,
        posterBase64: trnPosterBase64,
        active: true,
      }),
    });
    if (!r.ok) return alert(r.error);
    document.getElementById('trnTitle').value = '';
    document.getElementById('trnDesc').value = '';
    trnPosterBase64 = null;
    showToast('Tournament Published! Registration form is now OPEN & Users notified.');
    loadDashboard();
  };

  function renderTournaments() {
    const listWrap = document.getElementById('admTrnList');
    listWrap.innerHTML = (dash.tournaments || []).length
      ? `<div class="table-scroll"><table><thead><tr><th>Poster</th><th>Tournament</th><th>Prize / Fee</th><th>Status</th><th>Action</th></tr></thead><tbody>${dash.tournaments
          .map(
            (t) => `<tr>
          <td><img src="${t.posterUrl}" style="width:66px;height:38px;object-fit:cover;border-radius:6px;" /></td>
          <td><strong>${window.TCG.escapeHtml(t.title)}</strong><br><span style="font-size:11px;color:var(--adm-muted);">${window.TCG.escapeHtml(t.game)} &bull; ${window.TCG.escapeHtml(t.scheduleText)}</span></td>
          <td><strong style="color:#FDE047;">${window.TCG.escapeHtml(t.prizePool)}</strong><br><span style="font-size:11px;">Fee: ${window.TCG.formatMmk(t.entryFeeMmk)}</span></td>
          <td><span class="status-pill ${t.active ? 'status-APPROVED' : 'status-REJECTED'}">${t.active ? 'OPEN' : 'CLOSED'}</span></td>
          <td><div style="display:flex;gap:6px;">
            <button class="adm-btn adm-btn-amber tog-trn" data-id="${t.id}">${t.active ? 'Close' : 'Open'}</button>
            <button class="adm-btn adm-btn-red del-trn" data-id="${t.id}">Del</button>
          </div></td>
        </tr>`
          )
          .join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--adm-muted);">ပြိုင်ပွဲ မတင်ရသေးပါ (User ဘက်တွင် ဖောင်မပေါ်သေးပါ)။</div>';

    listWrap.querySelectorAll('.tog-trn').forEach((b) => (b.onclick = async () => { await apiAdmin(`/api/admin/tournaments/${b.dataset.id}/toggle`, { method: 'POST' }); loadDashboard(); }));
    listWrap.querySelectorAll('.del-trn').forEach((b) => (b.onclick = async () => { if (confirm('Delete tournament?')) { await apiAdmin(`/api/admin/tournaments/${b.dataset.id}`, { method: 'DELETE' }); loadDashboard(); } }));

    // Registrations Table
    const regWrap = document.getElementById('admRegsList');
    regWrap.innerHTML = (dash.registrations || []).length
      ? `<div class="table-scroll"><table><thead><tr><th>Squad &amp; Logo</th><th>Tournament</th><th>Leader TG / Phone</th><th>Players &amp; Slip</th><th>Status</th><th>Actions</th></tr></thead><tbody>${dash.registrations
          .map(
            (r, idx) => `<tr>
          <td><div style="display:flex;align-items:center;gap:8px;"><img src="${r.squadLogoUrl}" style="width:36px;height:36px;border-radius:8px;object-fit:cover;" /><strong>${window.TCG.escapeHtml(r.squadName)}</strong></div></td>
          <td>${window.TCG.escapeHtml(r.tournamentTitle)}</td>
          <td><strong>${window.TCG.escapeHtml(r.leaderTelegram)}</strong><br><span style="font-size:11px;color:var(--adm-muted);">${window.TCG.escapeHtml(r.leaderPhone)}</span></td>
          <td><button class="adm-btn adm-btn-blue view-reg-btn" data-idx="${idx}">View Roster (${r.players.length}) &amp; Slip</button></td>
          <td><span class="status-pill status-${r.status}">${r.status.replace('_', ' ')}</span></td>
          <td><div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button class="adm-btn adm-btn-green reg-act" data-id="${r.id}" data-st="APPROVED">Approve</button>
            <button class="adm-btn adm-btn-red reg-act" data-id="${r.id}" data-st="REJECTED">Reject</button>
            <button class="adm-btn adm-btn-ghost send-live-btn" data-id="${r.id}" data-side="A">→ Team A</button>
            <button class="adm-btn adm-btn-ghost send-live-btn" data-id="${r.id}" data-side="B">→ Team B</button>
          </div></td>
        </tr>`
          )
          .join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--adm-muted);">Squad စာရင်းသွင်းမှု မရှိသေးပါ။</div>';

    regWrap.querySelectorAll('.view-reg-btn').forEach((b) => {
      b.onclick = () => {
        const r = dash.registrations[Number(b.dataset.idx)];
        const playersHtml = r.players
          .map(
            (p) => `<div style="display:flex;align-items:center;gap:10px;padding:8px;background:var(--adm-card);border-radius:8px;margin-bottom:8px;">
            <img src="${p.photoUrl}" style="width:52px;height:52px;border-radius:8px;object-fit:cover;" />
            <div><strong>${window.TCG.escapeHtml(p.ign)}</strong><br><span style="font-size:11.5px;color:var(--adm-muted);">ID: ${window.TCG.escapeHtml(p.gameId)}</span></div>
          </div>`
          )
          .join('');
        openDetailModal(
          `Squad ${r.squadName} (${r.id})`,
          `<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
            <img src="${r.squadLogoUrl}" style="width:64px;height:64px;border-radius:10px;object-fit:cover;" />
            <div><strong>${window.TCG.escapeHtml(r.squadName)}</strong><br>Leader: ${window.TCG.escapeHtml(r.leaderName)} | TG: ${window.TCG.escapeHtml(r.leaderTelegram)}<br>Phone: ${window.TCG.escapeHtml(r.leaderPhone)}</div>
          </div>
          <h4 style="font-size:12px;margin-bottom:8px;color:#60A5FA;">OFFICIAL PLAYER PHOTOS</h4>
          ${playersHtml}
          ${r.slipUrl ? `<h4 style="font-size:12px;margin:12px 0 6px;color:#6EE7B7;">ENTRY FEE SLIP (${r.bankName} • Txn: ${window.TCG.escapeHtml(r.txnId)})</h4><img src="${r.slipUrl}" style="width:100%;border-radius:8px;" />` : ''}`
        );
      };
    });

    regWrap.querySelectorAll('.reg-act').forEach((b) => {
      b.onclick = async () => {
        await apiAdmin(`/api/admin/registrations/${b.dataset.id}/status`, { method: 'POST', body: JSON.stringify({ status: b.dataset.st }) });
        loadDashboard();
      };
    });

    regWrap.querySelectorAll('.send-live-btn').forEach((b) => {
      b.onclick = async () => {
        await apiAdmin(`/api/admin/registrations/${b.dataset.id}/send-to-live`, { method: 'POST', body: JSON.stringify({ side: b.dataset.side }) });
        showToast(`Squad assigned to Live Arena Team ${b.dataset.side}!`);
        loadDashboard();
      };
    });
  }

  // ---------------- SUPPORT & AI MESSENGER INBOX ----------------
  function renderSupport() {
    const threads = dash.supportThreads || [];
    const listEl = document.getElementById('admThreadList');
    if (!threads.length) {
      listEl.innerHTML = '<div style="padding:14px;font-size:12.5px;color:var(--adm-muted);">Support စကားပြောခန်း မရှိသေးပါ။</div>';
      return;
    }
    if (!selectedThreadId || !threads.find((t) => t.id === selectedThreadId)) {
      selectedThreadId = threads[0].id;
    }
    listEl.innerHTML = threads
      .map(
        (t) => `
      <div class="adm-thread-item ${t.id === selectedThreadId ? 'active' : ''} ${t.escalated ? 'escalated' : ''}" data-tid="${t.id}">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:13px;">${window.TCG.escapeHtml(t.userName)}</strong>
          ${t.escalated ? '<span class="count-pill red">ESCALATED</span>' : t.unreadByAdmin > 0 ? `<span class="count-pill green">${t.unreadByAdmin}</span>` : ''}
        </div>
        <div style="font-size:11.5px;color:var(--adm-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px;">
          ${window.TCG.escapeHtml(t.messages[t.messages.length - 1]?.text || '')}
        </div>
      </div>`
      )
      .join('');
    listEl.querySelectorAll('.adm-thread-item').forEach((el) => {
      el.onclick = () => { selectedThreadId = el.dataset.tid; renderSupport(); };
    });

    const active = threads.find((t) => t.id === selectedThreadId);
    if (!active) return;
    document.getElementById('admChatHead').innerHTML = `
      <div>
        <strong style="font-size:13.5px;">${window.TCG.escapeHtml(active.userName)}</strong>
        <span style="font-size:11px;color:var(--adm-muted);margin-left:6px;">(${active.userId})</span>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="adm-btn adm-btn-ghost" id="toggleAiThreadBtn">AI: ${active.aiEnabled ? 'ON' : 'PAUSED'}</button>
        <button type="button" class="adm-btn adm-btn-amber" id="clearEscBtn">Clear Alert</button>
      </div>`;

    document.getElementById('toggleAiThreadBtn').onclick = async () => {
      await apiAdmin(`/api/admin/support/${active.id}/config`, { method: 'POST', body: JSON.stringify({ aiEnabled: !active.aiEnabled }) });
      loadDashboard();
    };
    document.getElementById('clearEscBtn').onclick = async () => {
      await apiAdmin(`/api/admin/support/${active.id}/config`, { method: 'POST', body: JSON.stringify({ clearEscalation: true }) });
      loadDashboard();
    };

    const msgsEl = document.getElementById('admChatMsgs');
    msgsEl.innerHTML = active.messages
      .map(
        (m) => `
      <div style="align-self:${m.sender === 'admin' ? 'flex-end' : 'flex-start'};max-width:82%;padding:9px 12px;border-radius:11px;background:${m.sender === 'admin' ? '#10B981' : m.sender === 'ai' ? 'rgba(59,130,246,0.18)' : 'var(--adm-panel)'};color:${m.sender === 'admin' ? '#052E16' : '#FFF'};border:1px solid var(--adm-border);">
        <div style="font-size:10px;font-weight:800;opacity:0.8;margin-bottom:2px;">${window.TCG.escapeHtml(m.senderName)}</div>
        ${m.imageUrl ? `<img src="${m.imageUrl}" style="max-width:200px;border-radius:6px;margin-bottom:5px;" />` : ''}
        <div style="font-size:13px;">${window.TCG.escapeHtml(m.text)}</div>
      </div>`
      )
      .join('');
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  document.getElementById('admSupportReplyForm').onsubmit = async (e) => {
    e.preventDefault();
    if (!selectedThreadId) return;
    const inp = document.getElementById('admSupportReplyIn');
    const text = inp.value.trim();
    if (!text) return;
    await apiAdmin(`/api/admin/support/${selectedThreadId}/reply`, { method: 'POST', body: JSON.stringify({ text, pauseAi: true }) });
    inp.value = '';
    loadDashboard();
  };

  // ---------------- MODERATION ----------------
  function bindMod(root) {
    root.querySelectorAll('.mod-ban').forEach((b) => {
      b.onclick = async () => {
        const perm = b.dataset.perm === '1';
        const reason = prompt('Ban/Timeout အကြောင်းအရင်း:', 'Abusive text / spam');
        if (!reason) return;
        await apiAdmin('/api/admin/ban', { method: 'POST', body: JSON.stringify({ userId: b.dataset.uid, userName: b.dataset.uname, permanent: perm, hours: 22, reason }) });
        loadDashboard();
      };
    });
    root.querySelectorAll('.unban-btn').forEach((b) => {
      b.onclick = async () => { await apiAdmin('/api/admin/unban', { method: 'POST', body: JSON.stringify({ userId: b.dataset.uid }) }); loadDashboard(); };
    });
  }

  function renderModeration() {
    const escThreads = (dash.supportThreads || []).filter((t) => t.escalated);
    const qWrap = document.getElementById('quickModWrap');
    let quickHtml = '';
    if (escThreads.length) {
      quickHtml += escThreads
        .slice(0, 3)
        .map(
          (t) => `<div class="mod-item" style="border-color:#EF4444;">
          <div style="font-size:12px;font-weight:800;color:#FCA5A5;">⚡ AI ESCALATED SUPPORT: ${window.TCG.escapeHtml(t.userName)}</div>
          <div style="font-size:11.5px;color:var(--adm-muted);margin:4px 0 8px;">${window.TCG.escapeHtml(t.messages[t.messages.length - 1]?.text || '')}</div>
          <button class="adm-btn adm-btn-blue open-sup-btn" data-tid="${t.id}">Open Messenger Reply</button>
        </div>`
        )
        .join('');
    }
    const repItems = dash.reports.slice(0, 3);
    quickHtml += repItems
      .map(
        (r) => `<div class="mod-item">
        <div style="font-size:12.5px;font-weight:800;">${window.TCG.escapeHtml(r.reportedUserName)}</div>
        <div style="font-size:11px;color:var(--adm-muted);margin:3px 0 8px;">Reported: ${window.TCG.escapeHtml(r.reason)}</div>
        <div style="display:flex;gap:6px;"><button class="adm-btn adm-btn-amber mod-ban" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}">22h Timeout</button><button class="adm-btn adm-btn-red mod-ban" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}" data-perm="1">Ban</button></div>
      </div>`
      )
      .join('');
    qWrap.innerHTML = quickHtml || '<div style="font-size:12.5px;color:var(--adm-muted);">အရေးကြီး Alert မရှိသေးပါ။</div>';
    qWrap.querySelectorAll('.open-sup-btn').forEach((b) => (b.onclick = () => { selectedThreadId = b.dataset.tid; switchView('support'); renderSupport(); }));
    bindMod(qWrap);

    document.getElementById('fullReportsWrap').innerHTML = dash.reports.length
      ? `<div class="table-scroll"><table><thead><tr><th>User</th><th>Comment</th><th>Reason</th><th>Action</th></tr></thead><tbody>${dash.reports.map((r) => `<tr><td><strong>${window.TCG.escapeHtml(r.reportedUserName)}</strong></td><td>${window.TCG.escapeHtml(r.commentText)}</td><td>${window.TCG.escapeHtml(r.reason)}</td><td><button class="adm-btn adm-btn-amber mod-ban" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}">22h</button> <button class="adm-btn adm-btn-red mod-ban" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}" data-perm="1">Ban</button></td></tr>`).join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--adm-muted);">Report မရှိသေးပါ။</div>';

    document.getElementById('fullCommentsWrap').innerHTML = `<div class="table-scroll"><table><thead><tr><th>User</th><th>Comment</th><th>Action</th></tr></thead><tbody>${dash.comments.slice().reverse().slice(0, 20).map((c) => `<tr><td><strong>${window.TCG.escapeHtml(c.userName)}</strong></td><td>${window.TCG.escapeHtml(c.text)}</td><td>${c.userId !== 'TCG-DESK' ? `<button class="adm-btn adm-btn-amber mod-ban" data-uid="${c.userId}" data-uname="${window.TCG.escapeHtml(c.userName)}">22h</button> <button class="adm-btn adm-btn-red mod-ban" data-uid="${c.userId}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-perm="1">Ban</button>` : '-'}</td></tr>`).join('')}</tbody></table></div>`;

    document.getElementById('fullBansWrap').innerHTML = dash.bans.length
      ? `<div class="table-scroll"><table><thead><tr><th>User</th><th>Type</th><th>Reason</th><th>Action</th></tr></thead><tbody>${dash.bans.map((b) => `<tr><td><strong>${window.TCG.escapeHtml(b.userName)}</strong></td><td>${b.permanent ? 'PERMANENT' : `${b.hours}h`}</td><td>${window.TCG.escapeHtml(b.reason)}</td><td><button class="adm-btn adm-btn-ghost unban-btn" data-uid="${b.userId}">Unban</button></td></tr>`).join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--adm-muted);">Ban ထားသော User မရှိသေးပါ။</div>';
    bindMod(document.getElementById('view-moderation'));
  }

  // ---------------- HIGHLIGHTS ----------------
  document.getElementById('hlThumbFile').onchange = async (e) => { if (e.target.files?.[0]) hlThumbBase64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('publishHlBtn').onclick = async () => {
    const r = await apiAdmin('/api/admin/highlights', {
      method: 'POST',
      body: JSON.stringify({
        type: document.getElementById('hlType').value,
        game: document.getElementById('hlGame').value,
        title: document.getElementById('hlTitle').value,
        summary: document.getElementById('hlSummary').value,
        videoUrl: document.getElementById('hlVideoUrl').value,
        thumbnailBase64: hlThumbBase64,
      }),
    });
    if (!r.ok) return alert(r.error);
    document.getElementById('hlTitle').value = '';
    document.getElementById('hlSummary').value = '';
    document.getElementById('hlVideoUrl').value = '';
    hlThumbBase64 = null;
    loadDashboard();
  };
  function renderHighlights() {
    document.getElementById('admHlList').innerHTML = `<div class="table-scroll"><table><thead><tr><th>Type</th><th>Game</th><th>Title</th><th>Action</th></tr></thead><tbody>${dash.highlights.map((h) => `<tr><td>${h.type.toUpperCase()}</td><td>${h.game}</td><td>${window.TCG.escapeHtml(h.title)}</td><td><button class="adm-btn adm-btn-red del-hl" data-id="${h.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>`;
    document.querySelectorAll('.del-hl').forEach((b) => (b.onclick = async () => { await apiAdmin(`/api/admin/highlights/${b.dataset.id}`, { method: 'DELETE' }); loadDashboard(); }));
  }

  // ---------------- OFFICIAL LOGOS ----------------
  async function loadOfficialAssets() {
    const r = await apiAdmin('/api/admin/assets');
    if (!r.ok) return;
    const v = r.version || Date.now();
    const okCount = r.items.filter((x) => x.status === 'official' || x.status === 'custom').length;
    document.getElementById('admAssetsStatus').textContent = `Verified Official / Custom Assets: ${okCount} / ${r.items.length}`;
    const grid = document.getElementById('admAssetsGrid');
    grid.innerHTML = r.items.map((it) => `
      <div class="mod-item" style="margin:0;display:flex;flex-direction:column;gap:9px;">
        <div style="display:flex;align-items:center;gap:11px;">
          <img src="${it.urlPath}?v=${v}" style="width:52px;height:52px;border-radius:10px;object-fit:contain;padding:3px;background:#070B14;border:1px solid var(--adm-border);" />
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:800;">${window.TCG.escapeHtml(it.label)}</div>
            <div style="font-size:10.5px;color:var(--adm-muted);">${window.TCG.escapeHtml(it.source)}</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <label class="adm-btn adm-btn-ghost" style="position:relative;overflow:hidden;flex:1;">Upload PNG<input type="file" accept="image/*" class="asset-up" data-key="${it.key}" style="position:absolute;inset:0;opacity:0;cursor:pointer;" /></label>
          <button type="button" class="adm-btn adm-btn-blue asset-url" data-key="${it.key}">Paste URL</button>
        </div>
      </div>`).join('');
    grid.querySelectorAll('.asset-up').forEach((inp) => (inp.onchange = async (e) => {
      if (!e.target.files?.[0]) return;
      const b64 = await window.TCG.fileToBase64(e.target.files[0]);
      await apiAdmin('/api/admin/assets/override', { method: 'POST', body: JSON.stringify({ key: inp.dataset.key, imageBase64: b64 }) });
      loadOfficialAssets();
    }));
    grid.querySelectorAll('.asset-url').forEach((b) => (b.onclick = async () => {
      const url = prompt('Direct PNG/JPG URL:');
      if (!url) return;
      const resp = await apiAdmin('/api/admin/assets/override', { method: 'POST', body: JSON.stringify({ key: b.dataset.key, imageUrl: url }) });
      if (!resp.ok) alert(resp.error);
      loadOfficialAssets();
    }));
  }
  document.getElementById('syncOfficialAssetsBtn').onclick = async () => { await apiAdmin('/api/admin/assets/sync', { method: 'POST', body: JSON.stringify({ force: false }) }); loadOfficialAssets(); showToast('Official logos synced!'); };
  document.getElementById('forceSyncAssetsBtn').onclick = async () => { await apiAdmin('/api/admin/assets/sync', { method: 'POST', body: JSON.stringify({ force: true }) }); loadOfficialAssets(); showToast('Force re-sync finished!'); };

  // ---------------- BANKS, GROQ AI & SUPPLIER SETTINGS ----------------
  function renderSettings() {
    document.getElementById('admBanksWrap').innerHTML = dash.banks.map((b, idx) => `
      <div class="mod-item">
        <div style="display:flex;align-items:center;gap:9px;margin-bottom:8px;">
          <img src="${b.logo}" style="width:28px;height:28px;border-radius:6px;object-fit:cover;" />
          <strong>${b.name}</strong>
        </div>
        <div class="adm-form-row" style="margin-bottom:0;">
          <div><label class="adm-label">Account Name</label><input class="adm-input bn-in" data-idx="${idx}" value="${window.TCG.escapeHtml(b.accountName)}" /></div>
          <div><label class="adm-label">Account Number</label><input class="adm-input bnum-in" data-idx="${idx}" value="${window.TCG.escapeHtml(b.accountNumber)}" /></div>
        </div>
      </div>`).join('');

    const rs = dash.runtimeSettings || {};
    document.getElementById('setGroqModel').value = rs.groqModel || 'llama-3.3-70b-versatile';
    document.getElementById('setGroqKey').placeholder = rs.groqApiKeySet ? 'Groq API Key Configured (Enter new to replace)' : 'Paste Groq API Key (gsk_...)';
    document.getElementById('setGoogleId').value = rs.googleClientId || '';
    document.getElementById('setSupMode').value = rs.supplierMode || 'manual_verified';
    document.getElementById('setSupProvider').value = rs.supplierProvider || 'custom';
    document.getElementById('setSupUrl').value = rs.supplierApiUrl || '';
    document.getElementById('setSupUid').value = rs.supplierUserId || '';
  }

  document.getElementById('saveBanksBtn').onclick = async () => {
    const updated = dash.banks.map((b, idx) => ({
      ...b,
      accountName: document.querySelector(`.bn-in[data-idx="${idx}"]`).value,
      accountNumber: document.querySelector(`.bnum-in[data-idx="${idx}"]`).value,
    }));
    await apiAdmin('/api/admin/banks', { method: 'POST', body: JSON.stringify({ banks: updated }) });
    showToast('Bank accounts saved!');
    loadDashboard();
  };

  document.getElementById('saveSettingsBtn').onclick = async () => {
    await apiAdmin('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({
        groqApiKey: document.getElementById('setGroqKey').value,
        groqModel: document.getElementById('setGroqModel').value,
        googleClientId: document.getElementById('setGoogleId').value,
        supplierMode: document.getElementById('setSupMode').value,
        supplierProvider: document.getElementById('setSupProvider').value,
        supplierApiUrl: document.getElementById('setSupUrl').value,
        supplierUserId: document.getElementById('setSupUid').value,
        supplierApiKey: document.getElementById('setSupKey').value,
        supplierApiSecret: document.getElementById('setSupSecret').value,
      }),
    });
    document.getElementById('setGroqKey').value = '';
    document.getElementById('setSupKey').value = '';
    document.getElementById('setSupSecret').value = '';
    showToast('Groq AI, Google Login & Supplier API settings saved!');
    loadDashboard();
  };

  function renderLogs() {
    document.getElementById('admLogsWrap').innerHTML = `<div class="table-scroll"><table><thead><tr><th>Time</th><th>Level</th><th>Event</th></tr></thead><tbody>${(dash.systemLogs || []).map((l) => `<tr><td style="white-space:nowrap;color:var(--adm-muted);">${new Date(l.createdAt).toLocaleString()}</td><td><strong>${l.level}</strong></td><td>${window.TCG.escapeHtml(l.event)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  // Real-Time Socket Alerts for Admin
  socket.on('admin:new-order', (o) => { if (adminPin || remoteToken) { showToast(`New Order ${o.id}: ${o.gameName} ${o.packageTitle}`); loadDashboard(); } });
  socket.on('admin:new-registration', (r) => { if (adminPin || remoteToken) { showToast(`New Squad Registered: ${r.squadName} (${r.leaderTelegram})`); loadDashboard(); } });
  socket.on('admin:support-escalated', (e) => { if (adminPin || remoteToken) { showToast(`⚡ URGENT AI ESCALATION: ${e.userName} — ${e.preview}`); loadDashboard(); } });
  socket.on('admin:support-update', () => { if (adminPin || remoteToken) loadDashboard(); });
  socket.on('admin:new-report', () => { if (adminPin || remoteToken) loadDashboard(); });
  socket.on('live:viewers', (n) => { const el = document.getElementById('admViewers'); if (el) el.textContent = n; });

  if (remoteToken) tryLogin('', remoteToken);
  else if (adminPin) tryLogin(adminPin);
})();
