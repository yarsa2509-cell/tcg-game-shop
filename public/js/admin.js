(function () {
  let adminPin = sessionStorage.getItem('tcg_admin_pin') || '';
  let dashData = null;
  let teamALogoBase64 = null;
  let teamBLogoBase64 = null;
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
    const res = await fetch(window.TCG.api('/api/admin/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const d = await res.json();
    if (!d.ok) {
      document.getElementById('adminLoginErr').innerHTML = `<div class="alert alert-danger">${d.error}</div>`;
      return;
    }
    adminPin = pin;
    sessionStorage.setItem('tcg_admin_pin', pin);
    document.getElementById('adminLoginBox').style.display = 'none';
    document.getElementById('adminDashboard').style.display = 'block';
    loadDashboard();
  }

  document.getElementById('adminLoginBtn').onclick = () => {
    tryLogin(document.getElementById('adminPinInput').value.trim());
  };

  document.getElementById('admLogoutBtn').onclick = () => {
    sessionStorage.removeItem('tcg_admin_pin');
    location.reload();
  };

  document.getElementById('admRefreshBtn').onclick = () => loadDashboard();

  // Tabs switching
  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.onclick = () => {
      document.querySelectorAll('.admin-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      document.querySelectorAll('.adm-section').forEach((s) => (s.style.display = 'none'));
      document.getElementById(`tab-${tab.dataset.tab}`).style.display = 'block';
    };
  });

  async function loadDashboard() {
    const d = await apiAdmin('/api/admin/dashboard');
    if (!d.ok) return;
    dashData = d;
    document.getElementById('admViewers').textContent = d.viewerCount || 0;
    renderOrders();
    fillLiveForm();
    renderModeration();
    renderHighlights();
    renderBanks();
  }

  // 1. Orders & Slip Verification
  function renderOrders() {
    const wrap = document.getElementById('admOrdersWrap');
    if (!dashData.orders.length) {
      wrap.innerHTML = '<div class="alert alert-info">အော်ဒါအသစ် မရှိသေးပါ။</div>';
      return;
    }
    wrap.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Game &amp; Player ID</th>
              <th>Package / MMK</th>
              <th>Bank &amp; Txn ID</th>
              <th>Slip</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${dashData.orders
              .map(
                (o) => `
              <tr>
                <td><strong>${o.id}</strong><br><span style="font-size:11px;color:var(--text-muted);">${new Date(o.createdAt).toLocaleString()}</span></td>
                <td>${o.gameName}<br><strong>${o.gameId}${o.serverId ? ` (${o.serverId})` : ''}</strong></td>
                <td>${o.packageTitle}<br><strong style="color:#60A5FA;">${window.TCG.formatMmk(o.priceMmk)}</strong></td>
                <td>${o.bankName}<br>Txn: <strong>${window.TCG.escapeHtml(o.txnId)}</strong><br><span style="font-size:11.5px;">${window.TCG.escapeHtml(o.senderName)}</span></td>
                <td>${o.slipUrl ? `<a href="${o.slipUrl}" target="_blank" class="btn btn-secondary btn-sm">Slip ကြည့်မည်</a>` : '-'}</td>
                <td><span class="status-pill status-${o.status}">${o.status}</span></td>
                <td>
                  ${
                    o.status === 'PENDING_VERIFICATION'
                      ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
                           <button class="btn btn-success btn-sm approve-btn" data-id="${o.id}">Approve &amp; Send</button>
                           <button class="btn btn-danger btn-sm reject-btn" data-id="${o.id}">Reject Fake</button>
                         </div>`
                      : `<span style="font-size:11.5px;color:var(--text-secondary);">${window.TCG.escapeHtml(o.supplierRef || 'Processed')}</span>`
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
        if (!confirm('ဘဏ်ငွေဝင်ကြောင်း အစစ်အမှန်စစ်ပြီးပါပြီလား? Approve နှိပ်လျှင် ဂိမ်းထဲပို့ဆောင်ပါမည်။')) return;
        const r = await apiAdmin(`/api/admin/orders/${btn.dataset.id}/approve`, { method: 'POST' });
        if (!r.ok) alert(r.error);
        loadDashboard();
      };
    });

    wrap.querySelectorAll('.reject-btn').forEach((btn) => {
      btn.onclick = async () => {
        const reason = prompt('ပယ်ချရသည့် အကြောင်းအရင်း:', 'ငွေလွှဲအစစ်အမှန် မဝင်ရောက်ပါ (ပြေစာအတု/မမှန်ကန်ပါ)');
        if (!reason) return;
        await apiAdmin(`/api/admin/orders/${btn.dataset.id}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        loadDashboard();
      };
    });
  }

  // 2. Live Broadcast & Scoreboard Controls
  function fillLiveForm() {
    const lm = dashData.liveMatch;
    document.getElementById('admGame').value = lm.game || '';
    document.getElementById('admFormat').value = lm.formatLabel || '';
    document.getElementById('admMatchTitle').value = lm.matchTitle || '';
    document.getElementById('admStreamUrl').value = lm.streamUrl || '';
    document.getElementById('admStreamType').value = lm.streamType || 'hls';
    document.getElementById('admTeamAName').value = lm.teamA.name || '';
    document.getElementById('admTeamBName').value = lm.teamB.name || '';
    document.getElementById('admScoreADisp').textContent = lm.teamA.score;
    document.getElementById('admScoreBDisp').textContent = lm.teamB.score;
    document.getElementById('admAdTitle').value = lm.adBanner?.title || '';
    document.getElementById('admAdSub').value = lm.adBanner?.subtitle || '';
  }

  document.getElementById('admTeamALogo').onchange = async (e) => {
    if (e.target.files?.[0]) teamALogoBase64 = await window.TCG.fileToBase64(e.target.files[0]);
  };
  document.getElementById('admTeamBLogo').onchange = async (e) => {
    if (e.target.files?.[0]) teamBLogoBase64 = await window.TCG.fileToBase64(e.target.files[0]);
  };

  async function pushLiveUpdate(extra = {}) {
    const payload = {
      game: document.getElementById('admGame').value,
      formatLabel: document.getElementById('admFormat').value,
      matchTitle: document.getElementById('admMatchTitle').value,
      streamUrl: document.getElementById('admStreamUrl').value,
      streamType: document.getElementById('admStreamType').value,
      teamAName: document.getElementById('admTeamAName').value,
      teamBName: document.getElementById('admTeamBName').value,
      teamAScore: Number(document.getElementById('admScoreADisp').textContent),
      teamBScore: Number(document.getElementById('admScoreBDisp').textContent),
      teamALogoBase64,
      teamBLogoBase64,
      adBanner: {
        title: document.getElementById('admAdTitle').value,
        subtitle: document.getElementById('admAdSub').value,
      },
      ...extra,
    };
    const r = await apiAdmin('/api/admin/live', { method: 'POST', body: JSON.stringify(payload) });
    if (r.ok) {
      teamALogoBase64 = null;
      teamBLogoBase64 = null;
      dashData.liveMatch = r.liveMatch;
      fillLiveForm();
    }
  }

  document.getElementById('saveLiveBtn').onclick = async () => {
    await pushLiveUpdate();
    alert('Live Arena ကို ချက်ချင်း Update လုပ်ပြီးပါပြီ။');
  };
  document.getElementById('btnGoLive').onclick = () => pushLiveUpdate({ isLive: true });
  document.getElementById('btnEndLive').onclick = () => pushLiveUpdate({ isLive: false });

  document.getElementById('scoreAPlus').onclick = () => {
    const next = Number(document.getElementById('admScoreADisp').textContent) + 1;
    document.getElementById('admScoreADisp').textContent = next;
    pushLiveUpdate({ teamAScore: next });
  };
  document.getElementById('scoreAMinus').onclick = () => {
    const next = Math.max(0, Number(document.getElementById('admScoreADisp').textContent) - 1);
    document.getElementById('admScoreADisp').textContent = next;
    pushLiveUpdate({ teamAScore: next });
  };
  document.getElementById('scoreBPlus').onclick = () => {
    const next = Number(document.getElementById('admScoreBDisp').textContent) + 1;
    document.getElementById('admScoreBDisp').textContent = next;
    pushLiveUpdate({ teamBScore: next });
  };
  document.getElementById('scoreBMinus').onclick = () => {
    const next = Math.max(0, Number(document.getElementById('admScoreBDisp').textContent) - 1);
    document.getElementById('admScoreBDisp').textContent = next;
    pushLiveUpdate({ teamBScore: next });
  };

  // 3. Moderation, 22h Timeout, Ban & Reports
  function renderModeration() {
    document.getElementById('admReportsWrap').innerHTML = dashData.reports.length
      ? `<div class="table-wrap"><table>
          <thead><tr><th>Reported User</th><th>Comment</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${dashData.reports
            .map(
              (r) => `
            <tr>
              <td><strong>${window.TCG.escapeHtml(r.reportedUserName)}</strong><br><span style="font-size:11px;color:var(--text-muted);">${r.reportedUserId}</span></td>
              <td>${window.TCG.escapeHtml(r.commentText)}</td>
              <td>${window.TCG.escapeHtml(r.reason)}</td>
              <td>${r.status}</td>
              <td>
                <button class="btn btn-warning btn-sm ban-action" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}" data-hours="22">22h Timeout</button>
                <button class="btn btn-danger btn-sm ban-action" data-uid="${r.reportedUserId}" data-uname="${window.TCG.escapeHtml(r.reportedUserName)}" data-perm="1">Permanent Ban</button>
              </td>
            </tr>`
            )
            .join('')}</tbody></table></div>`
      : '<div style="font-size:13px;color:var(--text-muted);">Report တိုင်ကြားမှု မရှိသေးပါ။</div>';

    document.getElementById('admCommentsWrap').innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>User</th><th>Comment</th><th>Moderation</th></tr></thead>
      <tbody>${dashData.comments
        .slice()
        .reverse()
        .slice(0, 25)
        .map(
          (c) => `
        <tr>
          <td><strong>${window.TCG.escapeHtml(c.userName)}</strong><br><span style="font-size:11px;color:var(--text-muted);">${c.userId}</span></td>
          <td>${window.TCG.escapeHtml(c.text)}</td>
          <td>
            ${
              c.userId !== 'TCG-SYSTEM'
                ? `<button class="btn btn-warning btn-sm ban-action" data-uid="${c.userId}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-hours="22">22h Timeout</button>
                   <button class="btn btn-danger btn-sm ban-action" data-uid="${c.userId}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-perm="1">Ban</button>`
                : '-'
            }
          </td>
        </tr>`
        )
        .join('')}</tbody></table></div>`;

    document.getElementById('admBansWrap').innerHTML = dashData.bans.length
      ? `<div class="table-wrap"><table>
          <thead><tr><th>User</th><th>Type</th><th>Reason</th><th>Action</th></tr></thead>
          <tbody>${dashData.bans
            .map(
              (b) => `
            <tr>
              <td><strong>${window.TCG.escapeHtml(b.userName)}</strong> (${b.userId})</td>
              <td>${b.permanent ? 'PERMANENT BAN' : `${b.hours}h Timeout`}</td>
              <td>${window.TCG.escapeHtml(b.reason)}</td>
              <td><button class="btn btn-secondary btn-sm unban-btn" data-uid="${b.userId}">Unban</button></td>
            </tr>`
            )
            .join('')}</tbody></table></div>`
      : '<div style="font-size:13px;color:var(--text-muted);">Ban ထားသော User မရှိသေးပါ။</div>';

    document.querySelectorAll('.ban-action').forEach((btn) => {
      btn.onclick = async () => {
        const perm = btn.dataset.perm === '1';
        const hours = Number(btn.dataset.hours || 22);
        const reason = prompt('Ban/Timeout အကြောင်းအရင်း:', 'မသင့်လျော်သောမှတ်ချက် / ဆဲဆိုခြင်း');
        if (!reason) return;
        await apiAdmin('/api/admin/ban', {
          method: 'POST',
          body: JSON.stringify({
            userId: btn.dataset.uid,
            userName: btn.dataset.uname,
            permanent: perm,
            hours,
            reason,
          }),
        });
        loadDashboard();
      };
    });

    document.querySelectorAll('.unban-btn').forEach((btn) => {
      btn.onclick = async () => {
        await apiAdmin('/api/admin/unban', { method: 'POST', body: JSON.stringify({ userId: btn.dataset.uid }) });
        loadDashboard();
      };
    });
  }

  // 4. Highlights & News Publisher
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
    document.getElementById('admHighlightsList').innerHTML = `<div class="table-wrap"><table>
      <thead><tr><th>Type</th><th>Game</th><th>Title</th><th>Action</th></tr></thead>
      <tbody>${dashData.highlights
        .map(
          (h) => `
        <tr>
          <td>${h.type.toUpperCase()}</td>
          <td>${h.game}</td>
          <td>${window.TCG.escapeHtml(h.title)}</td>
          <td><button class="btn btn-danger btn-sm del-hl-btn" data-id="${h.id}">ဖျက်မည်</button></td>
        </tr>`
        )
        .join('')}</tbody></table></div>`;

    document.querySelectorAll('.del-hl-btn').forEach((btn) => {
      btn.onclick = async () => {
        await apiAdmin(`/api/admin/highlights/${btn.dataset.id}`, { method: 'DELETE' });
        loadDashboard();
      };
    });
  }

  // 5. Bank Settings
  function renderBanks() {
    document.getElementById('admBanksWrap').innerHTML = dashData.banks
      .map(
        (b, idx) => `
      <div class="panel" style="margin-bottom:12px;">
        <div style="font-weight:800;margin-bottom:8px;">${b.name}</div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Account Name</label>
            <input class="form-input bank-name-in" data-idx="${idx}" value="${window.TCG.escapeHtml(b.accountName)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Account / Phone Number</label>
            <input class="form-input bank-num-in" data-idx="${idx}" value="${window.TCG.escapeHtml(b.accountNumber)}" />
          </div>
        </div>
      </div>`
      )
      .join('');
  }

  document.getElementById('saveBanksBtn').onclick = async () => {
    const updated = dashData.banks.map((b, idx) => ({
      ...b,
      accountName: document.querySelector(`.bank-name-in[data-idx="${idx}"]`).value,
      accountNumber: document.querySelector(`.bank-num-in[data-idx="${idx}"]`).value,
    }));
    await apiAdmin('/api/admin/banks', { method: 'POST', body: JSON.stringify({ banks: updated }) });
    alert('ဘဏ်အကောင့်နံပါတ်များ သိမ်းဆည်းပြီးပါပြီ။');
    loadDashboard();
  };

  // Real-time admin updates
  socket.on('admin:new-order', () => { if (adminPin) loadDashboard(); });
  socket.on('admin:new-report', () => { if (adminPin) loadDashboard(); });
  socket.on('live:viewers', (n) => {
    const el = document.getElementById('admViewers');
    if (el) el.textContent = n;
  });

  if (adminPin) tryLogin(adminPin);
})();
