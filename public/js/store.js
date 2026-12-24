(async function () {
  const state = {
    games: [],
    banks: [],
    selectedGame: null,
    selectedPkg: null,
    selectedBank: null,
    slipBase64: null,
    myOrderIds: JSON.parse(localStorage.getItem('tcg_my_orders') || '[]'),
  };

  const socket = io(window.TCG_API_BASE || undefined);

  const gameGrid = document.getElementById('gameGrid');
  const packageGrid = document.getElementById('packageGrid');
  const bankGrid = document.getElementById('bankGrid');
  const bankSection = document.getElementById('bankSection');
  const bankDetailBox = document.getElementById('bankDetailBox');
  const serverIdWrap = document.getElementById('serverIdWrap');
  const gameIdInput = document.getElementById('gameIdInput');
  const serverIdInput = document.getElementById('serverIdInput');
  const summaryBox = document.getElementById('selectedOrderSummary');
  const storeAlert = document.getElementById('storeAlert');

  function showAlert(msg, type = 'info') {
    storeAlert.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Load Games & Banks from Backend
  const res = await fetch(window.TCG.api('/api/bootstrap'));
  const data = await res.json();
  state.games = data.games || [];
  state.banks = data.banks || [];

  renderGames();
  if (state.games.length) selectGame(state.games[0].key);
  if (state.banks.length) state.selectedBank = state.banks[0];
  renderBanks();
  loadRecentOrders();

  function renderGames() {
    gameGrid.innerHTML = state.games
      .map(
        (g) => `
      <button type="button" class="game-card ${state.selectedGame?.key === g.key ? 'selected' : ''}" data-game="${g.key}">
        <img src="${g.logo}" alt="${g.name}" />
        <div class="game-card-title">${g.name}</div>
        <div class="game-card-sub">${g.currencyName} • Instant Official Top-Up</div>
      </button>`
      )
      .join('');

    gameGrid.querySelectorAll('.game-card').forEach((btn) => {
      btn.addEventListener('click', () => selectGame(btn.dataset.game));
    });
  }

  function selectGame(gameKey) {
    state.selectedGame = state.games.find((g) => g.key === gameKey);
    state.selectedPkg = null;
    renderGames();

    gameIdInput.placeholder = `ဥပမာ - ${state.selectedGame.idPlaceholder}`;
    serverIdInput.placeholder = `ဥပမာ - ${state.selectedGame.serverPlaceholder}`;
    serverIdWrap.style.display = state.selectedGame.requiresServerId ? 'block' : 'none';
    document.getElementById('pkgSectionLabel').textContent = `${state.selectedGame.name} — ${state.selectedGame.currencyName} ရွေးချယ်ပါ`;

    renderPackages();
    updatePaymentVisibility();
  }

  function renderPackages() {
    const g = state.selectedGame;
    packageGrid.innerHTML = g.packages
      .map(
        (p) => `
      <div class="pkg-card ${state.selectedPkg?.id === p.id ? 'selected' : ''}" data-pkg="${p.id}">
        ${p.badge ? `<span class="pkg-badge">${p.badge}</span>` : ''}
        <div class="pkg-head">
          <img src="${g.currencyIcon}" alt="${g.currencyName}" />
          <div>
            <div class="pkg-title">${p.title}</div>
            <div class="pkg-sub">${p.amount}</div>
          </div>
        </div>
        <div class="pkg-sub">${p.bonus}</div>
        <div class="pkg-price">${window.TCG.formatMmk(p.priceMmk)}</div>
      </div>`
      )
      .join('');

    packageGrid.querySelectorAll('.pkg-card').forEach((card) => {
      card.addEventListener('click', () => {
        state.selectedPkg = g.packages.find((x) => x.id === card.dataset.pkg);
        renderPackages();
        updatePaymentVisibility();
        document.getElementById('paymentPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function renderBanks() {
    bankGrid.innerHTML = state.banks
      .map(
        (b) => `
      <div class="bank-card ${state.selectedBank?.key === b.key ? 'selected' : ''}" data-bank="${b.key}">
        <img src="${b.logo}" alt="${b.name}" />
      </div>`
      )
      .join('');

    bankGrid.querySelectorAll('.bank-card').forEach((card) => {
      card.addEventListener('click', () => {
        state.selectedBank = state.banks.find((x) => x.key === card.dataset.bank);
        renderBanks();
        renderBankDetails();
      });
    });
    renderBankDetails();
  }

  function renderBankDetails() {
    const b = state.selectedBank;
    if (!b) return;
    bankDetailBox.innerHTML = `
      <div>
        <div style="font-size:12px;color:var(--text-secondary);font-weight:700;">${b.name} ငွေလွှဲရန် အကောင့်</div>
        <div class="bank-acc-num">${window.TCG.escapeHtml(b.accountNumber)}</div>
        <div style="font-size:13.5px;font-weight:700;margin-top:2px;">${window.TCG.escapeHtml(b.accountName)}</div>
        <div style="font-size:12px;color:#93C5FD;margin-top:4px;">${window.TCG.escapeHtml(b.note)}</div>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="copyBankBtn">နံပါတ်ကူးမည်</button>
    `;
    document.getElementById('copyBankBtn').onclick = () => {
      navigator.clipboard?.writeText(b.accountNumber);
      document.getElementById('copyBankBtn').textContent = 'ကူးပြီးပါပြီ';
    };
  }

  function updatePaymentVisibility() {
    const gid = gameIdInput.value.trim();
    const sid = serverIdInput.value.trim();
    const needServer = state.selectedGame?.requiresServerId;

    if (state.selectedPkg && gid.length >= 4 && (!needServer || sid.length >= 3)) {
      bankSection.style.display = 'block';
      summaryBox.className = 'alert alert-success';
      summaryBox.innerHTML = `
        <strong>ဝယ်ယူမည့်အချက်အလက်:</strong> ${state.selectedGame.shortName} •
        <strong>${state.selectedPkg.title}</strong> (${window.TCG.formatMmk(state.selectedPkg.priceMmk)}) •
        ID: <strong>${window.TCG.escapeHtml(gid)}${needServer ? ` (${window.TCG.escapeHtml(sid)})` : ''}</strong>
      `;
    } else {
      bankSection.style.display = 'none';
      summaryBox.className = 'alert alert-info';
      summaryBox.textContent = 'Game ID (နှင့် Server ID) ဖြည့်ပြီး အပေါ်မှ Diamond / UC Package တစ်ခု ရွေးချယ်လိုက်သည်နှင့် ဘဏ်ငွေလွှဲနံပါတ်များ ပေါ်လာပါမည်။';
    }
  }

  gameIdInput.addEventListener('input', updatePaymentVisibility);
  serverIdInput.addEventListener('input', updatePaymentVisibility);

  // Fill saved profile IDs
  document.getElementById('fillSavedBtn').addEventListener('click', () => {
    const u = window.TCG.getUser();
    if (u.isGuest) {
      showAlert('Profile စာမျက်နှာတွင် သင့် Game ID များကို အရင်သိမ်းဆည်းထားနိုင်ပါသည်။', 'warning');
      return;
    }
    if (state.selectedGame.key === 'mlbb') {
      gameIdInput.value = u.mlbbId || '';
      serverIdInput.value = u.mlbbServer || '';
    } else if (state.selectedGame.key === 'pubg') {
      gameIdInput.value = u.pubgId || '';
    } else {
      gameIdInput.value = u.ffId || '';
    }
    updatePaymentVisibility();
  });

  // Verify Game ID
  document.getElementById('verifyIdBtn').addEventListener('click', async () => {
    const statusEl = document.getElementById('idVerifyStatus');
    const r = await fetch(window.TCG.api('/api/verify-id'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameKey: state.selectedGame.key,
        gameId: gameIdInput.value,
        serverId: serverIdInput.value,
      }),
    });
    const d = await r.json();
    if (!d.ok) {
      statusEl.style.color = '#FCA5A5';
      statusEl.textContent = d.error;
    } else {
      statusEl.style.color = '#6EE7B7';
      statusEl.textContent = `${d.displayTag} — ${d.statusText}`;
      updatePaymentVisibility();
    }
  });

  // Slip File Preview
  document.getElementById('slipFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.slipBase64 = await window.TCG.fileToBase64(file);
    document.getElementById('slipPreviewImg').src = state.slipBase64;
    document.getElementById('slipPreviewWrap').style.display = 'block';
  });

  // Submit Order
  document.getElementById('submitOrderBtn').addEventListener('click', async () => {
    const btn = document.getElementById('submitOrderBtn');
    btn.disabled = true;
    btn.textContent = 'ပြေစာစစ်ဆေးတင်သွင်းနေပါသည်...';

    try {
      const user = window.TCG.getUser();
      const resp = await fetch(window.TCG.api('/api/orders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.userId,
          gameKey: state.selectedGame.key,
          gameId: gameIdInput.value,
          serverId: serverIdInput.value,
          packageId: state.selectedPkg.id,
          bankKey: state.selectedBank.key,
          txnId: document.getElementById('txnIdInput').value,
          senderName: document.getElementById('senderNameInput').value,
          slipBase64: state.slipBase64,
        }),
      });
      const result = await resp.json();
      if (!result.ok) {
        showAlert(result.error, 'danger');
      } else {
        state.myOrderIds.unshift(result.order.id);
        localStorage.setItem('tcg_my_orders', JSON.stringify(state.myOrderIds.slice(0, 20)));
        showAlert(
          `အော်ဒါ ${result.order.id} တင်သွင်းပြီးပါပြီ။ ဘဏ်ငွေဝင်ကြောင်း စစ်ဆေးအတည်ပြုပြီးသည်နှင့် ဂိမ်းထဲ Auto ရောက်ရှိပါမည်။`,
          'success'
        );
        document.getElementById('txnIdInput').value = '';
        document.getElementById('slipFileInput').value = '';
        document.getElementById('slipPreviewWrap').style.display = 'none';
        state.slipBase64 = null;
        loadRecentOrders();
      }
    } catch (err) {
      showAlert('Server ချိတ်ဆက်မှု အဆင်မပြေပါ။', 'danger');
    } finally {
      btn.disabled = false;
      btn.textContent = 'ငွေလွှဲပြေစာတင်ပြီး အော်ဒါအတည်ပြုမည်';
    }
  });

  // Order Tracker
  async function loadRecentOrders(specificOrderId = '') {
    const user = window.TCG.getUser();
    const qs = specificOrderId
      ? `orderId=${encodeURIComponent(specificOrderId)}`
      : `userId=${encodeURIComponent(user.userId)}`;
    const r = await fetch(window.TCG.api(`/api/orders/track?${qs}`));
    const d = await r.json();
    const wrap = document.getElementById('orderHistoryWrap');

    if (!d.orders || !d.orders.length) {
      wrap.innerHTML = '<div style="font-size:13px;color:var(--text-muted);">လက်ရှိအော်ဒါမှတ်တမ်း မရှိသေးပါ။</div>';
      return;
    }

    wrap.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Game &amp; ID</th>
              <th>Package</th>
              <th>Txn ID</th>
              <th>Status</th>
              <th>မှတ်ချက်</th>
            </tr>
          </thead>
          <tbody>
            ${d.orders
              .map(
                (o) => `
              <tr>
                <td><strong>${o.id}</strong></td>
                <td>${o.gameName}<br><span style="color:var(--text-secondary)">${o.gameId}${o.serverId ? ` (${o.serverId})` : ''}</span></td>
                <td>${o.packageTitle}<br><span style="color:#60A5FA">${window.TCG.formatMmk(o.priceMmk)}</span></td>
                <td>${window.TCG.escapeHtml(o.txnId)}</td>
                <td><span class="status-pill status-${o.status}">${o.status}</span></td>
                <td style="font-size:12px;color:var(--text-secondary);">${window.TCG.escapeHtml(o.statusNote)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  document.getElementById('trackOrderBtn').addEventListener('click', () => {
    loadRecentOrders(document.getElementById('trackOrderInput').value.trim());
  });

  // Real-time update when Admin verifies/delivers or rejects an order
  socket.on('order:updated', () => {
    loadRecentOrders(document.getElementById('trackOrderInput').value.trim());
  });
})();
