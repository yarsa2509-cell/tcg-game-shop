(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V48;
  if (!V) return;

  const PRESETS = {
    '480p':    { label: '480p • 1.2 Mbps • 24 FPS',   fps: 24, bitrate: 1200000 },
    '720p':    { label: '720p • 2.5 Mbps • 30 FPS',   fps: 30, bitrate: 2500000 },
    '1080p':   { label: '1080p • 4.5 Mbps • 30 FPS',  fps: 30, bitrate: 4500000 },
    '1080p60': { label: '1080p60 • 6.0 Mbps • 60 FPS', fps: 60, bitrate: 6000000 },
  };
  let activeQ = localStorage.getItem('tivo_st_quality') || '1080p60';
  if (!PRESETS[activeQ]) activeQ = '720p';
  let studioState = null;
  let liveSec = 0, liveTimer = null;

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

  async function refreshStudioState() {
    if (!V.getToken()) return;
    try {
      const d = await (await fetch(V.api('/api/v48/studio/gift-config'), { headers: V.authHdr(), cache: 'no-store' })).json();
      if (d.ok) {
        studioState = d;
        const balEl = document.getElementById('v48StGiftMmk');
        if (balEl) balEl.textContent = `${Number(d.balance?.availableMmk || 0).toLocaleString()} MMK`;
      }
    } catch (_) {}
  }

  // Unified Stream Settings Modal (Tabbed: Diamond/UC Gift ID | Cashout & Wallet | AI Voice & Viewer Block | Blue Mark)
  async function openStreamSettingsModal(initialTab = 'gamegift') {
    await refreshStudioState();
    const cfg = studioState?.giftConfig || { acceptGameGifts: false, game: 'MLBB', gameId: '', serverId: '' };
    const bal = studioState?.balance || { availableMmk: 0, totalEarnedMmk: 0, withdrawnMmk: 0 };
    const rules = studioState?.withdrawalRules || { minMmk: 10000, maxDailyMmk: 500000, feePercent: 5, minTransferMmk: 1000 };
    const blocked = studioState?.blockedViewers || [];
    const wds = studioState?.withdrawals || [];
    let tab = initialTab, wdMode = 'shop_wallet';

    document.getElementById('v48StSetModal')?.remove();
    const ov = document.createElement('div'); ov.id = 'v48StSetModal'; ov.className = 'v48-modal-ov open';
    ov.innerHTML = `<div class="v48-modal-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15.5px;">TIVO STUDIO Stream Settings</strong>
        <button type="button" id="v48SsCls" class="v48-btn v48-btn-sm">✕</button>
      </div>
      <div class="v48-tab-row">
        <button type="button" class="v48-tab-btn ${tab === 'gamegift' ? 'active' : ''}" data-sst="gamegift">စိန်/UC ID</button>
        <button type="button" class="v48-tab-btn ${tab === 'cashout' ? 'active' : ''}" data-sst="cashout">ငွေထုတ်/လဲ</button>
        <button type="button" class="v48-tab-btn ${tab === 'aiblock' ? 'active' : ''}" data-sst="aiblock">AI &amp; Block</button>
      </div>
      <div id="v48SsBody"></div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v48SsCls').onclick = () => ov.remove();

    const drawTab = () => {
      const b = ov.querySelector('#v48SsBody');
      if (tab === 'gamegift') {
        b.innerHTML = `<div class="v48-card" style="font-size:12px;color:#CBD5E1;">သင်၏ Game ID ထည့်၍ ဖွင့်ထားမှသာ Viewer များဘက်တွင် စိန်/UC လက်ဆောင်ပေးသည့်စနစ် ပေါ်လာမည်ဖြစ်ပြီး မထည့်ထားပါက ထိုစနစ် လုံးဝမပေါ်ပါ။</div>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin:8px 0;cursor:pointer;"><input type="checkbox" id="v48GgOn" ${cfg.acceptGameGifts ? 'checked' : ''}/><span>Live တွင် စိန် / UC လက်ဆောင် လက်ခံမည်</span></label>
          <label class="v48-lbl">ဂိမ်းအမျိုးအစား</label>
          <select id="v48GgGame" class="v48-select"><option value="MLBB" ${cfg.game === 'MLBB' ? 'selected' : ''}>Mobile Legends (Diamonds)</option><option value="PUBG" ${cfg.game === 'PUBG' ? 'selected' : ''}>PUBG Mobile (UC)</option><option value="Free Fire" ${cfg.game === 'Free Fire' ? 'selected' : ''}>Free Fire (Diamonds)</option><option value="ALL" ${cfg.game === 'ALL' ? 'selected' : ''}>All Games</option></select>
          <label class="v48-lbl">သင့် Game ID *</label><input id="v48GgId" class="v48-input" value="${V.esc(cfg.gameId || '')}" placeholder="123456789"/>
          <label class="v48-lbl">Server / Zone ID</label><input id="v48GgSrv" class="v48-input" value="${V.esc(cfg.serverId || '')}" placeholder="1234"/>
          <button type="button" id="v48GgSv" class="v48-btn v48-btn-primary v48-btn-block" style="margin-top:12px;">သိမ်းဆည်းမည်</button>`;
        b.querySelector('#v48GgSv').onclick = async () => {
          const d = await (await fetch(V.api('/api/v48/studio/gift-config'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ acceptGameGifts: b.querySelector('#v48GgOn').checked, game: b.querySelector('#v48GgGame').value, gameId: b.querySelector('#v48GgId').value.trim(), serverId: b.querySelector('#v48GgSrv').value.trim() }) })).json();
          if (d.ok) { V.toast('စိန်/UC လက်ဆောင် ID သိမ်းပြီးပါပြီ'); ov.remove(); refreshStudioState(); } else V.toast(d.error || 'Error', false);
        };
      } else if (tab === 'cashout') {
        b.innerHTML = `<div class="v48-card" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
          <div><small style="color:#94A3B8;font-size:11px;">လက်ကျန်</small><strong style="display:block;color:#FACC15;">${Number(bal.availableMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:11px;">စုစုပေါင်း</small><strong style="display:block;color:#38BDF8;">${Number(bal.totalEarnedMmk).toLocaleString()} K</strong></div>
          <div><small style="color:#94A3B8;font-size:11px;">ထုတ်ပြီး</small><strong style="display:block;color:#34D399;">${Number(bal.withdrawnMmk).toLocaleString()} K</strong></div>
        </div>
        <div class="v48-tab-row"><button type="button" class="v48-tab-btn active" data-wdm="shop_wallet">TIVO SHOP Wallet</button><button type="button" class="v48-tab-btn" data-wdm="bank">ဘဏ်သို့ ငွေထုတ်</button></div>
        <div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">Wallet ပြောင်း အနည်းဆုံး ${Number(rules.minTransferMmk).toLocaleString()} K • ဘဏ်ထုတ် အနည်းဆုံး ${Number(rules.minMmk).toLocaleString()} K (တစ်နေ့ အများဆုံး ${Number(rules.maxDailyMmk).toLocaleString()} K • ဝန်ဆောင်ခ ${rules.feePercent}%)</div>
        <input id="v48WdAmt" type="number" class="v48-input" placeholder="ထုတ်ယူမည့် ပမာဏ (MMK)"/>
        <div id="v48WdBank" style="display:none;margin-top:8px;">
          <select id="v48WdBk" class="v48-select"><option value="KBZPay">KBZPay</option><option value="WavePay">WavePay</option><option value="AYA Pay">AYA Pay</option><option value="uab Pay">uab Pay / Bank</option></select>
          <input id="v48WdNm" class="v48-input" style="margin-top:6px;" placeholder="အကောင့်ပိုင်ရှင်အမည် *"/>
          <input id="v48WdNo" class="v48-input" style="margin-top:6px;" placeholder="ဖုန်း / အကောင့်နံပါတ် *"/>
        </div>
        <button type="button" id="v48WdGo" class="v48-btn v48-btn-success v48-btn-block" style="margin-top:10px;">အတည်ပြု ထုတ်ယူမည်</button>
        ${wds.length ? `<div style="margin-top:10px;font-size:12px;">${wds.slice(0, 6).map((w) => `<div style="padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.14);">${V.esc(w.mode)} • ${Number(w.netMmk).toLocaleString()} K • <strong>${V.esc(w.status)}</strong></div>`).join('')}</div>` : ''}`;
        b.querySelectorAll('[data-wdm]').forEach((tb) => { tb.onclick = () => { wdMode = tb.dataset.wdm; b.querySelectorAll('[data-wdm]').forEach((x) => x.classList.toggle('active', x === tb)); b.querySelector('#v48WdBank').style.display = wdMode === 'bank' ? 'block' : 'none'; }; });
        b.querySelector('#v48WdGo').onclick = async () => {
          const d = await (await fetch(V.api('/api/v48/studio/withdraw'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ mode: wdMode, amountMmk: Number(b.querySelector('#v48WdAmt').value || 0), bankName: b.querySelector('#v48WdBk').value, accountName: b.querySelector('#v48WdNm').value.trim(), accountNumber: b.querySelector('#v48WdNo').value.trim() }) })).json();
          if (d.ok) { V.toast(d.message || 'အောင်မြင်ပါပြီ'); ov.remove(); refreshStudioState(); } else V.toast(d.error || 'Error', false);
        };
      } else {
        b.innerHTML = `<div class="v48-card"><strong style="font-size:13px;color:#38BDF8;">Studio AI Voice Assistant</strong>
          <input id="v48AiQ" class="v48-input" style="margin:8px 0;" placeholder="လက်ဆောင်ပေးသူ ကျေးဇူးတင်စကား ပြောပေးပါ"/>
          <button type="button" id="v48AiGo" class="v48-btn v48-btn-primary v48-btn-sm">AI စာထုတ် &amp; အသံဖတ်ပြ</button>
          <div id="v48AiRes" style="margin-top:8px;font-size:12px;color:#FDE047;"></div>
        </div>
        <div class="v48-card"><strong style="font-size:13px;color:#FCA5A5;">မကြိုက်သော Viewer ကို Channel မှ Block မည်</strong>
          <div style="display:flex;gap:6px;margin-top:8px;"><input id="v48BlkIn" class="v48-input" placeholder="TV-XXXXXX"/><button type="button" id="v48BlkGo" class="v48-btn v48-btn-danger v48-btn-sm">Block</button></div>
          <div style="margin-top:8px;font-size:12px;">${blocked.length ? blocked.map((x) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid rgba(148,163,184,0.14);"><span>${V.esc(x.userName)} (${V.esc(x.userId)})</span><button type="button" class="v48-btn v48-btn-sm v48-unb" data-uid="${V.esc(x.userId)}">Unblock</button></div>`).join('') : '<div style="color:#94A3B8;">Block ထားသူ မရှိသေးပါ။</div>'}</div>
        </div>`;
        b.querySelector('#v48AiGo').onclick = async () => { const d = await (await fetch(V.api('/api/v48/studio/ai-assist'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ prompt: b.querySelector('#v48AiQ').value.trim(), lang: localStorage.getItem('tcg_lang') || 'my' }) })).json(); if (d.ok) { b.querySelector('#v48AiRes').textContent = d.reply; V.speakGiftVoice(d.reply); } };
        b.querySelector('#v48BlkGo').onclick = async () => { const uid = b.querySelector('#v48BlkIn').value.trim(); if (!uid) return; await fetch(V.api('/api/v48/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: uid }) }); V.toast('Blocked'); openStreamSettingsModal('aiblock'); };
        b.querySelectorAll('.v48-unb').forEach((ub) => { ub.onclick = async () => { await fetch(V.api('/api/v48/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: ub.dataset.uid, unblock: true }) }); openStreamSettingsModal('aiblock'); }; });
      }
    };
    ov.querySelectorAll('[data-sst]').forEach((tb) => { tb.onclick = () => { tab = tb.dataset.sst; ov.querySelectorAll('[data-sst]').forEach((x) => x.classList.toggle('active', x === tb)); drawTab(); }; });
    drawTab();
  }

  function formatHMS(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }

  
  function mountStudioHeaderApkButton() {
    if (V.isNativeApp) return;
    document.querySelectorAll('#stInstallPwaBtn, #stApkDownloadBtn, a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"]').forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault(); e.stopPropagation();
        V.openPlayStoreInstallSheet({
          title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
          appIconUrl: '/assets/images/studio-logo.png?v=481', promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-STUDIO.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
          fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
        });
      };
    });
    if (!document.getElementById('v48StTopApkBtn')) {
      const target = document.querySelector('#stAuthGate .st-card, #stAuthGate, header .topbar-right, header');
      if (target) {
        const b = document.createElement('button');
        b.type = 'button'; b.id = 'v48StTopApkBtn'; b.className = 'v48-btn v48-btn-primary v48-btn-sm';
        b.style.margin = '8px 0';
        b.textContent = 'TIVO STUDIO APK သွင်းရန်';
        b.onclick = () => V.openPlayStoreInstallSheet({
          title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
          appIconUrl: '/assets/images/studio-logo.png?v=481', promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-STUDIO.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
          fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
        });
        target.appendChild(b);
      }
    }
  }

  window._v48OpenStreamSettings = openStreamSettingsModal;
  function mountStudioProConsole() {
    mountStudioHeaderApkButton();
    document.body.classList.add('v48-studio-page');
    // Ensure default TIVO STUDIO logo never renders over live video
    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) { window._stWmVisible = false; window._stWmImg = new Image(); }
    // Remove any legacy duplicate v46/v47 docks!
    document.querySelectorAll('#v46StudioProBar, #v47StudioDeck').forEach((el) => el.remove());

    const monitor = document.getElementById('stMonitorShell') || document.querySelector('#stScreen-live');
    if (!monitor || document.getElementById('v48StTelemetry')) return;

    // 1. Top Broadcast Telemetry Bar matching mockups 1000025668 & 1000025670
    const tel = document.createElement('div'); tel.id = 'v48StTelemetry'; tel.className = 'v48-st-telemetry';
    tel.innerHTML = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span id="v48StLivePill" class="v48-st-live-badge">STANDBY • 00:00:00</span>
        <span id="v48StSpecLbl" style="color:#94A3B8;font-weight:700;">${PRESETS[activeQ].label} • Loss: 0.0%</span>
      </div>
      <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
        <span class="v48-pill v48-pill-gold"><strong id="v48StGiftMmk">0 MMK</strong></span>
        <span class="v48-pill v48-pill-green">EXCELLENT</span>
        ${V.isNativeApp ? '' : '<button type="button" id="v48StInstallApp" class="v48-btn v48-btn-primary v48-btn-sm">Studio APK သွင်းရန်</button>'}
      </div>`;
    monitor.parentNode.insertBefore(tel, monitor);

    // 2. Bottom Quality Presets + Stream Settings Dock matching mockups 1000025668 & 1000025670
    const dock = document.createElement('div'); dock.id = 'v48StDock'; dock.className = 'v48-st-bottom-dock';
    dock.innerHTML = `<div class="v48-q-pills" id="v48QPills">
        ${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="v48-q-pill ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button type="button" id="v48StFlip" class="v48-btn v48-btn-sm">Camera Flip</button>
        <button type="button" id="v48StAsp" class="v48-btn v48-btn-sm">9:16 / 16:9</button>
        <button type="button" id="v48StDual" class="v48-btn v48-btn-sm">Dual-Phone</button>
        <button type="button" id="v48StSetBtn" class="v48-btn v48-btn-primary v48-btn-sm">Stream Settings</button>
        <button type="button" id="v48StCashBtn" class="v48-btn v48-btn-gold v48-btn-sm">ငွေထုတ်/လဲ</button>
        <button type="button" id="v48StBmBtn" class="v48-btn v48-btn-sm">Blue Mark</button>
      </div>`;
    monitor.parentNode.insertBefore(dock, monitor.nextSibling);

    dock.querySelectorAll('[data-q]').forEach((b) => {
      b.onclick = () => {
        activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
        dock.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b));
        document.getElementById('v48StSpecLbl').textContent = `${PRESETS[activeQ].label} • Loss: 0.0%`;
        V.toast(`Quality Preset: ${activeQ}`);
      };
    });
    dock.querySelector('#v48StFlip').onclick = () => document.getElementById('stFlipCamBtn')?.click();
    dock.querySelector('#v48StAsp').onclick = () => document.getElementById('stAspectToggleBtn')?.click();
    dock.querySelector('#v48StDual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    dock.querySelector('#v48StSetBtn').onclick = () => openStreamSettingsModal('gamegift');
    dock.querySelector('#v48StCashBtn').onclick = () => openStreamSettingsModal('cashout');
    dock.querySelector('#v48StBmBtn').onclick = () => V.openBlueMarkModal();
    tel.querySelector('#v48StInstallApp')?.addEventListener('click', () => {
      V.openPlayStoreInstallSheet({
        title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
        appIconUrl: '/assets/images/studio-logo.png?v=480', promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-STUDIO.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
        fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
      });
    });

    // Live On-Air Timer Sync with existing Go Live / Stop Live buttons
    document.getElementById('stGoLiveBtn')?.addEventListener('click', () => {
      clearInterval(liveTimer); liveSec = 0;
      const p = document.getElementById('v48StLivePill'); if (p) p.classList.add('onair');
      liveTimer = setInterval(() => { liveSec += 1; if (p) p.textContent = `LIVE • ${formatHMS(liveSec)}`; }, 1000);
    });
    document.getElementById('stStopLiveBtn')?.addEventListener('click', () => {
      clearInterval(liveTimer);
      const p = document.getElementById('v48StLivePill');
      if (p) { p.classList.remove('onair'); p.textContent = 'STANDBY • 00:00:00'; }
    });

    refreshStudioState();
  }

  
  // === V482_STUDIO_SCROLL_CLICK_WATCHDOG ===
  function unlockStudioScrollAndClicks() {
    document.documentElement.classList.add('v48-studio-html');
    document.body.classList.add('v48-studio-page');
    document.documentElement.style.overflowY = 'auto';
    document.body.style.overflowY = 'auto';
    document.body.style.position = 'static';
    document.querySelectorAll('.modal-overlay, .st-modal-ov, .v48-modal-ov, .v48-gad-ov, .v48-gp-drawer-bg, #tivoOfficialAdOverlay').forEach((el) => {
      const cs = getComputedStyle(el);
      if (!el.classList.contains('open') && !el.classList.contains('active') && cs.position === 'fixed') {
        el.style.pointerEvents = 'none';
        if (cs.opacity === '0' || cs.visibility === 'hidden') el.style.display = 'none';
      }
    });
    const dock = document.getElementById('v48StDock');
    if (dock && !document.getElementById('v48DragModeBtn')) {
      const grp = dock.querySelector('div:last-child') || dock;
      const db = document.createElement('button');
      db.type = 'button'; db.id = 'v48DragModeBtn'; db.className = 'v48-btn v48-btn-sm';
      db.textContent = 'ဆွဲရွှေ့မုဒ်: OFF';
      db.onclick = () => {
        const on = document.body.classList.toggle('v48-drag-mode');
        db.textContent = on ? 'ဆွဲရွှေ့မုဒ်: ON' : 'ဆွဲရွှေ့မုဒ်: OFF';
        db.classList.toggle('v48-btn-success', on);
        V.toast(on ? 'Canvas ပေါ်မှ Logo/Scoreboard ကို လက်ဖြင့်ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ အပေါ်/အောက် ပုံမှန်ဆွဲနိုင်ပါပြီ');
      };
      grp.insertBefore(db, grp.firstChild);
    }
    const wireFallback = (btnId, selectors, msg) => {
      const btn = document.getElementById(btnId);
      if (!btn || btn.dataset.v48Wired) return;
      btn.dataset.v48Wired = '1';
      btn.onclick = () => {
        for (const sel of selectors) {
          const t = document.querySelector(sel);
          if (t) {
            t.click();
            if (sel.includes('sources')) setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 180);
            return;
          }
        }
        V.toast(msg);
      };
    };
    wireFallback('v48StFlip', ['#stFlipCamBtn', '#stSwitchCamBtn', '[data-action="flip-cam"]'], 'ကင်မရာဖွင့်ပြီးမှ ရှေ့/နောက် လှည့်နိုင်ပါမည်');
    wireFallback('v48StAsp', ['#stAspectToggleBtn', '#stAspectBtn', '[data-action="aspect"]'], '9:16 / 16:9 ချိန်ညှိပြီးပါပြီ');
    wireFallback('v48StDual', ['[data-st-nav="sources"]', '#stGenPairBtn'], 'Sources အကွက်တွင် Pair Code ထုတ်၍ ဖုန်း ၂ လုံးချိတ်နိုင်ပါသည်');

    document.querySelectorAll('[data-st-nav]').forEach((navBtn) => {
      if (navBtn.dataset.v48NavGuard) return;
      navBtn.dataset.v48NavGuard = '1';
      navBtn.addEventListener('click', () => {
        const name = navBtn.getAttribute('data-st-nav');
        const scr = document.getElementById('stScreen-' + name);
        if (scr && !scr.classList.contains('active')) {
          document.querySelectorAll('.st-screen').forEach((s) => s.classList.remove('active'));
          scr.classList.add('active');
          document.querySelectorAll('[data-st-nav]').forEach((b) => b.classList.toggle('active', b === navBtn));
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  }
  window.addEventListener('error', (e) => { console.warn('[Studio Guard]', e.message); });
  // removed in v49 for zero lag

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(() => { mountStudioProConsole(); unlockStudioScrollAndClicks(); }, 450));
  else setTimeout(mountStudioProConsole, 500);
})();
