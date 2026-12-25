(async function () {
  await window.TCG.initShell();
  let avatarBase64 = null;
  const alertEl = document.getElementById('profileAlert');
  const showAlert = (msg, type = 'success') => {
    alertEl.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const u = window.TCG.getUser();
  document.getElementById('memberIdBadge').textContent = u.userId;
  document.getElementById('avatarPreview').src = u.avatar || '/assets/images/tcg-emblem-blue.png';
  document.getElementById('pName').value = u.isGuest ? '' : u.name || '';
  document.getElementById('pEmail').value = u.email || 'Not linked (Guest)';
  document.getElementById('pPhone').value = u.phone || '';
  document.getElementById('pMlbbId').value = u.mlbbId || '';
  document.getElementById('pMlbbServer').value = u.mlbbServer || '';
  document.getElementById('pPubgId').value = u.pubgId || '';
  document.getElementById('pFfId').value = u.ffId || '';

  if (u.isLoggedIn) {
    document.getElementById('authStatusText').textContent = `${u.name} (${u.email || u.userId})`;
    document.getElementById('goAuthBtn').style.display = 'none';
    document.getElementById('logoutBtn').style.display = 'inline-flex';
  } else {
    document.getElementById('authStatusText').textContent = 'Guest — Login ဝင်ထားပါက တစ်ခါဝင်ပြီး ထပ်ခါထပ်ခါ ဝင်စရာမလိုပါ';
    document.getElementById('passwordSection').style.display = 'none';
  }

  // Language & Notification Toggles
  document.getElementById('langSelect').value = localStorage.getItem('tcg_lang') || 'auto';
  const prefs = u.notifyPrefs || { enabled: true, live: true, orders: true, tournaments: true };
  document.getElementById('notifLive').checked = prefs.live !== false;
  document.getElementById('notifOrders').checked = prefs.orders !== false;
  document.getElementById('notifTournaments').checked = prefs.tournaments !== false;

  // Check actual browser push subscription state
  if ('serviceWorker' in navigator && 'PushManager' in window) {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager?.getSubscription();
    document.getElementById('notifMaster').checked = Boolean(sub);
  }

  document.getElementById('avatarInput').onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    avatarBase64 = await window.TCG.fileToBase64(f);
    document.getElementById('avatarPreview').src = avatarBase64;
  };

  function collectPrefs() {
    return {
      enabled: document.getElementById('notifMaster').checked,
      live: document.getElementById('notifLive').checked,
      orders: document.getElementById('notifOrders').checked,
      tournaments: document.getElementById('notifTournaments').checked,
    };
  }

  document.getElementById('saveProfileBtn').onclick = async () => {
    const d = await (await fetch(window.TCG.api('/api/profile'), {
      method: 'POST',
      headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        userId: u.userId,
        name: document.getElementById('pName').value,
        phone: document.getElementById('pPhone').value,
        avatarBase64,
        mlbbId: document.getElementById('pMlbbId').value,
        mlbbServer: document.getElementById('pMlbbServer').value,
        pubgId: document.getElementById('pPubgId').value,
        ffId: document.getElementById('pFfId').value,
        lang: window.TCG_I18N.detectLang(),
        notifyPrefs: collectPrefs(),
      }),
    })).json();
    if (!d.ok) return showAlert(d.error, 'danger');
    window.TCG.saveUser(d.profile);
    await window.TCG.initShell();
    showAlert(`Profile (${d.profile.userId}) သိမ်းဆည်းပြီးပါပြီ။`, 'success');
  };

  document.getElementById('notifMaster').onchange = async (e) => {
    if (e.target.checked) {
      const r = await window.TCG.enableWebPush({ role: 'user', prefs: collectPrefs() });
      if (!r.ok) {
        e.target.checked = false;
        showAlert(r.error, 'danger');
      } else {
        showAlert('Background Push Notification ဖွင့်ပြီးပါပြီ! App/Website ပိတ်ထားလည်း Live နှင့် အော်ဒါသတိပေးချက်များ ရရှိပါမည်။', 'success');
      }
    } else {
      await window.TCG.disableWebPush();
      showAlert('Push Notification ပိတ်လိုက်ပါပြီ။', 'warning');
    }
  };

  ['notifLive', 'notifOrders', 'notifTournaments'].forEach((id) => {
    document.getElementById(id).onchange = async () => {
      if (document.getElementById('notifMaster').checked) {
        await window.TCG.enableWebPush({ role: 'user', prefs: collectPrefs() });
      }
    };
  });

  document.getElementById('testPushBtn').onclick = async () => {
    const reg = await navigator.serviceWorker?.getRegistration('/sw.js');
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return showAlert('အရင်ဆုံး Background Push Notification ခလုတ်ကို ဖွင့်ပေးပါ။', 'warning');
    const r = await (await fetch(window.TCG.api('/api/push/test'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint, lang: window.TCG_I18N.detectLang() }),
    })).json();
    showAlert(r.ok ? 'Test Notification ပို့လိုက်ပါပြီ — သင့်ဖုန်း Notification Bar တွင် စစ်ကြည့်ပါ။' : 'Push test failed', r.ok ? 'success' : 'danger');
  };

  document.getElementById('langSelect').onchange = async (e) => {
    localStorage.setItem('tcg_lang', e.target.value);
    window.TCG_I18N.apply();
    if (document.getElementById('notifMaster').checked) {
      await window.TCG.enableWebPush({ role: 'user', prefs: collectPrefs() });
    }
    showAlert('ဘာသာစကား ပြောင်းလဲပြီးပါပြီ။', 'success');
  };

  document.getElementById('changePassBtn').onclick = async () => {
    const d = await (await fetch(window.TCG.api('/api/auth/change-password'), {
      method: 'POST',
      headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        currentPassword: document.getElementById('curPass').value,
        newPassword: document.getElementById('newPass').value,
      }),
    })).json();
    if (!d.ok) return showAlert(d.error, 'danger');
    document.getElementById('curPass').value = '';
    document.getElementById('newPass').value = '';
    showAlert(d.message, 'success');
  };

  document.getElementById('logoutBtn').onclick = async () => {
    if (!confirm('အကောင့်မှ Logout ထွက်မှာ သေချာပါသလား?')) return;
    await window.TCG.clearSession();
    location.href = '/auth.html';
  };
})();
