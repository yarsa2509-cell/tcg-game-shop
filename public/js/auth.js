(async function () {
  window.TCG.setTheme(window.TCG.getTheme());
  window.TCG_I18N?.apply();

  document.querySelectorAll('.theme-btn').forEach((b) => {
    b.addEventListener('click', () => window.TCG.setTheme(b.dataset.themeBtn));
  });

  const langSel = document.getElementById('authLangSelect');
  if (langSel) {
    langSel.value = localStorage.getItem('tcg_lang') || 'auto';
    langSel.onchange = () => {
      window.TCG_I18N.setLang(langSel.value);
    };
  }

  const justLoggedOut = sessionStorage.getItem('tivo_logged_out') === '1';
  if (justLoggedOut) {
    sessionStorage.removeItem('tivo_logged_out');
  } else {
    await window.TCG.syncAuthSession();
    if (window.TCG.getUser().isLoggedIn) {
      location.replace('/');
      return;
    }
  }

  const alertEl = document.getElementById('authAlert');
  const showMsg = (m, type = 'danger') =>
    (alertEl.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(m)}</div>`);

  if (justLoggedOut) {
    showMsg(window.TCG_I18N.t('auth_logged_out_msg'), 'info');
  }

  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const tabLogin = document.getElementById('tabLoginBtn');
  const tabSignup = document.getElementById('tabSignupBtn');

  tabLogin.onclick = () => {
    loginForm.style.display = 'block';
    signupForm.style.display = 'none';
    tabLogin.className = 'btn btn-primary';
    tabSignup.className = 'btn btn-ghost';
    alertEl.innerHTML = '';
  };
  tabSignup.onclick = () => {
    loginForm.style.display = 'none';
    signupForm.style.display = 'block';
    tabSignup.className = 'btn btn-primary';
    tabLogin.className = 'btn btn-ghost';
    alertEl.innerHTML = '';
  };

  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const d = await (await fetch(window.TCG.api('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPass').value,
      }),
    })).json();
    if (!d.ok) return showMsg(d.error);
    window.TCG.setSession(d.token, d.user);
    location.replace('/');
  };

  signupForm.onsubmit = async (e) => {
    e.preventDefault();
    const d = await (await fetch(window.TCG.api('/api/auth/register'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('regName').value,
        email: document.getElementById('regEmail').value,
        phone: document.getElementById('regPhone').value,
        password: document.getElementById('regPass').value,
        lang: window.TCG_I18N.detectLang(),
      }),
    })).json();
    if (!d.ok) return showMsg(d.error);
    window.TCG.setSession(d.token, d.user);
    location.replace('/');
  };

  // Fresh Google Sign-In
  const boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
  if (boot.googleClientId) {
    const initGoogle = () => {
      if (!window.google?.accounts?.id) return setTimeout(initGoogle, 250);
      try { window.google.accounts.id.disableAutoSelect(); } catch (_) {}
      window.google.accounts.id.initialize({
        client_id: boot.googleClientId,
        auto_select: false,
        cancel_on_tap_outside: true,
        ux_mode: 'popup',
        callback: async (response) => {
          const d = await (await fetch(window.TCG.api('/api/auth/google'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential }),
          })).json();
          if (!d.ok) return showMsg(d.error);
          window.TCG.setSession(d.token, d.user);
          location.replace('/');
        },
      });
      const slot = document.getElementById('googleBtnSlot');
      slot.innerHTML = '';
      window.google.accounts.id.renderButton(slot, {
        theme: 'filled_blue',
        size: 'large',
        shape: 'pill',
        width: 280,
        text: 'signin_with',
      });
    };
    initGoogle();
  } else {
    document.getElementById('googleFallbackNote').textContent = 'Google ဝင်ရောက်မှု စနစ် ပြင်ဆင်နေပါသည်။';
  }
})();
