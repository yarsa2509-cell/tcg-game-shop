(async function () {
  const authedUser = await window.TCG.initShell({ requireAuth: true });
  if (!authedUser) return;

  const state = {
    games: [], banks: [], rates: { thbToMmk: 130, usdToMmk: 4500 }, stripeReady: false,
    selectedGame: null, selectedPkg: null,
    quantity: 1, searchQuery: '', verifiedProfile: null,
    payMethod: 'wallet', ckCurrency: 'MMK', ckBankKey: null, slipBase64: null,
    walletBalance: 0, walletHistory: [], deposits: [], histTab: 'ledger',
    depStep: 1, depCurrency: 'MMK', depBankKey: null, depSlipBase64: null,
  };
  const socket = io(window.TCG_API_BASE || undefined);

  const boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
  state.games = boot.games || [];
  state.banks = boot.banks || [];
  state.stripeReady = Boolean(boot.stripeReady);
  if (boot.exchangeRates) state.rates = boot.exchangeRates;
  window.TCG.renderSocialLogos(document.getElementById('storeSocialWrap'), boot.socialUrls);

  document.getElementById('walletCardId').textContent = authedUser.userId || 'TV-MEMBER';

  const gamePillRow = document.getElementById('gamePillRow');
  const gameEventStage = document.getElementById('gameEventStage');
  const packageGrid = document.getElementById('packageGrid');
  const storeAlert = document.getElementById('storeAlert');
  const checkoutOverlay = document.getElementById('checkoutOverlay');
  const ckAlert = document.getElementById('ckAlert');
  const gameIdInput = document.getElementById('gameIdInput');
  const serverIdInput = document.getElementById('serverIdInput');
  const playerPreviewWrap = document.getElementById('playerPreviewWrap');

  function showAlert(msg, type = 'info') {
    storeAlert.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function showCkAlert(msg, type = 'danger') {
    ckAlert.innerHTML = msg ? `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>` : '';
  }

  function banksForCurrency(cur) {
    if (cur === 'THB') return state.banks.filter((b) => b.key === 'krungthai');
    if (cur === 'USD') return state.banks.filter((b) => b.key === 'visa');
    return state.banks.filter((b) => b.key !== 'krungthai' && b.key !== 'visa');
  }

  // Handle return from Stripe Visa Checkout
  const urlParams = new URLSearchParams(location.search);
  if (urlParams.get('visa_session')) {
    const vr = await (await fetch(window.TCG.api(`/api/payments/visa-verify?session_id=${encodeURIComponent(urlParams.get('visa_session'))}`), { headers: window.TCG.authHeaders() })).json();
    if (vr.ok) {
      showAlert('Visa Card ငွေပေးချေမှု အောင်မြင်ပြီး TIVO Wallet ထဲ ငွေဝင်ရောက်ပြီးပါပြီ!', 'success');
      window.TCG.showToast('Visa Card ငွေဖြည့်အောင်မြင်ပါသည်!');
    }
    history.replaceState(null, '', '/');
  }

  // WALLET SUMMARY
  async function loadWallet() {
    const d = await (await fetch(window.TCG.api('/api/wallet/summary'), { headers: window.TCG.authHeaders() })).json();
    if (d.ok) {
      state.walletBalance = Number(d.balanceMmk || 0);
      state.walletHistory = d.history || [];
      state.deposits = d.deposits || [];
      document.getElementById('walletBalanceDisplay').textContent = window.TCG.formatMmk(state.walletBalance);
      document.getElementById('walletSubRates').textContent = `≈ ${window.TCG.formatThb(state.walletBalance, state.rates.thbToMmk)} • ${window.TCG.formatUsd(state.walletBalance, state.rates.usdToMmk)}`;
      document.getElementById('depHeadBal').textContent = `လက်ကျန်: ${window.TCG.formatMmk(state.walletBalance)}`;
      updateCheckoutSummary();
    }
  }
  socket.on('wallet:updated', (p) => { if (!p || p.userId === authedUser.userId) loadWallet(); });
  socket.on('events:updated', async () => {
    const b2 = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
    state.games = b2.games || state.games;
    renderGamePillsAndEvent();
  });

  // REAL BANKING QR CARD BUILDER (Uses Admin-uploaded QR photo OR PromptPay EMVCo / Bank QR!)
  async function renderBankingQrCard(containerEl, bank, amountDisplay, rawAmountNum) {
    if (!containerEl || !bank) return;
    let qrSrc = bank.qrUrl || '';
    if (!qrSrc) {
      try {
        const qRes = await (await fetch(window.TCG.api(`/api/payments/qr-payload?bankKey=${encodeURIComponent(bank.key)}&amount=${encodeURIComponent(rawAmountNum || 0)}`), { headers: window.TCG.authHeaders() })).json();
        if (qRes.ok) qrSrc = qRes.qrUrl || (qRes.qrData ? window.TCG.qrImageUrl(qRes.qrData, 210) : '');
      } catch (_) {}
    }
    const qrLabel = bank.key === 'krungthai' ? 'Thai PromptPay / Krungthai QR' : `${bank.name} QR Code`;
    containerEl.innerHTML = `
      <div class="banking-qr-card">
        ${qrSrc ? `<div class="banking-qr-img-box"><img src="${window.TCG.escapeHtml(qrSrc)}" alt="${window.TCG.escapeHtml(qrLabel)}" /></div>` : ''}
        <div style="flex:1;min-width:170px;">
          <div style="font-size:11px;font-weight:800;color:var(--accent-light);text-transform:uppercase;">${window.TCG.escapeHtml(qrLabel)}</div>
          <div style="font-size:13px;color:var(--text-secondary);margin-top:2px;">ပေးချေရမည့်ပမာဏ: <strong style="color:var(--price-color);">${window.TCG.escapeHtml(amountDisplay)}</strong></div>
          <div style="font-size:17px;font-weight:900;color:#FFFFFF;margin-top:4px;word-break:break-all;">${window.TCG.escapeHtml(bank.accountNumber)}</div>
          <div style="font-size:12px;color:#CBD5E1;">${window.TCG.escapeHtml(bank.accountName)}</div>
          <div style="font-size:11px;color:var(--text-secondary);margin-top:3px;">${window.TCG.escapeHtml(bank.note || '')}</div>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost btn-sm cp-acct-btn">အကောင့်နံပါတ်ကူးမည်</button>
          </div>
        </div>
      </div>`;
    const cp = containerEl.querySelector('.cp-acct-btn');
    if (cp) cp.onclick = () => { navigator.clipboard?.writeText(bank.accountNumber); cp.textContent = 'ကူးပြီး ✓'; setTimeout(() => (cp.textContent = 'အကောင့်နံပါတ်ကူးမည်'), 1600); };
  }

  // LIVE VISA CARD FORMATTER & PREVIEW
  function formatCardNumber(val) {
    return String(val || '').replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  }
  function formatExpiry(val) {
    const d = String(val || '').replace(/\D/g, '').slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  }

  const depVisaName = document.getElementById('depVisaName');
  const depVisaNumber = document.getElementById('depVisaNumber');
  const depVisaExp = document.getElementById('depVisaExp');
  depVisaName.oninput = () => (document.getElementById('depVisaNamePrev').textContent = depVisaName.value.trim().toUpperCase() || 'YOUR NAME');
  depVisaNumber.oninput = () => {
    depVisaNumber.value = formatCardNumber(depVisaNumber.value);
    const digits = depVisaNumber.value.replace(/\D/g, '');
    document.getElementById('depVisaNumPrev').textContent = digits.length ? digits.padEnd(16, '•').replace(/(.{4})/g, '$1 ').trim() : '•••• •••• •••• ••••';
  };
  depVisaExp.oninput = () => {
    depVisaExp.value = formatExpiry(depVisaExp.value);
    document.getElementById('depVisaExpPrev').textContent = depVisaExp.value || 'MM/YY';
  };
  const ckVisaNumber = document.getElementById('ckVisaNumber');
  const ckVisaExp = document.getElementById('ckVisaExp');
  ckVisaNumber.oninput = () => (ckVisaNumber.value = formatCardNumber(ckVisaNumber.value));
  ckVisaExp.oninput = () => (ckVisaExp.value = formatExpiry(ckVisaExp.value));

  // 3-STEP REAL BANKING DEPOSIT MODAL
  const depModal = document.getElementById('depositModal');
  const depAlert = document.getElementById('depositAlert');
  const depAmountInput = document.getElementById('depAmountInput');

  function getDepMmkEquivalent() {
    const raw = Number(depAmountInput.value || 0);
    if (state.depCurrency === 'THB') return Math.round(raw * state.rates.thbToMmk);
    if (state.depCurrency === 'USD') return Math.round(raw * state.rates.usdToMmk);
    return Math.round(raw);
  }

  function renderDepCurrencyUI() {
    document.querySelectorAll('[data-depcur]').forEach((b) => b.classList.toggle('active', b.dataset.depcur === state.depCurrency));
    const lbl = document.getElementById('depAmountLabel');
    const qRow = document.getElementById('depQuickRow');
    let presets = [];
    if (state.depCurrency === 'THB') {
      lbl.textContent = `ထိုင်းဘတ် ပမာဏ (Krungthai Bank / PromptPay QR) • 1 THB = ${state.rates.thbToMmk} MMK`;
      depAmountInput.placeholder = 'ဥပမာ - 300 သို့မဟုတ် 500 THB';
      presets = [300, 500, 1000, 2000, 3000, 5000];
    } else if (state.depCurrency === 'USD') {
      lbl.textContent = `Visa Card ပမာဏ (USD) • $1 = ${state.rates.usdToMmk.toLocaleString()} MMK`;
      depAmountInput.placeholder = 'ဥပမာ - 10 USD';
      presets = [5, 10, 25, 50, 100, 200];
    } else {
      lbl.textContent = 'မြန်မာကျပ် ပမာဏ (MMK) — အနည်းဆုံး 10,000 မှ အများဆုံး 1,000,000';
      depAmountInput.placeholder = 'ဥပမာ - 50000 သို့မဟုတ် 300000';
      presets = [10000, 50000, 100000, 300000, 500000, 1000000];
    }
    qRow.innerHTML = presets.map((v) => `<button type="button" class="btn btn-ghost btn-sm dq-btn" data-v="${v}">${state.depCurrency === 'USD' ? '$' : ''}${v.toLocaleString()} ${state.depCurrency === 'MMK' ? 'MMK' : state.depCurrency}</button>`).join('');
    qRow.querySelectorAll('.dq-btn').forEach((b) => (b.onclick = () => { depAmountInput.value = b.dataset.v; updateDepPreview(); }));
    updateDepPreview();
  }

  function updateDepPreview() {
    const mmk = getDepMmkEquivalent();
    const prev = document.getElementById('depConvertedPreview');
    if (!mmk) { prev.textContent = ''; return; }
    prev.textContent = state.depCurrency === 'MMK'
      ? `TIVO Wallet ထဲ ဝင်ရောက်မည့်ပမာဏ: ${window.TCG.formatMmk(mmk)}`
      : `TIVO Wallet ထဲ ဝင်ရောက်မည့်ပမာဏ: ${window.TCG.formatMmk(mmk)} (${depAmountInput.value} ${state.depCurrency})`;
  }
  depAmountInput.addEventListener('input', updateDepPreview);
  document.querySelectorAll('[data-depcur]').forEach((b) => {
    b.onclick = () => { state.depCurrency = b.dataset.depcur; depAmountInput.value = ''; renderDepCurrencyUI(); };
  });

  function setDepStep(s) {
    state.depStep = s;
    depAlert.innerHTML = '';
    [1, 2, 3].forEach((n) => {
      document.getElementById(`depStep${n}`).style.display = n === s ? 'block' : 'none';
      document.getElementById(`depPill${n}`).className = `dep-step-pill ${n === s ? 'active' : n < s ? 'done' : ''}`;
    });
    if (s === 2) {
      const mmk = getDepMmkEquivalent();
      const paidTxt = state.depCurrency === 'MMK' ? window.TCG.formatMmk(mmk) : `${depAmountInput.value} ${state.depCurrency} (≈ ${window.TCG.formatMmk(mmk)})`;
      document.getElementById('depSummaryAmount').textContent = `ငွေဖြည့်သွင်းမည့် ပမာဏ: ${paidTxt}`;
      const isVisa = state.depCurrency === 'USD';
      document.getElementById('depBankModeWrap').style.display = isVisa ? 'none' : 'block';
      document.getElementById('depVisaModeWrap').style.display = isVisa ? 'block' : 'none';
      document.getElementById('depStripeBtnWrap').style.display = (isVisa && state.stripeReady) ? 'block' : 'none';
      const list = banksForCurrency(state.depCurrency);
      state.depBankKey = list[0]?.key || null;
      if (!isVisa) renderDepBanks();
    }
    if (s === 3) {
      document.getElementById('depSlipFormWrap').style.display = 'block';
      document.getElementById('depReceiptWrap').style.display = 'none';
      const isVisa = state.depCurrency === 'USD';
      document.getElementById('depSlipFileWrap').style.display = isVisa ? 'none' : 'block';
      if (isVisa) {
        const refVal = document.getElementById('depVisaRef').value.trim() || `VISA-${Date.now().toString().slice(-6)}`;
        document.getElementById('depTxnInput').value = refVal;
        document.getElementById('depSenderInput').value = depVisaName.value.trim() || authedUser.name;
      } else {
        document.getElementById('depSenderInput').value = document.getElementById('depSenderInput').value || authedUser.name || '';
      }
    }
  }

  function renderDepBanks() {
    const list = banksForCurrency(state.depCurrency);
    const g = document.getElementById('depBankGrid');
    g.innerHTML = list.map((b) => `<button type="button" class="bank-tile ${b.key === state.depBankKey ? 'active' : ''}" data-bk="${b.key}"><div class="logo-frame-bank"><img src="${b.logo}" onerror="this.src='/assets/images/bank-${b.key}.svg'" alt="${b.name}" /></div><div style="min-width:0;"><div class="bank-name">${window.TCG.escapeHtml(b.name)}</div><div class="bank-meta">${b.currency || state.depCurrency}</div></div></button>`).join('');
    g.querySelectorAll('.bank-tile').forEach((btn) => (btn.onclick = () => { state.depBankKey = btn.dataset.bk; renderDepBanks(); }));
    const active = list.find((b) => b.key === state.depBankKey) || list[0];
    const amtTxt = state.depCurrency === 'THB' ? `${Number(depAmountInput.value || 0).toLocaleString()} THB` : window.TCG.formatMmk(getDepMmkEquivalent());
    renderBankingQrCard(document.getElementById('depQrCardWrap'), active, amtTxt, Number(depAmountInput.value || 0));
  }

  document.getElementById('depStripePayBtn').onclick = async () => {
    const btn = document.getElementById('depStripePayBtn');
    btn.disabled = true;
    try {
      const r = await (await fetch(window.TCG.api('/api/payments/visa-checkout'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ kind: 'deposit', amountUsd: Number(depAmountInput.value || 0), amountMmk: getDepMmkEquivalent(), description: `TIVO Wallet Top-Up (${window.TCG.formatMmk(getDepMmkEquivalent())})` }),
      })).json();
      if (r.ok && r.checkoutUrl) location.href = r.checkoutUrl;
      else depAlert.innerHTML = `<div class="alert alert-warning">${window.TCG.escapeHtml(r.error || 'Stripe unavailable')}</div>`;
    } finally { btn.disabled = false; }
  };

  document.getElementById('openDepositModalBtn').onclick = () => { depModal.classList.add('open'); document.body.style.overflow = 'hidden'; renderDepCurrencyUI(); setDepStep(1); };
  const closeDepModal = () => { depModal.classList.remove('open'); document.body.style.overflow = ''; };
  document.getElementById('closeDepositModalBtn').onclick = closeDepModal;
  depModal.onclick = (e) => { if (e.target === depModal) closeDepModal(); };

  document.getElementById('depNext1Btn').onclick = () => {
    const mmk = getDepMmkEquivalent();
    if (mmk < 10000 || mmk > 1000000) {
      depAlert.innerHTML = '<div class="alert alert-danger">ငွေဖြည့်ပမာဏသည် အနည်းဆုံး 10,000 MMK မှ အများဆုံး 1,000,000 MMK ညီမျှပမာဏအတွင်း ဖြစ်ရပါမည်။</div>';
      return;
    }
    setDepStep(2);
  };
  document.getElementById('depBack2Btn').onclick = () => setDepStep(1);
  document.getElementById('depNext2Btn').onclick = () => {
    if (state.depCurrency === 'USD') {
      const digits = depVisaNumber.value.replace(/\D/g, '');
      const cvv = document.getElementById('depVisaCvv').value.replace(/\D/g, '');
      if (!depVisaName.value.trim() || !window.TCG.luhnCheck(digits) || depVisaExp.value.length < 5 || cvv.length < 3) {
        depAlert.innerHTML = '<div class="alert alert-danger">Visa Card အချက်အလက် (အမည်၊ 16-digit ကတ်နံပါတ်အမှန်၊ MM/YY၊ CVV) ပြည့်စုံမှန်ကန်စွာ ထည့်ပါ။</div>';
        return;
      }
    }
    setDepStep(3);
  };
  document.getElementById('depBack3Btn').onclick = () => setDepStep(2);
  document.getElementById('depSlipInput').onchange = async (e) => {
    if (e.target.files?.[0]) state.depSlipBase64 = await window.TCG.fileToBase64(e.target.files[0]);
  };

  document.getElementById('submitDepositBtn').onclick = async () => {
    const btn = document.getElementById('submitDepositBtn');
    btn.disabled = true;
    depAlert.innerHTML = '';
    try {
      const isVisa = state.depCurrency === 'USD';
      const cardLast4 = isVisa ? depVisaNumber.value.replace(/\D/g, '').slice(-4) : '';
      const r = await (await fetch(window.TCG.api('/api/wallet/deposit'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          currency: state.depCurrency,
          paidAmount: Number(depAmountInput.value || 0),
          amountMmk: getDepMmkEquivalent(),
          bankKey: state.depBankKey,
          txnId: document.getElementById('depTxnInput').value,
          senderName: document.getElementById('depSenderInput').value,
          slipBase64: isVisa ? null : state.depSlipBase64,
          cardLast4,
        }),
      })).json();
      if (!r.ok) depAlert.innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(r.error)}</div>`;
      else {
        // Show Digital Banking Receipt right inside the sheet!
        document.getElementById('depSlipFormWrap').style.display = 'none';
        const rc = document.getElementById('depReceiptWrap');
        rc.style.display = 'block';
        rc.innerHTML = `
          <div class="banking-receipt-box">
            <div style="width:48px;height:48px;border-radius:50%;background:rgba(16,185,129,0.22);border:2px solid #10B981;color:#6EE7B7;display:inline-flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;margin-bottom:8px;">✓</div>
            <div style="font-size:16px;font-weight:900;color:#FFFFFF;">ဘဏ်ငွေဖြည့် ဘောက်ချာ လက်ခံရရှိပါပြီ</div>
            <div style="font-size:12px;color:#93C5FD;margin:4px 0 14px;">စစ်ဆေးအတည်ပြုပြီးသည်နှင့် သင့် TIVO Wallet ထဲ အလိုအလျောက် ဝင်ရောက်ပါမည်</div>
            <div style="text-align:left;background:rgba(7,12,23,0.65);border-radius:11px;padding:10px 14px;margin-bottom:14px;">
              <div class="receipt-row"><span>Reference ID</span><strong>${r.deposit.id}</strong></div>
              <div class="receipt-row"><span>ပေးချေမှုနည်းလမ်း</span><strong>${window.TCG.escapeHtml(r.deposit.bankName)}</strong></div>
              <div class="receipt-row"><span>ပေးချေပမာဏ</span><strong style="color:var(--price-color);">${window.TCG.escapeHtml(r.deposit.paidDisplay || window.TCG.formatMmk(r.deposit.amountMmk))}</strong></div>
              <div class="receipt-row"><span>Wallet ဝင်မည့်ငွေ</span><strong style="color:#6EE7B7;">${window.TCG.formatMmk(r.deposit.amountMmk)}</strong></div>
              <div class="receipt-row"><span>Txn ID</span><strong>${window.TCG.escapeHtml(r.deposit.txnId)}</strong></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><button type="button" class="btn btn-ghost" onclick="window.print()" style="min-height:44px;">ပြေစာသိမ်းမည်</button><button type="button" class="btn btn-primary" id="doneReceiptBtn" style="min-height:44px;">ပြီးစီး ✓</button></div>
          </div>`;
        document.getElementById('doneReceiptBtn').onclick = closeDepModal;
        window.TCG.showToast(`ငွေဖြည့်ဘောက်ချာ ${r.deposit.id} တင်သွင်းပြီးပါပြီ!`);
        depAmountInput.value = ''; document.getElementById('depTxnInput').value = ''; state.depSlipBase64 = null;
        loadWallet();
      }
    } finally { btn.disabled = false; }
  };

  // WALLET HISTORY MODAL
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
        ? deps.map((d) => `<div class="setting-row"><div><div style="font-size:13px;font-weight:800;">${d.id} • ${window.TCG.escapeHtml(d.paidDisplay || window.TCG.formatMmk(d.amountMmk))}</div><div style="font-size:11px;color:var(--text-secondary);">${window.TCG.escapeHtml(d.bankName)} • ${window.TCG.escapeHtml(d.txnId)}</div><div style="font-size:11px;color:#93C5FD;margin-top:2px;">${window.TCG.escapeHtml(d.statusNote)}</div></div><span class="status-badge status-${d.status}">${d.status}</span></div>`).join('')
        : '<div style="font-size:13px;color:var(--text-secondary);padding:20px 0;text-align:center;">ငွေဖြည့်ပြေစာ မှတ်တမ်း မရှိသေးပါ။</div>';
    }
  }
  document.getElementById('histTabLedger').onclick = () => { state.histTab = 'ledger'; renderWalletHistoryModal(); };
  document.getElementById('histTabDeposits').onclick = () => { state.histTab = 'deposits'; renderWalletHistoryModal(); };
  document.getElementById('openWalletHistoryBtn').onclick = async () => { await loadWallet(); renderWalletHistoryModal(); histModal.classList.add('open'); };
  document.getElementById('closeHistoryModalBtn').onclick = () => histModal.classList.remove('open');

  // SINGLE-LINE SEARCH BAR
  const searchInput = document.getElementById('storeSearchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  searchInput.oninput = () => {
    state.searchQuery = searchInput.value.trim().toLowerCase();
    clearSearchBtn.style.display = state.searchQuery ? 'inline-flex' : 'none';
    renderGamePillsAndEvent();
    renderPackages();
  };
  clearSearchBtn.onclick = () => { searchInput.value = ''; state.searchQuery = ''; clearSearchBtn.style.display = 'none'; renderGamePillsAndEvent(); renderPackages(); };

  // GAME SELECTOR PILLS + DYNAMIC GAME-SPECIFIC LIVING EVENT STAGE
  function renderGamePillsAndEvent() {
    const q = state.searchQuery;
    const filtered = !q
      ? state.games
      : state.games.filter((g) => {
          const gMatch = `${g.name} ${g.shortName} ${g.subtitle} ${g.currencyName}`.toLowerCase().includes(q);
          const pMatch = (g.packages || []).some((p) => `${p.title} ${p.amount}`.toLowerCase().includes(q));
          return gMatch || pMatch;
        });

    if (!filtered.length) {
      gamePillRow.innerHTML = '<div style="grid-column:1/-1;padding:12px;text-align:center;color:var(--text-secondary);">ရှာဖွေထားသော ဂိမ်း မတွေ့ပါ။</div>';
      gameEventStage.innerHTML = '';
      return;
    }
    if (!filtered.find((g) => g.key === state.selectedGame?.key)) state.selectedGame = filtered[0];

    gamePillRow.innerHTML = filtered.map((g) => `
      <button type="button" class="game-pill-btn ${state.selectedGame?.key === g.key ? 'active' : ''}" data-game="${g.key}">
        <img src="${g.logo}" alt="${window.TCG.escapeHtml(g.shortName)}" />
        <div style="min-width:0;">
          <div class="game-pill-name">${window.TCG.escapeHtml(g.shortName)}</div>
          <div class="game-pill-sub">${window.TCG.escapeHtml(g.currencyName)}</div>
        </div>
      </button>`).join('');

    gamePillRow.querySelectorAll('.game-pill-btn').forEach((b) => (b.onclick = () => {
      state.selectedGame = state.games.find((g) => g.key === b.dataset.game);
      renderGamePillsAndEvent();
      renderPackages();
    }));

    const g = state.selectedGame;
    const themeCls = g.key === 'pubg' ? 'theme-pubg' : g.key === 'freefire' ? 'theme-freefire' : 'theme-mlbb';
    gameEventStage.innerHTML = `
      <div class="game-event-stage ${themeCls}">
        ${g.eventPosterUrl ? `<img class="evt-bg-img" src="${window.TCG.escapeHtml(g.eventPosterUrl)}" alt="" />` : ''}
        <div class="evt-particles"></div>
        <div class="evt-content">
          <img class="evt-logo-lg" src="${g.logo}" alt="${window.TCG.escapeHtml(g.name)}" />
          <div style="min-width:0;">
            <div class="game-event-badge" style="margin-bottom:5px;"><span class="live-pulse-dot" style="width:6px;height:6px;"></span>${window.TCG.escapeHtml(g.eventTag || 'OFFICIAL EVENT')}</div>
            <div class="evt-title">${window.TCG.escapeHtml(g.eventTitle || g.name)}</div>
            <div class="evt-sub">${window.TCG.escapeHtml(g.eventSubtitle || g.subtitle)}</div>
          </div>
        </div>
      </div>`;
  }

  // PACKAGES -> CLICK OPENS DEDICATED CHECKOUT SCREEN
  function renderPackages() {
    const g = state.selectedGame;
    if (!g) return;
    document.getElementById('pkgSectionLabel').textContent = `${g.shortName} — ${g.currencyName} ဝယ်ယူရန်`;
    const q = state.searchQuery;
    const isGameMatch = q && `${g.name} ${g.shortName}`.toLowerCase().includes(q);
    const list = !q || isGameMatch
      ? g.packages
      : g.packages.filter((p) => `${p.title} ${p.amount} ${p.bonus}`.toLowerCase().includes(q));

    if (!list.length) {
      packageGrid.innerHTML = '<div style="grid-column:1/-1;padding:18px;text-align:center;color:var(--text-secondary);">ရှာဖွေထားသော Package မတွေ့ပါ။</div>';
      return;
    }

    packageGrid.innerHTML = list.map((p) => {
      const disc = Number(p.discountPct || 0);
      const fin = p.finalPriceMmk || p.priceMmk;
      return `
        <div class="pkg-tile" data-pkg="${p.id}">
          ${p.badge ? `<span class="pkg-tag ${p.badgeTone || 'blue'}">${window.TCG.escapeHtml(p.badge)}</span>` : ''}
          <div class="logo-frame-item"><img src="${p.icon}" alt="${window.TCG.escapeHtml(p.title)}" /></div>
          <div class="pkg-name">${window.TCG.escapeHtml(p.title)}</div>
          <div class="pkg-bonus">${window.TCG.escapeHtml(p.amount)}</div>
          ${disc > 0 ? `<div class="pkg-old-price">${window.TCG.formatMmk(p.priceMmk)}</div>` : ''}
          <div class="pkg-price">${window.TCG.formatMmk(fin)}</div>
          <div style="font-size:10px;color:var(--text-muted);">${window.TCG.formatThb(fin, state.rates.thbToMmk)}</div>
        </div>`;
    }).join('');
    packageGrid.querySelectorAll('.pkg-tile').forEach((c) => {
      c.onclick = () => openCheckoutScreen(g, g.packages.find((x) => x.id === c.dataset.pkg));
    });
  }

  // DEDICATED CHECKOUT SCREEN
  function openCheckoutScreen(game, pkg) {
    state.selectedGame = game;
    state.selectedPkg = pkg;
    state.quantity = 1;
    state.verifiedProfile = null;
    state.slipBase64 = null;
    showCkAlert('');

    document.getElementById('ckPkgIcon').src = pkg.icon;
    document.getElementById('ckTitle').textContent = `${game.shortName} — ${pkg.title}`;
    const unit = Number(pkg.finalPriceMmk || pkg.priceMmk || 0);
    document.getElementById('ckSub').textContent = `${window.TCG.formatMmk(unit)} • ${window.TCG.formatThb(unit, state.rates.thbToMmk)} • ${window.TCG.formatUsd(unit, state.rates.usdToMmk)}`;

    document.getElementById('serverIdWrap').style.display = game.requiresServerId ? 'block' : 'none';
    gameIdInput.placeholder = game.idPlaceholder || '123456789';

    const u = window.TCG.getUser();
    if (game.key === 'mlbb') { gameIdInput.value = u.mlbbId || ''; serverIdInput.value = u.mlbbServer || ''; }
    else if (game.key === 'pubg') { gameIdInput.value = u.pubgId || ''; serverIdInput.value = ''; }
    else { gameIdInput.value = u.ffId || ''; serverIdInput.value = ''; }

    playerPreviewWrap.style.display = 'none';
    document.getElementById('idVerifyPill').className = 'verified-pill idle';
    document.getElementById('idVerifyText').textContent = 'Player ID နှင့် Server ID ထည့်လိုက်သည်နှင့် အကောင့်အမည်နှင့် ပုံပေါ်လာပါမည်';

    setQuantity(1);
    setPayMode('wallet');
    setCkCurrency('MMK');
    checkoutOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';

    if (gameIdInput.value.trim().length >= 5 && (!game.requiresServerId || serverIdInput.value.trim().length >= 3)) runVerifyId();
  }

  function closeCheckoutScreen() { checkoutOverlay.classList.remove('open'); document.body.style.overflow = ''; }
  document.getElementById('closeCheckoutBtn').onclick = closeCheckoutScreen;
  checkoutOverlay.onclick = (e) => { if (e.target === checkoutOverlay) closeCheckoutScreen(); };

  function computeMultipliedLabel(pkg, qty) {
    if (!pkg) return '';
    const m = String(pkg.title).match(/^([\d,]+)\s+(.+)$/);
    if (m && qty > 1) {
      const baseNum = Number(m[1].replace(/,/g, ''));
      if (!isNaN(baseNum) && baseNum > 0) return `${(baseNum * qty).toLocaleString('en-US')} ${m[2]} (${pkg.title} × ${qty})`;
    }
    return qty > 1 ? `${pkg.title} × ${qty}` : pkg.title;
  }

  function setQuantity(q) {
    state.quantity = Math.min(20, Math.max(1, Number(q) || 1));
    document.getElementById('qtyValueText').textContent = state.quantity;
    document.querySelectorAll('.qty-preset').forEach((b) => {
      b.className = Number(b.dataset.q) === state.quantity ? 'btn btn-primary btn-sm qty-preset' : 'btn btn-ghost btn-sm qty-preset';
    });
    updateCheckoutSummary();
  }
  document.getElementById('qtyMinusBtn').onclick = () => setQuantity(state.quantity - 1);
  document.getElementById('qtyPlusBtn').onclick = () => setQuantity(state.quantity + 1);
  document.querySelectorAll('.qty-preset').forEach((b) => (b.onclick = () => setQuantity(b.dataset.q)));

  function updateCheckoutSummary() {
    if (!state.selectedPkg || !state.selectedGame) return;
    const unit = Number(state.selectedPkg.finalPriceMmk || state.selectedPkg.priceMmk || 0);
    const total = unit * state.quantity;
    const label = computeMultipliedLabel(state.selectedPkg, state.quantity);
    document.getElementById('qtyTotalSummary').textContent = `${label} — ${window.TCG.formatMmk(total)}`;
    document.getElementById('qtyMultiCurSub').textContent = `ထိုင်းဘတ်: ${window.TCG.formatThb(total, state.rates.thbToMmk)} (Krungthai) • Visa: ${window.TCG.formatUsd(total, state.rates.usdToMmk)}`;
    document.getElementById('ckWalletNow').textContent = window.TCG.formatMmk(state.walletBalance);
    document.getElementById('ckWalletCost').textContent = window.TCG.formatMmk(total);
    const after = state.walletBalance - total;
    const afterEl = document.getElementById('ckWalletAfter');
    afterEl.textContent = after >= 0 ? window.TCG.formatMmk(after) : `ငွေမလုံလောက်ပါ (လိုငွေ ${window.TCG.formatMmk(Math.abs(after))})`;
    afterEl.style.color = after >= 0 ? '#6EE7B7' : '#FCA5A5';
    renderCkBankQr();
  }

  function setPayMode(mode) {
    state.payMethod = mode;
    document.getElementById('payModeWalletBtn').className = mode === 'wallet' ? 'btn btn-primary' : 'btn btn-ghost';
    document.getElementById('payModeBankBtn').className = mode === 'bank' ? 'btn btn-primary' : 'btn btn-ghost';
    document.getElementById('walletPayBox').style.display = mode === 'wallet' ? 'block' : 'none';
    document.getElementById('bankPayBox').style.display = mode === 'bank' ? 'block' : 'none';
  }
  document.getElementById('payModeWalletBtn').onclick = () => setPayMode('wallet');
  document.getElementById('payModeBankBtn').onclick = () => setPayMode('bank');

  function setCkCurrency(cur) {
    state.ckCurrency = cur;
    document.querySelectorAll('[data-ckcur]').forEach((b) => b.classList.toggle('active', b.dataset.ckcur === cur));
    const list = banksForCurrency(cur);
    state.ckBankKey = list[0]?.key || null;
    const isVisa = cur === 'USD';
    document.getElementById('ckVisaFields').style.display = isVisa ? 'block' : 'none';
    document.getElementById('ckSlipRow').style.display = isVisa ? 'none' : 'block';
    renderCkBanks();
  }
  document.querySelectorAll('[data-ckcur]').forEach((b) => (b.onclick = () => setCkCurrency(b.dataset.ckcur)));

  function renderCkBanks() {
    const list = banksForCurrency(state.ckCurrency);
    const g = document.getElementById('ckBankGrid');
    g.innerHTML = list.map((b) => `<button type="button" class="bank-tile ${b.key === state.ckBankKey ? 'active' : ''}" data-bk="${b.key}"><div class="logo-frame-bank"><img src="${b.logo}" onerror="this.src='/assets/images/bank-${b.key}.svg'" alt="${b.name}" /></div><div style="min-width:0;"><div class="bank-name">${window.TCG.escapeHtml(b.name)}</div><div class="bank-meta">${b.currency || state.ckCurrency}</div></div></button>`).join('');
    g.querySelectorAll('.bank-tile').forEach((btn) => (btn.onclick = () => { state.ckBankKey = btn.dataset.bk; renderCkBanks(); }));
    renderCkBankQr();
  }

  function renderCkBankQr() {
    const wrap = document.getElementById('ckQrCardWrap');
    if (!wrap || !state.selectedPkg) return;
    if (state.ckCurrency === 'USD') { wrap.innerHTML = ''; return; }
    const list = banksForCurrency(state.ckCurrency);
    const b = list.find((x) => x.key === state.ckBankKey) || list[0];
    if (!b) return;
    const totalMmk = Number(state.selectedPkg.finalPriceMmk || state.selectedPkg.priceMmk || 0) * state.quantity;
    const payNow = state.ckCurrency === 'THB' ? window.TCG.formatThb(totalMmk, state.rates.thbToMmk) : window.TCG.formatMmk(totalMmk);
    const rawNum = state.ckCurrency === 'THB' ? Number((totalMmk / state.rates.thbToMmk).toFixed(2)) : totalMmk;
    renderBankingQrCard(wrap, b, payNow, rawNum);
  }

  // LIVE ID VERIFICATION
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
              <div style="font-size:12px;color:#93C5FD;">${window.TCG.escapeHtml(d.profile.gameName)} • ID: <strong>${window.TCG.escapeHtml(d.profile.gameId)}</strong>${d.profile.serverId ? ` (${window.TCG.escapeHtml(d.profile.serverId)})` : ''}</div>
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
    if (gid.length >= 6 && (!state.selectedGame?.requiresServerId || sid.length >= 4)) verifyTimer = setTimeout(runVerifyId, 600);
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
    showCkAlert('');
    try {
      const isVisaDirect = state.payMethod === 'bank' && state.ckCurrency === 'USD';
      let cardLast4 = '';
      if (isVisaDirect) {
        const digits = ckVisaNumber.value.replace(/\D/g, '');
        const cvv = document.getElementById('ckVisaCvv').value.replace(/\D/g, '');
        if (!window.TCG.luhnCheck(digits) || ckVisaExp.value.length < 5 || cvv.length < 3) {
          showCkAlert('Visa Card နံပါတ်အမှန် (16 digits)၊ Expiry (MM/YY) နှင့် CVV မှန်ကန်စွာ ထည့်ပါ။', 'danger');
          return;
        }
        cardLast4 = digits.slice(-4);
        if (!document.getElementById('txnIdInput').value.trim()) {
          document.getElementById('txnIdInput').value = `VISA-${Date.now().toString().slice(-6)}`;
        }
      }

      const res = await (await fetch(window.TCG.api('/api/orders'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          payMethod: state.payMethod,
          currency: state.payMethod === 'wallet' ? 'MMK' : state.ckCurrency,
          quantity: state.quantity,
          gameKey: state.selectedGame.key,
          gameId: gameIdInput.value,
          serverId: serverIdInput.value,
          packageId: state.selectedPkg?.id,
          bankKey: state.ckBankKey,
          txnId: document.getElementById('txnIdInput').value,
          senderName: document.getElementById('senderNameInput').value || authedUser.name,
          slipBase64: isVisaDirect ? null : state.slipBase64,
          cardLast4,
        }),
      })).json();
      if (!res.ok) showCkAlert(res.error, 'danger');
      else {
        closeCheckoutScreen();
        showAlert(`အော်ဒါ ${res.order.id} တင်သွင်းပြီးပါပြီ!`, 'success');
        window.TCG.showToast(`အော်ဒါ ${res.order.id} အောင်မြင်ပါသည်!`);
        document.getElementById('txnIdInput').value = '';
        state.slipBase64 = null;
        loadOrders();
        loadWallet();
      }
    } finally { btn.disabled = false; }
  };

  async function loadOrders(oid = '') {
    const qs = oid ? `orderId=${encodeURIComponent(oid)}` : '';
    const d = await (await fetch(window.TCG.api(`/api/orders/track${qs ? `?${qs}` : ''}`), { headers: window.TCG.authHeaders() })).json();
    const w = document.getElementById('orderHistoryWrap');
    w.innerHTML = d.orders?.length
      ? `<div class="table-scroll"><table><thead><tr><th>Order</th><th>Game/ID</th><th>Package</th><th>ပေးချေမှု</th><th>Status</th><th>မှတ်ချက်</th></tr></thead><tbody>${d.orders.map((o) => `<tr><td><strong>${o.id}</strong></td><td>${o.gameName} (${o.gameId})</td><td>${window.TCG.escapeHtml(o.packageTitle)}</td><td><strong>${window.TCG.escapeHtml(o.paidDisplay || window.TCG.formatMmk(o.priceMmk))}</strong><br><small style="color:var(--text-secondary);">${window.TCG.escapeHtml(o.bankName)}</small></td><td><span class="status-badge status-${o.status}">${o.status}</span></td><td style="font-size:12px;">${window.TCG.escapeHtml(o.statusNote)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div style="font-size:12.5px;color:var(--text-muted);">အော်ဒါမှတ်တမ်း မရှိသေးပါ။</div>';
  }
  document.getElementById('trackOrderBtn').onclick = () => loadOrders(document.getElementById('trackOrderInput').value.trim());
  socket.on('order:updated', () => loadOrders());

  loadWallet();
  renderGamePillsAndEvent();
  if (state.games.length) renderPackages();
  loadOrders();
})();
