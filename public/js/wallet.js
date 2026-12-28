(function () {
  'use strict';
  const T = window.TIVO;
  let slipB64 = '';

  async function loadWallet() {
    const cat = await (await fetch(T.api('/api/store/catalog'))).json();
    if (cat.ok) {
      document.getElementById('depBankSel').innerHTML = (cat.banks || []).map((b) => `<option value="${T.esc(b.name)}">${T.esc(b.name)} — ${T.esc(b.accountNumber)} (${T.esc(b.accountName)})</option>`).join('');
    }
    if (!T.getToken()) { document.getElementById('wHistoryWrap').innerHTML = '<a href="/auth.html" class="btn btn-primary btn-sm">အကောင့်ဝင်ရန်</a>'; return; }
    const d = await (await fetch(T.api('/api/wallet/history'), { headers: T.authHeaders(), cache: 'no-store' })).json();
    if (!d.ok) return;
    document.getElementById('wBalanceVal').textContent = `${Number(d.walletBalanceMmk || 0).toLocaleString()} MMK`;
    const rows = [
      ...(d.deposits || []).map((x) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><div><strong>Deposit: ${Number(x.amountMmk).toLocaleString()} MMK</strong><div style="font-size:11.5px;color:var(--sub);">${T.esc(x.bankName)} • TX: ${T.esc(x.txId)}</div></div><span class="pill ${x.status === 'APPROVED' ? 'pill-green' : x.status === 'REJECTED' ? 'pill-red' : 'pill-amber'}">${T.esc(x.status)}</span></div>`),
      ...(d.orders || []).map((x) => `<div style="padding:10px;border-radius:11px;background:var(--card);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;"><div><strong>Order: ${T.esc(x.gameName)} — ${T.esc(x.packageTitle)}</strong><div style="font-size:11.5px;color:var(--sub);">ID: ${T.esc(x.playerId)} • ${Number(x.priceMmk).toLocaleString()} MMK</div></div><span class="pill ${x.status === 'COMPLETED' ? 'pill-green' : x.status === 'REJECTED' ? 'pill-red' : 'pill-blue'}">${T.esc(x.status)}</span></div>`),
    ];
    document.getElementById('wHistoryWrap').innerHTML = rows.length ? rows.join('') : '<div style="color:var(--sub);font-size:12.5px;">မှတ်တမ်း မရှိသေးပါ။</div>';
  }

  document.getElementById('depSlipFile').onchange = (e) => {
    const f = e.target.files?.[0]; if (!f) { slipB64 = ''; return; }
    const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f);
  };
  document.getElementById('depSubmitBtn').onclick = async () => {
    if (!T.getToken()) return T.toast('အကောင့် အရင်ဝင်ပါ', false);
    const btn = document.getElementById('depSubmitBtn');
    btn.disabled = true; btn.textContent = 'တင်သွင်းနေသည်...';
    try {
      const d = await (await fetch(T.api('/api/wallet/deposit'), {
        method: 'POST', headers: T.authHeaders(),
        body: JSON.stringify({
          bankName: document.getElementById('depBankSel').value,
          amountMmk: Number(document.getElementById('depAmountInp').value || 0),
          txId: document.getElementById('depTxInp').value.trim(),
          slipBase64: slipB64,
        }),
      })).json();
      if (d.ok) { T.toast('ငွေဖြည့်လွှာ တင်သွင်းပြီးပါပြီ — Admin စစ်ဆေးအတည်ပြုပေးပါမည်'); document.getElementById('depTxInp').value = ''; loadWallet(); }
      else T.toast(d.error || 'Error', false);
    } finally { btn.disabled = false; btn.textContent = 'ငွေဖြည့်လွှာ တင်သွင်းမည်'; }
  };
  loadWallet();
})();
