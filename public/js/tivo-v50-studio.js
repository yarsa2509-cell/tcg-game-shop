(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V50;
  if (!V) return;

  document.documentElement.classList.add('v50-studio-html');
  document.body.classList.add('v50-studio-page');

  const PRESETS = {
    '480p':    { label: '480p • 1.2 Mbps • 24 FPS',    fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p • 2.5 Mbps • 30 FPS',    fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p • 4.5 Mbps • 30 FPS',   fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60 • 6.0 Mbps • 60 FPS', fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '720p';
  let isLive = false, liveSec = 0, liveTimer = null;
  let scoreA = 0, scoreB = 0, winnerOn = false, audioMuted = false;
  let financeData = null;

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

  const fmtHMS = (s) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  const clickIf = (sels) => { for (const s of sels) { const el = document.querySelector(s); if (el) { el.click(); return true; } } return false; };

  async function refreshFinance() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v50/studio/finance'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        financeData = d;
        const gEl = document.getElementById('v50GiftBal');
        if (gEl) gEl.textContent = `${Number(d.giftBalance?.availableMmk || 0).toLocaleString()} MMK`;
      }
    } catch (_) {}
  }

  // Unified Studio Finance & Pro Settings Modal:
  // Tab 1: လက်ဆောင်လဲလှယ် -> TIVO SHOP ဘဏ်/Wallet (Stage 1)
  // Tab 2: TIVO SHOP Wallet -> ဘဏ်သို့ ငွေသားထုတ် (Stage 2)
  // Tab 3: စိန်/UC Gift ID (Creator-gated)
  // Tab 4: AI Voice & Viewer Block
  async function openStudioFinanceModal(initialTab = 'exchange') {
    await refreshFinance();
    const gb = financeData?.giftBalance || { availableMmk: 0, totalEarnedMmk: 0, exchangedToShopMmk: 0 };
    const shopAcc = financeData?.linkedShopAccount || null;
    const perm = financeData?.permissions || { giftExchangeRatePercent: 90, giftExchangeMinMmk: 1000, withdrawMinMmk: 10000, withdrawMaxDailyMmk: 500000, withdrawFeePercent: 5 };
    const cfg = financeData?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const exList = financeData?.exchanges || [], wdList = financeData?.withdrawals || [], blocked = financeData?.blockedViewers || [];
    let tab = initialTab;

    document.getElementById('v50StFinModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v50StFinModal'; ov.className = 'v50-modal-ov open';
    ov.innerHTML = `<div class="v50-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO STUDIO — လက်ဆောင်လဲလှယ် &amp; Settings</strong>
        <button type="button" id="v50SfCls" class="v50-btn v50-btn-sm">✕</button>
      </div>
      <div class="v50-tab-row">
        <button type="button" class="v50-tab-btn ${tab === 'exchange' ? 'active' : ''}" data-sft="exchange">၁။ လက်ဆောင်→SHOP</button>
        <button type="button" class="v50-tab-btn ${tab === 'withdraw' ? 'active' : ''}" data-sft="withdraw">၂။ ဘဏ်ထုတ်</button>
        <button type="button" class="v50-tab-btn ${tab === 'gameid' ? 'active' : ''}" data-sft="gameid">စိန်/UC ID</button>
        <button type="button" class="v50-tab-btn ${tab === 'aiblock' ? 'active' : ''}" data-sft="aiblock">AI &amp; Block</button>
      </div>
      <div id="v50SfBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v50SfCls').onclick = () => ov.remove();

    const draw = () => {
      const b = ov.querySelector('#v50SfBody');
      if (tab === 'exchange') {
        b.innerHTML = `<div class="v50-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:11px;">လဲနိုင်သော Gift</small><strong style="display:block;color:#FACC15;">${Number(gb.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:11px;">SHOP လွှဲပြီး</small><strong style="display:block;color:#38BDF8;">${Number(gb.exchangedToShopMmk || 0).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:11px;">SHOP Wallet</small><strong style="display:block;color:#6EE7B7;">${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} K</strong></div>
        </div>
        <div class="v50-card" style="font-size:12px;color:#CBD5E1;">
          <strong>အဆင့် ၁ — လက်ဆောင်မှ TIVO SHOP ဘဏ်/Wallet အကောင့်ထဲ ပြောင်းလွှဲခြင်း:</strong><br/>
          လဲလှယ်နှုန်း: <strong>${perm.giftExchangeRatePercent ?? 90}%</strong> • အနည်းဆုံး: ${Number(perm.giftExchangeMinMmk || 1000).toLocaleString()} MMK<br/>
          TIVO SHOP Wallet ထဲ ရောက်ပြီးမှ အဆင့် ၂ (ဘဏ်ထုတ်) မှတစ်ဆင့် ကိုယ်ပိုင်ဘဏ်သို့ ပြန်ထုတ်ယူနိုင်ပါသည်။
        </div>
        <label class="v50-lbl">လွှဲမည့် TIVO SHOP အကောင့် (TV-ID)</label>
        <input id="v50ExShopId" class="v50-input" value="${V.esc(shopAcc?.userId || '')}" placeholder="TV-123456"/>
        <label class="v50-lbl">လဲလှယ်မည့် Gift ပမာဏ (MMK) *</label>
        <input id="v50ExAmt" type="number" min="${perm.giftExchangeMinMmk || 1000}" class="v50-input" placeholder="5000"/>
        <div id="v50ExNetPreview" style="font-size:12px;color:#6EE7B7;margin:6px 0 10px;">TIVO SHOP Wallet ထဲ ရရှိမည့်ငွေ: 0 MMK</div>
        <button type="button" id="v50ExGo" class="v50-btn v50-btn-primary v50-btn-block">TIVO SHOP ဘဏ်/Wallet ထဲ လဲလှယ်လွှဲမည်</button>
        ${exList.length ? `<div style="margin-top:10px;font-size:12px;"><strong>လဲလှယ်မှု မှတ်တမ်း:</strong>${exList.slice(0, 6).map((x) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${Number(x.grossMmk).toLocaleString()} → ${Number(x.netToShopMmk).toLocaleString()} K (${V.esc(x.shopUserId)})</span><strong>${V.esc(x.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v50ExAmt').oninput = (e) => {
          const net = Math.floor((Number(e.target.value || 0) * Number(perm.giftExchangeRatePercent ?? 90)) / 100);
          b.querySelector('#v50ExNetPreview').textContent = `TIVO SHOP Wallet ထဲ ရရှိမည့်ငွေ (${perm.giftExchangeRatePercent ?? 90}%): ${net.toLocaleString()} MMK`;
        };
        b.querySelector('#v50ExGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v50/studio/exchange-to-shop'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v50ExAmt').value || 0), shopUserId: b.querySelector('#v50ExShopId').value.trim() }) })).json();
          if (d.ok) { V.toast(d.message || 'လဲလှယ်လွှဲပြီးပါပြီ'); openStudioFinanceModal('exchange'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'withdraw') {
        b.innerHTML = `<div class="v50-card" style="font-size:12px;color:#CBD5E1;">
          <strong>အဆင့် ၂ — TIVO SHOP Wallet (${Number(shopAcc?.walletBalanceMmk || 0).toLocaleString()} MMK) မှ ကိုယ်ပိုင်ဘဏ်သို့ ငွေသားထုတ်ယူခြင်း</strong><br/>
          အနည်းဆုံး: ${Number(perm.withdrawMinMmk || 10000).toLocaleString()} K • တစ်နေ့အများဆုံး: ${Number(perm.withdrawMaxDailyMmk || 500000).toLocaleString()} K • ဝန်ဆောင်ခ: ${perm.withdrawFeePercent ?? 5}%
        </div>
        <label class="v50-lbl">ထုတ်ယူမည့် ပမာဏ (MMK) *</label><input id="v50SWdAmt" type="number" class="v50-input" placeholder="10000"/>
        <label class="v50-lbl">ဘဏ် / Pay</label><select id="v50SWdBk" class="v50-select"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Visa</option><option value="CB Pay">CB Pay</option></select>
        <label class="v50-lbl">အကောင့်ပိုင်ရှင်အမည် *</label><input id="v50SWdNm" class="v50-input"/>
        <label class="v50-lbl">ဖုန်း / ဘဏ်အကောင့်နံပါတ် *</label><input id="v50SWdNo" class="v50-input"/>
        <button type="button" id="v50SWdGo" class="v50-btn v50-btn-success v50-btn-block" style="margin-top:12px;">ဘဏ်သို့ ငွေထုတ်လွှာ တင်သွင်းမည်</button>
        ${wdList.length ? `<div style="margin-top:10px;font-size:12px;">${wdList.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(w.bankName)} (${V.esc(w.accountNumber)}) — ${Number(w.netMmk).toLocaleString()} K</span><strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelector('#v50SWdGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v50/wallet/withdraw'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ amountMmk: Number(b.querySelector('#v50SWdAmt').value || 0), bankName: b.querySelector('#v50SWdBk').value, accountName: b.querySelector('#v50SWdNm').value.trim(), accountNumber: b.querySelector('#v50SWdNo').value.trim() }) })).json();
          if (d.ok) { V.toast(d.message || 'ငွေထုတ်လွှာ တင်သွင်းပြီးပါပြီ'); openStudioFinanceModal('withdraw'); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'gameid') {
        b.innerHTML = `<div class="v50-card" style="font-size:12px;color:#CBD5E1;">Game ID ထည့်၍ ဖွင့်ထားမှသာ Viewer များဘက်တွင် စိန်/UC လက်ဆောင်စနစ် ပေါ်လာပါမည်။</div>
          <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:8px 0;"><input type="checkbox" id="v50GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <select id="v50GgGm" class="v50-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>Mobile Legends (Diamonds)</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG Mobile (UC)</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire (Diamonds)</option><option value="ALL" ${cfg.game === 'ALL' ? 'selected' : ''}>All Games</option></select>
          <label class="v50-lbl">Game ID *</label><input id="v50GgId" class="v50-input" value="${V.esc(cfg.gameId || '')}"/>
          <label class="v50-lbl">Server ID</label><input id="v50GgSrv" class="v50-input" value="${V.esc(cfg.serverId || '')}"/>
          <button type="button" id="v50GgSv" class="v50-btn v50-btn-primary v50-btn-block" style="margin-top:12px;">သိမ်းဆည်းမည်</button>`;
        b.querySelector('#v50GgSv').onclick = async () => {
          const d = await (await fetch(V.api('/api/v50/studio/gift-config'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#v50GgOn').checked, game: b.querySelector('#v50GgGm').value, gameId: b.querySelector('#v50GgId').value.trim(), serverId: b.querySelector('#v50GgSrv').value.trim() }) })).json();
          if (d.ok) { V.toast('သိမ်းဆည်းပြီးပါပြီ'); ov.remove(); } else V.toast(d.error || 'Error', false);
        };
      } else {
        b.innerHTML = `<div class="v50-card"><strong style="font-size:13px;color:#38BDF8;">Studio AI Voice Assistant</strong><input id="v50AiQ" class="v50-input" style="margin:8px 0;" placeholder="လက်ဆောင်ပေးသူ ကျေးဇူးတင်စကား ပြောပေးပါ"/><button type="button" id="v50AiGo" class="v50-btn v50-btn-primary v50-btn-sm">AI စာထုတ် &amp; အသံဖတ်ပြ</button><div id="v50AiRes" style="margin-top:8px;font-size:12px;color:#FDE047;"></div></div>
        <div class="v50-card"><strong style="font-size:13px;color:#FCA5A5;">မကြိုက်သော Viewer ကို Channel မှ Block မည်</strong><div style="display:flex;gap:6px;margin-top:8px;"><input id="v50BlkIn" class="v50-input" placeholder="TV-XXXXXX"/><button type="button" id="v50BlkGo" class="v50-btn v50-btn-danger v50-btn-sm">Block</button></div><div style="margin-top:8px;font-size:12px;">${blocked.length ? blocked.map((x) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;"><span>${V.esc(x.userName)} (${V.esc(x.userId)})</span><button type="button" class="v50-btn v50-btn-sm v50-unb" data-uid="${V.esc(x.userId)}">Unblock</button></div>`).join('') : '<div style="color:#94A3B8;">Block ထားသူ မရှိသေးပါ။</div>'}</div></div>`;
        b.querySelector('#v50AiGo').onclick = async () => { const d = await (await fetch(V.api('/api/v50/studio/ai-assist'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ prompt: b.querySelector('#v50AiQ').value.trim(), lang: localStorage.getItem('tcg_lang') || 'my' }) })).json(); if (d.ok) { b.querySelector('#v50AiRes').textContent = d.reply; V.speakGiftVoice(d.reply); } };
        b.querySelector('#v50BlkGo').onclick = async () => { const uid = b.querySelector('#v50BlkIn').value.trim(); if (!uid) return; await fetch(V.api('/api/v50/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: uid }) }); openStudioFinanceModal('aiblock'); };
        b.querySelectorAll('.v50-unb').forEach((ub) => { ub.onclick = async () => { await fetch(V.api('/api/v50/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: ub.dataset.uid, unblock: true }) }); openStudioFinanceModal('aiblock'); }; });
      }
    };
    ov.querySelectorAll('[data-sft]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.sft; ov.querySelectorAll('[data-sft]').forEach((x) => x.classList.toggle('active', x === tb)); draw(); }; });
    draw();
  }

  function cleanStudioAndWireApk() {
    document.querySelectorAll('button, a, div, span').forEach((el) => {
      if (el.children.length > 4) return;
      const txt = (el.textContent || '').trim();
      if (/Check Studio Update|Studio Update/i.test(txt) && el.matches('button, a, .st-menu-item, .st-list-item, .menu-row')) { el.remove(); return; }
      if (/18\+\s*KYC|Apply for Official Blue Mark|Blue Mark/i.test(txt) && el.matches('button, a, .st-menu-item, .st-list-item, .menu-row')) {
        el.innerHTML = el.innerHTML.replace(/18\+\s*KYC/gi, '၁ လ အခမဲ့ • မျက်နှာစကန် ၃ ဆင့်');
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); V.openBlueMarkWizard(); };
      }
      if (/v4\d\.\d\.\d/i.test(txt) && el.childNodes.length === 1 && el.childNodes[0].nodeType === 3) el.textContent = el.textContent.replace(/v4\d\.\d\.\d/gi, 'v50.0.0');
    });
    document.querySelectorAll('a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"], #stApkDownloadBtn, #stInstallPwaBtn').forEach((el) => {
      if (V.isNativeApp) { el.style.display = 'none'; return; }
      el.onclick = (e) => {
        e.preventDefault(); e.stopPropagation();
        V.openPlayStoreInstallSheet({ title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB', appIconUrl: '/assets/images/studio-logo.png?v=500', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)' });
      };
    });
  }

  function mountProConsole() {
    cleanStudioAndWireApk();
    const liveScreen = document.getElementById('stScreen-live'), monitor = document.getElementById('stMonitorShell');
    if (!liveScreen || !monitor || document.getElementById('v50ProShell')) return;
    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) { window._stWmVisible = false; window._stWmImg = new Image(); }

    const shell = document.createElement('div'); shell.id = 'v50ProShell'; shell.className = 'v50-pro-shell';
    shell.innerHTML = `
      <div class="v50-telemetry">
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          <span id="v50LivePill" class="v50-live-pill">STANDBY • 00:00:00</span>
          <span id="v50SpecLbl" class="v50-pill">${PRESETS[activeQ].label} • Loss: 0.0%</span>
        </div>
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
          <span class="v50-pill v50-pill-gold">Gifts: <strong id="v50GiftBal">0 MMK</strong></span>
          <span class="v50-pill v50-pill-green">EXCELLENT</span>
          ${V.isNativeApp ? '' : '<button type="button" id="v50ApkBtn" class="v50-btn v50-btn-primary v50-btn-sm">Studio APK</button>'}
        </div>
      </div>

      <div class="v50-console-grid">
        <div class="v50-panel">
          <div class="v50-panel-title"><span>Sources &amp; Audio</span><span style="color:#94A3B8;font-size:10.5px;">PRO MIXER</span></div>
          <div class="v50-src-list">
            <button type="button" id="v50SrcCam" class="v50-src-btn active">Camera 1 (Front/Back)</button>
            <button type="button" id="v50SrcDual" class="v50-src-btn">Camera 2 (Dual-Phone)</button>
            <button type="button" id="v50SrcScreen" class="v50-src-btn">Screen Capture</button>
            <button type="button" id="v50SrcScene" class="v50-src-btn">Scene: Regular / Match</button>
          </div>
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:7px;">
            <label style="font-size:11.5px;color:#94A3B8;">Voice Mic (<strong id="v50MicVal">100%</strong>)<input id="v50MicRange" type="range" min="0" max="200" value="100" style="width:100%;"/></label>
            <label style="font-size:11.5px;color:#94A3B8;">Game Audio (<strong id="v50GameVal">100%</strong>)<input id="v50GameRange" type="range" min="0" max="150" value="100" style="width:100%;"/></label>
          </div>
        </div>

        <div>
          <div id="v50MonitorSlot"></div>
          <div class="v50-stage-strip">
            <button type="button" id="v50BtnFlip" class="v50-btn v50-btn-sm">Camera Flip</button>
            <button type="button" id="v50BtnMute" class="v50-btn v50-btn-sm">Mute Audio</button>
            <button type="button" id="v50BtnAspect" class="v50-btn v50-btn-sm">16:9 / 9:16</button>
            <button type="button" id="v50BtnDrag" class="v50-btn v50-btn-sm">Drag: OFF</button>
            <button type="button" id="v50BtnFs" class="v50-btn v50-btn-sm">Fullscreen</button>
          </div>
          <div class="v50-panel" style="margin-top:8px;">
            <div class="v50-panel-title"><span>Scoreboard &amp; Overlays</span><div style="display:flex;gap:5px;"><button type="button" id="v50BtnWin" class="v50-btn v50-btn-sm">Winner</button><button type="button" id="v50BtnSync" class="v50-btn v50-btn-primary v50-btn-sm">Sync Live</button></div></div>
            <div class="v50-score-board">
              <div class="v50-team-box"><input id="v50TeamA" class="v50-input" style="padding:6px 8px;font-size:12px;" value="TEAM ALPHA"/><div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;"><button type="button" id="v50ScAM" class="v50-btn v50-btn-sm">-</button><strong id="v50ScAV" style="font-size:20px;color:#38BDF8;">0</strong><button type="button" id="v50ScAP" class="v50-btn v50-btn-primary v50-btn-sm">+</button></div></div>
              <div class="v50-team-box red"><input id="v50TeamB" class="v50-input" style="padding:6px 8px;font-size:12px;" value="TEAM OMEGA"/><div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;"><button type="button" id="v50ScBM" class="v50-btn v50-btn-sm">-</button><strong id="v50ScBV" style="font-size:20px;color:#FB7185;">0</strong><button type="button" id="v50ScBP" class="v50-btn v50-btn-danger v50-btn-sm">+</button></div></div>
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;"><input id="v50TickInp" class="v50-input" style="padding:7px 10px;font-size:12px;" placeholder="Live scrolling ticker..."/><button type="button" id="v50TickBtn" class="v50-btn v50-btn-sm">Update Ticker</button></div>
          </div>
        </div>

        <div class="v50-panel v50-chat-wrap">
          <div class="v50-panel-title"><span>Live Chat &amp; Gifts</span><span class="v50-pill">MOD READY</span></div>
          <div id="v50ChatPin" style="padding:7px 9px;border-radius:9px;margin-bottom:7px;background:rgba(37,99,235,0.18);font-size:11.5px;">Pinned: Welcome to TIVO STUDIO!</div>
          <div id="v50ChatGift" style="display:none;padding:8px 10px;border-radius:10px;margin-bottom:7px;background:rgba(250,204,21,0.14);border:1px solid #FACC15;font-size:12px;color:#FEF08A;font-weight:800;"></div>
          <div id="v50ChatFeed" class="v50-chat-feed"><div style="color:#64748B;text-align:center;padding:24px 8px;">Live စတင်လိုက်သည်နှင့် Viewer Chat နှင့် Gift များ ဤနေရာတွင် ပေါ်ပါမည်။</div></div>
          <form id="v50ChatForm" style="display:flex;gap:6px;margin-top:8px;"><input id="v50ChatInp" class="v50-input" style="padding:8px 10px;font-size:12.5px;" placeholder="Message viewers..."/><button type="submit" class="v50-btn v50-btn-primary v50-btn-sm">SEND</button></form>
        </div>
      </div>

      <div class="v50-bottom-bar">
        <div class="v50-q-group">${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="v50-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="v50BtnEx" class="v50-btn v50-btn-gold v50-btn-sm">လက်ဆောင်လဲ &amp; ဘဏ်ထုတ်</button>
          <button type="button" id="v50BtnSet" class="v50-btn v50-btn-sm">စိန်/UC • AI • Block</button>
          <button type="button" id="v50BtnBm" class="v50-btn v50-btn-primary v50-btn-sm">Blue Mark (၁ လ အခမဲ့)</button>
          <button type="button" id="v50BtnGoLive" class="v50-btn v50-btn-danger">GO LIVE</button>
        </div>
      </div>`;

    monitor.parentNode.insertBefore(shell, monitor);
    shell.querySelector('#v50MonitorSlot').appendChild(monitor);

    shell.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ); shell.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b)); document.getElementById('v50SpecLbl').textContent = `${PRESETS[activeQ].label} • Loss: 0.0%`; V.toast(`Quality: ${activeQ}`); }; });
    shell.querySelector('#v50SrcCam').onclick = () => { if (!clickIf(['#stStartCamBtn', '#stCamBtn', '#stToggleCamBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v50SrcScreen').onclick = () => { if (!clickIf(['#stStartScreenBtn', '#stScreenBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v50SrcDual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    shell.querySelector('#v50SrcScene').onclick = () => document.querySelector('[data-st-nav="match"]')?.click();
    shell.querySelector('#v50BtnFlip').onclick = () => { if (!clickIf(['#stFlipCamBtn', '#stSwitchCamBtn'])) V.toast('ကင်မရာဖွင့်ပြီးမှ လှည့်နိုင်ပါမည်'); };
    shell.querySelector('#v50BtnAspect').onclick = () => { if (!clickIf(['#stAspectToggleBtn', '#stAspectBtn'])) V.toast('Aspect Ratio ချိန်ညှိပြီး'); };
    shell.querySelector('#v50BtnMute').onclick = () => { audioMuted = !audioMuted; shell.querySelector('#v50BtnMute').textContent = audioMuted ? 'Unmute Audio' : 'Mute Audio'; shell.querySelector('#v50BtnMute').classList.toggle('v50-btn-danger', audioMuted); const mc = document.getElementById('stMicToggle') || document.getElementById('stMicChk'); if (mc) { mc.checked = !audioMuted; mc.dispatchEvent(new Event('change')); } };
    shell.querySelector('#v50BtnDrag').onclick = () => { const on = document.body.classList.toggle('v50-drag-on'); shell.querySelector('#v50BtnDrag').textContent = on ? 'Drag: ON' : 'Drag: OFF'; shell.querySelector('#v50BtnDrag').classList.toggle('v50-btn-success', on); V.toast(on ? 'Canvas ပေါ်မှ Overlay များ ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ ပုံမှန်အပေါ်/အောက် ဆွဲနိုင်ပါပြီ'); };
    shell.querySelector('#v50BtnFs').onclick = () => { if (!document.fullscreenElement) monitor.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); };
    shell.querySelector('#v50MicRange').oninput = (e) => { document.getElementById('v50MicVal').textContent = `${e.target.value}%`; const o = document.getElementById('stMicGain') || document.getElementById('stMicGainSlider'); if (o) { o.value = String(Number(e.target.value) / 100); o.dispatchEvent(new Event('input')); } };
    shell.querySelector('#v50GameRange').oninput = (e) => { document.getElementById('v50GameVal').textContent = `${e.target.value}%`; const o = document.getElementById('stGameGain') || document.getElementById('stIntGainSlider'); if (o) { o.value = String(Number(e.target.value) / 100); o.dispatchEvent(new Event('input')); } };

    const syncSc = () => { document.getElementById('v50ScAV').textContent = String(scoreA); document.getElementById('v50ScBV').textContent = String(scoreB); const nA = document.getElementById('stTeamAName'), nB = document.getElementById('stTeamBName'); if (nA) nA.value = document.getElementById('v50TeamA').value; if (nB) nB.value = document.getElementById('v50TeamB').value; };
    shell.querySelector('#v50ScAP').onclick = () => { scoreA += 1; syncSc(); clickIf(['#stTeamAPlus', '#stScAPlus']); };
    shell.querySelector('#v50ScAM').onclick = () => { scoreA = Math.max(0, scoreA - 1); syncSc(); clickIf(['#stTeamAMinus', '#stScAMinus']); };
    shell.querySelector('#v50ScBP').onclick = () => { scoreB += 1; syncSc(); clickIf(['#stTeamBPlus', '#stScBPlus']); };
    shell.querySelector('#v50ScBM').onclick = () => { scoreB = Math.max(0, scoreB - 1); syncSc(); clickIf(['#stTeamBMinus', '#stScBMinus']); };
    shell.querySelector('#v50BtnWin').onclick = () => { winnerOn = !winnerOn; shell.querySelector('#v50BtnWin').classList.toggle('v50-btn-gold', winnerOn); clickIf([scoreA >= scoreB ? '#stWinABtn' : '#stWinBBtn']); };
    shell.querySelector('#v50TickBtn').onclick = () => { const ot = document.getElementById('stTickerInput') || document.getElementById('stTickerInp'); if (ot) ot.value = shell.querySelector('#v50TickInp').value.trim(); clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn']); V.toast('Ticker Updated'); };
    shell.querySelector('#v50BtnSync').onclick = () => { syncSc(); clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn']); V.toast('Live Sync ပြီးပါပြီ'); };
    shell.querySelector('#v50BtnEx').onclick = () => openStudioFinanceModal('exchange');
    shell.querySelector('#v50BtnSet').onclick = () => openStudioFinanceModal('gameid');
    shell.querySelector('#v50BtnBm').onclick = () => V.openBlueMarkWizard();
    shell.querySelector('#v50ApkBtn')?.addEventListener('click', () => V.openPlayStoreInstallSheet({ title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB', appIconUrl: '/assets/images/studio-logo.png?v=500', fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)' }));

    const goBtn = shell.querySelector('#v50BtnGoLive');
    goBtn.onclick = () => {
      if (!isLive) { isLive = true; liveSec = 0; goBtn.textContent = 'END STREAM'; const p = document.getElementById('v50LivePill'); p.classList.add('onair'); clearInterval(liveTimer); liveTimer = setInterval(() => { liveSec += 1; p.textContent = `LIVE • ${fmtHMS(liveSec)}`; }, 1000); clickIf(['#stGoLiveBtn', '#stStartLiveBtn']); }
      else { isLive = false; clearInterval(liveTimer); goBtn.textContent = 'GO LIVE'; const p = document.getElementById('v50LivePill'); p.classList.remove('onair'); p.textContent = 'STANDBY • 00:00:00'; clickIf(['#stStopLiveBtn', '#stEndLiveBtn']); }
    };

    shell.querySelector('#v50ChatForm').onsubmit = (e) => {
      e.preventDefault();
      const inp = shell.querySelector('#v50ChatInp'), val = inp.value.trim(); if (!val) return; inp.value = '';
      const oi = document.getElementById('stCmInput') || document.getElementById('stChatInput'), of = document.getElementById('stCmForm') || document.getElementById('stChatForm');
      if (oi && of) { oi.value = val; of.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
    };
    if (typeof io === 'function') {
      try {
        const s = io();
        s.on('live:room-new-comment', (c) => {
          if (!c) return;
          const f = document.getElementById('v50ChatFeed'); if (!f) return;
          if (f.children.length === 1 && !f.firstElementChild.dataset.msg) f.innerHTML = '';
          const r = document.createElement('div'); r.dataset.msg = '1'; r.style.cssText = 'padding:7px 9px;border-radius:9px;background:#13203A;display:flex;justify-content:space-between;gap:6px;';
          r.innerHTML = `<span><strong style="color:${c.isHost ? '#38BDF8' : '#FACC15'};">${V.esc(c.name)}:</strong> ${V.esc(c.text)}</span><span style="display:flex;gap:4px;"><button type="button" class="v50-btn v50-btn-sm v50-mpin" style="min-height:22px;padding:1px 6px;font-size:10px;">PIN</button><button type="button" class="v50-btn v50-btn-danger v50-btn-sm v50-mban" style="min-height:22px;padding:1px 6px;font-size:10px;">BAN</button></span>`;
          r.querySelector('.v50-mpin').onclick = () => { document.getElementById('v50ChatPin').textContent = `Pinned: ${c.name}: ${c.text}`; };
          r.querySelector('.v50-mban').onclick = async () => { if (!c.userId || c.userId === 'guest') return; await fetch(V.api('/api/v50/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: c.userId, userName: c.name }) }); V.toast(`${c.name} ကို Block ပြီးပါပြီ`); };
          f.appendChild(r); f.scrollTop = f.scrollHeight;
        });
        s.on('live:room-gift', (g) => {
          if (!g) return;
          const gb = document.getElementById('v50ChatGift'); if (gb) { gb.style.display = 'block'; gb.textContent = `${g.senderName} sent ${g.giftName} (+${Number(g.amountMmk || 0).toLocaleString()} MMK)`; }
          V.speakGiftVoice(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
          refreshFinance();
        });
      } catch (_) {}
    }
    refreshFinance();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountProConsole, 350));
  else setTimeout(mountProConsole, 350);
})();
