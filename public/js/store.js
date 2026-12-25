(async function () {
  await window.TCG.initShell();
  const state = { games: [], banks: [], selectedGame: null, selectedPkg: null, selectedBank: null, slipBase64: null };
  const socket = io(window.TCG_API_BASE || undefined);

  const boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
  state.games = boot.games || [];
  state.banks = boot.banks || [];
  if (state.banks.length) state.selectedBank = state.banks[0];
  window.TCG.renderSocialLogos(document.getElementById('storeSocialWrap'), boot.socialUrls);

  const gameGrid = document.getElementById('gameGrid');
  const packageGrid = document.getElementById('packageGrid');
  const bankGrid = document.getElementById('bankGrid');
  const bankTransferBar = document.getElementById('bankTransferBar');
  const gameIdInput = document.getElementById('gameIdInput');
  const serverIdInput = document.getElementById('serverIdInput');
  const storeAlert = document.getElementById('storeAlert');

  function showAlert(msg, type = 'info') {
    storeAlert.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderGames() {
    gameGrid.innerHTML = state.games
      .map(
        (g) => `
      <button type="button" class="game-event-card ${state.selectedGame?.key === g.key ? 'active' : ''}" data-game="${g.key}">
        <div class="logo-frame-game" style="position:relative;z-index:2;"><img src="${g.logo}" alt="${g.name}" /></div>
        <div style="position:relative;z-index:2;min-width:0;">
          <div class="game-event-badge"><span class="live-pulse-dot" style="width:6px;height:6px;"></span>${window.TCG.escapeHtml(g.eventTag || 'LIVE EVENT')}</div>
          <div class="game-tile-title">${window.TCG.escapeHtml(g.name)}</div>
          <div class="game-tile-sub">${window.TCG.escapeHtml(g.subtitle)}</div>
        </div>
      </button>`
      )
      .join('');
    gameGrid.querySelectorAll('.game-event-card').forEach((b) => (b.onclick = () => selectGame(b.dataset.game)));
  }

  function selectGame(k) {
    state.selectedGame = state.games.find((g) => g.key === k);
    state.selectedPkg = state.selectedGame?.packages?.[0] || null;
    renderGames();
    document.getElementById('serverIdWrap').style.display = state.selectedGame.requiresServerId ? 'block' : 'none';
    renderPackages();
    updateSummary();
  }

  function renderPackages() {
    const g = state.selectedGame;
    packageGrid.innerHTML = g.packages
      .map((p) => {
        const disc = Number(p.discountPct || 0);
        const fin = p.finalPriceMmk || p.priceMmk;
        return `
        <div class="pkg-tile ${state.selectedPkg?.id === p.id ? 'active' : ''}" data-pkg="${p.id}">
          ${p.badge ? `<span class="pkg-tag ${p.badgeTone || 'blue'}">${window.TCG.escapeHtml(p.badge)}</span>` : ''}
          <div class="logo-frame-item"><img src="${p.icon}" alt="${p.title}" /></div>
          <div class="pkg-name">${window.TCG.escapeHtml(p.title)}</div>
          <div class="pkg-bonus">${window.TCG.escapeHtml(p.amount)}</div>
          ${disc > 0 ? `<div class="pkg-old-price">${window.TCG.formatMmk(p.priceMmk)}</div>` : ''}
          <div class="pkg-price">${window.TCG.formatMmk(fin)}</div>
        </div>`;
      })
      .join('');
    packageGrid.querySelectorAll('.pkg-tile').forEach((c) => {
      c.onclick = () => { state.selectedPkg = g.packages.find((x) => x.id === c.dataset.pkg); renderPackages(); updateSummary(); };
    });
  }

  function renderBanks() {
    bankGrid.innerHTML = state.banks
      .map(
        (b) => `
      <button type="button" class="bank-tile ${state.selectedBank?.key === b.key ? 'active' : ''}" data-bank="${b.key}">
        <div class="logo-frame-bank"><img src="${b.logo}" alt="${b.name}" /></div>
        <div style="min-width:0;"><div class="bank-name">${window.TCG.escapeHtml(b.name)}</div><div class="bank-meta">${window.TCG.escapeHtml(b.accountNumber)}</div></div>
      </button>`
      )
      .join('');
    bankGrid.querySelectorAll('.bank-tile').forEach((b) => (b.onclick = () => { state.selectedBank = state.banks.find((x) => x.key === b.dataset.bank); renderBanks(); renderBankBar(); }));
    renderBankBar();
  }

  function renderBankBar() {
    const b = state.selectedBank;
    if (!b) return;
    bankTransferBar.innerHTML = `
      <div>
        <div style="font-size:11px;color:var(--text-secondary);">${window.TCG.escapeHtml(b.name)}</div>
        <div style="font-size:18px;font-weight:900;">${window.TCG.escapeHtml(b.accountNumber)}</div>
        <div style="font-size:12px;color:var(--accent-light);">${window.TCG.escapeHtml(b.accountName)}</div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" id="copyBankBtn">နံပါတ်ကူးမည်</button>`;
    document.getElementById('copyBankBtn').onclick = () => { navigator.clipboard?.writeText(b.accountNumber); document.getElementById('copyBankBtn').textContent = 'ကူးပြီး ✓'; };
  }

  function updateSummary() {
    if (!state.selectedPkg) return;
    document.getElementById('orderSummaryTag').textContent = `${state.selectedGame.shortName} • ${state.selectedPkg.title} (${window.TCG.formatMmk(state.selectedPkg.finalPriceMmk || state.selectedPkg.priceMmk)})`;
  }

  document.getElementById('verifyIdBtn').onclick = async () => {
    const d = await (await fetch(window.TCG.api('/api/verify-id'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gameKey: state.selectedGame.key, gameId: gameIdInput.value, serverId: serverIdInput.value }) })).json();
    document.getElementById('idVerifyPill').className = d.ok ? 'verified-pill' : 'verified-pill error';
    document.getElementById('idVerifyText').textContent = d.ok ? d.statusText : d.error;
  };

  document.getElementById('fillSavedBtn').onclick = () => {
    const u = window.TCG.getUser();
    if (state.selectedGame.key === 'mlbb') { gameIdInput.value = u.mlbbId || ''; serverIdInput.value = u.mlbbServer || ''; }
    else if (state.selectedGame.key === 'pubg') gameIdInput.value = u.pubgId || '';
    else gameIdInput.value = u.ffId || '';
  };

  document.getElementById('slipFileInput').onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    state.slipBase64 = await window.TCG.fileToBase64(f);
    document.getElementById('slipThumb').src = state.slipBase64;
    document.getElementById('slipThumb').style.display = 'block';
    document.getElementById('slipIcon').style.display = 'none';
    document.getElementById('slipFileName').textContent = f.name;
  };

  document.getElementById('submitOrderBtn').onclick = async () => {
    const btn = document.getElementById('submitOrderBtn');
    btn.disabled = true;
    try {
      const u = window.TCG.getUser();
      const res = await (await fetch(window.TCG.api('/api/orders'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ userId: u.userId, gameKey: state.selectedGame.key, gameId: gameIdInput.value, serverId: serverIdInput.value, packageId: state.selectedPkg?.id, bankKey: state.selectedBank?.key, txnId: document.getElementById('txnIdInput').value, senderName: document.getElementById('senderNameInput').value, slipBase64: state.slipBase64 }),
      })).json();
      if (!res.ok) showAlert(res.error, 'danger');
      else { showAlert(`အော်ဒါ ${res.order.id} တင်သွင်းပြီးပါပြီ။`, 'success'); state.slipBase64 = null; document.getElementById('txnIdInput').value = ''; loadOrders(); }
    } finally { btn.disabled = false; }
  };

  async function loadOrders(oid = '') {
    const u = window.TCG.getUser();
    const qs = oid ? `orderId=${encodeURIComponent(oid)}` : `userId=${encodeURIComponent(u.userId)}`;
    const d = await (await fetch(window.TCG.api(`/api/orders/track?${qs}`), { headers: window.TCG.authHeaders() })).json();
    const w = document.getElementById('orderHistoryWrap');
    w.innerHTML = d.orders?.length
      ? `<div class="table-scroll"><table><thead><tr><th>Order</th><th>Game/ID</th><th>Package</th><th>Status</th><th>မှတ်ချက်</th></tr></thead><tbody>${d.orders.map((o) => `<tr><td><strong>${o.id}</strong></td><td>${o.gameName} (${o.gameId})</td><td>${o.packageTitle}</td><td><span class="status-badge status-${o.status}">${o.status}</span></td><td style="font-size:12px;">${window.TCG.escapeHtml(o.statusNote)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--text-muted);">အော်ဒါမှတ်တမ်း မရှိသေးပါ။</div>';
  }
  document.getElementById('trackOrderBtn').onclick = () => loadOrders(document.getElementById('trackOrderInput').value.trim());
  socket.on('order:updated', () => loadOrders());

  renderGames();
  if (state.games.length) selectGame(state.games[0].key);
  renderBanks();
  loadOrders();
})();
