(async function () {
  await window.TCG.initShell();
  const state = {
    games: [], banks: [], selectedGame: null, selectedPkg: null, selectedBank: null,
    quantity: 1, searchQuery: '', verifiedProfile: null,
    slipBase64: null, payMethod: 'wallet', walletBalance: 0, walletHistory: [], deposits: [],
    histTab: 'ledger', depStep: 1, depBankKey: null, depSlipBase64: null,
  };
  const socket = io(window.TCG_API_BASE || undefined);

  const boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
  state.games = boot.games || [];
  state.banks = boot.banks || [];
  if (state.banks.length) { state.selectedBank = state.banks[0]; state.depBankKey = state.banks[0].key; }
  window.TCG.renderSocialLogos(document.getElementById('storeSocialWrap'), boot.socialUrls);

  const u0 = window.TCG.getUser();
  document.getElementById('walletCardId').textContent = u0.userId || 'T4-MEMBER';

  const gameGrid = document.getElementById('gameGrid');
  const packageGrid = document.getElementById('packageGrid');
  const bankGrid = document.getElementById('bankGrid');
  const bankTransferBar = document.getElementById('bankTransferBar');
  const gameIdInput = document.getElementById('gameIdInput');
  const serverIdInput = document.getElementById('serverIdInput');
  const storeAlert = document.getElementById('storeAlert');
  const playerPreviewWrap = document.getElementById('playerPreviewWrap');

  function showAlert(msg, type = 'info') {
    storeAlert.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // WALLET & 3-STEP DEPOSIT WIZARD
  async function loadWallet() {
    const u = window.TCG.getUser();
    const d = await (await fetch(window.TCG.api(`/api/wallet/summary?userId=${encodeURIComponent(u.userId)}`), { headers: window.TCG.authHeaders() })).json();
    if (d.ok) {
      state.walletBalance = Number(d.balanceMmk || 0);
      state.walletHistory = d.history || [];
      state.deposits = d.deposits || [];
      document.getElementById('walletBalanceDisplay').textContent = window.TCG.formatMmk(state.walletBalance);
    }
  }
  socket.on('wallet:updated', (p) => { if (!p || p.userId === window.TCG.getUser().userId) loadWallet(); });

  const depModal = document.getElementById('depositModal');
  const depAlert = document.getElementById('depositAlert');
  const depAmountInput = document.getElementById('depAmountInput');

  function setDepStep(s) {
    state.depStep = s;
    depAlert.innerHTML = '';
    [1, 2, 3].forEach((n) => {
      document.getElementById(`depStep${n}`).style.display = n === s ? 'block' : 'none';
      const pill = document.getElementById(`depPill${n}`);
      pill.className = `dep-step-pill ${n === s ? 'active' : n < s ? 'done' : ''}`;
    });
    if (s === 2) {
      document.getElementById('depSummaryAmount').textContent = `ငွေဖြည့်မည့် ပမာဏ: ${window.TCG.formatMmk(depAmountInput.value)}`;
      renderDepBanks();
    }
  }

  document.getElementById('openDepositModalBtn').onclick = () => {
    if (!window.TCG.getUser().isLoggedIn) {
      alert('Wallet ငွေဖြည့်ရန် အကောင့်အရင်ဝင်ထားပေးပါ။');
      location.href = '/auth.html';
      return;
    }
    depModal.classList.add('open');
    setDepStep(1);
  };
  document.getElementById('closeDepositModalBtn').onclick = () => depModal.classList.remove('open');
  document.querySelectorAll('.dep-quick').forEach((b) => (b.onclick = () => (depAmountInput.value = b.dataset.amt)));

  document.getElementById('depNext1Btn').onclick = () => {
    const v = Number(depAmountInput.value || 0);
    if (v < 10000 || v > 1000000) {
      depAlert.innerHTML = '<div class="alert alert-danger">အနည်းဆုံး 10,000 MMK မှ အများဆုံး 1,000,000 MMK (၁၀ သိန်း) အတွင်း ထည့်ပါ။</div>';
      return;
    }
    setDepStep(2);
  };
  document.getElementById('depBack2Btn').onclick = () => setDepStep(1);
  document.getElementById('depNext2Btn').onclick = () => setDepStep(3);
  document.getElementById('depBack3Btn').onclick = () => setDepStep(2);

  function renderDepBanks() {
    const g = document.getElementById('depBankGrid');
    g.innerHTML = state.banks.map((b) => `<button type="button" class="bank-tile ${b.key === state.depBankKey ? 'active' : ''}" data-bk="${b.key}"><div class="logo-frame-bank"><img src="${b.logo}" /></div><div><div class="bank-name">${b.name}</div></div></button>`).join('');
    g.querySelectorAll('.bank-tile').forEach((btn) => (btn.onclick = () => { state.depBankKey = btn.dataset.bk; renderDepBanks(); }));
    const active = state.banks.find((b) => b.key === state.depBankKey);
    if (active) {
      document.getElementById('depBankInfo').innerHTML = `<div><strong>${active.name}: ${active.accountNumber}</strong><div style="font-size:12px;color:var(--accent-light);">${active.accountName}</div></div><button type="button" class="btn btn-ghost btn-sm" id="cpDepBank">ကူးမည်</button>`;
      document.getElementById('cpDepBank').onclick = () => { navigator.clipboard?.writeText(active.accountNumber); document.getElementById('cpDepBank').textContent = 'ကူးပြီး ✓'; };
    }
  }

  document.getElementById('depSlipInput').onchange = async (e) => {
    if (e.target.files?.[0]) state.depSlipBase64 = await window.TCG.fileToBase64(e.target.files[0]);
  };

  document.getElementById('submitDepositBtn').onclick = async () => {
    const btn = document.getElementById('submitDepositBtn');
    btn.disabled = true;
    try {
      const r = await (await fetch(window.TCG.api('/api/wallet/deposit'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ amountMmk: Number(depAmountInput.value || 0), bankKey: state.depBankKey, txnId: document.getElementById('depTxnInput').value, senderName: document.getElementById('depSenderInput').value, slipBase64: state.depSlipBase64 }),
      })).json();
      if (!r.ok) depAlert.innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(r.error)}</div>`;
      else {
        depModal.classList.remove('open');
        showAlert(`Wallet ငွေဖြည့် (${r.deposit.id}) တင်သွင်းပြီးပါပြီ! စစ်ဆေးအတည်ပြုပြီးသည်နှင့် သင့် Wallet ထဲ အလိုအလျောက် ဝင်ရောက်ပါမည်။`, 'success');
        depAmountInput.value = ''; document.getElementById('depTxnInput').value = ''; state.depSlipBase64 = null;
        loadWallet();
      }
    } finally { btn.disabled = false; }
  };

  // WALLET LEDGER + DEPOSIT HISTORY MODAL (2 Tabs)
  const histModal = document.getElementById('walletHistoryModal');
  function renderWalletHistoryModal() {
    document.getElementById('histTabLedger').className = state.histTab === 'ledger' ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    document.getElementById('histTabDeposits').className = state.histTab === 'deposits' ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    const body = document.getElementById('walletHistoryBody');
    if (state.histTab === 'ledger') {
      const h = state.walletHistory || [];
      body.innerHTML = h.length
        ? h.map((x) => `<div class="setting-row"><div><div style="font-size:13px;font-weight:800;">${window.TCG.escapeHtml(x.note)}</div><div style="font-size:11px;color:var(--text-secondary);">လက်ကျန်: ${window.TCG.formatMmk(x.balanceAfter)} • ${window.TCG.timeAgo(x.createdAt)}</div></div><strong style="color:${x.type === 'CREDIT' ? '#6EE7B7' : '#FCA5A5'};">${x.type === 'CREDIT' ? '+' : '-'}${window.TCG.formatMmk(x.amountMmk)}</strong></div>`).join('')
        : '<div style="font-size:13px;color:var(--text-secondary);padding:20px 0;text-align:center;">ငွေအဝင်/အထွက် မှတ်တမ်း မရှိသေးပါ။</div>';
    } else {
      const deps = state.deposits || [];
      body.innerHTML = deps.length
        ? deps.map((d) => `<div class="setting-row"><div><div style="font-size:13px;font-weight:800;">${d.id} • ${window.TCG.formatMmk(d.amountMmk)}</div><div style="font-size:11px;color:var(--text-secondary);">${window.TCG.escapeHtml(d.bankName)} • ${window.TCG.escapeHtml(d.txnId)}</div><div style="font-size:11px;color:#93C5FD;margin-top:2px;">${window.TCG.escapeHtml(d.statusNote)}</div></div><span class="status-badge status-${d.status}">${d.status}</span></div>`).join('')
        : '<div style="font-size:13px;color:var(--text-secondary);padding:20px 0;text-align:center;">ငွေဖြည့်ပြေစာ မှတ်တမ်း မရှိသေးပါ။</div>';
    }
  }
  document.getElementById('histTabLedger').onclick = () => { state.histTab = 'ledger'; renderWalletHistoryModal(); };
  document.getElementById('histTabDeposits').onclick = () => { state.histTab = 'deposits'; renderWalletHistoryModal(); };
  document.getElementById('openWalletHistoryBtn').onclick = async () => {
    await loadWallet();
    renderWalletHistoryModal();
    histModal.classList.add('open');
  };
  document.getElementById('closeHistoryModalBtn').onclick = () => histModal.classList.remove('open');

  // GLOBAL GAME & PACKAGE SEARCH
  document.getElementById('storeSearchInput').oninput = (e) => {
    state.searchQuery = e.target.value.trim().toLowerCase();
    renderGames();
    renderPackages();
  };

  // PAY MODE SWITCH
  function setPayMode(mode) {
    state.payMethod = mode;
    document.getElementById('payModeWalletBtn').className = mode === 'wallet' ? 'btn btn-primary' : 'btn btn-ghost';
    document.getElementById('payModeBankBtn').className = mode === 'bank' ? 'btn btn-primary' : 'btn btn-ghost';
    document.getElementById('walletPayNote').style.display = mode === 'wallet' ? 'block' : 'none';
    document.getElementById('bankPayWrap').style.display = mode === 'bank' ? 'block' : 'none';
    document.querySelectorAll('.bank-only-field').forEach((el) => (el.style.display = mode === 'bank' ? 'block' : 'none'));
  }
  document.getElementById('payModeWalletBtn').onclick = () => setPayMode('wallet');
  document.getElementById('payModeBankBtn').onclick = () => setPayMode('bank');

  function renderGames() {
    const q = state.searchQuery;
    const filtered = !q
      ? state.games
      : state.games.filter((g) => {
          const gMatch = `${g.name} ${g.shortName} ${g.subtitle} ${g.currencyName}`.toLowerCase().includes(q);
          const pMatch = (g.packages || []).some((p) => `${p.title} ${p.amount}`.toLowerCase().includes(q));
          return gMatch || pMatch;
        });

    if (!filtered.length) {
      gameGrid.innerHTML = '<div style="grid-column:1/-1;padding:18px;text-align:center;color:var(--text-secondary);">ရှာဖွေထားသော ဂိမ်း မတွေ့ပါ။</div>';
      return;
    }
    if (!filtered.find((g) => g.key === state.selectedGame?.key)) {
      state.selectedGame = filtered[0];
      state.selectedPkg = state.selectedGame.packages?.[0] || null;
      state.quantity = 1;
    }
    gameGrid.innerHTML = filtered
      .map((g) => `
      <button type="button" class="game-event-card ${state.selectedGame?.key === g.key ? 'active' : ''}" data-game="${g.key}">
        <div class="logo-frame-game" style="position:relative;z-index:2;"><img src="${g.logo}" alt="${g.name}" /></div>
        <div style="position:relative;z-index:2;min-width:0;">
          <div class="game-event-badge"><span class="live-pulse-dot" style="width:6px;height:6px;"></span>${window.TCG.escapeHtml(g.eventTag || 'LIVE EVENT')}</div>
          <div class="game-tile-title">${window.TCG.escapeHtml(g.name)}</div>
          <div class="game-tile-sub">${window.TCG.escapeHtml(g.subtitle)}</div>
        </div>
      </button>`)
      .join('');
    gameGrid.querySelectorAll('.game-event-card').forEach((b) => (b.onclick = () => selectGame(b.dataset.game)));
  }

  function selectGame(k) {
    state.selectedGame = state.games.find((g) => g.key === k);
    state.selectedPkg = state.selectedGame?.packages?.[0] || null;
    state.quantity = 1;
    state.verifiedProfile = null;
    playerPreviewWrap.style.display = 'none';
    renderGames();
    document.getElementById('serverIdWrap').style.display = state.selectedGame.requiresServerId ? 'block' : 'none';
    gameIdInput.placeholder = state.selectedGame.idPlaceholder || '123456789';
    renderPackages();
    updateSummary();
  }

  function renderPackages() {
    const g = state.selectedGame;
    if (!g) return;
    const q = state.searchQuery;
    const isGameMatch = q && `${g.name} ${g.shortName}`.toLowerCase().includes(q);
    const list = !q || isGameMatch
      ? g.packages
      : g.packages.filter((p) => `${p.title} ${p.amount} ${p.bonus}`.toLowerCase().includes(q));

    if (!list.length) {
      packageGrid.innerHTML = '<div style="grid-column:1/-1;padding:18px;text-align:center;color:var(--text-secondary);">ရှာဖွေထားသော Package မတွေ့ပါ။</div>';
      return;
    }
    if (!list.find((x) => x.id === state.selectedPkg?.id)) state.selectedPkg = list[0];

    packageGrid.innerHTML = list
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
      c.onclick = () => {
        state.selectedPkg = g.packages.find((x) => x.id === c.dataset.pkg);
        renderPackages();
        updateSummary();
      };
    });
    updateSummary();
  }

  // QUANTITY MULTIPLIER LOGIC (e.g. 86 Diamonds x 2 = 172 Diamonds & 2x Price)
  function computeMultipliedLabel(pkg, qty) {
    if (!pkg) return '';
    const m = String(pkg.title).match(/^([\d,]+)\s+(.+)$/);
    if (m && qty > 1) {
      const baseNum = Number(m[1].replace(/,/g, ''));
      if (!isNaN(baseNum) && baseNum > 0) {
        return `${(baseNum * qty).toLocaleString('en-US')} ${m[2]} (${pkg.title} × ${qty})`;
      }
    }
    return qty > 1 ? `${pkg.title} × ${qty}` : pkg.title;
  }

  function setQuantity(q) {
    state.quantity = Math.min(20, Math.max(1, Number(q) || 1));
    document.getElementById('qtyValueText').textContent = state.quantity;
    document.querySelectorAll('.qty-preset').forEach((b) => {
      b.className = Number(b.dataset.q) === state.quantity ? 'btn btn-primary btn-sm qty-preset' : 'btn btn-ghost btn-sm qty-preset';
    });
    updateSummary();
  }
  document.getElementById('qtyMinusBtn').onclick = () => setQuantity(state.quantity - 1);
  document.getElementById('qtyPlusBtn').onclick = () => setQuantity(state.quantity + 1);
  document.querySelectorAll('.qty-preset').forEach((b) => (b.onclick = () => setQuantity(b.dataset.q)));

  function updateSummary() {
    if (!state.selectedPkg || !state.selectedGame) return;
    const unitPrice = Number(state.selectedPkg.finalPriceMmk || state.selectedPkg.priceMmk || 0);
    const total = unitPrice * state.quantity;
    const label = computeMultipliedLabel(state.selectedPkg, state.quantity);
    document.getElementById('qtyTotalSummary').textContent = `${label} — စုစုပေါင်း: ${window.TCG.formatMmk(total)}`;
    document.getElementById('orderSummaryTag').textContent = `${state.selectedGame.shortName} • ${label} (${window.TCG.formatMmk(total)})`;
  }

  function renderBanks() {
    bankGrid.innerHTML = state.banks
      .map((b) => `
      <button type="button" class="bank-tile ${state.selectedBank?.key === b.key ? 'active' : ''}" data-bank="${b.key}">
        <div class="logo-frame-bank"><img src="${b.logo}" alt="${b.name}" /></div>
        <div style="min-width:0;"><div class="bank-name">${window.TCG.escapeHtml(b.name)}</div><div class="bank-meta">${window.TCG.escapeHtml(b.accountNumber)}</div></div>
      </button>`)
      .join('');
    bankGrid.querySelectorAll('.bank-tile').forEach((b) => (b.onclick = () => { state.selectedBank = state.banks.find((x) => x.key === b.dataset.bank); renderBanks(); renderBankBar(); }));
    renderBankBar();
  }

  function renderBankBar() {
    const b = state.selectedBank;
    if (!b) return;
    bankTransferBar.innerHTML = `<div><div style="font-size:11px;color:var(--text-secondary);">${window.TCG.escapeHtml(b.name)}</div><div style="font-size:18px;font-weight:900;">${window.TCG.escapeHtml(b.accountNumber)}</div><div style="font-size:12px;color:var(--accent-light);">${window.TCG.escapeHtml(b.accountName)}</div></div><button type="button" class="btn btn-ghost btn-sm" id="copyBankBtn">နံပါတ်ကူးမည်</button>`;
    document.getElementById('copyBankBtn').onclick = () => { navigator.clipboard?.writeText(b.accountNumber); document.getElementById('copyBankBtn').textContent = 'ကူးပြီး ✓'; };
  }

  // LIVE ID VERIFICATION WITH LOADING SPINNER + PROFILE PREVIEW CARD
  let verifyTimer = null;
  async function runVerifyId() {
    const gid = gameIdInput.value.trim();
    const sid = serverIdInput.value.trim();
    if (!gid) return;
    const pill = document.getElementById('idVerifyPill');
    const spin = document.getElementById('idVerifySpinner');
    const txt = document.getElementById('idVerifyText');
    pill.className = 'verified-pill idle';
    spin.style.display = 'inline-block';
    txt.textContent = 'Game Account စစ်ဆေးနေသည်...';

    try {
      const d = await (await fetch(window.TCG.api('/api/verify-id'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ gameKey: state.selectedGame.key, gameId: gid, serverId: sid }),
      })).json();
      spin.style.display = 'none';
      if (!d.ok) {
        pill.className = 'verified-pill error';
        txt.textContent = d.error;
        playerPreviewWrap.style.display = 'none';
        state.verifiedProfile = null;
        return;
      }
      pill.className = 'verified-pill';
      txt.textContent = d.statusText;
      state.verifiedProfile = d.profile;
      playerPreviewWrap.style.display = 'block';
      playerPreviewWrap.innerHTML = `
        <div class="player-preview-card">
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="${d.profile.gameLogo}" alt="" style="width:46px;height:46px;border-radius:12px;object-fit:cover;border:1.5px solid rgba(16,185,129,0.55);" />
            <div>
              <div style="font-size:15px;font-weight:900;color:#FFFFFF;">${window.TCG.escapeHtml(d.profile.nickname)}</div>
              <div style="font-size:12px;color:#93C5FD;">ID: <strong>${window.TCG.escapeHtml(d.profile.gameId)}</strong>${d.profile.serverId ? ` • Server: <strong>${window.TCG.escapeHtml(d.profile.serverId)}</strong>` : ''} • ${window.TCG.escapeHtml(d.profile.region)}</div>
            </div>
          </div>
          <span class="status-badge status-APPROVED">✓ ${window.TCG.escapeHtml(d.profile.verifiedSource)}</span>
        </div>`;
    } catch (_) {
      spin.style.display = 'none';
      pill.className = 'verified-pill error';
      txt.textContent = 'စစ်ဆေးမှု မအောင်မြင်ပါ';
    }
  }

  document.getElementById('verifyIdBtn').onclick = runVerifyId;
  const scheduleAutoVerify = () => {
    clearTimeout(verifyTimer);
    const gid = gameIdInput.value.trim();
    const sid = serverIdInput.value.trim();
    if (gid.length >= 6 && (!state.selectedGame?.requiresServerId || sid.length >= 4)) {
      verifyTimer = setTimeout(runVerifyId, 650);
    }
  };
  gameIdInput.addEventListener('input', scheduleAutoVerify);
  serverIdInput.addEventListener('input', scheduleAutoVerify);

  document.getElementById('fillSavedBtn').onclick = () => {
    const u = window.TCG.getUser();
    if (state.selectedGame.key === 'mlbb') { gameIdInput.value = u.mlbbId || ''; serverIdInput.value = u.mlbbServer || ''; }
    else if (state.selectedGame.key === 'pubg') gameIdInput.value = u.pubgId || '';
    else gameIdInput.value = u.ffId || '';
    runVerifyId();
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
        body: JSON.stringify({
          payMethod: state.payMethod,
          quantity: state.quantity,
          userId: u.userId,
          gameKey: state.selectedGame.key,
          gameId: gameIdInput.value,
          serverId: serverIdInput.value,
          packageId: state.selectedPkg?.id,
          bankKey: state.selectedBank?.key,
          txnId: document.getElementById('txnIdInput').value,
          senderName: document.getElementById('senderNameInput').value,
          slipBase64: state.slipBase64,
        }),
      })).json();
      if (!res.ok) showAlert(res.error, 'danger');
      else {
        showAlert(`အော်ဒါ ${res.order.id} တင်သွင်းပြီးပါပြီ!`, 'success');
        window.TCG.showToast(`အော်ဒါ ${res.order.id} အောင်မြင်ပါသည်`);
        state.slipBase64 = null;
        document.getElementById('txnIdInput').value = '';
        loadOrders();
        loadWallet();
      }
    } finally { btn.disabled = false; }
  };

  async function loadOrders(oid = '') {
    const u = window.TCG.getUser();
    const qs = oid ? `orderId=${encodeURIComponent(oid)}` : `userId=${encodeURIComponent(u.userId)}`;
    const d = await (await fetch(window.TCG.api(`/api/orders/track?${qs}`), { headers: window.TCG.authHeaders() })).json();
    const w = document.getElementById('orderHistoryWrap');
    w.innerHTML = d.orders?.length
      ? `<div class="table-scroll"><table><thead><tr><th>Order</th><th>Game/ID</th><th>Package</th><th>စုစုပေါင်း</th><th>Status</th><th>မှတ်ချက်</th></tr></thead><tbody>${d.orders.map((o) => `<tr><td><strong>${o.id}</strong></td><td>${o.gameName} (${o.gameId})</td><td>${window.TCG.escapeHtml(o.packageTitle)}</td><td><strong>${window.TCG.formatMmk(o.priceMmk)}</strong></td><td><span class="status-badge status-${o.status}">${o.status}</span></td><td style="font-size:12px;">${window.TCG.escapeHtml(o.statusNote)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--text-muted);">အော်ဒါမှတ်တမ်း မရှိသေးပါ။</div>';
  }
  document.getElementById('trackOrderBtn').onclick = () => loadOrders(document.getElementById('trackOrderInput').value.trim());
  socket.on('order:updated', () => loadOrders());

  setPayMode('wallet');
  setQuantity(1);
  loadWallet();
  renderGames();
  if (state.games.length) selectGame(state.games[0].key);
  renderBanks();
  loadOrders();
})();
