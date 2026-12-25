window.TCG_API_BASE = '';
window.TCG = {
  api(p) { return `${window.TCG_API_BASE}${p}`; },
  getToken() { return localStorage.getItem('tcg_auth_token') || ''; },
  authHeaders(extra = {}) {
    const tok = this.getToken();
    return { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...extra };
  },
  setSession(token, user) {
    if (token) localStorage.setItem('tcg_auth_token', token);
    if (user) localStorage.setItem('tcg_user_profile', JSON.stringify(user));
  },
  async clearSession() {
    try { if (this.getToken()) await fetch(this.api('/api/auth/logout'), { method: 'POST', headers: this.authHeaders() }); } catch (_) {}
    try { window.google?.accounts?.id?.disableAutoSelect(); } catch (_) {}
    localStorage.removeItem('tcg_auth_token');
    localStorage.removeItem('tcg_user_profile');
  },
  async syncAuthSession() {
    const tok = this.getToken();
    if (!tok) return null;
    try {
      const r = await fetch(this.api('/api/auth/me'), { headers: this.authHeaders() });
      if (r.ok) { const d = await r.json(); if (d.ok && d.user) { localStorage.setItem('tcg_user_profile', JSON.stringify(d.user)); return d.user; } }
      if (r.status === 401) { localStorage.removeItem('tcg_auth_token'); localStorage.removeItem('tcg_user_profile'); return null; }
    } catch (_) {}
    return this.getUser().isLoggedIn ? this.getUser() : null;
  },
  getUser() {
    try { const s = JSON.parse(localStorage.getItem('tcg_user_profile') || 'null'); if (s && s.userId && this.getToken()) return { ...s, isLoggedIn: true }; } catch (_) {}
    return { userId: '', name: '', avatar: '/assets/images/tivo-logo.svg', isLoggedIn: false };
  },
  saveUser(p) { localStorage.setItem('tcg_user_profile', JSON.stringify(p)); },
  getTheme() {
    const s = localStorage.getItem('tcg_theme');
    if (s && ['light', 'blue', 'gold'].includes(s)) return s;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'blue';
  },
  setTheme(theme) {
    const t = ['light', 'blue', 'gold'].includes(theme) ? theme : 'blue';
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('tcg_theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#FFFFFF' : t === 'gold' ? '#090A0F' : '#060B16');
    document.querySelectorAll('[data-theme-btn]').forEach((b) => b.classList.toggle('active', b.dataset.themeBtn === t));
  },
  escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
  cleanPublicText(s, fb = '') { return String(s || '').replace(/https?:\/\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim() || fb; },
  timeAgo(iso) {
    if (!iso) return '';
    const d = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    return d < 60 ? `${d}s` : d < 3600 ? `${Math.floor(d / 60)}m` : d < 86400 ? `${Math.floor(d / 3600)}h` : `${Math.floor(d / 86400)}d`;
  },
  fileToBase64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); },
  showToast(msg) {
    let el = document.getElementById('t4Toast');
    if (!el) { el = document.createElement('div'); el.id = 't4Toast'; el.className = 't4-toast'; document.body.appendChild(el); }
    el.textContent = msg; el.style.display = 'block';
    clearTimeout(window.__t4ToastTimer);
    window.__t4ToastTimer = setTimeout(() => (el.style.display = 'none'), 3500);
  },
  _ensureDialog() {
    let ov = document.getElementById('t4DialogOverlay');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 't4DialogOverlay'; ov.className = 't4-dialog-overlay';
      ov.innerHTML = `<div class="t4-dialog-box" style="max-width:440px;"><div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;"><img src="/assets/images/tivo-logo.svg" style="width:28px;height:28px;" /><strong id="t4DlgTitle" style="font-size:15.5px;font-weight:900;">TIVO</strong></div><p id="t4DlgMsg" style="font-size:13.5px;color:var(--text-secondary);margin-bottom:14px;"></p><input id="t4DlgInput" class="field-input" style="display:none;margin-bottom:14px;" /><div style="display:flex;gap:10px;justify-content:flex-end;"><button type="button" class="btn btn-ghost btn-sm" id="t4DlgCancel">Cancel</button><button type="button" class="btn btn-primary btn-sm" id="t4DlgOk">OK</button></div></div>`;
      document.body.appendChild(ov);
    }
    return ov;
  },
  confirmDialog({ title = 'TIVO', message = '', confirmText = 'OK', cancelText = 'Cancel', danger = false } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialog();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      document.getElementById('t4DlgInput').style.display = 'none';
      const c = document.getElementById('t4DlgCancel'), o = document.getElementById('t4DlgOk');
      c.style.display = 'inline-flex'; c.textContent = cancelText; o.textContent = confirmText;
      o.className = danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';
      ov.classList.add('open');
      c.onclick = () => { ov.classList.remove('open'); resolve(false); };
      o.onclick = () => { ov.classList.remove('open'); resolve(true); };
    });
  },
  alertDialog({ title = 'TIVO', message = '', okText = 'OK' } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialog();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      document.getElementById('t4DlgInput').style.display = 'none';
      document.getElementById('t4DlgCancel').style.display = 'none';
      const o = document.getElementById('t4DlgOk'); o.textContent = okText; o.className = 'btn btn-primary btn-sm';
      ov.classList.add('open');
      o.onclick = () => { ov.classList.remove('open'); resolve(true); };
    });
  },
  promptDialog({ title = 'TIVO', message = '', placeholder = '', defaultValue = '', confirmText = 'OK' } = {}) {
    return new Promise((resolve) => {
      const ov = this._ensureDialog();
      document.getElementById('t4DlgTitle').textContent = title;
      document.getElementById('t4DlgMsg').textContent = message;
      const inp = document.getElementById('t4DlgInput'); inp.style.display = 'block'; inp.placeholder = placeholder; inp.value = defaultValue;
      const c = document.getElementById('t4DlgCancel'), o = document.getElementById('t4DlgOk');
      c.style.display = 'inline-flex'; o.textContent = confirmText; o.className = 'btn btn-primary btn-sm';
      ov.classList.add('open');
      setTimeout(() => inp.focus(), 40);
      c.onclick = () => { ov.classList.remove('open'); resolve(null); };
      o.onclick = () => { ov.classList.remove('open'); resolve(inp.value.trim()); };
    });
  },
  openShareSheet({ title = 'TIVO', text = '', url = location.href } = {}) {
    let ov = document.getElementById('t4ShareSheet');
    if (!ov) { ov = document.createElement('div'); ov.id = 't4ShareSheet'; ov.className = 'sheet-overlay'; document.body.appendChild(ov); }
    const encU = encodeURIComponent(url), encT = encodeURIComponent(`${title} — ${text}`);
    ov.innerHTML = `<div class="sheet-box" style="max-width:440px;"><div class="section-head"><strong class="section-label">${this.escapeHtml(window.TCG_I18N.t('fb_share', 'Share'))}</strong><button type="button" class="btn btn-ghost btn-sm" id="closeShareBtn">✕</button></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;"><a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encU}"><svg width="26" height="26" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#1877F2"/><path d="M22 33V21.5h3.8l.6-4.5H22v-2.9c0-1.3.4-2.2 2.2-2.2h2.4V7.9c-.4-.1-1.9-.2-3.5-.2-3.5 0-5.9 2.1-5.9 6V17h-4v4.5h4V33H22z" fill="#FFF"/></svg><span style="font-size:11.5px;">Facebook</span></a><a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encU}&text=${encT}"><svg width="26" height="26" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#26A5E4"/><path d="M9.6 19.6l19.6-7.6c.9-.3 1.7.2 1.4 1.6l-3.3 15.7c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2l-11.5 7.2-4.9-1.5c-1.1-.3-1.1-1.1.2-1.7z" fill="#FFF"/></svg><span style="font-size:11.5px;">Telegram</span></a><button type="button" class="btn btn-ghost" id="copyShareLinkBtn" style="flex-direction:column;padding:12px;"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span style="font-size:11.5px;">Copy Link</span></button></div></div>`;
    ov.classList.add('open');
    ov.querySelector('#closeShareBtn').onclick = () => ov.classList.remove('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
    ov.querySelector('#copyShareLinkBtn').onclick = async () => { try { await navigator.clipboard.writeText(url); } catch (_) {} this.showToast('Link Copied ✓'); ov.classList.remove('open'); };
  },
  renderSocialLogos(container, socialUrls) {
    if (!container || !socialUrls) return;
    container.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:10px;">${[['telegram','Telegram','#26A5E4'],['facebook','Facebook','#1877F2'],['tiktok','TikTok','#64748B'],['viber','Viber','#7360F2']].filter(([k]) => socialUrls[k]).map(([k,l,c]) => `<a href="${this.escapeHtml(socialUrls[k])}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" style="border-color:${c};">${l} ↗</a>`).join('')}</div>`;
  },
  _urlBase64ToUint8Array(b64) {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
  },
  async enableWebPush({ role = 'user', prefs = {} } = {}) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return { ok: false, error: 'Background Push not supported on this browser.' };
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return { ok: false, error: 'Notification permission denied.' };
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const keyRes = await (await fetch(this.api('/api/push/vapid-public-key'))).json();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this._urlBase64ToUint8Array(keyRes.publicKey) });
    const u = this.getUser();
    await fetch(this.api('/api/push/subscribe'), { method: 'POST', headers: this.authHeaders(), body: JSON.stringify({ subscription: sub, role, userId: u.userId, lang: window.TCG_I18N.detectLang(), prefs }) });
    return { ok: true };
  },
  async disableWebPush() {
    if (!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) { await fetch(this.api('/api/push/unsubscribe'), { method: 'POST', headers: this.authHeaders(), body: JSON.stringify({ endpoint: sub.endpoint }) }); await sub.unsubscribe(); }
  },
  _openInboxModal(items) {
    let ov = document.getElementById('t4InboxModal');
    if (!ov) { ov = document.createElement('div'); ov.id = 't4InboxModal'; ov.className = 'sheet-overlay'; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="sheet-box" style="max-width:480px;"><div class="section-head"><strong class="section-label">${this.escapeHtml(window.TCG_I18N.t('inbox_title'))}</strong><button type="button" class="btn btn-ghost btn-sm" id="closeInboxBtn">✕</button></div><div style="display:flex;flex-direction:column;gap:8px;max-height:65vh;overflow-y:auto;">${items.length ? items.map((n) => `<a href="${this.escapeHtml(n.externalUrl || n.url || '/')}" ${n.externalUrl ? 'target="_blank" rel="noopener"' : ''} style="display:block;padding:12px;border-radius:12px;background:var(--bg-card);border:1px solid ${n.read ? 'var(--border)' : 'var(--border-strong)'};"><div style="font-size:13px;font-weight:900;">${this.escapeHtml(n.title)}</div><div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${this.escapeHtml(n.body)}</div><div style="font-size:10.5px;color:var(--text-muted);margin-top:4px;">${this.timeAgo(n.createdAt)}</div></a>`).join('') : `<div style="text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">${this.escapeHtml(window.TCG_I18N.t('inbox_empty'))}</div>`}</div></div>`;
    ov.classList.add('open');
    ov.querySelector('#closeInboxBtn').onclick = () => ov.classList.remove('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
  },
  async initShell({ requireAuth = false } = {}) {
    this.setTheme(this.getTheme());
    document.querySelectorAll('[data-theme-btn]').forEach((b) => { b.onclick = () => this.setTheme(b.dataset.themeBtn); });
    if (window.TCG_I18N) window.TCG_I18N.applyDOM();
    const langBtn = document.getElementById('headerLangBtn');
    if (langBtn && window.TCG_I18N) {
      langBtn.onclick = () => {
        const order = ['my', 'en', 'th'];
        const next = order[(order.indexOf(window.TCG_I18N.detectLang()) + 1) % order.length];
        window.TCG_I18N.setLang(next, false);
        this.showToast(`✓ ${window.TCG_I18N.meta[next].name}`);
      };
    }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    if (window.TIVO_MOTION) {
      fetch(this.api('/api/season')).then((r) => r.json()).then((d) => {
        window.TIVO_MOTION.initSeasonCanvas(d?.season?.id || 'winter');
      }).catch(() => window.TIVO_MOTION.initSeasonCanvas('winter'));
    }
    const user = await this.syncAuthSession();
    if (requireAuth && !user) { location.replace('/auth.html'); return null; }
    if (user) {
      const av = document.getElementById('headerUserAvatar'), nm = document.getElementById('headerUserName');
      if (av) av.src = user.avatar || '/assets/images/tivo-logo.svg';
      if (nm) nm.textContent = user.name || 'Member';
      const bell = document.getElementById('headerInboxBtn'), badge = document.getElementById('headerInboxBadge');
      if (bell) {
        const loadInbox = async () => {
          try {
            const d = await (await fetch(this.api('/api/notifications'), { headers: this.authHeaders() })).json();
            if (d.ok && badge) { badge.style.display = d.unread > 0 ? 'flex' : 'none'; badge.textContent = d.unread > 9 ? '9+' : String(d.unread); }
            return d.items || [];
          } catch (_) { return []; }
        };
        loadInbox();
        bell.onclick = async () => { const items = await loadInbox(); this._openInboxModal(items); fetch(this.api('/api/notifications/read'), { method: 'POST', headers: this.authHeaders() }).catch(() => {}); if (badge) badge.style.display = 'none'; };
      }
    }
    return user;
  },
};
