(async function () {
  window.TCG.initShell();
  const user = window.TCG.getUser();
  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  let currentStreamUrl = null;
  let currentStreamType = null;
  let hlsInstance = null;

  const chatMessages = document.getElementById('chatMessages');
  const chatInput = document.getElementById('chatInput');
  const chatSendBtn = document.getElementById('chatSendBtn');
  const banNotice = document.getElementById('banNotice');

  function applyBanUI(ban) {
    if (!ban) {
      banNotice.style.display = 'none';
      chatInput.disabled = false;
      chatSendBtn.disabled = false;
      return;
    }
    banNotice.style.display = 'block';
    banNotice.innerHTML = `<div class="alert alert-danger" style="margin:0;font-size:12px;">${
      ban.permanent
        ? `သင့်အကောင့်ကို အမြဲတမ်းပိတ်ပင်ထားပါသည်။ (${window.TCG.escapeHtml(ban.reason)})`
        : `သင့်အကောင့်ကို ${ban.hours} နာရီ ယာယီပိတ်ထားပါသည်။ (${window.TCG.escapeHtml(ban.reason)})`
    }</div>`;
    chatInput.disabled = true;
    chatSendBtn.disabled = true;
  }

  function renderPlayer(lm) {
    const container = document.getElementById('playerContainer');
    const pill = document.getElementById('livePill');
    pill.innerHTML = lm.isLive
      ? '<span class="live-pulse-dot" style="background:#FFF;box-shadow:none;"></span>LIVE'
      : 'OFFLINE';
    pill.className = lm.isLive ? 'badge-live' : 'badge-live offline';

    if (!lm.isLive) {
      if (hlsInstance) { hlsInstance.destroy(); hlsInstance = null; }
      currentStreamUrl = null;
      container.innerHTML = `
        <div style="text-align:center;padding:24px;max-width:440px;background:rgba(7,11,20,0.78);border:1px solid var(--border);border-radius:12px;">
          <div style="font-size:15px;font-weight:800;">လက်ရှိ Live ထုတ်လွှင့်မှု ခေတ္တရပ်နားထားပါသည်</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:6px;">ပွဲစဉ်အသစ် စတင်သည်နှင့် ဤနေရာတွင် အလိုအလျောက် တိုက်ရိုက်ပေါ်လာပါမည်။</div>
        </div>`;
      return;
    }

    if (lm.streamUrl === currentStreamUrl && lm.streamType === currentStreamType) return;
    currentStreamUrl = lm.streamUrl;
    currentStreamType = lm.streamType;
    if (hlsInstance) { hlsInstance.destroy(); hlsInstance = null; }

    if (!lm.streamUrl) {
      container.innerHTML = `
        <div style="text-align:center;padding:24px;max-width:480px;background:rgba(7,11,20,0.74);border:1px solid var(--border);border-radius:12px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:1.6px;color:#60A5FA;margin-bottom:6px;">LIVE BROADCAST STANDBY</div>
          <div style="font-size:18px;font-weight:900;">${window.TCG.escapeHtml(lm.teamA.name)} vs ${window.TCG.escapeHtml(lm.teamB.name)}</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:6px;">HLS (.m3u8) သို့မဟုတ် Live Embed Stream ချိတ်ဆက်ပြီးသည်နှင့် ဗီဒီယိုတိုက်ရိုက်ပြသပါမည်။</div>
        </div>`;
      return;
    }

    if (lm.streamType === 'iframe' || lm.streamUrl.includes('youtube.com/embed') || lm.streamUrl.includes('player.twitch.tv')) {
      container.innerHTML = `<iframe src="${window.TCG.escapeHtml(lm.streamUrl)}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
      return;
    }

    container.innerHTML = `<video id="liveVideoEl" controls autoplay muted playsinline></video>`;
    const videoEl = document.getElementById('liveVideoEl');
    if (window.Hls && Hls.isSupported() && lm.streamUrl.includes('.m3u8')) {
      hlsInstance = new Hls();
      hlsInstance.loadSource(lm.streamUrl);
      hlsInstance.attachMedia(videoEl);
    } else {
      videoEl.src = lm.streamUrl;
    }
  }

  function renderMatch(lm) {
    document.getElementById('teamAName').textContent = lm.teamA.name;
    document.getElementById('teamBName').textContent = lm.teamB.name;
    document.getElementById('teamALogo').src = lm.teamA.logo;
    document.getElementById('teamBLogo').src = lm.teamB.logo;
    document.getElementById('teamAScore').textContent = lm.teamA.score;
    document.getElementById('teamBScore').textContent = lm.teamB.score;
    document.getElementById('matchFormatLabel').textContent = lm.formatLabel;
    document.getElementById('matchTitle').textContent = lm.matchTitle;
    document.getElementById('matchSub').textContent = `${lm.game} • ${lm.modeLabel || 'Live Broadcast'}`;
    document.getElementById('likeCount').textContent = Number(lm.likes || 0).toLocaleString();
    if (lm.adBanner) {
      document.getElementById('adTitle').textContent = lm.adBanner.title;
      document.getElementById('adSubtitle').textContent = lm.adBanner.subtitle;
      document.getElementById('adCta').textContent = lm.adBanner.ctaText || 'TOP-UP NOW';
      document.getElementById('adCta').href = lm.adBanner.ctaUrl || '/';
    }
    renderPlayer(lm);
  }

  function renderComments(list) {
    chatMessages.innerHTML = list
      .map(
        (c) => `
      <div class="chat-row">
        <div class="chat-row-left">
          <img class="chat-avatar" src="${c.avatar || '/assets/images/tcg-emblem-blue.png'}" alt="" />
          <div style="min-width:0;">
            <div class="chat-author">${window.TCG.escapeHtml(c.userName)}<span class="chat-time">${window.TCG.timeAgo(c.createdAt)}</span></div>
            <div class="chat-body">${window.TCG.escapeHtml(c.text)}</div>
          </div>
        </div>
        ${
          c.userId !== 'TCG-DESK'
            ? `<button type="button" class="chat-report-btn" data-cid="${c.id}" data-uid="${window.TCG.escapeHtml(c.userId)}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-text="${window.TCG.escapeHtml(c.text)}">Report</button>`
            : ''
        }
      </div>`
      )
      .join('');
    chatMessages.scrollTop = chatMessages.scrollHeight;

    chatMessages.querySelectorAll('.chat-report-btn').forEach((btn) => {
      btn.onclick = async () => {
        const reason = prompt('တိုင်ကြားလိုသည့် အကြောင်းအရင်း:', 'Abusive text / spam');
        if (!reason) return;
        await fetch(window.TCG.api('/api/live/report'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            commentId: btn.dataset.cid,
            reportedUserId: btn.dataset.uid,
            reportedUserName: btn.dataset.uname,
            commentText: btn.dataset.text,
            reason,
            reporterId: user.userId,
          }),
        });
        alert('တိုင်ကြားမှု ပေးပို့ပြီးပါပြီ။');
      };
    });
  }

  const initData = await (await fetch(window.TCG.api(`/api/live/state?userId=${encodeURIComponent(user.userId)}`))).json();
  let commentsCache = initData.comments || [];
  renderMatch(initData.liveMatch);
  renderComments(commentsCache);
  const vc = Math.max(1, initData.viewerCount || 1);
  document.getElementById('viewerCount').textContent = vc.toLocaleString();
  document.getElementById('chatWatching').textContent = vc.toLocaleString();
  applyBanUI(initData.ban);

  document.getElementById('chatForm').onsubmit = (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    socket.emit('live:comment', { userId: user.userId, userName: user.name, avatar: user.avatar, text }, (ack) => {
      if (!ack?.ok) {
        alert(ack?.error || 'ပို့မရပါ');
        if (ack?.ban) applyBanUI(ack.ban);
      } else {
        chatInput.value = '';
      }
    });
  };

  document.getElementById('likeBtn').onclick = () => socket.emit('live:like');
  document.getElementById('shareBtn').onclick = () => {
    navigator.clipboard?.writeText(location.href);
    document.getElementById('shareBtn').textContent = 'Link Copied ✓';
    setTimeout(() => (document.getElementById('shareBtn').textContent = 'Share'), 1800);
  };

  socket.on('live:viewers', (n) => {
    const v = Math.max(1, n);
    document.getElementById('viewerCount').textContent = v.toLocaleString();
    document.getElementById('chatWatching').textContent = v.toLocaleString();
  });
  socket.on('live:match-updated', (lm) => renderMatch(lm));
  socket.on('live:likes-updated', (n) => (document.getElementById('likeCount').textContent = Number(n).toLocaleString()));
  socket.on('live:new-comment', (c) => { commentsCache.push(c); renderComments(commentsCache.slice(-80)); });
  socket.on('live:comments-sync', (list) => { commentsCache = list; renderComments(commentsCache); });
  socket.on('live:user-banned', (ban) => { if (ban.userId === user.userId) applyBanUI(ban); });
  socket.on('live:user-unbanned', ({ userId }) => { if (userId === user.userId) applyBanUI(null); });
})();
