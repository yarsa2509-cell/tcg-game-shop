(function () {
  const API_BASE = /(web\.app|firebaseapp\.com)$/i.test(location.hostname) ? 'https://tcg-game-shop.onrender.com' : '';
  const api = (p) => `${API_BASE}${p}`;
  const socket = io(API_BASE || undefined);
  const qs = new URLSearchParams(location.search);


  const BLUE_TICK_ST = `<span class="tivo-blue-tick" title="Official Verified"><svg viewBox="0 0 24 24" fill="currentColor" style="width:15px;height:15px;color:#38BDF8;vertical-align:-2px;"><path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-.9 3.1.9 3.1-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6.9-3.1-.9-3.1 2.8-1.6.9-3.1 3.2.3L12 2zm-1.2 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.8-1.8-1.4 1.4 3.2 3.2z"/></svg></span>`;
  const apkTokParam = qs.get('apk_token');
  if (apkTokParam && apkTokParam.length >= 16) {
    localStorage.setItem('tcg_auth_token', apkTokParam);
    history.replaceState({}, '', location.pathname);
  }
  function compressLogoToDataUrl(file, maxDim = 256) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          const sc = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          c.width = Math.max(64, Math.round((img.width || maxDim) * sc));
          c.height = Math.max(64, Math.round((img.height || maxDim) * sc));
          const ctx = c.getContext('2d');
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => resolve(String(reader.result || ''));
        img.src = reader.result;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }
  const isStudioApk = Boolean(window.TivoAndroid && typeof window.TivoAndroid.isStudioApk === 'function');
  if (!isStudioApk) {
    fetch(api('/api/studio-apk/status'), { cache: 'no-store' }).then((r) => r.json()).then((d) => {
      const btn = document.getElementById('stDlStudioApkBtn');
      if (btn && d?.available) { btn.style.display = 'inline-flex'; btn.textContent = `📲 Studio APK${d.sizeMb ? ` (${d.sizeMb}MB)` : ''}`; }
    }).catch(() => {});
  }
  const floatBtn = document.getElementById('stFloatCmBtn');
  if (floatBtn && window.TivoAndroid && typeof window.TivoAndroid.showFloatingCmBubble === 'function') {
    floatBtn.style.display = 'inline-flex';
    floatBtn.onclick = () => {
      window.TivoAndroid.showFloatingCmBubble();
      showBanner('ဂိမ်းပေါ်တွင် ပေါ်မည့် Floating Live CM Bubble ဖွင့်လိုက်ပါပြီ ✓');
    };
  }

  let authPin = localStorage.getItem('tivo_admin_pin') || sessionStorage.getItem('tivo_admin_pin') || '';
  let userToken = localStorage.getItem('tcg_auth_token') || '';
  let streamerKey = qs.get('key') || sessionStorage.getItem('tivo_streamer_key') || '';
  if (qs.get('key')) {
    streamerKey = qs.get('key').trim().toUpperCase();
    sessionStorage.setItem('tivo_streamer_key', streamerKey);
  }
  const pairParam = qs.get('pair') || '';

  const apkBadge = document.getElementById('stApkCapBadge');
  if (apkBadge) {
    const hasNative = Boolean(window.TivoAndroid && typeof window.TivoAndroid.startPhoneScreenCapture === 'function');
    apkBadge.textContent = hasNative ? 'APK Screen Ready ✓' : 'Web Studio';
    apkBadge.style.color = hasNative ? '#34D399' : '#38BDF8';
  }
  document.getElementById('stPhone2QuickGoBtn')?.addEventListener('click', () => {
    const code = document.getElementById('stPhone2QuickCode')?.value.trim();
    if (!code) return showBanner('Phone 1 မှ Pair Code ၆ လုံး ထည့်ပါ', false);
    location.href = '/studio.html?pair=' + encodeURIComponent(code);
  });

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hdr = () => ({
    'Content-Type': 'application/json',
    ...(streamerKey ? { 'x-streamer-key': streamerKey } : authPin ? { 'x-admin-pin': authPin } : {}),
    ...(userToken ? { Authorization: `Bearer ${userToken}` } : {}),
  });

  function showBanner(msg, ok = true) {
    const b = document.getElementById('stBanner');
    if (!b) return;
    b.style.display = 'block';
    b.className = 'adm-card';
    b.style.borderColor = ok ? 'rgba(16,185,129,0.65)' : 'rgba(239,68,68,0.68)';
    b.style.background = ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.16)';
    b.style.padding = '9px 13px';
    b.style.fontWeight = '800';
    b.style.fontSize = '12.5px';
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

  // Draw Video or Image into rect (x,y,w,h) with proper aspect ratio, crisp HD quality, Rotate (0/90/180/270), Mirror H & Flip V!
  function drawSourceTransformed(ctx, src, x, y, w, h, opts = {}) {
    const isVid = src && src.tagName === 'VIDEO';
    const sw = isVid ? src.videoWidth : (src && src.naturalWidth ? src.naturalWidth : 0);
    const sh = isVid ? src.videoHeight : (src && src.naturalHeight ? src.naturalHeight : 0);
    if (!sw || !sh) return false;
    const rotDeg = ((Number(opts.rot) || 0) % 360 + 360) % 360;
    const mirrorH = Boolean(opts.mirrorH);
    const flipV = Boolean(opts.flipV);
    const shape = opts.shape || 'sharp';
    const fit = opts.fit || 'cover';

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (opts.filter && opts.filter !== 'none') ctx.filter = opts.filter;

    ctx.beginPath();
    if (shape === 'circle') {
      const rad = Math.min(w, h) / 2;
      ctx.arc(x + w / 2, y + h / 2, rad, 0, Math.PI * 2);
    } else if (shape === 'rounded' && ctx.roundRect) {
      ctx.roundRect(x, y, w, h, 18);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.clip();

    ctx.translate(x + w / 2, y + h / 2);
    if (rotDeg) ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.scale(mirrorH ? -1 : 1, flipV ? -1 : 1);

    const effW = (rotDeg === 90 || rotDeg === 270) ? h : w;
    const effH = (rotDeg === 90 || rotDeg === 270) ? w : h;
    const sc = fit === 'contain' ? Math.min(effW / sw, effH / sh) : Math.max(effW / sw, effH / sh);
    const dw = sw * sc;
    const dh = sh * sc;
    ctx.drawImage(src, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    return true;
  }

  // Native Android Outer-Screen Capture Helper (works inside TIVO SHOP APK while playing MLBB/PUBG!)
  let nativeScreenImg = new Image();
  let nativeScreenActive = false;
  let nativeScreenLastTs = 0;
  window.__onNativeScreenFrame = (dataUrl) => {
    if (!dataUrl) return;
    const img = new Image();
    img.onload = () => {
      nativeScreenImg = img;
      nativeScreenActive = true;
      nativeScreenLastTs = Date.now();
    };
    img.src = dataUrl;
  };
  window.__onNativeScreenStatus = (status, msg) => {
    if (status === 'started') {
      nativeScreenActive = true;
      showBanner('ဖုန်းအပြင်စခရင် ဖမ်းယူမှု စတင်ပြီးပါပြီ — ဂိမ်းထဲထွက်ပြီး ဆော့လွှင့်နိုင်ပါပြီ ✓');
    } else if (status === 'stopped') {
      nativeScreenActive = false;
      showBanner(msg || 'ဖုန်းစခရင် ဖမ်းယူမှု ရပ်လိုက်ပါပြီ');
    } else if (status === 'error') {
      nativeScreenActive = false;
      showBanner(msg || 'ဖုန်းစခရင် ခွင့်ပြုချက် မရရှိပါ', false);
    }
  };

  // =========================================================================
  // MODE A: PHONE 2 SENDER (?pair=XXXXXX) — SENDS GAME SCREEN OR HD CAMERA
  // =========================================================================
  if (pairParam) {
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stPhone2Pane').style.display = 'block';
    document.getElementById('p2CodeInp').value = pairParam;
    document.getElementById('stRoleLabel').textContent = 'Phone 2 Wireless Game Screen / HD Camera';

    let p2RawStream = null, p2Pc = null, p2HostId = '', p2Rot = 0, p2Mirror = false;
    const p2Vid = document.createElement('video'); p2Vid.muted = true; p2Vid.playsInline = true;
    const p2Canvas = document.getElementById('p2OutCanvas');
    const p2Ctx = p2Canvas.getContext('2d');

    function p2DrawLoop() {
      p2Ctx.fillStyle = '#060A14';
      p2Ctx.fillRect(0, 0, 1280, 720);
      const src = (nativeScreenActive && Date.now() - nativeScreenLastTs < 4000) ? nativeScreenImg : (p2Vid.readyState >= 2 ? p2Vid : null);
      if (src) {
        const isScreen = document.getElementById('p2SourceSel').value === 'screen_internal';
        drawSourceTransformed(p2Ctx, src, 0, 0, 1280, 720, { rot: p2Rot, mirrorH: p2Mirror, fit: isScreen ? 'contain' : 'cover', filter: isScreen ? 'none' : 'brightness(1.05) contrast(1.08) saturate(1.06)' });
      } else {
        p2Ctx.fillStyle = '#94A3B8'; p2Ctx.font = 'bold 22px system-ui'; p2Ctx.textAlign = 'center';
        p2Ctx.fillText('Phone 2 Source စောင့်ဆိုင်းနေသည်...', 640, 360);
      }
      requestAnimationFrame(p2DrawLoop);
    }
    requestAnimationFrame(p2DrawLoop);

    document.getElementById('p2RotBtn').onclick = () => {
      p2Rot = (p2Rot + 90) % 360;
      document.getElementById('p2RotBtn').textContent = `↻ ${p2Rot}°`;
    };
    document.getElementById('p2MirBtn').onclick = () => {
      p2Mirror = !p2Mirror;
      document.getElementById('p2MirBtn').classList.toggle('adm-btn-primary', p2Mirror);
    };

    const stopP2 = () => {
      if (p2Pc) { try { p2Pc.close(); } catch (_) {} p2Pc = null; }
      if (p2RawStream) { p2RawStream.getTracks().forEach((t) => t.stop()); p2RawStream = null; }
      if (nativeScreenActive && window.TivoAndroid?.stopPhoneScreenCapture) {
        try { window.TivoAndroid.stopPhoneScreenCapture(); } catch (_) {}
      }
      nativeScreenActive = false;
      document.getElementById('p2StatusPill').textContent = 'ရပ်ထားသည်';
      document.getElementById('p2StatusPill').className = 'slip-pill yellow';
      document.getElementById('p2StopBtn').disabled = true;
      document.getElementById('p2ConnectBtn').disabled = false;
    };

    document.getElementById('p2ConnectBtn').onclick = async () => {
      const code = document.getElementById('p2CodeInp').value.trim();
      if (!code) return showBanner('Pair Code ထည့်ပါ', false);
      const srcMode = document.getElementById('p2SourceSel').value;
      const audMode = document.getElementById('p2AudioSel').value;
      try {
        stopP2();
        let audioTracks = [];
        if (srcMode === 'screen_internal') {
          if (window.TivoAndroid && typeof window.TivoAndroid.startPhoneScreenCapture === 'function') {
            window.TivoAndroid.startPhoneScreenCapture();
            if (audMode === 'mic_clear') {
              try {
                const ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
                audioTracks = ms.getAudioTracks();
              } catch (_) {}
            }
          } else if (navigator.mediaDevices?.getDisplayMedia) {
            p2RawStream = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: 30 }, audio: audMode !== 'mute' });
            p2Vid.srcObject = p2RawStream; await p2Vid.play().catch(() => {});
            if (audMode !== 'mute') audioTracks = p2RawStream.getAudioTracks();
          } else {
            return showBanner('ဖုန်းစခရင်ဖမ်းရန် TIVO SHOP Android APK ထဲမှ ဖွင့်ပါ (သို့) ကင်မရာကို ရွေးပါ', false);
          }
        } else {
          const facing = srcMode === 'rear_cam' ? 'environment' : 'user';
          p2Mirror = facing === 'user';
          document.getElementById('p2MirBtn').classList.toggle('adm-btn-primary', p2Mirror);
          p2RawStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
            audio: audMode === 'mic_clear' ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false,
          });
          p2Vid.srcObject = p2RawStream; await p2Vid.play().catch(() => {});
          if (audMode === 'mic_clear') audioTracks = p2RawStream.getAudioTracks();
        }

        const outStream = new MediaStream([...p2Canvas.captureStream(30).getVideoTracks(), ...audioTracks]);
        socket.emit('studio:pair-join', { pairCode: code, label: srcMode === 'screen_internal' ? 'Phone 2 Game Screen' : 'Phone 2 HD Cam' }, async (ack) => {
          if (!ack?.ok) { stopP2(); return showBanner(ack?.error || 'ချိတ်ဆက်မရပါ', false); }
          p2HostId = ack.hostSocketId;
          p2Pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
          outStream.getTracks().forEach((tr) => p2Pc.addTrack(tr, outStream));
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
          showBanner('Phone 1 Studio နှင့် ချိတ်ဆက်ပို့နေပါပြီ ✓');
        });
      } catch (e) { showBanner(`Error: ${e.message}`, false); }
    };
    document.getElementById('p2FlipBtn').onclick = () => {
      const sel = document.getElementById('p2SourceSel');
      sel.value = sel.value === 'front_cam' ? 'rear_cam' : 'front_cam';
      if (p2RawStream) document.getElementById('p2ConnectBtn').click();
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
  // MODE B: MAIN INTERACTIVE PRO BROADCAST STUDIO (ADMIN OR GUEST HOST)
  // =========================================================================
  let currentRoomId = '', pairCode = '', camFacing = 'user', aspectMode = 'landscape', stCmUnread = 0, stRoomComments = [];
  let camRot = 0, camMirrorH = true, camFlipV = false;
  let mainRot = 0, mainMirrorH = false;
  let teamALogoB64 = '', teamBLogoB64 = '';
  let onScreenTexts = [{ id: 'ot-1', text: 'TIVO SHOP Official Live • ၂၄ နာရီ စိန်/UC စတိုး', position: 'bottom_ticker', color: '#38BDF8', active: true }];

  // Interactive Draggable & Resizable Boxes on 1280x720 Canvas!
  const pipBox = { x: 460, y: 24, w: 360, h: 210 };
  const gfxBox = { x: 24, y: 540, w: 280, h: 140, img: null, active: false };
  let activeDrag = null; // { target: 'pip'|'gfx', mode: 'move'|'resize', ox, oy, startX, startY, startW, startH }

  let matchStream = null, camStream = null, remoteStream = null, micStream = null, broadcastStream = null;
  const matchVid = document.createElement('video'); matchVid.muted = true; matchVid.playsInline = true;
  const camVid = document.createElement('video'); camVid.muted = true; camVid.playsInline = true;
  const remoteVid = document.createElement('video'); remoteVid.muted = true; remoteVid.playsInline = true;

  let pairPcs = new Map(), viewerPcs = new Map();
  let audioCtx = null, intGain = null, micGain = null, meterTimer = null;
  let mediaRec = null, recChunks = [], lastRecBlob = null, lastRecUrl = '', liveStartedAt = 0;

  // Clean 4-Tab Switcher
  document.querySelectorAll('.st-tab-btn').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.st-tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.st-panel').forEach((p) => p.classList.toggle('active', p.id === `stPane-${btn.dataset.sttab}`));
      if (btn.dataset.sttab === 'chat') {
        stCmUnread = 0;
        const ub = document.getElementById('stCmUnreadBadge');
        if (ub) ub.style.display = 'none';
      }
    };
  });

  async function tryEnterStudio() {
    if (!authPin && !streamerKey && !userToken) return false;
    const res = await (await fetch(api('/api/studio/auth-check'), { headers: hdr() })).json();
    if (!res.ok) {
      if (res.error && (userToken || streamerKey)) showBanner(res.error, false);
      return false;
    }
    document.getElementById('stAuthGate').style.display = 'none';
    document.getElementById('stMainPane').style.display = 'block';
    const admLink = document.getElementById('stAdminLinkBtn');
    if (admLink) admLink.style.display = res.role === 'admin' ? 'inline-flex' : 'none';
    const roleTag = res.role === 'admin' ? 'Admin Official Studio' : (res.role === 'guest' ? 'Official Caster' : 'Member Studio');
    document.getElementById('stRoleLabel').textContent = `${roleTag}: ${res.channelName}`;
    const bt = document.getElementById('stHeaderBlueTick'); if (bt) bt.innerHTML = res.verified ? BLUE_TICK_ST : '';
    const so = document.getElementById('stSignOutBtn'); if (so) so.style.display = 'inline-flex';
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
      streamerKey = v.toUpperCase(); sessionStorage.setItem('tivo_streamer_key', streamerKey);
    } else {
      authPin = v; localStorage.setItem('tivo_admin_pin', authPin); sessionStorage.setItem('tivo_admin_pin', authPin);
    }
    if (!(await tryEnterStudio())) showBanner('Key မမှန်ကန်ပါ', false);
  };
  tryEnterStudio();

  // Camera Orientation 1-Tap Fixes (0°/90°/180°/270°, Mirror H, Flip V)
  const syncCamBtns = () => {
    document.getElementById('stCamRotBtn').textContent = `↻ ${camRot}°`;
    document.getElementById('stCamMirBtn').classList.toggle('adm-btn-primary', camMirrorH);
    document.getElementById('stCamFlipVBtn').classList.toggle('adm-btn-primary', camFlipV);
    document.getElementById('stMainRotBtn').textContent = `Main စခရင်လှည့်: ${mainRot}°`;
    document.getElementById('stMainMirBtn').classList.toggle('adm-btn-primary', mainMirrorH);
  };
  syncCamBtns();
  document.getElementById('stCamRotBtn').onclick = () => { camRot = (camRot + 90) % 360; syncCamBtns(); };
  document.getElementById('stCamMirBtn').onclick = () => { camMirrorH = !camMirrorH; syncCamBtns(); };
  document.getElementById('stCamFlipVBtn').onclick = () => { camFlipV = !camFlipV; syncCamBtns(); };
  document.getElementById('stMainRotBtn').onclick = () => { mainRot = (mainRot + 90) % 360; syncCamBtns(); };
  document.getElementById('stMainMirBtn').onclick = () => { mainMirrorH = !mainMirrorH; syncCamBtns(); };

  // Role Swap (Phone 1 = Camera & Phone 2 = Game Screen <-> Phone 1 = Game Screen & Phone 2 = Camera!)
  const updateRoleTag = () => {
    const m = document.getElementById('stMainSrcSel').value;
    const p = document.getElementById('stPipSrcSel').value;
    const lblM = m === 'remote' ? 'Phone 2' : m === 'local_cam' ? 'ဖုန်း ၁ ကင်မရာ' : m === 'local_screen' ? 'ဖုန်း ၁ စခရင်' : 'Auto စခရင်';
    const lblP = p === 'off' ? 'ပိတ်' : p === 'remote' ? 'Phone 2' : p === 'local_cam' ? 'ဖုန်း ၁ ကင်မရာ' : 'Auto ကင်မရာ';
    document.getElementById('stRoleModeTag').textContent = `နောက်ခံ: ${lblM} | အကွက်: ${lblP}`;
  };
  document.getElementById('stMainSrcSel').onchange = updateRoleTag;
  document.getElementById('stPipSrcSel').onchange = updateRoleTag;
  document.getElementById('stSwapRolesBtn').onclick = () => {
    const mEl = document.getElementById('stMainSrcSel');
    const pEl = document.getElementById('stPipSrcSel');
    if (mEl.value === 'remote' && pEl.value === 'local_cam') {
      mEl.value = 'local_screen'; pEl.value = 'remote';
    } else {
      mEl.value = 'remote'; pEl.value = 'local_cam';
    }
    updateRoleTag();
    showBanner('ဖုန်း ၁ နှင့် ဖုန်း ၂ နေရာ လဲလှယ်ပြီးပါပြီ ✓');
  };

  // Layout Presets & Box Resize Slider
  function applyPreset(name) {
    if (name === 'top_center') { pipBox.w = 360; pipBox.h = 210; pipBox.x = 460; pipBox.y = 22; }
    else if (name === 'bottom_right') { pipBox.w = 340; pipBox.h = 200; pipBox.x = 1280 - 340 - 24; pipBox.y = 720 - 200 - 24; }
    else if (name === 'bottom_left') { pipBox.w = 340; pipBox.h = 200; pipBox.x = 24; pipBox.y = 720 - 200 - 24; }
    else if (name === 'split_right') { pipBox.w = 430; pipBox.h = 720; pipBox.x = 850; pipBox.y = 0; }
    else if (name === 'full_pip') { pipBox.w = 580; pipBox.h = 340; pipBox.x = 350; pipBox.y = 190; }
    const pct = Math.round((pipBox.w / 1280) * 100);
    document.getElementById('stPipScaleSlider').value = Math.min(75, Math.max(15, pct));
    document.getElementById('stPipScaleLbl').textContent = `${pct}%`;
  }
  document.querySelectorAll('[data-preset]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-preset]').forEach((x) => x.classList.toggle('active', x === b));
      applyPreset(b.dataset.preset);
    };
  });
  document.getElementById('stPipScaleSlider').oninput = (e) => {
    const pct = Number(e.target.value);
    document.getElementById('stPipScaleLbl').textContent = `${pct}%`;
    const newW = Math.round((1280 * pct) / 100);
    const ratio = pipBox.h / Math.max(1, pipBox.w);
    pipBox.w = newW;
    pipBox.h = Math.min(700, Math.round(newW * (ratio > 1.2 ? 0.58 : ratio)));
    pipBox.x = Math.max(0, Math.min(1280 - pipBox.w, pipBox.x));
    pipBox.y = Math.max(0, Math.min(720 - pipBox.h, pipBox.y));
  };
  document.getElementById('stResetLayoutBtn').onclick = () => {
    camRot = 0; camFlipV = false; mainRot = 0; mainMirrorH = false;
    syncCamBtns(); applyPreset('top_center');
    showBanner('ကင်မရာနှင့် အကွက်နေရာ မူလအတိုင်း ပြန်ညှိပြီးပါပြီ ✓');
  };

  // Custom Draggable Overlay Image / Sponsor Banner
  document.getElementById('stGfxImgFile').onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const b64 = await fileToB64(f);
    const im = new Image();
    im.onload = () => {
      gfxBox.img = im; gfxBox.active = true;
      const pct = Number(document.getElementById('stGfxScaleSlider').value || 24);
      gfxBox.w = Math.round((1280 * pct) / 100);
      gfxBox.h = Math.round(gfxBox.w * (im.naturalHeight / Math.max(1, im.naturalWidth)));
      document.getElementById('stClearGfxImgBtn').style.display = 'inline-flex';
      showBanner('Overlay ပုံတင်ပြီးပါပြီ — Monitor ပေါ်တွင် လက်ဖြင့်ဆွဲရွှေ့နိုင်သည် ✓');
    };
    im.src = b64;
  };
  document.getElementById('stGfxScaleSlider').oninput = (e) => {
    const pct = Number(e.target.value);
    document.getElementById('stGfxScaleLbl').textContent = `${pct}%`;
    if (gfxBox.img) {
      gfxBox.w = Math.round((1280 * pct) / 100);
      gfxBox.h = Math.round(gfxBox.w * (gfxBox.img.naturalHeight / Math.max(1, gfxBox.img.naturalWidth)));
    }
  };
  document.getElementById('stClearGfxImgBtn').onclick = () => {
    gfxBox.img = null; gfxBox.active = false;
    document.getElementById('stGfxImgFile').value = '';
    document.getElementById('stClearGfxImgBtn').style.display = 'none';
  };

  // INTERACTIVE TOUCH & MOUSE DRAG + CORNER RESIZE DIRECTLY ON #studioCanvas!
  const canvasWrap = document.getElementById('stCanvasWrap');
  const getCanvasPoint = (ev) => {
    const rect = canvasWrap.getBoundingClientRect();
    const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
    const cy = (ev.touches ? ev.touches[0].clientY : ev.clientY) - rect.top;
    return { x: (cx / rect.width) * 1280, y: (cy / rect.height) * 720 };
  };
  const hitTestBox = (pt, box) => {
    const handleSize = 44;
    if (pt.x >= box.x + box.w - handleSize && pt.x <= box.x + box.w + 18 && pt.y >= box.y + box.h - handleSize && pt.y <= box.y + box.h + 18) return 'resize';
    if (pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h) return 'move';
    return null;
  };
  const onPointerStart = (ev) => {
    const pt = getCanvasPoint(ev);
    if (gfxBox.active) {
      const m = hitTestBox(pt, gfxBox);
      if (m) {
        activeDrag = { target: gfxBox, mode: m, ox: pt.x, oy: pt.y, sx: gfxBox.x, sy: gfxBox.y, sw: gfxBox.w, sh: gfxBox.h, kind: 'gfx' };
        canvasWrap.classList.add('dragging');
        ev.preventDefault();
        return;
      }
    }
    if (document.getElementById('stPipSrcSel').value !== 'off') {
      const m = hitTestBox(pt, pipBox);
      if (m) {
        activeDrag = { target: pipBox, mode: m, ox: pt.x, oy: pt.y, sx: pipBox.x, sy: pipBox.y, sw: pipBox.w, sh: pipBox.h, kind: 'pip' };
        canvasWrap.classList.add('dragging');
        ev.preventDefault();
      }
    }
  };
  const onPointerMove = (ev) => {
    if (!activeDrag) return;
    ev.preventDefault();
    const pt = getCanvasPoint(ev);
    const dx = pt.x - activeDrag.ox;
    const dy = pt.y - activeDrag.oy;
    const b = activeDrag.target;
    if (activeDrag.mode === 'move') {
      b.x = Math.max(0, Math.min(1280 - b.w, Math.round(activeDrag.sx + dx)));
      b.y = Math.max(0, Math.min(720 - b.h, Math.round(activeDrag.sy + dy)));
    } else {
      b.w = Math.max(120, Math.min(1280 - b.x, Math.round(activeDrag.sw + dx)));
      if (activeDrag.kind === 'gfx' && gfxBox.img) {
        b.h = Math.round(b.w * (gfxBox.img.naturalHeight / Math.max(1, gfxBox.img.naturalWidth)));
      } else {
        b.h = Math.max(90, Math.min(720 - b.y, Math.round(activeDrag.sh + dy)));
      }
    }
  };
  const onPointerEnd = () => { activeDrag = null; canvasWrap.classList.remove('dragging'); };
  canvasWrap.addEventListener('mousedown', onPointerStart);
  window.addEventListener('mousemove', onPointerMove);
  window.addEventListener('mouseup', onPointerEnd);
  canvasWrap.addEventListener('touchstart', onPointerStart, { passive: false });
  window.addEventListener('touchmove', onPointerMove, { passive: false });
  window.addEventListener('touchend', onPointerEnd);

  // Team Logos & Scores + Unlimited On-Screen Texts
  document.getElementById('stTeamALogoFile').onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; teamALogoB64 = await compressLogoToDataUrl(f, 256); document.getElementById('stTeamALogoPrev').src = teamALogoB64; if (currentRoomId) syncRoomMetadata(true); else showBanner('Team A Logo ရွေးပြီးပါပြီ ✓'); };
  document.getElementById('stTeamBLogoFile').onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; teamBLogoB64 = await compressLogoToDataUrl(f, 256); document.getElementById('stTeamBLogoPrev').src = teamBLogoB64; if (currentRoomId) syncRoomMetadata(true); else showBanner('Team B Logo ရွေးပြီးပါပြီ ✓'); };
  const bumpScore = (id, d) => { const el = document.getElementById(id); el.value = Math.max(0, (Number(el.value) || 0) + d); if (currentRoomId) syncRoomMetadata(false); };
  document.getElementById('stScoreAMinus').onclick = () => bumpScore('stScoreAVal', -1);
  document.getElementById('stScoreAPlus').onclick = () => bumpScore('stScoreAVal', 1);
  document.getElementById('stScoreBMinus').onclick = () => bumpScore('stScoreBVal', -1);
  document.getElementById('stScoreBPlus').onclick = () => bumpScore('stScoreBVal', 1);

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
  document.getElementById('stAddTextBtn').onclick = () => { onScreenTexts.push({ id: `ot-${Date.now()}`, text: '', position: 'promo_bar', color: '#FACC15', active: true }); renderTextsEditor(); };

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
      if (ack?.ok) { pairCode = ack.pairCode; document.getElementById('stPairCodePill').textContent = `Code: ${pairCode}`; }
    });
  }
  document.getElementById('stGenPairBtn').onclick = createPairCode;
  document.getElementById('stCopyPairLinkBtn').onclick = () => {
    const link = `${location.origin}/studio.html?pair=${encodeURIComponent(pairCode)}`;
    navigator.clipboard?.writeText(link);
    showBanner(`Phone 2 လင့်ခ် Copy ကူးပြီးပါပြီ (Code: ${pairCode})`);
  };

  socket.on('studio:pair-guest-joined', ({ guestSocketId, label }) => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    pairPcs.set(guestSocketId, pc);
    pc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('studio:webrtc-signal', { targetSocketId: guestSocketId, pairCode, signal: { candidate: ev.candidate } }); };
    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        remoteStream = ev.streams[0];
        remoteVid.srcObject = remoteStream; remoteVid.play().catch(() => {});
        const b = document.getElementById('stRemoteCamBadge');
        b.textContent = `Phone 2 ချိတ်ပြီး ✓ (${label || 'HD'})`;
        b.className = 'slip-pill green';
        // If Phone 2 is sending Game Screen, auto-assign Phone 2 as Main Background & Phone 1 as Caster Cam!
        if (String(label || '').toLowerCase().includes('screen')) {
          document.getElementById('stMainSrcSel').value = 'remote';
          document.getElementById('stPipSrcSel').value = 'local_cam';
          updateRoleTag();
        }
        showBanner('Phone 2 ချိတ်ဆက်ပြီး HD ဝင်လာပါပြီ ✓');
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

  // Local Outer Phone Screen (APK Native MediaProjection) OR PC getDisplayMedia!
  document.getElementById('stPickScreenBtn').onclick = async () => {
    try {
      if (window.TivoAndroid && typeof window.TivoAndroid.startPhoneScreenCapture === 'function') {
        window.TivoAndroid.startPhoneScreenCapture();
        return;
      }
      if (!navigator.mediaDevices?.getDisplayMedia) {
        return showBanner('ဖုန်းအပြင်စခရင်ဖမ်းရန် TIVO SHOP APK မှဖွင့်ပါ (သို့) PC Chrome ဖြင့် ဖွင့်ပါ', false);
      }
      if (matchStream) matchStream.getTracks().forEach((t) => t.stop());
      matchStream = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: 30 }, audio: true });
      matchVid.srcObject = matchStream; await matchVid.play().catch(() => {});
      showBanner('စခရင် (+ အတွင်းအသံ) ချိတ်ဆက်ပြီးပါပြီ ✓');
    } catch (e) { showBanner(`Screen Error: ${e.message}`, false); }
  };

  async function openLocalCam() {
    try {
      if (camStream) camStream.getTracks().forEach((t) => t.stop());
      camMirrorH = camFacing === 'user';
      syncCamBtns();
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: camFacing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      camVid.srcObject = camStream; await camVid.play().catch(() => {});
      showBanner(`${camFacing === 'user' ? 'ရှေ့ကင်မရာ' : 'နောက်ကင်မရာ'} HD ဖွင့်ပြီးပါပြီ ✓`);
    } catch (e) { showBanner(`Camera Error: ${e.message}`, false); }
  }
  document.getElementById('stPickCamBtn').onclick = openLocalCam;
  document.getElementById('stFlipCamBtn').onclick = () => { camFacing = camFacing === 'user' ? 'environment' : 'user'; openLocalCam(); };

  // =========================================================================
  // 1280x720 HD INTERACTIVE CANVAS COMPOSITOR (30 FPS)
  // =========================================================================
  function startCanvasLoop() {
    const canvas = document.getElementById('studioCanvas');
    const ctx = canvas.getContext('2d');
    const W = 1280, H = 720;

    function resolveMainSource() {
      const mode = document.getElementById('stMainSrcSel').value;
      const hasNativeScr = nativeScreenActive && Date.now() - nativeScreenLastTs < 4500;
      const localScr = hasNativeScr ? nativeScreenImg : (matchVid.readyState >= 2 ? matchVid : null);
      const rem = remoteVid.readyState >= 2 ? remoteVid : null;
      const locCam = camVid.readyState >= 2 ? camVid : null;
      if (mode === 'remote') return rem || localScr;
      if (mode === 'local_screen') return localScr;
      if (mode === 'local_cam') return locCam;
      return localScr || rem || locCam;
    }

    function resolvePipSource(mainSrc) {
      const mode = document.getElementById('stPipSrcSel').value;
      if (mode === 'off') return null;
      const rem = remoteVid.readyState >= 2 ? remoteVid : null;
      const locCam = camVid.readyState >= 2 ? camVid : null;
      if (mode === 'local_cam') return locCam;
      if (mode === 'remote') return rem;
      const picked = locCam || rem;
      return picked && picked !== mainSrc ? picked : null;
    }

    function frame() {
      ctx.fillStyle = '#050912';
      ctx.fillRect(0, 0, W, H);

      const faceMode = document.getElementById('stFaceFilterSel').value;
      const faceFilter = faceMode === 'bright' ? 'brightness(1.13) contrast(1.08) saturate(1.08)' : faceMode === 'crisp' ? 'brightness(1.05) contrast(1.10) saturate(1.06)' : 'none';
      const mainSrc = resolveMainSource();
      const pipSrc = resolvePipSource(mainSrc);

      // 1. Draw Main Background Source (Game Screen / Phone 2 Screen / Full Cam)
      if (mainSrc) {
        const isCamMain = mainSrc === camVid;
        drawSourceTransformed(ctx, mainSrc, 0, 0, W, H, {
          rot: isCamMain ? camRot : mainRot,
          mirrorH: isCamMain ? camMirrorH : mainMirrorH,
          flipV: isCamMain ? camFlipV : false,
          fit: isCamMain ? 'cover' : 'contain',
          filter: isCamMain ? faceFilter : 'none',
        });
      } else {
        ctx.fillStyle = '#64748B'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('ကင်မရာ သို့မဟုတ် ဖုန်း/PC စခရင်ဖွင့်ပြီး HD Live စတင်နိုင်ပါသည်', W / 2, H / 2);
      }

      // 2. Draw Interactive Draggable & Resizable Caster Camera Box!
      if (pipSrc) {
        const shape = document.getElementById('stPipShapeSel').value;
        const isLocal = pipSrc === camVid;
        drawSourceTransformed(ctx, pipSrc, pipBox.x, pipBox.y, pipBox.w, pipBox.h, {
          rot: isLocal ? camRot : 0,
          mirrorH: isLocal ? camMirrorH : false,
          flipV: isLocal ? camFlipV : false,
          shape,
          fit: 'cover',
          filter: faceFilter,
        });
        // Crisp Esports Border + Bottom-Right Resize Handle
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        if (shape === 'circle') ctx.arc(pipBox.x + pipBox.w / 2, pipBox.y + pipBox.h / 2, Math.min(pipBox.w, pipBox.h) / 2, 0, Math.PI * 2);
        else if (shape === 'rounded' && ctx.roundRect) ctx.roundRect(pipBox.x, pipBox.y, pipBox.w, pipBox.h, 18);
        else ctx.rect(pipBox.x, pipBox.y, pipBox.w, pipBox.h);
        ctx.stroke();
        // Resize Handle Dot (bottom-right corner — subtle when live)
        if (!currentRoomId || activeDrag) {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(pipBox.x + pipBox.w - 4, pipBox.y + pipBox.h - 4, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Draw Custom Draggable & Resizable Overlay Image / Sponsor Banner!
      if (gfxBox.active && gfxBox.img) {
        drawSourceTransformed(ctx, gfxBox.img, gfxBox.x, gfxBox.y, gfxBox.w, gfxBox.h, { fit: 'contain' });
        if (!currentRoomId || activeDrag) {
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
          ctx.lineWidth = 2;
          ctx.strokeRect(gfxBox.x, gfxBox.y, gfxBox.w, gfxBox.h);
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(gfxBox.x + gfxBox.w, gfxBox.y + gfxBox.h, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  async function syncRoomMetadata(showToastMsg = true) {
    const payload = {
      id: currentRoomId || undefined,
      kind: document.getElementById('stRoomKindSel')?.value === 'regular' ? 'regular' : 'tournament',
      aspectMode,
      isLive: true,
      title: document.getElementById('stTitleInp').value.trim() || 'TIVO Official Live',
      game: document.getElementById('stGameInp').value.trim() || 'Mobile Legends: Bang Bang',
      seriesLabel: document.getElementById('stSeriesInp').value.trim(),
      casterName: document.getElementById('stCasterInp').value.trim(),
      channelName: document.getElementById('stCasterInp').value.trim() || 'TIVO SHOP Official',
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
      if (showToastMsg) showBanner('Scoreboard, Team Logo & စာသားများ User ဘက် ချက်ချင်းပြောင်းပြီးပါပြီ ✓');
      refreshRooms();
      return d.room;
    }
    if (showToastMsg) showBanner(d.error || 'Sync မအောင်မြင်ပါ', false);
    return null;
  }
  document.getElementById('stSyncOverlayBtn').onclick = () => syncRoomMetadata(true);

  // REAL-TIME WEBRTC HD BROADCAST + AUTO RECORD
  async function attachViewerPeer(viewerSocketId) {
    if (!broadcastStream || !currentRoomId) return;
    if (viewerPcs.has(viewerSocketId)) { try { viewerPcs.get(viewerSocketId).close(); } catch (_) {} viewerPcs.delete(viewerSocketId); }
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    viewerPcs.set(viewerSocketId, pc);
    broadcastStream.getTracks().forEach((tr) => pc.addTrack(tr, broadcastStream));
    pc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { candidate: ev.candidate } }); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        viewerPcs.delete(viewerSocketId);
        document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`;
      if (window.TivoAndroid && typeof window.TivoAndroid.updateFloatingStats === 'function') { try { window.TivoAndroid.updateFloatingStats(viewerPcs.size); } catch (_) {} }
      }
    };
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('live:webrtc-signal', { targetSocketId: viewerSocketId, roomId: currentRoomId, signal: { sdp: pc.localDescription } });
      document.getElementById('stViewerBadge').textContent = `${viewerPcs.size} ကြည့်ရှုနေ`;
    } catch (_) {}
  }

  socket.on('studio:viewer-joined', ({ roomId, viewerSocketId }) => { if (roomId && roomId === currentRoomId && viewerSocketId) attachViewerPeer(viewerSocketId); });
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
      if (!matchStream && !camStream && !remoteStream && !nativeScreenActive) await openLocalCam();
      const rm = await syncRoomMetadata(false);
      if (!rm) return showBanner('Live Room ဖန်တီးမရပါ', false);

      if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
      if (document.getElementById('stMicAudToggle').checked) {
        try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); } catch (_) {}
      }

      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const analyser = audioCtx.createAnalyser(); analyser.fftSize = 256;
      intGain = audioCtx.createGain(); micGain = audioCtx.createGain();
      intGain.connect(dest); intGain.connect(analyser);
      micGain.connect(dest); micGain.connect(analyser);
      applyMixerGains();

      if (matchStream && matchStream.getAudioTracks().length) audioCtx.createMediaStreamSource(matchStream).connect(intGain);
      if (remoteStream && remoteStream.getAudioTracks().length) audioCtx.createMediaStreamSource(remoteStream).connect(intGain);
      if (micStream && micStream.getAudioTracks().length) audioCtx.createMediaStreamSource(micStream).connect(micGain);

      const canvas = document.getElementById('studioCanvas');
      broadcastStream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);

      const dataArr = new Uint8Array(analyser.frequencyBinCount);
      meterTimer = setInterval(() => {
        analyser.getByteFrequencyData(dataArr);
        const avg = dataArr.reduce((a, b) => a + b, 0) / dataArr.length;
        document.getElementById('stAudioMeter').style.width = `${Math.min(100, Math.round(avg * 1.8))}%`;
      }, 90);

      recChunks = []; lastRecBlob = null; liveStartedAt = Date.now();
      document.getElementById('stPostLiveCard').style.display = 'none';
      const mimes = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
      const mimeType = mimes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || 'video/webm';
      try {
        mediaRec = new MediaRecorder(broadcastStream, { mimeType, videoBitsPerSecond: 2000000, audioBitsPerSecond: 128000 });
        mediaRec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) recChunks.push(ev.data); };
        mediaRec.start(1000);
      } catch (_) { mediaRec = null; }

      socket.emit('live:room-join', { roomId: rm.id });
      socket.emit('studio:broadcast-start', { roomId: rm.id, pin: authPin, streamerKey, userToken }, (ack) => {
        if (!ack?.ok) return showBanner(ack?.error || 'Live စတင်မရပါ', false);
        const b = document.getElementById('stLiveBadge');
        b.textContent = ack.pending ? '⏳ Admin ခွင့်ပြုချက်စောင့်နေ' : '● ON AIR HD'; b.classList.add('on');
        document.getElementById('stGoLiveBtn').disabled = true;
        document.getElementById('stStopLiveBtn').disabled = false;
        showBanner(ack.pending ? 'Live တောင်းဆိုမှု ပို့ပြီးပါပြီ — Admin ခွင့်ပြုသည်နှင့် User ဘက်တန်းပေါ်ပါမည်' : 'WebRTC HD Live စတင်ထုတ်လွှင့်နေပါပြီ (+ Auto Record) ✓');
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
    if (mediaRec && mediaRec.state !== 'inactive') { mediaRec.onstop = finalizeRec; try { mediaRec.stop(); } catch (_) { finalizeRec(); } }
    else finalizeRec();

    viewerPcs.forEach((pc) => { try { pc.close(); } catch (_) {} });
    viewerPcs.clear();
    broadcastStream = null;
    if (nativeScreenActive && window.TivoAndroid?.stopPhoneScreenCapture) { try { window.TivoAndroid.stopPhoneScreenCapture(); } catch (_) {} }
    nativeScreenActive = false;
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
      showBanner('Live ရပ်တန့်ပြီးပါပြီ ✓');
      refreshRooms();
    });
  };

  document.getElementById('stDownloadRecBtn').onclick = () => {
    if (!lastRecUrl) return;
    const a = document.createElement('a'); a.href = lastRecUrl; a.download = `TIVO-LIVE-${Date.now()}.webm`;
    document.body.appendChild(a); a.click(); a.remove();
    showBanner('ဗီဒီယိုဖိုင် ဖုန်းထဲ သိမ်းဆည်းနေပါပြီ ✓');
  };
  document.getElementById('stUploadHlBtn').onclick = async () => {
    if (!lastRecBlob) return showBanner('Record ဗီဒီယို မရှိပါ', false);
    if (lastRecBlob.size > 48 * 1024 * 1024) return showBanner('48MB ထက်ကြီးနေ၍ ဖုန်းထဲသိမ်းပြီး YouTube မှတင်ပေးပါ', false);
    const btn = document.getElementById('stUploadHlBtn');
    btn.disabled = true; btn.textContent = 'တင်နေသည်...';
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
      if (d.ok) { document.getElementById('stPostLiveCard').style.display = 'none'; showBanner('Highlights ထဲ တင်ပြီးပါပြီ ✓'); }
      else showBanner(d.error || 'တင်မရပါ', false);
    } finally { btn.disabled = false; btn.textContent = '▶ TIVO Highlights ထဲ တန်းတင်မည်'; }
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
      b.onclick = async () => { await fetch(api(`/api/studio/rooms/${b.dataset.id}`), { method: 'DELETE', headers: hdr() }); showBanner('Live ဖျက်ချပြီးပါပြီ ✓'); refreshRooms(); };
    });
  }
  socket.on('live:rooms-updated', (p) => renderRoomsList(p?.rooms || []));

  socket.on('studio:approved', ({ roomId }) => {
    if (roomId && roomId === currentRoomId) {
      const b = document.getElementById('stLiveBadge');
      if (b) { b.textContent = '● ON AIR HD'; b.classList.add('on'); }
      showBanner('Admin မှ ခွင့်ပြုလိုက်ပါပြီ — User ဘက်တွင် တိုက်ရိုက်ပေါ်နေပါပြီ ✓');
    }
  });
  socket.on('studio:force-stop', ({ roomId, reason }) => {
    if (!roomId || roomId === currentRoomId) {
      document.getElementById('stStopLiveBtn')?.click();
      showBanner(reason || 'Admin မှ Live ကို ပိတ်သိမ်းလိုက်ပါပြီ', false);
    }
  });
  window.addEventListener('pagehide', () => {
    if (currentRoomId) {
      try { navigator.sendBeacon(api(`/api/studio/rooms/${encodeURIComponent(currentRoomId)}/stop-beacon`)); } catch (_) {}
    }
  });


  document.getElementById('stAspectToggleBtn')?.addEventListener('click', () => {
    aspectMode = aspectMode === 'landscape' ? 'portrait' : 'landscape';
    const wrap = document.getElementById('stCanvasWrap');
    const btn = document.getElementById('stAspectToggleBtn');
    if (wrap) {
      wrap.style.aspectRatio = aspectMode === 'portrait' ? '9 / 16' : '16 / 9';
      wrap.style.maxWidth = aspectMode === 'portrait' ? '360px' : '100%';
      wrap.style.margin = aspectMode === 'portrait' ? '0 auto' : '0';
    }
    if (btn) btn.textContent = aspectMode === 'portrait' ? '📱 9:16 (TikTok)' : '🖥 16:9 (YouTube)';
    if (currentRoomId) syncRoomMetadata(false);
    showBanner(aspectMode === 'portrait' ? 'TikTok Vertical (9:16) ပုံစံ ပြောင်းလိုက်ပါပြီ ✓' : 'YouTube / Esports (16:9) ပုံစံ ပြောင်းလိုက်ပါပြီ ✓');
  });

  function renderStudioCmFeed() {
    const box = document.getElementById('stLiveCmFeed');
    if (!box) return;
    box.innerHTML = stRoomComments.slice(-100).map((c) => `
      <div style="display:flex;align-items:flex-start;gap:7px;padding:6px 8px;border-radius:8px;background:rgba(15,23,42,0.88);border:1px solid ${c.isHost ? 'rgba(56,189,248,0.45)' : 'rgba(148,163,184,0.16)'};">
        <img src="${esc(c.avatar || '/assets/images/tivo-logo.png?v=290')}" onerror="this.src='/assets/images/tivo-logo.png?v=290'" style="width:24px;height:24px;border-radius:50%;object-fit:cover;flex-shrink:0;" alt="" />
        <div style="flex:1;min-width:0;font-size:12px;line-height:1.4;">
          <strong style="color:${c.isOfficial ? '#38BDF8' : c.isHost ? '#FACC15' : '#E2E8F0'};">${esc(c.name)}</strong>
          ${c.isOfficial ? '<span style="font-size:9.5px;background:#2563EB;color:#FFF;padding:1px 5px;border-radius:999px;margin-left:4px;">Official</span>' : (c.isHost ? '<span style="font-size:9.5px;background:#D97706;color:#FFF;padding:1px 5px;border-radius:999px;margin-left:4px;">Host</span>' : '')}
          <span style="color:#CBD5E1;margin-left:4px;word-break:break-word;">${esc(c.text)}</span>
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0;">
          <button type="button" class="st-cm-pin" data-cid="${esc(c.id)}" title="Pin on Stream" style="border:none;background:rgba(56,189,248,0.16);color:#38BDF8;border-radius:6px;padding:3px 6px;font-size:11px;cursor:pointer;">📌</button>
          <button type="button" class="st-cm-del" data-cid="${esc(c.id)}" title="Delete" style="border:none;background:rgba(239,68,68,0.18);color:#FCA5A5;border-radius:6px;padding:3px 6px;font-size:11px;cursor:pointer;">✕</button>
        </div>
      </div>`).join('') || '<div style="text-align:center;color:#64748B;font-size:12px;padding:20px;">Live မှတ်ချက် မရှိသေးပါ...</div>';
    box.scrollTop = box.scrollHeight;
    box.querySelectorAll('.st-cm-pin').forEach((b) => {
      b.onclick = () => {
        if (!currentRoomId) return;
        socket.emit('live:room-pin-comment', { roomId: currentRoomId, commentId: b.dataset.cid, pin: authPin, token: userToken, streamerKey });
      };
    });
    box.querySelectorAll('.st-cm-del').forEach((b) => {
      b.onclick = () => {
        if (!currentRoomId) return;
        socket.emit('live:room-delete-comment', { roomId: currentRoomId, commentId: b.dataset.cid, pin: authPin, token: userToken, streamerKey });
      };
    });
  }

  document.getElementById('stHostCmForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('stHostCmInp');
    const text = inp.value.trim();
    if (!text) return;
    if (!currentRoomId) return showBanner('အရင်ဆုံး Live စတင်ပြီးမှ မှတ်ချက်ပြန်ရေးနိုင်ပါသည်', false);
    inp.value = '';
    socket.emit('live:room-comment', { roomId: currentRoomId, token: userToken, pin: authPin, streamerKey, text });
  });
  document.getElementById('stUnpinCmBtn')?.addEventListener('click', () => {
    if (!currentRoomId) return;
    socket.emit('live:room-pin-comment', { roomId: currentRoomId, commentId: '', pin: authPin, token: userToken, streamerKey });
  });

  socket.on('live:room-new-comment', (c) => {
    if (!c || (currentRoomId && c.roomId !== currentRoomId)) return;
    stRoomComments.push(c);
    if (stRoomComments.length > 120) stRoomComments = stRoomComments.slice(-120);
    renderStudioCmFeed();
    if (window.TivoAndroid && typeof window.TivoAndroid.pushFloatingCm === 'function') { try { window.TivoAndroid.pushFloatingCm(`${c.name}: ${c.text}`); } catch (_) {} }
    const chatPane = document.getElementById('stPane-chat');
    if (chatPane && !chatPane.classList.contains('active')) {
      stCmUnread++;
      const ub = document.getElementById('stCmUnreadBadge');
      if (ub) { ub.textContent = stCmUnread > 99 ? '99+' : String(stCmUnread); ub.style.display = 'inline-block'; }
    }
    if (document.getElementById('stTtsReadCmChk')?.checked && !c.isHost && 'speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(`${c.name} says ${c.text}`);
        u.lang = /[\u1000-\u109F]/.test(c.text) ? 'my-MM' : 'en-US';
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  });
  socket.on('live:room-pinned', ({ roomId, pinnedComment }) => {
    if (roomId !== currentRoomId) return;
    const pv = document.getElementById('stPinnedCmView');
    const pt = document.getElementById('stPinnedCmTxt');
    if (pv && pt) {
      if (pinnedComment && pinnedComment.text) { pv.style.display = 'flex'; pt.textContent = `📌 ${pinnedComment.name}: ${pinnedComment.text}`; }
      else pv.style.display = 'none';
    }
  });
  socket.on('live:room-comment-deleted', ({ roomId, commentId }) => {
    if (roomId !== currentRoomId) return;
    stRoomComments = stRoomComments.filter((x) => x.id !== commentId);
    renderStudioCmFeed();
  });


  // =========================================================================
  // 3-WAY OFFICIAL STUDIO LOGIN HANDLERS (TIVO SHOP / GOOGLE / EMAIL+PASSWORD)
  // =========================================================================
  let stAuthMode = 'login';
  document.getElementById('stTabEmailLogin')?.addEventListener('click', () => {
    stAuthMode = 'login';
    document.getElementById('stTabEmailLogin').className = 'adm-btn adm-btn-primary';
    document.getElementById('stTabEmailReg').className = 'adm-btn adm-btn-ghost';
    document.getElementById('stRegNameInp').style.display = 'none';
    document.getElementById('stEmailSubmitBtn').textContent = 'Email ဖြင့် Studio ဝင်မည်';
  });
  document.getElementById('stTabEmailReg')?.addEventListener('click', () => {
    stAuthMode = 'register';
    document.getElementById('stTabEmailReg').className = 'adm-btn adm-btn-primary';
    document.getElementById('stTabEmailLogin').className = 'adm-btn adm-btn-ghost';
    document.getElementById('stRegNameInp').style.display = 'block';
    document.getElementById('stEmailSubmitBtn').textContent = 'အကောင့်သစ်ဖွင့်ပြီး Studio ဝင်မည်';
  });
  document.getElementById('stEmailAuthForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('stEmailInp').value.trim();
    const password = document.getElementById('stPassInp').value;
    const name = document.getElementById('stRegNameInp').value.trim();
    const ep = stAuthMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const payload = stAuthMode === 'register' ? { name: name || email.split('@')[0], email, password } : { email, password };
    const d = await (await fetch(api(ep), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })).json();
    if (d.ok && d.token) {
      userToken = d.token;
      localStorage.setItem('tcg_auth_token', userToken);
      if (await tryEnterStudio()) showBanner('TIVO STUDIO အကောင့်ဝင်ရောက်ပြီးပါပြီ ✓');
    } else {
      showBanner(d.error || 'Email သို့မဟုတ် Password မမှန်ကန်ပါ', false);
    }
  });

  document.getElementById('stLoginTivoBtn')?.addEventListener('click', async () => {
    userToken = localStorage.getItem('tcg_auth_token') || '';
    if (userToken && (await tryEnterStudio())) {
      showBanner('TIVO SHOP အကောင့်ဖြင့် တိုက်ရိုက်ချိတ်ဆက်ပြီးပါပြီ ✓');
      return;
    }
    location.href = '/auth.html?next=' + encodeURIComponent('/studio.html');
  });

  async function exchangeGoogleIdToken(idToken) {
    const d = await (await fetch(api('/api/auth/google'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential: idToken }),
    })).json();
    if (d.ok && d.token) {
      userToken = d.token;
      localStorage.setItem('tcg_auth_token', userToken);
      if (await tryEnterStudio()) showBanner('Google (Gmail) ဖြင့် TIVO STUDIO ဝင်ရောက်ပြီးပါပြီ ✓');
    } else showBanner(d.error || 'Google ဝင်ရောက်မှု မအောင်မြင်ပါ', false);
  }
  window.__onNativeGoogleIdToken = (tok) => { if (tok) exchangeGoogleIdToken(tok); };

  document.getElementById('stLoginGoogleBtn')?.addEventListener('click', async () => {
    try {
      const boot = await (await fetch(api('/api/bootstrap'), { cache: 'no-store' })).json();
      const cid = boot.googleClientId || '';
      if (window.TivoAndroid && typeof window.TivoAndroid.nativeGoogleSignIn === 'function') {
        window.TivoAndroid.nativeGoogleSignIn(cid);
        return;
      }
      if (cid && window.google?.accounts?.id) {
        window.google.accounts.id.initialize({ client_id: cid, callback: (resp) => resp?.credential && exchangeGoogleIdToken(resp.credential) });
        const wrap = document.getElementById('stGoogleGsiBtnWrap');
        wrap.style.display = 'flex';
        wrap.innerHTML = '';
        window.google.accounts.id.renderButton(wrap, { theme: 'outline', size: 'large', width: 280 });
        window.google.accounts.id.prompt();
      } else {
        location.href = '/auth.html?next=' + encodeURIComponent('/studio.html');
      }
    } catch (_) {
      location.href = '/auth.html?next=' + encodeURIComponent('/studio.html');
    }
  });

  document.getElementById('stSignOutBtn')?.addEventListener('click', () => {
    localStorage.removeItem('tcg_auth_token');
    sessionStorage.removeItem('tivo_streamer_key');
    location.reload();
  });

  socket.on('studio:admin-warning', ({ message }) => {
    showBanner(`⚠ ADMIN သတိပေးချက်: ${message || 'Live စည်းကမ်းချက်များကို လိုက်နာပါ'}`, false);
  });

})();
