(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  let regCurUrl = null, trnCurUrl = null, hls = null;
  let curReg = null, curMatch = null, allHighlights = [], curHighlight = null, hlGameFilter = 'all';
  let regComments = [], trnComments = [];
  let myReactions = { regular: null, tournament: null };
  let reactData = {
    regular: { likes: 0, reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 } },
    tournament: { likes: 0, reactions: { like: 0, love: 0, haha: 0, wow: 0, sad: 0, angry: 0 } },
  };
  let replyTarget = { regular: '', tournament: '' };
  let mseObj = null, mseBuf = null, mseQueue = [];

  const REACT_DEFS = [
    { key: 'like', i18n: 'fb_like', color: '#38BDF8', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#1877F2"/><path d="M13 18.5h-2.5c-.8 0-1.5.7-1.5 1.5v8.5c0 .8.7 1.5 1.5 1.5H13V18.5zm3 0V30h8.6c1.2 0 2.2-.8 2.5-2l1.4-6.4c.3-1.4-.7-2.7-2.2-2.7h-4.7l.9-4.2c.2-1-.3-2.1-1.3-2.5-.8-.3-1.7 0-2.1.8L16 18.5z" fill="#FFF"/></svg>` },
    { key: 'love', i18n: 'fb_love', color: '#F43F5E', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F33E58"/><path d="M20 30.2l-1.4-1.3C12.8 23.7 9.5 20.6 9.5 16.5c0-3.2 2.5-5.7 5.7-5.7 1.9 0 3.7.9 4.8 2.4 1.1-1.5 2.9-2.4 4.8-2.4 3.2 0 5.7 2.5 5.7 5.7 0 4.1-3.3 7.2-9.1 12.4L20 30.2z" fill="#FFF"/></svg>` },
    { key: 'haha', i18n: 'fb_haha', color: '#FACC15', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><path d="M11 15l4 2-4 2M29 15l-4 2 4 2" stroke="#1E1B18" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M10.5 21.5h19c0 5.6-4.2 10-9.5 10s-9.5-4.4-9.5-10z" fill="#2A1C12"/><path d="M14.5 28.5c1.5-1.4 3.4-2.1 5.5-2.1s4 .7 5.5 2.1c-1.5 1.8-3.4 2.8-5.5 2.8s-4-1-5.5-2.8z" fill="#F43F5E"/></svg>` },
    { key: 'wow', i18n: 'fb_wow', color: '#FACC15', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><ellipse cx="14.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="25.5" cy="17.5" rx="2.3" ry="2.8" fill="#1E1B18"/><ellipse cx="20" cy="27.2" rx="4.4" ry="5.6" fill="#2A1C12"/></svg>` },
    { key: 'sad', i18n: 'fb_sad', color: '#60A5FA', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#F7B125"/><circle cx="14.5" cy="18.5" r="2.2" fill="#1E1B18"/><circle cx="25.5" cy="18.5" r="2.2" fill="#1E1B18"/><path d="M14.5 28c1.5-2.2 3.4-3.2 5.5-3.2s4 1 5.5 3.2" stroke="#2A1C12" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M29.2 21c0 0 3.3 4.2 3.3 6.3a3.3 3.3 0 1 1-6.6 0c0-2.1 3.3-6.3 3.3-6.3z" fill="#38BDF8"/></svg>` },
    { key: 'angry', i18n: 'fb_angry', color: '#FB923C', svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#E53935"/><path d="M10.5 14.5l6.5 3M29.5 14.5l-6.5 3" stroke="#240F0A" stroke-width="2.6" stroke-linecap="round"/><circle cx="14.5" cy="20.5" r="2.2" fill="#240F0A"/><circle cx="25.5" cy="20.5" r="2.2" fill="#240F0A"/><path d="M14.5 28.8c1.8-1.6 3.6-2.2 5.5-2.2s3.7.6 5.5 2.2" stroke="#240F0A" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>` },
  ];
  const REACT_MAP = Object.fromEntries(REACT_DEFS.map((r) => [r.key, r]));
  const LIKE_OUTLINE_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>`;
  const t = (k, fb = '') => (window.TCG_I18N ? window.TCG_I18N.t(k, fb) : fb);
  function fmtDateTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ' • ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } catch (_) { return window.TCG.timeAgo(iso); }
  }

  function spawnFloatingReaction(channel, key) {
    const layer = document.getElementById(channel === 'regular' ? 'regFloatingLayer' : 'trnFloatingLayer');
    const def = REACT_MAP[key];
    if (!layer || !def) return;
    const el = document.createElement('div');
    el.className = 'floating-react-item';
    el.style.right = `${14 + Math.random() * 55}px`;
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 60}px`);
    el.innerHTML = def.svg;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  const panes = { regular: document.getElementById('paneRegularLive'), tournament: document.getElementById('paneTrnLive'), highlights: document.getElementById('paneHighlights') };
  const tabs = { regular: document.getElementById('tabRegLive'), tournament: document.getElementById('tabTrnLive'), highlights: document.getElementById('tabHighlights') };
  function setPane(p) {
    const key = panes[p] ? p : 'regular';
    Object.keys(panes).forEach((k) => { panes[k].style.display = k === key ? 'block' : 'none'; tabs[k].classList.toggle('active', k === key); });
    history.replaceState(null, '', key === 'regular' ? '#live' : `#${key}`);
  }
  tabs.regular.onclick = () => setPane('regular');
  tabs.tournament.onclick = () => setPane('tournament');
  tabs.highlights.onclick = () => setPane('highlights');
  if (location.hash === '#highlights') setPane('highlights');
  else if (location.hash === '#tournament') setPane('tournament');
  else setPane('regular');

  function embedFromUrl(url) {
    const u = String(url || '').trim();
    if (!u) return null;
    if (u.startsWith('/uploads/') || /\.(mp4|webm|mov)(\?|$)/i.test(u)) return { kind: 'video', src: u };
    if (/\.m3u8(\?|$)/i.test(u)) return { kind: 'hls', src: u };
    const ytMatch = u.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (ytMatch) return { kind: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0` };
    if (u.includes('facebook.com') || u.includes('fb.watch')) return { kind: 'iframe', src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=false&autoplay=true` };
    if (u.includes('tiktok.com')) {
      const vidM = u.match(/\/video\/(\d+)/);
      if (vidM) return { kind: 'iframe', src: `https://www.tiktok.com/embed/v2/${vidM[1]}` };
      return { kind: 'tiktok', url: u };
    }
    return { kind: 'iframe', src: u };
  }

  function mountPlayer(container, url) {
    if (!container) return;
    if (hls) { try { hls.destroy(); } catch (_) {} hls = null; }
    const emb = embedFromUrl(url);
    if (!emb) { container.innerHTML = ''; return; }
    if (emb.kind === 'iframe') {
      container.innerHTML = `<iframe src="${window.TCG.escapeHtml(emb.src)}" style="width:100%;height:100%;border:none;" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>`;
    } else if (emb.kind === 'tiktok') {
      container.innerHTML = `<div style="position:relative;width:100%;height:100%;background:#060912;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;">
        <iframe src="${window.TCG.escapeHtml(emb.url)}" style="width:100%;height:100%;border:none;border-radius:8px;" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>
        <a href="${window.TCG.escapeHtml(emb.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="position:absolute;bottom:12px;right:12px;z-index:4;">TikTok App ဖြင့် ဖွင့်ကြည့်မည် ↗</a>
      </div>`;
    } else if (emb.kind === 'hls') {
      container.innerHTML = `<video id="hlsLiveVid" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
      const v = document.getElementById('hlsLiveVid');
      if (window.Hls && Hls.isSupported()) { hls = new Hls(); hls.loadSource(emb.src); hls.attachMedia(v); }
      else v.src = emb.src;
    } else {
      container.innerHTML = `<video src="${window.TCG.escapeHtml(emb.src)}" controls autoplay playsinline style="width:100%;height:100%;background:#000;"></video>`;
    }
  }

  function renderReactionUI(channel) {
    const isReg = channel === 'regular';
    const statsEl = document.getElementById(isReg ? 'regReactStats' : 'trnReactStats');
    const btnEl = document.getElementById(isReg ? 'regLikeBtn' : 'likeBtn');
    const dockEl = document.getElementById(isReg ? 'regReactDock' : 'trnReactDock');
    const d = reactData[channel] || { likes: 0, reactions: {} };
    const mine = myReactions[channel];
    const activeDefs = REACT_DEFS.filter((r) => Number(d.reactions?.[r.key] || 0) > 0).sort((a, b) => (d.reactions[b.key] || 0) - (d.reactions[a.key] || 0));
    const orbs = (activeDefs.length ? activeDefs.slice(0, 3) : [REACT_DEFS[0]]).map((r) => `<span class="fb-react-orb">${r.svg}</span>`).join('');
    statsEl.innerHTML = `<span class="fb-react-stack">${orbs}</span><span style="margin-left:6px;font-weight:800;">${Number(d.likes || 0).toLocaleString()}</span>`;
    if (mine && REACT_MAP[mine]) {
      const def = REACT_MAP[mine];
      btnEl.style.color = def.color;
      btnEl.innerHTML = `<span style="width:19px;height:19px;display:inline-flex;">${def.svg}</span><span>${window.TCG.escapeHtml(t(def.i18n, def.key))}</span>`;
    } else {
      btnEl.style.color = '';
      btnEl.innerHTML = `${LIKE_OUTLINE_SVG}<span>${window.TCG.escapeHtml(t('fb_like', 'Like'))}</span>`;
    }
    dockEl.innerHTML = REACT_DEFS.map((r) => `<button type="button" class="fb-dock-btn" data-rkey="${r.key}"><span class="fb-dock-tip">${window.TCG.escapeHtml(t(r.i18n, r.key))}</span>${r.svg}</button>`).join('');
    dockEl.querySelectorAll('.fb-dock-btn').forEach((rb) => {
      rb.onclick = (e) => { e.stopPropagation(); dockEl.classList.remove('open'); sendReaction(channel, rb.dataset.rkey, 'pick'); };
    });
  }

  function sendReaction(channel, reaction, mode) {
    socket.emit('live:react', { channel, userId: user.userId, reaction, mode }, (ack) => {
      if (ack?.ok) {
        myReactions[channel] = ack.myReaction;
        reactData[channel] = { likes: ack.likes, reactions: ack.reactions };
        renderReactionUI(channel);
        if (ack.myReaction) spawnFloatingReaction(channel, ack.myReaction);
      }
    });
  }

  function setupHoldAndToggle(channel, wrapId, btnId, dockId) {
    const wrap = document.getElementById(wrapId), btn = document.getElementById(btnId), dock = document.getElementById(dockId);
    let timer = null, held = false;
    btn.onpointerdown = () => { held = false; timer = setTimeout(() => { held = true; dock.classList.add('open'); }, 350); };
    btn.onpointerup = () => clearTimeout(timer);
    btn.onpointerleave = () => clearTimeout(timer);
    wrap.onmouseenter = () => dock.classList.add('open');
    wrap.onmouseleave = () => dock.classList.remove('open');
    btn.onclick = () => { if (held) return; dock.classList.remove('open'); sendReaction(channel, 'like', 'toggle'); };
  }
  setupHoldAndToggle('regular', 'regLikeWrap', 'regLikeBtn', 'regReactDock');
  setupHoldAndToggle('tournament', 'trnLikeWrap', 'likeBtn', 'trnReactDock');

  function renderRegularLive(rl) {
    curReg = rl;
    const off = document.getElementById('regOfflineCard'), act = document.getElementById('regActiveWrap');
    if (!rl || !rl.isLive) {
      off.style.display = 'block'; act.style.display = 'none'; regCurUrl = null;
      document.getElementById('regPlayerContainer').innerHTML = '';
      return;
    }
    off.style.display = 'none'; act.style.display = 'grid';
    document.getElementById('regLiveTitle').textContent = window.TCG.cleanPublicText(rl.title, 'TIVO Live');
    document.getElementById('regLiveDesc').textContent = window.TCG.cleanPublicText(rl.description, '');
    document.getElementById('regPlatformBadge').textContent = String(rl.activePlatform || 'LIVE').toUpperCase();
    if (rl.myReaction !== undefined) myReactions.regular = rl.myReaction;
    reactData.regular = { likes: rl.likes || 0, reactions: rl.reactions || {} };
    renderReactionUI('regular');
    if (rl.recordLiveActive) return;

    const avail = [
      { key: 'youtube', label: 'YouTube Live', url: rl.youtubeUrl },
      { key: 'facebook', label: 'Facebook Live', url: rl.facebookUrl },
      { key: 'tiktok', label: 'TikTok LIVE', url: rl.tiktokUrl },
    ].filter((x) => x.url && x.url.trim());
    const pillBox = document.getElementById('regSourcePills');
    if (avail.length > 1) {
      pillBox.style.display = 'flex';
      const chosen = avail.find((x) => x.key === rl.activePlatform) || avail[0];
      pillBox.innerHTML = avail.map((s) => `<button type="button" class="btn ${s.url === chosen.url ? 'btn-primary' : 'btn-ghost'} btn-sm" data-url="${window.TCG.escapeHtml(s.url)}">${s.label}</button>`).join('');
      pillBox.querySelectorAll('button').forEach((b) => { b.onclick = () => { regCurUrl = b.dataset.url; mountPlayer(document.getElementById('regPlayerContainer'), b.dataset.url); }; });
    } else pillBox.style.display = 'none';
    const chosen = avail.find((x) => x.key === rl.activePlatform) || avail[0];
    if (chosen && chosen.url !== regCurUrl) { regCurUrl = chosen.url; mountPlayer(document.getElementById('regPlayerContainer'), chosen.url); }
  }

  // Audio+Video MSE Record-to-Live Player with Unmute Button (Supports both Regular Direct Live & Tournament Live)
  function startMseRecordPlayer(mimeType, initChunk, hasAudio = true, channel = 'tournament') {
    const isReg = channel === 'regular';
    const box = document.getElementById(isReg ? 'regPlayerContainer' : 'playerContainer');
    const unmuteBtn = document.getElementById(isReg ? 'regUnmuteLiveBtn' : 'unmuteLiveBtn');
    const audioBadge = isReg ? null : document.getElementById('trnAudioBadge');
    if (isReg) {
      document.getElementById('regOfflineCard').style.display = 'none';
      document.getElementById('regActiveWrap').style.display = 'grid';
    } else {
      document.getElementById('liveOfflineCard').style.display = 'none';
      document.getElementById('liveActiveWrap').style.display = 'grid';
    }
    box.innerHTML = '<video id="mseLiveVid" autoplay playsinline controls style="width:100%;height:100%;background:#000;"></video>';
    const vid = document.getElementById('mseLiveVid');
    vid.muted = true; // Autoplay-safe, immediately offer Tap-to-Unmute for live audio!
    if (hasAudio) {
      if (unmuteBtn) unmuteBtn.style.display = 'inline-flex';
      if (audioBadge) audioBadge.style.display = 'inline-flex';
      unmuteBtn.onclick = () => {
        vid.muted = false;
        vid.volume = 1.0;
        vid.play().catch(() => {});
        unmuteBtn.style.display = 'none';
      };
    }
    const useMime = mimeType && MediaSource.isTypeSupported(mimeType) ? mimeType : 'video/webm; codecs="vp8, opus"';
    if (!window.MediaSource || !MediaSource.isTypeSupported(useMime)) return;
    mseQueue = [];
    mseObj = new MediaSource();
    vid.src = URL.createObjectURL(mseObj);
    mseObj.addEventListener('sourceopen', () => {
      try {
        mseBuf = mseObj.addSourceBuffer(useMime);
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
    const off = document.getElementById('liveOfflineCard'), act = document.getElementById('liveActiveWrap');
    const trnDot = document.getElementById('trnTabLiveDot');
    if (trnDot) trnDot.style.display = (lm && lm.isLive) ? 'inline-block' : 'none';
    if (!lm || !lm.isLive) {
      off.style.display = 'block'; act.style.display = 'none'; trnCurUrl = null;
      document.getElementById('unmuteLiveBtn').style.display = 'none';
      document.getElementById('trnAudioBadge').style.display = 'none';
      document.getElementById('playerContainer').innerHTML = '';
      return;
    }
    off.style.display = 'none'; act.style.display = 'grid';
    document.getElementById('teamAName').textContent = lm.teamA.name || 'Team A';
    document.getElementById('teamBName').textContent = lm.teamB.name || 'Team B';
    document.getElementById('teamALogo').src = lm.teamA.logo || '/assets/images/team-alpha.svg';
    document.getElementById('teamBLogo').src = lm.teamB.logo || '/assets/images/team-omega.svg';
    document.getElementById('teamAScore').textContent = lm.teamA.score;
    document.getElementById('teamBScore').textContent = lm.teamB.score;
    document.getElementById('matchFormatLabel').textContent = lm.formatLabel || 'TOURNAMENT MATCH';
    document.getElementById('matchTitle').textContent = window.TCG.cleanPublicText(lm.matchTitle, lm.game || 'Tournament Live');
    document.getElementById('matchSub').textContent = lm.recordLiveActive ? `${lm.game || ''} • TIVO Official Direct Live` : (lm.game || '');
    if (lm.myReaction !== undefined) myReactions.tournament = lm.myReaction;
    reactData.tournament = { likes: lm.likes || 0, reactions: lm.reactions || {} };
    renderReactionUI('tournament');
    if (lm.recordLiveActive) return;

    const srcs = lm.streamSources || {};
    const avail = [
      { key: 'youtube', label: 'YouTube Live', url: srcs.youtube || (lm.streamType === 'youtube' ? lm.streamUrl : '') },
      { key: 'facebook', label: 'Facebook Live', url: srcs.facebook || (lm.streamType === 'facebook' ? lm.streamUrl : '') },
      { key: 'tiktok', label: 'TikTok LIVE', url: srcs.tiktok || (lm.streamType === 'tiktok' ? lm.streamUrl : '') },
      { key: 'hls', label: 'Direct Stream', url: srcs.hls || (lm.streamType === 'hls' ? lm.streamUrl : '') },
    ].filter((x) => x.url && x.url.trim());
    const chosen = avail[0] || { url: lm.streamUrl };
    if (chosen.url && chosen.url !== trnCurUrl) { trnCurUrl = chosen.url; mountPlayer(document.getElementById('playerContainer'), chosen.url); }
  }

  // Comments
  function setReplyBanner(ch, name) {
    replyTarget[ch] = name || '';
    const el = document.getElementById(ch === 'regular' ? 'regReplyBanner' : 'trnReplyBanner');
    if (!name) { el.style.display = 'none'; return; }
    el.style.display = 'flex';
    el.innerHTML = `<span>@${window.TCG.escapeHtml(name)}</span><button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
    el.querySelector('button').onclick = () => setReplyBanner(ch, '');
  }
  function renderComments(ch, list) {
    const el = document.getElementById(ch === 'regular' ? 'regChatMessages' : 'chatMessages');
    const cnt = document.getElementById(ch === 'regular' ? 'regCommentCount' : 'trnCommentCount');
    if (cnt) cnt.textContent = list.length;
    el.innerHTML = list.map((c) => `
      <div class="chat-row ${c.isAdmin ? 'is-admin-row' : ''}">
        <div class="chat-row-left">
          <img class="chat-avatar" src="${c.avatar || '/assets/images/tivo-logo.png'}" alt="" />
          <div>
            <div class="chat-author">${window.TCG.escapeHtml(c.userName)} ${c.isAdmin ? '<span class="chat-official-badge">OFFICIAL</span>' : ''} <span class="chat-time">${window.TCG.timeAgo(c.createdAt)}</span></div>
            <div class="chat-body">${c.replyTo ? `<span class="chat-reply-tag">@${window.TCG.escapeHtml(c.replyTo)}</span>` : ''}${window.TCG.escapeHtml(c.text)}</div>
          </div>
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0;">
          <button type="button" class="chat-report-btn chat-reply-btn" data-uname="${window.TCG.escapeHtml(c.userName)}">${window.TCG.escapeHtml(t('fb_reply', 'Reply'))}</button>
          ${!c.isAdmin ? `<button type="button" class="chat-report-btn chat-flag-btn" data-cid="${window.TCG.escapeHtml(c.id)}" data-uname="${window.TCG.escapeHtml(c.userName)}" style="color:var(--danger);border-color:rgba(239,68,68,0.35);">${window.TCG.escapeHtml(t('fb_report', 'တိုင်မည်'))}</button>` : ''}
        </div>
      </div>`).join('');
    el.scrollTop = el.scrollHeight;
    el.querySelectorAll('.chat-reply-btn').forEach((b) => { b.onclick = () => { setReplyBanner(ch, b.dataset.uname); document.getElementById(ch === 'regular' ? 'regChatInput' : 'chatInput').focus(); }; });
    el.querySelectorAll('.chat-flag-btn').forEach((b) => {
      b.onclick = async () => {
        const reason = await window.TCG.promptDialog({ title: t('fb_report', 'တိုင်ကြားမည်'), message: `${b.dataset.uname} ၏ မှတ်ချက်ကို တိုင်ကြားရသည့် အကြောင်းပြချက်:`, placeholder: 'Spam / ရိုင်းစိုင်းစကား...' });
        if (reason) {
          await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ commentId: b.dataset.cid, reportedUserName: b.dataset.uname, reason }) });
          window.TCG.showToast('TIVO စစ်ဆေးရေးအဖွဲ့ထံ တိုင်ကြားပြီးပါပြီ');
        }
      };
    });
  }
  function bindChat(formId, inpId, ch) {
    document.getElementById(formId).onsubmit = (e) => {
      e.preventDefault();
      const inp = document.getElementById(inpId), text = inp.value.trim();
      if (!text) return;
      socket.emit('live:comment', { channel: ch, userId: user.userId, userName: user.name, avatar: user.avatar, text, replyTo: replyTarget[ch] || '' }, (ack) => {
        if (!ack?.ok) window.TCG.alertDialog({ title: 'TIVO', message: ack?.error || 'Error' });
        else { inp.value = ''; setReplyBanner(ch, ''); }
      });
    };
  }
  bindChat('regChatForm', 'regChatInput', 'regular');
  bindChat('chatForm', 'chatInput', 'tournament');

  document.getElementById('regFocusCommentBtn').onclick = () => document.getElementById('regChatInput').focus();
  document.getElementById('trnFocusCommentBtn').onclick = () => document.getElementById('chatInput').focus();
  document.getElementById('regShareBtn').onclick = () => window.TCG.openShareSheet({ title: curReg?.title || 'TIVO Live', url: `${location.origin}/live.html#live` });
  document.getElementById('shareLiveBtn').onclick = () => window.TCG.openShareSheet({ title: curMatch?.matchTitle || 'TIVO Tournament Live', url: `${location.origin}/live.html#tournament` });
  const rptFn = async (lbl) => { const r = await window.TCG.promptDialog({ title: t('fb_report'), message: lbl }); if (r) { await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ commentId: 'stream', reportedUserName: lbl, reason: r }) }); window.TCG.showToast('Reported'); } };
  document.getElementById('regReportStreamBtn').onclick = () => rptFn('Regular Live');
  document.getElementById('trnReportStreamBtn').onclick = () => rptFn('Tournament Live');

  // YOUTUBE-STYLE HIGHLIGHTS
  function playHighlight(item) {
    curHighlight = item;
    document.getElementById('ytWatchWrap').style.display = 'grid';
    document.getElementById('hlPlayerTitle').textContent = window.TCG.cleanPublicText(item.title, 'TIVO Highlight');
    document.getElementById('hlPlayerSummary').textContent = window.TCG.cleanPublicText(item.summary, '');
    document.getElementById('hlLikeCnt').textContent = Number(item.likes || 0);
    document.getElementById('hlPlayerMeta').textContent = `${item.game || 'Esports'} • ${Number(item.views || 0) + 1} ${t('hl_views', 'views')} • ${fmtDateTime(item.createdAt)}`;
    mountPlayer(document.getElementById('hlPlayerStage'), item.videoUrl);
    fetch(window.TCG.api(`/api/highlights/${item.id}/view`), { method: 'POST' }).catch(() => {});
    document.getElementById('hlLikeBtn').onclick = async () => {
      const d = await (await fetch(window.TCG.api(`/api/highlights/${item.id}/like`), { method: 'POST', headers: window.TCG.authHeaders() })).json();
      if (d.ok) document.getElementById('hlLikeCnt').textContent = d.likes;
    };
    document.getElementById('hlPlayerShareBtn').onclick = () => window.TCG.openShareSheet({ title: item.title, text: item.summary, url: `${location.origin}/live.html#highlights` });
    // Up Next list
    const upNext = allHighlights.filter((x) => x.id !== item.id).slice(0, 8);
    const upEl = document.getElementById('hlUpNextList');
    upEl.innerHTML = upNext.map((u) => `
      <div class="yt-video-card" data-hid="${u.id}" style="display:grid;grid-template-columns:120px 1fr;gap:8px;padding:6px;align-items:center;">
        <div class="yt-thumb-wrap" style="border-radius:8px;">
          ${u.isUploadedFile && u.videoUrl ? `<video src="${window.TCG.escapeHtml(u.videoUrl)}#t=0.5" muted preload="metadata"></video>` : `<img src="${window.TCG.escapeHtml(u.thumbnail || '/assets/images/tivo-logo.png')}" />`}
          ${u.duration ? `<span class="yt-dur-badge">${window.TCG.escapeHtml(u.duration)}</span>` : ''}
        </div>
        <div style="min-width:0;">
          <div style="font-size:12.5px;font-weight:900;line-height:1.3;">${window.TCG.escapeHtml(u.title)}</div>
          <div style="font-size:11px;color:var(--text-secondary);margin-top:3px;">${window.TCG.escapeHtml(u.game)} • ${Number(u.views || 0)} ${t('hl_views')}</div>
        </div>
      </div>`).join('');
    upEl.querySelectorAll('.yt-video-card').forEach((c) => { c.onclick = () => playHighlight(allHighlights.find((x) => x.id === c.dataset.hid)); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.getElementById('closeHlPlayerBtn').onclick = () => { document.getElementById('ytWatchWrap').style.display = 'none'; document.getElementById('hlPlayerStage').innerHTML = ''; };

  async function loadHighlights(q = '') {
    const d = await (await fetch(window.TCG.api(`/api/highlights?q=${encodeURIComponent(q)}&game=${encodeURIComponent(hlGameFilter)}`))).json();
    allHighlights = d.items || [];
    const grid = document.getElementById('liveHighlightsGrid');
    grid.innerHTML = allHighlights.length
      ? allHighlights.map((item) => `
        <article class="yt-video-card" data-hid="${item.id}">
          <div class="yt-thumb-wrap">
            ${item.isUploadedFile && item.videoUrl ? `<video src="${window.TCG.escapeHtml(item.videoUrl)}#t=0.5" muted preload="metadata"></video>` : `<img src="${window.TCG.escapeHtml(item.thumbnail || '/assets/images/tivo-logo.png')}" alt="" />`}
            <div class="yt-play-circle"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg></div>
            ${item.duration ? `<span class="yt-dur-badge">${window.TCG.escapeHtml(item.duration)}</span>` : ''}
          </div>
          <div style="padding:12px;display:flex;gap:10px;align-items:flex-start;">
            <img src="/assets/images/tivo-logo.png" style="width:32px;height:32px;border-radius:50%;flex-shrink:0;" />
            <div style="min-width:0;">
              <div style="font-size:14px;font-weight:900;line-height:1.35;">${window.TCG.escapeHtml(item.title)}</div>
              <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px;">TIVO Official • ${window.TCG.escapeHtml(item.game || 'Esports')}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${Number(item.views || 0)} ${t('hl_views')} • ${Number(item.likes || 0)} Likes • ${fmtDateTime(item.createdAt)}</div>
            </div>
          </div>
        </article>`).join('')
      : `<div style="grid-column:1/-1;text-align:center;padding:30px;color:var(--text-secondary);">${window.TCG.escapeHtml(t('hl_empty'))}</div>`;
    grid.querySelectorAll('.yt-video-card').forEach((c) => { c.onclick = () => playHighlight(allHighlights.find((x) => x.id === c.dataset.hid)); });
  }
  document.getElementById('liveHlSearch').oninput = (e) => loadHighlights(e.target.value.trim());
  document.querySelectorAll('[data-hl-game]').forEach((b) => {
    b.onclick = () => {
      hlGameFilter = b.dataset.hlGame;
      document.querySelectorAll('[data-hl-game]').forEach((x) => x.classList.toggle('active', x === b));
      loadHighlights(document.getElementById('liveHlSearch').value.trim());
    };
  });

  // Initial fetch & Socket listeners
  const st = await (await fetch(window.TCG.api(`/api/live/state?userId=${encodeURIComponent(user.userId)}`), { headers: window.TCG.authHeaders() })).json();
  regComments = st.regularComments || []; trnComments = st.comments || [];
  renderRegularLive(st.regularLive); renderMatch(st.liveMatch);
  renderComments('regular', regComments); renderComments('tournament', trnComments);
  loadHighlights();
  if (!st.regularLive?.isLive && st.liveMatch?.isLive && location.hash !== '#highlights') setPane('tournament');

  socket.on('live:viewers', (n) => { ['regViewerCount', 'regChatWatching', 'viewerCount', 'chatWatching'].forEach((id) => { const e = document.getElementById(id); if (e) e.textContent = Math.max(1, n); }); });
  socket.on('regular-live:updated', renderRegularLive);
  socket.on('live:match-updated', (lm) => { renderMatch(lm); if (lm?.isLive && !curReg?.isLive) setPane('tournament'); });
  socket.on('live:reactions-updated', ({ channel, likes, reactions, actorId, actorReaction }) => {
    if (actorId === user.userId) myReactions[channel] = actorReaction;
    reactData[channel] = { likes, reactions };
    renderReactionUI(channel);
    if (actorReaction) spawnFloatingReaction(channel, actorReaction);
  });
  socket.on('live:new-comment', (c) => {
    if (c.channel === 'regular') { regComments.push(c); renderComments('regular', regComments.slice(-120)); }
    else { trnComments.push(c); renderComments('tournament', trnComments.slice(-120)); }
  });
  socket.on('live:comments-sync', (p) => {
    if (p?.channel === 'regular') { regComments = p.list || []; renderComments('regular', regComments); }
    else if (p?.channel === 'tournament') { trnComments = p.list || []; renderComments('tournament', trnComments); }
  });
  socket.on('live:record-started', ({ channel = 'tournament', mimeType, initChunk, hasAudio }) => {
    setPane(channel === 'regular' ? 'regular' : 'tournament');
    startMseRecordPlayer(mimeType, initChunk, hasAudio !== false, channel);
  });
  socket.on('live:record-chunk', ({ chunk }) => { if (chunk) pushMseChunk(chunk); });
  socket.on('live:record-stopped', ({ publishedHighlight }) => {
    const b1 = document.getElementById('unmuteLiveBtn'); if (b1) b1.style.display = 'none';
    const b2 = document.getElementById('regUnmuteLiveBtn'); if (b2) b2.style.display = 'none';
    if (publishedHighlight) { loadHighlights(); window.TCG.showToast('▶ Live Highlight Published!'); }
  });

  socket.on('highlights:updated', () => loadHighlights(document.getElementById('liveHlSearch').value.trim()));

  // =========================================================================
  // v26.0 MULTI-ROOM LIVE CHANNELS (YOUTUBE/FB/TIKTOK + PRO ESPORTS STUDIO)
  // =========================================================================
  function renderOnScreenTexts(prefix, items = []) {
    const active = (Array.isArray(items) ? items : []).filter((x) => x && x.active !== false && String(x.text || '').trim());
    const topEl = document.getElementById(`${prefix}OnScreenTop`);
    const promoEl = document.getElementById(`${prefix}OnScreenPromo`);
    const tickEl = document.getElementById(`${prefix}OnScreenTicker`);
    const tickInner = document.getElementById(`${prefix}OnScreenTickerInner`);
    const topList = active.filter((x) => x.position === 'top_banner');
    const promoList = active.filter((x) => x.position === 'promo_bar' || x.position === 'center_badge');
    const tickList = active.filter((x) => x.position === 'bottom_ticker');

    if (topEl) {
      topEl.style.display = topList.length ? 'block' : 'none';
      if (topList.length) {
        topEl.style.borderColor = topList[0].color || '#38BDF8';
        topEl.textContent = topList.map((x) => x.text).join(' • ');
      }
    }
    if (promoEl) {
      promoEl.style.display = promoList.length ? 'block' : 'none';
      if (promoList.length) {
        promoEl.style.background = promoList[0].color || '#2563EB';
        promoEl.textContent = promoList.map((x) => x.text).join('  |  ');
      }
    }
    if (tickEl && tickInner) {
      tickEl.style.display = tickList.length ? 'block' : 'none';
      if (tickList.length) {
        tickEl.style.borderTopColor = tickList[0].color || '#38BDF8';
        tickInner.textContent = tickList.map((x) => `★  ${x.text}`).join('        ');
      }
    }
  }

  let liveRooms = [];
  let activeRoomId = new URLSearchParams(location.search).get('room') || '';
  let mrMse = null, mrBuf = null, mrQueue = [], mrCurSrc = '';

  function openRoomStreamMse(roomId, mimeType) {
    const container = document.getElementById('mrPlayerContainer');
    if (!container) return;
    mrCurSrc = `mse:${roomId}`;
    container.innerHTML = '<video id="mrLiveMseVid" autoplay muted playsinline controls style="width:100%;height:100%;background:#000;object-fit:contain;"></video>';
    const vid = document.getElementById('mrLiveMseVid');
    const unmuteBtn = document.getElementById('mrUnmuteBtn');
    if (unmuteBtn) {
      unmuteBtn.style.display = 'inline-flex';
      unmuteBtn.onclick = () => { vid.muted = false; vid.play().catch(() => {}); unmuteBtn.style.display = 'none'; };
    }
    if (!window.MediaSource) return;
    mrMse = new MediaSource();
    mrQueue = [];
    vid.src = URL.createObjectURL(mrMse);
    mrMse.addEventListener('sourceopen', () => {
      try {
        const useMime = MediaSource.isTypeSupported(mimeType) ? mimeType : 'video/webm; codecs="vp8, opus"';
        mrBuf = mrMse.addSourceBuffer(useMime);
        mrBuf.addEventListener('updateend', () => {
          if (mrQueue.length && !mrBuf.updating) {
            try { mrBuf.appendBuffer(mrQueue.shift()); } catch (_) {}
          }
        });
      } catch (_) {}
    });
  }

  function renderMultiRooms() {
    const sec = document.getElementById('multiLiveRoomsSec');
    const strip = document.getElementById('multiLiveStrip');
    const stageWrap = document.getElementById('multiRoomStageWrap');
    const cntEl = document.getElementById('multiLiveCount');
    if (!sec || !strip) return;
    if (!liveRooms.length) {
      sec.style.display = 'none';
      stageWrap.style.display = 'none';
      return;
    }
    sec.style.display = 'block';
    if (cntEl) cntEl.textContent = String(liveRooms.length);
    if (!activeRoomId || !liveRooms.some((r) => r.id === activeRoomId)) {
      activeRoomId = liveRooms[0].id;
    }

    strip.innerHTML = liveRooms.map((r) => `
      <button type="button" class="ml-room-chip ${r.id === activeRoomId ? 'active' : ''}" data-rmid="${window.TCG.escapeHtml(r.id)}">
        <span class="live-pulse-dot" style="background:#EF4444;"></span>
        <span class="ml-room-txt">
          <strong>${window.TCG.escapeHtml(r.title)}</strong>
          <small>${window.TCG.escapeHtml(r.channelName)} • ${window.TCG.escapeHtml((r.activePlatform || 'LIVE').toUpperCase())}</small>
        </span>
      </button>`).join('');
    strip.querySelectorAll('.ml-room-chip').forEach((b) => {
      b.onclick = () => {
        activeRoomId = b.dataset.rmid;
        mrCurSrc = '';
        renderMultiRooms();
      };
    });

    const rm = liveRooms.find((r) => r.id === activeRoomId);
    if (!rm) { stageWrap.style.display = 'none'; return; }
    stageWrap.style.display = 'grid';
    socket.emit('live:room-join', { roomId: rm.id });

    // Top Esports Scoreboard HUD for Tournament Live Rooms
    const topHud = document.getElementById('mrEsportsTopHud');
    const stdHud = document.getElementById('mrStdHudTop');
    const isTrnRoom = rm.kind === 'tournament';
    if (topHud) topHud.style.display = isTrnRoom ? 'grid' : 'none';
    if (stdHud) stdHud.style.display = isTrnRoom ? 'none' : 'flex';
    if (isTrnRoom) {
      document.getElementById('mrTeamALogo').src = rm.teamA?.logo || '/assets/images/team-alpha.svg';
      document.getElementById('mrTeamAName').textContent = rm.teamA?.name || 'TEAM A';
      document.getElementById('mrTeamAScore').textContent = String(rm.teamA?.score ?? 0);
      document.getElementById('mrTeamBLogo').src = rm.teamB?.logo || '/assets/images/team-omega.svg';
      document.getElementById('mrTeamBName').textContent = rm.teamB?.name || 'TEAM B';
      document.getElementById('mrTeamBScore').textContent = String(rm.teamB?.score ?? 0);
      document.getElementById('mrSeriesLabel').textContent = rm.seriesLabel || 'BO3';
    } else {
      document.getElementById('mrPlatformBadge').textContent = (rm.activePlatform || 'LIVE').toUpperCase();
    }

    document.getElementById('mrViewerCount').textContent = String(rm.viewers || 1);
    document.getElementById('mrViewersInline').textContent = String(rm.viewers || 1);
    document.getElementById('mrChatWatching').textContent = String(rm.viewers || 1);
    document.getElementById('mrLiveTitle').textContent = rm.title || 'TIVO Official Live';
    document.getElementById('mrGameTag').textContent = rm.game || 'Esports Live';
    document.getElementById('mrChannelAvatar').src = rm.channelAvatar || '/assets/images/tivo-logo.png?v=260';
    document.getElementById('mrChannelName').textContent = rm.channelName || 'TIVO SHOP Official';
    document.getElementById('mrOfficialTick').style.display = rm.isOfficial ? 'inline-flex' : 'none';
    document.getElementById('mrFollowersCount').textContent = String(rm.followersCount || 0);
    document.getElementById('mrLikeCount').textContent = String(rm.likes || 0);

    const followBtn = document.getElementById('mrFollowBtn');
    if (followBtn) {
      followBtn.textContent = rm.isFollowing ? 'စာရင်းသွင်းပြီး ✓' : 'စာရင်းသွင်းရန်';
      followBtn.className = `btn ${rm.isFollowing ? 'btn-ghost' : 'btn-primary'} btn-sm`;
      followBtn.onclick = async () => {
        const d = await (await fetch(window.TCG.api('/api/live/follow'), {
          method: 'POST', headers: window.TCG.authHeaders(),
          body: JSON.stringify({ channelKey: rm.channelKey || 'tivo-official' }),
        })).json();
        if (d.ok) {
          rm.isFollowing = d.following;
          rm.followersCount = d.count;
          document.getElementById('mrFollowersCount').textContent = String(d.count);
          followBtn.textContent = d.following ? 'စာရင်းသွင်းပြီး ✓' : 'စာရင်းသွင်းရန်';
          followBtn.className = `btn ${d.following ? 'btn-ghost' : 'btn-primary'} btn-sm`;
          window.TCG.showToast(d.following ? `${rm.channelName} ကို စာရင်းသွင်းပြီးပါပြီ ✓` : 'စာရင်းသွင်းမှု ပယ်ဖျက်ပြီးပါပြီ');
        }
      };
    }

    // Reactions Dock + Action Buttons
    const dock = document.getElementById('mrReactDock');
    if (dock && !dock.dataset.bound) {
      dock.dataset.bound = '1';
      dock.innerHTML = REACT_DEFS.map((r) => `<button type="button" class="fb-dock-item" data-rk="${r.key}" title="${r.key}">${r.svg}</button>`).join('');
      dock.querySelectorAll('.fb-dock-item').forEach((b) => {
        b.onclick = () => socket.emit('live:room-react', { roomId: activeRoomId, token: window.TCG.getToken(), type: b.dataset.rk });
      });
    }
    document.getElementById('mrLikeBtn').onclick = () => socket.emit('live:room-react', { roomId: activeRoomId, token: window.TCG.getToken(), type: 'like' });
    document.getElementById('mrShareBtn').onclick = () => window.TCG.openShareSheet({ title: rm.title, url: `${location.origin}/live.html?room=${rm.id}` });
    document.getElementById('mrAskAiBtn').onclick = () => document.getElementById('tivoAiFab')?.click();
    document.getElementById('mrSaveBtn').onclick = () => {
      try {
        const saved = JSON.parse(localStorage.getItem('tivo_saved_lives') || '[]');
        if (!saved.includes(rm.id)) saved.push(rm.id);
        localStorage.setItem('tivo_saved_lives', JSON.stringify(saved));
      } catch (_) {}
      window.TCG.showToast('Live ကို သိမ်းဆည်းပြီးပါပြီ ✓');
    };
    document.getElementById('mrReportBtn').onclick = async () => {
      const reason = await window.TCG.promptDialog({ title: 'Live တိုင်ကြားရန်', message: 'တိုင်ကြားလိုသည့် အကြောင်းအရာ ရေးပါ:', placeholder: 'အကြောင်းအရာ...' });
      if (!reason) return;
      await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ channel: rm.id, reason }) });
      window.TCG.showToast('တိုင်ကြားချက် ပေးပို့ပြီးပါပြီ');
    };

    // On-Screen Texts & Tickers
    renderOnScreenTexts('mr', rm.onScreenTexts || []);

    // Mount Video Stream (Direct Studio MSE OR YouTube/Facebook/TikTok Embed)
    const extUrl = rm.streamUrl || rm.youtubeUrl || rm.facebookUrl || rm.tiktokUrl || '';
    if (rm.recordLiveActive) {
      if (mrCurSrc !== `mse:${rm.id}`) openRoomStreamMse(rm.id, 'video/webm; codecs="vp8, opus"');
    } else if (extUrl && mrCurSrc !== extUrl) {
      mrCurSrc = extUrl;
      document.getElementById('mrUnmuteBtn').style.display = 'none';
      mountPlayer(document.getElementById('mrPlayerContainer'), extUrl);
    }

    // Room Live Chat Messages
    const chatBox = document.getElementById('mrChatMessages');
    chatBox.innerHTML = (rm.comments || []).slice(-60).map((c) => `
      <div class="chat-item">
        <img src="${window.TCG.escapeHtml(c.avatar || '/assets/images/tivo-logo.png?v=260')}" class="chat-av" alt="" />
        <div class="chat-body">
          <div class="chat-meta"><strong>${window.TCG.escapeHtml(c.name)}</strong>${c.isOfficial ? '<span class="chat-official-badge">Official</span>' : ''}</div>
          <div class="chat-txt">${window.TCG.escapeHtml(c.text)}</div>
        </div>
      </div>`).join('') || '<div style="text-align:center;color:var(--text-muted);font-size:12px;padding:18px;">ပထမဆုံး Live မှတ်ချက် ရေးလိုက်ပါ...</div>';
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  document.getElementById('mrChatForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('mrChatInput');
    const txt = inp.value.trim();
    if (!txt || !activeRoomId) return;
    inp.value = '';
    socket.emit('live:room-comment', { roomId: activeRoomId, token: window.TCG.getToken(), text: txt });
  });

  async function loadMultiRooms() {
    try {
      const d = await (await fetch(window.TCG.api('/api/live/rooms'), { headers: window.TCG.authHeaders(), cache: 'no-store' })).json();
      if (d.ok) { liveRooms = d.rooms || []; renderMultiRooms(); }
    } catch (_) {}
  }
  loadMultiRooms();

  socket.on('live:rooms-updated', (p) => {
    liveRooms = p?.rooms || [];
    renderMultiRooms();
  });
  socket.on('live:room-started', ({ roomId, mimeType }) => {
    if (roomId === activeRoomId) openRoomStreamMse(roomId, mimeType);
  });
  socket.on('live:room-chunk', ({ roomId, chunk }) => {
    if (roomId !== activeRoomId || !mrBuf || !chunk) return;
    const arr = new Uint8Array(chunk);
    if (mrBuf.updating || mrQueue.length) mrQueue.push(arr);
    else { try { mrBuf.appendBuffer(arr); } catch (_) {} }
  });
  socket.on('live:room-ended', ({ roomId }) => {
    liveRooms = liveRooms.filter((r) => r.id !== roomId);
    if (activeRoomId === roomId) { activeRoomId = ''; mrCurSrc = ''; }
    renderMultiRooms();
  });
  socket.on('live:room-viewers', ({ roomId, viewers }) => {
    const rm = liveRooms.find((r) => r.id === roomId);
    if (rm) rm.viewers = viewers;
    if (roomId === activeRoomId) {
      document.getElementById('mrViewerCount').textContent = String(viewers);
      document.getElementById('mrViewersInline').textContent = String(viewers);
      document.getElementById('mrChatWatching').textContent = String(viewers);
    }
  });
  socket.on('live:room-reactions', ({ roomId, likes }) => {
    const rm = liveRooms.find((r) => r.id === roomId);
    if (rm) rm.likes = likes;
    if (roomId === activeRoomId) document.getElementById('mrLikeCount').textContent = String(likes);
  });
  socket.on('live:room-new-comment', (c) => {
    const rm = liveRooms.find((r) => r.id === c.roomId);
    if (rm) {
      rm.comments = rm.comments || [];
      rm.comments.push(c);
      if (c.roomId === activeRoomId) renderMultiRooms();
    }
  });

})();
