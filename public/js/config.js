window.TCG_API_BASE = '';

window.TCG = {
  api(path) {
    return `${window.TCG_API_BASE}${path}`;
  },
  getToken() {
    return localStorage.getItem('tcg_auth_token') || '';
  },
  authHeaders(extra = {}) {
    const tok = this.getToken();
    return {
      'Content-Type': 'application/json',
      ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
      ...extra,
    };
  },
  setSession(token, user) {
    if (token) localStorage.setItem('tcg_auth_token', token);
    if (user) localStorage.setItem('tcg_user_profile', JSON.stringify(user));
  },
  async clearSession() {
    try {
      if (this.getToken()) {
        await fetch(this.api('/api/auth/logout'), { method: 'POST', headers: this.authHeaders() });
      }
    } catch (_) {}
    try { window.google?.accounts?.id?.disableAutoSelect(); } catch (_) {}
    localStorage.removeItem('tcg_auth_token');
    localStorage.removeItem('tcg_user_profile');
    sessionStorage.setItem('tiv4_logged_out', '1');
  },
  showToast(msg) {
    let el = document.getElementById('t4Toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 't4Toast';
      el.className = 't4-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(window.__t4ToastTimer);
    window.__t4ToastTimer = setTimeout(() => (el.style.display = 'none'), 3500);
  },
  async syncAuthSession() {
    const tok = this.getToken();
    if (!tok) return null;
    try {
      const r = await fetch(this.api('/api/auth/me'), { headers: this.authHeaders() });
      if (r.ok) {
        const d = await r.json();
        if (d.ok && d.user) {
          localStorage.setItem('tcg_user_profile', JSON.stringify(d.user));
          return d.user;
        }
      }
    } catch (_) {}
    return this.getUser();
  },
  getUser() {
    try {
      const saved = JSON.parse(localStorage.getItem('tcg_user_profile') || 'null');
      if (saved && saved.userId) return { ...saved, isLoggedIn: Boolean(this.getToken()) };
    } catch (_) {}
    let guestId = localStorage.getItem('tcg_guest_id');
    if (!guestId) {
      guestId = `GUEST-${Math.floor(10000 + Math.random() * 90000)}`;
      localStorage.setItem('tcg_guest_id', guestId);
    }
    return {
      userId: guestId,
      name: `Guest ${guestId.slice(-4)}`,
      avatar: '/assets/images/tiv4-logo.svg',
      isGuest: true,
      isLoggedIn: false,
      notifyPrefs: { enabled: true, live: true, orders: true, tournaments: true },
    };
  },
  saveUser(profile) {
    localStorage.setItem('tcg_user_profile', JSON.stringify(profile));
  },
  getTheme() {
    return localStorage.getItem('tcg_theme') || 'blue';
  },
  setTheme(theme) {
    const t = theme === 'gold' ? 'gold' : 'blue';
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('tcg_theme', t);
    document.querySelectorAll('.theme-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.themeBtn === t);
    });
    const shield = document.getElementById('brandShieldImg');
    if (shield) {
      shield.src = t === 'gold' ? '/assets/images/tiv4-logo.svg' : '/assets/images/tiv4-logo.svg';
    }
  },
  async registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try {
        return await navigator.serviceWorker.register('/sw.js');
      } catch (_) {}
    }
    return null;
  },
  urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const out = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) out[i] = rawData.charCodeAt(i);
    return out;
  },
  async enableWebPush({ role = 'user', adminPin = '', prefs = null } = {}) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return { ok: false, error: 'ဤ Browser သည် Background Push Notification မပံ့ပိုးပါ။ Chrome/Edge/Safari PWA ဖြင့်ဖွင့်ပါ။' };
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      return { ok: false, error: 'Notification ခွင့်ပြုချက် (Allow) ပေးရန် လိုအပ်ပါသည်။' };
    }
    const reg = await this.registerServiceWorker();
    if (!reg) return { ok: false, error: 'Service Worker registration failed' };
    const keyResp = await (await fetch(this.api('/api/push/vapid-public-key'))).json();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(keyResp.publicKey),
      });
    }
    const u = this.getUser();
    const lang = window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my';
    const saveRes = await (
      await fetch(this.api('/api/push/subscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          role,
          adminPin,
          userId: u.userId,
          lang,
          prefs: prefs || u.notifyPrefs || { enabled: true, live: true, orders: true, tournaments: true },
        }),
      })
    ).json();
    return { ok: saveRes.ok, endpoint: sub.endpoint };
  },
  async disableWebPush() {
    if (!('serviceWorker' in navigator)) return true;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) {
      await fetch(this.api('/api/push/unsubscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => {});
      await sub.unsubscribe();
    }
    return true;
  },
  openShareSheet({ title, text, url }) {
    const shareUrl = url || location.href;
    const shareTitle = title || 'TIV4 Gaming Shop';
    const shareText = text || 'Watch live & top up on TIV4 Gaming Shop!';

    let modal = document.getElementById('tcgShareModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tcgShareModal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal-box">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <strong style="font-size:15px;">Share to Social Apps</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="closeShareModalBtn">Close</button>
          </div>
          <div id="sharePreviewText" style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;"></div>
          <div class="share-grid">
            <button type="button" class="share-platform-btn" id="shTelegram">
              <span style="width:28px;height:28px;border-radius:7px;background:#0088CC;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">TG</span>
              Telegram
            </button>
            <button type="button" class="share-platform-btn" id="shMessenger">
              <span style="width:28px;height:28px;border-radius:7px;background:linear-gradient(135deg,#00B2FF,#006AFF);display:inline-flex;align-items:center;justify-content:center;font-weight:900;">M</span>
              Messenger
            </button>
            <button type="button" class="share-platform-btn" id="shTikTok">
              <span style="width:28px;height:28px;border-radius:7px;background:#000;border:1px solid #334155;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">TT</span>
              TikTok
            </button>
            <button type="button" class="share-platform-btn" id="shFacebook">
              <span style="width:28px;height:28px;border-radius:7px;background:#1877F2;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">f</span>
              Facebook
            </button>
            <button type="button" class="share-platform-btn" id="shViber">
              <span style="width:28px;height:28px;border-radius:7px;background:#7360F2;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">Vb</span>
              Viber
            </button>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-primary" id="shNativeBtn" style="flex:1;">Share via Phone Apps</button>
            <button type="button" class="btn btn-ghost" id="shCopyBtn">Copy Link</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
      document.getElementById('closeShareModalBtn').onclick = () => modal.classList.remove('open');
    }

    document.getElementById('sharePreviewText').textContent = `${shareTitle} — ${shareUrl}`;
    modal.classList.add('open');

    const encUrl = encodeURIComponent(shareUrl);
    const encText = encodeURIComponent(`${shareTitle} — ${shareText}`);

    document.getElementById('shTelegram').onclick = () => {
      window.open(`https://t.me/share/url?url=${encUrl}&text=${encText}`, '_blank');
    };
    document.getElementById('shMessenger').onclick = () => {
      // Mobile deep link with web fallback
      const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
      if (isMobile) {
        window.location.href = `fb-messenger://share/?link=${encUrl}`;
        setTimeout(() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encUrl}`, '_blank'), 800);
      } else {
        window.open(`https://www.facebook.com/dialog/send?link=${encUrl}&redirect_uri=${encUrl}`, '_blank');
      }
    };
    document.getElementById('shTikTok').onclick = async () => {
      await navigator.clipboard?.writeText(`${shareTitle} ${shareUrl}`).catch(() => {});
      if (navigator.share) {
        try {
          await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
          return;
        } catch (_) {}
      }
      alert('Link ကို Clipboard ထဲ ကူးပေးပြီးပါပြီ! TikTok တွင် Paste ချ၍ Share နိုင်ပါပြီ။');
      window.open('https://www.tiktok.com/', '_blank');
    };
    document.getElementById('shFacebook').onclick = () => {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encText}`, '_blank');
    };
    document.getElementById('shViber').onclick = () => {
      window.location.href = `viber://forward?text=${encText}%20${encUrl}`;
    };
    document.getElementById('shNativeBtn').onclick = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
          modal.classList.remove('open');
          return;
        } catch (_) {}
      }
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      alert('Link ကူးပြီးပါပြီ — မည်သည့် App တွင်မဆို Paste ချ၍ Share နိုင်ပါပြီ။');
    };
    document.getElementById('shCopyBtn').onclick = async () => {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      document.getElementById('shCopyBtn').textContent = 'Copied ✓';
      setTimeout(() => (document.getElementById('shCopyBtn').textContent = 'Copy Link'), 1800);
    };
  },
  async initShell() {
    this.setTheme(this.getTheme());
    this.registerServiceWorker();
    window.TCG_I18N?.apply();

    document.querySelectorAll('.theme-btn').forEach((b) => {
      b.addEventListener('click', () => this.setTheme(b.dataset.themeBtn));
    });

    await this.syncAuthSession();
    const u = this.getUser();
    const chipName = document.getElementById('headerUserName');
    const chipAvatar = document.getElementById('headerUserAvatar');
    const chipLink = document.getElementById('headerUserChip');
    if (chipName) chipName.textContent = u.isLoggedIn ? u.name : window.TCG_I18N ? window.TCG_I18N.t('login_btn') : 'အကောင့်ဝင်ရန်';
    if (chipAvatar && u.avatar) chipAvatar.src = u.avatar;
    if (chipLink) chipLink.href = u.isLoggedIn ? '/profile.html' : '/auth.html';

    const menuBtn = document.getElementById('mobileMenuBtn');
    const drawer = document.getElementById('mobileDrawer');
    const overlay = document.getElementById('mobileDrawerOverlay');
    const closeBtn = document.getElementById('closeDrawerBtn');
    const closeDrawer = () => {
      drawer?.classList.remove('open');
      overlay?.classList.remove('open');
    };
    menuBtn?.addEventListener('click', () => {
      drawer?.classList.add('open');
      overlay?.classList.add('open');
    });
    overlay?.addEventListener('click', closeDrawer);
    closeBtn?.addEventListener('click', closeDrawer);
  },
  renderSocialLogos(containerEl, socialUrls) {
    if (!containerEl || !socialUrls) return;
    const svgTg = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>';
    const svgFb = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>';
    const svgTt = '<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/></svg>';
    const svgVb = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M11.4 2C6.2 2 2 5.9 2 10.7c0 2.5 1.1 4.8 3 6.4v3.9l3.6-2c.9.3 1.8.4 2.8.4 5.2 0 9.4-3.9 9.4-8.7S16.6 2 11.4 2zm4.8 11.7c-.2.6-1.1 1.1-1.6 1.2-.4.1-.9.1-1.5-.1-.4-.1-.9-.3-1.5-.6-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1-1.4-1-2.6s.6-1.8.9-2.1c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.4.2.5.7 1.8.8 1.9.1.1.1.3 0 .4-.1.2-.2.3-.3.4-.1.1-.3.3-.4.4-.1.1-.2.3-.1.5.1.2.6 1 1.3 1.6.9.8 1.7 1.1 1.9 1.2.2.1.4.1.5-.1.1-.2.6-.7.8-.9.2-.2.3-.2.5-.1.2.1 1.4.7 1.7.8.2.1.4.2.5.3.1.2.1.7-.1 1.3z"/></svg>';
    const btns = [];
    if (socialUrls.telegram) btns.push(`<a href="${this.escapeHtml(socialUrls.telegram)}" target="_blank" class="social-brand-btn sb-tg" title="Telegram">${svgTg}</a>`);
    if (socialUrls.facebook) btns.push(`<a href="${this.escapeHtml(socialUrls.facebook)}" target="_blank" class="social-brand-btn sb-fb" title="Facebook">${svgFb}</a>`);
    if (socialUrls.tiktok) btns.push(`<a href="${this.escapeHtml(socialUrls.tiktok)}" target="_blank" class="social-brand-btn sb-tt" title="TikTok">${svgTt}</a>`);
    if (socialUrls.viber) btns.push(`<a href="${this.escapeHtml(socialUrls.viber)}" target="_blank" class="social-brand-btn sb-vb" title="Viber">${svgVb}</a>`);
    containerEl.innerHTML = btns.length ? `<div class="social-logo-bar">${btns.join('')}</div>` : '';
  },
  linkifyText(str) {
    const safe = this.escapeHtml(str || '');
    return safe
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" style="color:#60A5FA;text-decoration:underline;font-weight:700;">$1</a>')
      .replace(/(^|\s)@([a-zA-Z0-9_]{4,32})/g, '$1<a href="https://t.me/$2" target="_blank" style="color:#38BDF8;text-decoration:underline;font-weight:700;">@$2</a>');
  },
  formatMmk(num) {
    return `${Number(num || 0).toLocaleString('en-US')} MMK`;
  },
  timeAgo(iso) {
    const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diff < 30) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  },
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },
  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },
};
