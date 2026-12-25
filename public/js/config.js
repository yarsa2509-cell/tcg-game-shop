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
    sessionStorage.setItem('tivo_logged_out', '1');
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
      if (r.status === 401) {
        localStorage.removeItem('tcg_auth_token');
        localStorage.removeItem('tcg_user_profile');
        return null;
      }
    } catch (_) {}
    return this.getUser().isLoggedIn ? this.getUser() : null;
  },
  getUser() {
    try {
      const saved = JSON.parse(localStorage.getItem('tcg_user_profile') || 'null');
      if (saved && saved.userId && this.getToken()) return { ...saved, isLoggedIn: true, isGuest: false };
    } catch (_) {}
    return {
      userId: '',
      name: '',
      avatar: '/assets/images/tivo-logo.svg',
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
  // Custom In-App UI Modals (Replaces ugly browser alert / confirm / prompt!)
  _ensureDialogModal() {
    let ov = document.getElementById('t4DialogOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 't4DialogOverlay';
      ov.className = 't4-dialog-overlay';
      ov.innerHTML = `
        <div class="t4-dialog-box">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
            <img src="/assets/images/tivo-logo.svg" alt="TIVO" style="width:28px;height:28px;" />
            <strong id="t4DlgTitle" style="font-size:15.5px;font-weight:900;">TIVO Gaming Shop</strong>
          </div>
          <p id="t4DlgMsg" style="font-size:13.5px;color:var(--text-secondary);line-height:1.55;margin-bottom:14px;"></p>
          <input id="t4DlgInput" class="field-input" style="display:none;margin-bottom:14px;" />
          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button type="button" class="btn btn-ghost btn-sm" id="t4DlgCancel">မလုပ်တော့ပါ</button>
            <button type="button" class="btn btn-primary btn-sm" id="t4DlgOk">အတည်ပြုမည်</button>
          </div>
        </div>`;
      document.body.appendChild(ov);
    }
    return ov;
  },
  confirmDialog({ title = 'TIVO Gaming Shop', message = '', confirmText = 'အတည်ပြုမည်', cancelText = 'မလုပ်တော့ပါ', danger = false } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialogModal();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      const inp = document.getElementById('t4DlgInput');
      inp.style.display = 'none';
      const cancelBtn = document.getElementById('t4DlgCancel');
      const okBtn = document.getElementById('t4DlgOk');
      cancelBtn.style.display = 'inline-flex';
      cancelBtn.textContent = cancelText;
      okBtn.textContent = confirmText;
      okBtn.className = danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';
      const done = (val) => { ov.classList.remove('open'); resolve(val); };
      cancelBtn.onclick = () => done(false);
      okBtn.onclick = () => done(true);
      ov.onclick = (e) => { if (e.target === ov) done(false); };
      ov.classList.add('open');
    });
  },
  alertDialog({ title = 'TIVO Gaming Shop', message = '', okText = 'သဘောပေါက်ပြီ' } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialogModal();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      document.getElementById('t4DlgInput').style.display = 'none';
      document.getElementById('t4DlgCancel').style.display = 'none';
      const okBtn = document.getElementById('t4DlgOk');
      okBtn.textContent = okText;
      okBtn.className = 'btn btn-primary btn-sm';
      const done = () => { ov.classList.remove('open'); resolve(true); };
      okBtn.onclick = done;
      ov.onclick = (e) => { if (e.target === ov) done(); };
      ov.classList.add('open');
    });
  },
  promptDialog({ title = 'TIVO Gaming Shop', message = '', defaultValue = '', placeholder = '', confirmText = 'ပို့မည်', cancelText = 'မလုပ်တော့ပါ' } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialogModal();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      const inp = document.getElementById('t4DlgInput');
      inp.style.display = 'block';
      inp.value = defaultValue || '';
      inp.placeholder = placeholder || '';
      const cancelBtn = document.getElementById('t4DlgCancel');
      const okBtn = document.getElementById('t4DlgOk');
      cancelBtn.style.display = 'inline-flex';
      cancelBtn.textContent = cancelText;
      okBtn.textContent = confirmText;
      okBtn.className = 'btn btn-primary btn-sm';
      const done = (val) => { ov.classList.remove('open'); resolve(val); };
      cancelBtn.onclick = () => done(null);
      okBtn.onclick = () => done(inp.value.trim() || null);
      ov.onclick = (e) => { if (e.target === ov) done(null); };
      ov.classList.add('open');
      setTimeout(() => inp.focus(), 60);
    });
  },
  async registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try { return await navigator.serviceWorker.register('/sw.js'); } catch (_) {}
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
    if (perm !== 'granted') return { ok: false, error: 'Notification ခွင့်ပြုချက် (Allow) ပေးရန် လိုအပ်ပါသည်။' };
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
    const saveRes = await (await fetch(this.api('/api/push/subscribe'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        role, adminPin,
        userId: u.userId || 'ADMIN',
        lang,
        prefs: prefs || u.notifyPrefs || { enabled: true, live: true, orders: true, tournaments: true },
      }),
    })).json();
    return { ok: saveRes.ok, endpoint: sub.endpoint };
  },
  async disableWebPush() {
    if (!('serviceWorker' in navigator)) return true;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) {
      await fetch(this.api('/api/push/unsubscribe'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => {});
      await sub.unsubscribe();
    }
    return true;
  },
  cleanPublicText(str, fallback = '') {
    const c = String(str || '').replace(/https?:\/\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim();
    return c || fallback;
  },
  openShareSheet({ title, text, url }) {
    const shareUrl = url || location.href;
    const shareTitle = this.cleanPublicText(title, 'TIVO Gaming Shop');
    const shareText = this.cleanPublicText(text, 'TIVO Gaming Shop Live & Store');
    const t = (k, fb) => (window.TCG_I18N ? window.TCG_I18N.t(k) : fb);

    // Authentic Official Vector Brand SVGs (NO fake letter boxes!)
    const icoTg = `<svg viewBox="0 0 40 40" width="32" height="32"><circle cx="20" cy="20" r="20" fill="#26A5E4"/><path d="M29.4 12.2L26 28.4c-.25 1.13-.93 1.4-1.88.87l-5.2-3.83-2.5 2.41c-.28.28-.51.51-1.05.51l.37-5.29 9.63-8.7c.42-.37-.09-.58-.65-.21l-11.9 7.5-5.13-1.6c-1.11-.35-1.13-1.11.23-1.64l20.04-7.72c.93-.34 1.74.22 1.44 1.5z" fill="#FFF"/></svg>`;
    const icoMsg = `<svg viewBox="0 0 40 40" width="32" height="32"><defs><linearGradient id="msgG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#00C6FF"/><stop offset="50%" stop-color="#0078FF"/><stop offset="100%" stop-color="#A033FF"/></linearGradient></defs><circle cx="20" cy="20" r="20" fill="url(#msgG)"/><path d="M20 9.5c-5.9 0-10.5 4.35-10.5 10.1 0 3.05 1.25 5.68 3.3 7.48.18.15.28.38.29.62l.06 1.94c.02.62.66 1.02 1.23.77l2.17-.95c.19-.08.4-.1.6-.04.9.25 1.86.38 2.85.38 5.9 0 10.5-4.35 10.5-10.1S25.9 9.5 20 9.5zm6.3 7.77l-3.08 4.88c-.49.78-1.54.97-2.28.42l-2.45-1.84a.93.93 0 0 0-1.12 0l-3.3 2.51c-.44.33-1.01-.19-.72-.66l3.08-4.88c.49-.78 1.54-.97 2.28-.42l2.45 1.84c.33.25.79.25 1.12 0l3.3-2.51c.44-.33 1.01.19.72.66z" fill="#FFF"/></svg>`;
    const icoTt = `<svg viewBox="0 0 40 40" width="32" height="32"><circle cx="20" cy="20" r="20" fill="#0B0B0F"/><path d="M26.8 16.4a5.7 5.7 0 0 1-3.4-1.1v7.1a6.2 6.2 0 1 1-5.4-6.1v3.1a3.1 3.1 0 1 0 2.3 3V10.5h3.1a5.6 5.6 0 0 0 3.4 3v2.9z" fill="#25F4EE" transform="translate(-1,-1)"/><path d="M26.8 16.4a5.7 5.7 0 0 1-3.4-1.1v7.1a6.2 6.2 0 1 1-5.4-6.1v3.1a3.1 3.1 0 1 0 2.3 3V10.5h3.1a5.6 5.6 0 0 0 3.4 3v2.9z" fill="#FE2C55" transform="translate(1,1)"/><path d="M26.8 16.4a5.7 5.7 0 0 1-3.4-1.1v7.1a6.2 6.2 0 1 1-5.4-6.1v3.1a3.1 3.1 0 1 0 2.3 3V10.5h3.1a5.6 5.6 0 0 0 3.4 3v2.9z" fill="#FFFFFF"/></svg>`;
    const icoFb = `<svg viewBox="0 0 40 40" width="32" height="32"><circle cx="20" cy="20" r="20" fill="#1877F2"/><path d="M25.6 25.5l.88-5.74h-5.5v-3.72c0-1.57.77-3.1 3.24-3.1h2.5V8.05s-2.27-.39-4.44-.39c-4.53 0-7.49 2.75-7.49 7.72v4.38h-5.04v5.74h5.04v13.87a20.1 20.1 0 0 0 6.19 0V25.5h4.62z" fill="#FFF"/></svg>`;
    const icoVb = `<svg viewBox="0 0 40 40" width="32" height="32"><circle cx="20" cy="20" r="20" fill="#7360F2"/><path d="M19.8 10.5c-5.4 0-9.6 3.7-9.6 8.5 0 2.4 1.1 4.6 2.9 6.1v4.1l3.7-2c.9.2 2 .4 3 .4 5.4 0 9.6-3.7 9.6-8.5s-4.2-8.6-9.6-8.6zm4.9 11.7c-.2.6-1.1 1.1-1.6 1.2-.4.1-.9.1-1.5-.1-2.5-.9-4.5-3.4-5.4-5.4-.4-.9-.2-1.7.3-2.2.2-.2.5-.3.8-.3h.5c.2 0 .4.1.5.4l.9 2.1c.1.2.1.4-.1.6l-.5.6c-.1.1-.2.3-.1.5.5.9 1.3 1.7 2.2 2.2.2.1.4.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l2 .9c.3.1.4.3.3.6z" fill="#FFF"/></svg>`;
    const icoWa = `<svg viewBox="0 0 40 40" width="32" height="32"><circle cx="20" cy="20" r="20" fill="#25D366"/><path d="M20 9.6c-5.7 0-10.3 4.6-10.3 10.3 0 1.8.5 3.6 1.4 5.1L9.6 30.4l5.6-1.5c1.5.8 3.1 1.2 4.8 1.2 5.7 0 10.3-4.6 10.3-10.3S25.7 9.6 20 9.6zm5.9 14.4c-.3.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.8-.7-3.1-1.3-5.1-4.5-5.3-4.7-.2-.2-1.3-1.7-1.3-3.2 0-1.5.8-2.3 1.1-2.6.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5.2.6.8 2 .9 2.1.1.2.1.3 0 .5l-.4.6c-.1.2-.3.3-.1.6.2.3.9 1.4 1.9 2.3 1.3 1.1 2.4 1.5 2.7 1.6.3.1.5.1.7-.1l.9-1c.2-.2.4-.2.6-.1l2.1 1c.3.1.5.2.6.4.1.2.1.9-.2 1.7z" fill="#FFF"/></svg>`;

    let modal = document.getElementById('tcgShareModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'tcgShareModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-box" style="max-width:430px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <strong style="font-size:15px;">${this.escapeHtml(t('share_title', 'ဆိုရှယ်အက်ပ်များသို့ မျှဝေရန်'))}</strong>
          <button type="button" class="btn btn-ghost btn-sm" id="closeShareModalBtn">${this.escapeHtml(t('btn_close', '✕ ပိတ်မည်'))}</button>
        </div>
        <div class="share-preview-card">
          <img src="/assets/images/tivo-logo.svg" alt="TIVO" style="width:42px;height:42px;border-radius:11px;flex-shrink:0;" />
          <div style="min-width:0;">
            <div style="font-size:13.5px;font-weight:900;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escapeHtml(shareTitle)}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escapeHtml(shareText)}</div>
          </div>
        </div>
        <div class="share-grid">
          <button type="button" class="share-platform-btn" id="shFacebook"><span class="share-brand-icon">${icoFb}</span><span>Facebook</span></button>
          <button type="button" class="share-platform-btn" id="shMessenger"><span class="share-brand-icon">${icoMsg}</span><span>Messenger</span></button>
          <button type="button" class="share-platform-btn" id="shTelegram"><span class="share-brand-icon">${icoTg}</span><span>Telegram</span></button>
          <button type="button" class="share-platform-btn" id="shTikTok"><span class="share-brand-icon">${icoTt}</span><span>TikTok</span></button>
          <button type="button" class="share-platform-btn" id="shViber"><span class="share-brand-icon">${icoVb}</span><span>Viber</span></button>
          <button type="button" class="share-platform-btn" id="shWhatsApp"><span class="share-brand-icon">${icoWa}</span><span>WhatsApp</span></button>
        </div>
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button type="button" class="btn btn-primary" id="shNativeBtn" style="flex:1;min-height:42px;">${this.escapeHtml(t('share_native_btn', 'ဖုန်းအက်ပ်ဖြင့် မျှဝေမည်'))}</button>
          <button type="button" class="btn btn-ghost" id="shCopyBtn" style="min-height:42px;">${this.escapeHtml(t('share_copy_btn', 'Link ကူးမည်'))}</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
    document.getElementById('closeShareModalBtn').onclick = () => modal.classList.remove('open');
    modal.classList.add('open');

    const encUrl = encodeURIComponent(shareUrl);
    const encText = encodeURIComponent(`${shareTitle} — ${shareText}`);
    document.getElementById('shTelegram').onclick = () => window.open(`https://t.me/share/url?url=${encUrl}&text=${encText}`, '_blank');
    document.getElementById('shMessenger').onclick = () => {
      if (/Android|iPhone|iPad/i.test(navigator.userAgent)) {
        window.location.href = `fb-messenger://share/?link=${encUrl}`;
        setTimeout(() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encUrl}`, '_blank'), 800);
      } else window.open(`https://www.facebook.com/dialog/send?link=${encUrl}&redirect_uri=${encUrl}`, '_blank');
    };
    document.getElementById('shTikTok').onclick = async () => {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      if (navigator.share) { try { await navigator.share({ title: shareTitle, text: shareText, url: shareUrl }); return; } catch (_) {} }
      this.showToast('Link ကူးပြီးပါပြီ — TikTok တွင် Paste ချ၍ မျှဝေနိုင်ပါသည်။');
      window.open('https://www.tiktok.com/', '_blank');
    };
    document.getElementById('shFacebook').onclick = () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encText}`, '_blank');
    document.getElementById('shViber').onclick = () => (window.location.href = `viber://forward?text=${encText}%20${encUrl}`);
    document.getElementById('shWhatsApp').onclick = () => window.open(`https://wa.me/?text=${encText}%20${encUrl}`, '_blank');
    document.getElementById('shNativeBtn').onclick = async () => {
      if (navigator.share) { try { await navigator.share({ title: shareTitle, text: shareText, url: shareUrl }); modal.classList.remove('open'); return; } catch (_) {} }
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      this.showToast(t('btn_copied', 'ကူးပြီး ✓'));
    };
    document.getElementById('shCopyBtn').onclick = async () => {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      document.getElementById('shCopyBtn').textContent = t('btn_copied', 'ကူးပြီး ✓');
      setTimeout(() => (document.getElementById('shCopyBtn').textContent = t('share_copy_btn', 'Link ကူးမည်')), 1800);
    };
  },
  // MANDATORY AUTH GATE: Users MUST log in before using the site!
  async initShell({ requireAuth = true } = {}) {
    this.setTheme(this.getTheme());
    this.registerServiceWorker();
    window.TCG_I18N?.apply();

    document.querySelectorAll('.theme-btn').forEach((b) => {
      b.addEventListener('click', () => this.setTheme(b.dataset.themeBtn));
    });

    const synced = await this.syncAuthSession();
    const u = this.getUser();
    if (requireAuth && (!synced || !u.isLoggedIn)) {
      location.replace('/auth.html');
      return null;
    }

    const chipName = document.getElementById('headerUserName');
    const chipAvatar = document.getElementById('headerUserAvatar');
    const chipLink = document.getElementById('headerUserChip');
    if (chipName) chipName.textContent = u.isLoggedIn ? u.name : window.TCG_I18N ? window.TCG_I18N.t('login_btn') : 'အကောင့်ဝင်ရန်';
    if (chipAvatar && u.avatar) chipAvatar.src = u.avatar;
    if (chipLink) chipLink.href = u.isLoggedIn ? '/profile.html' : '/auth.html';

    const topRight = document.querySelector('.topbar-right');
    if (topRight && window.TCG_I18N) window.TCG_I18N.mountFlagSwitcher(topRight);
    // Inject In-App Notification Bell into Topbar (Receives ALL Broadcast & Targeted ID Notifications!)
    if (topRight && u.isLoggedIn && !document.getElementById('notifBellBtn')) {
      const bell = document.createElement('button');
      bell.type = 'button';
      bell.id = 'notifBellBtn';
      bell.className = 'notif-bell-btn';
      bell.setAttribute('aria-label', 'Notifications');
      bell.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span id="notifBellBadge" class="notif-bell-badge" style="display:none;">0</span>`;
      topRight.insertBefore(bell, topRight.firstChild);

      const loadInbox = async (openModal = false) => {
        try {
          const r = await (await fetch(this.api('/api/notifications'), { headers: this.authHeaders() })).json();
          if (!r.ok) return;
          const badge = document.getElementById('notifBellBadge');
          if (badge) {
            badge.textContent = r.unread > 9 ? '9+' : String(r.unread || 0);
            badge.style.display = r.unread > 0 ? 'inline-flex' : 'none';
          }
          if (openModal) this._openInboxModal(r.items || []);
        } catch (_) {}
      };
      bell.onclick = () => loadInbox(true);
      loadInbox(false);

      if (window.io && !window.__tivoNotifSocketBound) {
        window.__tivoNotifSocketBound = true;
        try {
          const ns = window.io(window.TCG_API_BASE || undefined);
          ns.on('notification:new', ({ targetUserId, item }) => {
            if (!targetUserId || targetUserId === 'ALL' || targetUserId === u.userId) {
              this.showToast(`🔔 ${item.title}: ${item.body}`);
              loadInbox(false);
            }
          });
        } catch (_) {}
      }
    }
    return u;
  },
  _openInboxModal(items) {
    let m = document.getElementById('tivoInboxModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'tivoInboxModal';
      m.className = 'modal-overlay';
      m.innerHTML = `
        <div class="modal-box" style="max-width:480px;max-height:82dvh;display:flex;flex-direction:column;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <strong style="font-size:15px;">${this.escapeHtml(window.TCG_I18N?.t('inbox_title') || 'သတိပေးချက်များ')}</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="closeInboxBtn">✕</button>
          </div>
          <div id="tivoInboxBody" style="overflow-y:auto;flex:1;"></div>
        </div>`;
      document.body.appendChild(m);
      m.onclick = (e) => { if (e.target === m) m.classList.remove('open'); };
      document.getElementById('closeInboxBtn').onclick = () => m.classList.remove('open');
    }
    const body = document.getElementById('tivoInboxBody');
    body.innerHTML = items.length
      ? items.map((x) => `<a href="${this.escapeHtml(x.url || '/')}" class="inbox-item-row ${x.read ? '' : 'unread'}"><div style="font-size:13px;font-weight:800;color:#F8FAFC;">${this.escapeHtml(x.title)}</div><div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${this.escapeHtml(x.body)}</div><div style="font-size:10.5px;color:var(--text-muted);margin-top:4px;">${this.timeAgo(x.createdAt)}</div></a>`).join('')
      : `<div style="text-align:center;padding:28px 12px;color:var(--text-secondary);font-size:13px;">${this.escapeHtml(window.TCG_I18N?.t('inbox_empty') || 'သတိပေးချက် မရှိသေးပါ။')}</div>`;
    m.classList.add('open');
    fetch(this.api('/api/notifications/read'), { method: 'POST', headers: this.authHeaders() }).then(() => {
      const b = document.getElementById('notifBellBadge');
      if (b) b.style.display = 'none';
    }).catch(() => {});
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
    return `${Math.round(Number(num || 0)).toLocaleString('en-US')} MMK`;
  },
  formatThb(mmk, rate = 130) {
    return `${(Number(mmk || 0) / Number(rate || 130)).toFixed(2)} THB`;
  },
  qrImageUrl(data, size = 210) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(String(data || ''))}`;
  },
  luhnCheck(cardNum) {
    const digits = String(cardNum || '').replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return false;
    let sum = 0, dbl = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let n = parseInt(digits[i], 10);
      if (dbl) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      dbl = !dbl;
    }
    return sum % 10 === 0;
  },
  formatUsd(mmk, rate = 4500) {
    return `$${(Number(mmk || 0) / Number(rate || 4500)).toFixed(2)} USD`;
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
