(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  let boot = null;
  let selectedGame = null;
  let selectedPkg = null;
  let payMode = 'wallet';
  let ckBankKey = 'kbzpay';
  let depBankKey = 'kbzpay';
  let ckSlipB64 = null;
  let depSlipB64 = null;
  let walletBal = Number(user.walletBalanceMmk || 0);

  const fmtMmk = (n) => Number(n || 0).toLocaleString();
  const updateWalletUI = (bal) => {
    walletBal = Number(bal || 0);
    document.getElementById('walletBalanceVal').textContent = fmtMmk(walletBal);
  };
  updateWalletUI(walletBal);

  socket.on('wagers:updated', () => loadBootstrap());
  socket.on('wallet:updated', ({ userId, balanceMmk }) => {
    if (userId === user.userId && typeof balanceMmk === 'number') {
      updateWalletUI(balanceMmk);
      loadMyOrders();
    }
  });

  async function loadBootstrap() {
    boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
    const ws = await (await fetch(window.TCG.api('/api/wallet/summary'), { headers: window.TCG.authHeaders() })).json();
    if (ws.ok) updateWalletUI(ws.balanceMmk);
    renderHomeWagers(boot.featuredWagers || []);
    renderEvents();
    renderGames();
    if (!selectedGame && boot.games?.length) selectGame(boot.games[0].key);
    loadMyOrders();
  }


  function renderHomeWagers(list) {
    const box = document.getElementById('homeWagersPreview');
    if (!box) return;
    const items = (list || []).slice(0, 4);
    if (!items.length) {
      box.innerHTML = `
        <div style="grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px;border-radius:12px;background:var(--bg-card);border:1px solid var(--border);">
          <div style="display:flex;align-items:center;gap:10px;">
            <img src="/assets/images/hero-chou.svg" style="width:44px;height:44px;border-radius:10px;" alt="MLBB" />
            <img src="/assets/images/pubg-m416.svg" style="width:44px;height:44px;border-radius:10px;" alt="PUBG" />
            <div>
              <div style="font-size:13.5px;font-weight:900;">ကြေးပွဲအသစ် ပထမဆုံး စတင်တင်လိုက်ပါ!</div>
              <div style="font-size:12px;color:var(--text-secondary);">MLBB (1vs1–5vs5+)၊ PUBG (1vs1–4vs4+) Hero/Weapon ပုံများနှင့် Auto-Join ဆော့နိုင်ပါပြီ</div>
            </div>
          </div>
          <a href="/wagers.html?post=1" class="btn btn-gold btn-sm">⚔ ကြေးပွဲတင်မည်</a>
        </div>`;
      return;
    }
    box.innerHTML = items.map((w) => {
      const ch = (w.challengers || [])[0] || null;
      const imgA = w.heroA?.image || w.creatorAvatar || '/assets/images/team-alpha.svg';
      const imgB = ch?.hero?.image || w.heroB?.image || '/assets/images/team-omega.svg';
      return `
        <a href="/wagers.html" class="wager-card ${w.isOfficial ? 'is-official' : ''}" style="text-decoration:none;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <div style="display:flex;gap:5px;align-items:center;">
              <span class="status-pill pill-blue">${window.TCG.escapeHtml(w.gameName)}</span>
              <span class="vs-badge-live">${window.TCG.escapeHtml(w.mode)}</span>
              ${w.isOfficial ? '<span class="status-pill pill-amber">👑 ADMIN</span>' : ''}
            </div>
            <span class="status-pill ${w.status === 'OPEN' ? 'pill-green' : 'pill-amber'}">${window.TCG.escapeHtml(w.status)}</span>
          </div>
          <div style="font-size:14px;font-weight:900;">${window.TCG.escapeHtml(w.title)}</div>
          <div style="font-size:19px;font-weight:900;color:var(--price-color);">${fmtMmk(w.stakeMmk)} <span style="font-size:11px;">MMK</span></div>
          <div class="vs-arena-strip">
            <div class="vs-fighter"><img class="vs-hero-img" src="${window.TCG.escapeHtml(imgA)}" alt="A" /><div style="min-width:0;"><div style="font-size:11.5px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${window.TCG.escapeHtml(w.ign || w.creatorName)}</div><div style="font-size:10px;color:var(--accent-light);">${window.TCG.escapeHtml(w.heroA?.name || w.gameName)}</div></div></div>
            <div class="vs-bolt-crest">VS</div>
            <div class="vs-fighter right"><img class="vs-hero-img" src="${window.TCG.escapeHtml(imgB)}" alt="B" /><div style="min-width:0;"><div style="font-size:11.5px;font-weight:900;">${ch ? window.TCG.escapeHtml(ch.ign) : 'Auto-Join'}</div><div style="font-size:10px;color:var(--warning);">${window.TCG.escapeHtml(ch?.hero?.name || w.heroB?.name || 'Open')}</div></div></div>
          </div>
        </a>`;
    }).join('');
  }

  function renderEvents() {
    const sec = document.getElementById('eventsSection');
    const wrap = document.getElementById('eventsCarousel');
    const list = boot.gameEvents || [];
    if (!list.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    wrap.innerHTML = list.map((e) => `
      <div class="event-banner-card" data-ev-game="${window.TCG.escapeHtml(e.gameKey)}">
        ${e.posterUrl ? `<img class="event-banner-poster" src="${window.TCG.escapeHtml(e.posterUrl)}" alt="" />` : ''}
        <div>
          <span class="status-pill pill-amber">${window.TCG.escapeHtml(e.tag || 'EVENT')}</span>
          <div style="font-size:15px;font-weight:900;margin-top:6px;">${window.TCG.escapeHtml(e.title)}</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${window.TCG.escapeHtml(e.subtitle || '')}</div>
        </div>
        <div style="font-size:12px;font-weight:900;color:var(--accent-light);">${window.TCG.escapeHtml(e.ctaLabel || 'Buy Now')} →</div>
      </div>`).join('');
    wrap.querySelectorAll('.event-banner-card').forEach((c) => {
      c.onclick = () => {
        if (boot.games.some((g) => g.key === c.dataset.evGame)) {
          selectGame(c.dataset.evGame);
          document.getElementById('packagesSection').scrollIntoView({ behavior: 'smooth' });
        }
      };
    });
  }

  function renderGames(filter = '') {
    const q = filter.trim().toLowerCase();
    const list = (boot.games || []).filter((g) =>
      !q || g.name.toLowerCase().includes(q) || g.shortName.toLowerCase().includes(q) ||
      (g.packages || []).some((p) => p.title.toLowerCase().includes(q))
    );
    const grid = document.getElementById('gamesGrid');
    grid.innerHTML = list.map((g) => `
      <button type="button" class="game-card ${selectedGame?.key === g.key ? 'active' : ''}" data-gkey="${window.TCG.escapeHtml(g.key)}">
        <img src="${window.TCG.escapeHtml(g.logo)}" alt="${window.TCG.escapeHtml(g.shortName)}" />
        <div style="font-size:13px;font-weight:900;line-height:1.2;">${window.TCG.escapeHtml(g.shortName)}</div>
        <div style="font-size:10.5px;color:var(--text-secondary);">${window.TCG.escapeHtml(g.currencyName || '')}</div>
      </button>`).join('');
    grid.querySelectorAll('.game-card').forEach((b) => { b.onclick = () => selectGame(b.dataset.gkey); });
  }

  function selectGame(key) {
    selectedGame = (boot.games || []).find((g) => g.key === key) || boot.games?.[0];
    if (!selectedGame) return;
    renderGames(document.getElementById('storeSearch').value);
    document.getElementById('selectedGameTitle').textContent = selectedGame.name;
    document.getElementById('selectedGameEventSub').textContent = selectedGame.eventSubtitle || selectedGame.subtitle || '';
    const q = document.getElementById('storeSearch').value.trim().toLowerCase();
    const pkgs = (selectedGame.packages || []).filter((p) => !q || p.title.toLowerCase().includes(q) || selectedGame.name.toLowerCase().includes(q));
    const grid = document.getElementById('packagesGrid');
    grid.innerHTML = pkgs.map((p) => `
      <div class="pkg-card" data-pid="${window.TCG.escapeHtml(p.id)}">
        ${p.badge ? `<span class="pkg-badge ${p.badgeTone || 'blue'}">${window.TCG.escapeHtml(p.badge)}</span>` : ''}
        <div style="display:flex;align-items:center;gap:8px;">
          <img src="${window.TCG.escapeHtml(p.icon || selectedGame.heroIcon)}" alt="" style="width:32px;height:32px;" />
          <div style="min-width:0;">
            <div style="font-size:13.5px;font-weight:900;line-height:1.25;">${window.TCG.escapeHtml(p.title)}</div>
            <div style="font-size:11px;color:var(--text-secondary);">${window.TCG.escapeHtml(p.amount || '')}</div>
          </div>
        </div>
        <div style="margin-top:6px;display:flex;align-items:baseline;justify-content:space-between;">
          <span class="pkg-price">${fmtMmk(p.finalPriceMmk)} <span style="font-size:11px;">MMK</span></span>
          ${p.discountPct > 0 ? `<span style="font-size:11px;text-decoration:line-through;color:var(--text-muted);">${fmtMmk(p.priceMmk)}</span>` : ''}
        </div>
      </div>`).join('');
    grid.querySelectorAll('.pkg-card').forEach((c) => {
      c.onclick = () => openCheckout(selectedGame.packages.find((x) => x.id === c.dataset.pid));
    });
  }

  document.getElementById('storeSearch').oninput = (e) => {
    renderGames(e.target.value);
    if (selectedGame) selectGame(selectedGame.key);
  };

  function renderBankSelector(listId, detailId, banks, activeKey, onPick) {
    const listEl = document.getElementById(listId);
    const detEl = document.getElementById(detailId);
    listEl.innerHTML = banks.map((b) => `
      <button type="button" class="btn ${b.key === activeKey ? 'btn-primary' : 'btn-ghost'} btn-sm" data-bk="${b.key}" style="justify-content:flex-start;">
        <img src="${window.TCG.escapeHtml(b.logo)}" style="width:20px;height:20px;border-radius:5px;" />
        <span>${window.TCG.escapeHtml(b.name)}</span>
      </button>`).join('');
    listEl.querySelectorAll('button').forEach((btn) => { btn.onclick = () => onPick(btn.dataset.bk); });
    const active = banks.find((b) => b.key === activeKey) || banks[0];
    if (!active) { detEl.innerHTML = ''; return; }
    detEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:13px;font-weight:900;">${window.TCG.escapeHtml(active.name)} (${active.currency})</div>
          <div style="font-size:12.5px;color:var(--text-secondary);">${window.TCG.escapeHtml(active.accountName)}</div>
          <div style="font-size:14px;font-weight:900;color:var(--accent-light);margin-top:2px;">${window.TCG.escapeHtml(active.accountNumber)}</div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${window.TCG.escapeHtml(active.note || '')}</div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="${detailId}_copy">${window.TCG.escapeHtml(window.TCG_I18N.t('btn_copy_acct'))}</button>
      </div>
      ${active.qrUrl ? `<img src="${window.TCG.escapeHtml(active.qrUrl)}" alt="QR" style="width:170px;height:170px;object-fit:contain;margin:10px auto 0;border-radius:10px;background:#FFF;padding:6px;" />` : ''}`;
    const cp = document.getElementById(`${detailId}_copy`);
    if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(active.accountNumber); } catch (_) {} cp.textContent = window.TCG_I18N.t('btn_copied'); };
  }

  function openCheckout(pkg) {
    if (!pkg) return;
    selectedPkg = pkg;
    ckSlipB64 = null;
    document.getElementById('ckAlert').innerHTML = '';
    document.getElementById('ckVerifyResult').innerHTML = '';
    document.getElementById('ckQty').value = 1;
    document.getElementById('ckTxnId').value = '';
    document.getElementById('ckSenderName').value = user.name || '';
    document.getElementById('ckSlipInput').value = '';
    document.getElementById('ckServerId').style.display = selectedGame.requiresServerId ? 'block' : 'none';
    document.getElementById('ckGameId').placeholder = selectedGame.idPlaceholder || 'Game ID';
    document.getElementById('ckServerId').placeholder = selectedGame.serverPlaceholder || 'Server ID';
    refreshCkTotals();
    setCkPayMode('wallet');
    document.getElementById('checkoutSheet').classList.add('open');
  }

  function refreshCkTotals() {
    const qty = Math.min(20, Math.max(1, Number(document.getElementById('ckQty').value) || 1));
    const total = Number(selectedPkg.finalPriceMmk || 0) * qty;
    document.getElementById('ckPkgTitle').textContent = `${selectedGame.shortName} • ${selectedPkg.title}${qty > 1 ? ` × ${qty}` : ''}`;
    document.getElementById('ckPkgPrice').textContent = `${fmtMmk(total)} MMK`;
    const after = walletBal - total;
    document.getElementById('ckWalletPanel').innerHTML = `
      <div style="display:flex;justify-content:space-between;"><span>Wallet Balance:</span><strong>${fmtMmk(walletBal)} MMK</strong></div>
      <div style="display:flex;justify-content:space-between;margin-top:4px;"><span>Total Cost:</span><strong>${fmtMmk(total)} MMK</strong></div>
      <div style="display:flex;justify-content:space-between;margin-top:4px;color:${after >= 0 ? 'var(--success)' : 'var(--danger)'};"><span>After Purchase:</span><strong>${fmtMmk(after)} MMK</strong></div>`;
  }

  function setCkPayMode(mode) {
    payMode = mode;
    document.getElementById('ckModeWallet').className = mode === 'wallet' ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    document.getElementById('ckModeBank').className = mode === 'bank' ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    document.getElementById('ckWalletPanel').style.display = mode === 'wallet' ? 'block' : 'none';
    document.getElementById('ckBankPanel').style.display = mode === 'bank' ? 'block' : 'none';
    if (mode === 'bank') {
      renderBankSelector('ckBankList', 'ckBankDetailBox', boot.banks, ckBankKey, (k) => { ckBankKey = k; setCkPayMode('bank'); });
    }
  }

  document.getElementById('ckModeWallet').onclick = () => setCkPayMode('wallet');
  document.getElementById('ckModeBank').onclick = () => setCkPayMode('bank');
  document.getElementById('ckQty').oninput = refreshCkTotals;
  document.getElementById('closeCkBtn').onclick = () => document.getElementById('checkoutSheet').classList.remove('open');
  document.getElementById('ckSlipInput').onchange = async (e) => { if (e.target.files?.[0]) ckSlipB64 = await window.TCG.fileToBase64(e.target.files[0]); };

  document.getElementById('ckFillSavedBtn').onclick = () => {
    if (selectedGame.key === 'mlbb') { document.getElementById('ckGameId').value = user.mlbbId || ''; document.getElementById('ckServerId').value = user.mlbbServer || ''; }
    else if (selectedGame.key === 'pubg') document.getElementById('ckGameId').value = user.pubgId || '';
    else if (selectedGame.key === 'freefire') document.getElementById('ckGameId').value = user.ffId || '';
  };

  document.getElementById('ckVerifyBtn').onclick = async () => {
    const d = await (await fetch(window.TCG.api('/api/verify-id'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameKey: selectedGame.key, gameId: document.getElementById('ckGameId').value, serverId: document.getElementById('ckServerId').value }),
    })).json();
    document.getElementById('ckVerifyResult').innerHTML = d.ok
      ? `<span style="color:var(--success);font-weight:800;">✓ ${window.TCG.escapeHtml(d.displayName)}</span>`
      : `<span style="color:var(--danger);font-weight:800;">✕ ${window.TCG.escapeHtml(d.error)}</span>`;
  };

  document.getElementById('ckSubmitBtn').onclick = async () => {
    const btn = document.getElementById('ckSubmitBtn');
    btn.disabled = true;
    try {
      const bankObj = boot.banks.find((b) => b.key === ckBankKey);
      const res = await fetch(window.TCG.api('/api/orders'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          gameKey: selectedGame.key,
          gameId: document.getElementById('ckGameId').value,
          serverId: document.getElementById('ckServerId').value,
          packageId: selectedPkg.id,
          quantity: Number(document.getElementById('ckQty').value) || 1,
          payMethod: payMode,
          bankKey: ckBankKey,
          currency: bankObj?.currency || 'MMK',
          txnId: document.getElementById('ckTxnId').value,
          senderName: document.getElementById('ckSenderName').value,
          slipBase64: ckSlipB64,
        }),
      });
      const d = await res.json();
      if (!d.ok) {
        document.getElementById('ckAlert').innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(d.error)}</div>`;
      } else {
        if (typeof d.balanceMmk === 'number') updateWalletUI(d.balanceMmk);
        document.getElementById('checkoutSheet').classList.remove('open');
        const msg = d.flagged ? window.TCG_I18N.t('flagged_notice') : `✓ Order ${d.order.id} submitted!`;
        document.getElementById('storeAlert').innerHTML = `<div class="alert ${d.flagged ? 'alert-warning' : 'alert-success'}">${window.TCG.escapeHtml(msg)}</div>`;
        loadMyOrders();
      }
    } finally { btn.disabled = false; }
  };

  // Deposit Sheet
  function refreshDepBanks() {
    const cur = document.getElementById('depCurrency').value;
    const avail = (boot.banks || []).filter((b) => b.currency === cur);
    if (!avail.some((b) => b.key === depBankKey)) depBankKey = avail[0]?.key || 'kbzpay';
    renderBankSelector('depBankList', 'depBankDetailBox', avail, depBankKey, (k) => { depBankKey = k; refreshDepBanks(); });
  }
  document.getElementById('depCurrency').onchange = refreshDepBanks;
  document.getElementById('openDepositBtn').onclick = () => {
    depSlipB64 = null;
    document.getElementById('depAlert').innerHTML = '';
    document.getElementById('depTxnId').value = '';
    document.getElementById('depSenderName').value = user.name || '';
    document.getElementById('depSlipInput').value = '';
    refreshDepBanks();
    document.getElementById('depositSheet').classList.add('open');
  };
  document.getElementById('closeDepBtn').onclick = () => document.getElementById('depositSheet').classList.remove('open');
  document.getElementById('depSlipInput').onchange = async (e) => { if (e.target.files?.[0]) depSlipB64 = await window.TCG.fileToBase64(e.target.files[0]); };

  document.getElementById('depSubmitBtn').onclick = async () => {
    const cur = document.getElementById('depCurrency').value;
    const rawAmt = Number(document.getElementById('depAmount').value) || 0;
    const d = await (await fetch(window.TCG.api('/api/wallet/deposit'), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        currency: cur,
        amountMmk: cur === 'MMK' ? rawAmt : 0,
        paidAmount: cur !== 'MMK' ? rawAmt : 0,
        bankKey: depBankKey,
        txnId: document.getElementById('depTxnId').value,
        senderName: document.getElementById('depSenderName').value,
        slipBase64: depSlipB64,
      }),
    })).json();
    if (!d.ok) {
      document.getElementById('depAlert').innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(d.error)}</div>`;
      return;
    }
    document.getElementById('depositSheet').classList.remove('open');
    document.getElementById('storeAlert').innerHTML = `<div class="alert ${d.flagged ? 'alert-warning' : 'alert-success'}">${window.TCG.escapeHtml(d.flagged ? window.TCG_I18N.t('flagged_notice') : `✓ Deposit ${d.deposit.id} submitted!`)}</div>`;
  };

  // History Sheet
  document.getElementById('openHistoryBtn').onclick = async () => {
    const ws = await (await fetch(window.TCG.api('/api/wallet/summary'), { headers: window.TCG.authHeaders() })).json();
    const wrap = document.getElementById('historyContent');
    const items = [];
    (ws.deposits || []).forEach((d) => items.push(`<div style="padding:10px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border);"><div style="display:flex;justify-content:space-between;"><strong>${d.id} • ${d.paidDisplay}</strong><span class="status-pill ${d.status === 'APPROVED' ? 'pill-green' : d.status === 'REJECTED' ? 'pill-red' : 'pill-amber'}">${d.status}</span></div><div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${window.TCG.escapeHtml(d.statusNote || '')}</div></div>`));
    (ws.history || []).forEach((h) => items.push(`<div style="padding:10px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;"><div><div style="font-size:12.5px;font-weight:800;">${window.TCG.escapeHtml(h.note)}</div><div style="font-size:11px;color:var(--text-muted);">${window.TCG.timeAgo(h.createdAt)}</div></div><strong style="color:${h.type === 'CREDIT' ? 'var(--success)' : 'var(--danger)'};">${h.type === 'CREDIT' ? '+' : '-'}${fmtMmk(h.amountMmk)}</strong></div>`));
    wrap.innerHTML = items.length ? items.join('') : `<div style="text-align:center;padding:20px;color:var(--text-secondary);">No records yet.</div>`;
    document.getElementById('historySheet').classList.add('open');
  };
  document.getElementById('closeHistBtn').onclick = () => document.getElementById('historySheet').classList.remove('open');

  // Orders Tracker
  async function loadMyOrders(orderId = '') {
    const d = await (await fetch(window.TCG.api(`/api/orders/track?orderId=${encodeURIComponent(orderId)}`), { headers: window.TCG.authHeaders() })).json();
    const wrap = document.getElementById('ordersListWrap');
    const list = d.orders || [];
    if (!list.length) { wrap.innerHTML = `<div style="text-align:center;padding:18px;color:var(--text-secondary);font-size:13px;">${window.TCG.escapeHtml(window.TCG_I18N.t('no_orders'))}</div>`; return; }
    wrap.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;">${list.map((o) => `
      <div style="padding:12px;border-radius:12px;background:var(--bg-card);border:1px solid var(--border);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="font-size:13px;">${window.TCG.escapeHtml(o.id)}</strong>
          <span class="status-pill ${o.status === 'DELIVERED' ? 'pill-green' : o.status === 'REJECTED' ? 'pill-red' : o.status === 'FLAGGED_SUSPICIOUS' ? 'pill-red' : 'pill-amber'}">${o.status}</span>
        </div>
        <div style="font-size:13px;font-weight:800;margin-top:4px;">${window.TCG.escapeHtml(o.gameName)} • ${window.TCG.escapeHtml(o.packageTitle)}</div>
        <div style="font-size:12px;color:var(--text-secondary);">ID: ${window.TCG.escapeHtml(o.gameId)}${o.serverId ? ` (${window.TCG.escapeHtml(o.serverId)})` : ''} • ${fmtMmk(o.priceMmk)} MMK</div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">${window.TCG.escapeHtml(o.statusNote || '')}</div>
      </div>`).join('')}</div>`;
  }
  document.getElementById('trackOrderBtn').onclick = () => loadMyOrders(document.getElementById('trackOrderInp').value.trim());

  await loadBootstrap();
})();
