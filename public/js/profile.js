(function () {
  'use strict';
  const T = window.TIVO;
  async function load() {
    if (!T.getToken()) return;
    const d = await (await fetch(T.api('/api/auth/me'), { headers: T.authHeaders(), cache: 'no-store' })).json();
    if (!d.ok || !d.user) return;
    const u = d.user;
    document.getElementById('profName').textContent = u.name;
    document.getElementById('profMeta').textContent = `${u.userId} • ${u.email} • Wallet: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK`;
    document.getElementById('profBadge').innerHTML = u.verified ? '<span class="pill pill-blue">Verified</span>' : '';
    document.getElementById('profLoginLink').style.display = 'none';
    document.getElementById('profLogoutBtn').style.display = 'inline-flex';
  }
  document.getElementById('profBlueMarkBtn').onclick = () => T.openBlueMarkModal(false);
  document.getElementById('profLogoutBtn').onclick = () => { T.setToken(''); T.setUser(null); T.toast('အကောင့်မှ ထွက်ပြီးပါပြီ'); setTimeout(() => { location.href = '/'; }, 700); };
  load();
})();
