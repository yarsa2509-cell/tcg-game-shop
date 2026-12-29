(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V52;
  if (!V) return;

  document.documentElement.classList.add('v52-studio-html');
  document.body.classList.add('v52-studio-page');
  try { window.checkStudioUpdate = () => {}; window.openStudioUpdateModal = () => {}; } catch (_) {}

  const PRESETS = {
    '480p':    { label: '480p SD • 1.2M',   fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p HD • 2.5M',   fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p FHD • 4.5M', fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60 • 6.0M',   fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '720p';
  let finData = null, micMuted = false;

  const ICO = {
    cam:    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    flip:   '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><path d="M9 13a3 3 0 0 1 5.2-2"/><polyline points="15 9 15 12 12 12"/></svg>',
    mic:    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>',
    screen: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    fs:     '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',
    dual:   '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="9" height="16" rx="2"/><rect x="13" y="4" width="9" height="16" rx="2"/></svg>',
    blur:   '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18"/></svg>',
    wallet: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    video:  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>',
    users:  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    link:   '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    dl:     '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  };

  const origOffer = RTCPeerConnection.prototype.createOffer;
  RTCPeerConnection.prototype.createOffer = async function (...args) {
    try {
      const q = PRESETS[activeQ] || PRESETS['720p'];
      this.getSenders().forEach((s) => {
        if (s.track?.kind === 'video' && s.getParameters && s.setParameters) {
          const p = s.getParameters() || {};
          if (!Array.isArray(p.encodings) || !p.encodings.length) p.encodings = [{}];
          p.encodings[0].maxBitrate = q.bitrate; p.encodings[0].maxFramerate = q.fps;
          s.setParameters(p).catch(() => {});
        }
      });
    } catch (_) {}
    return origOffer.apply(this, args);
  };

  function restoreHeaderBrand() {
    document.querySelectorAll('header [data-st-nav="broadcast"] span, header [data-st-nav="broadcast"] strong, header .st-brand-title').forEach((el) => {
      if (el.children.length === 0 && /^(?:တိုက်ရိုက်|Live|ไลฟ์สด|直播|ライブ|라이브)$/i.test(el.textContent.trim())) {
        el.textContent = 'TIVO STUDIO';
      }
    });
  }

  function enforceScreenIsolation() {
    const profSec = document.getElementById('stScreen-profile');
    if (profSec) {
      const editBtn = document.getElementById('stOpenEditProfBtn');
      if (editBtn && !profSec.contains(editBtn)) {
        let box = editBtn.parentElement;
        while (box && box.parentElement && !box.parentElement.matches('main, #stAppShell, body')) {
          if (box.id && box.id.startsWith('stScreen-')) break;
          box = box.parentElement;
        }
        if (box && box !== profSec && !box.id?.startsWith('stScreen-')) profSec.appendChild(box);
      }
      const grp = document.getElementById('opt1ProfGroup');
      if (grp && !profSec.contains(grp)) {
        const editHost = document.getElementById('stOpenEditProfBtn')?.closest('div, section');
        if (editHost && profSec.contains(editHost)) editHost.parentElement.insertBefore(grp, editHost);
        else profSec.appendChild(grp);
      }
      const signOut = document.getElementById('stSignOutBtn');
      if (signOut && !profSec.contains(signOut)) {
        const sb = signOut.closest('div') || signOut;
        if (!sb.id?.startsWith('stScreen-')) profSec.appendChild(sb);
      }
    }
    const screens = Array.from(document.querySelectorAll('.st-screen'));
    let active = screens.find((s) => s.classList.contains('active'));
    if (!active && screens.length) { active = document.getElementById('stScreen-broadcast') || screens[0]; active.classList.add('active'); }
    screens.forEach((s) => {
      if (s === active) s.style.removeProperty('display');
      else { s.classList.remove('active'); s.style.setProperty('display', 'none', 'important'); }
    });
  }

  const NAV_I18N = {
    broadcast: { my: 'Live', en: 'Live', th: 'ไลฟ์', zh: '直播', id: 'Live', vi: 'Live', ja: 'ライブ', ko: '라이브' },
    sources:   { my: 'Sources', en: 'Sources', th: 'แหล่งภาพ', zh: '画面源', id: 'Sumber', vi: 'Nguồn', ja: 'ソース', ko: '소스' },
    match:     { my: 'Match', en: 'Match', th: 'แมตช์', zh: '赛事', id: 'Laga', vi: 'Trận đấu', ja: 'マッチ', ko: '매치' },
    profile:   { my: 'ပရိုဖိုင်', en: 'Profile', th: 'โปรไฟล์', zh: '我的', id: 'Profil', vi: 'Hồ sơ', ja: 'プロフィール', ko: '프로필' },
  };
  function syncBottomNavLang(codeOverride) {
    const code = codeOverride || V.getLang();
    document.querySelectorAll('.st-bottom-nav [data-st-nav], nav.bottom-nav [data-st-nav], footer [data-st-nav]').forEach((btn) => {
      const k = btn.getAttribute('data-st-nav');
      if (!NAV_I18N[k]) return;
      const lbl = Array.from(btn.querySelectorAll('span, small, div')).find((el) => el.children.length === 0);
      if (lbl) lbl.textContent = NAV_I18N[k][code] || NAV_I18N[k].en;
    });
    restoreHeaderBrand();
  }

  function paintCreatorStats() {
    const setStat = (id, val, label) => {
      const el = document.getElementById(id); if (!el) return;
      el.textContent = String(val);
      const lbl = el.nextElementSibling || el.parentElement?.querySelector('small, .st-stat-lbl, span:last-child');
      if (lbl && lbl !== el) lbl.textContent = label;
    };
    setStat('stStatLives',     Number(finData?.totalVideoHearts || 0), 'Video Hearts');
    setStat('stStatFollowers', Number(finData?.followersCount || 0),   'စောင့်ကြည့်သူ (Followers)');
    setStat('stStatBlue',      Number(finData?.followingCount || 0),   'စောင့်နေသူ (Following)');
    setStat('stStatVer',       Number(finData?.videosCount || 0),      'Videos');

    const langLbl = document.getElementById('stLangSubLbl');
    if (langLbl) langLbl.textContent = V.getLangLabel(V.getLang());
    const bmLbl = document.getElementById('stBmSubLbl');
    if (bmLbl) bmLbl.textContent = '၁ လ အခမဲ့ • မျက်နှာစကန် ၃ ဆင့် (Zero-ID)';
    const lkSub = document.getElementById('opt1ProfLkSub');
    if (lkSub) lkSub.textContent = finData?.linkedShopAccount ? `ချိတ်ဆက်ပြီး: ${finData.linkedShopAccount.userId} (ပြောင်းလဲရန် နှိပ်ပါ)` : 'Live လွှင့်ရန်နှင့် ငွေထုတ်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ပါ';
    const exSub = document.getElementById('opt1ProfExSub');
    if (exSub) exSub.textContent = `လက်ကျန် ${Number(finData?.giftBalance?.availableMmk || 0).toLocaleString()} MMK • Gift + View/Like → TIVO SHOP Wallet → ဘဏ်ထုတ်`;
  }

  async function refreshStudioData() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v52/studio/finance'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        finData = d;
        const gb = document.getElementById('opt1GiftBal');
        if (gb) gb.textContent = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
        const lk = document.getElementById('opt1ShopPill');
        if (lk) {
          lk.textContent = d.linkedShopAccount ? `SHOP: ${d.linkedShopAccount.userId}` : 'TIVO SHOP ချိတ်ရန်';
          lk.className = `opt1-chip ${d.linkedShopAccount ? 'shop-ok' : 'shop-no'}`;
        }
        paintCreatorStats();
      }
    } catch (_) {}
  }

  function openLinkShopModal() {
    document.getElementById('opt1LinkModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'opt1LinkModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">TIVO SHOP အကောင့် ချိတ်ဆက်မည်</strong>
        <button type="button" id="opt1LkX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div class="v52-card" style="font-size:12px;color:#CBD5E1;">Live လွှင့်ရန်နှင့် လက်ဆောင်/View/Like ဝင်ငွေများကို TIVO SHOP Wallet ထဲ လွှဲပြောင်းထုတ်ယူရန် သင့် TIVO SHOP အကောင့် (TV-ID သို့ Email) ကို ချိတ်ဆက်ပါ။</div>
      <label class="v52-lbl">TIVO SHOP TV-ID သို့မဟုတ် Email *</label>
      <input id="opt1LkInp" class="v52-input" placeholder="TV-123456 သို့ you@gmail.com"/>
      <button type="button" id="opt1LkGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:12px;">TIVO SHOP နှင့် ချိတ်ဆက်မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#opt1LkX').onclick = () => ov.remove();
    ov.querySelector('#opt1LkGo').onclick = async () => {
      const d = await (await fetch(V.api('/api/v52/studio/link-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ shopIdentifier: ov.querySelector('#opt1LkInp').value.trim() }) })).json();
      if (d.ok) { V.toast(d.message || 'ချိတ်ဆက်ပြီးပါပြီ'); ov.remove(); refreshStudioData(); }
      else V.toast(d.error || 'Error', false);
    };
  }

  async function openCreatorHub(initialTab = 'exchange') {
    await refreshStudioData();
    const gb = finData?.giftBalance || { availableMmk: 0, giftEarnedMmk: 0, viewLikeEarnedMmk: 0, totalEarnedMmk: 0, exchangedToShopMmk: 0 };
    const shopAcc = finData?.linkedShopAccount || null;
    const perm = finData?.permissions || { giftExchangeRatePercent: 90, giftExchangeMinMmk: 1000, withdrawMinMmk: 10000, withdrawMaxDailyMmk: 500000, withdrawFeePercent: 5, rewardMmkPer1kViews: 1500, rewardMmkPer100Likes: 500 };
    const cfg = finData?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const exList = finData?.exchanges || [], wdList = finData?.withdrawals || [], blocked = finData?.blockedViewers || [];
    let tab = initialTab, vidB64 = '', thB64 = '';

    document.getElementById('opt1HubModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'opt1HubModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO STUDIO Creator Hub</strong>
        <button type="button" id="opt1HbX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div class="v52-tab-row">
        <button type="button" class="v52-tab-btn ${tab === 'exchange' ? 'active' : ''}" data-ht="exchange">လက်ဆောင်→SHOP</button>
        <button type="button" class="v52-tab-btn ${tab === 'withdraw' ? 'active' : ''}" data-ht="withdraw">ဘဏ်ထုတ်</button>
        <button type="button" class="v52-tab-btn ${tab === 'videos' ? 'active' : ''}" data-ht="videos">Videos</button>
        <button type="button" class="v52-tab-btn ${tab === 'followers' ? 'active' : ''}" data-ht="followers">Followers</button>
        <button type="button" class="v52-tab-btn ${tab === 'tools' ? 'active' : ''}" data-ht="tools">စိန်ID/Block</button>
      </div>
      <div id="opt1HbBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#opt1HbX').onclick = () => ov.remove();

    const draw = async () => {
      const b = ov.querySelector('#opt1HbBody');
      if (tab === 'exchange') {
        b.innerHTML = `<div class="v52-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:10.5px;">လဲနိုင်သောလက်ကျန်</small><strong style="display:block;color:#FACC15;">${Number(gb.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">Gift + View/Like</small><strong style="display:block;color:#38BDF8;">${Number(gb.giftEarnedMmk || 0).toLocaleString()} + ${Number(gb.viewLikeEarnedMmk || 0).toLocaleString()}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">SHOP Wallet</small><strong style="display:block;color:#6EE7B7;">${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} K</strong></div>
        </div>
        ${!shopAcc ? '<div class="v52-card" style="font-size:12px;">TIVO SHOP အကောင့် မချိတ်ဆက်ရသေးပါ။ <button type="button" id="opt1NeedLk" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:6px;">TIVO SHOP ချိတ်ဆက်မည်</button></div>' : ''}
        <div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">အဆင့် ၁: Gift + View/Like ဝင်ငွေ (${perm.giftExchangeRatePercent ?? 90}%) ကို TIVO SHOP Wallet (${V.esc(shopAcc?.userId || 'TV-ID')}) ထဲ လွှဲပြောင်းပြီးမှ အဆင့် ၂ (ဘဏ်ထုတ်) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူပါ။</div>
        <input id="opt1ExAmt" type="number" class="v52-input" placeholder="လဲလှယ်မည့် ပမာဏ (MMK)"/>
        <button type="button" id="opt1ExGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">TIVO SHOP Wallet ထဲ ပြောင်းလွှဲမည်</button>
        ${exList.length ? `<div style="margin-top:10px;font-size:12px;">${exList.slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netToShopMmk).toLocaleString()} K</span><strong>${V.esc(x.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#opt1NeedLk')?.addEventListener('click', openLinkShopModal);
        b.querySelector('#opt1ExGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v52/studio/exchange-to-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#opt1ExAmt').value || 0), shopUserId: shopAcc?.userId || '' }) })).json();
          if (d.ok) { V.toast(d.message || 'ပြောင်းလွှဲပြီးပါပြီ'); openCreatorHub('exchange'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'withdraw') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;"><strong>အဆင့် ၂ — TIVO SHOP Wallet (${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} MMK) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူခြင်း</strong><br/>အနည်းဆုံး ${Number(perm.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${perm.withdrawFeePercent ?? 5}%</div>
          <input id="opt1WdA" type="number" class="v52-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
          <select id="opt1WdB" class="v52-select" style="margin-top:7px;"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
          <input id="opt1WdN" class="v52-input" style="margin-top:7px;" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
          <input id="opt1WdNo" class="v52-input" style="margin-top:7px;" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
          <button type="button" id="opt1WdGo" class="v52-btn v52-btn-success v52-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
          ${wdList.length ? `<div style="margin-top:10px;font-size:12px;">${wdList.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(w.bankName)} (${V.esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} K</span><strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#opt1WdGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v52/wallet/withdraw'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#opt1WdA').value || 0), bankName: b.querySelector('#opt1WdB').value, accountName: b.querySelector('#opt1WdN').value.trim(), accountNumber: b.querySelector('#opt1WdNo').value.trim() }) })).json();
          if (d.ok) { V.toast(d.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); openCreatorHub('withdraw'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'videos') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;">Live Highlight / Video တင်နိုင်ပြီး 1K Views (${Number(perm.rewardMmkPer1kViews || 1500).toLocaleString()} K) နှင့် 100 Hearts (${Number(perm.rewardMmkPer100Likes || 500).toLocaleString()} K) အလိုက် Creator ဝင်ငွေ ရရှိပါမည်။</div>
          <select id="opt1Vk" class="v52-select"><option value="highlight">Live Highlight</option><option value="video">YouTube Style Video</option></select>
          <label class="v52-lbl">ခေါင်းစဉ် *</label><input id="opt1Vt" class="v52-input" placeholder="MLBB Match Highlight..."/>
          <label class="v52-lbl">ဂိမ်း</label><input id="opt1Vg" class="v52-input" value="MLBB"/>
          <label class="v52-lbl">Video ဖိုင် (MP4/WebM) *</label><input id="opt1Vf" type="file" accept="video/mp4,video/webm" class="v52-input"/>
          <label class="v52-lbl">Thumbnail ပုံ (Optional)</label><input id="opt1Vth" type="file" accept="image/*" class="v52-input"/>
          <button type="button" id="opt1Vup" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">Highlight / Video တင်မည်</button>
          <div id="opt1MyVids" style="margin-top:10px;font-size:12px;"></div>`;
        b.querySelector('#opt1Vf').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { vidB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#opt1Vth').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { thB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#opt1Vup').onclick = async () => {
          const btn = b.querySelector('#opt1Vup'); btn.disabled = true; btn.textContent = 'Upload တင်နေသည်...';
          try { const d = await (await fetch(V.api('/api/v52/studio/videos'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ kind: b.querySelector('#opt1Vk').value, title: b.querySelector('#opt1Vt').value.trim(), game: b.querySelector('#opt1Vg').value.trim(), videoBase64: vidB64, thumbBase64: thB64 }) })).json(); if (d.ok) { V.toast('Highlight / Video တင်ပြီးပါပြီ'); vidB64 = ''; thB64 = ''; refreshStudioData(); draw(); } else V.toast(d.error || 'Error', false); }
          finally { btn.disabled = false; btn.textContent = 'Highlight / Video တင်မည်'; }
        };
        try {
          const vd = await (await fetch(V.api('/api/v52/videos'), { headers: V.authHdr(), cache: 'no-store' })).json();
          const list = vd.videos || [];
          b.querySelector('#opt1MyVids').innerHTML = list.length ? `<strong>တင်ထားသော Video များ (${list.length})</strong>` + list.slice(0, 8).map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(v.title)} • ${v.views || 0} views • ${v.likesCount || 0} hearts</span><button type="button" class="v52-btn v52-btn-sm v52-btn-danger opt1-vdel" data-id="${V.esc(v.id)}">ဖျက်</button></div>`).join('') : '';
          b.querySelectorAll('.opt1-vdel').forEach((db) => { db.onclick = async () => { await fetch(V.api(`/api/v52/studio/videos/${encodeURIComponent(db.dataset.id)}`), { method: 'DELETE', headers: V.authHdr() }); V.toast('ဖျက်ပြီးပါပြီ'); refreshStudioData(); draw(); }; });
        } catch (_) {}
      } else if (tab === 'followers') {
        try {
          const fd = await (await fetch(V.api('/api/v52/studio/followers'), { headers: V.authHdr(), cache: 'no-store' })).json();
          const list = fd.followers || [];
          b.innerHTML = `<div class="v52-card" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;">
            <div><small style="color:#94A3B8;font-size:10.5px;">Hearts</small><strong style="display:block;color:#FB7185;">${fd.totalVideoHearts || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:10.5px;">စောင့်ကြည့်သူ</small><strong style="display:block;color:#38BDF8;">${fd.followersCount || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:10.5px;">စောင့်နေသူ</small><strong style="display:block;color:#6EE7B7;">${fd.followingCount || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:10.5px;">Videos</small><strong style="display:block;color:#FACC15;">${fd.videosCount || 0}</strong></div>
          </div>
          ${list.length ? list.map((f) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;margin-bottom:6px;border-radius:10px;background:#070C17;"><div style="display:flex;align-items:center;gap:8px;"><img src="${V.esc(f.avatar || '/assets/images/tivo-logo.png?v=580')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt=""/><div><strong style="font-size:12.5px;display:block;">${V.esc(f.name)}</strong><small style="font-size:11px;color:#94A3B8;">${V.esc(f.userId)}</small></div></div><button type="button" class="v52-btn v52-btn-sm ${f.followedBack ? 'v52-btn-success' : 'v52-btn-primary'} opt1-fb" data-uid="${V.esc(f.userId)}">${f.followedBack ? 'Followed Back' : 'Follow Back'}</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">လက်ရှိ Follow လုပ်ထားသူ မရှိသေးပါ။</div>'}`;
          b.querySelectorAll('.opt1-fb').forEach((fb) => { fb.onclick = async () => { const r = await (await fetch(V.api('/api/v52/studio/follow-back'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: fb.dataset.uid }) })).json(); if (r.ok) { V.toast(r.followedBack ? 'ပြန်လည် Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); refreshStudioData(); draw(); } }; });
        } catch (_) {}
      } else {
        b.innerHTML = `<div class="v52-card"><strong style="font-size:13px;color:#38BDF8;">စိန် / UC လက်ဆောင် Game ID</strong>
          <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:6px 0;"><input type="checkbox" id="opt1GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="opt1GgGm" class="v52-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>MLBB</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire</option></select>
          <div class="v52-grid-2" style="margin-top:6px;"><input id="opt1GgId" class="v52-input" value="${V.esc(cfg.gameId || '')}" placeholder="Game ID"/><input id="opt1GgSv" class="v52-input" value="${V.esc(cfg.serverId || '')}" placeholder="Server ID"/></div>
          <button type="button" id="opt1GgSvBtn" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">Game ID သိမ်း</button>
        </div>
        <div class="v52-card"><strong style="font-size:13px;color:#FCA5A5;">Viewer Block စီမံခန့်ခွဲမှု</strong>
          <div style="display:flex;gap:6px;margin-top:7px;"><input id="opt1BlkI" class="v52-input" placeholder="Block TV-XXXXXX"/><button type="button" id="opt1BlkB" class="v52-btn v52-btn-danger v52-btn-sm">Block</button></div>
          <div style="margin-top:7px;font-size:12px;">${blocked.map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${V.esc(x.userName)}</span><button type="button" class="v52-btn v52-btn-sm opt1-ub" data-u="${V.esc(x.userId)}">Unblock</button></div>`).join('')}</div>
        </div>`;
        b.querySelector('#opt1GgSvBtn').onclick = async () => { await fetch(V.api('/api/v52/studio/gift-config'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#opt1GgOn').checked, game: b.querySelector('#opt1GgGm').value, gameId: b.querySelector('#opt1GgId').value.trim(), serverId: b.querySelector('#opt1GgSv').value.trim() }) }); V.toast('သိမ်းပြီးပါပြီ'); };
        b.querySelector('#opt1BlkB').onclick = async () => { const u = b.querySelector('#opt1BlkI').value.trim(); if (!u) return; await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: u }) }); openCreatorHub('tools'); };
        b.querySelectorAll('.opt1-ub').forEach((ub) => { ub.onclick = async () => { await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: ub.dataset.u, unblock: true }) }); openCreatorHub('tools'); }; });
      }
    };
    ov.querySelectorAll('[data-ht]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.ht; ov.querySelectorAll('[data-ht]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); }; });
    draw();
  }

  function buildOption1BroadcastDeck() {
    const brSec = document.getElementById('stScreen-broadcast');
    const monitor = document.getElementById('stMonitorShell');
    if (!brSec || !monitor || document.getElementById('opt1BroadcastDeck')) return;
    document.getElementById('v56BroadcastStrip')?.remove();

    const deck = document.createElement('div');
    deck.id = 'opt1BroadcastDeck'; deck.className = 'opt1-deck';
    deck.innerHTML = `
      <div class="opt1-col-left">
        <div class="opt1-card">
          <div class="opt1-card-hdr"><span>SOURCES &amp; AUDIO</span><span style="color:#38BDF8;font-size:10px;">PRO MIXER</span></div>
          <button type="button" id="opt1SrcCam" class="opt1-src-btn active">${ICO.cam}<span>Camera 1 (Front/Back)</span></button>
          <button type="button" id="opt1SrcDual" class="opt1-src-btn">${ICO.dual}<span>Camera 2 (Dual-Phone)</span></button>
          <button type="button" id="opt1SrcScr" class="opt1-src-btn">${ICO.screen}<span>Screen Capture</span></button>
          <button type="button" id="opt1SrcBlur" class="opt1-src-btn">${ICO.blur}<span>Background Blur</span></button>
          <div style="margin-top:10px;">
            <label style="display:flex;justify-content:space-between;font-size:11.5px;color:#CBD5E1;font-weight:700;"><span>Voice Mic</span><strong id="opt1MicPct">100%</strong></label>
            <input id="opt1MicSlider" type="range" min="0" max="200" value="100" style="width:100%;margin-top:4px;"/>
            <div class="opt1-meter-track"><div id="opt1MicBar" class="opt1-meter-bar" style="width:68%;"></div></div>
            <label style="display:flex;justify-content:space-between;font-size:11.5px;color:#CBD5E1;font-weight:700;"><span>Game Audio</span><strong id="opt1GamePct">100%</strong></label>
            <input id="opt1GameSlider" type="range" min="0" max="150" value="100" style="width:100%;margin-top:4px;"/>
            <div class="opt1-meter-track"><div id="opt1GameBar" class="opt1-meter-bar" style="width:54%;"></div></div>
          </div>
        </div>
      </div>

      <div class="opt1-col-center">
        <div class="opt1-monitor-box">
          <div id="opt1MonitorSlot"></div>
          <div class="opt1-status-strip">
            <div class="opt1-q-bar" id="opt1QBar">
              ${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="opt1-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}
            </div>
            <div class="opt1-pill-row">
              <button type="button" id="opt1DragBtn" class="opt1-chip">Drag: OFF</button>
              <button type="button" id="opt1ShopPill" class="opt1-chip shop-no">TIVO SHOP ချိတ်ရန်</button>
              <button type="button" id="opt1GiftBtn" class="opt1-chip gold"><strong id="opt1GiftBal">0 MMK</strong></button>
            </div>
          </div>
        </div>

        <div class="opt1-action-row">
          <button type="button" id="opt1GoLiveBtn" class="opt1-golive-btn">GO LIVE</button>
          <button type="button" id="opt1FlipBtn" class="opt1-icon-btn">${ICO.flip}<span>Flip Cam</span></button>
          <button type="button" id="opt1MuteBtn" class="opt1-icon-btn">${ICO.mic}<span>Mute</span></button>
          <button type="button" id="opt1ScreenBtn" class="opt1-icon-btn">${ICO.screen}<span>Screen</span></button>
          <button type="button" id="opt1FsBtn" class="opt1-icon-btn">${ICO.fs}<span>Fullscreen</span></button>
        </div>

        <div class="opt1-sub-actions">
          <button type="button" id="opt1SubEx" class="opt1-btn blue">${ICO.wallet}<span>လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</span></button>
          <button type="button" id="opt1SubTools" class="opt1-btn">${ICO.video}<span>Video • စိန်ID • Block</span></button>
          ${V.isNativeApp ? '<a href="/" class="opt1-btn">' + ICO.link + '<span>TIVO SHOP</span></a>' : '<button type="button" id="opt1SubApk" class="opt1-btn">' + ICO.dl + '<span>Studio APK</span></button>'}
        </div>

        <div class="opt1-card opt1-pc-score">
          <div class="opt1-card-hdr"><span>SCOREBOARD &amp; OVERLAYS</span><span style="color:#38BDF8;font-size:10px;">LIVE SYNC</span></div>
          <div class="opt1-score-row">
            <div class="opt1-team-pill"><strong id="opt1TeamALbl" style="font-size:12px;">TEAM ALPHA</strong><div style="display:flex;align-items:center;gap:6px;"><button type="button" id="opt1ScAM" class="opt1-sc-step">-</button><strong id="opt1ScAV" style="font-size:16px;color:#38BDF8;">0</strong><button type="button" id="opt1ScAP" class="opt1-sc-step">+</button></div></div>
            <div class="opt1-team-pill red"><strong id="opt1TeamBLbl" style="font-size:12px;">TEAM OMEGA</strong><div style="display:flex;align-items:center;gap:6px;"><button type="button" id="opt1ScBM" class="opt1-sc-step">-</button><strong id="opt1ScBV" style="font-size:16px;color:#FB7185;">0</strong><button type="button" id="opt1ScBP" class="opt1-sc-step">+</button></div></div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" id="opt1WinBtn" class="opt1-btn">Winner Banner</button>
            <button type="button" id="opt1SyncBtn" class="opt1-btn blue">Sync Live</button>
          </div>
        </div>
      </div>

      <div class="opt1-col-right">
        <div class="opt1-card opt1-chat-card">
          <div class="opt1-card-hdr"><span>LIVE CHAT &amp; GIFTS</span><span id="opt1LiveStatPill" style="color:#94A3B8;font-size:10.5px;">STANDBY</span></div>
          <div id="opt1PinBox" class="opt1-pin-box">Pinned: Welcome to TIVO STUDIO Creator Live!</div>
          <div id="opt1GiftAlert" class="opt1-gift-alert"></div>
          <div id="opt1ChatFeed" class="opt1-chat-feed">
            <div style="color:#64748B;text-align:center;padding:24px 8px;">Live စတင်လိုက်သည်နှင့် Viewer မှတ်ချက်နှင့် လက်ဆောင်များ ဤနေရာတွင် တိုက်ရိုက်ပေါ်ပါမည်။</div>
          </div>
          <form id="opt1ChatForm" class="opt1-chat-form">
            <input id="opt1ChatInp" type="text" placeholder="Message viewers..." autocomplete="off"/>
            <button type="submit" class="opt1-chat-send">SEND</button>
          </form>
        </div>
      </div>`;

    const postCard = document.getElementById('stPostLiveCard');
    if (postCard && postCard.parentElement === brSec) brSec.insertBefore(deck, postCard.nextSibling);
    else brSec.prepend(deck);
    deck.querySelector('#opt1MonitorSlot').appendChild(monitor);
    brSec.classList.add('opt1-ready');

    const realGo = document.getElementById('stGoLiveBtn');
    const realStop = document.getElementById('stStopLiveBtn');
    const opt1Go = deck.querySelector('#opt1GoLiveBtn');
    const statPill = deck.querySelector('#opt1LiveStatPill');

    const syncLiveBtnState = () => {
      const badgeTxt = (document.getElementById('stLiveBadge')?.textContent || '').trim().toUpperCase();
      const stopVis = realStop && getComputedStyle(realStop).display !== 'none' && !realStop.disabled && !realStop.classList.contains('hidden');
      const liveNow = Boolean(stopVis || (/ON AIR|LIVE/.test(badgeTxt) && !/STANDBY|OFFLINE/.test(badgeTxt)));
      opt1Go.classList.toggle('is-live', liveNow);
      opt1Go.textContent = liveNow ? 'END STREAM' : 'GO LIVE';
      statPill.textContent = liveNow ? 'LIVE ON AIR' : 'STANDBY';
      statPill.style.color = liveNow ? '#EF4444' : '#94A3B8';
    };

    opt1Go.onclick = () => {
      if (!opt1Go.classList.contains('is-live')) {
        if (finData && finData.permissions?.requireLinkedShopForLive !== false && !finData.linkedShopAccount) {
          V.toast('Live လွှင့်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ထားရန် လိုအပ်ပါသည်', false);
          return openLinkShopModal();
        }
        if (realGo) realGo.click(); else V.toast('Live engine loading...', false);
      } else {
        if (realStop) realStop.click(); else if (realGo) realGo.click();
      }
      setTimeout(syncLiveBtnState, 250);
    };

    const liveBadge = document.getElementById('stLiveBadge');
    if (liveBadge) new MutationObserver(syncLiveBtnState).observe(liveBadge, { childList: true, characterData: true, subtree: true, attributes: true });
    if (realStop) new MutationObserver(syncLiveBtnState).observe(realStop, { attributes: true });

    deck.querySelectorAll('#opt1QBar [data-q]').forEach((b) => {
      b.onclick = () => {
        activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
        deck.querySelectorAll('#opt1QBar [data-q]').forEach((x) => x.classList.toggle('active', x === b));
        V.toast(`Quality: ${PRESETS[activeQ].label}`);
      };
    });
    const dragBtn = deck.querySelector('#opt1DragBtn');
    dragBtn.onclick = () => {
      const on = document.body.classList.toggle('v52-drag-on');
      dragBtn.textContent = on ? 'Drag: ON' : 'Drag: OFF'; dragBtn.classList.toggle('on', on);
      V.toast(on ? 'Canvas Overlay ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ ပုံမှန်အပေါ်/အောက် ဆွဲနိုင်ပါပြီ');
    };
    deck.querySelector('#opt1FlipBtn').onclick = () => {
      const flip = document.getElementById('stFlipCamBtn') || document.getElementById('stFsFlipCamBtn');
      const camPill = (document.getElementById('stCamConnPill')?.textContent || '');
      if (flip && /ON|ACTIVE|READY|CONNECTED/i.test(camPill)) flip.click();
      else (document.getElementById('stPickCamBtn') || flip)?.click();
    };
    const muteBtn = deck.querySelector('#opt1MuteBtn');
    muteBtn.onclick = () => {
      micMuted = !micMuted; muteBtn.classList.toggle('muted', micMuted);
      muteBtn.querySelector('span').textContent = micMuted ? 'Unmute' : 'Mute';
      const micChk = document.getElementById('stMicAudToggle');
      if (micChk) { micChk.checked = !micMuted; micChk.dispatchEvent(new Event('change')); }
      V.toast(micMuted ? 'Mic အသံပိတ်ထားပါသည်' : 'Mic အသံဖွင့်ပြီးပါပြီ');
    };
    deck.querySelector('#opt1ScreenBtn').onclick = () => (document.getElementById('stPickScreenBtn') || document.getElementById('stQuickScreenBtn'))?.click();
    deck.querySelector('#opt1FsBtn').onclick = () => {
      const fs = document.getElementById('stFullScreenLiveBtn');
      if (fs) fs.click();
      else if (!document.fullscreenElement) monitor.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    };
    deck.querySelector('#opt1ShopPill').onclick = openLinkShopModal;
    deck.querySelector('#opt1GiftBtn').onclick = () => openCreatorHub('exchange');
    deck.querySelector('#opt1SubEx').onclick = () => openCreatorHub('exchange');
    deck.querySelector('#opt1SubTools').onclick = () => openCreatorHub('tools');
    deck.querySelector('#opt1SubApk')?.addEventListener('click', () => {
      V.openPlayStoreInstallSheet({
        title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
        appIconUrl: '/assets/images/studio-logo.png?v=580', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
      });
    });

    deck.querySelector('#opt1SrcCam').onclick = () => document.getElementById('stPickCamBtn')?.click();
    deck.querySelector('#opt1SrcScr').onclick = () => document.getElementById('stPickScreenBtn')?.click();
    deck.querySelector('#opt1SrcDual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    deck.querySelector('#opt1SrcBlur').onclick = () => { const bg = document.getElementById('stCamBgModeSel'); if (bg) { bg.value = bg.value === 'blur' ? 'none' : 'blur'; bg.dispatchEvent(new Event('change')); V.toast(`Background: ${bg.value}`); } else document.getElementById('stQuickBgBtn')?.click(); };
    deck.querySelector('#opt1MicSlider').oninput = (e) => { const v = Number(e.target.value || 100); deck.querySelector('#opt1MicPct').textContent = `${v}%`; deck.querySelector('#opt1MicBar').style.width = `${Math.min(100, Math.round(v / 2))}%`; const o = document.getElementById('stMicAudVol'); if (o) { o.value = String(v / 100); o.dispatchEvent(new Event('input')); } };
    deck.querySelector('#opt1GameSlider').oninput = (e) => { const v = Number(e.target.value || 100); deck.querySelector('#opt1GamePct').textContent = `${v}%`; deck.querySelector('#opt1GameBar').style.width = `${Math.min(100, Math.round((v / 150) * 100))}%`; const o = document.getElementById('stIntAudVol'); if (o) { o.value = String(v / 100); o.dispatchEvent(new Event('input')); } };

    const pullScores = () => {
      deck.querySelector('#opt1ScAV').textContent = document.getElementById('stScoreAVal')?.textContent || '0';
      deck.querySelector('#opt1ScBV').textContent = document.getElementById('stScoreBVal')?.textContent || '0';
      deck.querySelector('#opt1TeamALbl').textContent = document.getElementById('stTeamAName')?.value || 'TEAM ALPHA';
      deck.querySelector('#opt1TeamBLbl').textContent = document.getElementById('stTeamBName')?.value || 'TEAM OMEGA';
    };
    deck.querySelector('#opt1ScAM').onclick = () => { document.getElementById('stScoreAMinus')?.click(); setTimeout(pullScores, 50); };
    deck.querySelector('#opt1ScAP').onclick = () => { document.getElementById('stScoreAPlus')?.click(); setTimeout(pullScores, 50); };
    deck.querySelector('#opt1ScBM').onclick = () => { document.getElementById('stScoreBMinus')?.click(); setTimeout(pullScores, 50); };
    deck.querySelector('#opt1ScBP').onclick = () => { document.getElementById('stScoreBPlus')?.click(); setTimeout(pullScores, 50); };
    deck.querySelector('#opt1WinBtn').onclick = () => { document.getElementById('stLiveWinABtn')?.click(); V.toast('Winner Banner Toggled'); };
    deck.querySelector('#opt1SyncBtn').onclick = () => { document.getElementById('stSyncOverlayBtn')?.click(); pullScores(); V.toast('Scoreboard Synced Live'); };

    deck.querySelector('#opt1ChatForm').onsubmit = (e) => {
      e.preventDefault(); const inp = deck.querySelector('#opt1ChatInp'), val = inp.value.trim(); if (!val) return; inp.value = '';
      const oi = document.getElementById('stInlineCmInp') || document.getElementById('stHostCmInp');
      const of = document.getElementById('stInlineCmForm') || document.getElementById('stHostCmForm');
      if (oi && of) { oi.value = val; of.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
    };

    if (typeof io === 'function' && !window._opt1SockBound) {
      window._opt1SockBound = true;
      try {
        const s = io();
        s.on('live:room-new-comment', (c) => {
          if (!c) return; const feed = document.getElementById('opt1ChatFeed'); if (!feed) return;
          if (feed.children.length === 1 && !feed.firstElementChild.dataset.msg) feed.innerHTML = '';
          const row = document.createElement('div'); row.className = 'opt1-chat-row'; row.dataset.msg = '1';
          row.innerHTML = `<span style="min-width:0;word-break:break-word;"><strong style="color:${c.isHost ? '#38BDF8' : '#FACC15'};">${V.esc(c.name)}:</strong> ${V.esc(c.text)}</span><span style="display:flex;gap:4px;flex-shrink:0;"><button type="button" class="opt1-mod-pill opt1-p">PIN</button><button type="button" class="opt1-mod-pill ban opt1-b">BAN</button></span>`;
          row.querySelector('.opt1-p').onclick = () => { const pb = document.getElementById('opt1PinBox'); if (pb) pb.textContent = `Pinned: ${c.name}: ${c.text}`; };
          row.querySelector('.opt1-b').onclick = async () => { if (!c.userId || c.userId === 'guest') return; await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: c.userId, userName: c.name }) }); V.toast(`${c.name} ကို Block ပြီးပါပြီ`); };
          feed.appendChild(row); feed.scrollTop = feed.scrollHeight;
        });
        s.on('live:room-gift', (g) => {
          if (!g) return; const ga = document.getElementById('opt1GiftAlert');
          if (ga) { ga.style.display = 'block'; ga.textContent = `${g.senderName} sent ${g.giftName} (+${Number(g.amountMmk || 0).toLocaleString()} MMK)`; }
          V.speakGiftVoice(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
          refreshStudioData();
        });
      } catch (_) {}
    }

    pullScores(); syncLiveBtnState();
  }

  function mountOption1Studio() {
    document.querySelectorAll('#v55BroadcastBar, #v55ProfHub, #v52StudioProfHub, #v56ProfGroup').forEach((el) => el.remove());
    restoreHeaderBrand();
    buildOption1BroadcastDeck();

    const bmBtn = document.getElementById('stOpenBlueMarkBtn');
    if (bmBtn && !bmBtn.dataset.opt1Bm) { bmBtn.dataset.opt1Bm = '1'; bmBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V.openBlueMarkWizard(); }, true); }
    const lgBtn = document.getElementById('stOpenLangBtn');
    if (lgBtn && !lgBtn.dataset.opt1Lg) { lgBtn.dataset.opt1Lg = '1'; lgBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V.openLanguagePickerModal(); }, true); }
    const apkBtn = document.getElementById('stProfApkBtn');
    if (apkBtn) {
      if (V.isNativeApp) apkBtn.style.display = 'none';
      else if (!apkBtn.dataset.opt1Apk) {
        apkBtn.dataset.opt1Apk = '1';
        apkBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V.openPlayStoreInstallSheet({ title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB', appIconUrl: '/assets/images/studio-logo.png?v=580', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)' }); }, true);
      }
    }

    const prof = document.getElementById('stScreen-profile');
    if (prof && !document.getElementById('opt1ProfGroup')) {
      const grp = document.createElement('div');
      grp.id = 'opt1ProfGroup'; grp.className = 'opt1-prof-group';
      grp.innerHTML = `<div class="opt1-prof-sec-lbl">CREATOR TOOLS &amp; EARNINGS</div>
        <button type="button" id="opt1RowEx" class="opt1-prof-row"><span class="opt1-prof-ico gold">${ICO.wallet}</span><span class="opt1-prof-txt"><strong>လက်ဆောင်လဲလှယ် &amp; ဘဏ်ငွေထုတ်</strong><small id="opt1ProfExSub">Live Gift + View/Like ဝင်ငွေ → TIVO SHOP Wallet → ဘဏ်ထုတ်</small></span><span class="opt1-prof-chev">›</span></button>
        <button type="button" id="opt1RowVid" class="opt1-prof-row"><span class="opt1-prof-ico">${ICO.video}</span><span class="opt1-prof-txt"><strong>Videos &amp; Highlights စီမံရန်</strong><small>Post-Live Replay နှင့် YouTube Style Video စီမံခန့်ခွဲမှု</small></span><span class="opt1-prof-chev">›</span></button>
        <button type="button" id="opt1RowFol" class="opt1-prof-row"><span class="opt1-prof-ico green">${ICO.users}</span><span class="opt1-prof-txt"><strong>Followers &amp; Follow Back</strong><small>စောင့်ကြည့်သူစာရင်းနှင့် ပြန်လည် Follow လုပ်ရန်</small></span><span class="opt1-prof-chev">›</span></button>
        <button type="button" id="opt1RowLk" class="opt1-prof-row"><span class="opt1-prof-ico">${ICO.link}</span><span class="opt1-prof-txt"><strong>TIVO SHOP အကောင့် ချိတ်ဆက်မှု</strong><small id="opt1ProfLkSub">Live လွှင့်ရန်နှင့် ငွေထုတ်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ပါ</small></span><span class="opt1-prof-chev">›</span></button>`;
      const editHost = document.getElementById('stOpenEditProfBtn')?.closest('div, section');
      if (editHost && prof.contains(editHost)) editHost.parentElement.insertBefore(grp, editHost);
      else prof.appendChild(grp);
      grp.querySelector('#opt1RowEx').onclick = () => openCreatorHub('exchange');
      grp.querySelector('#opt1RowVid').onclick = () => openCreatorHub('videos');
      grp.querySelector('#opt1RowFol').onclick = () => openCreatorHub('followers');
      grp.querySelector('#opt1RowLk').onclick = openLinkShopModal;
    }

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-st-nav]')) setTimeout(() => { enforceScreenIsolation(); restoreHeaderBrand(); }, 45);
      const lb = e.target.closest('[data-lg], [data-lang]');
      if (lb) { const c = lb.getAttribute('data-lg') || lb.getAttribute('data-lang'); if (c) setTimeout(() => syncBottomNavLang(c), 120); }
    }, true);

    if (prof && !prof.dataset.opt1Obs) {
      prof.dataset.opt1Obs = '1';
      let tmr = null;
      new MutationObserver(() => { clearTimeout(tmr); tmr = setTimeout(() => { paintCreatorStats(); restoreHeaderBrand(); }, 120); })
        .observe(prof, { childList: true, subtree: true });
    }

    enforceScreenIsolation(); syncBottomNavLang(); paintCreatorStats(); refreshStudioData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountOption1Studio, 220));
  else setTimeout(mountOption1Studio, 220);
})();
