(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  let regCurUrl = null, trnCurUrl = null, hls = null;
  let curReg = null, curMatch = null, allHighlights = [];
  let regComments = [], trnComments = [];
  let mseObj = null, mseBuf = null, mseQueue = [];

  const panes = {
    regular: document.getElementById('paneRegularLive'),
    tournament: document.getElementById('paneTrnLive'),
    highlights: document.getElementById('paneHighlights'),
  };
  const tabs = {
    regular: document.getElementById('tabRegLive'),
    tournament: document.getElementById('tabTrnLive'),
    highlights: document.getElementById('tabHighlights'),
  };

  function setPane(p) {
    const key = panes[p] ? p : 'regular';
    Object.keys(panes).forEach((k) => {
      panes[k].style.display = k === key ? 'block' : 'none';
      tabs[k].classList.toggle('active', k === key);
    });
    history.replaceState(null, '', key === 'regular' ? '#live' : `#${key}`);
  }
  tabs.regular.onclick = () => setPane('regular');
  tabs.tournament.onclick = () => setPane('tournament');
  tabs.highlights.onclick = () => setPane('highlights');
  document.getElementById('jumpTrnFromReg').onclick = () => setPane('tournament');
  document.getElementById('jumpHlFromReg').onclick = () => setPane('highlights');

  if (location.hash === '#highlights') setPane('highlights');
  else if (location.hash === '#tournament') setPane('tournament');
  else setPane('regular');

  function embedFromUrl(url, type = '') {
    const raw = String(url || '').trim();
    if (!raw) return null;
    if (raw.startsWith('/uploads/') || /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(raw)) {
      return { kind: 'video', src: raw };
    }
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

  function mountPlayer(container, url, type) {
    if (hls) { hls.destroy(); hls = null; }
    const res = embedFromUrl(url, type);
    if (!res) {
      container.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-secondary);">Live Stream ချိတ်ဆက်နေပါသည်...</div>';
    } else if (res.kind === 'iframe') {
      container.innerHTML = `<iframe src="${window.TCG.escapeHtml(res.src)}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
    } else if (res.kind === 'tiktok') {
      container.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;"><strong>TikTok Live ချိတ်ဆက်ထားပါသည်</strong><a href="${window.TCG.escapeHtml(res.url)}" target="_blank" class="btn btn-primary">TikTok Live ဖွင့်ကြည့်မည်</a></div>`;
    } else {
      container.innerHTML = '<video class="tivo-vid" controls autoplay muted playsinline style="width:100%;height:100%;background:#000;"></video>';
      const v = container.querySelector('video');
      if (window.Hls && Hls.isSupported() && res.src.includes('.m3u8')) { hls = new Hls(); hls.loadSource(res.src); hls.attachMedia(v); }
      else v.src = res.src;
    }
  }

  // ---- PANE 1: REGULAR LIVE (YouTube / Facebook / TikTok ONLY — No Scoreboard!) ----
  function renderRegularLive(rl) {
    curReg = rl;
    const off = document.getElementById('regOfflineCard');
    const act = document.getElementById('regActiveWrap');
    if (!rl || !rl.isLive) {
      off.style.display = 'block';
      act.style.display = 'none';
      regCurUrl = null;
      return;
    }
    off.style.display = 'none';
    act.style.display = 'grid';
    document.getElementById('regTitle').textContent = rl.title || 'TIVO Live Stream';
    document.getElementById('regDesc').textContent = rl.description || '';
    updateReactionUI('regular', rl.likes, rl.reactions);

    const avail = [
      { key: 'youtube', label: 'YouTube Live', url: rl.youtubeUrl || '' },
      { key: 'facebook', label: 'Facebook Live', url: rl.facebookUrl || '' },
      { key: 'tiktok', label: 'TikTok Live', url: rl.tiktokUrl || '' },
    ].filter((x) => x.url.trim());

    const pillBox = document.getElementById('regSourcePills');
    if (avail.length > 1) {
      pillBox.style.display = 'flex';
      const preferred = avail.find((x) => x.url === regCurUrl) || avail.find((x) => x.key === rl.activePlatform) || avail[0];
      pillBox.innerHTML = avail.map((s) => `<button type="button" class="btn ${s.url === preferred.url ? 'btn-primary' : 'btn-ghost'} btn-sm rg-src" data-url="${window.TCG.escapeHtml(s.url)}" data-type="${s.key}">${s.label}</button>`).join('');
      pillBox.querySelectorAll('.rg-src').forEach((b) => {
        b.onclick = () => {
          regCurUrl = b.dataset.url;
          mountPlayer(document.getElementById('regPlayerContainer'), b.dataset.url, b.dataset.type);
          pillBox.querySelectorAll('.rg-src').forEach((x) => (x.className = x === b ? 'btn btn-primary btn-sm rg-src' : 'btn btn-ghost btn-sm rg-src'));
        };
      });
    } else {
      pillBox.style.display = 'none';
    }

    const chosen = avail.find((x) => x.key === rl.activePlatform) || avail[0];
    if (chosen && chosen.url !== regCurUrl) {
      regCurUrl = chosen.url;
      mountPlayer(document.getElementById('regPlayerContainer'), chosen.url, chosen.key);
    }
  }

  // ---- PANE 2: TOURNAMENT MATCH LIVE (Scoreboard + Record-to-Live!) ----
  function startMseRecordPlayer(mimeType, initChunk) {
    const box = document.getElementById('playerContainer');
    box.innerHTML = '<video id="mseLiveVid" autoplay muted playsinline controls style="width:100%;height:100%;background:#000;"></video>';
    const vid = document.getElementById('mseLiveVid');
    if (!window.MediaSource || !MediaSource.isTypeSupported(mimeType || 'video/webm; codecs="vp8, opus"')) {
      box.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#BAE6FD;padding:18px;text-align:center;">Match Record-to-Live တိုက်ရိုက်ထုတ်လွှင့်နေပါသည် (Chrome / Android Browser တွင် တိုက်ရိုက်ကြည့်နိုင်ပါသည်)</div>';
      return;
    }
    mseQueue = [];
    mseObj = new MediaSource();
    vid.src = URL.createObjectURL(mseObj);
    mseObj.addEventListener('sourceopen', () => {
      try {
        mseBuf = mseObj.addSourceBuffer(mimeType || 'video/webm; codecs="vp8, opus"');
        mseBuf.mode = 'sequence';
        mseBuf.addEventListener('updateend', flushMseQueue);
        if (initChunk) pushMseChunk(initChunk);
      } catch (_) {}
    });
  }

  function pushMseChunk(raw) {
    const arr = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
    mseQueue.push(arr);
    flushMseQueue();
  }

  function flushMseQueue() {
    if (!mseBuf || mseBuf.updating || !mseQueue.length) return;
    try { mseBuf.appendBuffer(mseQueue.shift()); } catch (_) {}
  }

  function renderMatch(lm) {
    curMatch = lm;
    const off = document.getElementById('liveOfflineCard');
    const act = document.getElementById('liveActiveWrap');
    if (!lm || !lm.isLive) {
      off.style.display = 'block';
      act.style.display = 'none';
      trnCurUrl = null;
      return;
    }
    off.style.display = 'none';
    act.style.display = 'grid';
    document.getElementById('teamAName').textContent = lm.teamA.name || 'Team A';
    document.getElementById('teamBName').textContent = lm.teamB.name || 'Team B';
    document.getElementById('teamALogo').src = lm.teamA.logo || '/assets/images/team-alpha.svg';
    document.getElementById('teamBLogo').src = lm.teamB.logo || '/assets/images/team-omega.svg';
    document.getElementById('teamAScore').textContent = lm.teamA.score;
    document.getElementById('teamBScore').textContent = lm.teamB.score;
    document.getElementById('matchFormatLabel').textContent = lm.formatLabel || 'TOURNAMENT MATCH';
    document.getElementById('matchTitle').textContent = lm.matchTitle || lm.game;
    document.getElementById('matchSub').textContent = lm.recordLiveActive ? `${lm.game || ''} • Direct Game Record Live` : (lm.game || '');
    updateReactionUI('tournament', lm.likes, lm.reactions);

    if (lm.recordLiveActive) return;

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
      const activeSrc = avail.find((x) => x.url === trnCurUrl) || avail[0];
      pillBox.innerHTML = avail.map((s) => `<button type="button" class="btn ${s.url === activeSrc.url ? 'btn-primary' : 'btn-ghost'} btn-sm lv-src-btn" data-url="${window.TCG.escapeHtml(s.url)}" data-type="${s.key}">${s.label}</button>`).join('');
      pillBox.querySelectorAll('.lv-src-btn').forEach((b) => {
        b.onclick = () => {
          trnCurUrl = b.dataset.url;
          mountPlayer(document.getElementById('playerContainer'), b.dataset.url, b.dataset.type);
          pillBox.querySelectorAll('.lv-src-btn').forEach((x) => (x.className = x === b ? 'btn btn-primary btn-sm lv-src-btn' : 'btn btn-ghost btn-sm lv-src-btn'));
        };
      });
    } else {
      pillBox.style.display = 'none';
    }

    const chosen = avail[0] || { url: lm.streamUrl, key: lm.streamType };
    if (chosen.url && chosen.url !== trnCurUrl) {
      trnCurUrl = chosen.url;
      mountPlayer(document.getElementById('playerContainer'), chosen.url, chosen.key);
    }
  }

  function updateReactionUI(channel, likes, reactions) {
    const r = reactions || { like: likes || 0, love: 0, fire: 0 };
    const summary = `👍 ${Number(r.like || 0).toLocaleString()} • ❤️ ${Number(r.love || 0).toLocaleString()} • 🔥 ${Number(r.fire || 0).toLocaleString()}`;
    if (channel === 'regular') {
      document.getElementById('regReactSummary').textContent = summary;
    } else {
      document.getElementById('trnReactSummary').textContent = summary;
      document.getElementById('likeCount').textContent = Number(likes || 0).toLocaleString();
    }
  }

  // Facebook-style Reactions & Action Buttons
  document.querySelectorAll('.fb-react-chip').forEach((btn) => {
    btn.onclick = () => socket.emit('live:react', { channel: btn.dataset.rchan, reaction: btn.dataset.rtype });
  });
  document.getElementById('regLikeBtn').onclick = () => {
    document.getElementById('regLikeBtn').classList.add('liked');
    socket.emit('live:react', { channel: 'regular', reaction: 'like' });
  };
  document.getElementById('likeBtn').onclick = () => {
    document.getElementById('likeBtn').classList.add('liked');
    socket.emit('live:react', { channel: 'tournament', reaction: 'like' });
  };
  document.getElementById('regFocusCommentBtn').onclick = () => document.getElementById('regChatInput').focus();
  document.getElementById('trnFocusCommentBtn').onclick = () => document.getElementById('chatInput').focus();
  document.getElementById('regShareBtn').onclick = () => window.TCG.openShareSheet({ title: curReg?.title || 'TIVO Live', text: curReg?.description || 'TIVO Live ဝင်ကြည့်ပါ!', url: `${location.origin}/live.html#live` });
  document.getElementById('shareLiveBtn').onclick = () => window.TCG.openShareSheet({ title: curMatch?.matchTitle || 'TIVO Tournament Live', text: 'ပြိုင်ပွဲတိုက်ရိုက် ဝင်ကြည့်ပါ!', url: `${location.origin}/live.html#tournament` });

  const reportStream = async (label) => {
    const reason = await window.TCG.promptDialog({ title: 'တိုင်ကြားရန်', message: `${label} နှင့်ပတ်သက်၍ တိုင်ကြားလိုသော အကြောင်းအရင်းရေးပါ။`, placeholder: 'အကြောင်းအရင်း...', confirmText: 'တိုင်ကြားမည်' });
    if (!reason) return;
    await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ commentId: 'stream', reportedUserId: 'STREAM', reportedUserName: label, commentText: reason, reason, reporterId: user.userId }) });
    window.TCG.showToast('တိုင်ကြားမှု ပေးပို့ပြီးပါပြီ။');
  };
  document.getElementById('regReportStreamBtn').onclick = () => reportStream('Regular Live');
  document.getElementById('trnReportStreamBtn').onclick = () => reportStream('Tournament Live');

  // ---- COMMENTS RENDERER (Separated Channels + Reply + Report) ----
  function renderChannelComments(channel, list) {
    const el = document.getElementById(channel === 'regular' ? 'regChatMessages' : 'chatMessages');
    const cntEl = document.getElementById(channel === 'regular' ? 'regCommentCount' : 'trnCommentCount');
    if (cntEl) cntEl.textContent = list.length;
    el.innerHTML = list.map((c) => `
      <div class="chat-row">
        <div class="chat-row-left">
          <img class="chat-avatar" src="${c.avatar || '/assets/images/tivo-logo.svg'}" alt="" />
          <div>
            <div class="chat-author">${window.TCG.escapeHtml(c.userName)}<span class="chat-time">${window.TCG.timeAgo(c.createdAt)}</span></div>
            <div class="chat-body">${window.TCG.escapeHtml(c.text)}</div>
          </div>
        </div>
        <button type="button" class="chat-report-btn" data-cid="${c.id}" data-uid="${window.TCG.escapeHtml(c.userId)}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-text="${window.TCG.escapeHtml(c.text)}">တိုင်မည်</button>
      </div>`).join('');
    el.scrollTop = el.scrollHeight;
    el.querySelectorAll('.chat-report-btn').forEach((b) => {
      b.onclick = async () => {
        const reason = await window.TCG.promptDialog({ title: 'မှတ်ချက် တိုင်ကြားရန်', message: 'တိုင်ကြားလိုသည့် အကြောင်းအရင်းကို ရေးထည့်ပါ။', defaultValue: 'မသင့်လျော်သောမှတ်ချက်', confirmText: 'တိုင်ကြားမည်' });
        if (!reason) return;
        await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ commentId: b.dataset.cid, reportedUserId: b.dataset.uid, reportedUserName: b.dataset.uname, commentText: b.dataset.text, reason, reporterId: user.userId }) });
        window.TCG.showToast('တိုင်ကြားပြီးပါပြီ။');
      };
    });
  }

  function applyBan(ban) {
    ['regBanNotice', 'banNotice'].forEach((id) => {
      const bn = document.getElementById(id);
      if (!bn) return;
      if (!ban) { bn.style.display = 'none'; }
      else {
        bn.style.display = 'block';
        bn.innerHTML = `<div class="alert alert-danger" style="margin:0;font-size:12px;">${ban.permanent ? 'အကောင့်အမြဲတမ်းပိတ်ထားပါသည်။' : `${ban.hours} နာရီ ယာယီပိတ်ထားပါသည်။`}</div>`;
      }
    });
    ['regChatInput', 'regChatSendBtn', 'chatInput', 'chatSendBtn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = Boolean(ban);
    });
  }

  function bindChatForm(formId, inputId, channel) {
    document.getElementById(formId).onsubmit = (e) => {
      e.preventDefault();
      const inp = document.getElementById(inputId);
      const text = inp.value.trim();
      if (!text) return;
      socket.emit('live:comment', { channel, userId: user.userId, userName: user.name, avatar: user.avatar, text }, (ack) => {
        if (!ack?.ok) { window.TCG.alertDialog({ title: 'သတိပေးချက်', message: ack?.error || 'မှတ်ချက်ပို့မရပါ။' }); if (ack?.ban) applyBan(ack.ban); }
        else inp.value = '';
      });
    };
  }
  bindChatForm('regChatForm', 'regChatInput', 'regular');
  bindChatForm('chatForm', 'chatInput', 'tournament');

  // ---- PANE 3: VIDEO HIGHLIGHTS (Direct Uploaded Videos + Title + Description) ----
  const hlPlayerBox = document.getElementById('hlPlayerBox');
  function playHighlightInPage(item) {
    hlPlayerBox.style.display = 'block';
    document.getElementById('hlPlayerTitle').textContent = item.title;
    document.getElementById('hlPlayerSummary').textContent = item.summary || '';
    document.getElementById('hlPlayerShareBtn').onclick = () =>
      window.TCG.openShareSheet({ title: item.title, text: item.summary || 'TIVO Highlight Video', url: item.videoUrl?.startsWith('http') ? item.videoUrl : `${location.origin}/live.html#highlights` });
    const stage = document.getElementById('hlPlayerStage');
    const emb = embedFromUrl(item.videoUrl);
    if (!emb) {
      stage.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#94A3B8;">ဗီဒီယိုဖိုင် မရှိပါ</div>';
    } else if (emb.kind === 'iframe') {
      stage.innerHTML = `<iframe src="${window.TCG.escapeHtml(emb.src)}" style="width:100%;height:100%;border:none;" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
    } else if (emb.kind === 'tiktok') {
      stage.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;"><strong>TikTok Highlight</strong><a href="${window.TCG.escapeHtml(emb.url)}" target="_blank" class="btn btn-primary">TikTok တွင် ဖွင့်ကြည့်မည်</a></div>`;
    } else {
      stage.innerHTML = `<video src="${window.TCG.escapeHtml(emb.src)}" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.getElementById('closeHlPlayerBtn').onclick = () => { hlPlayerBox.style.display = 'none'; document.getElementById('hlPlayerStage').innerHTML = ''; };

  async function loadHighlights(q = '') {
    const d = await (await fetch(window.TCG.api(`/api/highlights?q=${encodeURIComponent(q)}`))).json();
    allHighlights = d.items || [];
    const grid = document.getElementById('liveHighlightsGrid');
    grid.innerHTML = allHighlights.length
      ? allHighlights.map((item) => `
        <article class="yt-video-card" data-hid="${item.id}">
          <div class="yt-thumb-wrap">
            ${item.isUploadedFile && item.videoUrl ? `<video src="${window.TCG.escapeHtml(item.videoUrl)}#t=0.5" muted preload="metadata" style="width:100%;height:100%;object-fit:cover;"></video>` : `<img src="${item.thumbnail || '/assets/images/tivo-logo.svg'}" alt="" />`}
            <div class="yt-play-badge"><div class="yt-play-circle"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg></div></div>
          </div>
          <div style="padding:12px;">
            <div style="font-size:14px;font-weight:900;line-height:1.35;color:#F8FAFC;">${window.TCG.escapeHtml(item.title)}</div>
            ${item.summary ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${window.TCG.escapeHtml(item.summary)}</div>` : ''}
            <div style="font-size:11px;color:var(--text-muted);margin-top:6px;">${window.TCG.escapeHtml(item.game || 'Esports')} • ${window.TCG.timeAgo(item.createdAt)}</div>
          </div>
        </article>`).join('')
      : '<div style="grid-column:1/-1;text-align:center;padding:30px;color:var(--text-secondary);font-size:13px;">Highlight ဗီဒီယို မတင်ရသေးပါ။</div>';
    grid.querySelectorAll('.yt-video-card').forEach((card) => {
      card.onclick = () => { const it = allHighlights.find((x) => x.id === card.dataset.hid); if (it) playHighlightInPage(it); };
    });
  }
  document.getElementById('liveHlSearch').oninput = (e) => loadHighlights(e.target.value.trim());

  // INITIAL FETCH
  const st = await (await fetch(window.TCG.api(`/api/live/state?userId=${encodeURIComponent(user.userId)}`), { headers: window.TCG.authHeaders() })).json();
  regComments = st.regularComments || [];
  trnComments = st.comments || [];
  renderRegularLive(st.regularLive);
  renderMatch(st.liveMatch);
  renderChannelComments('regular', regComments);
  renderChannelComments('tournament', trnComments);
  applyBan(st.ban);
  loadHighlights();

  // Auto-switch to Tournament Live if only Tournament Live is active and Regular Live is offline
  if (!st.regularLive?.isLive && st.liveMatch?.isLive && location.hash !== '#highlights') {
    setPane('tournament');
  }

  // SOCKET LISTENERS
  socket.on('live:viewers', (n) => {
    const v = Math.max(1, n);
    ['regViewerCount', 'regChatWatching', 'viewerCount', 'chatWatching'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
    });
  });
  socket.on('regular-live:updated', renderRegularLive);
  socket.on('live:match-updated', renderMatch);
  socket.on('live:reactions-updated', ({ channel, likes, reactions }) => updateReactionUI(channel, likes, reactions));
  socket.on('live:new-comment', (c) => {
    if (c.channel === 'regular') { regComments.push(c); renderChannelComments('regular', regComments.slice(-100)); }
    else { trnComments.push(c); renderChannelComments('tournament', trnComments.slice(-100)); }
  });
  socket.on('live:comments-sync', (l) => { trnComments = l; renderChannelComments('tournament', trnComments); });
  socket.on('live:user-banned', (b) => { if (b.userId === user.userId) applyBan(b); });
  socket.on('live:user-unbanned', ({ userId }) => { if (userId === user.userId) applyBan(null); });
  socket.on('highlights:updated', () => loadHighlights());
  socket.on('live:record-started', ({ mimeType, initChunk }) => startMseRecordPlayer(mimeType, initChunk));
  socket.on('live:record-chunk', ({ chunk }) => pushMseChunk(chunk));
  socket.on('live:record-stopped', () => { mseObj = null; mseBuf = null; mseQueue = []; });
})();
