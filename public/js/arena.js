(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  window.TCG.mountPromoAds('arenaPromoAdSlot', 'arena');
  if (!user) return;
  const socket = io(window.TCG_API_BASE || undefined);
  socket.on('live:rooms-updated', (p) => { if (window._tivoRenderArenaTrnLives) window._tivoRenderArenaTrnLives(p?.rooms || [], null); });
  const CAT = window.TIVO_CATALOG;
  const t = (k, fb = '') => (window.TCG_I18N ? window.TCG_I18N.t(k, fb) : fb);
  const esc = (s) => window.TCG.escapeHtml(s);

  await CAT.hydrateOfficialAssets();

  function applyOfficialLogos() {
    const m = CAT.officialMap || {};
    const set = (id, key, fb) => { const el = document.getElementById(id); if (el) el.src = m[key] || fb; };
    set('arenaLogoMlbb', 'game-mlbb', '/assets/images/game-mlbb.svg');
    set('arenaLogoPubg', 'game-pubg', '/assets/images/game-pubg.svg');
    set('tabLogoMlbb', 'game-mlbb', '/assets/images/game-mlbb.svg');
    set('tabLogoPubg', 'game-pubg', '/assets/images/game-pubg.svg');
    set('pwLogoMlbb', 'game-mlbb', '/assets/images/game-mlbb.svg');
    set('pwLogoPubg', 'game-pubg', '/assets/images/game-pubg.svg');
  }
  applyOfficialLogos();

  // ---- 2-SCREEN SUB-TAB SWITCHING ----
  function setArenaPane(pane) {
    const isWgr = pane === 'wagers';
    document.getElementById('paneArenaTrn').style.display = isWgr ? 'none' : 'block';
    document.getElementById('paneArenaWgr').style.display = isWgr ? 'block' : 'none';
    document.getElementById('tabArenaTrn').classList.toggle('active', !isWgr);
    document.getElementById('tabArenaWgr').classList.toggle('active', isWgr);
    history.replaceState(null, '', isWgr ? '#wagers' : '#tournaments');
  }
  document.getElementById('tabArenaTrn').onclick = () => setArenaPane('tournaments');
  document.getElementById('tabArenaWgr').onclick = () => setArenaPane('wagers');
  setArenaPane(location.hash === '#wagers' ? 'wagers' : 'tournaments');

  // =========================================================================
  // PART 1: OFFICIAL TOURNAMENTS + EDITABLE RULES/SERVER + APPROVED CHAT GATE
  // =========================================================================
  let allTrns = [], banks = [], paymentConfig = { allBanksEnabled: true }, activeGameTab = 'all';
  let regTrn = null, regLogoB64 = null, regSlipB64 = null, regPayMethod = 'wallet';

  async function loadTournaments() {
    const d = await (await fetch(window.TCG.api(`/api/tournaments?game=${encodeURIComponent(activeGameTab)}`))).json();
    allTrns = d.tournaments || [];
    banks = d.banks || [];
    if (d.paymentConfig) paymentConfig = d.paymentConfig;

    const BLUE_TICK_AR = `<span class="tivo-blue-tick" title="Official Verified"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-.9 3.1.9 3.1-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1-2.8-1.6.9-3.1-.9-3.1 2.8-1.6.9-3.1 3.2.3L12 2zm-1.2 13.4l5.2-5.2-1.4-1.4-3.8 3.8-1.8-1.8-1.4 1.4 3.2 3.2z"/></svg></span>`;
    let arRooms = [], arSelId = new URLSearchParams(location.search).get('room') || '', arMountedKey = '';
    let arPc = null, arWatchRoomId = '';

    const closeArRtc = () => {
      if (arWatchRoomId) socket.emit('live:room-leave', { roomId: arWatchRoomId });
      if (arPc) { try { arPc.close(); } catch (_) {} arPc = null; }
      arWatchRoomId = '';
    };
    const renderArChat = (list = []) => {
      const box = document.getElementById('arChatFeed');
      if (!box) return;
      box.innerHTML = list.slice(-80).map((c) => `
        <div class="yt-cm-row ${c.isOfficial ? 'is-official' : c.isHost ? 'is-host' : ''}">
          <img src="${esc(c.avatar || '/assets/images/tivo-logo.png?v=330')}" class="yt-cm-av" onerror="this.src='/assets/images/tivo-logo.png?v=330'" alt="" />
          <div class="yt-cm-content"><span class="yt-cm-name">${esc(c.name)}</span>${window.TCG.getBadgeHtml({ isOfficial: c.isOfficial, studioVerified: c.isStudioVerified, userVerified: c.isUserVerified || c.isVerified })}${c.isOfficial ? '<span class="yt-cm-badge official">Official</span>' : c.isHost ? '<span class="yt-cm-badge host">Host</span>' : ''}<span class="yt-cm-text">${esc(c.text)}</span></div>
        </div>`).join('') || '<div class="yt-cm-empty">ပြိုင်ပွဲအားပေးစကား ရေးလိုက်ပါ...</div>';
      box.scrollTop = box.scrollHeight;
    };
    const mountArExt = (url) => {
      const c = document.getElementById('arPlayerContainer');
      const u = String(url || '').trim();
      const ytM = u.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
      if (ytM) c.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytM[1]}?autoplay=1&rel=0&playsinline=1" style="width:100%;height:100%;border:none;" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe>`;
      else if (u.includes('facebook.com') || u.includes('fb.watch')) c.innerHTML = `<iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=false&autoplay=true" style="width:100%;height:100%;border:none;" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
      else if (u.includes('tiktok.com')) c.innerHTML = `<div style="position:relative;width:100%;height:100%;background:#060912;"><iframe src="${esc(u)}" style="width:100%;height:100%;border:none;" allowfullscreen></iframe><a href="${esc(u)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="position:absolute;bottom:10px;right:10px;">TikTok ↗</a></div>`;
      else c.innerHTML = `<iframe src="${esc(u)}" style="width:100%;height:100%;border:none;" allowfullscreen></iframe>`;
    };
    const startArRtc = (roomId) => {
      closeArRtc(); arWatchRoomId = roomId;
      const c = document.getElementById('arPlayerContainer');
      c.innerHTML = `<video id="arRtcVideo" autoplay muted playsinline style="width:100%;height:100%;object-fit:contain;background:#000;"></video>`;
      const v = document.getElementById('arRtcVideo');
      const ov = document.getElementById('arConnectingOv');
      const ctrl = document.getElementById('arCornerCtrl');
      if (ov) ov.style.display = 'flex';
      if (ctrl) ctrl.style.display = 'flex';
      v.onplaying = () => { if (ov) ov.style.display = 'none'; };
      v.onloadeddata = () => { if (ov) ov.style.display = 'none'; };
      document.getElementById('arMuteBtn').onclick = () => {
        v.muted = !v.muted; v.play().catch(() => {});
        document.getElementById('arMuteOff').style.display = v.muted ? 'block' : 'none';
        document.getElementById('arMuteOn').style.display = v.muted ? 'none' : 'block';
      };
      document.getElementById('arFsBtn').onclick = () => {
        const st = document.getElementById('arVideoStage');
        if (!document.fullscreenElement) (st.requestFullscreen || v.webkitEnterFullscreen || (() => {})).call(st.requestFullscreen ? st : v);
        else document.exitFullscreen?.();
      };
      socket.emit('live:room-join', { roomId });
    };

    if (!window._tivoArLiveBound) {
      window._tivoArLiveBound = true;
      socket.on('live:webrtc-signal', async ({ fromSocketId, roomId, signal }) => {
        if (!roomId || roomId !== arWatchRoomId || !signal) return;
        try {
          if (signal.sdp && signal.sdp.type === 'offer') {
            if (arPc) { try { arPc.close(); } catch (_) {} }
            arPc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
            arPc.onicecandidate = (ev) => { if (ev.candidate) socket.emit('live:webrtc-signal', { targetSocketId: fromSocketId, roomId, signal: { candidate: ev.candidate } }); };
            arPc.ontrack = (ev) => {
              const v = document.getElementById('arRtcVideo');
              if (v && ev.streams?.[0]) { v.srcObject = ev.streams[0]; v.play().catch(() => {}); const ov = document.getElementById('arConnectingOv'); if (ov) ov.style.display = 'none'; }
            };
            await arPc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            const ans = await arPc.createAnswer();
            await arPc.setLocalDescription(ans);
            socket.emit('live:webrtc-signal', { targetSocketId: fromSocketId, roomId, signal: { sdp: arPc.localDescription } });
          } else if (signal.candidate && arPc) {
            await arPc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          }
        } catch (_) {}
      });
      socket.on('live:room-new-comment', (c) => {
        const rm = arRooms.find((r) => r.id === c.roomId);
        if (rm) { rm.comments = rm.comments || []; rm.comments.push(c); if (rm.id === arSelId) renderArChat(rm.comments); }
      });
      socket.on('live:room-viewers', ({ roomId, viewers }) => {
        if (roomId === arSelId) { document.getElementById('arLiveViewers').textContent = String(viewers); document.getElementById('arChatWatch').textContent = String(viewers); }
      });
      socket.on('live:room-reactions', ({ roomId, likes }) => {
        if (roomId === arSelId) document.getElementById('arLiveLikes').textContent = String(likes);
      });
      socket.on('live:room-pinned', ({ roomId, pinnedComment }) => {
        if (roomId !== arSelId) return;
        const p = document.getElementById('arPinnedCm');
        if (p) { p.style.display = pinnedComment?.text ? 'flex' : 'none'; p.innerHTML = pinnedComment?.text ? `<span class="yt-pin-ico">📌</span><strong>${esc(pinnedComment.name)}:</strong> ${esc(pinnedComment.text)}` : ''; }
      });
      document.getElementById('arChatForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('arChatInp');
        const text = inp.value.trim(); if (!text || !arSelId) return;
        inp.value = '';
        socket.emit('live:room-comment', { roomId: arSelId, token: window.TCG.getToken(), text });
      });
    }

    const renderArenaTournamentLives = (rooms = []) => {
      arRooms = (rooms || []).filter((r) => r && r.isLive && r.kind === 'tournament');
      const lb = document.getElementById('trnLiveBannerWrap');
      if (!lb) return;
      if (!arRooms.length) { closeArRtc(); arMountedKey = ''; lb.style.display = 'none'; return; }
      lb.style.display = 'block';
      if (!arSelId || !arRooms.some((x) => x.id === arSelId)) arSelId = arRooms[0].id;

      const strip = document.getElementById('arenaTrnRoomStrip');
      strip.style.display = arRooms.length > 1 ? 'flex' : 'none';
      if (arRooms.length > 1) {
        strip.innerHTML = arRooms.map((r) => `<button type="button" class="ml-room-chip ${r.id === arSelId ? 'active' : ''}" data-arid="${esc(r.id)}"><span class="live-pulse-dot" style="background:#EF4444;"></span><span class="ml-room-txt"><strong>${esc(r.title)}</strong><small>${esc(r.teamA?.name || 'A')} ${r.teamA?.score ?? 0}:${r.teamB?.score ?? 0} ${esc(r.teamB?.name || 'B')}</small></span></button>`).join('');
        strip.querySelectorAll('[data-arid]').forEach((b) => { b.onclick = () => { arSelId = b.dataset.arid; arMountedKey = ''; renderArenaTournamentLives(arRooms); }; });
      }

      const rm = arRooms.find((x) => x.id === arSelId) || arRooms[0];
      // FRESH CACHE-BUSTED TEAM LOGOS + LIVE SCORES!
      const logoA = rm.teamA?.logo || '/assets/images/team-alpha.svg';
      const logoB = rm.teamB?.logo || '/assets/images/team-omega.svg';
      document.getElementById('arLiveTeamALogo').src = logoA;
      document.getElementById('arLiveTeamAName').textContent = rm.teamA?.name || 'TEAM A';
      document.getElementById('arLiveTeamAScore').textContent = String(rm.teamA?.score ?? 0);
      document.getElementById('arLiveTeamBLogo').src = logoB;
      document.getElementById('arLiveTeamBName').textContent = rm.teamB?.name || 'TEAM B';
      document.getElementById('arLiveTeamBScore').textContent = String(rm.teamB?.score ?? 0);
      document.getElementById('arLiveSeries').textContent = rm.seriesLabel || 'BO3';
      document.getElementById('arLiveTitle').textContent = rm.title || 'Tournament Live';
      document.getElementById('arLiveChan').textContent = rm.channelName || 'TIVO SHOP Official';
      document.getElementById('arLiveBlueTick').innerHTML = window.TCG.getBadgeHtml({ isOfficial: rm.isOfficial, studioVerified: rm.isStudioVerified, userVerified: rm.isUserVerified || rm.isVerified });
      document.getElementById('arLiveGame').textContent = rm.game || 'Esports';
      document.getElementById('arLiveViewers').textContent = String(rm.viewers || 1);
      document.getElementById('arChatWatch').textContent = String(rm.viewers || 1);
      document.getElementById('arLiveLikes').textContent = String(rm.likes || 0);
      document.getElementById('arLiveQualPill').textContent = rm.webrtcActive ? 'WEBRTC HD' : (rm.activePlatform || 'LIVE').toUpperCase();

      const texts = (rm.onScreenTexts || []).filter((x) => x && x.active !== false && String(x.text || '').trim());
      const promos = texts.filter((x) => x.position !== 'bottom_ticker');
      const ticks = texts.filter((x) => x.position === 'bottom_ticker');
      document.getElementById('arBelowPromo').style.display = promos.length ? 'block' : 'none';
      if (promos.length) document.getElementById('arBelowPromo').textContent = promos.map((x) => x.text).join(' • ');
      document.getElementById('arBelowTicker').style.display = ticks.length ? 'block' : 'none';
      if (ticks.length) document.getElementById('arBelowTickerIn').textContent = ticks.map((x) => `★  ${x.text}`).join('        ');

      const dKey = rm.webrtcActive ? `webrtc:${rm.id}` : `ext:${rm.streamUrl || rm.youtubeUrl || rm.facebookUrl || rm.tiktokUrl || ''}`;
      if (arMountedKey !== dKey) {
        arMountedKey = dKey;
        if (rm.webrtcActive) startArRtc(rm.id);
        else { closeArRtc(); document.getElementById('arConnectingOv').style.display = 'none'; document.getElementById('arCornerCtrl').style.display = 'none'; socket.emit('live:room-join', { roomId: rm.id }); mountArExt(rm.streamUrl || rm.youtubeUrl || rm.facebookUrl || rm.tiktokUrl || ''); }
      }
      document.getElementById('arLiveLikeBtn').onclick = () => socket.emit('live:room-react', { roomId: rm.id, token: window.TCG.getToken(), type: 'like' });
      document.getElementById('arLiveShareBtn').onclick = () => window.TCG.openShareSheet({ title: rm.title, url: `${location.origin}/arena.html?room=${rm.id}` });
      renderArChat(rm.comments || []);
    };
    window._tivoRenderArenaTrnLives = renderArenaTournamentLives;
    renderArenaTournamentLives(d.liveTournamentRooms || []);

    const tabsEl = document.getElementById('trnGameTabs');
    const activeGames = d.games || [];
    if (activeGames.length > 1) {
      tabsEl.style.display = 'flex';
      const gameList = [{ key: 'all', shortName: 'ဂိမ်းအားလုံး', logo: '' }, ...activeGames];
      tabsEl.innerHTML = gameList.map((g) => `<button type="button" class="mode-chip ${activeGameTab === g.key ? 'active' : ''}" data-gk="${esc(g.key)}">${g.logo ? `<img src="${esc(g.logo)}" class="chip-logo" alt="" />` : ''}<span>${esc(g.shortName)}</span></button>`).join('');
      tabsEl.querySelectorAll('.mode-chip').forEach((b) => { b.onclick = () => { activeGameTab = b.dataset.gk; loadTournaments(); }; });
    } else {
      tabsEl.style.display = 'none';
      tabsEl.innerHTML = '';
    }

    const box = document.getElementById('tournamentsContainer');
    if (!allTrns.length) {
      box.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:34px 18px;color:var(--text-secondary);font-size:13.5px;">လက်ရှိ ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။</div>`;
    } else {
      box.innerHTML = allTrns.map((tr) => {
        const gt = CAT.getGameTheme(tr.gameKey);
        const gLogo = tr.gameLogo || gt.logo;
        return `
        <article class="wager-card" style="border-top:3px solid ${gt.accent};">
          <div class="game-brand-head" style="background:${gt.accentBg};border-color:${gt.border};">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;">
              <img src="${esc(gLogo)}" alt="${esc(tr.game)}" class="game-brand-logo" />
              <div style="min-width:0;">
                <div style="font-size:12.5px;font-weight:900;color:${gt.accent};line-height:1.15;">${esc(tr.game)}</div>
                <div style="font-size:10.5px;color:var(--text-secondary);font-weight:700;">${esc(tr.serverInfo || 'Official Tournament Server')}</div>
              </div>
            </div>
            <span class="vs-badge-live">${esc(tr.format || '5vs5')}</span>
          </div>
          ${window.TCG.renderCompactGallery(tr.images && tr.images.length ? tr.images : (tr.bannerUrl ? [tr.bannerUrl] : []), tr.videos || [])}
          <h3 style="font-size:16px;font-weight:900;line-height:1.3;">${esc(tr.title)}</h3>
          ${tr.description ? `<div style="font-size:12.5px;color:var(--text-secondary);line-height:1.5;">${window.TCG.linkify(tr.description)}</div>` : ''}
          ${tr.publicLink ? `<a href="${esc(/^https?:\/\//i.test(tr.publicLink) ? tr.publicLink : 'https://' + tr.publicLink)}" target="_blank" rel="noopener" class="tivo-blue-link-chip">တရားဝင် ပြိုင်ပွဲလင့်ခ် ဖွင့်မည် ↗</a>` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px;border-radius:10px;background:var(--bg-card);">
            <div><div style="font-size:10.5px;color:var(--text-muted);font-weight:800;">ဆုကြေး (PRIZE)</div><div style="font-size:14.5px;font-weight:900;color:var(--warning);">${esc(tr.prizePool || 'TBA')}</div></div>
            <div><div style="font-size:10.5px;color:var(--text-muted);font-weight:800;">ဝင်ကြေး (ENTRY)</div><div style="font-size:14.5px;font-weight:900;color:var(--price-color);">${Number(tr.entryFeeMmk || 0) > 0 ? `${Number(tr.entryFeeMmk).toLocaleString()} MMK` : 'အခမဲ့ (FREE)'}</div></div>
          </div>
          <div class="trn-meta-pills">
            ${tr.eventDate ? `<span class="trn-meta-chip">ရက်စွဲ: ${esc(tr.eventDate)}</span>` : ''}
            ${tr.regDeadline ? `<span class="trn-meta-chip warn">ပိတ်ရက်: ${esc(tr.regDeadline)}</span>` : ''}
            ${tr.scheduleText ? `<span class="trn-meta-chip">${esc(tr.scheduleText)}</span>` : ''}
          </div>
          ${(() => {
            const tpl = CAT.officialTournamentTemplates[tr.gameKey] || CAT.officialTournamentTemplates.mlbb;
            const rTxt = (tr.rulesText || tpl.rules || '').trim();
            if (!rTxt) return '';
            const pts = rTxt.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
            return `<details class="trn-rules-details" open><summary>တရားဝင် စည်းကမ်းချက်များ (${pts.length} ချက်)</summary><div class="trn-rules-list">${pts.map((pt) => `<div class="trn-rule-item">${window.TCG.linkify(pt)}</div>`).join('')}</div></details>`;
          })()}
          <button type="button" class="btn btn-primary reg-open-btn" data-tid="${esc(tr.id)}">ပြိုင်ပွဲ စာရင်းပေးသွင်းမည်</button>
        </article>`;
      }).join('');
      box.querySelectorAll('.reg-open-btn').forEach((b) => {
        b.onclick = () => openRegModal(allTrns.find((x) => x.id === b.dataset.tid));
      });
    }
    loadMyRegistrations();
  }

  function isBankOpen(b) {
    if (!b) return false;
    if (paymentConfig && paymentConfig.allBanksEnabled === false) return false;
    return b.enabled !== false;
  }

  async function loadMyRegistrations() {
    const d = await (await fetch(window.TCG.api('/api/tournaments/my-registrations'), { headers: window.TCG.authHeaders() })).json();
    const list = d.registrations || [];
    const sec = document.getElementById('myRegsSection');
    const wrap = document.getElementById('myRegsWrap');
    if (!list.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    wrap.innerHTML = list.map((r) => {
      const isApproved = r.status === 'APPROVED';
      const isRejected = r.status === 'REJECTED';
      const code = esc(r.regCode || '0000');
      const allLinks = Array.isArray(r.officialLinks) ? r.officialLinks : [];
      return `
      <div class="${isApproved ? 'official-pass-card' : 'section-block'}" style="margin:0;padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <img src="${esc(r.squadLogoUrl || '/assets/images/tivo-logo.png?v=330')}" onerror="this.src='/assets/images/tivo-logo.png?v=330'" style="width:40px;height:40px;border-radius:10px;object-fit:cover;border:1px solid var(--border);flex-shrink:0;" alt="" />
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong>${esc(r.squadName)}</strong>
                <span class="reg-code-pill">ID #${code}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);">${esc(r.tournamentTitle)} • ${esc(r.country || 'Myanmar')}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="status-pill ${isApproved ? 'pill-green' : isRejected ? 'pill-red' : 'pill-amber'}">${isApproved ? 'အတည်ပြုပြီး ✓' : isRejected ? 'လက်မခံပါ' : 'စစ်ဆေးနေသည်'}</span>
            <button type="button" class="btn btn-ghost btn-sm myreg-del-btn" data-rid="${esc(r.id)}" style="padding:3px 8px;font-size:11px;color:var(--danger);white-space:nowrap;">ဖျက်မည်</button>
          </div>
        </div>
        <div style="font-size:12px;color:var(--text-secondary);margin-bottom:6px;">ကစားသမားများ: ${(r.players || []).map((p) => esc(p.ign)).join(', ')}</div>
        ${!isApproved && !isRejected ? `
          <div style="padding:9px 11px;border-radius:10px;background:var(--bg-surface);border:1px solid var(--border);font-size:12px;color:var(--text-secondary);line-height:1.55;">
            Admin ဘက်မှ <strong>၂၄ နာရီအတွင်း</strong> စစ်ဆေးအကြောင်းပြန်ပေးပါမည်။ Admin ထံ ဆက်သွယ်ရာတွင် စာရင်းနံပါတ် <strong style="color:#38BDF8;">#${code}</strong> ကိုပါ ပေးပို့ပါ။
          </div>` : ''}
        ${isApproved ? `
          <div style="padding:9px 11px;border-radius:10px;background:rgba(16,185,129,0.10);border:1px solid rgba(16,185,129,0.35);font-size:12px;margin-bottom:8px;line-height:1.55;">
            <strong>ပြိုင်ပွဲဝင်ခွင့် အတည်ပြုပြီးပါပြီ ✓</strong> — Admin ထံ ဆက်သွယ်ရာတွင် သင်၏ စာရင်းနံပါတ် ၄ လုံး <strong style="color:#34D399;">#${code}</strong> ကိုပါ ပေးပို့ပါ။
          </div>
          ${r.matchup && (r.matchup.opponent || r.matchup.matchTime || r.matchup.roomId) ? `
            <div style="margin-bottom:8px;padding:10px;border-radius:10px;background:var(--bg-surface);border:1px solid var(--border);font-size:12.5px;display:flex;flex-direction:column;gap:3px;">
              ${r.matchup.opponent ? `<div>ပြိုင်ဘက်: <strong>${esc(r.matchup.opponent)}</strong></div>` : ''}
              ${r.matchup.matchTime ? `<div>ပွဲချိန်: <strong>${esc(r.matchup.matchTime)}</strong></div>` : ''}
              ${r.matchup.roomId ? `<div>Room ID: <strong>${esc(r.matchup.roomId)}</strong> ${r.matchup.roomPass ? `• Pass: <strong>${esc(r.matchup.roomPass)}</strong>` : ''}</div>` : ''}
            </div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            ${allLinks.map((l) => `<a href="${esc(l.url)}" ${l.external ? 'target="_blank" rel="noopener"' : ''} class="${l.kind === 'custom' ? 'btn btn-gold btn-sm' : l.external ? 'tivo-blue-link-chip' : 'btn btn-primary btn-sm'}" style="text-decoration:none;">${esc(l.label)} ↗</a>`).join('')}
          </div>` : ''}
        ${isRejected && r.note ? `<div class="alert alert-danger" style="margin-top:8px;font-size:12px;">${esc(r.note)}</div>` : ''}
      </div>`;
    }).join('');
    wrap.querySelectorAll('.myreg-del-btn').forEach((btn) => {
      btn.onclick = async () => {
        if (!(await window.TCG.confirm('ဤပြိုင်ပွဲစာရင်းကို ဖျက်မည်လား?', 'စာရင်းဖျက်မည်'))) return;
        const del = await (await fetch(window.TCG.api(`/api/tournaments/registrations/${btn.dataset.rid}`), { method: 'DELETE', headers: window.TCG.authHeaders() })).json();
        window.TCG.showToast(del.ok ? 'ပြိုင်ပွဲစာရင်း ဖျက်ပြီးပါပြီ' : (del.error || 'ဖျက်မရပါ'));
        if (del.ok) loadMyRegistrations();
      };
    });
  }

  function setRegStep(n) {
    [1, 2, 3].forEach((i) => {
      document.getElementById(`regStep${i}`).style.display = i === n ? 'block' : 'none';
      document.getElementById(`stepPill${i}`).classList.toggle('active', i === n);
    });
  }

  function addPlayerRow(ign = '', gid = '') {
    const list = document.getElementById('rgPlayersList');
    const idx = list.children.length + 1;
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border);';
    row.innerHTML = `<input class="field-input rg-p-ign" placeholder="Player ${idx} IGN *" value="${esc(ign)}" /><input class="field-input rg-p-gid" placeholder="Game ID / Server" value="${esc(gid)}" />`;
    list.appendChild(row);
  }

  function openRegModal(tr) {
    if (!tr) return;
    regTrn = tr; regLogoB64 = null; regSlipB64 = null; regPayMethod = 'wallet';
    document.getElementById('regModalTitle').textContent = tr.title;
    document.getElementById('regModalSub').textContent = `${tr.game} • ${tr.format || '5vs5'} • Prize: ${tr.prizePool || 'TBA'}`;
    document.getElementById('regModalAlert').innerHTML = '';

    const defTpl = CAT.officialTournamentTemplates[tr.gameKey] || CAT.officialTournamentTemplates.mlbb;
    const srvInfo = tr.serverInfo || defTpl.server;
    const rawRules = (Array.isArray(tr.rulesList) && tr.rulesList.length)
      ? tr.rulesList.slice(0, 50)
      : String(tr.rulesText || defTpl.rules || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 50);
    const rulesItemsHtml = rawRules.map((line, i) => {
      const clean = line.replace(/^\d+\s*[.။)]\s*/, '');
      return `<div class="trn-rule-item"><span class="trn-rule-num">${i + 1}</span><span>${esc(clean)}</span></div>`;
    }).join('');
    document.getElementById('rgRulesReviewBox').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
        <strong style="font-size:13px;color:var(--accent-light);">တရားဝင် ပြိုင်ပွဲစည်းကမ်းချက်များ (${rawRules.length} ချက်)</strong>
        <span style="font-size:11px;color:var(--text-secondary);">Server: ${esc(srvInfo)}</span>
      </div>
      <div class="trn-rules-list">${rulesItemsHtml || '<div style="font-size:12px;color:var(--text-secondary);">တရားဝင် Fair Play စည်းကမ်းများ လိုက်နာရမည်။</div>'}</div>`;

    document.getElementById('rgSquadName').value = '';
    document.getElementById('rgLeaderName').value = user.name || '';
    document.getElementById('rgGameName').value = user.name || '';
    document.getElementById('rgGameId').value = tr.gameKey === 'mlbb' ? (user.mlbbId || '') : tr.gameKey === 'pubg' ? (user.pubgId || '') : (user.ffId || '');
    document.getElementById('rgPhone').value = user.phone || '';
    document.getElementById('rgPlayersList').innerHTML = '';

    const fee = Number(tr.entryFeeMmk || 0);
    const feeBox = document.getElementById('rgFeeBox');
    const slipArea = document.getElementById('rgFeeSlipArea');
    if (fee <= 0) {
      feeBox.innerHTML = `<strong style="color:var(--success);">ဝင်ကြေး အခမဲ့ (FREE ENTRY)</strong>`;
      slipArea.style.display = 'none';
    } else {
      feeBox.innerHTML = `
        <div style="font-size:14px;font-weight:900;margin-bottom:8px;">ပြိုင်ပွဲဝင်ကြေး: <span style="color:var(--price-color);">${fee.toLocaleString()} MMK</span></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-gold btn-sm" id="rgPayWalBtn">TIVO Card မှ ပေးချေမည်</button>
          <button type="button" class="btn btn-ghost btn-sm" id="rgPayBnkBtn">ဘဏ်လွှဲ Slip တင်မည်</button>
        </div>`;
      slipArea.style.display = 'none';
      let rgCurrency = 'MMK';
      const renderRegBanks = () => {
        const list = (banks || []).filter((b) => (b.currency || 'MMK') === rgCurrency);
        const grid = document.getElementById('rgBankGrid');
        const det = document.getElementById('rgBankDetailBox');
        const hid = document.getElementById('rgBankKey');
        const closedAlert = document.getElementById('rgBankClosedAlert');
        const slipFields = document.getElementById('rgSlipFieldsWrap');
        const submitBtn = document.getElementById('rgSubmitBtn');
        if (!list.length) {
          grid.innerHTML = '<div style="font-size:12px;color:var(--text-muted);">ဤငွေကြေးအတွက် ဘဏ်မရှိသေးပါ</div>';
          det.innerHTML = '';
          return;
        }
        if (!list.some((b) => b.key === hid.value)) hid.value = (list.find((b) => isBankOpen(b)) || list[0]).key;
        grid.innerHTML = list.map((b) => {
          const open = isBankOpen(b);
          return `<button type="button" class="bank-pick-btn ${b.key === hid.value ? 'active' : ''} ${open ? '' : 'bank-disabled'}" data-rbk="${esc(b.key)}">
            <img src="${esc(b.logo)}" alt="${esc(b.name)}" />
            <span>${esc(b.name)}${open ? '' : '<small class="bank-closed-tag">မရသေးပါ</small>'}</span>
          </button>`;
        }).join('');
        grid.querySelectorAll('[data-rbk]').forEach((btn) => {
          btn.onclick = () => { hid.value = btn.dataset.rbk; renderRegBanks(); };
        });
        const sel = list.find((b) => b.key === hid.value) || list[0];
        const selOpen = isBankOpen(sel);
        if (!selOpen) {
          det.innerHTML = '';
          if (closedAlert) {
            closedAlert.style.display = 'block';
            closedAlert.textContent = `${sel.name} ဖြင့် ငွေပေးချေမှု မရသေးပါ။ တခြားဖွင့်ထားသောဘဏ် (သို့) TIVO Wallet ဖြင့် ပေးချေနိုင်ပါသည်။`;
          }
          if (slipFields) slipFields.style.display = 'none';
          if (submitBtn && regPayMethod === 'bank') submitBtn.disabled = true;
          return;
        }
        if (closedAlert) closedAlert.style.display = 'none';
        if (slipFields) slipFields.style.display = 'block';
        if (submitBtn) submitBtn.disabled = false;
        det.innerHTML = `
          <div class="bank-detail-card">
            <div style="display:flex;align-items:center;gap:9px;margin-bottom:8px;">
              <img src="${esc(sel.logo)}" style="width:32px;height:32px;border-radius:8px;object-fit:cover;" alt="" />
              <div>
                <div style="font-size:13.5px;font-weight:900;">${esc(sel.name)}</div>
                <div style="font-size:11.5px;color:var(--text-secondary);">${esc(sel.accountName || '')}</div>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;background:var(--bg-surface);border:1px solid var(--border);">
              <strong style="font-size:13.5px;">${esc(sel.accountNumber || '-')}</strong>
              <button type="button" class="btn btn-primary btn-sm" id="copyRgAccBtn">Copy</button>
            </div>
            ${sel.qrUrl ? `<div style="margin-top:8px;text-align:center;"><img src="${esc(sel.qrUrl)}" style="max-width:160px;border-radius:10px;background:#FFF;padding:4px;" alt="QR" /></div>` : ''}
          </div>`;
        document.getElementById('copyRgAccBtn')?.addEventListener('click', () => {
          navigator.clipboard?.writeText(sel.accountNumber || '');
          window.TCG.showToast('Account Number Copy ကူးပြီးပါပြီ');
        });
      };
      document.querySelectorAll('#rgCurTabs [data-rg-cur]').forEach((btn) => {
        btn.onclick = () => {
          rgCurrency = btn.dataset.rgCur;
          document.querySelectorAll('#rgCurTabs [data-rg-cur]').forEach((x) => x.classList.toggle('active', x === btn));
          renderRegBanks();
        };
      });
      renderRegBanks();
      const walBtn = document.getElementById('rgPayWalBtn');
      const bnkBtn = document.getElementById('rgPayBnkBtn');
      walBtn.onclick = () => {
        regPayMethod = 'wallet';
        walBtn.className = 'btn btn-gold btn-sm';
        bnkBtn.className = 'btn btn-ghost btn-sm';
        slipArea.style.display = 'none';
        document.getElementById('rgSubmitBtn').disabled = false;
      };
      bnkBtn.onclick = () => {
        regPayMethod = 'bank';
        bnkBtn.className = 'btn btn-gold btn-sm';
        walBtn.className = 'btn btn-ghost btn-sm';
        slipArea.style.display = 'block';
        renderRegBanks();
      };
    }
    regLogoB64 = null; regSlipB64 = null;
    const prevImg = document.getElementById('rgLogoPreview');
    if (prevImg) prevImg.style.display = 'none';
    const agreeChk = document.getElementById('rgAgreeRules');
    if (agreeChk) agreeChk.checked = false;
    setRegStep(1);
    document.getElementById('trnRegModal').classList.add('open');
  }

  document.getElementById('closeRegModalBtn').onclick = () => document.getElementById('trnRegModal').classList.remove('open');
  document.getElementById('rgAddPlayerBtn').onclick = () => addPlayerRow();
  document.getElementById('rgLogoFile').onchange = async (e) => {
    regLogoB64 = e.target.files?.[0] ? await window.TCG.compressImageFile(e.target.files[0], 600) : null;
    const prev = document.getElementById('rgLogoPreview');
    if (prev) {
      if (regLogoB64) { prev.src = regLogoB64; prev.style.display = 'block'; }
      else { prev.style.display = 'none'; }
    }
  };
  document.getElementById('rgSlipFile').onchange = async (e) => { regSlipB64 = e.target.files?.[0] ? await window.TCG.compressImageFile(e.target.files[0], 1200) : null; };

  document.getElementById('rgNext1Btn').onclick = () => {
    const sq = document.getElementById('rgSquadName').value.trim();
    const ld = document.getElementById('rgLeaderName').value.trim();
    const gn = document.getElementById('rgGameName').value.trim();
    const gid = document.getElementById('rgGameId').value.trim();
    const tg = document.getElementById('rgTelegram').value.trim();
    const ph = document.getElementById('rgPhone').value.trim();
    const ct = document.getElementById('rgCountry').value.trim();
    if (!regLogoB64) {
      document.getElementById('regModalAlert').innerHTML = '<div class="alert alert-danger">Squad Logo ပုံ မဖြစ်မနေ တင်ပေးပါ။</div>';
      return;
    }
    if (!sq || !ld || !gn || !gid || !tg || !ph || !ct) {
      document.getElementById('regModalAlert').innerHTML = '<div class="alert alert-danger">အသင်းအမည်၊ Leader၊ Game Name၊ Game ID၊ Telegram Username၊ ဖုန်းနံပါတ်နှင့် နိုင်ငံ အားလုံး မဖြစ်မနေ ဖြည့်သွင်းပါ။</div>';
      return;
    }
    document.getElementById('regModalAlert').innerHTML = '';
    setRegStep(2);
  };
  document.getElementById('rgPrev2Btn').onclick = () => { document.getElementById('regModalAlert').innerHTML = ''; setRegStep(1); };

  document.getElementById('rgNext2Btn').onclick = () => {
    if (!document.getElementById('rgAgreeRules').checked) {
      document.getElementById('regModalAlert').innerHTML = '<div class="alert alert-danger">ပြိုင်ပွဲစည်းကမ်းချက်များကို သဘောတူအမှန်ခြစ်ပြီးမှသာ အဆင့် (၃) သို့ ဆက်သွားနိုင်ပါမည်။</div>';
      return;
    }
    document.getElementById('regModalAlert').innerHTML = '';
    setRegStep(3);
  };
  document.getElementById('rgPrev3Btn').onclick = () => { document.getElementById('regModalAlert').innerHTML = ''; setRegStep(2); };

  document.getElementById('rgSubmitBtn').onclick = async () => {
    const leadIgn = document.getElementById('rgGameName').value.trim();
    const leadGid = document.getElementById('rgGameId').value.trim();
    const extraPlayers = [...document.querySelectorAll('#rgPlayersList > div')].map((row) => ({
      ign: row.querySelector('.rg-p-ign')?.value.trim() || '',
      gameId: row.querySelector('.rg-p-gid')?.value.trim() || '',
    })).filter((p) => p.ign);
    const players = [{ ign: leadIgn, gameId: leadGid }, ...extraPlayers];
    const btn = document.getElementById('rgSubmitBtn');
    btn.disabled = true;
    try {
      const d = await (await fetch(window.TCG.api(`/api/tournaments/${regTrn.id}/register`), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          squadName: document.getElementById('rgSquadName').value.trim(),
          leaderName: document.getElementById('rgLeaderName').value.trim(),
          leaderGameName: leadIgn,
          leaderGameId: leadGid,
          leaderTelegram: document.getElementById('rgTelegram').value.trim(),
          leaderPhone: document.getElementById('rgPhone').value.trim(),
          country: document.getElementById('rgCountry').value.trim(),
          squadLogoBase64: regLogoB64,
          players,
          payMethod: regPayMethod,
          bankKey: document.getElementById('rgBankKey')?.value || 'kbzpay',
          txnId: document.getElementById('rgTxnId')?.value.trim() || '',
          slipBase64: regSlipB64,
          agreedRules: document.getElementById('rgAgreeRules').checked,
        }),
      })).json();
      if (!d.ok) { document.getElementById('regModalAlert').innerHTML = `<div class="alert alert-danger">${esc(d.error)}</div>`; return; }
      document.getElementById('trnRegModal').classList.remove('open');
      const code = d.regCode || d.registration?.regCode || '0000';
      const cfModal = document.getElementById('regCodeConfirmModal');
      document.getElementById('regConfirmCodeVal').textContent = `#${code}`;
      document.getElementById('copyRegCodeBtn').onclick = () => {
        navigator.clipboard?.writeText(code);
        window.TCG.showToast(`စာရင်းနံပါတ် #${code} Copy ကူးပြီးပါပြီ`);
      };
      document.getElementById('closeRegConfirmBtn').onclick = () => cfModal.classList.remove('open');
      cfModal.classList.add('open');
      loadTournaments();
    } finally {
      btn.disabled = false;
    }
  };

  // =========================================================================
  // PART 2: WAGER ARENA (STRICTLY MLBB & PUBG MOBILE ONLY — 40+ HEROES & ROOMS)
  // =========================================================================
  let allWagers = [], pwSelectedHero = null, jwSelectedHero = null;
  let pwImagesB64 = [], pwVideosB64 = [], activeJoinWager = null, activeRoomWager = null;
  let roomChatImgB64 = '', roomPaySlipB64 = '';

  function linkify(text) { return window.TCG.linkify(text); }

  function roleAvatarHtml(h, gt, cls = 'hdc-thumb') {
    if (h.realImage) return `<img src="${esc(h.realImage)}" class="${cls}" alt="${esc(h.name)}" loading="lazy" />`;
    const r = String(h.role || '').toLowerCase();
    let ico = '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/>';
    if (r.includes('assassin')) ico = '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>';
    else if (r.includes('marksman') || r.includes('sniper') || r.includes('ar') || r.includes('smg') || r.includes('shotgun')) ico = '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>';
    else if (r.includes('mage')) ico = '<path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5L12 3z"/>';
    else if (r.includes('tank') || r.includes('support')) ico = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>';
    else if (r.includes('map') || r.includes('room')) ico = '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/>';
    return `<span class="role-emblem-box ${cls}" style="color:${gt.accent};background:${gt.accentBg};border-color:${gt.border};"><svg class="ui-ico" viewBox="0 0 24 24">${ico}</svg></span>`;
  }

  function renderVsStrip(w) {
    const ch = (w.challengers || [])[0] || null;
    const gt = CAT.getGameTheme(w.gameKey);
    const hA = w.heroA?.key ? CAT.findItem(w.gameKey, w.heroA.key) : null;
    const hB = (ch?.hero?.key || w.heroB?.key) ? CAT.findItem(w.gameKey, ch?.hero?.key || w.heroB?.key) : null;
    const imgA = hA?.realImage || (w.heroA?.image && !w.heroA.image.endsWith('.svg') ? w.heroA.image : '') || w.creatorAvatar || gt.logo;
    const imgB = hB?.realImage || (ch?.hero?.image && !ch.hero.image.endsWith('.svg') ? ch.hero.image : '') || ch?.avatar || gt.logo;
    const lblA = w.heroA?.name ? `${w.heroA.name}` : gt.shortName;
    const lblB = ch ? (ch.hero?.name || w.heroB?.name || 'Challenger') : (w.heroB?.name || 'Open Slot');
    return `
      <div class="vs-arena-strip" style="border-color:${gt.border};">
        <div class="vs-fighter">
          <img class="vs-hero-img" src="${esc(imgA)}" alt="A" />
          <div style="min-width:0;"><div style="font-size:12.5px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(w.ign || w.creatorName)}</div><div style="font-size:10.5px;color:${gt.accent};font-weight:800;">${esc(lblA)}</div></div>
        </div>
        <div class="vs-bolt-crest">VS</div>
        <div class="vs-fighter right">
          <img class="vs-hero-img" src="${esc(imgB)}" alt="B" />
          <div style="min-width:0;"><div style="font-size:12.5px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ch ? esc(ch.ign || ch.name) : '<span style="color:var(--success);">Open Slot</span>'}</div><div style="font-size:10.5px;color:var(--warning);font-weight:800;">${esc(lblB)}</div></div>
        </div>
      </div>`;
  }

  function renderWagerCard(w) {
    const isMine = w.creatorUserId === user.userId;
    const ch = (w.challengers || [])[0] || null;
    const isParticipant = isMine || (ch && ch.userId === user.userId);
    const linkUrl = w.directLink || w.officialLink || '';
    const gt = CAT.getGameTheme(w.gameKey);
    return `
      <article class="wager-card ${w.isOfficial ? 'is-official' : ''}" style="border-top:3px solid ${gt.accent};">
        <div class="game-brand-head" style="background:${gt.accentBg};border-color:${gt.border};">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <img src="${esc(gt.logo)}" alt="${esc(gt.shortName)}" class="game-brand-logo" />
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:900;color:${gt.accent};line-height:1.15;">${esc(gt.name)}</div>
              <div style="font-size:10.5px;color:var(--text-secondary);font-weight:700;">${esc(w.mode)}${w.laneOrMap ? ` • ${esc(w.laneOrMap)}` : ''}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            ${w.isOfficial ? '<span class="status-pill pill-amber">TIVO OFFICIAL</span>' : ''}
            <span class="status-pill ${w.status === 'OPEN' ? 'pill-green' : w.status === 'MATCHED' ? 'pill-amber' : 'pill-blue'}">${esc(w.status)}</span>
          </div>
        </div>
        ${window.TCG.renderCompactGallery(w.images && w.images.length ? w.images : (w.posterUrl ? [w.posterUrl] : []), w.videos && w.videos.length ? w.videos : (w.videoUrl ? [w.videoUrl] : []))}
        <div>
          <div style="font-size:15px;font-weight:900;line-height:1.3;">${esc(w.title)}</div>
          ${w.scheduleTime ? `<div style="font-size:11.5px;color:var(--warning);font-weight:800;margin-top:2px;">ပွဲချိန်: ${esc(w.scheduleTime)}</div>` : ''}
        </div>
        <div style="display:flex;align-items:baseline;justify-content:space-between;">
          <div style="font-size:21px;font-weight:900;color:var(--price-color);">${Number(w.stakeMmk || 0).toLocaleString()} <span style="font-size:12px;">MMK</span></div>
          <span style="font-size:11px;color:var(--text-muted);">${(w.messages || []).length} msg • ${window.TCG.timeAgo(w.createdAt)}</span>
        </div>
        ${renderVsStrip(w)}
        ${(w.contactTelegram || w.contactPhone || w.rulesNote) ? `<div style="font-size:12px;color:var(--text-secondary);background:var(--bg-card);padding:8px 10px;border-radius:10px;">${w.contactTelegram ? `<div>Telegram: <a href="${esc(window.TCG.tgHref(w.contactTelegram))}" target="_blank" rel="noopener" class="tivo-blue-link">${esc(w.contactTelegram)} ↗</a></div>` : ''}${w.contactPhone ? `<div>Phone: <strong>${esc(w.contactPhone)}</strong></div>` : ''}${w.rulesNote ? `<div style="margin-top:3px;color:var(--text-muted);">${linkify(w.rulesNote)}</div>` : ''}</div>` : ''}
        ${linkUrl ? `<a href="${esc(linkUrl)}" target="_blank" rel="noopener" class="clickable-link-chip">တိုက်ရိုက်လင့်ခ် ဖွင့်မည် ↗</a>` : ''}
        ${w.winner ? `<div class="alert alert-success" style="margin:0;padding:8px 10px;font-size:12px;">Winner: ${esc(w.winner)}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
          ${w.status === 'OPEN' && !isMine ? `<button type="button" class="btn btn-primary btn-sm wgr-join-btn" style="flex:1;" data-wid="${w.id}">Auto-Join &amp; ဆော့မည်</button>` : ''}
          <button type="button" class="btn ${isParticipant ? 'btn-gold' : 'btn-ghost'} btn-sm wgr-room-btn" style="flex:1;" data-wid="${w.id}">Match Room (${(w.messages || []).length})</button>
          ${isParticipant ? `<button type="button" class="btn btn-danger btn-sm wgr-del-rec-btn" data-wid="${w.id}">ဖျက်မည်</button>` : ''}
        </div>
      </article>`;
  }

  async function loadWagers() {
    const q = new URLSearchParams({
      game: document.getElementById('wfGame').value,
      mode: document.getElementById('wfMode').value.trim() || 'all',
      minStake: document.getElementById('wfMinStake').value || '0',
      maxStake: document.getElementById('wfMaxStake').value || '0',
      q: document.getElementById('wfSearchText').value.trim(),
    });
    const d = await (await fetch(window.TCG.api(`/api/wagers?${q.toString()}`))).json();
    // Strictly MLBB & PUBG Mobile only
    allWagers = (d.wagers || []).filter((w) => w.status !== 'CANCELLED' && ['mlbb', 'pubg'].includes(String(w.gameKey || '').toLowerCase()));

    const officialList = allWagers.filter((w) => w.isOfficial);
    const communityList = allWagers.filter((w) => !w.isOfficial);

    const offSec = document.getElementById('officialWagersSection');
    const offGrid = document.getElementById('officialWagersGrid');
    if (officialList.length) { offSec.style.display = 'block'; offGrid.innerHTML = officialList.map(renderWagerCard).join(''); }
    else { offSec.style.display = 'none'; }

    const usrGrid = document.getElementById('userWagersGrid');
    usrGrid.innerHTML = communityList.length
      ? communityList.map(renderWagerCard).join('')
      : '<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">လက်ရှိ ကြေးပွဲ မရှိသေးပါ — "+ ကိုယ်တိုင် ကြေးပွဲတင်မည်" ကိုနှိပ်ပြီး အခုပဲ စတင်နိုင်ပါသည်။</div>';

    const myWagers = allWagers.filter((w) => w.creatorUserId === user.userId || (w.challengers || []).some((c) => c.userId === user.userId));
    const mySec = document.getElementById('myWagersSection');
    const myGrid = document.getElementById('myWagersGrid');
    if (myWagers.length) { mySec.style.display = 'block'; myGrid.innerHTML = myWagers.map(renderWagerCard).join(''); }
    else { mySec.style.display = 'none'; }

    document.querySelectorAll('.wgr-join-btn').forEach((b) => { b.onclick = () => openJoinModal(allWagers.find((x) => x.id === b.dataset.wid)); });
    document.querySelectorAll('.wgr-room-btn').forEach((b) => { b.onclick = () => openMatchRoom(b.dataset.wid); });
    document.querySelectorAll('.wgr-del-rec-btn').forEach((b) => {
      b.onclick = async () => {
        if (await window.TCG.confirmDialog({ title: 'ကြေးပွဲမှတ်တမ်း ဖျက်မည်', message: 'ဤကြေးပွဲမှတ်တမ်းကို ဖျက်မည်လား?', confirmText: 'ဖျက်မည်', cancelText: 'မလုပ်တော့', danger: true })) {
          await fetch(window.TCG.api(`/api/wagers/${b.dataset.wid}/my-record`), { method: 'DELETE', headers: window.TCG.authHeaders() });
          window.TCG.showToast('ကြေးပွဲမှတ်တမ်း ဖျက်ပြီးပါပြီ');
          loadWagers();
        }
      };
    });
  }

  document.querySelectorAll('#wagerTopGameTabs [data-wg-tab]').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('#wagerTopGameTabs [data-wg-tab]').forEach((x) => x.classList.toggle('active', x === btn));
      document.getElementById('wfGame').value = btn.dataset.wgTab;
      loadWagers();
    };
  });
  document.getElementById('wfSearchBtn').onclick = loadWagers;

  // ---- POST WAGER FULL ROSTER PICKER (ALL 134+ MLBB HEROES + 18 PUBG ROOMS/WEAPONS) ----
  let pwRoleFilter = 'all';
  function renderPostRoleChips(gameKey) {
    const wrap = document.getElementById('pwRoleChips');
    if (!wrap) return;
    const roles = gameKey === 'pubg'
      ? [['all', 'အားလုံး'], ['ar', 'AR'], ['sniper', 'Sniper'], ['smg', 'SMG/Shotgun'], ['room', 'Room/Map']]
      : [['all', 'အားလုံး'], ['assassin', 'Assassin'], ['fighter', 'Fighter'], ['marksman', 'Marksman'], ['mage', 'Mage'], ['tank', 'Tank'], ['support', 'Support']];
    wrap.innerHTML = roles.map(([k, lbl]) => `<button type="button" class="mode-chip ${pwRoleFilter === k ? 'active' : ''}" data-rf="${k}" style="padding:4px 9px;font-size:11px;">${lbl}</button>`).join('');
    wrap.querySelectorAll('[data-rf]').forEach((b) => {
      b.onclick = () => {
        pwRoleFilter = b.dataset.rf;
        renderPostRoleChips(gameKey);
        renderHeroPicker('pwHeroPicker', 'pwSelectedHeroLbl', gameKey, pwSelectedHero, (h) => { pwSelectedHero = h; }, document.getElementById('pwHeroSearch').value);
      };
    });
  }

  function renderHeroPicker(containerId, labelId, gameKey, currentObj, onPick, searchQ = '') {
    const low = searchQ.trim().toLowerCase();
    const list = CAT.getRoster(gameKey).filter((h) => {
      if (containerId === 'pwHeroPicker' && pwRoleFilter !== 'all') {
        const rl = (h.role || '').toLowerCase();
        if (pwRoleFilter === 'smg' && !rl.includes('smg') && !rl.includes('shotgun')) return false;
        else if (pwRoleFilter === 'room' && !rl.includes('room') && !rl.includes('map')) return false;
        else if (!['smg', 'room'].includes(pwRoleFilter) && !rl.includes(pwRoleFilter)) return false;
      }
      return !low || h.name.toLowerCase().includes(low) || h.role.toLowerCase().includes(low) || h.lane.toLowerCase().includes(low);
    });
    const gt = CAT.getGameTheme(gameKey);
    const box = document.getElementById(containerId);
    const lbl = document.getElementById(labelId);
    lbl.textContent = currentObj?.name ? `${currentObj.name} (${currentObj.role || ''})` : 'None';
    box.innerHTML = list.map((h) => `
      <button type="button" class="hero-detail-chip ${currentObj?.key === h.key ? 'active' : ''}" data-hkey="${h.key}" style="--gt-accent:${gt.accent};">
        ${roleAvatarHtml(h, gt, 'hdc-thumb')}
        <div class="hdc-info"><div class="hdc-name">${esc(h.name)}</div><div class="hdc-role">${esc(h.role)} • ${esc(h.lane)}</div></div>
      </button>`).join('') || '<div style="grid-column:1/-1;font-size:12px;color:var(--text-muted);padding:10px;text-align:center;">မတွေ့ပါ</div>';
    box.querySelectorAll('.hero-detail-chip').forEach((b) => {
      b.onclick = () => {
        const picked = CAT.findItem(gameKey, b.dataset.hkey);
        const next = currentObj?.key === picked.key ? null : { ...picked, image: picked.realImage || gt.logo };
        onPick(next);
        renderHeroPicker(containerId, labelId, gameKey, next, onPick, searchQ);
      };
    });
  }

  function renderPostModeChips(gameKey) {
    const modes = CAT.getModes(gameKey);
    const cur = document.getElementById('pwModeCustom').value.trim();
    const wrap = document.getElementById('pwModeChips');
    wrap.innerHTML = modes.map((m) => `<button type="button" class="mode-chip ${cur === m ? 'active' : ''}" data-m="${m}">${m}</button>`).join('');
    wrap.querySelectorAll('.mode-chip').forEach((b) => { b.onclick = () => { document.getElementById('pwModeCustom').value = b.dataset.m; renderPostModeChips(gameKey); }; });
  }

  function renderPostLaneChips(gameKey) {
    const lanes = CAT.getLanes(gameKey);
    const inp = document.getElementById('pwLaneMap');
    const wrap = document.getElementById('pwLaneChips');
    const cur = inp.value.trim();
    wrap.innerHTML = lanes.map((ln) => `<button type="button" class="mode-chip ${cur === ln ? 'active' : ''}" data-ln="${esc(ln)}">${esc(ln)}</button>`).join('');
    wrap.querySelectorAll('.mode-chip').forEach((b) => { b.onclick = () => { inp.value = b.dataset.ln; renderPostLaneChips(gameKey); }; });
  }

  function selectPostGame(gk) {
    document.getElementById('pwGame').value = gk;
    document.querySelectorAll('[data-pwgame]').forEach((b) => b.classList.toggle('active', b.dataset.pwgame === gk));
    const totalR = CAT.getRoster(gk).length;
    document.getElementById('pwRosterLabel').textContent = gk === 'pubg' ? `PUBG Weapon & Room (${totalR} မျိုး)` : `MLBB Heroes (${totalR} ကောင်အစုံ)`;
    document.getElementById('pwLaneLabel').textContent = gk === 'pubg' ? 'ကစားမည့် PUBG Room / Map' : 'Lane / Custom Room';
    pwSelectedHero = null;
    pwRoleFilter = 'all';
    document.getElementById('pwHeroSearch').value = '';
    renderPostRoleChips(gk);
    renderPostModeChips(gk);
    renderPostLaneChips(gk);
    renderHeroPicker('pwHeroPicker', 'pwSelectedHeroLbl', gk, pwSelectedHero, (h) => { pwSelectedHero = h; }, '');
  }

  document.querySelectorAll('[data-pwgame]').forEach((b) => { b.onclick = () => selectPostGame(b.dataset.pwgame); });
  document.getElementById('pwHeroSearch').oninput = (e) => {
    const gk = document.getElementById('pwGame').value;
    renderHeroPicker('pwHeroPicker', 'pwSelectedHeroLbl', gk, pwSelectedHero, (h) => { pwSelectedHero = h; }, e.target.value);
  };

  document.getElementById('openPostWagerBtn').onclick = () => {
    pwImagesB64 = []; pwVideosB64 = []; pwSelectedHero = null; renderPwImgPreviews();
    document.getElementById('pwAlert').innerHTML = '';
    document.getElementById('pwIgn').value = user.name || '';
    document.getElementById('pwPhone').value = user.phone || '';
    document.getElementById('pwPosterFile').value = '';
    document.getElementById('pwVideoFile').value = '';
    selectPostGame('mlbb');
    document.getElementById('postWagerModal').classList.add('open');
  };
  document.getElementById('closePostWagerBtn').onclick = () => document.getElementById('postWagerModal').classList.remove('open');
  function renderPwImgPreviews() {
    const lbl = document.getElementById('pwImgsLbl');
    const prev = document.getElementById('pwImgsPrev');
    if (lbl) lbl.textContent = `ပုံရွေးမည် (${pwImagesB64.length}/15)`;
    if (!prev) return;
    if (!pwImagesB64.length) { prev.style.display = 'none'; prev.innerHTML = ''; return; }
    prev.style.display = 'flex';
    prev.innerHTML = pwImagesB64.map((src, i) => `<div class="tivo-mini-thumb"><img src="${src}" /><button type="button" data-rm-i="${i}">✕</button></div>`).join('');
    prev.querySelectorAll('[data-rm-i]').forEach((b) => { b.onclick = () => { pwImagesB64.splice(Number(b.dataset.rmI), 1); renderPwImgPreviews(); }; });
  }
    document.getElementById('pwPosterFile').onchange = async (e) => {
    const files = [...(e.target.files || [])].slice(0, Math.max(0, 15 - pwImagesB64.length));
    for (const f of files) {
      const b64 = await window.TCG.compressImageFile(f, 1080);
      if (b64) pwImagesB64.push(b64);
    }
    e.target.value = '';
    renderPwImgPreviews();
  };
  document.getElementById('pwVideoFile').onchange = async (e) => {
    pwVideosB64 = [];
    const files = [...(e.target.files || [])].slice(0, 5);
    let skipped = 0;
    for (const f of files) {
      if (f.size <= 35 * 1024 * 1024) {
        pwVideosB64.push(await window.TCG.fileToBase64(f));
      } else {
        skipped++;
      }
    }
    if (skipped > 0) window.TCG.showToast('35 MB ထက်ကြီးသော ဗီဒီယိုဖိုင်ကို ကျော်သွားပါသည်');
    else if (pwVideosB64.length) window.TCG.showToast(`ဗီဒီယို ${pwVideosB64.length} ဖိုင် ရွေးချယ်ပြီးပါပြီ ✓`);
  };
  document.getElementById('pwAddLinkBtn').onclick = () => window.TCG.openLinkBuilder(document.getElementById('pwRules'));

  document.getElementById('pwSubmitBtn').onclick = async () => {
    const btn = document.getElementById('pwSubmitBtn');
    const customHero = document.getElementById('pwCustomHeroName').value.trim();
    const heroPayload = pwSelectedHero || (customHero ? { key: 'custom', name: customHero, role: 'Custom', image: '' } : null);
    btn.disabled = true; btn.textContent = 'တင်နေသည်...';
    try {
      const d = await (await fetch(window.TCG.api('/api/wagers'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          gameKey: document.getElementById('pwGame').value,
          mode: document.getElementById('pwModeCustom').value.trim() || '1vs1',
          stakeMmk: Number(document.getElementById('pwStake').value),
          title: document.getElementById('pwTitle').value,
          ign: document.getElementById('pwIgn').value,
          gameId: document.getElementById('pwGameId').value,
          contactTelegram: document.getElementById('pwTelegram').value,
          contactPhone: document.getElementById('pwPhone').value,
          scheduleTime: document.getElementById('pwSchedule').value,
          laneOrMap: document.getElementById('pwLaneMap').value,
          directLink: document.getElementById('pwDirectLink').value,
          rulesNote: document.getElementById('pwRules').value,
          autoJoin: document.getElementById('pwAutoJoin').checked,
          heroA: heroPayload, posterBase64: pwImagesB64[0] || '', imagesBase64: pwImagesB64, videosBase64: pwVideosB64,
        }),
      })).json();
      if (!d.ok) { document.getElementById('pwAlert').innerHTML = `<div class="alert alert-danger">${esc(d.error)}</div>`; return; }
      document.getElementById('postWagerModal').classList.remove('open');
      window.TCG.showToast('ကြေးပွဲ တင်ပြီးပါပြီ!');
      loadWagers();
    } finally { btn.disabled = false; btn.textContent = 'ကြေးပွဲ တင်မည်'; }
  };

  // ---- AUTO-JOIN MODAL ----
  function openJoinModal(w) {
    if (!w) return;
    activeJoinWager = w; jwSelectedHero = null;
    document.getElementById('jwTitle').textContent = `Auto-Join: ${w.gameName} ${w.mode}`;
    document.getElementById('jwSummaryBox').innerHTML = renderVsStrip(w);
    document.getElementById('jwIgn').value = user.name || '';
    document.getElementById('jwPhone').value = user.phone || '';
    renderHeroPicker('jwHeroPicker', 'jwSelectedHeroLbl', w.gameKey, jwSelectedHero, (h) => { jwSelectedHero = h; }, '');
    document.getElementById('joinWagerModal').classList.add('open');
  }
  document.getElementById('closeJwBtn').onclick = () => document.getElementById('joinWagerModal').classList.remove('open');
  document.getElementById('jwSubmitBtn').onclick = async () => {
    if (!activeJoinWager) return;
    const d = await (await fetch(window.TCG.api(`/api/wagers/${activeJoinWager.id}/join`), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        ign: document.getElementById('jwIgn').value, gameId: document.getElementById('jwGameId').value,
        telegram: document.getElementById('jwTelegram').value, phone: document.getElementById('jwPhone').value,
        note: document.getElementById('jwNote').value, hero: jwSelectedHero,
      }),
    })).json();
    if (!d.ok) return window.TCG.alertDialog({ title: 'Join Wager', message: d.error });
    document.getElementById('joinWagerModal').classList.remove('open');
    loadWagers();
    openMatchRoom(activeJoinWager.id);
  };

  // ---- MATCH ROOM (P2P CHAT + ESCROW + P2P PAY + SLIP PROOF) ----
  let roomSocketBoundId = null;
  function renderRoomMessages(list) {
    const el = document.getElementById('mrChatList');
    el.innerHTML = (list || []).map((m) => `
      <div class="chat-row ${m.isAdmin ? 'is-admin-row' : ''}">
        <img class="chat-avatar" src="${esc(m.avatar || '/assets/images/tivo-logo.png?v=330')}" alt="" />
        <div class="chat-bubble">
          <div class="chat-author">${esc(m.senderName)} ${m.isAdmin ? '<span class="chat-official-badge">OFFICIAL REFEREE</span>' : ''}</div>
          ${m.text ? `<div class="chat-text">${linkify(m.text)}</div>` : ''}
          ${m.imageUrl ? `<img src="${esc(m.imageUrl)}" style="max-width:200px;border-radius:8px;margin-top:6px;cursor:zoom-in;" onclick="window.open('${esc(m.imageUrl)}','_blank')" />` : ''}
        </div>
      </div>`).join('') || '<div style="text-align:center;color:var(--text-muted);font-size:12px;padding:18px;">Match Room ထဲတွင် တိုက်ရိုက်စာပို့ညှိနှိုင်းနိုင်ပါသည်။</div>';
    el.scrollTop = el.scrollHeight;
  }

  function renderRoomProofs(list) {
    document.getElementById('mrProofsList').innerHTML = (list || []).map((p) => `
      <div style="padding:10px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border);font-size:12px;">
        <div style="display:flex;justify-content:space-between;"><strong>${esc(p.payerName)} • ${Number(p.amountMmk || 0).toLocaleString()} MMK</strong><span class="status-pill pill-green">${esc(p.bankName || 'WALLET')}</span></div>
        ${p.txnId ? `<div>Txn: ${esc(p.txnId)}</div>` : ''}${p.note ? `<div style="color:var(--text-secondary);">${esc(p.note)}</div>` : ''}
        ${p.slipUrl ? `<img src="${esc(p.slipUrl)}" style="max-width:160px;border-radius:8px;margin-top:6px;" />` : ''}
      </div>`).join('');
  }

  async function openMatchRoom(wid) {
    const d = await (await fetch(window.TCG.api(`/api/wagers/${wid}`), { headers: window.TCG.authHeaders() })).json();
    if (!d.ok) return;
    activeRoomWager = d.wager;
    const w = activeRoomWager;
    document.getElementById('mrTitle').textContent = `${w.gameName} ${w.mode} • ${Number(w.stakeMmk).toLocaleString()} MMK`;
    document.getElementById('mrSub').textContent = w.title;
    document.getElementById('mrVsHeader').innerHTML = renderVsStrip(w);
    document.getElementById('mrPayAmt').value = w.stakeMmk;
    document.getElementById('mrLinksBox').innerHTML = (w.directLink || w.officialLink) ? `<a href="${esc(w.directLink || w.officialLink)}" target="_blank" rel="noopener" class="clickable-link-chip">Room / Contact Link ↗</a>` : '';
    renderRoomMessages(w.messages || []);
    renderRoomProofs(w.paymentProofs || []);
    if (roomSocketBoundId !== w.id) {
      if (roomSocketBoundId) socket.off(`wager:chat:${roomSocketBoundId}`);
      roomSocketBoundId = w.id;
      socket.on(`wager:chat:${w.id}`, (msg) => {
        if (activeRoomWager?.id === w.id) {
          activeRoomWager.messages = [...(activeRoomWager.messages || []), msg];
          renderRoomMessages(activeRoomWager.messages);
        }
      });
    }
    document.getElementById('matchRoomModal').classList.add('open');
  }

  document.getElementById('closeMrBtn').onclick = () => document.getElementById('matchRoomModal').classList.remove('open');
  document.getElementById('mrTabChat').onclick = () => {
    document.getElementById('mrTabChat').classList.add('active'); document.getElementById('mrTabPay').classList.remove('active');
    document.getElementById('mrPaneChat').style.display = 'block'; document.getElementById('mrPanePay').style.display = 'none';
  };
  document.getElementById('mrTabPay').onclick = () => {
    document.getElementById('mrTabPay').classList.add('active'); document.getElementById('mrTabChat').classList.remove('active');
    document.getElementById('mrPanePay').style.display = 'block'; document.getElementById('mrPaneChat').style.display = 'none';
  };
  document.getElementById('mrChatImg').onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    roomChatImgB64 = await window.TCG.compressImageFile(f, 1200);
    if (roomChatImgB64) {
      document.getElementById('mrChatImgPrevThumb').src = roomChatImgB64;
      document.getElementById('mrChatImgPrevBar').style.display = 'flex';
    }
  };
  document.getElementById('mrChatImgRmBtn').onclick = () => {
    roomChatImgB64 = '';
    document.getElementById('mrChatImg').value = '';
    document.getElementById('mrChatImgPrevBar').style.display = 'none';
  };
  document.getElementById('mrChatForm').onsubmit = async (e) => {
    e.preventDefault();
    if (!activeRoomWager) return;
    const inp = document.getElementById('mrChatInp');
    const text = inp.value.trim();
    if (!text && !roomChatImgB64) return;
    await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/chat`), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({ text, imageBase64: roomChatImgB64 }),
    });
    inp.value = ''; roomChatImgB64 = ''; document.getElementById('mrChatImg').value = ''; document.getElementById('mrChatImgPrevBar').style.display = 'none';
  };
  document.getElementById('mrPaySlip').onchange = async (e) => { if (e.target.files?.[0]) roomPaySlipB64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('mrWalletLockBtn').onclick = async () => {
    if (!activeRoomWager) return;
    const amt = Number(document.getElementById('mrPayAmt').value) || Number(activeRoomWager.stakeMmk) || 0;
    if (!(await window.TCG.confirmDialog({ title: 'TIVO Wallet Escrow', message: `သင့် TIVO Wallet မှ ${amt.toLocaleString()} MMK ကို ဤကြေးပွဲအတွက် TIVO Escrow ကြားခံထဲ ထည့်သွင်းမည်လား?`, confirmText: 'Escrow ထည့်မည်' }))) return;
    const d = await (await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/wallet-lock`), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ amountMmk: amt }) })).json();
    if (!d.ok) return window.TCG.alertDialog({ title: 'Wallet Escrow', message: d.error });
    window.TCG.showToast('Escrow ထည့်သွင်းပြီးပါပြီ!');
    openMatchRoom(activeRoomWager.id);
  };
  document.getElementById('mrP2pPayBtn').onclick = async () => {
    if (!activeRoomWager) return;
    const amt = Number(document.getElementById('mrPayAmt').value) || Number(activeRoomWager.stakeMmk) || 0;
    if (!(await window.TCG.confirmDialog({ title: 'တိုက်ရိုက်ငွေပေးချေမည်', message: `သင့် TIVO Card မှ ${amt.toLocaleString()} MMK ကို ပြိုင်ဘက်အကောင့်ထဲသို့ တိုက်ရိုက်လွှဲပေးမည်လား?`, confirmText: 'တိုက်ရိုက်ရှင်းမည်' }))) return;
    const d = await (await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/p2p-pay`), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ amountMmk: amt, note: document.getElementById('mrPayNote').value }) })).json();
    if (!d.ok) return window.TCG.alertDialog({ title: 'TIVO Card', message: d.error });
    window.TCG.showToast('ပြိုင်ဘက်ဆီ တိုက်ရိုက်ငွေပေးချေပြီးပါပြီ!');
    openMatchRoom(activeRoomWager.id);
  };
  document.getElementById('mrPaySubmitBtn').onclick = async () => {
    if (!activeRoomWager) return;
    const d = await (await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/payment-proof`), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        amountMmk: Number(document.getElementById('mrPayAmt').value) || activeRoomWager.stakeMmk,
        bankName: document.getElementById('mrPayBank').value, txnId: document.getElementById('mrPayTxn').value,
        note: document.getElementById('mrPayNote').value, slipBase64: roomPaySlipB64,
      }),
    })).json();
    if (!d.ok) return window.TCG.alertDialog({ title: 'Payment Proof', message: d.error });
    roomPaySlipB64 = ''; document.getElementById('mrPaySlip').value = '';
    window.TCG.showToast('ငွေလွှဲအထောက်အထား ပေးပို့ပြီးပါပြီ!');
    openMatchRoom(activeRoomWager.id);
  };

  // ---- REQUEST OFFICIAL WAGER ----
  document.getElementById('openReqOfficialWagerBtn').onclick = () => {
    document.getElementById('rwIgn').value = user.name || '';
    document.getElementById('rwPhone').value = user.phone || '';
    document.getElementById('reqOfficialWagerModal').classList.add('open');
  };
  document.getElementById('closeReqOffBtn').onclick = () => document.getElementById('reqOfficialWagerModal').classList.remove('open');
  document.getElementById('rwSubmitBtn').onclick = async () => {
    const d = await (await fetch(window.TCG.api('/api/wagers/request'), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        gameKey: document.getElementById('rwGame').value, mode: document.getElementById('rwMode').value,
        stakeMmk: Number(document.getElementById('rwStake').value), heroName: document.getElementById('rwHero').value,
        ign: document.getElementById('rwIgn').value, scheduleTime: document.getElementById('rwTime').value,
        contactTelegram: document.getElementById('rwTg').value, contactPhone: document.getElementById('rwPhone').value,
        note: document.getElementById('rwNote').value,
      }),
    })).json();
    if (!d.ok) return window.TCG.alertDialog({ title: 'Request Wager', message: d.error });
    document.getElementById('reqOfficialWagerModal').classList.remove('open');
    window.TCG.showToast('တရားဝင် ပွဲစီစဉ်သူထံ ကြေးပွဲတောင်းဆိုချက် ပို့ပြီးပါပြီ!');
  };

  socket.on('tournaments:updated', loadTournaments);
  socket.on('wagers:updated', loadWagers);
  socket.on('assets:updated', async () => { await CAT.hydrateOfficialAssets(); applyOfficialLogos(); loadTournaments(); loadWagers(); });

  await Promise.all([loadTournaments(), loadWagers()]);
})();
