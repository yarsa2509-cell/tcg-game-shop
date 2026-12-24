(function () {
  let adminPin = sessionStorage.getItem('tcg_admin_pin') || '';
  let dash = null;
  let searchQuery = '';
  let hlThumbBase64 = null;

  const socket = io(window.TCG_API_BASE || undefined);

  async function apiAdmin(path, options = {}) {
    const res = await fetch(window.TCG.api(path), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPin,
        ...(options.headers || {}),
      },
    });
    return res.json();
  }

  async function tryLogin(pin) {
    const d = await (await fetch(window.TCG.api('/api/admin/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    })).json();
    if (!d.ok) {
      document.getElementById('adminLoginErr').textContent = d.error;
      return;
    }
    adminPin = pin;
    sessionStorage.setItem('tcg_admin_pin', pin);
    document.getElementById('pinScreen').style.display = 'none';
    document.getElementById('adminShell').style.display = 'grid';
    loadDashboard();
  }

  document.getElementById('adminLoginBtn').onclick = () => tryLogin(document.getElementById('adminPinInput').value.trim());
  document.getElementById('adminPinInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('adminLoginBtn').click(); });
  document.getElementById('admLogoutBtn').onclick = () => { sessionStorage.removeItem('tcg_admin_pin'); location.reload(); };

  // Mobile sidebar drawer
  const sidebar = document.getElementById('admSidebar');
  const overlay = document.getElementById('sidebarOverlay');
  const closeSidebar = () => { sidebar.classList.remove('open'); overlay.classList.remove('open'); };
  document.getElementById('admMenuBtn').onclick = () => { sidebar.classList.add('open'); overlay.classList.add('open'); };
  overlay.onclick = closeSidebar;

  // Sidebar view navigation
  function switchView(viewName) {
    document.querySelectorAll('.adm-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
    document.querySelectorAll('.adm-view').forEach((v) => (v.style.display = v.id === `view-${viewName}` ? 'block' : 'none'));
    closeSidebar();
  }
  document.querySelectorAll('.adm-nav-btn').forEach((b) => (b.onclick = () => switchView(b.dataset.view)));
  document.getElementById('jumpToModBtn').onclick = () => switchView('moderation');

  // Slip Lightbox Modal
  window.openSlipModal = (url, title) => {
    document.getElementById('slipModalImg').src = url;
    document.getElementById('slipModalTitle').textContent = title;
    document.getElementById('slipModal').classList.add('open');
  };
  document.getElementById('closeSlipModal').onclick = () => document.getElementById('slipModal').classList.remove('open');
  document.getElementById('slipModal').onclick = (e) => { if (e.target.id === 'slipModal') e.currentTarget.classList.remove('open'); };

  document.getElementById('admSearchInput').addEventListener('input', (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    if (dash) renderOrders();
  });
  document.getElementById('refreshOrdersBtn').onclick = loadDashboard;

  async function loadDashboard() {
    const d = await apiAdmin('/api/admin/dashboard');
    if (!d.ok) return;
    dash = d;
    const pendingCount = d.orders.filter((o) => o.status === 'PENDING_VERIFICATION').length;
    const openReports = d.reports.filter((r) => r.status === 'OPEN').length;
    document.getElementById('navPendingCount').textContent = pendingCount;
    document.getElementById('navReportCount').textContent = openReports;
    document.getElementById('admViewers').textContent = d.viewerCount || 0;

    syncLiveUI();
    renderOrders();
    renderModeration();
    renderHighlights();
    renderBanks();
    renderLogs();
    loadOfficialAssets();
  }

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
    document.getElementById('miniFeedLabel').textContent = lm.streamUrl ? `HLS Feed: ${lm.qualityLabel || '1080p60'}` : 'Standby Feed: Ready';

    // Fill full Live tab form
    document.getElementById('admMatchTitle').value = lm.matchTitle || '';
    document.getElementById('admFormat').value = lm.formatLabel || '';
    document.getElementById('admTeamAName').value = lm.teamA.name || '';
    document.getElementById('admTeamBName').value = lm.teamB.name || '';
    document.getElementById('admStreamUrl').value = lm.streamUrl || '';
    document.getElementById('admStreamType').value = lm.streamType || 'hls';
    document.getElementById('admAdTitle').value = lm.adBanner?.title || '';
    document.getElementById('admAdSub').value = lm.adBanner?.subtitle || '';
  }

  async function patchLive(payload) {
    const r = await apiAdmin('/api/admin/live', { method: 'POST', body: JSON.stringify(payload) });
    if (r.ok) {
      dash.liveMatch = r.liveMatch;
      syncLiveUI();
    }
  }

  document.getElementById('goLiveToggleBtn').onclick = () => patchLive({ isLive: !dash.liveMatch.isLive });
  document.getElementById('quickGameSelect').onchange = (e) => patchLive({ game: e.target.value });
  document.getElementById('btnAPlus').onclick = () => patchLive({ teamAScore: dash.liveMatch.teamA.score + 1 });
  document.getElementById('btnAMinus').onclick = () => patchLive({ teamAScore: Math.max(0, dash.liveMatch.teamA.score - 1) });
  document.getElementById('btnBPlus').onclick = () => patchLive({ teamBScore: dash.liveMatch.teamB.score + 1 });
  document.getElementById('btnBMinus').onclick = () => patchLive({ teamBScore: Math.max(0, dash.liveMatch.teamB.score - 1) });

  document.getElementById('quickLogoA').onchange = async (e) => {
    if (!e.target.files?.[0]) return;
    const b64 = await window.TCG.fileToBase64(e.target.files[0]);
    patchLive({ teamALogoBase64: b64 });
  };
  document.getElementById('quickLogoB').onchange = async (e) => {
    if (!e.target.files?.[0]) return;
    const b64 = await window.TCG.fileToBase64(e.target.files[0]);
    patchLive({ teamBLogoBase64: b64 });
  };

  document.getElementById('saveFullLiveBtn').onclick = async () => {
    await patchLive({
      matchTitle: document.getElementById('admMatchTitle').value,
      formatLabel: document.getElementById('admFormat').value,
      teamAName: document.getElementById('admTeamAName').value,
      teamBName: document.getElementById('admTeamBName').value,
      streamUrl: document.getElementById('admStreamUrl').value,
      streamType: document.getElementById('admStreamType').value,
      adBanner: {
        title: document.getElementById('admAdTitle').value,
        subtitle: document.getElementById('admAdSub').value,
      },
    });
    alert('Live Arena ကို ချက်ချင်း Update လုပ်ပြီးပါပြီ။');
  };

  function renderOrders() {
    const wrap = document.getElementById('ordersTableWrap');
    const filtered = dash.orders.filter((o) => {
      if (!searchQuery) return true;
      return `${o.id} ${o.gameId} ${o.txnId} ${o.gameName} ${o.senderName}`.toLowerCase().includes(searchQuery);
    });
    if (!filtered.length) {
      wrap.innerHTML = '<div style="font-size:12.5px;color:var(--adm-muted);padding:10px 0;">လက်ရှိ စစ်ဆေးရန် အော်ဒါမရှိသေးပါ။</div>';
      return;
    }
    wrap.innerHTML = `
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Game &amp; Player ID</th>
              <th>Package &amp; Price</th>
              <th>Method &amp; Txn</th>
              <th>Slip</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(
                (o) => `
              <tr>
                <td><strong>${o.id}</strong></td>
                <td>${o.gameName} &bull; ID:<br><strong>${o.gameId}${o.serverId ? ` (${o.serverId})` : ''}</strong></td>
                <td>${o.packageTitle}<br><strong style="color:#60A5FA;">${window.TCG.formatMmk(o.priceMmk)}</strong></td>
                <td>${o.bankName} &bull; Txn:<br><strong>${window.TCG.escapeHtml(o.txnId)}</strong></td>
                <td>${o.slipUrl ? `<img class="slip-mini" src="${o.slipUrl}" alt="Slip" onclick="openSlipModal('${o.slipUrl}','${o.id} — ${window.TCG.escapeHtml(o.bankName)} (${window.TCG.escapeHtml(o.txnId)})')" />` : '-'}</td>
                <td><span class="status-pill status-${o.status}">${o.status.replace('_', ' ')}</span></td>
                <td>
                  ${
                    o.status === 'PENDING_VERIFICATION'
                      ? `<div style="display:flex;flex-direction:column;gap:6px;">
                           <button class="adm-btn adm-btn-green approve-btn" data-id="${o.id}">Approve &amp; Send</button>
                           <button class="adm-btn adm-btn-red reject-btn" data-id="${o.id}">Reject Fake</button>
                         </div>`
                      : `<span style="font-size:11px;color:var(--adm-muted);">${window.TCG.escapeHtml(o.supplierRef || 'Closed')}</span>`
                  }
                </td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
    wrap.querySelectorAll('.approve-btn').forEach((btn) => {
      btn.onclick = async () => {
        if (!confirm('ဘဏ်ငွေဝင်ကြောင်း အစစ်အမှန်စစ်ပြီးပါပြီလား?')) return;
        const r = await apiAdmin(`/api/admin/orders/${btn.dataset.id}/approve`, { method: 'POST' });
        if (!r.ok) alert(r.error);
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.reject-btn').forEach((btn) => {
      btn.onclick = async () => {
        const reason = prompt('ပယ်ချရသည့် အကြောင်းအရင်း:', 'ငွေလွှဲအစစ်အမှန် မဝင်ရောက်ပါ (ပြေစာအတု/မမှန်ကန်ပါ)');
        if (!reason) return;
        await apiAdmin(`/api/admin/orders/${btn.dataset.id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) });
        loadDashboard();
      };
    });
  }

  function bindModButtons(root) {
    root.querySelectorAll('.mod-ban-btn').forEach((btn) => {
      btn.onclick = async () => {
        const perm = btn.dataset.perm === '1';
        const reason = prompt('Ban/Timeout အကြောင်းအရင်း:', 'Abusive text / spam');
        if (!reason) return;
        await apiAdmin('/api/admin/ban', {
          method: 'POST',
          body: JSON.stringify({
            userId: btn.dataset.uid,
            userName: btn.dataset.uname,
            permanent: perm,
            hours: 22,
            reason,
          }),
        });
        loadDashboard();
      };
    });
    root.querySelectorAll('.unban-btn').forEach((btn) => {
      btn.onclick = async () => {
        await apiAdmin('/api/admin/unban', { method: 'POST', body: JSON.stringify({ userId: btn.dataset.uid }) });
        loadDashboard();
      };
    });
  }

  function renderModeration() {
    const qWrap = document.getElementById('quickModWrap');
    const items = dash.reports.length ? dash.reports.slice(0, 4) : dash.comments.filter((c) => c.userId !== 'TCG-DESK').slice(-4).reverse();

    if (!items.length) {
      qWrap.innerHTML = '<div style="font-size:12.5px;color:var(--adm-muted);">Report တိုင်ကြားမှု မရှိသေးပါ။</div>';
    } else {
      qWrap.innerHTML = items
        .map((it) => {
          const uid = it.reportedUserId || it.userId;
          const uname = it.reportedUserName || it.userName;
          const detail = it.reason ? `Reported: ${it.reason}` : it.text;
          return `
            <div class="mod-item">
              <div style="font-size:13px;font-weight:800;">${window.TCG.escapeHtml(uname)}</div>
              <div style="font-size:11.5px;color:var(--adm-muted);margin:3px 0 9px;">${window.TCG.escapeHtml(detail)}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="adm-btn adm-btn-amber mod-ban-btn" data-uid="${uid}" data-uname="${window.TCG.escapeHtml(uname)}">22h Timeout</button>
                <button class="adm-btn adm-btn-red mod-ban-btn" data-uid="${uid}" data-uname="${window.TCG.escapeHtml(uname)}" data-perm="1">Permanent Ban</button>
              </div>
            </div>`;
        })
        .join('');
    }
    bindModButtons(qWrap);

    document.getElementById('fullReportsWrap').innerHTML = dash.reports.length
      ? `<div class="table-scroll"><table><thead><tr><th>User</th><th>Comment</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>${dash.reports
          .map(
            (r) => `<tr>
              <td><strong>${window.TCG.escapeHtml(r.reportedUserName)}</strong><br><span style="font-size:11px;color:var(--adm-dim);">${r.reportedUserId}</span></td>
              <td>${window.TCG.escapeHtml(r.commentText)}</td>
              <td>${window.TCG.escapeHtml(r.reason)}</td>
              <td>${r.status}</td>
              <td><div style="display:flex;gap:6px;"><button class="adm-btn adm-btn-amber mod-ban-btn" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}">22h</button><button class="adm-btn adm-btn-red mod-ban-btn" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}" data-perm="1">Ban</button></div></td>
            </tr>`
          )
          .join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--adm-muted);">Report မရှိသေးပါ။</div>';

    document.getElementById('fullCommentsWrap').innerHTML = `<div class="table-scroll"><table><thead><tr><th>User</th><th>Message</th><th>Action</th></tr></thead><tbody>${dash.comments
      .slice()
      .reverse()
      .slice(0, 25)
      .map(
        (c) => `<tr>
          <td><strong>${window.TCG.escapeHtml(c.userName)}</strong> (${c.userId})</td>
          <td>${window.TCG.escapeHtml(c.text)}</td>
          <td>${
            c.userId !== 'TCG-DESK'
              ? `<div style="display:flex;gap:6px;"><button class="adm-btn adm-btn-amber mod-ban-btn" data-uid="${c.userId}" data-uname="${window.TCG.escapeHtml(c.userName)}">22h Timeout</button><button class="adm-btn adm-btn-red mod-ban-btn" data-uid="${c.userId}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-perm="1">Ban</button></div>`
              : '-'
          }</td>
        </tr>`
      )
      .join('')}</tbody></table></div>`;

    document.getElementById('fullBansWrap').innerHTML = dash.bans.length
      ? `<div class="table-scroll"><table><thead><tr><th>User</th><th>Duration</th><th>Reason</th><th>Action</th></tr></thead><tbody>${dash.bans
          .map(
            (b) => `<tr>
              <td><strong>${window.TCG.escapeHtml(b.userName)}</strong> (${b.userId})</td>
              <td>${b.permanent ? 'PERMANENT' : `${b.hours}h Timeout`}</td>
              <td>${window.TCG.escapeHtml(b.reason)}</td>
              <td><button class="adm-btn adm-btn-ghost unban-btn" data-uid="${b.userId}">Unban</button></td>
            </tr>`
          )
          .join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--adm-muted);">Ban ထားသော User မရှိသေးပါ။</div>';

    bindModButtons(document.getElementById('view-moderation'));
  }

  document.getElementById('hlThumbFile').onchange = async (e) => {
    if (e.target.files?.[0]) hlThumbBase64 = await window.TCG.fileToBase64(e.target.files[0]);
  };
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
    document.getElementById('admHlList').innerHTML = `<div class="table-scroll"><table><thead><tr><th>Type</th><th>Game</th><th>Title</th><th>Action</th></tr></thead><tbody>${dash.highlights
      .map(
        (h) => `<tr><td>${h.type.toUpperCase()}</td><td>${h.game}</td><td>${window.TCG.escapeHtml(h.title)}</td><td><button class="adm-btn adm-btn-red del-hl" data-id="${h.id}">Delete</button></td></tr>`
      )
      .join('')}</tbody></table></div>`;
    document.querySelectorAll('.del-hl').forEach((b) => {
      b.onclick = async () => { await apiAdmin(`/api/admin/highlights/${b.dataset.id}`, { method: 'DELETE' }); loadDashboard(); };
    });
  }

  function renderBanks() {
    document.getElementById('admBanksWrap').innerHTML = dash.banks
      .map(
        (b, idx) => `
      <div class="mod-item">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
          <img src="${b.logo}" style="width:28px;height:28px;border-radius:6px;" alt="" />
          <strong>${b.name}</strong>
        </div>
        <div class="adm-form-row" style="margin-bottom:0;">
          <div><label class="adm-label">Account Name</label><input class="adm-input bn-in" data-idx="${idx}" value="${window.TCG.escapeHtml(b.accountName)}" /></div>
          <div><label class="adm-label">Account Number</label><input class="adm-input bnum-in" data-idx="${idx}" value="${window.TCG.escapeHtml(b.accountNumber)}" /></div>
        </div>
      </div>`
      )
      .join('');
  }

  document.getElementById('saveBanksBtn').onclick = async () => {
    const updated = dash.banks.map((b, idx) => ({
      ...b,
      accountName: document.querySelector(`.bn-in[data-idx="${idx}"]`).value,
      accountNumber: document.querySelector(`.bnum-in[data-idx="${idx}"]`).value,
    }));
    await apiAdmin('/api/admin/banks', { method: 'POST', body: JSON.stringify({ banks: updated }) });
    alert('ဘဏ်အကောင့်များ သိမ်းဆည်းပြီးပါပြီ။');
    loadDashboard();
  };

  function renderLogs() {
    document.getElementById('admLogsWrap').innerHTML = `<div class="table-scroll"><table><thead><tr><th>Time</th><th>Level</th><th>Event</th></tr></thead><tbody>${(dash.systemLogs || [])
      .map(
        (l) => `<tr><td style="white-space:nowrap;color:var(--adm-muted);">${new Date(l.createdAt).toLocaleString()}</td><td><strong>${l.level}</strong></td><td>${window.TCG.escapeHtml(l.event)}</td></tr>`
      )
      .join('')}</tbody></table></div>`;
  }


  async function loadOfficialAssets() {
    const r = await apiAdmin('/api/admin/assets');
    if (!r.ok) return;
    const v = r.version || Date.now();
    const grid = document.getElementById('admAssetsGrid');
    if (!grid) return;

    const officialCount = r.items.filter((x) => x.status === 'official' || x.status === 'custom').length;
    document.getElementById('admAssetsStatus').textContent = `Synced Official / Custom Assets: ${officialCount} / ${r.items.length}`;

    grid.innerHTML = r.items
      .map(
        (it) => `
      <div class="mod-item" style="margin:0;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="${it.urlPath}?v=${v}" alt="" style="width:56px;height:56px;border-radius:11px;object-fit:cover;background:#070B14;border:1px solid var(--adm-border);" />
          <div style="min-width:0;">
            <div style="font-size:12.5px;font-weight:800;">${window.TCG.escapeHtml(it.label)}</div>
            <div style="font-size:11px;color:var(--adm-muted);margin-top:2px;">${window.TCG.escapeHtml(it.source)}</div>
            <span class="status-pill ${it.status === 'official' || it.status === 'custom' ? 'status-DELIVERED' : 'status-PENDING_VERIFICATION'}" style="margin-top:4px;">${it.status.toUpperCase()}</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <label class="adm-btn adm-btn-ghost" style="position:relative;overflow:hidden;flex:1;">
            Upload PNG
            <input type="file" accept="image/*" class="asset-upload-in" data-key="${it.key}" style="position:absolute;inset:0;opacity:0;cursor:pointer;" />
          </label>
          <button type="button" class="adm-btn adm-btn-blue asset-url-btn" data-key="${it.key}">Paste URL</button>
        </div>
      </div>`
      )
      .join('');

    grid.querySelectorAll('.asset-upload-in').forEach((inp) => {
      inp.onchange = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const b64 = await window.TCG.fileToBase64(f);
        const resp = await apiAdmin('/api/admin/assets/override', {
          method: 'POST',
          body: JSON.stringify({ key: inp.dataset.key, imageBase64: b64 }),
        });
        if (!resp.ok) alert(resp.error);
        loadOfficialAssets();
      };
    });

    grid.querySelectorAll('.asset-url-btn').forEach((btn) => {
      btn.onclick = async () => {
        const url = prompt('Official PNG/JPG Direct URL ထည့်ပါ (https://...):');
        if (!url) return;
        const resp = await apiAdmin('/api/admin/assets/override', {
          method: 'POST',
          body: JSON.stringify({ key: btn.dataset.key, imageUrl: url }),
        });
        if (!resp.ok) alert(resp.error);
        loadOfficialAssets();
      };
    });
  }

  async function runAssetSync(force) {
    const statusEl = document.getElementById('admAssetsStatus');
    statusEl.textContent = 'Google Play Store, Apple App Store & Official Game CDNs မှ Logo အစစ်များ ဒေါင်းယူနေပါသည်...';
    const r = await apiAdmin('/api/admin/assets/sync', {
      method: 'POST',
      body: JSON.stringify({ force }),
    });
    if (!r.ok) {
      alert(r.error || 'Sync failed');
    } else {
      alert('Official Logos & Currencies အားလုံး Sync လုပ်ပြီးပါပြီ။ Store စာမျက်နှာကို Refresh လုပ်ကြည့်ပါ။');
      loadOfficialAssets();
    }
  }

  document.getElementById('syncOfficialAssetsBtn').onclick = () => runAssetSync(false);
  document.getElementById('forceSyncAssetsBtn').onclick = () => runAssetSync(true);

  socket.on('admin:new-order', () => { if (adminPin) loadDashboard(); });
  socket.on('admin:new-report', () => { if (adminPin) loadDashboard(); });
  socket.on('live:viewers', (n) => { const el = document.getElementById('admViewers'); if (el) el.textContent = n; });

  if (adminPin) tryLogin(adminPin);
})();
