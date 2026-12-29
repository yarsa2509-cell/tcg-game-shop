(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V51;
  if (!V) return;

  document.documentElement.classList.add('v51-studio-html');
  document.body.classList.add('v51-studio-page');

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

  async function refreshStudioData() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v51/studio/finance'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        finData = d;
        const gEl = document.getElementById('v51GiftBal');
        if (gEl) gEl.textContent = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
        const lkEl = document.getElementById('v51ShopLinkPill');
        if (lkEl) {
          lkEl.textContent = d.linkedShopAccount ? `SHOP: ${d.linkedShopAccount.userId}` : 'TIVO SHOP ချိတ်ဆက်ရန်';
          lkEl.className = `v51-pill ${d.linkedShopAccount ? 'v51-pill-green' : 'v51-pill-red'}`;
        }
        // Replace "Lives Done" stat card in Studio Profile with Video Hearts (NEVER show Lives Done count!)
        replaceLivesDoneWithHearts(d.totalVideoHearts || 0, d.videosCount || 0);
      }
    } catch (_) {}
  }

  function replaceLivesDoneWithHearts(totalHearts, videosCount) {
    document.querySelectorAll('div, span, small').forEach((el) => {
      if (el.children.length > 2) return;
      const tx = (el.textContent || '').trim();
      if (/^Lives\s*Done$/i.test(tx)) {
        el.textContent = 'Video Hearts';
        const valEl = el.previousElementSibling || el.parentElement?.querySelector('strong, .stat-val, .st-stat-val');
        if (valEl && valEl !== el) valEl.textContent = String(totalHearts);
      }
      if (/^v4\d\.\d\.\d$/i.test(tx)) el.textContent = `v${V.VERSION}`;
    });
  }

  // Modal: Link External Studio Account to TIVO SHOP Account (required for Live & Exchange!)
  function openLinkShopModal() {
    document.getElementById('v51LinkShopModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v51LinkShopModal'; ov.className = 'v51-modal-ov open';
    ov.innerHTML = `<div class="v51-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">TIVO SHOP အကောင့် ချိတ်ဆက်မည်</strong>
        <button type="button" id="v51LkCls" class="v51-btn v51-btn-sm">✕</button>
      </div>
      <div class="v51-card" style="font-size:12px;color:#CBD5E1;">တခြား Email ဖြင့် Studio ဝင်ထားသော်လည်း Live လွှင့်ရန်နှင့် လက်ဆောင်/ဝင်ငွေ လဲလှယ်ထုတ်ယူရန် သင့် TIVO SHOP အကောင့် (TV-ID သို့ Email) ကို ၁ ကြိမ် ချိတ်ဆက်ထားရပါမည်။</div>
      <label class="v51-lbl">TIVO SHOP TV-ID သို့မဟုတ် Email *</label>
      <input id="v51LkInp" class="v51-input" placeholder="TV-123456 သို့ you@gmail.com"/>
      <button type="button" id="v51LkGo" class="v51-btn v51-btn-primary v51-btn-block" style="margin-top:12px;">TIVO SHOP နှင့် ချိတ်ဆက်မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v51LkCls').onclick = () => ov.remove();
    ov.querySelector('#v51LkGo').onclick = async () => {
      const d = await (await fetch(V.api('/api/v51/studio/link-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ shopIdentifier: ov.querySelector('#v51LkInp').value.trim() }) })).json();
      if (d.ok) { V.toast(d.message || 'ချိတ်ဆက်ပြီးပါပြီ'); ov.remove(); refreshStudioData(); }
      else V.toast(d.error || 'Error', false);
    };
  }

  // Modal: Creator Hub (Videos/Highlights Upload | Followers & Follow-Back | Earnings -> SHOP Wallet | Bank Withdraw | Diamond/UC & AI)
  async function openCreatorHubModal(initialTab = 'videos') {
    await refreshStudioData();
    const gb = finData?.giftBalance || { availableMmk: 0, giftEarnedMmk: 0, viewLikeEarnedMmk: 0, totalEarnedMmk: 0, exchangedToShopMmk: 0, totalViews: 0, totalLikes: 0 };
    const shopAcc = finData?.linkedShopAccount || null;
    const perm = finData?.permissions || { giftExchangeRatePercent: 90, giftExchangeMinMmk: 1000, withdrawMinMmk: 10000, withdrawMaxDailyMmk: 500000, withdrawFeePercent: 5, rewardMmkPer1kViews: 1500, rewardMmkPer100Likes: 500 };
    const cfg = finData?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const exList = finData?.exchanges || [], wdList = finData?.withdrawals || [], blocked = finData?.blockedViewers || [];
    let tab = initialTab, vidB64 = '', thB64 = '';

    document.getElementById('v51HubModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v51HubModal'; ov.className = 'v51-modal-ov open';
    ov.innerHTML = `<div class="v51-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO STUDIO Creator Hub</strong>
        <button type="button" id="v51HbCls" class="v51-btn v51-btn-sm">✕</button>
      </div>
      <div class="v51-tab-row">
        <button type="button" class="v51-tab-btn ${tab === 'videos' ? 'active' : ''}" data-ht="videos">Video တင်</button>
        <button type="button" class="v51-tab-btn ${tab === 'followers' ? 'active' : ''}" data-ht="followers">Followers</button>
        <button type="button" class="v51-tab-btn ${tab === 'exchange' ? 'active' : ''}" data-ht="exchange">ဝင်ငွေ→SHOP</button>
        <button type="button" class="v51-tab-btn ${tab === 'withdraw' ? 'active' : ''}" data-ht="withdraw">ဘဏ်ထုတ်</button>
        <button type="button" class="v51-tab-btn ${tab === 'tools' ? 'active' : ''}" data-ht="tools">စိန်ID/AI</button>
      </div>
      <div id="v51HbBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v51HbCls').onclick = () => ov.remove();

    const draw = async () => {
      const b = ov.querySelector('#v51HbBody');
      if (tab === 'videos') {
        b.innerHTML = `<div class="v51-card" style="font-size:12px;color:#CBD5E1;">YouTube ပုံစံ Video / Highlight တင်နိုင်ပြီး View နှင့် အသဲ (Heart) အရေအတွက်အလိုက် Creator ဝင်ငွေ (${Number(perm.rewardMmkPer1kViews || 1500).toLocaleString()} K / 1K Views • ${Number(perm.rewardMmkPer100Likes || 500).toLocaleString()} K / 100 Likes) အလိုအလျောက် ရရှိပါမည်။</div>
          <label class="v51-lbl">အမျိုးအစား</label><select id="v51Vk" class="v51-select"><option value="video">YouTube Style Video</option><option value="highlight">Match Highlight</option></select>
          <label class="v51-lbl">ဗီဒီယို ခေါင်းစဉ် *</label><input id="v51Vt" class="v51-input" placeholder="MLBB Savage Highlight..."/>
          <label class="v51-lbl">ဂိမ်း / ခေါင်းစဉ်</label><input id="v51Vg" class="v51-input" value="MLBB"/>
          <label class="v51-lbl">Video ဖိုင် (MP4/WebM) *</label><input id="v51Vf" type="file" accept="video/mp4,video/webm" class="v51-input"/>
          <label class="v51-lbl">Thumbnail ပုံ (Optional)</label><input id="v51Vth" type="file" accept="image/*" class="v51-input"/>
          <button type="button" id="v51Vup" class="v51-btn v51-btn-primary v51-btn-block" style="margin-top:10px;">Video / Highlight တင်မည်</button>
          <div id="v51MyVids" style="margin-top:12px;font-size:12px;"></div>`;
        b.querySelector('#v51Vf').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { vidB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v51Vth').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { thB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#v51Vup').onclick = async () => {
          const btn = b.querySelector('#v51Vup'); btn.disabled = true; btn.textContent = 'Upload တင်နေသည်...';
          try {
            const d = await (await fetch(V.api('/api/v51/studio/videos'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ kind: b.querySelector('#v51Vk').value, title: b.querySelector('#v51Vt').value.trim(), game: b.querySelector('#v51Vg').value.trim(), videoBase64: vidB64, thumbBase64: thB64 }) })).json();
            if (d.ok) { V.toast('Video တင်ပြီးပါပြီ'); vidB64 = ''; thB64 = ''; draw(); } else V.toast(d.error || 'Error', false);
          } finally { btn.disabled = false; btn.textContent = 'Video / Highlight တင်မည်'; }
        };
        try {
          const vd = await (await fetch(V.api('/api/v51/videos'), { headers: V.authHdr(), cache: 'no-store' })).json();
          const list = vd.videos || [];
          b.querySelector('#v51MyVids').innerHTML = list.length ? `<strong>တင်ထားသော Video များ (${list.length})</strong>` + list.slice(0, 8).map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(v.title)} • ${v.views || 0} views • ${v.likesCount || 0} hearts</span><button type="button" class="v51-btn v51-btn-sm v51-btn-danger v51-vdel" data-id="${V.esc(v.id)}">ဖျက်</button></div>`).join('') : '';
          b.querySelectorAll('.v51-vdel').forEach((db) => { db.onclick = async () => { await fetch(V.api(`/api/v51/studio/videos/${encodeURIComponent(db.dataset.id)}`), { method: 'DELETE', headers: V.authHdr() }); V.toast('ဖျက်ပြီးပါပြီ'); draw(); }; });
        } catch (_) {}
      } else if (tab === 'followers') {
        b.innerHTML = '<div style="color:#94A3B8;font-size:12.5px;">Loading followers...</div>';
        try {
          const fd = await (await fetch(V.api('/api/v51/studio/followers'), { headers: V.authHdr(), cache: 'no-store' })).json();
          const list = fd.followers || [];
          b.innerHTML = `<div class="v51-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
            <div><small style="color:#94A3B8;font-size:11px;">Followers</small><strong style="display:block;color:#38BDF8;">${fd.followersCount || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:11px;">Video Hearts</small><strong style="display:block;color:#FB7185;">${fd.totalVideoHearts || 0}</strong></div>
            <div><small style="color:#94A3B8;font-size:11px;">Video Views</small><strong style="display:block;color:#FACC15;">${fd.totalVideoViews || 0}</strong></div>
          </div>
          ${list.length ? list.map((f) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px;margin-bottom:6px;border-radius:10px;background:#070C17;"><div style="display:flex;align-items:center;gap:8px;"><img src="${V.esc(f.avatar || '/assets/images/tivo-logo.png?v=510')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt=""/><div><strong style="font-size:12.5px;display:block;">${V.esc(f.name)}</strong><small style="font-size:11px;color:#94A3B8;">${V.esc(f.userId)}</small></div></div><button type="button" class="v51-btn v51-btn-sm ${f.followedBack ? 'v51-btn-success' : 'v51-btn-primary'} v51-fb" data-uid="${V.esc(f.userId)}">${f.followedBack ? 'Followed Back' : 'Follow Back'}</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">လက်ရှိ Follow လုပ်ထားသူ မရှိသေးပါ။</div>'}`;
          b.querySelectorAll('.v51-fb').forEach((fb) => { fb.onclick = async () => { const r = await (await fetch(V.api('/api/v51/studio/follow-back'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: fb.dataset.uid }) })).json(); if (r.ok) { V.toast(r.followedBack ? 'ပြန်လည် Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); draw(); } }; });
        } catch (_) {}
      } else if (tab === 'exchange') {
        b.innerHTML = `<div class="v51-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:10.5px;">လဲနိုင်သောလက်ကျန်</small><strong style="display:block;color:#FACC15;">${Number(gb.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">Gift + View/Like</small><strong style="display:block;color:#38BDF8;">${Number(gb.giftEarnedMmk || 0).toLocaleString()} + ${Number(gb.viewLikeEarnedMmk || 0).toLocaleString()}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">SHOP Wallet</small><strong style="display:block;color:#6EE7B7;">${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} K</strong></div>
        </div>
        ${!shopAcc ? `<div class="v51-card" style="border-color:#EF4444;font-size:12px;">TIVO SHOP အကောင့် မချိတ်ဆက်ရသေးပါ။ <button type="button" id="v51NeedLink" class="v51-btn v51-btn-primary v51-btn-sm" style="margin-top:6px;">TIVO SHOP အကောင့် ချိတ်ဆက်မည်</button></div>` : ''}
        <div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">အဆင့် ၁: Gift + View/Like ဝင်ငွေ (${perm.giftExchangeRatePercent ?? 90}%) ကို TIVO SHOP ဘဏ်/Wallet (${V.esc(shopAcc?.userId || 'TV-ID')}) ထဲ ပြောင်းလွှဲပြီးမှ အဆင့် ၂ (ဘဏ်ထုတ်) မှ ထုတ်ယူပါ။</div>
        <input id="v51ExAmt" type="number" class="v51-input" placeholder="လဲလှယ်မည့် ပမာဏ (MMK)"/>
        <button type="button" id="v51ExGo" class="v51-btn v51-btn-primary v51-btn-block" style="margin-top:10px;">TIVO SHOP Wallet ထဲ ပြောင်းလွှဲမည်</button>
        ${exList.length ? `<div style="margin-top:10px;font-size:12px;">${exList.slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netToShopMmk).toLocaleString()} K</span><strong>${V.esc(x.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v51NeedLink')?.addEventListener('click', openLinkShopModal);
        b.querySelector('#v51ExGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v51/studio/exchange-to-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v51ExAmt').value || 0), shopUserId: shopAcc?.userId || '' }) })).json();
          if (d.ok) { V.toast(d.message || 'ပြောင်းလွှဲပြီးပါပြီ'); openCreatorHubModal('exchange'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'withdraw') {
        b.innerHTML = `<div class="v51-card" style="font-size:12px;color:#CBD5E1;"><strong>အဆင့် ၂ — TIVO SHOP Wallet (${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} MMK) မှ ကိုယ်ပိုင်ဘဏ်သို့ ထုတ်ယူခြင်း</strong><br/>အနည်းဆုံး ${Number(perm.withdrawMinMmk || 10000).toLocaleString()} K • ဝန်ဆောင်ခ ${perm.withdrawFeePercent ?? 5}%</div>
          <input id="v51SWdA" type="number" class="v51-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
          <select id="v51SWdB" class="v51-select" style="margin-top:7px;"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
          <input id="v51SWdN" class="v51-input" style="margin-top:7px;" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
          <input id="v51SWdNo" class="v51-input" style="margin-top:7px;" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
          <button type="button" id="v51SWdGo" class="v51-btn v51-btn-success v51-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
          ${wdList.length ? `<div style="margin-top:10px;font-size:12px;">${wdList.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(w.bankName)} (${V.esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} K</span><strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v51SWdGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v51/wallet/withdraw'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v51SWdA').value || 0), bankName: b.querySelector('#v51SWdB').value, accountName: b.querySelector('#v51SWdN').value.trim(), accountNumber: b.querySelector('#v51SWdNo').value.trim() }) })).json();
          if (d.ok) { V.toast(d.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); openCreatorHubModal('withdraw'); } else V.toast(d.error || 'Error', false);
        };
      } else {
        b.innerHTML = `<div class="v51-card"><strong style="font-size:13px;color:#38BDF8;">စိန် / UC လက်ဆောင် Game ID</strong>
          <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:6px 0;"><input type="checkbox" id="v51GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="v51GgGm" class="v51-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>MLBB</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire</option></select>
          <div class="v51-grid-2" style="margin-top:6px;"><input id="v51GgId" class="v51-input" value="${V.esc(cfg.gameId || '')}" placeholder="Game ID"/><input id="v51GgSv" class="v51-input" value="${V.esc(cfg.serverId || '')}" placeholder="Server ID"/></div>
          <button type="button" id="v51GgSave" class="v51-btn v51-btn-primary v51-btn-sm" style="margin-top:8px;">Game ID သိမ်း</button>
        </div>
        <div class="v51-card"><strong style="font-size:13px;color:#FCA5A5;">AI Voice &amp; Viewer Block</strong>
          <div style="display:flex;gap:6px;margin-top:7px;"><input id="v51BlkI" class="v51-input" placeholder="Block TV-XXXXXX"/><button type="button" id="v51BlkB" class="v51-btn v51-btn-danger v51-btn-sm">Block</button></div>
          <div style="margin-top:7px;font-size:12px;">${blocked.map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${V.esc(x.userName)}</span><button type="button" class="v51-btn v51-btn-sm v51-ub" data-u="${V.esc(x.userId)}">Unblock</button></div>`).join('')}</div>
        </div>`;
        b.querySelector('#v51GgSave').onclick = async () => { await fetch(V.api('/api/v51/studio/gift-config'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#v51GgOn').checked, game: b.querySelector('#v51GgGm').value, gameId: b.querySelector('#v51GgId').value.trim(), serverId: b.querySelector('#v51GgSv').value.trim() }) }); V.toast('သိမ်းပြီးပါပြီ'); };
        b.querySelector('#v51BlkB').onclick = async () => { const u = b.querySelector('#v51BlkI').value.trim(); if (!u) return; await fetch(V.api('/api/v51/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: u }) }); openCreatorHubModal('tools'); };
        b.querySelectorAll('.v51-ub').forEach((ub) => { ub.onclick = async () => { await fetch(V.api('/api/v51/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: ub.dataset.u, unblock: true }) }); openCreatorHubModal('tools'); }; });
      }
    };
    ov.querySelectorAll('[data-ht]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.ht; ov.querySelectorAll('[data-ht]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); }; });
    draw();
  }

  function cleanStudioProfile() {
    replaceLivesDoneWithHearts(finData?.totalVideoHearts || 0, finData?.videosCount || 0);
    document.querySelectorAll('button, a, .st-menu-item, .st-list-item, .menu-row').forEach((el) => {
      const tx = (el.textContent || '').trim();
      if (!tx || tx.length > 180) return;
      if (/Check Studio Update|Studio Update/i.test(tx)) { el.remove(); return; }
      if (/^Language|Bahasa Indonesia/i.test(tx)) {
        const sub = el.querySelector('small, .sub, span:last-child');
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
        else el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); V.openPlayStoreInstallSheet({ title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB', appIconUrl: '/assets/images/studio-logo.png?v=510', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)' }); };
      }
    });
  }

  function mountProConsole() {
    cleanStudioProfile();
    const liveScreen = document.getElementById('stScreen-live'), monitor = document.getElementById('stMonitorShell');
    if (!liveScreen || !monitor || document.getElementById('v51ProShell')) return;
    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) { window._stWmVisible = false; window._stWmImg = new Image(); }

    const shell = document.createElement('div'); shell.id = 'v51ProShell'; shell.className = 'v51-pro-shell';
    shell.innerHTML = `
      <div class="v51-telemetry">
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          <span id="v51LivePill" class="v51-live-pill">STANDBY • 00:00:00</span>
          <span id="v51SpecLbl" class="v51-pill">${PRESETS[activeQ].label} • Loss: 0.0%</span>
        </div>
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          <button type="button" id="v51ShopLinkPill" class="v51-pill" style="border:none;cursor:pointer;">TIVO SHOP ချိတ်ရန်</button>
          <span class="v51-pill v51-pill-gold"><strong id="v51GiftBal">0 MMK</strong></span>
          <a href="/" class="v51-btn v51-btn-sm">TIVO SHOP</a>
          ${V.isNativeApp ? '' : '<button type="button" id="v51ApkBtn" class="v51-btn v51-btn-primary v51-btn-sm">Studio APK</button>'}
        </div>
      </div>

      <div class="v51-console-grid">
        <div class="v51-panel">
          <div class="v51-panel-title"><span>Sources &amp; Audio</span><span style="color:#94A3B8;font-size:10.5px;">PRO MIXER</span></div>
          <div class="v51-src-list">
            <button type="button" id="v51SrcCam" class="v51-src-btn active">Camera 1 (Front/Back)</button>
            <button type="button" id="v51SrcDual" class="v51-src-btn">Camera 2 (Dual-Phone)</button>
            <button type="button" id="v51SrcScreen" class="v51-src-btn">Screen Capture</button>
            <button type="button" id="v51SrcVid" class="v51-src-btn">Upload Video / Highlight</button>
          </div>
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:7px;">
            <label style="font-size:11.5px;color:#94A3B8;">Voice Mic (<strong id="v51MicVal">100%</strong>)<input id="v51MicRange" type="range" min="0" max="200" value="100" style="width:100%;"/></label>
            <label style="font-size:11.5px;color:#94A3B8;">Game Audio (<strong id="v51GameVal">100%</strong>)<input id="v51GameRange" type="range" min="0" max="150" value="100" style="width:100%;"/></label>
          </div>
        </div>

        <div>
          <div id="v51MonitorSlot"></div>
          <div class="v51-stage-strip">
            <button type="button" id="v51BtnFlip" class="v51-btn v51-btn-sm">Camera Flip</button>
            <button type="button" id="v51BtnMute" class="v51-btn v51-btn-sm">Mute Audio</button>
            <button type="button" id="v51BtnAspect" class="v51-btn v51-btn-sm">16:9 / 9:16</button>
            <button type="button" id="v51BtnDrag" class="v51-btn v51-btn-sm">Drag: OFF</button>
            <button type="button" id="v51BtnFs" class="v51-btn v51-btn-sm">Fullscreen</button>
          </div>
          <div class="v51-panel" style="margin-top:8px;">
            <div class="v51-panel-title"><span>Scoreboard &amp; Overlays</span><div style="display:flex;gap:5px;"><button type="button" id="v51BtnWin" class="v51-btn v51-btn-sm">Winner</button><button type="button" id="v51BtnSync" class="v51-btn v51-btn-primary v51-btn-sm">Sync Live</button></div></div>
            <div class="v51-score-board">
              <div class="v51-team-box"><input id="v51TeamA" class="v51-input" style="padding:6px 8px;font-size:12px;" value="TEAM ALPHA"/><div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;"><button type="button" id="v51ScAM" class="v51-btn v51-btn-sm">-</button><strong id="v51ScAV" style="font-size:20px;color:#38BDF8;">0</strong><button type="button" id="v51ScAP" class="v51-btn v51-btn-primary v51-btn-sm">+</button></div></div>
              <div class="v51-team-box red"><input id="v51TeamB" class="v51-input" style="padding:6px 8px;font-size:12px;" value="TEAM OMEGA"/><div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;"><button type="button" id="v51ScBM" class="v51-btn v51-btn-sm">-</button><strong id="v51ScBV" style="font-size:20px;color:#FB7185;">0</strong><button type="button" id="v51ScBP" class="v51-btn v51-btn-danger v51-btn-sm">+</button></div></div>
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;"><input id="v51TickInp" class="v51-input" style="padding:7px 10px;font-size:12px;" placeholder="Live scrolling ticker..."/><button type="button" id="v51TickBtn" class="v51-btn v51-btn-sm">Update Ticker</button></div>
          </div>
        </div>

        <div class="v51-panel v51-chat-wrap">
          <div class="v51-panel-title"><span>Live Chat &amp; Gifts</span><span class="v51-pill">MOD READY</span></div>
          <div id="v51ChatPin" style="padding:7px 9px;border-radius:9px;margin-bottom:7px;background:rgba(37,99,235,0.18);font-size:11.5px;">Pinned: Welcome to TIVO STUDIO!</div>
          <div id="v51ChatGift" style="display:none;padding:8px 10px;border-radius:10px;margin-bottom:7px;background:rgba(250,204,21,0.14);font-size:12px;color:#FEF08A;font-weight:800;"></div>
          <div id="v51ChatFeed" class="v51-chat-feed"><div style="color:#64748B;text-align:center;padding:24px 8px;">Live လွှင့်နေစဉ် Viewer မှတ်ချက်နှင့် Gift များ ဤနေရာတွင် ချက်ချင်းပေါ်ပါမည်။</div></div>
          <form id="v51ChatForm" style="display:flex;gap:6px;margin-top:8px;"><input id="v51ChatInp" class="v51-input" style="padding:8px 10px;font-size:12.5px;" placeholder="Message viewers..."/><button type="submit" class="v51-btn v51-btn-primary v51-btn-sm">SEND</button></form>
        </div>
      </div>

      <div class="v51-bottom-bar">
        <div class="v51-q-group">${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="v51-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="v51BtnVid" class="v51-btn v51-btn-sm">Video &amp; Followers</button>
          <button type="button" id="v51BtnEx" class="v51-btn v51-btn-gold v51-btn-sm">ဝင်ငွေလဲ &amp; ဘဏ်ထုတ်</button>
          <button type="button" id="v51BtnBm" class="v51-btn v51-btn-primary v51-btn-sm">Blue Mark</button>
          <button type="button" id="v51BtnGoLive" class="v51-btn v51-btn-danger">GO LIVE</button>
        </div>
      </div>`;

    monitor.parentNode.insertBefore(shell, monitor);
    shell.querySelector('#v51MonitorSlot').appendChild(monitor);

    shell.querySelector('#v51ShopLinkPill').onclick = openLinkShopModal;
    shell.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ); shell.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b)); document.getElementById('v51SpecLbl').textContent = `${PRESETS[activeQ].label} • Loss: 0.0%`; V.toast(`Quality: ${activeQ}`); }; });
    shell.querySelector('#v51SrcCam').onclick = () => { if (!clickIf(['#stStartCamBtn', '#stCamBtn', '#stToggleCamBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v51SrcScreen').onclick = () => { if (!clickIf(['#stStartScreenBtn', '#stScreenBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v51SrcDual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    shell.querySelector('#v51SrcVid').onclick = () => openCreatorHubModal('videos');
    shell.querySelector('#v51BtnFlip').onclick = () => { if (!clickIf(['#stFlipCamBtn', '#stSwitchCamBtn'])) V.toast('ကင်မရာဖွင့်ပြီးမှ လှည့်နိုင်ပါမည်'); };
    shell.querySelector('#v51BtnAspect').onclick = () => { if (!clickIf(['#stAspectToggleBtn', '#stAspectBtn'])) V.toast('Aspect Ratio ချိန်ညှိပြီး'); };
    shell.querySelector('#v51BtnMute').onclick = () => { audioMuted = !audioMuted; shell.querySelector('#v51BtnMute').textContent = audioMuted ? 'Unmute Audio' : 'Mute Audio'; shell.querySelector('#v51BtnMute').classList.toggle('v51-btn-danger', audioMuted); const mc = document.getElementById('stMicToggle') || document.getElementById('stMicChk'); if (mc) { mc.checked = !audioMuted; mc.dispatchEvent(new Event('change')); } };
    shell.querySelector('#v51BtnDrag').onclick = () => { const on = document.body.classList.toggle('v51-drag-on'); shell.querySelector('#v51BtnDrag').textContent = on ? 'Drag: ON' : 'Drag: OFF'; shell.querySelector('#v51BtnDrag').classList.toggle('v51-btn-success', on); V.toast(on ? 'Canvas Overlay ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ အပေါ်/အောက် ပုံမှန်ဆွဲနိုင်ပါပြီ'); };
    shell.querySelector('#v51BtnFs').onclick = () => { if (!document.fullscreenElement) monitor.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); };
    shell.querySelector('#v51MicRange').oninput = (e) => { document.getElementById('v51MicVal').textContent = `${e.target.value}%`; const o = document.getElementById('stMicGain') || document.getElementById('stMicGainSlider'); if (o) { o.value = String(Number(e.target.value) / 100); o.dispatchEvent(new Event('input')); } };
    shell.querySelector('#v51GameRange').oninput = (e) => { document.getElementById('v51GameVal').textContent = `${e.target.value}%`; const o = document.getElementById('stGameGain') || document.getElementById('stIntGainSlider'); if (o) { o.value = String(Number(e.target.value) / 100); o.dispatchEvent(new Event('input')); } };

    const syncSc = () => { document.getElementById('v51ScAV').textContent = String(scoreA); document.getElementById('v51ScBV').textContent = String(scoreB); const nA = document.getElementById('stTeamAName'), nB = document.getElementById('stTeamBName'); if (nA) nA.value = document.getElementById('v51TeamA').value; if (nB) nB.value = document.getElementById('v51TeamB').value; };
    shell.querySelector('#v51ScAP').onclick = () => { scoreA += 1; syncSc(); clickIf(['#stTeamAPlus', '#stScAPlus']); };
    shell.querySelector('#v51ScAM').onclick = () => { scoreA = Math.max(0, scoreA - 1); syncSc(); clickIf(['#stTeamAMinus', '#stScAMinus']); };
    shell.querySelector('#v51ScBP').onclick = () => { scoreB += 1; syncSc(); clickIf(['#stTeamBPlus', '#stScBPlus']); };
    shell.querySelector('#v51ScBM').onclick = () => { scoreB = Math.max(0, scoreB - 1); syncSc(); clickIf(['#stTeamBMinus', '#stScBMinus']); };
    shell.querySelector('#v51BtnWin').onclick = () => { winnerOn = !winnerOn; shell.querySelector('#v51BtnWin').classList.toggle('v51-btn-gold', winnerOn); clickIf([scoreA >= scoreB ? '#stWinABtn' : '#stWinBBtn']); };
    shell.querySelector('#v51TickBtn').onclick = () => { const ot = document.getElementById('stTickerInput') || document.getElementById('stTickerInp'); if (ot) ot.value = shell.querySelector('#v51TickInp').value.trim(); clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn']); V.toast('Ticker Updated'); };
    shell.querySelector('#v51BtnSync').onclick = () => { syncSc(); clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn']); V.toast('Live Sync ပြီးပါပြီ'); };
    shell.querySelector('#v51BtnVid').onclick = () => openCreatorHubModal('videos');
    shell.querySelector('#v51BtnEx').onclick = () => openCreatorHubModal('exchange');
    shell.querySelector('#v51BtnBm').onclick = () => V.openBlueMarkWizard();
    shell.querySelector('#v51ApkBtn')?.addEventListener('click', () => V.openPlayStoreInstallSheet({ title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB', appIconUrl: '/assets/images/studio-logo.png?v=510', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)' }));

    const goBtn = shell.querySelector('#v51BtnGoLive');
    goBtn.onclick = () => {
      if (!isLive) {
        if (finData?.permissions?.requireLinkedShopForLive !== false && !finData?.linkedShopAccount) {
          V.toast('Live လွှင့်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ထားရန် လိုအပ်ပါသည်', false);
          return openLinkShopModal();
        }
        isLive = true; liveSec = 0; goBtn.textContent = 'END STREAM';
        const p = document.getElementById('v51LivePill'); p.classList.add('onair');
        clearInterval(liveTimer); liveTimer = setInterval(() => { liveSec += 1; p.textContent = `LIVE • ${fmtHMS(liveSec)}`; }, 1000);
        clickIf(['#stGoLiveBtn', '#stStartLiveBtn']);
      } else {
        isLive = false; clearInterval(liveTimer); goBtn.textContent = 'GO LIVE';
        const p = document.getElementById('v51LivePill'); p.classList.remove('onair'); p.textContent = 'STANDBY • 00:00:00';
        clickIf(['#stStopLiveBtn', '#stEndLiveBtn']);
      }
    };

    shell.querySelector('#v51ChatForm').onsubmit = (e) => {
      e.preventDefault(); const inp = shell.querySelector('#v51ChatInp'), val = inp.value.trim(); if (!val) return; inp.value = '';
      const oi = document.getElementById('stCmInput') || document.getElementById('stChatInput'), of = document.getElementById('stCmForm') || document.getElementById('stChatForm');
      if (oi && of) { oi.value = val; of.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
    };
    if (typeof io === 'function') {
      try {
        const s = io();
        s.on('live:room-new-comment', (c) => {
          if (!c) return; const f = document.getElementById('v51ChatFeed'); if (!f) return;
          if (f.children.length === 1 && !f.firstElementChild.dataset.msg) f.innerHTML = '';
          const r = document.createElement('div'); r.dataset.msg = '1'; r.style.cssText = 'padding:7px 9px;border-radius:9px;background:#13203A;display:flex;justify-content:space-between;gap:6px;';
          r.innerHTML = `<span><strong style="color:${c.isHost ? '#38BDF8' : '#FACC15'};">${V.esc(c.name)}:</strong> ${V.esc(c.text)}</span><span style="display:flex;gap:4px;"><button type="button" class="v51-btn v51-btn-sm v51-mpin" style="min-height:22px;padding:1px 6px;font-size:10px;">PIN</button><button type="button" class="v51-btn v51-btn-danger v51-btn-sm v51-mban" style="min-height:22px;padding:1px 6px;font-size:10px;">BAN</button></span>`;
          r.querySelector('.v51-mpin').onclick = () => { document.getElementById('v51ChatPin').textContent = `Pinned: ${c.name}: ${c.text}`; };
          r.querySelector('.v51-mban').onclick = async () => { if (!c.userId || c.userId === 'guest') return; await fetch(V.api('/api/v51/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: c.userId, userName: c.name }) }); V.toast(`${c.name} ကို Block ပြီးပါပြီ`); };
          f.appendChild(r); f.scrollTop = f.scrollHeight;
        });
        s.on('live:room-gift', (g) => {
          if (!g) return;
          const gb = document.getElementById('v51ChatGift'); if (gb) { gb.style.display = 'block'; gb.textContent = `${g.senderName} sent ${g.giftName} (+${Number(g.amountMmk || 0).toLocaleString()} MMK)`; }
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
