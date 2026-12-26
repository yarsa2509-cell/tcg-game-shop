(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  let regCurUrl = null, trnCurUrl = null, hls = null;
  let curReg = null, curMatch = null, allHighlights = [];
  let regComments = [], trnComments = [];
  let myReactions = { regular: null, tournament: null };
  let reactData = {
    regular: { likes: 0, reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 } },
    tournament: { likes: 0, reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 } },
  };
  let replyTarget = { regular: '', tournament: '' };
  let mseObj = null, mseBuf = null, mseQueue = [];

  // Authentic High-Res Facebook 6 Reaction SVGs
  const REACT_DEFS = [
    {
      key: 'like', i18n: 'fb_like', color: '#38BDF8',
      svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#1877F2"/><path d="M13 18.5h-2.5c-.8 0-1.5.7-1.5 1.5v8.5c0 .8.7 1.5 1.5 1.5H13V18.5zm3 0V30h8.6c1.2 0 2.2-.8 2.5-2l1.4-6.4c.3-1.4-.7-2.7-2.2-2.7h-4.7l.9-4.2c.2-1-.3-2.1-1.3-2.5-.8-.3-1.7 0-2.1.8L16 18.5z" fill="#FFF"/></svg>`,
    },
    {
      key: 'love', i18n: 'fb_love', color: '#F43F5E',
      svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F33E58"/><path d="M20 30.2l-1.4-1.3C12.8 23.7 9.5 20.6 9.5 16.5c0-3.2 2.5-5.7 5.7-5.7 1.9 0 3.7.9 4.8 2.4 1.1-1.5 2.9-2.4 4.8-2.4 3.2 0 5.7 2.5 5.7 5.7 0 4.1-3.3 7.2-9.1 12.4L20 30.2z" fill="#FFF"/></svg>`,
    },
    {
      key: 'haha', i18n: 'fb_haha', color: '#FACC15',
      svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><path d="M11 15l4 2-4 2M29 15l-4 2 4 2" stroke="#1E1B18" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M10.5 21.5h19c0 5.6-4.2 10-9.5 10s-9.5-4.4-9.5-10z" fill="#2A1C12"/><path d="M14.5 28.5c1.5-1.4 3.4-2.1 5.5-2.1s4 .7 5.5 2.1c-1.5 1.8-3.4 2.8-5.5 2.8s-4-1-5.5-2.8z" fill="#F43F5E"/></svg>`,
    },
    {
      key: 'wow', i18n: 'fb_wow', color: '#FACC15',
      svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><path d="M11 12.5c1.2-1.4 3.2-1.8 4.8-1M29 12.5c-1.2-1.4-3.2-1.8-4.8-1" stroke="#3B250F" stroke-width="2.1" stroke-linecap="round" fill="none"/><ellipse cx="14.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="25.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="20" cy="27.2" rx="4.4" ry="5.6" fill="#2A1C12"/></svg>`,
    },
    {
      key: 'sad', i18n: 'fb_sad', color: '#60A5FA',
      svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><path d="M11 14c1.6-.2 3-.9 4.2-2M29 14c-1.6-.2-3-.9-4.2-2" stroke="#3B250F" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="14.5" cy="18.5" r="2.2" fill="#1E1B18"/><circle cx="25.5" cy="18.5" r="2.2" fill="#1E1B18"/><path d="M14.5 28c1.5-2.2 3.4-3.2 5.5-3.2s4 1 5.5 3.2" stroke="#2A1C12" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M29.2 21c0 0 3.3 4.2 3.3 6.3a3.3 3.3 0 1 1-6.6 0c0-2.1 3.3-6.3 3.3-6.3z" fill="#38BDF8"/></svg>`,
    },
    {
      key: 'angry', i18n: 'fb_angry', color: '#FB923C',
      svg: `<svg viewBox="0 0 40 40"><defs><linearGradient id="angG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#E53935"/><stop offset="100%" stop-color="#F7931E"/></linearGradient></defs><circle cx="20" cy="20" r="20" fill="url(#angG)"/><path d="M10.5 14.5l6.5 3M29.5 14.5l-6.5 3" stroke="#240F0A" stroke-width="2.6" stroke-linecap="round"/><circle cx="14.5" cy="20.5" r="2.2" fill="#240F0A"/><circle cx="25.5" cy="20.5" r="2.2" fill="#240F0A"/><path d="M14.5 28.8c1.8-1.6 3.6-2.2 5.5-2.2s3.7.6 5.5 2.2" stroke="#240F0A" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>`,
    },
  ];
  const REACT_MAP = Object.fromEntries(REACT_DEFS.map((r) => [r.key, r]));
  const LIKE_OUTLINE_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>`;

  const t = (k, fb = '') => (window.TCG_I18N ? window.TCG_I18N.t(k) : fb);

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

  // ---- AUTHENTIC FACEBOOK 1-PER-USER LIKE + HOLD 6-REACTION DOCK ----
  function renderReactionUI(channel) {
    const isReg = channel === 'regular';
    const statsEl = document.getElementById(isReg ? 'regReactStats' : 'trnReactStats');
    const btnEl = document.getElementById(isReg ? 'regLikeBtn' : 'likeBtn');
    const dockEl = document.getElementById(isReg ? 'regReactDock' : 'trnReactDock');
    const d = reactData[channel] || { likes: 0, reactions: {} };
    const mine = myReactions[channel];

    // 1. Stats Bar: stacked active orbs + exact count
    const sortedActive = REACT_DEFS.filter((r) => Number(d.reactions?.[r.key] || 0) > 0)
      .sort((a, b) => (d.reactions[b.key] || 0) - (d.reactions[a.key] || 0));
    const topOrbs = (sortedActive.length ? sortedActive.slice(0, 3) : [REACT_DEFS[0]])
      .map((r) => `<span class="fb-react-orb">${r.svg}</span>`).join('');
    statsEl.innerHTML = `<span class="fb-react-stack">${topOrbs}</span><span style="margin-left:6px;font-weight:800;color:#E2E8F0;">${Number(d.likes || 0).toLocaleString()}</span>`;

    // 2. Main Like Button reflects user's active single reaction (or neutral outline if none)
    if (mine && REACT_MAP[mine]) {
      const def = REACT_MAP[mine];
      btnEl.classList.add('liked');
      btnEl.style.color = def.color;
      btnEl.innerHTML = `<span style="width:19px;height:19px;display:inline-flex;">${def.svg}</span><span>${window.TCG.escapeHtml(t(def.i18n, def.key))}</span>`;
    } else {
      btnEl.classList.remove('liked');
      btnEl.style.color = '';
      btnEl.innerHTML = `${LIKE_OUTLINE_SVG}<span>${window.TCG.escapeHtml(t('fb_like', 'Like'))}</span>`;
    }

    // 3. Build 6-Reaction Dock inside dockEl
    dockEl.innerHTML = REACT_DEFS.map((r) => `
      <button type="button" class="fb-dock-btn" data-chan="${channel}" data-rkey="${r.key}" aria-label="${window.TCG.escapeHtml(t(r.i18n, r.key))}">
        <span class="fb-dock-tip">${window.TCG.escapeHtml(t(r.i18n, r.key))}</span>
        ${r.svg}
      </button>`).join('');
    dockEl.querySelectorAll('.fb-dock-btn').forEach((rb) => {
      rb.onclick = (e) => {
        e.stopPropagation();
        dockEl.classList.remove('open');
        sendReaction(channel, rb.dataset.rkey, 'pick');
      };
    });
  }

  function sendReaction(channel, reaction, mode) {
    socket.emit('live:react', { channel, userId: user.userId, reaction, mode }, (ack) => {
      if (ack?.ok) {
        myReactions[channel] = ack.myReaction;
        reactData[channel] = { likes: ack.likes, reactions: ack.reactions };
        renderReactionUI(channel);
      }
    });
  }

  function setupHoldAndToggle(channel, wrapId, btnId, dockId) {
    const wrap = document.getElementById(wrapId);
    const btn = document.getElementById(btnId);
    const dock = document.getElementById(dockId);
    let holdTimer = null;
    let hoverTimer = null;
    let openedByHold = false;

    // Mobile Long-Press (320ms hold -> opens 6-Reaction Dock)
    btn.addEventListener('touchstart', () => {
      openedByHold = false;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        openedByHold = true;
        dock.classList.add('open');
        if (navigator.vibrate) navigator.vibrate(25);
      }, 320);
    }, { passive: true });
    btn.addEventListener('touchend', () => clearTimeout(holdTimer), { passive: true });
    btn.addEventListener('touchmove', () => clearTimeout(holdTimer), { passive: true });
    btn.addEventListener('contextmenu', (e) => { e.preventDefault(); openedByHold = true; dock.classList.add('open'); });

    // Desktop Hover -> opens 6-Reaction Dock smoothly
    wrap.addEventListener('mouseenter', () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => dock.classList.add('open'), 240);
    });
    wrap.addEventListener('mouseleave', () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => dock.classList.remove('open'), 220);
    });

    // Single Tap -> Toggle Like ON / Remove Current Reaction OFF
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (openedByHold) { openedByHold = false; return; }
      dock.classList.remove('open');
      sendReaction(channel, 'like', 'toggle');
    });
  }

  setupHoldAndToggle('regular', 'regLikeWrap', 'regLikeBtn', 'regReactDock');
  setupHoldAndToggle('tournament', 'trnLikeWrap', 'likeBtn', 'trnReactDock');
  document.addEventListener('click', () => {
    document.getElementById('regReactDock')?.classList.remove('open');
    document.getElementById('trnReactDock')?.classList.remove('open');
  });

  // ---- VIDEO EMBED ENGINE ----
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
      container.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;"><strong>TikTok Live</strong><a href="${window.TCG.escapeHtml(res.url)}" target="_blank" class="btn btn-primary">TikTok Live ဖွင့်ကြည့်မည်</a></div>`;
    } else {
      container.innerHTML = '<video class="tivo-vid" controls autoplay muted playsinline style="width:100%;height:100%;background:#000;"></video>';
      const v = container.querySelector('video');
      if (window.Hls && Hls.isSupported() && res.src.includes('.m3u8')) { hls = new Hls(); hls.loadSource(res.src); hls.attachMedia(v); }
      else v.src = res.src;
    }
  }

  // ---- PANE 1: REGULAR LIVE (Clean Title, ZERO Raw Links!) ----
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
    document.getElementById('regTitle').textContent = window.TCG.cleanPublicText(rl.title, 'TIVO Live');
    const cleanDesc = window.TCG.cleanPublicText(rl.description, '');
    const descEl = document.getElementById('regDesc');
    descEl.textContent = cleanDesc;
    descEl.style.display = cleanDesc ? 'block' : 'none';

    if (rl.myReaction !== undefined) myReactions.regular = rl.myReaction;
    reactData.regular = { likes: rl.likes || 0, reactions: rl.reactions || {} };
    renderReactionUI('regular');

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

  // ---- PANE 2: TOURNAMENT MATCH LIVE ----
  function startMseRecordPlayer(mimeType, initChunk) {
    const box = document.getElementById('playerContainer');
    box.innerHTML = '<video id="mseLiveVid" autoplay muted playsinline controls style="width:100%;height:100%;background:#000;"></video>';
    const vid = document.getElementById('mseLiveVid');
    if (!window.MediaSource || !MediaSource.isTypeSupported(mimeType || 'video/webm; codecs="vp8, opus"')) {
      box.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#BAE6FD;padding:18px;text-align:center;">Match Record-to-Live Active</div>';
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
  function pushMseChunk(raw) { mseQueue.push(raw instanceof Uint8Array ? raw : new Uint8Array(raw)); flushMseQueue(); }
  function flushMseQueue() { if (!mseBuf || mseBuf.updating || !mseQueue.length) return; try { mseBuf.appendBuffer(mseQueue.shift()); } catch (_) {} }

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
    document.getElementById('matchTitle').textContent = window.TCG.cleanPublicText(lm.matchTitle, lm.game || 'TIVO Tournament Live');
    document.getElementById('matchSub').textContent = lm.recordLiveActive ? `${lm.game || ''} • Direct Game Record Live` : (lm.game || '');

    if (lm.myReaction !== undefined) myReactions.tournament = lm.myReaction;
    reactData.tournament = { likes: lm.likes || 0, reactions: lm.reactions || {} };
    renderReactionUI('tournament');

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

  // Action Buttons
  document.getElementById('regFocusCommentBtn').onclick = () => document.getElementById('regChatInput').focus();
  document.getElementById('trnFocusCommentBtn').onclick = () => document.getElementById('chatInput').focus();
  document.getElementById('regShareBtn').onclick = () => window.TCG.openShareSheet({
    title: window.TCG.cleanPublicText(curReg?.title, 'TIVO Live'),
    text: window.TCG.cleanPublicText(curReg?.description, 'TIVO Gaming Shop Live'),
    url: `${location.origin}/live.html#live`,
  });
  document.getElementById('shareLiveBtn').onclick = () => window.TCG.openShareSheet({
    title: window.TCG.cleanPublicText(curMatch?.matchTitle, 'TIVO Tournament Live'),
    text: `${curMatch?.teamA?.name || 'Team A'} vs ${curMatch?.teamB?.name || 'Team B'}`,
    url: `${location.origin}/live.html#tournament`,
  });

  const reportStream = async (label) => {
    const reason = await window.TCG.promptDialog({ title: t('fb_report', 'Report'), message: `${label}:`, placeholder: '...', confirmText: t('fb_report', 'Report') });
    if (!reason) return;
    await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ commentId: 'stream', reportedUserId: 'STREAM', reportedUserName: label, commentText: reason, reason, reporterId: user.userId }) });
    window.TCG.showToast('✓');
  };
  document.getElementById('regReportStreamBtn').onclick = () => reportStream('Regular Live');
  document.getElementById('trnReportStreamBtn').onclick = () => reportStream('Tournament Live');

  // ---- COMMENTS (With Official Host Badge, User Reply & Report) ----
  function setReplyBanner(channel, name) {
    replyTarget[channel] = name || '';
    const el = document.getElementById(channel === 'regular' ? 'regReplyBanner' : 'trnReplyBanner');
    if (!name) { el.style.display = 'none'; el.innerHTML = ''; return; }
    el.style.display = 'flex';
    el.innerHTML = `<span>@${window.TCG.escapeHtml(name)}</span><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:11px;">✕</button>`;
    el.querySelector('button').onclick = () => setReplyBanner(channel, '');
  }

  function renderChannelComments(channel, list) {
    const el = document.getElementById(channel === 'regular' ? 'regChatMessages' : 'chatMessages');
    const cntEl = document.getElementById(channel === 'regular' ? 'regCommentCount' : 'trnCommentCount');
    if (cntEl) cntEl.textContent = list.length;
    const replyLbl = t('fb_reply', 'Reply');
    const reportLbl = t('fb_report', 'Report');
    el.innerHTML = list.map((c) => `
      <div class="chat-row ${c.isAdmin ? 'is-admin-row' : ''}">
        <div class="chat-row-left">
          <img class="chat-avatar" src="${c.avatar || '/assets/images/tivo-logo.svg'}" alt="" />
          <div>
            <div class="chat-author">
              ${window.TCG.escapeHtml(c.userName)}
              ${c.isAdmin ? '<span class="chat-official-badge">✓ OFFICIAL</span>' : ''}
              <span class="chat-time">${window.TCG.timeAgo(c.createdAt)}</span>
            </div>
            <div class="chat-body">
              ${c.replyTo ? `<span class="chat-reply-tag">@${window.TCG.escapeHtml(c.replyTo)}</span>` : ''}
              ${window.TCG.escapeHtml(c.text)}
            </div>
          </div>
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0;">
          <button type="button" class="chat-report-btn ch-rep-btn" data-chan="${channel}" data-uname="${window.TCG.escapeHtml(c.userName)}">${window.TCG.escapeHtml(replyLbl)}</button>
          ${c.isAdmin ? '' : `<button type="button" class="chat-report-btn ch-rpt-btn" data-cid="${c.id}" data-uid="${window.TCG.escapeHtml(c.userId)}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-text="${window.TCG.escapeHtml(c.text)}">${window.TCG.escapeHtml(reportLbl)}</button>`}
        </div>
      </div>`).join('');
    el.scrollTop = el.scrollHeight;
    el.querySelectorAll('.ch-rep-btn').forEach((b) => {
      b.onclick = () => {
        setReplyBanner(b.dataset.chan, b.dataset.uname);
        document.getElementById(b.dataset.chan === 'regular' ? 'regChatInput' : 'chatInput').focus();
      };
    });
    el.querySelectorAll('.ch-rpt-btn').forEach((b) => {
      b.onclick = async () => {
        const reason = await window.TCG.promptDialog({ title: t('fb_report', 'Report'), message: b.dataset.text, defaultValue: 'Inappropriate comment', confirmText: t('fb_report', 'Report') });
        if (!reason) return;
        await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ commentId: b.dataset.cid, reportedUserId: b.dataset.uid, reportedUserName: b.dataset.uname, commentText: b.dataset.text, reason, reporterId: user.userId }) });
        window.TCG.showToast('✓');
      };
    });
  }

  function applyBan(ban) {
    ['regBanNotice', 'banNotice'].forEach((id) => {
      const bn = document.getElementById(id);
      if (!bn) return;
      if (!ban) bn.style.display = 'none';
      else {
        bn.style.display = 'block';
        bn.innerHTML = `<div class="alert alert-danger" style="margin:0;font-size:12px;">${ban.permanent ? 'Account permanently muted.' : `Muted for ${ban.hours}h.`}</div>`;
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
      socket.emit('live:comment', { channel, userId: user.userId, userName: user.name, avatar: user.avatar, text, replyTo: replyTarget[channel] || '' }, (ack) => {
        if (!ack?.ok) { window.TCG.alertDialog({ title: 'TIVO', message: ack?.error || 'Error' }); if (ack?.ban) applyBan(ack.ban); }
        else { inp.value = ''; setReplyBanner(channel, ''); }
      });
    };
  }
  bindChatForm('regChatForm', 'regChatInput', 'regular');
  bindChatForm('chatForm', 'chatInput', 'tournament');

  // ---- PANE 3: HIGHLIGHTS ----
  const hlPlayerBox = document.getElementById('hlPlayerBox');
  function playHighlightInPage(item) {
    hlPlayerBox.style.display = 'block';
    document.getElementById('hlPlayerTitle').textContent = window.TCG.cleanPublicText(item.title, 'TIVO Highlight');
    document.getElementById('hlPlayerSummary').textContent = window.TCG.cleanPublicText(item.summary, '');
    document.getElementById('hlPlayerShareBtn').onclick = () =>
      window.TCG.openShareSheet({ title: item.title, text: item.summary || 'TIVO Highlight Video', url: `${location.origin}/live.html#highlights` });
    const stage = document.getElementById('hlPlayerStage');
    const emb = embedFromUrl(item.videoUrl);
    if (!emb) stage.innerHTML = '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#94A3B8;">No video</div>';
    else if (emb.kind === 'iframe') stage.innerHTML = `<iframe src="${window.TCG.escapeHtml(emb.src)}" style="width:100%;height:100%;border:none;" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
    else if (emb.kind === 'tiktok') stage.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;"><strong>TikTok Highlight</strong><a href="${window.TCG.escapeHtml(emb.url)}" target="_blank" class="btn btn-primary">Open TikTok</a></div>`;
    else stage.innerHTML = `<video src="${window.TCG.escapeHtml(emb.src)}" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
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
            <div style="font-size:14px;font-weight:900;line-height:1.35;color:#F8FAFC;">${window.TCG.escapeHtml(window.TCG.cleanPublicText(item.title, 'Highlight'))}</div>
            ${item.summary ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${window.TCG.escapeHtml(window.TCG.cleanPublicText(item.summary, ''))}</div>` : ''}
            <div style="font-size:11px;color:var(--text-muted);margin-top:6px;">${window.TCG.escapeHtml(item.game || 'Esports')} • ${window.TCG.timeAgo(item.createdAt)}</div>
          </div>
        </article>`).join('')
      : `<div style="grid-column:1/-1;text-align:center;padding:30px;color:var(--text-secondary);font-size:13px;">${window.TCG.escapeHtml(t('hl_empty', 'No highlights yet.'))}</div>`;
    grid.querySelectorAll('.yt-video-card').forEach((card) => {
      card.onclick = () => { const it = allHighlights.find((x) => x.id === card.dataset.hid); if (it) playHighlightInPage(it); };
    });
  }
  document.getElementById('liveHlSearch').oninput = (e) => loadHighlights(e.target.value.trim());

  // Re-render dynamic live labels immediately when user switches flag language!
  window.addEventListener('tivo:langchange', () => {
    renderReactionUI('regular');
    renderReactionUI('tournament');
    renderChannelComments('regular', regComments);
    renderChannelComments('tournament', trnComments);
    loadHighlights(document.getElementById('liveHlSearch').value.trim());
  });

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

  if (!st.regularLive?.isLive && st.liveMatch?.isLive && location.hash !== '#highlights') setPane('tournament');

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
  socket.on('live:reactions-updated', ({ channel, likes, reactions, actorId, actorReaction }) => {
    if (actorId === user.userId) myReactions[channel] = actorReaction;
    reactData[channel] = { likes, reactions };
    renderReactionUI(channel);
  });
  socket.on('live:new-comment', (c) => {
    if (c.channel === 'regular') { regComments.push(c); renderChannelComments('regular', regComments.slice(-120)); }
    else { trnComments.push(c); renderChannelComments('tournament', trnComments.slice(-120)); }
  });
  socket.on('live:comments-sync', (payload) => {
    if (Array.isArray(payload)) { trnComments = payload; renderChannelComments('tournament', trnComments); }
    else if (payload?.channel === 'regular') { regComments = payload.list || []; renderChannelComments('regular', regComments); }
    else if (payload?.channel === 'tournament') { trnComments = payload.list || []; renderChannelComments('tournament', trnComments); }
  });
  socket.on('live:user-banned', (b) => { if (b.userId === user.userId) applyBan(b); });
  socket.on('live:user-unbanned', ({ userId }) => { if (userId === user.userId) applyBan(null); });
  socket.on('highlights:updated', () => loadHighlights());
  socket.on('live:record-started', ({ mimeType, initChunk }) => startMseRecordPlayer(mimeType, initChunk));
  socket.on('live:record-chunk', ({ chunk }) => pushMseChunk(chunk));
  socket.on('live:record-stopped', () => { mseObj = null; mseBuf = null; mseQueue = []; });
})();
