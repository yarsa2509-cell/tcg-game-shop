(function () {
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => `${API_BASE}${p}`;
  const socket = io(API_BASE || undefined);
  const qs = new URLSearchParams(location.search);

  // One-Time Admin Session (reads saved PIN from localStorage/sessionStorage -> ZERO repeated PIN prompts!)
  let authPin = localStorage.getItem('tivo_admin_pin') || sessionStorage.getItem('tivo_admin_pin') || '';
  let streamerKey = qs.get('key') || sessionStorage.getItem('tivo_streamer_key') || '';
  if (qs.get('key')) {
    streamerKey = qs.get('key').trim().toUpperCase();
    sessionStorage.setItem('tivo_streamer_key', streamerKey);
  }
  const pairParam = qs.get('pair') || '';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hdr = () => ({
    'Content-Type': 'application/json',
    ...(streamerKey ? { 'x-streamer-key': streamerKey } : authPin ? { 'x-admin-pin': authPin } : {}),
  });

  function showBanner(msg, ok = true) {
    const b = document.getElementById('stBanner');
    if (!b) return;
    b.style.display = 'block';
    b.className = 'adm-card';
    b.style.borderColor = ok ? 'rgba(16,185,129,0.6)' : 'rgba(239,68,68,0.65)';
    b.style.background = ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.16)';
    b.style.padding = '10px 14px';
    b.style.fontWeight = '800';
    b.style.fontSize = '13px';
    b.textContent = msg;
    clearTimeout(window._stBanT);
    window._stBanT = setTimeout(() => { b.style.display = 'none'; }, 4200);
  }

  function fileToB64(fileOrBlob) {
    return new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => res('');
      r.readAsDataURL(fileOrBlob);
    });
  }

  // =========================================================================
  // MODE A: PHONE 2 WIRELESS CAMERA / GAME SCREEN SENDER (?pair=XXXXXX)
  // =========================================================================
  if (pairParam) {
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stPhone2Pane').style.display = 'block';
    document.getElementById('p2CodeInp').value = pairParam;
    document.getElementById('stRoleLabel').textContent = 'Phone 2 Wireless Camera / Game Screen Sender';

    let p2Stream = null, p2Pc = null, p2HostId = '';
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
      return navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: aud === 'mic_clear' ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false,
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
      } catch (e) { showBanner(`Error: ${e.message}`, false); }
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
  // MODE B: MAIN WEBRTC HD BROADCAST STUDIO (ADMIN OR APPROVED GUEST STREAMER)
  // =========================================================================
  let currentRoomId = '', pairCode = '', camFacing = 'user';
  let teamALogoB64 = '', teamBLogoB64 = '';
  let teamAImg = new Image(), teamBImg = new Image();
  teamAImg.src = '/assets/images/team-alpha.svg';
  teamBImg.src = '/assets/images/team-omega.svg';
  let onScreenTexts = [{ id: 'ot-1', text: 'TIVO SHOP Official Live • ၂၄ နာရီ စိန်/UC စတိုး', position: 'bottom_ticker', color: '#38BDF8', active: true }];

  let matchStream = null, camStream = null, remoteCamStream = null, micStream = null;
  let broadcastStream = null;
  let matchVid = document.createElement('video'); matchVid.muted = true; matchVid.playsInline = true;
  let camVid = document.createElement('video'); camVid.muted = true; camVid.playsInline = true;
  let remoteVid = document.createElement('video'); remoteVid.muted = true; remoteVid.playsInline = true;

  // WebRTC Peer Maps (Phone 2 Guests + Live Viewers!)
  let pairPcs = new Map();
  let viewerPcs = new Map();

  // Audio Mixer + Auto-Recorder State
  let audioCtx = null, intGain = null, micGain = null, meterTimer = null;
  let mediaRec = null, recChunks = [], lastRecBlob = null, lastRecUrl = '', liveStartedAt = 0;

  async function tryEnterStudio() {
    if (!authPin && !streamerKey) return false;
    const res = await (await fetch(api('/api/studio/auth-check'), { headers: hdr() })).json();
    if (!res.ok) return false;
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stMainPane').style.display = 'block';
    document.getElementById('stRoleLabel').textContent = `${res.role === 'admin' ? 'Admin Broadcast Studio' : 'Guest Streamer'}: ${res.channelName}`;
    document.getElementById('stCasterInp').value = res.channelName || 'TIVO SHOP Official';
    renderTextsEditor();
    renderRoomsList(res.rooms || []);
    startCanvasLoop();
    createPairCode();
    return true;
  }

  document.getElementById('stAuthSubmitBtn').onclick = async () => {
    const v = document.getElementById('stAuthCodeInp').value.trim();
    if (!v) return showBanner('Streamer Key ထည့်ပါ', false);
    if (v.toUpperCase().startsWith('LIVE-')) {
      streamerKey = v.toUpperCase();
      sessionStorage.setItem('tivo_streamer_key', streamerKey);
    } else {
      authPin = v;
      localStorage.setItem('tivo_admin_pin', authPin);
      sessionStorage.setItem('tivo_admin_pin', authPin);
    }
    if (!(await tryEnterStudio())) showBanner('Streamer Key မမှန်ကန်ပါ', false);
  };
  tryEnterStudio();

  // Team Logos & Scores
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
  const bumpScore = (id, d) => {
    const el = document.getElementById(id);
    el.value = Math.max(0, (Number(el.value) || 0) + d);
    if (currentRoomId) syncRoomMetadata(false);
  };
  document.getElementById('stScoreAMinus').onclick = () => bumpScore('stScoreAVal', -1);
  document.getElementById('stScoreAPlus').onclick = () => bumpScore('stScoreAVal', 1);
  document.getElementById('stScoreBMinus').onclick = () => bumpScore('stScoreBVal', -1);
  document.getElementById('stScoreBPlus').onclick = () => bumpScore('stScoreBVal', 1);

  // Unlimited On-Screen Texts
  function renderTextsEditor() {
    const box = document.getElementById('stTextsList');
    box.innerHTML = onScreenTexts.map((item, idx) => `
      <div class="st-txt-row">
        <input class="adm-input st-t-val" data-i="${idx}" value="${esc(item.text)}" placeholder="စခရင်ပေါ်ပြမည့်စာ..." />
        <select class="adm-select st-t-pos" data-i="${idx}" style="padding:6px;font-size:11.5px;">
          <option value="bottom_ticker" ${item.position === 'bottom_ticker' ? 'selected' : ''}>အောက်ပြေးစာ</option>
          <option value="promo_bar" ${item.position === 'promo_bar' ? 'selected' : ''}>Promo ဘား</option>
          <option value="top_banner" ${item.position === 'top_banner' ? 'selected' : ''}>အပေါ်ဘား</option>
        </select>
        <input type="color" class="st-t-col" data-i="${idx}" value="${esc(item.color || '#38BDF8')}" style="width:36px;height:32px;border:none;background:none;cursor:pointer;" />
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

  // Independent Audio Mixer Live Gains
  const applyMixerGains = () => {
    if (intGain) intGain.gain.value = document.getElementById('stIntAudToggle').checked ? Number(document.getElementById('stIntAudVol').value) : 0;
    if (micGain) micGain.gain.value = document.getElementById('stMicAudToggle').checked ? Number(document.getElementById('stMicAudVol').value) : 0;
  };
  document.getElementById('stIntAudToggle').onchange = applyMixerGains;
  document.getElementById('stIntAudVol').oninput = applyMixerGains;
  document.getElementById('stMicAudToggle').onchange = applyMixerGains;
  document.getElementById('stMicAudVol').oninput = applyMixerGains;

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
    pairPcs.set(guestSocketId, pc);
    pc.onicecandidate = (ev) => {
      if (ev.candidate) socket.emit('studio:webrtc-signal', { targetSocketId: guestSocketId, pairCode, signal: { candidate: ev.candidate } });
    };
    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        remoteCamStream = ev.streams[0];
        remoteVid.srcObject = remoteCamStream;
        remoteVid.play().catch(() => {});
        const b = document.getElementById('stRemoteCamBadge');
        b.textContent = `Phone 2 ချိတ်ပြီး ✓ (${label || 'HD'})`;
        b.className = 'slip-pill green';
        showBanner('Phone 2 ကင်မရာ/စခရင် တိုက်ရိုက်ချိတ်ဆက်ပြီးပါပြီ ✓');
      }
    };
  });
  socket.on('studio:webrtc-signal', async ({ fromSocketId, signal }) => {
    const pc = pairPcs.get(fromSocketId);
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

  // Local Camera & Screen Capture
  document.getElementById('stPickScreenBtn').onclick = async () => {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) return showBanner('ဖုန်း Browser တွင် Screen Capture မပံ့ပိုးပါ — Camera သို့မဟုတ် PC Chrome ဖြင့် ဖမ်းနိုင်သည်', false);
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
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: camFacing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      camVid.srcObject = camStream;
      await camVid.play().catch(() => {});
      showBanner(`${camFacing === 'user' ? 'ရှေ့ကင်မရာ' : 'နောက်ကင်မရာ'} HD ဖွင့်ပြီးပါပြီ ✓`);
    } catch (e) { showBanner(`Camera Error: ${e.message}`, false); }
  }
  document.getElementById('stPickCamBtn').onclick = openLocalCam;
  document.getElementById('stFlipCamBtn').onclick = () => { camFacing = camFacing === 'user' ? 'environment' : 'user'; openLocalCam(); };

  // =========================================================================
  // 1280x720 HD PC-OBS BROADCAST CANVAS COMPOSITOR (30 FPS)
  // =========================================================================
  function startCanvasLoop() {
    const canvas = document.getElementById('studioCanvas');
    const ctx = canvas.getContext('2d');
    const W = 1280, H = 720;

    function drawCover(v, x, y, w, h, fStr = 'none') {
      if (!v || v.readyState < 2 || !v.videoWidth) {
        ctx.fillStyle = '#0B1220'; ctx.fillRect(x, y, w, h); return false;
      }
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.filter = fStr;
      const sc = Math.max(w / v.videoWidth, h / v.videoHeight);
      const dw = v.videoWidth * sc, dh = v.videoHeight * sc;
      ctx.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
      return true;
    }

    function frame() {
      ctx.fillStyle = '#060A14';
      ctx.fillRect(0, 0, W, H);

      const layout = document.getElementById('stLayoutSel').value;
      const faceMode = document.getElementById('stFaceFilterSel').value;
      const faceFilter = faceMode === 'bright' ? 'brightness(1.13) contrast(1.08) saturate(1.08)' : faceMode === 'crisp' ? 'brightness(1.05) contrast(1.1) saturate(1.06)' : 'none';
      const casterSource = (remoteVid.readyState >= 2) ? remoteVid : camVid;
      const gameSource = (matchVid.readyState >= 2) ? matchVid : null;

      if (layout === 'full_cam') {
        drawCover(casterSource, 0, 0, W, H, faceFilter);
      } else if (layout === 'full_match') {
        drawCover(gameSource || casterSource, 0, 0, W, H, 'none');
      } else if (layout === 'split_side') {
        drawCover(gameSource, 0, 0, 840, H, 'none');
        drawCover(casterSource, 844, 0, W - 844, H, faceFilter);
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3; ctx.strokeRect(844, 0, W - 844, H);
      } else if (layout === 'pip_bottom') {
        drawCover(gameSource, 0, 0, W, H, 'none');
        if (casterSource.readyState >= 2) {
          const pw = 320, ph = 200, px = W - pw - 24, py = H - ph - 24;
          drawCover(casterSource, px, py, pw, ph, faceFilter);
          ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3.5; ctx.strokeRect(px, py, pw, ph);
        }
      } else {
        drawCover(gameSource, 0, 0, W, H, 'none');
        if (casterSource.readyState >= 2) {
          const cw = 360, ch = 208, cx = (W - cw) / 2, cy = 22;
          drawCover(casterSource, cx, cy, cw, ch, faceFilter);
          ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, cw, ch);
          ctx.fillStyle = 'rgba(7, 11, 20, 0.90)'; ctx.fillRect(cx, cy + ch, cw, 28);
          ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(`🎙 ${document.getElementById('stCasterInp').value || 'TIVO CASTER'}`, W / 2, cy + ch + 19);
        }
      }

      // Friendly placeholder when neither screen nor camera has been opened yet
      if (!gameSource && casterSource.readyState < 2) {
        ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('Match စခရင် သို့မဟုတ် ကင်မရာ ဖွင့်ပြီး HD Live စတင်နိုင်ပါသည်', W / 2, H / 2);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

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
      if (showToastMsg) showBanner('Scoreboard, Team Logo နှင့် စာသားများ User ဘက် ချက်ချင်းပြောင်းပြီးပါပြီ ✓');
      refreshRooms();
      return d.room;
    }
    if (showToastMsg) showBanner(d.error || 'Sync မအောင်မြင်ပါ', false);
    return null;
  }
  document.getElementById('stSyncOverlayBtn').onclick = () => syncRoomMetadata(true);

  // =========================================================================
  // REAL-TIME WEBRTC HD BROADCAST TO UNLIMITED VIEWERS + AUTO LOCAL RECORD
  // =========================================================================
  async function attachViewerPeer(viewerSocketId) {
    if (!broadcastStream || !currentRoomId) return;
    if (viewerPcs.has(viewerSocketId)) {
      try { viewerPcs.get(viewerSocketId).close(); } catch (_) {}
      viewerPcs.delete(viewerSocketId);
    }
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    viewerPcs.set(viewerSocketId, pc);
    broadcastStream.getTracks().forEach((tr) => pc.addTrack(tr, broadcastStream));
    pc.onicecandidate = (ev) => {
      if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { candidate: ev.candidate } });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        viewerPcs.delete(viewerSocketId);
        document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`;
      }
    };
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { sdp: pc.localDescription } });
      document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`;
    } catch (_) {}
  }

  socket.on('studio:viewer-joined', ({ roomId, viewerSocketId }) => {
    if (roomId && roomId === currentRoomId && viewerSocketId) attachViewerPeer(viewerSocketId);
  });
  socket.on('studio:viewer-left', ({ viewerSocketId }) => {
    const pc = viewerPcs.get(viewerSocketId);
    if (pc) { try { pc.close(); } catch (_) {} viewerPcs.delete(viewerSocketId); }
    document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`;
  });
  socket.on('live:webrtc-signal', async ({ fromSocketId, roomId, signal }) => {
    if (!roomId || roomId !== currentRoomId) return;
    const pc = viewerPcs.get(fromSocketId);
    if (!pc || !signal) return;
    try {
      if (signal.sdp) await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      if (signal.candidate) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
    } catch (_) {}
  });

  document.getElementById('stGoLiveBtn').onclick = async () => {
    try {
      if (!matchStream && !camStream && !remoteCamStream) {
        await openLocalCam();
      }
      const rm = await syncRoomMetadata(false);
      if (!rm) return showBanner('Live Room ဖန်တီးမရပါ', false);

      // Build clean Web Audio Mixer (Independent Internal Game Audio + External Mic!)
      if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
      if (document.getElementById('stMicAudToggle').checked) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
        } catch (_) {}
      }

      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const analyser = audioCtx.createAnalyser(); analyser.fftSize = 256;
      intGain = audioCtx.createGain();
      micGain = audioCtx.createGain();
      intGain.connect(dest); intGain.connect(analyser);
      micGain.connect(dest); micGain.connect(analyser);
      applyMixerGains();

      if (matchStream && matchStream.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(matchStream).connect(intGain);
      }
      if (remoteCamStream && remoteCamStream.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(remoteCamStream).connect(intGain);
      }
      if (micStream && micStream.getAudioTracks().length) {
        audioCtx.createMediaStreamSource(micStream).connect(micGain);
      }

      const canvas = document.getElementById('studioCanvas');
      const canvasStream = canvas.captureStream(30);
      broadcastStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      meterTimer = setInterval(() => {
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        document.getElementById('stAudioMeter').style.width = `${Math.min(100, Math.round(avg * 1.8))}%`;
      }, 90);

      // Start Local Auto-Recording for Phone Download & Instant Highlight Upload!
      recChunks = []; lastRecBlob = null; liveStartedAt = Date.now();
      document.getElementById('stPostLiveCard').style.display = 'none';
      const mimes = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
      const mimeType = mimes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || 'video/webm';
      try {
        mediaRec = new MediaRecorder(broadcastStream, { mimeType, videoBitsPerSecond: 1800000, audioBitsPerSecond: 128000 });
        mediaRec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) recChunks.push(ev.data); };
        mediaRec.start(1000);
      } catch (_) { mediaRec = null; }

      socket.emit('studio:broadcast-start', { roomId: rm.id, pin: authPin, streamerKey }, (ack) => {
        if (!ack?.ok) return showBanner(ack?.error || 'Live စတင်မရပါ', false);
        const b = document.getElementById('stLiveBadge');
        b.textContent = '● ON AIR WEBRTC HD'; b.classList.add('on');
        document.getElementById('stGoLiveBtn').disabled = true;
        document.getElementById('stStopLiveBtn').disabled = false;
        showBanner('WebRTC HD Live စတင်ထုတ်လွှင့်ပြီး ဗီဒီယို Record ဖမ်းနေပါပြီ ✓');
      });
    } catch (e) { showBanner(`Live Error: ${e.message}`, false); }
  };

  document.getElementById('stStopLiveBtn').onclick = () => {
    const durSec = Math.max(1, Math.round((Date.now() - liveStartedAt) / 1000));
    const durText = `${String(Math.floor(durSec / 60)).padStart(2, '0')}:${String(durSec % 60).padStart(2, '0')}`;

    const finalizeRec = () => {
      if (recChunks.length) {
        lastRecBlob = new Blob(recChunks, { type: 'video/webm' });
        if (lastRecUrl) { try { URL.revokeObjectURL(lastRecUrl); } catch (_) {} }
        lastRecUrl = URL.createObjectURL(lastRecBlob);
        document.getElementById('stRecPreviewVid').src = lastRecUrl;
        document.getElementById('stRecDurBadge').textContent = durText;
        document.getElementById('stHlTitleInp').value = document.getElementById('stTitleInp').value.trim() || 'TIVO Match Highlight';
        document.getElementById('stHlGameInp').value = document.getElementById('stGameInp').value.trim() || 'MLBB';
        document.getElementById('stPostLiveCard').style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    if (mediaRec && mediaRec.state !== 'inactive') {
      mediaRec.onstop = finalizeRec;
      try { mediaRec.stop(); } catch (_) { finalizeRec(); }
    } else finalizeRec();

    viewerPcs.forEach((pc) => { try { pc.close(); } catch (_) {} });
    viewerPcs.clear();
    broadcastStream = null;
    clearInterval(meterTimer);
    document.getElementById('stAudioMeter').style.width = '0%';
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; intGain = null; micGain = null; }

    socket.emit('studio:broadcast-stop', { roomId: currentRoomId, removeRoom: true }, () => {
      currentRoomId = '';
      const b = document.getElementById('stLiveBadge');
      b.textContent = 'OFFLINE'; b.classList.remove('on');
      document.getElementById('stViewerBadge').textContent = '0 ကြည့်ရှုနေ';
      document.getElementById('stGoLiveBtn').disabled = false;
      document.getElementById('stStopLiveBtn').disabled = true;
      showBanner('Live ရပ်တန့်ပြီးပါပြီ — အောက်ပါခလုတ်မှ ဖုန်းထဲသိမ်းခြင်း သို့မဟုတ် Highlights တင်ခြင်း ပြုလုပ်နိုင်ပါသည် ✓');
      refreshRooms();
    });
  };

  // Post-Live Actions: Download Video to Phone OR Upload Directly to TIVO Highlights!
  document.getElementById('stDownloadRecBtn').onclick = () => {
    if (!lastRecUrl) return;
    const a = document.createElement('a');
    a.href = lastRecUrl;
    a.download = `TIVO-LIVE-${Date.now()}.webm`;
    document.body.appendChild(a); a.click(); a.remove();
    showBanner('ဗီဒီယိုဖိုင် ဖုန်းထဲ ဒေါင်းလုဒ်သိမ်းဆည်းနေပါပြီ ✓');
  };
  document.getElementById('stUploadHlBtn').onclick = async () => {
    if (!lastRecBlob) return showBanner('Record ဗီဒီယို မရှိပါ', false);
    if (lastRecBlob.size > 48 * 1024 * 1024) return showBanner('ဗီဒီယိုဖိုင် 48MB ထက်ကြီးနေ၍ ဖုန်းထဲသိမ်းပြီး YouTube မှတစ်ဆင့် တင်ပေးပါ', false);
    const btn = document.getElementById('stUploadHlBtn');
    btn.disabled = true; btn.textContent = 'Highlights ထဲ တင်နေသည်...';
    try {
      const videoBase64 = await fileToB64(lastRecBlob);
      const d = await (await fetch(api('/api/studio/highlights'), {
        method: 'POST', headers: hdr(),
        body: JSON.stringify({
          title: document.getElementById('stHlTitleInp').value.trim() || 'TIVO Match Highlight',
          game: document.getElementById('stHlGameInp').value.trim() || 'MLBB',
          duration: document.getElementById('stRecDurBadge').textContent || '',
          videoBase64,
        }),
      })).json();
      if (d.ok) {
        document.getElementById('stPostLiveCard').style.display = 'none';
        showBanner('TIVO Highlights ထဲသို့ အောင်မြင်စွာ တင်ပြီးပါပြီ ✓');
      } else showBanner(d.error || 'တင်မရပါ', false);
    } finally {
      btn.disabled = false; btn.textContent = '▶ TIVO Highlights ထဲ တန်းတင်မည်';
    }
  };
  document.getElementById('stDismissRecBtn').onclick = () => { document.getElementById('stPostLiveCard').style.display = 'none'; };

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
          <span style="font-size:11px;color:#94A3B8;">${esc(r.channelName)} • ${esc((r.activePlatform || 'HD').toUpperCase())} • ${esc(r.teamA?.name || '')} ${r.teamA?.score ?? 0}:${r.teamB?.score ?? 0} ${esc(r.teamB?.name || '')}</span>
        </div>
        <button type="button" class="adm-btn adm-btn-red st-rm-room" data-id="${esc(r.id)}" style="padding:5px 9px;font-size:11px;">ဖျက်ချ</button>
      </div>`).join('') || '<div style="font-size:12px;color:#64748B;">လက်ရှိ လွှင့်နေသော Live မရှိသေးပါ</div>';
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
