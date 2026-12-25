(async function () {
  await window.TCG.initShell();
  const user = window.TCG.getUser();
  const socket = io(window.TCG_API_BASE || undefined);
  socket.emit('live:join');

  let currentStreamUrl = null;
  let currentStreamType = null;
  let hlsInstance = null;
  let currentMatch = null;

  const chatMessages = document.getElementById('chatMessages');
  const chatInput = document.getElementById('chatInput');
  const chatSendBtn = document.getElementById('chatSendBtn');
  const banNotice = document.getElementById('banNotice');

  function convertToEmbed(url, type) {
    const raw = String(url || '').trim();
    if (!raw) return null;

    // YouTube Live / Watch / Short URL -> Clean Autoplay Embed
    const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (type === 'youtube' || ytMatch) {
      const vid = ytMatch ? ytMatch[1] : raw;
      return { kind: 'iframe', src: `https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&playsinline=1` };
    }

    // Facebook Live / Video URL -> Official Facebook Video Plugin Iframe
    if (type === 'facebook' || raw.includes('facebook.com') || raw.includes('fb.watch')) {
      const fbSrc = raw.includes('plugins/video.php')
        ? raw
        : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(raw)}&show_text=false&autoplay=true`;
      return { kind: 'iframe', src: fbSrc };
    }

    // TikTok Live / Video URL -> Official TikTok Embed or Direct Live Card
    if (type === 'tiktok' || raw.includes('tiktok.com')) {
      const ttVid = raw.match(/\/video\/(\d+)/);
      if (ttVid) {
        return { kind: 'iframe', src: `https://www.tiktok.com/embed/v2/${ttVid[1]}` };
      }
      return { kind: 'tiktok_live', url: raw };
    }

    if (type === 'iframe' || raw.includes('player.twitch.tv')) {
      return { kind: 'iframe', src: raw };
    }

    return { kind: 'video', src: raw };
  }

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
    pill.innerHTML = lm.isLive ? '<span class="live-pulse-dot" style="background:#FFF;box-shadow:none;"></span>LIVE' : 'OFFLINE';
    pill.className = lm.isLive ? 'badge-live' : 'badge-live offline';

    if (!lm.isLive) {
      if (hlsInstance) { hlsInstance.destroy(); hlsInstance = null; }
      currentStreamUrl = null;
      container.innerHTML = `
        <div style="text-align:center;padding:24px;max-width:440px;background:rgba(7,11,20,0.80);border:1px solid var(--border);border-radius:12px;">
          <div style="font-size:15px;font-weight:800;">လက်ရှိ Live ထုတ်လွှင့်မှု မရှိသေးပါ</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:6px;">Admin ဘက်မှ Live စတင်လိုက်သည်နှင့် ဤနေရာတွင် အလိုအလျောက် တိုက်ရိုက်ပေါ်လာပြီး Notification ပို့ပေးပါမည်။</div>
        </div>`;
      return;
    }

    if (lm.streamUrl === currentStreamUrl && lm.streamType === currentStreamType) return;
    currentStreamUrl = lm.streamUrl;
    currentStreamType = lm.streamType;
    if (hlsInstance) { hlsInstance.destroy(); hlsInstance = null; }

    const resolved = convertToEmbed(lm.streamUrl, lm.streamType);
    if (!resolved) {
      container.innerHTML = `
        <div style="text-align:center;padding:24px;max-width:480px;background:rgba(7,11,20,0.78);border:1px solid var(--border);border-radius:12px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:1.6px;color:#60A5FA;margin-bottom:6px;">LIVE BROADCAST ACTIVE</div>
          <div style="font-size:18px;font-weight:900;">${window.TCG.escapeHtml(lm.teamA.name)} vs ${window.TCG.escapeHtml(lm.teamB.name)}</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:6px;">Stream Feed (YouTube / Facebook / TikTok / HLS .m3u8) ချိတ်ဆက်နေပါသည်...</div>
        </div>`;
      return;
    }

    if (resolved.kind === 'iframe') {
      container.innerHTML = `<iframe src="${window.TCG.escapeHtml(resolved.src)}" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>`;
      return;
    }

    if (resolved.kind === 'tiktok_live') {
      container.innerHTML = `
        <div style="text-align:center;padding:26px;max-width:460px;background:rgba(7,11,20,0.88);border:1px solid var(--border-strong);border-radius:14px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:#F87171;margin-bottom:6px;">TIKTOK LIVE STREAM CONNECTED</div>
          <div style="font-size:18px;font-weight:900;margin-bottom:8px;">${window.TCG.escapeHtml(lm.teamA.name)} vs ${window.TCG.escapeHtml(lm.teamB.name)}</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-bottom:14px;">TikTok Live သည် Browser Iframe ကန့်သတ်ထားသဖြင့် အောက်ပါခလုတ်မှ တိုက်ရိုက်ဖွင့်ကြည့်နိုင်ပါသည် (Scoreboard &amp; Live Chat ဤနေရာတွင် Real-Time တက်နေပါသည်)။</div>
          <a href="${window.TCG.escapeHtml(resolved.url)}" target="_blank" class="btn btn-primary">Open TikTok Live Stream</a>
        </div>`;
      return;
    }

    container.innerHTML = `<video id="liveVideoEl" controls autoplay muted playsinline></video>`;
    const videoEl = document.getElementById('liveVideoEl');
    if (window.Hls && Hls.isSupported() && resolved.src.includes('.m3u8')) {
      hlsInstance = new Hls();
      hlsInstance.loadSource(resolved.src);
      hlsInstance.attachMedia(videoEl);
    } else {
      videoEl.src = resolved.src;
    }
  }

  function renderMatch(lm) {
    currentMatch = lm;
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
        ${c.userId !== 'TCG-DESK' ? `<button type="button" class="chat-report-btn" data-cid="${c.id}" data-uid="${window.TCG.escapeHtml(c.userId)}" data-uname="${window.TCG.escapeHtml(c.userName)}" data-text="${window.TCG.escapeHtml(c.text)}">Report</button>` : ''}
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
            commentId: btn.dataset.cid, reportedUserId: btn.dataset.uid,
            reportedUserName: btn.dataset.uname, commentText: btn.dataset.text,
            reason, reporterId: user.userId,
          }),
        });
        alert('Admin ထံ တိုင်ကြားပြီးပါပြီ။');
      };
    });
  }

  const initData = await (await fetch(window.TCG.api(`/api/live/state?userId=${encodeURIComponent(user.userId)}`), { headers: window.TCG.authHeaders() })).json();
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
  document.getElementById('shareLiveBtn').onclick = () => {
    const title = currentMatch ? `LIVE: ${currentMatch.teamA.name} vs ${currentMatch.teamB.name} (${currentMatch.matchTitle})` : 'TCG Live Arena';
    window.TCG.openShareSheet({ title, text: 'TCG Live Arena တွင် တိုက်ရိုက်ကြည့်ရှုပါ!', url: location.href });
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
