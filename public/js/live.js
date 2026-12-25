(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  let curUrl = null, hls = null, curMatch = null, allHighlights = [];
  let activePane = location.hash === '#highlights' ? 'highlights' : 'live';

  const lhTrack = document.getElementById('lhTrack');
  const tabLive = document.getElementById('tabPaneLive');
  const tabHl = document.getElementById('tabPaneHighlights');
  const offlineCard = document.getElementById('liveOfflineCard');
  const activeWrap = document.getElementById('liveActiveWrap');
  const chatMessages = document.getElementById('chatMessages');
  const chatInput = document.getElementById('chatInput');
  const chatSendBtn = document.getElementById('chatSendBtn');
  const hlPlayerBox = document.getElementById('hlPlayerBox');

  function setPane(pane) {
    activePane = pane === 'highlights' ? 'highlights' : 'live';
    lhTrack.classList.toggle('show-highlights', activePane === 'highlights');
    tabLive.classList.toggle('active', activePane === 'live');
    tabHl.classList.toggle('active', activePane === 'highlights');
    history.replaceState(null, '', activePane === 'highlights' ? '#highlights' : '#live');
  }
  tabLive.onclick = () => setPane('live');
  tabHl.onclick = () => setPane('highlights');
  document.getElementById('jumpToHighlightsBtn').onclick = () => setPane('highlights');

  // Horizontal Touch Swipe Support (Swipe Left -> Highlights, Swipe Right -> Live)
  let touchStartX = 0, touchStartY = 0;
  const vp = document.getElementById('lhViewport');
  vp.addEventListener('touchstart', (e) => {
    if (!e.touches?.length) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  vp.addEventListener('touchend', (e) => {
    if (!e.changedTouches?.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && activePane === 'live') setPane('highlights');
      else if (dx > 0 && activePane === 'highlights') setPane('live');
    }
  }, { passive: true });

  setPane(activePane);

  function embedFromUrl(url, type = '') {
    const raw = String(url || '').trim();
    if (!raw) return null;
    const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (type === 'youtube' || yt) return { kind: 'iframe', src: `https://www.youtube.com/embed/${yt ? yt[1] : raw}?autoplay=1&playsinline=1` };
    if (type === 'facebook' || raw.includes('facebook.com') || raw.includes('fb.watch')) {
      return { kind: 'iframe', src: raw.includes('plugins/video.php') ? raw : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(raw)}&show_text=false&autoplay=true` };
    }
    if (type === 'tiktok' || raw.includes('tiktok.com')) {
      const m = raw.match(/\/video\/(\d+)/);
      return m ? { kind: 'iframe', src: `https://www.tiktok.com/embed/v2/${m[1]}` } : { kind: 'tiktok', url: raw };
    }
    if (type === 'iframe') return { kind: 'iframe', src: raw };
    return { kind: 'video', src: raw };
  }

  function renderMatch(lm) {
    curMatch = lm;
    if (!lm || !lm.isLive) {
      offlineCard.style.display = 'block';
      activeWrap.style.display = 'none';
      if (hls) { hls.destroy(); hls = null; }
      curUrl = null;
      return;
    }
    offlineCard.style.display = 'none';
    activeWrap.style.display = 'grid';
    document.getElementById('teamAName').textContent = lm.teamA.name || 'Team A';
    document.getElementById('teamBName').textContent = lm.teamB.name || 'Team B';
    document.getElementById('teamALogo').src = lm.teamA.logo || '/assets/images/team-alpha.svg';
    document.getElementById('teamBLogo').src = lm.teamB.logo || '/assets/images/team-omega.svg';
    document.getElementById('teamAScore').textContent = lm.teamA.score;
    document.getElementById('teamBScore').textContent = lm.teamB.score;
    document.getElementById('matchFormatLabel').textContent = lm.formatLabel || '';
    document.getElementById('matchTitle').textContent = lm.matchTitle || lm.game;
    document.getElementById('matchSub').textContent = lm.game || '';
    document.getElementById('likeCount').textContent = Number(lm.likes || 0).toLocaleString();

    const srcs = lm.streamSources || {};
    const avail = [
      { key: 'youtube', label: 'YouTube Live', url: srcs.youtube || (lm.streamType === 'youtube' ? lm.streamUrl : '') },
      { key: 'facebook', label: 'Facebook Live', url: srcs.facebook || (lm.streamType === 'facebook' ? lm.streamUrl : '') },
      { key: 'tiktok', label: 'TikTok Live', url: srcs.tiktok || (lm.streamType === 'tiktok' ? lm.streamUrl : '') },
      { key: 'hls', label: 'Direct Stream', url: srcs.hls || (lm.streamType === 'hls' ? lm.streamUrl : '') },
    ].filter((x) => x.url && x.url.trim());

    const pillBox = document.getElementById('liveSourcePills');
    if (avail.length > 1) {
      pillBox.style.display = 'flex';
      const activeSrc = avail.find((x) => x.url === curUrl) || avail[0];
      pillBox.innerHTML = avail.map((s) => `<button type="button" class="btn ${s.url === activeSrc.url ? 'btn-primary' : 'btn-ghost'} btn-sm lv-src-btn" data-url="${window.TCG.escapeHtml(s.url)}" data-type="${s.key}">${s.label}</button>`).join('');
      pillBox.querySelectorAll('.lv-src-btn').forEach((b) => {
        b.onclick = () => { curUrl = null; mountStreamPlayer(b.dataset.url, b.dataset.type); pillBox.querySelectorAll('.lv-src-btn').forEach((x) => (x.className = x === b ? 'btn btn-primary btn-sm lv-src-btn' : 'btn btn-ghost btn-sm lv-src-btn')); };
      });
    } else {
      pillBox.style.display = 'none';
    }

    const chosen = avail[0] || { url: lm.streamUrl, key: lm.streamType };
    if (chosen.url === curUrl) return;
    mountStreamPlayer(chosen.url, chosen.key);
  }

  function mountStreamPlayer(url, type) {
    curUrl = url;
    if (hls) { hls.destroy(); hls = null; }
    const box = document.getElementById('playerContainer');
    const res = embedFromUrl(url, type);
    if (!res) {
      box.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-secondary);">Live Stream ချိတ်ဆက်နေပါသည်...</div>';
    } else if (res.kind === 'iframe') {
      box.innerHTML = `<iframe src="${window.TCG.escapeHtml(res.src)}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
    } else if (res.kind === 'tiktok') {
      box.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;"><strong>TikTok Live ချိတ်ဆက်ထားပါသည်</strong><a href="${window.TCG.escapeHtml(res.url)}" target="_blank" class="btn btn-primary">TikTok Live ဖွင့်ကြည့်မည်</a></div>`;
    } else {
      box.innerHTML = '<video id="lvEl" controls autoplay muted playsinline></video>';
      const v = document.getElementById('lvEl');
      if (window.Hls && Hls.isSupported() && res.src.includes('.m3u8')) { hls = new Hls(); hls.loadSource(res.src); hls.attachMedia(v); }
      else v.src = res.src;
    }
  }

  function playHighlightInPage(item) {
    hlPlayerBox.style.display = 'block';
    document.getElementById('hlPlayerTitle').textContent = item.title;
    document.getElementById('hlPlayerSummary').textContent = item.summary || '';
    document.getElementById('hlPlayerShareBtn').onclick = () =>
      window.TCG.openShareSheet({ title: item.title, text: 'TIVO Highlight Replay', url: item.videoUrl || location.href });
    const stage = document.getElementById('hlPlayerStage');
    const emb = embedFromUrl(item.videoUrl);
    if (!emb) {
      stage.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#94A3B8;">ဗီဒီယို Link မရှိပါ</div>';
    } else if (emb.kind === 'iframe') {
      stage.innerHTML = `<iframe src="${window.TCG.escapeHtml(emb.src)}" style="width:100%;height:100%;border:none;" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
    } else if (emb.kind === 'tiktok') {
      stage.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;"><strong>TikTok Highlight</strong><a href="${window.TCG.escapeHtml(emb.url)}" target="_blank" class="btn btn-primary">TikTok တွင် ဖွင့်ကြည့်မည်</a></div>`;
    } else {
      stage.innerHTML = `<video src="${window.TCG.escapeHtml(emb.src)}" controls autoplay playsinline style="width:100%;height:100%;"></video>`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.getElementById('closeHlPlayerBtn').onclick = () => {
    hlPlayerBox.style.display = 'none';
    document.getElementById('hlPlayerStage').innerHTML = '';
  };

  async function loadHighlights(q = '') {
    const d = await (await fetch(window.TCG.api(`/api/highlights?q=${encodeURIComponent(q)}`))).json();
    allHighlights = d.items || [];
    const grid = document.getElementById('liveHighlightsGrid');
    grid.innerHTML = allHighlights.length
      ? allHighlights.map((item) => `
        <article class="yt-video-card" data-hid="${item.id}">
          <div class="yt-thumb-wrap">
            <img src="${item.thumbnail || '/assets/images/tivo-logo.svg'}" alt="" />
            <div class="yt-play-badge"><div class="yt-play-circle"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg></div></div>
          </div>
          <div style="padding:12px;">
            <div style="font-size:13.5px;font-weight:800;line-height:1.35;">${window.TCG.escapeHtml(item.title)}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;">${window.TCG.escapeHtml(item.game || 'Esports')} • ${window.TCG.timeAgo(item.createdAt)}</div>
          </div>
        </article>`).join('')
      : '<div style="grid-column:1/-1;text-align:center;padding:30px;color:var(--text-secondary);font-size:13px;">Highlight ဗီဒီယို မတင်ရသေးပါ။</div>';

    grid.querySelectorAll('.yt-video-card').forEach((card) => {
      card.onclick = () => { const it = allHighlights.find((x) => x.id === card.dataset.hid); if (it) playHighlightInPage(it); };
    });
  }
  document.getElementById('liveHlSearch').oninput = (e) => loadHighlights(e.target.value.trim());

  function renderComments(list) {
    chatMessages.innerHTML = list.map((c) => `
      <div class="chat-row">
        <div class="chat-row-left">
          <img class="chat-avatar" src="${c.avatar || '/assets/images/tivo-logo.svg'}" alt="" />
          <div><div class="chat-author">${window.TCG.escapeHtml(c.userName)}<span class="chat-time">${window.TCG.timeAgo(c.createdAt)}</span></div><div class="chat-body">${window.TCG.escapeHtml(c.text)}</div></div>
        </div>
        <button type="button" class="chat-report-btn" data-cid="${c.id}" data-uid="${window.TCG.escapeHtml(c.userId)}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-text="${window.TCG.escapeHtml(c.text)}">တိုင်မည်</button>
      </div>`).join('');
    chatMessages.scrollTop = chatMessages.scrollHeight;
    chatMessages.querySelectorAll('.chat-report-btn').forEach((b) => {
      b.onclick = async () => {
        const reason = await window.TCG.promptDialog({
          title: 'မှတ်ချက် တိုင်ကြားရန်',
          message: 'တိုင်ကြားလိုသည့် အကြောင်းအရင်းကို ရေးထည့်ပါ။',
          defaultValue: 'မသင့်လျော်သောမှတ်ချက်',
          confirmText: 'တိုင်ကြားမည်',
        });
        if (!reason) return;
        await fetch(window.TCG.api('/api/live/report'), {
          method: 'POST', headers: window.TCG.authHeaders(),
          body: JSON.stringify({ commentId: b.dataset.cid, reportedUserId: b.dataset.uid, reportedUserName: b.dataset.uname, commentText: b.dataset.text, reason, reporterId: user.userId }),
        });
        window.TCG.showToast('တိုင်ကြားပြီးပါပြီ။');
      };
    });
  }

  function applyBan(ban) {
    const bn = document.getElementById('banNotice');
    if (!ban) { bn.style.display = 'none'; chatInput.disabled = false; chatSendBtn.disabled = false; return; }
    bn.style.display = 'block';
    bn.innerHTML = `<div class="alert alert-danger" style="margin:0;font-size:12px;">${ban.permanent ? 'အကောင့်အမြဲတမ်းပိတ်ထားပါသည်။' : `${ban.hours} နာရီ ယာယီပိတ်ထားပါသည်။`}</div>`;
    chatInput.disabled = true; chatSendBtn.disabled = true;
  }

  const st = await (await fetch(window.TCG.api(`/api/live/state?userId=${encodeURIComponent(user.userId)}`), { headers: window.TCG.authHeaders() })).json();
  let cache = st.comments || [];
  renderMatch(st.liveMatch);
  renderComments(cache);
  applyBan(st.ban);
  loadHighlights();

  document.getElementById('chatForm').onsubmit = (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    socket.emit('live:comment', { userId: user.userId, userName: user.name, avatar: user.avatar, text }, (ack) => {
      if (!ack?.ok) { window.TCG.alertDialog({ title: 'သတိပေးချက်', message: ack?.error || 'မှတ်ချက်ပို့မရပါ။' }); if (ack?.ban) applyBan(ack.ban); }
      else chatInput.value = '';
    });
  };
  document.getElementById('likeBtn').onclick = () => socket.emit('live:like');
  document.getElementById('shareLiveBtn').onclick = () => window.TCG.openShareSheet({ title: curMatch?.matchTitle || 'TIVO Live Arena', text: 'တိုက်ရိုက်ပွဲစဉ် ဝင်ကြည့်ပါ!', url: location.href });

  socket.on('live:viewers', (n) => { const v = Math.max(1, n); document.getElementById('viewerCount').textContent = v; document.getElementById('chatWatching').textContent = v; });
  socket.on('live:match-updated', renderMatch);
  socket.on('live:likes-updated', (n) => (document.getElementById('likeCount').textContent = n));
  socket.on('live:new-comment', (c) => { cache.push(c); renderComments(cache.slice(-80)); });
  socket.on('live:comments-sync', (l) => { cache = l; renderComments(cache); });
  socket.on('live:user-banned', (b) => { if (b.userId === user.userId) applyBan(b); });
  socket.on('live:user-unbanned', ({ userId }) => { if (userId === user.userId) applyBan(null); });
})();
