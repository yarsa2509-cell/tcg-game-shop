(function () {
  'use strict';
  const T = window.TIVO;
  const socket = io();
  let allRooms = [], highlights = [], activeCat = 'all', activeRoomId = '', pc = null;
  let giftCatalog = [], banks = [], selGift = null, giftPay = 'wallet', giftSlipB64 = '';
  const ttsQueue = []; let ttsBusy = false;

  const HEART_SVG = '<svg width="26" height="26" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  const TICK_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="#38BDF8"><path d="M12 2l2.4 2.4 3.4-.5.9 3.3 3 1.7-1.1 3.2 1.1 3.2-3 1.7-.9 3.3-3.4-.5L12 22l-2.4-2.4-3.4.5-.9-3.3-3-1.7 1.1-3.2-1.1-3.2 3-1.7.9-3.3 3.4.5L12 2zm-1.2 13.4l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z"/></svg>';

  function speakQueued(txt) {
    if (!txt || !('speechSynthesis' in window)) return;
    ttsQueue.push(String(txt));
    const pump = () => {
      if (ttsBusy || !ttsQueue.length) return;
      ttsBusy = true;
      const m = ttsQueue.shift();
      try {
        const u = new SpeechSynthesisUtterance(m);
        u.lang = /[\u1000-\u109F]/.test(m) ? 'my-MM' : 'en-US';
        u.onend = () => { ttsBusy = false; setTimeout(pump, 180); };
        u.onerror = () => { ttsBusy = false; setTimeout(pump, 180); };
        window.speechSynthesis.speak(u);
      } catch (_) { ttsBusy = false; }
    };
    pump();
  }

  function spawnHeart(x, y) {
    const st = document.getElementById('liveVideoStage');
    if (!st) return;
    const sp = document.createElement('span');
    sp.className = 'heart-pop';
    sp.innerHTML = HEART_SVG;
    sp.style.left = `${x ?? (st.clientWidth - 44)}px`;
    sp.style.top = `${y ?? (st.clientHeight - 44)}px`;
    st.appendChild(sp);
    setTimeout(() => sp.remove(), 980);
  }

  function closeRtc() {
    if (pc) { try { pc.close(); } catch (_) {} pc = null; }
  }

  function filteredRooms() {
    return allRooms.filter((r) => {
      if (!r || !r.isLive) return false;
      if (activeCat === 'all') return true;
      if (activeCat === 'tournament') return r.kind === 'tournament';
      return `${r.game || ''} ${r.title || ''}`.toLowerCase().includes(activeCat);
    });
  }

  function renderView() {
    const hlWrap = document.getElementById('liveHighlightsWrap');
    const offCard = document.getElementById('liveOfflineCard');
    const actWrap = document.getElementById('liveActiveWrap');
    const strip = document.getElementById('liveRoomStrip');

    if (activeCat === 'highlights') {
      offCard.style.display = 'none'; actWrap.style.display = 'none'; strip.style.display = 'none';
      hlWrap.style.display = 'grid';
      hlWrap.innerHTML = highlights.length ? highlights.map((h) => `<div class="card" style="margin:0;"><video src="${T.esc(T.api(h.videoUrl))}" controls playsinline style="width:100%;aspect-ratio:16/9;border-radius:10px;background:#000;"></video><strong style="display:block;margin-top:8px;font-size:14px;">${T.esc(h.title)}</strong><small style="color:var(--sub);">${T.esc(h.channelName)} • ${T.esc(h.game)}</small></div>`).join('') : '<div class="card">Highlight ဗီဒီယို မရှိသေးပါ။</div>';
      return;
    }
    hlWrap.style.display = 'none';
    const list = filteredRooms();
    if (!list.length) {
      closeRtc(); activeRoomId = '';
      offCard.style.display = 'block'; actWrap.style.display = 'none'; strip.style.display = 'none';
      return;
    }
    offCard.style.display = 'none'; actWrap.style.display = 'grid';
    if (!activeRoomId || !list.some((r) => r.id === activeRoomId)) activeRoomId = list[0].id;
    strip.style.display = list.length > 1 ? 'flex' : 'none';
    strip.innerHTML = list.map((r) => `<button type="button" class="chip ${r.id === activeRoomId ? 'active' : ''}" data-rid="${T.esc(r.id)}">${T.esc(r.title)}</button>`).join('');
    strip.querySelectorAll('[data-rid]').forEach((b) => { b.onclick = () => { activeRoomId = b.dataset.rid; mountRoom(list.find((x) => x.id === activeRoomId)); }; });
    mountRoom(list.find((x) => x.id === activeRoomId) || list[0]);
  }

  function mountRoom(rm) {
    if (!rm) return;
    document.getElementById('liveTitleEl').textContent = rm.title || 'TIVO Live';
    document.getElementById('liveKindPill').textContent = rm.kind === 'tournament' ? 'TOURNAMENT HD' : 'STUDIO HD';
    document.getElementById('liveSubMeta').textContent = `${rm.viewers || 0} ကြည့်ရှုနေသည် • ${rm.game || 'Live'}`;
    document.getElementById('liveViewerCnt').textContent = String(rm.viewers || 0);
    document.getElementById('liveChatViewers').textContent = String(rm.viewers || 0);
    document.getElementById('liveChanAvatar').src = rm.channelAvatar || '/assets/images/studio-logo.png?v=460';
    document.getElementById('liveChanName').textContent = rm.channelName || 'TIVO Creator';
    document.getElementById('liveVerifiedSlot').innerHTML = rm.isVerified ? TICK_SVG : '';
    document.getElementById('liveFollowCnt').textContent = String(rm.followersCount || 0);
    document.getElementById('liveFollowBtn').textContent = rm.isFollowing ? 'စာရင်းသွင်းပြီး' : 'စာရင်းသွင်းရန်';
    document.getElementById('liveLikeCnt').textContent = String(rm.likes || 0);
    const tk = document.getElementById('liveTickerBar');
    if (rm.liveTicker) { tk.style.display = 'block'; tk.textContent = rm.liveTicker; } else tk.style.display = 'none';

    const stage = document.getElementById('liveVideoStage');
    stage.classList.toggle('is-portrait', rm.aspectMode === 'portrait');
    const host = document.getElementById('livePlayerHost');
    if (host.dataset.mountedRoom === rm.id) return;
    host.dataset.mountedRoom = rm.id;
    closeRtc();

    if (rm.externalUrl && /^https?:\/\//i.test(rm.externalUrl)) {
      let src = rm.externalUrl;
      const yt = src.match(/(?:v=|youtu\.be\/|live\/)([a-zA-Z0-9_-]{11})/);
      if (yt) src = `https://www.youtube.com/embed/${yt[1]}?autoplay=1&playsinline=1&rel=0`;
      host.innerHTML = `<iframe src="${T.esc(src)}" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>`;
    } else {
      host.innerHTML = '<video id="liveRtcVid" autoplay muted playsinline></video>';
      const vid = document.getElementById('liveRtcVid');
      vid.onloadedmetadata = () => {
        if (vid.videoWidth && vid.videoHeight) stage.classList.toggle('is-portrait', vid.videoHeight > vid.videoWidth);
      };
      document.getElementById('liveMuteBtn').onclick = () => { vid.muted = !vid.muted; vid.play?.().catch(() => {}); T.toast(vid.muted ? 'အသံပိတ်ထားသည်' : 'အသံဖွင့်ပြီးပါပြီ'); };
    }
    socket.emit('live:room-join', { roomId: rm.id });
  }

  socket.on('live:webrtc-signal', async ({ fromSocketId, roomId, signal }) => {
    if (roomId !== activeRoomId || !signal) return;
    if (signal.sdp?.type === 'offer') {
      closeRtc();
      pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      pc.ontrack = (ev) => {
        const vid = document.getElementById('liveRtcVid');
        if (vid && ev.streams[0]) { vid.srcObject = ev.streams[0]; vid.play?.().catch(() => {}); }
      };
      pc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: fromSocketId, roomId, signal: { candidate: ev.candidate } }); };
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      socket.emit('live:webrtc-signal', { targetSocketId: fromSocketId, roomId, signal: { sdp: pc.localDescription } });
    } else if (signal.candidate && pc) {
      try { await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)); } catch (_) {}
    }
  });

  function appendComment(c) {
    const feed = document.getElementById('liveChatFeed');
    const div = document.createElement('div');
    div.className = `chat-msg ${c.isHost ? 'host' : ''}`;
    div.innerHTML = `<strong style="color:${c.isHost ? '#38BDF8' : '#FBBF24'};">${T.esc(c.name)}${c.isHost ? ' (HOST)' : ''}:</strong> <span>${T.esc(c.text)}</span>`;
    feed.appendChild(div);
    feed.scrollTop = feed.scrollHeight;
  }

  socket.on('live:room-history', ({ roomId, comments, pinnedComment }) => {
    if (roomId !== activeRoomId) return;
    const feed = document.getElementById('liveChatFeed');
    feed.innerHTML = '';
    (comments || []).forEach(appendComment);
    const pb = document.getElementById('livePinnedBar');
    if (pinnedComment) { pb.style.display = 'block'; pb.innerHTML = `<strong>Pinned:</strong> ${T.esc(pinnedComment.name)}: ${T.esc(pinnedComment.text)}`; }
    else pb.style.display = 'none';
  });
  socket.on('live:room-new-comment', (c) => { if (c?.roomId === activeRoomId) appendComment(c); });
  socket.on('live:room-pinned', ({ roomId, pinnedComment }) => {
    if (roomId !== activeRoomId) return;
    const pb = document.getElementById('livePinnedBar');
    if (pinnedComment) { pb.style.display = 'block'; pb.innerHTML = `<strong>Pinned:</strong> ${T.esc(pinnedComment.name)}: ${T.esc(pinnedComment.text)}`; }
    else pb.style.display = 'none';
  });
  socket.on('live:room-stats', ({ roomId, viewers, likes }) => {
    if (roomId !== activeRoomId) return;
    document.getElementById('liveViewerCnt').textContent = String(viewers || 0);
    document.getElementById('liveChatViewers').textContent = String(viewers || 0);
    document.getElementById('liveLikeCnt').textContent = String(likes || 0);
  });
  socket.on('live:followers-updated', ({ channelKey, count }) => {
    const rm = allRooms.find((r) => r.id === activeRoomId);
    if (rm && rm.channelKey === channelKey) document.getElementById('liveFollowCnt').textContent = String(count);
  });
  socket.on('live:rooms-updated', ({ rooms }) => { allRooms = rooms || []; renderView(); });
  socket.on('live:viewer-kicked', ({ roomId, targetUserId, reason }) => {
    const me = T.getUser();
    if (roomId === activeRoomId && me && me.userId === targetUserId) {
      T.toast(reason || 'Live ခန်းမှ ထုတ်ပယ်ခံရပါသည်', false);
      setTimeout(() => { location.href = '/'; }, 1400);
    }
  });
  socket.on('live:room-gift', (g) => {
    if (!g || (activeRoomId && g.roomId !== activeRoomId)) return;
    const st = document.getElementById('liveVideoStage');
    if (st) {
      st.querySelector('.gift-alert-banner')?.remove();
      const b = document.createElement('div');
      b.className = 'gift-alert-banner';
      b.style.borderColor = g.color || '#F59E0B';
      b.innerHTML = `<img src="${T.esc(g.senderAvatar || '/assets/images/tivo-logo.png?v=460')}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid ${T.esc(g.color || '#F59E0B')};" alt=""/><div style="min-width:0;flex:1;"><strong style="display:block;font-size:13px;">${T.esc(g.senderName)} → ${T.esc(g.giftName)}</strong>${g.message ? `<div style="font-size:12px;color:#FDE047;">${T.esc(g.message)}</div>` : ''}</div>${Number(g.amountMmk || 0) > 0 ? `<span class="pill pill-amber">${Number(g.amountMmk).toLocaleString()} K</span>` : ''}`;
      st.appendChild(b);
      setTimeout(() => b.remove(), 5600);
    }
    spawnHeart();
    speakQueued(`${g.senderName} က ${g.giftName} လက်ဆောင် ပေးလိုက်ပါသည်${g.message ? '။ ' + g.message : ''}`);
  });

  // UI Interactions
  document.querySelectorAll('#liveCatChips .chip').forEach((c) => {
    c.onclick = () => {
      activeCat = c.dataset.lcat;
      document.querySelectorAll('#liveCatChips .chip').forEach((x) => x.classList.toggle('active', x === c));
      renderView();
    };
  });

  // Double-Tap Video to Heart Burst
  let lastTap = 0;
  document.getElementById('liveVideoStage').addEventListener('click', (ev) => {
    if (ev.target.closest('button')) return;
    const now = Date.now();
    if (now - lastTap < 350 && activeRoomId) {
      const r = ev.currentTarget.getBoundingClientRect();
      spawnHeart(ev.clientX - r.left, ev.clientY - r.top);
      socket.emit('live:room-react', { roomId: activeRoomId });
    }
    lastTap = now;
  });
  document.getElementById('liveHeartBtn').onclick = () => { if (!activeRoomId) return; spawnHeart(); socket.emit('live:room-react', { roomId: activeRoomId }); };
  document.getElementById('ttHeartBtn').onclick = () => { if (activeRoomId) socket.emit('live:room-react', { roomId: activeRoomId }); };

  document.getElementById('liveFollowBtn').onclick = async () => {
    if (!T.getToken()) return T.toast('စာရင်းသွင်းရန် အကောင့် အရင်ဝင်ပါ', false);
    const rm = allRooms.find((r) => r.id === activeRoomId); if (!rm) return;
    const d = await (await fetch(T.api('/api/live/follow'), { method: 'POST', headers: T.authHeaders(), body: JSON.stringify({ channelKey: rm.channelKey }) })).json();
    if (d.ok) {
      rm.isFollowing = d.following;
      document.getElementById('liveFollowBtn').textContent = d.following ? 'စာရင်းသွင်းပြီး' : 'စာရင်းသွင်းရန်';
      document.getElementById('liveFollowCnt').textContent = String(d.count);
      T.toast(d.following ? 'Channel ကို စာရင်းသွင်းပြီးပါပြီ (Live လွှင့်တိုင်း Noti ပို့ပေးမည်)' : 'စာရင်းသွင်းမှု ပယ်ဖျက်ပြီးပါပြီ');
    }
  };

  document.getElementById('liveChatForm').onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById('liveChatInp'), text = inp.value.trim();
    if (!text || !activeRoomId) return;
    inp.value = '';
    socket.emit('live:room-comment', { roomId: activeRoomId, token: T.getToken(), text }, (ack) => {
      if (ack && !ack.ok && ack.error) T.toast(ack.error, false);
    });
  };

  document.getElementById('liveFsBtn').onclick = () => {
    const st = document.getElementById('liveVideoStage');
    if (!document.fullscreenElement) st.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  };
  document.getElementById('liveTikTokBtn').onclick = () => {
    const host = document.getElementById('livePlayerHost'), ttHost = document.getElementById('ttVideoHost');
    while (host.firstChild) ttHost.appendChild(host.firstChild);
    document.getElementById('ttViewOv').classList.add('open');
  };
  document.getElementById('ttCloseBtn').onclick = () => {
    const host = document.getElementById('livePlayerHost'), ttHost = document.getElementById('ttVideoHost');
    while (ttHost.firstChild) host.appendChild(ttHost.firstChild);
    document.getElementById('ttViewOv').classList.remove('open');
  };
  document.getElementById('liveShareBtn').onclick = () => {
    navigator.clipboard?.writeText(location.href).catch(() => {});
    T.toast('Live Link ကို Copy ကူးပြီးပါပြီ');
  };
  document.getElementById('liveReportBtn').onclick = async () => {
    const rm = allRooms.find((r) => r.id === activeRoomId);
    const reason = prompt('တိုင်ကြားရသည့် အကြောင်းအရင်း ရေးပါ:', 'စည်းကမ်းချိုးဖောက်မှု');
    if (!reason || !reason.trim()) return;
    const d = await (await fetch(T.api('/api/live/report'), { method: 'POST', headers: T.authHeaders(), body: JSON.stringify({ roomId: activeRoomId, roomTitle: rm?.title || 'Live', reason: reason.trim() }) })).json();
    T.toast(d.ok ? 'တိုင်ကြားမှုကို Admin ထံ ပေးပို့ပြီးပါပြီ' : (d.error || 'Error'), d.ok);
  };

  // Dual-Payment Gift Modal
  async function openGiftModal() {
    if (!T.getToken()) return T.toast('လက်ဆောင်ပေးရန် အကောင့် အရင်ဝင်ပါ', false);
    const d = await (await fetch(T.api('/api/gifts/catalog'))).json();
    if (d.ok) { giftCatalog = d.gifts || []; banks = d.banks || []; }
    if (!selGift && giftCatalog.length) selGift = giftCatalog[0];
    const u = T.getUser();
    if (u) document.getElementById('giftWalletBal').textContent = `Wallet လက်ကျန်: ${Number(u.walletBalanceMmk || 0).toLocaleString()} MMK`;
    document.getElementById('giftBankSel').innerHTML = banks.map((b) => `<option value="${T.esc(b.name)}">${T.esc(b.name)} — ${T.esc(b.accountNumber)} (${T.esc(b.accountName)})</option>`).join('');
    const draw = () => {
      const gEl = document.getElementById('giftGrid');
      gEl.innerHTML = giftCatalog.map((g) => `<button type="button" class="gift-tile ${selGift?.id === g.id ? 'active' : ''}" data-gid="${T.esc(g.id)}"><div style="font-size:11px;font-weight:900;color:${T.esc(g.color)};">${T.esc(g.tier || 'GIFT').toUpperCase()}</div><strong style="display:block;font-size:12.5px;margin:3px 0;">${T.esc(g.label || g.name)}</strong><small style="color:var(--sub);">${Number(g.priceMmk) === 0 ? 'အခမဲ့' : Number(g.priceMmk).toLocaleString() + ' MMK'}</small></button>`).join('');
      gEl.querySelectorAll('[data-gid]').forEach((b) => { b.onclick = () => { selGift = giftCatalog.find((x) => x.id === b.dataset.gid); draw(); }; });
    };
    draw();
    document.getElementById('giftModal').classList.add('open');
  }
  document.getElementById('liveGiftOpenBtn').onclick = openGiftModal;
  document.getElementById('ttGiftBtn').onclick = openGiftModal;
  document.getElementById('giftCloseBtn').onclick = () => document.getElementById('giftModal').classList.remove('open');
  document.querySelectorAll('[data-gpay]').forEach((b) => {
    b.onclick = () => {
      giftPay = b.dataset.gpay;
      document.querySelectorAll('[data-gpay]').forEach((x) => x.classList.toggle('active', x === b));
      document.getElementById('giftBankBox').style.display = giftPay === 'bank' ? 'block' : 'none';
    };
  });
  document.getElementById('giftSlipFile').onchange = (e) => {
    const f = e.target.files?.[0]; if (!f) { giftSlipB64 = ''; return; }
    const r = new FileReader(); r.onload = () => { giftSlipB64 = String(r.result || ''); }; r.readAsDataURL(f);
  };
  document.getElementById('giftSendBtn').onclick = async () => {
    if (!selGift || !activeRoomId) return;
    const btn = document.getElementById('giftSendBtn');
    btn.disabled = true; btn.textContent = 'ပေးပို့နေသည်...';
    try {
      const d = await (await fetch(T.api('/api/live/gift'), {
        method: 'POST', headers: T.authHeaders(),
        body: JSON.stringify({
          roomId: activeRoomId, giftId: selGift.id,
          message: document.getElementById('giftMsgInp').value.trim(),
          paymentMethod: giftPay,
          bankName: document.getElementById('giftBankSel').value,
          txId: document.getElementById('giftTxInp').value.trim(),
          slipBase64: giftSlipB64,
        }),
      })).json();
      if (d.ok) {
        T.toast(d.message || 'လက်ဆောင် ပေးပို့ပြီးပါပြီ');
        document.getElementById('giftMsgInp').value = '';
        document.getElementById('giftModal').classList.remove('open');
      } else T.toast(d.error || 'Error', false);
    } finally { btn.disabled = false; btn.textContent = 'လက်ဆောင် ပေးပို့မည်'; }
  };

  fetch(T.api('/api/live/rooms'), { headers: T.authHeaders(), cache: 'no-store' }).then((r) => r.json()).then((d) => {
    if (d.ok) { allRooms = d.rooms || []; highlights = d.highlights || []; renderView(); }
  });
})();
