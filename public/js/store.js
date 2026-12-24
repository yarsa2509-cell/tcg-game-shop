(async function () {
  window.TCG.initShell();

  const state = {
    games: [],
    banks: [],
    selectedGame: null,
    selectedPkg: null,
    selectedBank: null,
    slipBase64: null,
  };

  const socket = io(window.TCG_API_BASE || undefined);
  const gameGrid = document.getElementById('gameGrid');
  const packageGrid = document.getElementById('packageGrid');
  const bankGrid = document.getElementById('bankGrid');
  const bankTransferBar = document.getElementById('bankTransferBar');
  const gameIdInput = document.getElementById('gameIdInput');
  const serverIdInput = document.getElementById('serverIdInput');
  const serverIdWrap = document.getElementById('serverIdWrap');
  const idVerifyPill = document.getElementById('idVerifyPill');
  const idVerifyText = document.getElementById('idVerifyText');
  const orderSummaryTag = document.getElementById('orderSummaryTag');
  const storeAlert = document.getElementById('storeAlert');

  function showAlert(msg, type = 'info') {
    storeAlert.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
  state.games = boot.games || [];
  state.banks = boot.banks || [];

  if (state.banks.length) state.selectedBank = state.banks[0];
  renderGames();
  if (state.games.length) selectGame(state.games[0].key);
  renderBanks();
  loadRecentOrders();

  function renderGames() {
    gameGrid.innerHTML = state.games
      .map(
        (g) => `
      <button type="button" class="game-tile ${state.selectedGame?.key === g.key ? 'active' : ''}" data-game="${g.key}">
        <img class="game-tile-icon" src="${g.logo}" alt="${g.name}" />
        <div class="game-tile-title">${g.name}</div>
        <div class="game-tile-sub">${g.subtitle}</div>
      </button>`
      )
      .join('');
    gameGrid.querySelectorAll('.game-tile').forEach((btn) => {
      btn.onclick = () => selectGame(btn.dataset.game);
    });
  }

  function selectGame(gameKey) {
    state.selectedGame = state.games.find((g) => g.key === gameKey);
    state.selectedPkg = state.selectedGame?.packages?.[0] || null;
    renderGames();
    gameIdInput.placeholder = state.selectedGame.idPlaceholder;
    serverIdInput.placeholder = state.selectedGame.serverPlaceholder;
    serverIdWrap.style.display = state.selectedGame.requiresServerId ? 'block' : 'none';
    document.getElementById('pkgSectionLabel').textContent = `SELECT PACKAGE — ${state.selectedGame.shortName}`;
    renderPackages();
    updateSummary();
  }

  function renderPackages() {
    const g = state.selectedGame;
    packageGrid.innerHTML = g.packages
      .map(
        (p) => `
      <div class="pkg-tile ${state.selectedPkg?.id === p.id ? 'active' : ''}" data-pkg="${p.id}">
        ${p.badge ? `<span class="pkg-tag ${p.badgeTone || 'blue'}">${p.badge}</span>` : ''}
        <img class="pkg-icon" src="${p.icon}" alt="${p.title}" />
        <div class="pkg-name">${p.title}</div>
        <div class="pkg-bonus">${p.amount}</div>
        <div class="pkg-price">${window.TCG.formatMmk(p.priceMmk)}</div>
      </div>`
      )
      .join('');

    packageGrid.querySelectorAll('.pkg-tile').forEach((card) => {
      card.onclick = () => {
        state.selectedPkg = g.packages.find((x) => x.id === card.dataset.pkg);
        renderPackages();
        updateSummary();
      };
    });
  }

  function renderBanks() {
    bankGrid.innerHTML = state.banks
      .map(
        (b) => `
      <button type="button" class="bank-tile ${state.selectedBank?.key === b.key ? 'active' : ''}" data-bank="${b.key}">
        <img src="${b.logo}" alt="${b.name}" />
        <div style="min-width:0;">
          <div class="bank-name">${b.name}</div>
          <div class="bank-meta">${window.TCG.escapeHtml(b.accountNumber)}</div>
        </div>
      </button>`
      )
      .join('');

    bankGrid.querySelectorAll('.bank-tile').forEach((btn) => {
      btn.onclick = () => {
        state.selectedBank = state.banks.find((x) => x.key === btn.dataset.bank);
        renderBanks();
        renderBankBar();
      };
    });
    renderBankBar();
  }

  function renderBankBar() {
    const b = state.selectedBank;
    if (!b) return;
    bankTransferBar.innerHTML = `
      <div>
        <div style="font-size:11.5px;color:var(--text-secondary);font-weight:700;">${b.name} ငွေလွှဲလက်ခံမည့် အကောင့်</div>
        <div style="font-size:18px;font-weight:900;letter-spacing:0.8px;margin-top:2px;">${window.TCG.escapeHtml(b.accountNumber)}</div>
        <div style="font-size:12.5px;font-weight:700;color:var(--accent-light);">${window.TCG.escapeHtml(b.accountName)} &bull; <span style="color:var(--text-secondary);font-weight:500;">${window.TCG.escapeHtml(b.note)}</span></div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" id="copyBankBtn">နံပါတ်ကူးမည်</button>
    `;
    document.getElementById('copyBankBtn').onclick = () => {
      navigator.clipboard?.writeText(b.accountNumber);
      document.getElementById('copyBankBtn').textContent = 'ကူးပြီးပါပြီ ✓';
    };
  }

  function updateSummary() {
    if (!state.selectedPkg) return;
    orderSummaryTag.textContent = `${state.selectedGame.shortName} • ${state.selectedPkg.title} (${window.TCG.formatMmk(state.selectedPkg.priceMmk)})`;
  }

  // Verify ID button & auto-status
  async function verifyId() {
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
      idVerifyPill.className = 'verified-pill error';
      idVerifyText.textContent = d.error;
    } else {
      idVerifyPill.className = 'verified-pill';
      idVerifyText.textContent = d.statusText;
    }
  }

  document.getElementById('verifyIdBtn').onclick = verifyId;

  document.getElementById('fillSavedBtn').onclick = () => {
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
    if (gameIdInput.value) verifyId();
  };

  // Slip upload preview
  document.getElementById('slipFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.slipBase64 = await window.TCG.fileToBase64(file);
    const thumb = document.getElementById('slipThumb');
    thumb.src = state.slipBase64;
    thumb.style.display = 'block';
    document.getElementById('slipIcon').style.display = 'none';
    document.getElementById('slipFileName').textContent = file.name;
  });

  // Confirm Top-Up Submission
  document.getElementById('submitOrderBtn').onclick = async () => {
    const btn = document.getElementById('submitOrderBtn');
    btn.disabled = true;
    btn.textContent = 'VERIFYING SLIP...';
    try {
      const u = window.TCG.getUser();
      const resp = await fetch(window.TCG.api('/api/orders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
      });
      const res = await resp.json();
      if (!res.ok) {
        showAlert(res.error, 'danger');
      } else {
        showAlert(
          `အော်ဒါ ${res.order.id} တင်သွင်းပြီးပါပြီ။ ဘဏ်ငွေဝင်ကြောင်း အတည်ပြုပြီးသည်နှင့် ဂိမ်းထဲ Auto ရောက်ရှိပါမည်။`,
          'success'
        );
        document.getElementById('txnIdInput').value = '';
        document.getElementById('slipFileInput').value = '';
        document.getElementById('slipThumb').style.display = 'none';
        document.getElementById('slipIcon').style.display = 'block';
        document.getElementById('slipFileName').textContent = 'Upload Payment Slip (PNG / JPG)';
        state.slipBase64 = null;
        loadRecentOrders();
      }
    } catch (_) {
      showAlert('Server ချိတ်ဆက်မှု မအောင်မြင်ပါ။', 'danger');
    } finally {
      btn.disabled = false;
      btn.textContent = 'CONFIRM TOP-UP';
    }
  };

  async function loadRecentOrders(specificId = '') {
    const u = window.TCG.getUser();
    const qs = specificId ? `orderId=${encodeURIComponent(specificId)}` : `userId=${encodeURIComponent(u.userId)}`;
    const d = await (await fetch(window.TCG.api(`/api/orders/track?${qs}`))).json();
    const wrap = document.getElementById('orderHistoryWrap');
    if (!d.orders?.length) {
      wrap.innerHTML = '<div style="font-size:12.5px;color:var(--text-muted);">လက်ရှိအော်ဒါမှတ်တမ်း မရှိသေးပါ။</div>';
      return;
    }
    wrap.innerHTML = `
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Game &amp; ID</th>
              <th>Package</th>
              <th>Method / Txn</th>
              <th>Status</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            ${d.orders
              .map(
                (o) => `
              <tr>
                <td><strong>${o.id}</strong></td>
                <td>${o.gameName}<br><span style="color:var(--text-secondary)">${o.gameId}${o.serverId ? ` (${o.serverId})` : ''}</span></td>
                <td>${o.packageTitle}<br><strong style="color:var(--price-color)">${window.TCG.formatMmk(o.priceMmk)}</strong></td>
                <td>${o.bankName}<br><span style="color:var(--text-secondary)">${window.TCG.escapeHtml(o.txnId)}</span></td>
                <td><span class="status-badge status-${o.status}">${o.status.replace('_', ' ')}</span></td>
                <td style="font-size:12px;color:var(--text-secondary);">${window.TCG.escapeHtml(o.statusNote)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  document.getElementById('trackOrderBtn').onclick = () => {
    loadRecentOrders(document.getElementById('trackOrderInput').value.trim());
  };

  socket.on('order:updated', () => loadRecentOrders(document.getElementById('trackOrderInput').value.trim()));
})();
