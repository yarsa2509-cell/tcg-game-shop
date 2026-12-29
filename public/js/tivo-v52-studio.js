(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V52;
  if (!V) return;

  document.documentElement.classList.add('v52-studio-html');
  document.body.classList.add('v52-studio-page');

  const PRESETS = {
    '480p':    { label: '480p • 1.2 Mbps • 24 FPS',    fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p • 2.5 Mbps • 30 FPS',    fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p • 4.5 Mbps • 30 FPS',   fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60 • 6.0 Mbps • 60 FPS', fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '720p';
  let isLive = false, liveSec = 0, liveTimer = null, scoreA = 0, scoreB = 0, winnerOn = false, audioMuted = false;
  let finData = null;

  const origOffer = RTCPeerConnection.prototype.createOffer;
  RTCPeerConnection.prototype.createOffer = async function (...args) {
    try {
      const q = PRESETS[activeQ] || PRESETS['720p'];
      this.getSenders().forEach((s) => {
        if (s.track?.kind === 'video' && s.getParameters && s.setParameters) {
          const p = s.getParameters() || {}; if (!Array.isArray(p.encodings) || !p.encodings.length) p.encodings = [{}];
          p.encodings[0].maxBitrate = q.bitrate; p.encodings[0].maxFramerate = q.fps;
          s.setParameters(p).catch(() => {});
        }
      });
    } catch (_) {}
    return origOffer.apply(this, args);
  };

  const fmtHMS = (s) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  const clickIf = (sels) => { for (const s of sels) { const el = document.querySelector(s); if (el) { el.click(); return true; } } return false; };

  // Replace Top 4 Studio Profile Stat Cards -> Video Hearts / Followers (စောင့်ကြည့်သူ) / Following (စောင့်နေသူ) / Videos (NO Version Number & NO Lives Done!)
  function syncStudioProfileStats() {
    const hearts = Number(finData?.totalVideoHearts || 0);
    const followers = Number(finData?.followersCount || 0);
    const following = Number(finData?.followingCount || 0);
    const videos = Number(finData?.videosCount || 0);

    document.querySelectorAll('#stScreen-profile div, #stScreen-profile span, #stScreen-profile small').forEach((el) => {
      if (el.children.length > 2) return;
      const tx = (el.textContent || '').trim();
      const setVal = (val) => {
        const prev = el.previousElementSibling || el.parentElement?.querySelector('strong, .stat-val, .st-stat-val');
        if (prev && prev !== el) prev.textContent = String(val);
      };
      if (/^(?:Lives\s*Done|Video\s*Hearts)$/i.test(tx)) { el.textContent = 'Video Hearts'; setVal(hearts); }
      else if (/^Followers$/i.test(tx)) { el.textContent = 'စောင့်ကြည့်သူ (Followers)'; setVal(followers); }
      else if (/^(?:Badge\s*Tier|Following|စောင့်နေသူ.*)$/i.test(tx)) { el.textContent = 'စောင့်နေသူ (Following)'; setVal(following); }
      else if (/^(?:Studio\s*Version|Videos|တင်ထားသော Video)$/i.test(tx)) { el.textContent = 'Videos'; setVal(videos); }
      else if (/^v4\d\.\d\.\d$/i.test(tx)) { el.textContent = String(videos); }
    });
  }

  async function refreshStudioData() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v52/studio/finance'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        finData = d;
        const gEl = document.getElementById('v52GiftBal');
        if (gEl) gEl.textContent = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
        const lkEl = document.getElementById('v52ShopLinkPill');
        if (lkEl) {
          lkEl.textContent = d.linkedShopAccount ? `SHOP: ${d.linkedShopAccount.userId}` : 'TIVO SHOP ချိတ်ဆက်ရန်';
          lkEl.className = `v52-pill ${d.linkedShopAccount ? 'v52-pill-green' : 'v52-pill-red'}`;
        }
        syncStudioProfileStats();
      }
    } catch (_) {}
  }

  function openLinkShopModal() {
    document.getElementById('v52LinkShopModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v52LinkShopModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="font-size:15.5px;">TIVO SHOP အကောင့် ချိတ်ဆက်မည်</strong><button type="button" id="v52LkCls" class="v52-btn v52-btn-sm">✕</button></div>
      <div class="v52-card" style="font-size:12px;color:#CBD5E1;">တခြား Email ဖြင့် Studio ဝင်ထားသော်လည်း Live လွှင့်ရန်နှင့် ဝင်ငွေလဲလှယ်/ထုတ်ယူရန် သင့် TIVO SHOP အကောင့် (TV-ID သို့ Email) ကို ချိတ်ဆက်ထားရပါမည်။</div>
      <label class="v52-lbl">TIVO SHOP TV-ID သို့မဟုတ် Email *</label><input id="v52LkInp" class="v52-input" placeholder="TV-123456 သို့ you@gmail.com"/>
      <button type="button" id="v52LkGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:12px;">TIVO SHOP နှင့် ချိတ်ဆက်မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v52LkCls').onclick = () => ov.remove();
    ov.querySelector('#v52LkGo').onclick = async () => {
      const d = await (await fetch(V.api('/api/v52/studio/link-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ shopIdentifier: ov.querySelector('#v52LkInp').value.trim() }) })).json();
      if (d.ok) { V.toast(d.message || 'ချိတ်ဆက်ပြီးပါပြီ'); ov.remove(); refreshStudioData(); } else V.toast(d.error || 'Error', false);
    };
  }

  async function openCreatorHubModal(initialTab = 'exchange') {
    await refreshStudioData();
    const gb = finData?.giftBalance || { availableMmk: 0, giftEarnedMmk: 0, viewLikeEarnedMmk: 0, totalEarnedMmk: 0, exchangedToShopMmk: 0 };
    const shopAcc = finData?.linkedShopAccount || null;
    const perm = finData?.permissions || { giftExchangeRatePercent: 90, giftExchangeMinMmk: 1000, withdrawMinMmk: 10000, withdrawMaxDailyMmk: 500000, withdrawFeePercent: 5, rewardMmkPer1kViews: 1500, rewardMmkPer100Likes: 500 };
    const cfg = finData?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const exList = finData?.exchanges || [], wdList = finData?.withdrawals || [], blocked = finData?.blockedViewers || [];
    let tab = initialTab, vidB64 = '', thB64 = '';

    document.getElementById('v52HubModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v52HubModal'; ov.className = 'v52-modal-ov open';
    ov.innerHTML = `<div class="v52-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><strong style="font-size:15.5px;">TIVO STUDIO Creator Hub</strong><button type="button" id="v52HbCls" class="v52-btn v52-btn-sm">✕</button></div>
      <div class="v52-tab-row">
        <button type="button" class="v52-tab-btn ${tab === 'videos' ? 'active' : ''}" data-ht="videos">Video တင်</button>
        <button type="button" class="v52-tab-btn ${tab === 'followers' ? 'active' : ''}" data-ht="followers">Followers</button>
        <button type="button" class="v52-tab-btn ${tab === 'exchange' ? 'active' : ''}" data-ht="exchange">လက်ဆောင်→SHOP</button>
        <button type="button" class="v52-tab-btn ${tab === 'withdraw' ? 'active' : ''}" data-ht="withdraw">ဘဏ်ထုတ်</button>
        <button type="button" class="v52-tab-btn ${tab === 'tools' ? 'active' : ''}" data-ht="tools">စိန်ID/AI</button>
      </div>
      <div id="v52HbBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v52HbCls').onclick = () => ov.remove();

    const draw = async () => {
      const b = ov.querySelector('#v52HbBody');
      if (tab === 'videos') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;">YouTube Style Video / Highlight တင်နိုင်ပြီး 1,000 Views (${Number(perm.rewardMmkPer1kViews || 1500).toLocaleString()} K) နှင့် 100 Hearts (${Number(perm.rewardMmkPer100Likes || 500).toLocaleString()} K) အလိုက် Creator ဝင်ငွေ အလိုအလျောက် ရရှိမည်။</div>
          <select id="v52Vk" class="v52-select"><option value="video">YouTube Style Video</option><option value="highlight">Match Highlight</option></select>
          <label class="v52-lbl">ဗီဒီယို ခေါင်းစဉ် *</label><input id="v52Vt" class="v52-input" placeholder="MLBB Savage Highlight..."/>
          <label class="v52-lbl">ဂိမ်း</label><input id="v52Vg" class="v52-input" value="MLBB"/>
          <label class="v52-lbl">Video ဖိုင် (MP4/WebM) *</label><input id="v52Vf" type="file" accept="video/mp4,video/webm" class="v52-input"/>
          <label class="v52-lbl">Thumbnail ပုံ (Optional)</label><input id="v52Vth" type="file" accept="image/*" class="v52-input"/>
          <button type="button" id="v52Vup" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">Video / Highlight တင်မည်</button>
          <div id="v52MyVids" style="margin-top:12px;font-size:12px;"></div>`;
        b.querySelector('#v52Vf').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { vidB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v52Vth').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { thB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v52Vup').onclick = async () => {
          const btn = b.querySelector('#v52Vup'); btn.disabled = true; btn.textContent = 'Upload တင်နေသည်...';
          try { const d = await (await fetch(V.api('/api/v52/studio/videos'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ kind: b.querySelector('#v52Vk').value, title: b.querySelector('#v52Vt').value.trim(), game: b.querySelector('#v52Vg').value.trim(), videoBase64: vidB64, thumbBase64: thB64 }) })).json(); if (d.ok) { V.toast('Video တင်ပြီးပါပြီ'); vidB64 = ''; thB64 = ''; refreshStudioData(); draw(); } else V.toast(d.error || 'Error', false); }
          finally { btn.disabled = false; btn.textContent = 'Video / Highlight တင်မည်'; }
        };
        try {
          const vd = await (await fetch(V.api('/api/v52/videos'), { headers: V.authHdr(), cache: 'no-store' })).json();
          const list = vd.videos || [];
          b.querySelector('#v52MyVids').innerHTML = list.length ? `<strong>တင်ထားသော Video များ (${list.length})</strong>` + list.slice(0, 8).map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(v.title)} • ${v.views || 0} views • ${v.likesCount || 0} hearts</span><button type="button" class="v52-btn v52-btn-sm v52-btn-danger v52-vdel" data-id="${V.esc(v.id)}">ဖျက်</button></div>`).join('') : '';
          b.querySelectorAll('.v52-vdel').forEach((db) => { db.onclick = async () => { await fetch(V.api(`/api/v52/studio/videos/${encodeURIComponent(db.dataset.id)}`), { method: 'DELETE', headers: V.authHdr() }); V.toast('ဖျက်ပြီးပါပြီ'); refreshStudioData(); draw(); }; });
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
          ${list.length ? list.map((f) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;margin-bottom:6px;border-radius:10px;background:#070C17;"><div style="display:flex;align-items:center;gap:8px;"><img src="${V.esc(f.avatar || '/assets/images/tivo-logo.png?v=520')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt=""/><div><strong style="font-size:12.5px;display:block;">${V.esc(f.name)}</strong><small style="font-size:11px;color:#94A3B8;">${V.esc(f.userId)}</small></div></div><button type="button" class="v52-btn v52-btn-sm ${f.followedBack ? 'v52-btn-success' : 'v52-btn-primary'} v52-fb" data-uid="${V.esc(f.userId)}">${f.followedBack ? 'Followed Back' : 'Follow Back'}</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">လက်ရှိ Follow လုပ်ထားသူ မရှိသေးပါ။</div>'}`;
          b.querySelectorAll('.v52-fb').forEach((fb) => { fb.onclick = async () => { const r = await (await fetch(V.api('/api/v52/studio/follow-back'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: fb.dataset.uid }) })).json(); if (r.ok) { V.toast(r.followedBack ? 'ပြန်လည် Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); refreshStudioData(); draw(); } }; });
        } catch (_) {}
      } else if (tab === 'exchange') {
        b.innerHTML = `<div class="v52-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:10.5px;">လဲနိုင်သောလက်ကျန်</small><strong style="display:block;color:#FACC15;">${Number(gb.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">Gift + View/Like</small><strong style="display:block;color:#38BDF8;">${Number(gb.giftEarnedMmk || 0).toLocaleString()} + ${Number(gb.viewLikeEarnedMmk || 0).toLocaleString()}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">SHOP Wallet</small><strong style="display:block;color:#6EE7B7;">${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} K</strong></div>
        </div>
        ${!shopAcc ? `<div class="v52-card" style="font-size:12px;">TIVO SHOP အကောင့် မချိတ်ဆက်ရသေးပါ။ <button type="button" id="v52NeedLk" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:6px;">TIVO SHOP ချိတ်ဆက်မည်</button></div>` : ''}
        <div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">အဆင့် ၁: Gift + View/Like ဝင်ငွေ (${perm.giftExchangeRatePercent ?? 90}%) ကို TIVO SHOP Wallet (${V.esc(shopAcc?.userId || 'TV-ID')}) ထဲ ပြောင်းလွှဲပြီးမှ အဆင့် ၂ (ဘဏ်ထုတ်) မှ ထုတ်ယူပါ။</div>
        <input id="v52ExAmt" type="number" class="v52-input" placeholder="လဲလှယ်မည့် ပမာဏ (MMK)"/>
        <button type="button" id="v52ExGo" class="v52-btn v52-btn-primary v52-btn-block" style="margin-top:10px;">TIVO SHOP Wallet ထဲ ပြောင်းလွှဲမည်</button>
        ${exList.length ? `<div style="margin-top:10px;font-size:12px;">${exList.slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netToShopMmk).toLocaleString()} K</span><strong>${V.esc(x.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v52NeedLk')?.addEventListener('click', openLinkShopModal);
        b.querySelector('#v52ExGo').onclick = async () => { const d = await (await fetch(V.api('/api/v52/studio/exchange-to-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v52ExAmt').value || 0), shopUserId: shopAcc?.userId || '' }) })).json(); if (d.ok) { V.toast(d.message || 'ပြောင်းလွှဲပြီးပါပြီ'); openCreatorHubModal('exchange'); } else V.toast(d.error || 'Error', false); };
      } else if (tab === 'withdraw') {
        b.innerHTML = `<div class="v52-card" style="font-size:12px;color:#CBD5E1;"><strong>အဆင့် ၂ — TIVO SHOP Wallet (${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} MMK) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူခြင်း</strong><br/>အနည်းဆုံး ${Number(perm.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${perm.withdrawFeePercent ?? 5}%</div>
          <input id="v52SWdA" type="number" class="v52-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
          <select id="v52SWdB" class="v52-select" style="margin-top:7px;"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
          <input id="v52SWdN" class="v52-input" style="margin-top:7px;" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
          <input id="v52SWdNo" class="v52-input" style="margin-top:7px;" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
          <button type="button" id="v52SWdGo" class="v52-btn v52-btn-success v52-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
          ${wdList.length ? `<div style="margin-top:10px;font-size:12px;">${wdList.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(w.bankName)} (${V.esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} K</span><strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v52SWdGo').onclick = async () => { const d = await (await fetch(V.api('/api/v52/wallet/withdraw'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v52SWdA').value || 0), bankName: b.querySelector('#v52SWdB').value, accountName: b.querySelector('#v52SWdN').value.trim(), accountNumber: b.querySelector('#v52SWdNo').value.trim() }) })).json(); if (d.ok) { V.toast(d.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); openCreatorHubModal('withdraw'); } else V.toast(d.error || 'Error', false); };
      } else {
        b.innerHTML = `<div class="v52-card"><strong style="font-size:13px;color:#38BDF8;">စိန် / UC လက်ဆောင် Game ID</strong>
          <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:6px 0;"><input type="checkbox" id="v52GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="v52GgGm" class="v52-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>MLBB</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire</option></select>
          <div class="v52-grid-2" style="margin-top:6px;"><input id="v52GgId" class="v52-input" value="${V.esc(cfg.gameId || '')}" placeholder="Game ID"/><input id="v52GgSv" class="v52-input" value="${V.esc(cfg.serverId || '')}" placeholder="Server ID"/></div>
          <button type="button" id="v52GgSvBtn" class="v52-btn v52-btn-primary v52-btn-sm" style="margin-top:8px;">Game ID သိမ်း</button>
        </div>
        <div class="v52-card"><strong style="font-size:13px;color:#FCA5A5;">Viewer Block စီမံခန့်ခွဲမှု</strong>
          <div style="display:flex;gap:6px;margin-top:7px;"><input id="v52BlkI" class="v52-input" placeholder="Block TV-XXXXXX"/><button type="button" id="v52BlkB" class="v52-btn v52-btn-danger v52-btn-sm">Block</button></div>
          <div style="margin-top:7px;font-size:12px;">${blocked.map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${V.esc(x.userName)}</span><button type="button" class="v52-btn v52-btn-sm v52-ub" data-u="${V.esc(x.userId)}">Unblock</button></div>`).join('')}</div>
        </div>`;
        b.querySelector('#v52GgSvBtn').onclick = async () => { await fetch(V.api('/api/v52/studio/gift-config'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#v52GgOn').checked, game: b.querySelector('#v52GgGm').value, gameId: b.querySelector('#v52GgId').value.trim(), serverId: b.querySelector('#v52GgSv').value.trim() }) }); V.toast('သိမ်းပြီးပါပြီ'); };
        b.querySelector('#v52BlkB').onclick = async () => { const u = b.querySelector('#v52BlkI').value.trim(); if (!u) return; await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: u }) }); openCreatorHubModal('tools'); };
        b.querySelectorAll('.v52-ub').forEach((ub) => { ub.onclick = async () => { await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: ub.dataset.u, unblock: true }) }); openCreatorHubModal('tools'); }; });
      }
    };
    ov.querySelectorAll('[data-ht]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.ht; ov.querySelectorAll('[data-ht]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); }; });
    draw();
  }

  function cleanStudioProfile() {
    syncStudioProfileStats();
    // Hide separate Live CM bottom tab if matched by text too
    document.querySelectorAll('nav button, .st-bottom-nav button, .bottom-nav button').forEach((b) => {
      if (/^Live\s*CM$/i.test((b.textContent || '').trim())) b.style.display = 'none';
    });
    document.querySelectorAll('#stScreen-profile button, #stScreen-profile a, .st-menu-item, .st-list-item, .menu-row').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (!tx || tx.length > 200) return;
      if (/Check Studio Update|Studio Update/i.test(tx)) { el.remove(); return; }
      if (/Language|Bahasa Indonesia/i.test(tx)) {
        const sub = el.querySelector('small, .sub, p, span:last-child');
        if (sub && sub !== el && sub.children.length === 0) sub.textContent = V.getLangLabel(V.getLang());
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); V.openLanguagePickerModal(); };
      }
      if (/Apply for Official Blue Mark|18\+\s*KYC/i.test(tx)) {
        const sub = el.querySelector('small, .sub, p');
        if (sub) sub.textContent = '၁ လ အခမဲ့ အစမ်းသုံး • မျက်နှာစကန် ၃ ဆင့် (Zero-ID)';
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); V.openBlueMarkWizard(); };
      }
      if (/TIVO-STUDIO\.apk/i.test(tx)) {
        if (V.isNativeApp) el.style.display = 'none';
        else el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); V.openPlayStoreInstallSheet({ title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB', appIconUrl: '/assets/images/studio-logo.png?v=520', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)' }); };
      }
    });

    // Add clean Creator Hub action row right inside Studio Profile (Videos + Gift Exchange + Shop Link)
    const profScreen = document.getElementById('stScreen-profile');
    if (profScreen && !document.getElementById('v52StudioProfHub')) {
      const box = document.createElement('div'); box.id = 'v52StudioProfHub';
      box.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin:10px 0;';
      box.innerHTML = `<button type="button" id="v52PfVid" class="v52-btn v52-btn-primary v52-btn-sm">Video / Highlight တင်</button>
        <button type="button" id="v52PfEx" class="v52-btn v52-btn-gold v52-btn-sm">လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</button>
        <button type="button" id="v52PfFol" class="v52-btn v52-btn-sm">Followers / Follow Back</button>
        <button type="button" id="v52PfLk" class="v52-btn v52-btn-sm">TIVO SHOP ချိတ်ရန်</button>`;
      const firstList = profScreen.querySelector('.st-menu-list, .st-list, .st-card:nth-of-type(2)');
      if (firstList && firstList.parentElement) firstList.parentElement.insertBefore(box, firstList);
      else profScreen.appendChild(box);
      box.querySelector('#v52PfVid').onclick = () => openCreatorHubModal('videos');
      box.querySelector('#v52PfEx').onclick = () => openCreatorHubModal('exchange');
      box.querySelector('#v52PfFol').onclick = () => openCreatorHubModal('followers');
      box.querySelector('#v52PfLk').onclick = openLinkShopModal;
    }
  }

  function mountProConsole() {
    cleanStudioProfile();
    const profEl = document.getElementById('stScreen-profile');
    if (profEl && !profEl.dataset.v52Obs) {
      profEl.dataset.v52Obs = '1';
      let obsTmr = null;
      new MutationObserver(() => {
        clearTimeout(obsTmr);
        obsTmr = setTimeout(() => { syncStudioProfileStats(); cleanStudioProfile(); }, 120);
      }).observe(profEl, { childList: true, subtree: true });
    }

    const liveScreen = document.getElementById('stScreen-live'), monitor = document.getElementById('stMonitorShell');
    if (!liveScreen || !monitor || document.getElementById('v52ProShell')) return;
    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) { window._stWmVisible = false; window._stWmImg = new Image(); }

    const shell = document.createElement('div'); shell.id = 'v52ProShell'; shell.className = 'v52-pro-shell';
    shell.innerHTML = `
      <div class="v52-telemetry">
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          <span id="v52LivePill" class="v52-live-pill">STANDBY • 00:00:00</span>
          <span id="v52SpecLbl" class="v52-pill">${PRESETS[activeQ].label} • Loss: 0.0%</span>
        </div>
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          <button type="button" id="v52ShopLinkPill" class="v52-pill" style="border:none;cursor:pointer;">TIVO SHOP ချိတ်ရန်</button>
          <span class="v52-pill v52-pill-gold"><strong id="v52GiftBal">0 MMK</strong></span>
          <a href="/" class="v52-btn v52-btn-sm">TIVO SHOP</a>
          ${V.isNativeApp ? '' : '<button type="button" id="v52ApkBtn" class="v52-btn v52-btn-primary v52-btn-sm">Studio APK</button>'}
        </div>
      </div>

      <div class="v52-console-grid">
        <div class="v52-panel">
          <div class="v52-panel-title"><span>Sources &amp; Audio</span><span style="color:#94A3B8;font-size:10.5px;">PRO MIXER</span></div>
          <div class="v52-src-list">
            <button type="button" id="v52SrcCam" class="v52-src-btn active">Camera 1 (Front/Back)</button>
            <button type="button" id="v52SrcDual" class="v52-src-btn">Camera 2 (Dual-Phone)</button>
            <button type="button" id="v52SrcScreen" class="v52-src-btn">Screen Capture</button>
            <button type="button" id="v52SrcVid" class="v52-src-btn">Upload Video / Highlight</button>
          </div>
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:7px;">
            <label style="font-size:11.5px;color:#94A3B8;">Voice Mic (<strong id="v52MicVal">100%</strong>)<input id="v52MicRange" type="range" min="0" max="200" value="100" style="width:100%;"/></label>
            <label style="font-size:11.5px;color:#94A3B8;">Game Audio (<strong id="v52GameVal">100%</strong>)<input id="v52GameRange" type="range" min="0" max="150" value="100" style="width:100%;"/></label>
          </div>
        </div>

        <div>
          <div id="v52MonitorSlot"></div>
          <div class="v52-stage-strip">
            <button type="button" id="v52BtnFlip" class="v52-btn v52-btn-sm">Camera Flip</button>
            <button type="button" id="v52BtnMute" class="v52-btn v52-btn-sm">Mute Audio</button>
            <button type="button" id="v52BtnAspect" class="v52-btn v52-btn-sm">16:9 / 9:16</button>
            <button type="button" id="v52BtnDrag" class="v52-btn v52-btn-sm">Drag: OFF</button>
            <button type="button" id="v52BtnFs" class="v52-btn v52-btn-sm">Fullscreen</button>
          </div>
          <div class="v52-panel" style="margin-top:8px;">
            <div class="v52-panel-title"><span>Scoreboard &amp; Overlays</span><div style="display:flex;gap:5px;"><button type="button" id="v52BtnWin" class="v52-btn v52-btn-sm">Winner</button><button type="button" id="v52BtnSync" class="v52-btn v52-btn-primary v52-btn-sm">Sync Live</button></div></div>
            <div class="v52-score-board">
              <div class="v52-team-box"><input id="v52TeamA" class="v52-input" style="padding:6px 8px;font-size:12px;" value="TEAM ALPHA"/><div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;"><button type="button" id="v52ScAM" class="v52-btn v52-btn-sm">-</button><strong id="v52ScAV" style="font-size:20px;color:#38BDF8;">0</strong><button type="button" id="v52ScAP" class="v52-btn v52-btn-primary v52-btn-sm">+</button></div></div>
              <div class="v52-team-box red"><input id="v52TeamB" class="v52-input" style="padding:6px 8px;font-size:12px;" value="TEAM OMEGA"/><div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;"><button type="button" id="v52ScBM" class="v52-btn v52-btn-sm">-</button><strong id="v52ScBV" style="font-size:20px;color:#FB7185;">0</strong><button type="button" id="v52ScBP" class="v52-btn v52-btn-danger v52-btn-sm">+</button></div></div>
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;"><input id="v52TickInp" class="v52-input" style="padding:7px 10px;font-size:12px;" placeholder="Live scrolling ticker..."/><button type="button" id="v52TickBtn" class="v52-btn v52-btn-sm">Update Ticker</button></div>
          </div>
        </div>

        <div class="v52-panel v52-chat-wrap">
          <div class="v52-panel-title"><span>Live Chat &amp; Gifts</span><span class="v52-pill">INLINE CM</span></div>
          <div id="v52ChatPin" style="padding:7px 9px;border-radius:9px;margin-bottom:7px;background:rgba(37,99,235,0.18);font-size:11.5px;">Pinned: Welcome to TIVO STUDIO!</div>
          <div id="v52ChatGift" style="display:none;padding:8px 10px;border-radius:10px;margin-bottom:7px;background:rgba(250,204,21,0.14);font-size:12px;color:#FEF08A;font-weight:800;"></div>
          <div id="v52ChatFeed" class="v52-chat-feed"><div style="color:#64748B;text-align:center;padding:24px 8px;">Live လွှင့်နေစဉ် Viewer မှတ်ချက်နှင့် Gift များ ဤစခရင်တစ်ခုတည်း၌ တိုက်ရိုက်ပေါ်ပါမည်။</div></div>
          <form id="v52ChatForm" style="display:flex;gap:6px;margin-top:8px;"><input id="v52ChatInp" class="v52-input" style="padding:8px 10px;font-size:12.5px;" placeholder="Message viewers..."/><button type="submit" class="v52-btn v52-btn-primary v52-btn-sm">SEND</button></form>
        </div>
      </div>

      <div class="v52-bottom-bar">
        <div class="v52-q-group">${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="v52-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="v52BtnVid" class="v52-btn v52-btn-sm">Video &amp; Followers</button>
          <button type="button" id="v52BtnEx" class="v52-btn v52-btn-gold v52-btn-sm">လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</button>
          <button type="button" id="v52BtnBm" class="v52-btn v52-btn-primary v52-btn-sm">Blue Mark</button>
          <button type="button" id="v52BtnGoLive" class="v52-btn v52-btn-danger">GO LIVE</button>
        </div>
      </div>`;

    monitor.parentNode.insertBefore(shell, monitor);
    shell.querySelector('#v52MonitorSlot').appendChild(monitor);

    shell.querySelector('#v52ShopLinkPill').onclick = openLinkShopModal;
    shell.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ); shell.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b)); document.getElementById('v52SpecLbl').textContent = `${PRESETS[activeQ].label} • Loss: 0.0%`; V.toast(`Quality: ${activeQ}`); }; });
    shell.querySelector('#v52SrcCam').onclick = () => { if (!clickIf(['#stStartCamBtn', '#stCamBtn', '#stToggleCamBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v52SrcScreen').onclick = () => { if (!clickIf(['#stStartScreenBtn', '#stScreenBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v52SrcDual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    shell.querySelector('#v52SrcVid').onclick = () => openCreatorHubModal('videos');
    shell.querySelector('#v52BtnFlip').onclick = () => { if (!clickIf(['#stFlipCamBtn', '#stSwitchCamBtn'])) V.toast('ကင်မရာဖွင့်ပြီးမှ လှည့်နိုင်ပါမည်'); };
    shell.querySelector('#v52BtnAspect').onclick = () => { if (!clickIf(['#stAspectToggleBtn', '#stAspectBtn'])) V.toast('Aspect Ratio ချိန်ညှိပြီး'); };
    shell.querySelector('#v52BtnMute').onclick = () => { audioMuted = !audioMuted; shell.querySelector('#v52BtnMute').textContent = audioMuted ? 'Unmute Audio' : 'Mute Audio'; shell.querySelector('#v52BtnMute').classList.toggle('v52-btn-danger', audioMuted); const mc = document.getElementById('stMicToggle') || document.getElementById('stMicChk'); if (mc) { mc.checked = !audioMuted; mc.dispatchEvent(new Event('change')); } };
    shell.querySelector('#v52BtnDrag').onclick = () => { const on = document.body.classList.toggle('v52-drag-on'); shell.querySelector('#v52BtnDrag').textContent = on ? 'Drag: ON' : 'Drag: OFF'; shell.querySelector('#v52BtnDrag').classList.toggle('v52-btn-success', on); V.toast(on ? 'Canvas Overlay ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ ပုံမှန်အပေါ်/အောက် ဆွဲနိုင်ပါပြီ'); };
    shell.querySelector('#v52BtnFs').onclick = () => { if (!document.fullscreenElement) monitor.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); };
    shell.querySelector('#v52MicRange').oninput = (e) => { document.getElementById('v52MicVal').textContent = `${e.target.value}%`; const o = document.getElementById('stMicGain') || document.getElementById('stMicGainSlider'); if (o) { o.value = String(Number(e.target.value) / 100); o.dispatchEvent(new Event('input')); } };
    shell.querySelector('#v52GameRange').oninput = (e) => { document.getElementById('v52GameVal').textContent = `${e.target.value}%`; const o = document.getElementById('stGameGain') || document.getElementById('stIntGainSlider'); if (o) { o.value = String(Number(e.target.value) / 100); o.dispatchEvent(new Event('input')); } };

    const syncSc = () => { document.getElementById('v52ScAV').textContent = String(scoreA); document.getElementById('v52ScBV').textContent = String(scoreB); const nA = document.getElementById('stTeamAName'), nB = document.getElementById('stTeamBName'); if (nA) nA.value = document.getElementById('v52TeamA').value; if (nB) nB.value = document.getElementById('v52TeamB').value; };
    shell.querySelector('#v52ScAP').onclick = () => { scoreA += 1; syncSc(); clickIf(['#stTeamAPlus', '#stScAPlus']); };
    shell.querySelector('#v52ScAM').onclick = () => { scoreA = Math.max(0, scoreA - 1); syncSc(); clickIf(['#stTeamAMinus', '#stScAMinus']); };
    shell.querySelector('#v52ScBP').onclick = () => { scoreB += 1; syncSc(); clickIf(['#stTeamBPlus', '#stScBPlus']); };
    shell.querySelector('#v52ScBM').onclick = () => { scoreB = Math.max(0, scoreB - 1); syncSc(); clickIf(['#stTeamBMinus', '#stScBMinus']); };
    shell.querySelector('#v52BtnWin').onclick = () => { winnerOn = !winnerOn; shell.querySelector('#v52BtnWin').classList.toggle('v52-btn-gold', winnerOn); clickIf([scoreA >= scoreB ? '#stWinABtn' : '#stWinBBtn']); };
    shell.querySelector('#v52TickBtn').onclick = () => { const ot = document.getElementById('stTickerInput') || document.getElementById('stTickerInp'); if (ot) ot.value = shell.querySelector('#v52TickInp').value.trim(); clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn']); V.toast('Ticker Updated'); };
    shell.querySelector('#v52BtnSync').onclick = () => { syncSc(); clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn']); V.toast('Live Sync ပြီးပါပြီ'); };
    shell.querySelector('#v52BtnVid').onclick = () => openCreatorHubModal('videos');
    shell.querySelector('#v52BtnEx').onclick = () => openCreatorHubModal('exchange');
    shell.querySelector('#v52BtnBm').onclick = () => V.openBlueMarkWizard();
    shell.querySelector('#v52ApkBtn')?.addEventListener('click', () => V.openPlayStoreInstallSheet({ title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB', appIconUrl: '/assets/images/studio-logo.png?v=520', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)' }));

    const goBtn = shell.querySelector('#v52BtnGoLive');
    goBtn.onclick = () => {
      if (!isLive) {
        if (finData?.permissions?.requireLinkedShopForLive !== false && !finData?.linkedShopAccount) { V.toast('Live လွှင့်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ထားရန် လိုအပ်ပါသည်', false); return openLinkShopModal(); }
        isLive = true; liveSec = 0; goBtn.textContent = 'END STREAM';
        const p = document.getElementById('v52LivePill'); p.classList.add('onair');
        clearInterval(liveTimer); liveTimer = setInterval(() => { liveSec += 1; p.textContent = `LIVE • ${fmtHMS(liveSec)}`; }, 1000);
        clickIf(['#stGoLiveBtn', '#stStartLiveBtn']);
      } else {
        isLive = false; clearInterval(liveTimer); goBtn.textContent = 'GO LIVE';
        const p = document.getElementById('v52LivePill'); p.classList.remove('onair'); p.textContent = 'STANDBY • 00:00:00';
        clickIf(['#stStopLiveBtn', '#stEndLiveBtn']);
      }
    };

    shell.querySelector('#v52ChatForm').onsubmit = (e) => {
      e.preventDefault(); const inp = shell.querySelector('#v52ChatInp'), val = inp.value.trim(); if (!val) return; inp.value = '';
      const oi = document.getElementById('stCmInput') || document.getElementById('stChatInput'), of = document.getElementById('stCmForm') || document.getElementById('stChatForm');
      if (oi && of) { oi.value = val; of.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
    };
    if (typeof io === 'function') {
      try {
        const s = io();
        s.on('live:room-new-comment', (c) => {
          if (!c) return; const f = document.getElementById('v52ChatFeed'); if (!f) return;
          if (f.children.length === 1 && !f.firstElementChild.dataset.msg) f.innerHTML = '';
          const r = document.createElement('div'); r.dataset.msg = '1'; r.style.cssText = 'padding:7px 9px;border-radius:9px;background:#13203A;display:flex;justify-content:space-between;gap:6px;';
          r.innerHTML = `<span><strong style="color:${c.isHost ? '#38BDF8' : '#FACC15'};">${V.esc(c.name)}:</strong> ${V.esc(c.text)}</span><span style="display:flex;gap:4px;"><button type="button" class="v52-btn v52-btn-sm v52-mpin" style="min-height:22px;padding:1px 6px;font-size:10px;">PIN</button><button type="button" class="v52-btn v52-btn-danger v52-btn-sm v52-mban" style="min-height:22px;padding:1px 6px;font-size:10px;">BAN</button></span>`;
          r.querySelector('.v52-mpin').onclick = () => { document.getElementById('v52ChatPin').textContent = `Pinned: ${c.name}: ${c.text}`; };
          r.querySelector('.v52-mban').onclick = async () => { if (!c.userId || c.userId === 'guest') return; await fetch(V.api('/api/v52/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: c.userId, userName: c.name }) }); V.toast(`${c.name} ကို Block ပြီးပါပြီ`); };
          f.appendChild(r); f.scrollTop = f.scrollHeight;
        });
        s.on('live:room-gift', (g) => {
          if (!g) return;
          const gb = document.getElementById('v52ChatGift'); if (gb) { gb.style.display = 'block'; gb.textContent = `${g.senderName} sent ${g.giftName} (+${Number(g.amountMmk || 0).toLocaleString()} MMK)`; }
          V.speakGiftVoice(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
          refreshStudioData();
        });
      } catch (_) {}
    }
    refreshStudioData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountProConsole, 350));
  else setTimeout(mountProConsole, 350);
})();
