(async function () {
  window.TCG.setTheme(window.TCG.getTheme());
  if (window.TCG_I18N) window.TCG_I18N.applyDOM();

  const urlParams = new URLSearchParams(location.search);
  const isApkBridge = urlParams.get('apk_login') === '1';
  const isNativeApk = window.TCG.isNativeApk();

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
    location.replace('/');
  }

  if (!isApkBridge) {
    const existing = await window.TCG.syncAuthSession();
    if (existing) { location.replace('/'); return; }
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
    const btn = document.getElementById('liSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'ဝင်ရောက်နေသည်...'; }
    try {
      const d = await (await fetch(window.TCG.api('/api/auth/login'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: document.getElementById('liEmail').value, password: document.getElementById('liPass').value }),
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
    const btn = document.getElementById('suSubmitBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'ဖွင့်နေသည်...'; }
    try {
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
        body: JSON.stringify({ ...payload, lang: window.TCG_I18N.detectLang() }),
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
      window.__onNativeGoogleIdToken = (idToken) => {
        if (idToken) finishGoogleLogin({ credential: idToken });
      };
      googleSelectBtn.onclick = () => {
        alertEl.innerHTML = '';
        if (typeof window.TivoAndroid.nativeGoogleSignIn === 'function') {
          window.TivoAndroid.nativeGoogleSignIn(googleClientId);
        } else if (typeof window.TivoAndroid.openChromeAuth === 'function') {
          window.TivoAndroid.openChromeAuth(`${location.origin}/auth.html?apk_login=1`);
        }
      };
      return;
    }

    const mountGoogle = () => {
      if (!window.google?.accounts?.id) return setTimeout(mountGoogle, 250);
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
        context: 'signin',
        itp_support: true,
        callback: (resp) => {
          if (resp?.credential) finishGoogleLogin({ credential: resp.credential });
        },
      });
      if (window.google?.accounts?.oauth2) {
        oauthTokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: googleClientId,
          scope: 'openid email profile',
          prompt: 'select_account',
          callback: (tokResp) => {
            if (tokResp?.access_token) finishGoogleLogin({ accessToken: tokResp.access_token });
          },
        });
      }
      try { window.google.accounts.id.prompt(); } catch (_) {}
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
    googleSelectBtn.onclick = () => {
      showInfo('Google Sign-In ဖွင့်ရန် Render Environment တွင် GOOGLE_CLIENT_ID ချိတ်ဆက်ပေးပါ။');
    };
  }
})();
