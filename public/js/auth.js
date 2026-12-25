(async function () {
  await window.TCG.initShell();
  // Auto-redirect if already logged in (never asks to login repeatedly!)
  if (window.TCG.getUser().isLoggedIn) {
    location.replace('/profile.html');
    return;
  }

  const alertEl = document.getElementById('authAlert');
  const showErr = (m) => (alertEl.innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(m)}</div>`);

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
    if (!d.ok) return showErr(d.error);
    window.TCG.setSession(d.token, d.user);
    location.replace('/profile.html');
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
    if (!d.ok) return showErr(d.error);
    window.TCG.setSession(d.token, d.user);
    location.replace('/profile.html');
  };

  // Real Google Identity Services Sign-In
  const boot = await (await fetch(window.TCG.api('/api/bootstrap'))).json();
  if (boot.googleClientId) {
    const initGoogle = () => {
      if (!window.google?.accounts?.id) return setTimeout(initGoogle, 300);
      window.google.accounts.id.initialize({
        client_id: boot.googleClientId,
        callback: async (response) => {
          const d = await (await fetch(window.TCG.api('/api/auth/google'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential }),
          })).json();
          if (!d.ok) return showErr(d.error);
          window.TCG.setSession(d.token, d.user);
          location.replace('/profile.html');
        },
      });
      window.google.accounts.id.renderButton(document.getElementById('googleBtnSlot'), {
        theme: 'filled_black', size: 'large', width: 320, text: 'continue_with',
      });
    };
    initGoogle();
  } else {
    document.getElementById('googleFallbackNote').textContent = 'Google Login ကို Render Environment Variable (GOOGLE_CLIENT_ID) တွင် Google Client ID ထည့်ပြီးသည်နှင့် ချက်ချင်းအသုံးပြုနိုင်ပါသည်။';
  }
})();
