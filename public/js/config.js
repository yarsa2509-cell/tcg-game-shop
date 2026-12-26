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
    window.dispatchEvent(new CustomEvent('tivo:themechange', { detail: { theme: t } }));
  },
  escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
  tgHref(handleOrUrl) {
    const v = String(handleOrUrl || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    return `https://t.me/${v.replace(/^@+/, '')}`;
  },
  linkify(text) {
    const safe = this.escapeHtml(text || '');
    const tokens = [];
    // 1. Custom hidden-URL links: [Custom Text](https://...) -> shows ONLY custom text in vibrant blue!
    let out = safe.replace(/\[([^\]]{1,80})\]\((https?:\/\/[^\s)]+|t\.me\/[^\s)]+)\)/gi, (_, lbl, rawUrl) => {
      const href = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const idx = tokens.length;
      tokens.push(`<a href="${href}" target="_blank" rel="noopener" class="tivo-custom-link-btn">${lbl} ↗</a>`);
      return `__TIVO_LNK_${idx}__`;
    });
    // 2. Bare URLs -> vibrant blue clickable links
    out = out.replace(/(https?:\/\/[^\s<)]+)/gi, (u) => {
      const idx = tokens.length;
      tokens.push(`<a href="${u}" target="_blank" rel="noopener" class="tivo-blue-link">${u} ↗</a>`);
      return `__TIVO_LNK_${idx}__`;
    });
    // 3. Telegram @username -> vibrant blue direct Telegram link
    out = out.replace(/(^|[\s(])@([a-zA-Z0-9_]{4,32})\b/g, (m, pre, user) => {
      const idx = tokens.length;
      tokens.push(`${pre}<a href="https://t.me/${user}" target="_blank" rel="noopener" class="tivo-blue-link">@${user} ↗</a>`);
      return `__TIVO_LNK_${idx}__`;
    });
    return out.replace(/__TIVO_LNK_(\d+)__/g, (_, i) => tokens[Number(i)] || '');
  },
  formatAiMarkdown(text) {
    let html = this.linkify(text || '');
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/`([^`\n]+)`/g, '<code style="background:rgba(59,130,246,0.16);padding:1px 5px;border-radius:5px;font-size:11.5px;">$1</code>');
    return html;
  },
  renderCompactGallery(images = [], videos = [], fallbackPoster = '') {
    const imgs = (Array.isArray(images) ? images : []).filter(Boolean);
    if (!imgs.length && fallbackPoster) imgs.push(fallbackPoster);
    const vids = (Array.isArray(videos) ? videos : []).filter(Boolean);
    if (!imgs.length && !vids.length) return '';
    const galId = `gal-${Math.random().toString(36).slice(2, 9)}`;
    window._tivoGalleries = window._tivoGalleries || {};
    window._tivoGalleries[galId] = imgs;
    let html = '';
    if (imgs.length === 1) {
      html += `<div class="wager-media-box" style="cursor:zoom-in;" onclick="window.TCG.openLightbox('${galId}',0)"><img src="${this.escapeHtml(imgs[0])}" onerror="this.parentElement.style.display='none'" alt="Media" /></div>`;
    } else if (imgs.length > 1) {
      const show = imgs.slice(0, 4);
      const extra = imgs.length - show.length;
      html += `<div class="compact-media-grid">${show.map((u, idx) => `
        <button type="button" class="cmg-tile" onclick="window.TCG.openLightbox('${galId}',${idx})">
          <img src="${this.escapeHtml(u)}" onerror="this.style.opacity='0.2'" alt="Photo ${idx + 1}" />
          ${idx === 3 && extra > 0 ? `<span class="cmg-more">+${extra}</span>` : ''}
        </button>`).join('')}</div>`;
    }
    if (vids.length) {
      html += `<div class="compact-video-row">${vids.map((v, i) => `
        <button type="button" class="cvr-chip" onclick="window.TCG.openVideoModal('${this.escapeHtml(v)}')">
          <svg class="ui-ico" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span>Video ${i + 1}</span>
        </button>`).join('')}</div>`;
    }
    return html;
  },
  openLightbox(galId, startIdx = 0) {
    const imgs = (window._tivoGalleries && window._tivoGalleries[galId]) || [];
    if (!imgs.length) return;
    let cur = Math.max(0, Math.min(imgs.length - 1, Number(startIdx) || 0));
    let ov = document.getElementById('tivoLightboxModal');
    if (!ov) { ov = document.createElement('div'); ov.id = 'tivoLightboxModal'; ov.className = 'sheet-overlay'; ov.style.zIndex = '999'; document.body.appendChild(ov); }
    const draw = () => {
      ov.innerHTML = `<div class="sheet-box" style="max-width:740px;padding:12px;text-align:center;">
        <div class="section-head" style="margin-bottom:8px;">
          <strong style="font-size:13px;">ပုံ (${cur + 1} / ${imgs.length})</strong>
          <button type="button" class="btn btn-ghost btn-sm" id="lbCloseBtn">✕</button>
        </div>
        <img src="${this.escapeHtml(imgs[cur])}" style="max-width:100%;max-height:70dvh;border-radius:10px;object-fit:contain;background:#000;" />
        ${imgs.length > 1 ? `<div style="display:flex;justify-content:center;gap:10px;margin-top:10px;">
          <button type="button" class="btn btn-ghost btn-sm" id="lbPrevBtn">← ရှေ့ပုံ</button>
          <button type="button" class="btn btn-primary btn-sm" id="lbNextBtn">နောက်ပုံ →</button>
        </div>` : ''}
      </div>`;
      ov.querySelector('#lbCloseBtn').onclick = () => ov.classList.remove('open');
      ov.querySelector('#lbPrevBtn')?.addEventListener('click', () => { cur = (cur - 1 + imgs.length) % imgs.length; draw(); });
      ov.querySelector('#lbNextBtn')?.addEventListener('click', () => { cur = (cur + 1) % imgs.length; draw(); });
    };
    draw();
    ov.classList.add('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
  },
  openVideoModal(url) {
    let ov = document.getElementById('tivoVideoPopModal');
    if (!ov) { ov = document.createElement('div'); ov.id = 'tivoVideoPopModal'; ov.className = 'sheet-overlay'; ov.style.zIndex = '999'; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="sheet-box" style="max-width:720px;padding:12px;">
      <div class="section-head" style="margin-bottom:8px;"><strong style="font-size:13.5px;">Video Player</strong><button type="button" class="btn btn-ghost btn-sm" id="vpCloseBtn">✕</button></div>
      <video src="${this.escapeHtml(url)}" controls autoplay playsinline style="width:100%;max-height:72dvh;border-radius:10px;background:#000;"></video>
    </div>`;
    ov.classList.add('open');
    const close = () => { const v = ov.querySelector('video'); if (v) v.pause(); ov.classList.remove('open'); };
    ov.querySelector('#vpCloseBtn').onclick = close;
    ov.onclick = (e) => { if (e.target === ov) close(); };
  },
  async openLinkBuilder(targetEl) {
    let ov = document.getElementById('tivoLinkBuilderModal');
    if (!ov) { ov = document.createElement('div'); ov.id = 'tivoLinkBuilderModal'; ov.className = 'sheet-overlay'; ov.style.zIndex = '999'; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="sheet-box" style="max-width:440px;">
      <div class="section-head" style="margin-bottom:10px;"><strong class="section-label">လင့်ခ် ထည့်သွင်းမည် (Link Builder)</strong><button type="button" class="btn btn-ghost btn-sm" id="lbldClose">✕</button></div>
      <div style="margin-bottom:10px;"><label class="field-label">လင့်ခ် URL *</label><input id="lbldUrl" class="field-input" placeholder="https://t.me/... သို့မဟုတ် https://..." /></div>
      <div style="margin-bottom:10px;"><label class="field-label">ပေါ်စေချင်သော စာသား (ဗလာထားလျှင် Link အပြည့်ပေါ်မည်)</label><input id="lbldLabel" class="field-input" placeholder="ဥပမာ - နှိပ်ပါ / Group ဝင်ရန် / ဆက်သွယ်ရန်" /></div>
      <div class="mode-chip-row" style="margin-bottom:12px;">
        <button type="button" class="mode-chip lbld-q" data-txt="နှိပ်ပါ">နှိပ်ပါ</button>
        <button type="button" class="mode-chip lbld-q" data-txt="Group ဝင်ရန်">Group ဝင်ရန်</button>
        <button type="button" class="mode-chip lbld-q" data-txt="Telegram ဆက်သွယ်ရန်">Telegram ဆက်သွယ်ရန်</button>
      </div>
      <button type="button" class="btn btn-primary" style="width:100%;" id="lbldInsertBtn">စာသားထဲသို့ လင့်ခ်ထည့်မည်</button>
    </div>`;
    ov.classList.add('open');
    ov.querySelector('#lbldClose').onclick = () => ov.classList.remove('open');
    ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
    ov.querySelectorAll('.lbld-q').forEach((b) => { b.onclick = () => { ov.querySelector('#lbldLabel').value = b.dataset.txt; }; });
    ov.querySelector('#lbldInsertBtn').onclick = () => {
      const rawUrl = ov.querySelector('#lbldUrl').value.trim();
      if (!rawUrl) return this.showToast('URL ထည့်ပါ');
      const fullUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const lbl = ov.querySelector('#lbldLabel').value.trim();
      const snippet = lbl ? `[${lbl}](${fullUrl})` : fullUrl;
      if (targetEl) {
        targetEl.value = (targetEl.value ? `${targetEl.value.trim()}
` : '') + snippet;
        targetEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      ov.classList.remove('open');
      this.showToast('လင့်ခ် ထည့်ပြီးပါပြီ!');
    };
  },
  compressImageFile(file, maxW = 1280) {
    return new Promise((resolve) => {
      if (!file || !file.type.startsWith('image/')) return resolve('');
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxW / (img.width || maxW));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.84));
        };
        img.onerror = () => resolve(reader.result);
        img.src = reader.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  },
  enhanceImageInput(input) {
    if (!input || input.dataset.tivoEnhanced || input.style.display === 'none' || input.dataset.noDropzone === '1' || input.id === 'avatarInput' || input.closest('.avatar-camera-wrap')) return;
    const acc = String(input.getAttribute('accept') || '').toLowerCase();
    if (!acc.includes('image')) return;
    input.dataset.tivoEnhanced = '1';
    const wrap = document.createElement('div');
    wrap.className = 'tivo-upload-wrap';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'tivo-upload-drop';
    trigger.innerHTML = `<svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><span class="tivo-upload-lbl">ပုံရွေးချယ်ရန် နှိပ်ပါ</span>`;
    const previewBox = document.createElement('div');
    previewBox.className = 'tivo-upload-preview';
    previewBox.style.display = 'none';
    previewBox.innerHTML = `<img class="tivo-up-thumb" alt="Preview" /><div class="tivo-up-meta"><div class="tivo-up-fname"></div><div style="display:flex;gap:6px;margin-top:4px;"><button type="button" class="btn btn-ghost btn-sm tivo-up-chg" style="padding:4px 8px;font-size:11px;white-space:nowrap;">ပုံပြောင်း</button><button type="button" class="btn btn-danger btn-sm tivo-up-rm" style="padding:4px 8px;font-size:11px;white-space:nowrap;">ဖျက်</button></div></div>`;
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    wrap.appendChild(trigger);
    wrap.appendChild(previewBox);
    input.classList.add('tivo-hidden-file-inp');

    const thumb = previewBox.querySelector('.tivo-up-thumb');
    const fname = previewBox.querySelector('.tivo-up-fname');
    const openPicker = () => input.click();
    trigger.onclick = openPicker;
    previewBox.querySelector('.tivo-up-chg').onclick = openPicker;
    thumb.onclick = () => { if (thumb.src) window.open(thumb.src, '_blank'); };
    previewBox.querySelector('.tivo-up-rm').onclick = () => {
      input.value = '';
      previewBox.style.display = 'none';
      trigger.style.display = 'flex';
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (!f) {
        previewBox.style.display = 'none';
        trigger.style.display = 'flex';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        thumb.src = reader.result;
        fname.textContent = `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`;
        trigger.style.display = 'none';
        previewBox.style.display = 'flex';
      };
      reader.readAsDataURL(f);
    });
  },
  enhanceVideoInput(input) {
    if (!input || input.dataset.tivoEnhanced || input.style.display === 'none') return;
    input.dataset.tivoEnhanced = '1';
    const isMulti = input.hasAttribute('multiple');
    const wrap = document.createElement('div');
    wrap.className = 'tivo-upload-wrap';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'tivo-upload-drop';
    trigger.innerHTML = `<svg class="ui-ico" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg><span>${isMulti ? 'ဗီဒီယိုများ ရွေးရန် (အများဆုံး ၅ ပုဒ်)' : 'ဗီဒီယို ရွေးချယ်ရန် နှိပ်ပါ'}</span>`;
    const listBox = document.createElement('div');
    listBox.className = 'tivo-multi-prev-row';
    listBox.style.display = 'none';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    wrap.appendChild(trigger);
    wrap.appendChild(listBox);
    input.classList.add('tivo-hidden-file-inp');
    trigger.onclick = () => input.click();
    input.addEventListener('change', () => {
      const files = [...(input.files || [])].slice(0, 5);
      if (!files.length) { listBox.style.display = 'none'; listBox.innerHTML = ''; return; }
      listBox.style.display = 'flex';
      listBox.innerHTML = files.map((f, i) => `<span class="cvr-chip">Video ${i + 1}: ${this.escapeHtml(f.name.slice(0, 14))}</span>`).join('') + `<button type="button" class="btn btn-danger btn-sm tivo-vclr" style="padding:3px 7px;font-size:11px;">ဖျက်</button>`;
      listBox.querySelector('.tivo-vclr').onclick = () => { input.value = ''; listBox.style.display = 'none'; input.dispatchEvent(new Event('change', { bubbles: true })); };
    });
  },
  enhanceAllImageInputs() {
    document.querySelectorAll('input[type="file"][accept*="image"]').forEach((el) => {
      if (!el.hasAttribute('multiple')) this.enhanceImageInput(el);
    });
    document.querySelectorAll('input[type="file"][accept*="video"]').forEach((el) => this.enhanceVideoInput(el));
  },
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
  normalizeSocialHref(kind, raw) {
    const v = String(raw || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (kind === 'viber' && /^viber:\/\//i.test(v)) return v;
    const clean = v.replace(/^@+/, '').replace(/^\/+/, '');
    if (kind === 'telegram') return /^(t\.me|telegram\.me)\//i.test(clean) ? `https://${clean}` : `https://t.me/${clean}`;
    if (kind === 'tiktok') return /tiktok\.com/i.test(clean) ? `https://${clean}` : `https://www.tiktok.com/@${clean}`;
    if (kind === 'facebook') return /(facebook\.com|fb\.com|fb\.me)/i.test(clean) ? `https://${clean}` : `https://www.facebook.com/${clean}`;
    if (kind === 'messenger') return /(m\.me|messenger\.com)/i.test(clean) ? `https://${clean}` : `https://m.me/${clean}`;
    if (kind === 'youtube') return /(youtube\.com|youtu\.be)/i.test(clean) ? `https://${clean}` : `https://www.youtube.com/@${clean}`;
    return `https://${clean}`;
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
      const href = this.normalizeSocialHref(k, socialUrls[k]);
      const ico = (socialLogos && socialLogos[k]) || fb;
      return `<a href="${this.escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="official-social-pill" style="--soc-c:${c};"><img src="${this.escapeHtml(ico)}" onerror="this.src='${fb}'" alt="${l}" /><span>${l}</span><span class="soc-ext-arr">↗</span></a>`;
    }).join('')}</div>`;
    return true;
  },
  _initSiteWideAi(user) {
    if (!user || document.getElementById('tivoAiFab')) return;
    const p = location.pathname.toLowerCase();
    const pageKey = p.includes('wallet') ? 'wallet' : p.includes('arena') ? 'arena' : p.includes('live') ? 'live' : p.includes('profile') ? 'profile' : p.includes('support') ? 'support' : 'store';
    const quickMap = {
      store: ['တရားဝင် Links (FB / TikTok / TG)', 'လက်ရှိ လျှော့ဈေး Package များ', 'ဘဏ်နှင့် ငွေလဲနှုန်း စစ်မည်', 'MLBB / PUBG စိန်ဝယ်နည်း'],
      wallet: ['တရားဝင် Links (FB / TikTok / TG)', 'KBZPay / WavePay ငွေဖြည့်နည်း', 'ထိုင်းဘဏ် / Visa ငွေလဲနှုန်း'],
      arena: ['တရားဝင် Links (FB / TikTok / TG)', 'ပြိုင်ပွဲဖောင် အဆင့်ဆင့်ဖြည့်နည်း', 'MLBB Hero Counter အကြံပြုပါ', 'PUBG TDM လက်နက်အကြံပြုပါ'],
      live: ['တရားဝင် Links (FB / TikTok / TG)', 'ပြိုင်ပွဲ Live ဘယ်မှာကြည့်ရမလဲ', 'Highlights ဘယ်လိုရှာမလဲ'],
      profile: ['တရားဝင် Links (FB / TikTok / TG)', 'ပြိုင်ပွဲဖောင်တင်နည်း', 'လက်ရှိ လျှော့ဈေး Package များ'],
      support: ['တရားဝင် Links (FB / TikTok / TG)', 'လက်ရှိ လျှော့ဈေး Package များ', 'ပြိုင်ပွဲဖောင် အဆင့်ဆင့်ဖြည့်နည်း'],
    };
    const quickBtns = quickMap[pageKey] || quickMap.store;

    // LIVING ANIMATED FLOATING TIVO AI ORB
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'tivoAiFab';
    fab.className = 'tivo-ai-fab tivo-ai-living-fab';
    fab.setAttribute('aria-label', 'Open TIVO AI');
    fab.innerHTML = `
      <span class="tivo-orb-wrap" aria-hidden="true">
        <span class="tivo-orb-aura"></span>
        <span class="tivo-orb-ring"></span>
        <span class="tivo-orb-core">
          <svg class="tivo-orb-spark" viewBox="0 0 24 24"><path d="M12 2.5l2.3 5.2L19.5 10l-5.2 2.3L12 17.5l-2.3-5.2L4.5 10l5.2-2.3L12 2.5z" fill="currentColor"/><circle cx="18.5" cy="18" r="1.7" fill="#FEF08A"/></svg>
        </span>
        <span class="tivo-orb-live-dot"></span>
      </span>
      <span class="tivo-fab-text"><strong>TIVO AI</strong><small>Online</small></span>`;
    document.body.appendChild(fab);

    const drawer = document.createElement('div');
    drawer.id = 'tivoAiDrawer';
    drawer.className = 'sheet-overlay tivo-ai-overlay';
    drawer.innerHTML = `<div class="sheet-box tivo-ai-sheet">
      <div class="section-head sheet-sticky-head" style="margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span class="tivo-orb-wrap sm" id="tivoAiHeaderOrb" aria-hidden="true">
            <span class="tivo-orb-aura"></span>
            <span class="tivo-orb-ring"></span>
            <span class="tivo-orb-core">
              <svg class="tivo-orb-spark" viewBox="0 0 24 24"><path d="M12 2.5l2.3 5.2L19.5 10l-5.2 2.3L12 17.5l-2.3-5.2L4.5 10l5.2-2.3L12 2.5z" fill="currentColor"/></svg>
            </span>
          </span>
          <div style="min-width:0;">
            <strong style="font-size:15.5px;display:block;line-height:1.15;">TIVO AI</strong>
            <span id="tivoAiStatusSub" style="font-size:11px;color:#38BDF8;font-weight:800;">အသက်ဝင်နေသည် • စတိုး၊ ပြိုင်ပွဲ၊ လင့်ခ်နှင့် ပုံဖတ်အကူအညီ</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-ghost btn-sm" id="tivoAiClearBtn" style="white-space:nowrap;">အသစ်စမည်</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tivoAiCloseBtn">✕</button>
        </div>
      </div>
      <div id="tivoAiSocialWrap" style="margin-bottom:8px;flex-shrink:0;display:none;"></div>
      <div class="mode-chip-row" id="tivoAiQuickRow" style="margin-bottom:8px;flex-shrink:0;">
        ${quickBtns.map((q) => `<button type="button" class="mode-chip tivo-ai-q" data-q="${this.escapeHtml(q)}" style="font-size:11.5px;padding:5px 10px;">${this.escapeHtml(q)}</button>`).join('')}
      </div>
      <div id="tivoAiMessages" class="tivo-ai-feed-pro">
        <div class="tivo-ai-msg ai"><strong>မင်္ဂလာပါ ${this.escapeHtml(user.name || 'Member')}!</strong><br/>ကျွန်တော် <strong>TIVO AI</strong> ပါ — TIVO Gaming Shop ရဲ့ ဈေးနှုန်း၊ လျှော့ဈေး၊ ဘဏ်/ငွေလဲနှုန်း၊ ပြိုင်ပွဲ၊ ကြေးပွဲ၊ <strong>တရားဝင် Facebook / TikTok / Telegram လင့်ခ်များ</strong> နဲ့ ပုံ/Screenshot တင်ပြီး ဖတ်ခိုင်းတာအစ အကုန် အသေးစိတ် ကူညီဖြေကြားပေးနိုင်ပါတယ်။</div>
      </div>
      <div id="tivoAiImgPrevBar" style="display:none;align-items:center;gap:8px;margin-top:8px;padding:6px 9px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border);flex-shrink:0;">
        <img id="tivoAiImgPrevThumb" style="width:46px;height:46px;border-radius:8px;object-fit:cover;" alt="Preview" />
        <span style="font-size:11.5px;color:var(--text-secondary);flex:1;">ပုံအဆင်သင့်ဖြစ်ပါပြီ — TIVO AI ကို မေးခွန်းရေး၍ ပို့နိုင်ပါသည်</span>
        <button type="button" class="btn btn-danger btn-sm" id="tivoAiImgRmBtn" style="padding:4px 8px;">✕</button>
      </div>
      <form id="tivoAiForm" class="tivo-ai-inputbar">
        <label class="btn btn-ghost btn-sm tivo-ai-attach-btn" title="ပုံတင်ပြီး TIVO AI ဖတ်ခိုင်းမည်">
          <svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
          <span>ပုံတင်</span>
          <input type="file" id="tivoAiImgInp" accept="image/*" style="display:none;" />
        </label>
        <input id="tivoAiInp" class="field-input" style="flex:1;min-width:0;padding:9px 12px;font-size:13px;" placeholder="TIVO AI ကို မေးမြန်းရန် သို့မဟုတ် ပုံတင်ပါ..." />
        <button type="submit" class="btn btn-primary btn-sm" id="tivoAiSendBtn" style="white-space:nowrap;flex-shrink:0;">ပို့မည်</button>
      </form>
    </div>`;
    document.body.appendChild(drawer);

    const history = [];
    let pendingImgB64 = '';
    const feed = drawer.querySelector('#tivoAiMessages');
    const inp = drawer.querySelector('#tivoAiInp');
    const sendBtn = drawer.querySelector('#tivoAiSendBtn');
    const imgInp = drawer.querySelector('#tivoAiImgInp');
    const prevBar = drawer.querySelector('#tivoAiImgPrevBar');
    const prevThumb = drawer.querySelector('#tivoAiImgPrevThumb');
    const hdrOrb = drawer.querySelector('#tivoAiHeaderOrb');
    const statusSub = drawer.querySelector('#tivoAiStatusSub');
    const socWrap = drawer.querySelector('#tivoAiSocialWrap');

    const refreshAiSocials = async (directData = null) => {
      try {
        const b = directData || await (await fetch(this.api('/api/bootstrap'))).json();
        if (b?.socialUrls && this.renderSocialLogos(socWrap, b.socialUrls, b.socialLogos || {})) {
          socWrap.style.display = 'block';
        } else {
          socWrap.style.display = 'none';
        }
      } catch (_) {}
    };

    if (typeof io !== 'undefined') {
      const sAi = io(window.TCG_API_BASE || undefined);
      sAi.on('social:updated', (payload) => {
        if (payload?.socialUrls) refreshAiSocials(payload);
        else refreshAiSocials();
      });
    }

    fab.onclick = () => {
      drawer.classList.add('open');
      refreshAiSocials();
    };
    drawer.querySelector('#tivoAiCloseBtn').onclick = () => drawer.classList.remove('open');
    drawer.onclick = (e) => { if (e.target === drawer) drawer.classList.remove('open'); };
    drawer.querySelector('#tivoAiClearBtn').onclick = () => {
      history.length = 0;
      feed.innerHTML = `<div class="tivo-ai-msg ai">စကားဝိုင်းအသစ် စတင်ပြီးပါပြီ — TIVO AI ကို မေးလိုသည်များ မေးမြန်းနိုင်ပါသည်။</div>`;
    };
    imgInp.onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      pendingImgB64 = await this.compressImageFile(f, 1024);
      if (pendingImgB64) {
        prevThumb.src = pendingImgB64;
        prevBar.style.display = 'flex';
      }
    };
    drawer.querySelector('#tivoAiImgRmBtn').onclick = () => {
      pendingImgB64 = '';
      imgInp.value = '';
      prevBar.style.display = 'none';
    };

    const setThinking = (on) => {
      hdrOrb?.classList.toggle('is-thinking', on);
      fab.classList.toggle('is-thinking', on);
      if (statusSub) statusSub.textContent = on ? 'TIVO AI စဉ်းစားဖတ်ရှုနေသည်...' : 'အသက်ဝင်နေသည် • စတိုး၊ ပြိုင်ပွဲ၊ လင့်ခ်နှင့် ပုံဖတ်အကူအညီ';
      sendBtn.disabled = on;
    };

    const askAi = async (txt, imgData = '') => {
      const q = String(txt || '').trim();
      const useImg = imgData || pendingImgB64;
      if (!q && !useImg) return;
      pendingImgB64 = '';
      imgInp.value = '';
      prevBar.style.display = 'none';

      history.push({ role: 'user', text: q || '[Image uploaded]' });
      const uEl = document.createElement('div');
      uEl.className = 'tivo-ai-msg user';
      uEl.innerHTML = `${useImg ? `<img src="${useImg}" style="max-width:190px;max-height:150px;border-radius:8px;display:block;margin-bottom:6px;cursor:zoom-in;" onclick="window.open(this.src,'_blank')" />` : ''}${q ? `<div>${this.escapeHtml(q)}</div>` : ''}`;
      feed.appendChild(uEl);

      const waitEl = document.createElement('div');
      waitEl.className = 'tivo-ai-msg ai';
      waitEl.innerHTML = `<div class="tivo-ai-thinking-row"><div class="tivo-ai-wave"><span></span><span></span><span></span><span></span><span></span></div><span>TIVO AI စဉ်းစားနေသည်...</span></div>`;
      feed.appendChild(waitEl);
      feed.scrollTop = feed.scrollHeight;
      setThinking(true);
      try {
        const res = await (await fetch(this.api('/api/ai/assist'), {
          method: 'POST', headers: this.authHeaders(),
          body: JSON.stringify({ text: q, imageBase64: useImg, page: pageKey, lang: window.TCG_I18N ? window.TCG_I18N.detectLang() : 'my', history: history.slice(-6) }),
        })).json();
        const ans = res.reply || res.error || 'TIVO AI မှ အဖြေပြန်လည်ပြင်ဆင်နေပါသည်။';
        waitEl.innerHTML = this.formatAiMarkdown(ans);
        if (res.socialUrls && /(facebook|fb|tiktok|telegram|tg|link|ဆက်သွယ်|လင့်|လင့်)/i.test(q)) {
          const cardDock = document.createElement('div');
          cardDock.style.marginTop = '8px';
          if (this.renderSocialLogos(cardDock, res.socialUrls, res.socialLogos || {})) waitEl.appendChild(cardDock);
        }
        if (res.socialUrls) refreshAiSocials(res);
        history.push({ role: 'assistant', text: ans });
      } catch (_) {
        waitEl.textContent = 'ချိတ်ဆက်မှု ခဏနှေးနေပါသည် — ထပ်မံပို့ပေးပါ။';
      } finally {
        setThinking(false);
        feed.scrollTop = feed.scrollHeight;
      }
    };

    drawer.querySelectorAll('.tivo-ai-q').forEach((b) => { b.onclick = () => askAi(b.dataset.q); });
    drawer.querySelector('#tivoAiForm').onsubmit = (e) => {
      e.preventDefault();
      const v = inp.value.trim();
      if (!v && !pendingImgB64) return;
      inp.value = '';
      askAi(v, pendingImgB64);
    };
  },

  // DEDICATED FULL-SCREEN BAN / SUSPENSION & APPEAL SYSTEM
  _banCountdownTimer: null,
  _renderBanOverlay(user, ban, latestAppeal = null) {
    let ov = document.getElementById('tivoBanScreenOverlay');
    if (!ban) {
      if (this._banCountdownTimer) { clearInterval(this._banCountdownTimer); this._banCountdownTimer = null; }
      if (ov) ov.remove();
      return;
    }
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'tivoBanScreenOverlay';
      ov.className = 'tivo-ban-screen';
      document.body.appendChild(ov);
    }
    const isPerm = Boolean(ban.permanent);
    const expDate = ban.expiresAt ? new Date(ban.expiresAt) : null;
    const isPendingAppeal = latestAppeal && latestAppeal.status === 'PENDING';
    const isRejectedAppeal = latestAppeal && latestAppeal.status === 'REJECTED';

    ov.innerHTML = `
      <div class="tivo-ban-card">
        <div style="text-align:center;margin-bottom:14px;">
          <div class="tivo-ban-shield">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4M12 16h.01"/></svg>
          </div>
          <span class="status-pill ${isPerm ? 'pill-red' : 'pill-amber'}" style="margin-bottom:8px;">${isPerm ? 'အမြဲတမ်း ပိတ်ထားသည် (PERMANENT BLOCK)' : 'ယာယီ ပိတ်ထားသည် (TEMPORARY BLOCK)'}</span>
          <h1 style="font-size:18px;font-weight:900;margin-top:6px;">သင့်အကောင့်ကို ကန့်သတ်ထားပါသည်</h1>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">Account: <strong>${this.escapeHtml(user.name)}</strong> (${this.escapeHtml(user.userId)})</div>
        </div>

        <div class="tivo-ban-info-box">
          <div style="font-size:11px;font-weight:900;color:#EF4444;letter-spacing:0.06em;">ချိုးဖောက်မှု အကြောင်းပြချက် (VIOLATION REASON)</div>
          <div style="font-size:14px;font-weight:800;margin-top:4px;line-height:1.5;">${this.escapeHtml(ban.reason || 'TIVO စည်းကမ်းချက် ချိုးဖောက်မှု')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);font-size:11.5px;">
            <div><span style="color:var(--text-muted);display:block;">ပိတ်လိုက်သည့်အချိန်</span><strong>${ban.createdAt ? new Date(ban.createdAt).toLocaleString() : '-'}</strong></div>
            <div><span style="color:var(--text-muted);display:block;">ပြန်ပွင့်မည့်အချိန်</span><strong style="color:${isPerm ? '#EF4444' : '#F59E0B'};">${isPerm ? 'အမြဲတမ်း (အယူခံအောင်မြင်မှ)' : (expDate ? expDate.toLocaleString() : '-')}</strong></div>
          </div>
          ${!isPerm && expDate ? `<div style="margin-top:10px;padding:9px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.4);text-align:center;"><span style="font-size:11px;color:var(--text-secondary);display:block;">ကျန်ရှိနေသော စောင့်ဆိုင်းချိန်</span><strong id="tivoBanCountdown" style="font-size:18px;color:#F59E0B;letter-spacing:0.06em;">--:--:--</strong></div>` : ''}
        </div>

        ${isPendingAppeal ? `
          <div class="tivo-appeal-status-box pending">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
              <strong style="color:#F59E0B;font-size:13.5px;">အယူခံ စစ်ဆေးစောင့်ဆိုင်းနေသည် (PENDING REVIEW)</strong>
              <span class="status-pill pill-amber">${this.escapeHtml(latestAppeal.id)}</span>
            </div>
            <p style="font-size:12.5px;color:var(--text-secondary);line-height:1.55;">သင်တင်သွင်းထားသော အယူခံကို TIVO စစ်ဆေးရေးအဖွဲ့မှ စစ်ဆေးနေပါသည်။ အဖြေထွက်သည်နှင့် ဤစခရင်တွင် အလိုအလျောက် ပြောင်းလဲပေးပါမည်။</p>
            <div style="margin-top:8px;padding:8px 10px;border-radius:9px;background:var(--bg-surface);font-size:12px;">
              <strong>သင့်အယူခံစာ:</strong> ${this.escapeHtml(latestAppeal.message)}
              ${latestAppeal.proofUrl ? `<div style="margin-top:6px;"><img src="${this.escapeHtml(latestAppeal.proofUrl)}" style="max-width:160px;border-radius:8px;cursor:zoom-in;" onclick="window.open('${this.escapeHtml(latestAppeal.proofUrl)}','_blank')" /></div>` : ''}
            </div>
            <button type="button" id="tivoAppealRefreshBtn" class="btn btn-primary btn-sm" style="width:100%;margin-top:10px;">↻ စစ်ဆေးမှုအခြေအနေ ပြန်စစ်မည်</button>
          </div>
        ` : `
          ${isRejectedAppeal ? `
            <div class="alert alert-danger" style="margin-bottom:10px;font-size:12px;">
              <strong>ယခင်အယူခံ ရလဒ် (${this.escapeHtml(latestAppeal.id)}):</strong> ${this.escapeHtml(latestAppeal.adminNote || 'လက်မခံနိုင်ပါ')}
            </div>` : ''}
          <div class="tivo-appeal-form-box">
            <strong style="font-size:14px;display:block;margin-bottom:6px;">အယူခံဝင်မည် (Submit Ban Appeal)</strong>
            <p style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;">မှားယွင်းပိတ်မိသည်ဟု ယူဆပါက အကြောင်းပြချက်နှင့် သက်သေပုံ (Screenshot) တင်၍ အယူခံဝင်နိုင်ပါသည်။</p>
            <div id="tivoAppealAlert"></div>
            <div style="margin-bottom:8px;">
              <label class="field-label">အယူခံ အကြောင်းပြချက် *</label>
              <textarea id="tivoAppealMsg" rows="3" class="field-textarea" placeholder="ဖြစ်စဉ်အသေးစိတ်နှင့် အယူခံဝင်ရသည့် အကြောင်းပြချက်ကို ရေးပါ..."></textarea>
            </div>
            <div style="margin-bottom:8px;">
              <label class="field-label">ဆက်သွယ်ရန် ဖုန်း / Telegram</label>
              <input id="tivoAppealContact" class="field-input" value="${this.escapeHtml(user.phone || user.email || '')}" placeholder="09... / @username" />
            </div>
            <div style="margin-bottom:10px;">
              <label class="field-label">သက်သေပုံ / Screenshot (Optional)</label>
              <input id="tivoAppealProof" type="file" accept="image/*" class="field-input" />
            </div>
            <button type="button" id="tivoAppealSubmitBtn" class="btn btn-gold" style="width:100%;">အယူခံ တင်သွင်းမည်</button>
          </div>
        `}

        <div style="display:flex;justify-content:center;gap:10px;margin-top:14px;">
          <button type="button" id="tivoBanLogoutBtn" class="btn btn-ghost btn-sm">အကောင့်ထွက်မည် (Logout)</button>
        </div>
      </div>`;

    if (this._banCountdownTimer) clearInterval(this._banCountdownTimer);
    if (!isPerm && expDate) {
      const tick = () => {
        const diff = expDate.getTime() - Date.now();
        const el = document.getElementById('tivoBanCountdown');
        if (!el) return;
        if (diff <= 0) {
          el.textContent = 'အချိန်ပြည့်ပြီး — Refresh လုပ်ပါ';
          clearInterval(this._banCountdownTimer);
          setTimeout(() => location.reload(), 1500);
          return;
        }
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        el.textContent = `${d > 0 ? `${d}d ` : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      };
      tick();
      this._banCountdownTimer = setInterval(tick, 1000);
    }

    const proofInp = ov.querySelector('#tivoAppealProof');
    if (proofInp) this.enhanceImageInput(proofInp);

    ov.querySelector('#tivoAppealRefreshBtn')?.addEventListener('click', async () => {
      const d = await (await fetch(this.api('/api/appeals/me'), { headers: this.authHeaders() })).json();
      if (!d.ban) { this._renderBanOverlay(user, null, null); location.reload(); }
      else this._renderBanOverlay(user, d.ban, (d.appeals || [])[0] || null);
    });

    ov.querySelector('#tivoAppealSubmitBtn')?.addEventListener('click', async () => {
      const btn = ov.querySelector('#tivoAppealSubmitBtn');
      const al = ov.querySelector('#tivoAppealAlert');
      const message = ov.querySelector('#tivoAppealMsg')?.value.trim() || '';
      const contact = ov.querySelector('#tivoAppealContact')?.value.trim() || '';
      if (!message) { al.innerHTML = '<div class="alert alert-danger">အယူခံ အကြောင်းပြချက် ရေးထည့်ပါ။</div>'; return; }
      btn.disabled = true; btn.textContent = 'တင်သွင်းနေသည်...';
      try {
        const f = proofInp?.files?.[0];
        const proofBase64 = f ? await this.compressImageFile(f, 1200) : '';
        const d = await (await fetch(this.api('/api/appeals'), {
          method: 'POST', headers: this.authHeaders(),
          body: JSON.stringify({ message, contact, proofBase64 }),
        })).json();
        if (!d.ok) { al.innerHTML = `<div class="alert alert-danger">${this.escapeHtml(d.error || 'Error')}</div>`; return; }
        this._renderBanOverlay(user, ban, d.appeal);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'အယူခံ တင်သွင်းမည်'; }
      }
    });

    ov.querySelector('#tivoBanLogoutBtn')?.addEventListener('click', async () => {
      await this.clearSession();
      location.replace('/auth.html');
    });
  },

  _initBanGate(user) {
    if (!user) return;
    if (user.ban) {
      this._renderBanOverlay(user, user.ban, user.latestAppeal || null);
    }
    if (typeof io !== 'undefined' && !window._tivoBanSocketBound) {
      window._tivoBanSocketBound = true;
      const s = io(window.TCG_API_BASE || undefined);
      s.on('live:user-banned', (ban) => {
        if (ban && ban.userId === user.userId) this._renderBanOverlay(user, ban, null);
      });
      s.on('live:user-unbanned', ({ userId }) => {
        if (userId === user.userId) {
          this._renderBanOverlay(user, null, null);
          this.showToast('သင့်အကောင့်ကို ပြန်လည်ဖွင့်ပေးလိုက်ပါပြီ!');
          setTimeout(() => location.reload(), 900);
        }
      });
      s.on('appeals:updated', (apl) => {
        if (apl && apl.userId === user.userId && document.getElementById('tivoBanScreenOverlay')) {
          fetch(this.api('/api/appeals/me'), { headers: this.authHeaders() }).then((r) => r.json()).then((d) => {
            this._renderBanOverlay(user, d.ban || null, (d.appeals || [])[0] || apl);
          }).catch(() => {});
        }
      });
    }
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
    ov.innerHTML = `<div class="sheet-box" style="max-width:480px;"><div class="section-head"><strong class="section-label">${this.escapeHtml(window.TCG_I18N.t('inbox_title'))}</strong><button type="button" class="btn btn-ghost btn-sm" id="closeInboxBtn"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div style="display:flex;flex-direction:column;gap:8px;max-height:65vh;overflow-y:auto;">${items.length ? items.map((n) => `<a href="${this.escapeHtml(n.externalUrl || n.url || '/')}" ${n.externalUrl ? 'target="_blank" rel="noopener"' : ''} style="display:block;padding:12px;border-radius:12px;background:var(--bg-card);border:1px solid ${n.read ? 'var(--border)' : 'var(--border-strong)'};"><div style="font-size:13px;font-weight:900;">${this.escapeHtml(n.title)}</div><div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${this.linkify(n.body)}</div><div style="font-size:10.5px;color:var(--text-muted);margin-top:4px;">${this.timeAgo(n.createdAt)}</div></a>`).join('') : `<div style="text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">${this.escapeHtml(window.TCG_I18N.t('inbox_empty'))}</div>`}</div></div>`;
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
    this.enhanceAllImageInputs();
    if (user) { this._initSiteWideAi(user); this._initBanGate(user); }
    return user;
  },
};
