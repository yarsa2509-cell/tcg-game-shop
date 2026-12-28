(function () {
  'use strict';
  if (!location.pathname.toLowerCase().includes('studio')) return;
  const V = window.TIVO_V48;

  document.documentElement.classList.add('v49-studio-html');
  document.body.classList.add('v49-studio-page');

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

  function cleanStudioLegacyItems() {
    document.querySelectorAll('#v48StTelemetry, #v48StDock, #v47StudioDeck, #v46StudioProBar').forEach((el) => el.remove());
    document.querySelectorAll('button, a, div, span').forEach((el) => {
      if (el.children.length > 4) return;
      const txt = (el.textContent || '').trim();
      if (/Check Studio Update|Studio Update|အပ်ဒိတ်စစ်/i.test(txt) && el.matches('button, a, .st-menu-item, .st-list-item, .menu-row')) {
        el.remove();
        return;
      }
      if (/18\+\s*KYC|Apply for Official Blue Mark/i.test(txt) && el.matches('button, a, .st-menu-item, .st-list-item, .menu-row')) {
        el.innerHTML = el.innerHTML.replace(/18\+\s*KYC/gi, 'Zero-ID • 100% Security PIN');
        el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); V?.openBlueMarkModal?.(); };
      }
      if (/v4[0-8]\.\d\.\d/i.test(txt) && el.childNodes.length === 1 && el.childNodes[0].nodeType === 3) {
        el.textContent = el.textContent.replace(/v4[0-8]\.\d\.\d/gi, 'v49.0.0');
      }
    });
    document.querySelectorAll('a[href*="/api/studio-apk"], a[href*="TIVO-STUDIO.apk"], #stApkDownloadBtn').forEach((el) => {
      if (V?.isNativeApp) { el.style.display = 'none'; return; }
      el.onclick = (e) => {
        e.preventDefault(); e.stopPropagation();
        V?.openPlayStoreInstallSheet?.({
          title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
          appIconUrl: '/assets/images/studio-logo.png?v=490', promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-STUDIO.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
          fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
        });
      };
    });
  }

  function mountProConsole() {
    cleanStudioLegacyItems();
    const liveScreen = document.getElementById('stScreen-live');
    const monitor = document.getElementById('stMonitorShell');
    if (!liveScreen || !monitor || document.getElementById('v49ProShell')) return;

    if (window._stWmImg && /studio-logo\.png/i.test(window._stWmImg.src || '')) {
      window._stWmVisible = false;
      window._stWmImg = new Image();
    }

    const shell = document.createElement('div');
    shell.id = 'v49ProShell';
    shell.className = 'v49-pro-shell';
    shell.innerHTML = `
      <div class="v49-telemetry">
        <div class="v49-tel-left">
          <span id="v49LivePill" class="v49-live-pill">STANDBY • 00:00:00</span>
          <span id="v49SpecLbl" class="v49-stat-chip">${PRESETS[activeQ].label} • Loss: 0.0%</span>
        </div>
        <div class="v49-tel-right">
          <span class="v49-stat-chip">Viewers: <strong id="v49ViewCnt">0</strong></span>
          <span class="v49-stat-chip gold">Gifts: <strong id="v49GiftBal">0 MMK</strong></span>
          <span class="v49-stat-chip good">EXCELLENT</span>
          ${V?.isNativeApp ? '' : '<button type="button" id="v49ApkBtn" class="v48-btn v48-btn-primary v48-btn-sm">Studio APK</button>'}
        </div>
      </div>

      <div class="v49-console-grid">
        <div class="v49-panel" id="v49LeftPanel">
          <div class="v49-panel-title"><span>Sources &amp; Audio</span><span style="color:#94A3B8;font-size:10.5px;">PRO MIXER</span></div>
          <div class="v49-src-list">
            <button type="button" id="v49SrcCam" class="v49-src-btn active">Camera 1 (Front/Back)</button>
            <button type="button" id="v49SrcDual" class="v49-src-btn">Camera 2 (Dual-Phone)</button>
            <button type="button" id="v49SrcScreen" class="v49-src-btn">Screen Capture</button>
            <button type="button" id="v49SrcScene" class="v49-src-btn">Scene: Regular / Match</button>
          </div>
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:7px;">
            <label style="font-size:11.5px;color:#94A3B8;">Voice Mic (<strong id="v49MicVal">100%</strong>)<input id="v49MicRange" type="range" min="0" max="200" value="100" style="width:100%;margin-top:3px;"/></label>
            <label style="font-size:11.5px;color:#94A3B8;">Game Audio (<strong id="v49GameVal">100%</strong>)<input id="v49GameRange" type="range" min="0" max="150" value="100" style="width:100%;margin-top:3px;"/></label>
          </div>
        </div>

        <div id="v49CenterCol">
          <div id="v49MonitorSlot"></div>

          <div class="v49-stage-strip">
            <button type="button" id="v49BtnFlip" class="v48-btn v48-btn-sm">Camera Flip</button>
            <button type="button" id="v49BtnMute" class="v48-btn v48-btn-sm">Mute Audio</button>
            <button type="button" id="v49BtnAspect" class="v48-btn v48-btn-sm">16:9 / 9:16</button>
            <button type="button" id="v49BtnDrag" class="v48-btn v48-btn-sm">Drag: OFF</button>
            <button type="button" id="v49BtnFs" class="v48-btn v48-btn-sm">Fullscreen</button>
          </div>

          <div class="v49-panel" style="margin-top:8px;">
            <div class="v49-panel-title">
              <span>Scoreboard &amp; Overlays</span>
              <div style="display:flex;gap:5px;">
                <button type="button" id="v49BtnWinner" class="v48-btn v48-btn-sm">Winner Banner</button>
                <button type="button" id="v49BtnSync" class="v48-btn v48-btn-primary v48-btn-sm">Sync Live</button>
              </div>
            </div>
            <div class="v49-score-board">
              <div class="v49-team-box">
                <input id="v49TeamA" class="v48-input" style="padding:6px 8px;font-size:12px;" value="TEAM ALPHA"/>
                <div class="v49-score-ctrl">
                  <button type="button" id="v49ScAM" class="v48-btn v48-btn-sm">-</button>
                  <span id="v49ScAV" class="v49-score-num" style="color:#38BDF8;">0</span>
                  <button type="button" id="v49ScAP" class="v48-btn v48-btn-primary v48-btn-sm">+</button>
                </div>
              </div>
              <div class="v49-team-box red">
                <input id="v49TeamB" class="v48-input" style="padding:6px 8px;font-size:12px;" value="TEAM OMEGA"/>
                <div class="v49-score-ctrl">
                  <button type="button" id="v49ScBM" class="v48-btn v48-btn-sm">-</button>
                  <span id="v49ScBV" class="v49-score-num" style="color:#FB7185;">0</span>
                  <button type="button" id="v49ScBP" class="v48-btn v48-btn-danger v48-btn-sm">+</button>
                </div>
              </div>
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;">
              <input id="v49TickerInp" class="v48-input" style="padding:7px 10px;font-size:12px;" placeholder="Live scrolling ticker text..."/>
              <button type="button" id="v49TickerBtn" class="v48-btn v48-btn-sm">Update Ticker</button>
            </div>
          </div>
        </div>

        <div class="v49-panel v49-chat-wrap">
          <div class="v49-panel-title"><span>Live Chat &amp; Gifts</span><span class="v48-pill">MOD READY</span></div>
          <div id="v49ChatPin" class="v49-chat-pin">Pinned: Welcome to TIVO STUDIO! Top up at TIVO SHOP.</div>
          <div id="v49ChatGift" class="v49-chat-gift"></div>
          <div id="v49ChatFeed" class="v49-chat-feed"><div style="color:#64748B;text-align:center;padding:24px 8px;">Live စတင်လိုက်သည်နှင့် Viewer Chat နှင့် Gift များ ဤနေရာတွင် ချက်ချင်းပေါ်ပါမည်။</div></div>
          <form id="v49ChatForm" class="v49-chat-form">
            <input id="v49ChatInp" class="v48-input" style="padding:8px 10px;font-size:12.5px;" placeholder="Message viewers..."/>
            <button type="submit" class="v48-btn v48-btn-primary v48-btn-sm">SEND</button>
          </form>
        </div>
      </div>

      <div class="v49-bottom-bar">
        <div class="v49-q-group" id="v49QGroup">
          ${['480p', '720p', '1080p', '1080p60'].map((k) => `<button type="button" class="v49-q-btn ${activeQ === k ? 'active' : ''}" data-q="${k}">${k}</button>`).join('')}
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="v49BtnSettings" class="v48-btn v48-btn-sm">Stream Settings (စိန်/UC • ငွေထုတ် • AI)</button>
          <button type="button" id="v49BtnGoLive" class="v48-btn v48-btn-danger">GO LIVE</button>
        </div>
      </div>
    `;

    monitor.parentNode.insertBefore(shell, monitor);
    shell.querySelector('#v49MonitorSlot').appendChild(monitor);

    shell.querySelectorAll('[data-q]').forEach((b) => {
      b.onclick = () => {
        activeQ = b.dataset.q; localStorage.setItem('tivo_st_quality', activeQ);
        shell.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('active', x === b));
        document.getElementById('v49SpecLbl').textContent = `${PRESETS[activeQ].label} • Loss: 0.0%`;
        V?.toast?.(`Quality: ${activeQ}`);
      };
    });

    shell.querySelector('#v49SrcCam').onclick = () => { if (!clickIf(['#stStartCamBtn', '#stCamBtn', '#stToggleCamBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v49SrcScreen').onclick = () => { if (!clickIf(['#stStartScreenBtn', '#stScreenBtn'])) document.querySelector('[data-st-nav="sources"]')?.click(); };
    shell.querySelector('#v49SrcDual').onclick = () => { document.querySelector('[data-st-nav="sources"]')?.click(); setTimeout(() => document.getElementById('stGenPairBtn')?.scrollIntoView({ behavior: 'smooth' }), 150); };
    shell.querySelector('#v49SrcScene').onclick = () => { document.querySelector('[data-st-nav="match"]')?.click(); };
    shell.querySelector('#v49BtnFlip').onclick = () => { if (!clickIf(['#stFlipCamBtn', '#stSwitchCamBtn'])) V?.toast?.('ကင်မရာဖွင့်ပြီးမှ ရှေ့/နောက် လှည့်နိုင်ပါမည်'); };
    shell.querySelector('#v49BtnAspect').onclick = () => { if (!clickIf(['#stAspectToggleBtn', '#stAspectBtn'])) V?.toast?.('Aspect Ratio ချိန်ညှိပြီး'); };
    shell.querySelector('#v49BtnMute').onclick = () => {
      audioMuted = !audioMuted;
      shell.querySelector('#v49BtnMute').textContent = audioMuted ? 'Unmute Audio' : 'Mute Audio';
      shell.querySelector('#v49BtnMute').classList.toggle('v48-btn-danger', audioMuted);
      const micChk = document.getElementById('stMicToggle') || document.getElementById('stMicChk');
      if (micChk) { micChk.checked = !audioMuted; micChk.dispatchEvent(new Event('change')); }
    };
    shell.querySelector('#v49BtnDrag').onclick = () => {
      const on = document.body.classList.toggle('v49-drag-on');
      shell.querySelector('#v49BtnDrag').textContent = on ? 'Drag: ON' : 'Drag: OFF';
      shell.querySelector('#v49BtnDrag').classList.toggle('v48-btn-success', on);
      V?.toast?.(on ? 'Canvas ပေါ်မှ Logo/Scoreboard ကို ဆွဲရွှေ့နိုင်ပါပြီ' : 'စာမျက်နှာ အပေါ်/အောက် ပုံမှန်ဆွဲနိုင်ပါပြီ');
    };
    shell.querySelector('#v49BtnFs').onclick = () => {
      if (!document.fullscreenElement) monitor.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    };

    shell.querySelector('#v49MicRange').oninput = (e) => {
      document.getElementById('v49MicVal').textContent = `${e.target.value}%`;
      const orig = document.getElementById('stMicGain') || document.getElementById('stMicGainSlider');
      if (orig) { orig.value = String(Number(e.target.value) / 100); orig.dispatchEvent(new Event('input')); }
    };
    shell.querySelector('#v49GameRange').oninput = (e) => {
      document.getElementById('v49GameVal').textContent = `${e.target.value}%`;
      const orig = document.getElementById('stGameGain') || document.getElementById('stIntGainSlider');
      if (orig) { orig.value = String(Number(e.target.value) / 100); orig.dispatchEvent(new Event('input')); }
    };

    const syncScores = () => {
      document.getElementById('v49ScAV').textContent = String(scoreA);
      document.getElementById('v49ScBV').textContent = String(scoreB);
      const oA = document.getElementById('stTeamAScore'), oB = document.getElementById('stTeamBScore');
      if (oA) oA.textContent = String(scoreA);
      if (oB) oB.textContent = String(scoreB);
      const nA = document.getElementById('stTeamAName'), nB = document.getElementById('stTeamBName');
      if (nA) nA.value = document.getElementById('v49TeamA').value;
      if (nB) nB.value = document.getElementById('v49TeamB').value;
    };
    shell.querySelector('#v49ScAP').onclick = () => { scoreA += 1; syncScores(); clickIf(['#stTeamAPlus', '#stScAPlus']); };
    shell.querySelector('#v49ScAM').onclick = () => { scoreA = Math.max(0, scoreA - 1); syncScores(); clickIf(['#stTeamAMinus', '#stScAMinus']); };
    shell.querySelector('#v49ScBP').onclick = () => { scoreB += 1; syncScores(); clickIf(['#stTeamBPlus', '#stScBPlus']); };
    shell.querySelector('#v49ScBM').onclick = () => { scoreB = Math.max(0, scoreB - 1); syncScores(); clickIf(['#stTeamBMinus', '#stScBMinus']); };
    shell.querySelector('#v49BtnWinner').onclick = () => {
      winnerOn = !winnerOn;
      shell.querySelector('#v49BtnWinner').classList.toggle('v48-btn-gold', winnerOn);
      if (!clickIf([scoreA >= scoreB ? '#stWinABtn' : '#stWinBBtn'])) V?.toast?.(winnerOn ? 'Winner Banner ဖွင့်ပြီး' : 'Winner Banner ပိတ်ပြီး');
    };
    shell.querySelector('#v49TickerBtn').onclick = () => {
      const txt = shell.querySelector('#v49TickerInp').value.trim();
      const origT = document.getElementById('stTickerInput') || document.getElementById('stTickerInp');
      if (origT) origT.value = txt;
      clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn', '#stApplyOverlayBtn']);
      V?.toast?.('Ticker ချက်ချင်းပြောင်းပြီးပါပြီ');
    };
    shell.querySelector('#v49BtnSync').onclick = () => { syncScores(); clickIf(['#stSyncMatchBtn', '#stSyncMetaBtn']); V?.toast?.('Live Sync ပြီးပါပြီ'); };

    const goBtn = shell.querySelector('#v49BtnGoLive');
    goBtn.onclick = () => {
      if (!isLive) {
        isLive = true; liveSec = 0; goBtn.textContent = 'END STREAM';
        const pill = document.getElementById('v49LivePill'); pill.classList.add('onair');
        clearInterval(liveTimer);
        liveTimer = setInterval(() => { liveSec += 1; pill.textContent = `LIVE • ${fmtHMS(liveSec)}`; }, 1000);
        clickIf(['#stGoLiveBtn', '#stStartLiveBtn']);
      } else {
        isLive = false; clearInterval(liveTimer); goBtn.textContent = 'GO LIVE';
        const pill = document.getElementById('v49LivePill'); pill.classList.remove('onair'); pill.textContent = 'STANDBY • 00:00:00';
        clickIf(['#stStopLiveBtn', '#stEndLiveBtn']);
      }
    };

    shell.querySelector('#v49BtnSettings').onclick = () => {
      if (window._v48OpenStreamSettings) window._v48OpenStreamSettings('gamegift');
      else V?.toast?.('Stream Settings ဖွင့်နေသည်');
    };
    shell.querySelector('#v49ApkBtn')?.addEventListener('click', () => {
      V?.openPlayStoreInstallSheet?.({
        title: 'TIVO STUDIO Official App', appDeveloper: 'TIVO STUDIO Official', appRating: '4.9', appCategory: 'Video Tools', appSize: '15 MB',
        appIconUrl: '/assets/images/studio-logo.png?v=490', promoHeadline: 'သွင်းရန် နှိပ်လိုက်သည်နှင့် TIVO-STUDIO.apk ကို ဖုန်း Download ဖိုဒါထဲ တန်းသွင်းပေးပါမည်',
        fileUrl: '/api/v48/download-studio-apk', fileName: 'TIVO-STUDIO.apk', fileLabel: 'သွင်းရန် (TIVO STUDIO APK)',
      });
    });

    shell.querySelector('#v49ChatForm').onsubmit = (e) => {
      e.preventDefault();
      const inp = shell.querySelector('#v49ChatInp'), val = inp.value.trim(); if (!val) return;
      inp.value = '';
      const origIn = document.getElementById('stCmInput') || document.getElementById('stChatInput');
      const origForm = document.getElementById('stCmForm') || document.getElementById('stChatForm');
      if (origIn && origForm) { origIn.value = val; origForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
    };

    if (typeof io === 'function') {
      try {
        const s = io();
        s.on('live:room-new-comment', (c) => {
          if (!c) return;
          const feed = document.getElementById('v49ChatFeed'); if (!feed) return;
          if (feed.children.length === 1 && !feed.firstElementChild.classList.contains('v49-chat-row')) feed.innerHTML = '';
          const row = document.createElement('div'); row.className = 'v49-chat-row';
          row.innerHTML = `<div style="min-width:0;flex:1;"><strong style="color:${c.isHost ? '#38BDF8' : '#FACC15'};">${V.esc(c.name)}:</strong> ${V.esc(c.text)}</div><div class="v49-mod-btns"><button type="button" class="v49-mod-btn v49-m-pin">PIN</button><button type="button" class="v49-mod-btn ban v49-m-ban">BAN</button></div>`;
          row.querySelector('.v49-m-pin').onclick = () => { document.getElementById('v49ChatPin').textContent = `Pinned: ${c.name}: ${c.text}`; V?.toast?.('Pinned comment'); };
          row.querySelector('.v49-m-ban').onclick = async () => {
            if (!c.userId || c.userId === 'guest') return;
            await fetch(V.api('/api/v48/studio/block-viewer'), { method: 'POST', headers: V.authHdr(), body: JSON.stringify({ userId: c.userId, userName: c.name }) });
            V?.toast?.(`${c.name} ကို Block ပြီးပါပြီ`);
          };
          feed.appendChild(row); feed.scrollTop = feed.scrollHeight;
        });
        s.on('live:room-gift', (g) => {
          if (!g) return;
          const gb = document.getElementById('v49ChatGift');
          if (gb) { gb.style.display = 'block'; gb.textContent = `${g.senderName} sent ${g.giftName} (+${Number(g.amountMmk || 0).toLocaleString()} MMK)${g.message ? ' — ' + g.message : ''}`; }
          V?.speakGiftVoice?.(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
        });
      } catch (_) {}
    }

    if (V?.getToken?.()) {
      fetch(V.api('/api/v48/studio/gift-config'), { headers: V.authHdr(), cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => { if (d.ok) document.getElementById('v49GiftBal').textContent = `${Number(d.balance?.availableMmk || 0).toLocaleString()} MMK`; })
        .catch(() => {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mountProConsole, 350));
  else setTimeout(mountProConsole, 350);
})();
