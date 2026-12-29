(function () {
  'use strict';

  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => (p && p.startsWith('http') ? p : `${API_BASE}${p}`);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const isStudio = location.pathname.toLowerCase().includes('studio');
  const isAdmin = location.pathname.toLowerCase().includes('admin');

  let capturedShopToken = '';
  let capturedStudioToken = '';
  if (!isAdmin && !window._tsTokenSniffed) {
    window._tsTokenSniffed = true;
    const origF = window.fetch.bind(window);
    window.fetch = (input, init) => {
      try {
        const h = init?.headers;
        const auth = h ? (typeof h.get === 'function' ? h.get('authorization') : (h.Authorization || h.authorization)) : '';
        if (auth && /^Bearer\s+.{8,}/i.test(String(auth))) {
          const tk = String(auth).replace(/^Bearer\s+/i, '').trim();
          const u = typeof input === 'string' ? input : (input?.url || '');
          if (u.includes('studio')) capturedStudioToken = tk;
          else if (!u.includes('admin')) capturedShopToken = tk;
        }
      } catch (_) {}
      return origF(input, init);
    };
  }

  function extractTokenVal(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const s = raw.trim();
    if (s.startsWith('{')) {
      try {
        const o = JSON.parse(s);
        const cand = o.token || o.accessToken || o.sessionToken || o.authToken || o.user?.token || '';
        if (typeof cand === 'string' && cand.length > 8) return cand.trim();
      } catch (_) {}
      return '';
    }
    if (s.length > 8 && s.length < 600 && !s.includes(' ')) return s;
    return '';
  }

  function getShopToken() {
    if (capturedShopToken) return capturedShopToken;
    try {
      for (const g of [window.TIVO_API, window.TIVO, window.TCG, window.tivoConfig, window.AppConfig]) {
        if (!g) continue;
        const t = (typeof g.getToken === 'function' ? g.getToken() : (g.token || g.userToken || ''));
        if (typeof t === 'string' && t.length > 8) return t.trim();
      }
    } catch (_) {}
    const priorityKeys = [
      'tivo_token', 'tcg_token', 'tcg_user_token', 'tcg_auth_token', 'tivo_user_token',
      'tivo_auth_token', 'tivo_session_token', 'tcg_session_token', 'auth_token', 'user_token', 'token',
      'tivo_auth', 'tcg_auth', 'tivo_user', 'tcg_user',
    ];
    for (const store of [localStorage, sessionStorage]) {
      for (const k of priorityKeys) {
        const tk = extractTokenVal(store.getItem(k));
        if (tk) return tk;
      }
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i) || '';
        if (/studio|admin|device|upd|theme|lang/i.test(k)) continue;
        if (/token|session|auth/i.test(k)) {
          const tk = extractTokenVal(store.getItem(k));
          if (tk) return tk;
        }
      }
    }
    return '';
  }

  function getStudioToken() {
    if (capturedStudioToken) return capturedStudioToken;
    for (const k of ['tivo_studio_token', 'studio_token', 'tivo_creator_token']) {
      const tk = extractTokenVal(localStorage.getItem(k) || sessionStorage.getItem(k));
      if (tk) return tk;
    }
    return '';
  }

  function getToken() { return isStudio ? getStudioToken() : getShopToken(); }
  function authHdr() {
    const tk = getToken();
    return tk ? { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}`, 'x-auth-token': tk } : { 'Content-Type': 'application/json' };
  }

  const STATUS_ICONS = {
    success: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg>',
    error:   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    warning: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    info:    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  };

  function toast(msg, level = true) {
    document.querySelector('.ts-toast')?.remove();
    const kind = level === false ? 'error' : (['success', 'error', 'warning', 'info'].includes(level) ? level : 'success');
    const d = document.createElement('div');
    d.className = `ts-toast is-${kind}`;
    d.setAttribute('role', 'status');
    d.innerHTML = `<span class="ts-toast-ico">${STATUS_ICONS[kind]}</span><span>${esc(msg)}</span>`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), kind === 'error' ? 4400 : 3500);
  }

  function statusBadge(rawStatus, customLabel = '') {
    const up = String(rawStatus || '').trim().toUpperCase();
    let kind = 'info', lbl = customLabel || rawStatus || '-';
    if (/^(APPROVED|PAID|VERIFIED|ACTIVE|SUCCESS|DONE|OK|ON|CONNECTED|TRUSTED)$/.test(up)) {
      kind = 'success';
      if (!customLabel) lbl = up === 'PAID' ? 'လွှဲပြီး' : up === 'VERIFIED' ? 'အတည်ပြုပြီး' : up === 'APPROVED' ? 'အောင်မြင်သည်' : 'အသုံးပြုနိုင်သည်';
    } else if (/^(REJECTED|BANNED|BLOCKED|FAILED|ERROR|DENIED|OFF|PERM_BAN)$/.test(up)) {
      kind = 'error';
      if (!customLabel) lbl = up === 'REJECTED' ? 'ပယ်ချပြီး' : up === 'BLOCKED' ? 'ပိတ်ထားသည်' : up === 'BANNED' ? 'ကန့်သတ်ထားသည်' : 'မအောင်မြင်ပါ';
    } else if (/^(PENDING|OPEN|REVIEW|WAITING|TEMP_BAN|DISMISSED|ACTIONED)$/.test(up)) {
      kind = 'warning';
      if (!customLabel) lbl = up === 'PENDING' ? 'စစ်ဆေးနေဆဲ' : up === 'OPEN' ? 'စစ်ဆေးရန်' : up === 'ACTIONED' ? 'အရေးယူပြီး' : 'စောင့်ဆိုင်းနေသည်';
    }
    return `<span class="ts-status is-${kind}">${STATUS_ICONS[kind]}<span>${esc(lbl)}</span></span>`;
  }

  // Real Connected Horizontal Top Progress Stepper (Done Green Check / Active Blue Glow / Upcoming)
  function renderStepper(steps = [], activeStep1Based = 1) {
    return `<div class="ts-stepper" role="progressbar" aria-valuemin="1" aria-valuemax="${steps.length}" aria-valuenow="${activeStep1Based}">
      ${steps.map((lbl, idx) => {
        const num = idx + 1;
        const cls = num < activeStep1Based ? 'is-done' : (num === activeStep1Based ? 'is-active' : '');
        const inner = num < activeStep1Based ? STATUS_ICONS.success : String(num);
        return `<div class="ts-step-item ${cls}">
          <span class="ts-step-node">${inner}</span>
          <span class="ts-step-lbl">${esc(lbl)}</span>
        </div>`;
      }).join('')}
    </div>`;
  }

  // Developer-Standard Multi-Step Interactive Wizard (Top Stepper + Skip / Back / Next / Finish)
  function openStepWizard({ id = 'tsStepWizard', title = 'လမ်းညွှန်', steps = [], skippable = true, finishLabel = 'စတင်မည်', onFinish = null, onSkip = null } = {}) {
    if (!steps.length) return;
    document.getElementById(id)?.remove();
    let idx = 0;
    const ov = document.createElement('div');
    ov.id = id;
    ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:460px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
        <strong style="font-size:15px;color:#FFFFFF;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(title)}</strong>
        <button type="button" id="${id}_x" class="ts-btn ts-btn-sm" style="min-width:34px;padding:0;" aria-label="Close">✕</button>
      </div>
      <div id="${id}_body"></div>
    </div>`;
    document.body.appendChild(ov);

    const close = (skipped = false) => {
      ov.remove();
      if (skipped && typeof onSkip === 'function') onSkip();
    };
    ov.querySelector(`#${id}_x`).onclick = () => close(true);

    const draw = () => {
      const cur = steps[idx];
      const isFirst = idx === 0;
      const isLast = idx === steps.length - 1;
      const body = ov.querySelector(`#${id}_body`);
      const stepperHtml = renderStepper(steps.map((s) => s.shortLabel || s.title), idx + 1);
      const bulletsHtml = Array.isArray(cur.bullets) && cur.bullets.length
        ? `<ul class="ts-wizard-bullets">${cur.bullets.map((b) => `<li>${STATUS_ICONS.success}<span>${esc(b)}</span></li>`).join('')}</ul>`
        : '';

      body.innerHTML = `${stepperHtml}
        <div class="ts-wizard-stage">
          <div class="ts-wizard-hero">
            <span class="ts-wizard-ico ${esc(cur.tone || '')}">${cur.icon || STATUS_ICONS.info}</span>
            <div style="min-width:0;flex:1;">
              <strong style="display:block;font-size:15px;color:#FFFFFF;">${esc(cur.title)}</strong>
              ${cur.subtitle ? `<small style="display:block;font-size:12px;color:#94A3B8;margin-top:2px;">${esc(cur.subtitle)}</small>` : ''}
            </div>
          </div>
          ${cur.bodyHtml ? cur.bodyHtml : (cur.desc ? `<div style="font-size:12.5px;color:#CBD5E1;line-height:1.55;">${esc(cur.desc)}</div>` : '')}
          ${bulletsHtml}
        </div>
        <div class="ts-wizard-foot">
          ${skippable && !isLast ? `<button type="button" id="${id}_skip" class="ts-btn ts-btn-ghost ts-btn-sm">ကျော်မည်</button>` : '<span></span>'}
          <div class="ts-wizard-foot-right">
            ${!isFirst ? `<button type="button" id="${id}_back" class="ts-btn ts-btn-sm">နောက်သို့</button>` : ''}
            <button type="button" id="${id}_next" class="ts-btn ${isLast ? 'ts-btn-success' : 'ts-btn-primary'} ts-btn-sm">${esc(isLast ? (cur.nextLabel || finishLabel) : (cur.nextLabel || 'ရှေ့ဆက်မည်'))}</button>
          </div>
        </div>`;

      if (typeof cur.onMount === 'function') cur.onMount(body);
      body.querySelector(`#${id}_skip`)?.addEventListener('click', () => close(true));
      body.querySelector(`#${id}_back`)?.addEventListener('click', () => { idx = Math.max(0, idx - 1); draw(); });
      body.querySelector(`#${id}_next`)?.addEventListener('click', async () => {
        if (typeof cur.onNext === 'function') {
          const ok = await cur.onNext(body);
          if (ok === false) return;
        }
        if (isLast) {
          ov.remove();
          if (typeof onFinish === 'function') onFinish();
        } else {
          idx += 1;
          draw();
        }
      });
    };
    draw();
  }

  // First-Time Guided Onboarding (Tailored separately for TIVO SHOP vs TIVO STUDIO)
  function openOnboardingTour(force = false) {
    if (isAdmin) return;
    if (!force && isLiveWatchOrBroadcastActive()) return;
    const key = isStudio ? 'tivo_onboard_studio_v4513' : 'tivo_onboard_shop_v4513';
    if (!force && localStorage.getItem(key) === '1') return;

    const markDone = () => localStorage.setItem(key, '1');
    if (isStudio) {
      openStepWizard({
        id: 'tsStudioTour',
        title: 'TIVO STUDIO • စတင်အသုံးပြုနည်း',
        skippable: true,
        finishLabel: 'စတင်အသုံးပြုမည်',
        onSkip: markDone,
        onFinish: () => { markDone(); toast('TIVO STUDIO အသုံးပြုရန် အသင့်ဖြစ်ပါပြီ', 'success'); },
        steps: [
          {
            shortLabel: 'ကင်မရာ/စခရင်',
            title: 'ကင်မရာနှင့် စခရင်ဖမ်းစနစ်',
            subtitle: 'ဖုန်းနှင့် PC ၂ မျိုးလုံး HD တိုက်ရိုက်ထုတ်လွှင့်နိုင်သည်',
            icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
            bullets: [
              'Live မစမီ ကင်မရာ သို့မဟုတ် စခရင်ဖမ်းစနစ်ကို ၁ ချက်တည်း ဖွင့်ပါ',
              '480p မှ 1080p60 အထိ အရည်အသွေး စိတ်ကြိုက်ရွေးချယ်နိုင်သည်',
              'Live စတင်ပြီးသည်နှင့် အနီရောင် Live ရပ်မည် ခလုတ်ဖြင့် အချိန်မရွေး ရပ်နိုင်သည်',
            ],
          },
          {
            shortLabel: 'အကောင့်ချိတ်',
            title: 'TIVO SHOP အကောင့် ချိတ်ဆက်မှု',
            subtitle: 'ကြည့်ရှုသူများ Live မြင်နိုင်ရန်နှင့် လက်ဆောင်ဝင်ငွေထုတ်ရန်',
            tone: 'green',
            icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
            bullets: [
              'TIVO SHOP အကောင့်ချိတ်ဆက်ပြီးပါက ကြည့်ရှုသူများထံ တိုက်ရိုက်ပေါ်မည်',
              'ရရှိသော လက်ဆောင်များကို Wallet မှတစ်ဆင့် ဘဏ်သို့ တိုက်ရိုက်ထုတ်ယူနိုင်သည်',
              'Game ID ထည့်ဖွင့်ထားပါက စိန်/UC လက်ဆောင်များ လက်ခံနိုင်သည်',
            ],
          },
          {
            shortLabel: 'လုံခြုံရေး',
            title: 'Blue Mark နှင့် ဖုန်းလုံခြုံရေး',
            subtitle: 'တရားဝင် အတည်ပြုအမှတ်နှင့် ဖုန်း ၂ လုံး ကာကွယ်မှု',
            tone: 'gold',
            icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
            bullets: [
              'တကယ့်မျက်နှာစကန်စနစ်ဖြင့် ၁ လ အခမဲ့ Blue Mark လျှောက်ထားနိုင်သည်',
              'ဝင်ရောက်ထားသော ဖုန်းမော်ဒယ်နှင့် ဝင်ချိန်အတိအကျကို စစ်ဆေးထွက်ခိုင်းနိုင်သည်',
            ],
          },
        ],
      });
    } else {
      openStepWizard({
        id: 'tsShopTour',
        title: 'TIVO SHOP • စတင်အသုံးပြုနည်း',
        skippable: true,
        finishLabel: 'စတင်အသုံးပြုမည်',
        onSkip: markDone,
        onFinish: () => { markDone(); toast('TIVO SHOP မှ ကြိုဆိုပါသည်', 'success'); },
        steps: [
          {
            shortLabel: 'စတိုး & ငွေဖြည့်',
            title: 'ဂိမ်းငွေဖြည့်နှင့် TIVO Wallet',
            subtitle: 'လုံခြုံမြန်ဆန်သော ငွေပေးချေမှုနှင့် စလစ်စစ်ဆေးမှု',
            icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
            bullets: [
              'MLBB, PUBG, Free Fire စိန်/UC များကို တိုက်ရိုက်ဝယ်ယူနိုင်သည်',
              'KBZPay, WavePay, AYA, CB, uab ဘဏ်များဖြင့် ငွေဖြည့်/ငွေထုတ်နိုင်သည်',
            ],
          },
          {
            shortLabel: 'Live & လက်ဆောင်',
            title: 'တိုက်ရိုက်ကြည့်ရှုခြင်းနှင့် ဟိုက်လိုက်များ',
            subtitle: 'စခရင်ထောက် အသဲပေး၊ လက်ဆောင်နှင့် YouTube ပုံစံ ဗီဒီယိုများ',
            tone: 'green',
            icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>',
            bullets: [
              'Live ကြည့်ရင်း စခရင်ထောက်၍ အသဲပေးခြင်းနှင့် လက်ဆောင်ပေးပို့နိုင်သည်',
              'Creator များတင်သော ဟိုက်လိုက်ဗီဒီယိုများကို ကြည့်ရှု/စောင့်ကြည့်နိုင်သည်',
            ],
          },
          {
            shortLabel: 'Blue Mark & လုံခြုံရေး',
            title: 'အကောင့်လုံခြုံရေးနှင့် Blue Mark',
            subtitle: 'ဖုန်း ၂ လုံး ကာကွယ်မှုနှင့် ၁ လ အခမဲ့ တရားဝင် Blue Mark',
            tone: 'gold',
            icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
            bullets: [
              'အခြားဖုန်းမှ ဝင်ရောက်ပါက မူလဖုန်းသို့ ချက်ချင်းသတိပေး အတည်ပြုခိုင်းမည်',
              'ပရိုဖိုင်မှတစ်ဆင့် တကယ့်မျက်နှာစကန်ဖြင့် ၁ လ အခမဲ့ Blue Mark လျှောက်နိုင်သည်',
            ],
          },
        ],
      });
    }
  }

  // Runtime Anti-"Admin" Copy Sanitizer for Shop & Studio (Zero internal jargon in customer UI!)
  function sanitizeVisibleAdminWords() {
    if (isAdmin) return;
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const val = node.nodeValue;
        if (!val || !/\badmin\b|အက်ဒမင်/i.test(val)) continue;
        const p = node.parentElement;
        if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE') continue;
        node.nodeValue = val
          .replace(/Admin\s*သို့မဟုတ်\s*Creator/gi, 'Creator')
          .replace(/Admin\s*စစ်ဆေး/gi, 'စစ်ဆေးရေးအဖွဲ့ စစ်ဆေး')
          .replace(/Admin\s*ထံ/gi, 'TIVO ဝန်ဆောင်မှုထံ')
          .replace(/Admin\s*မှ/gi, 'စစ်ဆေးရေးအဖွဲ့မှ')
          .replace(/Admin\s*အတည်ပြု/gi, 'တရားဝင် အတည်ပြု')
          .replace(/\bAdmin\b|အက်ဒမင်/gi, 'စစ်ဆေးရေးအဖွဲ့');
      }
    } catch (_) {}
  }

  // Real Browser TTS Voice Announcer (Supports Myanmar / English fallback smoothly)
  function speakGiftVoice(text) {
    try {
      if (!text || typeof window.speechSynthesis === 'undefined') return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      const voices = window.speechSynthesis.getVoices() || [];
      const myV = voices.find((v) => /my|burm/i.test(v.lang)) || voices.find((v) => /en/i.test(v.lang));
      if (myV) u.voice = myV;
      u.lang = myV?.lang || 'my-MM';
      u.rate = 0.96;
      u.pitch = 1.04;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  // Persistent Device Fingerprint + Real Model Hint (navigator.userAgentData when supported)
  
  function getLang() {
    const raw = String(localStorage.getItem('tivo_lang') || localStorage.getItem('tcg_lang') || localStorage.getItem('studio_lang') || document.documentElement.lang || 'my').toLowerCase();
    if (raw.startsWith('en')) return 'en';
    if (raw.startsWith('zh')) return 'zh';
    if (raw.startsWith('th')) return 'th';
    return 'my';
  }
  const I18N = {
    my: {
      devicesTitle: 'ဝင်ရောက်ထားသော ဖုန်း/စက်များ',
      devicesSubOk: 'ဖုန်းအမျိုးအစားနှင့် ဝင်ရောက်ချိန် ကြည့်ရန်',
      devicesSubWarn: 'သတိပေးချက်: ဖုန်း ၂ လုံးနှင့်အထက် ဝင်နေသည်',
      currentPhone: 'လက်ရှိဖုန်း',
      otherDevice: 'အခြားစက်',
      trusted: 'အတည်ပြုပြီး',
      firstLogin: 'စတင်ဝင်ချိန်',
      lastActive: 'နောက်ဆုံးအသုံးပြုချိန်',
      kickOthers: 'အခြားစက်အားလုံး ထွက်ခိုင်းမည်',
      freeOneMonth: '1 လ အခမဲ့',
      verified: 'Verified',
      pending: 'စစ်ဆေးနေဆဲ',
      download: 'ဒေါင်းလုဒ်',
      updateNow: 'အပ်ဒိတ်လုပ်မည်',
      close: 'ပိတ်မည်',
      pickFile: 'ပုံဖိုင် ရွေးမည်',
      pickVideo: 'ဗီဒီယို ရွေးမည်',
      picked: 'ရွေးပြီး ✓',
      choose: 'ရွေးမည်',
      logoutDevice: 'ထွက်ခိုင်းမည်',
      goLive: 'Live စတင်မည်',
      endStream: 'Live ရပ်မည်',
      navLive: 'တိုက်ရိုက်',
      navSources: 'ကင်မရာ/စခရင်',
      navMatch: 'ပြိုင်ပွဲ',
      navProfile: 'ပရိုဖိုင်',
      stSecTools: 'ဖန်တီးသူ ကိရိယာနှင့် ဝင်ငွေ',
      stSecAccount: 'အကောင့်နှင့် လုံခြုံရေး',
      stGiftEx: 'လက်ဆောင်လဲလှယ် & ဘဏ်ငွေထုတ်',
      stVideos: 'ဗီဒီယိုနှင့် ဟိုက်လိုက်များ',
      stVideosSub: 'Live ပြန်ကြည့်ခြင်းနှင့် ဗီဒီယိုတင်ရန်',
      stFollowers: 'စောင့်ကြည့်သူများ',
      stFollowersSub: 'စောင့်ကြည့်သူစာရင်း စီမံရန်',
      stLinkShop: 'TIVO SHOP အကောင့် ချိတ်ဆက်ရန်',
      stBlueMark: 'တရားဝင် Blue Mark',
      stEditProf: 'ပရိုဖိုင် ပြင်ဆင်ရန်',
      stEditProfSub: 'Channel အမည်၊ ဖုန်း၊ ဂိမ်း ID',
      stLang: 'ဘာသာစကား',
      stUpdate: 'အပ်ဒိတ် စစ်ဆေးရန်',
      stUpdateSub: 'ဗာရှင်းအသစ် စစ်ဆေးရန်',
      stApk: 'TIVO STUDIO ဒေါင်းလုဒ်',
      stApkSub: 'Android APK ဒေါင်းလုဒ်ရယူရန်',
      stAbout: 'TIVO STUDIO အကြောင်း',
      stHelp: 'အကူအညီနှင့် ဆက်သွယ်ရန်',
      stHelpSub: 'လမ်းညွှန်နှင့် ဝန်ဆောင်မှု',
      stPw: 'စကားဝှက် ပြောင်းရန်',
      stPwSub: 'အကောင့်လုံခြုံရေး စကားဝှက်',
      stSignOut: 'အကောင့်မှ ထွက်မည်',
      stSignOutSub: 'TIVO STUDIO မှ ထွက်ခွာရန်',
      statHearts: 'အသဲများ',
      statFollowers: 'စောင့်ကြည့်သူ',
      statFollowing: 'စောင့်ကြည့်နေ',
      statVideos: 'ဗီဒီယိုများ',
    },
    en: {
      devicesTitle: 'Logged-in Devices',
      devicesSubOk: 'View phone models & exact login times',
      devicesSubWarn: 'Alert: 2+ devices logged in',
      currentPhone: 'This Device',
      otherDevice: 'Other Device',
      trusted: 'Trusted',
      firstLogin: 'First Login',
      lastActive: 'Last Active',
      kickOthers: 'Sign Out Other Devices',
      freeOneMonth: '1-Month Free',
      verified: 'Verified',
      pending: 'Pending',
      download: 'Download',
      updateNow: 'Update Now',
      close: 'Close',
      pickFile: 'Select Image',
      pickVideo: 'Select Video',
      picked: 'Selected ✓',
      choose: 'Choose',
      logoutDevice: 'Log Out',
      goLive: 'GO LIVE',
      endStream: 'END STREAM',
      navLive: 'Live',
      navSources: 'Sources',
      navMatch: 'Match',
      navProfile: 'Profile',
      stSecTools: 'CREATOR TOOLS & EARNINGS',
      stSecAccount: 'ACCOUNT & SECURITY',
      stGiftEx: 'Gift Exchange & Bank Cashout',
      stVideos: 'Videos & Highlights',
      stVideosSub: 'Post-Live Replay & Upload',
      stFollowers: 'Followers & Follow Back',
      stFollowersSub: 'Manage your community',
      stLinkShop: 'TIVO SHOP Account Link',
      stBlueMark: 'Blue Mark Verification',
      stEditProf: 'Edit Profile & Bio',
      stEditProfSub: 'Channel name, phone, game ID',
      stLang: 'Language',
      stUpdate: 'Check for Updates',
      stUpdateSub: 'Check latest version',
      stApk: 'Download TIVO STUDIO',
      stApkSub: 'Get official Android APK',
      stAbout: 'About TIVO STUDIO',
      stHelp: 'Help & Support',
      stHelpSub: 'Guide & Customer Support',
      stPw: 'Change Password',
      stPwSub: 'Update account password',
      stSignOut: 'Sign Out',
      stSignOutSub: 'Sign out from TIVO STUDIO',
      statHearts: 'Video Hearts',
      statFollowers: 'Followers',
      statFollowing: 'Following',
      statVideos: 'Videos',
    },
    zh: {
      devicesTitle: '已登录设备',
      devicesSubOk: '查看设备型号和登录时间',
      devicesSubWarn: '警告：检测到 2 台以上设备登录',
      currentPhone: '当前设备',
      otherDevice: '其他设备',
      trusted: '已验证',
      firstLogin: '首次登录',
      lastActive: '最后活跃',
      kickOthers: '退出其他设备',
      freeOneMonth: '免费 1 个月',
      verified: '已认证',
      pending: '审核中',
      download: '下载',
      updateNow: '立即更新',
      close: '关闭',
      pickFile: '选择图片',
      pickVideo: '选择视频',
      picked: '已选择 ✓',
      choose: '选择',
      logoutDevice: '退出设备',
      goLive: '开始直播',
      endStream: '结束直播',
      navLive: '直播',
      navSources: '画面源',
      navMatch: '赛事',
      navProfile: '我的',
      stSecTools: '创作者工具与收益',
      stSecAccount: '账号与安全',
      stGiftEx: '礼物兑换与提现',
      stVideos: '视频与精彩回放',
      stVideosSub: '上传与管理视频',
      stFollowers: '粉丝管理',
      stFollowersSub: '查看与回关粉丝',
      stLinkShop: '绑定 TIVO SHOP 账号',
      stBlueMark: '官方蓝标认证',
      stEditProf: '编辑资料',
      stEditProfSub: '频道名称、手机、游戏 ID',
      stLang: '语言设置',
      stUpdate: '检查更新',
      stUpdateSub: '检查最新版本',
      stApk: '下载 TIVO STUDIO',
      stApkSub: '下载官方 Android APK',
      stAbout: '关于 TIVO STUDIO',
      stHelp: '帮助与客服',
      stHelpSub: '使用指南与客服支持',
      stPw: '修改密码',
      stPwSub: '更新账号安全密码',
      stSignOut: '退出登录',
      stSignOutSub: '退出当前账号',
      statHearts: '获赞',
      statFollowers: '粉丝',
      statFollowing: '关注',
      statVideos: '视频',
    },
    th: {
      devicesTitle: 'อุปกรณ์ที่เข้าสู่ระบบ',
      devicesSubOk: 'ดูรุ่นอุปกรณ์และเวลาเข้าสู่ระบบ',
      devicesSubWarn: 'แจ้งเตือน: เข้าสู่ระบบมากกว่า 2 เครื่อง',
      currentPhone: 'เครื่องนี้',
      otherDevice: 'เครื่องอื่น',
      trusted: 'ยืนยันแล้ว',
      firstLogin: 'เข้าครั้งแรก',
      lastActive: 'ใช้งานล่าสุด',
      kickOthers: 'ออกจากระบบเครื่องอื่น',
      freeOneMonth: 'ฟรี 1 เดือน',
      verified: 'ยืนยันแล้ว',
      pending: 'รอตรวจสอบ',
      download: 'ดาวน์โหลด',
      updateNow: 'อัปเดตตอนนี้',
      close: 'ปิด',
      pickFile: 'เลือกรูปภาพ',
      pickVideo: 'เลือกวิดีโอ',
      picked: 'เลือกแล้ว ✓',
      choose: 'เลือก',
      logoutDevice: 'ออกจากระบบ',
      goLive: 'เริ่มไลฟ์',
      endStream: 'หยุดไลฟ์',
      navLive: 'ไลฟ์',
      navSources: 'กล้อง/จอ',
      navMatch: 'การแข่ง',
      navProfile: 'โปรไฟล์',
      stSecTools: 'เครื่องมือครีเอเตอร์และรายได้',
      stSecAccount: 'บัญชีและความปลอดภัย',
      stGiftEx: 'แลกของขวัญและถอนเงิน',
      stVideos: 'วิดีโอและไฮไลท์',
      stVideosSub: 'อัปโหลดและจัดการวิดีโอ',
      stFollowers: 'ผู้ติดตาม',
      stFollowersSub: 'จัดการชุมชนผู้ติดตาม',
      stLinkShop: 'เชื่อมต่อบัญชี TIVO SHOP',
      stBlueMark: 'ยืนยันตัวตน Blue Mark',
      stEditProf: 'แก้ไขโปรไฟล์',
      stEditProfSub: 'ชื่อช่อง, เบอร์โทร, Game ID',
      stLang: 'ภาษา',
      stUpdate: 'ตรวจสอบอัปเดต',
      stUpdateSub: 'ตรวจสอบเวอร์ชันล่าสุด',
      stApk: 'ดาวน์โหลด TIVO STUDIO',
      stApkSub: 'ดาวน์โหลดไฟล์ Android APK',
      stAbout: 'เกี่ยวกับ TIVO STUDIO',
      stHelp: 'ช่วยเหลือและติดต่อ',
      stHelpSub: 'คู่มือและฝ่ายบริการลูกค้า',
      stPw: 'เปลี่ยนรหัสผ่าน',
      stPwSub: 'ตั้งค่ารหัสผ่านใหม่',
      stSignOut: 'ออกจากระบบ',
      stSignOutSub: 'ออกจากบัญชี TIVO STUDIO',
      statHearts: 'ถูกใจ',
      statFollowers: 'ผู้ติดตาม',
      statFollowing: 'กำลังติดตาม',
      statVideos: 'วิดีโอ',
    },
  };
  const tr = (k) => (I18N[getLang()]?.[k] || I18N.my[k] || k);

  function fmtDateTimeSec(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} • ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  // Dedicated Separate Screen for Logged-in Phone Models & Exact Date/Time (Sec)
  function openDevicesModal(devices = [], twoDeviceWarning = false, onAfterKick = null) {
    document.getElementById('tsDevicesScreen')?.remove();
    const list = Array.isArray(devices) ? devices : [];
    const curId = getDeviceId();
    const ov = document.createElement('div');
    ov.id = 'tsDevicesScreen';
    ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:480px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="ts-ico-box ${twoDeviceWarning ? 'red' : ''}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg></span>
          <div>
            <strong style="display:block;font-size:15px;">${esc(tr('devicesTitle'))} (${list.length})</strong>
            <small style="color:${twoDeviceWarning ? '#FCA5A5' : '#94A3B8'};font-size:11.5px;">${esc(twoDeviceWarning ? tr('devicesSubWarn') : tr('devicesSubOk'))}</small>
          </div>
        </div>
        <button type="button" id="tsDvX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <div style="max-height:58dvh;overflow-y:auto;">
        ${list.length ? list.map((dv) => {
          const isCur = Boolean(dv.isCurrent || dv.deviceId === curId);
          return `<div class="ts-dev-item ${isCur ? 'current' : ''}" data-dev-row="${esc(dv.deviceId)}">
            <div class="ts-dev-item-head">
              <div style="min-width:0;flex:1;">
                <strong style="display:block;font-size:14.5px;color:#FFFFFF;">${esc(dv.model || 'Mobile Device')}</strong>
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">
                  ${isCur ? `<span class="ts-pill ts-pill-green">${esc(tr('currentPhone'))}</span>` : `<span class="ts-pill ts-pill-red">${esc(tr('otherDevice'))}</span>`}
                  ${dv.verified ? `<span class="ts-pill">${esc(tr('trusted'))}</span>` : ''}
                  ${dv.loginProvider ? `<span class="ts-pill">${esc(dv.loginProvider)}</span>` : ''}
                </div>
              </div>
              ${!isCur ? `<button type="button" class="ts-dev-kick-one" data-kick-id="${esc(dv.deviceId)}">${esc(tr('logoutDevice'))}</button>` : ''}
            </div>
            <div style="font-size:12px;color:#94A3B8;margin-top:6px;">${esc(dv.os || '-')} • ${esc(dv.browser || '-')} • ${esc(dv.country || '-')}${dv.screen ? ` • ${esc(dv.screen)}` : ''}</div>
            <div class="ts-dev-meta-grid">
              <div><small>${esc(tr('firstLogin'))}</small><strong>${esc(fmtDateTimeSec(dv.firstSeen))}</strong></div>
              <div><small>${esc(tr('lastActive'))}</small><strong>${esc(fmtDateTimeSec(dv.lastSeen))}</strong></div>
            </div>
          </div>`;
        }).join('') : '<div class="ts-card" style="text-align:center;color:#94A3B8;">လက်ရှိဖုန်း စာရင်းသွင်းနေဆဲ...</div>'}
      </div>
      ${list.length >= 2 ? `<button type="button" id="tsDvKickAll" class="ts-btn ts-btn-danger ts-btn-block" style="margin-top:10px;">${esc(tr('kickOthers'))}</button>` : ''}
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsDvX').onclick = () => ov.remove();
    ov.querySelectorAll('[data-kick-id]').forEach((kb) => {
      kb.onclick = async () => {
        kb.disabled = true;
        const r = await (await fetch(api('/api/suite/device/logout-one'), {
          method: 'POST', headers: authHdr(), credentials: 'include',
          body: JSON.stringify({ targetDeviceId: kb.dataset.kickId }),
        })).json();
        toast(r.message || 'ထွက်ခိုင်းပြီးပါပြီ', r.ok);
        if (r.ok) {
          ov.querySelector(`[data-dev-row="${CSS.escape(kb.dataset.kickId)}"]`)?.remove();
          if (typeof onAfterKick === 'function') setTimeout(onAfterKick, 400);
        } else {
          kb.disabled = false;
        }
      };
    });
    ov.querySelector('#tsDvKickAll')?.addEventListener('click', async () => {
      const r = await (await fetch(api('/api/suite/device/logout-others'), {
        method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify({ deviceId: curId }),
      })).json();
      toast(r.message || 'ထွက်ခိုင်းပြီးပါပြီ', r.ok);
      ov.remove();
      if (typeof onAfterKick === 'function') onAfterKick();
    });
  }

  function getDeviceId() {
    let id = localStorage.getItem('tivo_device_uid');
    if (!id) {
      id = 'DEV-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('tivo_device_uid', id);
    }
    return id;
  }

  async function detectModelHint() {
    try {
      if (navigator.userAgentData?.getHighEntropyValues) {
        const hv = await navigator.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion']);
        if (hv?.model) return `${hv.model} (${hv.platform || ''})`.trim();
      }
    } catch (_) {}
    return '';
  }

  
  
  let currentActorId = '';

  function showPrimaryLoginApprovalModal(reqDev) {
    if (!reqDev || !reqDev.deviceId || reqDev.deviceId === getDeviceId()) return;
    if (document.getElementById('tsPrimaryApproveModal')) return;
    playNotifChime();
    const ov = document.createElement('div');
    ov.id = 'tsPrimaryApproveModal';
    ov.className = 'ts-modal-ov';
    ov.style.zIndex = '11300';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:440px;border-color:rgba(245,158,11,0.72);">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
        <span class="ts-ico-box gold"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>
        <div style="min-width:0;flex:1;">
          <strong style="display:block;font-size:15px;color:#FDE047;">သင်ကိုယ်တိုင် ဝင်ရောက်တာ ဟုတ်ပါသလား?</strong>
          <small style="color:#CBD5E1;font-size:11.5px;">${esc(reqDev.loginProvider || 'Google / Gmail')} • ${esc(reqDev.email || '')}</small>
        </div>
      </div>
      <div class="ts-dev-item" style="border-color:rgba(245,158,11,0.45);">
        <strong style="display:block;font-size:14.5px;color:#FFFFFF;">${esc(reqDev.model || 'Unknown Device')}</strong>
        <div style="font-size:12px;color:#94A3B8;margin-top:3px;">${esc(reqDev.os || '-')} • ${esc(reqDev.browser || '-')} • ${esc(reqDev.country || '-')}${reqDev.screen ? ` • ${esc(reqDev.screen)}` : ''}</div>
        <div style="font-size:11.5px;color:#7DD3FC;margin-top:6px;">ဝင်ရောက်ချိန်: <strong>${esc(fmtDateTimeSec(reqDev.firstSeen || new Date().toISOString()))}</strong></div>
      </div>
      <div style="font-size:12px;color:#CBD5E1;line-height:1.5;margin-bottom:12px;">
        သင်ကိုယ်တိုင် အခြားဖုန်းတစ်လုံးမှ ဝင်ရောက်နေခြင်းဖြစ်ပါက <strong>ဟုတ်ပါသည်</strong> ကိုနှိပ်ပါ။ မသိသောသူ ဝင်နေခြင်းဖြစ်ပါက <strong>မဟုတ်ပါ</strong> နှိပ်၍ ချက်ချင်းပိတ်ပင်နိုင်ပါသည်။
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" id="tsPaDeny" class="ts-btn ts-btn-danger">မဟုတ်ပါ (ပိတ်မည်)</button>
        <button type="button" id="tsPaAllow" class="ts-btn ts-btn-success">ဟုတ်ပါသည် (ခွင့်ပြု)</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    const decide = async (approve) => {
      ov.querySelector('#tsPaDeny').disabled = true;
      ov.querySelector('#tsPaAllow').disabled = true;
      try {
        const r = await (await fetch(api('/api/suite/device/primary-decision'), {
          method: 'POST', headers: authHdr(), credentials: 'include',
          body: JSON.stringify({ targetDeviceId: reqDev.deviceId, approve }),
        })).json();
        toast(r.message || (approve ? 'ခွင့်ပြုလိုက်ပါပြီ' : 'ပိတ်ပင်လိုက်ပါပြီ'), approve);
      } catch (_) {}
      ov.remove();
    };
    ov.querySelector('#tsPaAllow').onclick = () => decide(true);
    ov.querySelector('#tsPaDeny').onclick = () => decide(false);
  }

  
  function forceLogoutToLogin(reasonMsg) {
    try {
      const clearKeys = isStudio
        ? ['tivo_studio_token', 'studio_token', 'tivo_creator_token', 'tivo_studio_user']
        : ['tivo_token', 'tcg_token', 'tcg_user_token', 'tcg_auth_token', 'tivo_user_token', 'tivo_auth_token', 'tivo_session_token', 'tcg_session_token', 'auth_token', 'user_token', 'token', 'tivo_auth', 'tcg_auth', 'tivo_user', 'tcg_user'];
      clearKeys.forEach((k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); });
      sessionStorage.removeItem('ts_hb_sent_login');
    } catch (_) {}
    toast(reasonMsg || 'လုံခြုံရေးအရ အကောင့်မှ ထွက်ခိုင်းလိုက်ပါပြီ — ပြန်လည်ဝင်ရောက်ပါ', false);
    setTimeout(() => {
      if (isStudio) {
        const shEl = document.getElementById('stAppShell'), gtEl = document.getElementById('stAuthGate');
        if (shEl) shEl.style.display = 'none';
        if (gtEl) { gtEl.classList.remove('hidden'); gtEl.style.display = 'block'; }
        location.replace('/studio.html');
      } else {
        location.replace('/auth.html');
      }
    }, 900);
  }

  function showSecondDeviceVerificationModal(primaryDev, hasLocalPassword = true) {
    if (document.getElementById('tsVerifyDevModal')) return;
    const ov = document.createElement('div');
    ov.id = 'tsVerifyDevModal';
    ov.className = 'ts-modal-ov';
    ov.style.zIndex = '11200';
    const pm = primaryDev ? `${esc(primaryDev.model)} (${esc(primaryDev.os)})` : 'မူလဖုန်း';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:430px;border-color:rgba(239,68,68,0.68);">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <span class="ts-ico-box red"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>
        <div>
          <strong style="display:block;font-size:15px;color:#FCA5A5;">ဖုန်းအသစ် လုံခြုံရေး အတည်ပြုရန်</strong>
          <small style="color:#94A3B8;font-size:11.5px;">မူလဖုန်း (${pm}) သို့ သတိပေးချက် ပို့ထားသည်</small>
        </div>
      </div>
      <div class="ts-card" style="font-size:12.5px;color:#CBD5E1;line-height:1.55;">
        မူလဖုန်းမှ <strong>ဟုတ်ပါသည်</strong> နှိပ်၍ ခွင့်ပြုနိုင်သလို၊ ဤဖုန်းမှ <strong>Gmail</strong> နှင့် <strong>${hasLocalPassword ? 'Password' : 'အကောင့် ID'}</strong> ကို ထည့်သွင်းအတည်ပြုပါ။ ခွင့်မပြုပါက Login စခရင်သို့ ပြန်ထွက်သွားပါမည်။
      </div>
      <label class="ts-lbl">အကောင့် Gmail လိပ်စာ *</label>
      <input id="tsVdGmail" type="email" class="ts-input" autocomplete="off" placeholder="Gmail လိပ်စာ"/>
      <label class="ts-lbl">${hasLocalPassword ? 'အကောင့် Password *' : 'အကောင့် ID *'}</label>
      <input id="tsVdPw" type="${hasLocalPassword ? 'password' : 'text'}" class="ts-input" autocomplete="off" placeholder="${hasLocalPassword ? 'Password' : 'အကောင့် ID'}"/>
      <label style="display:flex;align-items:center;gap:8px;margin-top:9px;font-size:12px;color:#E2E8F0;cursor:pointer;">
        <input type="checkbox" id="tsVdKick" checked style="width:16px;height:16px;"/>
        <span>အခြားဖုန်းများမှ အကောင့်ထွက်ခိုင်းမည်</span>
      </label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;">
        <button type="button" id="tsVdOut" class="ts-btn ts-btn-danger">ထွက်မည်</button>
        <button type="button" id="tsVdOk" class="ts-btn ts-btn-primary">အတည်ပြုမည်</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsVdOut').onclick = () => forceLogoutToLogin('အကောင့်မှ ထွက်ခွာပြီးပါပြီ');
    ov.querySelector('#tsVdOk').onclick = async () => {
      const gmail = ov.querySelector('#tsVdGmail').value.trim();
      const password = ov.querySelector('#tsVdPw').value.trim();
      const kick = ov.querySelector('#tsVdKick').checked;
      if (!gmail || !password) return toast('Gmail နှင့် Password အပြည့်အစုံ ထည့်သွင်းပါ', false);
      const btn = ov.querySelector('#tsVdOk'); btn.disabled = true;
      try {
        const r = await (await fetch(api('/api/suite/device/verify'), {
          method: 'POST', headers: authHdr(), credentials: 'include',
          body: JSON.stringify({ deviceId: getDeviceId(), gmail, password, kickOthers: kick }),
        })).json();
        if (r.ok) { toast(r.message || 'အတည်ပြုပြီးပါပြီ'); ov.remove(); }
        else { toast(r.error || 'Gmail သို့မဟုတ် Password မမှန်ပါ', false); btn.disabled = false; }
      } catch (_) { toast('ချိတ်ဆက်မှု အမှား', false); btn.disabled = false; }
    };
  }

  function showTwoDeviceSecurityModal(devices) {
    if (document.getElementById('tsTwoDevModal') || sessionStorage.getItem('ts_2dev_ack') === '1') return;
    const ov = document.createElement('div');
    ov.id = 'tsTwoDevModal';
    ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:440px;border-color:rgba(239,68,68,0.55);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;color:#FCA5A5;">အကောင့်လုံခြုံရေး သတိပေးချက်</strong>
        <button type="button" id="ts2dX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <div class="ts-card" style="font-size:12.5px;color:#E2E8F0;line-height:1.55;">
        သင့်အကောင့်ကို လက်ရှိတွင် <strong>စက် ${devices.length} လုံး</strong> ဖြင့် တစ်ပြိုင်တည်း ဝင်ရောက်အသုံးပြုနေပါသည်။ အကောင့်လုံခြုံရေးအတွက် သင်မသိသော စက်များမှ ချက်ချင်းထွက်ခိုင်းနိုင်ပါသည်။
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
        ${devices.map((d) => `<div style="padding:8px 10px;border-radius:10px;background:#070C17;border:1px solid rgba(148,163,184,0.18);font-size:12px;">
          <div style="display:flex;justify-content:space-between;gap:6px;">
            <strong>${esc(d.model)} (${esc(d.os)})</strong>
            ${d.isCurrent ? '<span class="ts-pill ts-pill-green">လက်ရှိဖုန်း</span>' : '<span class="ts-pill ts-pill-red">အခြားစက်</span>'}
          </div>
          <small style="color:#94A3B8;">${esc(d.browser)} • ${esc(d.country || '-')} • ${new Date(d.lastSeen).toLocaleString()}</small>
        </div>`).join('')}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="ts2dKill" class="ts-btn ts-btn-danger" style="flex:1;">အခြားစက်အားလုံး ထွက်ခိုင်းမည်</button>
        <button type="button" id="ts2dOk" class="ts-btn">နားလည်ပါပြီ</button>
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#ts2dX').onclick = () => { sessionStorage.setItem('ts_2dev_ack', '1'); ov.remove(); };
    ov.querySelector('#ts2dOk').onclick = () => { sessionStorage.setItem('ts_2dev_ack', '1'); ov.remove(); };
    ov.querySelector('#ts2dKill').onclick = async () => {
      const r = await (await fetch(api('/api/suite/device/logout-others'), {
        method: 'POST', headers: authHdr(), body: JSON.stringify({ deviceId: getDeviceId() }),
      })).json();
      toast(r.message || 'အခြားစက်များမှ ထွက်ခိုင်းပြီးပါပြီ', r.ok);
      ov.remove();
    };
  }

  async function sendDeviceHeartbeat() {
    if (isAdmin || !getToken()) return;
    try {
      const modelHint = await detectModelHint();
      const d = await (await fetch(api('/api/suite/device/heartbeat'), {
        method: 'POST', headers: authHdr(), credentials: 'include',
        body: JSON.stringify({ deviceId: getDeviceId(), modelHint, screenHint: `${window.screen?.width || 0}x${window.screen?.height || 0}`, freshLogin: sessionStorage.getItem('ts_hb_sent_login') !== '1' }),
      })).json();
      sessionStorage.setItem('ts_hb_sent_login', '1');
      if (d?.deviceBlocked) {
        forceLogoutToLogin('မူလဖုန်းမှ ဝင်ရောက်ခွင့် မပြုသဖြင့် Login စခရင်သို့ ပြန်ထွက်လိုက်ပါပြီ');
        return;
      }
      if (d?.actorId) currentActorId = String(d.actorId);
      if (Array.isArray(d?.pendingApprovalRequests) && d.pendingApprovalRequests.length) {
        showPrimaryLoginApprovalModal(d.pendingApprovalRequests[0]);
      }
      if (d?.requiresVerification) {
        showSecondDeviceVerificationModal(d.primaryDevice, d.hasLocalPassword !== false);
      } else if (d?.strictTwoDeviceSecurity && d?.multiDeviceDetected && Array.isArray(d.activeDevices)) {
        showTwoDeviceSecurityModal(d.activeDevices);
      }
    } catch (_) {}
  }

  // =========================================================================
  // 3-STEP BLUE MARK VERIFICATION WIZARD (REAL CAMERA FACE SCAN + 1-MO FREE + 1-3 MO PAID)
  // =========================================================================
  async function openBlueMarkWizard() {
    // Let server verify token or session cookie directly so logged-in users are never falsely blocked
    document.getElementById('tsBlueMarkModal')?.remove();
    const ov = document.createElement('div');
    ov.id = 'tsBlueMarkModal';
    ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div style="display:flex;align-items:center;gap:10px;"><span class="ts-bm-crest" style="width:36px;height:36px;border-radius:11px;"><svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.7-1.1 3.2 1.1 3.2-3 1.7-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.7 1.1-3.2-1.1-3.2 3-1.7.9-3.3 3.4.5L12 2zm-1.2 13.4l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z"/></svg></span><div><strong style="display:block;font-size:15px;">တရားဝင် Blue Mark အတည်ပြုစနစ်</strong><small style="color:#7DD3FC;font-size:11px;">1-Month Free Trial • Live Face Scan</small></div></div>
        <button type="button" id="tsBmX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <div id="tsBmBody" style="font-size:13px;color:#CBD5E1;padding:10px 0;">အချက်အလက် စစ်ဆေးနေသည်...</div>
    </div>`;
    document.body.appendChild(ov);

    let camStream = null;
    const stopCam = () => { try { camStream?.getTracks?.().forEach((tr) => tr.stop()); } catch (_) {} camStream = null; };
    const closeAll = () => { stopCam(); ov.remove(); };
    ov.querySelector('#tsBmX').onclick = closeAll;

    try {
      const [stRes, cfgRes] = await Promise.all([
        fetch(api('/api/suite/bluemark/status'), { headers: authHdr(), credentials: 'include', cache: 'no-store' }).then((r) => r.json()),
        fetch(api('/api/suite/public-config'), { cache: 'no-store' }).then((r) => r.json()),
      ]);
      const body = ov.querySelector('#tsBmBody');
      if (!stRes.ok) { body.textContent = stRes.error || 'အချက်အလက် ရယူမရပါ'; return; }
      if (stRes.blueMarkEnabled === false) { body.innerHTML = '<div class="ts-card">Blue Mark လျှောက်ထားမှုစနစ် ယာယီပိတ်ထားပါသည်။</div>'; return; }

      if (stRes.active) {
        const exp = stRes.record?.expiresAt ? new Date(stRes.record.expiresAt).toLocaleDateString() : '-';
        body.innerHTML = `<div class="ts-card" style="border-color:rgba(16,185,129,0.5);background:rgba(16,185,129,0.12);">
          <strong style="color:#6EE7B7;display:block;font-size:14.5px;">သင့်အကောင့်သည် တရားဝင် Blue Mark ရရှိထားပြီးဖြစ်ပါသည်</strong>
          <div style="font-size:12.5px;color:#E2E8F0;margin-top:6px;">သက်တမ်းကုန်ဆုံးရက်: <strong>${esc(exp)}</strong></div>
          <div style="font-size:12px;color:#94A3B8;margin-top:6px;">အကောင့်တစ်ခုလျှင် Blue Mark တစ်ခုသာ ရရှိမည်ဖြစ်ပြီး သက်တမ်းကုန်ဆုံးပြီးမှသာ ၁ လ မှ ၃ လ အထိ ထပ်မံသက်တမ်းတိုးနိုင်ပါမည်။</div>
        </div>`;
        return;
      }

      if (stRes.pendingApp) {
        body.innerHTML = `<div class="ts-card" style="border-color:rgba(56,189,248,0.5);">
          <strong style="color:#38BDF8;display:block;font-size:14px;">လျှောက်လွှာ စစ်ဆေးနေဆဲဖြစ်ပါသည်</strong>
          <div style="font-size:12.5px;color:#CBD5E1;margin-top:6px;line-height:1.55;">သင့် Blue Mark လျှောက်လွှာ (${esc(stRes.pendingApp.id)}) ကို လက်ခံရရှိထားပြီး ၃ ရက်အတွင်း စစ်ဆေးအကြောင်းပြန်ပေးပါမည်။</div>
        </div>`;
        return;
      }

      const banks = cfgRes?.banks || [];
      const form = { fullName: '', age: '', phone: '', gmail: '', securityPin: '', facePhotoBase64: '', faceLivenessScore: 0, faceSharpnessScore: 0, isFreeTrial: Boolean(stRes.trialEligible), planMonths: 1, paymentMethod: 'bank', bankName: banks[0]?.name || 'KBZPay', txId: '', slipBase64: '' };
      let step = 1;

      const renderStep = () => {
        stopCam();
        const stepBar = renderStepper(['ကိုယ်ရေးအချက်', 'မျက်နှာစကန်', 'သက်တမ်းအတည်ပြု'], step);

        if (step === 1) {
          body.innerHTML = `${stepBar}
            <div class="ts-card" style="font-size:12px;color:#CBD5E1;">
              တရားဝင် Blue Mark ရရှိခြင်းဖြင့် သင့်အကောင့်လုံခြုံရေးကို ပိုမိုမြှင့်တင်ပေးမည်ဖြစ်ပြီး အကောင့်တစ်ခုလျှင် တစ်ခုသာ လျှောက်ထားနိုင်ပါသည်။
            </div>
            <label class="ts-lbl">အမည်အပြည့်အစုံ *</label>
            <input id="bmName" class="ts-input" value="${esc(form.fullName)}" placeholder="အမည်အပြည့်အစုံ"/>
            <div class="ts-grid-2">
              <div><label class="ts-lbl">အသက် (${stRes.minAge}+) *</label><input id="bmAge" type="number" class="ts-input" value="${esc(form.age)}" placeholder="အသက်"/></div>
              <div><label class="ts-lbl">ဖုန်းနံပါတ် *</label><input id="bmPhone" class="ts-input" value="${esc(form.phone)}" placeholder="ဖုန်းနံပါတ်"/></div>
            </div>
            <label class="ts-lbl">Gmail လိပ်စာ *</label>
            <input id="bmGmail" type="email" class="ts-input" value="${esc(form.gmail)}" placeholder="Gmail လိပ်စာ"/>
            <label class="ts-lbl">အကောင့်လုံခြုံရေး PIN (ဂဏန်း ၆ လုံး) *</label>
            <input id="bmPin" type="password" maxlength="6" class="ts-input" value="${esc(form.securityPin)}" placeholder="လုံခြုံရေး PIN (ဂဏန်း ၆ လုံး)"/>
            <div id="bmValMsg" class="ts-field-msg is-hint">အချက်အလက်အားလုံး အမှန်ဖြည့်ပြီး ရှေ့ဆက်မည် နှိပ်ပါ</div>
            <div class="ts-wizard-foot" style="margin-top:12px;">
              <button type="button" id="bmCancel1" class="ts-btn ts-btn-ghost ts-btn-sm">ပိတ်မည်</button>
              <button type="button" id="bmNext1" class="ts-btn ts-btn-primary">ရှေ့ဆက်မည်</button>
            </div>`;
          body.querySelector('#bmCancel1').onclick = closeAll;
          const setFieldState = (id, ok) => {
            const el = body.querySelector(id);
            if (!el) return;
            el.classList.toggle('is-valid', ok);
            el.classList.toggle('is-invalid', !ok);
          };
          const validateS1 = (showToast = false) => {
            form.fullName = body.querySelector('#bmName').value.trim();
            form.age = body.querySelector('#bmAge').value.trim();
            form.phone = body.querySelector('#bmPhone').value.trim();
            form.gmail = body.querySelector('#bmGmail').value.trim();
            form.securityPin = body.querySelector('#bmPin').value.trim();
            const minA = Number(stRes.minAge || 16);
            const okName = form.fullName.length >= 2;
            const okAge = Number(form.age) >= minA && Number(form.age) <= 100;
            const okPhone = form.phone.length >= 7;
            const okMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.gmail);
            const okPin = /^\d{6}$/.test(form.securityPin);
            setFieldState('#bmName', okName);
            setFieldState('#bmAge', okAge);
            setFieldState('#bmPhone', okPhone);
            setFieldState('#bmGmail', okMail);
            setFieldState('#bmPin', okPin);
            const msgEl = body.querySelector('#bmValMsg');
            const err = !okName ? 'အမည်အပြည့်အစုံ ထည့်သွင်းပါ'
              : !okAge ? `အသက် ${minA} နှစ်နှင့်အထက် ဖြစ်ရပါမည်`
              : !okPhone ? 'ဖုန်းနံပါတ် အမှန်ထည့်သွင်းပါ'
              : !okMail ? 'Gmail လိပ်စာ ပုံစံမမှန်ပါ'
              : !okPin ? 'လုံခြုံရေး PIN ဂဏန်း ၆ လုံး ထည့်သွင်းပါ' : '';
            if (err) {
              if (msgEl) { msgEl.className = 'ts-field-msg is-invalid'; msgEl.textContent = err; }
              if (showToast) toast(err, 'error');
              return false;
            }
            if (msgEl) { msgEl.className = 'ts-field-msg is-valid'; msgEl.textContent = 'အချက်အလက်အားလုံး မှန်ကန်ပါပြီ ✓'; }
            return true;
          };
          ['#bmName', '#bmAge', '#bmPhone', '#bmGmail', '#bmPin'].forEach((sel) => {
            body.querySelector(sel)?.addEventListener('blur', () => validateS1(false));
          });
          body.querySelector('#bmNext1').onclick = () => {
            if (!validateS1(true)) return;
            step = 2; renderStep();
          };
        } else if (step === 2) {
          body.innerHTML = `${stepBar}
            <div class="ts-card" style="text-align:center;">
              <strong style="display:block;font-size:13.5px;color:#38BDF8;">တကယ့်ကင်မရာဖြင့် မျက်နှာစကန်ဖတ်ခြင်း (Live Face Scan)</strong>
              <small id="bmScanHint" style="display:block;color:#CBD5E1;margin-top:4px;">ကင်မရာဖွင့်ပြီး စက်ဝိုင်းအတွင်း မျက်နှာတည့်တည့်ကြည့်၍ ဘယ်/ညာ အနည်းငယ်လှည့်ပေးပါ။</small>
              <div id="bmRing" class="ts-face-ring">
                <video id="bmVid" autoplay playsinline muted></video>
                <div class="ts-face-guide"></div>
              </div>
              <div id="bmScanBarWrap" style="margin:6px auto 8px;max-width:280px;">
                <div class="ts-prog-track"><div id="bmScanFill" class="ts-prog-fill" style="width:0%;"></div></div>
                <div id="bmProgTxt" style="font-size:12px;color:#FBBF24;font-weight:700;margin-top:6px;">ကင်မရာ မဖွင့်ရသေးပါ (0%)</div>
              </div>
              <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                <button type="button" id="bmStartCam" class="ts-btn ts-btn-primary">ကင်မရာဖွင့်၍ စကန်စမည်</button>
                <button type="button" id="bmBack1" class="ts-btn">နောက်ပြန်</button>
              </div>
            </div>`;
          body.querySelector('#bmBack1').onclick = () => { step = 1; renderStep(); };
          body.querySelector('#bmStartCam').onclick = async () => {
            const btn = body.querySelector('#bmStartCam');
            const vid = body.querySelector('#bmVid');
            const hint = body.querySelector('#bmScanHint');
            const prog = body.querySelector('#bmProgTxt');
            btn.disabled = true;
            try {
              camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
              vid.srcObject = camStream;
              await vid.play();
              const cv = document.createElement('canvas'); cv.width = 160; cv.height = 120;
              const cx = cv.getContext('2d', { willReadFrequently: true });
              let prevFrame = null, motionHits = 0, sharpSum = 0, ticks = 0;

              prog.textContent = 'အဆင့် ၁/၃ — မျက်နှာတည့်တည့် ကြည့်နေပါ...';
              const iv = setInterval(() => {
                if (!camStream || vid.readyState < 2) return;
                cx.drawImage(vid, 0, 0, 160, 120);
                const img = cx.getImageData(0, 0, 160, 120).data;
                // Compute brightness & edge sharpness in center face region
                let lum = 0, edges = 0, cnt = 0;
                for (let y = 24; y < 96; y += 2) {
                  for (let x = 40; x < 120; x += 2) {
                    const p = (y * 160 + x) * 4;
                    const g = (img[p] * 0.3 + img[p + 1] * 0.59 + img[p + 2] * 0.11);
                    lum += g; cnt += 1;
                    const gR = (img[p + 4] * 0.3 + img[p + 5] * 0.59 + img[p + 6] * 0.11);
                    edges += Math.abs(g - gR);
                  }
                }
                const avgLum = lum / Math.max(1, cnt);
                const avgEdge = edges / Math.max(1, cnt);
                let diff = 0;
                if (prevFrame) {
                  for (let i = 0; i < img.length; i += 16) diff += Math.abs(img[i] - prevFrame[i]);
                  diff /= (img.length / 16);
                }
                prevFrame = new Uint8ClampedArray(img);

                if (avgLum < 25) {
                  body.querySelector('#bmRing')?.classList.add('warning'); prog.style.color = '#FBBF24'; prog.textContent = 'အလင်းရောင် နည်းနေပါသည် — အလင်းရှိသောနေရာတွင် စကန်ဖတ်ပါ';
                  return;
                }
                ticks += 1;
                const ringEl = body.querySelector('#bmRing'); ringEl?.classList.remove('warning'); ringEl?.classList.add('scanning');
                const fillEl = body.querySelector('#bmScanFill'); if (fillEl) fillEl.style.width = `${Math.min(100, Math.round((ticks / 11) * 100))}%`;
                if (diff > 2.2) motionHits += 1;
                sharpSum += avgEdge;

                if (ticks === 4) {
                  hint.textContent = 'အဆင့် ၂/၃ — ခေါင်းကို ဘယ်/ညာ အနည်းငယ် လှည့်ပေးပါ...';
                  prog.textContent = 'Live မျက်နှာလှုပ်ရှားမှု စစ်ဆေးနေသည် (45%)...';
                } else if (ticks === 8) {
                  hint.textContent = 'အဆင့် ၃/၃ — ရှေ့တည့်တည့် ပြန်ကြည့်၍ ငြိမ်နေပါ...';
                  prog.textContent = 'မျက်နှာကြည်လင်မှု စစ်ဆေးနေသည် (80%)...';
                } else if (ticks >= 11) {
                  clearInterval(iv);
                  const liveness = Math.min(99, Math.max(65, Math.round(55 + motionHits * 7)));
                  const sharpness = Math.min(99, Math.round((sharpSum / ticks) * 5.2));
                  if (motionHits < 2) {
                    btn.disabled = false;
                    prog.textContent = 'လှုပ်ရှားမှု မတွေ့ရပါ (ပုံအသေမရပါ)။ ခေါင်းအနည်းငယ်လှည့်၍ ပြန်စကန်ပါ။';
                    return;
                  }
                  const cap = document.createElement('canvas'); cap.width = 480; cap.height = 480;
                  const cctx = cap.getContext('2d');
                  const side = Math.min(vid.videoWidth || 480, vid.videoHeight || 480);
                  const sx = ((vid.videoWidth || 480) - side) / 2, sy = ((vid.videoHeight || 480) - side) / 2;
                  cctx.drawImage(vid, sx, sy, side, side, 0, 0, 480, 480);
                  form.facePhotoBase64 = cap.toDataURL('image/jpeg', 0.85);
                  form.faceLivenessScore = liveness;
                  form.faceSharpnessScore = sharpness;
                  body.querySelector('#bmRing')?.classList.remove('scanning', 'warning'); body.querySelector('#bmRing')?.classList.add('verified'); const fEnd = body.querySelector('#bmScanFill'); if (fEnd) fEnd.style.width = '100%'; prog.style.color = '#34D399';
                  prog.textContent = `မျက်နှာစကန် အောင်မြင်ပါပြီ (Liveness: ${liveness}%)`;
                  stopCam();
                  setTimeout(() => { step = 3; renderStep(); }, 750);
                }
              }, 420);
            } catch (err) {
              btn.disabled = false;
              prog.textContent = 'ကင်မရာ ခွင့်ပြုချက် မရရှိပါ။ Browser Settings တွင် Camera ဖွင့်ပေးပါ။';
            }
          };
        } else {
          const pricePerMonth = Number(stRes.monthlyPriceMmk || 15000);
          const totalMmk = form.isFreeTrial ? 0 : (form.planMonths * pricePerMonth);
          body.innerHTML = `${stepBar}
            <div class="ts-card" style="display:flex;align-items:center;gap:12px;">
              <img src="${form.facePhotoBase64}" style="width:62px;height:62px;border-radius:50%;object-fit:cover;border:2px solid #10B981;" alt="Face"/>
              <div style="font-size:12px;">
                <strong style="color:#6EE7B7;display:block;">Live Face Scan အောင်မြင်ပြီး (${form.faceLivenessScore}%)</strong>
                <span style="color:#CBD5E1;">${esc(form.fullName)} • အသက် ${esc(form.age)} • ${esc(form.phone)}</span>
              </div>
            </div>
            <div class="ts-card">
              <strong style="font-size:13px;display:block;margin-bottom:8px;">သက်တမ်း ရွေးချယ်ပါ</strong>
              ${stRes.trialEligible ? `<label style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:9px;background:#070C17;margin-bottom:8px;cursor:pointer;font-size:12.5px;">
                <input type="radio" name="bmMode" value="free" ${form.isFreeTrial ? 'checked' : ''} style="width:17px;height:17px;"/>
                <span><strong>၁ လ အခမဲ့ အစမ်းသုံး (0 MMK)</strong> — တစ်ကြိမ်သာ ခံစားခွင့်ရှိသည်</span>
              </label>` : `<div style="font-size:12px;color:#FDE047;margin-bottom:8px;">၁ လ အခမဲ့ အစမ်းသုံးခွင့်ကို အသုံးပြုပြီးဖြစ်၍ ငွေပေးချေမှုဖြင့် ဆက်လက်သက်တမ်းတိုးပါ။</div>`}
              ${stRes.paidEnabled !== false ? `<label style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:9px;background:#070C17;cursor:pointer;font-size:12.5px;">
                <input type="radio" name="bmMode" value="paid" ${!form.isFreeTrial ? 'checked' : ''} style="width:17px;height:17px;"/>
                <span><strong>ငွေပေးချေ၍ လျှောက်ထားမည် (၁ လ မှ ၃ လ)</strong></span>
              </label>` : ""}
              <div id="bmPaidBox" style="margin-top:10px;${form.isFreeTrial ? 'display:none;' : ''}">
                <label class="ts-lbl">လအရေအတွက် (၁ လ — ၃ လ)</label>
                <select id="bmMonths" class="ts-select">
                  <option value="1" ${form.planMonths === 1 ? 'selected' : ''}>၁ လ — ${(pricePerMonth).toLocaleString()} MMK</option>
                  <option value="2" ${form.planMonths === 2 ? 'selected' : ''}>၂ လ — ${(pricePerMonth * 2).toLocaleString()} MMK</option>
                  <option value="3" ${form.planMonths === 3 ? 'selected' : ''}>၃ လ — ${(pricePerMonth * 3).toLocaleString()} MMK</option>
                </select>
                <label class="ts-lbl">ငွေပေးချေမှု နည်းလမ်း</label>
                <select id="bmPayM" class="ts-select">
                  <option value="bank" ${form.paymentMethod === 'bank' ? 'selected' : ''}>ဘဏ်မှ တိုက်ရိုက်ငွေလွှဲ (Slip တင်မည်)</option>
                  <option value="wallet" ${form.paymentMethod === 'wallet' ? 'selected' : ''}>TIVO SHOP Wallet မှ ပေးချေမည်</option>
                </select>
                <div id="bmBankFields" style="${form.paymentMethod === 'wallet' ? 'display:none;' : ''}">
                  <label class="ts-lbl">ဘဏ်အမည် *</label>
                  <input id="bmBank" class="ts-input" value="${esc(form.bankName)}" placeholder="ဘဏ်အမည်"/>
                  <label class="ts-lbl">ငွေလွှဲနံပါတ် (TX ID) *</label>
                  <input id="bmTx" class="ts-input" value="${esc(form.txId)}" placeholder="ငွေလွှဲနံပါတ် (TX ID)"/>
                  <label class="ts-lbl">ငွေလွှဲစလစ်ပုံ (Slip)</label>
                  <input id="bmSlip" type="file" accept="image/*" class="ts-input"/>
                </div>
              </div>
            </div>
            <div class="ts-card" style="border-color:rgba(56,189,248,0.4);font-size:12px;color:#BAE6FD;line-height:1.55;">
              <strong>အရေးကြီးအသိပေးချက်:</strong> ငွေပေးချေပြီး/လျှောက်ထားပြီး <strong>၃ ရက်အတွင်း</strong> စစ်ဆေးအကြောင်းပြန်ပေးပါမည်။ အတည်ပြုပြီးပါက သင့်အကောင့်လုံခြုံရေးကို ပိုမိုမြှင့်တင်ကာကွယ်ပေးမည်ဖြစ်ပါသည်။
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" id="bmBack2" class="ts-btn">နောက်ပြန်</button>
              <button type="button" id="bmSubmit" class="ts-btn ts-btn-success" style="flex:1;">Blue Mark လျှောက်လွှာ တင်သွင်းမည် (${totalMmk ? totalMmk.toLocaleString() + ' MMK' : 'အခမဲ့'})</button>
            </div>`;
          body.querySelectorAll('input[name="bmMode"]').forEach((r) => {
            r.onchange = () => { form.isFreeTrial = r.value === 'free'; renderStep(); };
          });
          body.querySelector('#bmMonths')?.addEventListener('change', (e) => { form.planMonths = Number(e.target.value || 1); renderStep(); });
          body.querySelector('#bmPayM')?.addEventListener('change', (e) => { form.paymentMethod = e.target.value; renderStep(); });
          body.querySelector('#bmSlip')?.addEventListener('change', (e) => { const f = e.target.files?.[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { form.slipBase64 = String(rd.result || ''); }; rd.readAsDataURL(f); });
          body.querySelector('#bmBack2').onclick = () => { step = 2; renderStep(); };
          body.querySelector('#bmSubmit').onclick = async () => {
            if (!form.isFreeTrial && form.paymentMethod === 'bank') {
              form.bankName = body.querySelector('#bmBank').value.trim();
              form.txId = body.querySelector('#bmTx').value.trim();
              if (!form.bankName || !form.txId) return toast('ဘဏ်အမည်နှင့် TX ID ထည့်ပါ', false);
            }
            const btn = body.querySelector('#bmSubmit');
            btn.disabled = true; btn.textContent = 'တင်သွင်းနေသည်...';
            try {
              const r = await (await fetch(api('/api/suite/bluemark/apply'), { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify(form) })).json();
              if (r.ok) { toast(r.message || 'လျှောက်ထားမှု အောင်မြင်ပါသည်'); window.dispatchEvent(new CustomEvent('tivo:bluemark-updated', { detail: r })); closeAll(); }
              else { toast(r.error || 'အမှားဖြစ်ပွားနေပါသည်', false); btn.disabled = false; btn.textContent = 'ပြန်လည်တင်သွင်းမည်'; }
            } catch (e) { toast('ချိတ်ဆက်မှု အမှား', false); btn.disabled = false; }
          };
        }
      };
      renderStep();
    } catch (e) {
      ov.querySelector('#tsBmBody').textContent = 'ချိတ်ဆက်မှု အမှားဖြစ်နေပါသည်။';
    }
  }

  // Clean Report Modal (Works for Shop & Studio)
  function openReportModal({ targetId = '', targetName = '' } = {}) {
    if (!getToken()) return toast('တိုင်ကြားရန် အကောင့်အရင်ဝင်ပါ', false);
    document.getElementById('tsRptModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsRptModal'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:440px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15px;">အကောင့် / ထုတ်လွှင့်မှု တိုင်ကြားရန်</strong>
        <button type="button" id="tsRpX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <label class="ts-lbl">တိုင်ကြားလိုသော အကောင့် ID *</label>
      <input id="tsRpId" class="ts-input" value="${esc(targetId)}" placeholder="အကောင့် ID ထည့်ပါ"/>
      <label class="ts-lbl">တိုင်ကြားသည့် အမျိုးအစား</label>
      <select id="tsRpCat" class="ts-select">
        <option value="ဆဲဆိုနှောင့်ယှက်မှု">ဆဲဆိုနှောင့်ယှက်မှု</option>
        <option value="လိမ်လည်မှု">လိမ်လည်မှု (Scam)</option>
        <option value="မသင့်လျော်သောအကြောင်းအရာ">မသင့်လျော်သော အကြောင်းအရာ</option>
        <option value="စည်းကမ်းချိုးဖောက်မှု">စည်းကမ်းချိုးဖောက်မှု</option>
      </select>
      <label class="ts-lbl">အသေးစိတ် အကြောင်းအရာ *</label>
      <textarea id="tsRpTxt" class="ts-textarea" rows="3" placeholder="ဖြစ်စဉ်အသေးစိတ်ကို ရေးသားပါ..."></textarea>
      <button type="button" id="tsRpGo" class="ts-btn ts-btn-danger ts-btn-block" style="margin-top:12px;">တိုင်ကြားစာ ပေးပို့မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsRpX').onclick = () => ov.remove();
    ov.querySelector('#tsRpGo').onclick = async () => {
      const tid = ov.querySelector('#tsRpId').value.trim();
      const reason = ov.querySelector('#tsRpTxt').value.trim();
      if (!tid || !reason) return toast('အကောင့် ID နှင့် အကြောင်းအရာ အပြည့်အစုံ ထည့်ပါ', false);
      const r = await (await fetch(api('/api/suite/reports'), {
        method: 'POST', headers: authHdr(),
        body: JSON.stringify({ targetId: tid, targetName: targetName || tid, category: ov.querySelector('#tsRpCat').value, reason }),
      })).json();
      if (r.ok) { toast(r.message || 'တိုင်ကြားမှု ပေးပို့ပြီးပါပြီ'); ov.remove(); }
      else toast(r.error || 'မအောင်မြင်ပါ', false);
    };
  }

  function openAppealModal(actorId = '') {
    document.getElementById('tsAplModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsAplModal'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:430px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15px;">အကောင့်ပြန်ဖွင့်ရန် အယူခံတင်မည်</strong>
        <button type="button" id="tsApX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <label class="ts-lbl">သင့်အကောင့် ID *</label>
      <input id="tsApId" class="ts-input" value="${esc(actorId)}" placeholder="သင့်အကောင့် ID ထည့်ပါ"/>
      <label class="ts-lbl">ရှင်းလင်းချက် *</label>
      <textarea id="tsApTxt" class="ts-textarea" rows="3" placeholder="အယူခံတင်လိုသည့် အကြောင်းပြချက် ရေးပါ..."></textarea>
      <button type="button" id="tsApGo" class="ts-btn ts-btn-primary ts-btn-block" style="margin-top:12px;">အယူခံလွှာ တင်သွင်းမည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsApX').onclick = () => ov.remove();
    ov.querySelector('#tsApGo').onclick = async () => {
      const r = await (await fetch(api('/api/suite/appeals'), {
        method: 'POST', headers: authHdr(),
        body: JSON.stringify({ actorId: ov.querySelector('#tsApId').value.trim(), message: ov.querySelector('#tsApTxt').value.trim() }),
      })).json();
      if (r.ok) { toast(r.message || 'အယူခံလွှာ တင်သွင်းပြီးပါပြီ'); ov.remove(); }
      else toast(r.error || 'မအောင်မြင်ပါ', false);
    };
  }

  
  
  async function downloadApkWithProgress(apkUrl, filename, progWrap) {
    if (!progWrap) { location.href = apkUrl; return; }
    progWrap.style.display = 'block';
    const setP = (pct, label, subLeft = '', subRight = '') => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      progWrap.innerHTML = `<div class="ts-prog-box">
        <div class="ts-prog-top"><span>${esc(label)}</span><span class="ts-prog-pct">${clamped}%</span></div>
        <div class="ts-prog-track"><div class="ts-prog-fill" style="width:${clamped}%;"></div></div>
        ${(subLeft || subRight) ? `<div class="ts-prog-sub"><span>${esc(subLeft)}</span><span>${esc(subRight)}</span></div>` : ''}
      </div>`;
    };
    setP(2, 'APK ဖိုင် ချိတ်ဆက်နေသည်...', '0.0 MB', '');
    try {
      const res = await fetch(api(apkUrl), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const total = Number(res.headers.get('content-length') || 0);
      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        let simPct = 5;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          loaded += value.byteLength;
          const mbLoaded = (loaded / 1048576).toFixed(2);
          if (total > 0) {
            const pct = (loaded / total) * 100;
            setP(pct, 'APK ဒေါင်းလုဒ်ဆွဲနေသည်...', `${mbLoaded} MB / ${(total / 1048576).toFixed(2)} MB`, filename);
          } else {
            simPct = Math.min(94, simPct + 4);
            setP(simPct, 'APK ဒေါင်းလုဒ်ဆွဲနေသည်...', `${mbLoaded} MB`, filename);
          }
        }
        setP(100, 'APK ဒေါင်းလုဒ် ပြီးစီးပါပြီ', `${(loaded / 1048576).toFixed(2)} MB`, 'ဖိုင်သိမ်းဆည်းနေသည်...');
        const blob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename || 'TIVO-App.apk';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 15000);
        toast('APK ဒေါင်းလုဒ် 100% ပြီးစီးပါပြီ');
        return;
      }
      setP(100, 'APK ဒေါင်းလုဒ် စတင်နေသည်...', '', filename);
      location.href = api(apkUrl);
    } catch (_) {
      setP(100, 'Browser မှတစ်ဆင့် တိုက်ရိုက်ဒေါင်းလုဒ် စတင်နေသည်...', '', filename);
      location.href = api(apkUrl);
    }
  }

  async function runWebUpdateWithProgress(progWrap, targetVer) {
    if (!progWrap) { location.href = `${location.pathname}?reset_cache=1&v=${Date.now()}`; return; }
    progWrap.style.display = 'block';
    const setP = (pct, label, sub = '') => {
      const c = Math.max(0, Math.min(100, Math.round(pct)));
      progWrap.innerHTML = `<div class="ts-prog-box">
        <div class="ts-prog-top"><span>${esc(label)}</span><span class="ts-prog-pct">${c}%</span></div>
        <div class="ts-prog-track"><div class="ts-prog-fill" style="width:${c}%;"></div></div>
        ${sub ? `<div class="ts-prog-sub"><span>${esc(sub)}</span><span>v${esc(targetVer)}</span></div>` : ''}
      </div>`;
    };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    setP(12, 'အပ်ဒိတ် စတင်နေသည်...', 'စနစ်ဖိုင်များ စစ်ဆေးနေသည်');
    await wait(240);
    setP(35, 'Cache အဟောင်းများ ရှင်းလင်းနေသည်...', 'Browser Cache');
    try {
      if ('caches' in window) {
        const ks = await caches.keys();
        await Promise.all(ks.map((k) => caches.delete(k)));
      }
    } catch (_) {}
    await wait(260);
    setP(68, 'ဗာရှင်းအသစ် ဖိုင်များ ရယူနေသည်...', 'Service Worker & Assets');
    try {
      if (navigator.serviceWorker?.getRegistrations) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((rg) => rg.update().catch(() => {})));
      }
      await fetch(api('/api/about?t=' + Date.now()), { cache: 'no-store' }).catch(() => {});
    } catch (_) {}
    await wait(280);
    setP(100, 'အပ်ဒိတ် 100% ပြီးစီးပါပြီ', 'ပြန်လည်ဖွင့်နေသည်...');
    await wait(450);
    location.href = `${location.pathname}?reset_cache=1&v=${Date.now()}`;
  }

  async function openOfficialUpdateModal(targetPl) {
    const pl = targetPl || (isStudio ? 'studio' : 'shop');
    const CURRENT_VER = '45.13.0';
    const appName = pl === 'studio' ? 'TIVO STUDIO' : 'TIVO SHOP';
    const appLogo = pl === 'studio' ? '/assets/images/studio-logo.png?v=4513' : '/assets/images/tivo-logo.png?v=4513';

    document.getElementById('tsUpdModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsUpdModal'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:440px;">
      <div class="ts-upd-hdr">
        <span class="ts-upd-title">${appName} • အပ်ဒိတ်</span>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <button type="button" id="tsUpdRecheck" class="ts-btn ts-btn-sm">ပြန်စစ်</button>
          <button type="button" id="tsUpdX" class="ts-btn ts-btn-sm" style="min-width:34px;padding:0;" aria-label="Close">✕</button>
        </div>
      </div>
      <div id="tsUpdBody" style="font-size:13px;color:#CBD5E1;">စစ်ဆေးနေသည်...</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsUpdX').onclick = () => ov.remove();

    const load = async () => {
      const body = ov.querySelector('#tsUpdBody');
      body.innerHTML = '<div style="padding:18px;text-align:center;color:#94A3B8;">ဗာရှင်း စစ်ဆေးနေသည်...</div>';
      try {
        const d = await (await fetch(api(`/api/suite/release-info?platform=${pl}&t=${Date.now()}`), { cache: 'no-store' })).json();
        const rel = d?.release;
        if (!d?.ok || !rel || !rel.enabled) {
          body.innerHTML = `<div class="ts-upd-hero latest">
            <img class="ts-upd-logo" src="${appLogo}" alt="${appName}"/>
            <div style="min-width:0;flex:1;">
              <strong style="display:block;font-size:14.5px;color:#6EE7B7;">နောက်ဆုံးဗာရှင်း ဖြစ်နေပါပြီ</strong>
              <div class="ts-upd-ver-row">
                <span class="ts-pill ts-pill-green">v${CURRENT_VER}</span>
                <span class="ts-pill">Official Verified</span>
              </div>
            </div>
          </div>
          <div class="ts-upd-notes" style="margin-bottom:0;color:#94A3B8;">ဗာရှင်းအသစ် ထွက်ရှိပါက ဤနေရာတွင် အသေးစိတ် မှတ်ချက်နှင့်တကွ ပေါ်လာပါမည်။</div>`;
          return;
        }
        body.innerHTML = `<div class="ts-upd-hero">
          <img class="ts-upd-logo" src="${appLogo}" alt="${appName}"/>
          <div style="min-width:0;flex:1;">
            <strong style="display:block;font-size:15px;color:#FFFFFF;">ဗာရှင်းအသစ် ထွက်ရှိနေပါပြီ</strong>
            <div class="ts-upd-ver-row">
              <span class="ts-pill">v${CURRENT_VER}</span>
              <span style="color:#64748B;font-weight:800;">→</span>
              <span class="ts-pill ts-pill-green">v${esc(rel.latestVersion)}</span>
            </div>
          </div>
        </div>
        ${rel.notes ? `<div class="ts-upd-notes">${esc(rel.notes)}</div>` : `<div class="ts-upd-notes">စနစ်တည်ငြိမ်မှု၊ လုံခြုံရေးနှင့် UI အဆင့်မြှင့်တင်မှုများ ပါဝင်ပါသည်။</div>`}
        <div id="tsUpdProg" style="display:none;"></div>
        <div id="tsUpdActRow" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" id="tsUpdApkBtn" class="ts-btn ts-btn-primary">APK ဒေါင်းလုဒ်</button>
          <button type="button" id="tsUpdWeb" class="ts-btn ts-btn-success">အပ်ဒိတ်လုပ်မည်</button>
        </div>`;
        const apkHref = rel.apkUrl || (pl === 'studio' ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk');
        const apkFile = pl === 'studio' ? `TIVO-STUDIO-v${rel.latestVersion}.apk` : `TIVO-SHOP-v${rel.latestVersion}.apk`;
        body.querySelector('#tsUpdApkBtn').onclick = () => {
          body.querySelector('#tsUpdApkBtn').disabled = true;
          downloadApkWithProgress(apkHref, apkFile, body.querySelector('#tsUpdProg')).finally(() => {
            const b = body.querySelector('#tsUpdApkBtn'); if (b) b.disabled = false;
          });
        };
        body.querySelector('#tsUpdWeb').onclick = () => {
          body.querySelector('#tsUpdWeb').disabled = true;
          body.querySelector('#tsUpdApkBtn').disabled = true;
          runWebUpdateWithProgress(body.querySelector('#tsUpdProg'), rel.latestVersion);
        };
      } catch (_) {
        body.innerHTML = '<div class="ts-card" style="text-align:center;color:#FCA5A5;">စစ်ဆေး၍ မရပါ — ပြန်စစ် နှိပ်ပါ</div>';
      }
    };
    ov.querySelector('#tsUpdRecheck').onclick = load;
    load();
  }

  // =========================================================================
  // CUSTOM FILE UPLOAD UI TRANSFORMER (NEVER SHOW UGLY NATIVE FILE INPUTS!)
  // =========================================================================
  function upgradeAllFileInputs(root = document) {
    const inputs = root.querySelectorAll('input[type="file"]');
    inputs.forEach((inp) => {
      if (inp.dataset.tsFileUi) return;
      // NEVER touch avatar pickers, Support Chat image buttons, Ban/Appeal custom upload boxes, or already-styled hidden inputs!
      const idAll = `${inp.id || ''} ${inp.name || ''} ${inp.className || ''}`;
      if (/avatar|prof.*pic|user.*pic|support|chat|appeal|ban/i.test(idAll)) return;
      if (inp.closest('.st-prof-av-box, [class*="avatar"], [class*="prof-av"], [id*="support"], [id*="Support"], [id*="chat"], [id*="Chat"], [id*="appeal"], [id*="Appeal"], [id*="ban"], [id*="Ban"], form[id*="chat"], .chat-input-bar')) return;
      const cs = getComputedStyle(inp);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0 || inp.offsetWidth < 24 || inp.offsetHeight < 12) return;
      // If parent <label> or sibling already has an SVG icon or custom upload button, skip!
      const wrap = inp.closest('label') || inp.parentElement;
      if (wrap && wrap.querySelector('svg, .ts-file-ui, [class*="upload-ico"], [class*="attach"]')) return;
      inp.dataset.tsFileUi = '1';
      inp.classList.add('ts-file-hidden');
      // If wrapped in a <label> with loose text like "Logo တင်မည်", hide duplicate loose text nodes!
      const pLbl = inp.closest('label');
      if (pLbl) {
        Array.from(pLbl.childNodes).forEach((nd) => {
          if (nd.nodeType === 3 && nd.textContent.trim()) nd.textContent = '';
          else if (nd.nodeType === 1 && nd !== inp && !nd.classList.contains('ts-file-ui')) {
            const tx = (nd.textContent || '').trim();
            if (/Logo တင်မည်|Sponsor Banner|ပုံတင်မည်|ဖိုင်\s*ရွေး/i.test(tx)) nd.classList.add('ts-dup-lbl-hide');
          }
        });
      }

      const accept = String(inp.getAttribute('accept') || '');
      const idLow = String(inp.id || '').toLowerCase();
      let labelTxt = 'ပုံဖိုင် ရွေးချယ်မည်';
      if (accept.includes('video')) labelTxt = 'ဗီဒီယိုဖိုင် (MP4 / WebM) ရွေးချယ်မည်';
      else if (idLow.includes('slip')) labelTxt = 'ငွေလွှဲစလစ်ပုံ တင်မည်';
      else if (idLow.includes('teama')) labelTxt = 'Team A Logo ပုံတင်မည်';
      else if (idLow.includes('teamb')) labelTxt = 'Team B Logo ပုံတင်မည်';
      else if (idLow.includes('gfx') || idLow.includes('banner') || idLow.includes('sponsor')) labelTxt = 'Banner / Logo ပုံတင်မည်';
      else if (idLow.includes('thumb') || idLow.includes('th')) labelTxt = 'Thumbnail ပုံရွေးချယ်မည်';

      const ui = document.createElement('button');
      ui.type = 'button';
      ui.className = 'ts-file-ui';
      ui.innerHTML = `<span class="ts-file-ui-left">
        <span class="ts-file-ui-ico"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></span>
        <span class="ts-file-ui-txt">${esc(labelTxt)}</span>
      </span>
      <span class="ts-file-ui-pill">ရွေးချယ်မည်</span>`;

      inp.parentNode?.insertBefore(ui, inp.nextSibling);
      ui.onclick = () => inp.click();
      inp.addEventListener('change', () => {
        const f = inp.files?.[0];
        const pill = ui.querySelector('.ts-file-ui-pill');
        const txt = ui.querySelector('.ts-file-ui-txt');
        if (f) {
          ui.classList.add('has-file');
          if (txt) txt.textContent = f.name;
          if (pill) pill.textContent = 'ရွေးပြီး ✓';
        } else {
          ui.classList.remove('has-file');
          if (txt) txt.textContent = labelTxt;
          if (pill) pill.textContent = 'ရွေးချယ်မည်';
        }
      });
    });
  }

  // =========================================================================
  // UNIFIED REAL-TIME NOTIFICATION CENTER (BELL + OS PUSH + CHIME + LIVE-SAFE UPDATE)
  // =========================================================================
  let cachedNotifs = [];
  const platformName = isAdmin ? 'admin' : (isStudio ? 'studio' : 'shop');

  function playNotifChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.29);
    } catch (_) {}
  }

  async function sendOsPush(title, body) {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const icon = isStudio ? '/assets/images/studio-logo.png?v=4513' : '/assets/images/tivo-logo.png?v=4513';
      const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
      if (reg?.showNotification) await reg.showNotification(title, { body, icon, badge: icon, tag: 'tivo-notif', renotify: true });
      else new Notification(title, { body, icon });
    } catch (_) {}
  }

  function isLiveWatchOrBroadcastActive() {
    const low = location.pathname.toLowerCase();
    if (low.includes('live')) return true;
    if (isStudio) {
      const badge = (document.getElementById('stLiveBadge')?.textContent || '').trim().toUpperCase();
      const stopBtn = document.getElementById('stStopLiveBtn');
      const stopVis = stopBtn && !stopBtn.classList.contains('hidden') && getComputedStyle(stopBtn).display !== 'none';
      if (stopVis || (/ON AIR|LIVE/.test(badge) && !/STANDBY|OFFLINE/.test(badge))) return true;
    }
    return false;
  }

  async function fetchNotifications() {
    if (isAdmin) return;
    try {
      const d = await (await fetch(api(`/api/suite/notifications?platform=${platformName}`), { headers: authHdr(), credentials: 'include', cache: 'no-store' })).json();
      if (!d?.ok) return;
      cachedNotifs = d.notifications || [];
      const unread = Number(d.unreadCount || 0);
      const badge = document.getElementById(isStudio ? 'stInboxBadge' : 'headerInboxBadge');
      if (badge) {
        badge.textContent = unread > 9 ? '9+' : String(unread);
        badge.classList.toggle('hidden', unread <= 0);
        badge.style.display = unread > 0 ? 'inline-flex' : 'none';
      }
    } catch (_) {}
  }

  async function openNotificationCenter() {
    await fetchNotifications();
    const canAskOs = typeof Notification !== 'undefined' && Notification.permission !== 'granted';
    document.getElementById('tsNotifCenter')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsNotifCenter'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <strong style="font-size:15.5px;">အသိပေးချက်များ (Notifications)</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${canAskOs ? '<button type="button" id="tsNfPush" class="ts-btn ts-btn-primary ts-btn-sm">ဖုန်းနိုတီ ဖွင့်မည်</button>' : ''}
          <button type="button" id="tsNfRead" class="ts-btn ts-btn-sm">အားလုံးဖတ်ပြီး</button>
          <button type="button" id="tsNfX" class="ts-btn ts-btn-sm">✕</button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:62dvh;overflow-y:auto;">
        ${cachedNotifs.length ? cachedNotifs.map((n) => `<div class="ts-card" style="margin:0;padding:11px;border-left:3.5px solid ${n.type === 'update' ? '#38BDF8' : n.severity === 'danger' ? '#EF4444' : n.severity === 'success' ? '#10B981' : '#FACC15'};">
          <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
            <strong style="font-size:13px;">${esc(n.title)}</strong>
            ${!n.read ? '<span class="ts-pill ts-pill-red">NEW</span>' : ''}
          </div>
          <div style="font-size:12px;color:#CBD5E1;margin-top:4px;line-height:1.45;">${esc(n.message)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
            <small style="font-size:10.5px;color:#64748B;">${new Date(n.createdAt).toLocaleString()}</small>
            ${n.type === 'update' ? '<button type="button" class="ts-btn ts-btn-primary ts-btn-sm ts-nf-upd">အပ်ဒိတ်ဖွင့်မည်</button>' : ''}
          </div>
        </div>`).join('') : '<div style="text-align:center;color:#94A3B8;padding:28px 10px;font-size:13px;">လက်ရှိ အသိပေးချက် မရှိသေးပါ။</div>'}
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsNfX').onclick = () => ov.remove();
    ov.querySelector('#tsNfPush')?.addEventListener('click', async () => {
      try {
        const res = await Notification.requestPermission();
        toast(res === 'granted' ? 'ဖုန်းနိုတီ ဖွင့်ပြီးပါပြီ' : 'Browser Settings တွင် Notification ခွင့်ပြုပေးပါ', res === 'granted');
        if (res === 'granted') ov.querySelector('#tsNfPush')?.remove();
      } catch (_) {}
    });
    ov.querySelector('#tsNfRead').onclick = async () => {
      await fetch(api('/api/suite/notifications/read-all'), { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify({ platform: platformName }) });
      await fetchNotifications();
      toast('အားလုံးဖတ်ပြီးမှတ်လိုက်ပါပြီ');
      ov.remove();
    };
    ov.querySelectorAll('.ts-nf-upd').forEach((b) => { b.onclick = () => { ov.remove(); openOfficialUpdateModal(platformName); }; });
  }

  async function checkAdminPublishedUpdateQuietly() {
    if (isAdmin || isLiveWatchOrBroadcastActive()) return;
    try {
      const d = await (await fetch(api(`/api/suite/release-info?platform=${platformName}`), { cache: 'no-store' })).json();
      const rel = d?.release;
      if (!d?.ok || !rel || !rel.enabled) return;
      const key = String(rel.releaseId || rel.latestVersion || '');
      if (sessionStorage.getItem(`ts_upd_seen_${platformName}_${key}`) === '1') return;
      sessionStorage.setItem(`ts_upd_seen_${platformName}_${key}`, '1');
      if (!isLiveWatchOrBroadcastActive()) openOfficialUpdateModal(platformName);
    } catch (_) {}
  }

  function bootSharedUi() {
    upgradeAllFileInputs(document);
    sanitizeVisibleAdminWords();
    setTimeout(sanitizeVisibleAdminWords, 1200);
    new MutationObserver(() => upgradeAllFileInputs(document)).observe(document.body, { childList: true, subtree: true });
    if (!isAdmin) {
      const bell = document.getElementById(isStudio ? 'stInboxBtn' : 'headerInboxBtn');
      if (bell && !bell.dataset.tsBellWired) {
        bell.dataset.tsBellWired = '1';
        bell.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); openNotificationCenter(); }, true);
      }
      fetchNotifications();
      syncPlatformConfigAndAds();
      setTimeout(checkAdminPublishedUpdateQuietly, 1800);
      if (typeof io === 'function' && !window._tsNotifSock) {
        window._tsNotifSock = true;
        try {
          const s = io(API_BASE || undefined);
          s.on('suite:notification', (n) => {
            if (!n) return;
            if (n.targetPlatform !== 'all' && n.targetPlatform !== platformName) return;
            playNotifChime();
            toast(n.title, n.severity !== 'danger');
            sendOsPush(n.title, n.message);
            fetchNotifications();
          });
          s.on('suite:manual-release', (rels) => {
            const rel = rels?.[platformName];
            if (rel && rel.enabled) {
              fetchNotifications();
              if (!isLiveWatchOrBroadcastActive()) checkAdminPublishedUpdateQuietly();
            }
          });
        } catch (_) {}
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(bootSharedUi, 260));
  else setTimeout(bootSharedUi, 260);

  
  // =========================================================================
  // 12-MONTH SEASONAL / FESTIVAL ENGINE (BOTH TIVO SHOP & TIVO STUDIO!)
  // =========================================================================
  const SEASONS_12 = {
    1:  { name: 'Happy New Year Festival',        badge: 'JAN',  bg: 'linear-gradient(135deg,#1E3A8A,#0284C7)', color: '#93C5FD', shape: 'spark' },
    2:  { name: 'Union & Friendship Season',      badge: 'FEB',  bg: 'linear-gradient(135deg,#831843,#BE185D)', color: '#F9A8D4', shape: 'petal' },
    3:  { name: 'Tabaung Full Moon Festival',     badge: 'MAR',  bg: 'linear-gradient(135deg,#78350F,#D97706)', color: '#FDE047', shape: 'lantern' },
    4:  { name: 'Happy Thingyan Water Festival',  badge: 'APR',  bg: 'linear-gradient(135deg,#0369A1,#06B6D4)', color: '#67E8F9', shape: 'drop' },
    5:  { name: 'Kason Full Moon Day',            badge: 'MAY',  bg: 'linear-gradient(135deg,#065F46,#10B981)', color: '#6EE7B7', shape: 'petal' },
    6:  { name: 'Monsoon Fresh Season',           badge: 'JUN',  bg: 'linear-gradient(135deg,#1E293B,#0EA5E9)', color: '#7DD3FC', shape: 'drop' },
    7:  { name: 'Waso Full Moon Festival',        badge: 'JUL',  bg: 'linear-gradient(135deg,#312E81,#6366F1)', color: '#C7D2FE', shape: 'spark' },
    8:  { name: 'Wagaung Season',                 badge: 'AUG',  bg: 'linear-gradient(135deg,#0F766E,#14B8A6)', color: '#99F6E4', shape: 'drop' },
    9:  { name: 'Tawthalin Season',               badge: 'SEP',  bg: 'linear-gradient(135deg,#1E40AF,#3B82F6)', color: '#BFDBFE', shape: 'spark' },
    10: { name: 'Thadingyut Festival of Lights',  badge: 'OCT',  bg: 'linear-gradient(135deg,#92400E,#F59E0B)', color: '#FDE047', shape: 'lantern' },
    11: { name: 'Tazaungdaing Balloon Festival',  badge: 'NOV',  bg: 'linear-gradient(135deg,#4C1D95,#7C3AED)', color: '#DDD6FE', shape: 'lantern' },
    12: { name: 'Merry Christmas & Winter Festival', badge: 'DEC', bg: 'linear-gradient(135deg,#064E3B,#991B1B)', color: '#E0F2FE', shape: 'snow' },
  };

  function mountSeasonalUi(cfg) {
    if (isAdmin) return;
    const s = cfg?.settings || {};
    const mode = s.seasonMode || 'auto';
    const allow = isStudio ? s.seasonStudioEnabled !== false : s.seasonShopEnabled !== false;
    document.getElementById('tsSeasonBar')?.remove();
    document.getElementById('tsSeasonCanvas')?.remove();
    if (mode === 'off' || !allow) return;

    const mo = mode === 'manual' ? Math.max(1, Math.min(12, Number(s.seasonMonth || 12))) : (new Date().getMonth() + 1);
    const meta = SEASONS_12[mo] || SEASONS_12[12];

    // Subtle seasonal banner (on Studio below header; on Shop only if native seasonal banner not already shown)
    const hasNativeBanner = !isStudio && Array.from(document.querySelectorAll('div, section')).some((el) => el.children.length < 5 && /Merry Christmas|Festival|Thingyan|Thadingyut/i.test(el.textContent || ''));
    if (!hasNativeBanner) {
      const hdrEl = document.querySelector('.st-header, header');
      if (hdrEl?.parentElement) {
        const bar = document.createElement('div');
        bar.id = 'tsSeasonBar';
        bar.className = 'ts-season-bar';
        bar.style.background = meta.bg;
        bar.innerHTML = `<span>${esc(meta.name)}</span><span class="ts-pill" style="background:rgba(0,0,0,0.28);color:#FFFFFF;border-color:rgba(255,255,255,0.3);">${esc(meta.badge)}</span>`;
        hdrEl.parentElement.insertBefore(bar, hdrEl.nextSibling);
        if (isStudio && !document.getElementById('stHeaderFestPill')) {
          const tivoEl = document.querySelector('.st-brand-tivo');
          if (tivoEl) {
            const fp = document.createElement('span');
            fp.id = 'stHeaderFestPill';
            fp.className = 'st-fest-pill';
            fp.textContent = meta.badge;
            tivoEl.appendChild(fp);
          }
        }
      }
    }

    // Lightweight non-blocking seasonal particle canvas
    const cv = document.createElement('canvas');
    cv.id = 'tsSeasonCanvas';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const resize = () => { cv.width = window.innerWidth; cv.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);
    const pts = Array.from({ length: 22 }, () => ({
      x: Math.random() * cv.width, y: Math.random() * cv.height,
      r: 1.6 + Math.random() * 2.6, vy: (meta.shape === 'lantern' ? -0.45 : 0.65) * (0.6 + Math.random() * 0.9),
      vx: (Math.random() - 0.5) * 0.5, a: 0.35 + Math.random() * 0.5,
    }));
    const tick = () => {
      if (!document.getElementById('tsSeasonCanvas')) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = meta.color;
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.y > cv.height + 10) { p.y = -10; p.x = Math.random() * cv.width; }
        if (p.y < -10) { p.y = cv.height + 10; p.x = Math.random() * cv.width; }
        if (p.x < -10) p.x = cv.width + 10;
        if (p.x > cv.width + 10) p.x = -10;
        ctx.globalAlpha = p.a;
        ctx.beginPath();
        if (meta.shape === 'drop') ctx.ellipse(p.x, p.y, p.r * 0.6, p.r * 1.5, 0, 0, Math.PI * 2);
        else ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // =========================================================================
  // GOOGLE PLAY-STYLE APP INSTALL END-CARD & FULL-SCREEN INTERSTITIAL AD
  // =========================================================================
  function openPlayStoreApkCard(ad = {}) {
    document.getElementById('tsAdOv')?.remove();
    const isSt = ad.platform === 'studio' || (!ad.platform && isStudio);
    const title = ad.title || (isSt ? 'TIVO STUDIO Official App' : 'TIVO SHOP Official App');
    const dev = ad.developer || 'TIVO Official';
    const cat = ad.category || (isSt ? 'Video & Live Tools' : 'Gaming & Shopping');
    const rating = ad.rating || '4.9';
    const size = ad.size || (isSt ? '15 MB' : '14 MB');
    const icon = ad.iconUrl || (isSt ? '/assets/images/studio-logo.png?v=4513' : '/assets/images/tivo-logo.png?v=4513');
    const apkUrl = ad.apkUrl || (isSt ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk');
    const headline = ad.headline || (isSt ? 'TIVO STUDIO APK ကို ဖုန်းထဲတိုက်ရိုက်ထည့်သွင်းပြီး HD Live လွှင့်ပါ။' : 'TIVO SHOP APK ကို ဖုန်းထဲတိုက်ရိုက်ထည့်သွင်း အသုံးပြုပါ။');

    const ov = document.createElement('div');
    ov.id = 'tsAdOv';
    ov.className = 'ts-ad-ov';
    ov.innerHTML = `<div class="ts-play-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="ts-pill ts-pill-green">Official Verified App</span>
        <button type="button" id="tsPlayClose" class="ts-btn ts-btn-sm" aria-label="Close">✕</button>
      </div>
      <div class="ts-play-app-row">
        <img class="ts-play-icon" src="${esc(icon)}" alt="${esc(title)}"/>
        <div style="min-width:0;flex:1;">
          <strong style="display:block;font-size:17px;color:#FFFFFF;">${esc(title)}</strong>
          <div style="font-size:12.5px;color:#38BDF8;font-weight:700;margin-top:2px;">${esc(dev)}</div>
          <div style="font-size:11.5px;color:#94A3B8;margin-top:2px;">${esc(cat)}</div>
        </div>
      </div>
      <div class="ts-play-metrics">
        <div><strong>${esc(rating)} ★</strong><small>Rating</small></div>
        <div><strong>${esc(size)}</strong><small>APK Size</small></div>
        <div><strong>v45.13.0</strong><small>Official</small></div>
      </div>
      <div style="font-size:12.5px;color:#CBD5E1;line-height:1.55;margin-bottom:14px;">${esc(headline)}</div>
      <div id="tsPlayProg" style="display:none;"></div>
      <button type="button" id="tsPlayDlBtn" class="ts-play-install-btn">ဒေါင်းလုဒ်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsPlayClose').onclick = () => ov.remove();
    ov.querySelector('#tsPlayDlBtn').onclick = () => {
      const btn = ov.querySelector('#tsPlayDlBtn');
      btn.disabled = true; btn.textContent = 'ဒေါင်းလုဒ်ဆွဲနေသည်...';
      const fn = isSt ? 'TIVO-STUDIO.apk' : 'TIVO-SHOP.apk';
      downloadApkWithProgress(apkUrl, fn, ov.querySelector('#tsPlayProg')).finally(() => {
        btn.disabled = false; btn.textContent = 'ဒေါင်းလုဒ်';
      });
    };
  }

  function showGoogleStyleInterstitialAd(ad) {
    if (!ad || !ad.enabled || isAdmin || isLiveWatchOrBroadcastActive()) return;
    const pl = isStudio ? 'studio' : 'shop';
    const dayKey = `ts_ad_cnt_${pl}_${new Date().toISOString().slice(0, 10)}`;
    const shown = Number(localStorage.getItem(dayKey) || 0);
    if (shown >= Number(ad.maxPerDay || 2)) return;
    if (sessionStorage.getItem(`ts_ad_sess_${pl}`) === '1') return;

    sessionStorage.setItem(`ts_ad_sess_${pl}`, '1');
    localStorage.setItem(dayKey, String(shown + 1));

    let sec = Math.max(3, Math.min(30, Number(ad.countdownSec || 5)));
    document.getElementById('tsAdOv')?.remove();
    const ov = document.createElement('div');
    ov.id = 'tsAdOv';
    ov.className = 'ts-ad-ov';
    const isVid = ad.mediaUrl && /\.(mp4|webm)(\?|$)/i.test(ad.mediaUrl);
    const mediaHtml = ad.mediaUrl
      ? (isVid ? `<video src="${esc(ad.mediaUrl)}" autoplay muted playsinline loop></video>` : `<img src="${esc(ad.mediaUrl)}" alt="Ad"/>`)
      : `<div style="text-align:center;padding:24px;"><img src="${esc(ad.iconUrl || '/assets/images/tivo-logo.png?v=4513')}" style="width:76px;height:76px;border-radius:18px;margin-bottom:10px;" alt=""/><strong style="display:block;font-size:18px;color:#FFFFFF;">${esc(ad.title)}</strong></div>`;

    ov.innerHTML = `<div class="ts-ad-topbar">
      <span class="ts-ad-pill">Sponsored • Official Ad</span>
      <button type="button" id="tsAdTimerBtn" class="ts-ad-pill" disabled>0:${String(sec).padStart(2, '0')}</button>
    </div>
    <div id="tsAdStage" class="ts-ad-stage">
      <div class="ts-ad-media">${mediaHtml}</div>
      <div style="padding:14px 16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="min-width:0;">
            <strong style="display:block;font-size:15px;color:#FFFFFF;">${esc(ad.title)}</strong>
            <small style="color:#94A3B8;font-size:12px;">${esc(ad.developer)} • ${esc(ad.rating)} ★ • ${esc(ad.size)}</small>
          </div>
          <span class="ts-pill">ကြည့်ရှုရန်</span>
        </div>
        <div style="font-size:12px;color:#CBD5E1;margin-top:8px;">${esc(ad.headline)}</div>
      </div>
    </div>`;
    document.body.appendChild(ov);

    let done = false;
    const goEndCard = () => {
      if (done) return;
      done = true;
      clearInterval(iv);
      openPlayStoreApkCard({ ...ad, platform: pl });
    };
    // Clicking the Ad immediately opens the Google Play APK Download End-Card!
    ov.querySelector('#tsAdStage').onclick = goEndCard;
    const tBtn = ov.querySelector('#tsAdTimerBtn');
    const iv = setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        goEndCard();
      } else {
        tBtn.textContent = `0:${String(sec).padStart(2, '0')}`;
      }
    }, 1000);
  }

  async function syncPlatformConfigAndAds() {
    if (isAdmin) return;
    try {
      const d = await (await fetch(api('/api/suite/public-config'), { cache: 'no-store' })).json();
      if (!d?.ok) return;
      // 1. 12-Month Seasons on BOTH Shop & Studio
      mountSeasonalUi(d);
      // 2. Enforce separate AI Assistant toggles (Shop vs Studio)
      const aiOn = isStudio ? (d.settings?.aiEnabledStudio !== false) : (d.settings?.aiEnabledShop !== false);
      if (!aiOn) {
        document.querySelectorAll('#stOpenAiBtn, #tivoAiFab, .tivo-ai-fab, [id*="AiFab"]').forEach((el) => { el.style.display = 'none'; });
      }
      // 3. Google Play-Style Interstitial Ad -> End-Card APK Download (NEVER on Live or Auth)
      const low = location.pathname.toLowerCase();
      const adCfg = isStudio ? d.ads?.studio : d.ads?.shop;
      if (adCfg?.enabled && !low.includes('auth') && !isLiveWatchOrBroadcastActive()) {
        setTimeout(() => showGoogleStyleInterstitialAd(adCfg), 2400);
      }
    } catch (_) {}
  }

  window.TIVO_SUITE = {
    STATUS_ICONS, statusBadge, renderStepper, openStepWizard, openOnboardingTour, sanitizeVisibleAdminWords,
    getLang, tr, fmtDateTimeSec, openDevicesModal,
    SEASONS_12, openPlayStoreApkCard, showGoogleStyleInterstitialAd,
    upgradeAllFileInputs, openNotificationCenter, fetchNotifications, isLiveWatchOrBroadcastActive,
    openOfficialUpdateModal,
    api, esc, toast, getToken, getShopToken, getStudioToken, authHdr,
    speakGiftVoice, getDeviceId, sendDeviceHeartbeat,
    openBlueMarkWizard, openReportModal, openAppealModal,
  };

  // Start real device heartbeat on Shop & Studio
  if (!isAdmin) {
    const startHb = () => {
      sendDeviceHeartbeat();
      setInterval(sendDeviceHeartbeat, 60000);
      if (typeof io === 'function' && !window._tsSecSock) {
        window._tsSecSock = true;
        try {
          const s = io(API_BASE || undefined);
          s.on('suite:force-device-logout', (p) => {
            if (!p) return;
            const myDev = getDeviceId();
            if ((p.targetDeviceId && p.targetDeviceId === myDev) || (p.keepDeviceId && p.keepDeviceId !== myDev)) {
              sendDeviceHeartbeat();
            }
          });
          s.on('suite:login-approval-request', (p) => {
            if (!p || !p.newDevice || p.newDevice.deviceId === getDeviceId()) return;
            if (currentActorId && p.actorId && p.actorId !== currentActorId) return;
            showPrimaryLoginApprovalModal({ ...p.newDevice, email: p.email, loginProvider: p.loginProvider });
          });
          s.on('suite:device-approved', (p) => {
            if (!p || p.targetDeviceId !== getDeviceId()) return;
            document.getElementById('tsVerifyDevModal')?.remove();
            toast('မူလဖုန်းမှ အတည်ပြုခွင့်ပြုပြီးပါပြီ');
          });
        } catch (_) {}
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(startHb, 700));
    else setTimeout(startHb, 700);
  }
})();
