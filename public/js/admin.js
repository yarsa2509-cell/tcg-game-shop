(function () {
  let adminPin = sessionStorage.getItem('tivo_admin_pin') || '';
  let dash = null;
  let activeSlipColor = 'all';
  let activeSlipKind = 'all';
  let selectedNotifyUids = new Set();
  let notifyMode = 'all';
  let inspectedUser = null;
  let lastStoppedClip = null;
  let admLang = localStorage.getItem('tivo_admin_lang') || 'my';
  let tImagesB64 = [], tVideosB64 = [], awImagesB64 = [], awVideosB64 = [];

  const ADM_DICT = {
    my: {
      nav_overview: 'ခြုံငုံအခြေအနေ', nav_suspicious: 'မသင်္ကာစလစ်များ', nav_orders: 'ငွေဖြည့်နှင့် အော်ဒါ',
      nav_users: 'အသုံးပြုသူများနှင့် ငွေထည့်/နှုတ်', nav_live: 'တိုက်ရိုက်ထုတ်လွှင့်မှု',
      nav_tournaments: 'ပြိုင်ပွဲများနှင့် လင့်ခ်', nav_wagers: 'ကြေးပွဲ စီမံခန့်ခွဲမှု',
      nav_games: 'ဂိမ်းများနှင့် လိုဂိုများ', nav_banks: 'ဘဏ်၊ ဆိုရှယ်နှင့် ဈေးနှုန်း',
      nav_highlights: 'ဟိုက်လိုက်ဗီဒီယိုများ', nav_support: 'အကူအညီနှင့် သတိပေးစာ', nav_backup: 'အပ်ဒိတ်နှင့် Backup',
      lbl_t_admtg: 'Telegram စီစဉ်သူလင့်ခ်', lbl_t_imgs: 'ပြိုင်ပွဲပုံများ (အများဆုံး ၁၅ ပုံ)',
      lbl_t_vids: 'ပြိုင်ပွဲဗီဒီယိုများ (အများဆုံး ၅ ပုဒ်)', lbl_t_desc: 'အပိုမှတ်ချက်နှင့် စိတ်ကြိုက်လင့်ခ်များ',
      no_trn: 'ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။', no_reg: 'ပြိုင်ပွဲဖောင်တင်ထားသော အသင်း မရှိသေးပါ။',
      edit: 'ပြင်ဆင်မည်', active: 'ဖွင့်ထားသည်', paused: 'ခဏပိတ်ထား', del: 'ဖျက်မည်',
      approve_send: 'လက်ခံပြီး တရားဝင်လင့်ခ်ပို့မည်', reject: 'လက်မခံပါ',
      st_approved: 'လက်ခံပြီး ✓', st_rejected: 'လက်မခံပါ', st_pending: 'စစ်ဆေးနေသည်',
      ph_opp: 'ပြိုင်ဘက်အသင်း', ph_time: 'ကစားမည့်အချိန်', ph_rid: 'အခန်းနံပါတ် (Room ID)', ph_rpass: 'လျှို့ဝှက်နံပါတ်',
      ph_tggp: 'Telegram Group / Channel လင့်ခ် (https://t.me/...)', ph_tgadm: 'Telegram စီစဉ်သူလင့်ခ် (@username သို့ https://t.me/...)',
      leader: 'ခေါင်းဆောင်', phone: 'ဖုန်း', pay: 'ငွေပေးချေမှု', players: 'ကစားသမားစာရင်း', slip_lbl: 'ငွေလွှဲပြေစာ (နှိပ်ပြီး ချဲ့ကြည့်နိုင်)',
      chat_lbl: 'အတည်ပြုပြီး အသင်းနှင့် စကားပြောခန်း', chat_ph: 'အသင်းခေါင်းဆောင်ဆီ စာပြန်ရန်...', send: 'ပို့မည်',
      lang_btn: 'မြန်မာ', lang_side: 'ဘာသာစကား: မြန်မာ (EN ပြောင်း)',
    },
    en: {
      nav_overview: 'Overview', nav_suspicious: 'Suspicious Slips', nav_orders: 'Deposits & Orders',
      nav_users: 'Users & Wallet', nav_live: 'Live Broadcast',
      nav_tournaments: 'Tournaments & Links', nav_wagers: 'Wagers Manager',
      nav_games: 'Games & Logos', nav_banks: 'Banks, Socials & Pricing',
      nav_highlights: 'Highlights', nav_support: 'Support & Notifications', nav_backup: 'App Update & Backup',
      lbl_t_admtg: 'Telegram Organizer Contact Link', lbl_t_imgs: 'Tournament Photos (Max 15)',
      lbl_t_vids: 'Tournament Videos (Max 5)', lbl_t_desc: 'Notes & Custom Links',
      no_trn: 'No open tournaments yet.', no_reg: 'No squad registrations yet.',
      edit: 'Edit', active: 'Active', paused: 'Paused', del: 'Delete',
      approve_send: 'Approve & Send Official Links', reject: 'Reject',
      st_approved: 'Approved ✓', st_rejected: 'Rejected', st_pending: 'Pending Review',
      ph_opp: 'Opponent Team', ph_time: 'Match Schedule', ph_rid: 'Room ID', ph_rpass: 'Room Password',
      ph_tggp: 'Telegram Group / Channel Link (https://t.me/...)', ph_tgadm: 'Telegram Admin Contact Link (@username or https://t.me/...)',
      leader: 'Leader', phone: 'Phone', pay: 'Payment', players: 'Squad Roster', slip_lbl: 'Payment Slip (Tap to zoom)',
      chat_lbl: 'Approved Squad Chat', chat_ph: 'Reply to squad leader...', send: 'Send',
      lang_btn: 'EN', lang_side: 'Language: English (Switch to MM)',
    },
  };
  const at = (k) => (ADM_DICT[admLang] && ADM_DICT[admLang][k]) || (ADM_DICT.my[k] || k);
  const tgUrl = (raw) => {
    const v = String(raw || '').trim();
    if (!v) return '';
    return /^https?:\/\//i.test(v) ? v : `https://t.me/${v.replace(/^@+/, '')}`;
  };
  function applyAdminLang() {
    localStorage.setItem('tivo_admin_lang', admLang);
    document.querySelectorAll('[data-ai18n]').forEach((el) => { el.textContent = at(el.dataset.ai18n); });
    const tb = document.getElementById('admLangTopBtn'); if (tb) tb.textContent = at('lang_btn');
    const sb = document.getElementById('admLangSideBtn'); if (sb) sb.textContent = at('lang_side');
    if (dash) renderTournaments();
  }
  const socket = io();
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': adminPin });
  const fileToB64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  const compressPosterB64 = (file, maxW = 1280) => new Promise((res) => {
    if (!file || !file.type.startsWith('image/')) return res('');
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
        res(c.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => res(reader.result);
      img.src = reader.result;
    };
    reader.onerror = () => res('');
    reader.readAsDataURL(file);
  });
  const notifyBanner = (msg, ok = true) => {
    const el = document.getElementById('admGlobalAlert');
    el.innerHTML = `<div class="adm-card" style="padding:10px 14px;border-color:${ok ? 'var(--a-green)' : 'var(--a-red)'};color:${ok ? 'var(--a-green)' : 'var(--a-red)'};font-weight:800;font-size:13px;">${esc(msg)}</div>`;
    setTimeout(() => (el.innerHTML = ''), 5000);
  };

  // Branded Custom Admin Dialog (replaces ALL ugly native prompt/confirm dialogs!)
  function openAdmDialog({ title = 'အတည်ပြုပါ', message = '', mode = 'confirm', placeholder = '', defaultValue = '', okText = 'အတည်ပြုမည်', danger = false }) {
    return new Promise((resolve) => {
      const ov = document.getElementById('admCustomDialog');
      const inpWrap = document.getElementById('admDlgInputWrap');
      const inp = document.getElementById('admDlgInput');
      const okBtn = document.getElementById('admDlgOk');
      document.getElementById('admDlgTitle').textContent = title;
      document.getElementById('admDlgMsg').textContent = message;
      okBtn.textContent = okText;
      okBtn.className = `adm-btn ${danger ? 'adm-btn-red' : 'adm-btn-primary'}`;
      if (mode === 'prompt') {
        inpWrap.style.display = 'block';
        inp.placeholder = placeholder || '';
        inp.value = defaultValue || '';
      } else {
        inpWrap.style.display = 'none';
      }
      ov.classList.add('open');
      if (mode === 'prompt') setTimeout(() => inp.focus(), 40);
      const done = (val) => { ov.classList.remove('open'); resolve(val); };
      document.getElementById('admDlgCancel').onclick = () => done(mode === 'prompt' ? null : false);
      document.getElementById('admDlgX').onclick = () => done(mode === 'prompt' ? null : false);
      ov.onclick = (e) => { if (e.target === ov) done(mode === 'prompt' ? null : false); };
      okBtn.onclick = () => done(mode === 'prompt' ? inp.value.trim() : true);
      inp.onkeydown = (e) => { if (e.key === 'Enter') done(inp.value.trim()); };
    });
  }
  const admConfirm = (message, title = 'အတည်ပြုပါ', danger = true) => openAdmDialog({ title, message, mode: 'confirm', okText: danger ? 'ဖျက်မည်' : 'အတည်ပြုမည်', danger });
  const admPrompt = (title, message, placeholder = '', defaultValue = '', danger = false) => openAdmDialog({ title, message, mode: 'prompt', placeholder, defaultValue, okText: 'အတည်ပြုမည်', danger });

  function enhanceAdminImagePreviews() {
    document.querySelectorAll('input[type="file"]').forEach((inp) => {
      if (inp.dataset.admPrevBound || inp.style.display === 'none') return;
      const acc = String(inp.getAttribute('accept') || '').toLowerCase();
      if (!acc.includes('image') && !acc.includes('video')) return;
      inp.dataset.admPrevBound = '1';
      const isVid = acc.includes('video');
      const isMulti = inp.hasAttribute('multiple');
      inp.style.display = 'none';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'adm-upload-drop';
      btn.textContent = isVid ? (isMulti ? 'ဗီဒီယိုရွေးမည် (0/5)' : 'ဗီဒီယိုရွေးမည်') : 'ပုံရွေးချယ်ရန် နှိပ်ပါ';
      const prev = document.createElement('div');
      prev.style.cssText = 'display:none;margin-top:6px;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:var(--a-input);border:1px solid var(--a-border);flex-wrap:wrap;';
      inp.insertAdjacentElement('afterend', btn);
      btn.insertAdjacentElement('afterend', prev);
      btn.onclick = () => inp.click();
      inp.addEventListener('change', () => {
        const files = [...(inp.files || [])];
        if (!files.length) { prev.style.display = 'none'; btn.style.display = 'flex'; return; }
        if (isVid) {
          const maxV = isMulti ? files.slice(0, 5) : [files[0]];
          btn.textContent = isMulti ? `ဗီဒီယိုရွေးပြီး (${maxV.length}/5)` : `ဗီဒီယို: ${maxV[0].name.slice(0, 18)}`;
          prev.innerHTML = maxV.map((f, i) => `<span class="slip-pill green">Video ${i + 1}: ${esc(f.name.slice(0, 16))}</span>`).join('') + `<button type="button" class="adm-btn adm-btn-red" style="padding:3px 7px;font-size:11px;">✕</button>`;
          prev.querySelector('button').onclick = () => { inp.value = ''; prev.style.display = 'none'; btn.textContent = isMulti ? 'ဗီဒီယိုရွေးမည် (0/5)' : 'ဗီဒီယိုရွေးမည်'; inp.dispatchEvent(new Event('change')); };
          prev.style.display = 'flex';
        } else {
          const r = new FileReader();
          r.onload = () => {
            prev.innerHTML = `<img src="${r.result}" style="width:52px;height:52px;border-radius:7px;object-fit:cover;cursor:zoom-in;" alt="Preview" /><span style="font-size:11px;color:var(--a-sub);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(files[0].name)}</span><button type="button" class="adm-btn adm-btn-red" style="padding:3px 7px;font-size:11px;">✕</button>`;
            prev.querySelector('img').onclick = () => window.open(r.result, '_blank');
            prev.querySelector('button').onclick = () => { inp.value = ''; prev.style.display = 'none'; btn.style.display = 'flex'; };
            btn.style.display = 'none';
            prev.style.display = 'flex';
          };
          r.readAsDataURL(files[0]);
        }
      });
    });
  }
  enhanceAdminImagePreviews();

  async function tryLogin(pin) {
    const d = await (await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) })).json();
    if (!d.ok) { document.getElementById('pinErr').textContent = d.error || 'Wrong PIN'; return false; }
    adminPin = pin;
    sessionStorage.setItem('tivo_admin_pin', pin);
    document.getElementById('adminPinGate').style.display = 'none';
    document.getElementById('adminApp').style.display = 'block';
    loadDashboard();
    return true;
  }

  document.getElementById('adminLoginBtn').onclick = () => tryLogin(document.getElementById('adminPinInput').value.trim());
  document.getElementById('adminPinInput').onkeydown = (e) => { if (e.key === 'Enter') tryLogin(e.target.value.trim()); };
  if (adminPin) tryLogin(adminPin);

  // Navigation & Theme
  document.querySelectorAll('.adm-nav-btn').forEach((btn) => {
    btn.onclick = () => {
      const p = btn.dataset.panel;
      document.querySelectorAll('.adm-nav-btn').forEach((x) => x.classList.toggle('active', x === btn));
      document.querySelectorAll('.adm-panel').forEach((sec) => (sec.style.display = sec.id === `panel-${p}` ? 'block' : 'none'));
      closeSidebar();
    };
  });
  function openSidebar() {
    document.getElementById('adminSidebar').classList.add('open');
    document.getElementById('admSidebarBackdrop')?.classList.add('open');
  }
  function closeSidebar() {
    document.getElementById('adminSidebar').classList.remove('open');
    document.getElementById('admSidebarBackdrop')?.classList.remove('open');
  }
  document.getElementById('toggleSidebarBtn').onclick = () => {
    if (document.getElementById('adminSidebar').classList.contains('open')) closeSidebar(); else openSidebar();
  };
  document.getElementById('closeSidebarBtn')?.addEventListener('click', closeSidebar);
  document.getElementById('admSidebarBackdrop')?.addEventListener('click', closeSidebar);
  document.getElementById('admRefreshTopBtn').onclick = () => loadDashboard();
  const toggleAdmLang = () => { admLang = admLang === 'my' ? 'en' : 'my'; applyAdminLang(); };
  document.getElementById('admLangTopBtn')?.addEventListener('click', toggleAdmLang);
  document.getElementById('admLangSideBtn')?.addEventListener('click', toggleAdmLang);
  applyAdminLang();

  let admLinkTargetEl = null;
  function openAdmLinkBuilder(targetEl) {
    admLinkTargetEl = targetEl;
    document.getElementById('admLnkUrl').value = '';
    document.getElementById('admLnkLabel').value = '';
    document.getElementById('admLinkModal').classList.add('open');
  }
  document.getElementById('admLnkClose')?.addEventListener('click', () => document.getElementById('admLinkModal').classList.remove('open'));
  document.getElementById('admLinkModal')?.addEventListener('click', (e) => { if (e.target.id === 'admLinkModal') e.target.classList.remove('open'); });
  document.querySelectorAll('.adm-lq').forEach((b) => { b.onclick = () => { document.getElementById('admLnkLabel').value = b.dataset.txt; }; });
  document.getElementById('admLnkInsertBtn')?.addEventListener('click', () => {
    const raw = document.getElementById('admLnkUrl').value.trim();
    if (!raw) return notifyBanner('လင့်ခ် URL ထည့်ပါ', false);
    const full = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const lbl = document.getElementById('admLnkLabel').value.trim();
    const snippet = lbl ? `[${lbl}](${full})` : full;
    if (admLinkTargetEl) admLinkTargetEl.value = (admLinkTargetEl.value ? `${admLinkTargetEl.value.trim()}\n` : '') + snippet;
    document.getElementById('admLinkModal').classList.remove('open');
    notifyBanner('စိတ်ကြိုက်လင့်ခ် ထည့်ပြီးပါပြီ!');
  });
  document.getElementById('tDescLinkBtn')?.addEventListener('click', () => openAdmLinkBuilder(document.getElementById('tDesc')));
  document.getElementById('awRulesLinkBtn')?.addEventListener('click', () => openAdmLinkBuilder(document.getElementById('awRules')));
  document.getElementById('ntAddLinkBtn')?.addEventListener('click', () => openAdmLinkBuilder(document.getElementById('ntBody')));

  document.getElementById('admThemeToggleBtn').onclick = () => {
    const cur = document.documentElement.getAttribute('data-admin-theme');
    document.documentElement.setAttribute('data-admin-theme', cur === 'light' ? 'dark' : 'light');
  };

  // Admin Push Subscription
  document.getElementById('admPushBtn').onclick = async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return notifyBanner('Notification permission denied', false);
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const k = await (await fetch('/api/push/vapid-public-key')).json();
      const pad = '='.repeat((4 - (k.publicKey.length % 4)) % 4);
      const raw = atob((k.publicKey + pad).replace(/-/g, '+').replace(/_/g, '/'));
      const oldSub = await reg.pushManager.getSubscription();
      if (oldSub) { try { await oldSub.unsubscribe(); } catch (_) {} }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from([...raw].map((c) => c.charCodeAt(0))) });
      await fetch('/api/push/subscribe', { method: 'POST', headers: hdr(), body: JSON.stringify({ subscription: sub, role: 'admin', lang: 'my' }) });
      notifyBanner('Admin Background Push Notification ဖွင့်ပြီးပါပြီ!');
    } catch (e) { notifyBanner(e.message, false); }
  };

  async function loadDashboard() {
    const res = await fetch('/api/admin/dashboard', { headers: hdr() });
    if (res.status === 401) { sessionStorage.removeItem('tivo_admin_pin'); location.reload(); return; }
    dash = await res.json();
    renderAll();
  }

  function renderAll() {
    if (!dash) return;
    const s = dash.stats || {};
    const susB = document.getElementById('navSusBadge');
    susB.style.display = s.openSuspicious > 0 ? 'inline-block' : 'none';
    susB.textContent = s.openSuspicious;
    const ordB = document.getElementById('navOrdBadge');
    const pendTotal = (s.pendingDeposits || 0) + (s.pendingOrders || 0);
    ordB.style.display = pendTotal > 0 ? 'inline-block' : 'none';
    ordB.textContent = pendTotal;
    const wgrB = document.getElementById('navWgrBadge'); if (wgrB) { const wt = (s.openWagers || 0) + (s.openWagerRequests || 0); wgrB.style.display = wt > 0 ? 'inline-block' : 'none'; wgrB.textContent = wt; }

    // KPIs
    document.getElementById('kpiGrid').innerHTML = [
      ['Users', s.users, 'var(--a-accent)'],
      ['Suspicious Slips', s.openSuspicious, 'var(--a-red)'],
      ['Pending Deposits', s.pendingDeposits, 'var(--a-amber)'],
      ['Pending Orders', s.pendingOrders, 'var(--a-amber)'],
      ['Open Wagers', s.openWagers, 'var(--a-green)'],
      ['Live Viewers', s.liveViewers, 'var(--a-red)'],
    ].map(([l, v, c]) => `<div class="kpi-box"><div class="kpi-lbl">${l}</div><div class="kpi-val" style="color:${c};">${v ?? 0}</div></div>`).join('');

    const rt = dash.runtime || {};
    document.getElementById('runtimeGrid').innerHTML = [
      ['Version', `v${dash.version}`],
      ['Storage Mode', dash.storageMode],
      ['Groq AI', rt.groqConfigured ? `Ready (${rt.groqModel})` : 'Not set'],
      ['Supplier API', rt.supplierConfigured ? `Live (${rt.supplierProvider})` : 'Manual Verified Mode'],
      ['Google OAuth', rt.googleConfigured ? 'Ready' : 'Not set'],
      ['Stripe Visa', rt.stripeConfigured ? 'Live' : 'Optional'],
    ].map(([k, v]) => `<div class="kpi-box"><div class="kpi-lbl">${k}</div><div style="font-size:13px;font-weight:900;margin-top:4px;">${esc(v)}</div></div>`).join('');

    document.getElementById('logsWrap').innerHTML = (dash.systemLogs || []).map((l) => `<div style="padding:6px 8px;border-radius:8px;background:var(--a-card);"><strong style="color:${l.level === 'WARN' ? 'var(--a-red)' : 'var(--a-accent)'};">[${l.level}]</strong> ${esc(l.event)} <span style="color:var(--a-sub);">(${new Date(l.createdAt).toLocaleTimeString()})</span></div>`).join('');

    renderSuspicious();
    renderDepositsAndOrders();
    renderAppeals();
    renderUsers();
    renderLiveForms();
    renderTournaments();
    renderWagers();
    renderGamesAndEvents();
    renderBanksAndPricing();
    renderAppUpdateForm();
    renderAiControlForm();
    renderHighlights();
    renderSupport();
  }

  // 1. SUSPICIOUS SLIP QUEUE
  function renderSuspicious() {
    const wrap = document.getElementById('suspiciousListWrap');
    const list = dash.suspiciousQueue || [];
    if (!list.length) { wrap.innerHTML = '<div class="adm-card" style="text-align:center;color:var(--a-sub);">မသင်္ကာဖွယ် စလစ်မရှိပါ </div>'; return; }
    wrap.innerHTML = list.map((it) => `
      <div class="adm-card ${it.status === 'OPEN' ? 'danger-card' : ''}">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div><strong>${esc(it.id)} (${esc(it.refId)})</strong> • ${esc(it.kind.toUpperCase())} • <strong>${esc(it.userName)}</strong> (${esc(it.userId)})</div>
          <span style="font-weight:900;color:${it.status === 'OPEN' ? 'var(--a-red)' : 'var(--a-green)'};">${esc(it.status)}</span>
        </div>
        <div style="font-size:13px;margin-bottom:8px;">Bank: <strong>${esc(it.bankName)}</strong> • Txn: <strong>${esc(it.txnId)}</strong> • Amount: <strong>${esc(it.paidDisplay)}</strong> ${it.gameSummary ? `• ${esc(it.gameSummary)}` : ''}</div>
        <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;">
          ${(it.fraudFlags || []).map((f) => `<div style="font-size:12px;color:var(--a-red);font-weight:800;">[${esc(f.code)}] ${esc(f.label)}</div>`).join('')}
        </div>
        <div class="slip-compare-grid">
          <div><div style="font-size:11.5px;color:var(--a-sub);margin-bottom:4px;">ယခုတင်လာသော ပြေစာ</div>${it.slipUrl ? `<img class="slip-thumb" src="${esc(it.slipUrl)}" onclick="window.open('${esc(it.slipUrl)}','_blank')" />` : 'No image'}</div>
          ${it.matchedRecord ? `<div><div style="font-size:11.5px;color:var(--a-amber);margin-bottom:4px;">တူညီနေသော ယခင်မှတ်တမ်း (${esc(it.matchedRecord.id)} • Txn: ${esc(it.matchedRecord.txnId)})</div>${it.matchedRecord.slipUrl ? `<img class="slip-thumb" src="${esc(it.matchedRecord.slipUrl)}" onclick="window.open('${esc(it.matchedRecord.slipUrl)}','_blank')" />` : 'No image'}</div>` : ''}
        </div>
        ${it.status === 'OPEN' ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <button type="button" class="adm-btn adm-btn-green sus-act" data-id="${it.id}" data-act="approve">စစ်ဆေးပြီး အတည်ပြု (Approve)</button>
            <button type="button" class="adm-btn adm-btn-red sus-act" data-id="${it.id}" data-act="reject">ပြေစာအတု ပယ်ချ (Reject)</button>
            <button type="button" class="adm-btn adm-btn-amber sus-act" data-id="${it.id}" data-act="ban">ပယ်ချပြီး အကောင့်ပိတ် (Ban)</button>
          </div>` : ''}
      </div>`).join('');
    wrap.querySelectorAll('.sus-act').forEach((b) => {
      b.onclick = async () => {
        let reason = ''; if (b.dataset.act !== 'approve') { const rIn = await admPrompt('စလစ် ပယ်ချမည်', 'ပယ်ချရသည့် အကြောင်းပြချက် ရေးထည့်ပါ:', 'ဥပမာ - စလစ်မမှန်ကန်ပါ', '', true); if (rIn === null) return; reason = rIn || 'Invalid slip'; }
        const d = await (await fetch(`/api/admin/suspicious/${b.dataset.id}/resolve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.act, reason }) })).json();
        notifyBanner(d.ok ? 'Updated!' : 'Failed', d.ok);
        loadDashboard();
      };
    });
  }

  // 2. COLOR-CODED SLIP CENTER + DEPOSITS & ORDERS
  document.querySelectorAll('#slipColorFilters [data-scolor]').forEach((b) => {
    b.onclick = () => {
      activeSlipColor = b.dataset.scolor;
      document.querySelectorAll('#slipColorFilters [data-scolor]').forEach((x) => x.classList.toggle('active', x === b));
      renderAllSlips();
    };
  });
  document.querySelectorAll('#slipKindFilters [data-skind]').forEach((b) => {
    b.onclick = () => {
      activeSlipKind = b.dataset.skind;
      document.querySelectorAll('#slipKindFilters [data-skind]').forEach((x) => x.classList.toggle('active', x === b));
      renderAllSlips();
    };
  });

  function renderAllSlips() {
    const wrap = document.getElementById('allSlipsWrap');
    if (!wrap) return;
    const all = dash.allSlips || [];
    const cntBadge = document.getElementById('allSlipsCountBadge');
    if (cntBadge) cntBadge.textContent = `${all.length} Slips`;
    const list = all.filter((s) => (activeSlipColor === 'all' || s.colorCode === activeSlipColor) && (activeSlipKind === 'all' || s.kind === activeSlipKind));
    const lblMap = { green: 'အောင်မြင်ပြီး ✓', yellow: 'စစ်ဆေးနေ/စောင့်ကြည့်', red: 'မသင်္ကာ/ပယ်ချ' };
    wrap.innerHTML = list.length ? list.map((s) => `
      <div class="slip-card slip-${s.colorCode}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:5px;">
          <div>
            <strong>${esc(s.id)}</strong> • <span style="font-size:12px;color:var(--a-accent);font-weight:800;">${s.kind === 'deposit' ? 'CARD DEPOSIT' : 'GAME ORDER'}</span> •
            <button type="button" class="adm-btn adm-btn-ghost inspect-uid-link" data-uid="${esc(s.userId)}" style="padding:2px 8px;font-size:11.5px;">${esc(s.userName)} (${esc(s.userId)})</button>
          </div>
          <span class="slip-pill ${s.colorCode}">${lblMap[s.colorCode] || s.status} (${esc(s.status)})</span>
        </div>
        <div style="font-size:13px;font-weight:800;">${esc(s.title)}</div>
        <div style="font-size:12px;color:var(--a-sub);margin:4px 0;">Bank: <strong>${esc(s.bankName)}</strong> • Txn: <strong>${esc(s.txnId)}</strong> • Sender: ${esc(s.senderName)} • ${new Date(s.createdAt).toLocaleString()}</div>
        ${(s.fraudFlags || []).length ? `<div style="margin:4px 0;">${s.fraudFlags.map((f) => `<div style="font-size:11.5px;color:#EF4444;font-weight:800;">[${esc(f.code)}] ${esc(f.label)}</div>`).join('')}</div>` : ''}
        ${s.slipUrl ? `<div style="margin:6px 0;"><img class="slip-thumb" style="max-width:210px;max-height:150px;" src="${esc(s.slipUrl)}" onclick="window.open('${esc(s.slipUrl)}','_blank')" /></div>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          ${s.status !== 'APPROVED' && s.status !== 'DELIVERED' ? `<button type="button" class="adm-btn adm-btn-green sc-ok" data-kind="${s.kind}" data-id="${s.id}">Approve</button>` : ''}
          ${s.status !== 'REJECTED' && s.status !== 'DELIVERED' && s.status !== 'APPROVED' ? `<button type="button" class="adm-btn adm-btn-red sc-no" data-kind="${s.kind}" data-id="${s.id}">Reject</button>` : ''}
          <button type="button" class="adm-btn adm-btn-ghost sc-del" data-kind="${s.kind}" data-id="${s.id}" style="color:#EF4444;">ဖျက်မည်</button>
        </div>
      </div>`).join('') : '<div style="text-align:center;padding:18px;color:var(--a-sub);font-size:13px;">ကိုက်ညီသော စလစ်မှတ်တမ်း မရှိသေးပါ။</div>';

    wrap.querySelectorAll('.inspect-uid-link').forEach((b) => { b.onclick = () => openUserInspector(b.dataset.uid); });
    wrap.querySelectorAll('.sc-ok').forEach((b) => {
      b.onclick = async () => {
        const ep = b.dataset.kind === 'deposit' ? `/api/admin/deposits/${b.dataset.id}/approve` : `/api/admin/orders/${b.dataset.id}/approve`;
        const d = await (await fetch(ep, { method: 'POST', headers: hdr() })).json();
        notifyBanner(d.ok ? 'အတည်ပြုပြီး (Green)!' : (d.error || 'Error'), d.ok);
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.sc-no').forEach((b) => {
      b.onclick = async () => {
        const rIn = await admPrompt('စလစ် ပယ်ချမည်', 'ပယ်ချရသည့် အကြောင်းပြချက် ရေးထည့်ပါ:', 'ဥပမာ - ငွေလွှဲမဝင်ပါ', '', true); if (rIn === null) return; const reason = rIn || 'Invalid slip';
        const ep = b.dataset.kind === 'deposit' ? `/api/admin/deposits/${b.dataset.id}/reject` : `/api/admin/orders/${b.dataset.id}/reject`;
        await fetch(ep, { method: 'POST', headers: hdr(), body: JSON.stringify({ reason }) });
        notifyBanner('ပယ်ချပြီး (Red)');
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.sc-del').forEach((b) => {
      b.onclick = async () => {
        if (!(await admConfirm(`${b.dataset.id} မှတ်တမ်းကို အပြီးဖျက်မည်လား?`, 'မှတ်တမ်းဖျက်မည်', true))) return;
        const ep = b.dataset.kind === 'deposit' ? `/api/admin/deposits/${b.dataset.id}` : `/api/admin/orders/${b.dataset.id}`;
        await fetch(ep, { method: 'DELETE', headers: hdr() });
        notifyBanner('မှတ်တမ်း ဖျက်ပြီးပါပြီ');
        loadDashboard();
      };
    });
  }

  function renderDepositsAndOrders() {
    renderAllSlips();
  }

  // 2B. BAN APPEALS REVIEW QUEUE
  function renderAppeals() {
    const wrap = document.getElementById('appealsListWrap');
    if (!wrap) return;
    const list = dash.appeals || [];
    const pendingCnt = list.filter((a) => a.status === 'PENDING').length;
    const bdg = document.getElementById('appealsPendingBadge');
    if (bdg) { bdg.textContent = `${pendingCnt} Pending`; bdg.className = `slip-pill ${pendingCnt ? 'red' : 'green'}`; }
    wrap.innerHTML = list.length ? list.map((a) => {
      const col = a.status === 'APPROVED' ? 'green' : a.status === 'REJECTED' ? 'red' : 'yellow';
      return `
      <div class="slip-card slip-${col}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="${esc(a.userAvatar || '/assets/images/tivo-logo.png')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt="" />
            <div><strong>${esc(a.userName)}</strong> <span style="font-size:11px;color:var(--a-sub);">(${esc(a.userId)} • ${esc(a.contact || '-')})</span></div>
          </div>
          <span class="slip-pill ${col}">${esc(a.id)} • ${esc(a.status)}</span>
        </div>
        <div style="font-size:12px;color:#EF4444;font-weight:800;margin-bottom:4px;">Ban အကြောင်းပြချက်: ${esc(a.banReason)} (${a.banPermanent ? 'Permanent' : 'Temporary'})</div>
        <div style="font-size:12.5px;margin-bottom:6px;"><strong>အယူခံစာ:</strong> ${esc(a.message)}</div>
        ${a.proofUrl ? `<div style="margin-bottom:8px;"><img class="slip-thumb" style="max-width:190px;max-height:140px;" src="${esc(a.proofUrl)}" onclick="window.open('${esc(a.proofUrl)}','_blank')" /></div>` : ''}
        ${a.adminNote ? `<div style="font-size:11.5px;color:var(--a-sub);margin-bottom:6px;">Admin မှတ်ချက်: ${esc(a.adminNote)}</div>` : ''}
        ${a.status === 'PENDING' ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="adm-btn adm-btn-green apl-ok" data-id="${a.id}">လက်ခံပြီး Unblock မည်</button>
            <button type="button" class="adm-btn adm-btn-red apl-no" data-id="${a.id}">အယူခံ ပယ်ချမည်</button>
          </div>` : ''}
      </div>`;
    }).join('') : '<div style="font-size:12.5px;color:var(--a-sub);padding:8px;">လက်ရှိ အယူခံတင်သွင်းမှု မရှိသေးပါ။</div>';

    wrap.querySelectorAll('.apl-ok').forEach((btn) => {
      btn.onclick = async () => {
        const note = await admPrompt('အယူခံ လက်ခံပြီး Unblock မည်', 'User ထံ ပေးပို့မည့် မှတ်ချက် (Optional):', 'အယူခံကို လက်ခံပြီး အကောင့်ပြန်ဖွင့်ပေးလိုက်ပါပြီ။');
        if (note === null) return;
        const d = await (await fetch(`/api/admin/appeals/${btn.dataset.id}/resolve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: 'APPROVE', adminNote: note }) })).json();
        notifyBanner(d.ok ? 'အယူခံလက်ခံပြီး User ကို Unblock လုပ်ပြီးပါပြီ!' : (d.error || 'Error'), d.ok);
        loadDashboard();
      };
    });
    wrap.querySelectorAll('.apl-no').forEach((btn) => {
      btn.onclick = async () => {
        const note = await admPrompt('အယူခံ ပယ်ချမည်', 'ပယ်ချရသည့် အကြောင်းပြချက် ရေးထည့်ပါ:', 'စည်းကမ်းချိုးဖောက်မှု သက်သေခိုင်လုံသဖြင့် ပယ်ချပါသည်။', '', true);
        if (note === null) return;
        const d = await (await fetch(`/api/admin/appeals/${btn.dataset.id}/resolve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: 'REJECT', adminNote: note }) })).json();
        notifyBanner(d.ok ? 'အယူခံ ပယ်ချပြီးပါပြီ' : (d.error || 'Error'), d.ok);
        loadDashboard();
      };
    });
  }

  // 3. VISUAL USER LIST + CLICK-TO-INSPECT USER DETAIL MODAL (WALLET +/-, TEMP/PERM BLOCK, DELETE, NOTIFY)
  function renderUsers(q = document.getElementById('userSearchInput')?.value || '') {
    const low = q.trim().toLowerCase();
    const stFilter = document.getElementById('userStatusFilter')?.value || 'all';
    const allUsers = dash.users || [];
    const pill = document.getElementById('usersTotalPill');
    if (pill) pill.textContent = `စုစုပေါင်း ${allUsers.length} ဦး`;
    const list = allUsers.filter((u) => {
      const blocked = Boolean(u.ban);
      if (stFilter === 'blocked' && !blocked) return false;
      if (stFilter === 'active' && blocked) return false;
      return !low || u.name.toLowerCase().includes(low) || (u.email || '').toLowerCase().includes(low) || u.userId.toLowerCase().includes(low) || (u.phone || '').includes(low);
    });
    const wrap = document.getElementById('usersWrap');
    wrap.innerHTML = list.map((u) => {
      const b = u.ban;
      const bTag = b ? (b.permanent ? '<span class="slip-pill red">အမြဲတမ်း BLOCK</span>' : `<span class="slip-pill yellow">ယာယီ BLOCK (${b.hours || 24}h)</span>`) : '<span class="slip-pill green">ACTIVE</span>';
      return `
      <div class="user-row-card ${b ? 'is-blocked' : ''}" data-uid="${esc(u.userId)}">
        <div style="display:flex;align-items:center;gap:11px;min-width:0;">
          <img class="user-row-avatar" src="${esc(u.avatar || '/assets/images/tivo-logo.png')}" alt="" />
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <strong style="font-size:14px;">${esc(u.name)}</strong>
              ${bTag}
            </div>
            <div style="font-size:11.5px;color:var(--a-sub);margin-top:2px;">ID: <strong>${esc(u.userId)}</strong> • ${esc(u.email || 'No email')} ${u.phone ? `• ${esc(u.phone)}` : ''}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="text-align:right;">
            <div style="font-size:13.5px;font-weight:900;color:var(--a-green);">${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK</div>
            <div style="font-size:10.5px;color:var(--a-sub);">နှိပ်ပြီး အသေးစိတ်ကြည့်ရန် →</div>
          </div>
        </div>
      </div>`;
    }).join('') || '<div style="text-align:center;padding:18px;color:var(--a-sub);">အသုံးပြုသူ မတွေ့ပါ။</div>';

    wrap.querySelectorAll('.user-row-card').forEach((card) => {
      card.onclick = () => openUserInspector(card.dataset.uid);
    });
    renderNotifyChecklist();
  }
  document.getElementById('userSearchInput').oninput = (e) => renderUsers(e.target.value);
  document.getElementById('userStatusFilter')?.addEventListener('change', () => renderUsers());

  async function openUserInspector(userId) {
    const d = await (await fetch(`/api/admin/users/${encodeURIComponent(userId)}/detail`, { headers: hdr() })).json();
    if (!d.ok) return notifyBanner(d.error || 'User not found', false);
    inspectedUser = d.user;
    const u = d.user;
    const b = d.ban;
    document.getElementById('uiAvatar').src = u.avatar || '/assets/images/tivo-logo.png';
    document.getElementById('uiName').textContent = u.name;
    document.getElementById('uiMeta').textContent = `ID: ${u.userId} • ${u.email || '-'} • Phone: ${u.phone || '-'}`;
    const badge = document.getElementById('uiBanBadge');
    if (b) {
      badge.className = b.permanent ? 'slip-pill red' : 'slip-pill yellow';
      badge.textContent = b.permanent ? 'အမြဲတမ်း BLOCKED' : `ယာယီ BLOCK (${b.hours || 24}h)`;
      document.getElementById('uiBanDetailText').textContent = `Block အခြေအနေ: ${b.permanent ? 'Permanent' : `Expires ${new Date(b.expiresAt).toLocaleString()}`} • အကြောင်းပြချက်: ${b.reason || '-'}`;
    } else {
      badge.className = 'slip-pill green';
      badge.textContent = 'ACTIVE';
      document.getElementById('uiBanDetailText').textContent = 'လက်ရှိ ပုံမှန်အသုံးပြုခွင့် ရှိနေပါသည်။';
    }
    document.getElementById('uiStatsGrid').innerHTML = [
      ['TIVO Card Balance', `${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK`, 'var(--a-green)'],
      ['MLBB ID', u.mlbbId ? `${u.mlbbId} (${u.mlbbServer || '-'})` : '-', 'var(--a-accent)'],
      ['PUBG / FF ID', `${u.pubgId || '-'} / ${u.ffId || '-'}`, 'var(--a-text)'],
      ['Orders / Deposits', `${(d.orders || []).length} / ${(d.deposits || []).length}`, 'var(--a-amber)'],
    ].map(([k, v, c]) => `<div class="kpi-box" style="padding:10px;"><div class="kpi-lbl">${k}</div><div style="font-size:13px;font-weight:900;color:${c};margin-top:3px;word-break:break-all;">${esc(v)}</div></div>`).join('');

    const recs = [
      ...(d.deposits || []).map((x) => ({ kind: 'DEPOSIT', id: x.id, label: `${x.paidDisplay} (${x.bankName})`, status: x.status, slipUrl: x.slipUrl, createdAt: x.createdAt })),
      ...(d.orders || []).map((x) => ({ kind: 'ORDER', id: x.id, label: `${x.gameName} ${x.packageTitle} • ${x.paidDisplay}`, status: x.status, slipUrl: x.slipUrl, createdAt: x.createdAt })),
    ].sort((a, b2) => new Date(b2.createdAt) - new Date(a.createdAt));

    document.getElementById('uiRecordsWrap').innerHTML = recs.length ? recs.map((r) => {
      const col = (r.status === 'APPROVED' || r.status === 'DELIVERED') ? 'green' : (r.status === 'REJECTED' || r.status === 'FLAGGED_SUSPICIOUS') ? 'red' : 'yellow';
      return `<div class="slip-card slip-${col}" style="padding:8px 10px;font-size:12px;">
        <div style="display:flex;justify-content:space-between;gap:6px;"><strong>${esc(r.id)} (${r.kind})</strong><span class="slip-pill ${col}">${esc(r.status)}</span></div>
        <div style="margin-top:3px;">${esc(r.label)} ${r.slipUrl ? `• <a href="${esc(r.slipUrl)}" target="_blank" style="color:var(--a-accent);font-weight:800;">Slip ↗</a>` : ''}</div>
      </div>`;
    }).join('') : '<div style="color:var(--a-sub);font-size:12px;">မှတ်တမ်း မရှိသေးပါ။</div>';

    document.getElementById('userInspectorModal').classList.add('open');
  }

  document.getElementById('closeUserInspectorBtn')?.addEventListener('click', () => document.getElementById('userInspectorModal').classList.remove('open'));
  document.getElementById('userInspectorModal')?.addEventListener('click', (e) => { if (e.target.id === 'userInspectorModal') e.target.classList.remove('open'); });

  const adjustInspectedWallet = async (type) => {
    if (!inspectedUser) return;
    const amt = Number(document.getElementById('uiWalAmt').value) || 0;
    const note = document.getElementById('uiWalNote').value.trim();
    const d = await (await fetch(`/api/admin/users/${inspectedUser.userId}/wallet-adjust`, { method: 'POST', headers: hdr(), body: JSON.stringify({ type, amountMmk: amt, note }) })).json();
    notifyBanner(d.ok ? `Wallet ${type} ${amt.toLocaleString()} MMK!` : d.error, d.ok);
    if (d.ok) { document.getElementById('uiWalAmt').value = ''; await loadDashboard(); openUserInspector(inspectedUser.userId); }
  };
  document.getElementById('uiWalCreditBtn')?.addEventListener('click', () => adjustInspectedWallet('CREDIT'));
  document.getElementById('uiWalDebitBtn')?.addEventListener('click', () => adjustInspectedWallet('DEBIT'));

  document.getElementById('uiTempBlockBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const hours = Number(document.getElementById('uiTempHours').value) || 24;
    const reason = document.getElementById('uiBanReason').value.trim() || `ယာယီ Block (${hours} နာရီ)`;
    await fetch('/api/admin/ban', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: inspectedUser.userId, userName: inspectedUser.name, hours, permanent: false, reason }) });
    notifyBanner(`${inspectedUser.name} ကို ${hours} နာရီ ယာယီ Block လိုက်ပါပြီ`);
    await loadDashboard(); openUserInspector(inspectedUser.userId);
  });
  document.getElementById('uiPermBlockBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const reason = document.getElementById('uiBanReason').value.trim() || 'စည်းကမ်းချိုးဖောက်မှုကြောင့် အမြဲတမ်း Block';
    await fetch('/api/admin/ban', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: inspectedUser.userId, userName: inspectedUser.name, permanent: true, reason }) });
    notifyBanner(`${inspectedUser.name} ကို အမြဲတမ်း Block လိုက်ပါပြီ`);
    await loadDashboard(); openUserInspector(inspectedUser.userId);
  });
  document.getElementById('uiUnblockBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    await fetch('/api/admin/unban', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: inspectedUser.userId }) });
    notifyBanner(`${inspectedUser.name} ကို Unblock ပြန်ဖွင့်ပေးပြီးပါပြီ`);
    await loadDashboard(); openUserInspector(inspectedUser.userId);
  });
  document.getElementById('uiDeleteUserBtn')?.addEventListener('click', async () => {
    if (!inspectedUser || !(await admConfirm(`${inspectedUser.name} (${inspectedUser.userId}) အကောင့်ကို အပြီးဖျက်မည်လား?`, 'User အကောင့်ဖျက်မည်', true))) return;
    await fetch(`/api/admin/users/${inspectedUser.userId}`, { method: 'DELETE', headers: hdr() });
    document.getElementById('userInspectorModal').classList.remove('open');
    notifyBanner('User အကောင့် ဖျက်ပြီးပါပြီ');
    loadDashboard();
  });
  document.getElementById('uiDirectSendBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const body = document.getElementById('uiDirectMsgInp').value.trim();
    if (!body) return;
    const d = await (await fetch('/api/admin/notify-user', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetUserIds: [inspectedUser.userId], title: 'TIVO Admin Message', body, url: '/support.html', sendToSupportChat: true }) })).json();
    if (d.ok) { document.getElementById('uiDirectMsgInp').value = ''; notifyBanner(`${inspectedUser.name} ဆီ နိုတီ + Support Chat ပို့ပြီးပါပြီ!`); }
  });

  // 4. ADMIN LIVE (AUDIO + VIDEO RECORD-TO-LIVE MIXER & STOP-TO-HIGHLIGHT + AUTO-END REGULAR LIVE)
  function renderLiveForms() {
    const lm = dash.liveMatch || {};
    document.getElementById('lmGame').value = lm.game || 'Mobile Legends: Bang Bang';
    document.getElementById('lmTitle').value = lm.matchTitle || '';
    document.getElementById('lmTeamA').value = lm.teamA?.name || '';
    document.getElementById('lmTeamB').value = lm.teamB?.name || '';
    document.getElementById('lmScoreA').value = lm.teamA?.score || 0;
    document.getElementById('lmScoreB').value = lm.teamB?.score || 0;
    const rl = dash.regularLive || {};
    document.getElementById('rlTitle').value = rl.title || '';
    document.getElementById('rlPlatform').value = rl.activePlatform || 'youtube';
    document.getElementById('rlYtUrl').value = rl.youtubeUrl || '';
    document.getElementById('rlFbUrl').value = rl.facebookUrl || '';
    document.getElementById('rlTtUrl').value = rl.tiktokUrl || '';
    document.getElementById('rlAutoEnd').checked = rl.autoEndEnabled !== false;
  }

  document.getElementById('lmGoUrlLiveBtn')?.addEventListener('click', async () => {
    const streamUrl = document.getElementById('lmStreamUrl')?.value.trim();
    if (!streamUrl) return notifyBanner('YouTube / TikTok / Facebook Live URL ထည့်ပါ။', false);
    const d = await (await fetch('/api/admin/live', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        isLive: true, game: lmGame.value, matchTitle: lmTitle.value || 'Official Tournament Live',
        teamAName: lmTeamA.value || 'Team A', teamBName: lmTeamB.value || 'Team B',
        teamAScore: Number(lmScoreA.value), teamBScore: Number(lmScoreB.value),
        streamUrl, autoEndOnStreamFinish: true,
      }),
    })).json();
    notifyBanner(d.ok ? 'ပြိုင်ပွဲ Live (URL) ဖွင့်ပြီးပါပြီ!' : d.error, d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('lmEndUrlLiveBtn')?.addEventListener('click', async () => {
    await fetch('/api/admin/live', { method: 'POST', headers: hdr(), body: JSON.stringify({ isLive: false }) });
    notifyBanner('ပြိုင်ပွဲ Live ပိတ်လိုက်ပါပြီ');
    loadDashboard();
  });
  document.getElementById('lmSaveScoreBtn').onclick = async () => {
    await fetch('/api/admin/live', { method: 'POST', headers: hdr(), body: JSON.stringify({ game: lmGame.value, matchTitle: lmTitle.value, teamAName: lmTeamA.value, teamBName: lmTeamB.value, teamAScore: Number(lmScoreA.value), teamBScore: Number(lmScoreB.value) }) });
    notifyBanner('Scoreboard updated!');
  };

  let mediaRec = null, activeStreams = [], audioCtx = null, meterTimer = null;
  async function startAudioVideoBroadcast(mode) {
    try {
      let videoStream = null, micStream = null;
      if (mode === 'screen') {
        videoStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
        try { micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); } catch (_) {}
      } else {
        videoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: true });
      }
      activeStreams = [videoStream, micStream].filter(Boolean);

      // Mix System Audio + Mic Audio cleanly via Web Audio API so viewers hear FULL LIVE AUDIO!
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      let audioTracksFound = 0;
      activeStreams.forEach((st) => {
        if (st.getAudioTracks().length) {
          const src = audioCtx.createMediaStreamSource(st);
          src.connect(dest);
          src.connect(analyser);
          audioTracksFound++;
        }
      });

      const combined = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...(audioTracksFound > 0 ? dest.stream.getAudioTracks() : []),
      ]);

      const prevVid = document.getElementById('recPreviewVid');
      prevVid.srcObject = videoStream;
      prevVid.style.display = 'block';

      // Live audio level meter
      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      meterTimer = setInterval(() => {
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        document.getElementById('recAudioMeter').style.width = `${Math.min(100, Math.round(avg * 1.6))}%`;
      }, 90);

      const preferredMimes = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
      const mimeType = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

      socket.emit('admin:record-live-start', { pin: adminPin, mimeType, hasAudio: audioTracksFound > 0 }, (ack) => {
        if (!ack?.ok) return notifyBanner(ack?.error || 'Stream auth failed', false);
        mediaRec = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 1400000, audioBitsPerSecond: 128000 });
        mediaRec.ondataavailable = async (ev) => {
          if (ev.data && ev.data.size > 0) {
            const buf = await ev.data.arrayBuffer();
            socket.emit('admin:record-live-chunk', { chunk: buf });
          }
        };
        mediaRec.start(1000);
        document.getElementById('recLiveStatusBadge').textContent = audioTracksFound > 0 ? 'LIVE (VIDEO + AUDIO)' : 'LIVE (VIDEO)';
        document.getElementById('recLiveStatusBadge').style.color = 'var(--a-red)';
        document.getElementById('recStopAndPublishBtn').disabled = false;
        document.getElementById('recStopOnlyBtn').disabled = false;
        notifyBanner('Audio+Video Live စတင်ထုတ်လွှင့်နေပါပြီ!');
      });
    } catch (e) { notifyBanner(`Camera/Screen/Mic Error: ${e.message}`, false); }
  }

  async function stopAudioVideoBroadcast(saveAsHighlight) {
    if (mediaRec && mediaRec.state !== 'inactive') mediaRec.stop();
    mediaRec = null;
    activeStreams.forEach((s) => s.getTracks().forEach((tr) => tr.stop()));
    activeStreams = [];
    clearInterval(meterTimer);
    document.getElementById('recAudioMeter').style.width = '0%';
    document.getElementById('recPreviewVid').style.display = 'none';
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
    let hlTitle = ''; if (saveAsHighlight) { const tIn = await admPrompt('Highlight ခေါင်းစဉ်', 'YouTube-Style Highlight ခေါင်းစဉ် ရေးပါ:', 'Match Highlight Title', document.getElementById('lmTitle').value); if (tIn === null) return; hlTitle = tIn || ''; }
    socket.emit('admin:record-live-stop', { saveAsHighlight, title: hlTitle }, (ack) => {
      document.getElementById('recLiveStatusBadge').textContent = 'OFFLINE';
      document.getElementById('recLiveStatusBadge').style.color = 'var(--a-sub)';
      document.getElementById('recStopAndPublishBtn').disabled = true;
      document.getElementById('recStopOnlyBtn').disabled = true;
      if (!saveAsHighlight && ack?.savedUrl) {
        lastStoppedClip = ack;
        const card = document.getElementById('postLiveAdminCard');
        if (card) {
          card.style.display = 'block';
          document.getElementById('postLiveDurBadge').textContent = ack.duration || '0:00';
          document.getElementById('postLiveRecordedVid').src = ack.savedUrl;
          document.getElementById('plHlTitle').value = ack.suggestedTitle || document.getElementById('lmTitle').value || 'TIVO Match Highlight';
          document.getElementById('plHlGame').value = ack.game || document.getElementById('lmGame').value || 'MLBB';
        }
      }
      notifyBanner(saveAsHighlight ? 'Live ရပ်ပြီး Highlights ထဲသို့ ချက်ချင်းတင်ပြီးပါပြီ!' : 'Live ရပ်လိုက်ပါပြီ — အောက်ပါခလုတ်မှ Highlight တင်နိုင်ပါသည်။');
      loadDashboard();
    });
  }
  document.getElementById('plDismissBtn')?.addEventListener('click', () => { document.getElementById('postLiveAdminCard').style.display = 'none'; });
  document.getElementById('plPublishNowBtn')?.addEventListener('click', async () => {
    if (!lastStoppedClip?.savedUrl) return;
    const d = await (await fetch('/api/admin/highlights', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        title: document.getElementById('plHlTitle').value.trim() || 'TIVO Match Highlight',
        game: document.getElementById('plHlGame').value.trim() || 'MLBB',
        summary: document.getElementById('plHlSummary').value.trim(),
        uploadedVideoUrl: lastStoppedClip.savedUrl,
        duration: lastStoppedClip.duration || '',
      }),
    })).json();
    if (d.ok) {
      document.getElementById('postLiveAdminCard').style.display = 'none';
      notifyBanner('YouTube-Style Highlight Video တင်ပြီးပါပြီ!');
      loadDashboard();
    }
  });
  document.getElementById('recStartScreenBtn').onclick = () => startAudioVideoBroadcast('screen');
  document.getElementById('recStartCamBtn').onclick = () => startAudioVideoBroadcast('cam');
  document.getElementById('recStopAndPublishBtn').onclick = () => stopAudioVideoBroadcast(true);
  document.getElementById('recStopOnlyBtn').onclick = () => stopAudioVideoBroadcast(false);

  document.getElementById('rlGoLiveBtn').onclick = async () => {
    await fetch('/api/admin/regular-live', { method: 'POST', headers: hdr(), body: JSON.stringify({ isLive: true, title: rlTitle.value, activePlatform: rlPlatform.value, youtubeUrl: rlYtUrl.value, facebookUrl: rlFbUrl.value, tiktokUrl: rlTtUrl.value, autoEndEnabled: rlAutoEnd.checked }) });
    notifyBanner('Regular Live ဖွင့်ပြီးပါပြီ! (Auto-End Monitor Active)');
    loadDashboard();
  };
  document.getElementById('rlEndLiveBtn').onclick = async () => {
    await fetch('/api/admin/regular-live', { method: 'POST', headers: hdr(), body: JSON.stringify({ isLive: false }) });
    notifyBanner('Regular Live ပိတ်လိုက်ပါပြီ။');
    loadDashboard();
  };
  document.getElementById('checkExtLiveBtn').onclick = async () => {
    const d = await (await fetch('/api/admin/live/check-status', { method: 'POST', headers: hdr() })).json();
    notifyBanner(`Stream Probe Status — Regular: ${d.regularStatus} | Tournament: ${d.tournamentStatus}`);
  };
  document.getElementById('admLiveChatSend').onclick = async () => {
    const text = document.getElementById('admLiveChatInp').value.trim();
    if (!text) return;
    await fetch('/api/admin/live/comment', { method: 'POST', headers: hdr(), body: JSON.stringify({ channel: admLiveChatChan.value, text }) });
    document.getElementById('admLiveChatInp').value = '';
    notifyBanner('Official Comment Sent!');
  };

  // 5. TOURNAMENTS & APPROVED OFFICIAL LINKS (PURE MM/EN + TG GROUP & ADMIN LINKS + DELETE)
  function renderTournaments() {
    document.getElementById('tListWrap').innerHTML = (dash.tournaments || []).map((tr) => `
      <div style="padding:10px 12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div><strong>${esc(tr.title)}</strong> <span style="font-size:12px;color:var(--a-sub);">(${esc(tr.game)} • ${esc(tr.format)} • ${esc(tr.prizePool)})</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="adm-btn adm-btn-primary t-edit" data-id="${tr.id}" style="padding:5px 10px;">${at('edit')}</button>
          <button type="button" class="adm-btn adm-btn-ghost t-tog" data-id="${tr.id}" style="padding:5px 10px;">${tr.active !== false ? at('active') : at('paused')}</button>
          <button type="button" class="adm-btn adm-btn-red t-del" data-id="${tr.id}" style="padding:5px 10px;">${at('del')}</button>
        </div>
      </div>`).join('') || `<div style="color:var(--a-sub);font-size:13px;">${at('no_trn')}</div>`;

    document.querySelectorAll('.t-tog').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/tournaments/${b.dataset.id}/toggle`, { method: 'POST', headers: hdr() }); loadDashboard(); }; });
    document.querySelectorAll('.t-del').forEach((b) => {
      b.onclick = async () => {
        if (!(await admConfirm(admLang === 'en' ? 'Delete this tournament?' : 'ဤပြိုင်ပွဲကို ဖျက်မည်လား?', at('del'), true))) return;
        await fetch(`/api/admin/tournaments/${b.dataset.id}`, { method: 'DELETE', headers: hdr() });
        loadDashboard();
      };
    });
    document.querySelectorAll('.t-edit').forEach((b) => {
      b.onclick = () => {
        const tr = (dash.tournaments || []).find((x) => x.id === b.dataset.id);
        if (!tr) return;
        document.getElementById('tEditId').value = tr.id;
        tTitle.value = tr.title || '';
        tGameKey.value = tr.gameKey || 'mlbb';
        document.querySelectorAll('#tGamePickerCards [data-tgame]').forEach((x) => x.classList.toggle('active', x.dataset.tgame === tGameKey.value));
        tFormat.value = tr.format || '5vs5';
        tPrize.value = tr.prizePool || '';
        tFee.value = tr.entryFeeMmk || 0;
        tSchedule.value = tr.scheduleText || '';
        if (document.getElementById('tEventDate')) document.getElementById('tEventDate').value = tr.eventDate || '';
        if (document.getElementById('tRegDeadline')) document.getElementById('tRegDeadline').value = tr.regDeadline || '';
        if (document.getElementById('tServerInfo')) document.getElementById('tServerInfo').value = tr.serverInfo || '';
        if (document.getElementById('tRulesText')) document.getElementById('tRulesText').value = tr.rulesText || '';
        if (document.getElementById('tPublicLink')) document.getElementById('tPublicLink').value = tr.publicLink || '';
        if (document.getElementById('tAdminTgUrl')) document.getElementById('tAdminTgUrl').value = tr.adminTelegramUrl || '';
        tOfficialUrl.value = tr.officialGroupUrl || '';
        tDesc.value = tr.description || '';
        document.getElementById('tCreateBtn').textContent = admLang === 'en' ? 'Save Changes' : 'ပြိုင်ပွဲ ပြင်ဆင်သိမ်းမည်';
        document.getElementById('tCancelEditBtn').style.display = 'inline-flex';
        document.getElementById('panel-tournaments').scrollIntoView({ behavior: 'smooth' });
      };
    });

    document.getElementById('regsListWrap').innerHTML = (dash.registrations || []).map((r) => {
      const stLbl = r.status === 'APPROVED' ? at('st_approved') : r.status === 'REJECTED' ? at('st_rejected') : at('st_pending');
      const stCol = r.status === 'APPROVED' ? 'green' : r.status === 'REJECTED' ? 'red' : 'yellow';
      const tgLink = tgUrl(r.leaderTelegram);
      return `
      <div class="slip-card slip-${stCol}" style="padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <img src="${esc(r.squadLogoUrl || '/assets/images/tivo-logo.png')}" onerror="this.src='/assets/images/tivo-logo.png'" style="width:44px;height:44px;border-radius:10px;object-fit:cover;border:1.5px solid var(--a-border);cursor:zoom-in;flex-shrink:0;" onclick="window.open(this.src,'_blank')" alt="" />
            <div style="min-width:0;">
              <strong style="font-size:15px;display:block;">${esc(r.squadName)}</strong>
              <span style="font-size:11.5px;color:#38BDF8;font-weight:800;">${esc(r.tournamentTitle)} • ${r.createdAt ? new Date(r.createdAt).toLocaleString() : ''}</span>
            </div>
          </div>
          <span class="slip-pill ${stCol}">${stLbl}</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;padding:10px;border-radius:10px;background:var(--a-input);font-size:12.5px;margin-bottom:8px;">
          <div><span style="color:var(--a-sub);">${at('leader')}:</span> <strong>${esc(r.leaderName || '-')}</strong></div>
          <div><span style="color:var(--a-sub);">Telegram:</span> ${tgLink ? `<a href="${esc(tgLink)}" target="_blank" rel="noopener" class="adm-blue-link">${esc(r.leaderTelegram)} ↗</a>` : '<strong>-</strong>'}</div>
          <div><span style="color:var(--a-sub);">${at('phone')}:</span> <a href="tel:${esc(r.leaderPhone || '')}" class="adm-blue-link">${esc(r.leaderPhone || '-')}</a></div>
          <div><span style="color:var(--a-sub);">${at('pay')}:</span> <strong>${esc(r.bankName || (admLang === 'en' ? 'Free' : 'အခမဲ့'))} ${r.entryFeeMmk ? `(${Number(r.entryFeeMmk).toLocaleString()} MMK)` : ''}</strong></div>
          ${r.txnId ? `<div><span style="color:var(--a-sub);">Txn ID:</span> <strong style="color:var(--a-amber);">${esc(r.txnId)}</strong></div>` : ''}
        </div>
        <div style="margin-bottom:8px;padding:9px 10px;border-radius:10px;background:var(--a-input);font-size:12px;">
          <div style="font-size:11px;font-weight:800;color:var(--a-sub);margin-bottom:5px;">${at('players')} (${(r.players || []).length})</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${(r.players || []).map((p, idx) => `<span style="padding:4px 9px;border-radius:7px;background:var(--a-card);border:1px solid var(--a-border);"><strong>#${idx + 1} ${esc(p.ign)}</strong>${p.gameId ? ` • ID: ${esc(p.gameId)}` : ''}</span>`).join('')}
          </div>
        </div>
        ${r.slipUrl ? `<div class="rg-slip-box" style="margin-bottom:10px;"><div style="font-size:11px;color:var(--a-sub);margin-bottom:4px;">${at('slip_lbl')}:</div><img class="slip-thumb" style="max-width:210px;max-height:150px;" src="${esc(r.slipUrl)}" onerror="this.parentElement.style.display='none'" onclick="window.open('${esc(r.slipUrl)}','_blank')" /></div>` : ''}
        <div class="adm-form-grid" style="margin:8px 0;">
          <input class="adm-input rg-opp" placeholder="${at('ph_opp')}" value="${esc(r.matchup?.opponent || '')}" />
          <input class="adm-input rg-time" placeholder="${at('ph_time')}" value="${esc(r.matchup?.matchTime || '')}" />
          <input class="adm-input rg-rid" placeholder="${at('ph_rid')}" value="${esc(r.matchup?.roomId || '')}" />
          <input class="adm-input rg-rpass" placeholder="${at('ph_rpass')}" value="${esc(r.matchup?.roomPass || '')}" />
          <input class="adm-input rg-link" placeholder="${at('ph_tggp')}" value="${esc(r.matchup?.tgGroupLink || '')}" />
          <input class="adm-input rg-adm-tg" placeholder="${at('ph_tgadm')}" value="${esc(r.matchup?.tgAdminLink || '')}" />
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="adm-btn adm-btn-green rg-app" data-id="${r.id}">${at('approve_send')}</button>
          <button type="button" class="adm-btn adm-btn-amber rg-rej" data-id="${r.id}">${at('reject')}</button>
          <button type="button" class="adm-btn adm-btn-red rg-del" data-id="${r.id}">${at('del')}</button>
        </div>
        ${r.status === 'APPROVED' ? `
          <div style="margin-top:10px;padding:9px;border-radius:9px;background:var(--a-input);border:1px solid var(--a-border);">
            <div style="font-size:11.5px;font-weight:800;color:#38BDF8;margin-bottom:5px;">${at('chat_lbl')} (${(r.messages || []).length})</div>
            <div style="max-height:110px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;margin-bottom:6px;font-size:12px;">
              ${(r.messages || []).map((m) => `<div><strong>${esc(m.senderName)}:</strong> ${esc(m.text)}</div>`).join('') || `<div style="color:var(--a-sub);">-</div>`}
            </div>
            <div style="display:flex;gap:6px;">
              <input class="adm-input rg-chat-inp" style="padding:7px 9px;font-size:12px;" placeholder="${at('chat_ph')}" />
              <button type="button" class="adm-btn adm-btn-primary rg-chat-send" data-id="${r.id}" style="padding:7px 12px;white-space:nowrap;">${at('send')}</button>
            </div>
          </div>` : ''}
      </div>`;
    }).join('') || `<div style="color:var(--a-sub);font-size:13px;">${at('no_reg')}</div>`;

    document.querySelectorAll('.rg-app').forEach((b) => {
      b.onclick = async () => {
        const card = b.closest('.slip-card');
        await fetch(`/api/admin/registrations/${b.dataset.id}/approve`, {
          method: 'POST', headers: hdr(),
          body: JSON.stringify({
            status: 'APPROVED',
            opponent: card.querySelector('.rg-opp').value,
            matchTime: card.querySelector('.rg-time').value,
            roomId: card.querySelector('.rg-rid').value,
            roomPass: card.querySelector('.rg-rpass').value,
            officialLink: card.querySelector('.rg-link').value,
            tgAdminLink: card.querySelector('.rg-adm-tg').value,
          }),
        });
        notifyBanner(admLang === 'en' ? 'Approved & Telegram Group + Admin Links sent!' : 'လက်ခံပြီး Telegram Group နှင့် စီစဉ်သူလင့်ခ်များ ပေးပို့ပြီးပါပြီ!');
        loadDashboard();
      };
    });
    document.querySelectorAll('.rg-chat-send').forEach((b) => {
      b.onclick = async () => {
        const box = b.closest('div').parentElement;
        const text = box.querySelector('.rg-chat-inp')?.value.trim();
        if (!text) return;
        const d = await (await fetch(`/api/admin/registrations/${b.dataset.id}/chat`, { method: 'POST', headers: hdr(), body: JSON.stringify({ text }) })).json();
        if (d.ok) { notifyBanner(admLang === 'en' ? 'Reply sent!' : 'စာပြန်ပို့ပြီးပါပြီ'); loadDashboard(); }
      };
    });
    document.querySelectorAll('.rg-rej').forEach((b) => {
      b.onclick = async () => {
        const nIn = await admPrompt(admLang === 'en' ? 'Reject Registration' : 'ပြိုင်ပွဲဖောင် လက်မခံပါ', admLang === 'en' ? 'Reason for rejection:' : 'လက်မခံရသည့် အကြောင်းပြချက် ရေးထည့်ပါ:', admLang === 'en' ? 'Invalid slip / incomplete info' : 'ငွေလွှဲပြေစာ မမှန်ကန်ပါ / အချက်အလက် မပြည့်စုံပါ', '', true);
        if (nIn === null) return;
        const note = nIn || (admLang === 'en' ? 'Not eligible' : 'အချက်အလက် မကိုက်ညီပါ');
        await fetch(`/api/admin/registrations/${b.dataset.id}/approve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ status: 'REJECTED', note }) });
        notifyBanner(admLang === 'en' ? 'Registration rejected.' : 'ပြိုင်ပွဲဖောင် လက်မခံကြောင်း သတ်မှတ်ပြီးပါပြီ');
        loadDashboard();
      };
    });
    document.querySelectorAll('.rg-del').forEach((b) => {
      b.onclick = async () => {
        if (!(await admConfirm(admLang === 'en' ? 'Delete this registration record permanently?' : 'ဤပြိုင်ပွဲဖောင်မှတ်တမ်းကို အပြီးဖျက်မည်လား?', at('del'), true))) return;
        await fetch(`/api/admin/registrations/${b.dataset.id}`, { method: 'DELETE', headers: hdr() });
        notifyBanner(admLang === 'en' ? 'Registration deleted.' : 'ပြိုင်ပွဲဖောင်မှတ်တမ်း ဖျက်ပြီးပါပြီ');
        loadDashboard();
      };
    });
  }

  function hydrateAdminGamePickerLogos() {
    if (!window.TIVO_CATALOG) return;
    window.TIVO_CATALOG.hydrateOfficialAssets().then((m) => {
      document.querySelectorAll('.adm-game-pick-btn img[data-gkey]').forEach((img) => {
        if (m && m[img.dataset.gkey]) img.src = m[img.dataset.gkey];
      });
    });
  }
  hydrateAdminGamePickerLogos();

  function applyTournamentOfficialRulesTemplate(gk) {
    const tpl = window.TIVO_CATALOG?.officialTournamentTemplates?.[gk] || window.TIVO_CATALOG?.officialTournamentTemplates?.mlbb;
    if (!tpl) return;
    if (document.getElementById('tServerInfo')) document.getElementById('tServerInfo').value = tpl.server;
    if (document.getElementById('tRulesText')) document.getElementById('tRulesText').value = tpl.rules;
  }
  applyTournamentOfficialRulesTemplate('mlbb');

  document.querySelectorAll('#tGamePickerCards [data-tgame]').forEach((btn) => {
    btn.onclick = () => {
      const gk = btn.dataset.tgame;
      if (document.getElementById('tGameKey')) document.getElementById('tGameKey').value = gk;
      document.querySelectorAll('#tGamePickerCards [data-tgame]').forEach((b) => b.classList.toggle('active', b === btn));
      if (document.getElementById('tFormat')) document.getElementById('tFormat').value = gk === 'pubg' ? '4vs4 Squad' : '5vs5';
      applyTournamentOfficialRulesTemplate(gk);
    };
  });

  document.querySelectorAll('#awGamePickerCards [data-awgame]').forEach((btn) => {
    btn.onclick = () => {
      const gk = btn.dataset.awgame;
      if (document.getElementById('awGame')) { document.getElementById('awGame').value = gk; populateAdminHeroDropdowns(); }
      document.querySelectorAll('#awGamePickerCards [data-awgame]').forEach((b) => b.classList.toggle('active', b === btn));
    };
  });

  function renderAdmImgPrevs(arr, lblId, prevId) {
    const lbl = document.getElementById(lblId);
    const prev = document.getElementById(prevId);
    if (lbl) lbl.textContent = `ပုံရွေးမည် (${arr.length}/15)`;
    if (!prev) return;
    if (!arr.length) { prev.style.display = 'none'; prev.innerHTML = ''; return; }
    prev.style.display = 'flex';
    prev.innerHTML = arr.map((s, i) => `<div class="adm-mini-thumb"><img src="${s}" /><button type="button" data-rm="${i}">✕</button></div>`).join('');
    prev.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { arr.splice(Number(b.dataset.rm), 1); renderAdmImgPrevs(arr, lblId, prevId); }; });
  }
  document.getElementById('tPickImgsBtn')?.addEventListener('click', () => document.getElementById('tPosterFile').click());
  document.getElementById('tPosterFile')?.addEventListener('change', async (e) => {
    const files = [...(e.target.files || [])].slice(0, Math.max(0, 15 - tImagesB64.length));
    for (const f of files) { const b = await compressPosterB64(f, 1180); if (b) tImagesB64.push(b); }
    e.target.value = '';
    renderAdmImgPrevs(tImagesB64, 'tImgsLbl', 'tImgsPrev');
  });
  document.getElementById('tVideoFiles')?.addEventListener('change', async (e) => {
    tVideosB64 = [];
    for (const f of [...(e.target.files || [])].slice(0, 5)) { if (f.size <= 14 * 1024 * 1024) tVideosB64.push(await fileToB64(f)); }
  });
  document.getElementById('awPickImgsBtn')?.addEventListener('click', () => document.getElementById('awPosterFile').click());
  document.getElementById('awPosterFile')?.addEventListener('change', async (e) => {
    const files = [...(e.target.files || [])].slice(0, Math.max(0, 15 - awImagesB64.length));
    for (const f of files) { const b = await compressPosterB64(f, 1180); if (b) awImagesB64.push(b); }
    e.target.value = '';
    renderAdmImgPrevs(awImagesB64, 'awImgsLbl', 'awImgsPrev');
  });
  document.getElementById('awVideoFiles')?.addEventListener('change', async (e) => {
    awVideosB64 = [];
    for (const f of [...(e.target.files || [])].slice(0, 5)) { if (f.size <= 14 * 1024 * 1024) awVideosB64.push(await fileToB64(f)); }
  });

  function resetTournamentForm() {
    if (document.getElementById('tEditId')) document.getElementById('tEditId').value = '';
    tTitle.value = '';
    tImagesB64 = []; tVideosB64 = []; renderAdmImgPrevs(tImagesB64, 'tImgsLbl', 'tImgsPrev'); if (document.getElementById('tVideoFiles')) { document.getElementById('tVideoFiles').value = ''; document.getElementById('tVideoFiles').dispatchEvent(new Event('change')); }
    document.getElementById('tCreateBtn').textContent = '+ ပြိုင်ပွဲတင်မည်';
    if (document.getElementById('tCancelEditBtn')) document.getElementById('tCancelEditBtn').style.display = 'none';
  }
  document.getElementById('tCancelEditBtn')?.addEventListener('click', resetTournamentForm);

  document.getElementById('tAiRulesBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('tAiRulesBtn');
    btn.disabled = true; btn.textContent = 'AI ရေးနေသည်...';
    try {
      const d = await (await fetch('/api/admin/ai/generate', {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({ task: 'tournament_rules', gameKey: tGameKey.value, context: `${tTitle.value} ${tFormat.value} ${tPrize.value}` }),
      })).json();
      if (d.ok && d.text && document.getElementById('tRulesText')) {
        document.getElementById('tRulesText').value = d.text;
        notifyBanner('AI ပြိုင်ပွဲစည်းကမ်း ရေးပေးပြီးပါပြီ!');
      }
    } finally { btn.disabled = false; btn.textContent = 'AI စည်းကမ်းရေးပေးမည်'; }
  });

  document.getElementById('tCreateBtn').onclick = async () => {
    const btn = document.getElementById('tCreateBtn');
    const editId = document.getElementById('tEditId')?.value.trim() || '';
    if (!tTitle.value.trim()) return notifyBanner('ပြိုင်ပွဲခေါင်းစဉ် ထည့်ပါ။', false);
    btn.disabled = true; btn.textContent = editId ? 'သိမ်းနေသည်...' : 'တင်နေသည်...';
    try {
      const posterBase64 = tImagesB64[0] || '';
      const payload = {
        title: tTitle.value.trim(), gameKey: tGameKey.value, format: tFormat.value, prizePool: tPrize.value,
        entryFeeMmk: Number(tFee.value) || 0, scheduleText: tSchedule.value,
        eventDate: document.getElementById('tEventDate')?.value || '',
        regDeadline: document.getElementById('tRegDeadline')?.value || '',
        serverInfo: document.getElementById('tServerInfo')?.value || '',
        rulesText: document.getElementById('tRulesText')?.value || '',
        publicLink: document.getElementById('tPublicLink')?.value || '', officialGroupUrl: tOfficialUrl.value, adminTelegramUrl: document.getElementById('tAdminTgUrl')?.value || '', description: tDesc.value, posterBase64, imagesBase64: tImagesB64, videosBase64: tVideosB64,
      };
      const ep = editId ? `/api/admin/tournaments/${editId}` : '/api/admin/tournaments';
      const d = await (await fetch(ep, { method: editId ? 'PUT' : 'POST', headers: hdr(), body: JSON.stringify(payload) })).json();
      notifyBanner(d.ok ? (editId ? 'ပြိုင်ပွဲ ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ!' : 'တရားဝင် ပြိုင်ပွဲ တင်ပြီးပါပြီ — User စခရင်တွင် ချက်ချင်းပေါ်နေပါပြီ!') : (d.error || 'Error'), d.ok);
      if (d.ok) { resetTournamentForm(); loadDashboard(); }
    } catch (e) {
      notifyBanner(`ပြိုင်ပွဲတင်ရာတွင် အမှားဖြစ်သည်: ${e.message}`, false);
    } finally {
      btn.disabled = false;
      btn.textContent = document.getElementById('tEditId')?.value ? 'ပြိုင်ပွဲ ပြင်ဆင်သိမ်းမည်' : '+ ပြိုင်ပွဲတင်မည်';
    }
  };

  // 6. WAGERS ADMIN (v13.0 Official Hosted Wagers + Hero A/B + User Requests + Referee Chat)
  function populateAdminHeroDropdowns() {
    const g = document.getElementById('awGame')?.value || 'mlbb';
    const list = window.TIVO_CATALOG ? window.TIVO_CATALOG.getRoster(g) : [];
    const opts = `<option value="">-- Hero / Loadout (Optional) --</option>` + list.map((h) => `<option value="${esc(h.key)}">${esc(h.name)} (${esc(h.role)})</option>`).join('');
    if (document.getElementById('awHeroA')) document.getElementById('awHeroA').innerHTML = opts;
    if (document.getElementById('awHeroB')) document.getElementById('awHeroB').innerHTML = opts;
  }
  if (document.getElementById('awGame')) {
    document.getElementById('awGame').onchange = () => { populateAdminHeroDropdowns(); const g = document.getElementById('awGame').value; document.querySelectorAll('#awGamePickerCards [data-awgame]').forEach((b) => b.classList.toggle('active', b.dataset.awgame === g)); };
    populateAdminHeroDropdowns();
  }

  function renderWagers() {
    // Render User Wager Requests
    const reqWrap = document.getElementById('awRequestsWrap');
    const reqs = dash.wagerRequests || [];
    reqWrap.innerHTML = reqs.length ? reqs.map((r) => `
      <div style="padding:10px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="font-size:12.5px;">
          <strong>${esc(r.userName)} (${esc(r.ign)})</strong> • ${esc(r.gameKey.toUpperCase())} ${esc(r.mode)} • <strong style="color:var(--a-amber);">${Number(r.stakeMmk).toLocaleString()} MMK</strong>
          ${r.heroName ? `• Hero: ${esc(r.heroName)}` : ''} ${r.scheduleTime ? `• ${esc(r.scheduleTime)}` : ''}
          <div style="font-size:11.5px;color:var(--a-sub);">${esc(r.contactTelegram)} ${esc(r.contactPhone)} — ${esc(r.note)}</div>
        </div>
        <div>
          ${r.status === 'PENDING' ? `<button type="button" class="adm-btn adm-btn-green aw-pub-req" data-id="${r.id}">Official ကြေးပွဲအဖြစ် တင်မည်</button>` : `<span style="color:var(--a-green);font-weight:900;">${esc(r.status)}</span>`}
        </div>
      </div>`).join('') : '<div style="color:var(--a-sub);font-size:12.5px;">တောင်းဆိုချက် မရှိသေးပါ။</div>';

    reqWrap.querySelectorAll('.aw-pub-req').forEach((b) => {
      b.onclick = async () => {
        await fetch(`/api/admin/wager-requests/${b.dataset.id}/publish`, { method: 'POST', headers: hdr() });
        notifyBanner('User တောင်းဆိုချက်ကို Official Admin ကြေးပွဲအဖြစ် တင်ပြီးပါပြီ!');
        loadDashboard();
      };
    });

    // Render Wagers + Referee Chat + Winner Control
    document.getElementById('awListWrap').innerHTML = (dash.wagers || []).map((w) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid ${w.isOfficial ? 'rgba(250,204,21,0.5)' : 'var(--a-border)'};">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <strong>${w.isOfficial ? '' : ''}${esc(w.id)} • ${esc(w.gameName)} ${esc(w.mode)} • ${Number(w.stakeMmk).toLocaleString()} MMK</strong>
          <span style="font-weight:900;color:var(--a-amber);">${esc(w.status)}</span>
        </div>
        <div style="font-size:12px;color:var(--a-sub);margin:4px 0;">
          ${esc(w.title)} • A: <strong>${esc(w.ign)}</strong>${w.heroA?.name ? ` [${esc(w.heroA.name)}]` : ''}
          ${(w.challengers || []).length ? ` VS B: <strong>${esc(w.challengers[0].ign)}</strong>${w.challengers[0].hero?.name ? ` [${esc(w.challengers[0].hero.name)}]` : ''}` : ' • Waiting Auto-Join'}
        </div>
        ${(w.paymentProofs || []).length ? `<div style="font-size:12px;color:var(--a-green);margin:4px 0;">Proofs: ${(w.paymentProofs || []).map((p) => `${esc(p.userName)} (${Number(p.amountMmk).toLocaleString()} MMK ${p.slipUrl ? `<a href="${esc(p.slipUrl)}" target="_blank" style="color:var(--a-accent);">[Slip]</a>` : ''})`).join(', ')}</div>` : ''}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          <input class="adm-input aw-ref-msg" style="flex:1;min-width:160px;padding:6px 10px;" placeholder="Match Room ထဲ Referee စာပို့ရန် (Room ID/Pass/Rule)..." />
          <button type="button" class="adm-btn adm-btn-primary aw-ref-send" data-id="${w.id}">Referee ပို့မည်</button>
          <button type="button" class="adm-btn adm-btn-green aw-done" data-id="${w.id}">Winner သတ်မှတ်</button>
          <button type="button" class="adm-btn adm-btn-red aw-del" data-id="${w.id}">Delete</button>
        </div>
      </div>`).join('') || '<div style="color:var(--a-sub);">No wagers yet.</div>';

    document.querySelectorAll('.aw-ref-send').forEach((b) => {
      b.onclick = async () => {
        const txt = b.parentElement.querySelector('.aw-ref-msg').value.trim();
        if (!txt) return;
        await fetch(`/api/admin/wagers/${b.dataset.id}/chat`, { method: 'POST', headers: hdr(), body: JSON.stringify({ text: txt }) });
        notifyBanner('Referee message sent to Match Room!');
        loadDashboard();
      };
    });
    document.querySelectorAll('.aw-done').forEach((b) => {
      b.onclick = async () => {
        const wIn = await admPrompt('အနိုင်ရရှိသူ သတ်မှတ်မည်', 'Winner IGN သို့မဟုတ် Team နာမည် ရေးထည့်ပါ:', 'Winner IGN'); if (wIn === null) return; const winner = wIn || 'Completed';
        await fetch(`/api/admin/wagers/${b.dataset.id}/update`, { method: 'POST', headers: hdr(), body: JSON.stringify({ status: 'COMPLETED', winner }) });
        notifyBanner('Winner recorded!');
        loadDashboard();
      };
    });
    document.querySelectorAll('.aw-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/wagers/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
  }

  document.getElementById('awCreateBtn').onclick = async () => {
    const g = awGame.value;
    const heroA = window.TIVO_CATALOG?.findItem(g, awHeroA.value) || null;
    const heroB = window.TIVO_CATALOG?.findItem(g, awHeroB.value) || null;
    const posterBase64 = awImagesB64[0] || '';
    const d = await (await fetch('/api/admin/wagers', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        gameKey: g, mode: awMode.value, stakeMmk: Number(awStake.value),
        scheduleTime: awSchedule.value, laneOrMap: document.getElementById('awLaneMap')?.value || '', playerAName: awPlayerA.value, playerBName: awPlayerB.value,
        heroA, heroB, title: awTitle.value, contactTelegram: awTelegram.value,
        officialLink: awOfficialLink.value, rulesNote: awRules.value, posterBase64, imagesBase64: awImagesB64, videosBase64: awVideosB64,
      }),
    })).json();
    notifyBanner(d.ok ? 'တရားဝင် ကြေးပွဲ တင်ပြီးပါပြီ!' : d.error, d.ok);
    if (d.ok) { awImagesB64 = []; awVideosB64 = []; renderAdmImgPrevs(awImagesB64, 'awImgsLbl', 'awImgsPrev'); loadDashboard(); }
  };

  
  if (document.getElementById('syncOfficialAssetsBtn')) {
    document.getElementById('syncOfficialAssetsBtn').onclick = async () => {
      const btn = document.getElementById('syncOfficialAssetsBtn');
      btn.disabled = true; btn.textContent = '⏳ Syncing Official Assets...';
      try {
        const d = await (await fetch('/api/admin/sync-official-assets', { method: 'POST', headers: hdr() })).json();
        notifyBanner(d.ok ? `Official ပုံအစစ် ${d.syncedCount}/${d.totalCount} ခု အောင်မြင်စွာ Sync ပြီးပါပြီ!` : (d.error || 'Sync failed'), d.ok);
        if (d.ok) loadDashboard();
      } finally { btn.disabled = false; btn.textContent = 'Official ပုံအစစ်များ Sync လုပ်မည်'; }
    };
  }

  // Seasonal Live Switcher
  document.querySelectorAll('.season-pick-btn').forEach((btn) => {
    btn.onclick = async () => {
      const sc = window.TIVO_CATALOG?.seasons?.[btn.dataset.sid];
      if (!sc) return;
      await fetch('/api/admin/season', { method: 'POST', headers: hdr(), body: JSON.stringify(sc) });
      notifyBanner(`Season switched to ${sc.name} across all users!`);
    };
  });

// 7. POPULAR GAMES & EVENTS
  function renderGamesAndEvents() {
    document.getElementById('popularPresetsWrap').innerHTML = (dash.popularPresets || []).map((p) => `<button type="button" class="adm-btn adm-btn-ghost preset-game-btn" data-key="${p.key}">+ ${esc(p.name)}</button>`).join('');
    document.querySelectorAll('.preset-game-btn').forEach((b) => {
      b.onclick = async () => {
        const p = dash.popularPresets.find((x) => x.key === b.dataset.key);
        await fetch('/api/admin/games', { method: 'POST', headers: hdr(), body: JSON.stringify(p) });
        notifyBanner(`${p.name} added to Store!`);
        loadDashboard();
      };
    });
    const opts = (dash.games || []).map((g) => `<option value="${esc(g.key)}">${esc(g.name)}</option>`).join('');
    document.getElementById('evGameKey').innerHTML = opts;
    document.getElementById('pkGameKey').innerHTML = opts;
    document.getElementById('evListWrap').innerHTML = (dash.gameEvents || []).map((e) => `<div style="padding:8px 10px;border-radius:8px;background:var(--a-card);display:flex;justify-content:space-between;align-items:center;"><span><strong>[${esc(e.tag)}]</strong> ${esc(e.title)}</span><button class="adm-btn adm-btn-red ev-del" data-id="${e.id}" style="padding:4px 9px;"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`).join('');
    document.querySelectorAll('.ev-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/events/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
  }
  document.getElementById('ngCreateBtn').onclick = async () => {
    const f = document.getElementById('ngLogoFile').files?.[0];
    const logoBase64 = f ? await fileToB64(f) : '';
    const d = await (await fetch('/api/admin/games', { method: 'POST', headers: hdr(), body: JSON.stringify({ key: ngKey.value, name: ngName.value, shortName: ngShort.value, currencyName: ngCur.value, requiresServerId: ngReqServer.checked, logoBase64 }) })).json();
    notifyBanner(d.ok ? 'Game Saved!' : d.error, d.ok);
    if (d.ok) loadDashboard();
  };
  document.getElementById('evCreateBtn').onclick = async () => {
    const f = document.getElementById('evPosterFile').files?.[0];
    const posterBase64 = f ? await fileToB64(f) : '';
    const d = await (await fetch('/api/admin/events', { method: 'POST', headers: hdr(), body: JSON.stringify({ gameKey: evGameKey.value, tag: evTag.value, title: evTitle.value, subtitle: evSub.value, posterBase64 }) })).json();
    notifyBanner(d.ok ? 'Game Event Published!' : d.error, d.ok);
    if (d.ok) { evTitle.value = ''; loadDashboard(); }
  };

  let updTargetMode = 'all';
  let updSelectedIds = new Set();

  function renderUpdUserChecklist() {
    const box = document.getElementById('updUserChecklist');
    if (!box) return;
    const q = String(document.getElementById('updUserSearch')?.value || '').trim().toLowerCase();
    const list = (dash?.users || []).filter((u) => !q || String(u.name || '').toLowerCase().includes(q) || String(u.userId || '').toLowerCase().includes(q) || String(u.email || '').toLowerCase().includes(q));
    box.innerHTML = list.map((u) => `
      <label class="user-pick-item">
        <input type="checkbox" class="upd-u-chk" value="${esc(u.userId)}" ${updSelectedIds.has(u.userId) ? 'checked' : ''} />
        <img src="${esc(u.avatar || '/assets/images/tivo-logo.png')}" onerror="this.src='/assets/images/tivo-logo.png'" alt="" />
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(u.name)} <small style="color:var(--a-sub);">(${esc(u.userId)})</small></span>
      </label>`).join('') || '<div style="font-size:12px;color:var(--a-sub);padding:6px;">အသုံးပြုသူ မတွေ့ပါ</div>';
    box.querySelectorAll('.upd-u-chk').forEach((chk) => {
      chk.onchange = () => { if (chk.checked) updSelectedIds.add(chk.value); else updSelectedIds.delete(chk.value); };
    });
  }

  function setUpdTargetMode(mode) {
    updTargetMode = mode === 'selected' ? 'selected' : 'all';
    document.getElementById('updModeAllBtn')?.classList.toggle('active', updTargetMode === 'all');
    document.getElementById('updModeSelBtn')?.classList.toggle('active', updTargetMode === 'selected');
    const wrap = document.getElementById('updUserPickerWrap');
    if (wrap) wrap.style.display = updTargetMode === 'selected' ? 'block' : 'none';
    if (updTargetMode === 'selected') renderUpdUserChecklist();
  }
  document.getElementById('updModeAllBtn')?.addEventListener('click', () => setUpdTargetMode('all'));
  document.getElementById('updModeSelBtn')?.addEventListener('click', () => setUpdTargetMode('selected'));
  document.getElementById('updUserSearch')?.addEventListener('input', renderUpdUserChecklist);

  function renderAiControlForm() {
    const c = dash?.aiConfig || { enabled: true, visionEnabled: true, supportAutoReply: true, adminCopilot: true, orderLookup: true, customKnowledge: '' };
    const setC = (id, v) => { const el = document.getElementById(id); if (el) el.checked = v !== false; };
    setC('aiCfgEnabled', c.enabled);
    setC('aiCfgVision', c.visionEnabled);
    setC('aiCfgSupport', c.supportAutoReply);
    setC('aiCfgCopilot', c.adminCopilot);
    setC('aiCfgOrderLookup', c.orderLookup);
    const kn = document.getElementById('aiCfgKnowledge');
    if (kn && document.activeElement !== kn) kn.value = c.customKnowledge || '';
    const bdg = document.getElementById('admAiMasterBadge');
    if (bdg) {
      bdg.textContent = c.enabled !== false ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
      bdg.className = `slip-pill ${c.enabled !== false ? 'green' : 'red'}`;
    }
    const apkPill = document.getElementById('admApkReadyPill');
    if (apkPill) {
      const m = dash?.apkMeta;
      apkPill.textContent = m?.exists ? `APK Ready (${m.sizeMb} MB)` : 'Building...';
      apkPill.className = `slip-pill ${m?.exists ? 'green' : 'yellow'}`;
    }
  }
  document.getElementById('saveAiCfgBtn')?.addEventListener('click', async () => {
    const payload = {
      enabled: Boolean(document.getElementById('aiCfgEnabled')?.checked),
      visionEnabled: Boolean(document.getElementById('aiCfgVision')?.checked),
      supportAutoReply: Boolean(document.getElementById('aiCfgSupport')?.checked),
      adminCopilot: Boolean(document.getElementById('aiCfgCopilot')?.checked),
      orderLookup: Boolean(document.getElementById('aiCfgOrderLookup')?.checked),
      customKnowledge: document.getElementById('aiCfgKnowledge')?.value || '',
    };
    const d = await (await fetch('/api/admin/ai-config', { method: 'POST', headers: hdr(), body: JSON.stringify(payload) })).json();
    notifyBanner(d.ok ? 'TIVO AI စက်တင်များ သိမ်းဆည်းပြီးပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('testAiEngineBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('testAiEngineBtn');
    btn.disabled = true; btn.textContent = 'စစ်ဆေးနေသည်...';
    try {
      const d = await (await fetch('/api/admin/test-groq', { headers: hdr() })).json();
      notifyBanner(d.ok ? 'TIVO AI Engine ချိတ်ဆက်မှု ကောင်းမွန်ပါသည် ✓' : `AI ချိတ်ဆက်မှု စစ်ဆေးရန်: ${d.error || 'Key missing'}`, d.ok);
    } finally {
      btn.disabled = false; btn.textContent = 'AI ချိတ်ဆက်မှု စစ်မည်';
    }
  });

  let pickedApkFile = null;
  document.getElementById('admPickApkBtn')?.addEventListener('click', () => document.getElementById('admApkFileInp')?.click());
  document.getElementById('admApkFileInp')?.addEventListener('change', (e) => {
    pickedApkFile = e.target.files?.[0] || null;
    const lbl = document.getElementById('admApkFileName');
    const upBtn = document.getElementById('admUploadApkBtn');
    if (lbl) lbl.textContent = pickedApkFile ? `${pickedApkFile.name} (${(pickedApkFile.size / (1024 * 1024)).toFixed(2)} MB)` : '';
    if (upBtn) upBtn.disabled = !pickedApkFile;
  });
  document.getElementById('admUploadApkBtn')?.addEventListener('click', async () => {
    if (!pickedApkFile) return;
    const btn = document.getElementById('admUploadApkBtn');
    btn.disabled = true; btn.textContent = 'တင်နေသည်...';
    try {
      const apkBase64 = await fileToB64(pickedApkFile);
      const d = await (await fetch('/api/admin/upload-apk', { method: 'POST', headers: hdr(), body: JSON.stringify({ apkBase64 }) })).json();
      notifyBanner(d.ok ? `APK တင်ပြီးပါပြီ (${d.apkMeta?.sizeMb || ''} MB)` : (d.error || 'Error'), d.ok);
      if (d.ok) { pickedApkFile = null; document.getElementById('admApkFileName').textContent = ''; loadDashboard(); }
    } finally {
      btn.disabled = !pickedApkFile; btn.textContent = 'APK တင်မည်';
    }
  });

  function renderAppUpdateForm() {
    const u = dash?.appUpdate;
    if (u) {
      const bdg = document.getElementById('admCurrentUpdBadge');
      if (bdg) {
        const tgt = u.targetMode === 'selected' ? ` (${(u.targetUserIds || []).length} ဦး)` : ' (အားလုံး)';
        bdg.textContent = u.enabled ? `ဖွင့်ထားသည် • v${u.latestVersion || '19.0.0'}${tgt}` : `ပိတ်ထားသည် • v${u.latestVersion || '19.0.0'}`;
        bdg.className = `slip-pill ${u.enabled ? 'green' : 'yellow'}`;
      }
      if (document.getElementById('updVersion')) document.getElementById('updVersion').value = u.latestVersion || '19.0.0';
      if (document.getElementById('updTitle')) document.getElementById('updTitle').value = u.title || '';
      if (document.getElementById('updApkUrl')) document.getElementById('updApkUrl').value = u.apkUrl || '/api/app-apk';
      if (document.getElementById('updChangelog')) document.getElementById('updChangelog').value = u.changelog || '';
      if (document.getElementById('updForceChk')) document.getElementById('updForceChk').checked = Boolean(u.forceUpdate);
      updSelectedIds = new Set(Array.isArray(u.targetUserIds) ? u.targetUserIds : []);
      setUpdTargetMode(u.targetMode || 'all');
    }
    const apkLine = document.getElementById('admApkStatusLine');
    if (apkLine) {
      const m = dash?.apkMeta;
      apkLine.innerHTML = m?.exists
        ? `<span style="color:var(--a-green);font-weight:800;">✓ Android APK ဖိုင် အဆင်သင့်ရှိနေပါသည် (${esc(m.sizeMb)} MB)</span>`
        : `<span style="color:var(--a-sub);">Android APK ဖိုင်ကို GitHub Actions မှ Build ပြီးသည်နှင့် အလိုအလျောက် ချိတ်ဆက်ပေးပါမည်</span>`;
    }
    const cid = dash?.appConfig?.googleClientId || '';
    const fromEnv = Boolean(dash?.appConfig?.googleFromEnv);
    const gInp = document.getElementById('admGoogleClientId');
    const gBdg = document.getElementById('admGoogleStatusBadge');
    if (gInp && !gInp.value) gInp.value = cid;
    if (gBdg) {
      gBdg.textContent = fromEnv ? 'Render Connected ✓' : (cid ? 'Connected ✓' : 'Not Set');
      gBdg.className = `slip-pill ${cid ? 'green' : 'yellow'}`;
    }
  }
  document.getElementById('updBumpBtn')?.addEventListener('click', () => {
    const vEl = document.getElementById('updVersion');
    const tEl = document.getElementById('updTitle');
    const parts = String(vEl?.value || '19.0.0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
    while (parts.length < 3) parts.push(0);
    parts[2] += 1;
    const nextV = parts.join('.');
    if (vEl) vEl.value = nextV;
    if (tEl) tEl.value = `TIVO v${nextV}`;
  });
  document.getElementById('saveGoogleCidBtn')?.addEventListener('click', async () => {
    const googleClientId = document.getElementById('admGoogleClientId')?.value.trim() || '';
    const d = await (await fetch('/api/admin/google-auth-config', { method: 'POST', headers: hdr(), body: JSON.stringify({ googleClientId }) })).json();
    notifyBanner(d.ok ? 'Google Login ချိတ်ဆက်မှု သိမ်းဆည်းပြီးပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('updPublishBtn')?.addEventListener('click', async () => {
    const ver = document.getElementById('updVersion')?.value.trim();
    if (!ver) return notifyBanner('ဗားရှင်းနံပါတ် ထည့်ပါ', false);
    const targetIds = [...updSelectedIds];
    if (updTargetMode === 'selected' && !targetIds.length) return notifyBanner('အပ်ဒိတ်ပေးမည့် အသုံးပြုသူ အနည်းဆုံး ၁ ဦး ရွေးပါ', false);
    const tgtDesc = updTargetMode === 'selected' ? `ရွေးချယ်ထားသူ ${targetIds.length} ဦး` : 'အသုံးပြုသူအားလုံး';
    if (!(await admConfirm(`TIVO v${ver} အပ်ဒိတ်ကို ${tgtDesc} ထံ ဖွင့်ပေးမည်လား?`, 'အပ်ဒိတ် ဖွင့်ပေးမည်', false))) return;
    const btn = document.getElementById('updPublishBtn');
    btn.disabled = true; btn.textContent = 'ဖွင့်ပေးနေသည်...';
    try {
      const d = await (await fetch('/api/admin/app-update', {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({
          enabled: true,
          latestVersion: ver,
          title: document.getElementById('updTitle')?.value.trim() || `TIVO v${ver}`,
          apkUrl: document.getElementById('updApkUrl')?.value.trim() || '',
          changelog: document.getElementById('updChangelog')?.value.trim() || '',
          forceUpdate: Boolean(document.getElementById('updForceChk')?.checked),
          targetMode: updTargetMode,
          targetUserIds: targetIds,
          notifyAll: Boolean(document.getElementById('updNotifyAllChk')?.checked),
        }),
      })).json();
      notifyBanner(d.ok ? `TIVO v${ver} အပ်ဒိတ်ကို ${tgtDesc} ထံ ဖွင့်ပေးပြီးပါပြီ` : (d.error || 'Error'), d.ok);
      if (d.ok) loadDashboard();
    } finally {
      btn.disabled = false; btn.textContent = 'အပ်ဒိတ် ဖွင့်ပေးမည်';
    }
  });
  document.getElementById('updDisableBtn')?.addEventListener('click', async () => {
    if (!(await admConfirm('လက်ရှိ အပ်ဒိတ်ပြသမှုကို ပိတ်မည်လား?', 'အပ်ဒိတ် ပိတ်မည်', true))) return;
    const d = await (await fetch('/api/admin/app-update', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({ enabled: false, latestVersion: document.getElementById('updVersion')?.value.trim() || '19.0.0', notifyAll: false }),
    })).json();
    notifyBanner(d.ok ? 'အပ်ဒိတ်ပြသမှု ပိတ်လိုက်ပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('uiSendUpdateBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const ver = document.getElementById('updVersion')?.value.trim() || dash?.appUpdate?.latestVersion || '19.0.0';
    if (!(await admConfirm(`${inspectedUser.name} (${inspectedUser.userId}) တစ်ဦးတည်းထံ v${ver} အပ်ဒိတ် ဖွင့်ပေးမည်လား?`, 'တစ်ဦးချင်း အပ်ဒိတ်ပေးမည်', false))) return;
    const d = await (await fetch('/api/admin/app-update', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        enabled: true,
        latestVersion: ver,
        title: document.getElementById('updTitle')?.value.trim() || `TIVO v${ver}`,
        changelog: document.getElementById('updChangelog')?.value.trim() || 'စနစ်အဆင့်မြှင့်တင်မှုအသစ် အဆင်သင့်ဖြစ်ပါပြီ။',
        forceUpdate: false,
        targetMode: 'selected',
        targetUserIds: [inspectedUser.userId],
        notifyAll: true,
      }),
    })).json();
    notifyBanner(d.ok ? `${inspectedUser.name} ထံ အပ်ဒိတ် ဖွင့်ပေးပြီးပါပြီ` : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });

  // 8. BANKS, RATES, SOCIAL & PRICING
  function renderBanksAndPricing() {
    document.getElementById('rateThb').value = dash.exchangeRates?.thbToMmk || 130;
    document.getElementById('rateUsd').value = dash.exchangeRates?.usdToMmk || 4500;
    document.getElementById('socTg').value = dash.socialLinks?.telegram || '';
    document.getElementById('socFb').value = dash.socialLinks?.facebook || '';
    document.getElementById('socTt').value = dash.socialLinks?.tiktok || '';
    document.getElementById('socMs').value = dash.socialLinks?.messenger || '';
    document.getElementById('socYt').value = dash.socialLinks?.youtube || '';
    document.getElementById('socVb').value = dash.socialLinks?.viber || '';

    document.getElementById('banksWrap').innerHTML = (dash.banks || []).map((b) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);display:flex;flex-direction:column;gap:6px;">
        <strong>${esc(b.name)} (${esc(b.currency)})</strong>
        <input class="adm-input bk-name" value="${esc(b.accountName)}" placeholder="Account Name" />
        <input class="adm-input bk-num" value="${esc(b.accountNumber)}" placeholder="Account Number" />
        <input class="adm-input bk-qr" type="file" accept="image/*" />
        <button type="button" class="adm-btn adm-btn-primary bk-save" data-key="${b.key}">Save ${esc(b.name)}</button>
      </div>`).join('');
    enhanceAdminImagePreviews();
    document.querySelectorAll('.bk-save').forEach((btn) => {
      btn.onclick = async () => {
        const box = btn.parentElement;
        const f = box.querySelector('.bk-qr').files?.[0];
        const qrBase64 = f ? await fileToB64(f) : '';
        await fetch('/api/admin/banks', { method: 'POST', headers: hdr(), body: JSON.stringify({ key: btn.dataset.key, accountName: box.querySelector('.bk-name').value, accountNumber: box.querySelector('.bk-num').value, qrBase64 }) });
        notifyBanner('Bank Updated!');
        loadDashboard();
      };
    });

    const curG = (dash.games || []).find((g) => g.key === document.getElementById('pkGameKey').value) || dash.games?.[0];
    if (curG) {
      document.getElementById('pkListWrap').innerHTML = (curG.packages || []).map((p) => {
        const baseP = Number(p.priceMmk || 0);
        const disc = Number(p.discountPct || 0);
        const finalP = Math.round(baseP * (1 - disc / 100));
        return `
        <div class="adm-pkg-edit-card" data-gk="${esc(curG.key)}" data-pid="${esc(p.id)}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
            <strong style="font-size:13.5px;">${esc(p.title)}</strong>
            <span class="slip-pill ${disc > 0 ? 'red' : 'green'}">${finalP.toLocaleString()} MMK${disc > 0 ? ` (-${disc}%)` : ''}</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
            <div><label class="adm-field-lbl">မူရင်းဈေး (MMK)</label><input type="number" class="adm-input pke-price" value="${baseP}" style="padding:6px 8px;font-size:12px;" /></div>
            <div><label class="adm-field-lbl">Discount % (0-80)</label><input type="number" class="adm-input pke-disc" value="${disc}" min="0" max="80" style="padding:6px 8px;font-size:12px;" /></div>
            <div><label class="adm-field-lbl">သို့မဟုတ် Sale ဈေး</label><input type="number" class="adm-input pke-sale" placeholder="${finalP}" style="padding:6px 8px;font-size:12px;" /></div>
            <div><label class="adm-field-lbl">Badge စာသား</label><input type="text" class="adm-input pke-badge" value="${esc(p.badge || '')}" placeholder="-10% / BEST" style="padding:6px 8px;font-size:12px;" /></div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <select class="adm-select pke-tone" style="width:95px;padding:6px 7px;font-size:11.5px;">
              <option value="blue" ${(p.badgeTone || 'blue') === 'blue' ? 'selected' : ''}>Blue</option>
              <option value="red" ${p.badgeTone === 'red' ? 'selected' : ''}>Red</option>
              <option value="gold" ${p.badgeTone === 'gold' ? 'selected' : ''}>Gold</option>
              <option value="green" ${p.badgeTone === 'green' ? 'selected' : ''}>Green</option>
            </select>
            <button type="button" class="adm-btn adm-btn-green pke-save" style="flex:1;padding:6px 10px;font-size:12px;">ဈေးသိမ်းမည်</button>
            <button type="button" class="adm-btn adm-btn-red pk-del" data-gk="${esc(curG.key)}" data-pid="${esc(p.id)}" style="padding:6px 9px;">✕</button>
          </div>
        </div>`;
      }).join('') || '<div style="color:var(--a-sub);font-size:12.5px;">Package မရှိသေးပါ။</div>';

      document.querySelectorAll('.pke-save').forEach((btn) => {
        btn.onclick = async () => {
          const card = btn.closest('.adm-pkg-edit-card');
          const d = await (await fetch('/api/admin/pricing/package', {
            method: 'POST', headers: hdr(),
            body: JSON.stringify({
              gameKey: card.dataset.gk, id: card.dataset.pid,
              priceMmk: Number(card.querySelector('.pke-price').value) || 0,
              discountPct: Number(card.querySelector('.pke-disc').value) || 0,
              salePriceMmk: card.querySelector('.pke-sale').value.trim(),
              badge: card.querySelector('.pke-badge').value.trim(),
              badgeTone: card.querySelector('.pke-tone').value,
            }),
          })).json();
          notifyBanner(d.ok ? `ဈေးနှုန်းသိမ်းပြီး (${Number(d.pkg?.finalPriceMmk || 0).toLocaleString()} MMK)!` : (d.error || 'Error'), d.ok);
          if (d.ok) loadDashboard();
        };
      });
      document.querySelectorAll('.pk-del').forEach((b) => {
        b.onclick = async () => {
          if (!(await admConfirm('ဤ Package ကို အပြီးဖျက်မည်လား?', 'Package ဖျက်မည်', true))) return;
          await fetch(`/api/admin/pricing/package/${b.dataset.gk}/${b.dataset.pid}`, { method: 'DELETE', headers: hdr() });
          notifyBanner('Package ဖျက်ပြီးပါပြီ');
          loadDashboard();
        };
      });
    }
  }
  document.getElementById('pkGameKey').onchange = renderBanksAndPricing;
  document.getElementById('pkAddBtn').onclick = async () => {
    const d = await (await fetch('/api/admin/pricing/package', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        gameKey: pkGameKey.value, title: pkTitle.value, amount: pkAmount.value,
        priceMmk: Number(pkPrice.value), discountPct: Number(pkDisc.value),
        badge: document.getElementById('pkBadge')?.value || '', supplierSku: pkSku.value,
      }),
    })).json();
    notifyBanner(d.ok ? 'Package အသစ် ထည့်ပြီးပါပြီ!' : (d.error || 'Error'), d.ok);
    if (d.ok) { pkTitle.value = ''; pkPrice.value = ''; loadDashboard(); }
  };
  const applyBulkDiscount = async (gameKey, pct) => {
    const badgePrefix = document.getElementById('pkBulkBadge')?.value.trim() || '';
    const d = await (await fetch('/api/admin/pricing/bulk-discount', {
      method: 'POST', headers: hdr(), body: JSON.stringify({ gameKey, discountPct: pct, badgePrefix }),
    })).json();
    notifyBanner(d.ok ? `Package ${d.updatedCount} ခုကို ${d.discountPct}% လျှော့ဈေး ပြောင်းပြီးပါပြီ!` : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  };
  document.getElementById('pkBulkGameBtn')?.addEventListener('click', () => applyBulkDiscount(pkGameKey.value, Number(document.getElementById('pkBulkPct')?.value) || 0));
  document.getElementById('pkBulkAllBtn')?.addEventListener('click', () => applyBulkDiscount('all', Number(document.getElementById('pkBulkPct')?.value) || 0));
  document.getElementById('pkBulkResetBtn')?.addEventListener('click', () => applyBulkDiscount(pkGameKey.value, 0));
  document.getElementById('saveRatesBtn').onclick = async () => { await fetch('/api/admin/exchange-rates', { method: 'POST', headers: hdr(), body: JSON.stringify({ thbToMmk: Number(rateThb.value), usdToMmk: Number(rateUsd.value) }) }); notifyBanner('Rates Saved!'); };
  document.getElementById('saveSocBtn').onclick = async () => { await fetch('/api/admin/social-links', { method: 'POST', headers: hdr(), body: JSON.stringify({ telegram: socTg.value, facebook: socFb.value, tiktok: socTt.value, messenger: document.getElementById('socMs')?.value || '', youtube: document.getElementById('socYt')?.value || '', viber: socVb.value }) }); notifyBanner('တရားဝင် ဆိုရှယ်လင့်ခ်များ သိမ်းပြီး — User ဘက်တွင် App Logo အစစ်များ ချက်ချင်းပေါ်နေပါပြီ!'); };
  document.getElementById('testGroqBtn').onclick = async () => { const d = await (await fetch('/api/admin/test-groq', { headers: hdr() })).json(); notifyBanner(d.ok ? `Groq AI OK (${d.model})` : `Groq Error: ${d.error}`, d.ok); };

  // 9. HIGHLIGHTS
  function renderHighlights() {
    document.getElementById('hlAdminList').innerHTML = (dash.highlights || []).map((h) => `<div class="adm-card" style="margin:0;"><strong>${esc(h.title)}</strong><div style="font-size:12px;color:var(--a-sub);margin:4px 0;">${esc(h.game)} • ${Number(h.views || 0)} views • ${Number(h.likes || 0)}</div><button class="adm-btn adm-btn-red hl-del" data-id="${h.id}" style="margin-top:6px;">Delete</button></div>`).join('') || '<div style="color:var(--a-sub);">No highlights yet.</div>';
    document.querySelectorAll('.hl-del').forEach((b) => { b.onclick = async () => { await fetch(`/api/admin/highlights/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); loadDashboard(); }; });
  }
  document.getElementById('hlPublishBtn').onclick = async () => {
    let uploadedVideoUrl = '';
    const vf = document.getElementById('hlVideoFile').files?.[0];
    if (vf) {
      const b64 = await fileToB64(vf);
      const up = await (await fetch('/api/admin/upload-media', { method: 'POST', headers: hdr(), body: JSON.stringify({ mediaBase64: b64, prefix: 'hl-vid' }) })).json();
      if (up.ok) uploadedVideoUrl = up.url;
    }
    const d = await (await fetch('/api/admin/highlights', { method: 'POST', headers: hdr(), body: JSON.stringify({ title: hlTitle.value, game: hlGame.value, videoUrl: hlUrl.value, uploadedVideoUrl, duration: hlDuration.value, summary: hlSummary.value }) })).json();
    notifyBanner(d.ok ? '▶ Highlight Published!' : d.error, d.ok);
    if (d.ok) { hlTitle.value = ''; loadDashboard(); }
  };

  // 10. SUPPORT & PUSH
  function renderSupport() {
    document.getElementById('supportThreadsWrap').innerHTML = (dash.supportThreads || []).map((th) => `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);">
        <strong>${esc(th.userName)}</strong> (${esc(th.userId)})
        <div style="font-size:12px;color:var(--a-sub);margin:6px 0;max-height:110px;overflow-y:auto;">${(th.messages || []).slice(-4).map((m) => `<div><strong>${esc(m.senderName)}:</strong> ${esc(m.text)}</div>`).join('')}</div>
        <div style="display:flex;gap:8px;"><input class="adm-input sup-rep-inp" placeholder="Reply..." /><button class="adm-btn adm-btn-primary sup-rep-btn" data-tid="${th.id}">Send</button></div>
      </div>`).join('') || '<div style="color:var(--a-sub);">No support threads yet.</div>';
    document.querySelectorAll('.sup-rep-btn').forEach((b) => {
      b.onclick = async () => {
        const txt = b.parentElement.querySelector('.sup-rep-inp').value.trim();
        if (!txt) return;
        await fetch(`/api/admin/support/${b.dataset.tid}/reply`, { method: 'POST', headers: hdr(), body: JSON.stringify({ text: txt }) });
        notifyBanner('Reply Sent!'); loadDashboard();
      };
    });
  }
  function renderNotifyChecklist(q = document.getElementById('ntUserFilterInp')?.value || '') {
    const box = document.getElementById('ntUserChecklist');
    if (!box || !dash) return;
    const low = q.trim().toLowerCase();
    const list = (dash.users || []).filter((u) => !low || u.name.toLowerCase().includes(low) || u.userId.toLowerCase().includes(low) || (u.email || '').toLowerCase().includes(low));
    box.innerHTML = list.map((u) => `
      <label class="user-pick-item">
        <input type="checkbox" class="nt-u-chk" value="${esc(u.userId)}" ${selectedNotifyUids.has(u.userId) ? 'checked' : ''} />
        <img src="${esc(u.avatar || '/assets/images/tivo-logo.png')}" alt="" />
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>${esc(u.name)}</strong> (${esc(u.userId)})</span>
      </label>`).join('') || '<div style="color:var(--a-sub);font-size:12px;">No users</div>';
    box.querySelectorAll('.nt-u-chk').forEach((chk) => {
      chk.onchange = () => {
        if (chk.checked) selectedNotifyUids.add(chk.value); else selectedNotifyUids.delete(chk.value);
        const sc = document.getElementById('ntSelectedCount');
        if (sc) sc.textContent = `ရွေးထားသူ: ${selectedNotifyUids.size} ဦး`;
      };
    });
  }
  document.getElementById('ntUserFilterInp')?.addEventListener('input', (e) => renderNotifyChecklist(e.target.value));
  document.getElementById('ntModeAllBtn')?.addEventListener('click', () => {
    notifyMode = 'all';
    document.getElementById('ntModeAllBtn').classList.add('active');
    document.getElementById('ntModeSelectBtn').classList.remove('active');
    document.getElementById('ntSelectUsersWrap').style.display = 'none';
  });
  document.getElementById('ntModeSelectBtn')?.addEventListener('click', () => {
    notifyMode = 'select';
    document.getElementById('ntModeSelectBtn').classList.add('active');
    document.getElementById('ntModeAllBtn').classList.remove('active');
    document.getElementById('ntSelectUsersWrap').style.display = 'block';
    renderNotifyChecklist();
  });

  document.getElementById('ntAiDraftBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('ntAiDraftBtn');
    btn.disabled = true; btn.textContent = 'AI ရေးနေသည်...';
    try {
      const d = await (await fetch('/api/admin/ai/generate', {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({ task: 'notification', context: ntBody.value.trim() || ntTitle.value.trim() || 'Flash Sale & Official Tournament' }),
      })).json();
      if (d.ok && d.text) { ntBody.value = d.text; notifyBanner('AI နိုတီစာသား ရေးပေးပြီးပါပြီ!'); }
    } finally { btn.disabled = false; btn.textContent = 'AI စာသားရေးမည်'; }
  });

  document.getElementById('ntSendBtn').onclick = async () => {
    const manualUid = ntTargetUid.value.trim();
    const targetUserIds = notifyMode === 'select' ? [...selectedNotifyUids] : (manualUid ? [manualUid] : []);
    if (notifyMode === 'select' && !targetUserIds.length) return notifyBanner('နိုတီပို့မည့် User အနည်းဆုံး ၁ ဦး ရွေးပါ။', false);
    const d = await (await fetch('/api/admin/notify-user', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        targetUserId: notifyMode === 'all' ? manualUid : '',
        targetUserIds,
        title: ntTitle.value,
        body: ntBody.value,
        url: ntUrl.value,
        sendToSupportChat: Boolean(document.getElementById('ntAlsoChat')?.checked),
      }),
    })).json();
    notifyBanner(d.ok ? `ပို့ပြီးပါပြီ! Inbox: ${d.inboxDelivered} ဦး, Push: ${d.pushSent}` : d.error, d.ok);
    if (d.ok) ntBody.value = '';
  };

  // 11. BACKUP & RESTORE
  document.getElementById('downloadBackupBtn').onclick = async () => {
    const res = await fetch('/api/admin/backup', { headers: hdr() });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tivo-backup-v20.0-${Date.now()}.json`;
    a.click();
  };
  document.getElementById('restoreBackupFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const text = await f.text();
    const d = await (await fetch('/api/admin/restore', { method: 'POST', headers: hdr(), body: JSON.stringify({ backupData: JSON.parse(text) }) })).json();
    notifyBanner(d.ok ? `Restored (${d.users} users, ${d.orders} orders)` : d.error, d.ok);
    loadDashboard();
  };

  // Real-time admin socket triggers
  ['admin:suspicious-slip', 'admin:new-deposit', 'admin:new-order', 'admin:new-registration', 'admin:live-auto-ended', 'wagers:updated', 'admin:new-wager-request'].forEach((ev) => {
    socket.on(ev, () => { if (adminPin) loadDashboard(); });
  });
})();
