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
    if (!force) {
      if (location.pathname.toLowerCase().includes('auth')) return;
      const ag = document.getElementById('stAuthGate');
      if (ag && getComputedStyle(ag).display !== 'none') return;
    }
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
  
  // =========================================================================
  // FULL-WEBSITE AUTOMATIC TRANSLATION ENGINE (MY / EN / ZH / TH — EVERY PAGE)
  // =========================================================================
  const SITE_PHRASES = [
    // Core Navigation & Headers
    ['စတိုး', 'Store', '商店', 'ร้านค้า'],
    ['ငွေဖြည့်', 'Wallet', '钱包', 'กระเป๋า'],
    ['တိုက်ရိုက်', 'Live', '直播', 'ไลฟ์'],
    ['ပွဲစဉ်', 'Arena', '赛事', 'แข่งขัน'],
    ['ပရိုဖိုင်', 'Profile', '我的', 'โปรไฟล์'],
    ['ကင်မရာ/စခရင်', 'Sources', '画面源', 'กล้อง/จอ'],
    ['ပြိုင်ပွဲ', 'Match', '赛事', 'การแข่ง'],
    ['အကောင့်နှင့် စက်တင်များ (Account & Settings)', 'Account & Settings', '账号与设置', 'บัญชีและการตั้งค่า'],
    ['အကောင့်နှင့် စက်တင်များ', 'Account & Settings', '账号与设置', 'บัญชีและการตั้งค่า'],
    // Profile Menu Items (Shop & Studio)
    ['ပရိုဖိုင်နှင့် ဂိမ်း ID များ ပြင်ဆင်ရန်', 'Edit Profile & Game IDs', '编辑资料与游戏 ID', 'แก้ไขโปรไฟล์และ Game ID'],
    ['အမည်၊ ဖုန်း၊ MLBB / PUBG / Free Fire ID', 'Name, Phone, MLBB / PUBG / Free Fire ID', '姓名、手机、游戏 ID', 'ชื่อ, เบอร์โทร, Game ID'],
    ['မျက်နှာပြင် အလင်း/အမှောင် (Appearance)', 'Display Appearance', '外观主题', 'ธีมหน้าจอ'],
    ['မျက်နှာပြင် အလင်း/အမှောင်', 'Display Appearance', '外观主题', 'ธีมหน้าจอ'],
    ['အမှောင် (Dark Blue)', 'Dark Mode', '深色模式', 'โหมดมืด'],
    ['အလင်း (Light Mode)', 'Light Mode', '浅色模式', 'โหมดสว่าง'],
    ['ဘာသာစကား (Language)', 'Language', '语言设置', 'ภาษา'],
    ['ဘာသာစကား', 'Language', '语言设置', 'ภาษา'],
    ['အသိပေးချက်နှင့် ဘာသာစကား', 'Notifications & Language', '通知与语言', 'การแจ้งเตือนและภาษา'],
    ['နိုတီနှင့် ဘာသာစကားစနစ်', 'Notifications & Language', '通知与语言', 'การแจ้งเตือนและภาษา'],
    ['စကားဝှက် ပြောင်းရန်', 'Change Password', '修改密码', 'เปลี่ยนรหัสผ่าน'],
    ['Password ပြောင်းရန်', 'Change Password', '修改密码', 'เปลี่ยนรหัสผ่าน'],
    ['အကောင့်လုံခြုံရေး စကားဝှက်အသစ် သတ်မှတ်ရန်', 'Set a new account security password', '设置新的账号安全密码', 'ตั้งค่ารหัสผ่านความปลอดภัยใหม่'],
    ['အပ်ဒိတ် စစ်ဆေးရန်', 'Check for Updates', '检查更新', 'ตรวจสอบอัปเดต'],
    ['အက်ပ် အပ်ဒိတ် (App Update)', 'App Update', '应用更新', 'อัปเดตแอป'],
    ['TIVO SHOP ထည့်သွင်းရန်', 'Download TIVO SHOP', '下载 TIVO SHOP', 'ดาวน์โหลด TIVO SHOP'],
    ['TIVO SHOP ဒေါင်းလုဒ်', 'Download TIVO SHOP', '下载 TIVO SHOP', 'ดาวน์โหลด TIVO SHOP'],
    ['ဖုန်းထဲ ထည့်သွင်းခြင်းနှင့် APK ဒေါင်းလုဒ်', 'Install app & download Android APK', '安装应用与下载 Android APK', 'ติดตั้งแอปและดาวน์โหลด Android APK'],
    ['တရားဝင် Blue Mark လျှောက်ထားရန်', 'Blue Mark Verification', '官方蓝标认证', 'ยืนยันตัวตน Blue Mark'],
    ['TIVO SHOP အကြောင်း', 'About TIVO SHOP', '关于 TIVO SHOP', 'เกี่ยวกับ TIVO SHOP'],
    ['တရားဝင် ဆက်သွယ်ရန်', 'Official Contacts', '官方联系方式', 'ช่องทางติดต่ออย่างเป็นทางการ'],
    ['အကောင့်ထွက်မည်', 'Sign Out', '退出登录', 'ออกจากระบบ'],
    ['အကောင့်မှ ထွက်မည်', 'Sign Out', '退出登录', 'ออกจากระบบ'],
    // Social Stats & Devices
    ['စောင့်ကြည့်နေသည်', 'Following', '关注', 'กำลังติดตาม'],
    ['စောင့်ကြည့်သူ', 'Followers', '粉丝', 'ผู้ติดตาม'],
    ['Like အရေအတွက်', 'Likes', '获赞', 'ถูกใจ'],
    ['Video အရေအတွက်', 'Videos', '视频', 'วิดีโอ'],
    ['ဝင်ရောက်ထားသော ဖုန်း/စက်များ', 'Logged-in Devices', '已登录设备', 'อุปกรณ์ที่เข้าสู่ระบบ'],
    ['ဖုန်းအမျိုးအစားနှင့် ဝင်ရောက်ချိန် ကြည့်ရန်', 'View phone models & exact login times', '查看设备型号与登录时间', 'ดูรุ่นอุปกรณ์และเวลาเข้าสู่ระบบ'],
    ['1 လ အခမဲ့', '1-Month Free', '免费 1 个月', 'ฟรี 1 เดือน'],
    // Store, Wallet, Live, Arena, Support
    ['ဂိမ်းအားလုံး', 'All Games', '全部游戏', 'เกมทั้งหมด'],
    ['ငွေဖြည့်ရန်', 'Top Up', '充值', 'เติมเงิน'],
    ['ငွေထုတ်ရန်', 'Withdraw', '提现', 'ถอนเงิน'],
    ['ငွေလက်ကျန်', 'Balance', '余额', 'ยอดเงินคงเหลือ'],
    ['အော်ဒါမှတ်တမ်း', 'Order History', '订单记录', 'ประวัติคำสั่งซื้อ'],
    ['လက်ဆောင်ပေး', 'Send Gift', '赠送礼物', 'ส่งของขวัญ'],
    ['အသဲပေး', 'Like', '点赞', 'ถูกใจ'],
    ['တိုင်ကြား', 'Report', '举报', 'รายงาน'],
    ['ပေးပို့မည်', 'Send', '发送', 'ส่ง'],
    ['သိမ်းဆည်းမည်', 'Save', '保存', 'บันทึก'],
    ['ပိတ်မည်', 'Close', '关闭', 'ปิด'],
    ['ကျော်မည်', 'Skip', '跳过', 'ข้าม'],
    ['နောက်သို့', 'Back', '上一步', 'ย้อนกลับ'],
    ['ရှေ့ဆက်မည်', 'Next', '下一步', 'ถัดไป'],
    ['ဒေါင်းလုဒ်', 'Download', '下载', 'ดาวน์โหลด'],
    ['အပ်ဒိတ်လုပ်မည်', 'Update Now', '立即更新', 'อัปเดตตอนนี้'],
    // Studio Broadcast / Sources / Match
    ['Live စတင်မည်', 'GO LIVE', '开始直播', 'เริ่มไลฟ์'],
    ['Live ရပ်မည်', 'END STREAM', '结束直播', 'หยุดไลฟ์'],
    ['ကင်မရာ ဖွင့်မည်', 'Open Camera', '开启摄像头', 'เปิดกล้อง'],
    ['စခရင် ဖမ်းမည်', 'Screen Capture', '屏幕录制', 'จับภาพหน้าจอ'],
    ['အဆင့်ဆင့် စတင်', 'Step-by-Step', '分步设置', 'ตั้งค่าทีละขั้น'],
    ['LIVE CHAT & GIFTS', 'LIVE CHAT & GIFTS', '实时聊天与礼物', 'แชทสดและของขวัญ'],
    ['Live အချက်အလက်', 'Live Details', '直播信息', 'ข้อมูลไลฟ์'],
    ['Live ခေါင်းစဉ်', 'Live Title', '直播标题', 'หัวข้อไลฟ์'],
    ['Live အမျိုးအစား', 'Live Category', '直播类型', 'ประเภทไลฟ์'],
    ['Live သို့ ချက်ချင်း Sync', 'Sync to Live', '立即同步直播', 'ซิงค์ไปยังไลฟ์'],
    ['စခရင်ပေါ်တင်မည့် ပုံ / Banner', 'On-Screen Banner / Logo', '屏幕横幅 / 图标', 'แบนเนอร์ / โลโก้บนหน้าจอ'],
    ['အသိပေးချက်များ (Notifications)', 'Notifications', '消息通知', 'การแจ้งเตือน'],
    ['အားလုံးဖတ်ပြီး', 'Mark All Read', '全部已读', 'อ่านทั้งหมด'],
    ['ဖုန်းနိုတီ ဖွင့်မည်', 'Enable Push', '开启推送', 'เปิดแจ้งเตือน'],
  ];

  const LANG_IDX = { my: 0, en: 1, zh: 2, th: 3 };
  const PHRASE_MAP = new Map();
  SITE_PHRASES.forEach((row) => {
    row.forEach((variant) => {
      const k = String(variant || '').trim();
      if (k && !PHRASE_MAP.has(k)) PHRASE_MAP.set(k, row);
    });
  });

  function applyFullSiteLanguage(root = document.body) {
    if (!root) return;
    const tIdx = LANG_IDX[getLang()] ?? 0;
    try {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const p = node.parentElement;
        if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.tagName === 'OPTION') continue;
        const raw = node.nodeValue;
        const trimmed = raw ? raw.trim() : '';
        if (!trimmed || trimmed.length > 90) continue;
        const row = PHRASE_MAP.get(trimmed);
        if (row && row[tIdx] && row[tIdx] !== trimmed) {
          node.nodeValue = raw.replace(trimmed, row[tIdx]);
        }
      }
      root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach((el) => {
        const ph = (el.getAttribute('placeholder') || '').trim();
        const row = PHRASE_MAP.get(ph);
        if (row && row[tIdx] && row[tIdx] !== ph) el.setAttribute('placeholder', row[tIdx]);
      });
    } catch (_) {}
  }

  window.addEventListener('tivo:lang-changed', () => {
    applyFullSiteLanguage(document.body);
  });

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
  
  
  // =========================================================================
  // OFFICIAL MYANMAR BANK LOGO CARDS + COPY ID + AVATAR CAMERA BADGE
  // =========================================================================
  const BANK_BRANDS = [
    { id: 'KBZPay',  label: 'KBZPay',  short: 'KP',  bg: 'linear-gradient(135deg,#0052A5,#003380)', color: '#FFFFFF' },
    { id: 'WavePay', label: 'WavePay', short: 'WP',  bg: 'linear-gradient(135deg,#FACC15,#EAB308)', color: '#1E1B00' },
    { id: 'AYA Pay', label: 'AYA Pay', short: 'AYA', bg: 'linear-gradient(135deg,#DC2626,#991B1B)', color: '#FFFFFF' },
    { id: 'CB Pay',  label: 'CB Pay',  short: 'CB',  bg: 'linear-gradient(135deg,#1D4ED8,#0F172A)', color: '#FDE047' },
    { id: 'uab Pay', label: 'uab Pay', short: 'uab', bg: 'linear-gradient(135deg,#059669,#064E3B)', color: '#FFFFFF' },
  ];

  function renderBankPicker(selectedBank = 'KBZPay', gridId = 'tsBankPicker') {
    const sel = String(selectedBank || 'KBZPay').toLowerCase();
    return `<div id="${esc(gridId)}" class="ts-bank-grid" role="radiogroup">
      ${BANK_BRANDS.map((b) => {
        const on = sel.includes(b.id.toLowerCase().split(' ')[0]);
        return `<button type="button" class="ts-bank-card ${on ? 'active' : ''}" data-bank="${esc(b.id)}">
          <span class="ts-bank-mark" style="background:${b.bg};color:${b.color};">${esc(b.short)}</span>
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(b.label)}</span>
        </button>`;
      }).join('')}
    </div>`;
  }

  function wireBankPicker(root, gridId, onChange) {
    const g = root?.querySelector?.(`#${gridId}`);
    if (!g) return;
    g.querySelectorAll('.ts-bank-card').forEach((btn) => {
      btn.onclick = () => {
        g.querySelectorAll('.ts-bank-card').forEach((x) => x.classList.toggle('active', x === btn));
        if (typeof onChange === 'function') onChange(btn.dataset.bank || 'KBZPay');
      };
    });
  }

  function attachIdCopyButton(targetEl, idValue) {
    if (!targetEl || !idValue) return;
    const cleanId = String(idValue).trim();
    if (!cleanId) return;
    let btn = targetEl.parentElement?.querySelector('.ts-id-copy-btn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ts-id-copy-btn';
      btn.setAttribute('aria-label', 'Copy ID');
      targetEl.insertAdjacentElement('afterend', btn);
    }
    const ICO_COPY = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
    const ICO_CHK = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8"><polyline points="20 6 9 17 4 12"/></svg>';
    btn.innerHTML = `${ICO_COPY}<span>Copy</span>`;
    btn.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      const done = () => {
        btn.classList.add('copied');
        btn.innerHTML = `${ICO_CHK}<span>Copied</span>`;
        toast(`ID (${cleanId}) ကော်ပီကူးပြီးပါပြီ`, 'success');
        setTimeout(() => { btn.classList.remove('copied'); btn.innerHTML = `${ICO_COPY}<span>Copy</span>`; }, 1800);
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(cleanId).then(done).catch(done);
      else {
        const ta = document.createElement('textarea'); ta.value = cleanId; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        ta.remove(); done();
      }
    };
  }

  function attachAvatarCameraBadge(containerEl) {
    if (!containerEl || containerEl.querySelector('.ts-av-cam-badge')) return;
    if (getComputedStyle(containerEl).position === 'static') containerEl.style.position = 'relative';
    const b = document.createElement('span');
    b.className = 'ts-av-cam-badge';
    b.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';
    containerEl.appendChild(b);
  }

  // =========================================================================
  // TIKTOK-GRADE FULL-SCREEN CINEMATIC CANVAS GIFT ENGINE (DRAGON / CASTLE / CAR)
  // + YOUTUBE LIVE-STYLE FLOATING HEARTS ENGINE
  // =========================================================================
  let ytHeartCombo = 0, ytHeartTimer = null;
  function spawnYouTubeHearts(count = 1, showCombo = true) {
    const palette = ['#EF4444', '#EC4899', '#F59E0B', '#38BDF8', '#A855F7', '#10B981'];
    const n = Math.min(12, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'ts-yt-heart-el';
        const col = palette[Math.floor(Math.random() * palette.length)];
        const sz = 22 + Math.floor(Math.random() * 14);
        el.style.right = `${14 + Math.floor(Math.random() * 28)}px`;
        el.style.setProperty('--dx1', `${-22 + Math.floor(Math.random() * 44)}px`);
        el.style.setProperty('--dx2', `${-30 + Math.floor(Math.random() * 60)}px`);
        el.style.setProperty('--dx3', `${-24 + Math.floor(Math.random() * 48)}px`);
        el.innerHTML = `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="${col}"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 2200);
      }, i * 75);
    }
    if (showCombo) {
      ytHeartCombo += n;
      let cb = document.getElementById('tsYtHeartCombo');
      if (!cb) { cb = document.createElement('div'); cb.id = 'tsYtHeartCombo'; cb.className = 'ts-yt-heart-combo'; document.body.appendChild(cb); }
      cb.textContent = `×${ytHeartCombo}`;
      clearTimeout(ytHeartTimer);
      ytHeartTimer = setTimeout(() => { ytHeartCombo = 0; document.getElementById('tsYtHeartCombo')?.remove(); }, 2200);
    }
  }

  function playCinematicGiftEffect(g = {}) {
    if (!g) return;
    const nameStr = `${g.giftId || ''} ${g.giftName || ''}`.toLowerCase();
    const isDragon = /dragon|နဂါး/.test(nameStr);
    const isCastle = /castle|နန်းတော်|galaxy|crown|သရဖူ/.test(nameStr);
    const isCar    = /car|ကား|rocket|ဒုံး/.test(nameStr);
    const durMs = Math.max(isDragon || isCastle ? 6200 : 4400, Math.min(11000, Number(g.durationSec || 6) * 1000));

    document.getElementById('tsGiftVipBanner')?.remove();
    const ban = document.createElement('div');
    ban.id = 'tsGiftVipBanner';
    ban.className = 'ts-gift-vip-banner';
    ban.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png')}" alt=""/>
      <div style="min-width:0;">
        <strong style="display:block;font-size:14px;color:#FEF08A;">${esc(g.senderName || 'VIP')} → ${esc(g.giftName || 'Gift')}</strong>
        <div style="font-size:12px;color:#FFFFFF;margin-top:2px;">${g.message ? esc(g.message) : `+${Number(g.amountMmk || 0).toLocaleString()} MMK`}</div>
      </div>`;
    document.body.appendChild(ban);
    setTimeout(() => ban.remove(), durMs);

    document.getElementById('tsGiftStageCanvas')?.remove();
    const cv = document.createElement('canvas');
    cv.id = 'tsGiftStageCanvas';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    document.body.appendChild(cv);

    const sparks = [];
    const spawnSpark = (x, y, hue, spd = 3.5) => {
      const a = Math.random() * Math.PI * 2;
      const v = (0.4 + Math.random()) * spd;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8, r: 2 + Math.random() * 4.5, life: 1, decay: 0.016 + Math.random() * 0.02, hue });
    };

    const t0 = performance.now();
    const drawFrame = (now) => {
      const el = now - t0;
      const p = Math.min(1, el / durMs);
      ctx.clearRect(0, 0, W, H);
      const fade = p > 0.84 ? (1 - p) / 0.16 : Math.min(1, p / 0.10);
      ctx.save();
      ctx.globalAlpha = fade;

      if (isDragon) {
        const headX = -120 + (W + 320) * Math.min(1, p * 1.15);
        const headY = H * 0.44 + Math.sin(el * 0.0045) * (H * 0.13);
        const ringR = ((el * 0.25) % 240);
        ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - ringR / 240) * 0.45})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(headX, headY, ringR, 0, Math.PI * 2); ctx.stroke();

        const segs = 28;
        for (let i = segs; i >= 0; i--) {
          const sx = headX - i * 16;
          const sy = H * 0.44 + Math.sin((el - i * 48) * 0.0045) * (H * 0.13);
          const rad = Math.max(5, 24 - i * 0.68);
          const grad = ctx.createRadialGradient(sx - 4, sy - 4, 2, sx, sy, rad * 1.3);
          grad.addColorStop(0, '#FEF08A');
          grad.addColorStop(0.55, '#F59E0B');
          grad.addColorStop(1, '#B45309');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
          if (i % 2 === 0 && i > 0 && i < segs - 2) {
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.moveTo(sx - 4, sy - rad);
            ctx.lineTo(sx + 5, sy - rad - 13);
            ctx.lineTo(sx + 8, sy - rad + 2);
            ctx.closePath(); ctx.fill();
          }
        }
        ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(headX - 8, headY - 18); ctx.lineTo(headX - 24, headY - 40); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(headX + 2, headY - 20); ctx.lineTo(headX - 10, headY - 42); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(headX + 9, headY - 6, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath(); ctx.arc(headX + 10, headY - 6, 2.2, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 4; k++) spawnSpark(headX + 22, headY + 2, 20 + Math.random() * 35, 5.2);
      } else if (isCastle) {
        const cx = W / 2, cy = H * 0.56;
        const glow = ctx.createRadialGradient(cx, cy - 30, 10, cx, cy - 30, 190);
        glow.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
        glow.addColorStop(0.5, 'rgba(139, 92, 246, 0.28)');
        glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(cx - 70, cy - 40, 140, 80);
        ctx.fillStyle = '#FDE047';
        [-64, 0, 64].forEach((ox) => {
          ctx.fillRect(cx + ox - 16, cy - 95, 32, 65);
          ctx.beginPath(); ctx.moveTo(cx + ox - 20, cy - 95); ctx.lineTo(cx + ox, cy - 130); ctx.lineTo(cx + ox + 20, cy - 95); ctx.closePath(); ctx.fill();
        });
        if (Math.random() < 0.35) {
          const fx = W * (0.2 + Math.random() * 0.6), fy = H * (0.22 + Math.random() * 0.3);
          const hue = Math.floor(Math.random() * 360);
          for (let k = 0; k < 10; k++) spawnSpark(fx, fy, hue, 4.8);
        }
      } else if (isCar) {
        const cx = -160 + (W + 340) * Math.min(1, p * 1.25);
        const cy = H * 0.62;
        const beam = ctx.createLinearGradient(cx + 60, cy, cx + 260, cy);
        beam.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
        beam.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath(); ctx.moveTo(cx + 60, cy - 8); ctx.lineTo(cx + 260, cy - 48); ctx.lineTo(cx + 260, cy + 32); ctx.lineTo(cx + 60, cy + 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2563EB';
        ctx.beginPath(); ctx.roundRect(cx - 75, cy - 18, 150, 34, 12); ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath(); ctx.roundRect(cx - 38, cy - 36, 78, 22, 10); ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath(); ctx.arc(cx - 42, cy + 16, 14, 0, Math.PI * 2); ctx.arc(cx + 44, cy + 16, 14, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 3; k++) spawnSpark(cx - 78, cy + 8, 195 + Math.random() * 40, 4.0);
      } else {
        if (el < durMs * 0.72 && Math.random() < 0.45) {
          spawnSpark(W * (0.25 + Math.random() * 0.5), H * (0.32 + Math.random() * 0.35), 35 + Math.random() * 300, 4.2);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.05; sp.life -= sp.decay;
        if (sp.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.fillStyle = `hsla(${sp.hue}, 96%, 62%, ${sp.life})`;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      if (el < durMs) requestAnimationFrame(drawFrame);
      else cv.remove();
    };
    requestAnimationFrame(drawFrame);
  }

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
      authWelcome: 'ပြန်လည်ကြိုဆိုပါသည်',
      authWelcomeSub: 'ဆက်လက်အသုံးပြုရန် အကောင့်ဝင်ရောက်ပါ',
      authSignupTitle: 'အကောင့်သစ် ဖွင့်ရန်',
      authSignupSub: 'အချက်အလက်ဖြည့်၍ အကောင့်အသစ် စတင်ပါ',
      authShopSsoTitle: 'TIVO SHOP ဖြင့် ဝင်ရန်',
      authShopSsoSub: 'သင့် TIVO SHOP အကောင့်ဖြင့် Studio သို့ ချိတ်ဆက်ဝင်ပါ',
      authNamePh: 'အမည် / Channel အမည်',
      authEmailPh: 'Email လိပ်စာ',
      authShopIdPh: 'TIVO SHOP Email သို့မဟုတ် TV-ID',
      authPwPh: 'စကားဝှက် (Password)',
      authPw2Ph: 'စကားဝှက် ထပ်မံအတည်ပြုပါ',
      authRemember: 'မှတ်ထားမည်',
      authForgot: 'စကားဝှက်မေ့နေပါသလား?',
      authLoginBtn: 'အကောင့်ဝင်မည်',
      authSignupBtn: 'အကောင့်ဖွင့်မည်',
      authShopSsoBtn: 'TIVO SHOP ဖြင့် ဝင်မည်',
      authOrWith: 'သို့မဟုတ်',
      authGoogleBtn: 'Google ဖြင့် ဝင်ရန်',
      authGoogleShort: 'Google',
      authShopShort: 'TIVO SHOP',
      authNoAcc: 'အကောင့်မရှိသေးပါသလား?',
      authHaveAcc: 'အကောင့်ရှိပြီးသားလား?',
      authGoSignup: 'အကောင့်သစ်ဖွင့်မည်',
      authGoLogin: 'အကောင့်ဝင်မည်',
      authBackEmail: 'Email ဖြင့် ပြန်ဝင်မည်',
      authBackStore: 'စတိုး',
      authBackLive: 'Live',
      authCasterLink: 'Caster Key / Phone 2',
      authForgotMsg: 'စကားဝှက်ပြန်လည်ရယူရန် TIVO Support သို့ ဆက်သွယ်နိုင်ပါသည်',
      shopNavStore: 'စတိုး',
      shopNavWallet: 'ငွေဖြည့်',
      shopNavLive: 'တိုက်ရိုက်',
      shopNavArena: 'ပွဲစဉ်',
      shopNavProfile: 'ပရိုဖိုင်',
      shopStatFollowing: 'စောင့်ကြည့်နေသည်',
      shopStatFollowers: 'စောင့်ကြည့်သူ',
      shopStatLikes: 'Like အရေအတွက်',
      shopStatVideos: 'Video အရေအတွက်',
      shopRowEdit: 'ပရိုဖိုင်နှင့် ဂိမ်း ID များ ပြင်ဆင်ရန်',
      shopRowTheme: 'မျက်နှာပြင် အလင်း/အမှောင်',
      shopRowLang: 'ဘာသာစကား',
      shopRowNotif: 'အသိပေးချက်နှင့် ဘာသာစကား',
      shopRowPw: 'စကားဝှက် ပြောင်းရန်',
      shopRowUpd: 'အပ်ဒိတ် စစ်ဆေးရန်',
      shopRowApk: 'TIVO SHOP ဒေါင်းလုဒ်',
      shopRowBm: 'တရားဝင် Blue Mark လျှောက်ထားရန်',
      shopRowAbout: 'TIVO SHOP အကြောင်း',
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
      authWelcome: 'Welcome Back',
      authWelcomeSub: 'Log in to your account and continue.',
      authSignupTitle: 'Create Account',
      authSignupSub: 'Fill in your details to get started.',
      authShopSsoTitle: 'Sign in with TIVO SHOP',
      authShopSsoSub: 'Connect your TIVO SHOP account to TIVO STUDIO.',
      authNamePh: 'Full name / Channel name',
      authEmailPh: 'Email address',
      authShopIdPh: 'TIVO SHOP Email or TV-ID',
      authPwPh: 'Password',
      authPw2Ph: 'Confirm password',
      authRemember: 'Remember me',
      authForgot: 'Forgot password?',
      authLoginBtn: 'Log In',
      authSignupBtn: 'Sign Up',
      authShopSsoBtn: 'Continue with TIVO SHOP',
      authOrWith: 'Or continue with',
      authGoogleBtn: 'Continue with Google',
      authGoogleShort: 'Google',
      authShopShort: 'TIVO SHOP',
      authNoAcc: "Don't have an account?",
      authHaveAcc: 'Already have an account?',
      authGoSignup: 'Sign Up',
      authGoLogin: 'Log In',
      authBackEmail: 'Back to Email login',
      authBackStore: 'Store',
      authBackLive: 'Live',
      authCasterLink: 'Caster Key / Phone 2',
      authForgotMsg: 'Contact TIVO Support to recover your password.',
      shopNavStore: 'Store',
      shopNavWallet: 'Wallet',
      shopNavLive: 'Live',
      shopNavArena: 'Arena',
      shopNavProfile: 'Profile',
      shopStatFollowing: 'Following',
      shopStatFollowers: 'Followers',
      shopStatLikes: 'Likes',
      shopStatVideos: 'Videos',
      shopRowEdit: 'Edit Profile & Game IDs',
      shopRowTheme: 'Appearance (Light / Dark)',
      shopRowLang: 'Language',
      shopRowNotif: 'Notifications & Language',
      shopRowPw: 'Change Password',
      shopRowUpd: 'Check for Updates',
      shopRowApk: 'Download TIVO SHOP',
      shopRowBm: 'Blue Mark Verification',
      shopRowAbout: 'About TIVO SHOP',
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
      authWelcome: '欢迎回来',
      authWelcomeSub: '登录您的账号以继续使用。',
      authSignupTitle: '创建新账号',
      authSignupSub: '填写信息以开始使用。',
      authShopSsoTitle: '使用 TIVO SHOP 登录',
      authShopSsoSub: '连接您的 TIVO SHOP 账号进入直播工作室。',
      authNamePh: '姓名 / 频道名称',
      authEmailPh: '电子邮箱',
      authShopIdPh: 'TIVO SHOP 邮箱或 TV-ID',
      authPwPh: '密码',
      authPw2Ph: '确认密码',
      authRemember: '记住我',
      authForgot: '忘记密码？',
      authLoginBtn: '登录',
      authSignupBtn: '注册',
      authShopSsoBtn: '使用 TIVO SHOP 登录',
      authOrWith: '或使用以下方式',
      authGoogleBtn: '使用 Google 登录',
      authGoogleShort: 'Google',
      authShopShort: 'TIVO SHOP',
      authNoAcc: '还没有账号？',
      authHaveAcc: '已有账号？',
      authGoSignup: '立即注册',
      authGoLogin: '去登录',
      authBackEmail: '返回邮箱登录',
      authBackStore: '商店',
      authBackLive: '直播',
      authCasterLink: '主播密钥 / 副机连接',
      authForgotMsg: '请联系 TIVO 官方客服重置密码。',
      shopNavStore: '商店',
      shopNavWallet: '钱包',
      shopNavLive: '直播',
      shopNavArena: '赛事',
      shopNavProfile: '我的',
      shopStatFollowing: '关注',
      shopStatFollowers: '粉丝',
      shopStatLikes: '获赞',
      shopStatVideos: '视频',
      shopRowEdit: '编辑资料与游戏 ID',
      shopRowTheme: '外观（浅色 / 深色）',
      shopRowLang: '语言设置',
      shopRowNotif: '通知与语言',
      shopRowPw: '修改密码',
      shopRowUpd: '检查更新',
      shopRowApk: '下载 TIVO SHOP',
      shopRowBm: '官方蓝标认证',
      shopRowAbout: '关于 TIVO SHOP',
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
      authWelcome: 'ยินดีต้อนรับกลับ',
      authWelcomeSub: 'เข้าสู่ระบบบัญชีของคุณเพื่อดำเนินการต่อ',
      authSignupTitle: 'สร้างบัญชีใหม่',
      authSignupSub: 'กรอกข้อมูลเพื่อเริ่มต้นใช้งาน',
      authShopSsoTitle: 'เข้าสู่ระบบด้วย TIVO SHOP',
      authShopSsoSub: 'เชื่อมต่อบัญชี TIVO SHOP เข้าสู่ TIVO STUDIO',
      authNamePh: 'ชื่อ / ชื่อช่อง',
      authEmailPh: 'อีเมล',
      authShopIdPh: 'อีเมล TIVO SHOP หรือ TV-ID',
      authPwPh: 'รหัสผ่าน',
      authPw2Ph: 'ยืนยันรหัสผ่าน',
      authRemember: 'จดจำฉันไว้',
      authForgot: 'ลืมรหัสผ่าน?',
      authLoginBtn: 'เข้าสู่ระบบ',
      authSignupBtn: 'สมัครสมาชิก',
      authShopSsoBtn: 'ดำเนินการต่อด้วย TIVO SHOP',
      authOrWith: 'หรือเข้าสู่ระบบด้วย',
      authGoogleBtn: 'ดำเนินการต่อด้วย Google',
      authGoogleShort: 'Google',
      authShopShort: 'TIVO SHOP',
      authNoAcc: 'ยังไม่มีบัญชี?',
      authHaveAcc: 'มีบัญชีอยู่แล้ว?',
      authGoSignup: 'สมัครสมาชิก',
      authGoLogin: 'เข้าสู่ระบบ',
      authBackEmail: 'กลับไปเข้าสู่ระบบด้วยอีเมล',
      authBackStore: 'ร้านค้า',
      authBackLive: 'ไลฟ์',
      authCasterLink: 'Caster Key / มือถือเครื่องที่ 2',
      authForgotMsg: 'กรุณาติดต่อฝ่ายบริการลูกค้า TIVO เพื่อกู้คืนรหัสผ่าน',
      shopNavStore: 'ร้านค้า',
      shopNavWallet: 'กระเป๋า',
      shopNavLive: 'ไลฟ์',
      shopNavArena: 'แข่งขัน',
      shopNavProfile: 'โปรไฟล์',
      shopStatFollowing: 'กำลังติดตาม',
      shopStatFollowers: 'ผู้ติดตาม',
      shopStatLikes: 'ถูกใจ',
      shopStatVideos: 'วิดีโอ',
      shopRowEdit: 'แก้ไขโปรไฟล์และ Game ID',
      shopRowTheme: 'ธีม (สว่าง / มืด)',
      shopRowLang: 'ภาษา',
      shopRowNotif: 'การแจ้งเตือนและภาษา',
      shopRowPw: 'เปลี่ยนรหัสผ่าน',
      shopRowUpd: 'ตรวจสอบอัปเดต',
      shopRowApk: 'ดาวน์โหลด TIVO SHOP',
      shopRowBm: 'ยืนยันตัวตน Blue Mark',
      shopRowAbout: 'เกี่ยวกับ TIVO SHOP',
    },
  };
  const tr = (k) => (I18N[getLang()]?.[k] || I18N.my[k] || k);

  
  function setLang(code) {
    const c = ['my', 'en', 'zh', 'th'].includes(code) ? code : 'my';
    localStorage.setItem('tivo_lang', c);
    localStorage.setItem('tcg_lang', c);
    localStorage.setItem('studio_lang', c);
    document.documentElement.lang = c;
    window.dispatchEvent(new CustomEvent('tivo:lang-changed', { detail: { lang: c } }));
  }

  // =========================================================================
  // MINIMAL LOGIN SCREEN ENGINE (MATCHES 1000025753.jpg — ZERO APPLE / GITHUB)
  // =========================================================================
  function mountMinimalAuthScreen({ platform = 'shop', nativeRoot = null, mountParent = null } = {}) {
    if (!nativeRoot || nativeRoot.dataset.tsMinAuthMounted === '1') return;
    nativeRoot.dataset.tsMinAuthMounted = '1';

    const isSt = platform === 'studio';
    const hostParent = mountParent || nativeRoot.parentElement || document.body;

    const bridge = document.createElement('div');
    bridge.className = 'ts-native-auth-bridge';
    bridge.setAttribute('aria-hidden', 'true');
    if (isSt) {
      while (nativeRoot.firstChild) bridge.appendChild(nativeRoot.firstChild);
      nativeRoot.appendChild(bridge);
    } else {
      nativeRoot.classList.add('ts-native-auth-bridge');
      nativeRoot.setAttribute('aria-hidden', 'true');
    }

    const shell = document.createElement('div');
    shell.id = isSt ? 'tsMinStudioAuth' : 'tsMinShopAuth';
    shell.className = 'ts-min-auth-page';
    if (isSt) nativeRoot.appendChild(shell);
    else hostParent.insertBefore(shell, nativeRoot);

    const nativeScope = isSt ? bridge : nativeRoot;
    let mode = 'login';
    let showPw = false;
    let showPw2 = false;
    const remKey = isSt ? 'tivo_rem_email_studio' : 'tivo_rem_email_shop';
    const state = {
      name: '',
      email: localStorage.getItem(remKey) || '',
      password: '',
      password2: '',
      remember: Boolean(localStorage.getItem(remKey)),
      err: '',
      busy: false,
      shopAccount: null,
      googleClientId: '',
    };

    // Detect active TIVO SHOP account on Studio Login for Google-style 1-Tap Account Chooser!
    if (isSt) {
      const stk = getShopToken();
      const hdrs = stk ? { Authorization: `Bearer ${stk}`, 'x-auth-token': stk } : {};
      fetch(api('/api/suite/shop/me'), { headers: hdrs, credentials: 'include', cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok && d.userId) {
            state.shopAccount = { userId: d.userId, name: d.name || d.userId, email: d.email || '', avatar: d.avatar || '/assets/images/tivo-logo.png?v=4518' };
            render();
          }
        }).catch(() => {});
    }
    // Persist auth token to EVERY native localStorage key discovered by installer + standard keys!
    const persistAuthSession = (token, userObj = null) => {
      const amap = window.__TIVO_AUTH_MAP || {};
      const keys = isSt
        ? [...new Set(['tivo_studio_token', 'studio_token', 'tivo_creator_token', ...(amap.studioTokenKeys || [])])]
        : [...new Set(['tivo_token', 'tcg_token', 'tcg_user_token', 'tivo_user_token', 'auth_token', ...(amap.shopTokenKeys || [])])];
      keys.forEach((k) => { try { localStorage.setItem(k, token); } catch (_) {} });
      if (userObj) {
        const uKeys = isSt ? ['tivo_studio_account', 'studio_account'] : ['tivo_user', 'tcg_user', ...(amap.shopUserKeys || [])];
        uKeys.forEach((k) => { try { localStorage.setItem(k, JSON.stringify(userObj)); } catch (_) {} });
      }
      try {
        document.cookie = `${isSt ? 'tivo_studio_token' : 'tivo_token'}=${encodeURIComponent(token)}; path=/; max-age=7776000; SameSite=Lax`;
      } catch (_) {}
      sessionStorage.removeItem('ts_hb_sent_login');
    };

    // Load Google Client ID (from server env OR installer-discovered native config)
    const amap0 = window.__TIVO_AUTH_MAP || {};
    if (amap0.googleClientId) state.googleClientId = amap0.googleClientId;
    fetch(api('/api/suite/auth/google-config'), { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => { if (d?.ok && d.clientId) state.googleClientId = d.clientId; })
      .catch(() => {});

    const finishGoogleAuth = async (payload) => {
      state.busy = true; showErr(''); render();
      try {
        const r = await (await fetch(api('/api/suite/auth/google'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
          body: JSON.stringify({ platform: isSt ? 'studio' : 'shop', ...payload }),
        })).json();
        if (r.ok && r.token) {
          persistAuthSession(r.token, r.account || r.user || null);
          if (r.needsPassword) {
            state.busy = false; render();
            toast('Google ဖြင့် ဝင်ရောက်ပြီးပါပြီ — အကောင့်စကားဝှက် သတ်မှတ်ပါ', 'success');
            openSetPasswordModal({
              required: true,
              onDone: () => location.replace(isSt ? '/studio.html' : '/profile.html'),
            });
          } else {
            toast('Google ဖြင့် ဝင်ရောက်ပြီးပါပြီ', 'success');
            setTimeout(() => location.replace(isSt ? '/studio.html' : '/profile.html'), 380);
          }
        } else {
          state.busy = false; render();
          showErr(r.error || 'Google ဖြင့် ဝင်ရောက်မှု မအောင်မြင်ပါ');
        }
      } catch (_) {
        state.busy = false; render();
        showErr('Google ချိတ်ဆက်မှု အမှားဖြစ်နေပါသည်');
      }
    };

    const ensureGsiLoaded = (cb) => {
      if (window.google?.accounts) { cb(); return; }
      let sc = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (!sc) {
        sc = document.createElement('script');
        sc.src = 'https://accounts.google.com/gsi/client';
        sc.async = true; sc.defer = true;
        document.head.appendChild(sc);
      }
      sc.addEventListener('load', () => setTimeout(cb, 80), { once: true });
      setTimeout(() => { if (window.google?.accounts) cb(); }, 1200);
    };

    const ICO_MAIL = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>';
    const ICO_LOCK = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    const ICO_USER = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
    const ICO_EYE = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
    const ICO_EYE_OFF = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
    const ICO_ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';
    const ICO_GOOGLE = '<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

    const setNativeVal = (el, val) => {
      if (!el) return;
      el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const showErr = (msg) => {
      state.err = msg || '';
      const box = shell.querySelector('#tsMinErrBox');
      if (box) {
        box.innerHTML = msg ? `${STATUS_ICONS.error}<span>${esc(msg)}</span>` : '';
        box.classList.toggle('show', Boolean(msg));
      }
    };

    // Clean error handling: errors ONLY show when user submits and server returns an error!

    const triggerNativeGoogle = () => {
      showErr('');
      const cid = state.googleClientId || (window.__TIVO_AUTH_MAP && window.__TIVO_AUTH_MAP.googleClientId) || '';
      if (!cid) {
        const gBtn = nativeScope.querySelector('#stAuthGoogleBtn, #stGoogleLoginBtn, #googleLoginBtn, #authGoogleBtn');
        if (gBtn) { gBtn.click(); return; }
        return showErr('Google Client ID မချိတ်ဆက်ရသေးပါ — Email နှင့် စကားဝှက်ဖြင့် တိုက်ရိုက်ဝင်ရောက်ပါ');
      }
      ensureGsiLoaded(() => {
        // 1. Cleanest method: Google OAuth2 Popup TokenClient (ZERO ghost iframe, ALWAYS opens Google Account Picker!)
        if (window.google?.accounts?.oauth2?.initTokenClient) {
          try {
            const client = window.google.accounts.oauth2.initTokenClient({
              client_id: cid,
              scope: 'openid email profile',
              callback: (resp) => {
                if (resp && resp.access_token) {
                  finishGoogleAuth({ accessToken: resp.access_token });
                } else if (resp && resp.error && resp.error !== 'popup_closed_by_user') {
                  showErr('Google ဝင်ရောက်မှု မအောင်မြင်ပါ (' + resp.error + ')');
                }
              },
            });
            client.requestAccessToken({ prompt: 'select_account' });
            return;
          } catch (_) {}
        }
        // 2. Fallback: Google One-Tap ID token
        if (window.google?.accounts?.id) {
          try {
            window.google.accounts.id.initialize({
              client_id: cid,
              callback: (resp) => { if (resp?.credential) finishGoogleAuth({ credential: resp.credential }); },
            });
            window.google.accounts.id.prompt();
            return;
          } catch (_) {}
        }
        showErr('Google ဝန်ဆောင်မှု ဖွင့်၍မရပါ — Email နှင့် စကားဝှက်ဖြင့် ဝင်ရောက်ပါ');
      });
    };

    const authorizeShopToStudio = async () => {
      const shopTk = getShopToken();
      state.busy = true; showErr(''); render();
      try {
        const hdrs = { 'Content-Type': 'application/json' };
        if (shopTk) { hdrs.Authorization = `Bearer ${shopTk}`; hdrs['x-auth-token'] = shopTk; }
        const r = await (await fetch(api('/api/suite/studio/shop-sso'), {
          method: 'POST', headers: hdrs, credentials: 'include', body: JSON.stringify({}),
        })).json();
        if (r.ok && r.token) {
          persistAuthSession(r.token, r.studioAccount || null);
          toast('TIVO SHOP ဖြင့် TIVO STUDIO ချိတ်ဆက်ဝင်ရောက်ပြီးပါပြီ', 'success');
          setTimeout(() => location.replace('/studio.html'), 380);
          return;
        }
        state.busy = false; mode = 'shop_sso'; render();
        showErr(r.error || 'TIVO SHOP အကောင့် ပြန်လည်အတည်ပြုပါ');
      } catch (_) {
        state.busy = false; mode = 'shop_sso'; render();
        showErr('ချိတ်ဆက်မှု အမှားဖြစ်နေပါသည်');
      }
    };

    const triggerShopSso = () => {
      if (state.shopAccount) {
        mode = 'shop_consent'; state.err = ''; render();
      } else {
        mode = 'shop_sso'; state.err = ''; render();
      }
    };

    const submitNativeAuth = async () => {
      if (mode === 'shop_sso') {
        if (!state.email.trim()) return showErr('TIVO SHOP Email သို့မဟုတ် TV-ID ထည့်သွင်းပါ');
        state.busy = true; showErr(''); render();
        try {
          const r = await (await fetch(api('/api/suite/studio/shop-sso'), {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
            body: JSON.stringify({ identifier: state.email.trim(), password: state.password }),
          })).json();
          if (r.ok && r.token) {
            persistAuthSession(r.token, r.studioAccount || null);
            toast('TIVO SHOP အကောင့်ဖြင့် ဝင်ရောက်ပြီးပါပြီ', 'success');
            setTimeout(() => location.reload(), 380);
          } else {
            state.busy = false; render();
            showErr(r.error || 'TIVO SHOP အကောင့် သို့မဟုတ် စကားဝှက် မမှန်ပါ');
          }
        } catch (_) {
          state.busy = false; render();
          showErr('ချိတ်ဆက်မှု အမှားဖြစ်နေပါသည်');
        }
        return;
      }

      if (!state.email.trim() || !state.password) {
        return showErr('Email နှင့် Password အပြည့်အစုံ ထည့်သွင်းပါ');
      }
      if (mode === 'signup' && state.password2 && state.password !== state.password2) {
        return showErr('စကားဝှက် ၂ ခု မကိုက်ညီပါ');
      }
      if (state.remember) localStorage.setItem(remKey, state.email.trim());
      else localStorage.removeItem(remKey);

      showErr('');
      state.busy = true; render();

      try {
        const amap = window.__TIVO_AUTH_MAP || {};
        const nativeUrl = isSt
          ? (mode === 'signup' ? amap.studioRegisterUrl : amap.studioLoginUrl)
          : (mode === 'signup' ? amap.shopRegisterUrl : amap.shopLoginUrl);
        let r = null;

        // 1. Try native server.js auth route FIRST if discovered (100% native token & password format!)
        if (nativeUrl) {
          try {
            const nr = await fetch(api(nativeUrl), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({
                name: state.name.trim(),
                channelName: state.name.trim(),
                username: state.name.trim(),
                email: state.email.trim(),
                identifier: state.email.trim(),
                login: state.email.trim(),
                password: state.password,
              }),
            });
            const nj = await nr.json().catch(() => null);
            if (nj && (nj.ok || nj.token)) r = nj;
            else if (nj && nj.error && nr.status !== 404) r = nj;
          } catch (_) {}
        }

        // 2. Fallback to suite direct auth endpoint (backed by global server.js session bridge!)
        if (!r || (!r.ok && !r.token)) {
          const sr = await fetch(api('/api/suite/auth/direct'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              platform: isSt ? 'studio' : 'shop',
              mode,
              name: state.name.trim(),
              email: state.email.trim(),
              password: state.password,
            }),
          });
          const sj = await sr.json().catch(() => null);
          if (sj && (sj.ok || sj.token)) r = sj;
          else if (!r && sj) r = sj;
        }

        const tok = r?.token || r?.sessionToken || r?.accessToken || '';
        if (r && (r.ok || tok) && tok) {
          persistAuthSession(tok, r.account || r.studioAccount || r.user || null);
          toast(
            isSt
              ? (mode === 'signup' ? 'Studio အကောင့်သစ် ဖွင့်ပြီးပါပြီ' : 'TIVO STUDIO ဝင်ရောက်ပြီးပါပြီ')
              : (mode === 'signup' ? 'အကောင့်သစ် ဖွင့်ပြီးပါပြီ' : 'TIVO SHOP ဝင်ရောက်ပြီးပါပြီ'),
            'success'
          );
          setTimeout(() => location.replace(isSt ? '/studio.html' : '/profile.html'), 380);
          return;
        }
        state.busy = false; render();
        showErr(r?.error || r?.message || 'အကောင့် သို့မဟုတ် စကားဝှက် မမှန်ကန်ပါ');
      } catch (_) {
        state.busy = false; render();
        showErr('ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ — ထပ်မံကြိုးစားပါ');
      }
    };

    const render = () => {
      const lang = getLang();
      const logoSrc = isSt ? '/assets/images/studio-logo.png?v=4518' : '/assets/images/tivo-logo.png?v=4518';
      const titleTxt = mode === 'shop_sso' ? tr('authShopSsoTitle') : (mode === 'signup' ? tr('authSignupTitle') : tr('authWelcome'));
      const subTxt = mode === 'shop_sso' ? tr('authShopSsoSub') : (mode === 'signup' ? tr('authSignupSub') : tr('authWelcomeSub'));
      const ctaTxt = mode === 'shop_sso' ? tr('authShopSsoBtn') : (mode === 'signup' ? tr('authSignupBtn') : tr('authLoginBtn'));
      const backHref = isSt ? '/live.html' : '/';
      const backLbl = isSt ? tr('authBackLive') : tr('authBackStore');

      shell.innerHTML = `
        <div class="ts-min-top-util">
          <div style="display:flex;align-items:center;gap:6px;">
            <select id="tsMinLangSel" class="ts-min-lang-sel" aria-label="Language">
              <option value="my" ${lang === 'my' ? 'selected' : ''}>မြန်မာ</option>
              <option value="en" ${lang === 'en' ? 'selected' : ''}>English</option>
              <option value="zh" ${lang === 'zh' ? 'selected' : ''}>中文</option>
              <option value="th" ${lang === 'th' ? 'selected' : ''}>ไทย</option>
            </select>
            <button type="button" id="tsMinThemeBtn" class="ts-min-util-btn" style="padding:6px 10px;" aria-label="Theme">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>
            </button>
          </div>
        </div>

        <div class="ts-min-card">
          ${mode === 'shop_consent' && state.shopAccount ? `
            <div class="ts-oauth-bridge">
              <img class="ts-oauth-app-ico" src="/assets/images/tivo-logo.png?v=4518" alt="TIVO SHOP"/>
              <span class="ts-oauth-link-dot">${STATUS_ICONS.success}</span>
              <img class="ts-oauth-app-ico" src="/assets/images/studio-logo.png?v=4518" alt="TIVO STUDIO"/>
            </div>
            <h1 class="ts-min-title" style="font-size:20px;">TIVO STUDIO ကို ခွင့်ပြုမည်လား?</h1>
            <p class="ts-min-sub" style="margin-bottom:14px;">TIVO SHOP အကောင့်ဖြင့် TIVO STUDIO သို့ လုံခြုံစွာ ချိတ်ဆက်ဝင်ရောက်မည်</p>
            <div class="ts-oauth-user-box">
              <img src="${esc(state.shopAccount.avatar)}" alt=""/>
              <div style="min-width:0;flex:1;">
                <strong style="display:block;font-size:13.5px;color:#FFFFFF;">${esc(state.shopAccount.name)}</strong>
                <small style="display:block;font-size:11.5px;color:#7DD3FC;">${esc(state.shopAccount.userId)}${state.shopAccount.email ? ` • ${esc(state.shopAccount.email)}` : ''}</small>
              </div>
              <span class="ts-pill ts-pill-green">TIVO SHOP</span>
            </div>
            <ul class="ts-oauth-scopes">
              <li>${STATUS_ICONS.success}<span>ပရိုဖိုင် အချက်အလက်နှင့် TV-ID ချိတ်ဆက်ခြင်း</span></li>
              <li>${STATUS_ICONS.success}<span>Live လက်ဆောင်ဝင်ငွေနှင့် Wallet ငွေထုတ်စနစ်</span></li>
              <li>${STATUS_ICONS.success}<span>TIVO SHOP Live စခရင်တွင် တိုက်ရိုက်ထုတ်လွှင့်ပြသခြင်း</span></li>
            </ul>
            <div id="tsMinErrBox" class="ts-min-err ${state.err ? 'show' : ''}">${state.err ? `${STATUS_ICONS.error}<span>${esc(state.err)}</span>` : ''}</div>
            <button type="button" id="tsOAuthApproveBtn" class="ts-min-cta" style="background:linear-gradient(135deg,#10B981,#059669)!important;" ${state.busy ? 'disabled' : ''}>
              ${state.busy ? '<span class="ts-spinner"></span>' : ''}
              <span>ခွင့်ပြု၍ TIVO STUDIO ဝင်မည်</span>
              ${!state.busy ? `<span class="ts-min-cta-arr">${ICO_ARROW}</span>` : ''}
            </button>
            <div class="ts-min-switch" style="margin-top:12px;">
              <button type="button" id="tsOAuthCancelBtn">ပယ်ဖျက်မည် / အခြားအကောင့်သုံးမည်</button>
            </div>
          ` : `
          <div class="ts-min-logo-wrap">
            <img class="ts-min-logo" src="${logoSrc}" alt="${isSt ? 'TIVO STUDIO' : 'TIVO SHOP'}"/>
          </div>
          <h1 class="ts-min-title">${esc(titleTxt)}</h1>
          <p class="ts-min-sub">${esc(subTxt)}</p>

          <div id="tsMinErrBox" class="ts-min-err ${state.err ? 'show' : ''}">${state.err ? `${STATUS_ICONS.error}<span>${esc(state.err)}</span>` : ''}</div>

          ${(isSt && mode === 'login' && state.shopAccount) ? `<button type="button" id="tsMinShopQuickChip" class="ts-shop-acct-chip">
            <img class="ts-shop-acct-av" src="${esc(state.shopAccount.avatar)}" alt=""/>
            <span class="ts-shop-acct-meta">
              <strong>${esc(state.shopAccount.name)} (${esc(state.shopAccount.userId)})</strong>
              <small>TIVO SHOP ဖြင့် ဆက်လက်ဝင်မည်</small>
            </span>
            <span style="color:#34D399;flex-shrink:0;">${ICO_ARROW}</span>
          </button>` : ''}

          <form id="tsMinForm" novalidate>
            ${mode === 'signup' ? `<div class="ts-min-field">
              <span class="ts-min-ico-l">${ICO_USER}</span>
              <input id="tsMinName" type="text" class="ts-min-inp" value="${esc(state.name)}" placeholder="${esc(tr('authNamePh'))}" autocomplete="name"/>
            </div>` : ''}

            <div class="ts-min-field">
              <span class="ts-min-ico-l">${ICO_MAIL}</span>
              <input id="tsMinEmail" type="email" class="ts-min-inp" value="${esc(state.email)}" placeholder="${esc(mode === 'shop_sso' ? tr('authShopIdPh') : tr('authEmailPh'))}" autocomplete="email"/>
            </div>

            <div class="ts-min-field">
              <span class="ts-min-ico-l">${ICO_LOCK}</span>
              <input id="tsMinPw" type="${showPw ? 'text' : 'password'}" class="ts-min-inp has-eye" value="${esc(state.password)}" placeholder="${esc(tr('authPwPh'))}" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"/>
              <button type="button" id="tsMinEye1" class="ts-min-eye" aria-label="Toggle Password">${showPw ? ICO_EYE_OFF : ICO_EYE}</button>
            </div>

            ${mode === 'signup' ? `<div class="ts-min-field">
              <span class="ts-min-ico-l">${ICO_LOCK}</span>
              <input id="tsMinPw2" type="${showPw2 ? 'text' : 'password'}" class="ts-min-inp has-eye" value="${esc(state.password2)}" placeholder="${esc(tr('authPw2Ph'))}" autocomplete="new-password"/>
              <button type="button" id="tsMinEye2" class="ts-min-eye" aria-label="Toggle Confirm Password">${showPw2 ? ICO_EYE_OFF : ICO_EYE}</button>
            </div>` : ''}

            ${mode === 'login' ? `<div class="ts-min-meta-row">
              <label class="ts-min-rem"><input type="checkbox" id="tsMinRem" ${state.remember ? 'checked' : ''}/><span>${esc(tr('authRemember'))}</span></label>
              <button type="button" id="tsMinForgot" class="ts-min-forgot">${esc(tr('authForgot'))}</button>
            </div>` : ''}

            <button type="submit" id="tsMinSubmit" class="ts-min-cta" ${state.busy ? 'disabled' : ''}>
              ${state.busy ? '<span class="ts-spinner"></span>' : ''}
              <span>${esc(ctaTxt)}</span>
              ${!state.busy ? `<span class="ts-min-cta-arr">${ICO_ARROW}</span>` : ''}
            </button>
          </form>

          ${mode !== 'shop_sso' ? `
            <div class="ts-min-div"><span>${esc(tr('authOrWith'))}</span></div>
            <div class="ts-min-providers ${isSt ? 'cols-2' : 'cols-1'}">
              <button type="button" id="tsMinGoogleBtn" class="ts-min-prov-btn">${ICO_GOOGLE}<span>${esc(isSt ? tr('authGoogleShort') : tr('authGoogleBtn'))}</span></button>
              ${isSt ? `<button type="button" id="tsMinShopBtn" class="ts-min-prov-btn"><img src="/assets/images/tivo-logo.png?v=4518" alt="TIVO SHOP"/><span>${esc(tr('authShopShort'))}</span></button>` : ''}
            </div>
            <div class="ts-min-switch">
              <span>${esc(mode === 'signup' ? tr('authHaveAcc') : tr('authNoAcc'))}</span>
              <button type="button" id="tsMinModeToggle">${esc(mode === 'signup' ? tr('authGoLogin') : tr('authGoSignup'))}</button>
            </div>
          ` : `
            <div class="ts-min-switch">
              <button type="button" id="tsMinBackEmail">${esc(tr('authBackEmail'))}</button>
            </div>
          `}
          `}
        </div>

        ${isSt ? `<div class="ts-min-extra-foot">
          <button type="button" id="tsMinApkLink" class="ts-min-foot-pill">TIVO STUDIO APK ဒေါင်းလုဒ်</button>
        </div>` : ''}
      `;

      shell.querySelector('#tsMinName')?.addEventListener('input', (e) => { state.name = e.target.value; });
      shell.querySelector('#tsMinEmail')?.addEventListener('input', (e) => { state.email = e.target.value; });
      shell.querySelector('#tsMinPw')?.addEventListener('input', (e) => { state.password = e.target.value; });
      shell.querySelector('#tsMinPw2')?.addEventListener('input', (e) => { state.password2 = e.target.value; });
      shell.querySelector('#tsMinRem')?.addEventListener('change', (e) => { state.remember = e.target.checked; });

      shell.querySelector('#tsMinEye1')?.addEventListener('click', () => { showPw = !showPw; render(); });
      shell.querySelector('#tsMinEye2')?.addEventListener('click', () => { showPw2 = !showPw2; render(); });
      shell.querySelector('#tsMinForgot')?.addEventListener('click', () => toast(tr('authForgotMsg'), 'info'));
      shell.querySelector('#tsMinLangSel')?.addEventListener('change', (e) => setLang(e.target.value));
      shell.querySelector('#tsMinThemeBtn')?.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('tivo_theme', next);
      });
      shell.querySelector('#tsMinForm')?.addEventListener('submit', (e) => { e.preventDefault(); submitNativeAuth(); });
      shell.querySelector('#tsMinGoogleBtn')?.addEventListener('click', triggerNativeGoogle);
      shell.querySelector('#tsMinShopBtn')?.addEventListener('click', triggerShopSso);
      shell.querySelector('#tsMinShopQuickChip')?.addEventListener('click', triggerShopSso);
      shell.querySelector('#tsMinModeToggle')?.addEventListener('click', () => { mode = mode === 'login' ? 'signup' : 'login'; state.err = ''; render(); });
      shell.querySelector('#tsMinBackEmail')?.addEventListener('click', () => { mode = 'login'; state.err = ''; render(); });
      shell.querySelector('#tsOAuthApproveBtn')?.addEventListener('click', authorizeShopToStudio);
      shell.querySelector('#tsOAuthCancelBtn')?.addEventListener('click', () => { mode = 'login'; state.err = ''; render(); });
      shell.querySelector('#tsMinApkLink')?.addEventListener('click', () => openPlayStoreApkCard({ platform: 'studio' }));
      shell.querySelector('#tsMinCasterBtn')?.addEventListener('click', () => {
        const det = nativeScope.querySelector('details, [id*="Caster"], [id*="Phone2"]');
        if (!det) return toast('Caster Key / Phone 2', 'info');
        document.getElementById('tsCasterModal')?.remove();
        const ov = document.createElement('div'); ov.id = 'tsCasterModal'; ov.className = 'ts-modal-ov';
        ov.innerHTML = `<div class="ts-modal-box" style="max-width:410px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <strong style="font-size:15px;">${esc(tr('authCasterLink'))}</strong>
            <button type="button" id="tsCmX" class="ts-btn ts-btn-sm">✕</button>
          </div>
          <div id="tsCmHost"></div>
        </div>`;
        document.body.appendChild(ov);
        if (det.tagName === 'DETAILS') det.open = true;
        ov.querySelector('#tsCmHost').appendChild(det);
        ov.querySelector('#tsCmX').onclick = () => { nativeScope.appendChild(det); ov.remove(); };
      });
    };

    window.addEventListener('tivo:lang-changed', render);
    render();
  }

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
  
  // Clean Set-Password Modal for Google-Signed-In Accounts (Required for Blue Mark & 2nd-Phone Security!)
  function openSetPasswordModal({ required = false, onDone = null } = {}) {
    document.getElementById('tsSetPwModal')?.remove();
    const ov = document.createElement('div');
    ov.id = 'tsSetPwModal';
    ov.className = 'ts-modal-ov';
    ov.style.zIndex = '11250';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:420px;">
      <div class="ts-modal-hdr">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span class="ts-ico-box"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>
          <strong style="font-size:15px;color:#FFFFFF;">အကောင့်စကားဝှက် သတ်မှတ်ရန်</strong>
        </div>
        ${!required ? '<button type="button" id="tsSpwX" class="ts-close-x" aria-label="Close">✕</button>' : ''}
      </div>
      <div class="ts-card" style="font-size:12.5px;color:#CBD5E1;line-height:1.55;">
        Google အကောင့်ဖြင့် ဝင်ရောက်ထားသောကြောင့် Blue Mark လျှောက်ထားခြင်းနှင့် ဖုန်း ၂ လုံး လုံခြုံရေးအတွက် အကောင့်စကားဝှက် (အနည်းဆုံး ၆ လုံး) သတ်မှတ်ထားပါ။
      </div>
      <label class="ts-lbl">စကားဝှက်အသစ် (အနည်းဆုံး ၆ လုံး) *</label>
      <input id="tsSpw1" type="password" class="ts-input" placeholder="စကားဝှက်အသစ်"/>
      <label class="ts-lbl">စကားဝှက် ထပ်မံအတည်ပြုပါ *</label>
      <input id="tsSpw2" type="password" class="ts-input" placeholder="စကားဝှက် ထပ်မံထည့်ပါ"/>
      <div id="tsSpwMsg" class="ts-field-msg is-hint"></div>
      <button type="button" id="tsSpwSave" class="ts-btn ts-btn-primary ts-btn-block" style="margin-top:12px;">စကားဝှက် သိမ်းဆည်းမည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsSpwX')?.addEventListener('click', () => ov.remove());
    ov.querySelector('#tsSpwSave').onclick = async () => {
      const p1 = ov.querySelector('#tsSpw1').value.trim();
      const p2 = ov.querySelector('#tsSpw2').value.trim();
      const msg = ov.querySelector('#tsSpwMsg');
      if (p1.length < 6) { msg.className = 'ts-field-msg is-invalid'; msg.textContent = 'စကားဝှက်သည် အနည်းဆုံး ၆ လုံး ရှိရပါမည်'; return; }
      if (p1 !== p2) { msg.className = 'ts-field-msg is-invalid'; msg.textContent = 'စကားဝှက် ၂ ခု မကိုက်ညီပါ'; return; }
      const btn = ov.querySelector('#tsSpwSave'); btn.disabled = true;
      try {
        const r = await (await fetch(api('/api/suite/auth/set-password'), {
          method: 'POST', headers: authHdr(), credentials: 'include',
          body: JSON.stringify({ password: p1 }),
        })).json();
        if (r.ok) {
          toast(r.message || 'အကောင့်စကားဝှက် သတ်မှတ်ပြီးပါပြီ', 'success');
          ov.remove();
          if (typeof onDone === 'function') onDone();
        } else {
          msg.className = 'ts-field-msg is-invalid'; msg.textContent = r.error || 'မအောင်မြင်ပါ';
          btn.disabled = false;
        }
      } catch (_) {
        msg.className = 'ts-field-msg is-invalid'; msg.textContent = 'ချိတ်ဆက်မှု အမှား';
        btn.disabled = false;
      }
    };
  }

  async function openBlueMarkWizard() {
    // Let server verify token or session cookie directly so logged-in users are never falsely blocked
    document.getElementById('tsBlueMarkModal')?.remove();
    const ov = document.createElement('div');
    ov.id = 'tsBlueMarkModal';
    ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div style="display:flex;align-items:center;gap:10px;"><span class="ts-bm-crest" style="width:36px;height:36px;border-radius:11px;"><svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.7-1.1 3.2 1.1 3.2-3 1.7-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.7 1.1-3.2-1.1-3.2 3-1.7.9-3.3 3.4.5L12 2zm-1.2 13.4l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z"/></svg></span><div><strong style="display:block;font-size:15px;">တရားဝင် Blue Mark အတည်ပြုစနစ်</strong><small style="color:#7DD3FC;font-size:11px;">1-Month Free Trial • Live Face Scan</small></div></div>
        <button type="button" id="tsBmX" class="ts-close-x" aria-label="Close">✕</button>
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
      const form = { fullName: '', age: '', phone: '', gmail: '', accountPassword: '', facePhotoBase64: '', faceLivenessScore: 0, faceSharpnessScore: 0, isFreeTrial: Boolean(stRes.trialEligible), planMonths: 1, paymentMethod: 'bank', bankName: banks[0]?.name || 'KBZPay', txId: '', slipBase64: '' };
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
            ${stRes.hasPassword === false ? `<div class="ts-card" style="border-color:rgba(245,158,11,0.55);background:rgba(245,158,11,0.12);margin-top:8px;">
              <strong style="display:block;font-size:12.5px;color:#FBBF24;">Google အကောင့်အတွက် စကားဝှက် မသတ်မှတ်ရသေးပါ</strong>
              <div style="font-size:11.5px;color:#E2E8F0;margin:4px 0 8px;">Blue Mark လျှောက်ထားရန် လက်ရှိအကောင့်စကားဝှက် ကိုက်ညီရန်လိုအပ်ပါသည်။</div>
              <button type="button" id="bmSetPwNow" class="ts-btn ts-btn-gold ts-btn-sm">စကားဝှက် အခုသတ်မှတ်မည်</button>
            </div>` : `<label class="ts-lbl">လက်ရှိ အကောင့်စကားဝှက် (Account Password) *</label>
            <input id="bmPin" type="password" class="ts-input" value="${esc(form.accountPassword)}" placeholder="လက်ရှိအသုံးပြုနေသော အကောင့်စကားဝှက်"/>`}
            <div id="bmValMsg" class="ts-field-msg is-hint">အချက်အလက်အားလုံး အမှန်ဖြည့်ပြီး ရှေ့ဆက်မည် နှိပ်ပါ</div>
            <div class="ts-wizard-foot" style="margin-top:12px;">
              <button type="button" id="bmCancel1" class="ts-btn ts-btn-ghost ts-btn-sm">ပိတ်မည်</button>
              <button type="button" id="bmNext1" class="ts-btn ts-btn-primary">ရှေ့ဆက်မည်</button>
            </div>`;
          body.querySelector('#bmCancel1').onclick = closeAll;
          body.querySelector('#bmSetPwNow')?.addEventListener('click', () => openSetPasswordModal({ onDone: () => { stRes.hasPassword = true; renderStep(); } }));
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
            form.accountPassword = (body.querySelector('#bmPin')?.value || '').trim();
            const minA = Number(stRes.minAge || 16);
            const okName = form.fullName.length >= 2;
            const okAge = Number(form.age) >= minA && Number(form.age) <= 100;
            const okPhone = form.phone.length >= 7;
            const okMail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.gmail);
            const okPin = stRes.hasPassword !== false && form.accountPassword.length >= 4;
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
              : !okPin ? (stRes.hasPassword === false ? 'စကားဝှက် အရင်သတ်မှတ်ပါ' : 'လက်ရှိ အကောင့်စကားဝှက် ထည့်သွင်းပါ') : '';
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
                  <label class="ts-lbl">ငွေလွှဲမည့် ဘဏ်ရွေးချယ်ပါ *</label>
                  ${renderBankPicker(form.bankName || 'KBZPay', 'bmBankGrid')}
                  <div class="ts-card" style="font-size:12px;color:#BAE6FD;margin-top:6px;">
                    ${banks.length ? banks.map((b) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);"><span><strong>${esc(b.name)}</strong>: ${esc(b.number)} (${esc(b.accountName)})</span><button type="button" class="ts-id-copy-btn bm-copy-acc" data-num="${esc(b.number)}">Copy</button></div>`).join('') : '<div>KBZPay / WavePay သို့ ငွေလွှဲပြီး TX ID နှင့် စလစ်ပုံ တင်ပါ</div>'}
                  </div>
                  <input id="bmBank" type="hidden" value="${esc(form.bankName || 'KBZPay')}"/>
                  <label class="ts-lbl">ငွေလွှဲနံပါတ် (TX ID) *</label>
                  <input id="bmTx" class="ts-input" value="${esc(form.txId)}" placeholder="ငွေလွှဲနံပါတ် (TX ID)"/>
                  <label class="ts-lbl">ငွေလွှဲစလစ်ပုံ (Slip)</label>
                  <input id="bmSlip" type="file" accept="image/*" class="ts-file-hidden"/>
                  <button type="button" id="bmSlipPickBtn" class="ts-file-ui"><span class="ts-file-ui-left"><span class="ts-file-ui-ico"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></span><span id="bmSlipPickTxt" class="ts-file-ui-txt">${form.slipBase64 ? 'စလစ်ပုံ တင်ထားပြီး ✓' : 'ငွေလွှဲစလစ်ပုံ ရွေးမည်'}</span></span><span class="ts-file-ui-pill">ရွေးမည်</span></button>
                  <div id="bmSlipPrev" style="margin-top:6px;">${form.slipBase64 ? `<img src="${form.slipBase64}" style="max-height:110px;border-radius:10px;border:1px solid rgba(56,189,248,0.4);" alt="Slip"/>` : ''}</div>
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
          wireBankPicker(body, 'bmBankGrid', (bk) => { form.bankName = bk; const h = body.querySelector('#bmBank'); if (h) h.value = bk; });
          body.querySelectorAll('.bm-copy-acc').forEach((cb) => {
            cb.onclick = () => {
              const num = cb.dataset.num || '';
              if (navigator.clipboard?.writeText) navigator.clipboard.writeText(num).catch(() => {});
              toast(`အကောင့်နံပါတ် (${num}) ကော်ပီကူးပြီးပါပြီ`, 'success');
            };
          });
          body.querySelector('#bmSlipPickBtn')?.addEventListener('click', () => body.querySelector('#bmSlip')?.click());
          body.querySelector('#bmSlip')?.addEventListener('change', (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            const txtEl = body.querySelector('#bmSlipPickTxt'); if (txtEl) txtEl.textContent = f.name;
            body.querySelector('#bmSlipPickBtn')?.classList.add('has-file');
            const rd = new FileReader();
            rd.onload = () => {
              form.slipBase64 = String(rd.result || '');
              const prev = body.querySelector('#bmSlipPrev');
              if (prev) prev.innerHTML = `<img src="${form.slipBase64}" style="max-height:110px;border-radius:10px;border:1px solid rgba(56,189,248,0.4);" alt="Slip"/>`;
            };
            rd.readAsDataURL(f);
          });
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
    const CURRENT_VER = '45.18.0';
    const appName = pl === 'studio' ? 'TIVO STUDIO' : 'TIVO SHOP';
    const appLogo = pl === 'studio' ? '/assets/images/studio-logo.png?v=4518' : '/assets/images/tivo-logo.png?v=4518';

    document.getElementById('tsUpdModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsUpdModal'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:440px;">
      <div class="ts-upd-hdr">
        <span class="ts-upd-title">${appName} • အပ်ဒိတ်</span>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <button type="button" id="tsUpdRecheck" class="ts-btn ts-btn-sm">ပြန်စစ်</button>
          <button type="button" id="tsUpdX" class="ts-close-x" aria-label="Close">✕</button>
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
        if (!d?.ok || !rel || !rel.enabled || !isNewAdminRelease(rel, CURRENT_VER)) {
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
          if (rel.releaseId) localStorage.setItem(`tivo_applied_rel_${pl}`, String(rel.releaseId));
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
      const forLbl = inp.id ? document.querySelector(`label[for="${CSS.escape(inp.id)}"]`) : null;
      if (forLbl && (forLbl.querySelector('svg') || /ဓာတ်ပုံ|Slip|စလစ်/i.test(forLbl.textContent || ''))) { inp.classList.add('ts-file-hidden'); return; }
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
      const icon = isStudio ? '/assets/images/studio-logo.png?v=4518' : '/assets/images/tivo-logo.png?v=4518';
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

  function isNewAdminRelease(rel, currentVer = '45.18.0') {
    if (!rel || !rel.enabled || !rel.releaseId) return false;
    const appliedId = localStorage.getItem(`tivo_applied_rel_${platformName}`) || '';
    if (appliedId && appliedId === String(rel.releaseId)) return false;
    // Also check if release version is older than current build unless freshly re-published
    const cmp = (a, b) => {
      const pa = String(a || '0').split('.').map((n) => parseInt(n, 10) || 0);
      const pb = String(b || '0').split('.').map((n) => parseInt(n, 10) || 0);
      for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
      }
      return 0;
    };
    if (cmp(rel.latestVersion, currentVer) < 0) return false;
    return true;
  }

  async function checkAdminPublishedUpdateQuietly() {
    if (isAdmin || isLiveWatchOrBroadcastActive()) return;
    if (location.pathname.toLowerCase().includes('auth')) return;
    try {
      const d = await (await fetch(api(`/api/suite/release-info?platform=${platformName}`), { cache: 'no-store' })).json();
      const rel = d?.release;
      if (!d?.ok || !isNewAdminRelease(rel, '45.18.0')) return;
      const key = String(rel.releaseId);
      if (sessionStorage.getItem(`ts_upd_seen_${platformName}_${key}`) === '1') return;
      sessionStorage.setItem(`ts_upd_seen_${platformName}_${key}`, '1');
      if (!isLiveWatchOrBroadcastActive()) openOfficialUpdateModal(platformName);
    } catch (_) {}
  }

  function bootSharedUi() {
    upgradeAllFileInputs(document);
    sanitizeVisibleAdminWords();
    applyFullSiteLanguage(document.body);
    setTimeout(() => { sanitizeVisibleAdminWords(); applyFullSiteLanguage(document.body); }, 950);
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
          // Add matching seasonal pill on Studio Bottom-Nav Live Tab (identical to TIVO SHOP!)
          const liveNav = document.querySelector('.st-bottom-nav [data-st-nav="broadcast"]');
          if (liveNav && !document.getElementById('stNavFestTag')) {
            const nt = document.createElement('span');
            nt.id = 'stNavFestTag';
            nt.className = 'st-bnav-fest-tag';
            nt.style.background = meta.bg;
            nt.textContent = meta.badge;
            liveNav.appendChild(nt);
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
    const icon = ad.iconUrl || (isSt ? '/assets/images/studio-logo.png?v=4518' : '/assets/images/tivo-logo.png?v=4518');
    const apkUrl = ad.apkUrl || (isSt ? '/api/v48/download-studio-apk' : '/api/v48/download-shop-apk');
    const headline = ad.headline || (isSt ? 'TIVO STUDIO APK ကို ဖုန်းထဲတိုက်ရိုက်ထည့်သွင်းပြီး HD Live လွှင့်ပါ။' : 'TIVO SHOP APK ကို ဖုန်းထဲတိုက်ရိုက်ထည့်သွင်း အသုံးပြုပါ။');

    const ov = document.createElement('div');
    ov.id = 'tsAdOv';
    ov.className = 'ts-ad-ov';
    ov.innerHTML = `<div class="ts-play-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="ts-pill ts-pill-green">Official Verified App</span>
        <button type="button" id="tsPlayClose" class="ts-close-x" aria-label="Close">✕</button>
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
        <div><strong>v45.18.0</strong><small>Official</small></div>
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
      : `<div style="text-align:center;padding:24px;"><img src="${esc(ad.iconUrl || '/assets/images/tivo-logo.png?v=4518')}" style="width:76px;height:76px;border-radius:18px;margin-bottom:10px;" alt=""/><strong style="display:block;font-size:18px;color:#FFFFFF;">${esc(ad.title)}</strong></div>`;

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
    BANK_BRANDS, renderBankPicker, wireBankPicker, attachIdCopyButton, attachAvatarCameraBadge, spawnYouTubeHearts, playCinematicGiftEffect,
    openSetPasswordModal, applyFullSiteLanguage, isNewAdminRelease,
    setLang, mountMinimalAuthScreen,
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
