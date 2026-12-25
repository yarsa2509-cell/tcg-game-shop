(function () {
  const urlRemote = new URLSearchParams(location.search).get('remote') || '';
  let adminPin = sessionStorage.getItem('tivo_pin') || '';
  let remoteToken = urlRemote || sessionStorage.getItem('tivo_remote') || '';
  let dash = null, selThread = null, evtPosterB64 = '', monChannel = 'regular', monReplyTo = '', lastMonEmbedKey = '';
  let mediaRecorder = null, recStream = null;

  const socket = io(window.TCG_API_BASE || undefined);
  const toast = (m) => { const t = document.getElementById('admToast'); t.textContent = m; t.style.display = 'block'; setTimeout(() => (t.style.display = 'none'), 4500); };

  function adminAuthHeaders(extra = {}) {
    return {
      ...(adminPin ? { 'x-admin-pin': adminPin } : {}),
      ...(remoteToken ? { 'x-remote-token': remoteToken } : {}),
      ...extra,
    };
  }

  async function api(path, opts = {}) {
    return (await fetch(window.TCG.api(path), {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...adminAuthHeaders(), ...(opts.headers || {}) },
    })).json();
  }

  // Binary Direct Media Uploader (Video MP4/WebM/MOV & Images up to 80MB)
  async function uploadBinaryMedia(file) {
    const res = await fetch(window.TCG.api('/api/admin/upload-media'), {
      method: 'POST',
      headers: adminAuthHeaders({
        'Content-Type': file.type || 'application/octet-stream',
        'x-file-name': encodeURIComponent(file.name || 'upload.mp4'),
      }),
      body: file,
    });
    return res.json();
  }

  async function login(pin, rt = '') {
    const d = await (await fetch(window.TCG.api('/api/admin/login'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin, remoteToken: rt }) })).json();
    if (!d.ok) return (document.getElementById('adminLoginErr').textContent = d.error);
    if (pin) { adminPin = pin; sessionStorage.setItem('tivo_pin', pin); }
    if (rt) { remoteToken = rt; sessionStorage.setItem('tivo_remote', rt); }
    document.getElementById('adminLoginErr').textContent = '';
    document.getElementById('pinScreen').style.display = 'none';
    document.getElementById('adminShell').style.display = 'grid';
    load();
  }

  document.getElementById('adminLoginBtn').onclick = () => login(document.getElementById('adminPinInput').value.trim());
  document.getElementById('adminPinInput').onkeydown = (e) => { if (e.key === 'Enter') document.getElementById('adminLoginBtn').click(); };

  // FIXED ADMIN LOGOUT (Custom Modal + Full Clean Reset!)
  const logoutModal = document.getElementById('admLogoutModal');
  document.getElementById('admLogoutBtn').onclick = () => logoutModal.classList.add('open');
  document.getElementById('cancelAdmLogoutBtn').onclick = () => logoutModal.classList.remove('open');
  document.getElementById('confirmAdmLogoutBtn').onclick = () => {
    stopRecordLive(false);
    adminPin = '';
    remoteToken = '';
    sessionStorage.removeItem('tivo_pin');
    sessionStorage.removeItem('tivo_remote');
    sessionStorage.clear();
    logoutModal.classList.remove('open');
    document.getElementById('adminShell').style.display = 'none';
    document.getElementById('pinScreen').style.display = 'flex';
    document.getElementById('adminPinInput').value = '';
    history.replaceState(null, '', '/admin.html');
  };

  document.getElementById('enableAdminPushBtn').onclick = async () => {
    const r = await window.TCG.enableWebPush({ role: 'admin', adminPin });
    toast(r.ok ? 'Admin နိုတီ ဖွင့်ပြီးပါပြီ!' : r.error);
  };

  const sb = document.getElementById('admSidebar'), ov = document.getElementById('sidebarOverlay');
  document.getElementById('admMenuBtn').onclick = () => { sb.classList.add('open'); ov.classList.add('open'); };
  ov.onclick = () => { sb.classList.remove('open'); ov.classList.remove('open'); };
  document.querySelectorAll('.adm-nav-btn').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('.adm-nav-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      document.querySelectorAll('.adm-view').forEach((v) => (v.style.display = v.id === `view-${b.dataset.view}` ? 'block' : 'none'));
      sb.classList.remove('open'); ov.classList.remove('open');
    };
  });

  async function load() {
    const d = await api('/api/admin/dashboard');
    if (!d.ok) return;
    dash = d;
    const pendOrders = d.orders.filter((o) => o.status === 'PENDING_VERIFICATION').length + (d.deposits || []).filter((x) => x.status === 'PENDING_VERIFICATION').length;
    document.getElementById('navPendingCount').textContent = pendOrders;
    document.getElementById('navRegCount').textContent = d.registrations.filter((r) => r.status === 'PENDING_REVIEW').length;
    document.getElementById('navEscCount').textContent = d.supportThreads.filter((t) => t.escalated || t.unreadByAdmin > 0).length;
    const totalU = d.users?.length || 0;
    document.getElementById('navUserCount').textContent = totalU;
    document.getElementById('admTopUsers').textContent = totalU;
    document.getElementById('kpiUsers').textContent = `${totalU} ဦး`;
    document.getElementById('kpiPush').textContent = d.finance.pushUsers || 0;
    document.getElementById('usersTotalLabel').textContent = totalU;
    document.getElementById('admViewers').textContent = d.viewerCount || 0;
    document.getElementById('envGroqBadge').textContent = d.envStatus.groqReady ? 'Groq AI: ချိတ်ဆက်ပြီး' : 'Groq AI: Render Env ထည့်ရန်';
    document.getElementById('kpiRev').textContent = window.TCG.formatMmk(d.finance.totalRevenueMmk);
    document.getElementById('kpiPend').textContent = window.TCG.formatMmk(d.finance.pendingMmk);

    const anyLive = d.regularLive?.isLive || d.liveMatch?.isLive;
    document.getElementById('admStreamPill').textContent = anyLive ? 'Live: ဖွင့်ထား' : 'Live: ပိတ်ထား';

    renderDeposits(); renderOrders(); renderPricing(); renderGameEventForm(); renderRegularLive(); renderLive(); renderLiveMonitor(); renderReportsAndBans(); renderTrns(); renderSupport(); renderUsers(document.getElementById('userSearchIn').value.trim()); renderHls(); renderSettings();
  }
  document.getElementById('refBtn').onclick = load;

  // 1. DEPOSITS & ORDERS
  function renderDeposits() {
    const w = document.getElementById('depositsTableWrap');
    const list = dash.deposits || [];
    w.innerHTML = list.length
      ? `<div class="table-scroll"><table><thead><tr><th>ID</th><th>User</th><th>ပမာဏ</th><th>Slip</th><th>Status</th><th>လုပ်ဆောင်ရန်</th></tr></thead><tbody>${list.map((d) => `<tr><td><strong>${d.id}</strong></td><td>${window.TCG.escapeHtml(d.userName)} (${d.userId})</td><td><strong>${window.TCG.escapeHtml(d.paidDisplay || window.TCG.formatMmk(d.amountMmk))}</strong><br><small style="color:#6EE7B7;">Wallet: ${window.TCG.formatMmk(d.amountMmk)}</small><br><small>${window.TCG.escapeHtml(d.bankName)} • ${window.TCG.escapeHtml(d.txnId)}</small></td><td>${d.slipUrl ? `<a href="${d.slipUrl}" target="_blank" class="adm-btn adm-btn-ghost">ကြည့်မည်</a>` : '-'}</td><td><span class="status-pill status-${d.status}">${d.status}</span></td><td>${d.status === 'PENDING_VERIFICATION' ? `<button class="adm-btn adm-btn-green dap" data-id="${d.id}">အတည်ပြု (Wallet ထည့်)</button> <button class="adm-btn adm-btn-red drj" data-id="${d.id}">ပယ်ချ</button>` : 'ပြီးစီး'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div style="color:var(--adm-muted);font-size:12.5px;">Wallet ငွေဖြည့်တောင်းဆိုမှု မရှိသေးပါ။</div>';
    w.querySelectorAll('.dap').forEach((b) => (b.onclick = async () => { await api(`/api/admin/deposits/${b.dataset.id}/approve`, { method: 'POST' }); toast('Wallet ထဲ ငွေထည့်သွင်းပြီးပါပြီ!'); load(); }));
    w.querySelectorAll('.drj').forEach((b) => (b.onclick = async () => { const r = prompt('ပယ်ချရသည့်အကြောင်းအရင်း:', 'ပြေစာအတု သို့မဟုတ် ငွေမဝင်ရောက်ပါ'); if (r) { await api(`/api/admin/deposits/${b.dataset.id}/reject`, { method: 'POST', body: JSON.stringify({ reason: r }) }); load(); } }));
  }

  function renderOrders() {
    const w = document.getElementById('ordersTableWrap');
    w.innerHTML = dash.orders.length
      ? `<div class="table-scroll"><table><thead><tr><th>Order</th><th>Game/ID</th><th>Package</th><th>Slip</th><th>Status</th><th>လုပ်ဆောင်ရန်</th></tr></thead><tbody>${dash.orders.map((o) => `<tr><td><strong>${o.id}</strong></td><td>${o.gameName} (${o.gameId})</td><td>${window.TCG.escapeHtml(o.packageTitle)}<br>${window.TCG.formatMmk(o.priceMmk)}</td><td>${o.slipUrl ? `<a href="${o.slipUrl}" target="_blank" class="adm-btn adm-btn-ghost">ကြည့်မည်</a>` : '-'}</td><td><span class="status-pill status-${o.status}">${o.status}</span></td><td>${o.status === 'PENDING_VERIFICATION' ? `<button class="adm-btn adm-btn-green ap" data-id="${o.id}">အတည်ပြု</button> <button class="adm-btn adm-btn-red rj" data-id="${o.id}">ပယ်ချ</button>` : 'ပြီးစီး'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div style="color:var(--adm-muted);">အော်ဒါမရှိသေးပါ။</div>';
    w.querySelectorAll('.ap').forEach((b) => (b.onclick = async () => { await api(`/api/admin/orders/${b.dataset.id}/approve`, { method: 'POST' }); load(); }));
    w.querySelectorAll('.rj').forEach((b) => (b.onclick = async () => { const r = prompt('ပယ်ချရသည့်အကြောင်းအရင်း:'); if (r) { await api(`/api/admin/orders/${b.dataset.id}/reject`, { method: 'POST', body: JSON.stringify({ reason: r }) }); load(); } }));
  }

  // 2. PRICING & GAME EVENT BANNERS
  document.getElementById('pricingGameSelect').onchange = () => renderPricing();
  function renderPricing() {
    const gKey = document.getElementById('pricingGameSelect').value;
    const g = dash.games.find((x) => x.key === gKey);
    const w = document.getElementById('pricingTableWrap');
    w.innerHTML = `<div class="table-scroll"><table><thead><tr><th>Package</th><th>ဈေးနှုန်း (MMK)</th><th>လျှော့ဈေး %</th><th>သိမ်းမည်</th></tr></thead><tbody>${g.packages.map((p) => `<tr><td><strong>${p.title}</strong></td><td><input type="number" class="adm-input pp" data-id="${p.id}" value="${p.priceMmk}" style="width:110px;" /></td><td><input type="number" class="adm-input pd" data-id="${p.id}" value="${p.discountPct || 0}" style="width:75px;" /></td><td><button class="adm-btn adm-btn-green sp" data-id="${p.id}">သိမ်းမည်</button></td></tr>`).join('')}</tbody></table></div>`;
    w.querySelectorAll('.sp').forEach((b) => (b.onclick = async () => {
      await api('/api/admin/pricing/package', { method: 'POST', body: JSON.stringify({ gameKey: gKey, id: b.dataset.id, priceMmk: Number(w.querySelector(`.pp[data-id="${b.dataset.id}"]`).value), discountPct: Number(w.querySelector(`.pd[data-id="${b.dataset.id}"]`).value) }) });
      toast('ဈေးနှုန်းသိမ်းပြီးပါပြီ!'); load();
    }));
  }
  document.getElementById('applyGlobalDiscBtn').onclick = async () => {
    await api('/api/admin/pricing/game-discount', { method: 'POST', body: JSON.stringify({ gameKey: document.getElementById('pricingGameSelect').value, discountPct: Number(document.getElementById('globalDiscInput').value || 0) }) });
    toast('လျှော့ဈေး % သတ်မှတ်ပြီးပါပြီ!'); load();
  };

  function renderGameEventForm() {
    const g = dash.games.find((x) => x.key === document.getElementById('evtGameSel').value);
    if (!g) return;
    document.getElementById('evtTagIn').value = g.eventTag || '';
    document.getElementById('evtTitleIn').value = g.eventTitle || '';
    document.getElementById('evtSubIn').value = g.eventSubtitle || '';
  }
  document.getElementById('evtGameSel').onchange = renderGameEventForm;
  document.getElementById('evtPosterIn').onchange = async (e) => { if (e.target.files?.[0]) evtPosterB64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('saveEvtBtn').onclick = async () => {
    await api('/api/admin/game-event', { method: 'POST', body: JSON.stringify({ gameKey: document.getElementById('evtGameSel').value, eventTag: document.getElementById('evtTagIn').value, eventTitle: document.getElementById('evtTitleIn').value, eventSubtitle: document.getElementById('evtSubIn').value, eventPosterBase64: evtPosterB64 }) });
    evtPosterB64 = '';
    toast('Game Event Banner သိမ်းဆည်းပြီးပါပြီ!');
    load();
  };

  // 3A. SEPARATED REGULAR LIVE (YouTube / Facebook / TikTok ONLY!)
  function renderRegularLive() {
    const rl = dash.regularLive || {};
    document.getElementById('regLiveTitleIn').value = rl.title || '';
    document.getElementById('regLiveDescIn').value = rl.description || '';
    document.getElementById('regLivePlatformIn').value = rl.activePlatform || 'youtube';
    document.getElementById('regYtIn').value = rl.youtubeUrl || '';
    document.getElementById('regFbIn').value = rl.facebookUrl || '';
    document.getElementById('regTtIn').value = rl.tiktokUrl || '';
    const t = document.getElementById('regLiveToggleBtn');
    t.classList.toggle('offline', !rl.isLive);
    document.getElementById('regLiveLabel').textContent = rl.isLive ? 'LIVE ဖွင့်ထားသည်' : 'Live ပိတ်ထားသည်';
  }
  const patchRegLive = async (p) => { await api('/api/admin/regular-live', { method: 'POST', body: JSON.stringify(p) }); load(); };
  document.getElementById('regLiveToggleBtn').onclick = () => patchRegLive({ isLive: !(dash.regularLive?.isLive) });
  document.getElementById('saveRegLiveBtn').onclick = () => {
    patchRegLive({
      title: document.getElementById('regLiveTitleIn').value,
      description: document.getElementById('regLiveDescIn').value,
      activePlatform: document.getElementById('regLivePlatformIn').value,
      youtubeUrl: document.getElementById('regYtIn').value,
      facebookUrl: document.getElementById('regFbIn').value,
      tiktokUrl: document.getElementById('regTtIn').value,
    });
    toast('ရိုးရိုး Live အချက်အလက် သိမ်းဆည်းပြီးပါပြီ!');
  };

  // 3B. TOURNAMENT MATCH LIVE + RECORD-TO-LIVE BROADCASTER
  function renderLive() {
    const lm = dash.liveMatch;
    document.getElementById('remotePairLink').value = `${location.origin}/admin.html?remote=${dash.remotePairToken}`;
    document.getElementById('admStreamType').value = lm.streamType || 'youtube';
    const ss = lm.streamSources || {};
    document.getElementById('admYtUrl').value = ss.youtube || (lm.streamType === 'youtube' ? lm.streamUrl || '' : '');
    document.getElementById('admFbUrl').value = ss.facebook || (lm.streamType === 'facebook' ? lm.streamUrl || '' : '');
    document.getElementById('admTtUrl').value = ss.tiktok || (lm.streamType === 'tiktok' ? lm.streamUrl || '' : '');
    document.getElementById('admStreamUrl').value = ss.hls || (lm.streamType === 'hls' ? lm.streamUrl || '' : '');
    document.getElementById('admMatchTitle').value = lm.matchTitle || '';
    document.getElementById('admTeamAName').value = lm.teamA.name || '';
    document.getElementById('admTeamBName').value = lm.teamB.name || '';
    document.getElementById('scA').textContent = lm.teamA.score;
    document.getElementById('scB').textContent = lm.teamB.score;
    const t = document.getElementById('goLiveToggleBtn');
    t.classList.toggle('offline', !lm.isLive);
    document.getElementById('goLiveLabel').textContent = lm.isLive ? 'ပြိုင်ပွဲ LIVE ဖွင့်ထား' : 'ပြိုင်ပွဲ Live ပိတ်ထား';
  }
  const patchLive = async (p) => { await api('/api/admin/live', { method: 'POST', body: JSON.stringify(p) }); load(); };
  document.getElementById('copyPairBtn').onclick = () => { navigator.clipboard?.writeText(document.getElementById('remotePairLink').value); toast('ဒုတိယဖုန်း Link ကူးပြီးပါပြီ!'); };
  document.getElementById('goLiveToggleBtn').onclick = () => patchLive({ isLive: !dash.liveMatch.isLive });
  document.getElementById('aPlus').onclick = () => patchLive({ teamAScore: dash.liveMatch.teamA.score + 1 });
  document.getElementById('aMin').onclick = () => patchLive({ teamAScore: Math.max(0, dash.liveMatch.teamA.score - 1) });
  document.getElementById('bPlus').onclick = () => patchLive({ teamBScore: dash.liveMatch.teamB.score + 1 });
  document.getElementById('bMin').onclick = () => patchLive({ teamBScore: Math.max(0, dash.liveMatch.teamB.score - 1) });
  document.getElementById('saveLiveBtn').onclick = () => {
    const stype = document.getElementById('admStreamType').value;
    const sources = {
      youtube: document.getElementById('admYtUrl').value.trim(),
      facebook: document.getElementById('admFbUrl').value.trim(),
      tiktok: document.getElementById('admTtUrl').value.trim(),
      hls: document.getElementById('admStreamUrl').value.trim(),
    };
    const primaryUrl = sources[stype] || sources.youtube || sources.facebook || sources.tiktok || sources.hls || '';
    patchLive({ streamType: stype, streamUrl: primaryUrl, streamSources: sources, matchTitle: document.getElementById('admMatchTitle').value, teamAName: document.getElementById('admTeamAName').value, teamBName: document.getElementById('admTeamBName').value });
    toast('ပြိုင်ပွဲ Live အချက်အလက် သိမ်းဆည်းပြီးပါပြီ!');
  };


  // 3C. ADMIN LIVE VIDEO MONITOR + LIVE COMMENT REPLY + REPORTS & BANS
  function buildAdminEmbed(url, type = '') {
    const raw = String(url || '').trim();
    if (!raw) return null;
    if (raw.startsWith('/uploads/') || /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(raw)) return { kind: 'video', src: raw };
    const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (type === 'youtube' || yt) return { kind: 'iframe', src: `https://www.youtube.com/embed/${yt ? yt[1] : raw}?autoplay=0&playsinline=1` };
    if (type === 'facebook' || raw.includes('facebook.com') || raw.includes('fb.watch')) {
      return { kind: 'iframe', src: raw.includes('plugins/video.php') ? raw : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(raw)}&show_text=false` };
    }
    if (type === 'tiktok' || raw.includes('tiktok.com')) {
      const m = raw.match(/\/video\/(\d+)/);
      return m ? { kind: 'iframe', src: `https://www.tiktok.com/embed/v2/${m[1]}` } : { kind: 'link', url: raw };
    }
    return { kind: 'video', src: raw };
  }

  function setMonReplyTo(uname) {
    monReplyTo = uname || '';
    const bar = document.getElementById('admLiveReplyBar');
    if (!monReplyTo) { bar.style.display = 'none'; bar.innerHTML = ''; return; }
    bar.style.display = 'flex';
    bar.innerHTML = `<span>@${window.TCG.escapeHtml(monReplyTo)} ထံ ပြန်ဖြေမည်</span><button type="button" class="adm-btn adm-btn-ghost" style="padding:2px 7px;">✕</button>`;
    bar.querySelector('button').onclick = () => setMonReplyTo('');
  }

  function renderLiveMonitor(forceVideo = false) {
    if (!dash) return;
    const isReg = monChannel === 'regular';
    document.getElementById('monTabReg').className = isReg ? 'adm-btn adm-btn-green' : 'adm-btn adm-btn-ghost';
    document.getElementById('monTabTrn').className = !isReg ? 'adm-btn adm-btn-green' : 'adm-btn adm-btn-ghost';
    document.getElementById('admMonChatTitle').textContent = isReg ? 'ရိုးရိုး Live မှတ်ချက်များ' : 'ပြိုင်ပွဲ Live မှတ်ချက်များ';

    const target = isReg ? (dash.regularLive || {}) : (dash.liveMatch || {});
    const r = target.reactions || {};
    document.getElementById('admLiveReactBar').innerHTML = `
      <strong>Reactions (${target.likes || 0}):</strong>
      <span>👍 ${r.like || 0}</span>
      <span>❤️ ${r.love || 0}</span>
      <span>😂 ${r.haha || 0}</span>
      <span>😮 ${r.wow || 0}</span>
      <span>😢 ${r.sad || 0}</span>
      <span>😡 ${r.angry || 0}</span>`;

    // Video Preview inside Admin
    let url = '', type = 'youtube';
    if (isReg) {
      type = target.activePlatform || 'youtube';
      url = (type === 'youtube' ? target.youtubeUrl : type === 'facebook' ? target.facebookUrl : target.tiktokUrl) || target.youtubeUrl || target.facebookUrl || target.tiktokUrl || '';
    } else {
      type = target.streamType || 'youtube';
      const ss = target.streamSources || {};
      url = target.streamUrl || ss.youtube || ss.facebook || ss.tiktok || ss.hls || '';
    }
    const embedKey = `${monChannel}|${target.isLive}|${url}|${type}`;
    if (forceVideo || embedKey !== lastMonEmbedKey) {
      lastMonEmbedKey = embedKey;
      const box = document.getElementById('admLivePreviewBox');
      if (!target.isLive || !url) {
        box.innerHTML = `<div style="padding:18px;text-align:center;">${target.isLive ? 'Live Stream Link မထည့်ရသေးပါ' : 'Live ပိတ်ထားပါသည် — ဖွင့်လိုက်ပါက ဤနေရာတွင် တိုက်ရိုက်ပြန်ကြည့်နိုင်မည်'}</div>`;
      } else {
        const emb = buildAdminEmbed(url, type);
        if (emb?.kind === 'iframe') box.innerHTML = `<iframe src="${window.TCG.escapeHtml(emb.src)}" style="width:100%;height:100%;border:none;" allowfullscreen></iframe>`;
        else if (emb?.kind === 'link') box.innerHTML = `<div style="padding:18px;text-align:center;"><a href="${window.TCG.escapeHtml(emb.url)}" target="_blank" class="adm-btn adm-btn-blue">TikTok Live ဖွင့်ကြည့်မည်</a></div>`;
        else if (emb?.kind === 'video') box.innerHTML = `<video src="${window.TCG.escapeHtml(emb.src)}" controls playsinline muted style="width:100%;height:100%;background:#000;"></video>`;
      }
    }

    // Comments Feed
    const list = isReg ? (dash.regularComments || []) : (dash.comments || []);
    document.getElementById('admMonChatCount').textContent = `${list.length} ခု`;
    const feed = document.getElementById('admLiveCommentsFeed');
    feed.innerHTML = list.length ? list.map((c) => `
      <div class="mod-item" style="margin-bottom:6px;padding:9px 10px;${c.isAdmin ? 'border-color:#38BDF8;background:rgba(37,99,235,0.16);' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
          <div style="font-size:12px;">
            <strong>${window.TCG.escapeHtml(c.userName)}</strong>
            ${c.isAdmin ? '<span class="status-pill status-APPROVED" style="margin-left:4px;">OFFICIAL</span>' : `<small style="color:var(--adm-muted);margin-left:4px;">${window.TCG.escapeHtml(c.userId)}</small>`}
          </div>
          <div style="display:flex;gap:4px;">
            ${c.isAdmin ? '' : `<button type="button" class="adm-btn adm-btn-blue lc-rep" data-un="${window.TCG.escapeHtml(c.userName)}" style="padding:3px 7px;font-size:10.5px;">ပြန်ဖြေ</button>`}
            <button type="button" class="adm-btn adm-btn-ghost lc-del" data-id="${c.id}" style="padding:3px 7px;font-size:10.5px;">ဖျက်</button>
            ${c.isAdmin ? '' : `<button type="button" class="adm-btn adm-btn-red lc-ban" data-uid="${window.TCG.escapeHtml(c.userId)}" data-un="${window.TCG.escapeHtml(c.userName)}" style="padding:3px 7px;font-size:10.5px;">Ban</button>`}
          </div>
        </div>
        <div style="font-size:12.5px;color:#E2E8F0;">${c.replyTo ? `<strong style="color:#38BDF8;">@${window.TCG.escapeHtml(c.replyTo)} </strong>` : ''}${window.TCG.escapeHtml(c.text)}</div>
      </div>`).join('') : '<div style="color:var(--adm-muted);font-size:12.5px;text-align:center;padding:24px 0;">မှတ်ချက် မရှိသေးပါ။</div>';
    feed.scrollTop = feed.scrollHeight;

    feed.querySelectorAll('.lc-rep').forEach((b) => (b.onclick = () => { setMonReplyTo(b.dataset.un); document.getElementById('admLiveReplyInput').focus(); }));
    feed.querySelectorAll('.lc-del').forEach((b) => (b.onclick = async () => { await api(`/api/admin/live/comment/${monChannel}/${b.dataset.id}`, { method: 'DELETE' }); load(); }));
    feed.querySelectorAll('.lc-ban').forEach((b) => (b.onclick = async () => {
      const hrs = prompt(`${b.dataset.un} ကို ဘယ်နှစ်နာရီ Ban မလဲ? (0 = အမြဲတမ်း Ban)`, '24');
      if (hrs === null) return;
      const n = Number(hrs);
      await api('/api/admin/ban', { method: 'POST', body: JSON.stringify({ userId: b.dataset.uid, userName: b.dataset.un, permanent: n <= 0, hours: n > 0 ? n : null, reason: 'Live Chat Violation' }) });
      toast(`${b.dataset.un} ကို Ban လိုက်ပါပြီ!`);
      load();
    }));
  }

  document.getElementById('monTabReg').onclick = () => { monChannel = 'regular'; setMonReplyTo(''); renderLiveMonitor(true); };
  document.getElementById('monTabTrn').onclick = () => { monChannel = 'tournament'; setMonReplyTo(''); renderLiveMonitor(true); };
  document.getElementById('admLiveReplyForm').onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById('admLiveReplyInput');
    const text = inp.value.trim();
    if (!text) return;
    const r = await api('/api/admin/live/comment', { method: 'POST', body: JSON.stringify({ channel: monChannel, text, replyTo: monReplyTo }) });
    if (r.ok) { inp.value = ''; setMonReplyTo(''); toast('TIVO Official စာပြန်ပို့ပြီးပါပြီ!'); }
  };

  function renderReportsAndBans() {
    const rw = document.getElementById('admReportsWrap');
    const bw = document.getElementById('admBansWrap');
    const rpts = (dash.reports || []).slice(0, 20);
    rw.innerHTML = rpts.length ? rpts.map((r) => `
      <div class="mod-item" style="padding:9px 10px;">
        <div style="display:flex;justify-content:space-between;gap:6px;align-items:center;">
          <strong style="font-size:12px;">${window.TCG.escapeHtml(r.reportedUserName)}</strong>
          <span class="status-pill ${r.status === 'RESOLVED' ? 'status-APPROVED' : 'status-PENDING_REVIEW'}">${r.status}</span>
        </div>
        <div style="font-size:11.5px;color:#FCA5A5;margin:3px 0;">${window.TCG.escapeHtml(r.reason)}: "${window.TCG.escapeHtml(r.commentText)}"</div>
        ${r.status !== 'RESOLVED' ? `<button type="button" class="adm-btn adm-btn-green rp-ok" data-id="${r.id}" style="padding:3px 8px;font-size:10.5px;">ဖြေရှင်းပြီး</button>` : ''}
      </div>`).join('') : '<div style="font-size:12px;color:var(--adm-muted);">တိုင်ကြားချက် မရှိသေးပါ။</div>';
    rw.querySelectorAll('.rp-ok').forEach((b) => (b.onclick = async () => { await api(`/api/admin/reports/${b.dataset.id}/resolve`, { method: 'POST' }); load(); }));

    const bans = dash.bans || [];
    bw.innerHTML = bans.length ? bans.map((b) => `
      <div class="mod-item" style="padding:9px 10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div><strong style="font-size:12px;">${window.TCG.escapeHtml(b.userName)}</strong> <small style="color:var(--adm-muted);">(${b.userId})</small><div style="font-size:11px;color:#FCA5A5;">${b.permanent ? 'Permanent Ban' : `${b.hours}h Mute`}</div></div>
        <button type="button" class="adm-btn adm-btn-blue ub-btn" data-uid="${window.TCG.escapeHtml(b.userId)}">Unban</button>
      </div>`).join('') : '<div style="font-size:12px;color:var(--adm-muted);">Ban ထားသော အကောင့်မရှိပါ။</div>';
    bw.querySelectorAll('.ub-btn').forEach((b) => (b.onclick = async () => { await api('/api/admin/unban', { method: 'POST', body: JSON.stringify({ userId: b.dataset.uid }) }); toast('Unban လုပ်ပြီးပါပြီ!'); load(); }));
  }

  // Add New Package handler
  document.getElementById('addNewPkgBtn').onclick = async () => {
    const title = document.getElementById('newPkgTitle').value.trim();
    const amount = document.getElementById('newPkgAmount').value.trim();
    const priceMmk = Number(document.getElementById('newPkgPrice').value || 0);
    if (!title || priceMmk <= 0) return toast('Package နာမည်နှင့် ဈေးနှုန်း ထည့်ပါ။');
    await api('/api/admin/pricing/package', { method: 'POST', body: JSON.stringify({ gameKey: document.getElementById('pricingGameSelect').value, title, amount, priceMmk, discountPct: 0 }) });
    document.getElementById('newPkgTitle').value = '';
    document.getElementById('newPkgAmount').value = '';
    document.getElementById('newPkgPrice').value = '';
    toast('Package အသစ် ထည့်သွင်းပြီးပါပြီ!');
    load();
  };

  // Sync Official Assets handler
  document.getElementById('syncAssetsBtn').onclick = async () => {
    toast('ဂိမ်းနှင့် ဘဏ် Logo အစစ်များ Sync လုပ်နေပါသည်...');
    const r = await api('/api/admin/assets/sync', { method: 'POST', body: JSON.stringify({ force: false }) });
    toast(r.ok ? 'Official Logos Sync အောင်မြင်ပါပြီ!' : 'Sync failed');
  };

  // Screen/Camera Record-to-Live Broadcaster
  async function startRecordLive() {
    try {
      if (navigator.mediaDevices?.getDisplayMedia) {
        recStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
      } else if (navigator.mediaDevices?.getUserMedia) {
        recStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: true });
      } else {
        return toast('ဤ Browser တွင် Screen/Camera Record မပံ့ပိုးပါ။ Chrome ဖြင့်ဖွင့်ပါ။');
      }
      const mimeType = MediaRecorder.isTypeSupported('video/webm; codecs="vp8, opus"') ? 'video/webm; codecs="vp8, opus"' : 'video/webm';
      socket.emit('admin:record-live-start', { pin: adminPin, remoteToken, mimeType }, (ack) => {
        if (!ack?.ok) return toast(ack?.error || 'Record Live စတင်၍မရပါ။');
        const prev = document.getElementById('admRecPreview');
        prev.srcObject = recStream;
        prev.style.display = 'block';
        mediaRecorder = new MediaRecorder(recStream, { mimeType, videoBitsPerSecond: 1400000 });
        mediaRecorder.ondataavailable = async (e) => {
          if (e.data && e.data.size > 0) {
            const buf = await e.data.arrayBuffer();
            socket.emit('admin:record-live-chunk', { chunk: buf });
          }
        };
        mediaRecorder.start(1000);
        document.getElementById('startRecLiveBtn').style.display = 'none';
        document.getElementById('stopRecLiveBtn').style.display = 'inline-flex';
        document.getElementById('recLiveStatusText').textContent = '● တိုက်ရိုက် Record ဖမ်းပြီး App/Website ထဲ Live လွှင့်နေပါသည်!';
        toast('Record-to-Live စတင်လွှင့်နေပါပြီ!');
      });
    } catch (err) {
      toast(`Record ဖမ်းမှု မအောင်မြင်ပါ: ${err.message}`);
    }
  }

  function stopRecordLive(saveHighlight = true) {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try { mediaRecorder.stop(); } catch (_) {}
    }
    mediaRecorder = null;
    if (recStream) {
      recStream.getTracks().forEach((t) => t.stop());
      recStream = null;
    }
    const prev = document.getElementById('admRecPreview');
    if (prev) { prev.srcObject = null; prev.style.display = 'none'; }
    document.getElementById('startRecLiveBtn').style.display = 'inline-flex';
    document.getElementById('stopRecLiveBtn').style.display = 'none';
    document.getElementById('recLiveStatusText').textContent = 'Record-to-Live ရပ်ဆိုင်းလိုက်ပါပြီ။';
    socket.emit('admin:record-live-stop', { saveAsHighlight: saveHighlight, title: document.getElementById('admMatchTitle').value }, (ack) => {
      if (saveHighlight && ack?.savedUrl) toast('Live ရပ်ပြီး Highlight ဗီဒီယိုအဖြစ် သိမ်းဆည်းပြီးပါပြီ!');
      load();
    });
  }
  document.getElementById('startRecLiveBtn').onclick = startRecordLive;
  document.getElementById('stopRecLiveBtn').onclick = () => stopRecordLive(true);

  // 4. TOURNAMENTS (Direct Video File + Multi-Photo + Detail Link Sheet)
  document.getElementById('pubTrnBtn').onclick = async () => {
    const btn = document.getElementById('pubTrnBtn');
    const stEl = document.getElementById('trnUploadStatus');
    btn.disabled = true;
    try {
      const videoUrls = [];
      const posterUrls = [];
      const vFiles = Array.from(document.getElementById('trnVideoFiles').files || []);
      const pFiles = Array.from(document.getElementById('trnPosters').files || []);
      for (let i = 0; i < vFiles.length; i++) {
        stEl.textContent = `ဗီဒီယိုဖိုင် တင်နေသည် (${i + 1}/${vFiles.length})...`;
        const up = await uploadBinaryMedia(vFiles[i]);
        if (up.ok && up.url) videoUrls.push(up.url);
      }
      for (let i = 0; i < pFiles.length; i++) {
        stEl.textContent = `ပိုစတာပုံ တင်နေသည် (${i + 1}/${pFiles.length})...`;
        const up = await uploadBinaryMedia(pFiles[i]);
        if (up.ok && up.url) posterUrls.push(up.url);
      }
      const r = await api('/api/admin/tournaments', {
        method: 'POST',
        body: JSON.stringify({
          title: document.getElementById('trnTitle').value,
          game: document.getElementById('trnGame').value,
          prizePool: document.getElementById('trnPrize').value,
          entryFeeMmk: Number(document.getElementById('trnFee').value || 0),
          scheduleText: document.getElementById('trnSchedule').value,
          description: document.getElementById('trnDesc').value,
          detailLinkLabel: document.getElementById('trnDetailLabel').value,
          detailContent: document.getElementById('trnDetailContent').value,
          videoUrls,
          posterUrls,
        }),
      });
      if (!r.ok) return toast(r.error);
      document.getElementById('trnTitle').value = '';
      document.getElementById('trnDesc').value = '';
      document.getElementById('trnDetailContent').value = '';
      document.getElementById('trnVideoFiles').value = '';
      document.getElementById('trnPosters').value = '';
      stEl.textContent = '';
      toast('ပြိုင်ပွဲတင်ပြီး ဖောင်ဖွင့်ပေးလိုက်ပါပြီ!');
      load();
    } finally { btn.disabled = false; }
  };

  function renderTrns() {
    document.getElementById('admTrnList').innerHTML = dash.tournaments.map((t) => `<div class="mod-item" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><div><strong>${window.TCG.escapeHtml(t.title)}</strong> (${window.TCG.escapeHtml(t.prizePool)}) • 🎬 ${(t.videos || []).length} • 🖼 ${(t.posters || []).length}</div><div><button class="adm-btn adm-btn-amber tg-t" data-id="${t.id}">${t.active ? 'ပိတ်မည်' : 'ဖွင့်မည်'}</button> <button class="adm-btn adm-btn-red dl-t" data-id="${t.id}">ဖျက်မည်</button></div></div>`).join('');
    document.querySelectorAll('.tg-t').forEach((b) => (b.onclick = async () => { await api(`/api/admin/tournaments/${b.dataset.id}/toggle`, { method: 'POST' }); load(); }));
    document.querySelectorAll('.dl-t').forEach((b) => (b.onclick = async () => { await api(`/api/admin/tournaments/${b.dataset.id}`, { method: 'DELETE' }); load(); }));

    document.getElementById('admRegsList').innerHTML = dash.registrations.length
      ? dash.registrations.map((r) => `<div class="mod-item">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div><strong>${window.TCG.escapeHtml(r.squadName)}</strong> • TG: ${window.TCG.escapeHtml(r.leaderTelegram)} • ဖုန်း: ${window.TCG.escapeHtml(r.leaderPhone)}</div>
            <span class="status-pill status-${r.status}">${r.status}</span>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            <button class="adm-btn adm-btn-green rg-ok" data-id="${r.id}">အတည်ပြုမည်</button>
            <button class="adm-btn adm-btn-blue rg-m" data-id="${r.id}">ပြိုင်ဘက် &amp; အချိန်ပို့မည်</button>
            <button class="adm-btn adm-btn-ghost rg-lv" data-id="${r.id}" data-s="A">→ Team A</button>
            <button class="adm-btn adm-btn-ghost rg-lv" data-id="${r.id}" data-s="B">→ Team B</button>
          </div>
        </div>`).join('')
      : '<div style="color:var(--adm-muted);">စာရင်းသွင်းထားသော အသင်းမရှိသေးပါ။</div>';
    document.querySelectorAll('.rg-ok').forEach((b) => (b.onclick = async () => { await api(`/api/admin/registrations/${b.dataset.id}/status`, { method: 'POST', body: JSON.stringify({ status: 'APPROVED' }) }); load(); }));
    document.querySelectorAll('.rg-m').forEach((b) => (b.onclick = async () => {
      const opponent = prompt('တွေ့ရမည့် ပြိုင်ဘက်အသင်းနာမည်:');
      const matchTime = prompt('ကစားရမည့် နေ့ရက်နှင့် အချိန် (ဥပမာ ည ၈:၀၀ နာရီ):');
      if (!opponent || !matchTime) return;
      await api(`/api/admin/registrations/${b.dataset.id}/matchup`, { method: 'POST', body: JSON.stringify({ opponent, matchTime }) });
      toast('ပွဲစဉ်အချိန် သီးသန့်ပို့ပြီးပါပြီ!'); load();
    }));
    document.querySelectorAll('.rg-lv').forEach((b) => (b.onclick = async () => { await api(`/api/admin/registrations/${b.dataset.id}/send-to-live`, { method: 'POST', body: JSON.stringify({ side: b.dataset.s }) }); toast('ပြိုင်ပွဲ Live Scoreboard ပေါ် တင်ပြီးပါပြီ!'); }));
  }

  // 5. SUPPORT MESSENGER (AI <-> Admin Handoff & Auto-Resume on "ပြီးဆုံးပါပြီ")
  function renderSupport() {
    const list = dash.supportThreads || [];
    const lEl = document.getElementById('admThreadList');
    if (!list.length) { lEl.innerHTML = '<div style="padding:12px;color:var(--adm-muted);">စကားပြောခန်း မရှိသေးပါ။</div>'; return; }
    if (!selThread || !list.find((t) => t.id === selThread)) selThread = list[0].id;
    lEl.innerHTML = list.map((t) => `
      <div class="adm-thread-item ${t.id === selThread ? 'active' : ''} ${t.escalated ? 'escalated' : ''}" data-id="${t.id}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong>${window.TCG.escapeHtml(t.userName)}</strong>
          <span class="status-pill ${t.escalated || t.aiEnabled === false ? 'status-PENDING_REVIEW' : 'status-APPROVED'}">${t.escalated || t.aiEnabled === false ? 'Admin Live' : 'AI Active'}</span>
        </div>
        <div style="font-size:11px;color:var(--adm-muted);margin-top:2px;">${t.userId}</div>
      </div>`).join('');
    lEl.querySelectorAll('.adm-thread-item').forEach((e) => (e.onclick = () => { selThread = e.dataset.id; renderSupport(); }));
    const active = list.find((t) => t.id === selThread);
    const mEl = document.getElementById('admChatMsgs');
    mEl.innerHTML = active.messages.map((m) => `
      <div style="align-self:${m.sender === 'admin' ? 'flex-end' : 'flex-start'};padding:8px 12px;border-radius:10px;background:${m.sender === 'admin' ? '#10B981' : m.sender === 'ai' ? 'rgba(59,130,246,0.18)' : 'var(--adm-panel)'};color:${m.sender === 'admin' ? '#052E16' : '#FFF'};max-width:84%;">
        <div style="font-size:10px;opacity:0.75;margin-bottom:2px;">${window.TCG.escapeHtml(m.senderName || m.sender)}</div>
        <div>${window.TCG.escapeHtml(m.text)}</div>
      </div>`).join('');
    mEl.scrollTop = mEl.scrollHeight;
  }

  document.getElementById('admSupForm').onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById('admSupIn');
    if (!selThread || !inp.value.trim()) return;
    const r = await api(`/api/admin/support/${selThread}/reply`, { method: 'POST', body: JSON.stringify({ text: inp.value.trim() }) });
    inp.value = '';
    if (r.resolved) toast('ကိစ္စပြီးဆုံးပြီး TIVO AI ပြန်လည်ဖွင့်ပေးလိုက်ပါပြီ!');
    load();
  };
  document.getElementById('resolveThreadBtn').onclick = async () => {
    if (!selThread) return;
    await api(`/api/admin/support/${selThread}/resolve`, { method: 'POST' });
    toast('✓ ပြီးဆုံးပါပြီ — TIVO AI ပြန်လည်အသင့်ဖြစ်ပါပြီ!');
    load();
  };

  // 6. DETAILED USERS DIRECTORY + USER INSPECTOR MODAL + NOTIFICATIONS
  document.getElementById('sendNotifPanelBtn').onclick = async () => {
    const targetUserId = document.getElementById('ntTargetUid').value.trim();
    const title = document.getElementById('ntTitleIn').value.trim() || 'TIVO Gaming Shop';
    const body = document.getElementById('ntBodyIn').value.trim();
    if (!body) return toast('သတိပေးစာသား ရေးထည့်ပါ။');
    const r = await api('/api/admin/notify-user', { method: 'POST', body: JSON.stringify({ targetUserId, title, body }) });
    if (r.ok) {
      document.getElementById('ntBodyIn').value = '';
      toast(targetUserId ? `User ${targetUserId} ထံ နိုတီပို့ပြီးပါပြီ! (Inbox: ${r.inboxDelivered})` : `အသုံးပြုသူအားလုံး (${r.inboxDelivered} ဦး) ထံ နိုတီပို့ပြီးပါပြီ!`);
    }
  };

  const userModal = document.getElementById('userDetailModal');
  document.getElementById('closeUserDetailBtn').onclick = () => userModal.classList.remove('open');
  userModal.onclick = (e) => { if (e.target === userModal) userModal.classList.remove('open'); };

  async function openUserDetailModal(userId) {
    const body = document.getElementById('userDetailBody');
    body.innerHTML = '<div style="padding:20px;text-align:center;color:var(--adm-muted);">အချက်အလက် ဆွဲယူနေပါသည်...</div>';
    userModal.classList.add('open');
    const r = await api(`/api/admin/users/${encodeURIComponent(userId)}/detail`);
    if (!r.ok) { body.innerHTML = `<div style="color:#FCA5A5;">${window.TCG.escapeHtml(r.error || 'Error')}</div>`; return; }
    const u = r.user;
    const fmtDate = (iso) => iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '-';
    body.innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid var(--adm-border);">
        <img src="${window.TCG.escapeHtml(u.avatar || '/assets/images/tivo-logo.svg')}" style="width:68px;height:68px;border-radius:50%;object-fit:cover;border:2px solid #38BDF8;" />
        <div style="flex:1;min-width:180px;">
          <div style="font-size:17px;font-weight:900;">${window.TCG.escapeHtml(u.name)}</div>
          <div style="font-size:12.5px;color:#93C5FD;">Gmail: <strong>${window.TCG.escapeHtml(u.email || '-')}</strong></div>
          <div style="font-size:12px;color:var(--adm-muted);">User ID: <code>${u.userId}</code> • Phone: ${window.TCG.escapeHtml(u.phone || '-')}</div>
          <div style="font-size:11.5px;color:#6EE7B7;margin-top:3px;">ဖွင့်သည့်ရက်စွဲ: ${fmtDate(u.createdAt)} • Wallet: <strong>${window.TCG.formatMmk(u.walletBalanceMmk || 0)}</strong></div>
        </div>
        <button type="button" class="adm-btn adm-btn-blue" id="detNotifyBtn">သီးသန့် နိုတီပို့မည်</button>
      </div>

      <div class="mod-item">
        <strong style="font-size:12px;color:#93C5FD;">သိမ်းဆည်းထားသော Game ID များ</strong>
        <div style="font-size:12.5px;margin-top:5px;">MLBB: <strong>${window.TCG.escapeHtml(u.mlbbId || '-')}</strong> ${u.mlbbServer ? `(${window.TCG.escapeHtml(u.mlbbServer)})` : ''} • PUBG: <strong>${window.TCG.escapeHtml(u.pubgId || '-')}</strong> • Free Fire: <strong>${window.TCG.escapeHtml(u.ffId || '-')}</strong></div>
      </div>

      ${(r.photos || []).length ? `
        <div class="mod-item">
          <strong style="font-size:12px;color:#FDE047;display:block;margin-bottom:8px;">တင်ထားသော ဓာတ်ပုံများ (${r.photos.length})</strong>
          <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;">
            ${r.photos.map((p) => `<a href="${window.TCG.escapeHtml(p.url)}" target="_blank" style="text-align:center;flex-shrink:0;"><img src="${window.TCG.escapeHtml(p.url)}" style="width:72px;height:72px;border-radius:9px;object-fit:cover;border:1px solid var(--adm-border);" /><div style="font-size:10px;color:var(--adm-muted);max-width:72px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${window.TCG.escapeHtml(p.label)}</div></a>`).join('')}
          </div>
        </div>` : ''}

      <div class="mod-item">
        <strong style="font-size:12px;color:#6EE7B7;display:block;margin-bottom:6px;">ဝယ်ယူမှု မှတ်တမ်း (${r.orders.length})</strong>
        ${r.orders.length ? r.orders.slice(0, 8).map((o) => `<div style="font-size:12px;padding:4px 0;border-bottom:1px solid var(--adm-border);display:flex;justify-content:space-between;gap:8px;"><span><strong>${o.id}</strong> • ${o.gameName} ${window.TCG.escapeHtml(o.packageTitle)} (${o.gameId})</span><span class="status-pill status-${o.status}">${o.status}</span></div>`).join('') : '<div style="font-size:12px;color:var(--adm-muted);">ဝယ်ယူမှု မရှိသေးပါ။</div>'}
      </div>

      <div class="mod-item">
        <strong style="font-size:12px;color:#C084FC;display:block;margin-bottom:6px;">ငွေဖြည့်မှတ်တမ်း (${r.deposits.length}) &amp; ပြိုင်ပွဲစာရင်း (${r.registrations.length})</strong>
        ${r.deposits.slice(0, 6).map((dp) => `<div style="font-size:12px;padding:4px 0;">DEP ${dp.id}: ${window.TCG.escapeHtml(dp.paidDisplay || window.TCG.formatMmk(dp.amountMmk))} (${dp.bankName}) — <strong>${dp.status}</strong></div>`).join('')}
        ${r.registrations.slice(0, 6).map((rg) => `<div style="font-size:12px;padding:4px 0;">Squad: ${window.TCG.escapeHtml(rg.squadName)} (${rg.tournamentTitle}) — <strong>${rg.status}</strong></div>`).join('')}
        ${(!r.deposits.length && !r.registrations.length) ? '<div style="font-size:12px;color:var(--adm-muted);">မှတ်တမ်း မရှိသေးပါ။</div>' : ''}
      </div>`;
    document.getElementById('detNotifyBtn').onclick = () => {
      document.getElementById('ntTargetUid').value = u.userId;
      userModal.classList.remove('open');
      document.getElementById('ntBodyIn').focus();
      toast(`User ID ${u.userId} ရွေးပြီးပါပြီ — နိုတီစာသားရေးပြီး ပို့နိုင်ပါသည်။`);
    };
  }

  function renderUsers(q = '') {
    const list = (dash.users || []).filter((u) => !q || `${u.userId} ${u.name} ${u.email} ${u.phone || ''}`.toLowerCase().includes(q.toLowerCase()));
    const w = document.getElementById('admUsersWrap');
    const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
    w.innerHTML = list.length ? list.map((u) => `
      <div class="mod-item" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;align-items:center;gap:11px;cursor:pointer;flex:1;min-width:210px;" class="open-ud" data-id="${u.userId}">
          <img src="${window.TCG.escapeHtml(u.avatar || '/assets/images/tivo-logo.svg')}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:1.5px solid #38BDF8;flex-shrink:0;" />
          <div style="min-width:0;">
            <div><strong>${window.TCG.escapeHtml(u.name)}</strong> • <code>${u.userId}</code></div>
            <div style="font-size:11.5px;color:#93C5FD;word-break:break-all;">${window.TCG.escapeHtml(u.email || 'No Gmail')}</div>
            <div style="font-size:11px;color:var(--adm-muted);">ဖွင့်ရက်: ${fmtDate(u.createdAt)} • Wallet: <strong style="color:#6EE7B7;">${window.TCG.formatMmk(u.walletBalanceMmk || 0)}</strong></div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="adm-btn adm-btn-green open-ud" data-id="${u.userId}">အသေးစိတ်ကြည့်</button>
          <button class="adm-btn adm-btn-ghost cp-uid" data-id="${u.userId}">ID ကူး</button>
          <button class="adm-btn adm-btn-blue nt-uid" data-id="${u.userId}">နိုတီပို့</button>
        </div>
      </div>`).join('') : '<div style="color:var(--adm-muted);">အသုံးပြုသူ မတွေ့ပါ။</div>';
    w.querySelectorAll('.open-ud').forEach((el) => (el.onclick = () => openUserDetailModal(el.dataset.id)));
    w.querySelectorAll('.cp-uid').forEach((b) => (b.onclick = () => { navigator.clipboard?.writeText(b.dataset.id); toast(`ID ${b.dataset.id} ကူးပြီးပါပြီ!`); }));
    w.querySelectorAll('.nt-uid').forEach((b) => (b.onclick = () => { document.getElementById('ntTargetUid').value = b.dataset.id; document.getElementById('ntBodyIn').focus(); toast(`User ${b.dataset.id} ရွေးပြီးပါပြီ!`); }));
  }
  document.getElementById('userSearchIn').oninput = (e) => renderUsers(e.target.value.trim());

  // 7. DIRECT VIDEO FILE UPLOAD HIGHLIGHTS
  document.getElementById('pubHlBtn').onclick = async () => {
    const btn = document.getElementById('pubHlBtn');
    const stEl = document.getElementById('hlUploadStatus');
    btn.disabled = true;
    try {
      let uploadedVideoUrl = '';
      let thumbnailUrl = '';
      const vf = document.getElementById('hlVideoFile').files?.[0];
      const tf = document.getElementById('hlThumbFile').files?.[0];
      if (vf) {
        stEl.textContent = `ဗီဒီယိုဖိုင် (${(vf.size / 1048576).toFixed(1)} MB) တင်နေပါသည်...`;
        const up = await uploadBinaryMedia(vf);
        if (!up.ok) { toast(up.error || 'Video upload failed'); return; }
        uploadedVideoUrl = up.url;
      }
      if (tf) {
        stEl.textContent = 'Thumbnail ပုံတင်နေပါသည်...';
        const upT = await uploadBinaryMedia(tf);
        if (upT.ok) thumbnailUrl = upT.url;
      }
      const r = await api('/api/admin/highlights', {
        method: 'POST',
        body: JSON.stringify({
          title: document.getElementById('hlTitle').value,
          game: document.getElementById('hlGame').value,
          videoUrl: document.getElementById('hlUrl').value,
          uploadedVideoUrl,
          thumbnailUrl,
          summary: document.getElementById('hlSum').value,
        }),
      });
      if (!r.ok) return toast(r.error);
      document.getElementById('hlTitle').value = '';
      document.getElementById('hlUrl').value = '';
      document.getElementById('hlSum').value = '';
      document.getElementById('hlVideoFile').value = '';
      document.getElementById('hlThumbFile').value = '';
      stEl.textContent = '';
      toast('Highlight ဗီဒီယို တင်ပြီးပါပြီ!');
      load();
    } finally { btn.disabled = false; }
  };

  function renderHls() {
    document.getElementById('admHlList').innerHTML = dash.highlights.length
      ? dash.highlights.map((h) => `<div class="mod-item" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div><strong>${window.TCG.escapeHtml(h.title)}</strong><div style="font-size:11px;color:var(--adm-muted);">${h.isUploadedFile ? 'Direct Video File' : 'External URL'} • ${window.TCG.escapeHtml(h.game || '')}</div></div><button class="adm-btn adm-btn-red dl-hl" data-id="${h.id}">ဖျက်မည်</button></div>`).join('')
      : '<div style="color:var(--adm-muted);font-size:12.5px;">Highlight ဗီဒီယို မရှိသေးပါ။</div>';
    document.querySelectorAll('.dl-hl').forEach((b) => (b.onclick = async () => { await api(`/api/admin/highlights/${b.dataset.id}`, { method: 'DELETE' }); load(); }));
  }

  // 8. BANKS, QR CODES & SOCIAL LINKS
  function renderSettings() {
    document.getElementById('socTg').value = dash.socialLinks.telegram || '';
    document.getElementById('socFb').value = dash.socialLinks.facebook || '';
    document.getElementById('socTt').value = dash.socialLinks.tiktok || '';
    document.getElementById('socVb').value = dash.socialLinks.viber || '';
    if (dash.exchangeRates) { document.getElementById('rateThbIn').value = dash.exchangeRates.thbToMmk || 130; document.getElementById('rateUsdIn').value = dash.exchangeRates.usdToMmk || 4500; }
    document.getElementById('admBanksWrap').innerHTML = dash.banks.map((b, i) => `
      <div class="mod-item">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong>${window.TCG.escapeHtml(b.name)} (${b.currency || 'MMK'})</strong>
          ${b.qrUrl ? `<a href="${b.qrUrl}" target="_blank" style="font-size:11.5px;color:#6EE7B7;">QR ပုံတင်ပြီး ✓ (ကြည့်မည်)</a>` : '<span style="font-size:11px;color:var(--adm-muted);">QR ပုံမတင်ရသေး (Auto QR သုံးနေ)</span>'}
        </div>
        <div class="adm-form-row" style="margin-bottom:8px;">
          <input class="adm-input bn" data-i="${i}" value="${window.TCG.escapeHtml(b.accountName)}" placeholder="Account Name" />
          <input class="adm-input bnum" data-i="${i}" value="${window.TCG.escapeHtml(b.accountNumber)}" placeholder="Account Number" />
        </div>
        ${b.key === 'krungthai' ? `<div style="margin-bottom:8px;"><input class="adm-input bpp" data-i="${i}" value="${window.TCG.escapeHtml(b.promptPayId || '')}" placeholder="Thai PromptPay Phone/ID (QR Auto-Generate အတွက်)" /></div>` : ''}
        ${b.key !== 'visa' ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><label class="adm-label" style="margin:0;">QR Code ဓာတ်ပုံတင်ရန်:</label><input type="file" accept="image/*" class="adm-input bqr-in" data-key="${b.key}" style="max-width:240px;padding:6px;" /></div>` : ''}
      </div>`).join('');
    document.querySelectorAll('.bqr-in').forEach((inp) => {
      inp.onchange = async (e) => {
        if (!e.target.files?.[0]) return;
        const b64 = await window.TCG.fileToBase64(e.target.files[0]);
        const r = await api('/api/admin/banks/qr', { method: 'POST', body: JSON.stringify({ bankKey: inp.dataset.key, qrBase64: b64 }) });
        if (r.ok) { toast(`${inp.dataset.key} QR Code တင်ပြီးပါပြီ!`); load(); }
      };
    });
    document.getElementById('envStatusText').innerHTML = `Groq AI Key: <strong>${dash.envStatus.groqReady ? 'ချိတ်ဆက်ပြီး ✓' : 'Render Env (GROQ_API_KEY) တွင်ထည့်ပါ'}</strong><br>Google Login ID: <strong>${dash.envStatus.googleReady ? 'ချိတ်ဆက်ပြီး ✓' : 'Render Env (GOOGLE_CLIENT_ID) တွင်ထည့်ပါ'}</strong><br>Auto Top-Up API: <strong>${dash.envStatus.supplierLive ? 'Live API ချိတ်ဆက်ပြီး ✓' : 'Manual Verified Mode'}</strong><br>Stripe Visa Gateway: <strong>${dash.envStatus.stripeReady ? 'Live Stripe Visa ချိတ်ဆက်ပြီး ✓' : 'Render Env (STRIPE_SECRET_KEY) ထည့်လျှင် Auto Visa ရမည်'}</strong>`;
  }
  document.getElementById('saveSocBtn').onclick = async () => {
    await api('/api/admin/social-links', { method: 'POST', body: JSON.stringify({ telegram: document.getElementById('socTg').value, facebook: document.getElementById('socFb').value, tiktok: document.getElementById('socTt').value, viber: document.getElementById('socVb').value }) });
    toast('ဆိုရှယ်လင့်ခ်များ သိမ်းဆည်းပြီးပါပြီ!');
  };
  document.getElementById('saveRatesBtn').onclick = async () => {
    await api('/api/admin/exchange-rates', { method: 'POST', body: JSON.stringify({ thbToMmk: Number(document.getElementById('rateThbIn').value), usdToMmk: Number(document.getElementById('rateUsdIn').value) }) });
    toast('ငွေလဲနှုန်း သိမ်းဆည်းပြီးပါပြီ!');
  };
  document.getElementById('testGroqBtn').onclick = async () => {
    const out = document.getElementById('testGroqResult');
    out.textContent = 'Groq AI စမ်းသပ်နေပါသည်...';
    const r = await api('/api/admin/test-groq');
    out.innerHTML = r.ok
      ? `<span style="color:#6EE7B7;">✓ Groq AI အလုပ်လုပ်နေပါသည်! (Model: <strong>${r.model}</strong>)</span>`
      : `<span style="color:#FCA5A5;">✕ Groq AI မရသေးပါ: ${window.TCG.escapeHtml(r.error)}</span>`;
  };
  document.getElementById('saveBanksBtn').onclick = async () => {
    const banks = dash.banks.map((b, i) => ({ ...b, accountName: document.querySelector(`.bn[data-i="${i}"]`).value, accountNumber: document.querySelector(`.bnum[data-i="${i}"]`).value, ...(document.querySelector(`.bpp[data-i="${i}"]`) ? { promptPayId: document.querySelector(`.bpp[data-i="${i}"]`).value.trim() } : {}) }));
    await api('/api/admin/banks', { method: 'POST', body: JSON.stringify({ banks }) });
    toast('ဘဏ်အချက်အလက် သိမ်းဆည်းပြီးပါပြီ!');
  };

  socket.on('admin:new-order', () => { if (adminPin || remoteToken) { toast('အော်ဒါအသစ် ဝင်လာပါသည်!'); load(); } });
  socket.on('admin:new-deposit', () => { if (adminPin || remoteToken) { toast('Wallet ငွေဖြည့်ပြေစာအသစ် ဝင်လာပါသည်!'); load(); } });
  socket.on('admin:new-registration', () => { if (adminPin || remoteToken) { toast('ပြိုင်ပွဲစာရင်းအသစ် ဝင်လာပါသည်!'); load(); } });
  socket.on('admin:support-escalated', (e) => { if (adminPin || remoteToken) { toast(`အရေးကြီး အကူအညီ: ${e.userName}`); load(); } });
  socket.on('live:viewers', (n) => { const el = document.getElementById('admViewers'); if (el) el.textContent = n; });
  socket.on('live:new-comment', (c) => {
    if (!dash) return;
    if (c.channel === 'regular') { dash.regularComments = [...(dash.regularComments || []), c].slice(-120); }
    else { dash.comments = [...(dash.comments || []), c].slice(-120); }
    renderLiveMonitor(false);
  });
  socket.on('live:reactions-updated', ({ channel, likes, reactions }) => {
    if (!dash) return;
    if (channel === 'regular' && dash.regularLive) { dash.regularLive.likes = likes; dash.regularLive.reactions = reactions; }
    if (channel === 'tournament' && dash.liveMatch) { dash.liveMatch.likes = likes; dash.liveMatch.reactions = reactions; }
    renderLiveMonitor(false);
  });
  socket.on('admin:new-report', () => { if (adminPin || remoteToken) { toast('Live တိုင်ကြားချက်အသစ် ဝင်လာပါသည်!'); load(); } });

  if (remoteToken) login('', remoteToken);
  else if (adminPin) login(adminPin);
})();
