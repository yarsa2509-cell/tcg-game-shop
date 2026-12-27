(function () {
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => `${API_BASE}${p}`;
  const socket = io(API_BASE || undefined);
  const qs = new URLSearchParams(location.search);

  let authPin = sessionStorage.getItem('tivo_admin_pin') || '';
  let streamerKey = qs.get('key') || sessionStorage.getItem('tivo_streamer_key') || '';
  const pairParam = qs.get('pair') || '';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hdr = () => ({
    'Content-Type': 'application/json',
    ...(authPin ? { 'x-admin-pin': authPin } : {}),
    ...(streamerKey ? { 'x-streamer-key': streamerKey } : {}),
  });

  function showBanner(msg, ok = true) {
    const b = document.getElementById('stBanner');
    if (!b) return;
    b.style.display = 'block';
    b.className = ok ? 'adm-card' : 'adm-card';
    b.style.borderColor = ok ? 'rgba(16,185,129,0.6)' : 'rgba(239,68,68,0.65)';
    b.style.background = ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.16)';
    b.style.padding = '10px 14px';
    b.style.fontWeight = '800';
    b.style.fontSize = '13px';
    b.textContent = msg;
    clearTimeout(window._stBanT);
    window._stBanT = setTimeout(() => { b.style.display = 'none'; }, 4200);
  }

  function fileToB64(file) {
    return new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => res('');
      r.readAsDataURL(file);
    });
  }

  // =========================================================================
  // PHONE 2 WIRELESS CAMERA / SCREEN SENDER MODE (?pair=XXXXXX)
  // =========================================================================
  if (pairParam) {
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stPhone2Pane').style.display = 'block';
    document.getElementById('p2CodeInp').value = pairParam;
    document.getElementById('stRoleLabel').textContent = 'Phone 2 Wireless Camera / Game Screen Sender';

    let p2Stream = null;
    let p2Pc = null;
    let p2HostId = '';

    const stopP2 = () => {
      if (p2Pc) { try { p2Pc.close(); } catch (_) {} p2Pc = null; }
      if (p2Stream) { p2Stream.getTracks().forEach((t) => t.stop()); p2Stream = null; }
      document.getElementById('p2StatusPill').textContent = 'ရပ်ထားသည်';
      document.getElementById('p2StatusPill').className = 'slip-pill yellow';
      document.getElementById('p2StopBtn').disabled = true;
      document.getElementById('p2ConnectBtn').disabled = false;
    };

    async function startP2Capture() {
      const src = document.getElementById('p2SourceSel').value;
      const aud = document.getElementById('p2AudioSel').value;
      const facing = src === 'rear_cam' ? 'environment' : 'user';
      if (src === 'screen_internal') {
        if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('ဤ Browser တွင် စခရင်ဖမ်းမရပါ — ကင်မရာကို ရွေးပါ');
        const st = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: 30 }, audio: aud !== 'mute' });
        if (aud === 'mute') st.getAudioTracks().forEach((t) => t.stop());
        return st;
      }
      const audioConstraint = aud === 'mic_clear' ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false;
      return navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: audioConstraint,
      });
    }

    document.getElementById('p2ConnectBtn').onclick = async () => {
      const code = document.getElementById('p2CodeInp').value.trim();
      if (!code) return showBanner('Pair Code ထည့်ပါ', false);
      try {
        stopP2();
        p2Stream = await startP2Capture();
        const pv = document.getElementById('p2PreviewVid');
        pv.srcObject = p2Stream;
        const clar = document.getElementById('p2ClaritySel').value;
        pv.style.filter = clar === 'studio_bright' ? 'brightness(1.12) contrast(1.08) saturate(1.08)' : clar === 'hd_crisp' ? 'contrast(1.08) saturate(1.06)' : 'none';

        socket.emit('studio:pair-join', { pairCode: code, label: document.getElementById('p2SourceSel').value }, async (ack) => {
          if (!ack?.ok) { stopP2(); return showBanner(ack?.error || 'ချိတ်ဆက်မရပါ', false); }
          p2HostId = ack.hostSocketId;
          p2Pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
          p2Stream.getTracks().forEach((tr) => p2Pc.addTrack(tr, p2Stream));
          p2Pc.onicecandidate = (ev) => {
            if (ev.candidate) socket.emit('studio:webrtc-signal', { targetSocketId: p2HostId, pairCode: code, signal: { candidate: ev.candidate } });
          };
          const offer = await p2Pc.createOffer();
          await p2Pc.setLocalDescription(offer);
          socket.emit('studio:webrtc-signal', { targetSocketId: p2HostId, pairCode: code, signal: { sdp: p2Pc.localDescription } });
          document.getElementById('p2StatusPill').textContent = 'LIVE LINKED ✓';
          document.getElementById('p2StatusPill').className = 'slip-pill green';
          document.getElementById('p2StopBtn').disabled = false;
          document.getElementById('p2ConnectBtn').disabled = true;
          showBanner('Phone 1 Studio နှင့် ချိတ်ဆက်ပြီး HD ပို့နေပါပြီ ✓');
        });
      } catch (e) {
        showBanner(`Camera/Screen Error: ${e.message}`, false);
      }
    };

    document.getElementById('p2FlipBtn').onclick = () => {
      const sel = document.getElementById('p2SourceSel');
      sel.value = sel.value === 'front_cam' ? 'rear_cam' : 'front_cam';
      if (p2Stream) document.getElementById('p2ConnectBtn').click();
    };
    document.getElementById('p2StopBtn').onclick = stopP2;

    socket.on('studio:webrtc-signal', async ({ fromSocketId, signal }) => {
      if (!p2Pc || fromSocketId !== p2HostId) return;
      try {
        if (signal.sdp) await p2Pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        if (signal.candidate) await p2Pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      } catch (_) {}
    });
    return;
  }

  // =========================================================================
  // MAIN BROADCAST STUDIO (ADMIN OR APPROVED GUEST STREAMER)
  // =========================================================================
  let currentRoomId = '';
  let pairCode = '';
  let teamALogoB64 = '', teamBLogoB64 = '';
  let teamAImg = new Image(), teamBImg = new Image();
  teamAImg.src = '/assets/images/team-alpha.svg';
  teamBImg.src = '/assets/images/team-omega.svg';

  let onScreenTexts = [
    { id: 'ot-1', text: 'TIVO SHOP Official Live • ၂၄ နာရီ စိန်/UC စတိုး', position: 'bottom_ticker', color: '#38BDF8', active: true },
  ];

  // Live Video & Audio Sources
  let matchStream = null, camStream = null, remoteCamStream = null, micStream = null;
  let matchVid = document.createElement('video'); matchVid.muted = true; matchVid.playsInline = true;
  let camVid = document.createElement('video'); camVid.muted = true; camVid.playsInline = true;
  let remoteVid = document.createElement('video'); remoteVid.muted = true; remoteVid.playsInline = true;
  let hostPcs = new Map();
  let mediaRec = null, audioCtx = null, meterTimer = null, micMuted = false;
  let tickerX = 1280;

  async function tryEnterStudio() {
    const res = await (await fetch(api('/api/studio/auth-check'), { headers: hdr() })).json();
    if (!res.ok) return false;
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stMainPane').style.display = 'block';
    document.getElementById('stRoleLabel').textContent = `${res.role === 'admin' ? 'Admin Studio' : 'Guest Streamer'}: ${res.channelName}`;
    document.getElementById('stCasterInp').value = res.channelName || 'TIVO Official';
    renderTextsEditor();
    renderRoomsList(res.rooms || []);
    startCanvasLoop();
    createPairCode();
    return true;
  }

  document.getElementById('stAuthSubmitBtn').onclick = async () => {
    const v = document.getElementById('stAuthCodeInp').value.trim();
    if (!v) return showBanner('Admin PIN သို့မဟုတ် Streamer Key ထည့်ပါ', false);
    if (v.toUpperCase().startsWith('LIVE-')) {
      streamerKey = v.toUpperCase(); authPin = '';
      sessionStorage.setItem('tivo_streamer_key', streamerKey);
    } else {
      authPin = v; streamerKey = '';
      sessionStorage.setItem('tivo_admin_pin', authPin);
    }
    const ok = await tryEnterStudio();
    if (!ok) showBanner('PIN သို့မဟုတ် Streamer Key မမှန်ကန်ပါ', false);
  };
  if (authPin || streamerKey) tryEnterStudio();

  // Team Logos Upload
  document.getElementById('stTeamALogoFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    teamALogoB64 = await fileToB64(f);
    document.getElementById('stTeamALogoPrev').src = teamALogoB64;
    teamAImg = new Image(); teamAImg.src = teamALogoB64;
  };
  document.getElementById('stTeamBLogoFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    teamBLogoB64 = await fileToB64(f);
    document.getElementById('stTeamBLogoPrev').src = teamBLogoB64;
    teamBImg = new Image(); teamBImg.src = teamBLogoB64;
  };

  // Score +/- Quick Controls (auto-sync live if already live!)
  const bumpScore = (id, delta) => {
    const el = document.getElementById(id);
    el.value = Math.max(0, (Number(el.value) || 0) + delta);
    if (currentRoomId) syncRoomMetadata(false);
  };
  document.getElementById('stScoreAMinus').onclick = () => bumpScore('stScoreAVal', -1);
  document.getElementById('stScoreAPlus').onclick = () => bumpScore('stScoreAVal', 1);
  document.getElementById('stScoreBMinus').onclick = () => bumpScore('stScoreBVal', -1);
  document.getElementById('stScoreBPlus').onclick = () => bumpScore('stScoreBVal', 1);

  // Unlimited On-Screen Texts Editor
  function renderTextsEditor() {
    const box = document.getElementById('stTextsList');
    box.innerHTML = onScreenTexts.map((item, idx) => `
      <div class="st-txt-row">
        <input class="adm-input st-t-val" data-i="${idx}" value="${esc(item.text)}" placeholder="စခရင်ပေါ်ပြမည့်စာ..." />
        <select class="adm-select st-t-pos" data-i="${idx}" style="padding:6px;font-size:11.5px;">
          <option value="bottom_ticker" ${item.position === 'bottom_ticker' ? 'selected' : ''}>အောက်ပြေးစာ</option>
          <option value="top_banner" ${item.position === 'top_banner' ? 'selected' : ''}>အပေါ်ဘား</option>
          <option value="center_badge" ${item.position === 'center_badge' ? 'selected' : ''}>အလယ်ခေါင်းစဉ်</option>
          <option value="promo_bar" ${item.position === 'promo_bar' ? 'selected' : ''}>Promo ဘား</option>
        </select>
        <input type="color" class="st-t-col" data-i="${idx}" value="${esc(item.color || '#38BDF8')}" style="width:38px;height:34px;border:none;background:none;cursor:pointer;" />
        <button type="button" class="adm-btn adm-btn-red st-t-rm" data-i="${idx}" style="padding:6px 9px;">✕</button>
      </div>`).join('');
    box.querySelectorAll('.st-t-val').forEach((el) => { el.oninput = () => { onScreenTexts[Number(el.dataset.i)].text = el.value; }; });
    box.querySelectorAll('.st-t-pos').forEach((el) => { el.onchange = () => { onScreenTexts[Number(el.dataset.i)].position = el.value; }; });
    box.querySelectorAll('.st-t-col').forEach((el) => { el.oninput = () => { onScreenTexts[Number(el.dataset.i)].color = el.value; }; });
    box.querySelectorAll('.st-t-rm').forEach((el) => { el.onclick = () => { onScreenTexts.splice(Number(el.dataset.i), 1); renderTextsEditor(); }; });
  }
  document.getElementById('stAddTextBtn').onclick = () => {
    onScreenTexts.push({ id: `ot-${Date.now()}`, text: '', position: 'promo_bar', color: '#FACC15', active: true });
    renderTextsEditor();
  };

  // Dual-Phone Pairing
  function createPairCode() {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    socket.emit('studio:pair-host', { pairCode: code }, (ack) => {
      if (ack?.ok) {
        pairCode = ack.pairCode;
        document.getElementById('stPairCodePill').textContent = `Pair Code: ${pairCode}`;
      }
    });
  }
  document.getElementById('stGenPairBtn').onclick = createPairCode;
  document.getElementById('stCopyPairLinkBtn').onclick = () => {
    const link = `${location.origin}/studio.html?pair=${encodeURIComponent(pairCode)}`;
    navigator.clipboard?.writeText(link);
    showBanner(`Phone 2 ချိတ်ဆက်လင့်ခ် Copy ကူးပြီးပါပြီ (Code: ${pairCode})`);
  };

  socket.on('studio:pair-guest-joined', ({ guestSocketId, label }) => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    hostPcs.set(guestSocketId, pc);
    pc.onicecandidate = (ev) => {
      if (ev.candidate) socket.emit('studio:webrtc-signal', { targetSocketId: guestSocketId, pairCode, signal: { candidate: ev.candidate } });
    };
    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        remoteCamStream = ev.streams[0];
        remoteVid.srcObject = remoteCamStream;
        remoteVid.play().catch(() => {});
        const b = document.getElementById('stRemoteCamBadge');
        b.textContent = `Phone 2 ချိတ်ပြီး ✓ (${label || 'HD Cam'})`;
        b.className = 'slip-pill green';
        showBanner('Phone 2 ကင်မရာ/စခရင် တိုက်ရိုက်ချိတ်ဆက်ပြီးပါပြီ ✓');
      }
    };
  });

  socket.on('studio:webrtc-signal', async ({ fromSocketId, signal }) => {
    const pc = hostPcs.get(fromSocketId);
    if (!pc) return;
    try {
      if (signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        if (signal.sdp.type === 'offer') {
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          socket.emit('studio:webrtc-signal', { targetSocketId: fromSocketId, pairCode, signal: { sdp: pc.localDescription } });
        }
      }
      if (signal.candidate) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
    } catch (_) {}
  });

  // Local Video/Camera Sources
  document.getElementById('stPickScreenBtn').onclick = async () => {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) return showBanner('ဤဖုန်း Browser တွင် Screen Capture မပံ့ပိုးသေးပါ — Camera သို့မဟုတ် PC Chrome ဖြင့် ဖမ်းနိုင်သည်', false);
      if (matchStream) matchStream.getTracks().forEach((t) => t.stop());
      matchStream = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: 30 }, audio: true });
      matchVid.srcObject = matchStream;
      await matchVid.play().catch(() => {});
      showBanner('Match စခရင် (+ အတွင်းအသံ) ချိတ်ဆက်ပြီးပါပြီ ✓');
    } catch (e) { showBanner(`Screen Error: ${e.message}`, false); }
  };

  async function openLocalCam() {
    try {
      if (camStream) camStream.getTracks().forEach((t) => t.stop());
      const facing = document.getElementById('stCamFacingSel').value;
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      camVid.srcObject = camStream;
      await camVid.play().catch(() => {});
      showBanner(`${facing === 'user' ? 'ရှေ့ကင်မရာ' : 'နောက်ကင်မရာ'} HD ဖွင့်ပြီးပါပြီ ✓`);
    } catch (e) { showBanner(`Camera Error: ${e.message}`, false); }
  }
  document.getElementById('stPickCamBtn').onclick = openLocalCam;
  document.getElementById('stFlipCamBtn').onclick = () => {
    const sel = document.getElementById('stCamFacingSel');
    sel.value = sel.value === 'user' ? 'environment' : 'user';
    openLocalCam();
  };
  document.getElementById('stMuteMicBtn').onclick = () => {
    micMuted = !micMuted;
    if (micStream) micStream.getAudioTracks().forEach((t) => { t.enabled = !micMuted; });
    document.getElementById('stMuteMicBtn').textContent = micMuted ? '🎙 Mic: ပိတ်ထား' : '🎙 Mic: ဖွင့်';
  };

  // =========================================================================
  // REAL-TIME 1280x720 HD PC-OBS BROADCAST CANVAS COMPOSITOR (30 FPS)
  // Matches Esports Broadcast reference (Top Scoreboard + Center Caster Cam + Match + Tickers)
  // =========================================================================
  function startCanvasLoop() {
    const canvas = document.getElementById('studioCanvas');
    const ctx = canvas.getContext('2d');
    const W = 1280, H = 720;

    function drawCover(videoEl, x, y, w, h, filterStr = 'none') {
      if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) {
        ctx.fillStyle = '#0D1526';
        ctx.fillRect(x, y, w, h);
        return false;
      }
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.filter = filterStr;
      const vw = videoEl.videoWidth, vh = videoEl.videoHeight;
      const scale = Math.max(w / vw, h / vh);
      const dw = vw * scale, dh = vh * scale;
      ctx.drawImage(videoEl, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
      return true;
    }

    function frame() {
      ctx.fillStyle = '#060A14';
      ctx.fillRect(0, 0, W, H);

      const layout = document.getElementById('stLayoutSel').value;
      const faceMode = document.getElementById('stFaceFilterSel').value;
      const faceFilter = faceMode === 'bright' ? 'brightness(1.13) contrast(1.09) saturate(1.1)' : faceMode === 'crisp' ? 'brightness(1.05) contrast(1.1) saturate(1.06)' : 'none';
      const casterSource = (remoteVid.readyState >= 2) ? remoteVid : camVid;
      const gameSource = (matchVid.readyState >= 2) ? matchVid : null;

      // 1. Video Layout Composition
      if (layout === 'full_cam') {
        drawCover(casterSource, 0, 0, W, H, faceFilter);
      } else if (layout === 'full_match') {
        drawCover(gameSource || casterSource, 0, 0, W, H, 'none');
      } else if (layout === 'split_side') {
        drawCover(gameSource, 0, 74, 830, H - 122, 'none');
        drawCover(casterSource, 834, 74, W - 834, H - 122, faceFilter);
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3;
        ctx.strokeRect(834, 74, W - 834, H - 122);
      } else if (layout === 'pip_bottom') {
        drawCover(gameSource, 0, 0, W, H, 'none');
        if (casterSource.readyState >= 2) {
          const pw = 320, ph = 200, px = W - pw - 24, py = H - ph - 66;
          drawCover(casterSource, px, py, pw, ph, faceFilter);
          ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3.5; ctx.strokeRect(px, py, pw, ph);
        }
      } else {
        // esports_top_cam — Authentic EPL/MPL Broadcast Layout (Match full background + Crisp Top-Center Caster Box!)
        drawCover(gameSource, 0, 0, W, H, 'none');
        if (casterSource.readyState >= 2) {
          const cw = 360, ch = 208, cx = (W - cw) / 2, cy = 78;
          drawCover(casterSource, cx, cy, cw, ch, faceFilter);
          ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, cw, ch);
          // Caster Name Strip right below Caster Cam
          ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
          ctx.fillRect(cx, cy + ch, cw, 30);
          ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(`🎙 ${document.getElementById('stCasterInp').value || 'TIVO CASTER'} • ON MIC`, W / 2, cy + ch + 20);
        }
      }

      // 2. Pro Top Esports Scoreboard Bar (Blue Side Team A [Score] | Series | [Score] Team B Red Side)
      ctx.fillStyle = 'rgba(6, 10, 20, 0.90)';
      ctx.fillRect(0, 0, W, 68);
      ctx.fillStyle = '#0EA5E9'; ctx.fillRect(0, 66, W / 2, 3);
      ctx.fillStyle = '#EF4444'; ctx.fillRect(W / 2, 66, W / 2, 3);

      const tA = (document.getElementById('stTeamAName').value || 'TEAM A').toUpperCase();
      const tB = (document.getElementById('stTeamBName').value || 'TEAM B').toUpperCase();
      const sA = String(document.getElementById('stScoreAVal').value || '0');
      const sB = String(document.getElementById('stScoreBVal').value || '0');
      const series = (document.getElementById('stSeriesInp').value || 'BO3').toUpperCase();

      // Team A Logo + Name + Score Box
      if (teamAImg.complete && teamAImg.naturalWidth) {
        try { ctx.drawImage(teamAImg, 18, 12, 44, 44); } catch (_) {}
      }
      ctx.fillStyle = '#F8FAFC'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'left';
      ctx.fillText(tA.slice(0, 20), 74, 42);
      ctx.fillStyle = '#0284C7'; ctx.fillRect(420, 10, 56, 48);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 30px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(sA, 448, 44);

      // Center Live Pill & Series Label
      ctx.fillStyle = '#EF4444'; ctx.fillRect(W / 2 - 42, 8, 84, 22);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('● LIVE', W / 2, 24);
      ctx.fillStyle = '#FACC15'; ctx.font = '800 13px system-ui';
      ctx.fillText(series.slice(0, 34), W / 2, 52);

      // Team B Score Box + Name + Logo
      ctx.fillStyle = '#DC2626'; ctx.fillRect(W - 476, 10, 56, 48);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 30px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(sB, W - 448, 44);
      ctx.fillStyle = '#F8FAFC'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'right';
      ctx.fillText(tB.slice(0, 20), W - 74, 42);
      if (teamBImg.complete && teamBImg.naturalWidth) {
        try { ctx.drawImage(teamBImg, W - 62, 12, 44, 44); } catch (_) {}
      }

      // 3. Render ALL Custom On-Screen Texts (Top Banner, Center Badge, Promo Bar & Scrolling Bottom Ticker!)
      const activeTexts = onScreenTexts.filter((x) => x && x.active !== false && String(x.text || '').trim());
      const topBanners = activeTexts.filter((x) => x.position === 'top_banner');
      if (topBanners.length) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.fillRect(24, 78, 360, 32);
        ctx.fillStyle = topBanners[0].color || '#38BDF8';
        ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'left';
        ctx.fillText(topBanners.map((x) => x.text).join('  •  ').slice(0, 48), 36, 99);
      }

      const centerBadges = activeTexts.filter((x) => x.position === 'center_badge');
      if (centerBadges.length) {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
        ctx.fillRect(W / 2 - 260, H - 148, 520, 42);
        ctx.strokeStyle = centerBadges[0].color || '#FACC15'; ctx.lineWidth = 2;
        ctx.strokeRect(W / 2 - 260, H - 148, 520, 42);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 20px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(centerBadges[0].text.slice(0, 46), W / 2, H - 120);
      }

      const promoBars = activeTexts.filter((x) => x.position === 'promo_bar');
      if (promoBars.length) {
        ctx.fillStyle = promoBars[0].color || '#2563EB';
        ctx.fillRect(W / 2 - 310, H - 92, 620, 34);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(promoBars.map((x) => x.text).join('  |  ').slice(0, 72), W / 2, H - 70);
      }

      const tickers = activeTexts.filter((x) => x.position === 'bottom_ticker');
      if (tickers.length) {
        ctx.fillStyle = 'rgba(6, 10, 20, 0.92)';
        ctx.fillRect(0, H - 44, W, 44);
        ctx.fillStyle = tickers[0].color || '#38BDF8';
        ctx.fillRect(0, H - 44, W, 2.5);
        const tickerLine = tickers.map((x) => `★  ${x.text}`).join('        ');
        ctx.font = '800 18px system-ui'; ctx.fillStyle = '#F8FAFC'; ctx.textAlign = 'left';
        const tw = ctx.measureText(tickerLine).width;
        tickerX -= 2.2;
        if (tickerX < -tw - 40) tickerX = W + 20;
        ctx.fillText(tickerLine, tickerX, H - 15);
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Sync Room Metadata to Server (Live Score, Team Logos & Unlimited On-Screen Texts!)
  async function syncRoomMetadata(showToastMsg = true) {
    const payload = {
      id: currentRoomId || undefined,
      kind: 'tournament',
      isLive: true,
      title: document.getElementById('stTitleInp').value.trim() || 'TIVO Official Live',
      game: document.getElementById('stGameInp').value.trim() || 'Mobile Legends: Bang Bang',
      seriesLabel: document.getElementById('stSeriesInp').value.trim(),
      casterName: document.getElementById('stCasterInp').value.trim(),
      channelName: document.getElementById('stCasterInp').value.trim() || 'TIVO SHOP Official',
      layoutMode: document.getElementById('stLayoutSel').value,
      teamAName: document.getElementById('stTeamAName').value.trim(),
      teamBName: document.getElementById('stTeamBName').value.trim(),
      teamAScore: Number(document.getElementById('stScoreAVal').value) || 0,
      teamBScore: Number(document.getElementById('stScoreBVal').value) || 0,
      ...(teamALogoB64 ? { teamALogoBase64: teamALogoB64 } : {}),
      ...(teamBLogoB64 ? { teamBLogoBase64: teamBLogoB64 } : {}),
      onScreenTexts: onScreenTexts.filter((x) => x.text.trim()),
    };
    const d = await (await fetch(api('/api/studio/rooms'), { method: 'POST', headers: hdr(), body: JSON.stringify(payload) })).json();
    if (d.ok && d.room) {
      currentRoomId = d.room.id;
      teamALogoB64 = ''; teamBLogoB64 = '';
      if (showToastMsg) showBanner('Scoreboard, Team Logo နှင့် စာသားများ User ဘက်သို့ ချက်ချင်းပြောင်းပြီးပါပြီ ✓');
      refreshRooms();
      return d.room;
    }
    if (showToastMsg) showBanner(d.error || 'Sync မအောင်မြင်ပါ', false);
    return null;
  }
  document.getElementById('stSyncOverlayBtn').onclick = () => syncRoomMetadata(true);

  // START HD BROADCAST STREAM WITH 3 AUDIO MODES (INTERNAL ONLY / MIXED / MIC ONLY)
  document.getElementById('stGoLiveBtn').onclick = async () => {
    try {
      const rm = await syncRoomMetadata(false);
      if (!rm) return showBanner('Live Room ဖန်တီးမရပါ', false);

      const audioMode = document.getElementById('stAudioModeSel').value;
      if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
      if (audioMode === 'internal_and_mic' || audioMode === 'mic_only') {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false,
          });
        } catch (_) {}
      }

      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      let audioCount = 0;

      const connectStreamAudio = (st) => {
        if (st && st.getAudioTracks().length) {
          const src = audioCtx.createMediaStreamSource(st);
          src.connect(dest);
          src.connect(analyser);
          audioCount++;
        }
      };

      // Strictly respect user's Audio Capture Mode!
      if (audioMode === 'internal_only') {
        connectStreamAudio(matchStream);
        connectStreamAudio(remoteCamStream);
      } else if (audioMode === 'internal_and_mic') {
        connectStreamAudio(matchStream);
        connectStreamAudio(remoteCamStream);
        connectStreamAudio(micStream);
      } else {
        connectStreamAudio(micStream);
        connectStreamAudio(remoteCamStream);
      }

      const canvas = document.getElementById('studioCanvas');
      const canvasStream = canvas.captureStream(30);
      const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...(audioCount > 0 ? dest.stream.getAudioTracks() : []),
      ]);

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      meterTimer = setInterval(() => {
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        document.getElementById('stAudioMeter').style.width = `${Math.min(100, Math.round(avg * 1.7))}%`;
      }, 90);

      const mimes = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
      const mimeType = mimes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || 'video/webm';

      socket.emit('studio:stream-start', { roomId: rm.id, pin: authPin, streamerKey, mimeType, hasAudio: audioCount > 0 }, (ack) => {
        if (!ack?.ok) return showBanner(ack?.error || 'Live စတင်မရပါ', false);
        mediaRec = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 1800000, audioBitsPerSecond: 128000 });
        mediaRec.ondataavailable = async (ev) => {
          if (ev.data && ev.data.size > 0) {
            const buf = await ev.data.arrayBuffer();
            socket.emit('studio:stream-chunk', { roomId: rm.id, chunk: buf });
          }
        };
        mediaRec.start(1000);
        const b = document.getElementById('stLiveBadge');
        b.textContent = '● ON AIR LIVE'; b.classList.add('on');
        document.getElementById('stGoLiveBtn').disabled = true;
        document.getElementById('stStopLiveBtn').disabled = false;
        showBanner('TIVO SHOP HD Broadcast Live စတင်ထုတ်လွှင့်နေပါပြီ ✓');
      });
    } catch (e) {
      showBanner(`Live Error: ${e.message}`, false);
    }
  };

  document.getElementById('stStopLiveBtn').onclick = () => {
    try { if (mediaRec && mediaRec.state !== 'inactive') mediaRec.stop(); } catch (_) {}
    clearInterval(meterTimer);
    document.getElementById('stAudioMeter').style.width = '0%';
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
    socket.emit('studio:stream-stop', { roomId: currentRoomId, removeRoom: true }, () => {
      currentRoomId = '';
      const b = document.getElementById('stLiveBadge');
      b.textContent = 'OFFLINE'; b.classList.remove('on');
      document.getElementById('stGoLiveBtn').disabled = false;
      document.getElementById('stStopLiveBtn').disabled = true;
      showBanner('Live ရပ်တန့်ပြီး ဖျက်ချပြီးပါပြီ ✓');
      refreshRooms();
    });
  };

  // Launch Direct YouTube / Facebook / TikTok Link Room
  document.getElementById('stLaunchExtBtn').onclick = async () => {
    const url = document.getElementById('stExtUrlInp').value.trim();
    if (!url) return showBanner('YouTube / Facebook / TikTok Live URL ထည့်ပါ', false);
    const kind = document.getElementById('stExtKindSel').value;
    const d = await (await fetch(api('/api/studio/rooms'), {
      method: 'POST', headers: hdr(),
      body: JSON.stringify({
        kind,
        isLive: true,
        title: document.getElementById('stTitleInp').value.trim() || 'TIVO Live Stream',
        game: document.getElementById('stGameInp').value.trim() || 'Esports Live',
        channelName: document.getElementById('stCasterInp').value.trim() || 'TIVO SHOP Official',
        streamUrl: url,
        autoEndEnabled: true,
        seriesLabel: document.getElementById('stSeriesInp').value.trim(),
        teamAName: document.getElementById('stTeamAName').value.trim(),
        teamBName: document.getElementById('stTeamBName').value.trim(),
        teamAScore: Number(document.getElementById('stScoreAVal').value) || 0,
        teamBScore: Number(document.getElementById('stScoreBVal').value) || 0,
        onScreenTexts: onScreenTexts.filter((x) => x.text.trim()),
      }),
    })).json();
    if (d.ok) {
      document.getElementById('stExtUrlInp').value = '';
      showBanner('YouTube/Facebook/TikTok Live တိုက်ရိုက်ဖွင့်ပြီးပါပြီ (ပြီးဆုံးလျှင် အလိုအလျောက် ဖျက်ချမည်) ✓');
      refreshRooms();
    } else showBanner(d.error || 'Error', false);
  };

  async function refreshRooms() {
    const d = await (await fetch(api('/api/live/rooms'), { cache: 'no-store' })).json();
    renderRoomsList(d.rooms || []);
  }
  function renderRoomsList(rooms) {
    const box = document.getElementById('stActiveRoomsList');
    box.innerHTML = rooms.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;background:rgba(2,6,23,0.55);border:1px solid rgba(148,163,184,0.18);flex-wrap:wrap;">
        <div style="min-width:0;">
          <strong style="font-size:12.5px;display:block;">🔴 ${esc(r.title)}</strong>
          <span style="font-size:11px;color:#94A3B8;">${esc(r.channelName)} • ${esc(r.activePlatform.toUpperCase())} • ${esc(r.teamA?.name || '')} ${r.teamA?.score ?? 0}:${r.teamB?.score ?? 0} ${esc(r.teamB?.name || '')}</span>
        </div>
        <button type="button" class="adm-btn adm-btn-red st-rm-room" data-id="${esc(r.id)}" style="padding:5px 9px;font-size:11px;">ဖျက်ချမည်</button>
      </div>`).join('') || '<div style="font-size:12px;color:#64748B;">လက်ရှိ လွှင့်နေသော Live Room မရှိသေးပါ</div>';
    box.querySelectorAll('.st-rm-room').forEach((b) => {
      b.onclick = async () => {
        await fetch(api(`/api/studio/rooms/${b.dataset.id}`), { method: 'DELETE', headers: hdr() });
        showBanner('Live ဖျက်ချပြီးပါပြီ ✓');
        refreshRooms();
      };
    });
  }
  socket.on('live:rooms-updated', (p) => renderRoomsList(p?.rooms || []));
})();
