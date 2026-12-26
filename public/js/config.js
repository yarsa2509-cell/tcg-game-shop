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
  saveUser(p) {
    localStorage.setItem('tcg_user_profile', JSON.stringify(p));
    const av = document.getElementById('headerUserAvatar');
    const nm = document.getElementById('headerUserName');
    if (av && p?.avatar) av.src = p.avatar.startsWith('data:') ? p.avatar : `${p.avatar}${p.avatar.includes('?') ? '&' : '?'}t=${Date.now()}`;
    if (nm && p?.name) nm.textContent = p.name;
  },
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
    ov.innerHTML = `<div class="sheet-box" style="max-width:460px;">
      <div class="section-head"><strong class="section-label">${this.escapeHtml(window.TCG_I18N.t('fb_share', 'Share'))}</strong><button type="button" class="btn btn-ghost btn-sm" id="closeShareBtn"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encU}"><img src="/assets/images/social-facebook.svg" style="width:32px;height:32px;border-radius:8px;" alt="Facebook"/><span style="font-size:11.5px;">Facebook</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encU}&text=${encT}"><img src="/assets/images/social-telegram.svg" style="width:32px;height:32px;border-radius:8px;" alt="Telegram"/><span style="font-size:11.5px;">Telegram</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="fb-messenger://share/?link=${encU}"><img src="/assets/images/social-messenger.svg" style="width:32px;height:32px;border-radius:8px;" alt="Messenger"/><span style="font-size:11.5px;">Messenger</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://www.tiktok.com/"><img src="/assets/images/social-tiktok.svg" style="width:32px;height:32px;border-radius:8px;" alt="TikTok"/><span style="font-size:11.5px;">TikTok</span></a>
        <a class="btn btn-ghost" style="flex-direction:column;padding:12px;" target="_blank" rel="noopener" href="https://www.youtube.com/"><img src="/assets/images/social-youtube.svg" style="width:32px;height:32px;border-radius:8px;" alt="YouTube"/><span style="font-size:11.5px;">YouTube</span></a>
        <button type="button" class="btn btn-ghost" id="copyShareLinkBtn" style="flex-direction:column;padding:12px;"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span style="font-size:11.5px;">Copy Link</span></button>
      </div>
    </div>`;
    ov.classList.add('open');
    ov.querySelector('#closeShareBtn').onclick = () => ov.classList.remove('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
    ov.querySelector('#copyShareLinkBtn').onclick = async () => { try { await navigator.clipboard.writeText(url); } catch (_) {} this.showToast('Link Copied!'); ov.classList.remove('open'); };
  },
  renderSocialLogos(container, socialUrls, socialLogos = {}) {
    if (!container || !socialUrls) return false;
    const defs = [
      ['facebook', 'Facebook', '#1877F2', '/assets/images/social-facebook.svg'],
      ['tiktok', 'TikTok', '#FE2C55', '/assets/images/social-tiktok.svg'],
      ['telegram', 'Telegram', '#26A5E4', '/assets/images/social-telegram.svg'],
      ['messenger', 'Messenger', '#0084FF', '/assets/images/social-messenger.svg'],
      ['youtube', 'YouTube', '#FF0000', '/assets/images/social-youtube.svg'],
      ['viber', 'Viber', '#7360F2', '/assets/images/social-viber.svg'],
    ];
    const active = defs.filter(([k]) => socialUrls[k] && String(socialUrls[k]).trim());
    if (!active.length) { container.innerHTML = ''; return false; }
    container.innerHTML = `<div class="official-social-row">${active.map(([k, l, c, fb]) => {
      const url = String(socialUrls[k]).trim();
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      const ico = (socialLogos && socialLogos[k]) || fb;
      return `<a href="${this.escapeHtml(href)}" target="_blank" rel="noopener" class="official-social-pill" style="--soc-c:${c};"><img src="${this.escapeHtml(ico)}" alt="${l}" /><span>${l}</span></a>`;
    }).join('')}</div>`;
    return true;
  },
  _initSiteWideAi(user) {
    if (!user || document.getElementById('tivoAiFab')) return;
    const p = location.pathname.toLowerCase();
    const pageKey = p.includes('wallet') ? 'wallet' : p.includes('arena') ? 'arena' : p.includes('live') ? 'live' : p.includes('profile') ? 'profile' : p.includes('support') ? 'support' : 'store';
    const quickMap = {
      store: ['လက်ရှိ လျှော့ဈေး Package များ', 'MLBB / PUBG စိန်ဝယ်နည်း', 'ငွေလဲနှုန်း စစ်မည်'],
      wallet: ['KBZPay / WavePay ငွေဖြည့်နည်း', 'ထိုင်းဘဏ် / Visa ငွေလဲနှုန်း', 'TIVO Card ဘယ်လိုသုံးရလဲ'],
      arena: ['ပြိုင်ပွဲဖောင် အဆင့်ဆင့်ဖြည့်နည်း', 'MLBB 1v1 Meta Hero အကြံပြုပါ', 'PUBG TDM လက်နက်အကြံပြုပါ'],
      live: ['ပြိုင်ပွဲ Live ဘယ်မှာကြည့်ရမလဲ', 'Highlights ဘယ်လိုရှာမလဲ'],
      profile: ['ပြိုင်ပွဲဖောင်တင်နည်း', 'လက်ရှိ လျှော့ဈေး Package များ'],
      support: ['လက်ရှိ လျှော့ဈေး Package များ', 'ပြိုင်ပွဲဖောင် အဆင့်ဆင့်ဖြည့်နည်း'],
    };
    const quickBtns = quickMap[pageKey] || quickMap.store;

    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'tivoAiFab';
    fab.className = 'tivo-ai-fab';
    fab.innerHTML = `<svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 3l2.2 4.8L19 10l-4.8 2.2L12 17l-2.2-4.8L5 10l4.8-2.2L12 3z"/><path d="M19 16l1 2.2L22 19l-2 1-1 2-1-2-2-1 2-.8L19 16z"/></svg><span>TIVO AI</span>`;
    document.body.appendChild(fab);

    const drawer = document.createElement('div');
    drawer.id = 'tivoAiDrawer';
    drawer.className = 'sheet-overlay';
    drawer.innerHTML = `<div class="sheet-box" style="max-width:480px;padding:14px;">
      <div class="section-head sheet-sticky-head" style="margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <img src="/assets/images/tivo-logo.svg" style="width:28px;height:28px;" alt="TIVO" />
          <div><strong style="font-size:14.5px;display:block;line-height:1.15;">TIVO AI Assistant</strong><span style="font-size:10.5px;color:var(--accent-light);font-weight:800;">၂၄ နာရီ စမတ်အကူအညီ</span></div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="tivoAiCloseBtn">✕</button>
      </div>
      <div class="mode-chip-row" id="tivoAiQuickRow" style="margin-bottom:10px;">
        ${quickBtns.map((q) => `<button type="button" class="mode-chip tivo-ai-q" data-q="${this.escapeHtml(q)}" style="font-size:11px;padding:5px 9px;">${this.escapeHtml(q)}</button>`).join('')}
      </div>
      <div id="tivoAiMessages" class="tivo-ai-feed">
        <div class="tivo-ai-msg ai">မင်္ဂလာပါ ${this.escapeHtml(user.name || 'Member')}! TIVO AI ပါ — အပေါ်က Quick ခလုတ်ကိုနှိပ်၍ဖြစ်စေ၊ လိုချင်တာရိုက်မေး၍ဖြစ်စေ ချက်ချင်းမေးနိုင်ပါတယ်။</div>
      </div>
      <div id="tivoAiSocialWrap" style="margin-top:8px;"></div>
      <form id="tivoAiForm" style="display:flex;gap:6px;margin-top:8px;">
        <input id="tivoAiInp" class="field-input" style="flex:1;padding:8px 11px;font-size:12.5px;" placeholder="TIVO AI ကို မေးမြန်းရန်..." />
        <button type="submit" class="btn btn-primary btn-sm" id="tivoAiSendBtn">မေးမည်</button>
      </form>
    </div>`;
    document.body.appendChild(drawer);

    const history = [];
    const feed = drawer.querySelector('#tivoAiMessages');
    const inp = drawer.querySelector('#tivoAiInp');
    const sendBtn = drawer.querySelector('#tivoAiSendBtn');

    let socialLoaded = false;
    fab.onclick = async () => {
      drawer.classList.add('open');
      if (!socialLoaded) {
        socialLoaded = true;
        try {
          const b = await (await fetch(this.api('/api/bootstrap'))).json();
          if (b.socialUrls) this.renderSocialLogos(drawer.querySelector('#tivoAiSocialWrap'), b.socialUrls, b.socialLogos);
        } catch (_) {}
      }
    };
    drawer.querySelector('#tivoAiCloseBtn').onclick = () => drawer.classList.remove('open');
    drawer.onclick = (e) => { if (e.target === drawer) drawer.classList.remove('open'); };

    const askAi = async (txt) => {
      const q = String(txt || '').trim();
      if (!q) return;
      history.push({ role: 'user', text: q });
      const uEl = document.createElement('div');
      uEl.className = 'tivo-ai-msg user';
      uEl.textContent = q;
      feed.appendChild(uEl);
      const waitEl = document.createElement('div');
      waitEl.className = 'tivo-ai-msg ai';
      waitEl.textContent = 'စဉ်းစားနေသည်...';
      feed.appendChild(waitEl);
      feed.scrollTop = feed.scrollHeight;
      sendBtn.disabled = true;
      try {
        const res = await (await fetch(this.api('/api/ai/assist'), {
          method: 'POST', headers: this.authHeaders(),
          body: JSON.stringify({ text: q, page: pageKey, lang: window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my', history: history.slice(-6) }),
        })).json();
        const ans = res.reply || res.error || 'Error';
        waitEl.textContent = ans;
        history.push({ role: 'assistant', text: ans });
      } catch (_) {
        waitEl.textContent = 'ချိတ်ဆက်မှု ခဏပြတ်တောက်နေပါသည် — ထပ်မံကြိုးစားပါ။';
      } finally {
        sendBtn.disabled = false;
        feed.scrollTop = feed.scrollHeight;
      }
    };

    drawer.querySelectorAll('.tivo-ai-q').forEach((b) => { b.onclick = () => askAi(b.dataset.q); });
    drawer.querySelector('#tivoAiForm').onsubmit = (e) => {
      e.preventDefault();
      const v = inp.value.trim();
      if (!v) return;
      inp.value = '';
      askAi(v);
    };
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
    const oldSub = await reg.pushManager.getSubscription();
    if (oldSub) { try { await oldSub.unsubscribe(); } catch (_) {} }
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
    ov.innerHTML = `<div class="sheet-box" style="max-width:480px;"><div class="section-head"><strong class="section-label">${this.escapeHtml(window.TCG_I18N.t('inbox_title'))}</strong><button type="button" class="btn btn-ghost btn-sm" id="closeInboxBtn"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div style="display:flex;flex-direction:column;gap:8px;max-height:65vh;overflow-y:auto;">${items.length ? items.map((n) => `<a href="${this.escapeHtml(n.externalUrl || n.url || '/')}" ${n.externalUrl ? 'target="_blank" rel="noopener"' : ''} style="display:block;padding:12px;border-radius:12px;background:var(--bg-card);border:1px solid ${n.read ? 'var(--border)' : 'var(--border-strong)'};"><div style="font-size:13px;font-weight:900;">${this.escapeHtml(n.title)}</div><div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${this.escapeHtml(n.body)}</div><div style="font-size:10.5px;color:var(--text-muted);margin-top:4px;">${this.timeAgo(n.createdAt)}</div></a>`).join('') : `<div style="text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">${this.escapeHtml(window.TCG_I18N.t('inbox_empty'))}</div>`}</div></div>`;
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
        this.showToast(`${window.TCG_I18N.meta[next].name}`);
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
            const d = await (await fetch(this.api(`/api/notifications?lang=${encodeURIComponent(window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my')}`), { headers: this.authHeaders() })).json();
            if (d.ok && badge) { badge.style.display = d.unread > 0 ? 'flex' : 'none'; badge.textContent = d.unread > 9 ? '9+' : String(d.unread); }
            return d.items || [];
          } catch (_) { return []; }
        };
        loadInbox();
        bell.onclick = async () => { const items = await loadInbox(); this._openInboxModal(items); fetch(this.api('/api/notifications/read'), { method: 'POST', headers: this.authHeaders() }).catch(() => {}); if (badge) badge.style.display = 'none'; };
      }
    }
    if (user) this._initSiteWideAi(user);
    return user;
  },
};
