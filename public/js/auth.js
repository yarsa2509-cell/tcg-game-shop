(async function () {
  window.TCG.setTheme(window.TCG.getTheme());
  document.querySelectorAll('[data-theme-btn]').forEach((b) => { b.onclick = () => window.TCG.setTheme(b.dataset.themeBtn); });
  if (window.TCG_I18N) window.TCG_I18N.applyDOM();
  const langBtn = document.getElementById('headerLangBtn');
  if (langBtn && window.TCG_I18N) {
    langBtn.onclick = () => {
      const order = ['my', 'en', 'th'];
      window.TCG_I18N.setLang(order[(order.indexOf(window.TCG_I18N.detectLang()) + 1) % order.length], false);
    };
  }

  const existing = await window.TCG.syncAuthSession();
  if (existing) { location.replace('/'); return; }

  const tabLogin = document.getElementById('tabLogin');
  const tabSignup = document.getElementById('tabSignup');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const alertEl = document.getElementById('authAlert');
  const showErr = (m) => (alertEl.innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(m)}</div>`);

  tabLogin.onclick = () => {
    tabLogin.classList.add('active'); tabSignup.classList.remove('active');
    loginForm.style.display = 'flex'; signupForm.style.display = 'none'; alertEl.innerHTML = '';
  };
  tabSignup.onclick = () => {
    tabSignup.classList.add('active'); tabLogin.classList.remove('active');
    signupForm.style.display = 'flex'; loginForm.style.display = 'none'; alertEl.innerHTML = '';
  };

  loginForm.onsubmit = async (e) => {
    e.preventDefault(); alertEl.innerHTML = '';
    const d = await (await fetch(window.TCG.api('/api/auth/login'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: document.getElementById('liEmail').value, password: document.getElementById('liPass').value }),
    })).json();
    if (!d.ok) return showErr(d.error || 'Login failed');
    window.TCG.setSession(d.token, d.user);
    location.replace('/');
  };

  signupForm.onsubmit = async (e) => {
    e.preventDefault(); alertEl.innerHTML = '';
    const d = await (await fetch(window.TCG.api('/api/auth/register'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('suName').value,
        email: document.getElementById('suEmail').value,
        phone: document.getElementById('suPhone').value,
        password: document.getElementById('suPass').value,
        lang: window.TCG_I18N.detectLang(),
      }),
    })).json();
    if (!d.ok) return showErr(d.error || 'Registration failed');
    window.TCG.setSession(d.token, d.user);
    location.replace('/');
  };

  try {
    const boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
    if (boot.googleClientId) {
      const mountGoogle = () => {
        if (!window.google?.accounts?.id) return setTimeout(mountGoogle, 300);
        document.getElementById('googleDivider').style.display = 'block';
        window.google.accounts.id.initialize({
          client_id: boot.googleClientId,
          callback: async (resp) => {
            const d = await (await fetch(window.TCG.api('/api/auth/google'), {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ credential: resp.credential, lang: window.TCG_I18N.detectLang() }),
            })).json();
            if (!d.ok) return showErr(d.error || 'Google Sign-In failed');
            window.TCG.setSession(d.token, d.user);
            location.replace('/');
          },
        });
        window.google.accounts.id.renderButton(document.getElementById('googleBtnWrap'), { theme: 'filled_blue', size: 'large', width: 320, shape: 'pill' });
      };
      mountGoogle();
    }
  } catch (_) {}
})();
