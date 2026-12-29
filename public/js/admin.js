(function () {
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  if (API_BASE) {
    const _origFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (typeof input === 'string' && input.startsWith('/api/')) return _origFetch(API_BASE + input, init);
      return _origFetch(input, init);
    };
    window.TCG_API_BASE = API_BASE;
  }
})();
(function () {
  try { localStorage.removeItem('tivo_admin_pin'); sessionStorage.removeItem('tivo_admin_pin'); } catch (_) {}
  let adminPin = '';
  let admIdleTimer = null;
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
      nav_users: 'အသုံးပြုသူများ (TV-ID)', nav_studio_accts: 'Studio အကောင့်များ (ST-ID)', nav_live: 'တိုက်ရိုက်ထုတ်လွှင့်မှု',
      nav_tournaments: 'ပြိုင်ပွဲများနှင့် လင့်ခ်', nav_wagers: 'ကြေးပွဲ စီမံခန့်ခွဲမှု',
      nav_games: 'ဂိမ်းများနှင့် လိုဂိုများ', nav_banks: 'ဘဏ်၊ ဆိုရှယ်နှင့် ဈေးနှုန်း',
      nav_highlights: 'ဟိုက်လိုက်ဗီဒီယိုများ', nav_support: 'အကူအညီနှင့် သတိပေးစာ', nav_backup: 'အပ်ဒိတ်နှင့် Backup',
      lbl_t_admtg: 'Telegram စီစဉ်သူလင့်ခ်', lbl_t_imgs: 'ပြိုင်ပွဲပုံများ (အများဆုံး ၁၅ ပုံ)',
      lbl_t_vids: 'ပြိုင်ပွဲဗီဒီယိုများ (အများဆုံး ၅ ပုဒ်)', lbl_t_desc: 'အပိုမှတ်ချက်နှင့် စိတ်ကြိုက်လင့်ခ်များ',
      no_trn: 'ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။', no_reg: 'ပြိုင်ပွဲဖောင်တင်ထားသော အသင်း မရှိသေးပါ။',
      edit: 'ပြင်ဆင်မည်', active: 'ဖွင့်ထားသည်', paused: 'ခဏပိတ်ထား', del: 'ဖျက်မည်',
      approve_send: 'လက်ခံပြီး တရားဝင်လင့်ခ်ပို့မည်', reject: 'လက်မခံပါ',
      st_approved: 'လက်ခံပြီး', st_rejected: 'လက်မခံပါ', st_pending: 'စစ်ဆေးနေသည်',
      ph_opp: 'ပြိုင်ဘက်အသင်း', ph_time: 'ကစားမည့်အချိန်', ph_rid: 'အခန်းနံပါတ် (Room ID)', ph_rpass: 'လျှို့ဝှက်နံပါတ်',
      ph_tggp: 'Telegram Group / Channel လင့်ခ် (https://t.me/...)', ph_tgadm: 'Telegram စီစဉ်သူလင့်ခ် (@username သို့ https://t.me/...)',
      leader: 'ခေါင်းဆောင်', phone: 'ဖုန်း', pay: 'ငွေပေးချေမှု', players: 'ကစားသမားစာရင်း', slip_lbl: 'ငွေလွှဲပြေစာ (နှိပ်ပြီး ချဲ့ကြည့်နိုင်)',
      chat_lbl: 'အတည်ပြုပြီး အသင်းနှင့် စကားပြောခန်း', chat_ph: 'အသင်းခေါင်းဆောင်ဆီ စာပြန်ရန်...', send: 'ပို့မည်',
      lang_btn: 'မြန်မာ', lang_side: 'ဘာသာစကား: မြန်မာ (EN ပြောင်း)',
    },
    en: {
      nav_overview: 'Overview', nav_suspicious: 'Suspicious Slips', nav_orders: 'Deposits & Orders',
      nav_users: 'User Accounts (TV-ID)', nav_studio_accts: 'Studio Accounts (ST-ID)', nav_live: 'Live Broadcast',
      nav_tournaments: 'Tournaments & Links', nav_wagers: 'Wagers Manager',
      nav_games: 'Games & Logos', nav_banks: 'Banks, Socials & Pricing',
      nav_highlights: 'Highlights', nav_support: 'Support & Notifications', nav_backup: 'App Update & Backup',
      lbl_t_admtg: 'Telegram Organizer Contact Link', lbl_t_imgs: 'Tournament Photos (Max 15)',
      lbl_t_vids: 'Tournament Videos (Max 5)', lbl_t_desc: 'Notes & Custom Links',
      no_trn: 'No open tournaments yet.', no_reg: 'No squad registrations yet.',
      edit: 'Edit', active: 'Active', paused: 'Paused', del: 'Delete',
      approve_send: 'Approve & Send Official Links', reject: 'Reject',
      st_approved: 'Approved', st_rejected: 'Rejected', st_pending: 'Pending Review',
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
  const socket = io(window.TCG_API_BASE || undefined);
  socket.on('admin:studio-changed', () => { if (adminPin) loadDashboard(); });
  socket.on('live:rooms-updated', () => { if (adminPin) loadDashboard(); });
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
      if (inp.dataset.admPrevBound || inp.dataset.noAdmPrev === '1' || inp.style.display === 'none' || inp.closest('label')) return;
      const acc = String(inp.getAttribute('accept') || '').toLowerCase();
      if (!acc.includes('image') && !acc.includes('video')) return;
      inp.dataset.admPrevBound = '1';
      const isVid = acc.includes('video');
      const isMulti = inp.hasAttribute('multiple');

      const wrap = document.createElement('div');
      wrap.className = 'adm-upload-wrap';
      const lbl = document.createElement('label');
      lbl.className = 'adm-upload-drop';
      const txtSpan = document.createElement('span');
      txtSpan.textContent = isVid ? (isMulti ? 'ဗီဒီယိုများ ရွေးမည် (0/5)' : 'ဗီဒီယို ရွေးချယ်ရန် နှိပ်ပါ') : 'ပုံရွေးချယ်ရန် နှိပ်ပါ';
      const prev = document.createElement('div');
      prev.style.cssText = 'display:none;margin-top:6px;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:var(--a-input);border:1px solid var(--a-border);flex-wrap:wrap;';

      inp.parentNode.insertBefore(wrap, inp);
      inp.classList.add('adm-native-file-overlay');
      lbl.appendChild(inp);
      lbl.appendChild(txtSpan);
      wrap.appendChild(lbl);
      wrap.appendChild(prev);

      inp.addEventListener('change', () => {
        const files = [...(inp.files || [])];
        if (!files.length) {
          prev.style.display = 'none';
          txtSpan.textContent = isVid ? (isMulti ? 'ဗီဒီယိုများ ရွေးမည် (0/5)' : 'ဗီဒီယို ရွေးချယ်ရန် နှိပ်ပါ') : 'ပုံရွေးချယ်ရန် နှိပ်ပါ';
          return;
        }
        if (isVid) {
          const maxV = isMulti ? files.slice(0, 5) : [files[0]];
          txtSpan.textContent = isMulti ? `ဗီဒီယိုရွေးပြီး (${maxV.length}/5)` : `ဗီဒီယို: ${maxV[0].name.slice(0, 22)}`;
          prev.innerHTML = maxV.map((f, i) => `<span class="slip-pill green">Video ${i + 1}: ${esc(f.name.slice(0, 18))} (${(f.size / (1024 * 1024)).toFixed(1)} MB)</span>`).join('')
            + `<button type="button" class="adm-btn adm-btn-red" style="padding:3px 8px;font-size:11px;">✕</button>`;
          prev.querySelector('button').onclick = () => {
            inp.value = '';
            prev.style.display = 'none';
            txtSpan.textContent = isMulti ? 'ဗီဒီယိုများ ရွေးမည် (0/5)' : 'ဗီဒီယို ရွေးချယ်ရန် နှိပ်ပါ';
            inp.dispatchEvent(new Event('change'));
          };
          prev.style.display = 'flex';
        } else {
          const r = new FileReader();
          r.onload = () => {
            txtSpan.textContent = 'ပုံပြောင်းရန် ထပ်နှိပ်ပါ';
            prev.innerHTML = `<img src="${r.result}" style="width:52px;height:52px;border-radius:7px;object-fit:cover;cursor:zoom-in;" onclick="window.open(this.src,'_blank')" /><span style="font-size:11.5px;color:var(--a-sub);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(files[0].name)}</span><button type="button" class="adm-btn adm-btn-red" style="padding:4px 8px;font-size:11px;">✕</button>`;
            prev.querySelector('button').onclick = () => {
              inp.value = '';
              prev.style.display = 'none';
              txtSpan.textContent = 'ပုံရွေးချယ်ရန် နှိပ်ပါ';
              inp.dispatchEvent(new Event('change'));
            };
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
    try { localStorage.removeItem('tivo_admin_pin'); sessionStorage.removeItem('tivo_admin_pin'); } catch (_) {}
    resetAdminIdleLock();
    document.getElementById('adminPinGate').style.display = 'none';
    document.getElementById('adminApp').style.display = 'block'; const af = document.getElementById('admAiFab'); if (af) af.style.display = 'inline-flex';
    loadDashboard();
    return true;
  }


  document.getElementById('admPinEyeBtn')?.addEventListener('click', () => {
    const inp = document.getElementById('adminPinInput');
    if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
  });
  document.querySelectorAll('[data-lsub]').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-lsub]').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('#panel-live .adm-subpane').forEach((p) => p.classList.toggle('active', p.id === `lsub-${b.dataset.lsub}`));
    });
  });
  document.querySelectorAll('[data-bsub]').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-bsub]').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('#panel-backup .adm-subpane').forEach((p) => p.classList.toggle('active', p.id === `bsub-${b.dataset.bsub}`));
    });
  });


  function lockAdminSession(reasonMsg = '') {
    clearTimeout(admIdleTimer); adminPin = ''; dash = null;
    try { localStorage.removeItem('tivo_admin_pin'); sessionStorage.removeItem('tivo_admin_pin'); } catch (_) {}
    const pinInp = document.getElementById('adminPinInput'); if (pinInp) pinInp.value = '';
    const errEl = document.getElementById('pinErr'); if (errEl) errEl.textContent = reasonMsg || '';
    document.getElementById('adminApp').style.display = 'none';
    const af = document.getElementById('admAiFab'); if (af) af.style.display = 'none';
    document.getElementById('admAiModal')?.classList.remove('open');
    document.getElementById('adminPinGate').style.display = 'flex';
  }
  function resetAdminIdleLock() {
    clearTimeout(admIdleTimer); if (!adminPin) return;
    const mins = Math.max(1, Number(localStorage.getItem('tivo_adm_idle_mins') || document.getElementById('admIdleLockSel')?.value || 10));
    admIdleTimer = setTimeout(() => lockAdminSession(`လုံခြုံရေးအတွက် ${mins} မိနစ် အသုံးမပြုသဖြင့် Auto-Lock ချလိုက်ပါသည် — PIN ပြန်ဝင်ပါ`), mins * 60 * 1000);
  }
  ['click','keydown','touchstart','mousemove'].forEach((ev) => window.addEventListener(ev, () => { if (adminPin) resetAdminIdleLock(); }, { passive: true }));
  const idleSel = document.getElementById('admIdleLockSel');
  if (idleSel) { idleSel.value = localStorage.getItem('tivo_adm_idle_mins') || '10'; idleSel.onchange = () => { localStorage.setItem('tivo_adm_idle_mins', idleSel.value); resetAdminIdleLock(); notifyBanner(`Admin Auto-Lock: ${idleSel.value} မိနစ်`); }; }
  document.getElementById('admLockTopBtn')?.addEventListener('click', () => lockAdminSession('Admin Panel ကို လုံခြုံစွာ Lock ချပြီးပါပြီ'));
  document.getElementById('admLockSideBtn')?.addEventListener('click', () => lockAdminSession('Admin Panel ကို လုံခြုံစွာ Lock ချပြီးပါပြီ'));
  document.querySelectorAll('[data-ws-filter]').forEach((tab) => { tab.addEventListener('click', () => { const f = tab.dataset.wsFilter || 'all'; document.querySelectorAll('[data-ws-filter]').forEach((x) => x.classList.toggle('active', x === tab)); document.querySelectorAll('.adm-nav-btn[data-ws]').forEach((b) => { b.style.display = (f === 'all' || b.dataset.ws === f) ? 'flex' : 'none'; }); document.querySelectorAll('.adm-nav-group-lbl[data-ws-grp]').forEach((g) => { g.style.display = (f === 'all' || g.dataset.wsGrp === f) ? 'block' : 'none'; }); const firstVis = document.querySelector(`.adm-nav-btn[data-ws="${f}"]`); if (f !== 'all' && firstVis) firstVis.click(); }); });
  function renderAiIntelligenceCard() {
    const ai = dash?.aiIntelligence; if (!ai) return;
    const tierEl = document.getElementById('admAiTierPill'), stEl = document.getElementById('admAiIntelStats'), listEl = document.getElementById('admAiFactsList');
    if (tierEl) tierEl.textContent = ai.maturity?.label || 'Tier 1';
    if (stEl) stEl.innerHTML = `Active Model: <strong style="color:var(--a-accent);">${esc(ai.activeModel || 'tivo-adaptive-core')}</strong> • Total Learned Chats: <strong>${ai.totalChats || 0}</strong>`;
    if (listEl) listEl.innerHTML = (ai.learnedFacts || []).length ? ai.learnedFacts.map((f) => `<div style="padding:5px 8px;border-radius:7px;background:var(--a-input);border:1px solid var(--a-border);">• ${esc(f.text)}</div>`).join('') : '<div style="color:var(--a-sub);">မှတ်ဉာဏ်အသစ် မထည့်ရသေးပါ</div>';
  }
  document.getElementById('admAiLearnAddBtn')?.addEventListener('click', async () => { const inp = document.getElementById('admAiLearnInp'); const txt = inp?.value.trim(); if (!txt) return notifyBanner('စာထည့်ပါ', false); const d = await (await fetch('/api/admin/ai/intelligence', { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'add', text: txt }) })).json(); if (d.ok) { inp.value = ''; notifyBanner('AI မှတ်ဉာဏ်ထည့်ပြီး'); loadDashboard(); } });
  document.getElementById('admAiLearnClrBtn')?.addEventListener('click', async () => { if (!(await admConfirm('AI မှတ်ဉာဏ် ရှင်းမည်လား?', 'Clear AI Memory', true))) return; const d = await (await fetch('/api/admin/ai/intelligence', { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'clear' }) })).json(); if (d.ok) { notifyBanner('ရှင်းလင်းပြီး'); loadDashboard(); } });

  document.getElementById('adminLoginBtn').onclick = () => tryLogin(document.getElementById('adminPinInput').value.trim());
  document.getElementById('adminPinInput').onkeydown = (e) => { if (e.key === 'Enter') tryLogin(e.target.value.trim()); };
  // STRICT SECURITY: Never auto-login Admin!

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
    if (res.status === 401) { localStorage.removeItem('tivo_admin_pin'); sessionStorage.removeItem('tivo_admin_pin'); location.reload(); return; }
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
    const uCntB = document.getElementById('navUsersCntBadge'); if (uCntB) uCntB.textContent = String(s.users || 0);
    const stCntB = document.getElementById('navStudioCntBadge'); if (stCntB) stCntB.textContent = String(s.studioAccounts || (dash.studioAccounts || []).length || 0);
    const wgrB = document.getElementById('navWgrBadge'); if (wgrB) { const wt = (s.openWagers || 0) + (s.openWagerRequests || 0); wgrB.style.display = wt > 0 ? 'inline-block' : 'none'; wgrB.textContent = wt; }

    // KPIs
    document.getElementById('kpiGrid').innerHTML = [
      ['Users (TV-ID)', s.users, 'var(--a-accent)'],
      ['Studio Creators (ST-ID)', s.studioAccounts || 0, '#FB7185'],
      ['Active Lives', s.activeLives || 0, '#10B981'],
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
    renderLiveForms(); renderCountryPolicyPanel(); renderStudioAccountsPanel(); renderAiIntelligenceCard();
    renderTournaments();
    renderWagers();
    renderGamesAndEvents();
    renderSeasonBadge();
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
    const lblMap = { green: 'အောင်မြင်ပြီး', yellow: 'စစ်ဆေးနေ/စောင့်ကြည့်', red: 'မသင်္ကာ/ပယ်ချ' };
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
            <img src="${esc(a.userAvatar || '/assets/images/tivo-logo.png?v=450')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt="" />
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
          <img class="user-row-avatar" src="${esc(u.avatar || '/assets/images/tivo-logo.png?v=450')}" alt="" />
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
    document.getElementById('uiAvatar').src = u.avatar || '/assets/images/tivo-logo.png?v=450';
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

  // 4. ADMIN LIVE & OFFICIAL STUDIO GOVERNANCE CONTROLLER
  document.getElementById('mrNewKind')?.addEventListener('change', (e) => {
    const w = document.getElementById('mrTrnFieldsWrap');
    if (w) w.style.display = e.target.value === 'tournament' ? 'grid' : 'none';
  });

  function renderLiveForms() {
    // 4A. Studio Policy Sync
    const sc = dash.studioConfig || { accessMode: 'open', allowUserHighlights: true, maxConcurrentLives: 20, bannedStreamerIds: [] };
    if (document.getElementById('stPolModeSel')) document.getElementById('stPolModeSel').value = sc.accessMode || 'open';
    if (document.getElementById('stPolMaxLives')) document.getElementById('stPolMaxLives').value = sc.maxConcurrentLives || 20;
    if (document.getElementById('stPolAllowHl')) document.getElementById('stPolAllowHl').checked = sc.allowUserHighlights !== false;
    if (document.getElementById('stPolReqShopChk')) document.getElementById('stPolReqShopChk').checked = sc.requireTivoShopAccount !== false;

    // 4B. Pending Approval Queue
    const allRooms = dash.liveRooms || [];
    const pendingRooms = allRooms.filter((r) => r.approvalStatus === 'pending');
    const pendCard = document.getElementById('admPendingLivesCard');
    const pendWrap = document.getElementById('admPendingLivesWrap');
    if (pendCard && pendWrap) {
      pendCard.style.display = pendingRooms.length ? 'block' : 'none';
      pendWrap.innerHTML = pendingRooms.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 11px;border-radius:10px;background:var(--a-card);border:1px solid rgba(245,158,11,0.45);flex-wrap:wrap;">
          <div style="min-width:0;flex:1;">
            <strong style="font-size:13px;display:block;">${esc(r.title)}</strong>
            <div style="font-size:11.5px;color:var(--a-sub);">Streamer: ${esc(r.channelName)} (${esc(r.ownerUserId || '')}) • ${esc(r.game)}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="adm-btn adm-btn-green adm-live-approve" data-id="${esc(r.id)}" style="padding:5px 10px;font-size:11.5px;">ခွင့်ပြုမည်</button>
            <button type="button" class="adm-btn adm-btn-red adm-live-reject" data-id="${esc(r.id)}" style="padding:5px 10px;font-size:11.5px;">ပယ်ချ</button>
          </div>
        </div>`).join('');
      pendWrap.querySelectorAll('.adm-live-approve').forEach((b) => {
        b.onclick = async () => {
          await fetch(`/api/admin/live/approve/${b.dataset.id}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'approve' }) });
          notifyBanner('Live လွှင့်ခွင့် အတည်ပြုပြီးပါပြီ');
          loadDashboard();
        };
      });
      pendWrap.querySelectorAll('.adm-live-reject').forEach((b) => {
        b.onclick = async () => {
          await fetch(`/api/admin/live/approve/${b.dataset.id}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'reject' }) });
          notifyBanner('Live တောင်းဆိုမှု ပယ်ချပြီးပါပြီ');
          loadDashboard();
        };
      });
    }

    // 4C. Active Live Channels (External Link + Admin Studio + Open User Studio)
    const rooms = allRooms.filter((r) => r.isLive && r.approvalStatus !== 'pending');
    const cntEl = document.getElementById('admMultiLiveCnt');
    if (cntEl) cntEl.textContent = `${rooms.length} Live`;
    const rWrap = document.getElementById('admMultiRoomsWrap');
    if (rWrap) {
      rWrap.innerHTML = rooms.map((r) => {
        const isUserOwn = r.ownerRole === 'user' && r.ownerUserId && r.ownerUserId !== 'ADMIN';
        return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);flex-wrap:wrap;">
          <div style="min-width:0;flex:1;">
            <strong style="font-size:13px;display:block;">${esc(r.title)}</strong>
            <div style="font-size:11.5px;color:var(--a-sub);">${esc(r.channelName)} ${isUserOwn ? `(${esc(r.ownerUserId)})` : ''} • ${r.kind === 'regular' ? 'လိုက်ရိုးရိုး' : `ပြိုင်ပွဲ Live (${esc(r.teamA?.name || 'A')} ${r.teamA?.score ?? 0}:${r.teamB?.score ?? 0} ${esc(r.teamB?.name || 'B')})`}</div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
            ${r.kind !== 'regular' ? `
              <button type="button" class="adm-btn adm-btn-primary adm-sc-bump" data-id="${esc(r.id)}" data-ta="${(r.teamA?.score || 0) + 1}" data-tb="${r.teamB?.score || 0}" style="padding:4px 8px;font-size:11px;">A +1</button>
              <button type="button" class="adm-btn adm-btn-amber adm-sc-bump" data-id="${esc(r.id)}" data-ta="${r.teamA?.score || 0}" data-tb="${(r.teamB?.score || 0) + 1}" style="padding:4px 8px;font-size:11px;">B +1</button>` : ''}
            ${isUserOwn ? `<button type="button" class="adm-btn adm-btn-ghost adm-ban-streamer" data-uid="${esc(r.ownerUserId)}" style="padding:4px 8px;font-size:11px;color:#FCA5A5;">Live ပိတ်</button>` : ''}
            <button type="button" class="adm-btn adm-btn-primary adm-mon-live" data-id="${esc(r.id)}" data-kind="${esc(r.kind)}" data-title="${esc(r.title)}" style="padding:4px 8px;font-size:11px;">စောင့်ကြည့်</button>
            <button type="button" class="adm-btn adm-btn-amber adm-warn-live" data-id="${esc(r.id)}" style="padding:4px 8px;font-size:11px;">သတိပေး</button>
            <button type="button" class="adm-btn adm-btn-red adm-rm-live-room" data-id="${esc(r.id)}" style="padding:5px 10px;font-size:11.5px;">ဖြုတ်ချဖျက်မည်</button>
          </div>
        </div>`;
      }).join('') || '<div style="font-size:12px;color:var(--a-sub);">လက်ရှိ လွှင့်နေသော Live မရှိသေးပါ</div>';

      rWrap.querySelectorAll('.adm-sc-bump').forEach((b) => {
        b.onclick = async () => {
          await fetch(`/api/admin/live/rooms/${b.dataset.id}/score`, { method: 'POST', headers: hdr(), body: JSON.stringify({ teamAScore: Number(b.dataset.ta), teamBScore: Number(b.dataset.tb) }) });
          notifyBanner('Scoreboard ပြောင်းလဲပြီးပါပြီ');
          loadDashboard();
        };
      });
      rWrap.querySelectorAll('.adm-ban-streamer').forEach((b) => {
        b.onclick = async () => {
          if (!(await admConfirm(`${b.dataset.uid} ၏ Live လွှင့်ခွင့်ကို ပိတ်ပင်ပြီး လက်ရှိ Live ကို ဖြုတ်ချမည်လား?`, 'Live ပိတ်ပင်မည်', true))) return;
          await fetch('/api/admin/live/ban-streamer', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: b.dataset.uid, ban: true }) });
          notifyBanner(`${b.dataset.uid} ၏ Live လွှင့်ခွင့် ပိတ်ပြီးပါပြီ`);
          loadDashboard();
        };
      });

      rWrap.querySelectorAll('.adm-mon-live').forEach((b) => {
        b.onclick = () => {
          const m = document.getElementById('admLiveMonModal');
          const f = document.getElementById('admMonFrame');
          document.getElementById('admMonTitle').textContent = `Live Monitor — ${b.dataset.title || ''}`;
          f.src = b.dataset.kind === 'tournament' ? `/arena.html?room=${encodeURIComponent(b.dataset.id)}` : `/live.html?room=${encodeURIComponent(b.dataset.id)}`;
          m.style.display = 'flex';
        };
      });
      rWrap.querySelectorAll('.adm-warn-live').forEach((b) => {
        b.onclick = async () => {
          const msg = await admPrompt('Live သတိပေးချက် ပို့မည်', 'လွှင့်နေသူ စခရင်ပေါ် တန်းပေါ်မည့် သတိပေးစာ ရေးပါ:', 'စည်းကမ်းလိုက်နာပါ...');
          if (!msg) return;
          await fetch(`/api/admin/live/warn/${b.dataset.id}`, { method: 'POST', headers: hdr(), body: JSON.stringify({ message: msg }) });
          notifyBanner('Streamer စခရင်သို့ သတိပေးစာ ပို့ပြီးပါပြီ');
        };
      });

      rWrap.querySelectorAll('.adm-rm-live-room').forEach((b) => {
        b.onclick = async () => {
          if (!(await admConfirm('ဤ Live ကို ချက်ချင်းဖြုတ်ချပြီး ဖျက်မည်လား?', 'Live ဖြုတ်ချမည်', true))) return;
          await fetch(`/api/admin/live/rooms/${b.dataset.id}`, { method: 'DELETE', headers: hdr() });
          notifyBanner('Live ဖြုတ်ချပြီး ဖျက်ပြီးပါပြီ');
          loadDashboard();
        };
      });
    }

    // 4D. Banned Streamers Unban Controls
    const bannedIds = sc.bannedStreamerIds || [];
    const banBox = document.getElementById('admBannedStreamersBox');
    const banWrap = document.getElementById('admBannedStreamersWrap');
    if (banBox && banWrap) {
      banBox.style.display = bannedIds.length ? 'block' : 'none';
      banWrap.innerHTML = bannedIds.map((uid) => `
        <span style="display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;background:var(--a-card);border:1px solid rgba(239,68,68,0.45);font-size:11.5px;">
          <strong>${esc(uid)}</strong>
          <button type="button" class="adm-unban-streamer" data-uid="${esc(uid)}" style="border:none;background:none;color:#34D399;font-weight:900;cursor:pointer;">ပြန်ဖွင့်</button>
        </span>`).join('');
      banWrap.querySelectorAll('.adm-unban-streamer').forEach((b) => {
        b.onclick = async () => {
          await fetch('/api/admin/live/ban-streamer', { method: 'POST', headers: hdr(), body: JSON.stringify({ userId: b.dataset.uid, ban: false }) });
          notifyBanner(`${b.dataset.uid} ကို Live ပြန်လွှင့်ခွင့်ပေးပြီးပါပြီ`);
          loadDashboard();
        };
      });
    }


    // 4F. Official Blue Mark 18+ KYC Security Review Queue (User Blue Mark vs Studio Creator Mark)
    const vReqs = dash.verificationRequests || [];
    const pendCnt = vReqs.filter((x) => x.status === 'pending').length;
    const vCntEl = document.getElementById('admVerifyPendingCnt');
    if (vCntEl) vCntEl.textContent = `${pendCnt} Pending`;
    const vWrap = document.getElementById('admVerifyQueueWrap');
    if (vWrap) {
      vWrap.innerHTML = vReqs.slice(0, 35).map((vr) => {
        const isStudio = vr.badgeType === 'studio';
        const trackBadge = isStudio
          ? '<span class="slip-pill yellow" style="background:rgba(250,204,21,0.18);color:#FACC15;border-color:rgba(250,204,21,0.5);">STUDIO CREATOR MARK</span>'
          : '<span class="slip-pill" style="background:rgba(32,213,236,0.16);color:#20D5EC;border:1px solid rgba(32,213,236,0.45);">USER BLUE MARK</span>';
        const photos = [
          [vr.idFrontUrl || vr.idDocUrl, 'ID Front'],
          [vr.idBackUrl, 'ID Back'],
          [vr.selfieUrl, 'Selfie+ID'],
          [vr.channelProofUrl, 'Channel Proof'],
        ].filter(([u]) => Boolean(u));
        return `
        <div style="padding:12px;border-radius:12px;background:var(--a-card);border:1px solid ${vr.status === 'pending' ? (isStudio ? 'rgba(250,204,21,0.55)' : 'rgba(56,189,248,0.5)') : 'var(--a-border)'};display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:space-between;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              ${trackBadge}
              <strong style="font-size:13.5px;">${esc(vr.fullName || vr.channelName)}</strong>
              <span class="slip-pill ${vr.status === 'approved' ? 'green' : vr.status === 'rejected' ? 'red' : 'yellow'}">${esc(vr.status.toUpperCase())}</span>
            </div>
            <span style="font-size:11px;color:var(--a-sub);">${esc(vr.userId)} ${vr.age ? `• Age ${vr.age} (18+)` : ''} ${vr.dob ? `(${esc(vr.dob)})` : ''}</span>
          </div>
          <div style="font-size:12px;color:var(--a-sub);line-height:1.5;">
            ${vr.idNumber ? `<span>${esc(vr.idType || 'ID')}: <strong style="color:var(--a-text);">${esc(vr.idNumber)}</strong></span> • ` : ''}
            ${vr.region ? `<span>ဒေသ: ${esc(vr.region)}</span> • ` : ''}
            ${vr.phone ? `<span>ဖုန်း: ${esc(vr.phone)}</span> • ` : ''}
            <span>Category: ${esc(vr.category || '-')}</span>
            ${isStudio ? ` • Channel: <strong style="color:#FACC15;">${esc(vr.channelName)}</strong> (${esc(vr.externalFollowers || '0')})` : ''}
          </div>
          ${vr.socialUrl ? `<div style="font-size:11.5px;"><a href="${esc(vr.socialUrl)}" target="_blank" rel="noopener" style="color:#38BDF8;word-break:break-all;">${esc(vr.socialUrl)}</a></div>` : ''}
          ${photos.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">${photos.map(([u, lbl]) => `
            <a href="${esc(u)}" target="_blank" rel="noopener" style="display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;">
              <img src="${esc(u)}" style="width:92px;height:66px;object-fit:cover;border-radius:8px;border:1px solid var(--a-border);background:#000;" alt="${esc(lbl)}" />
              <span style="font-size:10px;color:var(--a-sub);font-weight:800;">${esc(lbl)}</span>
            </a>`).join('')}</div>` : ''}
          <div style="font-size:12px;color:var(--a-text);line-height:1.45;">${esc(vr.reason || '')}</div>
          ${vr.verificationCode ? `<div style="font-size:11px;color:#34D399;font-weight:800;">Issued Code: ${esc(vr.verificationCode)}</div>` : ''}
          ${vr.status === 'pending' ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="adm-btn adm-btn-green adm-vr-approve" data-id="${esc(vr.id)}" style="padding:6px 12px;font-size:11.5px;">${isStudio ? 'Studio Creator Mark အတည်ပြုမည်' : 'User Blue Mark အတည်ပြုမည်'}</button>
            <button type="button" class="adm-btn adm-btn-red adm-vr-reject" data-id="${esc(vr.id)}" style="padding:6px 12px;font-size:11.5px;">ပယ်ချမည်</button>
          </div>` : ''}
        </div>`;
      }).join('') || '<div style="font-size:12px;color:var(--a-sub);">Blue Mark လျှောက်လွှာ မရှိသေးပါ</div>';
      vWrap.querySelectorAll('.adm-vr-approve').forEach((b) => {
        b.onclick = async () => {
          await fetch(`/api/admin/verifications/${b.dataset.id}/review`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'approve' }) });
          notifyBanner('18+ KYC Blue Mark အတည်ပြုပေးပြီးပါပြီ');
          loadDashboard();
        };
      });
      vWrap.querySelectorAll('.adm-vr-reject').forEach((b) => {
        b.onclick = async () => {
          const note = await admPrompt('Blue Mark ပယ်ချမည်', 'ပယ်ချရသည့် အကြောင်းရင်း ရေးပါ:', 'အထောက်အထား မပြည့်စုံသေးပါ');
          if (note === null) return;
          await fetch(`/api/admin/verifications/${b.dataset.id}/review`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'reject', adminNote: note }) });
          notifyBanner('Blue Mark လျှောက်လွှာ ပယ်ချပြီးပါပြီ');
          loadDashboard();
        };
      });
    }

    // 4G. Official Video & Banner Ads Manager
    const ac = dash.adConfig || { enabled: true, showInStore: true, showInLive: true, showInArena: false, autoPlayMuted: true };
    if (document.getElementById('adCfgEnabled')) document.getElementById('adCfgEnabled').checked = ac.enabled !== false;
    if (document.getElementById('adCfgStore')) document.getElementById('adCfgStore').checked = ac.showInStore !== false;
    if (document.getElementById('adCfgStudio')) document.getElementById('adCfgStudio').checked = ac.showInStudio !== false;
    if (document.getElementById('adCfgDisplayMode') && ac.displayMode) document.getElementById('adCfgDisplayMode').value = ac.displayMode;
    if (document.getElementById('adCfgSeqCount') && ac.adsPerSequence) document.getElementById('adCfgSeqCount').value = String(ac.adsPerSequence);
    if (document.getElementById('adCfgDailyLimit')) document.getElementById('adCfgDailyLimit').value = String(ac.dailyLimit || 2);
    if (document.getElementById('adCfgAutoPlay')) document.getElementById('adCfgAutoPlay').checked = ac.autoPlayMuted !== false;

    const adsWrap = document.getElementById('admPromoAdsWrap');
    if (adsWrap) {
      const adsList = dash.promoAds || [];
      adsWrap.innerHTML = adsList.map((a) => `
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px;border-radius:11px;background:var(--a-card);border:1px solid ${a.active ? 'rgba(250,204,21,0.45)' : 'var(--a-border)'};">
          ${a.mediaType === 'video'
            ? `<video src="${esc(a.mediaUrl)}" muted playsinline style="width:110px;height:64px;border-radius:8px;object-fit:cover;background:#000;flex-shrink:0;"></video>`
            : `<img src="${esc(a.mediaUrl)}" style="width:110px;height:64px;border-radius:8px;object-fit:cover;background:#000;flex-shrink:0;" alt="" />`}
          <div style="flex:1;min-width:170px;">
            <strong style="font-size:13px;display:block;">${esc(a.title)}</strong>
            <div style="font-size:11.5px;color:var(--a-sub);">${esc(a.mediaType.toUpperCase())} • ${esc(a.placement.toUpperCase())} • ${esc(a.ctaLabel || '')} (${esc(a.ctaUrl || '')})</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="adm-btn ${a.active ? 'adm-btn-amber' : 'adm-btn-green'} adm-ad-toggle" data-id="${esc(a.id)}" data-act="${a.active ? '0' : '1'}" style="padding:5px 10px;font-size:11.5px;">${a.active ? 'ခဏပိတ်' : 'ပြန်ဖွင့်'}</button>
            <button type="button" class="adm-btn adm-btn-red adm-ad-del" data-id="${esc(a.id)}" style="padding:5px 10px;font-size:11.5px;">ဖျက်မည်</button>
          </div>
        </div>`).join('') || '<div style="font-size:12px;color:var(--a-sub);">ကြော်ငြာ မရှိသေးပါ</div>';
      adsWrap.querySelectorAll('.adm-ad-toggle').forEach((b) => {
        b.onclick = async () => {
          await fetch(`/api/admin/ads/${b.dataset.id}`, { method: 'PUT', headers: hdr(), body: JSON.stringify({ active: b.dataset.act === '1' }) });
          notifyBanner('ကြော်ငြာ အခြေအနေ ပြောင်းလဲပြီးပါပြီ');
          loadDashboard();
        };
      });
      adsWrap.querySelectorAll('.adm-ad-del').forEach((b) => {
        b.onclick = async () => {
          if (!(await admConfirm('ဤကြော်ငြာကို ဖျက်မည်လား?', 'ကြော်ငြာဖျက်မည်', true))) return;
          await fetch(`/api/admin/ads/${b.dataset.id}`, { method: 'DELETE', headers: hdr() });
          notifyBanner('ကြော်ငြာ ဖျက်ပြီးပါပြီ');
          loadDashboard();
        };
      });
    }

    // 4E. Guest Streamer Keys List
    const skWrap = document.getElementById('admStreamerKeysWrap');
    if (skWrap) {
      skWrap.innerHTML = (dash.streamerKeys || []).map((k) => {
        const inviteLink = `${location.origin}/studio.html?key=${encodeURIComponent(k.key)}`;
        return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;background:var(--a-card);border:1px solid var(--a-border);flex-wrap:wrap;">
          <div style="min-width:0;">
            <strong style="font-size:12.5px;">${esc(k.channelName)}</strong> <span class="adm-reg-code-pill">${esc(k.key)}</span>
            <div style="font-size:11px;color:var(--a-sub);">Streamer: ${esc(k.name)}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="adm-btn adm-btn-primary sk-copy-link" data-link="${esc(inviteLink)}" style="padding:5px 9px;font-size:11.5px;">Link Copy</button>
            <button type="button" class="adm-btn adm-btn-red sk-del" data-id="${esc(k.id)}" style="padding:5px 9px;font-size:11.5px;">ဖျက်မည်</button>
          </div>
        </div>`;
      }).join('') || '<div style="font-size:12px;color:var(--a-sub);">Streamer Key မထုတ်ရသေးပါ</div>';
      skWrap.querySelectorAll('.sk-copy-link').forEach((b) => {
        b.onclick = () => { navigator.clipboard?.writeText(b.dataset.link); notifyBanner('Guest Streamer Link Copy ကူးပြီးပါပြီ'); };
      });
      skWrap.querySelectorAll('.sk-del').forEach((b) => {
        b.onclick = async () => {
          if (!(await admConfirm('ဤ Streamer Key ကို ဖျက်မည်လား?', 'ဖျက်မည်', true))) return;
          await fetch(`/api/admin/streamer-keys/${b.dataset.id}`, { method: 'DELETE', headers: hdr() });
          notifyBanner('Streamer Key ဖျက်ပြီးပါပြီ');
          loadDashboard();
        };
      });
    }
  }


  document.getElementById('admMonCloseBtn')?.addEventListener('click', () => {
    document.getElementById('admLiveMonModal').style.display = 'none';
    document.getElementById('admMonFrame').src = 'about:blank';
  });

  let admNewAdMediaB64 = '', admNewAdKind = '', admNewAdIconB64 = '', admUploadedFileUrl = '', admUploadedFileName = '';
  document.getElementById('adMediaFile')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 25 * 1024 * 1024) { notifyBanner('ဖိုင်အရွယ်အစား 25MB ထက်မကြီးရပါ', false); return; }
    admNewAdKind = f.type.startsWith('video/') ? 'video' : 'image';
    if (document.getElementById('adNewType')) document.getElementById('adNewType').value = admNewAdKind;
    const lbl = document.getElementById('adMediaFileLbl');
    if (lbl) lbl.textContent = `${f.name} (${(f.size / (1024 * 1024)).toFixed(1)} MB)`;
    const r = new FileReader(); r.onload = () => { admNewAdMediaB64 = String(r.result || ''); }; r.readAsDataURL(f);
  });
  document.getElementById('adAppIconFile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    admNewAdIconB64 = await compressPosterB64(f, 256);
    const lbl = document.getElementById('adAppIconLbl'); if (lbl) lbl.textContent = f.name;
  });
  document.getElementById('adAttachFile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 46 * 1024 * 1024) { notifyBanner('Downloadable File 46MB ထက်မကြီးရပါ', false); return; }
    const lbl = document.getElementById('adAttachFileLbl'); if (lbl) lbl.textContent = `Uploading ${f.name}...`;
    const b64 = await fileToB64(f);
    const d = await (await fetch('/api/admin/upload-ad-file', { method: 'POST', headers: hdr(), body: JSON.stringify({ fileBase64: b64, fileName: f.name }) })).json();
    if (d.ok && d.fileUrl) {
      admUploadedFileUrl = d.fileUrl; admUploadedFileName = d.fileName || f.name;
      if (document.getElementById('adNewFileUrl')) document.getElementById('adNewFileUrl').value = d.fileUrl;
      if (lbl) lbl.textContent = `${admUploadedFileName} (${d.sizeMb} MB)`;
      notifyBanner('Downloadable File တင်ပြီးပါပြီ');
    } else {
      if (lbl) lbl.textContent = 'Upload failed';
      notifyBanner(d.error || 'File upload failed', false);
    }
  });
  document.getElementById('admPreviewAdBtn')?.addEventListener('click', () => { window.open('/?preview_ad=1', '_blank', 'noopener'); });
  document.querySelector('[data-lsub="ads"]')?.addEventListener('click', () => { document.querySelector('.adm-nav-btn[data-panel="ads"]')?.click(); });
  document.getElementById('admSaveAdCfgBtn')?.addEventListener('click', async () => {
    const d = await (await fetch('/api/admin/ads/config', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        enabled: Boolean(document.getElementById('adCfgEnabled')?.checked),
        showInStore: Boolean(document.getElementById('adCfgStore')?.checked),
        showInStudio: Boolean(document.getElementById('adCfgStudio')?.checked),
        displayMode: document.getElementById('adCfgDisplayMode')?.value || 'both',
        adsPerSequence: Number(document.getElementById('adCfgSeqCount')?.value || 2),
        dailyLimit: Number(document.getElementById('adCfgDailyLimit')?.value || 2),
        showInLive: false,
        showInArena: false,
        autoPlayMuted: Boolean(document.getElementById('adCfgAutoPlay')?.checked),
      }),
    })).json();
    notifyBanner(d.ok ? 'ကြော်ငြာ Setting သိမ်းဆည်းပြီးပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('admCreateAdBtn')?.addEventListener('click', async () => {
    const title = document.getElementById('adNewTitle')?.value.trim();
    if (!title) return notifyBanner('ကြော်ငြာ ခေါင်းစဉ် ထည့်ပါ', false);
    const btn = document.getElementById('admCreateAdBtn'); btn.disabled = true;
    try {
      const mType = document.getElementById('adNewType')?.value || 'video';
      const body = {
        title,
        subtitle: document.getElementById('adNewSub')?.value.trim() || '',
        mediaType: mType,
        placement: document.getElementById('adNewPlace')?.value || 'both',
        skipSeconds: (Number(document.getElementById('adNewSkipMins')?.value || 0) * 60) + Number(document.getElementById('adNewSkipSecs')?.value ?? 5),
        appCategory: document.getElementById('adNewCat')?.value.trim() || 'Games',
        appDeveloper: document.getElementById('adNewDev')?.value.trim() || 'TIVO Official',
        promoHeadline: document.getElementById('adNewHeadline')?.value.trim() || '',
        appRating: document.getElementById('adNewRating')?.value.trim() || '4.9',
        fileSizeLabel: document.getElementById('adNewSizeLbl')?.value.trim() || '',
        badge: document.getElementById('adNewBadge')?.value.trim() || 'SPONSORED',
        ctaLabel: document.getElementById('adNewCtaLbl')?.value.trim() || '',
        ctaUrl: document.getElementById('adNewCtaUrl')?.value.trim() || '',
        fileLabel: document.getElementById('adNewFileLbl')?.value.trim() || 'Download File',
        fileUrl: document.getElementById('adNewFileUrl')?.value.trim() || admUploadedFileUrl || '',
        fileName: admUploadedFileName || '',
        showPlayStoreEndCard: Boolean(document.getElementById('adEndCardChk')?.checked),
        mediaUrl: document.getElementById('adNewUrl')?.value.trim() || '',
        ...(admNewAdIconB64 ? { appIconBase64: admNewAdIconB64 } : {}),
        ...(admNewAdMediaB64 && mType === 'video' ? { videoBase64: admNewAdMediaB64 } : {}),
        ...(admNewAdMediaB64 && mType === 'image' ? { imageBase64: admNewAdMediaB64 } : {}),
      };
      const d = await (await fetch('/api/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify(body) })).json();
      if (d.ok) {
        ['adNewTitle', 'adNewSub', 'adNewUrl', 'adNewCtaUrl', 'adNewFileUrl'].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ''; });
        admNewAdMediaB64 = ''; admNewAdIconB64 = ''; admUploadedFileUrl = ''; admUploadedFileName = '';
        if (document.getElementById('adMediaFileLbl')) document.getElementById('adMediaFileLbl').textContent = 'Video / Image ကြော်ငြာဖိုင် တင်မည်';
        if (document.getElementById('adAttachFileLbl')) document.getElementById('adAttachFileLbl').textContent = 'Downloadable File (APK/PDF/ZIP) တင်မည်';
        if (document.getElementById('adAppIconLbl')) document.getElementById('adAppIconLbl').textContent = 'App/Ad Icon (Optional)';
        notifyBanner('ကြော်ငြာအသစ် တင်ပြီးပါပြီ');
        loadDashboard();
      } else notifyBanner(d.error || 'Error', false);
    } finally { btn.disabled = false; }
  });

  document.getElementById('admGrantBlueBtn')?.addEventListener('click', async () => {
    const uid = document.getElementById('admDirectBlueUid')?.value.trim();
    if (!uid) return notifyBanner('User ID ထည့်ပါ (ဥပမာ TV-938274)', false);
    const d = await (await fetch(`/api/admin/users/${encodeURIComponent(uid)}/blue-mark`, { method: 'POST', headers: hdr(), body: JSON.stringify({ verified: true, badgeType: document.getElementById('admDirectBlueType')?.value || 'user', category: 'Official Verified' }) })).json();
    notifyBanner(d.ok ? `${uid} ကို Official Blue Mark ပေးအပ်ပြီးပါပြီ` : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('admRevokeBlueBtn')?.addEventListener('click', async () => {
    const uid = document.getElementById('admDirectBlueUid')?.value.trim();
    if (!uid) return notifyBanner('User ID ထည့်ပါ', false);
    const d = await (await fetch(`/api/admin/users/${encodeURIComponent(uid)}/blue-mark`, { method: 'POST', headers: hdr(), body: JSON.stringify({ verified: false, badgeType: document.getElementById('admDirectBlueType')?.value || 'user' }) })).json();
    notifyBanner(d.ok ? `${uid} ၏ Blue Mark ဖြုတ်သိမ်းပြီးပါပြီ` : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });

  document.getElementById('stPolSaveBtn')?.addEventListener('click', async () => {
    const d = await (await fetch('/api/admin/studio-config', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        accessMode: document.getElementById('stPolModeSel').value,
        maxConcurrentLives: Number(document.getElementById('stPolMaxLives').value) || 20,
        allowUserHighlights: document.getElementById('stPolAllowHl').checked,
        requireTivoShopAccount: Boolean(document.getElementById('stPolReqShopChk')?.checked),
      }),
    })).json();
    notifyBanner(d.ok ? 'Official Live Studio မူဝါဒ သိမ်းဆည်းပြီးပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });

  document.getElementById('admPurgeStaleLivesBtn')?.addEventListener('click', async () => {
    const d = await (await fetch('/api/admin/live/purge-stale', { method: 'POST', headers: hdr(), body: JSON.stringify({ killAll: false }) })).json();
    notifyBanner(d.ok ? 'ရပ်ထား/ဟောင်းနေသော Live အားလုံး User ဘက်မှ ရှင်းလင်းပြီးပါပြီ' : 'Error', d.ok);
    loadDashboard();
  });

  document.getElementById('admKillAllLivesBtn')?.addEventListener('click', async () => {
    if (!(await admConfirm('လက်ရှိလွှင့်နေသော Live အားလုံးကို ချက်ချင်းပိတ်သိမ်းမည်လား?', 'Live အားလုံးပိတ်မည်', true))) return;
    const d = await (await fetch('/api/admin/live/purge-stale', { method: 'POST', headers: hdr(), body: JSON.stringify({ killAll: true }) })).json();
    notifyBanner(d.ok ? 'Live အားလုံး ပိတ်သိမ်းရှင်းလင်းပြီးပါပြီ' : 'Error', d.ok);
    loadDashboard();
  });

  document.getElementById('mrAddRoomBtn')?.addEventListener('click', async () => {
    const title = document.getElementById('mrNewTitle')?.value.trim();
    const url = document.getElementById('mrNewUrl')?.value.trim();
    const kind = document.getElementById('mrNewKind')?.value || 'regular';
    if (!title || !url) return notifyBanner('Live ခေါင်းစဉ်နှင့် YouTube/Facebook/TikTok URL ထည့်ပါ', false);
    const body = {
      title, kind, game: document.getElementById('mrNewGame').value, streamUrl: url, isLive: true, autoEndEnabled: true,
      ...(kind === 'tournament' ? {
        teamAName: document.getElementById('mrNewTeamA')?.value.trim() || 'TEAM ALPHA',
        teamBName: document.getElementById('mrNewTeamB')?.value.trim() || 'TEAM OMEGA',
        teamAScore: Number(document.getElementById('mrNewScoreA')?.value || 0),
        teamBScore: Number(document.getElementById('mrNewScoreB')?.value || 0),
      } : {}),
    };
    const d = await (await fetch('/api/admin/live/rooms', { method: 'POST', headers: hdr(), body: JSON.stringify(body) })).json();
    if (d.ok) {
      document.getElementById('mrNewTitle').value = '';
      document.getElementById('mrNewUrl').value = '';
      notifyBanner(`${kind === 'tournament' ? 'ပြိုင်ပွဲ' : 'လိုက်ရိုးရိုး'} Link Live ဖွင့်ပြီးပါပြီ`);
      loadDashboard();
    } else notifyBanner(d.error || 'Error', false);
  });

  document.getElementById('skCreateBtn')?.addEventListener('click', async () => {
    const name = document.getElementById('skNewName')?.value.trim();
    const channelName = document.getElementById('skNewChannel')?.value.trim() || name;
    if (!name) return notifyBanner('Caster အမည် ထည့်ပါ', false);
    const d = await (await fetch('/api/admin/streamer-keys', { method: 'POST', headers: hdr(), body: JSON.stringify({ name, channelName }) })).json();
    if (d.ok) {
      document.getElementById('skNewName').value = '';
      document.getElementById('skNewChannel').value = '';
      notifyBanner(`Caster Key (${d.streamerKey?.key}) ထုတ်ပြီးပါပြီ`);
      loadDashboard();
    }
  });

  document.getElementById('checkExtLiveBtn')?.addEventListener('click', async () => {
    const d = await (await fetch('/api/admin/live/check-status', { method: 'POST', headers: hdr() })).json();
    notifyBanner(`Stream Status စစ်ပြီးပါပြီ (${d.regularStatus || 'ok'})`);
    loadDashboard();
  });

  document.getElementById('admLiveChatSend')?.addEventListener('click', async () => {
    const text = document.getElementById('admLiveChatInp').value.trim();
    if (!text) return;
    await fetch('/api/admin/live/comment', { method: 'POST', headers: hdr(), body: JSON.stringify({ channel: document.getElementById('admLiveChatChan').value, text }) });
    document.getElementById('admLiveChatInp').value = '';
    notifyBanner('Official Comment ပို့ပြီးပါပြီ');
  });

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
        setRulesFromText((Array.isArray(tr.rulesList) && tr.rulesList.length) ? tr.rulesList.join('\n') : (tr.rulesText || ''));
        if (document.getElementById('tPublicLink')) document.getElementById('tPublicLink').value = tr.publicLink || '';
        if (document.getElementById('tAdminTgUrl')) document.getElementById('tAdminTgUrl').value = tr.adminTelegramUrl || '';
        tOfficialUrl.value = tr.officialGroupUrl || '';
        tDesc.value = tr.description || '';
        document.getElementById('tCreateBtn').textContent = admLang === 'en' ? 'Save Changes' : 'ပြိုင်ပွဲ ပြင်ဆင်သိမ်းမည်';
        document.getElementById('tCancelEditBtn').style.display = 'inline-flex';
        document.getElementById('panel-tournaments').scrollIntoView({ behavior: 'smooth' });
      };
    });

    function drawRegistrationsList() {
      const q = String(document.getElementById('regCodeSearchInp')?.value || '').trim().toLowerCase().replace(/^#/, '');
      const list = (dash.registrations || []).filter((r) => {
        if (!q) return true;
        return String(r.regCode || '').includes(q)
          || String(r.squadName || '').toLowerCase().includes(q)
          || String(r.leaderName || '').toLowerCase().includes(q)
          || String(r.leaderTelegram || '').toLowerCase().includes(q)
          || String(r.country || '').toLowerCase().includes(q);
      });

      document.getElementById('regsListWrap').innerHTML = list.map((r) => {
        const stLbl = r.status === 'APPROVED' ? at('st_approved') : r.status === 'REJECTED' ? at('st_rejected') : at('st_pending');
        const stCol = r.status === 'APPROVED' ? 'green' : r.status === 'REJECTED' ? 'red' : 'yellow';
        const tgLink = tgUrl(r.leaderTelegram);
        const code = esc(r.regCode || '0000');
        const customLinks = Array.isArray(r.customLinks) ? r.customLinks : [];
        return `
        <div class="slip-card slip-${stCol}" style="padding:14px;" data-reg-card="${esc(r.id)}">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              <img src="${esc(r.squadLogoUrl || '/assets/images/tivo-logo.png?v=450')}" onerror="this.src='/assets/images/tivo-logo.png?v=450'" style="width:46px;height:46px;border-radius:11px;object-fit:cover;border:1.5px solid var(--a-border);cursor:zoom-in;flex-shrink:0;" onclick="window.open(this.src,'_blank')" alt="" />
              <div style="min-width:0;">
                <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                  <span class="adm-reg-code-pill">ID #${code}</span>
                  <strong style="font-size:15px;">${esc(r.squadName)}</strong>
                </div>
                <span style="font-size:11.5px;color:#38BDF8;font-weight:800;">${esc(r.tournamentTitle)} • ${esc(r.country || 'Myanmar')} • ${r.createdAt ? new Date(r.createdAt).toLocaleString() : ''}</span>
              </div>
            </div>
            <span class="slip-pill ${stCol}">${stLbl}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;padding:10px;border-radius:10px;background:var(--a-input);font-size:12.5px;margin-bottom:8px;">
            <div><span style="color:var(--a-sub);">${at('leader')}:</span> <strong>${esc(r.leaderName || '-')}</strong></div>
            <div><span style="color:var(--a-sub);">Telegram:</span> ${tgLink ? `<a href="${esc(tgLink)}" target="_blank" rel="noopener" class="adm-blue-link">${esc(r.leaderTelegram)} ↗</a>` : '<strong>-</strong>'}</div>
            <div><span style="color:var(--a-sub);">${at('phone')}:</span> <a href="tel:${esc(r.leaderPhone || '')}" class="adm-blue-link">${esc(r.leaderPhone || '-')}</a></div>
            <div><span style="color:var(--a-sub);">နိုင်ငံ:</span> <strong>${esc(r.country || 'Myanmar')}</strong></div>
            <div><span style="color:var(--a-sub);">${at('pay')}:</span> <strong>${esc(r.bankName || 'အခမဲ့')} ${r.entryFeeMmk ? `(${Number(r.entryFeeMmk).toLocaleString()} MMK)` : ''}</strong></div>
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
            <div><label class="adm-field-lbl">Telegram Group / Channel လင့်ခ် *</label><input class="adm-input rg-link" placeholder="https://t.me/..." value="${esc(r.matchup?.tgGroupLink || '')}" /></div>
            <div><label class="adm-field-lbl">Admin Telegram Username *</label><input class="adm-input rg-adm-tg" placeholder="@admin_username" value="${esc(r.matchup?.tgAdminLink || '')}" /></div>
            <div><label class="adm-field-lbl">ပြိုင်ဘက်အသင်း</label><input class="adm-input rg-opp" placeholder="${at('ph_opp')}" value="${esc(r.matchup?.opponent || '')}" /></div>
            <div><label class="adm-field-lbl">ကစားမည့်အချိန်</label><input class="adm-input rg-time" placeholder="${at('ph_time')}" value="${esc(r.matchup?.matchTime || '')}" /></div>
            <div><label class="adm-field-lbl">Room ID</label><input class="adm-input rg-rid" placeholder="${at('ph_rid')}" value="${esc(r.matchup?.roomId || '')}" /></div>
            <div><label class="adm-field-lbl">Room Password</label><input class="adm-input rg-rpass" placeholder="${at('ph_rpass')}" value="${esc(r.matchup?.roomPass || '')}" /></div>
          </div>

          <div style="margin:8px 0 10px;padding:10px;border-radius:10px;background:var(--a-input);border:1px solid var(--a-border);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
              <strong style="font-size:12px;color:#38BDF8;">ထပ်ဆောင်း ခေါင်းစဉ်နှင့် လင့်ခ်များ (Custom Links)</strong>
              <button type="button" class="adm-btn adm-btn-ghost rg-add-clink" style="padding:4px 9px;font-size:11.5px;">+ ခေါင်းစဉ်နှင့် လင့်ခ် ထပ်ထည့်မည်</button>
            </div>
            <div class="rg-custom-links-list" style="display:flex;flex-direction:column;gap:6px;">
              ${customLinks.map((cl) => `
                <div class="adm-custom-link-row">
                  <input class="adm-input cl-title" placeholder="ခေါင်းစဉ် (ဥပမာ Bracket / Live)" value="${esc(cl.title || '')}" />
                  <input class="adm-input cl-url" placeholder="https://... သို့ @username" value="${esc(cl.url || '')}" />
                  <button type="button" class="adm-btn adm-btn-red cl-rm" style="padding:6px 9px;">✕</button>
                </div>`).join('')}
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="adm-btn adm-btn-green rg-app" data-id="${r.id}">${r.status === 'APPROVED' ? 'လင့်ခ်များ အပ်ဒိတ်ပို့မည်' : 'လက်ခံပြီး Group &amp; လင့်ခ်များ ပို့မည်'}</button>
            <button type="button" class="adm-btn adm-btn-amber rg-rej" data-id="${r.id}">${at('reject')}</button>
            <button type="button" class="adm-btn adm-btn-red rg-del" data-id="${r.id}">${at('del')}</button>
          </div>
        </div>`;
      }).join('') || `<div style="color:var(--a-sub);font-size:13px;">${q ? `စာရင်းနံပါတ် "${esc(q)}" နှင့် ကိုက်ညီသော အသင်းမတွေ့ပါ` : at('no_reg')}</div>`;

      document.querySelectorAll('.rg-add-clink').forEach((btn) => {
        btn.onclick = () => {
          const box = btn.closest('.slip-card').querySelector('.rg-custom-links-list');
          const row = document.createElement('div');
          row.className = 'adm-custom-link-row';
          row.innerHTML = `<input class="adm-input cl-title" placeholder="ခေါင်းစဉ် (ဥပမာ Bracket / Schedule)" /><input class="adm-input cl-url" placeholder="https://... သို့ @username" /><button type="button" class="adm-btn adm-btn-red cl-rm" style="padding:6px 9px;">✕</button>`;
          row.querySelector('.cl-rm').onclick = () => row.remove();
          box.appendChild(row);
        };
      });
      document.querySelectorAll('.cl-rm').forEach((b) => { b.onclick = () => b.closest('.adm-custom-link-row')?.remove(); });

      document.querySelectorAll('.rg-app').forEach((b) => {
        b.onclick = async () => {
          const card = b.closest('.slip-card');
          const customLinks = [...card.querySelectorAll('.adm-custom-link-row')].map((row) => ({
            title: row.querySelector('.cl-title')?.value.trim() || '',
            url: row.querySelector('.cl-url')?.value.trim() || '',
          })).filter((x) => x.title && x.url);
          const d = await (await fetch(`/api/admin/registrations/${b.dataset.id}/approve`, {
            method: 'POST', headers: hdr(),
            body: JSON.stringify({
              status: 'APPROVED',
              opponent: card.querySelector('.rg-opp').value,
              matchTime: card.querySelector('.rg-time').value,
              roomId: card.querySelector('.rg-rid').value,
              roomPass: card.querySelector('.rg-rpass').value,
              officialLink: card.querySelector('.rg-link').value,
              tgAdminLink: card.querySelector('.rg-adm-tg').value,
              customLinks,
            }),
          })).json();
          notifyBanner(d.ok ? `အတည်ပြုပြီး Group & လင့်ခ်များ User ဆီ ပေးပို့ပြီးပါပြီ (ID #${d.registration?.regCode || ''})` : (d.error || 'Error'), d.ok);
          loadDashboard();
        };
      });
      document.querySelectorAll('.rg-rej').forEach((b) => {
        b.onclick = async () => {
          if (!(await admConfirm('ဤပြိုင်ပွဲစာရင်းကို လက်မခံဘဲ ပယ်ချမည်လား?', 'လက်မခံပါ', true))) return;
          await fetch(`/api/admin/registrations/${b.dataset.id}/approve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ status: 'REJECTED' }) });
          notifyBanner('ပြိုင်ပွဲစာရင်း ပယ်ချပြီးပါပြီ');
          loadDashboard();
        };
      });
      document.querySelectorAll('.rg-del').forEach((b) => {
        b.onclick = async () => {
          if (!(await admConfirm('ဤပြိုင်ပွဲစာရင်းကို အပြီးဖျက်မည်လား?', 'ဖျက်မည်', true))) return;
          await fetch(`/api/admin/registrations/${b.dataset.id}`, { method: 'DELETE', headers: hdr() });
          notifyBanner('ပြိုင်ပွဲစာရင်း ဖျက်ပြီးပါပြီ');
          loadDashboard();
        };
      });
    }
    drawRegistrationsList();
    const regSearchInp = document.getElementById('regCodeSearchInp');
    if (regSearchInp) regSearchInp.oninput = drawRegistrationsList;
    const regSearchClr = document.getElementById('regCodeSearchClearBtn');
    if (regSearchClr) regSearchClr.onclick = () => { if (regSearchInp) regSearchInp.value = ''; drawRegistrationsList(); };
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

  let tRulesArr = [];
  function syncRulesTextarea() {
    const ta = document.getElementById('tRulesText');
    const clean = tRulesArr.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 50);
    if (ta) ta.value = clean.map((r, i) => `${i + 1}။ ${r.replace(/^\d+\s*[.။)]\s*/, '')}`).join('\n');
    const bdg = document.getElementById('tRulesCountBadge');
    if (bdg) bdg.textContent = `${clean.length} / 50 ချက်`;
  }
  function renderRulesBuilder() {
    const wrap = document.getElementById('tRulesBuilderWrap');
    if (!wrap) return;
    if (!tRulesArr.length) tRulesArr = [''];
    wrap.innerHTML = tRulesArr.slice(0, 50).map((txt, idx) => `
      <div class="adm-rule-row">
        <span class="adm-rule-num">${idx + 1}</span>
        <input class="adm-input adm-rule-inp" data-ridx="${idx}" placeholder="စည်းကမ်းချက် (${idx + 1}) ရေးထည့်ပါ..." value="${esc(txt.replace(/^\d+\s*[.။)]\s*/, ''))}" />
        <button type="button" class="adm-btn adm-btn-red adm-rule-rm" data-ridx="${idx}" style="padding:6px 9px;">✕</button>
      </div>`).join('');
    wrap.querySelectorAll('.adm-rule-inp').forEach((inp) => {
      inp.oninput = () => { tRulesArr[Number(inp.dataset.ridx)] = inp.value; syncRulesTextarea(); };
    });
    wrap.querySelectorAll('.adm-rule-rm').forEach((b) => {
      b.onclick = () => {
        tRulesArr.splice(Number(b.dataset.ridx), 1);
        renderRulesBuilder();
        syncRulesTextarea();
      };
    });
    syncRulesTextarea();
  }
  function setRulesFromText(raw) {
    tRulesArr = String(raw || '').split(/\r?\n/).map((x) => x.trim().replace(/^\d+\s*[.။)]\s*/, '')).filter(Boolean).slice(0, 50);
    renderRulesBuilder();
  }
  document.getElementById('tAddRuleRowBtn')?.addEventListener('click', () => {
    if (tRulesArr.length >= 50) return notifyBanner('စည်းကမ်းချက် အများဆုံး အချက် ၅၀ အထိသာ ထည့်သွင်းနိုင်ပါသည်', false);
    tRulesArr.push('');
    renderRulesBuilder();
    const wrap = document.getElementById('tRulesBuilderWrap');
    const lastInp = wrap?.querySelector('.adm-rule-row:last-child input');
    if (lastInp) lastInp.focus();
  });
  document.getElementById('tToggleBulkRulesBtn')?.addEventListener('click', () => {
    const ta = document.getElementById('tRulesText');
    const wrap = document.getElementById('tRulesBuilderWrap');
    if (!ta || !wrap) return;
    const bulkOpen = ta.style.display !== 'none';
    if (bulkOpen) {
      setRulesFromText(ta.value);
      ta.style.display = 'none';
      wrap.style.display = 'flex';
    } else {
      syncRulesTextarea();
      ta.style.display = 'block';
      wrap.style.display = 'none';
    }
  });
  document.getElementById('tRulesText')?.addEventListener('input', (e) => {
    tRulesArr = String(e.target.value || '').split(/\r?\n/).map((x) => x.trim().replace(/^\d+\s*[.။)]\s*/, '')).filter(Boolean).slice(0, 50);
    const bdg = document.getElementById('tRulesCountBadge');
    if (bdg) bdg.textContent = `${tRulesArr.length} / 50 ချက်`;
  });

  function applyTournamentOfficialRulesTemplate(gk) {
    const tpl = window.TIVO_CATALOG?.officialTournamentTemplates?.[gk] || window.TIVO_CATALOG?.officialTournamentTemplates?.mlbb;
    if (!tpl) return;
    if (document.getElementById('tServerInfo')) document.getElementById('tServerInfo').value = tpl.server;
    setRulesFromText(tpl.rules);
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

  document.getElementById('tPosterFile')?.addEventListener('change', async (e) => {
    const files = [...(e.target.files || [])].slice(0, Math.max(0, 15 - tImagesB64.length));
    for (const f of files) { const b = await compressPosterB64(f, 1180); if (b) tImagesB64.push(b); }
    e.target.value = '';
    renderAdmImgPrevs(tImagesB64, 'tImgsLbl', 'tImgsPrev');
  });
  document.getElementById('tVideoFiles')?.addEventListener('change', async (e) => {
    tVideosB64 = [];
    for (const f of [...(e.target.files || [])].slice(0, 5)) {
      if (f.size <= 35 * 1024 * 1024) tVideosB64.push(await fileToB64(f));
      else notifyBanner(`${f.name} သည် 35MB ထက်ကြီး၍ ကျော်သွားပါသည်`, false);
    }
    if (tVideosB64.length) notifyBanner(`ပြိုင်ပွဲဗီဒီယို ${tVideosB64.length} ဖိုင် ရွေးပြီးပါပြီ`);
  });

  document.getElementById('awPosterFile')?.addEventListener('change', async (e) => {
    const files = [...(e.target.files || [])].slice(0, Math.max(0, 15 - awImagesB64.length));
    for (const f of files) { const b = await compressPosterB64(f, 1180); if (b) awImagesB64.push(b); }
    e.target.value = '';
    renderAdmImgPrevs(awImagesB64, 'awImgsLbl', 'awImgsPrev');
  });
  document.getElementById('awVideoFiles')?.addEventListener('change', async (e) => {
    awVideosB64 = [];
    for (const f of [...(e.target.files || [])].slice(0, 5)) {
      if (f.size <= 35 * 1024 * 1024) awVideosB64.push(await fileToB64(f));
      else notifyBanner(`${f.name} သည် 35MB ထက်ကြီး၍ ကျော်သွားပါသည်`, false);
    }
    if (awVideosB64.length) notifyBanner(`ကြေးပွဲဗီဒီယို ${awVideosB64.length} ဖိုင် ရွေးပြီးပါပြီ`);
  });

  function resetTournamentForm() {
    if (document.getElementById('tEditId')) document.getElementById('tEditId').value = '';
    tTitle.value = '';
    tImagesB64 = []; tVideosB64 = [];
    renderAdmImgPrevs(tImagesB64, 'tImgsLbl', 'tImgsPrev');
    if (document.getElementById('tVideoFiles')) { document.getElementById('tVideoFiles').value = ''; document.getElementById('tVideoFiles').dispatchEvent(new Event('change')); }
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
        setRulesFromText(d.text);
        notifyBanner('AI ပြိုင်ပွဲစည်းကမ်း ရေးပေးပြီးပါပြီ');
      } else {
        notifyBanner(d.error || 'AI စည်းကမ်းရေးမရပါ', false);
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
        rulesList: tRulesArr.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 50), rulesText: document.getElementById('tRulesText')?.value || '',
        publicLink: document.getElementById('tPublicLink')?.value || '', officialGroupUrl: tOfficialUrl.value, adminTelegramUrl: document.getElementById('tAdminTgUrl')?.value || '', description: tDesc.value, posterBase64, imagesBase64: tImagesB64, videosBase64: tVideosB64,
      };
      const ep = editId ? `/api/admin/tournaments/${editId}` : '/api/admin/tournaments';
      const d = await (await fetch(ep, { method: editId ? 'PUT' : 'POST', headers: hdr(), body: JSON.stringify(payload) })).json();
      notifyBanner(d.ok ? (editId ? 'ပြိုင်ပွဲ ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ' : 'တရားဝင် ပြိုင်ပွဲ တင်ပြီးပါပြီ') : (d.error || 'Error'), d.ok);
      if (d.ok) { resetTournamentForm(); loadDashboard(); }
    } catch (e) {
      notifyBanner(`ပြိုင်ပွဲတင်ရာတွင် အမှားဖြစ်သည်: ${e.message}`, false);
    } finally {
      btn.disabled = false;
      btn.textContent = document.getElementById('tEditId')?.value ? 'ပြိုင်ပွဲ ပြင်ဆင်သိမ်းမည်' : '+ ပြိုင်ပွဲတင်မည်';
    }
  };

  function populateAdminHeroDropdowns() {
    const g = document.getElementById('awGame')?.value || 'mlbb';
    const list = window.TIVO_CATALOG ? window.TIVO_CATALOG.getRoster(g) : [];
    const opts = `<option value="">-- Hero / Loadout (Optional) --</option>` + list.map((h) => `<option value="${esc(h.key)}">${esc(h.name)} (${esc(h.role)})</option>`).join('');
    if (document.getElementById('awHeroA')) document.getElementById('awHeroA').innerHTML = opts;
    if (document.getElementById('awHeroB')) document.getElementById('awHeroB').innerHTML = opts;
  }
  if (document.getElementById('awGame')) {
    document.getElementById('awGame').onchange = () => {
      populateAdminHeroDropdowns();
      const g = document.getElementById('awGame').value;
      document.querySelectorAll('#awGamePickerCards [data-awgame]').forEach((b) => b.classList.toggle('active', b.dataset.awgame === g));
    };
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
    document.querySelectorAll('.aw-del').forEach((b) => { b.onclick = async () => { if (!(await admConfirm('ဤကြေးပွဲကို အပြီးဖျက်မည်လား?', 'ကြေးပွဲဖျက်မည်', true))) return; await fetch(`/api/admin/wagers/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); notifyBanner('ကြေးပွဲ ဖျက်ပြီးပါပြီ'); loadDashboard(); }; });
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
      btn.disabled = true; btn.textContent = 'Syncing Official Assets...';
      try {
        const d = await (await fetch('/api/admin/sync-official-assets', { method: 'POST', headers: hdr() })).json();
        notifyBanner(d.ok ? `Official ပုံအစစ် ${d.syncedCount}/${d.totalCount} ခု အောင်မြင်စွာ Sync ပြီးပါပြီ!` : (d.error || 'Sync failed'), d.ok);
        if (d.ok) loadDashboard();
      } finally { btn.disabled = false; btn.textContent = 'Official ပုံအစစ်များ Sync လုပ်မည်'; }
    };
  }

  // 12-Month Iconic Festival Live UI Engine (All Users OR Selected Individual Users)
  let festTargetMode = 'all';
  let festSelectedIds = new Set();

  function renderFestUserChecklist() {
    const box = document.getElementById('festUserChecklist');
    if (!box) return;
    const q = String(document.getElementById('festUserSearch')?.value || '').trim().toLowerCase();
    const overrides = dash?.seasonConfig?.userOverrides || {};
    const list = (dash?.users || []).filter((u) => !q || String(u.name || '').toLowerCase().includes(q) || String(u.userId || '').toLowerCase().includes(q) || String(u.email || '').toLowerCase().includes(q));
    box.innerHTML = list.map((u) => {
      const ov = overrides[u.userId] ? ` • ${esc(overrides[u.userId])}` : '';
      return `<label class="user-pick-item">
        <input type="checkbox" class="fest-u-chk" value="${esc(u.userId)}" ${festSelectedIds.has(u.userId) ? 'checked' : ''} />
        <img src="${esc(u.avatar || '/assets/images/tivo-logo.png?v=450')}" onerror="this.src='/assets/images/tivo-logo.png?v=450'" alt="" />
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(u.name)} <small style="color:var(--a-sub);">(${esc(u.userId)}${ov})</small></span>
      </label>`;
    }).join('') || '<div style="font-size:12px;color:var(--a-sub);padding:6px;">အသုံးပြုသူ မတွေ့ပါ</div>';
    box.querySelectorAll('.fest-u-chk').forEach((chk) => {
      chk.onchange = () => { if (chk.checked) festSelectedIds.add(chk.value); else festSelectedIds.delete(chk.value); };
    });
  }

  function setFestTargetMode(mode) {
    festTargetMode = mode === 'selected' ? 'selected' : 'all';
    document.getElementById('festModeAllBtn')?.classList.toggle('active', festTargetMode === 'all');
    document.getElementById('festModeSelBtn')?.classList.toggle('active', festTargetMode === 'selected');
    const wrap = document.getElementById('festUserPickerWrap');
    if (wrap) wrap.style.display = festTargetMode === 'selected' ? 'block' : 'none';
    if (festTargetMode === 'selected') renderFestUserChecklist();
  }
  document.getElementById('festModeAllBtn')?.addEventListener('click', () => setFestTargetMode('all'));
  document.getElementById('festModeSelBtn')?.addEventListener('click', () => setFestTargetMode('selected'));
  document.getElementById('festUserSearch')?.addEventListener('input', renderFestUserChecklist);

  function renderSeasonBadge() {
    const b = document.getElementById('admSeasonBadge');
    const sc = dash?.seasonConfig;
    if (!b || !sc) return;
    const ovCnt = Object.keys(sc.userOverrides || {}).length;
    b.textContent = (sc.autoMode !== false ? `Auto • ${sc.name || sc.id}` : `${sc.name || sc.id}`) + (ovCnt ? ` (+${ovCnt} ဦး)` : '');
    b.className = `slip-pill ${sc.autoMode !== false ? 'green' : 'yellow'}`;
    document.querySelectorAll('.season-pick-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sid === sc.id);
    });
    if (festTargetMode === 'selected') renderFestUserChecklist();
  }

  async function applyAdminFestival(payload, successMsg) {
    if (festTargetMode === 'selected') {
      const ids = [...festSelectedIds];
      if (!ids.length) return notifyBanner('Theme ပြောင်းပေးမည့် အသုံးပြုသူ အနည်းဆုံး ၁ ဦး ရွေးပါ', false);
      payload.targetMode = 'selected';
      payload.targetUserIds = ids;
    } else {
      payload.targetMode = 'all';
    }
    payload.targetScope = document.getElementById('seasonScopeSel')?.value || 'both';
    const d = await (await fetch('/api/admin/season', { method: 'POST', headers: hdr(), body: JSON.stringify(payload) })).json();
    notifyBanner(d.ok ? successMsg : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  }

  document.getElementById('seasonAutoBtn')?.addEventListener('click', () => {
    applyAdminFestival({ autoMode: true }, festTargetMode === 'selected' ? 'ရွေးထားသူများကို Auto ၁၂ လ Theme သို့ ပြန်ပြောင်းပြီးပါပြီ' : 'အလိုအလျောက် ၁၂ လပွဲတော် Theme စနစ် ဖွင့်ပြီးပါပြီ');
  });
  document.getElementById('seasonResetOverridesBtn')?.addEventListener('click', async () => {
    const d = await (await fetch('/api/admin/season', { method: 'POST', headers: hdr(), body: JSON.stringify({ autoMode: dash?.seasonConfig?.autoMode !== false, id: dash?.seasonConfig?.id || 'dec_christmas', targetMode: 'all', clearOverrides: true }) })).json();
    notifyBanner(d.ok ? 'တစ်ဦးချင်း သီးသန့်ရွေးထားသော Theme များ အားလုံးရှင်းပြီးပါပြီ' : 'Error', d.ok);
    if (d.ok) loadDashboard();
  });
  document.querySelectorAll('.season-pick-btn').forEach((btn) => {
    btn.onclick = () => {
      const label = btn.querySelector('strong')?.textContent || btn.dataset.sid;
      applyAdminFestival({ autoMode: false, id: btn.dataset.sid }, `${label} UI Theme ကို ${festTargetMode === 'selected' ? 'ရွေးထားသူများထံ' : 'အသုံးပြုသူအားလုံးထံ'} ချက်ချင်းပြောင်းပေးပြီးပါပြီ`);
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
    document.querySelectorAll('.ev-del').forEach((b) => { b.onclick = async () => { if (!(await admConfirm('ဤ Event Banner ကို ဖျက်မည်လား?', 'Event ဖျက်မည်', true))) return; await fetch(`/api/admin/events/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); notifyBanner('Event Banner ဖျက်ပြီးပါပြီ'); loadDashboard(); }; });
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


  // =========================================================================

  // =========================================================================
  // v36.0 GLOBAL COUNTRY ACCESS & COUNTRY BAN CONTROLLER
  // =========================================================================
  const WORLD_COUNTRIES = [
    ['MM', 'Myanmar'], ['TH', 'Thailand'], ['SG', 'Singapore'], ['MY', 'Malaysia'], ['ID', 'Indonesia'],
    ['VN', 'Vietnam'], ['PH', 'Philippines'], ['KH', 'Cambodia'], ['LA', 'Laos'], ['BN', 'Brunei'],
    ['CN', 'China'], ['JP', 'Japan'], ['KR', 'South Korea'], ['TW', 'Taiwan'], ['HK', 'Hong Kong'],
    ['IN', 'India'], ['BD', 'Bangladesh'], ['PK', 'Pakistan'], ['NP', 'Nepal'], ['LK', 'Sri Lanka'],
    ['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'], ['AU', 'Australia'], ['NZ', 'New Zealand'],
    ['DE', 'Germany'], ['FR', 'France'], ['IT', 'Italy'], ['ES', 'Spain'], ['NL', 'Netherlands'],
    ['RU', 'Russia'], ['UA', 'Ukraine'], ['TR', 'Turkey'], ['AE', 'UAE'], ['SA', 'Saudi Arabia'],
    ['BR', 'Brazil'], ['MX', 'Mexico'], ['AR', 'Argentina'], ['ZA', 'South Africa'], ['NG', 'Nigeria'],
    ['EG', 'Egypt'], ['KP', 'North Korea'], ['IR', 'Iran'], ['SY', 'Syria'], ['CU', 'Cuba'],
  ];

  function renderCountryPolicyPanel() {
    const pol = dash?.countryPolicy || { enabled: false, scope: 'both', bannedCountries: [], blockMessage: 'TIVO Service is currently unavailable in your country/region.' };
    const cpEn = document.getElementById('cpEnabledChk');
    const cpEnLbl = document.getElementById('cpEnabledLbl');
    if (cpEn) cpEn.checked = Boolean(pol.enabled);
    if (cpEnLbl) cpEnLbl.textContent = pol.enabled ? 'ဖွင့်ထားသည် (Active)' : 'ပိတ်ထားသည် (Open All)';
    const banned = new Set(pol.bannedCountries || []);
    const cntEl = document.getElementById('admBannedCountryCnt');
    if (cntEl) {
      cntEl.textContent = (pol.enabled && banned.size) ? `${banned.size} Banned (Active)` : 'All 195+ Countries Open';
      cntEl.className = `slip-pill ${banned.size ? 'red' : 'green'}`;
    }
    if (document.getElementById('cpScopeSel')) document.getElementById('cpScopeSel').value = pol.scope || 'both';
    if (document.getElementById('cpBlockMsgInp')) document.getElementById('cpBlockMsgInp').value = pol.blockMessage || '';

    const chips = document.getElementById('cpBannedChipsWrap');
    if (chips) {
      chips.innerHTML = [...banned].map((cc) => {
        const found = WORLD_COUNTRIES.find(([c]) => c === cc);
        return `<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.45);font-size:11.5px;"><strong>${esc(cc)}</strong>${found ? ` <span>${esc(found[1])}</span>` : ''}<button type="button" class="cp-unban-btn" data-cc="${esc(cc)}" style="border:none;background:none;color:#34D399;font-weight:900;cursor:pointer;">ပြန်ဖွင့်</button></span>`;
      }).join('') || '<span style="font-size:12px;color:var(--a-sub);">Ban ထားသော နိုင်ငံမရှိပါ (တစ်ကမ္ဘာလုံး ဖွင့်ထားသည်)</span>';
      chips.querySelectorAll('.cp-unban-btn').forEach((b) => {
        b.onclick = async () => {
          await fetch('/api/admin/country-policy', { method: 'POST', headers: hdr(), body: JSON.stringify({ removeCountry: b.dataset.cc }) });
          notifyBanner(`${b.dataset.cc} ကို ပြန်လည်ဖွင့်ပေးပြီးပါပြီ`);
          loadDashboard();
        };
      });
    }

    const grid = document.getElementById('cpCountryGrid');
    if (grid) {
      const q = String(document.getElementById('cpCountrySearch')?.value || '').trim().toLowerCase();
      const filtered = WORLD_COUNTRIES.filter(([c, n]) => !q || c.toLowerCase().includes(q) || n.toLowerCase().includes(q));
      grid.innerHTML = filtered.map(([cc, name]) => {
        const isB = banned.has(cc);
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-radius:9px;background:var(--a-card);border:1px solid ${isB ? 'rgba(239,68,68,0.55)' : 'var(--a-border)'};">
          <span style="font-size:12px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(cc)} • ${esc(name)}</span>
          <button type="button" class="adm-btn ${isB ? 'adm-btn-green' : 'adm-btn-red'} cp-toggle-cc" data-cc="${esc(cc)}" data-act="${isB ? 'unban' : 'ban'}" style="padding:3px 8px;font-size:10.5px;">${isB ? 'ဖွင့်' : 'Ban'}</button>
        </div>`;
      }).join('');
      grid.querySelectorAll('.cp-toggle-cc').forEach((b) => {
        b.onclick = async () => {
          const payload = b.dataset.act === 'ban' ? { addCountry: b.dataset.cc } : { removeCountry: b.dataset.cc };
          await fetch('/api/admin/country-policy', { method: 'POST', headers: hdr(), body: JSON.stringify(payload) });
          notifyBanner(b.dataset.act === 'ban' ? `${b.dataset.cc} ကို Ban လိုက်ပါပြီ` : `${b.dataset.cc} ကို ပြန်ဖွင့်ပြီးပါပြီ`);
          loadDashboard();
        };
      });
    }
  }
  document.getElementById('cpCountrySearch')?.addEventListener('input', renderCountryPolicyPanel);
  document.getElementById('cpAddCustomBtn')?.addEventListener('click', async () => {
    const cc = String(document.getElementById('cpCustomCodeInp')?.value || '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(cc)) return notifyBanner('နိုင်ငံ ISO Code ၂ လုံး (ဥပမာ US, TH, CN) ထည့်ပါ', false);
    await fetch('/api/admin/country-policy', { method: 'POST', headers: hdr(), body: JSON.stringify({ addCountry: cc }) });
    document.getElementById('cpCustomCodeInp').value = '';
    notifyBanner(`${cc} ကို Ban စာရင်းထဲ ထည့်ပြီးပါပြီ`);
    loadDashboard();
  });
  document.getElementById('cpSavePolicyBtn')?.addEventListener('click', async () => {
    const d = await (await fetch('/api/admin/country-policy', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        enabled: Boolean(document.getElementById('cpEnabledChk')?.checked),
        scope: document.getElementById('cpScopeSel')?.value || 'both',
        blockMessage: document.getElementById('cpBlockMsgInp')?.value.trim() || '',
      }),
    })).json();
    notifyBanner(d.ok ? 'Country Access Policy သိမ်းဆည်းပြီးပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('cpUnbanAllBtn')?.addEventListener('click', async () => {
    if (!(await admConfirm('Ban ထားသော နိုင်ငံအားလုံးကို ပြန်ဖွင့်ပေးမည်လား?', 'နိုင်ငံအားလုံး ပြန်ဖွင့်မည်', false))) return;
    await fetch('/api/admin/country-policy', { method: 'POST', headers: hdr(), body: JSON.stringify({ bannedCountries: [] }) });
    notifyBanner('တစ်ကမ္ဘာလုံး နိုင်ငံအားလုံး ပြန်ဖွင့်ပြီးပါပြီ');
    loadDashboard();
  });


  document.getElementById('cpEnabledChk')?.addEventListener('change', async (e) => {
    const enabled = Boolean(e.target.checked);
    const lbl = document.getElementById('cpEnabledLbl');
    if (lbl) lbl.textContent = enabled ? 'ဖွင့်ထားသည် (Active)' : 'ပိတ်ထားသည် (Open All)';
    await fetch('/api/admin/country-policy', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled }) });
    notifyBanner(enabled ? 'နိုင်ငံပိတ်ပင်မှုစနစ် ဖွင့်လိုက်ပါပြီ' : 'နိုင်ငံပိတ်ပင်မှုစနစ် ပိတ်လိုက်ပါပြီ (တစ်ကမ္ဘာလုံး ဖွင့်ထားသည်)');
    loadDashboard();
  });

  // Admin-Controlled Live Studio Update (Zero Auto-Update!)
  let sUpdTargetMode = 'all';
  let sUpdSelectedIds = new Set();
  function renderStudioUpdUserChecklist() {
    const box = document.getElementById('sUpdUserChecklist'); if (!box) return;
    const q = String(document.getElementById('sUpdUserSearch')?.value || '').trim().toLowerCase();
    const list = (dash?.studioAccounts || []).filter((a) => !q || String(a.channelName || '').toLowerCase().includes(q) || String(a.studioId || '').toLowerCase().includes(q) || String(a.email || '').toLowerCase().includes(q));
    box.innerHTML = list.map((a) => `<label class="user-pick-item"><input type="checkbox" class="supd-u-chk" value="${esc(a.studioId)}" ${sUpdSelectedIds.has(a.studioId) ? 'checked' : ''} /><img src="${esc(a.avatar || '/assets/images/studio-logo.png?v=450')}" onerror="this.src='/assets/images/studio-logo.png?v=450'" alt="" /><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(a.channelName)} <small style="color:var(--a-sub);">(${esc(a.studioId)})</small></span></label>`).join('') || '<div style="font-size:12px;color:var(--a-sub);padding:6px;">Studio Creator အကောင့် မရှိသေးပါ</div>';
    box.querySelectorAll('.supd-u-chk').forEach((chk) => { chk.onchange = () => { if (chk.checked) sUpdSelectedIds.add(chk.value); else sUpdSelectedIds.delete(chk.value); }; });
  }
  function setStudioUpdTargetMode(mode) {
    sUpdTargetMode = mode === 'selected' ? 'selected' : 'all';
    document.getElementById('sUpdModeAllBtn')?.classList.toggle('active', sUpdTargetMode === 'all');
    document.getElementById('sUpdModeSelBtn')?.classList.toggle('active', sUpdTargetMode === 'selected');
    const wrap = document.getElementById('sUpdUserPickerWrap');
    if (wrap) wrap.style.display = sUpdTargetMode === 'selected' ? 'block' : 'none';
    if (sUpdTargetMode === 'selected') renderStudioUpdUserChecklist();
  }
  document.getElementById('sUpdModeAllBtn')?.addEventListener('click', () => setStudioUpdTargetMode('all'));
  document.getElementById('sUpdModeSelBtn')?.addEventListener('click', () => setStudioUpdTargetMode('selected'));
  document.getElementById('sUpdUserSearch')?.addEventListener('input', renderStudioUpdUserChecklist);
  document.getElementById('sUpdBumpBtn')?.addEventListener('click', () => {
    const vEl = document.getElementById('sUpdVersion'), tEl = document.getElementById('sUpdTitle');
    const parts = String(vEl?.value || '45.14.0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
    while (parts.length < 3) parts.push(0); parts[2] += 1;
    const nextV = parts.join('.'); if (vEl) vEl.value = nextV; if (tEl) tEl.value = `TIVO STUDIO v${nextV}`;
  });
  document.getElementById('sUpdPublishBtn')?.addEventListener('click', async () => {
    const ver = document.getElementById('sUpdVersion')?.value.trim();
    if (!ver) return notifyBanner('Studio ဗားရှင်းနံပါတ် ထည့်ပါ', false);
    const targetIds = [...sUpdSelectedIds];
    if (sUpdTargetMode === 'selected' && !targetIds.length) return notifyBanner('Studio အပ်ဒိတ်ပေးမည့် အသုံးပြုသူ အနည်းဆုံး ၁ ဦး ရွေးပါ', false);
    const tgtDesc = sUpdTargetMode === 'selected' ? `ရွေးချယ်ထားသူ ${targetIds.length} ဦး` : 'Studio အားလုံး';
    if (!(await admConfirm(`TIVO STUDIO v${ver} အပ်ဒိတ်ကို ${tgtDesc} ထံ ဖွင့်ပေးမည်လား?`, 'Studio အပ်ဒိတ် ဖွင့်ပေးမည်', false))) return;
    const d = await (await fetch('/api/admin/studio-update', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({ enabled: true, latestVersion: ver, title: document.getElementById('sUpdTitle')?.value.trim() || `TIVO STUDIO v${ver}`, apkUrl: '/api/studio-apk', changelog: document.getElementById('sUpdChangelog')?.value.trim() || '', forceUpdate: Boolean(document.getElementById('sUpdForceChk')?.checked), minSupportedVersion: document.getElementById('sUpdMinVer')?.value.trim() || '', blockLegacyVersions: Boolean(document.getElementById('sUpdBlockLegacyChk')?.checked), targetMode: sUpdTargetMode, targetUserIds: targetIds, notifyAll: Boolean(document.getElementById('sUpdNotifyAllChk')?.checked) }),
    })).json();
    notifyBanner(d.ok ? `TIVO STUDIO v${ver} အပ်ဒိတ် ဖွင့်ပေးပြီးပါပြီ` : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('sUpdDisableBtn')?.addEventListener('click', async () => {
    if (!(await admConfirm('Live Studio အပ်ဒိတ်ပြသမှုကို ပိတ်မည်လား?', 'Studio အပ်ဒိတ် ပိတ်မည်', true))) return;
    const d = await (await fetch('/api/admin/studio-update', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: false, latestVersion: document.getElementById('sUpdVersion')?.value.trim() || '45.14.0', notifyAll: false }) })).json();
    notifyBanner(d.ok ? 'Live Studio အပ်ဒိတ် ပိတ်လိုက်ပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });


  // =========================================================================
  // v39.0 SEPARATE LIVE STUDIO ACCOUNTS (ST-XXXXXX) MANAGER & INSPECTOR
  // =========================================================================
  let inspectedStudio = null;

  function renderStudioAccountsPanel() {
    const accounts = dash?.studioAccounts || [];
    const appeals = dash?.studioAppeals || [];
    const pendAppeals = appeals.filter((a) => a.status === 'PENDING');

    const navB = document.getElementById('navStAppealBadge');
    if (navB) { navB.textContent = String(pendAppeals.length); navB.style.display = pendAppeals.length ? 'inline-flex' : 'none'; }
    const apB = document.getElementById('stAppealsPendingBadge');
    if (apB) apB.textContent = `${pendAppeals.length} Pending`;
    const totP = document.getElementById('stAccountsTotalPill');
    if (totP) totP.textContent = `${accounts.length} Creators`;

    const apWrap = document.getElementById('stAppealsListWrap');
    if (apWrap) {
      apWrap.innerHTML = appeals.slice(0, 25).map((ap) => `
        <div style="padding:10px 12px;border-radius:11px;background:var(--a-card);border:1px solid ${ap.status === 'PENDING' ? 'rgba(245,158,11,0.5)' : 'var(--a-border)'};display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;">
          ${ap.proofUrl ? `<a href="${esc(ap.proofUrl)}" target="_blank" rel="noopener"><img src="${esc(ap.proofUrl)}" style="width:76px;height:56px;object-fit:cover;border-radius:8px;border:1px solid var(--a-border);" alt="" /></a>` : ''}
          <div style="flex:1;min-width:190px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:13px;">${esc(ap.channelName)}</strong>
              <span class="adm-reg-code-pill">${esc(ap.studioId)}</span>
              <span class="slip-pill ${ap.status === 'APPROVED' ? 'green' : ap.status === 'REJECTED' ? 'red' : 'yellow'}">${esc(ap.status)}</span>
            </div>
            <div style="font-size:12px;margin-top:3px;">${esc(ap.message)}</div>
            <div style="font-size:11px;color:var(--a-sub);margin-top:2px;">Ban Reason: ${esc(ap.banReason || '-')} • Contact: ${esc(ap.contact || '-')}</div>
            ${ap.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:7px;">
              <button type="button" class="adm-btn adm-btn-green st-ap-approve" data-id="${esc(ap.id)}" style="padding:5px 10px;font-size:11.5px;">လက်ခံပြီး Unblock</button>
              <button type="button" class="adm-btn adm-btn-red st-ap-reject" data-id="${esc(ap.id)}" style="padding:5px 10px;font-size:11.5px;">ပယ်ချမည်</button>
            </div>` : ''}
          </div>
        </div>`).join('') || '<div style="font-size:12px;color:var(--a-sub);">Studio အယူခံတင်သွင်းမှု မရှိသေးပါ</div>';
      apWrap.querySelectorAll('.st-ap-approve').forEach((b) => {
        b.onclick = async () => {
          await fetch(`/api/admin/studio-appeals/${b.dataset.id}/resolve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'approve', adminNote: 'Approved & Studio Account Unblocked' }) });
          notifyBanner('Studio အယူခံ အတည်ပြုပြီး Unblock ဖြည်ပေးပြီးပါပြီ');
          loadDashboard();
        };
      });
      apWrap.querySelectorAll('.st-ap-reject').forEach((b) => {
        b.onclick = async () => {
          const note = await admPrompt('Studio အယူခံ ပယ်ချမည်', 'အကြောင်းရင်း ရေးပါ:', 'စည်းကမ်းချိုးဖောက်မှု ရှိနေသေးသည်');
          if (note === null) return;
          await fetch(`/api/admin/studio-appeals/${b.dataset.id}/resolve`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: 'reject', adminNote: note }) });
          notifyBanner('Studio အယူခံ ပယ်ချပြီးပါပြီ');
          loadDashboard();
        };
      });
    }

    const wrap = document.getElementById('stAccountsWrap');
    if (wrap) {
      const q = String(document.getElementById('stAcctSearchInput')?.value || '').trim().toLowerCase();
      const sf = document.getElementById('stAcctStatusFilter')?.value || 'all';
      const filtered = accounts.filter((a) => {
        const isB = Boolean(a.ban);
        if (sf === 'active' && isB) return false;
        if (sf === 'blocked' && !isB) return false;
        if (sf === 'verified' && !a.studioVerified) return false;
        if (q && !`${a.channelName} ${a.studioId} ${a.handle} ${a.email}`.toLowerCase().includes(q)) return false;
        return true;
      });
      wrap.innerHTML = filtered.map((a) => `
        <div class="adm-st-acct-row" data-sid="${esc(a.studioId)}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:11px;background:var(--a-card);border:1px solid ${a.ban ? 'rgba(239,68,68,0.5)' : 'var(--a-border)'};cursor:pointer;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
            <img src="${esc(a.avatar || '/assets/images/studio-logo.png?v=450')}" onerror="this.src='/assets/images/studio-logo.png?v=450'" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0;" alt="" />
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">${esc(a.channelName)}</strong>
                <span class="adm-reg-code-pill">${esc(a.studioId)}</span>
                ${a.studioVerified ? '<span class="slip-pill yellow" style="color:#FACC15;">Creator Mark</span>' : ''}
                ${a.isCurrentlyLive ? '<span class="slip-pill red">LIVE NOW</span>' : ''}${a.linkedTivoUserId ? `<span class="slip-pill" style="font-size:10px;">TIVO: ${esc(a.linkedTivoUserId)}</span>` : ''}${a.ban ? `<span class="slip-pill red">${a.ban.permanent ? 'PERM BLOCK' : `TEMP ${a.ban.hours || 24}H`}</span>` : '<span class="slip-pill green">Active</span>'}
              </div>
              <div style="font-size:11.5px;color:var(--a-sub);margin-top:2px;">@${esc(a.handle || '')} • <strong>v${esc(a.clientVersion || '45.14.0')}</strong> (${esc(a.lastDevice || 'Web')}) • ${a.completedLives || 0} Lives • ${a.followersCount || 0} Followers</div>
            </div>
          </div>
          <button type="button" class="adm-btn adm-btn-primary" style="padding:5px 11px;font-size:11.5px;">အသေးစိတ်ကြည့်</button>
        </div>`).join('') || '<div style="font-size:12px;color:var(--a-sub);">Studio Creator အကောင့် မတွေ့ပါ</div>';
      wrap.querySelectorAll('.adm-st-acct-row').forEach((row) => {
        row.onclick = () => openStudioInspector(row.dataset.sid);
      });
    }
  }
  document.getElementById('stAcctSearchInput')?.addEventListener('input', renderStudioAccountsPanel);
  document.getElementById('stAcctStatusFilter')?.addEventListener('change', renderStudioAccountsPanel);

  async function openStudioInspector(studioId) {
    const d = await (await fetch(`/api/admin/studio-accounts/${encodeURIComponent(studioId)}/detail`, { headers: hdr() })).json();
    if (!d.ok || !d.studioAccount) return notifyBanner('Studio Account မတွေ့ပါ', false);
    inspectedStudio = { ...d.studioAccount, ban: d.ban };
    const a = inspectedStudio;
    const perms = a.permissions || { canGoLive: true, canUploadHighlights: true, canUseAi: true, requireLiveApproval: false };
    const activeRooms = d.activeRooms || [], highlights = d.highlights || [], appeals = d.appeals || [], verifs = d.verifications || [];

    document.getElementById('siHeaderInfo').innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <img src="${esc(a.avatar || '/assets/images/studio-logo.png?v=450')}" style="width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid rgba(56,189,248,0.45);" alt="" />
        <div style="flex:1;min-width:190px;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="font-size:16px;">${esc(a.channelName)}</strong>
            <span class="adm-reg-code-pill">${esc(a.studioId)}</span>
            ${a.linkedTivoUserId ? `<span class="slip-pill" style="font-size:10px;">TIVO: ${esc(a.linkedTivoUserId)}</span>` : ''}
            ${a.studioVerified ? `<span class="slip-pill yellow" style="color:#FACC15;">Creator Mark (${esc(a.studioVerifiedCode || 'OK')})</span>` : ''}
            ${a.ban ? `<span class="slip-pill red">${a.ban.permanent ? 'PERM BLOCK' : `TEMP ${a.ban.hours}H`}</span>` : '<span class="slip-pill green">ACTIVE</span>'}
          </div>
          <div style="font-size:12px;color:var(--a-sub);margin-top:3px;">@${esc(a.handle || '')} • ${esc(a.email || '-')} • ${esc(a.phone || '-')}</div>
          <div style="font-size:11.5px;color:var(--a-sub);margin-top:2px;">Device: <strong style="color:var(--a-text);">${esc(a.lastDevice || 'Web Studio')}</strong> • Last Seen: ${a.lastSeenAt ? new Date(a.lastSeenAt).toLocaleString() : '-'}</div>
          ${a.ban ? `<div style="margin-top:5px;font-size:12px;color:#FCA5A5;">Block Reason: ${esc(a.ban.reason || '')}</div>` : ''}
        </div>
      </div>`;

    document.getElementById('siStatsGrid').innerHTML = [
      ['Installed Version', `v${a.clientVersion || '45.14.0'}`, '#38BDF8'],
      ['Live Status', activeRooms.length ? `LIVE (${activeRooms.length})` : 'Offline', activeRooms.length ? '#FB7185' : 'var(--a-sub)'],
      ['Completed Lives', String(a.completedLives || 0), '#10B981'],
      ['Followers', String(a.followersCount || 0), '#FACC15'],
      ['Highlights', String(highlights.length), '#A78BFA'],
      ['Badge', a.studioVerified ? 'Creator Mark' : 'Standard', a.studioVerified ? '#FACC15' : 'var(--a-sub)'],
    ].map(([k, v, c]) => `<div style="padding:9px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);text-align:center;"><div style="font-size:10.5px;color:var(--a-sub);font-weight:800;">${k}</div><strong style="font-size:14px;color:${c};display:block;margin-top:2px;">${esc(v)}</strong></div>`).join('');

    const liveCard = document.getElementById('siActiveLiveCard'), liveWrap = document.getElementById('siActiveLiveWrap');
    if (activeRooms.length) {
      liveCard.style.display = 'block';
      liveWrap.innerHTML = activeRooms.map((r) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:9px;border-radius:10px;background:var(--a-card);border:1px solid var(--a-border);">
          <div style="min-width:0;flex:1;"><strong style="font-size:13px;display:block;">${esc(r.title)}</strong><span style="font-size:11.5px;color:var(--a-sub);">${esc(r.game || '')} • ${r.viewers || 0} Viewers</span></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="adm-btn adm-btn-primary si-live-watch" data-rid="${esc(r.id)}" data-kind="${esc(r.kind || 'regular')}" style="padding:4px 9px;font-size:11px;">Watch</button>
            <button type="button" class="adm-btn adm-btn-amber si-live-warn" data-rid="${esc(r.id)}" style="padding:4px 9px;font-size:11px;">သတိပေး</button>
            <button type="button" class="adm-btn adm-btn-red si-live-stop" data-rid="${esc(r.id)}" style="padding:4px 9px;font-size:11px;">Force Stop</button>
          </div>
        </div>`).join('');
      liveWrap.querySelectorAll('.si-live-watch').forEach((b) => { b.onclick = () => window.open(b.dataset.kind === 'tournament' ? `/arena.html?room=${b.dataset.rid}` : `/live.html?room=${b.dataset.rid}`, '_blank', 'noopener'); });
      liveWrap.querySelectorAll('.si-live-warn').forEach((b) => { b.onclick = async () => { const msg = await admPrompt('Live သတိပေးချက် ပို့မည်', 'သတိပေးစာ:', 'Live စည်းကမ်းချက်များကို လိုက်နာပါ'); if (!msg) return; await fetch(`/api/admin/live/rooms/${encodeURIComponent(b.dataset.rid)}/warn`, { method: 'POST', headers: hdr(), body: JSON.stringify({ message: msg }) }); notifyBanner('သတိပေးချက် ပို့ပြီးပါပြီ'); }; });
      liveWrap.querySelectorAll('.si-live-stop').forEach((b) => { b.onclick = async () => { if (!(await admConfirm('ဤ Live ကို ချက်ချင်း ပိတ်သိမ်းမည်လား?', 'Force-Stop Live', true))) return; await fetch(`/api/admin/live/rooms/${encodeURIComponent(b.dataset.rid)}`, { method: 'DELETE', headers: hdr() }); notifyBanner('Live ကို ပိတ်သိမ်းပြီးပါပြီ'); openStudioInspector(studioId); loadDashboard(); }; });
    } else liveCard.style.display = 'none';

    document.getElementById('siPermLiveChk').checked = perms.canGoLive !== false;
    document.getElementById('siPermHlChk').checked = perms.canUploadHighlights !== false;
    document.getElementById('siPermAiChk').checked = perms.canUseAi !== false;
    document.getElementById('siPermAppChk').checked = Boolean(perms.requireLiveApproval);
    document.getElementById('siEditName').value = a.channelName || '';
    document.getElementById('siEditHandle').value = a.handle || '';
    document.getElementById('siEditCat').value = a.category || '';
    document.getElementById('siEditPhone').value = a.phone || '';
    document.getElementById('siEditBio').value = a.studioBio || '';
    document.getElementById('siEditNewPw').value = '';
    const curV = String(a.clientVersion || '45.14.0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0); while (curV.length < 3) curV.push(0); curV[2] += 1;
    document.getElementById('siIndivUpdVer').value = curV.join('.');
    document.getElementById('siToggleMarkBtn').textContent = a.studioVerified ? 'Creator Mark ဖြုတ်မည်' : 'Creator Mark ပေးမည်';
    const hRows = [
      ...appeals.map((ap) => `<div style="padding:7px 9px;border-radius:8px;background:var(--a-input);border:1px solid var(--a-border);"><strong>[APPEAL • ${esc(ap.status)}]</strong> ${esc(ap.message)}</div>`),
      ...verifs.map((vr) => `<div style="padding:7px 9px;border-radius:8px;background:var(--a-input);border:1px solid var(--a-border);"><strong>[KYC • ${esc(vr.status.toUpperCase())}]</strong> ${esc(vr.fullName || '')}</div>`),
      ...highlights.map((hl) => `<div style="padding:7px 9px;border-radius:8px;background:var(--a-input);border:1px solid var(--a-border);"><strong>[HIGHLIGHT]</strong> ${esc(hl.title)}</div>`),
    ];
    document.getElementById('siHistoryWrap').innerHTML = hRows.join('') || '<div style="color:var(--a-sub);">မှတ်တမ်း မရှိသေးပါ</div>';
    document.getElementById('studioInspectorModal').classList.add('open');
  }
  document.getElementById('siCloseBtn')?.addEventListener('click', () => document.getElementById('studioInspectorModal').classList.remove('open'));
  document.getElementById('siSavePermsBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; const d = await (await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}/permissions`, { method: 'POST', headers: hdr(), body: JSON.stringify({ canGoLive: Boolean(document.getElementById('siPermLiveChk')?.checked), canUploadHighlights: Boolean(document.getElementById('siPermHlChk')?.checked), canUseAi: Boolean(document.getElementById('siPermAiChk')?.checked), requireLiveApproval: Boolean(document.getElementById('siPermAppChk')?.checked) }) })).json(); notifyBanner(d.ok ? 'ခွင့်ပြုချက်များ သိမ်းဆည်းပြီးပါပြီ' : (d.error || 'Error'), d.ok); if (d.ok) { openStudioInspector(inspectedStudio.studioId); loadDashboard(); } });
  document.getElementById('siSaveEditBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; const d = await (await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}/edit`, { method: 'POST', headers: hdr(), body: JSON.stringify({ channelName: document.getElementById('siEditName')?.value.trim(), handle: document.getElementById('siEditHandle')?.value.trim(), category: document.getElementById('siEditCat')?.value.trim(), phone: document.getElementById('siEditPhone')?.value.trim(), studioBio: document.getElementById('siEditBio')?.value.trim(), newPassword: document.getElementById('siEditNewPw')?.value || '' }) })).json(); notifyBanner(d.ok ? 'Profile သိမ်းဆည်းပြီးပါပြီ' : (d.error || 'Error'), d.ok); if (d.ok) { openStudioInspector(inspectedStudio.studioId); loadDashboard(); } });
  document.getElementById('siTempBlockBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; const hrs = Math.max(1, Number(document.getElementById('siBanHours')?.value || 24)), reason = document.getElementById('siBanReason')?.value.trim() || 'Studio စည်းကမ်းချိုးဖောက်မှု'; if (!(await admConfirm(`${inspectedStudio.studioId} ကို ${hrs} နာရီ ယာယီ Block မည်လား?`, 'Studio ယာယီ Block', true))) return; await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}/ban`, { method: 'POST', headers: hdr(), body: JSON.stringify({ permanent: false, hours: hrs, reason }) }); notifyBanner('ယာယီ Block ပြီးပါပြီ'); openStudioInspector(inspectedStudio.studioId); loadDashboard(); });
  document.getElementById('siPermBlockBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; const reason = document.getElementById('siBanReason')?.value.trim() || 'Studio စည်းကမ်းချိုးဖောက်မှု'; if (!(await admConfirm(`${inspectedStudio.studioId} ကို အမြဲတမ်း Block မည်လား?`, 'Studio အမြဲတမ်း Block', true))) return; await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}/ban`, { method: 'POST', headers: hdr(), body: JSON.stringify({ permanent: true, reason }) }); notifyBanner('အမြဲတမ်း Block ပြီးပါပြီ'); openStudioInspector(inspectedStudio.studioId); loadDashboard(); });
  document.getElementById('siUnblockBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}/unban`, { method: 'POST', headers: hdr() }); notifyBanner('Unblock ဖြည်ပေးပြီးပါပြီ'); openStudioInspector(inspectedStudio.studioId); loadDashboard(); });
  document.getElementById('siSendUpdBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; const ver = document.getElementById('siIndivUpdVer')?.value.trim() || '42.0.1', notes = document.getElementById('siIndivUpdNotes')?.value.trim() || 'Studio Upgrade'; if (!(await admConfirm(`${inspectedStudio.studioId} တစ်ဦးတည်းထံ TIVO STUDIO v${ver} Upgrade ပို့မည်လား?`, 'တစ်ဦးချင်း Studio Upgrade', false))) return; await fetch('/api/admin/studio-update', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: true, latestVersion: ver, title: `TIVO STUDIO v${ver}`, changelog: notes, targetMode: 'selected', targetUserIds: [inspectedStudio.studioId], notifyAll: true }) }); notifyBanner(`${inspectedStudio.studioId} ထံ v${ver} Upgrade ခလုတ် ပို့ပေးပြီးပါပြီ`); loadDashboard(); });
  document.getElementById('siToggleMarkBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; const grant = !inspectedStudio.studioVerified; await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}/creator-mark`, { method: 'POST', headers: hdr(), body: JSON.stringify({ verified: grant }) }); notifyBanner(grant ? 'Creator Mark ပေးပြီးပါပြီ' : 'Creator Mark ဖြုတ်ပြီးပါပြီ'); openStudioInspector(inspectedStudio.studioId); loadDashboard(); });
  document.getElementById('siSendNotifBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; const body = document.getElementById('siNotifBody')?.value.trim(); if (!body) return notifyBanner('ပို့မည့်စာ ရေးထည့်ပါ', false); await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}/notify`, { method: 'POST', headers: hdr(), body: JSON.stringify({ title: document.getElementById('siNotifTitle')?.value.trim() || 'TIVO STUDIO Notice', body }) }); document.getElementById('siNotifBody').value = ''; notifyBanner('အသိပေးစာ ပို့ပြီးပါပြီ'); });
  document.getElementById('siDeleteAcctBtn')?.addEventListener('click', async () => { if (!inspectedStudio) return; if (!(await admConfirm(`${inspectedStudio.studioId} ကို အပြီးဖျက်မည်လား?`, 'Studio အကောင့်ဖျက်မည်', true))) return; await fetch(`/api/admin/studio-accounts/${encodeURIComponent(inspectedStudio.studioId)}`, { method: 'DELETE', headers: hdr() }); document.getElementById('studioInspectorModal').classList.remove('open'); notifyBanner('Studio အကောင့် ဖျက်ပြီးပါပြီ'); loadDashboard(); });

  // =========================================================================
  // v39.0 ADMIN BUILT-IN TIVO AI COMMAND ASSISTANT (TEXT + VISION + WEB + VOICE)
  // =========================================================================
  let admAiImgB64 = '', admAiVoiceOn = true, admAiHistory = [];
  document.getElementById('admAiFab')?.addEventListener('click', () => document.getElementById('admAiModal').classList.add('open'));
  document.getElementById('admAiCloseBtn')?.addEventListener('click', () => document.getElementById('admAiModal').classList.remove('open'));
  document.getElementById('admAiVoiceBtn')?.addEventListener('click', () => {
    admAiVoiceOn = !admAiVoiceOn;
    document.getElementById('admAiVoiceBtn').textContent = admAiVoiceOn ? 'Voice On' : 'Voice Off';
    if (!admAiVoiceOn && window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (_) {} }
  });
  document.getElementById('admAiImgInp')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    admAiImgB64 = await compressPosterB64(f, 900);
    document.getElementById('admAiImgPrev').src = admAiImgB64;
    document.getElementById('admAiImgBar').style.display = 'flex';
  });
  document.getElementById('admAiImgClrBtn')?.addEventListener('click', () => {
    admAiImgB64 = ''; document.getElementById('admAiImgInp').value = '';
    document.getElementById('admAiImgBar').style.display = 'none';
  });
  async function speakAdminAi(text) {
    if (!admAiVoiceOn || !text) return;
    const clean = String(text).replace(/[*#_`~]/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!clean) return;
    try {
      const r = await fetch('/api/admin/ai/tts', { method: 'POST', headers: hdr(), body: JSON.stringify({ text: clean }) });
      if (r.ok && (r.headers.get('content-type') || '').includes('audio')) {
        const blob = await r.blob(); const url = URL.createObjectURL(blob);
        const a = new Audio(url); a.onended = () => URL.revokeObjectURL(url); a.play().catch(() => {}); return;
      }
    } catch (_) {}
  }
  document.getElementById('admAiForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = document.getElementById('admAiInp'), text = inp.value.trim();
    if (!text && !admAiImgB64) return;
    const feed = document.getElementById('admAiFeed');
    const imgToSend = admAiImgB64;
    inp.value = ''; admAiImgB64 = ''; document.getElementById('admAiImgBar').style.display = 'none';
    feed.insertAdjacentHTML('beforeend', `<div style="align-self:flex-end;max-width:85%;padding:8px 11px;border-radius:11px;background:linear-gradient(135deg,#2563EB,#1D4ED8);color:#FFF;font-size:12.5px;">${imgToSend ? `<img src="${imgToSend}" style="width:110px;border-radius:7px;margin-bottom:4px;display:block;" />` : ''}<div>${esc(text || 'Image Analysis')}</div></div>`);
    const lid = `admai-${Date.now()}`;
    feed.insertAdjacentHTML('beforeend', `<div id="${lid}" style="align-self:flex-start;max-width:88%;padding:9px 11px;border-radius:11px;background:var(--a-card);border:1px solid var(--a-border);font-size:12.5px;"><strong>TIVO AI</strong><div>Analyzing...</div></div>`);
    feed.scrollTop = feed.scrollHeight;
    try {
      const d = await (await fetch('/api/admin/ai/assist', { method: 'POST', headers: hdr(), body: JSON.stringify({ text, imageBase64: imgToSend, lang: admLang, history: admAiHistory.slice(-8) }) })).json();
      const reply = String(d.reply || d.error || 'Error').replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*/g, '');
      const el = document.getElementById(lid);
      if (el) el.innerHTML = `<strong>TIVO AI</strong><div style="margin-top:3px;white-space:pre-line;line-height:1.5;">${esc(reply)}</div>`;
      admAiHistory.push({ role: 'user', content: text || 'Image' }, { role: 'assistant', content: reply });
      feed.scrollTop = feed.scrollHeight;
      speakAdminAi(reply);
    } catch (_) {
      const el = document.getElementById(lid); if (el) el.innerHTML = '<strong>TIVO AI</strong><div>Connection error</div>';
    }
  });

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
        <img src="${esc(u.avatar || '/assets/images/tivo-logo.png?v=450')}" onerror="this.src='/assets/images/tivo-logo.png?v=450'" alt="" />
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
    setC('aiCfgVoice', c.voiceEnabled);
    const vr = document.getElementById('aiCfgVoiceRate');
    const vp = document.getElementById('aiCfgVoicePitch');
    if (vr) { vr.value = c.voiceRate || 1.0; document.getElementById('aiCfgRateLbl').textContent = `${Number(vr.value).toFixed(1)}x`; }
    if (vp) { vp.value = c.voicePitch || 1.0; document.getElementById('aiCfgPitchLbl').textContent = Number(vp.value).toFixed(2); }
    const kn = document.getElementById('aiCfgKnowledge');
    if (kn && document.activeElement !== kn) kn.value = c.customKnowledge || '';
    const bdg = document.getElementById('admAiMasterBadge');
    if (bdg) {
      bdg.textContent = c.enabled !== false ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်';
      bdg.className = `slip-pill ${c.enabled !== false ? 'green' : 'red'}`;
    }
  }
  document.getElementById('aiCfgVoiceRate')?.addEventListener('input', (e) => { document.getElementById('aiCfgRateLbl').textContent = `${Number(e.target.value).toFixed(1)}x`; });
  document.getElementById('aiCfgVoicePitch')?.addEventListener('input', (e) => { document.getElementById('aiCfgPitchLbl').textContent = Number(e.target.value).toFixed(2); });
  document.getElementById('saveAiCfgBtn')?.addEventListener('click', async () => {
    const payload = {
      enabled: Boolean(document.getElementById('aiCfgEnabled')?.checked),
      visionEnabled: Boolean(document.getElementById('aiCfgVision')?.checked),
      supportAutoReply: Boolean(document.getElementById('aiCfgSupport')?.checked),
      adminCopilot: Boolean(document.getElementById('aiCfgCopilot')?.checked),
      orderLookup: Boolean(document.getElementById('aiCfgOrderLookup')?.checked),
      voiceEnabled: Boolean(document.getElementById('aiCfgVoice')?.checked),
      voiceRate: Number(document.getElementById('aiCfgVoiceRate')?.value || 1.0),
      voicePitch: Number(document.getElementById('aiCfgVoicePitch')?.value || 1.0),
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
      notifyBanner(d.ok ? 'TIVO AI Engine ချိတ်ဆက်မှု ကောင်းမွန်ပါသည်' : `AI ချိတ်ဆက်မှု စစ်ဆေးရန်: ${d.error || 'Key missing'}`, d.ok);
    } finally {
      btn.disabled = false; btn.textContent = 'AI ချိတ်ဆက်မှု စစ်မည်';
    }
  });


  function renderAppUpdateForm() {
    const u = dash?.appUpdate;
    if (u) {
      const bdg = document.getElementById('admCurrentUpdBadge');
      if (bdg) {
        const tgt = u.targetMode === 'selected' ? ` (${(u.targetUserIds || []).length} ဦး)` : ' (အားလုံး)';
        bdg.textContent = u.enabled ? `ဖွင့်ထားသည် • v${u.latestVersion || '45.14.0'}${tgt}` : `ပိတ်ထားသည် • v${u.latestVersion || '45.14.0'}`;
        bdg.className = `slip-pill ${u.enabled ? 'green' : 'yellow'}`;
      }
      if (document.getElementById('updVersion')) document.getElementById('updVersion').value = u.latestVersion || '45.14.0';
      if (document.getElementById('updTitle')) document.getElementById('updTitle').value = u.title || '';
      if (document.getElementById('updChangelog')) document.getElementById('updChangelog').value = u.changelog || '';
      if (document.getElementById('updForceChk')) document.getElementById('updForceChk').checked = Boolean(u.forceUpdate);
      updSelectedIds = new Set(Array.isArray(u.targetUserIds) ? u.targetUserIds : []);
      setUpdTargetMode(u.targetMode || 'all');
    }
    const su = dash.studioUpdate || {};
    const sBadge = document.getElementById('admCurrentStudioUpdBadge');
    if (sBadge) { sBadge.textContent = su.enabled ? `ဖွင့်ထား (v${su.latestVersion || '45.14.0'})` : 'ပိတ်ထားသည်'; sBadge.className = `slip-pill ${su.enabled ? 'green' : 'yellow'}`; }
    if (document.getElementById('sUpdVersion') && su.latestVersion) document.getElementById('sUpdVersion').value = su.latestVersion;
    if (document.getElementById('sUpdTitle') && su.title) document.getElementById('sUpdTitle').value = su.title;
    if (document.getElementById('sUpdChangelog') && su.changelog !== undefined) document.getElementById('sUpdChangelog').value = su.changelog || '';
    if (document.getElementById('sUpdForceChk')) document.getElementById('sUpdForceChk').checked = Boolean(su.forceUpdate);
    if (Array.isArray(su.targetUserIds)) sUpdSelectedIds = new Set(su.targetUserIds);
    setStudioUpdTargetMode(su.targetMode === 'selected' ? 'selected' : 'all');
    fetch('/api/studio-apk/status', { cache: 'no-store' }).then((r) => r.json()).then((sd) => {
      const sLine = document.getElementById('admStudioApkStatusLine');
      if (sLine) sLine.textContent = sd?.available ? `TIVO-STUDIO.apk Ready (${sd.sizeMb || ''} MB • /api/studio-apk)` : 'TIVO-STUDIO.apk building...';
    }).catch(() => {});
    const apkLine = document.getElementById('admApkStatusLine');
    if (apkLine) {
      const m = dash?.apkMeta;
      apkLine.innerHTML = m?.exists
        ? `<span style="color:var(--a-green);font-weight:800;">Android APK ဖိုင် အဆင်သင့်ရှိနေပါသည် (${esc(m.sizeMb)} MB)</span>`
        : `<span style="color:var(--a-sub);">Android APK ဖိုင်ကို GitHub Actions မှ Build ပြီးသည်နှင့် အလိုအလျောက် ချိတ်ဆက်ပေးပါမည်</span>`;
    }
    const cid = dash?.appConfig?.googleClientId || '';
    const fromEnv = Boolean(dash?.appConfig?.googleFromEnv);
    const gInp = document.getElementById('admGoogleClientId');
    const gBdg = document.getElementById('admGoogleStatusBadge');
    if (gInp && !gInp.value) gInp.value = cid;
    if (gBdg) {
      gBdg.textContent = fromEnv ? 'Render Connected' : (cid ? 'Connected' : 'Not Set');
      gBdg.className = `slip-pill ${cid ? 'green' : 'yellow'}`;
    }
  }
  document.getElementById('updBumpBtn')?.addEventListener('click', () => {
    const vEl = document.getElementById('updVersion');
    const tEl = document.getElementById('updTitle');
    const parts = String(vEl?.value || '45.14.0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
    while (parts.length < 3) parts.push(0);
    parts[2] += 1;
    const nextV = parts.join('.');
    if (vEl) vEl.value = nextV;
    if (tEl) tEl.value = `TIVO SHOP v${nextV}`;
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
    if (!(await admConfirm(`TIVO SHOP v${ver} အပ်ဒိတ်ကို ${tgtDesc} ထံ ဖွင့်ပေးမည်လား?`, 'အပ်ဒိတ် ဖွင့်ပေးမည်', false))) return;
    const btn = document.getElementById('updPublishBtn');
    btn.disabled = true; btn.textContent = 'ဖွင့်ပေးနေသည်...';
    try {
      const d = await (await fetch('/api/admin/app-update', {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({
          enabled: true,
          latestVersion: ver,
          title: document.getElementById('updTitle')?.value.trim() || `TIVO SHOP v${ver}`,
          apkUrl: '/api/app-apk',
          changelog: document.getElementById('updChangelog')?.value.trim() || '',
          forceUpdate: Boolean(document.getElementById('updForceChk')?.checked),
          minSupportedVersion: document.getElementById('updMinVer')?.value.trim() || '',
          blockLegacyVersions: Boolean(document.getElementById('updBlockLegacyChk')?.checked),
          targetMode: updTargetMode,
          targetUserIds: targetIds,
          notifyAll: Boolean(document.getElementById('updNotifyAllChk')?.checked),
        }),
      })).json();
      notifyBanner(d.ok ? `TIVO SHOP v${ver} အပ်ဒိတ်ကို ${tgtDesc} ထံ ဖွင့်ပေးပြီးပါပြီ` : (d.error || 'Error'), d.ok);
      if (d.ok) loadDashboard();
    } finally {
      btn.disabled = false; btn.textContent = 'အပ်ဒိတ် ဖွင့်ပေးမည်';
    }
  });
  document.getElementById('updDisableBtn')?.addEventListener('click', async () => {
    if (!(await admConfirm('လက်ရှိ အပ်ဒိတ်ပြသမှုကို ပိတ်မည်လား?', 'အပ်ဒိတ် ပိတ်မည်', true))) return;
    const d = await (await fetch('/api/admin/app-update', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({ enabled: false, latestVersion: document.getElementById('updVersion')?.value.trim() || '45.14.0', notifyAll: false }),
    })).json();
    notifyBanner(d.ok ? 'အပ်ဒိတ်ပြသမှု ပိတ်လိုက်ပါပြီ' : (d.error || 'Error'), d.ok);
    if (d.ok) loadDashboard();
  });
  document.getElementById('uiSendUpdateBtn')?.addEventListener('click', async () => {
    if (!inspectedUser) return;
    const ver = document.getElementById('updVersion')?.value.trim() || dash?.appUpdate?.latestVersion || '45.14.0';
    if (!(await admConfirm(`${inspectedUser.name} (${inspectedUser.userId}) တစ်ဦးတည်းထံ v${ver} အပ်ဒိတ် ဖွင့်ပေးမည်လား?`, 'တစ်ဦးချင်း အပ်ဒိတ်ပေးမည်', false))) return;
    const d = await (await fetch('/api/admin/app-update', {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        enabled: true,
        latestVersion: ver,
        title: document.getElementById('updTitle')?.value.trim() || `TIVO SHOP v${ver}`,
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

    const allOpen = dash?.paymentConfig?.allBanksEnabled !== false;
    const mbBadge = document.getElementById('admMasterBankBadge');
    const mbBtn = document.getElementById('admMasterBankToggleBtn');
    if (mbBadge) {
      mbBadge.textContent = allOpen ? 'ဖွင့်ထားသည်' : 'အားလုံးပိတ်ထားသည်';
      mbBadge.className = `slip-pill ${allOpen ? 'green' : 'red'}`;
    }
    if (mbBtn) {
      mbBtn.textContent = allOpen ? 'ဘဏ်အားလုံး ပိတ်မည်' : 'ဘဏ်အားလုံး ပြန်ဖွင့်မည်';
      mbBtn.className = `adm-btn ${allOpen ? 'adm-btn-red' : 'adm-btn-green'}`;
      mbBtn.onclick = async () => {
        const d = await (await fetch('/api/admin/banks/master', { method: 'POST', headers: hdr(), body: JSON.stringify({ allBanksEnabled: !allOpen }) })).json();
        notifyBanner(d.ok ? (!allOpen ? 'ဘဏ်ငွေပေးချေမှုအားလုံး ပြန်ဖွင့်လိုက်ပါပြီ' : 'ဘဏ်ငွေပေးချေမှုအားလုံး ပိတ်လိုက်ပါပြီ') : 'Error', d.ok);
        if (d.ok) loadDashboard();
      };
    }

    document.getElementById('banksWrap').innerHTML = (dash.banks || []).map((b) => {
      const isOpen = b.enabled !== false;
      return `
      <div style="padding:12px;border-radius:10px;background:var(--a-card);border:1px solid ${isOpen ? 'var(--a-border)' : 'rgba(239,68,68,0.55)'};display:flex;flex-direction:column;gap:7px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong>${esc(b.name)} (${esc(b.currency)})</strong>
          <span class="slip-pill ${isOpen && allOpen ? 'green' : 'red'}">${isOpen && allOpen ? 'ဖွင့်ထားသည်' : 'ပိတ်ထားသည်'}</span>
        </div>
        <input class="adm-input bk-name" value="${esc(b.accountName)}" placeholder="Account Name" />
        <input class="adm-input bk-num" value="${esc(b.accountNumber)}" placeholder="Account Number" />
        <input class="adm-input bk-qr" type="file" accept="image/*" />
        <div style="display:flex;gap:6px;">
          <button type="button" class="adm-btn adm-btn-primary bk-save" data-key="${b.key}" style="flex:1;">သိမ်းမည်</button>
          <button type="button" class="adm-btn ${isOpen ? 'adm-btn-red' : 'adm-btn-green'} bk-tog" data-key="${b.key}" data-next="${isOpen ? '0' : '1'}">${isOpen ? 'ပိတ်မည်' : 'ဖွင့်မည်'}</button>
        </div>
      </div>`;
    }).join('');
    enhanceAdminImagePreviews();
    document.querySelectorAll('.bk-save').forEach((btn) => {
      btn.onclick = async () => {
        const box = btn.closest('div').parentElement;
        const f = box.querySelector('.bk-qr').files?.[0];
        const qrBase64 = f ? await fileToB64(f) : '';
        await fetch('/api/admin/banks', { method: 'POST', headers: hdr(), body: JSON.stringify({ key: btn.dataset.key, accountName: box.querySelector('.bk-name').value, accountNumber: box.querySelector('.bk-num').value, qrBase64 }) });
        notifyBanner('ဘဏ်အချက်အလက် သိမ်းဆည်းပြီးပါပြီ');
        loadDashboard();
      };
    });
    document.querySelectorAll('.bk-tog').forEach((btn) => {
      btn.onclick = async () => {
        const nextEn = btn.dataset.next === '1';
        const d = await (await fetch('/api/admin/banks', { method: 'POST', headers: hdr(), body: JSON.stringify({ key: btn.dataset.key, enabled: nextEn }) })).json();
        notifyBanner(d.ok ? (nextEn ? 'ဘဏ်ပြန်ဖွင့်လိုက်ပါပြီ' : 'ဘဏ်ပိတ်လိုက်ပါပြီ (User ဘက်တွင် မရသေးကြောင်း ပြသမည်)') : 'Error', d.ok);
        if (d.ok) loadDashboard();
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
    document.querySelectorAll('.hl-del').forEach((b) => { b.onclick = async () => { if (!(await admConfirm('ဤ Highlight ဗီဒီယိုကို ဖျက်မည်လား?', 'Highlight ဖျက်မည်', true))) return; await fetch(`/api/admin/highlights/${b.dataset.id}`, { method: 'DELETE', headers: hdr() }); notifyBanner('Highlight ဖျက်ပြီးပါပြီ'); loadDashboard(); }; });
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
    notifyBanner(d.ok ? 'Highlight Published!' : d.error, d.ok);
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
        <img src="${esc(u.avatar || '/assets/images/tivo-logo.png?v=450')}" alt="" />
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
    a.download = `tivo-backup-v43.0-${Date.now()}.json`;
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
