(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const S = window.TIVO_SUITE;
  if (!S) return;
  const { api, esc, toast, getStudioToken, getShopToken, authHdr, speakGiftVoice } = S;

  const PRESETS = {
    '480p':    { label: '480p  1.2 Mbps',    fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p  2.5 Mbps',    fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p  4.5 Mbps',   fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60  6.0 Mbps', fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '1080p60';
  let meData = null, micMuted = false, camMirrored = false, liveSec = 0, liveTick = null, giftPopTimer = null;
  const activeAudioTracks = new Set();

  if (navigator.mediaDevices?.getUserMedia) {
    const origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await origGum(constraints);
      stream.getAudioTracks().forEach((tr) => { tr.enabled = !micMuted; activeAudioTracks.add(tr); });
      return stream;
    };
  }

  const origOffer = RTCPeerConnection.prototype.createOffer;
  RTCPeerConnection.prototype.createOffer = async function (...args) {
    try {
      const q = PRESETS[activeQ] || PRESETS['1080p60'];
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

  const fmtHMS = (s) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');

  function enforceActiveTab(tabName) {
    const screens = Array.from(document.querySelectorAll('.st-screen'));
    const targetId = tabName ? `stScreen-${tabName}` : null;
    let active = targetId ? document.getElementById(targetId) : screens.find((s) => s.classList.contains('active'));
    if (!active && screens.length) active = document.getElementById('stScreen-broadcast') || screens[0];
    screens.forEach((s) => {
      const on = s === active;
      s.classList.toggle('active', on);
      if (on) s.style.removeProperty('display'); else s.style.setProperty('display', 'none', 'important');
    });
    const activeKey = active ? active.id.replace('stScreen-', '') : 'broadcast';
    document.body.classList.toggle('ts-studio-subtab', activeKey !== 'broadcast');
    document.querySelectorAll('.st-bottom-nav [data-st-nav], .st-pc-nav [data-st-nav]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-st-nav') === activeKey);
    });
  }

  function paintStudioData() {
    if (!meData) return;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    const amtTxt = `${Number(meData.wallet?.availableMmk || 0).toLocaleString()} MMK`;
    const shopTxt = meData.linkedShop ? `SHOP: ${meData.linkedShop.userId}` : 'Link SHOP';
    const shopCls = `st-chip ${meData.linkedShop ? 'shop-ok' : 'shop-no'}`;

    ['tsGiftBal', 'tsPcGiftBal'].forEach((id) => set(id, amtTxt));
    ['tsShopPill', 'tsPcShopPill'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.textContent = shopTxt; el.className = id === 'tsPcShopPill' ? `${shopCls} st-pc-only-pill` : `${shopCls} st-mob-only`; }
    });

    set('tsStatHearts',    meData.stats?.videoHearts || 0);
    const stIdEl = document.getElementById('stProfIdLbl') || document.getElementById('stProfId')
      || Array.from(document.querySelectorAll('#stScreen-profile span, #stScreen-profile small, #stScreen-profile div')).find((el) => el.children.length === 0 && /ST-\d{5,}/i.test(el.textContent || ''));
    if (stIdEl && meData.studioId) S.attachIdCopyButton(stIdEl, meData.studioId);
    const stAvBox = document.querySelector('#stProfAvatarImg, #stScreen-profile img[id*="Av"]')?.parentElement || document.querySelector('.st-prof-av-box');
    if (stAvBox) S.attachAvatarCameraBadge(stAvBox);
    set('tsStatFollowers', meData.stats?.followers || 0);
    set('tsStatFollowing', meData.stats?.following || 0);
    set('tsStatVideos',    meData.stats?.videos || 0);
    set('stProfNameLbl',   meData.channelName || 'TIVO Creator');
    set('stProfUidPill',   meData.studioId || 'ST-000000');
    const isMy = S.getLang() === 'my';
    set('stProfEmailLbl',  meData.linkedShop ? (isMy ? `ချိတ်ဆက်ပြီး: ${meData.linkedShop.userId}` : `Linked: ${meData.linkedShop.userId}`) : (isMy ? 'TIVO SHOP မချိတ်ဆက်ရသေးပါ' : 'Not linked to TIVO SHOP'));
    set('tsProfLkSub',     meData.linkedShop ? (isMy ? `ချိတ်ဆက်ပြီး: ${meData.linkedShop.userId}` : `Connected: ${meData.linkedShop.userId}`) : (isMy ? 'TIVO SHOP အကောင့် ချိတ်ဆက်ရန်' : 'Link your TIVO SHOP account'));
    set('tsProfExSub',     isMy ? `${amtTxt} • Wallet မှ KBZPay / WavePay သို့` : `${amtTxt} • Wallet to KBZPay / WavePay`);

    const tick = document.getElementById('stProfBlueTick');
    if (tick) tick.classList.toggle('hidden', !meData.verified);
    const bmBan = document.getElementById('tsBmBanner');
    if (bmBan && (meData.verified || meData.blueMarkPending)) bmBan.style.display = 'none';
    
    // Clean Clickable Bottom Row -> Opens Dedicated Logged-in Devices Screen!
    const profWrap = document.querySelector('#stScreen-profile .st-prof-wrap');
    if (profWrap) {
      let devBtn = document.getElementById('tsStudioBottomDevices');
      if (!devBtn) {
        devBtn = document.createElement('button');
        devBtn.type = 'button';
        devBtn.id = 'tsStudioBottomDevices';
        devBtn.className = 'ts-dev-row-btn';
        profWrap.appendChild(devBtn);
      }
      const devs = meData.devices || [];
      const cnt = meData.activeDeviceCount || devs.length;
      devBtn.innerHTML = `<span class="ts-ico-box ${meData.twoDeviceWarning ? 'red' : 'green'}"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg></span>
        <span style="flex:1;min-width:0;">
          <strong style="display:block;font-size:13.5px;color:#FFFFFF;">${esc(S.tr('devicesTitle'))}</strong>
          <small style="display:block;font-size:11.5px;color:${meData.twoDeviceWarning ? '#FCA5A5' : '#94A3B8'};margin-top:2px;">${esc(meData.twoDeviceWarning ? S.tr('devicesSubWarn') : S.tr('devicesSubOk'))}</small>
        </span>
        <span class="ts-pill ${meData.twoDeviceWarning ? 'ts-pill-red' : 'ts-pill-green'}">${cnt}</span>
        <span style="color:#64748B;font-size:18px;font-weight:800;">›</span>`;
      devBtn.onclick = () => S.openDevicesModal(devs, Boolean(meData.twoDeviceWarning), () => refreshStudioMe());
    }

    const bmGold = document.getElementById('tsBmGoldPill');
    if (bmGold) {
      if (meData.verified) { bmGold.className = 'ts-pill ts-pill-green'; bmGold.textContent = 'Verified'; }
      else if (meData.blueMarkPending) { bmGold.className = 'ts-pill ts-pill-gold'; bmGold.textContent = 'စစ်ဆေးနေဆဲ'; }
      else { bmGold.className = 'ts-gold-free-pill'; bmGold.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L12 14.3 7 17.2l1.2-5.6L4 7.8l5.6-.6L12 2z"/></svg><span>1 လ အခမဲ့</span>'; }
    }
    const bmRowSub = document.getElementById('tsBmRowSub');
    if (bmRowSub) bmRowSub.textContent = meData.verified ? 'တရားဝင် Blue Mark သက်တမ်းရှိနေပါသည် ✓' : (meData.blueMarkPending ? 'Blue Mark လျှောက်လွှာ စစ်ဆေးနေဆဲဖြစ်ပါသည်' : '1-Month Free Trial • Face Scan');
  }

  async function refreshStudioMe() {
    if (!getStudioToken()) return;
    try {
      const d = await (await fetch(api('/api/suite/studio/me'), { headers: authHdr(), cache: 'no-store' })).json();
      if (d?.ok) {
        meData = d;
        paintStudioData();
        if (d.hasPassword === false && sessionStorage.getItem('ts_pw_prompted_studio') !== '1') {
          sessionStorage.setItem('ts_pw_prompted_studio', '1');
          setTimeout(() => S.openSetPasswordModal({ required: false, onDone: refreshStudioMe }), 1000);
        }
      }
    } catch (_) {}
  }

  function showStageGiftAlert(g) {
    if (!g) return;
    const amt = `+${Number(g.amountMmk || 0).toLocaleString()} MMK`;
    const bar = document.getElementById('tsGiftAlertBar');
    if (bar) {
      bar.style.display = 'block';
      bar.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span>${esc(g.giftName)} (${esc(g.senderName)})</span><strong>${amt}</strong></div>${g.message ? `<div style="font-size:11.5px;color:#FEF9C3;margin-top:3px;">"${esc(g.message)}"</div>` : ''}`;
    }
    const pop = document.getElementById('stStageGiftPop');
    if (pop) {
      pop.innerHTML = `<img src="${esc(g.senderAvatar || '/assets/images/tivo-logo.png')}" alt=""/>
        <div style="min-width:0;flex:1;">
          <strong style="display:block;font-size:13px;color:#FACC15;">${esc(g.senderName)} → ${esc(g.giftName)}</strong>
          <div style="font-size:12px;color:#F8FAFC;">${g.message ? esc(g.message) : amt}</div>
        </div>`;
      pop.classList.add('show');
      clearTimeout(giftPopTimer);
      giftPopTimer = setTimeout(() => pop.classList.remove('show'), Math.max(4500, Number(g.durationSec || 6) * 1000));
    }
    speakGiftVoice(g.ttsText);
  }

  // Decorate viewer chat lines with PIN & BAN buttons (matching Mockup 1 & 2!)
  function enhanceChatLines() {
    const feed = document.getElementById('stInlineCmFeed');
    if (!feed) return;
    Array.from(feed.children).forEach((row) => {
      if (row.dataset.tsWired || !row.textContent.trim() || row.textContent.includes('Live စတင်လိုက်သည်နှင့်')) return;
      row.dataset.tsWired = '1';
      row.classList.add('st-chat-line');
      const txt = row.textContent.trim();
      const actorId = row.getAttribute('data-uid') || txt.split(':')[0]?.trim() || '';
      const acts = document.createElement('span');
      acts.className = 'st-chat-acts';
      acts.innerHTML = `<button type="button" class="st-chat-act-btn pin">PIN</button><button type="button" class="st-chat-act-btn ban">BAN</button>`;
      acts.querySelector('.pin').onclick = () => {
        const pb = document.getElementById('tsPinBox');
        if (pb) pb.textContent = `Pinned: ${txt}`;
        toast('မှတ်ချက်ကို ထိပ်ဆုံးတွင် Pin တင်ပြီးပါပြီ');
      };
      acts.querySelector('.ban').onclick = async () => {
        if (!actorId) return;
        const r = await (await fetch(api('/api/suite/studio/block-viewer'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ userId: actorId, userName: actorId }) })).json();
        if (r.ok) { toast(`${actorId} ကို Live ခန်းမှ Block လုပ်ပြီးပါပြီ`); refreshStudioMe(); }
      };
      row.appendChild(acts);
    });
  }

  function openLinkShopModal() {
    document.getElementById('tsLinkModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsLinkModal'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box" style="max-width:440px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO SHOP အကောင့် ချိတ်ဆက်ရန်</strong>
        <button type="button" id="tsLkX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <div class="ts-card" style="font-size:12.5px;color:#CBD5E1;line-height:1.55;">
        TIVO SHOP အသုံးပြုသူများ သင့်တိုက်ရိုက်ထုတ်လွှင့်မှုကို မြင်တွေ့နိုင်ရန်နှင့် လက်ဆောင်ဝင်ငွေများကို ဘဏ်သို့ထုတ်ယူနိုင်ရန် TIVO SHOP အကောင့် (TV-ID သို့မဟုတ် Gmail) ကို ချိတ်ဆက်ပါ။
      </div>
      <label class="ts-lbl">TIVO SHOP TV-ID သို့မဟုတ် Gmail *</label>
      <input id="tsLkInp" class="ts-input" placeholder="TIVO SHOP အကောင့် ID သို့မဟုတ် Gmail"/>
      <button type="button" id="tsLkGo" class="ts-btn ts-btn-primary ts-btn-block" style="margin-top:12px;">TIVO SHOP နှင့် ချိတ်ဆက်မည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsLkX').onclick = () => ov.remove();
    ov.querySelector('#tsLkGo').onclick = async () => {
      const val = ov.querySelector('#tsLkInp').value.trim();
      const r = await (await fetch(api('/api/suite/studio/link-shop'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ shopIdentifier: val }) })).json();
      if (r.ok) { toast(r.message || 'ချိတ်ဆက်ပြီးပါပြီ'); ov.remove(); refreshStudioMe(); }
      else toast(r.error || 'မအောင်မြင်ပါ', false);
    };
  }

  async function openCreatorHub(initialTab = 'exchange') {
    await refreshStudioMe();
    const w = meData?.wallet || { availableMmk: 0, totalGiftMmk: 0 };
    const shop = meData?.linkedShop || null;
    const cfg = meData?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const stg = meData?.settings || { giftExchangeRatePercent: 90, withdrawMinMmk: 10000, withdrawFeePercent: 5 };
    let tab = initialTab, vidB64 = '', thB64 = '';

    document.getElementById('tsHubModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'tsHubModal'; ov.className = 'ts-modal-ov';
    ov.innerHTML = `<div class="ts-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO STUDIO Creator Tools</strong>
        <button type="button" id="tsHbX" class="ts-btn ts-btn-sm">✕</button>
      </div>
      <div class="ts-tabs">
        <button type="button" class="ts-tab ${tab === 'exchange' ? 'active' : ''}" data-ht="exchange">လက်ဆောင်လဲ</button>
        <button type="button" class="ts-tab ${tab === 'withdraw' ? 'active' : ''}" data-ht="withdraw">ဘဏ်ထုတ်</button>
        <button type="button" class="ts-tab ${tab === 'videos' ? 'active' : ''}" data-ht="videos">ဗီဒီယို</button>
        <button type="button" class="ts-tab ${tab === 'followers' ? 'active' : ''}" data-ht="followers">Followers</button>
        <button type="button" class="ts-tab ${tab === 'tools' ? 'active' : ''}" data-ht="tools">စိန်ID / Block</button>
      </div>
      <div id="tsHbBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#tsHbX').onclick = () => ov.remove();

    const draw = async () => {
      const b = ov.querySelector('#tsHbBody');
      if (tab === 'exchange') {
        b.innerHTML = `<div class="ts-card" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:11px;">လက်ဆောင်လက်ကျန်</small><strong style="display:block;color:#FACC15;font-size:16px;">${Number(w.availableMmk).toLocaleString()} MMK</strong></div>
          <div><small style="color:#94A3B8;font-size:11px;">TIVO SHOP Wallet</small><strong style="display:block;color:#6EE7B7;font-size:16px;">${Number(shop?.walletBalanceMmk || 0).toLocaleString()} MMK</strong></div>
        </div>
        ${!shop ? '<div class="ts-card" style="font-size:12px;">TIVO SHOP အကောင့် မချိတ်ဆက်ရသေးပါ။ <button type="button" id="tsNeedLk" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:6px;">အခုချိတ်ဆက်မည်</button></div>' : ''}
        <input id="tsExAmt" type="number" class="ts-input" placeholder="လဲလှယ်မည့် ပမာဏ (MMK)"/>
        <button type="button" id="tsExGo" class="ts-btn ts-btn-primary ts-btn-block" style="margin-top:10px;">TIVO SHOP Wallet သို့ လဲလှယ်မည် (${stg.giftExchangeRatePercent}%)</button>
        ${(meData?.exchanges || []).slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.12);font-size:12px;"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netMmk).toLocaleString()} K</span><strong>${esc(x.status)}</strong></div>`).join('')}`;
        b.querySelector('#tsNeedLk')?.addEventListener('click', openLinkShopModal);
        b.querySelector('#tsExGo').onclick = async () => {
          const r = await (await fetch(api('/api/suite/studio/exchange'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#tsExAmt').value || 0) }) })).json();
          if (r.ok) { toast(r.message || 'လဲလှယ်ပြီးပါပြီ'); openCreatorHub('exchange'); } else toast(r.error || 'မအောင်မြင်ပါ', false);
        };
      } else if (tab === 'withdraw') {
        let selBk = 'KBZPay';
        const feeP = Number(stg.withdrawFeePercent || 5);
        b.innerHTML = `<div class="ts-card" style="font-size:12px;color:#CBD5E1;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div><strong style="display:block;color:#FFFFFF;">TIVO SHOP Wallet: ${Number(shop?.walletBalanceMmk || 0).toLocaleString()} MMK</strong><small style="color:#94A3B8;">အနည်းဆုံး ${Number(stg.withdrawMinMmk).toLocaleString()} K • ဝန်ဆောင်ခ ${feeP}%</small></div>
            <span class="ts-pill ts-pill-green">ဘဏ်ထုတ်</span>
          </div>
          <label class="ts-lbl">လက်ခံမည့် ဘဏ်ရွေးချယ်ပါ *</label>
          ${S.renderBankPicker(selBk, 'tsStWdBanks')}
          <div class="ts-amt-chips">
            ${[10000, 30000, 50000, 100000].map((v) => `<button type="button" class="ts-amt-chip" data-amt="${v}">${v.toLocaleString()} K</button>`).join('')}
          </div>
          <input id="tsWdA" type="number" class="ts-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
          <div class="ts-fee-box">
            <div><small>ထုတ်ယူငွေ</small><strong id="stFeeG">0 K</strong></div>
            <div><small>ဝန်ဆောင်ခ (${feeP}%)</small><strong id="stFeeC" style="color:#FBBF24;">0 K</strong></div>
            <div class="net"><small>ရရှိမည့်ငွေ</small><strong id="stFeeN">0 K</strong></div>
          </div>
          <input id="tsWdN" class="ts-input" style="margin-top:6px;" placeholder="ဘဏ်အကောင့်ပိုင်ရှင် အမည် *"/>
          <input id="tsWdNo" class="ts-input" style="margin-top:6px;" placeholder="ဖုန်း / ဘဏ်အကောင့်နံပါတ် *"/>
          <button type="button" id="tsWdGo" class="ts-btn ts-btn-success ts-btn-block" style="margin-top:10px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
          ${(meData?.withdrawals || []).slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(148,163,184,0.12);font-size:12px;"><span><strong>${esc(x.bankName)}</strong> (${esc(x.accountNumber)}) — ${Number(x.netMmk).toLocaleString()} K</span>${S.statusBadge(x.status)}</div>`).join('')}`;
        S.wireBankPicker(b, 'tsStWdBanks', (bk) => { selBk = bk; });
        const aInp = b.querySelector('#tsWdA');
        const updF = () => {
          const a = Math.max(0, Number(aInp.value || 0));
          const cut = Math.round(a * (feeP / 100));
          b.querySelector('#stFeeG').textContent = `${a.toLocaleString()} K`;
          b.querySelector('#stFeeC').textContent = `${cut.toLocaleString()} K`;
          b.querySelector('#stFeeN').textContent = `${Math.max(0, a - cut).toLocaleString()} K`;
        };
        aInp.addEventListener('input', updF);
        b.querySelectorAll('.ts-amt-chip').forEach((ch) => { ch.onclick = () => { aInp.value = ch.dataset.amt; updF(); }; });
        b.querySelector('#tsWdGo').onclick = async () => {
          const r = await (await fetch(api('/api/suite/studio/withdraw'), {
            method: 'POST', headers: authHdr(), body: JSON.stringify({
              amountMmk: Number(aInp.value || 0),
              bankName: selBk,
              accountName: b.querySelector('#tsWdN').value.trim(),
              accountNumber: b.querySelector('#tsWdNo').value.trim(),
            }),
          })).json();
          toast(r.ok ? r.message : (r.error || 'မအောင်မြင်ပါ'), r.ok ? 'success' : 'error');
          if (r.ok) { await refreshStudioMe(); draw(); }
        };
      }
      if (tab === 'videos') {
        b.innerHTML = `<select id="tsVk" class="ts-select"><option value="highlight">Live Highlight</option><option value="video">YouTube Style Video</option></select>
          <label class="ts-lbl">ခေါင်းစဉ် *</label><input id="tsVt" class="ts-input" placeholder="ဗီဒီယို ခေါင်းစဉ်"/>
          <label class="ts-lbl">ဂိမ်း</label><input id="tsVg" class="ts-input" value="MLBB"/>
          <label class="ts-lbl">ဗီဒီယိုဖိုင် (MP4/WebM) *</label><input id="tsVf" type="file" accept="video/mp4,video/webm" class="ts-input"/>
          <label class="ts-lbl">Thumbnail ပုံ (Optional)</label><input id="tsVth" type="file" accept="image/*" class="ts-input"/>
          <button type="button" id="tsVup" class="ts-btn ts-btn-primary ts-btn-block" style="margin-top:10px;">YouTube ပုံစံ Highlight တင်မည်</button>
          <div id="tsMyVids" style="margin-top:10px;font-size:12px;"></div>`;
        b.querySelector('#tsVf').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { vidB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#tsVth').onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { thB64 = String(r.result || ''); }; r.readAsDataURL(f); };
        b.querySelector('#tsVup').onclick = async () => {
          const btn = b.querySelector('#tsVup'); btn.disabled = true; btn.textContent = 'တင်နေသည်...';
          try {
            const r = await (await fetch(api('/api/suite/studio/videos'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ kind: b.querySelector('#tsVk').value, title: b.querySelector('#tsVt').value.trim(), game: b.querySelector('#tsVg').value.trim(), videoBase64: vidB64, thumbBase64: thB64 }) })).json();
            if (r.ok) { toast('Highlight တင်ပြီးပါပြီ (TIVO SHOP တွင် YouTube ပုံစံ ပေါ်ပါမည်)'); vidB64 = ''; thB64 = ''; refreshStudioMe(); draw(); }
            else toast(r.error || 'မအောင်မြင်ပါ', false);
          } finally { btn.disabled = false; btn.textContent = 'YouTube ပုံစံ Highlight တင်မည်'; }
        };
        const vd = await (await fetch(api('/api/suite/videos'), { headers: authHdr(), cache: 'no-store' })).json();
        const mine = (vd?.videos || []).filter((v) => v.studioId === meData?.studioId);
        b.querySelector('#tsMyVids').innerHTML = mine.length ? `<strong>တင်ထားသော ဗီဒီယိုများ (${mine.length})</strong>` + mine.map((v) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(148,163,184,0.12);"><span>${esc(v.title)} • ${v.views} views • ${v.likesCount} likes</span><button type="button" class="ts-btn ts-btn-danger ts-btn-sm ts-vdel" data-id="${esc(v.id)}">ဖျက်</button></div>`).join('') : '';
        b.querySelectorAll('.ts-vdel').forEach((db) => { db.onclick = async () => { await fetch(api(`/api/suite/studio/videos/${encodeURIComponent(db.dataset.id)}`), { method: 'DELETE', headers: authHdr() }); toast('ဖျက်ပြီးပါပြီ'); refreshStudioMe(); draw(); }; });
      } else if (tab === 'followers') {
        const list = meData?.followersList || [];
        b.innerHTML = `<div class="ts-card" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:10.5px;">Likes</small><strong style="display:block;color:#FB7185;">${meData?.stats?.videoHearts || 0}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">စောင့်ကြည့်သူ</small><strong style="display:block;color:#38BDF8;">${meData?.stats?.followers || 0}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">စောင့်ကြည့်နေ</small><strong style="display:block;color:#6EE7B7;">${meData?.stats?.following || 0}</strong></div>
          <div><small style="color:#94A3B8;font-size:10.5px;">Videos</small><strong style="display:block;color:#FACC15;">${meData?.stats?.videos || 0}</strong></div>
        </div>
        ${list.length ? list.map((f) => `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px;margin-bottom:6px;border-radius:10px;background:#070C17;"><div style="display:flex;align-items:center;gap:8px;"><img src="${esc(f.followerAvatar || '/assets/images/tivo-logo.png')}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" alt=""/><div><strong style="font-size:12.5px;display:block;">${esc(f.followerName)}</strong><small style="font-size:11px;color:#94A3B8;">${esc(f.followerId)}</small></div></div><button type="button" class="ts-btn ts-btn-sm ${f.followedBack ? 'ts-btn-success' : 'ts-btn-primary'} ts-fb" data-id="${esc(f.followerId)}">${f.followedBack ? 'Followed Back' : 'Follow Back'}</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">စောင့်ကြည့်သူ မရှိသေးပါ။</div>'}`;
        b.querySelectorAll('.ts-fb').forEach((fb) => { fb.onclick = async () => { const r = await (await fetch(api('/api/suite/follow'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ targetId: fb.dataset.id }) })).json(); if (r.ok) { toast(r.following ? 'ပြန်လည် Follow လုပ်ပြီးပါပြီ' : 'Unfollowed'); openCreatorHub('followers'); } }; });
      } else {
        const blk = meData?.blockedViewers || [];
        b.innerHTML = `<div class="ts-card">
          <strong style="font-size:13px;color:#38BDF8;">စိန် / UC လက်ဆောင် Game ID (ထည့်ထားမှသာ ကြည့်ရှုသူဘက်၌ စိန်ပေးစနစ်ပေါ်မည်)</strong>
          <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin:8px 0;cursor:pointer;"><input type="checkbox" id="tsGgOn" ${cfg.acceptGameGifts ? 'checked' : ''} style="width:17px;height:17px;"/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="tsGgGm" class="ts-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>MLBB</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire</option></select>
          <div class="ts-grid-2" style="margin-top:6px;"><input id="tsGgId" class="ts-input" value="${esc(cfg.gameId || '')}" placeholder="Game ID *"/><input id="tsGgSv" class="ts-input" value="${esc(cfg.serverId || '')}" placeholder="Server ID (MLBB)"/></div>
          <button type="button" id="tsGgSvBtn" class="ts-btn ts-btn-primary ts-btn-sm" style="margin-top:8px;">Game ID သိမ်းဆည်းမည်</button>
        </div>
        <div class="ts-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:13px;color:#FCA5A5;">Block ထားသော အကောင့်စာရင်း (${blk.length})</strong>
            <button type="button" id="tsRptViewer" class="ts-btn ts-btn-danger ts-btn-sm">အကောင့် တိုင်ကြားမည်</button>
          </div>
          <div style="display:flex;gap:6px;margin-bottom:8px;"><input id="tsBlkInp" class="ts-input" placeholder="Block လုပ်မည့် အကောင့် ID"/><button type="button" id="tsBlkBtn" class="ts-btn ts-btn-danger ts-btn-sm">Block</button></div>
          ${blk.length ? blk.map((x) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-top:1px solid rgba(148,163,184,0.12);font-size:12px;"><span>${esc(x.userName)} (${esc(x.userId)})</span><button type="button" class="ts-btn ts-btn-sm ts-unblk" data-u="${esc(x.userId)}">ပြန်ဖြည်မည်</button></div>`).join('') : '<div style="color:#94A3B8;font-size:12px;">Block ထားသူ မရှိသေးပါ။</div>'}
        </div>`;
        b.querySelector('#tsGgSvBtn').onclick = async () => {
          const gid = b.querySelector('#tsGgId').value.trim(), on = b.querySelector('#tsGgOn').checked;
          if (on && !gid) return toast('စိန်လက်ခံရန် Game ID ထည့်ပါ', false);
          await fetch(api('/api/suite/studio/gift-config'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ acceptGameGifts: on && Boolean(gid), game: b.querySelector('#tsGgGm').value, gameId: gid, serverId: b.querySelector('#tsGgSv').value.trim() }) });
          toast('Game ID သိမ်းဆည်းပြီးပါပြီ');
          refreshStudioMe();
        };
        b.querySelector('#tsRptViewer').onclick = () => S.openReportModal();
        b.querySelector('#tsBlkBtn').onclick = async () => {
          const u = b.querySelector('#tsBlkInp').value.trim(); if (!u) return;
          await fetch(api('/api/suite/studio/block-viewer'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ userId: u }) });
          toast('Block လုပ်ပြီးပါပြီ'); openCreatorHub('tools');
        };
        b.querySelectorAll('.ts-unblk').forEach((ub) => {
          ub.onclick = async () => {
            await fetch(api('/api/suite/studio/block-viewer'), { method: 'POST', headers: authHdr(), body: JSON.stringify({ userId: ub.dataset.u, unblock: true }) });
            toast('Block ပြန်ဖြည်ပြီးပါပြီ'); openCreatorHub('tools');
          };
        });
      }
    };
    ov.querySelectorAll('[data-ht]').forEach((tb) => {
      tb.onclick = () => { tab = tb.dataset.ht; ov.querySelectorAll('[data-ht]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); };
    });
    draw();
  }

  
  // Bulletproof visibility guard: NEVER allow both #stAuthGate and #stAppShell to stay hidden!
  function ensureStudioVisible() {
    const shell = document.getElementById('stAppShell');
    const gate = document.getElementById('stAuthGate');
    const blocked = document.getElementById('stBlockedScreen');
    const p2 = document.getElementById('stPhone2Pane');
    if (shell && shell.style.display === 'block') shell.classList.remove('hidden');
    if (gate && gate.style.display === 'block') gate.classList.remove('hidden');
    const isVis = (el) => el && getComputedStyle(el).display !== 'none';
    if (isVis(shell) || isVis(gate) || isVis(blocked) || isVis(p2)) return;
    if (getStudioToken() && shell) {
      shell.classList.remove('hidden');
      shell.style.display = 'block';
    } else if (gate) {
      gate.classList.remove('hidden');
      gate.style.display = 'block';
    } else if (shell) {
      shell.classList.remove('hidden');
      shell.style.display = 'block';
    }
  }

  
  function applyStudioLanguage() {
    const t = S.tr;
    const setTxt = (sel, txt) => { const el = document.querySelector(sel); if (el && txt) el.textContent = txt; };
    setTxt('#stGoLiveBtn', t('goLive'));
    setTxt('#stStopLiveBtn', t('endStream'));
    document.querySelectorAll('.st-bottom-nav [data-st-nav="broadcast"] span, .st-pc-nav [data-st-nav="broadcast"]').forEach((e) => { e.textContent = t('navLive'); });
    document.querySelectorAll('.st-bottom-nav [data-st-nav="sources"] span, .st-pc-nav [data-st-nav="sources"]').forEach((e) => { e.textContent = t('navSources'); });
    document.querySelectorAll('.st-bottom-nav [data-st-nav="match"] span, .st-pc-nav [data-st-nav="match"]').forEach((e) => { e.textContent = t('navMatch'); });
    document.querySelectorAll('.st-bottom-nav [data-st-nav="profile"] span, .st-pc-nav [data-st-nav="profile"]').forEach((e) => { e.textContent = t('navProfile'); });

    const stats = document.querySelectorAll('#stScreen-profile .st-stat-lbl');
    if (stats.length >= 4) {
      stats[0].textContent = t('statHearts');
      stats[1].textContent = t('statFollowers');
      stats[2].textContent = t('statFollowing');
      stats[3].textContent = t('statVideos');
    }
    const secs = document.querySelectorAll('#stScreen-profile .st-sec-title');
    if (secs[0]) secs[0].textContent = t('stSecTools');
    if (secs[1]) secs[1].textContent = t('stSecAccount');

    const rowMap = [
      ['#tsRowEx', 'stGiftEx', null],
      ['#tsRowVid', 'stVideos', 'stVideosSub'],
      ['#tsRowFol', 'stFollowers', 'stFollowersSub'],
      ['#tsRowLk', 'stLinkShop', null],
      ['#stOpenBlueMarkBtn', 'stBlueMark', null],
      ['#stOpenEditProfBtn', 'stEditProf', 'stEditProfSub'],
      ['#stOpenLangBtn', 'stLang', null],
      ['#tsStudioUpdBtn', 'stUpdate', 'stUpdateSub'],
      ['#tsStudioApkBtn', 'stApk', 'stApkSub'],
      ['#tsStudioAboutBtn', 'stAbout', null],
      ['#tsStudioHelpBtn', 'stHelp', 'stHelpSub'],
      ['#stOpenPwBtn', 'stPw', 'stPwSub'],
      ['#stSignOutBtn', 'stSignOut', 'stSignOutSub'],
    ];
    rowMap.forEach(([sel, kTitle, kSub]) => {
      const row = document.querySelector(sel);
      if (!row) return;
      const stEl = row.querySelector('strong'), smEl = row.querySelector('small');
      if (stEl && kTitle) stEl.textContent = t(kTitle);
      if (smEl && kSub) smEl.textContent = t(kSub);
    });
  }

  
  function openPreLiveStepWizard() {
    S.openStepWizard({
      id: 'tsPreLiveWiz',
      title: 'Live အဆင့်ဆင့် စတင်ရန်',
      skippable: true,
      finishLabel: 'Live စတင်မည်',
      onFinish: () => {
        document.getElementById('stGoLiveBtn')?.click();
      },
      steps: [
        {
          shortLabel: 'ဗီဒီယိုဖွင့်',
          title: 'အဆင့် ၁ — ကင်မရာ သို့မဟုတ် စခရင် ဖွင့်ပါ',
          subtitle: 'ကြည့်ရှုသူများ ကြည်လင်စွာ မြင်နိုင်ရန် ဗီဒီယိုရင်းမြစ် ရွေးပါ',
          icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
          bodyHtml: `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px;">
            <button type="button" id="tsWzCam" class="ts-btn ts-btn-primary">ကင်မရာ ဖွင့်မည်</button>
            <button type="button" id="tsWzScr" class="ts-btn ts-btn-success">စခရင် ဖမ်းမည်</button>
          </div>`,
          onMount: (b) => {
            b.querySelector('#tsWzCam').onclick = () => {
              document.getElementById('tsStandbyOv')?.classList.add('hidden');
              (document.getElementById('stPickCamBtn') || document.getElementById('tsSrcCam'))?.click();
              toast('ကင်မရာ ဖွင့်နေပါသည်', 'info');
            };
            b.querySelector('#tsWzScr').onclick = () => {
              document.getElementById('tsStandbyOv')?.classList.add('hidden');
              (document.getElementById('stPickScreenBtn') || document.getElementById('tsSrcScr'))?.click();
              toast('စခရင်ဖမ်းစနစ် ဖွင့်နေပါသည်', 'info');
            };
          },
        },
        {
          shortLabel: 'ခေါင်းစဉ် & ဂိမ်း',
          title: 'အဆင့် ၂ — Live ခေါင်းစဉ်နှင့် ဂိမ်းရွေးချယ်ပါ',
          subtitle: 'ကြည့်ရှုသူများ ရှာဖွေကြည့်ရှုရန် ခေါင်းစဉ်သတ်မှတ်ပါ',
          tone: 'green',
          icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
          bodyHtml: `<label class="ts-lbl">Live ခေါင်းစဉ်</label>
            <input id="tsWzTitle" class="ts-input" value="${esc(document.getElementById('stLiveTitle')?.value || 'TIVO Creator Live')}" placeholder="Live ခေါင်းစဉ်"/>
            <label class="ts-lbl">ဂိမ်းအမည်</label>
            <input id="tsWzGame" class="ts-input" value="${esc(document.getElementById('stLiveGame')?.value || 'Mobile Legends')}" placeholder="ဂိမ်းအမည်"/>`,
          onNext: (b) => {
            const tVal = b.querySelector('#tsWzTitle')?.value.trim();
            const gVal = b.querySelector('#tsWzGame')?.value.trim();
            const tInp = document.getElementById('stLiveTitle');
            const gInp = document.getElementById('stLiveGame');
            if (tInp && tVal) { tInp.value = tVal; tInp.dispatchEvent(new Event('input')); }
            if (gInp && gVal) { gInp.value = gVal; gInp.dispatchEvent(new Event('input')); }
            return true;
          },
        },
        {
          shortLabel: 'အတည်ပြု & စတင်',
          title: 'အဆင့် ၃ — အဆင်သင့်ဖြစ်မှု စစ်ဆေးပါ',
          subtitle: 'TIVO SHOP ချိတ်ဆက်မှုနှင့် အရည်အသွေး အခြေအနေ',
          tone: 'gold',
          icon: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
          bodyHtml: `<div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;font-size:12.5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:#070C17;">
              <span>TIVO SHOP ချိတ်ဆက်မှု</span>
              ${meData?.linkedShop ? S.statusBadge('CONNECTED', meData.linkedShop.userId) : S.statusBadge('PENDING', 'မချိတ်ရသေး')}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:#070C17;">
              <span>ဗီဒီယို အရည်အသွေး</span>
              ${S.statusBadge('ACTIVE', activeQ)}
            </div>
            ${!meData?.linkedShop ? '<button type="button" id="tsWzLinkBtn" class="ts-btn ts-btn-primary ts-btn-sm">TIVO SHOP အခုချိတ်ဆက်မည်</button>' : ''}
          </div>`,
          onMount: (b) => {
            b.querySelector('#tsWzLinkBtn')?.addEventListener('click', () => openLinkShopModal());
          },
        },
      ],
    });
  }

  function wireStudioUI() {
    applyStudioLanguage();
    ensureStudioVisible();
    setTimeout(ensureStudioVisible, 500);
    setTimeout(ensureStudioVisible, 1600);
    document.getElementById('tsBmTryBtn')?.addEventListener('click', () => S.openBlueMarkWizard());
    document.getElementById('tsBmCloseBtn')?.addEventListener('click', () => { sessionStorage.setItem('ts_bm_x', '1'); const b = document.getElementById('tsBmBanner'); if (b) b.style.display = 'none'; });
    if (sessionStorage.getItem('ts_bm_x') === '1') { const b = document.getElementById('tsBmBanner'); if (b) b.style.display = 'none'; }

    // Strict TIVO SHOP Account Link Gate on GO LIVE!
    const realGo = document.getElementById('stGoLiveBtn'), realStop = document.getElementById('stStopLiveBtn');
    const pcPill = document.getElementById('tsPcLivePill'), pcTxt = document.getElementById('tsPcLiveTxt'), monTag = document.getElementById('stLiveBadge');
    if (realGo && !realGo.dataset.tsGate) {
      realGo.dataset.tsGate = '1';
      realGo.addEventListener('click', (e) => {
        if (meData && !meData.canGoLivePublicly) {
          e.preventDefault(); e.stopImmediatePropagation();
          toast('TIVO SHOP အသုံးပြုသူများ Live မြင်နိုင်ရန် TIVO SHOP အကောင့် ချိတ်ဆက်ပါ', false);
          openLinkShopModal();
        }
      }, true);
    }

    const syncLiveHud = () => {
      const badgeTxt = (monTag?.textContent || '').trim().toUpperCase();
      const goHidden = realGo && (realGo.style.display === 'none' || realGo.classList.contains('hidden'));
      const stopStyledOn = realStop && realStop.style.display && realStop.style.display !== 'none';
      const liveNow = Boolean(goHidden || stopStyledOn || (/ON AIR|LIVE/.test(badgeTxt) && !/STANDBY|OFFLINE/.test(badgeTxt)));
      if (liveNow) document.getElementById('tsStandbyOv')?.classList.add('hidden');
      if (realStop) {
        realStop.classList.toggle('ts-onair-show', liveNow);
        realStop.classList.toggle('hidden', !liveNow);
        realStop.style.display = liveNow ? 'inline-flex' : 'none';
      }
      if (realGo) {
        realGo.classList.toggle('ts-onair-hide', liveNow);
        realGo.classList.toggle('hidden', liveNow);
        realGo.style.display = liveNow ? 'none' : 'inline-flex';
      }
      if (monTag) monTag.classList.toggle('standby', !liveNow);
      if (pcPill && pcTxt) {
        pcPill.classList.toggle('onair', liveNow);
        if (liveNow && !liveTick) { liveSec = 0; liveTick = setInterval(() => { liveSec += 1; pcTxt.textContent = `LIVE ${fmtHMS(liveSec)}`; }, 1000); }
        if (!liveNow) { clearInterval(liveTick); liveTick = null; pcTxt.textContent = 'STANDBY 00:00:00'; }
      }
    };
    if (monTag) new MutationObserver(syncLiveHud).observe(monTag, { childList: true, characterData: true, subtree: true, attributes: true });
    if (realStop) new MutationObserver(syncLiveHud).observe(realStop, { attributes: true });
    if (realGo) new MutationObserver(syncLiveHud).observe(realGo, { attributes: true });

    // 1. Standby Monitor Quick-Start Overlay (Camera / Screen 1-tap start — stops pitch-black broadcasts!)
    const monShell = document.getElementById('stMonitorShell');
    let hasActiveSource = false;
    const hideStandby = () => {
      hasActiveSource = true;
      document.getElementById('tsStandbyOv')?.classList.add('hidden');
    };
    if (monShell && !document.getElementById('tsStandbyOv')) {
      const ov = document.createElement('div');
      ov.id = 'tsStandbyOv';
      ov.className = 'ts-standby-ov';
      ov.innerHTML = `<strong>Live မစမီ ကင်မရာ သို့မဟုတ် စခရင် အရင်ဖွင့်ပါ</strong>
        <small>အောက်ပါခလုတ်တစ်ခုကို နှိပ်၍ ဗီဒီယိုဖွင့်ပြီးမှ Live စတင်ပါက ကြည့်ရှုသူများ ကြည်လင်စွာ မြင်ရပါမည်။</small>
        <div class="ts-standby-btns">
          <button type="button" id="tsQuickCamBtn" class="ts-standby-btn"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg><span>ကင်မရာ ဖွင့်မည်</span></button>
          <button type="button" id="tsQuickScrBtn" class="ts-standby-btn green"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg><span>စခရင် ဖမ်းမည်</span></button>
          <button type="button" id="tsQuickWizBtn" class="ts-standby-btn" style="background:rgba(15,23,42,0.88);border-color:rgba(148,163,184,0.42);"><span>အဆင့်ဆင့် စတင်</span></button>
        </div>`;
      monShell.appendChild(ov);
      ov.querySelector('#tsQuickCamBtn').onclick = () => {
        hideStandby();
        (document.getElementById('stPickCamBtn') || document.getElementById('tsSrcCam'))?.click();
      };
      ov.querySelector('#tsQuickWizBtn').onclick = () => openPreLiveStepWizard();
      ov.querySelector('#tsQuickScrBtn').onclick = () => {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
          toast('ဖုန်း Browser တွင် စခရင်ဖမ်းစနစ် မပံ့ပိုးပါ — ကင်မရာဖြင့် Live လွှင့်နိုင်ပြီး စခရင်ဖမ်းရန် PC Chrome သို့မဟုတ် TIVO STUDIO APK သုံးပါ', 'warning');
          return;
        }
        hideStandby();
        (document.getElementById('stPickScreenBtn') || document.getElementById('tsSrcScr'))?.click();
      };
    }
    ['stPickCamBtn', 'stPickScreenBtn', 'tsSrcCam', 'tsSrcScr', 'tsScreenBtn', 'tsFlipBtn'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', hideStandby);
    });
    // Also detect when getUserMedia/getDisplayMedia starts!
    if (navigator.mediaDevices?.getDisplayMedia && !navigator.mediaDevices._tsDispHooked) {
      navigator.mediaDevices._tsDispHooked = true;
      const origGdm = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getDisplayMedia = async (...a) => {
        const res = await origGdm(...a);
        hideStandby();
        return res;
      };
    }
    // Check live badge & buttons every 450ms as absolute failsafe so END STREAM NEVER disappears!
    setInterval(() => {
      syncLiveHud();
      if (activeAudioTracks.size > 0 && !hasActiveSource) hideStandby();
    }, 450);

    // 2. Polish Match Tab Scoreboard Rows & Remove Duplicate "Logo တင်မည်" Text!
    const matchSc = document.getElementById('stScreen-match');
    if (matchSc) {
      ['stScoreAMinus', 'stScoreBMinus'].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn?.parentElement) btn.parentElement.classList.add('ts-score-bar-fixed');
      });
      // Hide duplicate sibling text labels right next to upgraded custom file pickers!
      matchSc.querySelectorAll('.ts-file-ui').forEach((fui) => {
        const sib = fui.nextElementSibling;
        if (sib && /Logo တင်မည်|Sponsor Banner/i.test((sib.textContent || '').trim())) {
          sib.classList.add('ts-dup-lbl-hide');
        }
      });
      // Also run once more after shared file-input upgrader finishes
      setTimeout(() => {
        matchSc.querySelectorAll('.ts-file-ui').forEach((fui) => {
          const sib = fui.nextElementSibling;
          if (sib && /Logo တင်မည်|Sponsor Banner/i.test((sib.textContent || '').trim())) {
            sib.classList.add('ts-dup-lbl-hide');
          }
        });
      }, 650);
    }

    // 3. Polish Sources Tab Launch Grid (2 balanced columns for Camera + Screen!)
    const srcSc = document.getElementById('stScreen-sources');
    if (srcSc) {
      const camBtn = document.getElementById('stPickCamBtn');
      if (camBtn?.parentElement && camBtn.parentElement.querySelectorAll('button').length === 2) {
        camBtn.parentElement.classList.add('ts-src-launch-grid');
      }
    }


    // Quality bar & Drag toggle
    document.querySelectorAll('#tsQBar [data-q]').forEach((b) => {
      b.classList.toggle('active', b.dataset.q === activeQ);
      b.onclick = () => {
        activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
        document.querySelectorAll('#tsQBar [data-q]').forEach((x) => x.classList.toggle('active', x === b));
        const sp = document.getElementById('tsPcSpec'); if (sp) sp.textContent = PRESETS[activeQ].label;
        toast(`Quality: ${PRESETS[activeQ].label}`);
      };
    });
    const dragBtn = document.getElementById('tsDragBtn');
    const enableDragOnEl = (el, storeKey) => {
      if (!el || el.dataset.tsDragWired) return;
      el.dataset.tsDragWired = '1';
      el.setAttribute('data-ts-draggable', '1');
      try {
        const saved = JSON.parse(localStorage.getItem(storeKey) || 'null');
        if (saved && typeof saved.x === 'number') { el.style.left = saved.x + '%'; el.style.top = saved.y + '%'; }
      } catch (_) {}
      let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
      const start = (cx, cy) => {
        if (!document.body.classList.contains('ts-drag-on')) return;
        const p = el.parentElement; if (!p) return;
        dragging = true; sx = cx; sy = cy;
        const pr = p.getBoundingClientRect(), er = el.getBoundingClientRect();
        ox = er.left - pr.left; oy = er.top - pr.top;
      };
      const move = (cx, cy) => {
        if (!dragging) return;
        const p = el.parentElement; if (!p) return;
        const pr = p.getBoundingClientRect();
        const nx = Math.max(0, Math.min(pr.width - el.offsetWidth, ox + (cx - sx)));
        const ny = Math.max(0, Math.min(pr.height - el.offsetHeight, oy + (cy - sy)));
        const px = Math.round((nx / Math.max(1, pr.width)) * 100);
        const py = Math.round((ny / Math.max(1, pr.height)) * 100);
        el.style.left = px + '%'; el.style.top = py + '%';
        try { localStorage.setItem(storeKey, JSON.stringify({ x: px, y: py })); } catch (_) {}
      };
      const end = () => { dragging = false; };
      el.addEventListener('pointerdown', (e) => { start(e.clientX, e.clientY); el.setPointerCapture?.(e.pointerId); });
      el.addEventListener('pointermove', (e) => move(e.clientX, e.clientY));
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    };
    if (dragBtn) {
      dragBtn.onclick = () => {
        const on = document.body.classList.toggle('ts-drag-on');
        dragBtn.textContent = on ? 'Drag: ON' : 'Drag: OFF';
        dragBtn.classList.toggle('on', on);
        const mon = document.getElementById('stMonitorShell');
        if (on && mon) {
          let sbChip = document.getElementById('tsDragScoreOverlay');
          if (!sbChip) {
            sbChip = document.createElement('div');
            sbChip.id = 'tsDragScoreOverlay';
            sbChip.className = 'ts-drag-chip-overlay';
            sbChip.style.cssText = 'left:4%;top:12%;';
            sbChip.textContent = 'Scoreboard Overlay (ဆွဲရွှေ့ပါ)';
            mon.appendChild(sbChip);
          }
          enableDragOnEl(sbChip, 'tivo_drag_score_pos');
          toast('Drag Mode ဖွင့်ပြီး — စခရင်ပေါ်က Overlay များကို လက်ဖြင့်ဆွဲရွှေ့နိုင်ပါသည်', 'info');
        }
      };
    }

    // Action Dock controls
    document.getElementById('tsFlipBtn')?.addEventListener('click', () => { (document.getElementById('stFlipCamBtn') || document.getElementById('stPickCamBtn'))?.click(); });
    document.getElementById('tsMuteBtn')?.addEventListener('click', () => {
      micMuted = !micMuted;
      document.getElementById('tsMuteBtn')?.classList.toggle('muted', micMuted);
      activeAudioTracks.forEach((tr) => { try { tr.enabled = !micMuted; } catch (_) {} });
      const mc = document.getElementById('stMicAudToggle');
      if (mc) { mc.checked = !micMuted; mc.dispatchEvent(new Event('change')); }
      toast(micMuted ? 'Mic အသံပိတ်ပြီးပါပြီ' : 'Mic အသံဖွင့်ပြီးပါပြီ');
    });
    document.getElementById('tsScreenBtn')?.addEventListener('click', () => {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
        toast('ဖုန်း Browser တွင် စခရင်ဖမ်းစနစ် မပံ့ပိုးပါ — ကင်မရာဖြင့် Live လွှင့်နိုင်ပြီး စခရင်ဖမ်းရန် PC Chrome သို့မဟုတ် TIVO STUDIO APK သုံးပါ', 'warning');
        return;
      }
      (document.getElementById('stPickScreenBtn') || document.getElementById('stQuickScreenBtn'))?.click();
    });
    document.getElementById('tsMirrorBtn')?.addEventListener('click', () => {
      camMirrored = !camMirrored;
      const cv = document.getElementById('studioCanvas');
      if (cv) cv.style.transform = camMirrored ? 'scaleX(-1)' : '';
      document.getElementById('tsMirrorBtn')?.classList.toggle('active', camMirrored);
    });
    document.getElementById('stFullScreenLiveBtn')?.addEventListener('click', () => {
      const m = document.getElementById('stMonitorShell');
      setTimeout(() => { if (m && !m.classList.contains('is-fullscreen') && !document.fullscreenElement) m.requestFullscreen?.().catch(() => {}); }, 100);
    });

    // PC Left Sources & Audio + Scoreboard
    ['tsShopPill', 'tsPcShopPill'].forEach((id) => document.getElementById(id)?.addEventListener('click', openLinkShopModal));
    ['tsGiftBtn', 'tsPcGiftBtn'].forEach((id) => document.getElementById(id)?.addEventListener('click', () => openCreatorHub('exchange')));
    document.getElementById('tsSrcCam')?.addEventListener('click', () => document.getElementById('stPickCamBtn')?.click());
    document.getElementById('tsSrcScr')?.addEventListener('click', () => document.getElementById('stPickScreenBtn')?.click());
    document.getElementById('tsSrcDual')?.addEventListener('click', () => { enforceActiveTab('sources'); });
    document.getElementById('tsSrcBlur')?.addEventListener('click', () => { const bg = document.getElementById('stCamBgModeSel'); if (bg) { bg.value = bg.value === 'blur' ? 'none' : 'blur'; bg.dispatchEvent(new Event('change')); toast(`Background: ${bg.value}`); } });
    document.getElementById('tsMicSlider')?.addEventListener('input', (e) => { const v = Number(e.target.value || 100), pct = Math.min(100, Math.round(v / 2)); const b1 = document.getElementById('tsMicBar1'), b2 = document.getElementById('tsMicBar2'); if (b1) b1.style.width = `${pct}%`; if (b2) b2.style.width = `${Math.max(5, pct - 6)}%`; const o = document.getElementById('stMicAudVol'); if (o) { o.value = String(v / 100); o.dispatchEvent(new Event('input')); } });
    document.getElementById('tsGameSlider')?.addEventListener('input', (e) => { const v = Number(e.target.value || 100), pct = Math.min(100, Math.round((v / 150) * 100)); const b1 = document.getElementById('tsGameBar1'), b2 = document.getElementById('tsGameBar2'); if (b1) b1.style.width = `${pct}%`; if (b2) b2.style.width = `${Math.max(5, pct - 6)}%`; const o = document.getElementById('stIntAudVol'); if (o) { o.value = String(v / 100); o.dispatchEvent(new Event('input')); } });

    const pullSc = () => {
      const sv = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      sv('tsScAV', document.getElementById('stScoreAVal')?.textContent || '0');
      sv('tsScBV', document.getElementById('stScoreBVal')?.textContent || '0');
      sv('tsTeamALbl', document.getElementById('stTeamAName')?.value || 'Team A');
      sv('tsTeamBLbl', document.getElementById('stTeamBName')?.value || 'Team B');
    };
    document.getElementById('tsScAM')?.addEventListener('click', () => { document.getElementById('stScoreAMinus')?.click(); setTimeout(pullSc, 40); });
    document.getElementById('tsScAP')?.addEventListener('click', () => { document.getElementById('stScoreAPlus')?.click(); setTimeout(pullSc, 40); });
    document.getElementById('tsScBM')?.addEventListener('click', () => { document.getElementById('stScoreBMinus')?.click(); setTimeout(pullSc, 40); });
    document.getElementById('tsScBP')?.addEventListener('click', () => { document.getElementById('stScoreBPlus')?.click(); setTimeout(pullSc, 40); });
    document.getElementById('tsWinBtn')?.addEventListener('click', () => { document.getElementById('stLiveWinABtn')?.click(); toast('Winner Banner ပြသပြီးပါပြီ'); });
    document.getElementById('tsSyncBtn')?.addEventListener('click', () => { document.getElementById('stSyncOverlayBtn')?.click(); pullSc(); toast('Live Scoreboard ချိတ်ပြီးပါပြီ'); });

    // Profile Rows (Mockup 3)
    document.getElementById('tsRowEx')?.addEventListener('click', () => openCreatorHub('exchange'));
    document.getElementById('tsRowVid')?.addEventListener('click', () => openCreatorHub('videos'));
    document.getElementById('tsRowFol')?.addEventListener('click', () => openCreatorHub('followers'));
    document.getElementById('tsRowLk')?.addEventListener('click', openLinkShopModal);
    document.getElementById('stOpenBlueMarkBtn')?.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); S.openBlueMarkWizard(); }, true);
    document.getElementById('tsStudioUpdBtn')?.addEventListener('click', () => S.openOfficialUpdateModal('studio'));
    // 1. Bulletproof #stAuthGate Polish & Working 1-Tap TIVO SHOP SSO Login!
    const gate = document.getElementById('stAuthGate');
    if (gate && !gate.dataset.tsGatePolished) {
      gate.dataset.tsGatePolished = '1';
      S.mountMinimalAuthScreen({ platform: 'studio', nativeRoot: gate });
    }
    if (false) {
      gate.querySelectorAll('a, span, small, div, p').forEach((el) => {
        if (el.children.length === 0 && /v?41\.\d+\.\d+|v?52\.\d+\.\d+/.test(el.textContent || '')) {
          el.textContent = el.textContent.replace(/v?\d+\.\d+\.\d+/g, 'v45.18.0');
        }
      });
      gate.dataset.tsGatePolished = '1';
      
      
      // Clean verbose labels to simple, crisp, official Burmese text (zero jargon / zero repetition)
      gate.querySelectorAll('button').forEach((b) => {
        const tx = (b.textContent || '').trim();
        if (/TIVO SHOP.*OAuth|TIVO SHOP.*ချိတ်ဆက်/i.test(tx)) {
          const img = b.querySelector('img');
          b.innerHTML = (img ? img.outerHTML : '') + '<span>TIVO SHOP အကောင့်ဖြင့် ဝင်ရန်</span>';
        } else if (/Google\s*\(Gmail\)/i.test(tx)) {
          const svg = b.querySelector('svg');
          b.innerHTML = (svg ? svg.outerHTML : '') + '<span>Google အကောင့်ဖြင့် ဝင်ရန်</span>';
        } else if (/Email\s*ဖြင့်\s*Studio\s*ဝင်မည်/i.test(tx)) {
          b.textContent = 'Email ဖြင့် ဝင်ရန်';
        }
      });

      // 1A. Group Login & Register buttons into a clean 2-col horizontal segmented tab bar!
      const modeBtns = Array.from(gate.querySelectorAll('button')).filter((b) => /အကောင့်ဝင်မည်|အကောင့်သစ်ဖွင့်/.test(b.textContent || ''));
      if (modeBtns.length === 2 && modeBtns[0].parentElement) {
        modeBtns[0].parentElement.classList.add('ts-auth-seg-row');
      }
      // 1B. Tuck EVERY password eye toggle button (Login + Register Confirm Password!) inside right edge of its input!
      gate.querySelectorAll('input[type="password"]').forEach((pwInp) => {
        if (pwInp.closest('.ts-pw-wrap')) return;
        const sib = pwInp.nextElementSibling;
        const eyeBtn = (sib && sib.tagName === 'BUTTON') ? sib : null;
        if (eyeBtn) {
          const pwWrap = document.createElement('div');
          pwWrap.className = 'ts-pw-wrap';
          pwInp.parentNode.insertBefore(pwWrap, pwInp);
          pwWrap.appendChild(pwInp);
          eyeBtn.classList.add('ts-pw-eye-btn');
          pwWrap.appendChild(eyeBtn);
        }
      });
      // 1C. Mark top bar (< Live | Blue | မြန်မာ) as compact pills & main CTA buttons as full-width!
      const liveBack = Array.from(gate.querySelectorAll('a, button')).find((el) => /^\s*<?\s*Live\s*$/i.test(el.textContent || ''));
      if (liveBack?.parentElement) liveBack.parentElement.classList.add('ts-auth-top-bar');
      gate.querySelectorAll('button').forEach((b) => {
        if (/TIVO SHOP|Google|Email ဖြင့်|အကောင့်သစ်ဖွင့်မည်/.test(b.textContent || '') && !b.closest('.ts-auth-seg-row')) {
          b.classList.add('ts-auth-full-btn');
        }
      });

      // Fix empty tiny password toggle button so it shows readable text
      gate.querySelectorAll('button').forEach((b) => {
        if (!b.textContent.trim() && b.querySelectorAll('svg').length === 0) {
          b.textContent = 'စကားဝှက် ကြည့်/ဖွက်';
        }
      });
      // Wire TIVO SHOP OAuth button with instant 1-tap SSO fallback if logged into TIVO SHOP!
      const openShopToStudioLoginModal = () => {
        document.getElementById('tsShopSsoModal')?.remove();
        const ov = document.createElement('div'); ov.id = 'tsShopSsoModal'; ov.className = 'ts-modal-ov';
        ov.innerHTML = `<div class="ts-modal-box" style="max-width:420px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <strong style="font-size:15px;">TIVO SHOP အကောင့်ဖြင့် ဝင်ရန်</strong>
            <button type="button" id="tsSsoX" class="ts-btn ts-btn-sm">✕</button>
          </div>
          <label class="ts-lbl">TIVO SHOP Gmail သို့မဟုတ် TV-ID *</label>
          <input id="tsSsoId" class="ts-input" placeholder="Gmail သို့မဟုတ် TV-ID"/>
          <label class="ts-lbl">Password *</label>
          <input id="tsSsoPw" type="password" class="ts-input" placeholder="Password"/>
          <button type="button" id="tsSsoGo" class="ts-btn ts-btn-primary ts-btn-block" style="margin-top:12px;">TIVO STUDIO သို့ ဝင်မည်</button>
        </div>`;
        document.body.appendChild(ov);
        ov.querySelector('#tsSsoX').onclick = () => ov.remove();
        ov.querySelector('#tsSsoGo').onclick = async () => {
          const ident = ov.querySelector('#tsSsoId').value.trim();
          const pw = ov.querySelector('#tsSsoPw').value.trim();
          if (!ident) return toast('Gmail သို့မဟုတ် TV-ID ထည့်ပါ', false);
          const b = ov.querySelector('#tsSsoGo'); b.disabled = true;
          try {
            const r = await (await fetch(api('/api/suite/studio/shop-sso'), {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
              body: JSON.stringify({ identifier: ident, password: pw }),
            })).json();
            if (r.ok && r.token) {
              localStorage.setItem('tivo_studio_token', r.token);
              localStorage.setItem('studio_token', r.token);
              toast('TIVO SHOP အကောင့်ဖြင့် ဝင်ရောက်ပြီးပါပြီ');
              setTimeout(() => location.reload(), 400);
            } else {
              toast(r.error || 'အကောင့် သို့မဟုတ် Password မမှန်ပါ', false);
              b.disabled = false;
            }
          } catch (_) { toast('ချိတ်ဆက်မှု အမှား', false); b.disabled = false; }
        };
      };

      const oauthBtn = Array.from(gate.querySelectorAll('button')).find((b) => /TIVO SHOP/i.test(b.textContent || ''));
      if (oauthBtn && !oauthBtn.dataset.tsSso) {
        oauthBtn.dataset.tsSso = '1';
        oauthBtn.addEventListener('click', async (e) => {
          e.preventDefault(); e.stopImmediatePropagation();
          const shopTk = S.getShopToken();
          oauthBtn.disabled = true;
          try {
            const hdrs = { 'Content-Type': 'application/json' };
            if (shopTk) { hdrs.Authorization = `Bearer ${shopTk}`; hdrs['x-auth-token'] = shopTk; }
            const r = await (await fetch(api('/api/suite/studio/shop-sso'), {
              method: 'POST', headers: hdrs, credentials: 'include', body: JSON.stringify({}),
            })).json();
            if (r.ok && r.token) {
              localStorage.setItem('tivo_studio_token', r.token);
              localStorage.setItem('studio_token', r.token);
              toast('TIVO SHOP အကောင့်ဖြင့် ဝင်ရောက်ပြီးပါပြီ');
              setTimeout(() => location.reload(), 400);
            } else {
              oauthBtn.disabled = false;
              openShopToStudioLoginModal();
            }
          } catch (_) {
            oauthBtn.disabled = false;
            openShopToStudioLoginModal();
          }
        }, true);
      }
      // Ensure Email/Password form gives visible feedback if studio.js didn't transition
      const emailBtn = Array.from(gate.querySelectorAll('button[type="submit"], button')).find((b) => /Email.*Studio ဝင်မည်|အကောင့်သစ်ဖွင့်/i.test(b.textContent || ''));
      if (emailBtn && !emailBtn.dataset.tsFb) {
        emailBtn.dataset.tsFb = '1';
        emailBtn.addEventListener('click', () => {
          setTimeout(() => {
            if (getStudioToken()) ensureStudioVisible();
          }, 1200);
        });
      }
    }

    // 2. Wire Studio APK Download Card (#tsStudioApkBtn)
    document.getElementById('tsStudioApkBtn')?.addEventListener('click', () => {
      S.openPlayStoreApkCard({ platform: 'studio' });
    });

    document.getElementById('tsStudioAboutBtn')?.addEventListener('click', () => {
      document.getElementById('tsAboutStModal')?.remove();
      const ov = document.createElement('div'); ov.id = 'tsAboutStModal'; ov.className = 'ts-modal-ov';
      ov.innerHTML = `<div class="ts-modal-box" style="max-width:420px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:15.5px;">TIVO STUDIO အကြောင်း</strong>
          <button type="button" id="tsAbX" class="ts-btn ts-btn-sm">✕</button>
        </div>
        <div class="ts-card" style="text-align:center;">
          <img src="/assets/images/studio-logo.png?v=4518" style="width:68px;height:68px;border-radius:16px;margin-bottom:8px;" alt="TIVO STUDIO"/>
          <strong style="display:block;font-size:16px;">TIVO STUDIO</strong>
          <div style="font-size:12.5px;color:#38BDF8;font-weight:800;margin-top:3px;">တရားဝင်ဗာရှင်း v45.18.0</div>
          <div style="font-size:12px;color:#94A3B8;margin-top:6px;">ဖုန်းနှင့် PC တိုက်ရိုက်ထုတ်လွှင့်မှု • ပြိုင်ပွဲ Scoreboard • ဖန်တီးသူလက်ဆောင်စနစ် • တရားဝင် Blue Mark ပလက်ဖောင်း</div>
        </div>
        <button type="button" id="tsAbUpd" class="ts-btn ts-btn-primary ts-btn-block">စနစ် အပ်ဒိတ်စစ်ဆေးရန်</button>
      </div>`;
      document.body.appendChild(ov);
      ov.querySelector('#tsAbX').onclick = () => ov.remove();
      ov.querySelector('#tsAbUpd').onclick = () => { ov.remove(); S.openOfficialUpdateModal('studio'); };
    });

    document.getElementById('tsStudioHelpBtn')?.addEventListener('click', () => {
      document.getElementById('tsHelpStModal')?.remove();
      const ov = document.createElement('div'); ov.id = 'tsHelpStModal'; ov.className = 'ts-modal-ov';
      ov.innerHTML = `<div class="ts-modal-box" style="max-width:440px;">
        <div class="ts-modal-hdr">
          <strong style="font-size:15.5px;color:#FFFFFF;">အကူအညီနှင့် ဆက်သွယ်ရန်</strong>
          <button type="button" id="tsHlX" class="ts-close-x" aria-label="Close">✕</button>
        </div>
        <button type="button" id="tsHlTour" class="ts-help-row">
          <span class="ts-ico-box green"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg></span>
          <span style="flex:1;min-width:0;"><strong>အဆင့်ဆင့် လမ်းညွှန် ကြည့်ရန်</strong><small>ကင်မရာ၊ Live စတင်ခြင်းနှင့် TIVO SHOP ချိတ်ဆက်နည်း</small></span>
          <span style="color:#64748B;">›</span>
        </button>
        <a href="/support.html" class="ts-help-row">
          <span class="ts-ico-box"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span>
          <span style="flex:1;min-width:0;"><strong>24/7 တိုက်ရိုက် ဝန်ဆောင်မှု (Support Chat)</strong><small>TIVO AI နှင့် ဝန်ဆောင်မှုအဖွဲ့ထံ တိုက်ရိုက်မေးမြန်းရန်</small></span>
          <span style="color:#64748B;">›</span>
        </a>
        <button type="button" id="tsHlRep" class="ts-help-row">
          <span class="ts-ico-box red"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg></span>
          <span style="flex:1;min-width:0;"><strong>ပြဿနာ သို့မဟုတ် အသုံးပြုသူ တိုင်ကြားရန်</strong><small>စည်းကမ်းဖောက်ဖျက်မှုနှင့် နည်းပညာအခက်အခဲ တင်ပြရန်</small></span>
          <span style="color:#64748B;">›</span>
        </button>
        <button type="button" id="tsHlApl" class="ts-help-row">
          <span class="ts-ico-box gold"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></span>
          <span style="flex:1;min-width:0;"><strong>အကောင့်ကန့်သတ်မှု အယူခံတင်ရန်</strong><small>မှားယွင်းကန့်သတ်ခံရပါက ပြန်လည်စစ်ဆေးတောင်းဆိုရန်</small></span>
          <span style="color:#64748B;">›</span>
        </button>
      </div>`;
      document.body.appendChild(ov);
      ov.querySelector('#tsHlX').onclick = () => ov.remove();
      ov.querySelector('#tsHlRep').onclick = () => { ov.remove(); S.openReportModal({ targetType: 'creator', targetId: meData?.studioId || '', targetName: meData?.channelName || 'TIVO STUDIO' }); };
      ov.querySelector('#tsHlApl').onclick = () => { ov.remove(); S.openAppealModal(meData?.studioId || ''); };
      ov.querySelector('#tsHlTour').onclick = () => { ov.remove(); S.openOnboardingTour(true); };
    });

    // Nav tabs & chat observer
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-st-nav]');
      if (nav) {
        const key = nav.getAttribute('data-st-nav');
        enforceActiveTab(key);
        setTimeout(() => enforceActiveTab(key), 60);
        setTimeout(() => enforceActiveTab(key), 200);
      }
    }, true);
    const feed = document.getElementById('stInlineCmFeed');
    if (feed) new MutationObserver(enhanceChatLines).observe(feed, { childList: true });

    if (typeof io === 'function' && !window._tsStudioSock) {
      window._tsStudioSock = true;
      try {
        const s = io(api('') || undefined);
        s.on('suite:live-gift', (g) => { showStageGiftAlert(g); refreshStudioMe(); });
      } catch (_) {}
    }

    const _sh = document.getElementById('stAppShell'), _gt = document.getElementById('stAuthGate');
    if (_sh) new MutationObserver(() => { if (_sh.style.display === 'block') _sh.classList.remove('hidden'); }).observe(_sh, { attributes: true, attributeFilter: ['style', 'class'] });
    if (_gt) new MutationObserver(() => { if (_gt.style.display === 'block') _gt.classList.remove('hidden'); }).observe(_gt, { attributes: true, attributeFilter: ['style', 'class'] });
    enforceActiveTab(); pullSc(); syncLiveHud(); enhanceChatLines(); refreshStudioMe(); ensureStudioVisible();
    if (getStudioToken()) setTimeout(() => S.openOnboardingTour(false), 1800);
  }

  const earlyMountStudioAuth = () => {
    const g = document.getElementById('stAuthGate');
    if (g && !g.dataset.tsGatePolished) {
      g.dataset.tsGatePolished = '1';
      S.mountMinimalAuthScreen({ platform: 'studio', nativeRoot: g });
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { earlyMountStudioAuth(); setTimeout(wireStudioUI, 120); });
  else { earlyMountStudioAuth(); setTimeout(wireStudioUI, 120); }
})();
