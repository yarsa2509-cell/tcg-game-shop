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
  const googleOneTapWrap = document.getElementById('googleOneTapBtnWrap');
  const primaryZone = document.getElementById('googlePrimaryZone');
  const apkReturnBox = document.getElementById('apkReturnBox');
  const apkReturnLink = document.getElementById('apkReturnLink');
  const authSubText = document.getElementById('authSubText');
  const alertEl = document.getElementById('authAlert');

  const showErr = (m) => (alertEl.innerHTML = `<div class="alert alert-danger">${window.TCG.escapeHtml(m)}</div>`);
  const showInfo = (m) => (alertEl.innerHTML = `<div class="alert alert-warning">${window.TCG.escapeHtml(m)}</div>`);

  function completeSignIn(token, user) {
    // STRICT APK vs WEBSITE ISOLATION:
    // In APK Custom-Tab Bridge mode, do NOT write token into Chrome's localStorage — send ONLY to TIVO SHOP APK!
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
    // In APK Custom-Tab Bridge mode: focus cleanly on Google Account Chooser!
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
    const d = await (await fetch(window.TCG.api('/api/auth/login'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: document.getElementById('liEmail').value, password: document.getElementById('liPass').value }),
    })).json();
    if (!d.ok) return showErr(d.error || 'အီးမေးလ်နှင့် စကားဝှက် ပြန်စစ်ပါ');
    completeSignIn(d.token, d.user);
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
    completeSignIn(d.token, d.user);
  };

  async function finishGoogleLogin(payload) {
    alertEl.innerHTML = '';
    try {
      const d = await (await fetch(window.TCG.api('/api/auth/google'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, lang: window.TCG_I18N.detectLang() }),
      })).json();
      if (!d.ok) return showErr(d.error || 'Google ဖြင့် ဝင်ရောက်မရပါ');
      completeSignIn(d.token, d.user);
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
    // INSIDE ANDROID APK: NEVER auto-launch on load! Stay inside APK and trigger Native Credential Picker / In-App Custom Tab ONLY when user taps Google button!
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

    // ON WEBSITE (OR INSIDE IN-APP AUTH CUSTOM TAB):
    const mountGoogle = () => {
      if (!window.google?.accounts?.id) return setTimeout(mountGoogle, 250);

      // 1. Official Google One Tap / Account Chooser Dialog (Picture 3 style: "အကောင့် တစ်ခုကို ရွေးပါ")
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

      // Render Google Personalized Continue button ("ဤအကောင့်ဖြင့် ဆက်လုပ်ပါ") cleanly when available
      if (googleOneTapWrap) {
        const w = Math.min(350, Math.max(240, (googleOneTapWrap.parentElement?.clientWidth || 320) - 4));
        googleOneTapWrap.style.display = 'flex';
        window.google.accounts.id.renderButton(googleOneTapWrap, {
          theme: 'outline',
          size: 'large',
          width: w,
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'left',
        });
      }

      // 2. Real Google OAuth Account Chooser ("Google ဖြင့် ဆက်လုပ်ရန်" -> shows ALL saved phone Gmail accounts!)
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

      // Inside APK Custom-Tab Bridge: auto-open the Google Account Chooser sheet immediately after user tapped Google in APK!
      if (isApkBridge) {
        try { window.google.accounts.id.prompt(); } catch (_) {}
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
    googleSelectBtn.onclick = () => {
      showInfo('Google Sign-In ဖွင့်ရန် Render Environment တွင် GOOGLE_CLIENT_ID ချိတ်ဆက်ပေးပါ။');
    };
  }
})();
