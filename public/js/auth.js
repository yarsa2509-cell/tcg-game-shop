(function () {
  'use strict';
  const T = window.TIVO;
  let mode = 'login';
  document.querySelectorAll('[data-amode]').forEach((b) => {
    b.onclick = () => {
      mode = b.dataset.amode;
      document.querySelectorAll('[data-amode]').forEach((x) => x.classList.toggle('active', x === b));
      document.getElementById('authRegFields').style.display = mode === 'register' ? 'block' : 'none';
      document.getElementById('authSubmitBtn').textContent = mode === 'register' ? 'အကောင့်အသစ်ဖွင့်မည်' : 'အကောင့်ဝင်မည်';
    };
  });
  document.getElementById('authForm').onsubmit = async (e) => {
    e.preventDefault();
    const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const d = await (await fetch(T.api(endpoint), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('authName').value.trim(),
        phone: document.getElementById('authPhone').value.trim(),
        email: document.getElementById('authEmail').value.trim(),
        password: document.getElementById('authPass').value,
      }),
    })).json();
    if (d.ok) { T.setToken(d.token); T.setUser(d.user); T.toast('အောင်မြင်စွာ ဝင်ရောက်ပြီးပါပြီ'); setTimeout(() => { location.href = '/'; }, 600); }
    else T.toast(d.error || 'Error', false);
  };
  document.getElementById('googleOneStepBtn').onclick = async () => {
    const email = prompt('Google Email ထည့်ပါ (Single-Step Login):', '');
    if (!email || !email.includes('@')) return;
    const d = await (await fetch(T.api('/api/auth/google'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) })).json();
    if (d.ok) { T.setToken(d.token); T.setUser(d.user); T.toast('Google အကောင့်ဖြင့် ဝင်ရောက်ပြီးပါပြီ'); setTimeout(() => { location.href = '/'; }, 600); }
    else T.toast(d.error || 'Error', false);
  };
})();
