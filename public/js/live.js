(async function () {
  await window.TCG.initShell();
  const user = window.TCG.getUser();
  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  let curUrl = null, hls = null, curMatch = null;
  const offlineCard = document.getElementById('liveOfflineCard');
  const activeWrap = document.getElementById('liveActiveWrap');
  const chatMessages = document.getElementById('chatMessages');
  const chatInput = document.getElementById('chatInput');
  const chatSendBtn = document.getElementById('chatSendBtn');

  function embedFromUrl(url, type) {
    const raw = String(url || '').trim();
    if (!raw) return null;
    const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (type === 'youtube' || yt) return { kind: 'iframe', src: `https://www.youtube.com/embed/${yt ? yt[1] : raw}?autoplay=1&mute=1&playsinline=1` };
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
    document.getElementById('teamALogo').src = lm.teamA.logo;
    document.getElementById('teamBLogo').src = lm.teamB.logo;
    document.getElementById('teamAScore').textContent = lm.teamA.score;
    document.getElementById('teamBScore').textContent = lm.teamB.score;
    document.getElementById('matchFormatLabel').textContent = lm.formatLabel || '';
    document.getElementById('matchTitle').textContent = lm.matchTitle || lm.game;
    document.getElementById('matchSub').textContent = lm.game || '';
    document.getElementById('likeCount').textContent = Number(lm.likes || 0).toLocaleString();

    if (lm.streamUrl === curUrl) return;
    curUrl = lm.streamUrl;
    if (hls) { hls.destroy(); hls = null; }
    const box = document.getElementById('playerContainer');
    const res = embedFromUrl(lm.streamUrl, lm.streamType);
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

  function renderComments(list) {
    chatMessages.innerHTML = list.map((c) => `
      <div class="chat-row">
        <div class="chat-row-left">
          <img class="chat-avatar" src="${c.avatar || '/assets/images/tiv4-logo.svg'}" alt="" />
          <div><div class="chat-author">${window.TCG.escapeHtml(c.userName)}<span class="chat-time">${window.TCG.timeAgo(c.createdAt)}</span></div><div class="chat-body">${window.TCG.escapeHtml(c.text)}</div></div>
        </div>
        <button type="button" class="chat-report-btn" data-cid="${c.id}" data-uid="${window.TCG.escapeHtml(c.userId)}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-text="${window.TCG.escapeHtml(c.text)}">တိုင်မည်</button>
      </div>`).join('');
    chatMessages.scrollTop = chatMessages.scrollHeight;
    chatMessages.querySelectorAll('.chat-report-btn').forEach((b) => {
      b.onclick = async () => {
        const reason = prompt('တိုင်ကြားလိုသည့် အကြောင်းအရင်း:', 'မသင့်လျော်သောမှတ်ချက်');
        if (!reason) return;
        await fetch(window.TCG.api('/api/live/report'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ commentId: b.dataset.cid, reportedUserId: b.dataset.uid, reportedUserName: b.dataset.uname, commentText: b.dataset.text, reason, reporterId: user.userId }) });
        alert('တိုင်ကြားပြီးပါပြီ။');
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

  document.getElementById('chatForm').onsubmit = (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    socket.emit('live:comment', { userId: user.userId, userName: user.name, avatar: user.avatar, text }, (ack) => {
      if (!ack?.ok) { alert(ack?.error || 'ပို့မရပါ'); if (ack?.ban) applyBan(ack.ban); }
      else chatInput.value = '';
    });
  };
  document.getElementById('likeBtn').onclick = () => socket.emit('live:like');
  document.getElementById('shareLiveBtn').onclick = () => window.TCG.openShareSheet({ title: curMatch?.matchTitle || 'TIV4 Live Arena', text: 'တိုက်ရိုက်ပွဲစဉ် ဝင်ကြည့်ပါ!', url: location.href });

  socket.on('live:viewers', (n) => { const v = Math.max(1, n); document.getElementById('viewerCount').textContent = v; document.getElementById('chatWatching').textContent = v; });
  socket.on('live:match-updated', renderMatch);
  socket.on('live:likes-updated', (n) => (document.getElementById('likeCount').textContent = n));
  socket.on('live:new-comment', (c) => { cache.push(c); renderComments(cache.slice(-80)); });
  socket.on('live:comments-sync', (l) => { cache = l; renderComments(cache); });
  socket.on('live:user-banned', (b) => { if (b.userId === user.userId) applyBan(b); });
  socket.on('live:user-unbanned', ({ userId }) => { if (userId === user.userId) applyBan(null); });
})();
