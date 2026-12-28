(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V47;
  if (!V) return;

  const PRESETS = {
    '480p': { label: '480p SD • 1.2 Mbps', fps: 24, bitrate: 1200000 },
    '720p': { label: '720p HD • 2.5 Mbps', fps: 30, bitrate: 2500000 },
    '1080p': { label: '1080p FHD • 4.5 Mbps', fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60 • 6.0 Mbps', fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '720p';
  let studioState = null;

  // Enforce real WebRTC bitrate & FPS on outgoing Studio video tracks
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

  async function refreshStudioProState() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v47/studio/gift-config'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        studioState = d;
        const balEl = document.getElementById('v47StBalVal');
        if (balEl) balEl.textContent = `${Number(d.balance?.availableMmk || 0).toLocaleString()} MMK`;
        const ggPill = document.getElementById('v47StGgPill');
        if (ggPill) {
          ggPill.textContent = d.giftConfig?.acceptGameGifts ? `စိန်/UC Gift: ON (${d.giftConfig.game})` : 'စိန်/UC Gift: OFF';
          ggPill.className = `v47-pill ${d.giftConfig?.acceptGameGifts ? 'v47-pill-green' : ''}`;
        }
      }
    } catch (_) {}
  }

  // Modal 1: Streamer Diamond / UC Gift Setup (ONLY shown to viewers if Streamer enters ID & turns ON!)
  async function openGameGiftSetupModal() {
    await refreshStudioProState();
    const cfg = studioState?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    document.getElementById('v47StGgModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v47StGgModal'; ov.className = 'v47-modal-ov open';
    ov.innerHTML = `<div class="v47-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">စိန် / UC လက်ဆောင်လက်ခံမှု သတ်မှတ်ချက်</strong>
        <button type="button" id="v47GgCls" class="v47-btn v47-btn-sm">✕</button>
      </div>
      <div class="v47-card" style="font-size:12px;color:#CBD5E1;">သင်၏ Game ID ထည့်၍ ဖွင့်ထားမှသာ Viewer များဘက်တွင် စိန်/UC လက်ဆောင်ပေးသည့်စနစ် ပေါ်လာမည်ဖြစ်ပြီး၊ မထည့်ထားပါက ထိုစနစ် လုံးဝမပေါ်ပါ။</div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin:8px 0;cursor:pointer;"><input type="checkbox" id="v47GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
      <label class="v47-lbl">ဂိမ်းအမျိုးအစား</label>
      <select id="v47GgGame" class="v47-select">
        <option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>Mobile Legends (Diamonds)</option>
        <option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG Mobile (UC)</option>
        <option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire (Diamonds)</option>
        <option value="ALL" ${cfg.game === 'ALL' ? 'selected' : ''}>All Games</option>
      </select>
      <label class="v47-lbl">သင့် Game ID *</label><input id="v47GgId" class="v47-input" value="${V.esc(cfg.gameId || '')}" placeholder="ဥပမာ - 123456789"/>
      <label class="v47-lbl">Server / Zone ID (MLBB အတွက်)</label><input id="v47GgSrv" class="v47-input" value="${V.esc(cfg.serverId || '')}" placeholder="ဥပမာ - 1234"/>
      <button type="button" id="v47GgSave" class="v47-btn v47-btn-primary v47-btn-block" style="margin-top:12px;">သိမ်းဆည်းမည်</button>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v47GgCls').onclick = () => ov.remove();
    ov.querySelector('#v47GgSave').onclick = async () => {
      const d = await (await fetch(V.api('/api/v47/studio/gift-config'), {
        method: 'POST', headers: V.authHdr(),
        body: JSON.stringify({ acceptGameGifts: ov.querySelector('#v47GgOn').checked, game: ov.querySelector('#v47GgGame').value, gameId: ov.querySelector('#v47GgId').value.trim(), serverId: ov.querySelector('#v47GgSrv').value.trim() }),
      })).json();
      if (d.ok) { V.toast('စိန်/UC လက်ဆောင် သတ်မှတ်ချက် သိမ်းဆည်းပြီးပါပြီ'); ov.remove(); refreshStudioProState(); }
      else V.toast(d.error || 'Error', false);
    };
  }

  // Modal 2: Creator Gift Earnings -> TIVO SHOP Wallet Transfer OR Bank Cashout (with Admin Min/Max Limits)
  async function openEarningsCashoutModal() {
    await refreshStudioProState();
    const bal = studioState?.balance || { availableMmk: 0, totalEarnedMmk: 0, withdrawnMmk: 0 };
    const rules = studioState?.withdrawalRules || { minMmk: 10000, maxDailyMmk: 500000, feePercent: 5, minTransferMmk: 1000 };
    const hist = studioState?.withdrawals || [];
    let mode = 'shop_wallet';
    document.getElementById('v47CashModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v47CashModal'; ov.className = 'v47-modal-ov open';
    ov.innerHTML = `<div class="v47-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">လက်ဆောင်ငွေ ငွေသားပြန်လဲ / ထုတ်ယူမှု</strong>
        <button type="button" id="v47WdCls" class="v47-btn v47-btn-sm">✕</button>
      </div>
      <div class="v47-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
        <div><small style="color:#94A3B8;font-size:11px;">ထုတ်နိုင်သောလက်ကျန်</small><strong style="display:block;color:#FACC15;font-size:15px;">${Number(bal.availableMmk).toLocaleString()} K</strong></div>
        <div><small style="color:#94A3B8;font-size:11px;">စုစုပေါင်းရရှိငွေ</small><strong style="display:block;color:#38BDF8;font-size:15px;">${Number(bal.totalEarnedMmk).toLocaleString()} K</strong></div>
        <div><small style="color:#94A3B8;font-size:11px;">ထုတ်ယူပြီး</small><strong style="display:block;color:#34D399;font-size:15px;">${Number(bal.withdrawnMmk).toLocaleString()} K</strong></div>
      </div>
      <div class="v47-tab-row">
        <button type="button" class="v47-tab-btn active" data-wdm="shop_wallet">TIVO SHOP Wallet (ချက်ချင်း)</button>
        <button type="button" class="v47-tab-btn" data-wdm="bank">ဘဏ်သို့ ငွေသားထုတ်မည်</button>
      </div>
      <div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">စည်းကမ်း: Wallet ပြောင်း အနည်းဆုံး ${Number(rules.minTransferMmk).toLocaleString()} K • ဘဏ်ထုတ် အနည်းဆုံး ${Number(rules.minMmk).toLocaleString()} K (တစ်နေ့ အများဆုံး ${Number(rules.maxDailyMmk).toLocaleString()} K • ဝန်ဆောင်ခ ${rules.feePercent}%)</div>
      <label class="v47-lbl">ထုတ်ယူမည့် ပမာဏ (MMK) *</label><input id="v47WdAmt" type="number" class="v47-input" placeholder="10000"/>
      <div id="v47WdBankFields" style="display:none;">
        <label class="v47-lbl">ဘဏ် / Pay အမျိုးအစား</label>
        <select id="v47WdBank" class="v47-select"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Bank</option></select>
        <label class="v47-lbl">အကောင့်ပိုင်ရှင်အမည် *</label><input id="v47WdHolder" class="v47-input"/>
        <label class="v47-lbl">ဖုန်း / ဘဏ်အကောင့်နံပါတ် *</label><input id="v47WdNum" class="v47-input"/>
      </div>
      <button type="button" id="v47WdGo" class="v47-btn v47-btn-success v47-btn-block" style="margin-top:12px;">အတည်ပြု ထုတ်ယူမည်</button>
      ${hist.length ? `<div style="margin-top:12px;border-top:1px solid rgba(148,163,184,0.2);padding-top:8px;font-size:12px;"><strong>မှတ်တမ်း:</strong>${hist.slice(0, 8).map((w) => `<div style="padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">${V.esc(w.mode)} • ${Number(w.netMmk).toLocaleString()} K • <strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v47WdCls').onclick = () => ov.remove();
    ov.querySelectorAll('[data-wdm]').forEach((b) => { b.onclick = () => { mode = b.dataset.wdm; ov.querySelectorAll('[data-wdm]').forEach((x) => x.classList.toggle('active', x === b)); ov.querySelector('#v47WdBankFields').style.display = mode === 'bank' ? 'block' : 'none'; }; });
    ov.querySelector('#v47WdGo').onclick = async () => {
      const d = await (await fetch(V.api('/api/v47/studio/withdraw'), {
        method: 'POST', headers: V.authHdr(),
        body: JSON.stringify({ mode, amountMmk: Number(ov.querySelector('#v47WdAmt').value || 0), bankName: ov.querySelector('#v47WdBank').value, accountName: ov.querySelector('#v47WdHolder').value.trim(), accountNumber: ov.querySelector('#v47WdNum').value.trim() }),
      })).json();
      if (d.ok) { V.toast(d.message || 'အောင်မြင်ပါပြီ'); ov.remove(); refreshStudioProState(); }
      else V.toast(d.error || 'Error', false);
    };
  }

  // Modal 3: Streamer Block Unwanted Viewer + AI Live Assistant & Voice TTS
  async function openBlockAndAiModal() {
    await refreshStudioProState();
    const blocked = studioState?.blockedViewers || [];
    document.getElementById('v47AiBlkModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v47AiBlkModal'; ov.className = 'v47-modal-ov open';
    ov.innerHTML = `<div class="v47-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15.5px;">AI Live Assistant &amp; Viewer Block စီမံခန့်ခွဲမှု</strong>
        <button type="button" id="v47AbCls" class="v47-btn v47-btn-sm">✕</button>
      </div>
      <div class="v47-card">
        <strong style="font-size:13.5px;color:#38BDF8;">Studio AI Voice &amp; Shoutout Assistant</strong>
        <input id="v47AiInp" class="v47-input" style="margin:8px 0;" placeholder="ဥပမာ - လက်ဆောင်ပေးသူ ကျေးဇူးတင်စကား ပြောပေးပါ"/>
        <div style="display:flex;gap:7px;flex-wrap:wrap;">
          <button type="button" id="v47AiGen" class="v47-btn v47-btn-primary v47-btn-sm">AI စာသားထုတ် &amp; အသံဖတ်ပြ</button>
          <button type="button" id="v47AiTestVoice" class="v47-btn v47-btn-sm">AI Voice စမ်းသပ်မည်</button>
        </div>
        <div id="v47AiOut" style="margin-top:8px;font-size:12.5px;color:#FDE047;"></div>
      </div>
      <div class="v47-card">
        <strong style="font-size:13.5px;color:#FDA4AF;">မကြိုက်သော Viewer ကို Channel မှ အပြီး Block / Ban မည်</strong>
        <div style="display:flex;gap:7px;margin-top:8px;">
          <input id="v47BlkUid" class="v47-input" placeholder="TV-XXXXXX (User ID)"/>
          <button type="button" id="v47BlkAdd" class="v47-btn v47-btn-danger v47-btn-sm">Block မည်</button>
        </div>
        <div id="v47BlkList" style="margin-top:10px;display:flex;flex-direction:column;gap:6px;font-size:12px;">
          ${blocked.length ? blocked.map((x) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-radius:8px;background:#070C18;"><span>${V.esc(x.userName)} (${V.esc(x.userId)})</span><button type="button" class="v47-btn v47-btn-sm v47-unblk" data-uid="${V.esc(x.userId)}">Unblock</button></div>`).join('') : '<div style="color:#94A3B8;">Block ထားသူ မရှိသေးပါ။</div>'}
        </div>
      </div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v47AbCls').onclick = () => ov.remove();
    ov.querySelector('#v47AiGen').onclick = async () => {
      const d = await (await fetch(V.api('/api/v47/studio/ai-assist'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ prompt: ov.querySelector('#v47AiInp').value.trim(), lang: localStorage.getItem('tivo_v47_lang') || 'my' }) })).json();
      if (d.ok && d.reply) { ov.querySelector('#v47AiOut').textContent = d.reply; V.speakGiftVoice(d.reply); }
    };
    ov.querySelector('#v47AiTestVoice').onclick = () => V.speakGiftVoice('TIVO STUDIO AI Voice စနစ် အဆင်သင့်ဖြစ်နေပါပြီ');
    ov.querySelector('#v47BlkAdd').onclick = async () => {
      const uid = ov.querySelector('#v47BlkUid').value.trim(); if (!uid) return;
      const d = await (await fetch(V.api('/api/v47/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: uid }) })).json();
      if (d.ok) { V.toast(`${uid} ကို Block ပြီးပါပြီ`); ov.remove(); openBlockAndAiModal(); }
    };
    ov.querySelectorAll('.v47-unblk').forEach((b) => {
      b.onclick = async () => {
        await fetch(V.api('/api/v47/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: b.dataset.uid, unblock: true }) });
        V.toast('Unblock ပြီးပါပြီ'); ov.remove(); openBlockAndAiModal();
      };
    });
  }

  function mountStudioProDeck() {
    // Turn off default TIVO STUDIO logo on live canvas
    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) { window._stWmVisible = false; window._stWmImg = null; }
    // Remove legacy v46 duplicate bar
    document.getElementById('v46StudioProBar')?.remove();
    const target = document.getElementById('stMonitorShell') || document.querySelector('#stScreen-live');
    if (!target || document.getElementById('v47StudioDeck')) return;

    const wrap = document.createElement('div'); wrap.id = 'v47StudioDeck';
    wrap.innerHTML = `<div class="v47-st-telemetry">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="v47-pill">PRO BROADCAST v47.0</span>
        <span id="v47StGgPill" class="v47-pill">စိန်/UC Gift: OFF</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="v47-pill v47-pill-gold">Gift Balance: <strong id="v47StBalVal">0 MMK</strong></span>
      </div>
    </div>
    <div class="v47-st-dock">
      <select id="v47StQSel" class="v47-select" style="padding:7px 9px;font-size:12px;">
        <option value="480p">480p SD • 1.2M</option><option value="720p">720p HD • 2.5M</option>
        <option value="1080p">1080p FHD • 4.5M</option><option value="1080p60">1080p60 • 6.0M</option>
      </select>
      <button type="button" id="v47StFlip" class="v47-btn v47-btn-sm">ကင်မရာ လှည့်</button>
      <button type="button" id="v47StAsp" class="v47-btn v47-btn-sm">9:16 / 16:9</button>
      <button type="button" id="v47StDual" class="v47-btn v47-btn-sm">ဖုန်း ၂ လုံးချိတ်</button>
      <button type="button" id="v47StGgBtn" class="v47-btn v47-btn-sm v47-btn-primary">စိန်/UC Gift ID</button>
      <button type="button" id="v47StCashBtn" class="v47-btn v47-btn-sm v47-btn-gold">ငွေသားထုတ် / လဲ</button>
      <button type="button" id="v47StAiBtn" class="v47-btn v47-btn-sm">AI Voice &amp; Block</button>
      <button type="button" id="v47StBmBtn" class="v47-btn v47-btn-sm">Blue Mark</button>
    </div>`;
    target.parentNode.insertBefore(wrap, target.nextSibling);

    const qs = wrap.querySelector('#v47StQSel'); qs.value = activeQ;
    qs.onchange = () => { activeQ = qs.value; localStorage.setItem('tivo_st_quality', activeQ); V.toast(`Quality: ${PRESETS[activeQ].label}`); };
    wrap.querySelector('#v47StFlip').onclick = () => document.getElementById('stFlipCamBtn')?.click();
    wrap.querySelector('#v47StAsp').onclick = () => document.getElementById('stAspectToggleBtn')?.click();
    wrap.querySelector('#v47StDual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    wrap.querySelector('#v47StGgBtn').onclick = openGameGiftSetupModal;
    wrap.querySelector('#v47StCashBtn').onclick = openEarningsCashoutModal;
    wrap.querySelector('#v47StAiBtn').onclick = openBlockAndAiModal;
    wrap.querySelector('#v47StBmBtn').onclick = () => V.openBlueMarkModal();
    refreshStudioProState();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountStudioProDeck, 550));
  else setTimeout(mountStudioProDeck, 550);
})();
