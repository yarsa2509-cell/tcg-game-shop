(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V52;
  if (!V) return;

  document.documentElement.classList.add('v52-studio-html');
  document.body.classList.add('v52-studio-page');

  const PRESETS = {
    '480p':    { label: '480p SD • 1.2M',   fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p HD • 2.5M',   fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p FHD • 4.5M', fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60 • 6.0M',   fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '720p';
  let finData = null;

  const ICO = {
    wallet: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    video:  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>',
    users:  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    link:   '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    dl:     '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  };

  const origOffer = RTCPeerConnection.prototype.createOffer;
  RTCPeerConnection.prototype.createOffer = async function (...args) {
    try {
      const q = PRESETS[activeQ] || PRESETS['720p'];
      this.getSenders().forEach((s) => {
        if (s.track?.kind === 'video' && s.getParameters && s.setParameters) {
          const p = s.getParameters() || {};
          if (!Array.isArray(p.encodings) || !p.encodings.length) p.encodings = [{}];
          p.encodings[0].maxBitrate = q.bitrate;
          p.encodings[0].maxFramerate = q.fps;
          s.setParameters(p).catch(() => {});
        }
      });
    } catch (_) {}
    return origOffer.apply(this, args);
  };

  function enforceSingleActiveScreen() {
    const screens = Array.from(document.querySelectorAll('.st-screen'));
    if (!screens.length) return;
    let active = screens.find((s) => s.classList.contains('active'));
    if (!active) {
      active = document.getElementById('stScreen-broadcast') || screens[0];
      active.classList.add('active');
    }
    screens.forEach((s) => {
      if (s === active) s.style.removeProperty('display');
      else { s.classList.remove('active'); s.style.setProperty('display', 'none', 'important'); }
    });
  }

  function paintCreatorStats() {
    const hearts = Number(finData?.totalVideoHearts || 0);
    const followers = Number(finData?.followersCount || 0);
    const following = Number(finData?.followingCount || 0);
    const videos = Number(finData?.videosCount || 0);
    const setStat = (id, val, label) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = String(val);
      const lbl = el.nextElementSibling || el.parentElement?.querySelector('small, .st-stat-lbl, span:last-child');
      if (lbl && lbl !== el) lbl.textContent = label;
    };
    setStat('stStatLives',     hearts,    'Video Hearts');
    setStat('stStatFollowers', followers, 'စောင့်ကြည့်သူ (Followers)');
    setStat('stStatBlue',      following, 'စောင့်နေသူ (Following)');
    setStat('stStatVer',       videos,    'Videos');

    const langLbl = document.getElementById('stLangSubLbl');
    if (langLbl) langLbl.textContent = V.getLangLabel(V.getLang());
    const bmLbl = document.getElementById('stBmSubLbl');
    if (bmLbl) bmLbl.textContent = '၁ လ အခမဲ့ • မျက်နှာစကန် ၃ ဆင့် (Zero-ID)';
    const lkSub = document.getElementById('v56ProfLkSub');
    if (lkSub) lkSub.textContent = finData?.linkedShopAccount ? `ချိတ်ဆက်ပြီး: ${finData.linkedShopAccount.userId} (ပြောင်းလဲရန် နှိပ်ပါ)` : 'Live လွှင့်ရန်နှင့် ငွေထုတ်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ပါ';
    const exSub = document.getElementById('v56ProfExSub');
    if (exSub) exSub.textContent = `လက်ကျန် ${Number(finData?.giftBalance?.availableMmk || 0).toLocaleString()} MMK • Gift + View/Like → TIVO SHOP Wallet → ဘဏ်ထုတ်`;
  }

  async function refreshStudioData() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v52/studio/finance'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        finData = d;
        const gb = document.getElementById('v56GiftBal');
        if (gb) gb.textContent = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
        const lk = document.getElementById('v56ShopLinkPill');
        if (lk) {
          lk.textContent = d.linkedShopAccount ? `SHOP: ${d.linkedShopAccount.userId}` : 'TIVO SHOP ချိတ်ရန်';
          lk.className = `v52-pill ${d.linkedShopAccount ? 'v52-pill-green' : 'v52-pill-red'}`;
        }
        paintCreatorStats();
      }
    } catch (_) {}
  }

  function openLinkShopModal() {
    document.getElementById('v56LinkModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v56LinkModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">TIVO SHOP အကောင့် ချိတ်ဆက်မည်</strong>
        <button type="button" id="v56LkX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div class="v52-card" style="font-size:12px;color:#CBD5E1;">Live လွှင့်ရန်နှင့် လက်ဆောင်/View/Like ဝင်ငွေများကို TIVO SHOP Wallet ထဲ လွှဲပြောင်းထုတ်ယူရန် သင့် TIVO SHOP အကောင့် (TV-ID သို့ Email) ကို ချိတ်ဆက်ပါ။</div>
      <label class="v52-lbl">TIVO SHOP TV-ID သို့မဟုတ် Email *</label>
      <input id="v56LkInp" class="v52-input" placeholder="TV-123456 သို့ you@gmail.com"/>
      <button type="button" id="v56LkGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:12px;">TIVO SHOP နှင့် ချိတ်ဆက်မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v56LkX').onclick = () => ov.remove();
    ov.querySelector('#v56LkGo').onclick = async () => {
      const d = await (await fetch(V.api('/api/v52/studio/link-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ shopIdentifier: ov.querySelector('#v56LkInp').value.trim() }) })).json();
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

    document.getElementById('v56HubModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v56HubModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO STUDIO Creator Hub</strong>
        <button type="button" id="v56HbX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div class="v52-tab-row">
        <button type="button" class="v52-tab-btn ${tab === 'exchange' ? 'active' : ''}" data-ht="exchange">လက်ဆောင်→SHOP</button>
        <button type="button" class="v52-tab-btn ${tab === 'withdraw' ? 'active' : ''}" data-ht="withdraw">ဘဏ်ထုတ်</button>
        <button type="button" class="v52-tab-btn ${tab === 'videos' ? 'active' : ''}" data-ht="videos">Videos</button>
        <button type="button" class="v52-tab-btn ${tab === 'followers' ? 'active' : ''}" data-ht="followers">Followers</button>
        <button type="button" class="v52-tab-btn ${tab === 'tools' ? 'active' : ''}" data-ht="tools">စိန်ID/Block</button>
      </div>
      <div id="v56HbBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v56HbX').onclick = () => ov.remove();

    const draw = async () => {
      const b = ov.querySelector('#v56HbBody');
      if (tab === 'exchange') {
        b.innerHTML = `<div class="v52-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:10.5px;">လဲနိုင်သောလက်ကျန်</small><strong style="display:block;color:#FACC15;">${Number(gb.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">Gift + View/Like</small><strong style="display:block;color:#38BDF8;">${Number(gb.giftEarnedMmk || 0).toLocaleString()} + ${Number(gb.viewLikeEarnedMmk || 0).toLocaleString()}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">SHOP Wallet</small><strong style="display:block;color:#6EE7B7;">${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} K</strong></div>
        </div>
        ${!shopAcc ? '<div class="v52-card" style="font-size:12px;">TIVO SHOP အကောင့် မချိတ်ဆက်ရသေးပါ။ <button type="button" id="v56NeedLk" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:6px;">TIVO SHOP ချိတ်ဆက်မည်</button></div>' : ''}
        <div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">အဆင့် ၁: Gift + View/Like ဝင်ငွေ (${perm.giftExchangeRatePercent ?? 90}%) ကို TIVO SHOP Wallet (${V.esc(shopAcc?.userId || 'TV-ID')}) ထဲ လွှဲပြောင်းပြီးမှ အဆင့် ၂ (ဘဏ်ထုတ်) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူပါ။</div>
        <input id="v56ExAmt" type="number" class="v52-input" placeholder="လဲလှယ်မည့် ပမာဏ (MMK)"/>
        <button type="button" id="v56ExGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">TIVO SHOP Wallet ထဲ ပြောင်းလွှဲမည်</button>
        ${exList.length ? `<div style="margin-top:10px;font-size:12px;">${exList.slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netToShopMmk).toLocaleString()} K</span><strong>${V.esc(x.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v56NeedLk')?.addEventListener('click', openLinkShopModal);
        b.querySelector('#v56ExGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v52/studio/exchange-to-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v56ExAmt').value || 0), shopUserId: shopAcc?.userId || '' }) })).json();
          if (d.ok) { V.toast(d.message || 'ပြောင်းလွှဲပြီးပါပြီ'); openCreatorHub('exchange'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'withdraw') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;"><strong>အဆင့် ၂ — TIVO SHOP Wallet (${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} MMK) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူခြင်း</strong><br/>အနည်းဆုံး ${Number(perm.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${perm.withdrawFeePercent ?? 5}%</div>
          <input id="v56WdA" type="number" class="v52-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
          <select id="v56WdB" class="v52-select" style="margin-top:7px;"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
          <input id="v56WdN" class="v52-input" style="margin-top:7px;" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
          <input id="v56WdNo" class="v52-input" style="margin-top:7px;" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
          <button type="button" id="v56WdGo" class="v52-btn v52-btn-success v52-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
          ${wdList.length ? `<div style="margin-top:10px;font-size:12px;">${wdList.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(w.bankName)} (${V.esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} K</span><strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v56WdGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v52/wallet/withdraw'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v56WdA').value || 0), bankName: b.querySelector('#v56WdB').value, accountName: b.querySelector('#v56WdN').value.trim(), accountNumber: b.querySelector('#v56WdNo').value.trim() }) })).json();
          if (d.ok) { V.toast(d.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); openCreatorHub('withdraw'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'videos') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;">Live Highlight / Video တင်နိုင်ပြီး 1K Views (${Number(perm.rewardMmkPer1kViews || 1500).toLocaleString()} K) နှင့် 100 Hearts (${Number(perm.rewardMmkPer100Likes || 500).toLocaleString()} K) အလိုက် Creator ဝင်ငွေ ရရှိပါမည်။</div>
          <select id="v56Vk" class="v52-select"><option value="highlight">Live Highlight</option><option value="video">YouTube Style Video</option></select>
          <label class="v52-lbl">ခေါင်းစဉ် *</label><input id="v56Vt" class="v52-input" placeholder="MLBB Match Highlight..."/>
          <label class="v52-lbl">ဂိမ်း</label><input id="v56Vg" class="v52-input" value="MLBB"/>
          <label class="v52-lbl">Video ဖိုင် (MP4/WebM) *</label><input id="v56Vf" type="file" accept="video/mp4,video/webm" class="v52-input"/>
          <label class="v52-lbl">Thumbnail ပုံ (Optional)</label><input id="v56Vth" type="file" accept="image/*" class="v52-input"/>
          <button type="button" id="v56Vup" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">Highlight / Video တင်မည်</button>
          <div id="v56MyVids" style="margin-top:10px;font-size:12px;"></div>`;
        b.querySelector('#v56Vf').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { vidB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v56Vth').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { thB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v56Vup').onclick = async () => {
          const btn = b.querySelector('#v56Vup'); btn.disabled = true; btn.textContent = 'Upload တင်နေသည်...';
          try { const d = await (await fetch(V.api('/api/v52/studio/videos'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ kind: b.querySelector('#v56Vk').value, title: b.querySelector('#v56Vt').value.trim(), game: b.querySelector('#v56Vg').value.trim(), videoBase64: vidB64, thumbBase64: thB64 }) })).json(); if (d.ok) { V.toast('Highlight / Video တင်ပြီးပါပြီ'); vidB64 = ''; thB64 = ''; refreshStudioData(); draw(); } else V.toast(d.error || 'Error', false); }
          finally { btn.disabled = false; btn.textContent = 'Highlight / Video တင်မည်'; }
        };
        try {
          const vd = await (await fetch(V.api('/api/v52/videos'), { headers: V.authHdr(), cache: 'no-store' })).json();
          const list = vd.videos || [];
          b.querySelector('#v56MyVids').innerHTML = list.length ? `<strong>တင်ထားသော Video များ (${list.length})</strong>` + list.slice(0, 8).map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(v.title)} • ${v.views || 0} views • ${v.likesCount || 0} hearts</span><button type="button" class="v52-btn v52-btn-sm v52-btn-danger v56-vdel" data-id="${V.esc(v.id)}">ဖျက်</button></div>`).join('') : '';
          b.querySelectorAll('.v56-vdel').forEach((db) => { db.onclick = async () => { await fetch(V.api(`/api/v52/studio/videos/${encodeURIComponent(db.dataset.id)}`), { method: 'DELETE', headers: V.authHdr() }); V.toast('ဖျက်ပြီးပါပြီ'); refreshStudioData(); draw(); }; });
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
          ${list.length ? list.map((f) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;margin-bottom:6px;border-radius:10px;background:#070C17;"><div style="display:flex;align-items:center;gap:8px;"><img src="${V.esc(f.avatar || '/assets/images/tivo-logo.png?v=560')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt=""/><div><strong style="font-size:12.5px;display:block;">${V.esc(f.name)}</strong><small style="font-size:11px;color:#94A3B8;">${V.esc(f.userId)}</small></div></div><button type="button" class="v52-btn v52-btn-sm ${f.followedBack ? 'v52-btn-success' : 'v52-btn-primary'} v56-fb" data-uid="${V.esc(f.userId)}">${f.followedBack ? 'Followed Back' : 'Follow Back'}</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">လက်ရှိ Follow လုပ်ထားသူ မရှိသေးပါ။</div>'}`;
          b.querySelectorAll('.v56-fb').forEach((fb) => { fb.onclick = async () => { const r = await (await fetch(V.api('/api/v52/studio/follow-back'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: fb.dataset.uid }) })).json(); if (r.ok) { V.toast(r.followedBack ? 'ပြန်လည် Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); refreshStudioData(); draw(); } }; });
        } catch (_) {}
      } else {
        b.innerHTML = `<div class="v52-card"><strong style="font-size:13px;color:#38BDF8;">စိန် / UC လက်ဆောင် Game ID</strong>
          <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:6px 0;"><input type="checkbox" id="v56GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="v56GgGm" class="v52-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>MLBB</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire</option></select>
          <div class="v52-grid-2" style="margin-top:6px;"><input id="v56GgId" class="v52-input" value="${V.esc(cfg.gameId || '')}" placeholder="Game ID"/><input id="v56GgSv" class="v52-input" value="${V.esc(cfg.serverId || '')}" placeholder="Server ID"/></div>
          <button type="button" id="v56GgSvBtn" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">Game ID သိမ်း</button>
        </div>
        <div class="v52-card"><strong style="font-size:13px;color:#FCA5A5;">Viewer Block စီမံခန့်ခွဲမှု</strong>
          <div style="display:flex;gap:6px;margin-top:7px;"><input id="v56BlkI" class="v52-input" placeholder="Block TV-XXXXXX"/><button type="button" id="v56BlkB" class="v52-btn v52-btn-danger v52-btn-sm">Block</button></div>
          <div style="margin-top:7px;font-size:12px;">${blocked.map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${V.esc(x.userName)}</span><button type="button" class="v52-btn v52-btn-sm v56-ub" data-u="${V.esc(x.userId)}">Unblock</button></div>`).join('')}</div>
        </div>`;
        b.querySelector('#v56GgSvBtn').onclick = async () => { await fetch(V.api('/api/v52/studio/gift-config'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#v56GgOn').checked, game: b.querySelector('#v56GgGm').value, gameId: b.querySelector('#v56GgId').value.trim(), serverId: b.querySelector('#v56GgSv').value.trim() }) }); V.toast('သိမ်းပြီးပါပြီ'); };
        b.querySelector('#v56BlkB').onclick = async () => { const u = b.querySelector('#v56BlkI').value.trim(); if (!u) return; await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: u }) }); openCreatorHub('tools'); };
        b.querySelectorAll('.v56-ub').forEach((ub) => { ub.onclick = async () => { await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: ub.dataset.u, unblock: true }) }); openCreatorHub('tools'); }; });
      }
    };
    ov.querySelectorAll('[data-ht]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.ht; ov.querySelectorAll('[data-ht]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); }; });
    draw();
  }

  function mountStudioCleanUI() {
    document.querySelectorAll('#v55BroadcastBar, #v55ProfHub, #v52StudioProfHub').forEach((el) => el.remove());

    document.querySelectorAll('[data-st-nav]').forEach((btn) => {
      if (btn.dataset.v56Nav) return;
      btn.dataset.v56Nav = '1';
      btn.addEventListener('click', () => setTimeout(enforceSingleActiveScreen, 40));
    });
    enforceSingleActiveScreen();

    const bmBtn = document.getElementById('stOpenBlueMarkBtn');
    if (bmBtn && !bmBtn.dataset.v56Bm) {
      bmBtn.dataset.v56Bm = '1';
      bmBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V.openBlueMarkWizard(); }, true);
    }
    const lgBtn = document.getElementById('stOpenLangBtn');
    if (lgBtn && !lgBtn.dataset.v56Lg) {
      lgBtn.dataset.v56Lg = '1';
      lgBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V.openLanguagePickerModal(); }, true);
    }
    const apkBtn = document.getElementById('stProfApkBtn');
    if (apkBtn) {
      if (V.isNativeApp) apkBtn.style.display = 'none';
      else if (!apkBtn.dataset.v56Apk) {
        apkBtn.dataset.v56Apk = '1';
        apkBtn.addEventListener('click', (e) => {
          e.preventDefault(); e.stopImmediatePropagation();
          V.openPlayStoreInstallSheet({
            title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
            appIconUrl: '/assets/images/studio-logo.png?v=560', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
          });
        }, true);
      }
    }

    const monitor = document.getElementById('stMonitorShell');
    if (monitor && !document.getElementById('v56BroadcastStrip')) {
      const strip = document.createElement('div');
      strip.id = 'v56BroadcastStrip';
      strip.className = 'v56-br-strip';
      strip.innerHTML = `
        <div class="v56-br-top">
          <div class="v52-q-group">
            ${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="v52-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}
          </div>
          <div class="v56-br-meta">
            <button type="button" id="v56DragBtn" class="v52-btn v52-btn-sm">Drag: OFF</button>
            <button type="button" id="v56ShopLinkPill" class="v52-pill" style="border:none;cursor:pointer;">TIVO SHOP ချိတ်ရန်</button>
            <button type="button" id="v56GiftPillBtn" class="v52-pill v52-pill-gold" style="border:none;cursor:pointer;"><strong id="v56GiftBal">0 MMK</strong></button>
          </div>
        </div>
        <div class="v56-br-actions">
          <button type="button" id="v56BrEx" class="v56-act-btn accent">${ICO.wallet}<span>လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</span></button>
          <button type="button" id="v56BrTools" class="v56-act-btn">${ICO.video}<span>Video • စိန်ID • Block</span></button>
          ${V.isNativeApp ? '<a href="/" class="v56-act-btn">' + ICO.link + '<span>TIVO SHOP</span></a>' : '<button type="button" id="v56BrApk" class="v56-act-btn">' + ICO.dl + '<span>Studio APK</span></button>'}
        </div>`;
      monitor.parentNode.insertBefore(strip, monitor.nextSibling);

      strip.querySelectorAll('[data-q]').forEach((b) => {
        b.onclick = () => {
          activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
          strip.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b));
          V.toast(`Quality: ${PRESETS[activeQ].label}`);
        };
      });
      strip.querySelector('#v56DragBtn').onclick = () => {
        const on = document.body.classList.toggle('v52-drag-on');
        strip.querySelector('#v56DragBtn').textContent = on ? 'Drag: ON' : 'Drag: OFF';
        strip.querySelector('#v56DragBtn').classList.toggle('v52-btn-success', on);
        V.toast(on ? 'Canvas Overlay များကို လက်ဖြင့်ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ အပေါ်/အောက် ပုံမှန်ဆွဲနိုင်ပါပြီ');
      };
      strip.querySelector('#v56ShopLinkPill').onclick = openLinkShopModal;
      strip.querySelector('#v56GiftPillBtn').onclick = () => openCreatorHub('exchange');
      strip.querySelector('#v56BrEx').onclick = () => openCreatorHub('exchange');
      strip.querySelector('#v56BrTools').onclick = () => openCreatorHub('tools');
      strip.querySelector('#v56BrApk')?.addEventListener('click', () => {
        V.openPlayStoreInstallSheet({
          title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
          appIconUrl: '/assets/images/studio-logo.png?v=560', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
        });
      });
    }

    const prof = document.getElementById('stScreen-profile');
    if (prof && !document.getElementById('v56ProfGroup')) {
      const grp = document.createElement('div');
      grp.id = 'v56ProfGroup';
      grp.className = 'v56-prof-group';
      grp.innerHTML = `<div class="v56-prof-sec-lbl">CREATOR TOOLS &amp; EARNINGS</div>
        <button type="button" id="v56RowEx" class="v56-prof-row"><span class="v56-prof-ico gold">${ICO.wallet}</span><span class="v56-prof-txt"><strong>လက်ဆောင်လဲလှယ် &amp; ဘဏ်ငွေထုတ်</strong><small id="v56ProfExSub">Live Gift + View/Like ဝင်ငွေ → TIVO SHOP Wallet → ဘဏ်ထုတ်</small></span><span class="v56-prof-chev">›</span></button>
        <button type="button" id="v56RowVid" class="v56-prof-row"><span class="v56-prof-ico">${ICO.video}</span><span class="v56-prof-txt"><strong>Videos &amp; Highlights စီမံရန်</strong><small>YouTube Style Video / Live Highlight တင်ခြင်းနှင့် ကြည့်ရှုမှု</small></span><span class="v56-prof-chev">›</span></button>
        <button type="button" id="v56RowFol" class="v56-prof-row"><span class="v56-prof-ico green">${ICO.users}</span><span class="v56-prof-txt"><strong>Followers &amp; Follow Back</strong><small>စောင့်ကြည့်သူစာရင်းနှင့် ပြန်လည် Follow လုပ်ရန်</small></span><span class="v56-prof-chev">›</span></button>
        <button type="button" id="v56RowLk" class="v56-prof-row"><span class="v56-prof-ico">${ICO.link}</span><span class="v56-prof-txt"><strong>TIVO SHOP အကောင့် ချိတ်ဆက်မှု</strong><small id="v56ProfLkSub">Live လွှင့်ရန်နှင့် ငွေထုတ်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ပါ</small></span><span class="v56-prof-chev">›</span></button>`;
      const anchor = document.getElementById('stOpenEditProfBtn')?.parentElement;
      if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(grp, anchor);
      else prof.appendChild(grp);
      grp.querySelector('#v56RowEx').onclick = () => openCreatorHub('exchange');
      grp.querySelector('#v56RowVid').onclick = () => openCreatorHub('videos');
      grp.querySelector('#v56RowFol').onclick = () => openCreatorHub('followers');
      grp.querySelector('#v56RowLk').onclick = openLinkShopModal;
    }

    const goLiveBtn = document.getElementById('stGoLiveBtn');
    if (goLiveBtn && !goLiveBtn.dataset.v56Guard) {
      goLiveBtn.dataset.v56Guard = '1';
      goLiveBtn.addEventListener('click', (e) => {
        if (finData && finData.permissions?.requireLinkedShopForLive !== false && !finData.linkedShopAccount) {
          e.preventDefault(); e.stopImmediatePropagation();
          V.toast('Live လွှင့်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ထားရန် လိုအပ်ပါသည်', false);
          openLinkShopModal();
        }
      }, true);
    }

    if (prof && !prof.dataset.v56Obs) {
      prof.dataset.v56Obs = '1';
      let tmr = null;
      new MutationObserver(() => { clearTimeout(tmr); tmr = setTimeout(paintCreatorStats, 120); })
        .observe(prof, { childList: true, subtree: true });
    }

    paintCreatorStats();
    refreshStudioData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountStudioCleanUI, 220));
  else setTimeout(mountStudioCleanUI, 220);
})();
