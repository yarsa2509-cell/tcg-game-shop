(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;
  window.TCG.mountPromoAds('storePromoAdSlot', 'store');

  const socket = io(window.TCG_API_BASE || undefined);
  let boot = null;
  let selectedGame = null;
  let activeCategory = 'all';
  let displayCur = localStorage.getItem('tivo_display_cur') || 'MMK';
  let selectedPkg = null;
  let verifiedProfile = null;
  let payMode = 'wallet';
  let ckCurrency = 'MMK';
  let ckBankKey = 'kbzpay';
  let depCurrency = 'MMK';
  let depBankKey = 'kbzpay';
  let ckSlipB64 = null;
  let depSlipB64 = null;
  let walletBal = Number(user.walletBalanceMmk || 0);

  const fmtMmk = (n) => Number(n || 0).toLocaleString();
  function fmtDisplayPrice(mmk) {
    const val = Number(mmk || 0);
    const r = getRates();
    if (displayCur === 'THB') return `${(val / (r.thbToMmk || 130)).toFixed(2)} ฿`;
    if (displayCur === 'USD') return `$${(val / (r.usdToMmk || 4500)).toFixed(2)}`;
    return `${fmtMmk(val)} MMK`;
  }
  document.querySelectorAll('#storeDisplayCur [data-dcur]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.dcur === displayCur);
    btn.onclick = () => {
      displayCur = btn.dataset.dcur;
      localStorage.setItem('tivo_display_cur', displayCur);
      document.querySelectorAll('#storeDisplayCur [data-dcur]').forEach((b) => b.classList.toggle('active', b === btn));
      if (selectedGame) selectGame(selectedGame.key);
    };
  });
  const getRates = () => boot?.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };

  const updateWalletUI = (bal) => {
    walletBal = Number(bal || 0);
    const valEl = document.getElementById('walletBalanceVal'); const ckBal = document.getElementById('ckWalletAvail'); if (ckBal) ckBal.textContent = `${fmtMmk(walletBal)} MMK`;
    if (valEl) valEl.textContent = fmtMmk(walletBal);
    const r = getRates();
    const fxEl = document.getElementById('walletFxPreview');
    if (fxEl) fxEl.textContent = `≈ ${(walletBal / r.thbToMmk).toFixed(1)} THB • $${(walletBal / r.usdToMmk).toFixed(2)} USD`;
    const holderEl = document.getElementById('tivoCardHolder');
    if (holderEl) holderEl.textContent = (user.name || 'TIVO MEMBER').toUpperCase();
    const numEl = document.getElementById('tivoCardNumber');
    if (numEl) {
      const digits = String(user.userId || '0000').replace(/\D/g, '').slice(-4).padStart(4, '0');
      numEl.textContent = `5412 •••• •••• ${digits}`;
    }
  };
  updateWalletUI(walletBal);

  socket.on('assets:updated', () => loadBootstrap());
  socket.on('social:updated', (p) => { const sec = document.getElementById('storeSocialSection'); const wrap = document.getElementById('storeSocialWrap'); if (sec && wrap && p?.socialUrls) { sec.style.display = window.TCG.renderSocialLogos(wrap, p.socialUrls, p.socialLogos || {}) ? 'block' : 'none'; } else loadBootstrap(); });
  socket.on('banks:updated', (p) => { if (boot) { if (p?.banks) boot.banks = p.banks; if (p?.paymentConfig) boot.paymentConfig = p.paymentConfig; if (typeof renderCkBanks === 'function') renderCkBanks(); } });
  socket.on('wallet:updated', ({ userId, balanceMmk }) => {
    if (userId === user.userId && typeof balanceMmk === 'number') {
      updateWalletUI(balanceMmk);
    }
  });

  async function loadBootstrap() {
    boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
    try {
      const ws = await (await fetch(window.TCG.api('/api/wallet/summary'), { headers: window.TCG.authHeaders() })).json();
      if (ws.ok) updateWalletUI(ws.balanceMmk);
    } catch (_) {}
    updateWalletUI(walletBal);
    renderGames();
    if (boot.games?.length) selectGame(selectedGame ? selectedGame.key : boot.games[0].key);
    const socSec = document.getElementById('storeSocialSection');
    const socWrap = document.getElementById('storeSocialWrap');
    if (socSec && socWrap && boot.socialUrls) {
      const hasAny = window.TCG.renderSocialLogos(socWrap, boot.socialUrls, boot.socialLogos || {});
      socSec.style.display = hasAny ? 'block' : 'none';
    }
  }


  document.querySelectorAll('#storeCatTabs [data-cat]').forEach((btn) => {
    btn.onclick = () => {
      activeCategory = btn.dataset.cat;
      document.querySelectorAll('#storeCatTabs [data-cat]').forEach((x) => x.classList.toggle('active', x === btn));
      renderGames(document.getElementById('storeSearch').value);
    };
  });


  function renderGames(filter = '') {
    const q = filter.trim().toLowerCase();
    const list = (boot.games || []).filter((g) => {
      const cat = g.category || 'mobile';
      const catMatch = activeCategory === 'all'
        || (activeCategory === 'games' && ['mobile', 'moba', 'br', 'pc'].includes(cat))
        || cat === activeCategory;
      if (!catMatch) return false;
      return !q || g.name.toLowerCase().includes(q) || g.shortName.toLowerCase().includes(q) ||
        (g.packages || []).some((p) => p.title.toLowerCase().includes(q));
    });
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
    const sgLogo = document.getElementById('selectedGameLogo');
    if (sgLogo && selectedGame.logo) sgLogo.src = selectedGame.logo;
    document.getElementById('selectedGameEventSub').textContent = selectedGame.eventSubtitle || selectedGame.subtitle || '';
    const q = document.getElementById('storeSearch').value.trim().toLowerCase();
    const pkgs = (selectedGame.packages || []).filter((p) => !q || p.title.toLowerCase().includes(q) || selectedGame.name.toLowerCase().includes(q));
    const grid = document.getElementById('packagesGrid');
    grid.innerHTML = pkgs.map((p) => `
      <div class="pkg-card" data-pid="${window.TCG.escapeHtml(p.id)}">
        <div class="pkg-card-top">
          <img src="${window.TCG.escapeHtml(p.icon || selectedGame.heroIcon)}" alt="" class="pkg-item-ico" />
          ${p.badge ? `<span class="pkg-badge ${p.badgeTone || 'blue'}">${window.TCG.escapeHtml(p.badge)}</span>` : ''}
        </div>
        <div style="min-width:0;">
          <div class="pkg-title">${window.TCG.escapeHtml(p.title)}</div>
          <div class="pkg-sub">${window.TCG.escapeHtml(p.amount || '')}</div>
        </div>
        <div style="margin-top:6px;display:flex;align-items:baseline;justify-content:space-between;">
          <span class="pkg-price">${fmtDisplayPrice(p.finalPriceMmk)}</span>
          ${p.discountPct > 0 ? `<span style="font-size:11px;text-decoration:line-through;color:var(--text-muted);">${fmtDisplayPrice(p.priceMmk)}</span>` : ''}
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

  function computeMultipliedItemText(pkg, qty) {
    const title = String(pkg?.title || '');
    const m = title.match(/^([\d,]+)\s+(.+)$/);
    if (m) {
      const baseNum = parseInt(m[1].replace(/,/g, ''), 10);
      if (!isNaN(baseNum) && baseNum > 0) {
        const totalUnits = baseNum * qty;
        return qty > 1 ? `${totalUnits.toLocaleString()} ${m[2]} (${baseNum} × ${qty})` : `${baseNum.toLocaleString()} ${m[2]}`;
      }
    }
    return qty > 1 ? `${title} × ${qty}` : title;
  }

  function isBankOpen(b) {
    if (!b) return false;
    if (boot?.paymentConfig && boot.paymentConfig.allBanksEnabled === false) return false;
    return b.enabled !== false;
  }

  function renderBankSelector(listId, detailId, banks, activeKey, onPick) {
    const listEl = document.getElementById(listId);
    const detEl = document.getElementById(detailId);
    const subBtn = listId === 'ckBankList' ? document.getElementById('ckSubmitBtn') : null;
    listEl.innerHTML = banks.map((b) => {
      const open = isBankOpen(b);
      return `<button type="button" class="btn ${b.key === activeKey ? 'btn-primary' : 'btn-ghost'} btn-sm ${open ? '' : 'bank-disabled'}" data-bk="${b.key}" style="justify-content:flex-start;">
        <img src="${window.TCG.escapeHtml(b.logo)}" style="width:24px;height:24px;border-radius:6px;object-fit:cover;flex-shrink:0;" />
        <span style="display:flex;flex-direction:column;align-items:flex-start;line-height:1.2;">${window.TCG.escapeHtml(b.name)}${open ? '' : '<small class="bank-closed-tag">မရသေးပါ</small>'}</span>
      </button>`;
    }).join('');
    listEl.querySelectorAll('button').forEach((btn) => { btn.onclick = () => onPick(btn.dataset.bk); });
    const active = banks.find((b) => b.key === activeKey) || banks[0];
    if (!active) { detEl.innerHTML = ''; return; }
    if (!isBankOpen(active)) {
      if (subBtn && payMode !== 'wallet') subBtn.disabled = true;
      detEl.innerHTML = `<div class="alert alert-danger" style="margin:0;"><strong>${window.TCG.escapeHtml(active.name)} — မရသေးပါ</strong><div style="font-size:12px;margin-top:3px;">${boot?.paymentConfig?.allBanksEnabled === false ? 'ဘဏ်ငွေပေးချေမှုစနစ်ကို ယာယီပိတ်ထားပါသည်။ TIVO Wallet ဖြင့် ပေးချေနိုင်ပါသည်။' : 'ဤဘဏ်ဖြင့် ငွေပေးချေမှု ယာယီပိတ်ထားပါသည်။ တခြားဖွင့်ထားသောဘဏ် (သို့) TIVO Wallet ကို ရွေးချယ်ပါ။'}</div></div>`;
      return;
    }
    if (subBtn) subBtn.disabled = false;
    detEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:13px;font-weight:900;">${window.TCG.escapeHtml(active.name)} (${active.currency})</div>
          <div style="font-size:12.5px;color:var(--text-secondary);">${window.TCG.escapeHtml(active.accountName)}</div>
          <div style="font-size:14px;font-weight:900;color:var(--accent-light);margin-top:2px;">${window.TCG.escapeHtml(active.accountNumber)}</div>
          ${active.promptPayId ? `<div style="font-size:11.5px;color:var(--success);font-weight:800;">PromptPay: ${window.TCG.escapeHtml(active.promptPayId)}</div>` : ''}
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
    verifiedProfile = null;
    ckSlipB64 = null;
    document.getElementById('ckAlert').innerHTML = '';
    document.getElementById('ckVerifyResult').innerHTML = '';
    document.getElementById('ckQty').value = 1;
    document.getElementById('ckTxnId').value = '';
    document.getElementById('ckSenderName').value = user.name || '';
    document.getElementById('ckSlipInput').value = '';
    const vNum = document.getElementById('ckVisaNum'); if (vNum) vNum.value = '';
    document.getElementById('ckPkgIcon').src = pkg.icon || selectedGame.heroIcon || '/assets/images/item-dia.svg';
    const srvInp = document.getElementById('ckServerId');
    const isNonGame = Boolean(selectedGame.skipGameVerify || ['ai', 'apps', 'voucher'].includes(selectedGame.category));
    srvInp.style.display = selectedGame.requiresServerId ? 'block' : 'none';
    document.getElementById('ckIdGrid').style.gridTemplateColumns = selectedGame.requiresServerId ? '1fr 112px' : '1fr';
    document.getElementById('ckGameId').placeholder = selectedGame.idPlaceholder || (isNonGame ? 'example@gmail.com' : 'Player ID');
    srvInp.placeholder = selectedGame.serverPlaceholder || 'Server ID';
    const accLbl = document.getElementById('ckAccountLabel');
    if (accLbl) accLbl.textContent = selectedGame.accountLabel || (isNonGame ? 'အကောင့် အီးမေးလ် / ဆက်သွယ်ရန်' : 'ဂိမ်း ID (Player ID)');
    const verBtn = document.getElementById('ckVerifyBtn');
    if (verBtn) verBtn.style.display = isNonGame ? 'none' : 'inline-flex';
    refreshCkTotals();
    setCkPayMode('wallet');
    document.getElementById('checkoutSheet').classList.add('open');
  }

  function refreshCkTotals() {
    const qty = Math.min(50, Math.max(1, Number(document.getElementById('ckQty').value) || 1));
    document.getElementById('ckQty').value = qty;
    const total = Number(selectedPkg.finalPriceMmk || 0) * qty;
    const r = getRates();
    const thb = (total / r.thbToMmk).toFixed(2);
    const usd = (total / r.usdToMmk).toFixed(2);
    const multText = computeMultipliedItemText(selectedPkg, qty);
    document.getElementById('ckPkgTitle').textContent = `${selectedGame.shortName} • ${multText}`;
    document.getElementById('ckPkgPrice').textContent = `${fmtMmk(total)} MMK`;
    document.getElementById('ckTotalItemDisplay').textContent = multText;
    document.getElementById('ckTotalMultiCur').innerHTML = `<span>MMK: <strong>${fmtMmk(total)}</strong></span><span>THB: <strong>${thb} ฿</strong></span><span>USD Visa: <strong>$${usd}</strong></span>`;
    const after = walletBal - total;
    document.getElementById('ckWalletPanel').innerHTML = `
      <div style="display:flex;justify-content:space-between;"><span>TIVO Card လက်ကျန်ငွေ:</span><strong>${fmtMmk(walletBal)} MMK</strong></div>
      <div style="display:flex;justify-content:space-between;margin-top:4px;"><span>ကျသင့်ငွေ (${multText}):</span><strong>${fmtMmk(total)} MMK</strong></div>
      <div style="display:flex;justify-content:space-between;margin-top:4px;color:${after >= 0 ? 'var(--success)' : 'var(--danger)'};"><span>ဝယ်ပြီးကျန်မည့်ငွေ:</span><strong>${fmtMmk(after)} MMK</strong></div>`;
  }

  function refreshCkBanks() {
    document.querySelectorAll('#ckCurTabs [data-ck-cur]').forEach((b) => b.classList.toggle('active', b.dataset.ckCur === ckCurrency));
    const avail = (boot.banks || []).filter((b) => b.currency === ckCurrency);
    if (!avail.some((b) => b.key === ckBankKey)) ckBankKey = avail[0]?.key || 'kbzpay';
    renderBankSelector('ckBankList', 'ckBankDetailBox', avail, ckBankKey, (k) => { ckBankKey = k; refreshCkBanks(); });
    const isVisa = ckCurrency === 'USD' || ckBankKey === 'visa';
    document.getElementById('ckVisaFields').style.display = isVisa ? 'block' : 'none';
    document.getElementById('ckSlipWrap').style.display = isVisa ? 'none' : 'block';
  }

  function setCkPayMode(mode) {
    payMode = mode; const sb = document.getElementById('ckSubmitBtn'); if (sb && mode === 'wallet') sb.disabled = false;
    document.getElementById('ckModeWallet').className = mode === 'wallet' ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    document.getElementById('ckModeBank').className = mode === 'bank' ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
    document.getElementById('ckWalletPanel').style.display = mode === 'wallet' ? 'block' : 'none';
    document.getElementById('ckBankPanel').style.display = mode === 'bank' ? 'block' : 'none';
    if (mode === 'bank') refreshCkBanks();
  }

  document.querySelectorAll('#ckCurTabs [data-ck-cur]').forEach((b) => {
    b.onclick = () => { ckCurrency = b.dataset.ckCur; refreshCkBanks(); };
  });
  document.getElementById('ckModeWallet').onclick = () => setCkPayMode('wallet');
  document.getElementById('ckModeBank').onclick = () => setCkPayMode('bank');
  document.getElementById('ckQty').oninput = refreshCkTotals;
  document.getElementById('ckQtyMinus').onclick = () => {
    const inp = document.getElementById('ckQty');
    inp.value = Math.max(1, (Number(inp.value) || 1) - 1);
    refreshCkTotals();
  };
  document.getElementById('ckQtyPlus').onclick = () => {
    const inp = document.getElementById('ckQty');
    inp.value = Math.min(50, (Number(inp.value) || 1) + 1);
    refreshCkTotals();
  };
  document.getElementById('closeCkBtn').onclick = () => document.getElementById('checkoutSheet').classList.remove('open');
  document.getElementById('ckSlipInput').onchange = async (e) => { if (e.target.files?.[0]) ckSlipB64 = await window.TCG.fileToBase64(e.target.files[0]); };

  document.getElementById('ckFillSavedBtn').onclick = () => {
    if (selectedGame.key === 'mlbb') { document.getElementById('ckGameId').value = user.mlbbId || ''; document.getElementById('ckServerId').value = user.mlbbServer || ''; }
    else if (selectedGame.key === 'pubg') document.getElementById('ckGameId').value = user.pubgId || '';
    else if (selectedGame.key === 'freefire') document.getElementById('ckGameId').value = user.ffId || '';
  };

  async function runVerifyId() {
    const btn = document.getElementById('ckVerifyBtn');
    btn.disabled = true;
    try {
      const d = await (await fetch(window.TCG.api('/api/verify-id'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameKey: selectedGame.key, gameId: document.getElementById('ckGameId').value, serverId: document.getElementById('ckServerId').value }),
      })).json();
      if (!d.ok) {
        verifiedProfile = null;
        document.getElementById('ckVerifyResult').innerHTML = `<div class="alert alert-danger" style="margin:0;padding:8px 12px;font-size:12px;">${window.TCG.escapeHtml(d.error)}</div>`;
        return null;
      }
      verifiedProfile = d;
      document.getElementById('ckVerifyResult').innerHTML = `
        <div class="verified-profile-card ${d.suspiciousId ? 'is-warn' : ''}">
          <img src="${window.TCG.escapeHtml(d.avatar || selectedGame.logo)}" alt="" />
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;">${window.TCG.escapeHtml(d.nickname)}</strong>
              <span class="status-pill ${d.suspiciousId ? 'pill-amber' : 'pill-green'}">${d.suspiciousId ? 'စစ်ဆေးရေးအဖွဲ့ စစ်ဆေးရန်' : 'Verified Profile ✓'}</span>
            </div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">ID: ${window.TCG.escapeHtml(d.gameId)}${d.serverId ? ` (${window.TCG.escapeHtml(d.serverId)})` : ''} • ${window.TCG.escapeHtml(d.region || '')}</div>
            ${d.warning ? `<div style="font-size:11px;color:var(--warning);font-weight:700;margin-top:2px;">${window.TCG.escapeHtml(d.warning)}</div>` : ''}
          </div>
        </div>`;
      return d;
    } finally { btn.disabled = false; }
  }
  document.getElementById('ckVerifyBtn').onclick = runVerifyId;

  function showOrderStatusModal({ state, title, sub, order }) {
    const vis = document.getElementById('orderStatusVisual');
    const color = state === 'delivered' ? '#10B981' : state === 'flagged' ? '#EF4444' : '#F59E0B';
    vis.innerHTML = state === 'flagged'
      ? `<div class="status-anim-circle" style="border-color:${color};color:${color};"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg></div>`
      : `<div class="status-anim-circle" style="border-color:${color};color:${color};"><svg class="check-svg-anim" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>`;
    document.getElementById('orderStatusHeading').textContent = title;
    document.getElementById('orderStatusHeading').style.color = color;
    document.getElementById('orderStatusSub').textContent = sub;
    document.getElementById('orderStatusSlipBox').innerHTML = `
      <div style="display:flex;justify-content:space-between;margin-bottom:5px;"><span>Order ID:</span><strong>${window.TCG.escapeHtml(order.id)}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:5px;"><span>ဂိမ်း / ပစ္စည်း:</span><strong>${window.TCG.escapeHtml(order.gameName)} • ${window.TCG.escapeHtml(order.packageTitle)}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:5px;"><span>Player ID:</span><strong>${window.TCG.escapeHtml(order.gameId)}${order.serverId ? ` (${window.TCG.escapeHtml(order.serverId)})` : ''}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:5px;"><span>ငွေပေးချေမှု:</span><strong>${window.TCG.escapeHtml(order.paidDisplay)} (${window.TCG.escapeHtml(order.bankName)})</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>အခြေအနေ:</span><strong style="color:${color};">${order.status === 'DELIVERED' ? 'အောင်မြင်သည် ✓' : order.status === 'FLAGGED_SUSPICIOUS' ? 'စစ်ဆေးနေသည်' : 'စစ်ဆေးနေသည်...'}</strong></div>`;
    document.getElementById('orderStatusModal').classList.add('open');
  }
  document.getElementById('closeOrderStatusBtn').onclick = () => document.getElementById('orderStatusModal').classList.remove('open');

  document.getElementById('ckSubmitBtn').onclick = async () => {
    const gid = document.getElementById('ckGameId').value.trim();
    const sid = document.getElementById('ckServerId').value.trim();
    if (!gid) { document.getElementById('ckAlert').innerHTML = '<div class="alert alert-danger">Player ID ထည့်ပါ။</div>'; return; }
    if (!verifiedProfile || verifiedProfile.gameId !== gid) {
      const vRes = await runVerifyId();
      if (!vRes) return;
    }
    const qty = Math.min(50, Math.max(1, Number(document.getElementById('ckQty').value) || 1));
    const multText = computeMultipliedItemText(selectedPkg, qty);
    const total = Number(selectedPkg.finalPriceMmk || 0) * qty;
    const bankObj = boot.banks.find((b) => b.key === ckBankKey);
    const payLabel = payMode === 'wallet' ? 'TIVO Card Balance' : `${bankObj?.name || ckBankKey} (${ckCurrency})`;

    // 2nd Step Confirmation ("သေချာပါသလား?")
    const confirmed = await window.TCG.confirmDialog({
      title: 'ဝယ်ယူမှု အတည်ပြုပါသလား?',
      message: `${selectedGame.shortName} • ${multText}\nPlayer: ${verifiedProfile?.nickname || gid} (ID: ${gid}${sid ? ` / ${sid}` : ''})\nကျသင့်ငွေ: ${fmtMmk(total)} MMK (${payLabel})\n\nသေချာပါက OK နှိပ်ပြီး အတည်ပြုပါ။`,
      confirmText: 'OK (အတည်ပြုမည်)',
      cancelText: 'ပြန်စစ်မည်',
    });
    if (!confirmed) return;

    const btn = document.getElementById('ckSubmitBtn');
    btn.disabled = true;
    try {
      const isVisa = payMode === 'bank' && (ckCurrency === 'USD' || ckBankKey === 'visa');
      const cardDigits = String(document.getElementById('ckVisaNum')?.value || '').replace(/\D/g, '');
      const txnVal = document.getElementById('ckTxnId').value.trim() || (isVisa && cardDigits.length >= 4 ? `VISA${cardDigits.slice(-4)}${Date.now().toString().slice(-4)}` : '');
      const res = await fetch(window.TCG.api('/api/orders'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          gameKey: selectedGame.key,
          gameId: gid,
          serverId: sid,
          packageId: selectedPkg.id,
          quantity: qty,
          payMethod: payMode,
          bankKey: ckBankKey,
          currency: payMode === 'wallet' ? 'MMK' : ckCurrency,
          txnId: txnVal,
          senderName: document.getElementById('ckSenderName').value.trim() || user.name,
          slipBase64: isVisa ? null : ckSlipB64,
          cardLast4: isVisa ? cardDigits.slice(-4) : '',
        }),
      });
      const d = await res.json();
      if (!d.ok) {
        document.getElementById('ckAlert').innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(d.error)}</div>`;
      } else {
        if (typeof d.balanceMmk === 'number') updateWalletUI(d.balanceMmk);
        document.getElementById('checkoutSheet').classList.remove('open');
        if (window.TIVO_MOTION) window.TIVO_MOTION.clashBurst();
        const isDeliv = d.order.status === 'DELIVERED';
        const isFlag = Boolean(d.flagged || d.order.status === 'FLAGGED_SUSPICIOUS');
        showOrderStatusModal({
          state: isFlag ? 'flagged' : isDeliv ? 'delivered' : 'pending',
          title: isFlag ? 'TIVO စစ်ဆေးရေးအဖွဲ့ထံ ပေးပို့ထားပါသည်' : isDeliv ? 'အောင်မြင်သည် ✓ (ဂိမ်းထဲရောက်ရှိပြီး)' : 'အတည်ပြုပါသည် ✓ — စစ်ဆေးနေသည်',
          sub: isFlag ? 'မသင်္ကာဖွယ် ပြေစာ သို့မဟုတ် Game ID ဖြစ်နေ၍ TIVO စစ်ဆေးရေးအဖွဲ့ထံ တိုက်ရိုက်ပေးပို့ထားပါသည်။' : isDeliv ? 'သင့်ဂိမ်းအကောင့်ထဲသို့ အောင်မြင်စွာ ပို့ဆောင်ပြီးပါပြီ။' : 'ငွေပေးချေမှုအတည်ပြုပြီးပါပြီ။ ဂိမ်းထဲသို့ စိန်/UC ပို့ဆောင်ရန် စစ်ဆေးနေပါသည်။',
          order: d.order,
        });
        }
    } finally { btn.disabled = false; }
  };


  const instBanner = document.getElementById('storeInstallBanner');
  if (instBanner && !window.TCG.isStandaloneApp()) {
    instBanner.style.display = 'flex';
    document.getElementById('openStoreInstallBtn')?.addEventListener('click', () => window.TCG.openAppInstallModal());
  }
  await loadBootstrap();
})();
