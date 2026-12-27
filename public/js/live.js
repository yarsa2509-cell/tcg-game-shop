(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  const esc = (s) => window.TCG.escapeHtml(s);
  const REACT_DEFS = [
    { key: 'like', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#1877F2"/><path d="M13 18.5h-2.5c-.8 0-1.5.7-1.5 1.5v8.5c0 .8.7 1.5 1.5 1.5H13V18.5zm3 0V30h8.6c1.2 0 2.2-.8 2.5-2l1.4-6.4c.3-1.4-.7-2.7-2.2-2.7h-4.7l.9-4.2c.2-1-.3-2.1-1.3-2.5-.8-.3-1.7 0-2.1.8L16 18.5z" fill="#FFF"/></svg>` },
    { key: 'love', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F33E58"/><path d="M20 30.2l-1.4-1.3C12.8 23.7 9.5 20.6 9.5 16.5c0-3.2 2.5-5.7 5.7-5.7 1.9 0 3.7.9 4.8 2.4 1.1-1.5 2.9-2.4 4.8-2.4 3.2 0 5.7 2.5 5.7 5.7 0 4.1-3.3 7.2-9.1 12.4L20 30.2z" fill="#FFF"/></svg>` },
    { key: 'haha', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><path d="M11 15l4 2-4 2M29 15l-4 2 4 2" stroke="#1E1B18" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M10.5 21.5h19c0 5.6-4.2 10-9.5 10s-9.5-4.4-9.5-10z" fill="#2A1C12"/></svg>` },
    { key: 'wow',  svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><ellipse cx="14.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="25.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="20" cy="27.2" rx="4.4" ry="5.6" fill="#2A1C12"/></svg>` },
    { key: 'sad',  svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><circle cx="14.5" cy="18.5" r="2.2" fill="#1E1B18"/><circle cx="25.5" cy="18.5" r="2.2" fill="#1E1B18"/><path d="M14.5 28c1.5-2.2 3.4-3.2 5.5-3.2s4 1 5.5 3.2" stroke="#2A1C12" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>` },
    { key: 'angry',svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#E53935"/><path d="M10.5 14.5l6.5 3M29.5 14.5l-6.5 3" stroke="#240F0A" stroke-width="2.6" stroke-linecap="round"/><circle cx="14.5" cy="20.5" r="2.2" fill="#240F0A"/><circle cx="25.5" cy="20.5" r="2.2" fill="#240F0A"/></svg>` },
  ];

  // State
  let activeTab = 'regular';
  let legacyReg = null, legacyMatch = null;
  let allRooms = [];
  let officialFollowers = 0, isFollowingOfficial = false;
  let selRegId = '', selTrnId = new URLSearchParams(location.search).get('room') || '', liveCatFilter = 'all', ttActiveKind = '';
  let regMountedKey = '', trnMountedKey = '';
  let regComments = [], trnComments = [];
  let hls = null;
  let allHighlights = [], hlGameFilter = 'all', curHighlight = null;

  // Real-Time WebRTC Viewer Peer Connection State
  let viewerPc = null;
  let viewerHostId = '';
  let viewerRoomId = '';
  let viewerRetryTimer = null;

  function setTab(tab) {
    activeTab = tab;
    document.getElementById('paneRegularLive').style.display = tab === 'regular' ? 'block' : 'none';
    document.getElementById('paneTrnLive').style.display = tab === 'tournament' ? 'block' : 'none';
    document.getElementById('paneHighlights').style.display = tab === 'highlights' ? 'block' : 'none';
    document.getElementById('tabRegLive').classList.toggle('active', tab === 'regular');
    document.getElementById('tabTrnLive').classList.toggle('active', tab === 'tournament');
    document.getElementById('tabHighlights').classList.toggle('active', tab === 'highlights');
    history.replaceState(null, '', tab === 'regular' ? '#regular' : tab === 'tournament' ? '#tournament' : '#highlights');
  }
  document.getElementById('tabRegLive').onclick = () => setTab('regular');
  document.getElementById('tabTrnLive').onclick = () => setTab('tournament');
  document.getElementById('tabHighlights').onclick = () => setTab('highlights');

  // Helper: Parse External Live Embeds (YouTube / Facebook / TikTok / HLS / Direct Video)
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
      container.innerHTML = `<div style="position:relative;width:100%;height:100%;background:#060912;">
        <iframe src="${esc(emb.url)}" style="width:100%;height:100%;border:none;" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>
        <a href="${esc(emb.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="position:absolute;bottom:12px;right:12px;z-index:4;">TikTok ဖြင့် ဖွင့်ကြည့်မည် ↗</a>
      </div>`;
    } else if (emb.kind === 'hls') {
      container.innerHTML = `<video id="hlsLiveVid" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
      const v = document.getElementById('hlsLiveVid');
      if (window.Hls && Hls.isSupported()) { hls = new Hls(); hls.loadSource(emb.src); hls.attachMedia(v); }
      else v.src = emb.src;
    } else {
      container.innerHTML = `<video src="${esc(emb.src)}" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
    }
  }

  // =========================================================================
  // REAL-TIME WEBRTC HD VIEWER (ZERO BROKEN 0:00 ICON!)
  // =========================================================================
  function closeViewerWebRtc() {
    clearTimeout(viewerRetryTimer);
    if (viewerRoomId) socket.emit('live:room-leave', { roomId: viewerRoomId });
    if (viewerPc) { try { viewerPc.close(); } catch (_) {} viewerPc = null; }
    viewerHostId = '';
    viewerRoomId = '';
  }

  function updateMuteIcon(muted) {
    const off = document.getElementById('trnMuteSvgOff');
    const on = document.getElementById('trnMuteSvgOn');
    const btn = document.getElementById('trnMuteToggleBtn');
    if (off) off.style.display = muted ? 'block' : 'none';
    if (on) on.style.display = muted ? 'none' : 'block';
    if (btn) btn.classList.toggle('is-muted', muted);
  }

  function startWebRtcWatch(roomId, targetContainerId = 'playerContainer') {
    closeViewerWebRtc();
    viewerRoomId = roomId;
    const container = document.getElementById(targetContainerId);
    const connOv = document.getElementById('trnConnectingOverlay');
    const connTxt = document.getElementById('trnConnectingTxt');
    const cornerCtrl = document.getElementById('trnCornerControls');

    container.innerHTML = `<video id="trnWebRtcVideo" autoplay muted playsinline style="width:100%;height:100%;object-fit:contain;background:#000;"></video>`;
    const vid = document.getElementById('trnWebRtcVideo');
    if (connOv) connOv.style.display = 'flex';
    if (connTxt) connTxt.textContent = 'HD Live ချိတ်ဆက်နေသည်...';
    if (cornerCtrl) cornerCtrl.style.display = 'flex';
    updateMuteIcon(true);

    document.getElementById('trnMuteToggleBtn').onclick = () => {
      vid.muted = !vid.muted;
      vid.play().catch(() => {});
      updateMuteIcon(vid.muted);
    };
    document.getElementById('trnFsToggleBtn').onclick = () => {
      const stage = document.getElementById('trnVideoStage');
      if (!document.fullscreenElement) {
        (stage.requestFullscreen || vid.webkitEnterFullscreen || (() => {})).call(stage.requestFullscreen ? stage : vid);
      } else {
        document.exitFullscreen?.();
      }
    };

    vid.onplaying = () => { if (connOv) connOv.style.display = 'none'; };
    vid.onloadeddata = () => { if (connOv) connOv.style.display = 'none'; };

    socket.emit('live:room-join', { roomId });

    // Auto-retry handshake gently if host was still initializing
    viewerRetryTimer = setTimeout(() => {
      if (viewerRoomId === roomId && (!vid.srcObject || vid.readyState < 2)) {
        socket.emit('live:room-join', { roomId });
      }
    }, 3500);
  }

  socket.on('live:webrtc-host-ready', ({ roomId }) => {
    if (roomId && roomId === viewerRoomId) {
      socket.emit('live:room-join', { roomId });
    }
  });

  socket.on('live:webrtc-signal', async ({ fromSocketId, roomId, signal }) => {
    if (!roomId || roomId !== viewerRoomId || !signal) return;
    try {
      if (signal.sdp && signal.sdp.type === 'offer') {
        if (viewerPc) { try { viewerPc.close(); } catch (_) {} }
        viewerHostId = fromSocketId;
        viewerPc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
        viewerPc.onicecandidate = (ev) => {
          if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: fromSocketId, roomId, signal: { candidate: ev.candidate } });
        };
        viewerPc.ontrack = (ev) => {
          const vid = document.getElementById('trnWebRtcVideo');
          if (vid && ev.streams && ev.streams[0]) {
            vid.srcObject = ev.streams[0];
            vid.play().catch(() => {});
            const connOv = document.getElementById('trnConnectingOverlay');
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

  // =========================================================================
  // BUILD UNIFIED CHANNEL LISTS FOR TAB 1 (REGULAR) & TAB 2 (TOURNAMENT)
  // =========================================================================
  function getRegularChannels() {
    const list = [];
    (allRooms || []).filter((r) => {
      if (!r.isLive || r.kind !== 'regular') return false;
      if (liveCatFilter === 'all') return true;
      const hay = `${r.category || ''} ${r.game || ''} ${r.title || ''}`.toLowerCase();
      return hay.includes(liveCatFilter);
    }).forEach((r) => {
      list.push({
        id: r.id, isRoom: true, title: r.title, description: r.description || r.game,
        platform: (r.activePlatform || 'youtube').toUpperCase(),
        url: r.streamUrl || r.youtubeUrl || r.facebookUrl || r.tiktokUrl || '',
        sources: { youtube: r.youtubeUrl, facebook: r.facebookUrl, tiktok: r.tiktokUrl },
        channelKey: r.channelKey || 'tivo-official', channelName: r.channelName || 'TIVO SHOP Official',
        channelAvatar: r.channelAvatar || '/assets/images/tivo-logo.png?v=290',
        followersCount: r.followersCount ?? officialFollowers, isFollowing: Boolean(r.isFollowing),
        viewers: r.viewers || 1, likes: r.likes || 0, comments: r.comments || [], pinnedComment: r.pinnedComment || null, aspectMode: r.aspectMode || 'landscape', webrtcActive: Boolean(r.webrtcActive),
      });
    });
    if (legacyReg && legacyReg.isLive) {
      const url = (legacyReg.activePlatform === 'youtube' && legacyReg.youtubeUrl) || (legacyReg.activePlatform === 'facebook' && legacyReg.facebookUrl) || (legacyReg.activePlatform === 'tiktok' && legacyReg.tiktokUrl) || legacyReg.youtubeUrl || legacyReg.facebookUrl || legacyReg.tiktokUrl || '';
      if (url) {
        list.push({
          id: 'legacy-regular', isRoom: false, title: legacyReg.title || 'TIVO Live', description: legacyReg.description || 'Official Live Stream',
          platform: (legacyReg.activePlatform || 'youtube').toUpperCase(), url,
          sources: { youtube: legacyReg.youtubeUrl, facebook: legacyReg.facebookUrl, tiktok: legacyReg.tiktokUrl },
          channelKey: 'tivo-official', channelName: 'TIVO SHOP Official', channelAvatar: '/assets/images/tivo-logo.png?v=290',
          followersCount: officialFollowers, isFollowing: isFollowingOfficial,
          viewers: legacyReg.viewers || 1, likes: legacyReg.likes || 0, comments: regComments,
        });
      }
    }
    return list;
  }

  function getTournamentChannels() {
    const list = [];
    (allRooms || []).filter((r) => r.isLive && r.kind !== 'regular').forEach((r) => {
      list.push({
        id: r.id, isRoom: true, webrtcActive: Boolean(r.webrtcActive),
        url: r.streamUrl || r.youtubeUrl || r.facebookUrl || r.tiktokUrl || '',
        title: r.title || 'TIVO Esports Live', game: r.game || 'Mobile Legends: Bang Bang',
        seriesLabel: r.seriesLabel || 'BO3',
        teamA: r.teamA || { name: 'TEAM A', logo: '/assets/images/team-alpha.svg', score: 0 },
        teamB: r.teamB || { name: 'TEAM B', logo: '/assets/images/team-omega.svg', score: 0 },
        onScreenTexts: r.onScreenTexts || [],
        channelKey: r.channelKey || 'tivo-official', channelName: r.channelName || 'TIVO SHOP Official',
        channelAvatar: r.channelAvatar || '/assets/images/tivo-logo.png?v=290', isOfficial: r.isOfficial !== false,
        followersCount: r.followersCount ?? officialFollowers, isFollowing: Boolean(r.isFollowing),
        viewers: r.viewers || 1, likes: r.likes || 0, comments: r.comments || [], pinnedComment: r.pinnedComment || null, aspectMode: r.aspectMode || 'landscape', webrtcActive: Boolean(r.webrtcActive),
      });
    });
    if (legacyMatch && legacyMatch.isLive) {
      const extUrl = legacyMatch.streamUrl || legacyMatch.streamSources?.youtube || legacyMatch.streamSources?.facebook || legacyMatch.streamSources?.tiktok || '';
      if (extUrl) {
        list.push({
          id: 'legacy-tournament', isRoom: false, webrtcActive: false, url: extUrl,
          title: legacyMatch.matchTitle || 'Official Tournament Live', game: legacyMatch.game || 'Mobile Legends: Bang Bang',
          seriesLabel: legacyMatch.seriesLabel || legacyMatch.formatLabel || 'BO3',
          teamA: legacyMatch.teamA || { name: 'TEAM A', logo: '/assets/images/team-alpha.svg', score: 0 },
          teamB: legacyMatch.teamB || { name: 'TEAM B', logo: '/assets/images/team-omega.svg', score: 0 },
          onScreenTexts: legacyMatch.onScreenTexts || [],
          channelKey: 'tivo-official', channelName: 'TIVO SHOP Official',
          channelAvatar: '/assets/images/tivo-logo.png?v=290', isOfficial: true,
          followersCount: officialFollowers, isFollowing: isFollowingOfficial,
          viewers: legacyMatch.viewers || 1, likes: legacyMatch.likes || 0, comments: trnComments,
        });
      }
    }
    return list;
  }

  function renderChatList(boxId, list) {
    const box = document.getElementById(boxId);
    if (!box) return;
    const rows = (list || []).slice(-100);
    box.innerHTML = rows.map((c) => {
      const badge = c.isOfficial
        ? '<span class="yt-cm-badge official">Official</span>'
        : (c.isHost ? '<span class="yt-cm-badge host">Host</span>' : '');
      return `<div class="yt-cm-row ${c.isOfficial ? 'is-official' : c.isHost ? 'is-host' : ''}">
        <img src="${esc(c.avatar || '/assets/images/tivo-logo.png?v=290')}" class="yt-cm-av" onerror="this.src='/assets/images/tivo-logo.png?v=290'" alt="" />
        <div class="yt-cm-content"><span class="yt-cm-name">${esc(c.name)}</span>${badge}<span class="yt-cm-text">${esc(c.text)}</span></div>
      </div>`;
    }).join('') || '<div class="yt-cm-empty">Live Chat တွင် ပထမဆုံး မှတ်ချက် ရေးလိုက်ပါ...</div>';
    box.scrollTop = box.scrollHeight;

    if (ttActiveKind && ((ttActiveKind === 'regular' && boxId === 'regChatMessages') || (ttActiveKind === 'tournament' && boxId === 'chatMessages'))) {
      const ttBox = document.getElementById('ttChatStream');
      if (ttBox) {
        ttBox.innerHTML = rows.slice(-14).map((c) => `
          <div class="tt-cm-bubble">
            <img src="${esc(c.avatar || '/assets/images/tivo-logo.png?v=290')}" onerror="this.src='/assets/images/tivo-logo.png?v=290'" alt="" />
            <span><strong>${esc(c.name)}</strong>${c.isOfficial ? ' ✓' : c.isHost ? ' ★' : ''}: ${esc(c.text)}</span>
          </div>`).join('');
        ttBox.scrollTop = ttBox.scrollHeight;
      }
    }
  }

  function renderPinnedComment(barId, pinned) {
    const el = document.getElementById(barId);
    if (!el) return;
    if (!pinned || !pinned.text) { el.style.display = 'none'; el.innerHTML = ''; return; }
    el.style.display = 'flex';
    el.innerHTML = `<span class="yt-pin-ico">📌</span><div style="min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong>${esc(pinned.name)}:</strong> ${esc(pinned.text)}</div>`;
    const ttPin = document.getElementById('ttPinnedBanner');
    if (ttPin && ttActiveKind) {
      ttPin.style.display = 'block';
      ttPin.textContent = `📌 ${pinned.name}: ${pinned.text}`;
    }
  }

  function bindFollowButton(btnEl, cntEl, ch) {
    if (!btnEl) return;
    btnEl.textContent = ch.isFollowing ? 'စာရင်းသွင်းပြီး ✓' : 'စာရင်းသွင်းရန်';
    btnEl.className = `btn ${ch.isFollowing ? 'btn-ghost' : 'btn-primary'} btn-sm`;
    btnEl.onclick = async () => {
      const d = await (await fetch(window.TCG.api('/api/live/follow'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ channelKey: ch.channelKey || 'tivo-official' }),
      })).json();
      if (d.ok) {
        ch.isFollowing = d.following; ch.followersCount = d.count;
        if (ch.channelKey === 'tivo-official') { officialFollowers = d.count; isFollowingOfficial = d.following; }
        if (cntEl) cntEl.textContent = String(d.count);
        btnEl.textContent = d.following ? 'စာရင်းသွင်းပြီး ✓' : 'စာရင်းသွင်းရန်';
        btnEl.className = `btn ${d.following ? 'btn-ghost' : 'btn-primary'} btn-sm`;
        window.TCG.showToast(d.following ? `${ch.channelName} ကို စာရင်းသွင်းပြီးပါပြီ ✓` : 'စာရင်းသွင်းမှု ပယ်ဖျက်ပြီးပါပြီ');
      }
    };
  }

  // RENDER TAB 1: REGULAR EXTERNAL LIVE (YOUTUBE / FACEBOOK / TIKTOK)
  function renderRegularTab() {
    const list = getRegularChannels();
    document.getElementById('regTabLiveDot').style.display = list.length ? 'inline-block' : 'none';
    const strip = document.getElementById('regRoomStrip');
    const offCard = document.getElementById('regOfflineCard');
    const actWrap = document.getElementById('regActiveWrap');

    if (!list.length) {
      strip.style.display = 'none';
      offCard.style.display = 'block';
      actWrap.style.display = 'none';
      regMountedKey = '';
      return;
    }
    offCard.style.display = 'none';
    actWrap.style.display = 'grid';
    if (!selRegId || !list.some((x) => x.id === selRegId)) selRegId = list[0].id;

    strip.style.display = list.length > 1 ? 'flex' : 'none';
    if (list.length > 1) {
      strip.innerHTML = list.map((r) => `
        <button type="button" class="ml-room-chip ${r.id === selRegId ? 'active' : ''}" data-id="${esc(r.id)}">
          <span class="live-pulse-dot" style="background:#EF4444;"></span>
          <span class="ml-room-txt"><strong>${esc(r.title)}</strong><small>${esc(r.platform)} • ${esc(r.channelName)}</small></span>
        </button>`).join('');
      strip.querySelectorAll('.ml-room-chip').forEach((b) => { b.onclick = () => { selRegId = b.dataset.id; regMountedKey = ''; renderRegularTab(); }; });
    }

    const ch = list.find((x) => x.id === selRegId) || list[0];
    if (ch.isRoom) socket.emit('live:room-join', { roomId: ch.id });

    document.getElementById('regPlatformBadge').textContent = ch.platform;
    document.getElementById('regViewerCount').textContent = String(ch.viewers);
    document.getElementById('regViewersInline').textContent = String(ch.viewers);
    document.getElementById('regChatWatching').textContent = String(ch.viewers);
    document.getElementById('regLiveTitle').textContent = ch.title;
    document.getElementById('regLiveDesc').textContent = ch.description;
    document.getElementById('regChannelAvatar').src = ch.channelAvatar;
    document.getElementById('regChannelName').textContent = ch.channelName;
    document.getElementById('regFollowersCount').textContent = String(ch.followersCount);
    document.getElementById('regLikeCount').textContent = String(ch.likes);
    bindFollowButton(document.getElementById('regFollowBtn'), document.getElementById('regFollowersCount'), ch);

    renderPinnedComment('regPinnedCmBar', ch.pinnedComment);
    const regKey = ch.webrtcActive ? `webrtc:${ch.id}` : `ext:${ch.url}`;
    if (regMountedKey !== regKey) {
      regMountedKey = regKey;
      if (ch.webrtcActive) startWebRtcWatch(ch.id, 'regPlayerContainer');
      else mountEmbedPlayer(document.getElementById('regPlayerContainer'), ch.url);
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
    document.getElementById('regShareBtn').onclick = () => window.TCG.openShareSheet({ title: ch.title, url: location.href });
    document.getElementById('regAskAiBtn').onclick = () => document.getElementById('tivoAiFab')?.click();
    document.getElementById('regReportStreamBtn').onclick = async () => {
      const reason = await window.TCG.promptDialog({ title: 'Live တိုင်ကြားရန်', message: 'အကြောင်းအရာ ရေးပါ:', placeholder: 'အကြောင်းအရာ...' });
      if (!reason) return;
      await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ channel: ch.id, reason }) });
      window.TCG.showToast('တိုင်ကြားချက် ပေးပို့ပြီးပါပြီ');
    };
    renderChatList('regChatMessages', ch.comments);
  }

  // RENDER TAB 2: TOURNAMENT & BROADCAST STUDIO LIVE (WEBRTC HD + ADMIN & GUESTS)
  function renderTournamentTab() {
    const list = getTournamentChannels();
    document.getElementById('trnTabLiveDot').style.display = list.length ? 'inline-block' : 'none';
    const strip = document.getElementById('trnRoomStrip');
    const offCard = document.getElementById('liveOfflineCard');
    const actWrap = document.getElementById('liveActiveWrap');

    if (!list.length) {
      closeViewerWebRtc();
      strip.style.display = 'none';
      offCard.style.display = 'block';
      actWrap.style.display = 'none';
      trnMountedKey = '';
      return;
    }
    offCard.style.display = 'none';
    actWrap.style.display = 'grid';
    if (!selTrnId || !list.some((x) => x.id === selTrnId)) selTrnId = list[0].id;

    strip.style.display = list.length > 1 ? 'flex' : 'none';
    if (list.length > 1) {
      strip.innerHTML = list.map((r) => `
        <button type="button" class="ml-room-chip ${r.id === selTrnId ? 'active' : ''}" data-id="${esc(r.id)}">
          <span class="live-pulse-dot" style="background:#EF4444;"></span>
          <span class="ml-room-txt"><strong>${esc(r.title)}</strong><small>${esc(r.channelName)} • ${esc(r.teamA?.name || '')} ${r.teamA?.score ?? 0}:${r.teamB?.score ?? 0} ${esc(r.teamB?.name || '')}</small></span>
        </button>`).join('');
      strip.querySelectorAll('.ml-room-chip').forEach((b) => { b.onclick = () => { selTrnId = b.dataset.id; trnMountedKey = ''; renderTournamentTab(); }; });
    }

    const ch = list.find((x) => x.id === selTrnId) || list[0];

    // Clean Top Scoreboard ABOVE Video
    document.getElementById('teamALogo').src = ch.teamA?.logo || '/assets/images/team-alpha.svg';
    document.getElementById('teamAName').textContent = ch.teamA?.name || 'TEAM A';
    document.getElementById('teamAScore').textContent = String(ch.teamA?.score ?? 0);
    document.getElementById('teamBLogo').src = ch.teamB?.logo || '/assets/images/team-omega.svg';
    document.getElementById('teamBName').textContent = ch.teamB?.name || 'TEAM B';
    document.getElementById('teamBScore').textContent = String(ch.teamB?.score ?? 0);
    document.getElementById('matchFormatLabel').textContent = ch.seriesLabel || 'BO3';

    document.getElementById('viewerCount').textContent = String(ch.viewers);
    document.getElementById('trnViewersInline').textContent = String(ch.viewers);
    document.getElementById('chatWatching').textContent = String(ch.viewers);
    document.getElementById('matchTitle').textContent = ch.title;
    document.getElementById('matchSub').textContent = ch.game;
    document.getElementById('trnChannelAvatar').src = ch.channelAvatar;
    document.getElementById('trnChannelName').textContent = ch.channelName;
    document.getElementById('trnOfficialTick').style.display = ch.isOfficial ? 'inline-flex' : 'none';
    document.getElementById('trnFollowersCount').textContent = String(ch.followersCount);
    document.getElementById('trnLikeCount').textContent = String(ch.likes);
    document.getElementById('trnStreamQualityPill').textContent = ch.webrtcActive ? 'WEBRTC HD' : 'LIVE HD';
    bindFollowButton(document.getElementById('trnFollowBtn'), document.getElementById('trnFollowersCount'), ch);

    // Clean Below-Video Promo & Scrolling Ticker (Zero overlap on player!)
    const activeTexts = (ch.onScreenTexts || []).filter((x) => x && x.active !== false && String(x.text || '').trim());
    const promos = activeTexts.filter((x) => x.position === 'promo_bar' || x.position === 'top_banner' || x.position === 'center_badge');
    const tickers = activeTexts.filter((x) => x.position === 'bottom_ticker');
    const promoEl = document.getElementById('trnBelowPromoBar');
    const tickEl = document.getElementById('trnBelowTicker');
    const tickInner = document.getElementById('trnBelowTickerInner');
    if (promoEl) {
      promoEl.style.display = promos.length ? 'block' : 'none';
      if (promos.length) {
        promoEl.style.borderLeftColor = promos[0].color || '#38BDF8';
        promoEl.textContent = promos.map((x) => x.text).join('  •  ');
      }
    }
    if (tickEl && tickInner) {
      tickEl.style.display = tickers.length ? 'block' : 'none';
      if (tickers.length) {
        tickEl.style.borderColor = tickers[0].color || '#38BDF8';
        tickInner.textContent = tickers.map((x) => `★  ${x.text}`).join('        ');
      }
    }

    // Mount Stream: WebRTC HD Broadcast OR External Embed
    const desiredKey = ch.webrtcActive ? `webrtc:${ch.id}` : `ext:${ch.url}`;
    if (trnMountedKey !== desiredKey) {
      trnMountedKey = desiredKey;
      if (ch.webrtcActive) {
        startWebRtcWatch(ch.id);
      } else {
        closeViewerWebRtc();
        document.getElementById('trnConnectingOverlay').style.display = 'none';
        document.getElementById('trnCornerControls').style.display = 'none';
        if (ch.isRoom) socket.emit('live:room-join', { roomId: ch.id });
        mountEmbedPlayer(document.getElementById('playerContainer'), ch.url);
      }
    }

    const dock = document.getElementById('trnReactDock');
    if (dock && !dock.dataset.bound) {
      dock.dataset.bound = '1';
      dock.innerHTML = REACT_DEFS.map((r) => `<button type="button" class="fb-dock-item" data-rk="${r.key}">${r.svg}</button>`).join('');
      dock.querySelectorAll('.fb-dock-item').forEach((b) => {
        b.onclick = () => {
          const cur = getTournamentChannels().find((x) => x.id === selTrnId);
          if (!cur) return;
          if (cur.isRoom) socket.emit('live:room-react', { roomId: cur.id, token: window.TCG.getToken(), type: b.dataset.rk });
          else socket.emit('live:react', { channel: 'tournament', token: window.TCG.getToken(), type: b.dataset.rk });
        };
      });
    }
    document.getElementById('likeBtn').onclick = () => {
      if (ch.isRoom) socket.emit('live:room-react', { roomId: ch.id, token: window.TCG.getToken(), type: 'like' });
      else socket.emit('live:react', { channel: 'tournament', token: window.TCG.getToken(), type: 'like' });
    };
    document.getElementById('shareLiveBtn').onclick = () => window.TCG.openShareSheet({ title: ch.title, url: `${location.origin}/live.html?room=${ch.id}#tournament` });
    document.getElementById('trnAskAiBtn').onclick = () => document.getElementById('tivoAiFab')?.click();
    document.getElementById('trnSaveLiveBtn').onclick = () => window.TCG.showToast('Live ကို သိမ်းဆည်းပြီးပါပြီ ✓');
    document.getElementById('trnReportStreamBtn').onclick = async () => {
      const reason = await window.TCG.promptDialog({ title: 'Live တိုင်ကြားရန်', message: 'အကြောင်းအရာ ရေးပါ:', placeholder: 'အကြောင်းအရာ...' });
      if (!reason) return;
      await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ channel: ch.id, reason }) });
      window.TCG.showToast('တိုင်ကြားချက် ပေးပို့ပြီးပါပြီ');
    };
    renderPinnedComment('trnPinnedCmBar', ch.pinnedComment);
    renderChatList('chatMessages', ch.comments);
  }

  // Chat Forms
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

  document.getElementById('chatForm').onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById('chatInput');
    const text = inp.value.trim(); if (!text) return;
    inp.value = '';
    const ch = getTournamentChannels().find((x) => x.id === selTrnId);
    if (!ch) return;
    if (ch.isRoom) socket.emit('live:room-comment', { roomId: ch.id, token: window.TCG.getToken(), text });
    else socket.emit('live:comment', { channel: 'tournament', token: window.TCG.getToken(), text });
  };

  // =========================================================================
  // TAB 3: HIGHLIGHTS FEED & WATCH PLAYER
  // =========================================================================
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
        <img src="${esc(x.thumbnail || '/assets/images/tivo-logo.png?v=290')}" style="width:92px;height:54px;border-radius:7px;object-fit:cover;flex-shrink:0;" alt="" />
        <div style="min-width:0;"><strong style="font-size:12.5px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(x.title)}</strong><span style="font-size:11px;color:var(--text-secondary);">${esc(x.game || '')}</span></div>
      </button>`).join('');
    document.querySelectorAll('#hlUpNextList [data-hlid]').forEach((b) => { b.onclick = () => openHighlight(allHighlights.find((x) => x.id === b.dataset.hlid)); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.getElementById('closeHlPlayerBtn').onclick = () => {
    document.getElementById('ytWatchWrap').style.display = 'none';
    document.getElementById('hlPlayerStage').innerHTML = '';
  };
  document.getElementById('hlLikeBtn').onclick = async () => {
    if (!curHighlight) return;
    const d = await (await fetch(window.TCG.api(`/api/highlights/${curHighlight.id}/like`), { method: 'POST', headers: window.TCG.authHeaders() })).json();
    if (d.ok) document.getElementById('hlLikeCnt').textContent = String(d.likes);
  };
  document.getElementById('hlPlayerShareBtn').onclick = () => curHighlight && window.TCG.openShareSheet({ title: curHighlight.title, url: `${location.origin}/live.html#highlights` });

  function renderHighlights() {
    const q = String(document.getElementById('liveHlSearch')?.value || '').trim().toLowerCase();
    const list = (allHighlights || []).filter((h) => {
      const okG = hlGameFilter === 'all' || String(h.game || '').toLowerCase().includes(hlGameFilter);
      const okQ = !q || String(h.title || '').toLowerCase().includes(q) || String(h.game || '').toLowerCase().includes(q);
      return okG && okQ;
    });
    document.getElementById('liveHighlightsGrid').innerHTML = list.map((h) => `
      <article class="yt-card" data-hlid="${esc(h.id)}" style="cursor:pointer;">
        <div class="yt-thumb-wrap"><img src="${esc(h.thumbnail || '/assets/images/tivo-logo.png?v=290')}" alt="" />${h.duration ? `<span class="yt-dur-badge">${esc(h.duration)}</span>` : ''}</div>
        <div class="yt-meta"><strong>${esc(h.title)}</strong><span>${esc(h.game || 'Esports')} • ${Number(h.views || 0).toLocaleString()} views</span></div>
      </article>`).join('') || '<div style="grid-column:1/-1;text-align:center;color:var(--text-secondary);padding:24px;font-size:13px;">Highlight ဗီဒီယို မရှိသေးပါ။</div>';
    document.querySelectorAll('#liveHighlightsGrid [data-hlid]').forEach((el) => {
      el.onclick = () => openHighlight(allHighlights.find((x) => x.id === el.dataset.hlid));
    });
  }
  document.getElementById('liveHlSearch').oninput = renderHighlights;
  document.querySelectorAll('#hlGameChips [data-hl-game]').forEach((b) => {
    b.onclick = () => {
      hlGameFilter = b.dataset.hlGame;
      document.querySelectorAll('#hlGameChips [data-hl-game]').forEach((x) => x.classList.toggle('active', x === b));
      renderHighlights();
    };
  });

  // =========================================================================
  // INITIAL LOAD + REAL-TIME SOCKET SYNC
  // =========================================================================
  async function loadAllLiveData() {
    try {
      const [stRes, rmRes] = await Promise.all([
        fetch(window.TCG.api('/api/live/state'), { headers: window.TCG.authHeaders(), cache: 'no-store' }).then((r) => r.json()),
        fetch(window.TCG.api('/api/live/rooms'), { headers: window.TCG.authHeaders(), cache: 'no-store' }).then((r) => r.json()),
      ]);
      if (stRes?.ok) {
        legacyReg = stRes.regularLive || null;
        legacyMatch = stRes.liveMatch || null;
        regComments = stRes.regularComments || [];
        trnComments = stRes.comments || [];
        allHighlights = stRes.highlights || [];
      }
      const applyStudioBar = (sc) => {
        const bar = document.getElementById('userGoLiveBar');
        const sub = document.getElementById('userGoLiveSub');
        const btn = document.getElementById('userOpenStudioBtn');
        if (!bar || !sc) return;
        if (sc.accessMode === 'closed' || sc.isBannedFromLive) {
          bar.style.display = 'none';
          return;
        }
        bar.style.display = 'flex';
        if (sc.accessMode === 'approval') {
          if (sub) sub.textContent = 'Admin ခွင့်ပြုချက်ဖြင့် Official Studio မှ တိုက်ရိုက်လွှင့်နိုင်သည်';
          if (btn) btn.textContent = '🔴 Live တောင်းဆိုမည်';
        } else if (sc.accessMode === 'key_only') {
          if (sub) sub.textContent = 'Admin ခွင့်ပြု Streamer Key ရှိသူများ Official Studio ဝင်လွှင့်နိုင်သည်';
          if (btn) btn.textContent = '🎬 Studio ဝင်မည်';
        } else {
          if (sub) sub.textContent = 'ဖုန်း/PC ဖြင့် တိုက်ရိုက် Live လွှင့်ပြီး Highlights တင်နိုင်သည်';
          if (btn) btn.textContent = '🔴 Live လွှင့်မည်';
        }
      };
      if (rmRes?.ok) {
        allRooms = rmRes.rooms || [];
        officialFollowers = rmRes.officialFollowersCount || 0;
        isFollowingOfficial = Boolean(rmRes.isFollowingOfficial);
        applyStudioBar(rmRes.studioConfig);
      }
      renderRegularTab();
      renderTournamentTab();
      renderHighlights();

      // Auto-select the best live tab on arrival
      const hasReg = getRegularChannels().length > 0;
      const hasTrn = getTournamentChannels().length > 0;
      if (location.hash === '#highlights') setTab('highlights');
      else if (location.hash === '#tournament' || new URLSearchParams(location.search).get('room')) setTab('tournament');
      else if (!hasReg && hasTrn) setTab('tournament');
      else setTab('regular');
    } catch (_) {}
  }
  await loadAllLiveData();

  socket.on('live:rooms-updated', (p) => {
    allRooms = p?.rooms || [];
    if (p?.studioConfig) {
      const bar = document.getElementById('userGoLiveBar');
      if (bar) bar.style.display = p.studioConfig.accessMode === 'closed' ? 'none' : 'flex';
    }
    renderRegularTab();
    renderTournamentTab();
  });
  socket.on('regular-live:updated', (rl) => { legacyReg = rl; renderRegularTab(); });
  socket.on('live:match-updated', (lm) => { legacyMatch = lm; renderTournamentTab(); });
  socket.on('live:room-ended', ({ roomId }) => {
    allRooms = allRooms.filter((r) => r.id !== roomId);
    if (viewerRoomId === roomId) closeViewerWebRtc();
    renderRegularTab();
    renderTournamentTab();
  });
  socket.on('live:room-viewers', ({ roomId, viewers }) => {
    const rm = allRooms.find((r) => r.id === roomId);
    if (rm) rm.viewers = viewers;
    if (selRegId === roomId) {
      document.getElementById('regViewerCount').textContent = String(viewers);
      document.getElementById('regViewersInline').textContent = String(viewers);
      document.getElementById('regChatWatching').textContent = String(viewers);
    }
    if (selTrnId === roomId) {
      document.getElementById('viewerCount').textContent = String(viewers);
      document.getElementById('trnViewersInline').textContent = String(viewers);
      document.getElementById('chatWatching').textContent = String(viewers);
    }
  });
  socket.on('live:room-reactions', ({ roomId, likes }) => {
    const rm = allRooms.find((r) => r.id === roomId);
    if (rm) rm.likes = likes;
    if (selRegId === roomId) document.getElementById('regLikeCount').textContent = String(likes);
    if (selTrnId === roomId) document.getElementById('trnLikeCount').textContent = String(likes);
  });
  socket.on('live:room-new-comment', (c) => {
    const rm = allRooms.find((r) => r.id === c.roomId);
    if (rm) {
      rm.comments = rm.comments || [];
      rm.comments.push(c);
      if (selRegId === c.roomId) renderChatList('regChatMessages', rm.comments);
      if (selTrnId === c.roomId) renderChatList('chatMessages', rm.comments);
    }
  });
  socket.on('live:new-comment', (c) => {
    if (c.channel === 'regular') { regComments.push(c); if (selRegId === 'legacy-regular') renderChatList('regChatMessages', regComments); }
    else { trnComments.push(c); if (selTrnId === 'legacy-tournament') renderChatList('chatMessages', trnComments); }
  });
  socket.on('highlights:updated', (item) => {
    if (item) { allHighlights.unshift(item); renderHighlights(); }
  });

  document.querySelectorAll('#globalLiveCatChips [data-lcat]').forEach((btn) => {
    btn.onclick = () => {
      liveCatFilter = btn.dataset.lcat;
      document.querySelectorAll('#globalLiveCatChips [data-lcat]').forEach((b) => b.classList.toggle('active', b === btn));
      regMountedKey = '';
      renderRegularTab();
    };
  });

  let ttMovedChild = null, ttOrigParent = null;
  function openTikTokView(kind) {
    const ch = kind === 'regular'
      ? getRegularChannels().find((x) => x.id === selRegId)
      : getTournamentChannels().find((x) => x.id === selTrnId);
    if (!ch) return window.TCG.showToast('လက်ရှိ Live မရှိသေးပါ');
    ttActiveKind = kind;
    const ov = document.getElementById('tiktokLiveOverlay');
    const host = document.getElementById('ttVideoHost');
    const srcWrap = document.getElementById(kind === 'regular' ? 'regPlayerContainer' : 'playerContainer');
    if (srcWrap && srcWrap.firstElementChild) {
      ttOrigParent = srcWrap;
      ttMovedChild = srcWrap.firstElementChild;
      host.innerHTML = '';
      host.appendChild(ttMovedChild);
    }
    document.getElementById('ttHostAvatar').src = ch.channelAvatar || '/assets/images/tivo-logo.png?v=290';
    document.getElementById('ttHostName').textContent = ch.channelName || 'TIVO Official';
    document.getElementById('ttHostSub').textContent = ch.title || ch.game || 'LIVE';
    document.getElementById('ttViewersCnt').textContent = String(ch.viewers || 1);
    document.getElementById('ttLikeCnt').textContent = String(ch.likes || 0);
    bindFollowButton(document.getElementById('ttFollowBtn'), null, ch);
    renderPinnedComment(kind === 'regular' ? 'regPinnedCmBar' : 'trnPinnedCmBar', ch.pinnedComment);
    renderChatList(kind === 'regular' ? 'regChatMessages' : 'chatMessages', ch.comments);
    ov.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
  function closeTikTokView() {
    if (ttMovedChild && ttOrigParent) {
      ttOrigParent.innerHTML = '';
      ttOrigParent.appendChild(ttMovedChild);
    }
    ttMovedChild = null; ttOrigParent = null; ttActiveKind = '';
    document.getElementById('tiktokLiveOverlay').style.display = 'none';
    document.body.style.overflow = '';
  }
  document.getElementById('regTikTokViewBtn')?.addEventListener('click', () => openTikTokView('regular'));
  document.getElementById('trnTikTokViewBtn')?.addEventListener('click', () => openTikTokView('tournament'));
  document.getElementById('ttCloseBtn')?.addEventListener('click', closeTikTokView);
  document.getElementById('ttLikeBtn')?.addEventListener('click', () => {
    const rid = ttActiveKind === 'regular' ? selRegId : selTrnId;
    if (rid && !rid.startsWith('legacy-')) socket.emit('live:room-react', { roomId: rid, token: window.TCG.getToken(), type: 'love' });
    else socket.emit('live:react', { channel: ttActiveKind || 'regular', token: window.TCG.getToken(), type: 'love' });
  });
  document.getElementById('ttGiftReactBtn')?.addEventListener('click', () => {
    const rid = ttActiveKind === 'regular' ? selRegId : selTrnId;
    if (rid && !rid.startsWith('legacy-')) socket.emit('live:room-react', { roomId: rid, token: window.TCG.getToken(), type: 'wow' });
    if (window.TIVO_MOTION?.clashBurst) window.TIVO_MOTION.clashBurst(window.innerWidth * 0.78, window.innerHeight * 0.6);
  });
  document.getElementById('ttMuteBtn')?.addEventListener('click', () => {
    const vid = document.querySelector('#ttVideoHost video');
    if (vid) { vid.muted = !vid.muted; vid.play().catch(() => {}); document.querySelector('#ttMuteBtn span').textContent = vid.muted ? '🔇' : '🔊'; }
  });
  document.getElementById('ttShareBtn')?.addEventListener('click', () => window.TCG.openShareSheet({ title: document.getElementById('ttHostSub').textContent, url: location.href }));
  document.getElementById('ttChatForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('ttChatInput');
    const text = inp.value.trim(); if (!text) return;
    inp.value = '';
    const ch = ttActiveKind === 'regular'
      ? getRegularChannels().find((x) => x.id === selRegId)
      : getTournamentChannels().find((x) => x.id === selTrnId);
    if (!ch) return;
    if (ch.isRoom) socket.emit('live:room-comment', { roomId: ch.id, token: window.TCG.getToken(), text });
    else socket.emit('live:comment', { channel: ttActiveKind || 'regular', token: window.TCG.getToken(), text });
  });

  socket.on('live:room-pinned', ({ roomId, pinnedComment }) => {
    const rm = allRooms.find((r) => r.id === roomId);
    if (rm) rm.pinnedComment = pinnedComment || null;
    if (selRegId === roomId) renderPinnedComment('regPinnedCmBar', pinnedComment);
    if (selTrnId === roomId) renderPinnedComment('trnPinnedCmBar', pinnedComment);
  });
  socket.on('live:room-comment-deleted', ({ roomId, commentId, pinnedComment }) => {
    const rm = allRooms.find((r) => r.id === roomId);
    if (rm) {
      rm.comments = (rm.comments || []).filter((c) => c.id !== commentId);
      rm.pinnedComment = pinnedComment || null;
      if (selRegId === roomId) { renderChatList('regChatMessages', rm.comments); renderPinnedComment('regPinnedCmBar', pinnedComment); }
      if (selTrnId === roomId) { renderChatList('chatMessages', rm.comments); renderPinnedComment('trnPinnedCmBar', pinnedComment); }
    }
  });

})();
