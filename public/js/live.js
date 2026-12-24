(async function () {
  const user = window.TCG.getUser();
  document.getElementById('chatUserBadge').textContent = user.name;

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
    banNotice.innerHTML = `<div class="alert alert-danger" style="margin:0;">${
      ban.permanent
        ? `သင့်အကောင့်ကို အမြဲတမ်းပိတ်ပင်ထားပါသည်။ (${window.TCG.escapeHtml(ban.reason)})`
        : `သင့်အကောင့်ကို ${ban.hours} နာရီ ယာယီပိတ်ထားပါသည်။ (${window.TCG.escapeHtml(ban.reason)})`
    }</div>`;
    chatInput.disabled = true;
    chatSendBtn.disabled = true;
  }

  function renderPlayer(lm) {
    const container = document.getElementById('playerContainer');
    const pill = document.getElementById('liveStatusPill');

    pill.textContent = lm.isLive ? 'LIVE' : 'OFFLINE';
    pill.className = lm.isLive ? 'live-pill' : 'live-pill offline';

    if (!lm.isLive) {
      container.innerHTML = `
        <div style="color:var(--text-secondary);font-size:15px;font-weight:700;">လက်ရှိ Live ထုတ်လွှင့်မှု မရှိသေးပါ</div>
        <div style="color:var(--text-muted);font-size:12.5px;margin-top:6px;">Admin ဘက်မှ Go Live နှိပ်သည်နှင့် ဤနေရာတွင် အလိုအလျောက် တိုက်ရိုက်ပေါ်လာပါမည်။</div>
      `;
      currentStreamUrl = null;
      return;
    }

    if (lm.streamUrl === currentStreamUrl && lm.streamType === currentStreamType) return;
    currentStreamUrl = lm.streamUrl;
    currentStreamType = lm.streamType;

    if (hlsInstance) {
      hlsInstance.destroy();
      hlsInstance = null;
    }

    if (!lm.streamUrl) {
      container.innerHTML = `
        <div style="max-width:440px;">
          <div style="font-size:13px;font-weight:800;color:#60A5FA;letter-spacing:1px;margin-bottom:8px;">BROADCAST READY</div>
          <div style="font-size:18px;font-weight:800;margin-bottom:8px;">${window.TCG.escapeHtml(lm.teamA.name)} vs ${window.TCG.escapeHtml(lm.teamB.name)}</div>
          <div style="font-size:12.5px;color:var(--text-secondary);">Admin Control Panel မှ OBS / Mobile Legends HLS (.m3u8) သို့မဟုတ် YouTube/Twitch Embed Link ထည့်လိုက်သည်နှင့် ဗီဒီယိုတိုက်ရိုက်ပေါ်လာပါမည်။</div>
        </div>
      `;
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
    document.getElementById('matchGameBadge').textContent = lm.game;
    document.getElementById('matchTitle').textContent = lm.matchTitle;
    document.getElementById('likeCount').textContent = lm.likes || 0;

    if (lm.adBanner) {
      document.getElementById('adTitle').textContent = lm.adBanner.title;
      document.getElementById('adSubtitle').textContent = lm.adBanner.subtitle;
      document.getElementById('adCta').textContent = lm.adBanner.ctaText || 'ကြည့်မည်';
      document.getElementById('adCta').href = lm.adBanner.ctaUrl || '/';
    }

    renderPlayer(lm);
  }

  function renderComments(list) {
    chatMessages.innerHTML = list
      .map(
        (c) => `
      <div class="chat-msg">
        <div class="chat-msg-top">
          <div class="chat-user">
            <img src="${c.avatar || '/assets/logos/tcg-logo.svg'}" alt="" />
            <span>${window.TCG.escapeHtml(c.userName)}</span>
          </div>
          ${
            c.userId !== 'TCG-SYSTEM'
              ? `<button type="button" class="btn btn-secondary btn-sm report-btn" style="padding:2px 8px;font-size:11px;"
                   data-cid="${c.id}" data-uid="${window.TCG.escapeHtml(c.userId)}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-text="${window.TCG.escapeHtml(c.text)}">
                   Report
                 </button>`
              : ''
          }
        </div>
        <div class="chat-text">${window.TCG.escapeHtml(c.text)}</div>
      </div>`
      )
      .join('');

    chatMessages.scrollTop = chatMessages.scrollHeight;

    chatMessages.querySelectorAll('.report-btn').forEach((btn) => {
      btn.onclick = async () => {
        const reason = prompt('တိုင်ကြားလိုသည့် အကြောင်းအရင်း ရေးပါ (ဥပမာ - ဆဲဆိုခြင်း / Spam):', 'ဆဲဆိုခြင်း / စည်းကမ်းဖောက်ဖျက်ခြင်း');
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
        alert('Admin ထံ တိုင်ကြားပြီးပါပြီ။');
      };
    });
  }

  // Initial Load
  const res = await fetch(window.TCG.api(`/api/live/state?userId=${encodeURIComponent(user.userId)}`));
  const state = await res.json();
  let commentsCache = state.comments || [];
  renderMatch(state.liveMatch);
  renderComments(commentsCache);
  document.getElementById('viewerCount').textContent = Math.max(1, state.viewerCount || 1);
  applyBanUI(state.ban);

  // Send Comment
  document.getElementById('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    socket.emit(
      'live:comment',
      {
        userId: user.userId,
        userName: user.name,
        avatar: user.avatar,
        text,
      },
      (ack) => {
        if (!ack?.ok) {
          alert(ack?.error || 'ပို့မရပါ');
          if (ack?.ban) applyBanUI(ack.ban);
        } else {
          chatInput.value = '';
        }
      }
    );
  });

  // Like Button
  document.getElementById('likeBtn').addEventListener('click', () => {
    socket.emit('live:like');
  });

  // Real-time Socket Events
  socket.on('live:viewers', (count) => {
    document.getElementById('viewerCount').textContent = Math.max(1, count);
  });

  socket.on('live:match-updated', (lm) => renderMatch(lm));

  socket.on('live:likes-updated', (likes) => {
    document.getElementById('likeCount').textContent = likes;
  });

  socket.on('live:new-comment', (c) => {
    commentsCache.push(c);
    renderComments(commentsCache.slice(-80));
  });

  socket.on('live:comments-sync', (list) => {
    commentsCache = list;
    renderComments(commentsCache);
  });

  socket.on('live:user-banned', (ban) => {
    if (ban.userId === user.userId) applyBanUI(ban);
  });

  socket.on('live:user-unbanned', ({ userId }) => {
    if (userId === user.userId) applyBanUI(null);
  });
})();
