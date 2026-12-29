(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V52;
  if (!V) return;

  document.documentElement.classList.add('v52-studio-html');
  document.body.classList.add('v52-studio-page');

  const PRESETS = {
    '480p':    { label: '480p SD • 1.2M',    fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p HD • 2.5M',    fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p FHD • 4.5M',  fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60 • 6.0M',    fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '720p';
  let finData = null;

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
    const updBan = document.getElementById('stUpdateBanner');
    if (updBan) updBan.style.display = 'none';
  }

  async function refreshStudioData() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v52/studio/finance'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        finData = d;
        const gb = document.getElementById('v55GiftBal');
        if (gb) gb.textContent = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
        const lk = document.getElementById('v55ShopLinkBtn');
        if (lk) {
          lk.textContent = d.linkedShopAccount ? `SHOP: ${d.linkedShopAccount.userId}` : 'TIVO SHOP ချိတ်ရန်';
          lk.className = `v52-pill ${d.linkedShopAccount ? 'v52-pill-green' : 'v52-pill-red'}`;
        }
        paintCreatorStats();
      }
    } catch (_) {}
  }

  function openLinkShopModal() {
    document.getElementById('v55LinkModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v55LinkModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">TIVO SHOP အကောင့် ချိတ်ဆက်မည်</strong>
        <button type="button" id="v55LkX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div class="v52-card" style="font-size:12px;color:#CBD5E1;">Live လွှင့်ရန်နှင့် လက်ဆောင်/View/Like ဝင်ငွေများကို TIVO SHOP Wallet ထဲ လွှဲပြောင်းထုတ်ယူရန် သင့် TIVO SHOP အကောင့် (TV-ID သို့ Email) ကို ချိတ်ဆက်ပါ။</div>
      <label class="v52-lbl">TIVO SHOP TV-ID သို့မဟုတ် Email *</label>
      <input id="v55LkInp" class="v52-input" placeholder="TV-123456 သို့ you@gmail.com"/>
      <button type="button" id="v55LkGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:12px;">TIVO SHOP နှင့် ချိတ်ဆက်မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v55LkX').onclick = () => ov.remove();
    ov.querySelector('#v55LkGo').onclick = async () => {
      const d = await (await fetch(V.api('/api/v52/studio/link-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ shopIdentifier: ov.querySelector('#v55LkInp').value.trim() }) })).json();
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

    document.getElementById('v55HubModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v55HubModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO STUDIO Creator Hub</strong>
        <button type="button" id="v55HbX" class="v52-btn v52-btn-sm">✕</button>
      </div>
      <div class="v52-tab-row">
        <button type="button" class="v52-tab-btn ${tab === 'exchange' ? 'active' : ''}" data-ht="exchange">လက်ဆောင်→SHOP</button>
        <button type="button" class="v52-tab-btn ${tab === 'withdraw' ? 'active' : ''}" data-ht="withdraw">ဘဏ်ထုတ်</button>
        <button type="button" class="v52-tab-btn ${tab === 'videos' ? 'active' : ''}" data-ht="videos">Videos</button>
        <button type="button" class="v52-tab-btn ${tab === 'followers' ? 'active' : ''}" data-ht="followers">Followers</button>
        <button type="button" class="v52-tab-btn ${tab === 'tools' ? 'active' : ''}" data-ht="tools">စိန်ID/Block</button>
      </div>
      <div id="v55HbBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v55HbX').onclick = () => ov.remove();

    const draw = async () => {
      const b = ov.querySelector('#v55HbBody');
      if (tab === 'exchange') {
        b.innerHTML = `<div class="v52-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:10.5px;">လဲနိုင်သောလက်ကျန်</small><strong style="display:block;color:#FACC15;">${Number(gb.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">Gift + View/Like</small><strong style="display:block;color:#38BDF8;">${Number(gb.giftEarnedMmk || 0).toLocaleString()} + ${Number(gb.viewLikeEarnedMmk || 0).toLocaleString()}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">SHOP Wallet</small><strong style="display:block;color:#6EE7B7;">${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} K</strong></div>
        </div>
        ${!shopAcc ? '<div class="v52-card" style="font-size:12px;">TIVO SHOP အကောင့် မချိတ်ဆက်ရသေးပါ။ <button type="button" id="v55NeedLk" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:6px;">TIVO SHOP ချိတ်ဆက်မည်</button></div>' : ''}
        <div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">အဆင့် ၁: Gift + View/Like ဝင်ငွေ (${perm.giftExchangeRatePercent ?? 90}%) ကို TIVO SHOP Wallet (${V.esc(shopAcc?.userId || 'TV-ID')}) ထဲ လွှဲပြောင်းပြီးမှ အဆင့် ၂ (ဘဏ်ထုတ်) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူပါ။</div>
        <input id="v55ExAmt" type="number" class="v52-input" placeholder="လဲလှယ်မည့် ပမာဏ (MMK)"/>
        <button type="button" id="v55ExGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">TIVO SHOP Wallet ထဲ ပြောင်းလွှဲမည်</button>
        ${exList.length ? `<div style="margin-top:10px;font-size:12px;">${exList.slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netToShopMmk).toLocaleString()} K</span><strong>${V.esc(x.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v55NeedLk')?.addEventListener('click', openLinkShopModal);
        b.querySelector('#v55ExGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v52/studio/exchange-to-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v55ExAmt').value || 0), shopUserId: shopAcc?.userId || '' }) })).json();
          if (d.ok) { V.toast(d.message || 'ပြောင်းလွှဲပြီးပါပြီ'); openCreatorHub('exchange'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'withdraw') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;"><strong>အဆင့် ၂ — TIVO SHOP Wallet (${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} MMK) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူခြင်း</strong><br/>အနည်းဆုံး ${Number(perm.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${perm.withdrawFeePercent ?? 5}%</div>
          <input id="v55WdA" type="number" class="v52-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
          <select id="v55WdB" class="v52-select" style="margin-top:7px;"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
          <input id="v55WdN" class="v52-input" style="margin-top:7px;" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
          <input id="v55WdNo" class="v52-input" style="margin-top:7px;" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
          <button type="button" id="v55WdGo" class="v52-btn v52-btn-success v52-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
          ${wdList.length ? `<div style="margin-top:10px;font-size:12px;">${wdList.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(w.bankName)} (${V.esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} K</span><strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v55WdGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v52/wallet/withdraw'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v55WdA').value || 0), bankName: b.querySelector('#v55WdB').value, accountName: b.querySelector('#v55WdN').value.trim(), accountNumber: b.querySelector('#v55WdNo').value.trim() }) })).json();
          if (d.ok) { V.toast(d.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); openCreatorHub('withdraw'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'videos') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;">Live Highlight / Video တင်နိုင်ပြီး 1K Views (${Number(perm.rewardMmkPer1kViews || 1500).toLocaleString()} K) နှင့် 100 Hearts (${Number(perm.rewardMmkPer100Likes || 500).toLocaleString()} K) အလိုက် Creator ဝင်ငွေ ရရှိပါမည်။</div>
          <select id="v55Vk" class="v52-select"><option value="highlight">Live Highlight</option><option value="video">YouTube Style Video</option></select>
          <label class="v52-lbl">ခေါင်းစဉ် *</label><input id="v55Vt" class="v52-input" placeholder="MLBB Match Highlight..."/>
          <label class="v52-lbl">ဂိမ်း</label><input id="v55Vg" class="v52-input" value="MLBB"/>
          <label class="v52-lbl">Video ဖိုင် (MP4/WebM) *</label><input id="v55Vf" type="file" accept="video/mp4,video/webm" class="v52-input"/>
          <label class="v52-lbl">Thumbnail ပုံ (Optional)</label><input id="v55Vth" type="file" accept="image/*" class="v52-input"/>
          <button type="button" id="v55Vup" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">Highlight / Video တင်မည်</button>
          <div id="v55MyVids" style="margin-top:10px;font-size:12px;"></div>`;
        b.querySelector('#v55Vf').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { vidB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v55Vth').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { thB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v55Vup').onclick = async () => {
          const btn = b.querySelector('#v55Vup'); btn.disabled = true; btn.textContent = 'Upload တင်နေသည်...';
          try { const d = await (await fetch(V.api('/api/v52/studio/videos'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ kind: b.querySelector('#v55Vk').value, title: b.querySelector('#v55Vt').value.trim(), game: b.querySelector('#v55Vg').value.trim(), videoBase64: vidB64, thumbBase64: thB64 }) })).json(); if (d.ok) { V.toast('Highlight / Video တင်ပြီးပါပြီ'); vidB64 = ''; thB64 = ''; refreshStudioData(); draw(); } else V.toast(d.error || 'Error', false); }
          finally { btn.disabled = false; btn.textContent = 'Highlight / Video တင်မည်'; }
        };
        try {
          const vd = await (await fetch(V.api('/api/v52/videos'), { headers: V.authHdr(), cache: 'no-store' })).json();
          const list = vd.videos || [];
          b.querySelector('#v55MyVids').innerHTML = list.length ? `<strong>တင်ထားသော Video များ (${list.length})</strong>` + list.slice(0, 8).map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(v.title)} • ${v.views || 0} views • ${v.likesCount || 0} hearts</span><button type="button" class="v52-btn v52-btn-sm v52-btn-danger v55-vdel" data-id="${V.esc(v.id)}">ဖျက်</button></div>`).join('') : '';
          b.querySelectorAll('.v55-vdel').forEach((db) => { db.onclick = async () => { await fetch(V.api(`/api/v52/studio/videos/${encodeURIComponent(db.dataset.id)}`), { method: 'DELETE', headers: V.authHdr() }); V.toast('ဖျက်ပြီးပါပြီ'); refreshStudioData(); draw(); }; });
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
          ${list.length ? list.map((f) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;margin-bottom:6px;border-radius:10px;background:#070C17;"><div style="display:flex;align-items:center;gap:8px;"><img src="${V.esc(f.avatar || '/assets/images/tivo-logo.png?v=550')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt=""/><div><strong style="font-size:12.5px;display:block;">${V.esc(f.name)}</strong><small style="font-size:11px;color:#94A3B8;">${V.esc(f.userId)}</small></div></div><button type="button" class="v52-btn v52-btn-sm ${f.followedBack ? 'v52-btn-success' : 'v52-btn-primary'} v55-fb" data-uid="${V.esc(f.userId)}">${f.followedBack ? 'Followed Back' : 'Follow Back'}</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">လက်ရှိ Follow လုပ်ထားသူ မရှိသေးပါ။</div>'}`;
          b.querySelectorAll('.v55-fb').forEach((fb) => { fb.onclick = async () => { const r = await (await fetch(V.api('/api/v52/studio/follow-back'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: fb.dataset.uid }) })).json(); if (r.ok) { V.toast(r.followedBack ? 'ပြန်လည် Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); refreshStudioData(); draw(); } }; });
        } catch (_) {}
      } else {
        b.innerHTML = `<div class="v52-card"><strong style="font-size:13px;color:#38BDF8;">စိန် / UC လက်ဆောင် Game ID</strong>
          <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:6px 0;"><input type="checkbox" id="v55GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="v55GgGm" class="v52-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>MLBB</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire</option></select>
          <div class="v52-grid-2" style="margin-top:6px;"><input id="v55GgId" class="v52-input" value="${V.esc(cfg.gameId || '')}" placeholder="Game ID"/><input id="v55GgSv" class="v52-input" value="${V.esc(cfg.serverId || '')}" placeholder="Server ID"/></div>
          <button type="button" id="v55GgSvBtn" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">Game ID သိမ်း</button>
        </div>
        <div class="v52-card"><strong style="font-size:13px;color:#FCA5A5;">Viewer Block စီမံခန့်ခွဲမှု</strong>
          <div style="display:flex;gap:6px;margin-top:7px;"><input id="v55BlkI" class="v52-input" placeholder="Block TV-XXXXXX"/><button type="button" id="v55BlkB" class="v52-btn v52-btn-danger v52-btn-sm">Block</button></div>
          <div style="margin-top:7px;font-size:12px;">${blocked.map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${V.esc(x.userName)}</span><button type="button" class="v52-btn v52-btn-sm v55-ub" data-u="${V.esc(x.userId)}">Unblock</button></div>`).join('')}</div>
        </div>`;
        b.querySelector('#v55GgSvBtn').onclick = async () => { await fetch(V.api('/api/v52/studio/gift-config'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#v55GgOn').checked, game: b.querySelector('#v55GgGm').value, gameId: b.querySelector('#v55GgId').value.trim(), serverId: b.querySelector('#v55GgSv').value.trim() }) }); V.toast('သိမ်းပြီးပါပြီ'); };
        b.querySelector('#v55BlkB').onclick = async () => { const u = b.querySelector('#v55BlkI').value.trim(); if (!u) return; await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: u }) }); openCreatorHub('tools'); };
        b.querySelectorAll('.v55-ub').forEach((ub) => { ub.onclick = async () => { await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: ub.dataset.u, unblock: true }) }); openCreatorHub('tools'); }; });
      }
    };
    ov.querySelectorAll('[data-ht]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.ht; ov.querySelectorAll('[data-ht]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); }; });
    draw();
  }

  function mountStudioEnhancements() {
    const bmBtn = document.getElementById('stOpenBlueMarkBtn');
    if (bmBtn && !bmBtn.dataset.v55Bm) {
      bmBtn.dataset.v55Bm = '1';
      bmBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V.openBlueMarkWizard(); }, true);
    }
    const lgBtn = document.getElementById('stOpenLangBtn');
    if (lgBtn && !lgBtn.dataset.v55Lg) {
      lgBtn.dataset.v55Lg = '1';
      lgBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); V.openLanguagePickerModal(); }, true);
    }
    const apkBtn = document.getElementById('stProfApkBtn');
    if (apkBtn) {
      if (V.isNativeApp) apkBtn.style.display = 'none';
      else if (!apkBtn.dataset.v55Apk) {
        apkBtn.dataset.v55Apk = '1';
        apkBtn.addEventListener('click', (e) => {
          e.preventDefault(); e.stopImmediatePropagation();
          V.openPlayStoreInstallSheet({
            title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
            appIconUrl: '/assets/images/studio-logo.png?v=550', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
          });
        }, true);
      }
    }
    for (const hideId of ['stInstallPwaBtn', 'stOpenAboutBtn', 'stUpdateBanner', 'stOpenStreamCfgBtn']) {
      const el = document.getElementById(hideId);
      if (el) el.style.display = 'none';
    }

    const prof = document.getElementById('stScreen-profile');
    if (prof && !document.getElementById('v55ProfHub')) {
      const hub = document.createElement('div');
      hub.id = 'v55ProfHub';
      hub.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0;';
      hub.innerHTML = `<button type="button" id="v55PfEx" class="v52-btn v52-btn-gold v52-btn-sm" style="width:100%;white-space:normal;min-height:42px;">လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</button>
        <button type="button" id="v55PfVid" class="v52-btn v52-btn-primary v52-btn-sm" style="width:100%;white-space:normal;min-height:42px;">Video / Highlight တင်</button>
        <button type="button" id="v55PfFol" class="v52-btn v52-btn-sm" style="width:100%;white-space:normal;min-height:42px;">Followers / Follow Back</button>
        <button type="button" id="v55PfLk" class="v52-btn v52-btn-sm" style="width:100%;white-space:normal;min-height:42px;">TIVO SHOP ချိတ်ရန်</button>`;
      const anchor = document.getElementById('stOpenEditProfBtn')?.parentElement;
      if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(hub, anchor);
      else prof.appendChild(hub);
      hub.querySelector('#v55PfEx').onclick = () => openCreatorHub('exchange');
      hub.querySelector('#v55PfVid').onclick = () => openCreatorHub('videos');
      hub.querySelector('#v55PfFol').onclick = () => openCreatorHub('followers');
      hub.querySelector('#v55PfLk').onclick = openLinkShopModal;
    }

    const monitor = document.getElementById('stMonitorShell');
    if (monitor && !document.getElementById('v55BroadcastBar')) {
      const bar = document.createElement('div');
      bar.id = 'v55BroadcastBar';
      bar.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:10px 12px;margin:10px 0;border-radius:14px;background:#0D1628;border:1px solid rgba(56,189,248,0.32);color:#F8FAFC;';
      bar.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <div class="v52-q-group" id="v55QGrp">
            ${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="v52-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" id="v55DragBtn" class="v52-btn v52-btn-sm">Drag: OFF</button>
            <button type="button" id="v55ShopLinkBtn" class="v52-pill" style="border:none;cursor:pointer;">TIVO SHOP ချိတ်ရန်</button>
            <span class="v52-pill v52-pill-gold"><strong id="v55GiftBal">0 MMK</strong></span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:6px;">
          <button type="button" id="v55BrEx" class="v52-btn v52-btn-gold v52-btn-sm">လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</button>
          <button type="button" id="v55BrVid" class="v52-btn v52-btn-primary v52-btn-sm">Video &amp; စိန်ID/Block</button>
          <button type="button" id="v55BrBm" class="v52-btn v52-btn-sm">Blue Mark (၁ လ အခမဲ့)</button>
          ${V.isNativeApp ? '<a href="/" class="v52-btn v52-btn-sm">TIVO SHOP</a>' : '<button type="button" id="v55BrApk" class="v52-btn v52-btn-sm">Studio APK သွင်းရန်</button>'}
        </div>`;
      monitor.parentNode.insertBefore(bar, monitor.nextSibling);

      bar.querySelectorAll('[data-q]').forEach((b) => {
        b.onclick = () => {
          activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
          bar.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b));
          V.toast(`Quality: ${PRESETS[activeQ].label}`);
        };
      });
      bar.querySelector('#v55DragBtn').onclick = () => {
        const on = document.body.classList.toggle('v52-drag-on');
        bar.querySelector('#v55DragBtn').textContent = on ? 'Drag: ON' : 'Drag: OFF';
        bar.querySelector('#v55DragBtn').classList.toggle('v52-btn-success', on);
        V.toast(on ? 'Canvas Overlay များကို လက်ဖြင့်ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ အပေါ်/အောက် ပုံမှန်ဆွဲနိုင်ပါပြီ');
      };
      bar.querySelector('#v55ShopLinkBtn').onclick = openLinkShopModal;
      bar.querySelector('#v55BrEx').onclick = () => openCreatorHub('exchange');
      bar.querySelector('#v55BrVid').onclick = () => openCreatorHub('tools');
      bar.querySelector('#v55BrBm').onclick = () => V.openBlueMarkWizard();
      bar.querySelector('#v55BrApk')?.addEventListener('click', () => {
        V.openPlayStoreInstallSheet({
          title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
          appIconUrl: '/assets/images/studio-logo.png?v=550', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
        });
      });
    }

    const goLiveBtn = document.getElementById('stGoLiveBtn');
    if (goLiveBtn && !goLiveBtn.dataset.v55Guard) {
      goLiveBtn.dataset.v55Guard = '1';
      goLiveBtn.addEventListener('click', (e) => {
        if (finData && finData.permissions?.requireLinkedShopForLive !== false && !finData.linkedShopAccount) {
          e.preventDefault(); e.stopImmediatePropagation();
          V.toast('Live လွှင့်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ထားရန် လိုအပ်ပါသည်', false);
          openLinkShopModal();
        }
      }, true);
    }

    if (prof && !prof.dataset.v55Obs) {
      prof.dataset.v55Obs = '1';
      let tmr = null;
      new MutationObserver(() => { clearTimeout(tmr); tmr = setTimeout(paintCreatorStats, 120); })
        .observe(prof, { childList: true, subtree: true });
    }

    paintCreatorStats();
    refreshStudioData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountStudioEnhancements, 250));
  else setTimeout(mountStudioEnhancements, 250);
})();
