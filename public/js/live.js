(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');
  const esc = (s) => window.TCG.escapeHtml(s);

  const BLUE_TICK_SVG = `<span class="tivo-blue-tick" title="Official Verified"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-.9 3.1.9 3.1-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6.9-3.1-.9-3.1 2.8-1.6.9-3.1 3.2.3L12 2zm-1.2 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.8-1.8-1.4 1.4 3.2 3.2z"/></svg></span>`;
  const REACT_DEFS = [
    { key: 'like', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#1877F2"/><path d="M13 18.5h-2.5c-.8 0-1.5.7-1.5 1.5v8.5c0 .8.7 1.5 1.5 1.5H13V18.5zm3 0V30h8.6c1.2 0 2.2-.8 2.5-2l1.4-6.4c.3-1.4-.7-2.7-2.2-2.7h-4.7l.9-4.2c.2-1-.3-2.1-1.3-2.5-.8-.3-1.7 0-2.1.8L16 18.5z" fill="#FFF"/></svg>` },
    { key: 'love', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F33E58"/><path d="M20 30.2l-1.4-1.3C12.8 23.7 9.5 20.6 9.5 16.5c0-3.2 2.5-5.7 5.7-5.7 1.9 0 3.7.9 4.8 2.4 1.1-1.5 2.9-2.4 4.8-2.4 3.2 0 5.7 2.5 5.7 5.7 0 4.1-3.3 7.2-9.1 12.4L20 30.2z" fill="#FFF"/></svg>` },
    { key: 'haha', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><path d="M11 15l4 2-4 2M29 15l-4 2 4 2" stroke="#1E1B18" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M10.5 21.5h19c0 5.6-4.2 10-9.5 10s-9.5-4.4-9.5-10z" fill="#2A1C12"/></svg>` },
    { key: 'wow',  svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><ellipse cx="14.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="25.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="20" cy="27.2" rx="4.4" ry="5.6" fill="#2A1C12"/></svg>` },
    { key: 'sad',  svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><circle cx="14.5" cy="18.5" r="2.2" fill="#1E1B18"/><circle cx="25.5" cy="18.5" r="2.2" fill="#1E1B18"/><path d="M14.5 28c1.5-2.2 3.4-3.2 5.5-3.2s4 1 5.5 3.2" stroke="#2A1C12" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>` },
    { key: 'angry',svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#E53935"/><path d="M10.5 14.5l6.5 3M29.5 14.5l-6.5 3" stroke="#240F0A" stroke-width="2.6" stroke-linecap="round"/><circle cx="14.5" cy="20.5" r="2.2" fill="#240F0A"/><circle cx="25.5" cy="20.5" r="2.2" fill="#240F0A"/></svg>` },
  ];

  let legacyReg = null, allRooms = [], regComments = [], allHighlights = [];
  let officialFollowers = 0, isFollowingOfficial = false;
  let selRegId = new URLSearchParams(location.search).get('room') || '';
  let regMountedKey = '', liveCatFilter = 'all', hlGameFilter = 'all', curHighlight = null;
  let hls = null, viewerPc = null, viewerRoomId = '', viewerRetryTimer = null;
  let ttOpen = false, ttMovedChild = null, ttOrigParent = null;

  // Check if TIVO-STUDIO.apk is ready for direct download
  document.getElementById('userStudioGuideBtn')?.addEventListener('click', () => window.TCG.openStudioDownloadGuideModal());
  fetch(window.TCG.api('/api/studio-apk/status'), { cache: 'no-store' }).then((r) => r.json()).then((d) => {
    const btn = document.getElementById('userStudioApkBtn');
    if (btn && d?.available) {
      btn.style.display = 'inline-flex';
      btn.textContent = `📲 Studio APK${d.sizeMb ? ` (${d.sizeMb}MB)` : ''}`;
    }
  }).catch(() => {});

  function setTab(tab) {
    document.getElementById('paneRegularLive').style.display = tab === 'regular' ? 'block' : 'none';
    document.getElementById('paneHighlights').style.display = tab === 'highlights' ? 'block' : 'none';
    document.getElementById('tabRegLive').classList.toggle('active', tab === 'regular');
    document.getElementById('tabHighlights').classList.toggle('active', tab === 'highlights');
    history.replaceState(null, '', tab === 'highlights' ? '#highlights' : '#live');
  }
  document.getElementById('tabRegLive').onclick = () => setTab('regular');
  document.getElementById('tabHighlights').onclick = () => setTab('highlights');

  function embedFromUrl(url) {
    const u = String(url || '').trim();
    if (!u) return null;
    if (u.startsWith('/uploads/') || /\.(mp4|webm|mov)(\?|$)/i.test(u)) return { kind: 'video', src: u };
    if (/\.m3u8(\?|$)/i.test(u)) return { kind: 'hls', src: u };
    const ytMatch = u.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (ytMatch) return { kind: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&playsinline=1` };
    if (u.includes('facebook.com') || u.includes('fb.watch')) return { kind: 'iframe', src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=false&autoplay=true` };
    if (u.includes('tiktok.com')) {
      const vidM = u.match(/\/video\/(\d+)/);
      if (vidM) return { kind: 'iframe', src: `https://www.tiktok.com/embed/v2/${vidM[1]}` };
      return { kind: 'tiktok', url: u };
    }
    return { kind: 'iframe', src: u };
  }

  function mountEmbedPlayer(container, url) {
    if (!container) return;
    if (hls) { try { hls.destroy(); } catch (_) {} hls = null; }
    const emb = embedFromUrl(url);
    if (!emb) { container.innerHTML = ''; return; }
    if (emb.kind === 'iframe') {
      container.innerHTML = `<iframe src="${esc(emb.src)}" style="width:100%;height:100%;border:none;" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>`;
    } else if (emb.kind === 'tiktok') {
      container.innerHTML = `<div style="position:relative;width:100%;height:100%;background:#060912;"><iframe src="${esc(emb.url)}" style="width:100%;height:100%;border:none;" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe><a href="${esc(emb.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="position:absolute;bottom:12px;right:12px;z-index:4;">TikTok ဖြင့် ဖွင့်ကြည့်မည် ↗</a></div>`;
    } else if (emb.kind === 'hls') {
      container.innerHTML = `<video id="hlsLiveVid" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
      const v = document.getElementById('hlsLiveVid');
      if (window.Hls && Hls.isSupported()) { hls = new Hls(); hls.loadSource(emb.src); hls.attachMedia(v); } else v.src = emb.src;
    } else {
      container.innerHTML = `<video src="${esc(emb.src)}" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
    }
  }

  function closeViewerWebRtc() {
    clearTimeout(viewerRetryTimer);
    if (viewerRoomId) socket.emit('live:room-leave', { roomId: viewerRoomId });
    if (viewerPc) { try { viewerPc.close(); } catch (_) {} viewerPc = null; }
    viewerRoomId = '';
  }

  function updateMuteIcon(muted) {
    const off = document.getElementById('regMuteSvgOff');
    const on = document.getElementById('regMuteSvgOn');
    const btn = document.getElementById('regMuteToggleBtn');
    if (off) off.style.display = muted ? 'block' : 'none';
    if (on) on.style.display = muted ? 'none' : 'block';
    if (btn) btn.classList.toggle('is-muted', muted);
  }

  function startWebRtcWatch(roomId) {
    closeViewerWebRtc();
    viewerRoomId = roomId; window._tivoActiveViewerRoomId = roomId;
    const container = document.getElementById('regPlayerContainer');
    const connOv = document.getElementById('regConnectingOverlay');
    const corner = document.getElementById('regCornerControls');
    container.innerHTML = `<video id="regWebRtcVideo" autoplay muted playsinline style="width:100%;height:100%;object-fit:contain;background:#000;"></video>`;
    const vid = document.getElementById('regWebRtcVideo');
    if (connOv) connOv.style.display = 'flex';
    if (corner) corner.style.display = 'flex';
    updateMuteIcon(true);

    document.getElementById('regMuteToggleBtn').onclick = () => { vid.muted = !vid.muted; vid.play().catch(() => {}); updateMuteIcon(vid.muted); };
    document.getElementById('regFsToggleBtn').onclick = () => {
      const st = document.getElementById('regVideoStage');
      if (!document.fullscreenElement) (st.requestFullscreen || vid.webkitEnterFullscreen || (() => {})).call(st.requestFullscreen ? st : vid);
      else document.exitFullscreen?.();
    };
    vid.onplaying = () => { if (connOv) connOv.style.display = 'none'; };
    const syncVideoAspect = () => {
      const st = document.getElementById('regVideoStage');
      if (!st || !vid.videoWidth || !vid.videoHeight) return;
      st.classList.toggle('is-portrait', vid.videoHeight > vid.videoWidth);
    };
    vid.onloadedmetadata = syncVideoAspect;
    vid.onresize = syncVideoAspect;
    vid.onloadeddata = () => { if (connOv) connOv.style.display = 'none'; syncVideoAspect(); };
    socket.emit('live:room-join', { roomId });
    viewerRetryTimer = setTimeout(() => { if (viewerRoomId === roomId && (!vid.srcObject || vid.readyState < 2)) socket.emit('live:room-join', { roomId }); }, 3500);
  }

  socket.on('live:webrtc-host-ready', ({ roomId }) => { if (roomId && roomId === viewerRoomId) socket.emit('live:room-join', { roomId }); });
  socket.on('live:webrtc-signal', async ({ fromSocketId, roomId, signal }) => {
    if (!roomId || roomId !== viewerRoomId || !signal) return;
    try {
      if (signal.sdp && signal.sdp.type === 'offer') {
        if (viewerPc) { try { viewerPc.close(); } catch (_) {} }
        viewerPc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
        viewerPc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: fromSocketId, roomId, signal: { candidate: ev.candidate } }); };
        viewerPc.ontrack = (ev) => {
          const vid = document.getElementById('regWebRtcVideo');
          if (vid && ev.streams && ev.streams[0]) {
            vid.srcObject = ev.streams[0]; vid.play().catch(() => {});
            const connOv = document.getElementById('regConnectingOverlay');
            if (connOv) connOv.style.display = 'none';
          }
        };
        await viewerPc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const answer = await viewerPc.createAnswer();
        await viewerPc.setLocalDescription(answer);
        socket.emit('live:webrtc-signal', { targetSocketId: fromSocketId, roomId, signal: { sdp: viewerPc.localDescription } });
      } else if (signal.candidate && viewerPc) {
        await viewerPc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch (_) {}
  });

  // STRICT REGULAR LIVE LIST ONLY (Tournament Live belongs exclusively in /arena.html!)
  function getRegularChannels() {
    const list = [];
    (allRooms || []).filter((r) => {
      if (!r.isLive) return false;
      if (liveCatFilter === 'tournament') return r.kind === 'tournament';
      if (liveCatFilter === 'all') return true;
      const hay = `${r.category || ''} ${r.game || ''} ${r.title || ''}`.toLowerCase();
      return hay.includes(liveCatFilter);
    }).forEach((r) => {
      list.push({
        id: r.id, isRoom: true, webrtcActive: Boolean(r.webrtcActive),
        title: r.title, description: r.description || r.game || 'Live Stream',
        platform: (r.activePlatform || 'HD').toUpperCase(),
        url: r.streamUrl || r.youtubeUrl || r.facebookUrl || r.tiktokUrl || '',
        channelKey: r.channelKey || 'tivo-official', channelName: r.channelName || 'TIVO SHOP Official',
        channelAvatar: r.channelAvatar || '/assets/images/tivo-logo.png?v=430',
        isVerified: Boolean(r.isOfficial || r.isVerified), isStudioVerified: Boolean(r.isOfficial || r.isStudioVerified), isUserVerified: Boolean(r.isUserVerified),
        followersCount: r.followersCount ?? officialFollowers, isFollowing: Boolean(r.isFollowing),
        viewers: r.viewers || 1, likes: r.likes || 0, comments: r.comments || [],
        pinnedComment: r.pinnedComment || null, onScreenTexts: r.onScreenTexts || [],
      });
    });
    if (legacyReg && legacyReg.isLive) {
      const url = (legacyReg.activePlatform === 'youtube' && legacyReg.youtubeUrl) || (legacyReg.activePlatform === 'facebook' && legacyReg.facebookUrl) || (legacyReg.activePlatform === 'tiktok' && legacyReg.tiktokUrl) || legacyReg.youtubeUrl || legacyReg.facebookUrl || legacyReg.tiktokUrl || '';
      if (url) {
        list.push({
          id: 'legacy-regular', isRoom: false, webrtcActive: false, title: legacyReg.title || 'TIVO Live', description: legacyReg.description || 'Official Live Stream',
          platform: (legacyReg.activePlatform || 'YOUTUBE').toUpperCase(), url,
          channelKey: 'tivo-official', channelName: 'TIVO SHOP Official', channelAvatar: '/assets/images/tivo-logo.png?v=430', isVerified: true,
          followersCount: officialFollowers, isFollowing: isFollowingOfficial,
          viewers: legacyReg.viewers || 1, likes: legacyReg.likes || 0, comments: regComments, pinnedComment: null, onScreenTexts: [],
        });
      }
    }
    return list;
  }

  function renderChatList(list) {
    const box = document.getElementById('regChatMessages');
    if (!box) return;
    const rows = (list || []).slice(-100);
    box.innerHTML = rows.map((c) => {
      const blue = window.TCG.getBadgeHtml({ isOfficial: c.isOfficial, studioVerified: c.isStudioVerified, userVerified: c.isUserVerified || c.isVerified });
      const roleTag = c.isOfficial ? '<span class="yt-cm-badge official">Official</span>' : (c.isHost ? '<span class="yt-cm-badge host">Host</span>' : '');
      return `<div class="yt-cm-row ${c.isOfficial ? 'is-official' : c.isHost ? 'is-host' : ''}">
        <img src="${esc(c.avatar || '/assets/images/tivo-logo.png?v=430')}" class="yt-cm-av" onerror="this.src='/assets/images/tivo-logo.png?v=430'" alt="" />
        <div class="yt-cm-content"><span class="yt-cm-name">${esc(c.name)}</span>${blue}${roleTag}<span class="yt-cm-text">${esc(c.text)}</span></div>
      </div>`;
    }).join('') || '<div class="yt-cm-empty">Live Chat တွင် ပထမဆုံး မှတ်ချက် ရေးလိုက်ပါ...</div>';
    box.scrollTop = box.scrollHeight;

    if (ttOpen) {
      const ttBox = document.getElementById('ttChatStream');
      if (ttBox) {
        ttBox.innerHTML = rows.slice(-14).map((c) => `
          <div class="tt-cm-bubble">
            <img src="${esc(c.avatar || '/assets/images/tivo-logo.png?v=430')}" onerror="this.src='/assets/images/tivo-logo.png?v=430'" alt="" />
            <span><strong>${esc(c.name)}</strong>${c.isOfficial || c.isVerified ? ' ✓' : c.isHost ? ' ★' : ''}: ${esc(c.text)}</span>
          </div>`).join('');
        ttBox.scrollTop = ttBox.scrollHeight;
      }
    }
  }

  function renderPinned(pinned) {
    const el = document.getElementById('regPinnedCmBar');
    if (!el) return;
    if (!pinned || !pinned.text) { el.style.display = 'none'; el.innerHTML = ''; }
    else { el.style.display = 'flex'; el.innerHTML = `<span class="yt-pin-ico">📌</span><div style="min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>${esc(pinned.name)}:</strong> ${esc(pinned.text)}</div>`; }
    const ttPin = document.getElementById('ttPinnedBanner');
    if (ttPin && ttOpen) { ttPin.style.display = pinned?.text ? 'block' : 'none'; ttPin.textContent = pinned?.text ? `📌 ${pinned.name}: ${pinned.text}` : ''; }
  }

  function bindFollowButton(btnEl, cntEl, ch) {
    if (!btnEl) return;
    btnEl.textContent = ch.isFollowing ? 'စာရင်းသွင်းပြီး ✓' : 'စာရင်းသွင်းရန်';
    btnEl.className = `btn ${ch.isFollowing ? 'btn-ghost' : 'btn-primary'} btn-sm`;
    btnEl.onclick = async () => {
      const d = await (await fetch(window.TCG.api('/api/live/follow'), {
        method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ channelKey: ch.channelKey || 'tivo-official' }),
      })).json();
      if (d.ok) {
        ch.isFollowing = d.following; ch.followersCount = d.count;
        if (cntEl) cntEl.textContent = String(d.count);
        btnEl.textContent = d.following ? 'စာရင်းသွင်းပြီး ✓' : 'စာရင်းသွင်းရန်';
        btnEl.className = `btn ${d.following ? 'btn-ghost' : 'btn-primary'} btn-sm`;
        window.TCG.showToast(d.following ? `${ch.channelName} ကို စာရင်းသွင်းပြီးပါပြီ ✓` : 'စာရင်းသွင်းမှု ပယ်ဖျက်ပြီးပါပြီ');
      }
    };
  }

  function renderRegularTab() {
    const list = getRegularChannels();
    document.getElementById('regTabLiveDot').style.display = list.length ? 'inline-block' : 'none';
    const strip = document.getElementById('regRoomStrip');
    const offCard = document.getElementById('regOfflineCard');
    const actWrap = document.getElementById('regActiveWrap');

    if (!list.length) {
      closeViewerWebRtc();
      strip.style.display = 'none'; offCard.style.display = 'block'; actWrap.style.display = 'none';
      regMountedKey = '';
      return;
    }
    offCard.style.display = 'none'; actWrap.style.display = 'grid';
    if (!selRegId || !list.some((x) => x.id === selRegId)) selRegId = list[0].id;

    strip.style.display = list.length > 1 ? 'flex' : 'none';
    if (list.length > 1) {
      strip.innerHTML = list.map((r) => `
        <button type="button" class="ml-room-chip ${r.id === selRegId ? 'active' : ''}" data-id="${esc(r.id)}">
          <span class="live-pulse-dot" style="background:#EF4444;"></span>
          <span class="ml-room-txt"><strong>${esc(r.title)}</strong><small>${esc(r.channelName)} • ${esc(r.platform)}</small></span>
        </button>`).join('');
      strip.querySelectorAll('.ml-room-chip').forEach((b) => { b.onclick = () => { selRegId = b.dataset.id; regMountedKey = ''; renderRegularTab(); }; });
    }

    const ch = list.find((x) => x.id === selRegId) || list[0];
    document.getElementById('regPlatformBadge').textContent = ch.webrtcActive ? 'STUDIO HD' : ch.platform;
    document.getElementById('regViewerCount').textContent = String(ch.viewers);
    document.getElementById('regViewersInline').textContent = String(ch.viewers);
    document.getElementById('regChatWatching').textContent = String(ch.viewers);
    document.getElementById('regLiveTitle').textContent = ch.title;
    document.getElementById('regLiveDesc').textContent = ch.description;
    document.getElementById('regChannelAvatar').src = ch.channelAvatar;
    document.getElementById('regChannelName').textContent = ch.channelName;
    document.getElementById('regBlueTickSlot').innerHTML = window.TCG.getBadgeHtml({ isOfficial: ch.isStudioVerified, studioVerified: ch.isStudioVerified, userVerified: ch.isUserVerified || ch.isVerified });
    document.getElementById('regFollowersCount').textContent = String(ch.followersCount);
    document.getElementById('regLikeCount').textContent = String(ch.likes);
    bindFollowButton(document.getElementById('regFollowBtn'), document.getElementById('regFollowersCount'), ch);

    // Below-video custom texts/tickers
    const texts = (ch.onScreenTexts || []).filter((x) => x && x.active !== false && String(x.text || '').trim());
    const promos = texts.filter((x) => x.position !== 'bottom_ticker');
    const ticks = texts.filter((x) => x.position === 'bottom_ticker');
    const pEl = document.getElementById('regBelowPromoBar'), tEl = document.getElementById('regBelowTicker'), tIn = document.getElementById('regBelowTickerInner');
    pEl.style.display = promos.length ? 'block' : 'none';
    if (promos.length) { pEl.style.borderLeftColor = promos[0].color || '#38BDF8'; pEl.textContent = promos.map((x) => x.text).join(' • '); }
    tEl.style.display = ticks.length ? 'block' : 'none';
    if (ticks.length) { tEl.style.borderColor = ticks[0].color || '#38BDF8'; tIn.textContent = ticks.map((x) => `★  ${x.text}`).join('        '); }

    const desiredKey = ch.webrtcActive ? `webrtc:${ch.id}` : `ext:${ch.url}`;
    if (regMountedKey !== desiredKey) {
      regMountedKey = desiredKey;
      if (ch.webrtcActive) startWebRtcWatch(ch.id);
      else {
        closeViewerWebRtc();
        document.getElementById('regConnectingOverlay').style.display = 'none';
        document.getElementById('regCornerControls').style.display = 'none';
        if (ch.isRoom) socket.emit('live:room-join', { roomId: ch.id });
        mountEmbedPlayer(document.getElementById('regPlayerContainer'), ch.url);
      }
    }

    const dock = document.getElementById('regReactDock');
    if (dock && !dock.dataset.bound) {
      dock.dataset.bound = '1';
      dock.innerHTML = REACT_DEFS.map((r) => `<button type="button" class="fb-dock-item" data-rk="${r.key}">${r.svg}</button>`).join('');
      dock.querySelectorAll('.fb-dock-item').forEach((b) => {
        b.onclick = () => {
          const cur = getRegularChannels().find((x) => x.id === selRegId);
          if (!cur) return;
          if (cur.isRoom) socket.emit('live:room-react', { roomId: cur.id, token: window.TCG.getToken(), type: b.dataset.rk });
          else socket.emit('live:react', { channel: 'regular', token: window.TCG.getToken(), type: b.dataset.rk });
        };
      });
    }
    document.getElementById('regLikeBtn').onclick = () => {
      if (ch.isRoom) socket.emit('live:room-react', { roomId: ch.id, token: window.TCG.getToken(), type: 'like' });
      else socket.emit('live:react', { channel: 'regular', token: window.TCG.getToken(), type: 'like' });
    };
    document.getElementById('regShareBtn').onclick = () => window.TCG.openShareSheet({ title: ch.title, url: `${location.origin}/live.html?room=${ch.id}` });
    document.getElementById('regAskAiBtn').onclick = () => document.getElementById('tivoAiFab')?.click();
    document.getElementById('regReportStreamBtn').onclick = async () => {
      const reason = await window.TCG.promptDialog({ title: 'Live တိုင်ကြားရန်', message: 'အကြောင်းအရာ ရေးပါ:', placeholder: 'အကြောင်းအရာ...' });
      if (!reason) return;
      await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ channel: ch.id, reason }) });
      window.TCG.showToast('တိုင်ကြားချက် ပေးပို့ပြီးပါပြီ');
    };
    renderPinned(ch.pinnedComment);
    renderChatList(ch.comments);
  }

  document.getElementById('regChatForm').onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById('regChatInput');
    const text = inp.value.trim(); if (!text) return;
    inp.value = '';
    const ch = getRegularChannels().find((x) => x.id === selRegId);
    if (!ch) return;
    if (ch.isRoom) socket.emit('live:room-comment', { roomId: ch.id, token: window.TCG.getToken(), text });
    else socket.emit('live:comment', { channel: 'regular', token: window.TCG.getToken(), text });
  };

  document.querySelectorAll('#globalLiveCatChips [data-lcat]').forEach((btn) => {
    btn.onclick = () => {
      liveCatFilter = btn.dataset.lcat;
      document.querySelectorAll('#globalLiveCatChips [data-lcat]').forEach((b) => b.classList.toggle('active', b === btn));
      regMountedKey = ''; renderRegularTab();
    };
  });

  // TikTok Full-Screen Immersive Live Overlay
  document.getElementById('regTikTokViewBtn').onclick = () => {
    const ch = getRegularChannels().find((x) => x.id === selRegId);
    if (!ch) return;
    ttOpen = true;
    const srcWrap = document.getElementById('regPlayerContainer');
    const host = document.getElementById('ttVideoHost');
    if (srcWrap && srcWrap.firstElementChild) { ttOrigParent = srcWrap; ttMovedChild = srcWrap.firstElementChild; host.innerHTML = ''; host.appendChild(ttMovedChild); }
    document.getElementById('ttHostAvatar').src = ch.channelAvatar;
    document.getElementById('ttHostName').textContent = ch.channelName + (ch.isVerified ? ' ✓' : '');
    document.getElementById('ttHostSub').textContent = ch.title;
    document.getElementById('ttViewersCnt').textContent = String(ch.viewers);
    document.getElementById('ttLikeCnt').textContent = String(ch.likes);
    bindFollowButton(document.getElementById('ttFollowBtn'), null, ch);
    renderPinned(ch.pinnedComment); renderChatList(ch.comments);
    document.getElementById('tiktokLiveOverlay').style.display = 'flex';
    document.body.style.overflow = 'hidden';
  };
  document.getElementById('ttCloseBtn').onclick = () => {
    if (ttMovedChild && ttOrigParent) { ttOrigParent.innerHTML = ''; ttOrigParent.appendChild(ttMovedChild); }
    ttMovedChild = null; ttOrigParent = null; ttOpen = false;
    document.getElementById('tiktokLiveOverlay').style.display = 'none';
    document.body.style.overflow = '';
  };
  document.getElementById('ttLikeBtn').onclick = () => {
    if (selRegId && !selRegId.startsWith('legacy-')) socket.emit('live:room-react', { roomId: selRegId, token: window.TCG.getToken(), type: 'love' });
    else socket.emit('live:react', { channel: 'regular', token: window.TCG.getToken(), type: 'love' });
  };
  document.getElementById('ttGiftReactBtn').onclick = () => {
    if (selRegId && !selRegId.startsWith('legacy-')) socket.emit('live:room-react', { roomId: selRegId, token: window.TCG.getToken(), type: 'wow' });
    window.TIVO_MOTION?.clashBurst?.(window.innerWidth * 0.78, window.innerHeight * 0.6);
  };
  document.getElementById('ttMuteBtn').onclick = () => {
    const vid = document.querySelector('#ttVideoHost video');
    if (vid) { vid.muted = !vid.muted; vid.play().catch(() => {}); document.querySelector('#ttMuteBtn span').textContent = vid.muted ? '🔇' : '🔊'; }
  };
  document.getElementById('ttShareBtn').onclick = () => window.TCG.openShareSheet({ title: document.getElementById('ttHostSub').textContent, url: location.href });
  document.getElementById('ttChatForm').onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById('ttChatInput');
    const text = inp.value.trim(); if (!text) return;
    inp.value = '';
    const ch = getRegularChannels().find((x) => x.id === selRegId);
    if (!ch) return;
    if (ch.isRoom) socket.emit('live:room-comment', { roomId: ch.id, token: window.TCG.getToken(), text });
    else socket.emit('live:comment', { channel: 'regular', token: window.TCG.getToken(), text });
  };

  // Highlights Tab
  function openHighlight(hl) {
    if (!hl) return;
    curHighlight = hl;
    document.getElementById('ytWatchWrap').style.display = 'grid';
    document.getElementById('hlPlayerTitle').textContent = hl.title;
    document.getElementById('hlPlayerMeta').textContent = `${hl.game || 'Esports'} • ${Number(hl.views || 0).toLocaleString()} views${hl.duration ? ` • ${hl.duration}` : ''}`;
    document.getElementById('hlPlayerSummary').textContent = hl.summary || '';
    document.getElementById('hlLikeCnt').textContent = String(hl.likes || 0);
    mountEmbedPlayer(document.getElementById('hlPlayerStage'), hl.videoUrl);
    fetch(window.TCG.api(`/api/highlights/${hl.id}/view`), { method: 'POST' }).catch(() => {});
    document.getElementById('hlUpNextList').innerHTML = allHighlights.filter((x) => x.id !== hl.id).slice(0, 8).map((x) => `
      <button type="button" class="yt-upnext-card" data-hlid="${esc(x.id)}" style="display:flex;gap:8px;align-items:center;text-align:left;background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:7px;cursor:pointer;color:var(--text-primary);">
        <img src="${esc(x.thumbnail || '/assets/images/tivo-logo.png?v=430')}" style="width:92px;height:54px;border-radius:7px;object-fit:cover;flex-shrink:0;" alt="" />
        <div style="min-width:0;"><strong style="font-size:12.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(x.title)}</strong><span style="font-size:11px;color:var(--text-secondary);">${esc(x.game || '')}</span></div>
      </button>`).join('');
    document.querySelectorAll('#hlUpNextList [data-hlid]').forEach((b) => { b.onclick = () => openHighlight(allHighlights.find((x) => x.id === b.dataset.hlid)); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.getElementById('closeHlPlayerBtn').onclick = () => { document.getElementById('ytWatchWrap').style.display = 'none'; document.getElementById('hlPlayerStage').innerHTML = ''; };
  document.getElementById('hlLikeBtn').onclick = async () => {
    if (!curHighlight) return;
    const d = await (await fetch(window.TCG.api(`/api/highlights/${curHighlight.id}/like`), { method: 'POST', headers: window.TCG.authHeaders() })).json();
    if (d.ok) document.getElementById('hlLikeCnt').textContent = String(d.likes);
  };
  document.getElementById('hlPlayerShareBtn').onclick = () => curHighlight && window.TCG.openShareSheet({ title: curHighlight.title, url: `${location.origin}/live.html#highlights` });

  function renderHighlights() {
    const q = String(document.getElementById('liveHlSearch')?.value || '').trim().toLowerCase();
    const list = (allHighlights || []).filter((h) => (hlGameFilter === 'all' || String(h.game || '').toLowerCase().includes(hlGameFilter)) && (!q || String(h.title || '').toLowerCase().includes(q) || String(h.game || '').toLowerCase().includes(q)));
    document.getElementById('liveHighlightsGrid').innerHTML = list.map((h) => `
      <article class="yt-card" data-hlid="${esc(h.id)}" style="cursor:pointer;">
        <div class="yt-thumb-wrap"><img src="${esc(h.thumbnail || '/assets/images/tivo-logo.png?v=430')}" alt="" />${h.duration ? `<span class="yt-dur-badge">${esc(h.duration)}</span>` : ''}</div>
        <div class="yt-meta"><strong>${esc(h.title)}</strong><span>${esc(h.game || 'Esports')} • ${Number(h.views || 0).toLocaleString()} views</span></div>
      </article>`).join('') || '<div style="grid-column:1/-1;text-align:center;color:var(--text-secondary);padding:24px;font-size:13px;">Highlight ဗီဒီယို မရှိသေးပါ။</div>';
    document.querySelectorAll('#liveHighlightsGrid [data-hlid]').forEach((el) => { el.onclick = () => openHighlight(allHighlights.find((x) => x.id === el.dataset.hlid)); });
  }
  document.getElementById('liveHlSearch').oninput = renderHighlights;
  document.querySelectorAll('#hlGameChips [data-hl-game]').forEach((b) => {
    b.onclick = () => { hlGameFilter = b.dataset.hlGame; document.querySelectorAll('#hlGameChips [data-hl-game]').forEach((x) => x.classList.toggle('active', x === b)); renderHighlights(); };
  });

  // Initial Load & Socket Sync
  const applyStudioBar = (sc) => {
    const bar = document.getElementById('userGoLiveBar');
    const sub = document.getElementById('userGoLiveSub');
    const btn = document.getElementById('userOpenStudioBtn');
    if (!bar || !sc) return;
    if (sc.accessMode === 'closed' || sc.isBannedFromLive) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    if (sc.accessMode === 'approval') { sub.textContent = 'Admin ခွင့်ပြုချက်ဖြင့် Official Studio မှ လွှင့်နိုင်သည်'; btn.textContent = '🔴 Live တောင်းဆို'; }
    else if (sc.accessMode === 'key_only') { sub.textContent = 'Admin ခွင့်ပြု Streamer Key ဖြင့် Studio ဝင်လွှင့်နိုင်သည်'; btn.textContent = '🎬 Studio ဝင်မည်'; }
    else { sub.textContent = 'YouTube / TikTok လို တိုက်ရိုက် Live လွှင့်ပြီး ဂိမ်းဆော့နိုင်သည်'; btn.textContent = '🔴 Live လွှင့်မည်'; }
  };

  try {
    const [stRes, rmRes] = await Promise.all([
      fetch(window.TCG.api('/api/live/state'), { headers: window.TCG.authHeaders(), cache: 'no-store' }).then((r) => r.json()),
      fetch(window.TCG.api('/api/live/rooms'), { headers: window.TCG.authHeaders(), cache: 'no-store' }).then((r) => r.json()),
    ]);
    if (stRes?.ok) { legacyReg = stRes.regularLive || null; regComments = stRes.regularComments || []; allHighlights = stRes.highlights || []; }
    if (rmRes?.ok) { allRooms = rmRes.rooms || []; officialFollowers = rmRes.officialFollowersCount || 0; isFollowingOfficial = Boolean(rmRes.isFollowingOfficial); applyStudioBar(rmRes.studioConfig); }
    renderRegularTab(); renderHighlights();
    setTab(location.hash === '#highlights' ? 'highlights' : 'regular');
  } catch (_) {}

  socket.on('live:rooms-updated', (p) => { allRooms = p?.rooms || []; if (p?.studioConfig) applyStudioBar(p.studioConfig); renderRegularTab(); });
  socket.on('regular-live:updated', (rl) => { legacyReg = rl; renderRegularTab(); });
  socket.on('live:room-ended', ({ roomId }) => { allRooms = allRooms.filter((r) => r.id !== roomId); if (viewerRoomId === roomId) closeViewerWebRtc(); renderRegularTab(); });
  socket.on('live:room-viewers', ({ roomId, viewers }) => {
    const rm = allRooms.find((r) => r.id === roomId); if (rm) rm.viewers = viewers;
    if (selRegId === roomId) {
      document.getElementById('regViewerCount').textContent = String(viewers);
      document.getElementById('regViewersInline').textContent = String(viewers);
      document.getElementById('regChatWatching').textContent = String(viewers);
      if (ttOpen) document.getElementById('ttViewersCnt').textContent = String(viewers);
    }
  });
  socket.on('live:room-reactions', ({ roomId, likes }) => {
    const rm = allRooms.find((r) => r.id === roomId); if (rm) rm.likes = likes;
    if (selRegId === roomId) { document.getElementById('regLikeCount').textContent = String(likes); if (ttOpen) document.getElementById('ttLikeCnt').textContent = String(likes); }
  });
  socket.on('live:room-new-comment', (c) => {
    const rm = allRooms.find((r) => r.id === c.roomId);
    if (rm) { rm.comments = rm.comments || []; rm.comments.push(c); if (selRegId === c.roomId) renderChatList(rm.comments); }
  });
  socket.on('live:new-comment', (c) => { if (c.channel === 'regular') { regComments.push(c); if (selRegId === 'legacy-regular') renderChatList(regComments); } });
  socket.on('live:room-pinned', ({ roomId, pinnedComment }) => { const rm = allRooms.find((r) => r.id === roomId); if (rm) rm.pinnedComment = pinnedComment || null; if (selRegId === roomId) renderPinned(pinnedComment); });
  socket.on('live:room-comment-deleted', ({ roomId, commentId, pinnedComment }) => {
    const rm = allRooms.find((r) => r.id === roomId);
    if (rm) { rm.comments = (rm.comments || []).filter((c) => c.id !== commentId); rm.pinnedComment = pinnedComment || null; if (selRegId === roomId) { renderChatList(rm.comments); renderPinned(pinnedComment); } }
  });
  socket.on('highlights:updated', (item) => { if (item) { allHighlights.unshift(item); renderHighlights(); } });
})();

// v44.0 Official Live Moderation Kick/Ban Listener & Viewer Report Button
(function(){
  const sk = typeof io === 'function' ? io() : null;
  sk?.on('live:viewer-kicked', (p) => {
    const me = window.TCG?.getUser?.();
    if (me && p?.targetUserId === me.userId) {
      window.TCG?.showToast?.(p.reason || 'Host မှ Live ခန်းမှ ထုတ်လိုက်ပါသည်', false);
      setTimeout(() => { location.href = '/'; }, 1600);
    }
  });
  document.getElementById('regReportBtn')?.addEventListener('click', async () => {
    const title = document.getElementById('regLiveTitle')?.textContent || 'Live Room';
    const reason = prompt('တိုင်ကြားရသည့် အကြောင်းအရင်း ရေးပါ (ဥပမာ- စည်းကမ်းချိုးဖောက်မှု / မသင့်တော်သောအကြောင်းအရာ):', 'စည်းကမ်းချိုးဖောက်မှု');
    if (!reason || !reason.trim()) return;
    try {
      const d = await (await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...window.TCG.authHeaders() }, body: JSON.stringify({ roomTitle: title, reason: reason.trim() }) })).json();
      window.TCG?.showToast?.(d.ok ? 'တိုင်ကြားမှုကို Admin ထံ ပေးပို့ပြီးပါပြီ' : (d.error || 'Error'), d.ok);
    } catch (_) {}
  });
})();

// =========================================================================
// v45.0 LIVE GIFTS, HEART BURST, GIFT ALERT OVERLAY & GO-LIVE FOLLOWER NOTI
// =========================================================================
(function () {
  const sk = typeof io === 'function' ? io() : null;
  let giftCatalog = [
    { id: 'heart_free', name: 'Heart Burst', label: 'အသဲစတစ်ကာ (Free)', priceMmk: 0, color: '#FB7185' },
    { id: 'rose', name: 'Rose', label: 'နှင်းဆီပန်း (100 MMK)', priceMmk: 100, color: '#F43F5E' },
    { id: 'fire_heart', name: 'Fire Heart', label: 'မီးတောက်အသဲ (500 MMK)', priceMmk: 500, color: '#F97316' },
    { id: 'diamond_star', name: 'Diamond Star', label: 'စိန်ကြယ်စင် (2,000 MMK)', priceMmk: 2000, color: '#38BDF8' },
    { id: 'golden_crown', name: 'Golden Crown', label: 'ရွှေသရဖူ (5,000 MMK)', priceMmk: 5000, color: '#FACC15' },
    { id: 'dragon_trophy', name: 'Dragon Trophy', label: 'နဂါးဆုဖလား (10,000 MMK)', priceMmk: 10000, color: '#A855F7' },
  ];
  let selGiftId = 'heart_free';

  function spawnHeartParticles(color = '#FB7185', count = 7) {
    const layer = document.getElementById('regFloatingLayer');
    if (!layer) return;
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('span');
      sp.textContent = '♥';
      sp.style.cssText = `position:absolute;bottom:16px;right:${16 + Math.random() * 52}px;font-size:${18 + Math.random() * 14}px;color:${color};pointer-events:none;transition:transform 1.6s ease-out,opacity 1.6s ease-out;z-index:22;`;
      layer.appendChild(sp);
      requestAnimationFrame(() => { sp.style.transform = `translate(${(Math.random() - 0.5) * 60}px, -${140 + Math.random() * 110}px) scale(1.2)`; sp.style.opacity = '0'; });
      setTimeout(() => sp.remove(), 1700);
    }
  }

  function showViewerGiftAlert(g) {
    const stage = document.getElementById('regVideoStage');
    if (!stage || !g) return;
    stage.querySelector('.live-gift-banner')?.remove();
    const div = document.createElement('div');
    div.className = 'live-gift-banner';
    div.style.borderColor = g.color || '#FACC15';
    div.innerHTML = `<img src="${window.TCG.escapeHtml(g.senderAvatar || '/assets/images/tivo-logo.png?v=450')}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:2px solid ${g.color || '#FACC15'};flex-shrink:0;" alt="" /><div style="min-width:0;flex:1;"><div style="font-size:13px;font-weight:900;">${window.TCG.escapeHtml(g.senderName)} <span style="color:${g.color || '#FACC15'};">→ ${window.TCG.escapeHtml(g.giftName)}</span></div>${g.message ? `<div style="font-size:12px;color:#E2E8F0;margin-top:2px;">${window.TCG.escapeHtml(g.message)}</div>` : ''}</div>${g.amountMmk > 0 ? `<span style="padding:3px 8px;border-radius:999px;background:rgba(250,204,21,0.2);color:#FDE047;font-size:11px;font-weight:900;">${Number(g.amountMmk).toLocaleString()} K</span>` : ''}`;
    stage.appendChild(div);
    spawnHeartParticles(g.color || '#FACC15', 10);
    setTimeout(() => div.remove(), 5500);
  }

  function renderGiftGrid() {
    const grid = document.getElementById('regGiftGrid'); if (!grid) return;
    grid.innerHTML = giftCatalog.map((g) => `<button type="button" class="live-gift-tile ${g.id === selGiftId ? 'active' : ''}" data-gid="${g.id}"><div style="font-size:20px;color:${g.color};font-weight:900;">${g.priceMmk === 0 ? '♥' : '★'}</div><strong style="font-size:12.5px;display:block;margin-top:3px;">${window.TCG.escapeHtml(g.name)}</strong><span style="font-size:11px;color:var(--text-secondary);">${g.priceMmk === 0 ? 'Free' : Number(g.priceMmk).toLocaleString() + ' MMK'}</span></button>`).join('');
    grid.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selGiftId = b.dataset.gid; renderGiftGrid(); }; });
  }

  document.getElementById('regHeartBurstBtn')?.addEventListener('click', () => {
    spawnHeartParticles('#FB7185', 8);
    document.getElementById('regLikeBtn')?.click();
  });
  document.getElementById('regOpenGiftBtn')?.addEventListener('click', async () => {
    if (!window.TCG?.getToken?.()) return window.TCG?.showToast?.('လက်ဆောင်ပေးရန် TIVO SHOP အကောင့် အရင်ဝင်ပါ', false);
    const m = document.getElementById('regLiveGiftModal'); if (!m) return;
    const u = window.TCG.getUser?.();
    const bl = document.getElementById('regGiftBalLbl');
    if (bl && u) bl.textContent = `TIVO Wallet လက်ကျန်: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK`;
    renderGiftGrid();
    m.style.display = 'flex';
  });
  document.getElementById('regCloseGiftBtn')?.addEventListener('click', () => { const m = document.getElementById('regLiveGiftModal'); if (m) m.style.display = 'none'; });
  document.getElementById('regSendGiftConfirmBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('regSendGiftConfirmBtn');
    const msg = document.getElementById('regGiftMsgInp')?.value.trim() || '';
    const activeChip = document.querySelector('#regRoomStrip .ml-room-chip.active');
    const roomId = activeChip?.dataset?.rid || window._tivoActiveViewerRoomId || '';
    if (!roomId) return window.TCG?.showToast?.('လက်ရှိ Live ခန်း မတွေ့ပါ', false);
    btn.disabled = true;
    try {
      const d = await (await fetch(window.TCG.api('/api/live/gift'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...window.TCG.authHeaders() }, body: JSON.stringify({ roomId, giftId: selGiftId, message: msg }) })).json();
      if (d.ok) {
        document.getElementById('regGiftMsgInp').value = '';
        document.getElementById('regLiveGiftModal').style.display = 'none';
        window.TCG?.showToast?.('လက်ဆောင် ပေးပို့ပြီးပါပြီ!');
      } else window.TCG?.showToast?.(d.error || 'ပေးပို့မရပါ', false);
    } finally { btn.disabled = false; }
  });

  sk?.on('live:room-gift', showViewerGiftAlert);
  sk?.on('live:channel-started', (p) => {
    const me = window.TCG?.getUser?.();
    if (me && Array.isArray(p?.followerUserIds) && p.followerUserIds.includes(me.userId)) {
      window.TCG?.showAppNotificationBanner?.({ title: `${p.channelName || 'Creator'} Live စတင်နေပါပြီ`, body: p.title || 'ကြည့်ရှုရန် နှိပ်ပါ', url: '/live.html' });
    }
  });
})();
