(function () {
  'use strict';
  const T = window.TIVO;
  let games = [], banks = [], activeCat = 'all', selGame = null, selPkg = null, payMethod = 'wallet', slipB64 = '';

  function renderGames() {
    const q = (document.getElementById('storeSearchInp')?.value || '').trim().toLowerCase();
    const box = document.getElementById('storeGamesGrid');
    const list = games.filter((g) => {
      if (activeCat !== 'all' && g.category !== activeCat) return false;
      if (q && !g.name.toLowerCase().includes(q) && !(g.packages || []).some((p) => p.title.toLowerCase().includes(q))) return false;
      return true;
    });
    box.innerHTML = list.length ? list.map((g) => `<div class="card" style="margin:0;background:var(--card);">
      <div class="card-head" style="margin-bottom:8px;">
        <strong style="font-size:14.5px;">${T.esc(g.name)}</strong>
        <span class="pill pill-blue">${T.esc(g.badge || g.category)}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${(g.packages || []).map((p) => `<button type="button" class="btn btn-sm ord-pick" data-gid="${T.esc(g.id)}" data-pid="${T.esc(p.id)}" style="justify-content:space-between;width:100%;">
          <span>${T.esc(p.title)}</span>
          <strong style="color:var(--cyan);">${Number(p.priceMmk).toLocaleString()} MMK</strong>
        </button>`).join('')}
      </div>
    </div>`).join('') : '<div style="color:var(--sub);font-size:13px;">ရှာဖွေထားသော Package မတွေ့ပါ။</div>';

    box.querySelectorAll('.ord-pick').forEach((b) => {
      b.onclick = () => {
        if (!T.getToken()) return T.toast('ဝယ်ယူရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ', false);
        selGame = games.find((x) => x.id === b.dataset.gid);
        selPkg = selGame?.packages?.find((x) => x.id === b.dataset.pid);
        if (!selGame || !selPkg) return;
        document.getElementById('ordGameName').textContent = selGame.name;
        document.getElementById('ordPkgSub').textContent = `${selPkg.title} — ${Number(selPkg.priceMmk).toLocaleString()} MMK`;
        document.getElementById('ordBankSel').innerHTML = banks.map((bk) => `<option value="${T.esc(bk.name)}">${T.esc(bk.name)} — ${T.esc(bk.accountNumber)} (${T.esc(bk.accountName)})</option>`).join('');
        document.getElementById('orderModal').classList.add('open');
      };
    });
  }

  document.querySelectorAll('#storeCatChips .chip').forEach((c) => {
    c.onclick = () => {
      activeCat = c.dataset.cat;
      document.querySelectorAll('#storeCatChips .chip').forEach((x) => x.classList.toggle('active', x === c));
      renderGames();
    };
  });
  document.getElementById('storeSearchInp').oninput = renderGames;
  document.getElementById('ordCloseBtn').onclick = () => document.getElementById('orderModal').classList.remove('open');
  document.querySelectorAll('[data-ordpay]').forEach((b) => {
    b.onclick = () => {
      payMethod = b.dataset.ordpay;
      document.querySelectorAll('[data-ordpay]').forEach((x) => x.classList.toggle('active', x === b));
      document.getElementById('ordBankBox').style.display = payMethod === 'bank' ? 'block' : 'none';
    };
  });
  document.getElementById('ordSlipFile').onchange = (e) => {
    const f = e.target.files?.[0]; if (!f) { slipB64 = ''; return; }
    const r = new FileReader(); r.onload = () => { slipB64 = String(r.result || ''); }; r.readAsDataURL(f);
  };
  document.getElementById('ordConfirmBtn').onclick = async () => {
    const btn = document.getElementById('ordConfirmBtn');
    btn.disabled = true; btn.textContent = 'တင်သွင်းနေသည်...';
    try {
      const d = await (await fetch(T.api('/api/orders'), {
        method: 'POST', headers: T.authHeaders(),
        body: JSON.stringify({
          gameId: selGame.id, packageId: selPkg.id,
          playerId: document.getElementById('ordPlayerId').value.trim(),
          serverId: document.getElementById('ordServerId').value.trim(),
          paymentMethod: payMethod,
          bankName: document.getElementById('ordBankSel').value,
          txId: document.getElementById('ordTxId').value.trim(),
          slipBase64: slipB64,
        }),
      })).json();
      if (d.ok) { T.toast('အော်ဒါ တင်သွင်းပြီးပါပြီ'); document.getElementById('orderModal').classList.remove('open'); }
      else T.toast(d.error || 'Error', false);
    } finally { btn.disabled = false; btn.textContent = 'အော်ဒါ အတည်ပြုမည်'; }
  };

  fetch(T.api('/api/store/catalog'), { cache: 'no-store' }).then((r) => r.json()).then((d) => {
    if (d.ok) { games = d.games || []; banks = d.banks || []; renderGames(); }
  });
})();
