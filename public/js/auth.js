(async function () {
  window.TCG.setTheme(window.TCG.getTheme());
  if (window.TCG_I18N) window.TCG_I18N.applyDOM();

  const existing = await window.TCG.syncAuthSession();
  if (existing) { location.replace('/'); return; }

  const tabLogin = document.getElementById('tabLogin');
  const tabSignup = document.getElementById('tabSignup');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const emailDrawer = document.getElementById('emailAuthDrawer');
  const toggleOtherBtn = document.getElementById('toggleOtherAuthBtn');
  const googleSelectBtn = document.getElementById('googleSelectAccountBtn');
  const googleBtnWrap = document.getElementById('googleBtnWrap');
  const alertEl = document.getElementById('authAlert');

  const showErr = (m) => (alertEl.innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(m)}</div>`);
  const showInfo = (m) => (alertEl.innerHTML = `<div class="alert alert-warning">${window.TCG.escapeHtml(m)}</div>`);

  toggleOtherBtn.onclick = () => {
    const open = emailDrawer.style.display !== 'none';
    emailDrawer.style.display = open ? 'none' : 'block';
    if (!open) setTimeout(() => document.getElementById('liEmail')?.focus(), 60);
  };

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
    if (!d.ok) return showErr(d.error || 'အကောင့်ဝင်မရပါ — အီးမေးလ်နှင့် စကားဝှက် ပြန်စစ်ပါ');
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
    if (!d.ok) return showErr(d.error || 'အကောင့်အသစ်ဖွင့်မရပါ');
    window.TCG.setSession(d.token, d.user);
    location.replace('/');
  };

  async function finishGoogleLogin(payload) {
    alertEl.innerHTML = '';
    try {
      const d = await (await fetch(window.TCG.api('/api/auth/google'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, lang: window.TCG_I18N.detectLang() }),
      })).json();
      if (!d.ok) return showErr(d.error || 'Google ဖြင့် ဝင်ရောက်မရပါ');
      window.TCG.setSession(d.token, d.user);
      location.replace('/');
    } catch (_) {
      showErr('Google ချိတ်ဆက်မှု မအောင်မြင်ပါ — ထပ်မံကြိုးစားပါ');
    }
  }

  let googleClientId = '';
  let oauthTokenClient = null;

  try {
    const boot = await (await fetch(window.TCG.api('/api/bootstrap'), { cache: 'no-store' })).json();
    googleClientId = String(boot.googleClientId || '').trim();
  } catch (_) {}

  if (googleClientId) {
    const mountGoogle = () => {
      if (!window.google?.accounts?.id) return setTimeout(mountGoogle, 250);
      const isDark = window.TCG.getTheme() !== 'light';

      // 1. Real Google One Tap / Native Account Chooser ("အကောင့် တစ်ခုကို ရွေးပါ")
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        auto_select: false,
        cancel_on_tap_outside: false,
        use_fedcm_for_prompt: true,
        context: 'signin',
        itp_support: true,
        callback: (resp) => {
          if (resp?.credential) finishGoogleLogin({ credential: resp.credential });
        },
      });

      // Render Official Google Personalized Button ("[Avatar] ဤအကောင့်ဖြင့် ဆက်လုပ်ပါ")
      const btnW = Math.min(360, Math.max(250, (googleBtnWrap.parentElement?.clientWidth || 340) - 4));
      window.google.accounts.id.renderButton(googleBtnWrap, {
        theme: isDark ? 'filled_black' : 'outline',
        size: 'large',
        width: btnW,
        shape: 'pill',
        text: 'continue_with',
        logo_alignment: 'left',
      });

      // Automatically trigger Google's Native Account Chooser popup just like ChatGPT!
      try {
        window.google.accounts.id.prompt();
      } catch (_) {}

      // 2. Real Google OAuth Account Chooser ("G Google ဖြင့် ဆက်လုပ်ရန်" -> shows full Gmail list on phone!)
      if (window.google?.accounts?.oauth2) {
        oauthTokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'openid email profile',
          prompt: 'select_account',
          callback: (tokResp) => {
            if (tokResp?.access_token) {
              finishGoogleLogin({ accessToken: tokResp.access_token });
            }
          },
        });
      }
    };
    mountGoogle();

    googleSelectBtn.onclick = () => {
      alertEl.innerHTML = '';
      if (oauthTokenClient) {
        oauthTokenClient.requestAccessToken({ prompt: 'select_account' });
      } else if (window.google?.accounts?.id) {
        window.google.accounts.id.prompt();
      } else {
        showInfo('Google Sign-In ချိတ်ဆက်နေဆဲဖြစ်ပါသည် — ခဏစောင့်ပြီး ထပ်နှိပ်ပါ');
      }
    };
  } else {
    // If GOOGLE_CLIENT_ID is not yet set in Render / Admin Panel, keep Email drawer open cleanly & guide on tap
    googleBtnWrap.style.display = 'none';
    emailDrawer.style.display = 'block';
    googleSelectBtn.onclick = () => {
      showInfo('Google Account ရွေးချယ်စနစ် ဖွင့်ရန် Admin Panel → အပ်ဒိတ်နှင့် Backup (သို့ Render Environment) တွင် GOOGLE_CLIENT_ID ထည့်ပေးပါ။');
    };
  }
})();
