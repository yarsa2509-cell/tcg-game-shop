(function () {
  'use strict';
  const T = window.TIVO;
  const socket = io();

  const QUALITY_PRESETS = {
    '480p': { w: 854, h: 480, fps: 24, bitrate: 1200000 },
    '720p': { w: 1280, h: 720, fps: 30, bitrate: 2500000 },
    '1080p': { w: 1920, h: 1080, fps: 30, bitrate: 4500000 },
    '1080p60': { w: 1920, h: 1080, fps: 60, bitrate: 6000000 },
  };

  let authMode = 'login';
  let studioAcc = null;
  let currentRoomId = '';
  let roomKind = 'regular';
  let aspectMode = window.innerWidth <= 768 ? 'portrait' : 'landscape';
  let facingMode = 'user';
  let camMirror = false;
  let camRot = 0;
  let winnerSide = '';
  let liveTicker = '';
  let scoreA = 0, scoreB = 0;
  let teamALogoB64 = '', teamBLogoB64 = '';
  let customLogoImg = null;
  let activeGiftAlert = null;
  let giftTotalMmk = 0;

  let camStream = null, screenStream = null, remoteStream = null, micStream = null, broadcastStream = null;
  let audioCtx = null, micGain = null, intGain = null, meterTimer = null;
  let mediaRec = null, recChunks = [], lastRecBlob = null, lastRecUrl = '';
  const viewerPcs = new Map();
  let pairPc = null, pairCode = '';

  const camVid = document.createElement('video'); camVid.muted = true; camVid.playsInline = true; camVid.autoplay = true;
  const screenVid = document.createElement('video'); screenVid.muted = true; screenVid.playsInline = true; screenVid.autoplay = true;
  const remoteVid = document.createElement('video'); remoteVid.muted = true; remoteVid.playsInline = true; remoteVid.autoplay = true;

  // Draggable & Resizable Normalized Layer Positions (works identically in 9:16 AND 16:9!)
  const layers = {
    scoreboard: { x: 0.5, y: 0.08, scale: 1.0, rect: null },
    ticker: { x: 0.5, y: 0.88, scale: 1.0, rect: null },
    logo: { x: 0.12, y: 0.10, scale: 1.0, rect: null },
    pip: { x: 0.80, y: 0.74, scale: 1.0, rect: null },
  };

  function compressImage(file, maxDim = 256) {
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => {
        const im = new Image();
        im.onload = () => {
          const c = document.createElement('canvas');
          const sc = Math.min(1, maxDim / Math.max(im.width || 1, im.height || 1));
          c.width = Math.max(1, Math.round(im.width * sc));
          c.height = Math.max(1, Math.round(im.height * sc));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/png'));
        };
        im.onerror = () => resolve(String(r.result || ''));
        im.src = String(r.result || '');
      };
      r.readAsDataURL(file);
    });
  }

  // ---- AUTH ----
  document.querySelectorAll('[data-stauth]').forEach((b) => {
    b.onclick = () => {
      authMode = b.dataset.stauth;
      document.querySelectorAll('[data-stauth]').forEach((x) => x.classList.toggle('active', x === b));
      document.getElementById('stRegBox').style.display = authMode === 'register' ? 'block' : 'none';
      document.getElementById('stAuthSubmit').textContent = authMode === 'register' ? 'Studio အကောင့် ဖွင့်မည်' : 'ဝင်ရောက်မည်';
    };
  });

  document.getElementById('stAuthForm').onsubmit = async (e) => {
    e.preventDefault();
    const ep = authMode === 'register' ? '/api/studio/auth/register' : '/api/studio/auth/login';
    const d = await (await fetch(T.api(ep), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channelName: document.getElementById('stRegChan').value.trim(),
        phone: document.getElementById('stRegPhone').value.trim(),
        email: document.getElementById('stAuthEmail').value.trim(),
        password: document.getElementById('stAuthPass').value,
      }),
    })).json();
    if (d.ok) { T.setStudioToken(d.token); enterStudio(d.studioAccount); }
    else T.toast(d.error || 'Login failed', false);
  };

  document.getElementById('stOauthShopBtn').onclick = async () => {
    if (!T.getToken()) { T.toast('အရင်ဆုံး TIVO SHOP အကောင့်ဝင်ပါ', false); setTimeout(() => { location.href = '/auth.html'; }, 900); return; }
    const d = await (await fetch(T.api('/api/studio/auth/oauth-shop'), { method: 'POST', headers: T.authHeaders(false) })).json();
    if (d.ok) { T.setStudioToken(d.token); enterStudio(d.studioAccount); }
    else T.toast(d.error || 'OAuth failed', false);
  };

  document.getElementById('stLogoutBtn').onclick = () => {
    T.setStudioToken(''); studioAcc = null;
    document.getElementById('stAppMain').style.display = 'none';
    document.getElementById('stAuthGate').style.display = 'block';
    document.getElementById('stLogoutBtn').style.display = 'none';
    T.toast('Studio အကောင့်မှ ထွက်ပြီးပါပြီ');
  };
  document.getElementById('stBmOpenBtn').onclick = () => T.openBlueMarkModal(true);

  function enterStudio(acc) {
    studioAcc = acc;
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stAppMain').style.display = 'block';
    document.getElementById('stLogoutBtn').style.display = 'inline-flex';
    document.getElementById('stChanTitleLbl').textContent = acc.channelName || 'Creator';
    document.getElementById('stIdPill').textContent = acc.studioId;
    document.getElementById('stFollowerCnt').textContent = String(acc.followersCount || 0);
    document.getElementById('stTitleInp').value = `${acc.channelName} Live`;
    syncAspectUi();
    startCanvasLoop();
  }

  // ---- CAMERA & SCREEN SOURCES ----
  async function openCamera() {
    if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; camVid.srcObject = null; T.toast('ကင်မရာ ပိတ်ပြီးပါပြီ'); return; }
    const q = QUALITY_PRESETS[document.getElementById('stQualitySel').value] || QUALITY_PRESETS['720p'];
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode, width: { ideal: q.w }, height: { ideal: q.h }, frameRate: { ideal: q.fps } }, audio: false });
      camVid.srcObject = camStream;
      await camVid.play().catch(() => {});
      T.toast('HD ကင်မရာ ဖွင့်ပြီးပါပြီ');
    } catch (e) { T.toast(`ကင်မရာ ဖွင့်မရပါ: ${e.message}`, false); }
  }
  document.getElementById('stCamBtn').onclick = openCamera;
  document.getElementById('stFlipCamBtn').onclick = async () => {
    facingMode = facingMode === 'user' ? 'environment' : 'user';
    if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; await openCamera(); }
    else T.toast(`Camera: ${facingMode === 'user' ? 'Front' : 'Back'}`);
  };
  document.getElementById('stMirrorBtn').onclick = () => { camMirror = !camMirror; T.toast(camMirror ? 'Mirror ဖွင့်ပြီး' : 'Mirror ပိတ်ပြီး'); };
  document.getElementById('stRotateBtn').onclick = () => { camRot = (camRot + 90) % 360; T.toast(`Rotate: ${camRot}°`); };
  document.getElementById('stScreenBtn').onclick = async () => {
    if (screenStream) { screenStream.getTracks().forEach((t) => t.stop()); screenStream = null; screenVid.srcObject = null; T.toast('Screen Share ပိတ်ပြီးပါပြီ'); return; }
    if (!navigator.mediaDevices?.getDisplayMedia) return T.toast('ဤ Browser တွင် Screen Share မပံ့ပိုးပါ (TIVO STUDIO APK သုံးပါ)', false);
    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      screenVid.srcObject = screenStream;
      await screenVid.play().catch(() => {});
      T.toast('Screen Share စတင်ပြီးပါပြီ');
    } catch (e) { T.toast(`Screen Share Error: ${e.message}`, false); }
  };

  function syncAspectUi() {
    const wrap = document.getElementById('stCanvasWrap');
    wrap.classList.toggle('portrait', aspectMode === 'portrait');
    document.getElementById('stAspectBtn').textContent = aspectMode === 'portrait' ? '9:16 ဖုန်း' : '16:9 ကျယ်';
  }
  document.getElementById('stAspectBtn').onclick = () => {
    aspectMode = aspectMode === 'portrait' ? 'landscape' : 'portrait';
    syncAspectUi();
    if (currentRoomId) syncRoomMeta(false);
  };

  // ---- CANVAS COMPOSITOR (ZERO DEFAULT STUDIO WATERMARK, REAL TEAM LOGOS, UNIVERSAL DRAG/RESIZE, GIFT ALERT) ----
  let loopStarted = false;
  function startCanvasLoop() {
    if (loopStarted) return;
    loopStarted = true;
    const cv = document.getElementById('studioCanvas');
    const ctx = cv.getContext('2d');

    const drawVideoFit = (src, x, y, w, h, mirror = false, rot = 0) => {
      const vw = src.videoWidth || 1280, vh = src.videoHeight || 720;
      const sc = Math.max(w / vw, h / vh);
      const dw = vw * sc, dh = vh * sc;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.translate(x + w / 2, y + h / 2);
      if (rot) ctx.rotate((rot * Math.PI) / 180);
      if (mirror) ctx.scale(-1, 1);
      ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    };

    const frame = () => {
      const q = QUALITY_PRESETS[document.getElementById('stQualitySel').value] || QUALITY_PRESETS['720p'];
      const W = aspectMode === 'portrait' ? Math.min(720, q.h) : Math.min(1280, q.w);
      const H = aspectMode === 'portrait' ? Math.min(1280, q.w) : Math.min(720, q.h);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }

      ctx.fillStyle = '#060B16'; ctx.fillRect(0, 0, W, H);
      if (document.getElementById('stSceneSel').value === 'brb') {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#070B14'); g.addColorStop(1, '#1E3A8A');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 38px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(document.getElementById('stTitleInp').value || 'TIVO LIVE', W / 2, H / 2 - 14);
        ctx.fillStyle = '#38BDF8'; ctx.font = 'bold 20px system-ui';
        ctx.fillText('STARTING SOON • BE RIGHT BACK', W / 2, H / 2 + 28);
        requestAnimationFrame(frame); return;
      }

      const mainSrc = (screenVid.readyState >= 2) ? screenVid : ((remoteVid.readyState >= 2) ? remoteVid : (camVid.readyState >= 2 ? camVid : null));
      const pipSrc = (mainSrc !== camVid && camVid.readyState >= 2) ? camVid : null;

      if (mainSrc) drawVideoFit(mainSrc, 0, 0, W, H, mainSrc === camVid ? camMirror : false, mainSrc === camVid ? camRot : 0);
      else {
        ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('ကင်မရာ သို့မဟုတ် Screen Share ဖွင့်ပါ', W / 2, H / 2);
      }

      // Draggable Camera PiP
      if (pipSrc) {
        const pw = Math.round(W * 0.28 * layers.pip.scale), ph = Math.round(pw * 0.65);
        const px = Math.round(layers.pip.x * W - pw / 2), py = Math.round(layers.pip.y * H - ph / 2);
        layers.pip.rect = { x: px, y: py, w: pw, h: ph };
        drawVideoFit(pipSrc, px, py, pw, ph, camMirror, camRot);
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 3; ctx.strokeRect(px, py, pw, ph);
      } else layers.pip.rect = null;

      // Custom Creator Logo ONLY (NEVER default TIVO STUDIO app logo!)
      if (document.getElementById('stCustomLogoChk').checked && customLogoImg && customLogoImg.complete) {
        const ls = Math.round(W * (aspectMode === 'portrait' ? 0.14 : 0.08) * layers.logo.scale);
        const lx = Math.round(layers.logo.x * W - ls / 2), ly = Math.round(layers.logo.y * H - ls / 2);
        layers.logo.rect = { x: lx, y: ly, w: ls, h: ls };
        ctx.save();
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(lx, ly, ls, ls, 12); ctx.clip(); }
        ctx.drawImage(customLogoImg, lx, ly, ls, ls);
        ctx.restore();
      } else layers.logo.rect = null;

      // Draggable Tournament Scoreboard WITH REAL TEAM A & TEAM B LOGOS + WINNER BANNER
      if (roomKind === 'tournament') {
        const sc = layers.scoreboard.scale;
        const bw = Math.min(W - 20, Math.round((aspectMode === 'portrait' ? 620 : 720) * sc));
        const bh = Math.round(66 * sc);
        const bx = Math.max(8, Math.min(W - bw - 8, Math.round(layers.scoreboard.x * W - bw / 2)));
        const by = Math.max(8, Math.min(H - bh - 8, Math.round(layers.scoreboard.y * H - bh / 2)));
        layers.scoreboard.rect = { x: bx, y: by, w: bw, h: bh };
        const lSz = Math.round(bh - 14);
        const tA = (document.getElementById('stTeamAName').value || 'TEAM A').slice(0, 14);
        const tB = (document.getElementById('stTeamBName').value || 'TEAM B').slice(0, 14);
        const imgA = document.getElementById('stTeamALogoImg'), imgB = document.getElementById('stTeamBLogoImg');

        ctx.save();
        ctx.fillStyle = 'rgba(7, 12, 24, 0.90)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14 * sc); ctx.fill(); } else ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)'; ctx.lineWidth = 2; ctx.stroke();
        if (imgA?.complete && imgA.naturalWidth) { ctx.drawImage(imgA, bx + 8, by + 7, lSz, lSz); }
        if (imgB?.complete && imgB.naturalWidth) { ctx.drawImage(imgB, bx + bw - lSz - 8, by + 7, lSz, lSz); }
        ctx.fillStyle = '#38BDF8'; ctx.font = `bold ${Math.round(19 * sc)}px system-ui`; ctx.textAlign = 'right';
        ctx.fillText(tA, bx + bw / 2 - Math.round(54 * sc), by + Math.round(bh * 0.62));
        ctx.fillStyle = '#F8FAFC'; ctx.font = `900 ${Math.round(26 * sc)}px system-ui`; ctx.textAlign = 'center';
        ctx.fillText(`${scoreA} : ${scoreB}`, bx + bw / 2, by + Math.round(bh * 0.64));
        ctx.fillStyle = '#FB7185'; ctx.font = `bold ${Math.round(19 * sc)}px system-ui`; ctx.textAlign = 'left';
        ctx.fillText(tB, bx + bw / 2 + Math.round(54 * sc), by + Math.round(bh * 0.62));
        if (winnerSide === 'A' || winnerSide === 'B') {
          const ww = Math.round(290 * sc), wh = Math.round(36 * sc), wx = Math.round(bx + (bw - ww) / 2), wy = by + bh + 8;
          ctx.fillStyle = winnerSide === 'A' ? 'rgba(16,185,129,0.95)' : 'rgba(225,29,72,0.95)';
          if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, 999); ctx.fill(); } else ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = '#FFF'; ctx.font = `900 ${Math.round(17 * sc)}px system-ui`; ctx.textAlign = 'center';
          ctx.fillText(`${winnerSide === 'A' ? tA : tB} WINS!`, wx + ww / 2, wy + Math.round(wh * 0.68));
        }
        ctx.restore();
      } else layers.scoreboard.rect = null;

      // Draggable Ticker Text
      if (liveTicker.trim()) {
        const sc = layers.ticker.scale;
        const tw = Math.min(W - 24, Math.round(W * 0.90 * Math.min(1.1, sc))), th = Math.round(44 * sc);
        const tx = Math.max(12, Math.min(W - tw - 12, Math.round(layers.ticker.x * W - tw / 2)));
        const ty = Math.max(12, Math.min(H - th - 12, Math.round(layers.ticker.y * H - th / 2)));
        layers.ticker.rect = { x: tx, y: ty, w: tw, h: th };
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 10); ctx.fill(); } else ctx.fillRect(tx, ty, tw, th);
        ctx.fillStyle = '#F59E0B'; ctx.fillRect(tx, ty, 6, th);
        ctx.fillStyle = '#F8FAFC'; ctx.font = `bold ${Math.round(18 * sc)}px system-ui`; ctx.textAlign = 'left';
        ctx.fillText(liveTicker.slice(0, 72), tx + 16, ty + Math.round(th * 0.65));
        ctx.restore();
      } else layers.ticker.rect = null;

      // Live Gift Alert ON Canvas (Sender Avatar + Name + Message)
      if (activeGiftAlert && Date.now() < activeGiftAlert.expiresAt && document.getElementById('stShowGiftStageChk').checked) {
        const gw = Math.min(W - 28, 540), gh = activeGiftAlert.message ? 84 : 64;
        const gx = Math.round((W - gw) / 2), gy = Math.round(H * 0.19);
        ctx.save();
        ctx.fillStyle = 'rgba(7, 12, 24, 0.92)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 14); ctx.fill(); } else ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = activeGiftAlert.color || '#F59E0B'; ctx.lineWidth = 3; ctx.stroke();
        if (activeGiftAlert._av?.complete && activeGiftAlert._av.naturalWidth) {
          ctx.save(); ctx.beginPath(); ctx.arc(gx + 34, gy + gh / 2, 22, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(activeGiftAlert._av, gx + 12, gy + gh / 2 - 22, 44, 44); ctx.restore();
        }
        ctx.fillStyle = '#F8FAFC'; ctx.font = '900 19px system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`${activeGiftAlert.senderName} → ${activeGiftAlert.giftName}`, gx + 68, gy + 32);
        if (activeGiftAlert.message) { ctx.fillStyle = '#FDE047'; ctx.font = 'bold 16px system-ui'; ctx.fillText(activeGiftAlert.message.slice(0, 48), gx + 68, gy + 60); }
        ctx.restore();
      }

      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    // Universal Drag on Canvas
    let drag = null;
    const getPt = (ev) => {
      const r = cv.getBoundingClientRect(), t = ev.touches ? ev.touches[0] : ev;
      return { x: ((t.clientX - r.left) / Math.max(1, r.width)) * cv.width, y: ((t.clientY - r.top) / Math.max(1, r.height)) * cv.height };
    };
    const onDown = (ev) => {
      const pt = getPt(ev);
      for (const k of ['logo', 'scoreboard', 'ticker', 'pip']) {
        const rc = layers[k].rect;
        if (rc && pt.x >= rc.x && pt.x <= rc.x + rc.w && pt.y >= rc.y && pt.y <= rc.y + rc.h) {
          drag = { k, sx: pt.x, sy: pt.y, ox: layers[k].x, oy: layers[k].y };
          document.getElementById('stScaleLayerSel').value = k;
          document.getElementById('stScaleSlider').value = String(Math.round(layers[k].scale * 100));
          document.getElementById('stScaleLbl').textContent = `${Math.round(layers[k].scale * 100)}%`;
          document.getElementById('stDragPill').textContent = `ရွှေ့နေသည်: ${k}`;
          ev.preventDefault();
          return;
        }
      }
    };
    const onMove = (ev) => {
      if (!drag) return;
      ev.preventDefault();
      const pt = getPt(ev);
      layers[drag.k].x = Math.max(0.06, Math.min(0.94, drag.ox + (pt.x - drag.sx) / Math.max(1, cv.width)));
      layers[drag.k].y = Math.max(0.05, Math.min(0.94, drag.oy + (pt.y - drag.sy) / Math.max(1, cv.height)));
    };
    const onUp = () => { drag = null; };
    cv.addEventListener('mousedown', onDown); window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
    cv.addEventListener('touchstart', onDown, { passive: false }); window.addEventListener('touchmove', onMove, { passive: false }); window.addEventListener('touchend', onUp);
  }

  document.getElementById('stScaleSlider').oninput = (e) => {
    const k = document.getElementById('stScaleLayerSel').value;
    const pct = Number(e.target.value);
    layers[k].scale = pct / 100;
    document.getElementById('stScaleLbl').textContent = `${pct}%`;
  };

  // ---- SYNC ROOM & GO LIVE ----
  async function syncRoomMeta(toastOk = true) {
    const d = await (await fetch(T.api('/api/studio/rooms'), {
      method: 'POST', headers: T.authHeaders(true),
      body: JSON.stringify({
        id: currentRoomId || undefined,
        kind: roomKind, aspectMode,
        title: document.getElementById('stTitleInp').value.trim() || 'TIVO Live',
        game: document.getElementById('stGameInp').value.trim(),
        liveTicker, winnerSide,
        teamAName: document.getElementById('stTeamAName').value.trim(),
        teamBName: document.getElementById('stTeamBName').value.trim(),
        teamAScore: scoreA, teamBScore: scoreB,
        ...(teamALogoB64 ? { teamALogoBase64: teamALogoB64 } : {}),
        ...(teamBLogoB64 ? { teamBLogoBase64: teamBLogoB64 } : {}),
      }),
    })).json();
    if (d.ok && d.room) {
      currentRoomId = d.room.id; teamALogoB64 = ''; teamBLogoB64 = '';
      if (toastOk) T.toast('Live အချက်အလက် ချက်ချင်း Sync ပြီးပါပြီ');
      return d.room;
    }
    if (toastOk) T.toast(d.error || 'Sync failed', false);
    return null;
  }

  async function attachViewer(viewerSocketId) {
    if (!broadcastStream || !currentRoomId) return;
    if (viewerPcs.has(viewerSocketId)) { try { viewerPcs.get(viewerSocketId).close(); } catch (_) {} viewerPcs.delete(viewerSocketId); }
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    viewerPcs.set(viewerSocketId, pc);
    const q = QUALITY_PRESETS[document.getElementById('stQualitySel').value] || QUALITY_PRESETS['720p'];
    broadcastStream.getTracks().forEach((tr) => {
      const sender = pc.addTrack(tr, broadcastStream);
      if (tr.kind === 'video' && sender.getParameters && sender.setParameters) {
        try { const p = sender.getParameters() || {}; p.encodings = [{ maxBitrate: q.bitrate, maxFramerate: q.fps }]; sender.setParameters(p).catch(() => {}); } catch (_) {}
      }
    });
    pc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { candidate: ev.candidate } }); };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { sdp: pc.localDescription } });
    document.getElementById('stViewerCnt').textContent = String(viewerPcs.size);
  }
  socket.on('studio:viewer-joined', ({ roomId, viewerSocketId }) => { if (roomId === currentRoomId) attachViewer(viewerSocketId); });
  socket.on('live:webrtc-signal', async ({ fromSocketId, roomId, signal }) => {
    if (roomId !== currentRoomId) return;
    const pc = viewerPcs.get(fromSocketId); if (!pc || !signal) return;
    if (signal.sdp) await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp)).catch(() => {});
    if (signal.candidate) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
  });

  document.getElementById('stGoLiveBtn').onclick = async () => {
    if (!camStream && !screenStream && !remoteStream) await openCamera();
    const rm = await syncRoomMeta(false); if (!rm) return;
    if (document.getElementById('stMicChk').checked) {
      try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (_) {}
    }
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const dest = audioCtx.createMediaStreamDestination(), analyser = audioCtx.createAnalyser(); analyser.fftSize = 256;
    micGain = audioCtx.createGain(); intGain = audioCtx.createGain();
    micGain.gain.value = Number(document.getElementById('stMicGainSlider').value || 1);
    intGain.gain.value = Number(document.getElementById('stIntGainSlider').value || 1);
    const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 95;
    const comp = audioCtx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 6;
    micGain.connect(hp); hp.connect(comp); comp.connect(dest); comp.connect(analyser);
    intGain.connect(dest); intGain.connect(analyser);
    if (micStream?.getAudioTracks().length) audioCtx.createMediaStreamSource(micStream).connect(micGain);
    if (screenStream?.getAudioTracks().length) audioCtx.createMediaStreamSource(screenStream).connect(intGain);
    if (remoteStream?.getAudioTracks().length) audioCtx.createMediaStreamSource(remoteStream).connect(intGain);

    const q = QUALITY_PRESETS[document.getElementById('stQualitySel').value] || QUALITY_PRESETS['720p'];
    broadcastStream = new MediaStream([...document.getElementById('studioCanvas').captureStream(q.fps).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const data = new Uint8Array(analyser.frequencyBinCount);
    meterTimer = setInterval(() => {
      analyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / Math.max(1, data.length);
      document.getElementById('stAudioMeter').style.width = `${Math.min(100, Math.round(avg * 1.4))}%`;
    }, 100);

    recChunks = [];
    try {
      mediaRec = new MediaRecorder(broadcastStream, { videoBitsPerSecond: q.bitrate });
      mediaRec.ondataavailable = (e) => { if (e.data.size > 0) recChunks.push(e.data); };
      mediaRec.start(1500);
    } catch (_) {}

    socket.emit('studio:broadcast-start', { roomId: rm.id, studioToken: T.getStudioToken() }, (ack) => {
      if (!ack?.ok) return T.toast(ack?.error || 'Live start failed', false);
      document.getElementById('stGoLiveBtn').style.display = 'none';
      document.getElementById('stStopLiveBtn').style.display = 'inline-flex';
      document.getElementById('stLiveStatusPill').className = 'pill pill-red';
      document.getElementById('stLiveStatusPill').innerHTML = '<span class="live-dot" style="background:#FFF;"></span><span>ON AIR</span>';
      T.toast('HD Live စတင်ထုတ်လွှင့်နေပါပြီ');
    });
  };

  document.getElementById('stStopLiveBtn').onclick = () => {
    const finishRec = () => {
      if (recChunks.length) {
        lastRecBlob = new Blob(recChunks, { type: 'video/webm' });
        if (lastRecUrl) URL.revokeObjectURL(lastRecUrl);
        lastRecUrl = URL.createObjectURL(lastRecBlob);
        document.getElementById('stRecVid').src = lastRecUrl;
        document.getElementById('stRecBar').style.display = 'block';
      }
    };
    if (mediaRec && mediaRec.state !== 'inactive') { mediaRec.onstop = finishRec; try { mediaRec.stop(); } catch (_) { finishRec(); } }
    viewerPcs.forEach((p) => { try { p.close(); } catch (_) {} }); viewerPcs.clear();
    clearInterval(meterTimer); document.getElementById('stAudioMeter').style.width = '0%';
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
    socket.emit('studio:broadcast-stop', { roomId: currentRoomId }, () => {
      currentRoomId = '';
      document.getElementById('stGoLiveBtn').style.display = 'inline-flex';
      document.getElementById('stStopLiveBtn').style.display = 'none';
      document.getElementById('stLiveStatusPill').className = 'pill';
      document.getElementById('stLiveStatusPill').innerHTML = '<span class="live-dot" style="background:#64748B;"></span><span>OFFLINE</span>';
      T.toast('Live ရပ်တန့်ပြီးပါပြီ');
    });
  };
  document.getElementById('stRecCloseBtn').onclick = () => { document.getElementById('stRecBar').style.display = 'none'; };
  document.getElementById('stRecDlBtn').onclick = () => { if (!lastRecUrl) return; const a = document.createElement('a'); a.href = lastRecUrl; a.download = `tivo-live-${Date.now()}.webm`; a.click(); };
  document.getElementById('stRecPubBtn').onclick = async () => {
    if (!lastRecBlob) return;
    if (lastRecBlob.size > 40 * 1024 * 1024) return T.toast('40MB ထက်ကြီးနေ၍ ဖုန်းထဲသိမ်းပေးပါ', false);
    const r = new FileReader();
    r.onload = async () => {
      const d = await (await fetch(T.api('/api/studio/highlights'), { method: 'POST', headers: T.authHeaders(true), body: JSON.stringify({ title: document.getElementById('stTitleInp').value, game: document.getElementById('stGameInp').value, videoBase64: r.result }) })).json();
      T.toast(d.ok ? 'Highlights ထဲ တင်ပြီးပါပြီ' : (d.error || 'Error'), d.ok);
    };
    r.readAsDataURL(lastRecBlob);
  };

  // ---- RIGHT PANEL TABS & CONTROLS ----
  document.querySelectorAll('[data-stpane]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-stpane]').forEach((x) => x.classList.toggle('btn-primary', x === b));
      document.querySelectorAll('.st-pane').forEach((p) => p.classList.toggle('active', p.id === `stPane-${b.dataset.stpane}`));
    };
  });

  document.getElementById('stModeRegBtn').onclick = () => {
    roomKind = 'regular';
    document.getElementById('stModeRegBtn').classList.add('active');
    document.getElementById('stModeTrnBtn').classList.remove('active');
    if (currentRoomId) syncRoomMeta(false);
    T.toast('ရိုးရိုး Live ပြောင်းပြီးပါပြီ');
  };
  document.getElementById('stModeTrnBtn').onclick = () => {
    roomKind = 'tournament';
    document.getElementById('stModeTrnBtn').classList.add('active');
    document.getElementById('stModeRegBtn').classList.remove('active');
    if (currentRoomId) syncRoomMeta(false);
    T.toast('ပြိုင်ပွဲ Live (Scoreboard + Team Logos) ဖွင့်ပြီးပါပြီ');
  };
  const updScore = (side, d) => {
    if (side === 'A') { scoreA = Math.max(0, scoreA + d); document.getElementById('stScAVal').textContent = String(scoreA); }
    else { scoreB = Math.max(0, scoreB + d); document.getElementById('stScBVal').textContent = String(scoreB); }
    if (currentRoomId) syncRoomMeta(false);
  };
  document.getElementById('stScAPlus').onclick = () => updScore('A', 1);
  document.getElementById('stScAMinus').onclick = () => updScore('A', -1);
  document.getElementById('stScBPlus').onclick = () => updScore('B', 1);
  document.getElementById('stScBMinus').onclick = () => updScore('B', -1);
  document.getElementById('stWinABtn').onclick = () => { roomKind = 'tournament'; winnerSide = 'A'; if (currentRoomId) syncRoomMeta(false); T.toast('Team A အနိုင်ကြေညာပြီး'); };
  document.getElementById('stWinBBtn').onclick = () => { roomKind = 'tournament'; winnerSide = 'B'; if (currentRoomId) syncRoomMeta(false); T.toast('Team B အနိုင်ကြေညာပြီး'); };
  document.getElementById('stWinClearBtn').onclick = () => { winnerSide = ''; if (currentRoomId) syncRoomMeta(false); T.toast('အနိုင်ရှုံး ရှင်းပြီး'); };
  document.getElementById('stSyncMetaBtn').onclick = () => syncRoomMeta(true);

  document.getElementById('stTeamALogoFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    teamALogoB64 = await compressImage(f, 256);
    document.getElementById('stTeamALogoImg').src = teamALogoB64;
    if (currentRoomId) syncRoomMeta(false);
    T.toast('Team A Logo ပြောင်းပြီးပါပြီ');
  };
  document.getElementById('stTeamBLogoFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    teamBLogoB64 = await compressImage(f, 256);
    document.getElementById('stTeamBLogoImg').src = teamBLogoB64;
    if (currentRoomId) syncRoomMeta(false);
    T.toast('Team B Logo ပြောင်းပြီးပါပြီ');
  };
  document.getElementById('stCustomLogoFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const b64 = await compressImage(f, 256);
    customLogoImg = new Image(); customLogoImg.src = b64;
    document.getElementById('stCustomLogoChk').checked = true;
    T.toast('ကိုယ်ပိုင် Channel Logo တင်ပြီးပါပြီ');
  };
  document.getElementById('stApplyOverlayBtn').onclick = () => {
    liveTicker = document.getElementById('stTickerInp').value.trim();
    if (currentRoomId) syncRoomMeta(true);
    else T.toast('စာသားနှင့် Logo အဆင်သင့်ဖြစ်ပါပြီ');
  };

  document.getElementById('stMicGainSlider').oninput = (e) => {
    const v = Number(e.target.value);
    document.getElementById('stMicPct').textContent = `${Math.round(v * 100)}%`;
    if (micGain) micGain.gain.value = v;
  };
  document.getElementById('stIntGainSlider').oninput = (e) => {
    const v = Number(e.target.value);
    document.getElementById('stIntPct').textContent = `${Math.round(v * 100)}%`;
    if (intGain) intGain.gain.value = v;
  };

  // ---- INLINE LIVE CM & GIFT TTS ----
  socket.on('live:room-new-comment', (c) => {
    if (!c || (currentRoomId && c.roomId !== currentRoomId)) return;
    const feed = document.getElementById('stCmFeed');
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-radius:9px;background:var(--card);border:1px solid var(--border);';
    row.innerHTML = `<div style="min-width:0;flex:1;"><strong style="color:${c.isHost ? '#38BDF8' : '#FBBF24'};">${T.esc(c.name)}:</strong> <span>${T.esc(c.text)}</span></div><div style="display:flex;gap:4px;">
      <button type="button" class="btn btn-sm st-pin-btn" style="padding:2px 7px;font-size:11px;">Pin</button>
      ${!c.isHost && c.userId !== 'guest' ? '<button type="button" class="btn btn-sm btn-danger st-ban-btn" style="padding:2px 7px;font-size:11px;">Ban</button>' : ''}
    </div>`;
    row.querySelector('.st-pin-btn').onclick = () => socket.emit('live:room-pin-comment', { roomId: currentRoomId, commentId: c.id, studioToken: T.getStudioToken() });
    row.querySelector('.st-ban-btn')?.addEventListener('click', () => {
      socket.emit('live:room-mod', { roomId: currentRoomId, targetUserId: c.userId, action: 'ban', studioToken: T.getStudioToken() }, (ack) => {
        if (ack?.ok) T.toast(`${c.name} ကို Ban ပြီးပါပြီ`);
      });
    });
    feed.appendChild(row);
    feed.scrollTop = feed.scrollHeight;
  });

  document.getElementById('stCmForm').onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById('stCmInp'), text = inp.value.trim();
    if (!text || !currentRoomId) return T.toast('Live စတင်ပြီးမှ မှတ်ချက်ပြန်ရေးနိုင်သည်', false);
    inp.value = '';
    socket.emit('live:room-comment', { roomId: currentRoomId, studioToken: T.getStudioToken(), text });
  };

  socket.on('live:room-gift', (g) => {
    if (!g || (currentRoomId && g.roomId !== currentRoomId)) return;
    giftTotalMmk += Number(g.amountMmk || 0);
    document.getElementById('stGiftTot').textContent = giftTotalMmk.toLocaleString();
    const av = new Image(); av.crossOrigin = 'anonymous'; av.src = g.senderAvatar || '/assets/images/tivo-logo.png?v=460';
    activeGiftAlert = { ...g, _av: av, expiresAt: Date.now() + 6500 };
    if (document.getElementById('stGiftTtsChk').checked && 'speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
        u.lang = 'my-MM';
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
    T.toast(`Gift: ${g.senderName} → ${g.giftName}`);
  });

  socket.on('studio:force-stop', ({ roomId }) => { if (roomId === currentRoomId) document.getElementById('stStopLiveBtn').click(); });

  // ---- DUAL-PHONE WEBRTC LINK ----
  document.getElementById('stGenPairBtn').onclick = () => {
    pairCode = String(Math.floor(100000 + Math.random() * 900000));
    document.getElementById('stPairCodeVal').textContent = pairCode;
    socket.emit('studio:pair-host', { pairCode });
    T.toast(`Pair Code: ${pairCode}`);
  };
  socket.on('studio:pair-guest-joined', ({ guestSocketId }) => {
    pairPc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pairPc.ontrack = (ev) => { if (ev.streams[0]) { remoteStream = ev.streams[0]; remoteVid.srcObject = remoteStream; remoteVid.play?.().catch(() => {}); T.toast('ဖုန်း ၂ လုံး ချိတ်ဆက်ပြီးပါပြီ'); } };
    pairPc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('studio:pair-signal', { targetSocketId: guestSocketId, signal: { candidate: ev.candidate } }); };
  });
  document.getElementById('stJoinPairBtn').onclick = async () => {
    const code = document.getElementById('stJoinPairInp').value.trim(); if (!code) return;
    if (!camStream) await openCamera();
    socket.emit('studio:pair-join', { pairCode: code }, async (ack) => {
      if (!ack?.ok) return T.toast(ack?.error || 'Code မတွေ့ပါ', false);
      pairPc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      (camStream || screenStream)?.getTracks().forEach((tr) => pairPc.addTrack(tr, camStream || screenStream));
      pairPc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('studio:pair-signal', { targetSocketId: ack.hostSocketId, signal: { candidate: ev.candidate } }); };
      const offer = await pairPc.createOffer(); await pairPc.setLocalDescription(offer);
      socket.emit('studio:pair-signal', { targetSocketId: ack.hostSocketId, signal: { sdp: pairPc.localDescription } });
      T.toast('Host ဖုန်းသို့ ချိတ်ဆက်ပေးပို့ပြီးပါပြီ');
    });
  };
  socket.on('studio:pair-signal', async ({ fromSocketId, signal }) => {
    if (!pairPc || !signal) return;
    if (signal.sdp?.type === 'offer') {
      await pairPc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      const ans = await pairPc.createAnswer(); await pairPc.setLocalDescription(ans);
      socket.emit('studio:pair-signal', { targetSocketId: fromSocketId, signal: { sdp: pairPc.localDescription } });
    } else if (signal.sdp?.type === 'answer') {
      await pairPc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
    } else if (signal.candidate) {
      await pairPc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {});
    }
  });

  // Auto-restore Studio session if already logged in
  if (T.getStudioToken()) {
    fetch(T.api('/api/studio/auth/me'), { headers: T.authHeaders(true), cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => { if (d.ok && d.studioAccount) enterStudio(d.studioAccount); else T.setStudioToken(''); });
  }
})();
