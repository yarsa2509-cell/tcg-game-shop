(async function () {
  const applyThemeLbl = () => {
    const t = window.TCG.getTheme();
    const lbl = document.getElementById('authThemeLbl');
    if (lbl) lbl.textContent = t === 'gold' ? 'Gold' : (t === 'light' ? 'Light' : 'Blue');
  };
  window.TCG.setTheme(window.TCG.getTheme());
  applyThemeLbl();
  if (window.TCG_I18N) {
    window.TCG_I18N.applyDOM();
    const ll = document.getElementById('authLangLbl');
    const curL = window.TCG_I18N.detectLang();
    if (ll) ll.textContent = window.TCG_I18N?.meta?.[curL]?.short || curL.toUpperCase();
  }

  document.getElementById('authThemeBtn')?.addEventListener('click', () => {
    const order = ['blue', 'gold', 'light'];
    const cur = window.TCG.getTheme();
    window.TCG.setTheme(order[(order.indexOf(cur) + 1) % order.length]);
    applyThemeLbl();
  });
  document.getElementById('authLangBtn')?.addEventListener('click', () => {
    if (!window.TCG_I18N) return;
    const order = window.TCG_I18N ? Object.keys(window.TCG_I18N.meta) : ['my', 'en', 'th'];
    const cur = window.TCG_I18N.detectLang();
    const next = order[(order.indexOf(cur) + 1) % order.length];
    window.TCG_I18N.setLang(next);
    window.TCG_I18N.applyDOM();
    const ll = document.getElementById('authLangLbl');
    if (ll) ll.textContent = window.TCG_I18N?.meta?.[next]?.short || next.toUpperCase();
  });

  document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById(btn.dataset.togglePw);
      if (!inp) return;
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
  });

  const urlParams = new URLSearchParams(location.search);
  const isApkBridge = urlParams.get('apk_login') === '1';
  const rawNext = urlParams.get('next') || '/';
  const safeNext = (rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/admin')) ? rawNext : '/';
  const isNativeApk = window.TCG.isNativeApk();

  if (safeNext.includes('studio')) {
    const notice = document.getElementById('authStudioReturnNotice');
    if (notice) notice.style.display = 'flex';
  }

  const tabLogin = document.getElementById('tabLogin');
  const tabSignup = document.getElementById('tabSignup');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const emailSection = document.getElementById('emailAuthSection');
  const googleSelectBtn = document.getElementById('googleSelectAccountBtn');
  const primaryZone = document.getElementById('googlePrimaryZone');
  const apkReturnBox = document.getElementById('apkReturnBox');
  const apkReturnLink = document.getElementById('apkReturnLink');
  const authSubText = document.getElementById('authSubText');
  const alertEl = document.getElementById('authAlert');

  const showErr = (m) => (alertEl.innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(m)}</div>`);
  const showInfo = (m) => (alertEl.innerHTML = `<div class="alert alert-warning">${window.TCG.escapeHtml(m)}</div>`);

  function completeSignIn(token, user) {
    if (isApkBridge) {
      const intentUri = `intent://auth?token=${encodeURIComponent(token)}#Intent;scheme=tivoshop;package=com.tivogamingshop.app;end`;
      const customUri = `tivoshop://auth?token=${encodeURIComponent(token)}`;
      if (emailSection) emailSection.style.display = 'none';
      if (primaryZone) primaryZone.style.display = 'none';
      if (apkReturnBox) apkReturnBox.style.display = 'block';
      if (apkReturnLink) apkReturnLink.href = intentUri;
      location.href = intentUri;
      setTimeout(() => { try { location.href = customUri; } catch (_) {} }, 700);
      return;
    }
    window.TCG.setSession(token, user);
    location.replace(safeNext);
  }

  if (!isApkBridge) {
    const existing = await window.TCG.syncAuthSession();
    if (existing) { location.replace(safeNext); return; }
  } else {
    if (emailSection) emailSection.style.display = 'none';
    if (authSubText) authSubText.textContent = 'TIVO SHOP App သို့ ဝင်ရောက်ရန် Google အကောင့်တစ်ခုကို ရွေးပါ';
  }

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
    const email = document.getElementById('liEmail').value.trim();
    const password = document.getElementById('liPass').value;
    if (!email || !password) return showErr('အီးမေးလ်နှင့် စကားဝှက် ဖြည့်သွင်းပါ');
    const btn = document.getElementById('liSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'ဝင်ရောက်နေသည်...'; }
    try {
      const d = await (await fetch(window.TCG.api('/api/auth/login'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })).json();
      if (!d.ok) return showErr(d.error || 'အီးမေးလ်နှင့် စကားဝှက် ပြန်စစ်ပါ');
      completeSignIn(d.token, d.user);
    } catch (_) {
      showErr('ချိတ်ဆက်မှု အမှားဖြစ်နေသည် — ထပ်မံကြိုးစားပါ');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'အကောင့်ဝင်မည်'; }
    }
  };

  signupForm.onsubmit = async (e) => {
    e.preventDefault(); alertEl.innerHTML = '';
    const pass = document.getElementById('suPass').value;
    const pass2 = document.getElementById('suPassConfirm').value;
    if (pass.length < 6) return showErr('စကားဝှက် အနည်းဆုံး ၆ လုံး ထည့်ပါ');
    if (pass !== pass2) return showErr('စကားဝှက် နှစ်ကြောင်း တူညီမှုမရှိပါ');
    const btn = document.getElementById('suSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'ဖွင့်နေသည်...'; }
    try {
      const d = await (await fetch(window.TCG.api('/api/auth/register'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('suName').value.trim(),
          email: document.getElementById('suEmail').value.trim(),
          phone: document.getElementById('suPhone').value.trim(),
          password: pass,
          lang: window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my',
        }),
      })).json();
      if (!d.ok) return showErr(d.error || 'အကောင့်အသစ်ဖွင့်မရပါ');
      completeSignIn(d.token, d.user);
    } catch (_) {
      showErr('ချိတ်ဆက်မှု အမှားဖြစ်နေသည် — ထပ်မံကြိုးစားပါ');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'အကောင့်အသစ်ဖွင့်မည်'; }
    }
  };

  async function finishGoogleLogin(payload) {
    alertEl.innerHTML = '';
    googleSelectBtn.disabled = true;
    try {
      const d = await (await fetch(window.TCG.api('/api/auth/google'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, lang: window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my' }),
      })).json();
      if (!d.ok) return showErr(d.error || 'Google ဖြင့် ဝင်ရောက်မရပါ');
      completeSignIn(d.token, d.user);
    } catch (_) {
      showErr('Google ချိတ်ဆက်မှု မအောင်မြင်ပါ — ထပ်မံကြိုးစားပါ');
    } finally {
      googleSelectBtn.disabled = false;
    }
  }

  let googleClientId = '';
  let oauthTokenClient = null;
  try {
    const boot = await (await fetch(window.TCG.api('/api/bootstrap'), { cache: 'no-store' })).json();
    googleClientId = String(boot.googleClientId || '').trim();
  } catch (_) {}

  if (googleClientId) {
    if (isNativeApk && window.TivoAndroid) {
      window.__onNativeGoogleIdToken = (idToken) => { if (idToken) finishGoogleLogin({ credential: idToken }); };
      googleSelectBtn.onclick = () => {
        alertEl.innerHTML = '';
        if (typeof window.TivoAndroid.nativeGoogleSignIn === 'function') window.TivoAndroid.nativeGoogleSignIn(googleClientId);
        else if (typeof window.TivoAndroid.openChromeAuth === 'function') window.TivoAndroid.openChromeAuth(`${location.origin}/auth.html?apk_login=1`);
      };
      return;
    }

    const mountGoogle = () => {
      if (!window.google?.accounts?.id) return setTimeout(mountGoogle, 250);
      window.google.accounts.id.initialize({
        client_id: googleClientId, auto_select: false, cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true, context: 'signin', itp_support: true,
        callback: (resp) => { if (resp?.credential) finishGoogleLogin({ credential: resp.credential }); },
      });
      if (window.google?.accounts?.oauth2) {
        oauthTokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: googleClientId, scope: 'openid email profile', prompt: 'select_account',
          callback: (tokResp) => { if (tokResp?.access_token) finishGoogleLogin({ accessToken: tokResp.access_token }); },
        });
      }
      try { window.google.accounts.id.prompt(); } catch (_) {}
    };
    mountGoogle();

    googleSelectBtn.onclick = () => {
      alertEl.innerHTML = '';
      if (oauthTokenClient) oauthTokenClient.requestAccessToken({ prompt: 'select_account' });
      else if (window.google?.accounts?.id) window.google.accounts.id.prompt();
      else showInfo('Google Sign-In ချိတ်ဆက်နေဆဲဖြစ်ပါသည် — ခဏစောင့်ပြီး ထပ်နှိပ်ပါ');
    };
  } else {
    googleSelectBtn.onclick = () => showInfo('Google Sign-In ဖွင့်ရန် GOOGLE_CLIENT_ID ချိတ်ဆက်ထားခြင်း မရှိသေးပါ');
  }
})();
