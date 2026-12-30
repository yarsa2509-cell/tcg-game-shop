(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('admin')) return;

  let memPin = '', memToken = '', stateData = null, activeSysSub = 'update';
  const subTabs = { ord: 'cfg', bm: 'search', dev: 'multi', sup: 'notif', ads: 'shop' };
  function getAdminCreds() {
    if (!memPin) {
      for (const k of ['tivo_admin_pin', 'admin_pin', 'tcg_admin_pin', 'adm_pin']) {
        const v = sessionStorage.getItem(k) || localStorage.getItem(k);
        if (v && v.trim().length >= 4) { memPin = v.trim(); break; }
      }
      const pi = document.querySelector('#admPinInput, #adminPinInput');
      if (!memPin && pi && pi.value && pi.value.trim().length >= 4) memPin = pi.value.trim();
    }
    if (!memToken) {
      for (const k of ['tivo_admin_token', 'admin_token', 'tcg_admin_token', 'adm_token']) {
        const v = sessionStorage.getItem(k) || localStorage.getItem(k);
        if (v && v.trim().length >= 8) { memToken = v.trim(); break; }
      }
    }
    return { pin: memPin, token: memToken };
  }
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const u = typeof input === 'string' ? input : (input?.url || '');
    try {
      const h = init?.headers;
      if (h) {
        const g = (k) => (typeof h.get === 'function' ? h.get(k) : (h[k] || h[k.toLowerCase()] || h[k.toUpperCase()]));
        const hp = g('x-admin-pin') || g('X-Admin-Pin');
        const ht = g('x-admin-token') || g('X-Admin-Token') || String(g('authorization') || g('Authorization') || '').replace(/^Bearer\s+/i, '');
        let got = false;
        if (hp && String(hp).trim().length >= 4 && !memPin) { memPin = String(hp).trim(); got = true; }
        if (ht && String(ht).trim().length >= 8 && !memToken) { memToken = String(ht).trim(); got = true; }
        if (got && !u.includes('/api/suite/admin/')) setTimeout(loadAdminSuite, 180);
      }
    } catch (_) {}
    const res = await origFetch(input, init);
    if (u.includes('/api/admin/') && res.ok && !u.includes('/api/suite/')) {
      try {
        if (u.includes('/login')) {
          const j = await res.clone().json();
          if (j?.token) memToken = String(j.token).trim();
          if (j?.adminToken) memToken = String(j.adminToken).trim();
          if (init?.body) {
            const p = JSON.parse(String(init.body));
            if (p.pin) memPin = String(p.pin).trim();
          }
          setTimeout(loadAdminSuite, 220);
        } else if (!stateData) {
          setTimeout(loadAdminSuite, 300);
        }
      } catch (_) {}
    }
    return res;
  };
  document.addEventListener('submit', (e) => {
    const pi = e.target?.querySelector?.('#admPinInput, #adminPinInput, input[type="password"]');
    if (pi && pi.value) memPin = String(pi.value).trim();
  }, true);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtSec = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };
  const hdr = () => {
    const { pin, token } = getAdminCreds();
    const out = { 'Content-Type': 'application/json' };
    if (pin) out['x-admin-pin'] = pin;
    if (token) { out['x-admin-token'] = token; out.Authorization = `Bearer ${token}`; }
    return out;
  };
  const admFetch = (url, opts = {}) => origFetch(url, { credentials: 'include', ...opts, headers: { ...hdr(), ...(opts.headers || {}) } });
  
  const OPS_LANG = {
    my: { overview: 'ခြုံငုံအခြေအနေ', users: 'အသုံးပြုသူများ (TV-ID)', orders: 'ငွေဖြည့်နှင့် အော်ဒါ', suspicious: 'မသင်္ကာစလစ်များ', tournaments: 'ပြိုင်ပွဲများ', wagers: 'ကြေးပွဲ စီမံခန့်ခွဲမှု', games: 'ဂိမ်းများနှင့် လိုဂို', banks: 'ဘဏ်နှင့် ဈေးနှုန်း', support: 'အကူအညီနှင့် နိုတီ', 'studio-accounts': 'Studio & Blue Mark', live: 'တိုက်ရိုက်ထုတ်လွှင့်မှု', highlights: 'ဟိုက်လိုက်ဗီဒီယို', ads: 'ကြော်ငြာ & APK', backup: 'စနစ်၊ နိုင်ငံဘန်းနှင့် Backup' },
    en: { overview: 'Overview', users: 'Users (TV-ID)', orders: 'Finance & Orders', suspicious: 'Flagged Slips', tournaments: 'Tournaments', wagers: 'Wager Matches', games: 'Games & Logos', banks: 'Banks & Pricing', support: 'Support & Alerts', 'studio-accounts': 'Studio & Blue Mark', live: 'Live Broadcasts', highlights: 'Highlights', ads: 'Ads & APK', backup: 'System, Geo & Backup' },
    zh: { overview: '总览', users: '用户管理 (TV-ID)', orders: '财务与订单', suspicious: '异常凭证', tournaments: '赛事管理', wagers: '对战管理', games: '游戏与图标', banks: '银行与价格', support: '客服与通知', 'studio-accounts': '工作室与蓝标', live: '直播管理', highlights: '精彩视频', ads: '广告与 APK', backup: '系统、地区封禁与备份' },
    th: { overview: 'ภาพรวม', users: 'ผู้ใช้งาน (TV-ID)', orders: 'การเงินและคำสั่งซื้อ', suspicious: 'สลิปต้องสงสัย', tournaments: 'ทัวร์นาเมนต์', wagers: 'แมตช์เดิมพัน', games: 'เกมและโลโก้', banks: 'ธนาคารและราคา', support: 'ช่วยเหลือและแจ้งเตือน', 'studio-accounts': 'สตูดิโอ & Blue Mark', live: 'ถ่ายทอดสด', highlights: 'วิดีโอไฮไลท์', ads: 'โฆษณา & APK', backup: 'ระบบ, บล็อกประเทศ & สำรอง' },
  };
  function getOpsLang() {
    const raw = String(localStorage.getItem('tivo_lang') || 'my').toLowerCase();
    return ['my', 'en', 'zh', 'th'].includes(raw.slice(0, 2)) ? raw.slice(0, 2) : 'my';
  }
  function applyOpsLanguage() {
    const dict = OPS_LANG[getOpsLang()] || OPS_LANG.my;
    document.querySelectorAll('button[data-panel]').forEach((btn) => {
      const k = btn.getAttribute('data-panel');
      if (!dict[k]) return;
      const badge = btn.querySelector('.badge, .pill, span[id*="Badge"], span[id*="Cnt"]');
      const svg = btn.querySelector('svg');
      const txtSpan = Array.from(btn.childNodes).find((n) => n.nodeType === 3 && n.textContent.trim());
      if (txtSpan) txtSpan.textContent = ' ' + dict[k] + ' ';
      else if (!svg && !badge) btn.textContent = dict[k];
    });
  }

  const OPS_ICONS = {
    success: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"/></svg>',
    error:   '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    warning: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    info:    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  };
  const toast = (m, level = true) => {
    document.querySelector('.ts-toast')?.remove();
    const kind = level === false ? 'error' : (['success', 'error', 'warning', 'info'].includes(level) ? level : 'success');
    const d = document.createElement('div'); d.className = `ts-toast is-${kind}`;
    d.innerHTML = `<span class="ts-toast-ico">${OPS_ICONS[kind]}</span><span>${esc(m)}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), kind === 'error' ? 4200 : 3400);
  };
  const stPill = (raw, lbl = '') => {
    const up = String(raw || '').toUpperCase();
    let k = 'info', tx = lbl || raw || '-';
    if (/^(APPROVED|PAID|VERIFIED|ACTIVE|ON|OK|READY)$/.test(up)) {
      k = 'success';
      if (!lbl) tx = up === 'PAID' ? 'လွှဲပြီး' : up === 'VERIFIED' ? 'အတည်ပြုပြီး' : 'အောင်မြင်သည်';
    } else if (/^(REJECTED|BANNED|BLOCKED|FAILED|ERR|DANGER)$/.test(up)) {
      k = 'error';
      if (!lbl) tx = up === 'REJECTED' ? 'ပယ်ချပြီး' : 'ပိတ်ထားသည်';
    } else if (/^(PENDING|OPEN|WAIT|REVIEW|WARN)$/.test(up)) {
      k = 'warning';
      if (!lbl) tx = up === 'PENDING' ? 'စစ်ဆေးနေဆဲ' : 'စစ်ဆေးရန်';
    }
    return `<span class="ts-status is-${k}">${OPS_ICONS[k]}<span>${esc(tx)}</span></span>`;
  };

  
  function wireSubTabs(root, key) {
    root.querySelectorAll('.ts-adm-subtab').forEach((tb) => {
      tb.onclick = () => {
        subTabs[key] = tb.dataset.st;
        root.querySelectorAll('.ts-adm-subtab').forEach((x) => x.classList.toggle('active', x === tb));
        root.querySelectorAll('.ts-adm-pane').forEach((p) => p.classList.toggle('active', p.dataset.sp === subTabs[key]));
      };
    });
  }

  function ensureInPlaceSlot(panelId, slotId) {
    const panel = document.getElementById(panelId);
    if (!panel) return null;
    let slot = document.getElementById(slotId);
    if (!slot) {
      slot = document.createElement('div');
      slot.id = slotId;
      slot.className = 'ts-adm-section';
      panel.prepend(slot);
    }
    return slot;
  }

  function cleanExistingAdminLabels() {
    
    // Replace raw "Admin" header/sidebar labels with refined Operations Console branding
    document.querySelectorAll('h1, h2, h3, .brand-title, .sidebar-title, .adm-brand, title').forEach((el) => {
      if (el.children.length > 0) return;
      if (/\bAdmin\b|အက်ဒမင်/i.test(el.textContent || '')) {
        el.textContent = el.textContent
          .replace(/Admin\s*Panel|Admin\s*Dashboard/gi, 'TIVO Operations')
          .replace(/\bAdmin\b|အက်ဒမင်/gi, 'စီမံခန့်ခွဲမှု ဗဟို');
      }
    });

    // Remove any leftover extra sidebar buttons if cached
    document.querySelectorAll('.ts-adm-btn, [data-panel^="suite-"]').forEach((el) => el.remove());
    // Rename 'backup' sidebar button cleanly & hide obsolete Auto-Update cards inside #panel-backup
    const bakBtn = document.querySelector('button[data-panel="backup"]');
    if (bakBtn) {
      bakBtn.innerHTML = bakBtn.innerHTML.replace(/အပ်ဒိတ်နှင့်\s*Backup/gi, 'စနစ်၊ နိုင်ငံဘန်းနှင့် Backup');
    }
    const pAds = document.getElementById('panel-ads');
    if (pAds) {
      Array.from(pAds.children).forEach((ch) => {
        if (ch.id !== 'tsSlotAds') ch.style.setProperty('display', 'none', 'important');
      });
    }
    // Remove duplicate legacy Update / Country Ban / AI tabs & panes inside #panel-backup
    // so ONLY our unified 4-Tab Controller (#tsSlotGeo) + Backup & System remain!
    const pBak = document.getElementById('panel-backup');
    if (pBak) {
      // Hide the entire duplicate legacy tab strip (User App Update / Studio Update / Country Ban / TIVO AI)
      pBak.querySelectorAll('button').forEach((btn) => {
        if (btn.closest('#tsSlotGeo')) return;
        const tx = (btn.textContent || '').trim();
        if (/User App အပ်ဒိတ်|Live Studio အပ်ဒိတ်|နိုင်ငံ အဖွင့်\/အပိတ်|TIVO AI ထိန်းချုပ်မှု/i.test(tx)) {
          btn.style.setProperty('display', 'none', 'important');
        }
      });
      // Hide ALL direct child cards/sections in #panel-backup that belong to legacy Country Ban, legacy AI, or legacy Update!
      Array.from(pBak.children).forEach((ch) => {
        if (ch.id === 'tsSlotGeo') return;
        const tx = (ch.textContent || '');
        if (/Country Ban|နိုင်ငံအလိုက်|TIVO AI စနစ် ထိန်းချုပ်မှု|User App အပ်ဒိတ်|Live Studio အပ်ဒိတ်/i.test(tx) && !/Database Backup|JSON Backup/i.test(tx)) {
          ch.style.setProperty('display', 'none', 'important');
        }
      });
      const bakTabBtn = Array.from(pBak.querySelectorAll('button')).find((b) => !b.closest('#tsSlotGeo') && /Backup\s*&\s*System/i.test(b.textContent || ''));
      if (bakTabBtn && !bakTabBtn.dataset.tsAutoSel) {
        bakTabBtn.dataset.tsAutoSel = '1';
        try { bakTabBtn.click(); } catch (_) {}
      }
      ['updForceChk', 'sUpdForceChk', 'sUpdVersion', 'sUpdTitle', 'updVersion', 'appUpdVersion', 'countryBanMaster', 'geoBlockToggle'].forEach((id) => {
        const el = document.getElementById(id);
        const box = el?.closest('.adm-card, .card, .panel-card, form, section, div[id*="Pane"], div[id*="Tab"]');
        if (box && box !== pBak && !box.closest('#tsSlotGeo') && !/Backup|JSON|Restore/i.test(box.textContent || '')) {
          box.style.setProperty('display', 'none', 'important');
        }
      });
      Array.from(pBak.querySelectorAll('section, .adm-card, .card, div[id*="Pane"]')).forEach((el) => {
        if (el.closest('#tsSlotGeo') || el === pBak) return;
        const tx = (el.textContent || '');
        if (/Country Ban ထိန်းချုပ်မှု|TIVO AI စနစ် ထိန်းချုပ်မှု|App Update ထုတ်ပြန်|Studio Update ထုတ်ပြန်/i.test(tx) && !/Backup|JSON/i.test(tx)) {
          el.style.setProperty('display', 'none', 'important');
        }
      });
    }
    const pOv = document.getElementById('panel-overview');
    if (pOv) {
      pOv.querySelectorAll('strong, span, div').forEach((el) => {
        if (el.children.length === 0 && /^v?43\.\d+\.\d+$|^v?45\.[0-9]\.0$/i.test((el.textContent || '').trim())) {
          el.textContent = 'v45.18.0';
        }
      });
    }
  }

  async function loadAdminSuite() {
    cleanExistingAdminLabels();
    const _cr = getAdminCreds();
    if (!_cr.pin && !_cr.token && !document.querySelector('#panel-overview:not(.hidden)')) return;
    try {
      const r = await admFetch('/api/suite/admin/state', { headers: hdr(), cache: 'no-store' });
      const d = await r.json();
      if (!r.ok || !d.ok) return;
      stateData = d;
      renderInPlaceUpgrades();
    } catch (_) {}
  }

  function renderInPlaceUpgrades() {
    if (!stateData) return;
    const st = stateData.state, s = st.settings || {}, sm = stateData.summary || {};

    
    // 0. IN #panel-overview -> 1-Tap Master Quick-Access Bar (Update, Notif, Blue Mark, Money, 2-Device!)
    const slotOv = ensureInPlaceSlot('panel-overview', 'tsSlotOverview');
    if (slotOv) {
      const jump = (pid) => document.querySelector(`button[data-panel="${pid}"]`)?.click();
      const an = stateData?.analytics || { totalUsers: 0, totalCreators: 0, verifiedCount: 0, totalWalletMmk: 0, totalGiftMmk: 0, totalWdMmk: 0, shopSharePct: 72, days: [] };
      const finPend = (sm.pendingGiftSlips || 0) + (sm.pendingExchanges || 0) + (sm.pendingWithdrawals || 0);
      const bmPend = sm.pendingBlueMarks || 0;
      const devWarn = sm.multiDeviceCount || 0;
      const repPend = (sm.openReports || 0) + (sm.pendingAppeals || 0);
      const days = Array.isArray(an.days) && an.days.length === 7 ? an.days : Array.from({ length: 7 }, (_, i) => ({ label: `D${i + 1}`, revenue: 0, activity: 0 }));

      const maxRev = Math.max(1000, ...days.map((d) => Number(d.revenue || 0)));
      const pts = days.map((d, i) => {
        const x = Math.round((i / 6) * 260);
        const y = Math.round(58 - (Number(d.revenue || 0) / maxRev) * 44);
        return `${x},${y}`;
      });
      const linePath = `M ${pts.join(' L ')}`;
      const areaPath = `${linePath} L 260,64 L 0,64 Z`;

      const waitingItems = [
        ...st.giftOrders.filter((o) => o.status === 'PENDING').slice(0, 2).map((o) => ({ title: `${o.senderName} • ${o.giftName}`, sub: `${Number(o.amountMmk).toLocaleString()} MMK (Gift Slip)`, panel: 'orders', badge: 'Review' })),
        ...st.withdrawals.filter((w) => w.status === 'PENDING').slice(0, 2).map((w) => ({ title: `${w.userName} • ${w.bankName}`, sub: `${Number(w.netMmk).toLocaleString()} MMK (Withdraw)`, panel: 'orders', badge: 'Pay' })),
        ...st.blueMarkApps.filter((a) => a.status === 'PENDING').slice(0, 2).map((a) => ({ title: `${a.fullName} (${a.actorId})`, sub: `Blue Mark • Face ${a.faceLivenessScore}%`, panel: 'studio-accounts', badge: 'Verify' })),
        ...st.appeals.filter((a) => a.status === 'PENDING').slice(0, 1).map((a) => ({ title: `${a.actorName || a.actorId}`, sub: 'Ban Appeal Review', panel: 'support', badge: 'Check' })),
      ].slice(0, 4);

      const maxAct = Math.max(1, ...days.map((d) => Number(d.activity || 0)));
      const pctShop = Math.max(10, Math.min(95, Number(an.shopSharePct || 72)));
      const dashCirc = 2 * Math.PI * 36;
      const dashShop = (pctShop / 100) * dashCirc;

      slotOv.innerHTML = `<div class="ts-v45-shell">
        <div class="ts-v45-topbar">
          <div class="ts-v45-greet">
            <h2>TIVO Operations V45</h2>
            <small>TIVO SHOP &amp; TIVO STUDIO • တရားဝင် စီမံခန့်ခွဲမှု ဗဟို (v45.18.0)</small>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="ts-v45-range-pills">
              <button type="button" class="ts-v45-rpill active" data-rng="7">7 days</button>
              <button type="button" class="ts-v45-rpill" data-rng="30">30 days</button>
              <button type="button" class="ts-v45-rpill" data-rng="90">90 days</button>
            </div>
            <select id="tsOpsLangSel" class="ts-min-lang-sel" aria-label="Language">
              <option value="my" ${getOpsLang() === 'my' ? 'selected' : ''}>မြန်မာ</option>
              <option value="en" ${getOpsLang() === 'en' ? 'selected' : ''}>English</option>
              <option value="zh" ${getOpsLang() === 'zh' ? 'selected' : ''}>中文</option>
              <option value="th" ${getOpsLang() === 'th' ? 'selected' : ''}>ไทย</option>
            </select>
            ${stPill('READY', 'Manual Release')}
          </div>
        </div>

        <div class="ts-v45-hero-grid">
          <div class="ts-v45-card-mag">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="ts-v45-lbl">Gift &amp; Order Volume</span>
              <span class="ts-pill" style="background:rgba(255,255,255,0.16);color:#FFF;border:none;">Live</span>
            </div>
            <div class="ts-v45-big">${Number(an.totalGiftMmk || 0).toLocaleString()} MMK</div>
            <div class="ts-v45-sub">Paid Withdrawals: ${Number(an.totalWdMmk || 0).toLocaleString()} MMK</div>
            <svg viewBox="0 0 260 66" style="width:100%;height:58px;margin-top:8px;display:block;" preserveAspectRatio="none">
              <defs><linearGradient id="tsMagFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F472B6" stop-opacity="0.55"/><stop offset="100%" stop-color="#F472B6" stop-opacity="0.02"/></linearGradient></defs>
              <path d="${areaPath}" fill="url(#tsMagFill)"/>
              <path d="${linePath}" fill="none" stroke="#F9A8D4" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>

          <div class="ts-v45-card-sky">
            <span class="ts-v45-lbl">Wallet Volume</span>
            <div class="ts-v45-big">${Number(an.totalWalletMmk || 0).toLocaleString()} K</div>
            <div class="ts-v45-sub">Shop Users: <strong>${an.totalUsers}</strong> • Creators: <strong>${an.totalCreators}</strong></div>
            <div style="margin-top:14px;display:flex;flex-direction:column;gap:6px;font-size:11.5px;">
              <div style="display:flex;justify-content:space-between;"><span>Pending Finance</span><strong>${finPend}</strong></div>
              <div style="height:6px;border-radius:99px;background:rgba(255,255,255,0.22);overflow:hidden;"><div style="width:${Math.min(100, finPend * 15 + 12)}%;height:100%;background:#FFFFFF;border-radius:99px;"></div></div>
            </div>
          </div>

          <div class="ts-v45-card-em">
            <span class="ts-v45-lbl">Verified Blue Marks</span>
            <div class="ts-v45-big">${an.verifiedCount} Active</div>
            <div class="ts-v45-sub">Pending Blue Mark: <strong>${bmPend}</strong> • 2-Phone Alerts: <strong>${devWarn}</strong></div>
            <div style="margin-top:14px;display:flex;flex-direction:column;gap:6px;font-size:11.5px;">
              <div style="display:flex;justify-content:space-between;"><span>Security Shield</span><strong>${devWarn ? 'Alert' : 'Protected'}</strong></div>
              <div style="height:6px;border-radius:99px;background:rgba(255,255,255,0.22);overflow:hidden;"><div style="width:${devWarn ? 55 : 96}%;height:100%;background:#6EE7B7;border-radius:99px;"></div></div>
            </div>
          </div>
        </div>

        <div class="ts-v45-mid-grid">
          <div class="ts-v45-glass">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="font-size:13.5px;color:#FFFFFF;">Waiting for you (${finPend + bmPend + repPend})</strong>
              <button type="button" class="ts-btn ts-btn-sm" data-jump="orders">All</button>
            </div>
            ${waitingItems.length ? waitingItems.map((it) => `<div class="ts-v45-wait-row">
              <div style="min-width:0;flex:1;"><strong>${esc(it.title)}</strong><small>${esc(it.sub)}</small></div>
              <button type="button" class="ts-btn ts-btn-primary ts-btn-sm" data-jump="${esc(it.panel)}">${esc(it.badge)}</button>
            </div>`).join('') : '<div style="padding:20px 8px;text-align:center;color:#6EE7B7;font-size:12.5px;font-weight:700;">စစ်ဆေးရန် ကျန်ရှိမှု မရှိတော့ပါ ✓</div>'}
          </div>

          <div class="ts-v45-card-amb">
            <strong style="font-size:13.5px;display:block;margin-bottom:6px;">Platform Split</strong>
            <div style="display:flex;align-items:center;justify-content:center;gap:14px;margin-top:6px;">
              <svg width="96" height="96" viewBox="0 0 96 96">
                <circle cx="48" cy="48" r="36" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="12"/>
                <circle cx="48" cy="48" r="36" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-dasharray="${dashShop.toFixed(1)} ${dashCirc.toFixed(1)}" transform="rotate(-90 48 48)" stroke-linecap="round"/>
                <text x="48" y="52" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="900">${pctShop}%</text>
              </svg>
              <div style="font-size:11.5px;line-height:1.7;">
                <div><strong>SHOP:</strong> ${pctShop}%</div>
                <div><strong>STUDIO:</strong> ${100 - pctShop}%</div>
                <div><strong>Reports:</strong> ${repPend}</div>
              </div>
            </div>
          </div>

          <div class="ts-v45-glass">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:13.5px;color:#FFFFFF;">Activity (7 days)</strong>
              <span class="ts-pill">${days.reduce((a, b) => a + Number(b.activity || 0), 0)} ops</span>
            </div>
            <div class="ts-v45-bars">
              ${days.map((d) => {
                const hPct = Math.max(12, Math.round((Number(d.activity || 0) / maxAct) * 100));
                return `<div class="ts-v45-bar-col"><div class="ts-v45-bar" style="height:${hPct}%;"></div><span>${esc(d.label)}</span></div>`;
              }).join('')}
            </div>
          </div>
        </div>

        <div class="ts-ops-readiness">
          <button type="button" class="ts-ops-tile" data-jump="orders"><span class="ts-ico-box ${finPend ? 'gold' : 'green'}">${finPend ? OPS_ICONS.warning : OPS_ICONS.success}</span><div><strong>ငွေစနစ်</strong><small>${finPend ? `စစ်ဆေးရန် ${finPend}` : 'အားလုံးပြီး'}</small></div></button>
          <button type="button" class="ts-ops-tile" data-jump="studio-accounts"><span class="ts-ico-box ${bmPend ? 'gold' : 'green'}">${bmPend ? OPS_ICONS.warning : OPS_ICONS.success}</span><div><strong>Blue Mark</strong><small>${bmPend ? `လျှောက်လွှာ ${bmPend}` : 'အားလုံးပြီး'}</small></div></button>
          <button type="button" class="ts-ops-tile" data-jump="users"><span class="ts-ico-box ${devWarn ? 'red' : 'green'}">${devWarn ? OPS_ICONS.error : OPS_ICONS.success}</span><div><strong>ဖုန်းလုံခြုံရေး</strong><small>${devWarn ? `သတိပေး ${devWarn}` : 'ပုံမှန်'}</small></div></button>
          <button type="button" class="ts-ops-tile" id="tsQUpd" data-jump="backup"><span class="ts-ico-box">${OPS_ICONS.info}</span><div><strong>အပ်ဒိတ် &amp; နိုင်ငံဘန်း</strong><small>Shop &amp; Studio</small></div></button>
        </div>
      </div>`;

      slotOv.querySelector('#tsOpsLangSel')?.addEventListener('change', (e) => {
        const c = e.target.value;
        localStorage.setItem('tivo_lang', c); localStorage.setItem('tcg_lang', c); localStorage.setItem('studio_lang', c);
        document.documentElement.lang = c;
        applyOpsLanguage();
        toast('ဘာသာစကား ပြောင်းလဲပြီးပါပြီ', 'success');
      });
      slotOv.querySelectorAll('.ts-v45-rpill').forEach((rp) => {
        rp.onclick = () => {
          slotOv.querySelectorAll('.ts-v45-rpill').forEach((x) => x.classList.toggle('active', x === rp));
        };
      });
      applyOpsLanguage();
      slotOv.querySelectorAll('[data-jump]').forEach((t) => { t.onclick = () => jump(t.dataset.jump); });
    }

    // 1. IN #panel-orders -> 3 Separate Sub-Screens (Money Settings | Gift Slips | Gift Exchange & Bank Withdraw)
    const slotOrd = ensureInPlaceSlot('panel-orders', 'tsSlotOrders');
    if (slotOrd) {
      const ot = subTabs.ord;
      slotOrd.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">ငွေစနစ် (Auto / Manual)</strong>
        <span class="ts-pill ts-pill-gold">Pending: ${(sm.pendingGiftSlips || 0) + (sm.pendingExchanges || 0) + (sm.pendingWithdrawals || 0)}</span>
      </div>
      <div class="ts-adm-subtabs">
        <button type="button" class="ts-adm-subtab ${ot === 'cfg' ? 'active' : ''}" data-st="cfg">Auto / Manual</button>
        <button type="button" class="ts-adm-subtab ${ot === 'slips' ? 'active' : ''}" data-st="slips">လက်ဆောင်စလစ် (${sm.pendingGiftSlips || 0})</button>
        <button type="button" class="ts-adm-subtab ${ot === 'wd' ? 'active' : ''}" data-st="wd">လဲလှယ် &amp; ဘဏ်ထုတ် (${(sm.pendingExchanges || 0) + (sm.pendingWithdrawals || 0)})</button>
      </div>
      <div class="ts-adm-pane ${ot === 'cfg' ? 'active' : ''}" data-sp="cfg">
        <div class="ts-perm-grid">
          <label class="ts-perm-row"><span>လက်ဆောင် ဘဏ်စလစ် Auto-Approve</span><input type="checkbox" id="fAutoG" ${s.autoApproveGiftBankSlip ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Gift → Wallet Auto-Approve</span><input type="checkbox" id="fAutoE" ${s.autoApproveGiftExchange ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>ဘဏ်ငွေထုတ် Auto-Approve</span><input type="checkbox" id="fAutoW" ${s.autoApproveBankWithdraw ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Shop ငွေဖြည့် Auto-Approve</span><input type="checkbox" id="fAutoT" ${s.autoApproveShopTopup ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        </div>
        <div class="ts-grid-2" style="margin-top:8px;">
          <div><label class="ts-lbl">Gift → Wallet (%)</label><input id="fRate" type="number" class="ts-input" value="${s.giftExchangeRatePercent}"/></div>
          <div><label class="ts-lbl">Gift Min (MMK)</label><input id="fExMin" type="number" class="ts-input" value="${s.giftExchangeMinMmk}"/></div>
          <div><label class="ts-lbl">ဘဏ်ထုတ် Min (MMK)</label><input id="fWdMin" type="number" class="ts-input" value="${s.withdrawMinMmk}"/></div>
          <div><label class="ts-lbl">ဝန်ဆောင်ခ (%)</label><input id="fWdFee" type="number" class="ts-input" value="${s.withdrawFeePercent}"/></div>
        </div>
        <button type="button" id="fSaveBtn" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:10px;">ငွေစနစ် သိမ်းမည်</button>
      </div>
      <div class="ts-adm-pane ${ot === 'slips' ? 'active' : ''}" data-sp="slips">
        ${st.giftOrders.slice(0, 15).map((o) => `<div style="padding:8px;margin-bottom:6px;border-radius:9px;background:#070C17;font-size:12px;">
          <strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> ${stPill(o.status)}
          ${o.txId ? `<div style="color:#94A3B8;">${esc(o.bankName)} • TX: ${esc(o.txId)} ${o.slipUrl ? `<a href="${esc(o.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
          ${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-go" data-id="${esc(o.id)}" data-ok="1">Approve</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-go" data-id="${esc(o.id)}" data-ok="0">Reject</button></div>` : ''}
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">လက်ဆောင်စလစ် မရှိသေးပါ။</div>'}
      </div>
      <div class="ts-adm-pane ${ot === 'wd' ? 'active' : ''}" data-sp="wd">
        ${st.exchanges.slice(0, 8).map((e) => `<div style="padding:8px;margin-bottom:6px;border-radius:9px;background:#070C17;font-size:12px;">
          <strong>[Gift → Wallet] ${esc(e.channelName)} → ${esc(e.shopUserId)}</strong> • ${Number(e.netMmk).toLocaleString()} K ${stPill(e.status)}
          ${e.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-ex" data-id="${esc(e.id)}" data-ok="1">Approve</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-ex" data-id="${esc(e.id)}" data-ok="0">Reject</button></div>` : ''}
        </div>`).join('')}
        ${st.withdrawals.slice(0, 12).map((w) => `<div style="padding:8px;margin-bottom:6px;border-radius:9px;background:#070C17;font-size:12px;">
          <strong>[ဘဏ်ထုတ်] ${esc(w.userName)} — <span style="color:#FDE047;">${Number(w.netMmk).toLocaleString()} K</span></strong> (${esc(w.bankName)} • ${esc(w.accountNumber)}) ${stPill(w.status)}
          ${w.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm f-wd" data-id="${esc(w.id)}" data-ok="1">PAID</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm f-wd" data-id="${esc(w.id)}" data-ok="0">Reject</button></div>` : ''}
        </div>`).join('') || (!st.exchanges.length ? '<div style="color:#94A3B8;font-size:12px;">လဲလှယ်/ဘဏ်ထုတ်လွှာ မရှိသေးပါ။</div>' : '')}
      </div>`;
      wireSubTabs(slotOrd, 'ord');
      slotOrd.querySelector('#fSaveBtn').onclick = async () => {
        const r = await (await admFetch('/api/suite/admin/settings', { method: 'POST', body: JSON.stringify({
          autoApproveGiftBankSlip: slotOrd.querySelector('#fAutoG').checked,
          autoApproveGiftExchange: slotOrd.querySelector('#fAutoE').checked,
          autoApproveBankWithdraw: slotOrd.querySelector('#fAutoW').checked,
          autoApproveShopTopup: slotOrd.querySelector('#fAutoT').checked,
          giftExchangeRatePercent: Number(slotOrd.querySelector('#fRate').value || 90),
          giftExchangeMinMmk: Number(slotOrd.querySelector('#fExMin').value || 1000),
          withdrawMinMmk: Number(slotOrd.querySelector('#fWdMin').value || 10000),
          withdrawFeePercent: Number(slotOrd.querySelector('#fWdFee').value || 5),
        }) })).json();
        toast(r.ok ? 'ငွေစနစ် Settings သိမ်းပြီးပါပြီ' : (r.error || 'မအောင်မြင်ပါ'), r.ok);
        if (r.ok) loadAdminSuite();
      };
      slotOrd.querySelectorAll('.f-go').forEach((b) => { b.onclick = async () => { await admFetch(`/api/suite/admin/finance/gift-order/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
      slotOrd.querySelectorAll('.f-ex').forEach((b) => { b.onclick = async () => { await admFetch(`/api/suite/admin/finance/exchange/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
      slotOrd.querySelectorAll('.f-wd').forEach((b) => { b.onclick = async () => { await admFetch(`/api/suite/admin/finance/withdraw/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite(); }; });
    }

    // 2. IN #panel-studio-accounts -> 3 Separate Sub-Screens (ID Direct Grant | Blue Mark Settings | Applications)
    const slotBm = ensureInPlaceSlot('panel-studio-accounts', 'tsSlotBlueMark');
    if (slotBm) {
      const bt = subTabs.bm;
      slotBm.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">Blue Mark စီမံခန့်ခွဲမှု (Shop &amp; Studio)</strong>
        <span class="ts-pill ts-pill-gold">Pending: ${sm.pendingBlueMarks || 0}</span>
      </div>
      <div class="ts-adm-subtabs">
        <button type="button" class="ts-adm-subtab ${bt === 'search' ? 'active' : ''}" data-st="search">ID ရှာဖွေ ပေး/ဖြုတ်</button>
        <button type="button" class="ts-adm-subtab ${bt === 'cfg' ? 'active' : ''}" data-st="cfg">Blue Mark Settings</button>
        <button type="button" class="ts-adm-subtab ${bt === 'apps' ? 'active' : ''}" data-st="apps">လျှောက်လွှာများ (${st.blueMarkApps.length})</button>
      </div>
      <div class="ts-adm-pane ${bt === 'search' ? 'active' : ''}" data-sp="search">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <input id="bmSearchQ" class="ts-input" style="flex:1;min-width:170px;" placeholder="အကောင့် ID၊ အမည် သို့မဟုတ် Gmail ရှာပါ"/>
          <select id="bmDirectMo" class="ts-select" style="width:95px;"><option value="1">၁ လ</option><option value="2">၂ လ</option><option value="3">၃ လ</option></select>
          <button type="button" id="bmSearchBtn" class="ts-btn ts-btn-primary ts-btn-sm">ရှာမည်</button>
        </div>
        <div id="bmSearchOut"></div>
      </div>
      <div class="ts-adm-pane ${bt === 'cfg' ? 'active' : ''}" data-sp="cfg">
        <div class="ts-perm-grid">
          <label class="ts-perm-row"><span>TIVO SHOP Blue Mark</span><input type="checkbox" id="bmShopEn" ${s.blueMarkShopEnabled !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
          <label class="ts-perm-row"><span>TIVO STUDIO Blue Mark</span><input type="checkbox" id="bmStudEn" ${s.blueMarkStudioEnabled !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
          <label class="ts-perm-row"><span>၁ လ အခမဲ့ အစမ်းသုံး</span><input type="checkbox" id="bmFreeEn" ${s.blueMarkFreeTrialEnabled !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
          <label class="ts-perm-row"><span>မျက်နှာစကန်အောင်လျှင် ချက်ချင်းဖွင့်</span><input type="checkbox" id="bmAutoTr" ${s.blueMarkAutoApproveTrial !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
          <label class="ts-perm-row"><span>၁–၃ လ ငွေပေးချေသက်တမ်းတိုး</span><input type="checkbox" id="bmPaidEn" ${s.blueMarkPaidEnabled !== false ? 'checked' : ''} style="width:17px;height:17px;"/></label>
        </div>
        <div class="ts-grid-2" style="margin-top:8px;">
          <div><label class="ts-lbl">တစ်လ ဈေးနှုန်း (MMK)</label><input id="bmPriceM" type="number" class="ts-input" value="${Number(s.blueMarkMonthlyPriceMmk || 15000)}"/></div>
          <div><label class="ts-lbl">အနည်းဆုံး အသက်</label><input id="bmAgeM" type="number" class="ts-input" value="${Number(s.blueMarkMinAge || 16)}"/></div>
        </div>
        <button type="button" id="bmCfgSave" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:9px;">Blue Mark သိမ်းမည်</button>
      </div>
      <div class="ts-adm-pane ${bt === 'apps' ? 'active' : ''}" data-sp="apps">
        ${st.blueMarkApps.slice(0, 15).map((a) => `<div style="padding:10px;margin-bottom:6px;border-radius:10px;background:#070C17;display:flex;gap:10px;flex-wrap:wrap;align-items:flex-start;">
          ${a.facePhotoUrl ? `<a href="${esc(a.facePhotoUrl)}" target="_blank"><img src="${esc(a.facePhotoUrl)}" style="width:68px;height:68px;border-radius:50%;object-fit:cover;border:2px solid #10B981;" alt="Face"/></a>` : ''}
          <div style="flex:1;min-width:190px;font-size:12px;">
            <div><strong>${esc(a.fullName)} (${esc(a.actorId)})</strong> <span class="ts-pill">${esc(a.actorType.toUpperCase())}</span> <span class="ts-pill ts-pill-gold">${a.isFreeTrial ? '1-Mo Free' : `${a.planMonths} Mo`}</span></div>
            <div style="color:#CBD5E1;margin:3px 0;">အသက်: ${esc(a.age)} • ${esc(a.phone)} • ${esc(a.gmail)}</div>
            <div style="color:#6EE7B7;">Face Scan: <strong>${a.faceLivenessScore}%</strong> ${stPill(a.status)}</div>
            ${a.txId ? `<div style="color:#FDE047;">Slip: ${esc(a.bankName)} • TX: ${esc(a.txId)} ${a.slipUrl ? `<a href="${esc(a.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>` : ''}
            ${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm bm-dec" data-id="${esc(a.id)}" data-ok="1" data-mo="${a.planMonths}">အတည်ပြု</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm bm-dec" data-id="${esc(a.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}
          </div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">လျှောက်လွှာ မရှိသေးပါ။</div>'}
      </div>`;
      wireSubTabs(slotBm, 'bm');
      const runSearch = async () => {
        const q = slotBm.querySelector('#bmSearchQ').value.trim();
        const res = await (await admFetch(`/api/suite/admin/accounts/search?q=${encodeURIComponent(q)}`)).json();
        const out = slotBm.querySelector('#bmSearchOut');
        out.innerHTML = (res?.results || []).map((u) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 9px;margin-top:5px;border-radius:9px;background:#070C17;font-size:12px;">
          <div><strong>${esc(u.name)}</strong> (${esc(u.id)}) <span class="ts-pill">${esc(u.type.toUpperCase())}</span> ${u.verified ? '<span class="ts-pill ts-pill-green">VERIFIED</span>' : ''}</div>
          <div style="display:flex;gap:6px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm bm-dir" data-id="${esc(u.id)}" data-g="1">ပေးမည်</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm bm-dir" data-id="${esc(u.id)}" data-g="0">ဖြုတ်မည်</button></div>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">အကောင့် မတွေ့ပါ။</div>';
        out.querySelectorAll('.bm-dir').forEach((b) => {
          b.onclick = async () => {
            const mo = Number(slotBm.querySelector('#bmDirectMo').value || 1);
            await admFetch('/api/suite/admin/bluemark/direct', { method: 'POST', body: JSON.stringify({ targetId: b.dataset.id, grant: b.dataset.g === '1', months: mo }) });
            toast(b.dataset.g === '1' ? `Blue Mark (${mo} လ) ပေးပြီးပါပြီ` : 'Blue Mark ဖြုတ်ပြီးပါပြီ');
            runSearch(); loadAdminSuite();
          };
        });
      };
      slotBm.querySelector('#bmCfgSave').onclick = async () => {
        await admFetch('/api/suite/admin/settings', { method: 'POST', body: JSON.stringify({
          blueMarkEnabled: true,
          blueMarkShopEnabled: slotBm.querySelector('#bmShopEn').checked,
          blueMarkStudioEnabled: slotBm.querySelector('#bmStudEn').checked,
          blueMarkFreeTrialEnabled: slotBm.querySelector('#bmFreeEn').checked,
          blueMarkAutoApproveTrial: slotBm.querySelector('#bmAutoTr').checked,
          blueMarkPaidEnabled: slotBm.querySelector('#bmPaidEn').checked,
          blueMarkMonthlyPriceMmk: Number(slotBm.querySelector('#bmPriceM').value || 15000),
          blueMarkMinAge: Number(slotBm.querySelector('#bmAgeM').value || 16),
        }) });
        toast('Blue Mark Settings သိမ်းပြီးပါပြီ'); loadAdminSuite();
      };
      slotBm.querySelector('#bmSearchBtn').onclick = runSearch;
      slotBm.querySelectorAll('.bm-dec').forEach((b) => {
        b.onclick = async () => {
          await admFetch(`/api/suite/admin/bluemark/decision/${encodeURIComponent(b.dataset.id)}`, { method: 'POST', body: JSON.stringify({ approve: b.dataset.ok === '1', months: Number(b.dataset.mo || 1) }) });
          toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 3. IN #panel-users -> Real Phone Model Viewer & 2-Device Security Monitor (Shop + Studio)
    const slotDev = ensureInPlaceSlot('panel-users', 'tsSlotDevices');
    if (slotDev) {
      const mList = stateData.multiDeviceAccounts || [], flat = stateData.devicesFlat || [];
      slotDev.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">ဝင်ထားသော ဖုန်းအမျိုးအစားနှင့် ဖုန်း ၂ လုံး လုံခြုံရေး (User &amp; Studio)</strong>
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;"><input type="checkbox" id="dStrict2" ${s.strictTwoDeviceSecurity ? 'checked' : ''} style="width:16px;height:16px;"/> ဖုန်း ၂ လုံး တင်းကြပ်စစ်မည် <button type="button" id="dSaveSec" class="ts-btn ts-btn-primary ts-btn-sm">သိမ်း</button></label>
      </div>
      ${mList.length ? mList.map((m) => `<div style="padding:8px;margin-bottom:8px;border-radius:10px;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.45);font-size:12px;">
        <strong style="color:#FCA5A5;">သတိပေးချက်: ${esc(m.actorId)} — စက် ${m.active.length} လုံး ဝင်ရောက်နေသည်</strong>
        ${m.active.map((dv) => `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;"><span>${esc(dv.model)} (${esc(dv.os)} • ${esc(dv.browser)} • ${esc(dv.country)})</span><button type="button" class="ts-btn ts-btn-danger ts-btn-sm d-blk" data-a="${esc(dv.actorId)}" data-d="${esc(dv.deviceId)}" data-b="1">ထွက်ခိုင်း/Block</button></div>`).join('')}
      </div>`).join('') : ''}
      <div style="max-height:220px;overflow-y:auto;">
        ${flat.slice(0, 30).map((dv) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;margin-bottom:4px;border-radius:8px;background:#070C17;font-size:11.5px;">
          <div><strong>${esc(dv.actorName)} (${esc(dv.actorId)})</strong> <span class="ts-pill">${esc(dv.actorType.toUpperCase())}</span><div style="color:#CBD5E1;margin-top:2px;">ဖုန်း: <strong>${esc(dv.model)}</strong> • ${esc(dv.os)} • ${esc(dv.browser)} • ${esc(dv.country)}${dv.loginProvider ? ` • ${esc(dv.loginProvider)}` : ''}</div><div style="color:#94A3B8;font-size:11px;margin-top:2px;">ဝင်ချိန်: ${esc(fmtSec(dv.firstSeen))} • နောက်ဆုံး: ${esc(fmtSec(dv.lastSeen))}</div></div>
          <button type="button" class="ts-btn ts-btn-sm ${dv.blocked ? 'ts-btn-success' : 'ts-btn-danger'} d-blk" data-a="${esc(dv.actorId)}" data-d="${esc(dv.deviceId)}" data-b="${dv.blocked ? '0' : '1'}">${dv.blocked ? 'Unblock' : 'Block'}</button>
        </div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">ဖုန်းဝင်ရောက်မှု မှတ်တမ်း မရှိသေးပါ။</div>'}
      </div>`;
      slotDev.querySelector('#dSaveSec').onclick = async () => {
        await admFetch('/api/suite/admin/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ strictTwoDeviceSecurity: slotDev.querySelector('#dStrict2').checked }) });
        toast('လုံခြုံရေး Setting သိမ်းဆည်းပြီးပါပြီ'); loadAdminSuite();
      };
      slotDev.querySelectorAll('.d-blk').forEach((b) => {
        b.onclick = async () => {
          await admFetch('/api/suite/admin/devices/block', { method: 'POST', headers: hdr(), body: JSON.stringify({ actorId: b.dataset.a, deviceId: b.dataset.d, blocked: b.dataset.b === '1' }) });
          toast('စက်အခြေအနေ ပြောင်းလဲပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 4. IN #panel-support -> Reports (Temp/Perm Ban) & Ban Appeals
    const slotRep = ensureInPlaceSlot('panel-support', 'tsSlotReports');
    if (slotRep) {
      slotRep.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">တိုင်ကြားမှုများ (Temp/Perm Ban) နှင့် အယူခံလွှာများ</strong>
        <span class="ts-pill ts-pill-red">Open: ${(sm.openReports || 0) + (sm.pendingAppeals || 0)}</span>
      </div>
      <div class="ts-card" style="margin-bottom:12px;border-color:rgba(56,189,248,0.4);">
        <strong style="font-size:14.5px;display:block;margin-bottom:8px;">User နှင့် Studio သို့ နိုတီ တိုက်ရိုက်ပေးပို့ရန် (Real-Time + ဖုန်းနိုတီ)</strong>
        <div class="ts-grid-2">
          <select id="admNfPl" class="ts-select"><option value="all">TIVO SHOP + TIVO STUDIO (၂ ခုလုံး)</option><option value="shop">TIVO SHOP Users သီးသန့်</option><option value="studio">TIVO STUDIO Creators သီးသန့်</option></select>
          <select id="admNfSv" class="ts-select"><option value="info">သတင်းအချက်အလက်</option><option value="success">အောင်မြင်မှု / ပရိုမိုးရှင်း</option><option value="danger">အရေးကြီး သတိပေးချက်</option></select>
          <input id="admNfTi" class="ts-input" placeholder="နိုတီ ခေါင်းစဉ်"/>
          <input id="admNfId" class="ts-input" placeholder="သီးသန့်ပို့လိုသော အကောင့် ID (ချန်ထားလျှင် အားလုံး)"/>
        </div>
        <textarea id="admNfMsg" class="ts-textarea" rows="2" style="margin-top:7px;" placeholder="ပေးပို့လိုသော အသိပေးစာသား"></textarea>
        <button type="button" id="admNfSend" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:8px;">နိုတီ ချက်ချင်းပေးပို့မည်</button>
      </div>
      <div class="ts-grid-2">
        <div><strong style="font-size:13px;">တိုင်ကြားမှုများ (${st.reports.length})</strong>
          ${st.reports.slice(0, 12).map((r) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:11.5px;">
            <strong>[${esc(r.category)}]</strong> ${esc(r.reporterName)} → <strong style="color:#FCA5A5;">${esc(r.targetName)}</strong> ${stPill(r.status)}
            <div style="color:#FDE047;margin-top:2px;">"${esc(r.reason)}"</div>
            ${r.status === 'OPEN' ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
              <select class="ts-select r-hrs" data-id="${esc(r.id)}" style="width:auto;padding:4px 7px;"><option value="24">24h</option><option value="72">3d</option><option value="168">7d</option><option value="720">30d</option></select>
              <button type="button" class="ts-btn ts-btn-gold ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="temp_ban">ယာယီ Ban</button>
              <button type="button" class="ts-btn ts-btn-danger ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="perm_ban">အပြီး Ban</button>
              <button type="button" class="ts-btn ts-btn-sm r-act" data-id="${esc(r.id)}" data-a="dismiss">ပိတ်</button>
            </div>` : ''}
          </div>`).join('') || '<div style="color:#94A3B8;font-size:11.5px;margin-top:4px;">မရှိသေးပါ</div>'}
        </div>
        <div><strong style="font-size:13px;">အယူခံလွှာများ (${st.appeals.length})</strong>
          ${st.appeals.slice(0, 12).map((a) => `<div style="padding:8px;margin-top:6px;border-radius:9px;background:#070C17;font-size:11.5px;">
            <strong>${esc(a.actorName)} (${esc(a.actorId)})</strong> ${stPill(a.status)}
            <div style="color:#CBD5E1;margin-top:2px;">${esc(a.message)}</div>
            ${a.status === 'PENDING' ? `<div style="display:flex;gap:5px;margin-top:5px;"><button type="button" class="ts-btn ts-btn-success ts-btn-sm a-dec" data-id="${esc(a.id)}" data-ok="1">Unban</button><button type="button" class="ts-btn ts-btn-danger ts-btn-sm a-dec" data-id="${esc(a.id)}" data-ok="0">Reject</button></div>` : ''}
          </div>`).join('') || '<div style="color:#94A3B8;font-size:11.5px;margin-top:4px;">မရှိသေးပါ</div>'}
        </div>
      </div>`;
      slotRep.querySelector('#admNfSend').onclick = async () => {
        const title = slotRep.querySelector('#admNfTi').value.trim();
        const message = slotRep.querySelector('#admNfMsg').value.trim();
        if (!title || !message) return toast('ခေါင်းစဉ်နှင့် စာသား အပြည့်အစုံ ရေးပါ', false);
        const r = await (await admFetch('/api/suite/admin/notifications/broadcast', {
          method: 'POST', headers: hdr(),
          body: JSON.stringify({
            targetPlatform: slotRep.querySelector('#admNfPl').value,
            severity: slotRep.querySelector('#admNfSv').value,
            targetActorId: slotRep.querySelector('#admNfId').value.trim(),
            title, message,
          }),
        })).json();
        if (r.ok) { toast('နိုတီ ချက်ချင်းပေးပို့ပြီးပါပြီ'); slotRep.querySelector('#admNfTi').value = ''; slotRep.querySelector('#admNfMsg').value = ''; }
        else toast(r.error || 'မအောင်မြင်ပါ', false);
      };
      slotRep.querySelectorAll('.r-act').forEach((b) => {
        b.onclick = async () => {
          const hrs = Number(slotRep.querySelector(`.r-hrs[data-id="${b.dataset.id}"]`)?.value || 24);
          await admFetch(`/api/suite/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a, hours: hrs }) });
          toast('အရေးယူပြီးပါပြီ'); loadAdminSuite();
        };
      });
      slotRep.querySelectorAll('.a-dec').forEach((b) => {
        b.onclick = async () => {
          await admFetch(`/api/suite/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) });
          toast('လုပ်ဆောင်ပြီးပါပြီ'); loadAdminSuite();
        };
      });
    }

    // 5. IN #panel-ads -> Separate Google Play Interstitial Ads & Direct APK Download (TIVO SHOP vs TIVO STUDIO)
    const slotAds = ensureInPlaceSlot('panel-ads', 'tsSlotAds');
    if (slotAds) {
      const shAd = st.ads?.shop || {}, stAd = st.ads?.studio || {};
      let shMediaB64 = '', stMediaB64 = '';
      slotAds.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">Google Play ပုံစံ ကြော်ငြာနှင့် APK ဒေါင်းလုဒ် (TIVO SHOP နှင့် TIVO STUDIO ၂ ခုခွဲ)</strong>
        <span class="ts-pill ts-pill-gold">ကြော်ငြာပြီး / နှိပ် → APK Download</span>
      </div>
      <div class="ts-adm-2col">
        <div class="ts-card" style="margin:0;border-color:rgba(56,189,248,0.38);">
          <strong style="color:#38BDF8;font-size:13.5px;display:block;margin-bottom:6px;">TIVO SHOP ကြော်ငြာ &amp; APK</strong>
          <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;margin-bottom:6px;cursor:pointer;"><input type="checkbox" id="adShEn" ${shAd.enabled ? 'checked' : ''} style="width:17px;height:17px;"/> TIVO SHOP ကြော်ငြာ ဖွင့်မည်</label>
          <input id="adShTi" class="ts-input" value="${esc(shAd.title || 'TIVO SHOP Official App')}" placeholder="App ခေါင်းစဉ်"/>
          <input id="adShHl" class="ts-input" style="margin-top:6px;" value="${esc(shAd.headline || '')}" placeholder="ကြော်ငြာ စာသား"/>
          <div class="ts-grid-2" style="margin-top:6px;">
            <input id="adShSec" type="number" class="ts-input" value="${Number(shAd.countdownSec || 5)}" placeholder="စက္ကန့်"/>
            <input id="adShMax" type="number" class="ts-input" value="${Number(shAd.maxPerDay || 2)}" placeholder="တစ်နေ့ အကြိမ်"/>
          </div>
          <input id="adShApk" class="ts-input" style="margin-top:6px;" value="${esc(shAd.apkUrl || '/api/v48/download-shop-apk')}" placeholder="APK ဒေါင်းလုဒ် လင့်ခ်"/>
          <label class="ts-lbl">ကြော်ငြာ ပုံ / ဗီဒီယို</label>
          <input id="adShFile" type="file" accept="image/*,video/mp4,video/webm" class="ts-file-hidden"/>
          <button type="button" id="adShPickBtn" class="ts-file-ui"><span class="ts-file-ui-left"><span class="ts-file-ui-ico"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></span><span id="adShPickTxt" class="ts-file-ui-txt">${shAd.mediaUrl ? 'မီဒီယာ တင်ထားပြီး ✓' : 'ပုံ / ဗီဒီယို ရွေးမည်'}</span></span><span class="ts-file-ui-pill">ရွေးမည်</span></button>
        </div>
        <div class="ts-card" style="margin:0;border-color:rgba(16,185,129,0.38);">
          <strong style="color:#6EE7B7;font-size:13.5px;display:block;margin-bottom:6px;">TIVO STUDIO ကြော်ငြာ &amp; APK</strong>
          <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;margin-bottom:6px;cursor:pointer;"><input type="checkbox" id="adStEn" ${stAd.enabled ? 'checked' : ''} style="width:17px;height:17px;"/> TIVO STUDIO ကြော်ငြာ ဖွင့်မည်</label>
          <input id="adStTi" class="ts-input" value="${esc(stAd.title || 'TIVO STUDIO Official App')}" placeholder="App ခေါင်းစဉ်"/>
          <input id="adStHl" class="ts-input" style="margin-top:6px;" value="${esc(stAd.headline || '')}" placeholder="ကြော်ငြာ စာသား"/>
          <div class="ts-grid-2" style="margin-top:6px;">
            <input id="adStSec" type="number" class="ts-input" value="${Number(stAd.countdownSec || 5)}" placeholder="စက္ကန့်"/>
            <input id="adStMax" type="number" class="ts-input" value="${Number(stAd.maxPerDay || 2)}" placeholder="တစ်နေ့ အကြိမ်"/>
          </div>
          <input id="adStApk" class="ts-input" style="margin-top:6px;" value="${esc(stAd.apkUrl || '/api/v48/download-studio-apk')}" placeholder="APK ဒေါင်းလုဒ် လင့်ခ်"/>
          <label class="ts-lbl">ကြော်ငြာ ပုံ / ဗီဒီယို</label>
          <input id="adStFile" type="file" accept="image/*,video/mp4,video/webm" class="ts-file-hidden"/>
          <button type="button" id="adStPickBtn" class="ts-file-ui"><span class="ts-file-ui-left"><span class="ts-file-ui-ico"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg></span><span id="adStPickTxt" class="ts-file-ui-txt">${stAd.mediaUrl ? 'မီဒီယာ တင်ထားပြီး ✓' : 'ပုံ / ဗီဒီယို ရွေးမည်'}</span></span><span class="ts-file-ui-pill">ရွေးမည်</span></button>
        </div>
      </div>
      <button type="button" id="adSaveBtn" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:10px;">ကြော်ငြာ သိမ်းမည်</button>`;
      slotAds.querySelector('#adShPickBtn').onclick = () => slotAds.querySelector('#adShFile').click();
      slotAds.querySelector('#adStPickBtn').onclick = () => slotAds.querySelector('#adStFile').click();
      slotAds.querySelector('#adShFile').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; slotAds.querySelector('#adShPickTxt').textContent = f.name; slotAds.querySelector('#adShPickBtn').classList.add('has-file'); const r = new FileReader(); r.onload = () => { shMediaB64 = String(r.result || ''); }; r.readAsDataURL(f); };
      slotAds.querySelector('#adStFile').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; slotAds.querySelector('#adStPickTxt').textContent = f.name; slotAds.querySelector('#adStPickBtn').classList.add('has-file'); const r = new FileReader(); r.onload = () => { stMediaB64 = String(r.result || ''); }; r.readAsDataURL(f); };
      slotAds.querySelector('#adSaveBtn').onclick = async () => {
        await admFetch('/api/suite/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify({
          shop: { enabled: slotAds.querySelector('#adShEn').checked, title: slotAds.querySelector('#adShTi').value.trim(), headline: slotAds.querySelector('#adShHl').value.trim(), countdownSec: Number(slotAds.querySelector('#adShSec').value || 5), maxPerDay: Number(slotAds.querySelector('#adShMax').value || 2), apkUrl: slotAds.querySelector('#adShApk').value.trim(), mediaBase64: shMediaB64 },
          studio: { enabled: slotAds.querySelector('#adStEn').checked, title: slotAds.querySelector('#adStTi').value.trim(), headline: slotAds.querySelector('#adStHl').value.trim(), countdownSec: Number(slotAds.querySelector('#adStSec').value || 5), maxPerDay: Number(slotAds.querySelector('#adStMax').value || 2), apkUrl: slotAds.querySelector('#adStApk').value.trim(), mediaBase64: stMediaB64 },
        }) });
        toast('Shop & Studio ကြော်ငြာနှင့် APK Settings သိမ်းပြီးပါပြီ'); loadAdminSuite();
      };
    }

    // 6. IN #panel-backup -> Clean 4-SubTab Executive Control (Update | 12-Month Seasons | Geo-Block | AI & System)
    const slotGeo = ensureInPlaceSlot('panel-backup', 'tsSlotGeo');
    if (slotGeo) {
      const moOpts = Array.from({ length: 12 }, (_, i) => i + 1).map((m) => `<option value="${m}" ${Number(s.seasonMonth || 12) === m ? 'selected' : ''}>လ ${m}</option>`).join('');
      const tab = activeSysSub || 'update';
      slotGeo.innerHTML = `<div class="ts-adm-sec-hdr">
        <strong style="font-size:15px;">စနစ်ထိန်းချုပ်မှု — TIVO SHOP နှင့် TIVO STUDIO (v45.18.0)</strong>
        <span class="ts-pill ts-pill-green">Auto-Update: OFF</span>
      </div>
      <div class="ts-adm-subtabs">
        <button type="button" class="ts-adm-subtab ${tab === 'update' ? 'active' : ''}" data-st="update">အပ်ဒိတ် ထုတ်ပြန်</button>
        <button type="button" class="ts-adm-subtab ${tab === 'season' ? 'active' : ''}" data-st="season">၁၂ လရာသီ</button>
        <button type="button" class="ts-adm-subtab ${tab === 'geo' ? 'active' : ''}" data-st="geo">နိုင်ငံဘန်း</button>
        <button type="button" class="ts-adm-subtab ${tab === 'ai' ? 'active' : ''}" data-st="ai">AI &amp; စနစ်</button>
      </div>

      <div class="ts-adm-pane ${tab === 'update' ? 'active' : ''}" data-sp="update">
        <div class="ts-adm-2col">
          <div class="ts-card" style="margin:0;border-color:rgba(56,189,248,0.45);">
            <strong style="color:#38BDF8;font-size:13.5px;display:block;margin-bottom:6px;">TIVO SHOP အပ်ဒိတ်</strong>
            <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;margin-bottom:8px;cursor:pointer;"><input type="checkbox" id="relShEn" ${st.manualReleases?.shop?.enabled ? 'checked' : ''} style="width:18px;height:18px;"/> <strong>အပ်ဒိတ် ဖွင့်ထုတ်ပြန်မည်</strong></label>
            <label class="ts-lbl">ဗာရှင်းနံပါတ်</label>
            <input id="relShVer" class="ts-input" value="${esc(st.manualReleases?.shop?.latestVersion || '45.18.0')}" placeholder="ဗာရှင်းနံပါတ်"/>
            <label class="ts-lbl">အပ်ဒိတ် မှတ်ချက်</label>
            <textarea id="relShNote" class="ts-textarea" rows="2" placeholder="အပ်ဒိတ် မှတ်ချက်">${esc(st.manualReleases?.shop?.notes || '')}</textarea>
          </div>
          <div class="ts-card" style="margin:0;border-color:rgba(16,185,129,0.45);">
            <strong style="color:#6EE7B7;font-size:13.5px;display:block;margin-bottom:6px;">TIVO STUDIO အပ်ဒိတ်</strong>
            <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;margin-bottom:8px;cursor:pointer;"><input type="checkbox" id="relStEn" ${st.manualReleases?.studio?.enabled ? 'checked' : ''} style="width:18px;height:18px;"/> <strong>အပ်ဒိတ် ဖွင့်ထုတ်ပြန်မည်</strong></label>
            <label class="ts-lbl">ဗာရှင်းနံပါတ်</label>
            <input id="relStVer" class="ts-input" value="${esc(st.manualReleases?.studio?.latestVersion || '45.18.0')}" placeholder="ဗာရှင်းနံပါတ်"/>
            <label class="ts-lbl">အပ်ဒိတ် မှတ်ချက်</label>
            <textarea id="relStNote" class="ts-textarea" rows="2" placeholder="အပ်ဒိတ် မှတ်ချက်">${esc(st.manualReleases?.studio?.notes || '')}</textarea>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px;">
          <button type="button" id="relPubBtn" class="ts-btn ts-btn-success">အပ်ဒိတ် ခွင့်ပြုထုတ်ပြန်မည်</button>
          <button type="button" id="relOffBtn" class="ts-btn ts-btn-danger">အပ်ဒိတ် အားလုံးပိတ်မည်</button>
          ${st.manualReleases?.shop?.enabled ? stPill('ACTIVE', 'SHOP: ဖွင့်ထားသည်') : stPill('INFO', 'SHOP: ပိတ်ထားသည်')}
          ${st.manualReleases?.studio?.enabled ? stPill('ACTIVE', 'STUDIO: ဖွင့်ထားသည်') : stPill('INFO', 'STUDIO: ပိတ်ထားသည်')}
        </div>
      </div>

      <div class="ts-adm-pane ${tab === 'season' ? 'active' : ''}" data-sp="season">
        <div class="ts-grid-2">
          <div><label class="ts-lbl">၁၂ လရာသီ စနစ်</label><select id="seaMode" class="ts-select"><option value="auto" ${(s.seasonMode || 'auto') === 'auto' ? 'selected' : ''}>အလိုအလျောက် (လက်ရှိလ)</option><option value="manual" ${s.seasonMode === 'manual' ? 'selected' : ''}>ကိုယ်တိုင်ရွေးမည် (လ ၁–၁၂)</option><option value="off" ${s.seasonMode === 'off' ? 'selected' : ''}>ပိတ်ထားမည်</option></select></div>
          <div><label class="ts-lbl">ရွေးမည့် လ</label><select id="seaMo" class="ts-select">${moOpts}</select></div>
        </div>
        <div class="ts-perm-grid" style="margin-top:9px;">
          <label class="ts-perm-row"><span>TIVO SHOP ၁၂ လရာသီ</span><input type="checkbox" id="seaShop" ${s.seasonShopEnabled !== false ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>TIVO STUDIO ၁၂ လရာသီ</span><input type="checkbox" id="seaStud" ${s.seasonStudioEnabled !== false ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        </div>
        <button type="button" id="seaSaveBtn" class="ts-btn ts-btn-primary" style="margin-top:10px;">၁၂ လရာသီ သိမ်းမည်</button>
      </div>

      <div class="ts-adm-pane ${tab === 'geo' ? 'active' : ''}" data-sp="geo">
        <div class="ts-adm-2col">
          <div class="ts-card" style="margin:0;border-color:rgba(239,68,68,0.4);">
            <label style="display:flex;align-items:center;gap:7px;font-size:13px;margin-bottom:7px;cursor:pointer;"><input type="checkbox" id="gShopEn" ${s.geoBlockShopEnabled ? 'checked' : ''} style="width:18px;height:18px;"/> <strong>TIVO SHOP နိုင်ငံဘန်း</strong></label>
            <input id="gShopCodes" class="ts-input" value="${esc((s.blockedCountriesShop || []).join(', '))}" placeholder="နိုင်ငံကုဒ်များ"/>
            <div class="ts-cc-grid" data-cc-target="gShopCodes">
              ${[['MM','Myanmar'],['TH','Thailand'],['SG','Singapore'],['MY','Malaysia'],['CN','China'],['RU','Russia'],['US','USA'],['JP','Japan'],['KR','Korea'],['VN','Vietnam'],['ID','Indonesia'],['IN','India']].map(([c,n]) => `<button type="button" class="ts-cc-btn ${(s.blockedCountriesShop || []).includes(c) ? 'banned' : ''}" data-cc="${c}"><span>${c} • ${n}</span><strong>${(s.blockedCountriesShop || []).includes(c) ? 'BAN' : 'OK'}</strong></button>`).join('')}
            </div>
          </div>
          <div class="ts-card" style="margin:0;border-color:rgba(239,68,68,0.4);">
            <label style="display:flex;align-items:center;gap:7px;font-size:13px;margin-bottom:7px;cursor:pointer;"><input type="checkbox" id="gStudEn" ${s.geoBlockStudioEnabled ? 'checked' : ''} style="width:18px;height:18px;"/> <strong>TIVO STUDIO နိုင်ငံဘန်း</strong></label>
            <input id="gStudCodes" class="ts-input" value="${esc((s.blockedCountriesStudio || []).join(', '))}" placeholder="နိုင်ငံကုဒ်များ"/>
            <div class="ts-cc-grid" data-cc-target="gStudCodes">
              ${[['MM','Myanmar'],['TH','Thailand'],['SG','Singapore'],['MY','Malaysia'],['CN','China'],['RU','Russia'],['US','USA'],['JP','Japan'],['KR','Korea'],['VN','Vietnam'],['ID','Indonesia'],['IN','India']].map(([c,n]) => `<button type="button" class="ts-cc-btn ${(s.blockedCountriesStudio || []).includes(c) ? 'banned' : ''}" data-cc="${c}"><span>${c} • ${n}</span><strong>${(s.blockedCountriesStudio || []).includes(c) ? 'BAN' : 'OK'}</strong></button>`).join('')}
            </div>
          </div>
        </div>
        <button type="button" id="geoSaveBtn" class="ts-btn ts-btn-danger" style="margin-top:10px;">နိုင်ငံဘန်း သိမ်းမည်</button>
      </div>

      <div class="ts-adm-pane ${tab === 'ai' ? 'active' : ''}" data-sp="ai">
        <div class="ts-perm-grid">
          <label class="ts-perm-row"><span>TIVO SHOP AI စနစ်</span><input type="checkbox" id="aiShEn" ${s.aiEnabledShop !== false ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>TIVO STUDIO AI စနစ်</span><input type="checkbox" id="aiStEn" ${s.aiEnabledStudio !== false ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>SHOP ချိတ်မှ Studio Live မြင်ခွင့်</span><input type="checkbox" id="cLink" ${s.requireLinkedShopForLive ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Studio Live ထုတ်လွှင့်ခွင့်</span><input type="checkbox" id="cLive" ${s.allowLiveStreaming ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>စိန် / UC လက်ဆောင်စနစ်</span><input type="checkbox" id="cDia" ${s.allowDiamondUcGifts ? 'checked' : ''} style="width:18px;height:18px;"/></label>
          <label class="ts-perm-row"><span>Live လက်ဆောင် AI Voice TTS</span><input type="checkbox" id="cTts" ${s.allowGiftTtsVoice ? 'checked' : ''} style="width:18px;height:18px;"/></label>
        </div>
        <button type="button" id="aiSaveBtn" class="ts-btn ts-btn-primary" style="margin-top:10px;">AI နှင့် စနစ် သိမ်းမည်</button>
      </div>`;

      slotGeo.querySelectorAll('.ts-adm-subtab').forEach((tb) => {
        tb.onclick = () => {
          activeSysSub = tb.dataset.st;
          slotGeo.querySelectorAll('.ts-adm-subtab').forEach((x) => x.classList.toggle('active', x === tb));
          slotGeo.querySelectorAll('.ts-adm-pane').forEach((p) => p.classList.toggle('active', p.dataset.sp === activeSysSub));
        };
      });
      const savePart = async (payload, okMsg) => {
        const r = await (await admFetch('/api/suite/admin/settings', { method: 'POST', body: JSON.stringify(payload) })).json();
        toast(r.ok ? okMsg : (r.error || 'မအောင်မြင်ပါ'), r.ok);
        if (r.ok) loadAdminSuite();
      };
      slotGeo.querySelector('#seaSaveBtn').onclick = () => savePart({
        seasonMode: slotGeo.querySelector('#seaMode').value,
        seasonMonth: Number(slotGeo.querySelector('#seaMo').value || 12),
        seasonShopEnabled: slotGeo.querySelector('#seaShop').checked,
        seasonStudioEnabled: slotGeo.querySelector('#seaStud').checked,
      }, '၁၂ လရာသီ သိမ်းပြီးပါပြီ');
      slotGeo.querySelectorAll('.ts-cc-grid').forEach((gr) => {
        const inp = slotGeo.querySelector('#' + gr.dataset.ccTarget);
        gr.querySelectorAll('.ts-cc-btn').forEach((b) => {
          b.onclick = () => {
            const cur = new Set(String(inp.value || '').split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter((x) => /^[A-Z]{2}$/.test(x)));
            const cc = b.dataset.cc;
            if (cur.has(cc)) cur.delete(cc); else cur.add(cc);
            inp.value = [...cur].join(', ');
            b.classList.toggle('banned', cur.has(cc));
            b.querySelector('strong').textContent = cur.has(cc) ? 'BAN' : 'OK';
          };
        });
      });
      slotGeo.querySelector('#geoSaveBtn').onclick = () => savePart({
        geoBlockShopEnabled: slotGeo.querySelector('#gShopEn').checked,
        geoBlockStudioEnabled: slotGeo.querySelector('#gStudEn').checked,
        blockedCountriesShop: slotGeo.querySelector('#gShopCodes').value,
        blockedCountriesStudio: slotGeo.querySelector('#gStudCodes').value,
      }, 'နိုင်ငံဘန်း သိမ်းပြီးပါပြီ');
      slotGeo.querySelector('#aiSaveBtn').onclick = () => savePart({
        aiEnabledShop: slotGeo.querySelector('#aiShEn').checked,
        aiEnabledStudio: slotGeo.querySelector('#aiStEn').checked,
        requireLinkedShopForLive: slotGeo.querySelector('#cLink').checked,
        allowLiveStreaming: slotGeo.querySelector('#cLive').checked,
        allowDiamondUcGifts: slotGeo.querySelector('#cDia').checked,
        allowGiftTtsVoice: slotGeo.querySelector('#cTts').checked,
      }, 'AI နှင့် စနစ် Settings သိမ်းပြီးပါပြီ');
      slotGeo.querySelector('#relPubBtn').onclick = async () => {
        const r = await (await admFetch('/api/suite/admin/release-info', { method: 'POST', body: JSON.stringify({
          shop: { enabled: slotGeo.querySelector('#relShEn').checked, latestVersion: slotGeo.querySelector('#relShVer').value.trim() || '45.18.0', notes: slotGeo.querySelector('#relShNote').value.trim(), apkUrl: '/api/v48/download-shop-apk' },
          studio: { enabled: slotGeo.querySelector('#relStEn').checked, latestVersion: slotGeo.querySelector('#relStVer').value.trim() || '45.18.0', notes: slotGeo.querySelector('#relStNote').value.trim(), apkUrl: '/api/v48/download-studio-apk' },
        }) })).json();
        toast(r.ok ? 'တရားဝင် အပ်ဒိတ် ထုတ်ပြန်ပြီးပါပြီ' : (r.error || 'မအောင်မြင်ပါ'), r.ok);
        if (r.ok) loadAdminSuite();
      };
      slotGeo.querySelector('#relOffBtn').onclick = async () => {
        const r = await (await admFetch('/api/suite/admin/release-info', { method: 'POST', body: JSON.stringify({
          shop: { enabled: false, latestVersion: '45.18.0', notes: '', apkUrl: '/api/v48/download-shop-apk' },
          studio: { enabled: false, latestVersion: '45.18.0', notes: '', apkUrl: '/api/v48/download-studio-apk' },
        }) })).json();
        toast(r.ok ? 'အပ်ဒိတ် ထုတ်ပြန်မှုအားလုံး ပိတ်လိုက်ပါပြီ' : (r.error || 'မအောင်မြင်ပါ'), r.ok);
        if (r.ok) loadAdminSuite();
      };
    }
  }

  document.addEventListener('click', (e) => { if (e.target.closest('button[data-panel]')) setTimeout(loadAdminSuite, 120); }, true);
  setTimeout(loadAdminSuite, 450);
  setTimeout(cleanExistingAdminLabels, 1500);
})();
