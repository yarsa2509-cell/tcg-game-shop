(function () {
  let adminPin = sessionStorage.getItem('tivo_admin_pin') || '';
  let dash = null;
  let activeSlipColor = 'all';
  let selectedNotifyUids = new Set();
  let notifyMode = 'all';
  let inspectedUser = null;
  let lastStoppedClip = null;
  const socket = io();
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': adminPin });
  const fileToB64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  const notifyBanner = (msg, ok = true) => {
    const el = document.getElementById('admGlobalAlert');
    el.innerHTML = `<div class="adm-card" style="padding:10px 14px;border-color:${ok ? 'var(--a-green)' : 'var(--a-red)'};color:${ok ? 'var(--a-green)' : 'var(--a-red)'};font-weight:800;font-size:13px;">${esc(msg)}</div>`;
    setTimeout(() => (el.innerHTML = ''), 5000);
  };

  async function tryLogin(pin) {
    const d = await (await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) })).json();
    if (!d.ok) { document.getElementById('pinErr').textContent = d.error || 'Wrong PIN'; return false; }
    adminPin = pin;
    sessionStorage.setItem('tivo_admin_pin', pin);
    document.getElementById('adminPinGate').style.display = 'none';
    document.getElementById('adminApp').style.display = 'block';
    loadDashboard();
    return true;
  }

  document.getElementById('adminLoginBtn').onclick = () => tryLogin(document.getElementById('adminPinInput').value.trim());
  document.getElementById('adminPinInput').onkeydown = (e) => { if (e.key === 'Enter') tryLogin(e.target.value.trim()); };
  if (adminPin) tryLogin(adminPin);

  // Navigation & Theme
  document.querySelectorAll('.adm-nav-btn').forEach((btn) => {
    btn.onclick = () => {
      const p = btn.dataset.panel;
      document.querySelectorAll('.adm-nav-btn').forEach((x) => x.classList.toggle('active', x === btn));
      document.querySelectorAll('.adm-panel').forEach((sec) => (sec.style.display = sec.id === `panel-${p}` ? 'block' : 'none'));
      document.getElementById('adminSidebar').classList.remove('open');
    };
  });
  document.getElementById('toggleSidebarBtn').onclick = () => document.getElementById('adminSidebar').classList.toggle('open');
  document.getElementById('admRefreshTopBtn').onclick = () => loadDashboard();
  document.getElementById('admThemeToggleBtn').onclick = () => {
    const cur = document.documentElement.getAttribute('data-admin-theme');
    document.documentElement.setAttribute('data-admin-theme', cur === 'light' ? 'dark' : 'light');
  };

  // Admin Push Subscription
  document.getElementById('admPushBtn').onclick = async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return notifyBanner('Notification permission denied', false);
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const k = await (await fetch('/api/push/vapid-public-key')).json();
      const pad = '='.repeat((4 - (k.publicKey.length % 4)) % 4);
      const raw = atob((k.publicKey + pad).replace(/-/g, '+').replace(/_/g, '/'));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from([...raw].map((c) => c.charCodeAt(0))) });
      await fetch('/api/push/subscribe', { method: 'POST', headers: hdr(), body: JSON.stringify({ subscription: sub, role: 'admin', lang: 'my' }) });
      notifyBanner('Admin Background Push Notification ဖွင့်ပြီးပါပြီ!');
    } catch (e) { notifyBanner(e.message, false); }
  };

  async function loadDashboard() {
    const res = await fetch('/api/admin/dashboard', { headers: hdr() });
    if (res.status === 401) { sessionStorage.removeItem('tivo_admin_pin'); location.reload(); return; }
    dash = await res.json();
    renderAll();
  }

  function renderAll() {
    if (!dash) return;
    const s = dash.stats || {};
    const susB = document.getElementById('navSusBadge');
    susB.style.display = s.openSuspicious > 0 ? 'inline-block' : 'none';
    susB.textContent = s.openSuspicious;
    const ordB = document.getElementById('navOrdBadge');
    const pendTotal = (s.pendingDeposits || 0) + (s.pendingOrders || 0);
    ordB.style.display = pendTotal > 0 ? 'inline-block' : 'none';
    ordB.textContent = pendTotal;
    const wgrB = document.getElementById('navWgrBadge'); if (wgrB) { const wt = (s.openWagers || 0) + (s.openWagerRequests || 0); wgrB.style.display = wt > 0 ? 'inline-block' : 'none'; wgrB.textContent = wt; }

    // KPIs
    document.getElementById('kpiGrid').innerHTML = [
      ['Users', s.users, 'var(--a-accent)'],
      ['Suspicious Slips', s.openSuspicious, 'var(--a-red)'],
      ['Pending Deposits', s.pendingDeposits, 'var(--a-amber)'],
      ['Pending Orders', s.pendingOrders, 'var(--a-amber)'],
      ['Open Wagers', s.openWagers, 'var(--a-green)'],
      ['Live Viewers', s.liveViewers, 'var(--a-red)'],
    ].map(([l, v, c]) => `<div class="kpi-box"><div class="kpi-lbl">${l}</div><div class="kpi-val" style="color:${c};">${v ?? 0}</div></div>`).join('');

    const rt = dash.runtime || {};
    document.getElementById('runtimeGrid').innerHTML = [
      ['Version', `v${dash.version}`],
      ['Storage Mode', dash.storageMode],
      ['Groq AI', rt.groqConfigured ? `Ready (${rt.groqModel})` : 'Not set'],
      ['Supplier API', rt.supplierConfigured ? `Live (${rt.supplierProvider})` : 'Manual Verified Mode'],
      ['Google OAuth', rt.googleConfigured ? 'Ready' : 'Not set'],
      ['Stripe Visa', rt.stripeConfigured ? 'Live' : 'Optional'],
    ].map(([k, v]) => `<div class="kpi-box"><div class="kpi-lbl">${k}</div><div style="font-size:13px;font-weight:900;margin-top:4px;">${esc(v)}</div></div>`).join('');

    document.getElementById('logsWrap').innerHTML = (dash.systemLogs || []).map((l) => `<div style="padding:6px 8px;border-radius:8px;background:var(--a-card);"><strong style="color:${l.level === 'WARN' ? 'var(--a-red)' : 'var(--a-accent)'};">[${l.level}]</strong> ${esc(l.event)} <span style="color:var(--a-sub);">(${new Date(l.createdAt).toLocaleTimeString()})</span></div>`).join('');

    renderSuspicious();
    renderDepositsAndOrders();
    renderUsers();
    renderLiveForms();
    renderTournaments();
    renderWagers();
    renderGamesAndEvents();
    renderBanksAndPricing();
    renderHighlights();
    renderSupport();
  }

  // 1. SUSPICIOUS SLIP QUEUE
  function renderSuspicious() {
    const wrap = document.getElementById('suspiciousListWrap');
    const list = dash.suspiciousQueue || [];
    if (!list.length) { wrap.innerHTML = '<div class="adm-card" style="text-align:center;color:var(--a-sub);">မသင်္ကာဖွယ် စလစ်မရှိပါ </div>'; return; }
    wrap.innerHTML = list.map((it) => `
      <div class="adm-card ${it.status === 'OPEN' ? 'danger-card' : ''}">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div><strong>${esc(it.id)} (${esc(it.refId)})</strong> • ${esc(it.kind.toUpperCase())} • <strong>${esc(it.userName)}</strong> (${esc(it.userId)})</div>
          <span style="font-weight:900;color:${it.status === 'OPEN' ? 'var(--a-red)' : 'var(--a-green)'};">${esc(it.status)}</span>
        </div>
        <div style="font-size:13px;margin-bottom:8px;">Bank: <strong>${esc(it.bankName)}</strong> • Txn: <strong>${esc(it.txnId)}</strong> • Amount: <strong>${esc(it.paidDisplay)}</strong> ${it.gameSummary ? `• ${esc(it.gameSummary)}` : ''}</div>
        <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;">
          ${(it.fraudFlags || []).map((f) => `<div style="font-size:12px;color:var(--a-red);font-weight:800;">[${esc(f.code)}] ${esc(f.label)}</div>`).join('')}
        </div>
        <div class="slip-compare-grid">
          <div><div style="font-size:11.5px;color:var(--a-sub);margin-bottom:4px;">ယခုတင်လာသော ပြေစာ</div>${it.slipUrl ? `<img class="slip-thumb" src="${esc(it.slipUrl)}" onclick="window.open('${esc(it.slipUrl)}','_blank')" />` : 'No image'}</div>
          ${it.matchedRecord ? `<div><div style="font-size:11.5px;color:var(--a-amber);margin-bottom:4px;">တူညီနေသော ယခင်မှတ်တမ်း (${esc(it.matchedRecord.id)} • Txn: ${esc(it.matchedRecord.txnId)})</div>${it.matchedRecord.slipUrl ? `<img class="slip-thumb" src="${esc(it.matchedRecord.slipUrl)}" onclick="window.open('${esc(it.matchedRecord.slipUrl)}','_blank')" />` : 'No image'}</div>` : ''}
        </div>
        ${it.status === 'OPEN' ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <button type="button" class="adm-btn adm-btn-green sus-act" data-id="${it.id}" data-act="approve">စစ်ဆေးပြီး အတည်ပြု (Approve)</button>
            <button type="button" class="adm-btn adm-btn-red sus-act" data-id="${it.id}" data-act="reject">ပြေစာအတု ပယ်ချ (Reject)</button>
            <button type="button" class="adm-btn adm-btn-amber sus-act" data-id="${it.id}" data-act="ban">ပယ်ချပြီး အကောင့်ပိတ် (Ban)</button>
          </div>` : ''}
      </div>`).join('');
    wrap.querySelectorAll('.sus-act').forEach((b) => {
      b.onclick = async () => {
        const reason = b.dataset.act === 'approve' ? '' : (prompt('ပယ်ချရသည့် အကြောင်းပြချက် (Optional):') || '');
        const d = await (await fetch(`/api/admin/suspicious/${b.dataset.id}/resolve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.act, reason }) })).json();
        notifyBanner(d.ok ? 'Updated!' : 'Failed', d.ok);
        loadDashboard();
      };
    });
  }

  // 2. COLOR-CODED SLIP CENTER + DEPOSITS & ORDERS
  document.querySelectorAll('#slipColorFilters [data-scolor]').forEach((b) => {
    b.onclick = () => {
      activeSlipColor = b.dataset.scolor;
      document.querySelectorAll('#slipColorFilters [data-scolor]').forEach((x) => x.classList.toggle('active', x === b));
      renderAllSlips();
    };
  });

  function renderAllSlips() {
    const wrap = document.getElementById('allSlipsWrap');
    if (!wrap) return;
    const all = dash.allSlips || [];
    const cntBadge = document.getElementById('allSlipsCountBadge');
    if (cntBadge) cntBadge.textContent = `${all.length} Slips`;
    const list = activeSlipColor === 'all' ? all : all.filter((s) => s.colorCode === activeSlipColor);
    const lblMap = { green: 'အောင်မြင်ပြီး ✓', yellow: 'စစ်ဆေးနေ/စောင့်ကြည့်', red: 'မသင်္ကာ/ပယ်ချ' };
    wrap.innerHTML = list.length ? list.map((s) => `
      <div class="slip-card slip-${s.colorCode}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:5px;">
          <div>
            <strong>${esc(s.id)}</strong> • <span style="font-size:12px;color:var(--a-accent);font-weight:800;">${s.kind === 'deposit' ? 'CARD DEPOSIT' : 'GAME ORDER'}</span> •
            <button type="button" class="adm-btn adm-btn-ghost inspect-uid-link" data-uid="${esc(s.userId)}" style="padding:2px 8px;font-size:11.5px;">${esc(s.userName)} (${esc(s.userId)})</button>
          </div>
          <span class="slip-pill ${s.colorCode}">${lblMap[s.colorCode] || s.status} (${esc(s.status)})</span>
        </div>
        <div style="font-size:13px;font-weight:800;">${esc(s.title)}</div>
        <div style="font-size:12px;color:var(--a-sub);margin:4px 0;">Bank: <strong>${esc(s.bankName)}</strong> • Txn: <strong>${esc(s.txnId)}</strong> • Sender: ${esc(s.senderName)} • ${new Date(s.createdAt).toLocaleString()}</div>
        ${(s.fraudFlags || []).length ? `<div style="margin:4px 0;">${s.fraudFlags.map((f) => `<div style="font-size:11.5px;color:#EF4444;font-weight:800;">[${esc(f.code)}] ${esc(f.label)}</div>`).join('')}</div>` : ''}
        ${s.slipUrl ? `<div style="margin:6px 0;"><img class="slip-thumb" style="max-width:210px;max-height:150px;" src="${esc(s.slipUrl)}" onclick="window.open('${esc(s.slipUrl)}','_blank')" /></div>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          ${s.status !== 'APPROVED' && s.status !== 'DELIVERED' ? `<button type="button" class="adm-btn adm-btn-green sc-ok" data-kind="${s.kind}" data-id="${s.id}">Approve</button>` : ''}
          ${s.status !== 'REJECTED' && s.status !== 'DELIVERED' && s.status !== 'APPROVED' ? `<button type="button" class="adm-btn adm-btn-red sc-no" data-kind="${s.kind}" data-id="${s.id}">Reject</button>` : ''}
          <button type="button" class="adm-btn adm-btn-ghost sc-del" data-kind="${s.kind}" data-id="${s.id}" style="color:#EF4444;">ဖျက်မည်</button>
        </div>
      </div>`).join('') : '<div style="text-align:center;padding:18px;color:var(--a-sub);font-size:13px;">ကိုက်ညီသော စလစ်မှတ်တမ်း မရှိသေးပါ။</div>';

    wrap.querySelectorAll('.inspect-uid-link').forEach((b) => { b.onclick = () => openUserInspector(b.dataset.uid); });
    wrap.querySelectorAll('.sc-ok').forEach((b) => {
      b.onclick = async () => {
        const ep = b.dataset.kind === 'deposit' ? `/api/admin/deposits/${b.dataset.id}/approve` : `/api/admin/orders/${b.dataset.id}/approve`;
        const d = await (await fetch(ep, { method: 'POST', headers: hdr() })).json();
        notifyBanner(d.ok ? 'အတည်ပြုပြီး (Green)!' : (d.error || 'Error'), d.ok);
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.sc-no').forEach((b) => {
      b.onclick = async () => {
        const reason = prompt('ပယ်ချရသည့် အကြောင်းပြချက်:') || 'Invalid slip';
        const ep = b.dataset.kind === 'deposit' ? `/api/admin/deposits/${b.dataset.id}/reject` : `/api/admin/orders/${b.dataset.id}/reject`;
        await fetch(ep, { method: 'POST', headers: hdr(), body: JSON.stringify({ reason }) });
        notifyBanner('ပယ်ချပြီး (Red)');
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.sc-del').forEach((b) => {
      b.onclick = async () => {
        if (!confirm(`${b.dataset.id} မှတ်တမ်းကို ဖျက်မည်လား?`)) return;
        const ep = b.dataset.kind === 'deposit' ? `/api/admin/deposits/${b.dataset.id}` : `/api/admin/orders/${b.dataset.id}`;
        await fetch(ep, { method: 'DELETE', headers: hdr() });
        notifyBanner('မှတ်တမ်း ဖျက်ပြီးပါပြီ');
        loadDashboard();
      };
    });
  }

  function renderDepositsAndOrders() {
    renderAllSlips();
    document.getElementById('depositsWrap').innerHTML = (dash.deposits || []).slice(0, 30).map((d) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <strong>${esc(d.id)} • ${esc(d.userName)} • ${esc(d.paidDisplay)}</strong>
          <span style="font-weight:900;color:${d.status === 'APPROVED' ? 'var(--a-green)' : d.status === 'REJECTED' || d.status === 'FLAGGED_SUSPICIOUS' ? 'var(--a-red)' : 'var(--a-amber)'};">${esc(d.status)}</span>
        </div>
        <div style="font-size:12px;color:var(--a-sub);margin:4px 0;">${esc(d.bankName)} • Txn: ${esc(d.txnId)} • Sender: ${esc(d.senderName)}</div>
        ${d.slipUrl ? `<a href="${esc(d.slipUrl)}" target="_blank" style="color:var(--a-accent);font-size:12px;font-weight:800;">ပြေစာပုံ ဖွင့်ကြည့်မည် ↗</a>` : ''}
        ${d.status === 'PENDING_VERIFICATION' ? `<div style="display:flex;gap:8px;margin-top:8px;"><button class="adm-btn adm-btn-green dep-ok" data-id="${d.id}">Approve</button><button class="adm-btn adm-btn-red dep-no" data-id="${d.id}">Reject</button></div>` : ''}
      </div>`).join('') || '<div style="color:var(--a-sub);font-size:13px;">No deposits yet.</div>';

    document.getElementById('ordersWrap').innerHTML = (dash.orders || []).slice(0, 30).map((o) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <strong>${esc(o.id)} • ${esc(o.gameName)} ${esc(o.packageTitle)}</strong>
          <span style="font-weight:900;color:${o.status === 'DELIVERED' ? 'var(--a-green)' : o.status === 'REJECTED' || o.status === 'FLAGGED_SUSPICIOUS' ? 'var(--a-red)' : 'var(--a-amber)'};">${esc(o.status)}</span>
        </div>
        <div style="font-size:12px;color:var(--a-sub);margin:4px 0;">Player ID: <strong>${esc(o.gameId)}</strong> ${o.serverId ? `(${esc(o.serverId)})` : ''} • ${esc(o.paidDisplay)} • ${esc(o.bankName)} • Txn: ${esc(o.txnId)}</div>
        ${o.slipUrl ? `<a href="${esc(o.slipUrl)}" target="_blank" style="color:var(--a-accent);font-size:12px;font-weight:800;">ပြေစာပုံ ဖွင့်ကြည့်မည် ↗</a>` : ''}
        ${o.status === 'PENDING_VERIFICATION' ? `<div style="display:flex;gap:8px;margin-top:8px;"><button class="adm-btn adm-btn-green ord-ok" data-id="${o.id}">Approve &amp; Deliver</button><button class="adm-btn adm-btn-red ord-no" data-id="${o.id}">Reject</button></div>` : ''}
      </div>`).join('') || '<div style="color:var(--a-sub);font-size:13px;">No orders yet.</div>';

    document.querySelectorAll('.dep-ok').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/deposits/${b.dataset.id}/approve`, { method: 'POST', headers: hdr() }); notifyBanner('Deposit Approved!'); loadDashboard(); }; });
    document.querySelectorAll('.dep-no').forEach((b) => { b.onclick = async () => { const reason = prompt('Reject reason:') || 'Invalid slip'; await fetch(`/api/admin/deposits/${b.dataset.id}/reject`, { method: 'POST', headers: hdr(), body: JSON.stringify({ reason }) }); loadDashboard(); }; });
    document.querySelectorAll('.ord-ok').forEach((b) => { b.onclick = async () => { const d = await (await fetch(`/api/admin/orders/${b.dataset.id}/approve`, { method: 'POST', headers: hdr() })).json(); notifyBanner(d.ok ? 'Order Delivered!' : d.error, d.ok); loadDashboard(); }; });
    document.querySelectorAll('.ord-no').forEach((b) => { b.onclick = async () => { const reason = prompt('Reject reason:') || 'Invalid slip'; await fetch(`/api/admin/orders/${b.dataset.id}/reject`, { method: 'POST', headers: hdr(), body: JSON.stringify({ reason }) }); loadDashboard(); }; });
  }

  // 3. VISUAL USER LIST + CLICK-TO-INSPECT USER DETAIL MODAL (WALLET +/-, TEMP/PERM BLOCK, DELETE, NOTIFY)
  function renderUsers(q = document.getElementById('userSearchInput')?.value || '') {
    const low = q.trim().toLowerCase();
    const stFilter = document.getElementById('userStatusFilter')?.value || 'all';
    const allUsers = dash.users || [];
    const pill = document.getElementById('usersTotalPill');
    if (pill) pill.textContent = `စုစုပေါင်း ${allUsers.length} ဦး`;
    const list = allUsers.filter((u) => {
      const blocked = Boolean(u.ban);
      if (stFilter === 'blocked' && !blocked) return false;
      if (stFilter === 'active' && blocked) return false;
      return !low || u.name.toLowerCase().includes(low) || (u.email || '').toLowerCase().includes(low) || u.userId.toLowerCase().includes(low) || (u.phone || '').includes(low);
    });
    const wrap = document.getElementById('usersWrap');
    wrap.innerHTML = list.map((u) => {
      const b = u.ban;
      const bTag = b ? (b.permanent ? '<span class="slip-pill red">အမြဲတမ်း BLOCK</span>' : `<span class="slip-pill yellow">ယာယီ BLOCK (${b.hours || 24}h)</span>`) : '<span class="slip-pill green">ACTIVE</span>';
      return `
      <div class="user-row-card ${b ? 'is-blocked' : ''}" data-uid="${esc(u.userId)}">
        <div style="display:flex;align-items:center;gap:11px;min-width:0;">
          <img class="user-row-avatar" src="${esc(u.avatar || '/assets/images/tivo-logo.svg')}" alt="" />
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <strong style="font-size:14px;">${esc(u.name)}</strong>
              ${bTag}
            </div>
            <div style="font-size:11.5px;color:var(--a-sub);margin-top:2px;">ID: <strong>${esc(u.userId)}</strong> • ${esc(u.email || 'No email')} ${u.phone ? `• ${esc(u.phone)}` : ''}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="text-align:right;">
            <div style="font-size:13.5px;font-weight:900;color:var(--a-green);">${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div>
            <div style="font-size:10.5px;color:var(--a-sub);">နှိပ်ပြီး အသေးစိတ်ကြည့်ရန် →</div>
          </div>
        </div>
      </div>`;
    }).join('') || '<div style="text-align:center;padding:18px;color:var(--a-sub);">အသုံးပြုသူ မတွေ့ပါ။</div>';

    wrap.querySelectorAll('.user-row-card').forEach((card) => {
      card.onclick = () => openUserInspector(card.dataset.uid);
    });
    renderNotifyChecklist();
  }
  document.getElementById('userSearchInput').oninput = (e) => renderUsers(e.target.value);
  document.getElementById('userStatusFilter')?.addEventListener('change', () => renderUsers());

  async function openUserInspector(userId) {
    const d = await (await fetch(`/api/admin/users/${encodeURIComponent(userId)}/detail`, { headers: hdr() })).json();
    if (!d.ok) return notifyBanner(d.error || 'User not found', false);
    inspectedUser = d.user;
    const u = d.user;
    const b = d.ban;
    document.getElementById('uiAvatar').src = u.avatar || '/assets/images/tivo-logo.svg';
    document.getElementById('uiName').textContent = u.name;
    document.getElementById('uiMeta').textContent = `ID: ${u.userId} • ${u.email || '-'} • Phone: ${u.phone || '-'}`;
    const badge = document.getElementById('uiBanBadge');
    if (b) {
      badge.className = b.permanent ? 'slip-pill red' : 'slip-pill yellow';
      badge.textContent = b.permanent ? 'အမြဲတမ်း BLOCKED' : `ယာယီ BLOCK (${b.hours || 24}h)`;
      document.getElementById('uiBanDetailText').textContent = `Block အခြေအနေ: ${b.permanent ? 'Permanent' : `Expires ${new Date(b.expiresAt).toLocaleString()}`} • အကြောင်းပြချက်: ${b.reason || '-'}`;
    } else {
      badge.className = 'slip-pill green';
      badge.textContent = 'ACTIVE';
      document.getElementById('uiBanDetailText').textContent = 'လက်ရှိ ပုံမှန်အသုံးပြုခွင့် ရှိနေပါသည်။';
    }
    document.getElementById('uiStatsGrid').innerHTML = [
      ['TIVO Card Balance', `${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK`, 'var(--a-green)'],
      ['MLBB ID', u.mlbbId ? `${u.mlbbId} (${u.mlbbServer || '-'})` : '-', 'var(--a-accent)'],
      ['PUBG / FF ID', `${u.pubgId || '-'} / ${u.ffId || '-'}`, 'var(--a-text)'],
      ['Orders / Deposits', `${(d.orders || []).length} / ${(d.deposits || []).length}`, 'var(--a-amber)'],
    ].map(([k, v, c]) => `<div class="kpi-box" style="padding:10px;"><div class="kpi-lbl">${k}</div><div style="font-size:13px;font-weight:900;color:${c};margin-top:3px;word-break:break-all;">${esc(v)}</div></div>`).join('');

    const recs = [
      ...(d.deposits || []).map((x) => ({ kind: 'DEPOSIT', id: x.id, label: `${x.paidDisplay} (${x.bankName})`, status: x.status, slipUrl: x.slipUrl, createdAt: x.createdAt })),
      ...(d.orders || []).map((x) => ({ kind: 'ORDER', id: x.id, label: `${x.gameName} ${x.packageTitle} • ${x.paidDisplay}`, status: x.status, slipUrl: x.slipUrl, createdAt: x.createdAt })),
    ].sort((a, b2) => new Date(b2.createdAt) - new Date(a.createdAt));

    document.getElementById('uiRecordsWrap').innerHTML = recs.length ? recs.map((r) => {
      const col = (r.status === 'APPROVED' || r.status === 'DELIVERED') ? 'green' : (r.status === 'REJECTED' || r.status === 'FLAGGED_SUSPICIOUS') ? 'red' : 'yellow';
      return `<div class="slip-card slip-${col}" style="padding:8px 10px;font-size:12px;">
        <div style="display:flex;justify-content:space-between;gap:6px;"><strong>${esc(r.id)} (${r.kind})</strong><span class="slip-pill ${col}">${esc(r.status)}</span></div>
        <div style="margin-top:3px;">${esc(r.label)} ${r.slipUrl ? `• <a href="${esc(r.slipUrl)}" target="_blank" style="color:var(--a-accent);font-weight:800;">Slip ↗</a>` : ''}</div>
      </div>`;
    }).join('') : '<div style="color:var(--a-sub);font-size:12px;">မှတ်တမ်း မရှိသေးပါ။</div>';

    document.getElementById('userInspectorModal').classList.add('open');
  }

  document.getElementById('closeUserInspectorBtn')?.addEventListener('click', () => document.getElementById('userInspectorModal').classList.remove('open'));
  document.getElementById('userInspectorModal')?.addEventListener('click', (e) => { if (e.target.id === 'userInspectorModal') e.target.classList.remove('open'); });

  const adjustInspectedWallet = async (type) => {
    if (!inspectedUser) return;
    const amt = Number(document.getElementById('uiWalAmt').value) || 0;
    const note = document.getElementById('uiWalNote').value.trim();
    const d = await (await fetch(`/api/admin/users/${inspectedUser.userId}/wallet-adjust`, { method: 'POST', headers: hdr(), body: JSON.stringify({ type, amountMmk: amt, note }) })).json();
    notifyBanner(d.ok ? `Wallet ${type} ${amt.toLocaleString()} MMK!` : d.error, d.ok);
    if (d.ok) { document.getElementById('uiWalAmt').value = ''; await loadDashboard(); openUserInspector(inspectedUser.userId); }
  };
  document.getElementById('uiWalCreditBtn')?.addEventListener('click', () => adjustInspectedWallet('CREDIT'));
  document.getElementById('uiWalDebitBtn')?.addEventListener('click', () => adjustInspectedWallet('DEBIT'));

  document.getElementById('uiTempBlockBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const hours = Number(document.getElementById('uiTempHours').value) || 24;
    const reason = document.getElementById('uiBanReason').value.trim() || `ယာယီ Block (${hours} နာရီ)`;
    await fetch('/api/admin/ban', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: inspectedUser.userId, userName: inspectedUser.name, hours, permanent: false, reason }) });
    notifyBanner(`${inspectedUser.name} ကို ${hours} နာရီ ယာယီ Block လိုက်ပါပြီ`);
    await loadDashboard(); openUserInspector(inspectedUser.userId);
  });
  document.getElementById('uiPermBlockBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const reason = document.getElementById('uiBanReason').value.trim() || 'စည်းကမ်းချိုးဖောက်မှုကြောင့် အမြဲတမ်း Block';
    await fetch('/api/admin/ban', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: inspectedUser.userId, userName: inspectedUser.name, permanent: true, reason }) });
    notifyBanner(`${inspectedUser.name} ကို အမြဲတမ်း Block လိုက်ပါပြီ`);
    await loadDashboard(); openUserInspector(inspectedUser.userId);
  });
  document.getElementById('uiUnblockBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    await fetch('/api/admin/unban', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: inspectedUser.userId }) });
    notifyBanner(`${inspectedUser.name} ကို Unblock ပြန်ဖွင့်ပေးပြီးပါပြီ`);
    await loadDashboard(); openUserInspector(inspectedUser.userId);
  });
  document.getElementById('uiDeleteUserBtn')?.addEventListener('click', async () => {
    if (!inspectedUser || !confirm(`${inspectedUser.name} (${inspectedUser.userId}) အကောင့်ကို အပြီးဖျက်မည်လား?`)) return;
    await fetch(`/api/admin/users/${inspectedUser.userId}`, { method: 'DELETE', headers: hdr() });
    document.getElementById('userInspectorModal').classList.remove('open');
    notifyBanner('User အကောင့် ဖျက်ပြီးပါပြီ');
    loadDashboard();
  });
  document.getElementById('uiDirectSendBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const body = document.getElementById('uiDirectMsgInp').value.trim();
    if (!body) return;
    const d = await (await fetch('/api/admin/notify-user', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetUserIds: [inspectedUser.userId], title: 'TIVO Admin Message', body, url: '/support.html', sendToSupportChat: true }) })).json();
    if (d.ok) { document.getElementById('uiDirectMsgInp').value = ''; notifyBanner(`${inspectedUser.name} ဆီ နိုတီ + Support Chat ပို့ပြီးပါပြီ!`); }
  });

  // 4. ADMIN LIVE (AUDIO + VIDEO RECORD-TO-LIVE MIXER & STOP-TO-HIGHLIGHT + AUTO-END REGULAR LIVE)
  function renderLiveForms() {
    const lm = dash.liveMatch || {};
    document.getElementById('lmGame').value = lm.game || 'Mobile Legends: Bang Bang';
    document.getElementById('lmTitle').value = lm.matchTitle || '';
    document.getElementById('lmTeamA').value = lm.teamA?.name || '';
    document.getElementById('lmTeamB').value = lm.teamB?.name || '';
    document.getElementById('lmScoreA').value = lm.teamA?.score || 0;
    document.getElementById('lmScoreB').value = lm.teamB?.score || 0;
    const rl = dash.regularLive || {};
    document.getElementById('rlTitle').value = rl.title || '';
    document.getElementById('rlPlatform').value = rl.activePlatform || 'youtube';
    document.getElementById('rlYtUrl').value = rl.youtubeUrl || '';
    document.getElementById('rlFbUrl').value = rl.facebookUrl || '';
    document.getElementById('rlTtUrl').value = rl.tiktokUrl || '';
    document.getElementById('rlAutoEnd').checked = rl.autoEndEnabled !== false;
  }

  document.getElementById('lmSaveScoreBtn').onclick = async () => {
    await fetch('/api/admin/live', { method: 'POST', headers: hdr(), body: JSON.stringify({ game: lmGame.value, matchTitle: lmTitle.value, teamAName: lmTeamA.value, teamBName: lmTeamB.value, teamAScore: Number(lmScoreA.value), teamBScore: Number(lmScoreB.value) }) });
    notifyBanner('Scoreboard updated!');
  };

  let mediaRec = null, activeStreams = [], audioCtx = null, meterTimer = null;
  async function startAudioVideoBroadcast(mode) {
    try {
      let videoStream = null, micStream = null;
      if (mode === 'screen') {
        videoStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
        try { micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); } catch (_) {}
      } else {
        videoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: true });
      }
      activeStreams = [videoStream, micStream].filter(Boolean);

      // Mix System Audio + Mic Audio cleanly via Web Audio API so viewers hear FULL LIVE AUDIO!
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      let audioTracksFound = 0;
      activeStreams.forEach((st) => {
        if (st.getAudioTracks().length) {
          const src = audioCtx.createMediaStreamSource(st);
          src.connect(dest);
          src.connect(analyser);
          audioTracksFound++;
        }
      });

      const combined = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...(audioTracksFound > 0 ? dest.stream.getAudioTracks() : []),
      ]);

      const prevVid = document.getElementById('recPreviewVid');
      prevVid.srcObject = videoStream;
      prevVid.style.display = 'block';

      // Live audio level meter
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      meterTimer = setInterval(() => {
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        document.getElementById('recAudioMeter').style.width = `${Math.min(100, Math.round(avg * 1.6))}%`;
      }, 90);

      const preferredMimes = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
      const mimeType = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

      socket.emit('admin:record-live-start', { pin: adminPin, mimeType, hasAudio: audioTracksFound > 0 }, (ack) => {
        if (!ack?.ok) return notifyBanner(ack?.error || 'Stream auth failed', false);
        mediaRec = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 1400000, audioBitsPerSecond: 128000 });
        mediaRec.ondataavailable = async (ev) => {
          if (ev.data && ev.data.size > 0) {
            const buf = await ev.data.arrayBuffer();
            socket.emit('admin:record-live-chunk', { chunk: buf });
          }
        };
        mediaRec.start(1000);
        document.getElementById('recLiveStatusBadge').textContent = audioTracksFound > 0 ? 'LIVE (VIDEO + AUDIO)' : 'LIVE (VIDEO)';
        document.getElementById('recLiveStatusBadge').style.color = 'var(--a-red)';
        document.getElementById('recStopAndPublishBtn').disabled = false;
        document.getElementById('recStopOnlyBtn').disabled = false;
        notifyBanner('Audio+Video Live စတင်ထုတ်လွှင့်နေပါပြီ!');
      });
    } catch (e) { notifyBanner(`Camera/Screen/Mic Error: ${e.message}`, false); }
  }

  function stopAudioVideoBroadcast(saveAsHighlight) {
    if (mediaRec && mediaRec.state !== 'inactive') mediaRec.stop();
    mediaRec = null;
    activeStreams.forEach((s) => s.getTracks().forEach((tr) => tr.stop()));
    activeStreams = [];
    clearInterval(meterTimer);
    document.getElementById('recAudioMeter').style.width = '0%';
    document.getElementById('recPreviewVid').style.display = 'none';
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
    const hlTitle = saveAsHighlight ? (prompt('Highlight ခေါင်းစဉ် (ဗလာထားလျှင် Match Title သုံးမည်):', document.getElementById('lmTitle').value) || '') : '';
    socket.emit('admin:record-live-stop', { saveAsHighlight, title: hlTitle }, (ack) => {
      document.getElementById('recLiveStatusBadge').textContent = 'OFFLINE';
      document.getElementById('recLiveStatusBadge').style.color = 'var(--a-sub)';
      document.getElementById('recStopAndPublishBtn').disabled = true;
      document.getElementById('recStopOnlyBtn').disabled = true;
      if (!saveAsHighlight && ack?.savedUrl) {
        lastStoppedClip = ack;
        const card = document.getElementById('postLiveAdminCard');
        if (card) {
          card.style.display = 'block';
          document.getElementById('postLiveDurBadge').textContent = ack.duration || '0:00';
          document.getElementById('postLiveRecordedVid').src = ack.savedUrl;
          document.getElementById('plHlTitle').value = ack.suggestedTitle || document.getElementById('lmTitle').value || 'TIVO Match Highlight';
          document.getElementById('plHlGame').value = ack.game || document.getElementById('lmGame').value || 'MLBB';
        }
      }
      notifyBanner(saveAsHighlight ? 'Live ရပ်ပြီး Highlights ထဲသို့ ချက်ချင်းတင်ပြီးပါပြီ!' : 'Live ရပ်လိုက်ပါပြီ — အောက်ပါခလုတ်မှ Highlight တင်နိုင်ပါသည်။');
      loadDashboard();
    });
  }
  document.getElementById('plDismissBtn')?.addEventListener('click', () => { document.getElementById('postLiveAdminCard').style.display = 'none'; });
  document.getElementById('plPublishNowBtn')?.addEventListener('click', async () => {
    if (!lastStoppedClip?.savedUrl) return;
    const d = await (await fetch('/api/admin/highlights', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        title: document.getElementById('plHlTitle').value.trim() || 'TIVO Match Highlight',
        game: document.getElementById('plHlGame').value.trim() || 'MLBB',
        summary: document.getElementById('plHlSummary').value.trim(),
        uploadedVideoUrl: lastStoppedClip.savedUrl,
        duration: lastStoppedClip.duration || '',
      }),
    })).json();
    if (d.ok) {
      document.getElementById('postLiveAdminCard').style.display = 'none';
      notifyBanner('YouTube-Style Highlight Video တင်ပြီးပါပြီ!');
      loadDashboard();
    }
  });
  document.getElementById('recStartScreenBtn').onclick = () => startAudioVideoBroadcast('screen');
  document.getElementById('recStartCamBtn').onclick = () => startAudioVideoBroadcast('cam');
  document.getElementById('recStopAndPublishBtn').onclick = () => stopAudioVideoBroadcast(true);
  document.getElementById('recStopOnlyBtn').onclick = () => stopAudioVideoBroadcast(false);

  document.getElementById('rlGoLiveBtn').onclick = async () => {
    await fetch('/api/admin/regular-live', { method: 'POST', headers: hdr(), body: JSON.stringify({ isLive: true, title: rlTitle.value, activePlatform: rlPlatform.value, youtubeUrl: rlYtUrl.value, facebookUrl: rlFbUrl.value, tiktokUrl: rlTtUrl.value, autoEndEnabled: rlAutoEnd.checked }) });
    notifyBanner('Regular Live ဖွင့်ပြီးပါပြီ! (Auto-End Monitor Active)');
    loadDashboard();
  };
  document.getElementById('rlEndLiveBtn').onclick = async () => {
    await fetch('/api/admin/regular-live', { method: 'POST', headers: hdr(), body: JSON.stringify({ isLive: false }) });
    notifyBanner('Regular Live ပိတ်လိုက်ပါပြီ။');
    loadDashboard();
  };
  document.getElementById('checkExtLiveBtn').onclick = async () => {
    const d = await (await fetch('/api/admin/live/check-status', { method: 'POST', headers: hdr() })).json();
    notifyBanner(`Stream Probe Status — Regular: ${d.regularStatus} | Tournament: ${d.tournamentStatus}`);
  };
  document.getElementById('admLiveChatSend').onclick = async () => {
    const text = document.getElementById('admLiveChatInp').value.trim();
    if (!text) return;
    await fetch('/api/admin/live/comment', { method: 'POST', headers: hdr(), body: JSON.stringify({ channel: admLiveChatChan.value, text }) });
    document.getElementById('admLiveChatInp').value = '';
    notifyBanner('Official Comment Sent!');
  };

  // 5. TOURNAMENTS & APPROVED OFFICIAL LINKS
  function renderTournaments() {
    document.getElementById('tListWrap').innerHTML = (dash.tournaments || []).map((tr) => `
      <div style="padding:10px;border-radius:10px;background:var(--a-card);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div><strong>${esc(tr.title)}</strong> (${esc(tr.game)} • ${esc(tr.format)} • ${esc(tr.prizePool)})</div>
        <div style="display:flex;gap:6px;"><button class="adm-btn adm-btn-ghost t-tog" data-id="${tr.id}">${tr.active ? 'Active ' : 'Paused'}</button><button class="adm-btn adm-btn-red t-del" data-id="${tr.id}">Delete</button></div>
      </div>`).join('') || '<div style="color:var(--a-sub);">No tournaments yet.</div>';
    document.querySelectorAll('.t-tog').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/tournaments/${b.dataset.id}/toggle`, { method: 'POST', headers: hdr() }); loadDashboard(); }; });
    document.querySelectorAll('.t-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/tournaments/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });

    document.getElementById('regsListWrap').innerHTML = (dash.registrations || []).map((r) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <strong>${esc(r.squadName)} (${esc(r.tournamentTitle)})</strong>
          <span style="font-weight:900;color:${r.status === 'APPROVED' ? 'var(--a-green)' : r.status === 'REJECTED' ? 'var(--a-red)' : 'var(--a-amber)'};">${esc(r.status)}</span>
        </div>
        <div style="font-size:12px;color:var(--a-sub);margin:4px 0;">Leader: ${esc(r.leaderTelegram)} • ${esc(r.leaderPhone)} • Players: ${(r.players || []).map((p) => p.ign).join(', ')}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin:8px 0;">
          <input class="adm-input rg-opp" placeholder="Opponent" value="${esc(r.matchup?.opponent || '')}" />
          <input class="adm-input rg-time" placeholder="Schedule Time" value="${esc(r.matchup?.matchTime || '')}" />
          <input class="adm-input rg-rid" placeholder="Room ID" value="${esc(r.matchup?.roomId || '')}" />
          <input class="adm-input rg-rpass" placeholder="Room Password" value="${esc(r.matchup?.roomPass || '')}" />
          <input class="adm-input rg-link" placeholder="Official Group / Lobby Link (https://...)" />
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="adm-btn adm-btn-green rg-app" data-id="${r.id}">လက်ခံပြီး တရားဝင်လင့်ခ်ချပြမည်</button>
          <button type="button" class="adm-btn adm-btn-red rg-rej" data-id="${r.id}">Reject</button>
        </div>
      </div>`).join('') || '<div style="color:var(--a-sub);">No registrations yet.</div>';

    document.querySelectorAll('.rg-app').forEach((b) => {
      b.onclick = async () => {
        const card = b.closest('div').parentElement;
        await fetch(`/api/admin/registrations/${b.dataset.id}/approve`, {
          method: 'POST', headers: hdr(),
          body: JSON.stringify({
            status: 'APPROVED',
            opponent: card.querySelector('.rg-opp').value,
            matchTime: card.querySelector('.rg-time').value,
            roomId: card.querySelector('.rg-rid').value,
            roomPass: card.querySelector('.rg-rpass').value,
            officialLink: card.querySelector('.rg-link').value,
          }),
        });
        notifyBanner('Approved & Official Match Pass + Links sent to Squad!');
        loadDashboard();
      };
    });
    document.querySelectorAll('.rg-rej').forEach((b) => {
      b.onclick = async () => {
        const note = prompt('Reject reason:') || 'Not eligible';
        await fetch(`/api/admin/registrations/${b.dataset.id}/approve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ status: 'REJECTED', note }) });
        loadDashboard();
      };
    });
  }
  function hydrateAdminGamePickerLogos() {
    if (!window.TIVO_CATALOG) return;
    window.TIVO_CATALOG.hydrateOfficialAssets().then((m) => {
      document.querySelectorAll('.adm-game-pick-btn img[data-gkey]').forEach((img) => {
        if (m && m[img.dataset.gkey]) img.src = m[img.dataset.gkey];
      });
    });
  }
  hydrateAdminGamePickerLogos();

  document.querySelectorAll('#tGamePickerCards [data-tgame]').forEach((btn) => {
    btn.onclick = () => {
      const gk = btn.dataset.tgame;
      if (document.getElementById('tGameKey')) document.getElementById('tGameKey').value = gk;
      document.querySelectorAll('#tGamePickerCards [data-tgame]').forEach((b) => b.classList.toggle('active', b === btn));
      if (document.getElementById('tFormat')) document.getElementById('tFormat').value = gk === 'pubg' ? '4vs4 Squad' : '5vs5';
    };
  });

  document.querySelectorAll('#awGamePickerCards [data-awgame]').forEach((btn) => {
    btn.onclick = () => {
      const gk = btn.dataset.awgame;
      if (document.getElementById('awGame')) { document.getElementById('awGame').value = gk; populateAdminHeroDropdowns(); }
      document.querySelectorAll('#awGamePickerCards [data-awgame]').forEach((b) => b.classList.toggle('active', b === btn));
    };
  });

  document.getElementById('tCreateBtn').onclick = async () => {
    const pf = document.getElementById('tPosterFile')?.files?.[0];
    const posterBase64 = pf ? await fileToB64(pf) : '';
    const d = await (await fetch('/api/admin/tournaments', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        title: tTitle.value, gameKey: tGameKey.value, format: tFormat.value, prizePool: tPrize.value,
        entryFeeMmk: Number(tFee.value), scheduleText: tSchedule.value,
        eventDate: document.getElementById('tEventDate')?.value || '',
        regDeadline: document.getElementById('tRegDeadline')?.value || '',
        officialGroupUrl: tOfficialUrl.value, description: tDesc.value, posterBase64,
      }),
    })).json();
    notifyBanner(d.ok ? 'တရားဝင် ပြိုင်ပွဲ တင်ပြီးပါပြီ!' : d.error, d.ok);
    if (d.ok) { tTitle.value = ''; if (document.getElementById('tPosterFile')) document.getElementById('tPosterFile').value = ''; loadDashboard(); }
  };

  // 6. WAGERS ADMIN (v13.0 Official Hosted Wagers + Hero A/B + User Requests + Referee Chat)
  function populateAdminHeroDropdowns() {
    const g = document.getElementById('awGame')?.value || 'mlbb';
    const list = window.TIVO_CATALOG ? window.TIVO_CATALOG.getRoster(g) : [];
    const opts = `<option value="">-- Hero / Loadout (Optional) --</option>` + list.map((h) => `<option value="${esc(h.key)}">${esc(h.name)} (${esc(h.role)})</option>`).join('');
    if (document.getElementById('awHeroA')) document.getElementById('awHeroA').innerHTML = opts;
    if (document.getElementById('awHeroB')) document.getElementById('awHeroB').innerHTML = opts;
  }
  if (document.getElementById('awGame')) {
    document.getElementById('awGame').onchange = () => { populateAdminHeroDropdowns(); const g = document.getElementById('awGame').value; document.querySelectorAll('#awGamePickerCards [data-awgame]').forEach((b) => b.classList.toggle('active', b.dataset.awgame === g)); };
    populateAdminHeroDropdowns();
  }

  function renderWagers() {
    // Render User Wager Requests
    const reqWrap = document.getElementById('awRequestsWrap');
    const reqs = dash.wagerRequests || [];
    reqWrap.innerHTML = reqs.length ? reqs.map((r) => `
      <div style="padding:10px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="font-size:12.5px;">
          <strong>${esc(r.userName)} (${esc(r.ign)})</strong> • ${esc(r.gameKey.toUpperCase())} ${esc(r.mode)} • <strong style="color:var(--a-amber);">${Number(r.stakeMmk).toLocaleString()} MMK</strong>
          ${r.heroName ? `• Hero: ${esc(r.heroName)}` : ''} ${r.scheduleTime ? `• ${esc(r.scheduleTime)}` : ''}
          <div style="font-size:11.5px;color:var(--a-sub);">${esc(r.contactTelegram)} ${esc(r.contactPhone)} — ${esc(r.note)}</div>
        </div>
        <div>
          ${r.status === 'PENDING' ? `<button type="button" class="adm-btn adm-btn-green aw-pub-req" data-id="${r.id}">Official ကြေးပွဲအဖြစ် တင်မည်</button>` : `<span style="color:var(--a-green);font-weight:900;">${esc(r.status)}</span>`}
        </div>
      </div>`).join('') : '<div style="color:var(--a-sub);font-size:12.5px;">တောင်းဆိုချက် မရှိသေးပါ။</div>';

    reqWrap.querySelectorAll('.aw-pub-req').forEach((b) => {
      b.onclick = async () => {
        await fetch(`/api/admin/wager-requests/${b.dataset.id}/publish`, { method: 'POST', headers: hdr() });
        notifyBanner('User တောင်းဆိုချက်ကို Official Admin ကြေးပွဲအဖြစ် တင်ပြီးပါပြီ!');
        loadDashboard();
      };
    });

    // Render Wagers + Referee Chat + Winner Control
    document.getElementById('awListWrap').innerHTML = (dash.wagers || []).map((w) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid ${w.isOfficial ? 'rgba(250,204,21,0.5)' : 'var(--a-border)'};">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <strong>${w.isOfficial ? '' : ''}${esc(w.id)} • ${esc(w.gameName)} ${esc(w.mode)} • ${Number(w.stakeMmk).toLocaleString()} MMK</strong>
          <span style="font-weight:900;color:var(--a-amber);">${esc(w.status)}</span>
        </div>
        <div style="font-size:12px;color:var(--a-sub);margin:4px 0;">
          ${esc(w.title)} • A: <strong>${esc(w.ign)}</strong>${w.heroA?.name ? ` [${esc(w.heroA.name)}]` : ''}
          ${(w.challengers || []).length ? ` VS B: <strong>${esc(w.challengers[0].ign)}</strong>${w.challengers[0].hero?.name ? ` [${esc(w.challengers[0].hero.name)}]` : ''}` : ' • Waiting Auto-Join'}
        </div>
        ${(w.paymentProofs || []).length ? `<div style="font-size:12px;color:var(--a-green);margin:4px 0;">Proofs: ${(w.paymentProofs || []).map((p) => `${esc(p.userName)} (${Number(p.amountMmk).toLocaleString()} MMK ${p.slipUrl ? `<a href="${esc(p.slipUrl)}" target="_blank" style="color:var(--a-accent);">[Slip]</a>` : ''})`).join(', ')}</div>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <input class="adm-input aw-ref-msg" style="flex:1;min-width:160px;padding:6px 10px;" placeholder="Match Room ထဲ Referee စာပို့ရန် (Room ID/Pass/Rule)..." />
          <button type="button" class="adm-btn adm-btn-primary aw-ref-send" data-id="${w.id}">Referee ပို့မည်</button>
          <button type="button" class="adm-btn adm-btn-green aw-done" data-id="${w.id}">Winner သတ်မှတ်</button>
          <button type="button" class="adm-btn adm-btn-red aw-del" data-id="${w.id}">Delete</button>
        </div>
      </div>`).join('') || '<div style="color:var(--a-sub);">No wagers yet.</div>';

    document.querySelectorAll('.aw-ref-send').forEach((b) => {
      b.onclick = async () => {
        const txt = b.parentElement.querySelector('.aw-ref-msg').value.trim();
        if (!txt) return;
        await fetch(`/api/admin/wagers/${b.dataset.id}/chat`, { method: 'POST', headers: hdr(), body: JSON.stringify({ text: txt }) });
        notifyBanner('Referee message sent to Match Room!');
        loadDashboard();
      };
    });
    document.querySelectorAll('.aw-done').forEach((b) => {
      b.onclick = async () => {
        const winner = prompt('အနိုင်ရရှိသူ (Winner IGN / Team):') || 'Completed';
        await fetch(`/api/admin/wagers/${b.dataset.id}/update`, { method: 'POST', headers: hdr(), body: JSON.stringify({ status: 'COMPLETED', winner }) });
        notifyBanner('Winner recorded!');
        loadDashboard();
      };
    });
    document.querySelectorAll('.aw-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/wagers/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
  }

  document.getElementById('awCreateBtn').onclick = async () => {
    const g = awGame.value;
    const heroA = window.TIVO_CATALOG?.findItem(g, awHeroA.value) || null;
    const heroB = window.TIVO_CATALOG?.findItem(g, awHeroB.value) || null;
    const pf = document.getElementById('awPosterFile')?.files?.[0];
    const posterBase64 = pf ? await fileToB64(pf) : '';
    const d = await (await fetch('/api/admin/wagers', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        gameKey: g, mode: awMode.value, stakeMmk: Number(awStake.value),
        scheduleTime: awSchedule.value, laneOrMap: document.getElementById('awLaneMap')?.value || '', playerAName: awPlayerA.value, playerBName: awPlayerB.value,
        heroA, heroB, title: awTitle.value, contactTelegram: awTelegram.value,
        officialLink: awOfficialLink.value, rulesNote: awRules.value, posterBase64,
      }),
    })).json();
    notifyBanner(d.ok ? 'Admin သီးသန့်ကြေးပွဲ တင်ပြီးပါပြီ!' : d.error, d.ok);
    if (d.ok) loadDashboard();
  };

  
  if (document.getElementById('syncOfficialAssetsBtn')) {
    document.getElementById('syncOfficialAssetsBtn').onclick = async () => {
      const btn = document.getElementById('syncOfficialAssetsBtn');
      btn.disabled = true; btn.textContent = '⏳ Syncing Official Assets...';
      try {
        const d = await (await fetch('/api/admin/sync-official-assets', { method: 'POST', headers: hdr() })).json();
        notifyBanner(d.ok ? `Official ပုံအစစ် ${d.syncedCount}/${d.totalCount} ခု အောင်မြင်စွာ Sync ပြီးပါပြီ!` : (d.error || 'Sync failed'), d.ok);
        if (d.ok) loadDashboard();
      } finally { btn.disabled = false; btn.textContent = 'Official ပုံအစစ်များ Sync လုပ်မည်'; }
    };
  }

  // Seasonal Live Switcher
  document.querySelectorAll('.season-pick-btn').forEach((btn) => {
    btn.onclick = async () => {
      const sc = window.TIVO_CATALOG?.seasons?.[btn.dataset.sid];
      if (!sc) return;
      await fetch('/api/admin/season', { method: 'POST', headers: hdr(), body: JSON.stringify(sc) });
      notifyBanner(`Season switched to ${sc.name} across all users!`);
    };
  });

// 7. POPULAR GAMES & EVENTS
  function renderGamesAndEvents() {
    document.getElementById('popularPresetsWrap').innerHTML = (dash.popularPresets || []).map((p) => `<button type="button" class="adm-btn adm-btn-ghost preset-game-btn" data-key="${p.key}">+ ${esc(p.name)}</button>`).join('');
    document.querySelectorAll('.preset-game-btn').forEach((b) => {
      b.onclick = async () => {
        const p = dash.popularPresets.find((x) => x.key === b.dataset.key);
        await fetch('/api/admin/games', { method: 'POST', headers: hdr(), body: JSON.stringify(p) });
        notifyBanner(`${p.name} added to Store!`);
        loadDashboard();
      };
    });
    const opts = (dash.games || []).map((g) => `<option value="${esc(g.key)}">${esc(g.name)}</option>`).join('');
    document.getElementById('evGameKey').innerHTML = opts;
    document.getElementById('pkGameKey').innerHTML = opts;
    document.getElementById('evListWrap').innerHTML = (dash.gameEvents || []).map((e) => `<div style="padding:8px 10px;border-radius:8px;background:var(--a-card);display:flex;justify-content:space-between;align-items:center;"><span><strong>[${esc(e.tag)}]</strong> ${esc(e.title)}</span><button class="adm-btn adm-btn-red ev-del" data-id="${e.id}" style="padding:4px 9px;"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`).join('');
    document.querySelectorAll('.ev-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/events/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
  }
  document.getElementById('ngCreateBtn').onclick = async () => {
    const f = document.getElementById('ngLogoFile').files?.[0];
    const logoBase64 = f ? await fileToB64(f) : '';
    const d = await (await fetch('/api/admin/games', { method: 'POST', headers: hdr(), body: JSON.stringify({ key: ngKey.value, name: ngName.value, shortName: ngShort.value, currencyName: ngCur.value, requiresServerId: ngReqServer.checked, logoBase64 }) })).json();
    notifyBanner(d.ok ? 'Game Saved!' : d.error, d.ok);
    if (d.ok) loadDashboard();
  };
  document.getElementById('evCreateBtn').onclick = async () => {
    const f = document.getElementById('evPosterFile').files?.[0];
    const posterBase64 = f ? await fileToB64(f) : '';
    const d = await (await fetch('/api/admin/events', { method: 'POST', headers: hdr(), body: JSON.stringify({ gameKey: evGameKey.value, tag: evTag.value, title: evTitle.value, subtitle: evSub.value, posterBase64 }) })).json();
    notifyBanner(d.ok ? 'Game Event Published!' : d.error, d.ok);
    if (d.ok) { evTitle.value = ''; loadDashboard(); }
  };

  // 8. BANKS, RATES, SOCIAL & PRICING
  function renderBanksAndPricing() {
    document.getElementById('rateThb').value = dash.exchangeRates?.thbToMmk || 130;
    document.getElementById('rateUsd').value = dash.exchangeRates?.usdToMmk || 4500;
    document.getElementById('socTg').value = dash.socialLinks?.telegram || '';
    document.getElementById('socFb').value = dash.socialLinks?.facebook || '';
    document.getElementById('socTt').value = dash.socialLinks?.tiktok || '';
    document.getElementById('socVb').value = dash.socialLinks?.viber || '';

    document.getElementById('banksWrap').innerHTML = (dash.banks || []).map((b) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);display:flex;flex-direction:column;gap:6px;">
        <strong>${esc(b.name)} (${esc(b.currency)})</strong>
        <input class="adm-input bk-name" value="${esc(b.accountName)}" placeholder="Account Name" />
        <input class="adm-input bk-num" value="${esc(b.accountNumber)}" placeholder="Account Number" />
        <input class="adm-input bk-qr" type="file" accept="image/*" />
        <button type="button" class="adm-btn adm-btn-primary bk-save" data-key="${b.key}">Save ${esc(b.name)}</button>
      </div>`).join('');
    document.querySelectorAll('.bk-save').forEach((btn) => {
      btn.onclick = async () => {
        const box = btn.parentElement;
        const f = box.querySelector('.bk-qr').files?.[0];
        const qrBase64 = f ? await fileToB64(f) : '';
        await fetch('/api/admin/banks', { method: 'POST', headers: hdr(), body: JSON.stringify({ key: btn.dataset.key, accountName: box.querySelector('.bk-name').value, accountNumber: box.querySelector('.bk-num').value, qrBase64 }) });
        notifyBanner('Bank Updated!');
        loadDashboard();
      };
    });

    const curG = (dash.games || []).find((g) => g.key === document.getElementById('pkGameKey').value) || dash.games?.[0];
    if (curG) {
      document.getElementById('pkListWrap').innerHTML = (curG.packages || []).map((p) => `<div style="padding:10px;border-radius:8px;background:var(--a-card);display:flex;justify-content:space-between;align-items:center;"><div><strong>${esc(p.title)}</strong><div style="font-size:12px;color:var(--a-sub);">${Number(p.priceMmk).toLocaleString()} MMK (${p.discountPct || 0}% off)</div></div><button class="adm-btn adm-btn-red pk-del" data-gk="${curG.key}" data-pid="${p.id}" style="padding:4px 8px;"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`).join('');
      document.querySelectorAll('.pk-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/pricing/package/${b.dataset.gk}/${b.dataset.pid}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
    }
  }
  document.getElementById('pkGameKey').onchange = renderBanksAndPricing;
  document.getElementById('pkAddBtn').onclick = async () => {
    await fetch('/api/admin/pricing/package', { method: 'POST', headers: hdr(), body: JSON.stringify({ gameKey: pkGameKey.value, title: pkTitle.value, amount: pkAmount.value, priceMmk: Number(pkPrice.value), discountPct: Number(pkDisc.value), supplierSku: pkSku.value }) });
    notifyBanner('Package Added!'); loadDashboard();
  };
  document.getElementById('saveRatesBtn').onclick = async () => { await fetch('/api/admin/exchange-rates', { method: 'POST', headers: hdr(), body: JSON.stringify({ thbToMmk: Number(rateThb.value), usdToMmk: Number(rateUsd.value) }) }); notifyBanner('Rates Saved!'); };
  document.getElementById('saveSocBtn').onclick = async () => { await fetch('/api/admin/social-links', { method: 'POST', headers: hdr(), body: JSON.stringify({ telegram: socTg.value, facebook: socFb.value, tiktok: socTt.value, viber: socVb.value }) }); notifyBanner('Social Links Saved!'); };
  document.getElementById('testGroqBtn').onclick = async () => { const d = await (await fetch('/api/admin/test-groq', { headers: hdr() })).json(); notifyBanner(d.ok ? `Groq AI OK (${d.model})` : `Groq Error: ${d.error}`, d.ok); };

  // 9. HIGHLIGHTS
  function renderHighlights() {
    document.getElementById('hlAdminList').innerHTML = (dash.highlights || []).map((h) => `<div class="adm-card" style="margin:0;"><strong>${esc(h.title)}</strong><div style="font-size:12px;color:var(--a-sub);margin:4px 0;">${esc(h.game)} • ${Number(h.views || 0)} views • ${Number(h.likes || 0)}</div><button class="adm-btn adm-btn-red hl-del" data-id="${h.id}" style="margin-top:6px;">Delete</button></div>`).join('') || '<div style="color:var(--a-sub);">No highlights yet.</div>';
    document.querySelectorAll('.hl-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/highlights/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
  }
  document.getElementById('hlPublishBtn').onclick = async () => {
    let uploadedVideoUrl = '';
    const vf = document.getElementById('hlVideoFile').files?.[0];
    if (vf) {
      const b64 = await fileToB64(vf);
      const up = await (await fetch('/api/admin/upload-media', { method: 'POST', headers: hdr(), body: JSON.stringify({ mediaBase64: b64, prefix: 'hl-vid' }) })).json();
      if (up.ok) uploadedVideoUrl = up.url;
    }
    const d = await (await fetch('/api/admin/highlights', { method: 'POST', headers: hdr(), body: JSON.stringify({ title: hlTitle.value, game: hlGame.value, videoUrl: hlUrl.value, uploadedVideoUrl, duration: hlDuration.value, summary: hlSummary.value }) })).json();
    notifyBanner(d.ok ? '▶ Highlight Published!' : d.error, d.ok);
    if (d.ok) { hlTitle.value = ''; loadDashboard(); }
  };

  // 10. SUPPORT & PUSH
  function renderSupport() {
    document.getElementById('supportThreadsWrap').innerHTML = (dash.supportThreads || []).map((th) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);">
        <strong>${esc(th.userName)}</strong> (${esc(th.userId)})
        <div style="font-size:12px;color:var(--a-sub);margin:6px 0;max-height:110px;overflow-y:auto;">${(th.messages || []).slice(-4).map((m) => `<div><strong>${esc(m.senderName)}:</strong> ${esc(m.text)}</div>`).join('')}</div>
        <div style="display:flex;gap:8px;"><input class="adm-input sup-rep-inp" placeholder="Reply..." /><button class="adm-btn adm-btn-primary sup-rep-btn" data-tid="${th.id}">Send</button></div>
      </div>`).join('') || '<div style="color:var(--a-sub);">No support threads yet.</div>';
    document.querySelectorAll('.sup-rep-btn').forEach((b) => {
      b.onclick = async () => {
        const txt = b.parentElement.querySelector('.sup-rep-inp').value.trim();
        if (!txt) return;
        await fetch(`/api/admin/support/${b.dataset.tid}/reply`, { method: 'POST', headers: hdr(), body: JSON.stringify({ text: txt }) });
        notifyBanner('Reply Sent!'); loadDashboard();
      };
    });
  }
  function renderNotifyChecklist(q = document.getElementById('ntUserFilterInp')?.value || '') {
    const box = document.getElementById('ntUserChecklist');
    if (!box || !dash) return;
    const low = q.trim().toLowerCase();
    const list = (dash.users || []).filter((u) => !low || u.name.toLowerCase().includes(low) || u.userId.toLowerCase().includes(low) || (u.email || '').toLowerCase().includes(low));
    box.innerHTML = list.map((u) => `
      <label class="user-pick-item">
        <input type="checkbox" class="nt-u-chk" value="${esc(u.userId)}" ${selectedNotifyUids.has(u.userId) ? 'checked' : ''} />
        <img src="${esc(u.avatar || '/assets/images/tivo-logo.svg')}" alt="" />
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>${esc(u.name)}</strong> (${esc(u.userId)})</span>
      </label>`).join('') || '<div style="color:var(--a-sub);font-size:12px;">No users</div>';
    box.querySelectorAll('.nt-u-chk').forEach((chk) => {
      chk.onchange = () => {
        if (chk.checked) selectedNotifyUids.add(chk.value); else selectedNotifyUids.delete(chk.value);
        const sc = document.getElementById('ntSelectedCount');
        if (sc) sc.textContent = `ရွေးထားသူ: ${selectedNotifyUids.size} ဦး`;
      };
    });
  }
  document.getElementById('ntUserFilterInp')?.addEventListener('input', (e) => renderNotifyChecklist(e.target.value));
  document.getElementById('ntModeAllBtn')?.addEventListener('click', () => {
    notifyMode = 'all';
    document.getElementById('ntModeAllBtn').classList.add('active');
    document.getElementById('ntModeSelectBtn').classList.remove('active');
    document.getElementById('ntSelectUsersWrap').style.display = 'none';
  });
  document.getElementById('ntModeSelectBtn')?.addEventListener('click', () => {
    notifyMode = 'select';
    document.getElementById('ntModeSelectBtn').classList.add('active');
    document.getElementById('ntModeAllBtn').classList.remove('active');
    document.getElementById('ntSelectUsersWrap').style.display = 'block';
    renderNotifyChecklist();
  });

  document.getElementById('ntSendBtn').onclick = async () => {
    const manualUid = ntTargetUid.value.trim();
    const targetUserIds = notifyMode === 'select' ? [...selectedNotifyUids] : (manualUid ? [manualUid] : []);
    if (notifyMode === 'select' && !targetUserIds.length) return notifyBanner('နိုတီပို့မည့် User အနည်းဆုံး ၁ ဦး ရွေးပါ။', false);
    const d = await (await fetch('/api/admin/notify-user', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        targetUserId: notifyMode === 'all' ? manualUid : '',
        targetUserIds,
        title: ntTitle.value,
        body: ntBody.value,
        url: ntUrl.value,
        sendToSupportChat: Boolean(document.getElementById('ntAlsoChat')?.checked),
      }),
    })).json();
    notifyBanner(d.ok ? `ပို့ပြီးပါပြီ! Inbox: ${d.inboxDelivered} ဦး, Push: ${d.pushSent}` : d.error, d.ok);
    if (d.ok) ntBody.value = '';
  };

  // 11. BACKUP & RESTORE
  document.getElementById('downloadBackupBtn').onclick = async () => {
    const res = await fetch('/api/admin/backup', { headers: hdr() });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tivo-backup-v16.6-${Date.now()}.json`;
    a.click();
  };
  document.getElementById('restoreBackupFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const text = await f.text();
    const d = await (await fetch('/api/admin/restore', { method: 'POST', headers: hdr(), body: JSON.stringify({ backupData: JSON.parse(text) }) })).json();
    notifyBanner(d.ok ? `Restored (${d.users} users, ${d.orders} orders)` : d.error, d.ok);
    loadDashboard();
  };

  // Real-time admin socket triggers
  ['admin:suspicious-slip', 'admin:new-deposit', 'admin:new-order', 'admin:new-registration', 'admin:live-auto-ended', 'wagers:updated', 'admin:new-wager-request'].forEach((ev) => {
    socket.on(ev, () => { if (adminPin) loadDashboard(); });
  });
})();
