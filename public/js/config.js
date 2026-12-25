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
  openShareSheet({ title, text, url }) {
    const shareUrl = url || location.href;
    const shareTitle = title || 'TIVO Gaming Shop';
    const shareText = text || 'Watch live & top up on TIVO Gaming Shop!';
    let modal = document.getElementById('tcgShareModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tcgShareModal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal-box">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <strong style="font-size:15px;">ဆိုရှယ်အက်ပ်များသို့ မျှဝေရန်</strong>
            <button type="button" class="btn btn-ghost btn-sm" id="closeShareModalBtn">ပိတ်မည်</button>
          </div>
          <div id="sharePreviewText" style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;word-break:break-all;"></div>
          <div class="share-grid">
            <button type="button" class="share-platform-btn" id="shTelegram"><span style="width:28px;height:28px;border-radius:7px;background:#0088CC;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">TG</span>Telegram</button>
            <button type="button" class="share-platform-btn" id="shMessenger"><span style="width:28px;height:28px;border-radius:7px;background:linear-gradient(135deg,#00B2FF,#006AFF);display:inline-flex;align-items:center;justify-content:center;font-weight:900;">M</span>Messenger</button>
            <button type="button" class="share-platform-btn" id="shTikTok"><span style="width:28px;height:28px;border-radius:7px;background:#000;border:1px solid #334155;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">TT</span>TikTok</button>
            <button type="button" class="share-platform-btn" id="shFacebook"><span style="width:28px;height:28px;border-radius:7px;background:#1877F2;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">f</span>Facebook</button>
            <button type="button" class="share-platform-btn" id="shViber"><span style="width:28px;height:28px;border-radius:7px;background:#7360F2;display:inline-flex;align-items:center;justify-content:center;font-weight:900;">Vb</span>Viber</button>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-primary" id="shNativeBtn" style="flex:1;">ဖုန်းအက်ပ်ဖြင့် မျှဝေမည်</button>
            <button type="button" class="btn btn-ghost" id="shCopyBtn">Link ကူးမည်</button>
          </div>
        </div>`;
      document.body.appendChild(modal);
      modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
      document.getElementById('closeShareModalBtn').onclick = () => modal.classList.remove('open');
    }
    document.getElementById('sharePreviewText').textContent = `${shareTitle} — ${shareUrl}`;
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
      await navigator.clipboard?.writeText(`${shareTitle} ${shareUrl}`).catch(() => {});
      if (navigator.share) { try { await navigator.share({ title: shareTitle, text: shareText, url: shareUrl }); return; } catch (_) {} }
      this.showToast('Link ကူးပြီးပါပြီ — TikTok တွင် Paste ချ၍ မျှဝေနိုင်ပါသည်။');
      window.open('https://www.tiktok.com/', '_blank');
    };
    document.getElementById('shFacebook').onclick = () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encText}`, '_blank');
    document.getElementById('shViber').onclick = () => (window.location.href = `viber://forward?text=${encText}%20${encUrl}`);
    document.getElementById('shNativeBtn').onclick = async () => {
      if (navigator.share) { try { await navigator.share({ title: shareTitle, text: shareText, url: shareUrl }); modal.classList.remove('open'); return; } catch (_) {} }
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      this.showToast('Link ကူးပြီးပါပြီ!');
    };
    document.getElementById('shCopyBtn').onclick = async () => {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      document.getElementById('shCopyBtn').textContent = 'ကူးပြီး ✓';
      setTimeout(() => (document.getElementById('shCopyBtn').textContent = 'Link ကူးမည်'), 1800);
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

    // Inject In-App Notification Bell into Topbar (Receives ALL Broadcast & Targeted ID Notifications!)
    const topRight = document.querySelector('.topbar-right');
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
