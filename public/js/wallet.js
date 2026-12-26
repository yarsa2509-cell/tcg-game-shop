(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;
  const socket = io(window.TCG_API_BASE || undefined);
  const esc = (s) => window.TCG.escapeHtml(s);
  const fmtMmk = (n) => Number(n || 0).toLocaleString();

  let boot = null;
  let depCurrency = 'MMK';
  let depBankKey = 'kbzpay';
  let depSlipB64 = null;
  let walletBal = Number(user.walletBalanceMmk || 0);
  let histTab = 'all';
  let histCache = { deposits: [], history: [], orders: [] };

  const getRates = () => boot?.exchangeRates || { thbToMmk: 130, usdToMmk: 4500 };

  function updateCardUI(bal) {
    walletBal = Number(bal || 0);
    const valEl = document.getElementById('walletBalanceVal');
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
  }
  updateCardUI(walletBal);

  function updateDepHint() {
    const amt = Number(document.getElementById('depAmount').value) || 0;
    const r = getRates();
    const lbl = document.getElementById('depAmountLabel');
    const hint = document.getElementById('depConvertedHint');
    lbl.textContent = `ငွေဖြည့်ပမာဏ (${depCurrency})`;
    if (depCurrency === 'THB') hint.textContent = `TIVO Card ထဲ ဝင်မည့်ပမာဏ ≈ ${fmtMmk(Math.round(amt * r.thbToMmk))} MMK`;
    else if (depCurrency === 'USD') hint.textContent = `TIVO Card ထဲ ဝင်မည့်ပမာဏ ≈ ${fmtMmk(Math.round(amt * r.usdToMmk))} MMK`;
    else hint.textContent = `TIVO Card ထဲ ဝင်မည့်ပမာဏ: ${fmtMmk(amt)} MMK`;
  }

  function isBankOpen(b) {
    if (!b) return false;
    if (boot?.paymentConfig && boot.paymentConfig.allBanksEnabled === false) return false;
    return b.enabled !== false;
  }

  function renderBanks() {
    const banks = (boot?.banks || []).filter((b) => (b.currency || 'MMK') === depCurrency);
    const listEl = document.getElementById('depBankList');
    const detailEl = document.getElementById('depBankDetailBox');
    const subBtn = document.getElementById('submitDepositBtn');
    if (!banks.length) { listEl.innerHTML = ''; detailEl.innerHTML = ''; return; }
    if (!banks.some((b) => b.key === depBankKey)) depBankKey = (banks.find((b) => isBankOpen(b)) || banks[0]).key;
    listEl.innerHTML = banks.map((b) => {
      const open = isBankOpen(b);
      return `<button type="button" class="bank-pick-btn ${b.key === depBankKey ? 'active' : ''} ${open ? '' : 'bank-disabled'}" data-bk="${esc(b.key)}">
        <img src="${esc(b.logo)}" alt="${esc(b.name)}" />
        <span>${esc(b.name)}${open ? '' : '<small class="bank-closed-tag">လောလောဆယ် မရသေးပါ</small>'}</span>
      </button>`;
    }).join('');
    listEl.querySelectorAll('.bank-pick-btn').forEach((btn) => {
      btn.onclick = () => { depBankKey = btn.dataset.bk; renderBanks(); };
    });
    const sel = banks.find((b) => b.key === depBankKey) || banks[0];
    const open = isBankOpen(sel);
    if (!open) {
      if (subBtn) subBtn.disabled = true;
      detailEl.innerHTML = `
        <div class="alert alert-danger" style="margin:0;">
          <strong>${esc(sel.name)} — လောလောဆယ် မရသေးပါ</strong><br/>
          <span style="font-size:12px;">${boot?.paymentConfig?.allBanksEnabled === false ? 'ဘဏ်ငွေပေးချေမှုစနစ်ကို ယာယီပိတ်ထားပါသည်။' : 'ဤဘဏ်ဖြင့် ငွေဖြည့်ခြင်းကို ယာယီပိတ်ထားပါသည်။ တခြားဖွင့်ထားသောဘဏ်ကို ရွေးချယ်အသုံးပြုနိုင်ပါသည်။'}</span>
        </div>`;
      return;
    }
    if (subBtn) subBtn.disabled = false;
    detailEl.innerHTML = `
      <div class="bank-detail-card">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
          <img src="${esc(sel.logo)}" style="width:36px;height:36px;border-radius:9px;object-fit:cover;" alt="" />
          <div>
            <div style="font-size:14px;font-weight:900;">${esc(sel.name)}</div>
            <div style="font-size:12px;color:var(--text-secondary);">${esc(sel.accountName || '')}</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;border-radius:10px;background:var(--bg-surface);border:1px solid var(--border);">
          <strong style="font-size:14px;letter-spacing:0.04em;">${esc(sel.accountNumber || '-')}</strong>
          <button type="button" class="btn btn-primary btn-sm" id="copyDepAccBtn">Copy</button>
        </div>
        ${sel.qrUrl || sel.qrImage ? `<div style="margin-top:10px;text-align:center;"><img src="${esc(sel.qrUrl || sel.qrImage)}" style="max-width:190px;border-radius:10px;background:#FFF;padding:5px;border:1px solid var(--border);" alt="QR" /></div>` : ''}
      </div>`;
    document.getElementById('copyDepAccBtn')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(sel.accountNumber || '');
      window.TCG.showToast('Account Number Copy ကူးပြီးပါပြီ');
    });
  }

  function renderHistory() {
    const wrap = document.getElementById('walletHistoryWrap');
    const items = [];
    const labelMap = { DELIVERED: 'အောင်မြင်သည် ✓', PENDING_VERIFICATION: 'စစ်ဆေးနေသည်', FLAGGED_SUSPICIOUS: 'စစ်ဆေးနေသည်', REJECTED: 'ပယ်ချခံရသည်' };
    if (histTab === 'all' || histTab === 'orders') {
      (histCache.orders || []).forEach((o) => items.push({
        ts: new Date(o.createdAt).getTime(),
        html: `<div style="padding:10px 12px;border-radius:11px;background:var(--bg-card);border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
            <strong>${esc(o.id)} • ${esc(o.gameName)}</strong>
            <div style="display:flex;align-items:center;gap:6px;"><span class="status-pill ${o.status === 'DELIVERED' ? 'pill-green' : o.status === 'REJECTED' || o.status === 'FLAGGED_SUSPICIOUS' ? 'pill-red' : 'pill-amber'}">${labelMap[o.status] || esc(o.status)}</span><button type="button" class="btn btn-ghost btn-sm wh-del-ord" data-id="${esc(o.id)}" style="padding:3px 7px;font-size:11px;color:var(--danger);">ဖျက်</button></div>
          </div>
          <div style="font-size:12.5px;font-weight:800;margin-top:3px;">${esc(o.packageTitle)} • ${esc(o.paidDisplay || `${fmtMmk(o.priceMmk)} MMK`)}</div>
          <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">ID: ${esc(o.gameId)}${o.serverId ? ` (${esc(o.serverId)})` : ''} • ${window.TCG.timeAgo(o.createdAt)}</div>
        </div>`,
      }));
    }
    if (histTab === 'all' || histTab === 'deposits') {
      (histCache.deposits || []).forEach((d) => items.push({
        ts: new Date(d.createdAt).getTime(),
        html: `<div style="padding:10px 12px;border-radius:11px;background:var(--bg-card);border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
            <strong>${esc(d.id)} • ${esc(d.paidDisplay)}</strong>
            <div style="display:flex;align-items:center;gap:6px;"><span class="status-pill ${d.status === 'APPROVED' ? 'pill-green' : d.status === 'REJECTED' || d.status === 'FLAGGED_SUSPICIOUS' ? 'pill-red' : 'pill-amber'}">${esc(d.status)}</span><button type="button" class="btn btn-ghost btn-sm wh-del-dep" data-id="${esc(d.id)}" style="padding:3px 7px;font-size:11px;color:var(--danger);">ဖျက်</button></div>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${esc(d.bankName || '')} • ${esc(d.statusNote || '')}</div>
        </div>`,
      }));
    }
    if (histTab === 'all' || histTab === 'ledger') {
      (histCache.history || []).forEach((h) => items.push({
        ts: new Date(h.createdAt).getTime(),
        html: `<div style="padding:10px 12px;border-radius:11px;background:var(--bg-card);border:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div><div style="font-size:12.5px;font-weight:800;">${esc(h.note)}</div><div style="font-size:11px;color:var(--text-muted);">${window.TCG.timeAgo(h.createdAt)}</div></div>
          <strong style="color:${h.type === 'CREDIT' ? 'var(--success)' : 'var(--danger)'};white-space:nowrap;">${h.type === 'CREDIT' ? '+' : '-'}${fmtMmk(h.amountMmk)} MMK</strong>
        </div>`,
      }));
    }
    items.sort((a, b) => b.ts - a.ts);
    wrap.innerHTML = items.length ? items.map((x) => x.html).join('') : '<div style="text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">မှတ်တမ်း မရှိသေးပါ။</div>';
    wrap.querySelectorAll('.wh-del-ord').forEach((btn) => {
      btn.onclick = async () => {
        if (!(await window.TCG.confirmDialog({ title: 'အော်ဒါမှတ်တမ်း ဖျက်မည်', message: 'ဤအော်ဒါမှတ်တမ်းကို ဖျက်မည်လား?', confirmText: 'ဖျက်မည်', cancelText: 'မလုပ်တော့', danger: true }))) return;
        await fetch(window.TCG.api(`/api/orders/${btn.dataset.id}`), { method: 'DELETE', headers: window.TCG.authHeaders() });
        window.TCG.showToast('မှတ်တမ်း ဖျက်ပြီးပါပြီ');
        loadAll();
      };
    });
    wrap.querySelectorAll('.wh-del-dep').forEach((btn) => {
      btn.onclick = async () => {
        if (!(await window.TCG.confirmDialog({ title: 'ငွေဖြည့်မှတ်တမ်း ဖျက်မည်', message: 'ဤငွေဖြည့်မှတ်တမ်းကို ဖျက်မည်လား?', confirmText: 'ဖျက်မည်', cancelText: 'မလုပ်တော့', danger: true }))) return;
        await fetch(window.TCG.api(`/api/wallet/deposits/${btn.dataset.id}`), { method: 'DELETE', headers: window.TCG.authHeaders() });
        window.TCG.showToast('မှတ်တမ်း ဖျက်ပြီးပါပြီ');
        loadAll();
      };
    });
  }

  async function loadAll() {
    const [bRes, wsRes, ordRes] = await Promise.all([
      fetch(window.TCG.api('/api/bootstrap')).then((r) => r.json()).catch(() => ({})),
      fetch(window.TCG.api('/api/wallet/summary'), { headers: window.TCG.authHeaders() }).then((r) => r.json()).catch(() => ({})),
      fetch(window.TCG.api('/api/orders/track'), { headers: window.TCG.authHeaders() }).then((r) => r.json()).catch(() => ({})),
    ]);
    boot = bRes;
    if (wsRes.ok) {
      updateCardUI(wsRes.balanceMmk);
      histCache.deposits = wsRes.deposits || [];
      histCache.history = wsRes.history || [];
    }
    histCache.orders = ordRes.orders || [];
    updateDepHint();
    renderBanks();
    renderHistory();
    const wSoc = document.getElementById('walletSocialSection');
    if (wSoc && boot?.socialUrls && window.TCG.renderSocialLogos(document.getElementById('walletSocialWrap'), boot.socialUrls, boot.socialLogos || {})) wSoc.style.display = 'block';
  }

  document.querySelectorAll('#depCurTabs [data-dep-cur]').forEach((btn) => {
    btn.onclick = () => {
      depCurrency = btn.dataset.depCur;
      document.getElementById('depCurrency').value = depCurrency;
      document.querySelectorAll('#depCurTabs [data-dep-cur]').forEach((x) => x.classList.toggle('active', x === btn));
      document.getElementById('depAmount').value = depCurrency === 'MMK' ? 20000 : depCurrency === 'THB' ? 200 : 10;
      updateDepHint();
      renderBanks();
    };
  });
  document.getElementById('depAmount').oninput = updateDepHint;
  document.getElementById('depSlip').onchange = async (e) => { if (e.target.files?.[0]) depSlipB64 = await window.TCG.fileToBase64(e.target.files[0]); };

  document.getElementById('submitDepositBtn').onclick = async () => {
    const btn = document.getElementById('submitDepositBtn');
    const al = document.getElementById('depAlert');
    al.innerHTML = '';
    const amount = Number(document.getElementById('depAmount').value) || 0;
    const txnId = document.getElementById('depTxn').value.trim();
    const senderName = document.getElementById('depSender').value.trim() || user.name;
    if (amount <= 0) { al.innerHTML = '<div class="alert alert-danger">ငွေပမာဏ မှန်ကန်စွာ ထည့်ပါ။</div>'; return; }
    if (!txnId || !depSlipB64) { al.innerHTML = '<div class="alert alert-danger">Transaction ID နှင့် ငွေလွှဲပြေစာ (Slip) ထည့်ပါ။</div>'; return; }
    btn.disabled = true; btn.textContent = 'စစ်ဆေးနေသည်...';
    try {
      const d = await (await fetch(window.TCG.api('/api/wallet/deposit'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ amount, currency: depCurrency, bankKey: depBankKey, txnId, senderName, slipBase64: depSlipB64 }),
      })).json();
      if (!d.ok) { al.innerHTML = `<div class="alert alert-danger">${esc(d.error || 'Error')}</div>`; return; }
      al.innerHTML = `<div class="alert alert-success">${esc(d.message || 'ငွေဖြည့်ပြေစာ တင်ပြီးပါပြီ!')}</div>`;
      document.getElementById('depTxn').value = '';
      document.getElementById('depSlip').value = '';
      depSlipB64 = null;
      window.TCG.showToast('ငွေဖြည့်ပြေစာ ပေးပို့ပြီးပါပြီ!');
      loadAll();
    } finally {
      btn.disabled = false; btn.textContent = 'ငွေဖြည့်ပြေစာ တင်မည်';
    }
  };

  document.querySelectorAll('#walHistTabs [data-htab]').forEach((b) => {
    b.onclick = () => {
      histTab = b.dataset.htab;
      document.querySelectorAll('#walHistTabs [data-htab]').forEach((x) => x.classList.toggle('active', x === b));
      renderHistory();
    };
  });

  socket.on('social:updated', (p) => { const wSoc = document.getElementById('walletSocialSection'); if (wSoc && p?.socialUrls) { wSoc.style.display = window.TCG.renderSocialLogos(document.getElementById('walletSocialWrap'), p.socialUrls, p.socialLogos || {}) ? 'block' : 'none'; } else loadAll(); });
  socket.on('banks:updated', (p) => { if (boot) { if (p?.banks) boot.banks = p.banks; if (p?.paymentConfig) boot.paymentConfig = p.paymentConfig; renderBanks(); } });
  socket.on('wallet:updated', ({ userId, balanceMmk }) => {
    if (userId === user.userId && typeof balanceMmk === 'number') { updateCardUI(balanceMmk); loadAll(); }
  });
  await loadAll();
})();
