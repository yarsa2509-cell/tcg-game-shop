(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;

  const socket = io(window.TCG_API_BASE || undefined);
  const CAT = window.TIVO_CATALOG;
  const esc = (s) => window.TCG.escapeHtml(s);
  await CAT.hydrateOfficialAssets();
  function applyOfficialGameLogos() {
    const m = CAT.officialMap || {};
    const setSrc = (id, key, fb) => { const el = document.getElementById(id); if (el) el.src = m[key] || fb; };
    setSrc('arenaLogoMlbb', 'game-mlbb', '/assets/images/game-mlbb.svg');
    setSrc('arenaLogoPubg', 'game-pubg', '/assets/images/game-pubg.svg');
    setSrc('arenaLogoFf', 'game-freefire', '/assets/images/game-freefire.svg');
    setSrc('tabLogoMlbb', 'game-mlbb', '/assets/images/game-mlbb.svg');
    setSrc('tabLogoPubg', 'game-pubg', '/assets/images/game-pubg.svg');
    setSrc('tabLogoFf', 'game-freefire', '/assets/images/game-freefire.svg');
  }
  applyOfficialGameLogos();


  let allWagers = [];
  let pwSelectedHero = null;
  let jwSelectedHero = null;
  let pwPosterB64 = '';
  let pwVideoB64 = '';
  let activeJoinWager = null;
  let activeRoomWager = null;
  let roomChatImgB64 = '';
  let roomPaySlipB64 = '';

  function linkify(text) {
    const safe = esc(text);
    return safe.replace(/(https?:\/\/[^\s<]+)/gi, (u) => `<a href="${u}" target="_blank" rel="noopener" style="color:#38BDF8;text-decoration:underline;font-weight:800;">${u} ↗</a>`);
  }


  function roleAvatarHtml(h, gt, cls = 'hd-img') {
    if (h.realImage) {
      return `<img src="${esc(h.realImage)}" class="${cls}" alt="${esc(h.name)}" loading="lazy" />`;
    }
    const r = String(h.role || '').toLowerCase();
    let ico = '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/>'; // Fighter/Melee
    if (r.includes('assassin') || r.includes('rush')) ico = '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>';
    else if (r.includes('marksman') || r.includes('sniper') || r.includes('ar') || r.includes('shotgun') || r.includes('smg') || r.includes('pistol')) ico = '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>';
    else if (r.includes('mage')) ico = '<path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5L12 3z"/>';
    else if (r.includes('tank') || r.includes('support')) ico = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>';
    else if (r.includes('map') || r.includes('room')) ico = '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>';
    return `<span class="role-emblem-box ${cls}" style="color:${gt.accent};background:${gt.accentBg};border-color:${gt.border};"><svg class="ui-ico" viewBox="0 0 24 24">${ico}</svg></span>`;
  }

  function renderVsStrip(w) {
    const ch = (w.challengers || [])[0] || null;
    const gt = CAT.getGameTheme(w.gameKey);
    const heroAObj = w.heroA?.key ? CAT.findItem(w.gameKey, w.heroA.key) : null;
    const heroBObj = (ch?.hero?.key || w.heroB?.key) ? CAT.findItem(w.gameKey, ch?.hero?.key || w.heroB?.key) : null;
    const heroAImg = heroAObj?.realImage || (w.heroA?.image && !w.heroA.image.endsWith('.svg') ? w.heroA.image : '') || w.creatorAvatar || gt.logo;
    const heroBImg = heroBObj?.realImage || (ch?.hero?.image && !ch.hero.image.endsWith('.svg') ? ch.hero.image : '') || ch?.avatar || gt.logo;
    const heroALbl = w.heroA?.name ? `${w.heroA.name}${w.heroA.role ? ` • ${w.heroA.role}` : ''}` : gt.shortName;
    const heroBLbl = ch ? (ch.hero?.name || w.heroB?.name || 'Challenger') : (w.heroB?.name || (w.autoJoin ? 'Open Auto-Join' : 'Waiting'));
    return `
      <div class="vs-arena-strip" style="border-color:${gt.border};">
        <div class="vs-fighter">
          <img class="vs-hero-img" src="${esc(heroAImg)}" alt="${esc(heroALbl)}" />
          <div style="min-width:0;">
            <div style="font-size:12.5px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(w.ign || w.creatorName)}</div>
            <div style="font-size:10.5px;color:${gt.accent};font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(heroALbl)}</div>
          </div>
        </div>
        <div class="vs-bolt-crest">VS</div>
        <div class="vs-fighter right">
          <img class="vs-hero-img" src="${esc(heroBImg)}" alt="${esc(heroBLbl)}" />
          <div style="min-width:0;">
            <div style="font-size:12.5px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ch ? esc(ch.ign || ch.name) : '<span style="color:var(--success);">Open Slot</span>'}</div>
            <div style="font-size:10.5px;color:var(--warning);font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(heroBLbl)}</div>
          </div>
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

        ${w.posterUrl ? `<div class="wager-media-box"><img src="${esc(w.posterUrl)}" alt="${esc(w.title)}" /></div>` : ''}
        ${w.videoUrl ? `<div class="wager-media-box"><video src="${esc(w.videoUrl)}" controls playsinline preload="metadata"></video></div>` : ''}

        <div>
          <div style="font-size:15px;font-weight:900;line-height:1.3;">${esc(w.title)}</div>
          ${w.scheduleTime ? `<div style="font-size:11.5px;color:var(--warning);font-weight:800;margin-top:2px;">ပွဲချိန်: ${esc(w.scheduleTime)}</div>` : ''}
        </div>

        <div style="display:flex;align-items:baseline;justify-content:space-between;">
          <div style="font-size:21px;font-weight:900;color:var(--price-color);">${Number(w.stakeMmk || 0).toLocaleString()} <span style="font-size:12px;">MMK</span></div>
          <span style="font-size:11px;color:var(--text-muted);">${(w.messages || []).length} msg • ${window.TCG.timeAgo(w.createdAt)}</span>
        </div>

        ${renderVsStrip(w)}

        ${(w.contactTelegram || w.contactPhone || w.rulesNote) ? `
        <div style="font-size:12px;color:var(--text-secondary);background:var(--bg-card);padding:8px 10px;border-radius:10px;">
          ${w.contactTelegram ? `<div>Telegram: <strong>${esc(w.contactTelegram)}</strong></div>` : ''}
          ${w.contactPhone ? `<div>Phone: <strong>${esc(w.contactPhone)}</strong></div>` : ''}
          ${w.rulesNote ? `<div style="margin-top:3px;color:var(--text-muted);">${linkify(w.rulesNote)}</div>` : ''}
        </div>` : ''}

        ${linkUrl ? `<a href="${esc(linkUrl)}" target="_blank" rel="noopener" class="clickable-link-chip">တိုက်ရိုက်လင့်ခ် ဖွင့်မည် ↗</a>` : ''}
        ${w.winner ? `<div class="alert alert-success" style="margin:0;padding:8px 10px;font-size:12px;">Winner: ${esc(w.winner)}</div>` : ''}

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
          ${w.status === 'OPEN' && !isMine ? `<button type="button" class="btn btn-primary btn-sm wgr-join-btn" style="flex:1;" data-wid="${w.id}">Auto-Join &amp; ဆော့မည်</button>` : ''}
          <button type="button" class="btn ${isParticipant ? 'btn-gold' : 'btn-ghost'} btn-sm wgr-room-btn" style="flex:1;" data-wid="${w.id}">Match Room (${(w.messages || []).length})</button>
          ${isMine && w.status === 'OPEN' ? `<button type="button" class="btn btn-danger btn-sm wgr-cancel-btn" data-wid="${w.id}">ဖျက်မည်</button>` : ''}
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
    allWagers = (d.wagers || []).filter((w) => w.status !== 'CANCELLED');

    const officialList = allWagers.filter((w) => w.isOfficial);
    const communityList = allWagers.filter((w) => !w.isOfficial);

    const offSec = document.getElementById('officialWagersSection');
    const offGrid = document.getElementById('officialWagersGrid');
    if (offSec && offGrid) {
      if (officialList.length) {
        offSec.style.display = 'block';
        offGrid.innerHTML = officialList.map(renderWagerCard).join('');
      } else {
        offSec.style.display = 'none';
      }
    }

    const usrGrid = document.getElementById('userWagersGrid');
    usrGrid.innerHTML = communityList.length
      ? communityList.map(renderWagerCard).join('')
      : `<div style="grid-column:1/-1;text-align:center;padding:24px;color:var(--text-secondary);font-size:13px;">လက်ရှိ ကြေးပွဲ မရှိသေးပါ — "+ ကိုယ်တိုင် ကြေးပွဲတင်မည်" ကိုနှိပ်ပြီး အခုပဲ ကြေးခေါ်နိုင်ပါသည်။</div>`;

    const myWagers = allWagers.filter((w) => w.creatorUserId === user.userId || (w.challengers || []).some((c) => c.userId === user.userId));
    const mySec = document.getElementById('myWagersSection');
    const myGrid = document.getElementById('myWagersGrid');
    if (mySec && myGrid) {
      if (myWagers.length) { mySec.style.display = 'block'; myGrid.innerHTML = myWagers.map(renderWagerCard).join(''); }
      else { mySec.style.display = 'none'; }
    }

    document.querySelectorAll('.wgr-join-btn').forEach((b) => { b.onclick = () => openJoinModal(allWagers.find((x) => x.id === b.dataset.wid)); });
    document.querySelectorAll('.wgr-room-btn').forEach((b) => { b.onclick = () => openMatchRoom(b.dataset.wid); });
    document.querySelectorAll('.wgr-cancel-btn').forEach((b) => {
      b.onclick = async () => {
        if (await window.TCG.confirmDialog({ title: 'Cancel Wager', message: 'ဤကြေးပွဲကို ပယ်ဖျက်မည်လား?', danger: true })) {
          await fetch(window.TCG.api(`/api/wagers/${b.dataset.wid}/cancel`), { method: 'POST', headers: window.TCG.authHeaders() });
          loadWagers();
        }
      };
    });
  }

  document.getElementById('wfSearchBtn').onclick = loadWagers;

  // ---- AUTHENTIC GAME-SPECIFIC HERO / WEAPON PICKER (ZERO LETTER PLACEHOLDERS) ----
  function renderHeroPicker(containerId, labelId, gameKey, currentObj, onPick) {
    const list = CAT.getRoster(gameKey);
    const gt = CAT.getGameTheme(gameKey);
    const box = document.getElementById(containerId);
    const lbl = document.getElementById(labelId);
    lbl.textContent = currentObj?.name ? `${currentObj.name} (${currentObj.role || ''})` : 'None';
    box.innerHTML = list.map((h) => `
      <button type="button" class="hero-detail-chip ${currentObj?.key === h.key ? 'active' : ''}" data-hkey="${h.key}" style="--gt-accent:${gt.accent};">
        ${roleAvatarHtml(h, gt, 'hdc-thumb')}
        <div class="hdc-info">
          <div class="hdc-name">${esc(h.name)}</div>
          <div class="hdc-role">${esc(h.role)} • ${esc(h.lane)}</div>
        </div>
      </button>`).join('');
    box.querySelectorAll('.hero-detail-chip').forEach((b) => {
      b.onclick = () => {
        const picked = list.find((x) => x.key === b.dataset.hkey);
        const next = currentObj?.key === picked.key ? null : { ...picked, image: picked.realImage || gt.logo };
        onPick(next);
        renderHeroPicker(containerId, labelId, gameKey, next, onPick);
      };
    });
  }

  function renderPostModeChips(gameKey) {
    const modes = CAT.getModes(gameKey);
    const cur = document.getElementById('pwModeCustom').value.trim();
    const wrap = document.getElementById('pwModeChips');
    wrap.innerHTML = modes.map((m) => `<button type="button" class="mode-chip ${cur === m ? 'active' : ''}" data-m="${m}">${m}</button>`).join('');
    wrap.querySelectorAll('.mode-chip').forEach((b) => {
      b.onclick = () => {
        document.getElementById('pwModeCustom').value = b.dataset.m;
        renderPostModeChips(gameKey);
      };
    });
  }

  function renderPostLaneChips(gameKey) {
    const lanes = CAT.getLanes(gameKey);
    const inp = document.getElementById('pwLaneMap');
    const wrap = document.getElementById('pwLaneChips');
    if (!wrap || !inp) return;
    const cur = inp.value.trim();
    wrap.innerHTML = lanes.map((ln) => `<button type="button" class="mode-chip ${cur === ln ? 'active' : ''}" data-ln="${esc(ln)}">${esc(ln)}</button>`).join('');
    wrap.querySelectorAll('.mode-chip').forEach((b) => {
      b.onclick = () => { inp.value = b.dataset.ln; renderPostLaneChips(gameKey); };
    });
  }

  document.getElementById('pwGame').onchange = () => {
    const g = document.getElementById('pwGame').value;
    pwSelectedHero = null;
    renderPostModeChips(g); renderPostLaneChips(g);
    renderHeroPicker('pwHeroPicker', 'pwSelectedHeroLbl', g, pwSelectedHero, (h) => { pwSelectedHero = h; });
  };

  // ---- MODAL 1: POST USER WAGER ----
  
  // ---- INTERACTIVE TOP GAME TABS & HERO / WEAPON SHOWCASE STRIP ----
  let showcaseGame = 'mlbb';
  function renderHeroShowcase(gKey) {
    showcaseGame = gKey === 'all' ? 'mlbb' : gKey;
    const gt = CAT.getGameTheme(showcaseGame);
    const list = CAT.getRoster(showcaseGame);
    const titleEl = document.getElementById('wagerRosterTitle');
    if (titleEl) titleEl.textContent = `${gt.name} — Hero / Loadout အသေးစိတ် (${gt.modeHint})`;
    const row = document.getElementById('wagerHeroShowcaseRow');
    if (!row) return;
    row.innerHTML = list.map((h) => `
      <button type="button" class="hero-detail-card" style="border-color:${gt.border};" data-sc-game="${esc(showcaseGame)}" data-sc-hero="${esc(h.key)}">
        <div class="hd-top">
          ${roleAvatarHtml(h, gt, 'hd-img')}
          <div style="min-width:0;">
            <div class="hd-name">${esc(h.name)}</div>
            <div class="hd-role" style="color:${gt.accent};">${esc(h.role)}</div>
          </div>
        </div>
        <div class="hd-meta">${esc(h.lane)} • ${esc(h.detail)}</div>
      </button>`).join('');
    row.querySelectorAll('.hero-detail-card').forEach((b) => {
      b.onclick = () => {
        const gk = b.dataset.scGame;
        const heroObj = CAT.findItem(gk, b.dataset.scHero);
        const gtm = CAT.getGameTheme(gk);
        openPostWagerWithPreset(gk, '1vs1', heroObj ? { ...heroObj, image: heroObj.realImage || gtm.logo } : null);
      };
    });
  }

  function openPostWagerWithPreset(gameKey = 'mlbb', mode = '1vs1', heroObj = null) {
    pwPosterB64 = ''; pwVideoB64 = ''; pwSelectedHero = heroObj || null;
    document.getElementById('pwAlert').innerHTML = '';
    document.getElementById('pwGame').value = ['mlbb', 'pubg', 'freefire'].includes(gameKey) ? gameKey : 'mlbb';
    document.getElementById('pwModeCustom').value = mode || '1vs1';
    document.getElementById('pwIgn').value = user.name || '';
    document.getElementById('pwPhone').value = user.phone || '';
    document.getElementById('pwPosterFile').value = '';
    document.getElementById('pwVideoFile').value = '';
    const g = document.getElementById('pwGame').value;
    renderPostModeChips(g); renderPostLaneChips(g);
    renderHeroPicker('pwHeroPicker', 'pwSelectedHeroLbl', g, pwSelectedHero, (h) => { pwSelectedHero = h; });
    document.getElementById('postWagerModal').classList.add('open');
  }

  document.querySelectorAll('[data-wg-tab]').forEach((btn) => {
    btn.onclick = () => {
      const g = btn.dataset.wgTab;
      document.querySelectorAll('[data-wg-tab]').forEach((x) => x.classList.toggle('active', x === btn));
      document.getElementById('wfGame').value = g;
      renderHeroShowcase(g);
      loadWagers();
    };
  });
  renderHeroShowcase('mlbb');

  // Wire Wallet Escrow Lock button inside Match Room
  const mrLockBtn = document.getElementById('mrWalletLockBtn');
  if (mrLockBtn) {
    mrLockBtn.onclick = async () => {
      if (!activeRoomWager) return;
      const amt = Number(document.getElementById('mrPayAmt').value) || Number(activeRoomWager.stakeMmk) || 0;
      const ok = await window.TCG.confirmDialog({
        title: 'TIVO Wallet Escrow',
        message: `သင့် TIVO Wallet မှ ${amt.toLocaleString()} MMK ကို ဤကြေးပွဲ (${activeRoomWager.gameName} ${activeRoomWager.mode}) အတွက် TIVO Escrow ကြားခံ ထဲ ထည့်သွင်းမည်လား?`,
        confirmText: 'ထည့်သွင်းမည်',
      });
      if (!ok) return;
      const d = await (await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/wallet-escrow`), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ amountMmk: amt }),
      })).json();
      if (!d.ok) { window.TCG.alertDialog({ title: 'TIVO Wallet', message: d.error }); return; }
      if (window.TIVO_MOTION) window.TIVO_MOTION.clashBurst();
      window.TCG.showToast('Wallet ကြေးငွေ Escrow ထဲ ထည့်သွင်းပြီးပါပြီ!');
      openMatchRoom(activeRoomWager.id);
    };
  }

  const mrP2pBtn = document.getElementById('mrP2pPayBtn');
  if (mrP2pBtn) {
    mrP2pBtn.onclick = async () => {
      if (!activeRoomWager) return;
      const amt = Number(document.getElementById('mrPayAmt').value) || Number(activeRoomWager.stakeMmk) || 0;
      const ok = await window.TCG.confirmDialog({
        title: 'ပြိုင်ဘက်ဆီ TIVO Card ဖြင့် တိုက်ရိုက်ငွေပေးချေမည်',
        message: `သင့် TIVO Card မှ ${amt.toLocaleString()} MMK ကို ဤပွဲ၏ ပြိုင်ဘက်အကောင့်ထဲသို့ တိုက်ရိုက်လွှဲပေးမည်လား?`,
        confirmText: 'တိုက်ရိုက်ပေးချေမည်',
      });
      if (!ok) return;
      const d = await (await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/p2p-pay`), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({ amountMmk: amt, note: document.getElementById('mrPayNote')?.value || '' }),
      })).json();
      if (!d.ok) { window.TCG.alertDialog({ title: 'TIVO Card', message: d.error }); return; }
      if (window.TIVO_MOTION) window.TIVO_MOTION.clashBurst();
      window.TCG.showToast('ပြိုင်ဘက်ဆီ တိုက်ရိုက်ငွေပေးချေပြီးပါပြီ!');
      openMatchRoom(activeRoomWager.id);
    };
  }

  document.getElementById('openPostWagerBtn').onclick = () => { openPostWagerWithPreset(document.getElementById('wfGame').value === 'all' ? 'mlbb' : document.getElementById('wfGame').value, '1vs1', null); };
  const _unusedOpenPost = () => {
    pwPosterB64 = ''; pwVideoB64 = ''; pwSelectedHero = null;
    document.getElementById('pwAlert').innerHTML = '';
    document.getElementById('pwIgn').value = user.name || '';
    document.getElementById('pwPhone').value = user.phone || '';
    document.getElementById('pwPosterFile').value = '';
    document.getElementById('pwVideoFile').value = '';
    const g = document.getElementById('pwGame').value;
    renderPostModeChips(g); renderPostLaneChips(g);
    renderHeroPicker('pwHeroPicker', 'pwSelectedHeroLbl', g, pwSelectedHero, (h) => { pwSelectedHero = h; });
    document.getElementById('postWagerModal').classList.add('open');
  };
  document.getElementById('closePostWagerBtn').onclick = () => document.getElementById('postWagerModal').classList.remove('open');
  document.getElementById('pwPosterFile').onchange = async (e) => { if (e.target.files?.[0]) pwPosterB64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('pwVideoFile').onchange = async (e) => { if (e.target.files?.[0]) pwVideoB64 = await window.TCG.fileToBase64(e.target.files[0]); };

  document.getElementById('pwSubmitBtn').onclick = async () => {
    const btn = document.getElementById('pwSubmitBtn');
    btn.disabled = true;
    try {
      const customHero = document.getElementById('pwCustomHeroName').value.trim();
      const heroA = pwSelectedHero || (customHero ? { key: 'custom', name: customHero, role: 'Custom', image: '' } : null);
      const d = await (await fetch(window.TCG.api('/api/wagers'), {
        method: 'POST', headers: window.TCG.authHeaders(),
        body: JSON.stringify({
          gameKey: document.getElementById('pwGame').value,
          mode: document.getElementById('pwModeCustom').value.trim() || '1vs1',
          stakeMmk: Number(document.getElementById('pwStake').value) || 0,
          ign: document.getElementById('pwIgn').value,
          gameId: document.getElementById('pwGameId').value,
          contactTelegram: document.getElementById('pwTelegram').value,
          contactPhone: document.getElementById('pwPhone').value,
          directLink: document.getElementById('pwDirectLink').value,
          scheduleTime: document.getElementById('pwSchedule').value,
          laneOrMap: document.getElementById('pwLaneMap')?.value || '',
          rulesNote: document.getElementById('pwRules').value,
          autoJoin: document.getElementById('pwAutoJoin').checked,
          heroA,
          posterBase64: pwPosterB64,
          videoBase64: pwVideoB64,
        }),
      })).json();
      if (!d.ok) {
        document.getElementById('pwAlert').innerHTML = `<div class="alert alert-danger">${esc(d.error)}</div>`;
      } else {
        document.getElementById('postWagerModal').classList.remove('open');
        if (window.TIVO_MOTION) window.TIVO_MOTION.clashBurst();
        window.TCG.showToast('ကြေးပွဲ အောင်မြင်စွာ တင်ပြီးပါပြီ!');
        loadWagers();
      }
    } finally { btn.disabled = false; }
  };

  // ---- MODAL 2: AUTO-JOIN WAGER ----
  function openJoinModal(w) {
    if (!w) return;
    activeJoinWager = w;
    jwSelectedHero = null;
    document.getElementById('jwTitle').textContent = `Auto-Join: ${w.gameName} ${w.mode} (${Number(w.stakeMmk).toLocaleString()} MMK)`;
    document.getElementById('jwSummaryBox').innerHTML = renderVsStrip(w);
    document.getElementById('jwIgn').value = user.name || '';
    document.getElementById('jwPhone').value = user.phone || '';
    renderHeroPicker('jwHeroPicker', 'jwSelectedHeroLbl', w.gameKey, jwSelectedHero, (h) => { jwSelectedHero = h; });
    document.getElementById('joinWagerModal').classList.add('open');
  }
  document.getElementById('closeJwBtn').onclick = () => document.getElementById('joinWagerModal').classList.remove('open');
  document.getElementById('jwSubmitBtn').onclick = async () => {
    const d = await (await fetch(window.TCG.api(`/api/wagers/${activeJoinWager.id}/join`), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        ign: document.getElementById('jwIgn').value,
        gameId: document.getElementById('jwGameId').value,
        contactTelegram: document.getElementById('jwTelegram').value,
        contactPhone: document.getElementById('jwPhone').value,
        note: document.getElementById('jwNote').value,
        heroB: jwSelectedHero,
      }),
    })).json();
    if (!d.ok) { window.TCG.alertDialog({ title: 'TIVO Wager', message: d.error }); return; }
    document.getElementById('joinWagerModal').classList.remove('open');
    if (window.TIVO_MOTION) window.TIVO_MOTION.clashBurst();
    window.TCG.showToast('Auto-Join အောင်မြင်ပါပြီ! Match Room ဖွင့်ပေးနေပါသည်...');
    const usp = new URLSearchParams(location.search);
  const urlGame = usp.get('game');
  const urlMode = usp.get('mode');
  if (urlGame && ['all', 'mlbb', 'pubg', 'freefire'].includes(urlGame)) {
    document.getElementById('wfGame').value = urlGame;
    document.querySelectorAll('[data-wg-tab]').forEach((x) => x.classList.toggle('active', x.dataset.wgTab === urlGame));
    renderHeroShowcase(urlGame);
  }
  if (urlMode) document.getElementById('wfMode').value = urlMode;
  await loadWagers();
  if (usp.get('post') === '1') openPostWagerWithPreset(urlGame || 'mlbb', urlMode || '1vs1', null);
    openMatchRoom(activeJoinWager.id);
  };

  // ---- MODAL 3: LIVE MATCH ROOM (DIRECT CHAT + PAYMENT SLIP PROOF) ----
  function renderMatchRoomMessages(w) {
    const box = document.getElementById('mrChatList');
    box.innerHTML = (w.messages || []).map((m) => `
      <div class="chat-row ${m.isAdmin ? 'is-admin-row' : ''}">
        <div class="chat-row-left" style="width:100%;">
          <img class="chat-avatar" src="${esc(m.avatar || '/assets/images/tivo-logo.svg')}" alt="" />
          <div style="min-width:0;flex:1;">
            <div class="chat-author">
              ${esc(m.senderName)}
              ${m.isAdmin ? '<span class="chat-official-badge">OFFICIAL REFEREE</span>' : ''}
              <span class="chat-time">${window.TCG.timeAgo(m.createdAt)}</span>
            </div>
            ${m.text ? `<div class="chat-body">${linkify(m.text)}</div>` : ''}
            ${m.imageUrl ? `<img src="${esc(m.imageUrl)}" onclick="window.open('${esc(m.imageUrl)}','_blank')" style="max-width:220px;border-radius:10px;margin-top:6px;cursor:zoom-in;border:1px solid var(--border);" />` : ''}
          </div>
        </div>
      </div>`).join('');
    box.scrollTop = box.scrollHeight;

    const pfEl = document.getElementById('mrProofsList');
    pfEl.innerHTML = (w.paymentProofs || []).map((p) => `
      <div style="padding:10px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border);font-size:12px;">
        <strong>${esc(p.userName)}</strong> • ${Number(p.amountMmk).toLocaleString()} MMK (${esc(p.bankName)}) ${p.txnId ? `• Ref: ${esc(p.txnId)}` : ''}
        ${p.slipUrl ? `<div style="margin-top:6px;"><a href="${esc(p.slipUrl)}" target="_blank" style="color:var(--accent-light);font-weight:800;">ပြေစာပုံကြည့်ရန် ↗</a></div>` : ''}
      </div>`).join('');
  }

  async function openMatchRoom(wagerId) {
    const d = await (await fetch(window.TCG.api(`/api/wagers/${wagerId}/room`), { headers: window.TCG.authHeaders() })).json();
    if (!d.ok) return;
    activeRoomWager = d.wager;
    roomChatImgB64 = ''; roomPaySlipB64 = '';
    document.getElementById('mrTitle').textContent = `${activeRoomWager.gameName} ${activeRoomWager.mode} • ${Number(activeRoomWager.stakeMmk).toLocaleString()} MMK`;
    document.getElementById('mrSub').textContent = `${activeRoomWager.title} (${activeRoomWager.status})`;
    document.getElementById('mrVsHeader').innerHTML = renderVsStrip(activeRoomWager);
    document.getElementById('mrPayAmt').value = activeRoomWager.stakeMmk || '';
    const escInfo = document.getElementById('mrEscrowInfo'); if (escInfo) escInfo.textContent = `လက်ရှိ Escrow ထိန်းသိမ်းငွေ: ${Number(activeRoomWager.escrowLockedMmk || 0).toLocaleString()} MMK`;

    const links = [];
    if (activeRoomWager.directLink) links.push(`<a href="${esc(activeRoomWager.directLink)}" target="_blank" rel="noopener" class="clickable-link-chip">Match Link ↗</a>`);
    if (activeRoomWager.roomInfo) links.push(`<span class="status-pill pill-green">Room: ${esc(activeRoomWager.roomInfo)}</span>`);
    document.getElementById('mrLinksBox').innerHTML = links.join('');

    renderMatchRoomMessages(activeRoomWager);
    document.getElementById('matchRoomModal').classList.add('open');

    socket.off(`wager:chat:${wagerId}`);
    socket.on(`wager:chat:${wagerId}`, (msg) => {
      if (activeRoomWager && activeRoomWager.id === wagerId) {
        activeRoomWager.messages = activeRoomWager.messages || [];
        if (!activeRoomWager.messages.some((x) => x.id === msg.id)) {
          activeRoomWager.messages.push(msg);
          renderMatchRoomMessages(activeRoomWager);
        }
      }
    });
  }

  document.getElementById('closeMrBtn').onclick = () => { document.getElementById('matchRoomModal').classList.remove('open'); activeRoomWager = null; };
  document.getElementById('mrTabChat').onclick = () => {
    document.getElementById('mrTabChat').classList.add('active'); document.getElementById('mrTabPay').classList.remove('active');
    document.getElementById('mrPaneChat').style.display = 'block'; document.getElementById('mrPanePay').style.display = 'none';
  };
  document.getElementById('mrTabPay').onclick = () => {
    document.getElementById('mrTabPay').classList.add('active'); document.getElementById('mrTabChat').classList.remove('active');
    document.getElementById('mrPanePay').style.display = 'block'; document.getElementById('mrPaneChat').style.display = 'none';
  };
  document.getElementById('mrChatImg').onchange = async (e) => {
    if (e.target.files?.[0]) {
      roomChatImgB64 = await window.TCG.fileToBase64(e.target.files[0]);
      window.TCG.showToast('ပုံရွေးပြီးပါပြီ — ပို့မည်ကို နှိပ်ပါ');
    }
  };
  document.getElementById('mrChatForm').onsubmit = async (e) => {
    e.preventDefault();
    if (!activeRoomWager) return;
    const inp = document.getElementById('mrChatInp');
    const text = inp.value.trim();
    if (!text && !roomChatImgB64) return;
    const imgSend = roomChatImgB64;
    inp.value = ''; roomChatImgB64 = ''; document.getElementById('mrChatImg').value = '';
    await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/chat`), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({ text, imageBase64: imgSend }),
    });
  };
  document.getElementById('mrPaySlip').onchange = async (e) => { if (e.target.files?.[0]) roomPaySlipB64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('mrPaySubmitBtn').onclick = async () => {
    if (!activeRoomWager) return;
    const d = await (await fetch(window.TCG.api(`/api/wagers/${activeRoomWager.id}/payment-proof`), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        amountMmk: Number(document.getElementById('mrPayAmt').value) || activeRoomWager.stakeMmk,
        bankName: document.getElementById('mrPayBank').value,
        txnId: document.getElementById('mrPayTxn').value,
        note: document.getElementById('mrPayNote').value,
        slipBase64: roomPaySlipB64,
      }),
    })).json();
    if (!d.ok) { window.TCG.alertDialog({ title: 'TIVO', message: d.error }); return; }
    roomPaySlipB64 = ''; document.getElementById('mrPaySlip').value = ''; document.getElementById('mrPayTxn').value = '';
    window.TCG.showToast('ငွေလွှဲအထောက်အထား ပေးပို့ပြီးပါပြီ!');
    openMatchRoom(activeRoomWager.id);
  };

  // ---- MODAL 4: REQUEST ADMIN HOSTED WAGER ----
  document.getElementById('openReqOfficialWagerBtn').onclick = () => {
    document.getElementById('rwIgn').value = user.name || '';
    document.getElementById('rwPhone').value = user.phone || '';
    document.getElementById('reqOfficialWagerModal').classList.add('open');
  };
  document.getElementById('closeReqOffBtn').onclick = () => document.getElementById('reqOfficialWagerModal').classList.remove('open');
  document.getElementById('rwSubmitBtn').onclick = async () => {
    const d = await (await fetch(window.TCG.api('/api/wager-requests'), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({
        gameKey: document.getElementById('rwGame').value,
        mode: document.getElementById('rwMode').value,
        stakeMmk: Number(document.getElementById('rwStake').value) || 0,
        heroName: document.getElementById('rwHero').value,
        ign: document.getElementById('rwIgn').value,
        scheduleTime: document.getElementById('rwTime').value,
        contactTelegram: document.getElementById('rwTg').value,
        contactPhone: document.getElementById('rwPhone').value,
        note: document.getElementById('rwNote').value,
      }),
    })).json();
    if (!d.ok) { window.TCG.alertDialog({ title: 'TIVO', message: d.error }); return; }
    document.getElementById('reqOfficialWagerModal').classList.remove('open');
    window.TCG.showToast('တရားဝင် ပွဲစီစဉ်သူထံ ကြေးပွဲတောင်းဆိုချက် ပို့ပြီးပါပြီ!');
  };

  socket.on('wagers:updated', loadWagers);
  socket.on('assets:updated', async () => {
    await CAT.hydrateOfficialAssets();
    applyOfficialGameLogos();
    renderHeroShowcase(showcaseGame);
    loadWagers();
  });
  socket.on('season:updated', applySeasonUI);
  socket.on('assets:updated', async () => { await CAT.hydrateOfficialAssets();
  function applyOfficialGameLogos() {
    const m = CAT.officialMap || {};
    const setSrc = (id, key, fb) => { const el = document.getElementById(id); if (el) el.src = m[key] || fb; };
    setSrc('arenaLogoMlbb', 'game-mlbb', '/assets/images/game-mlbb.svg');
    setSrc('arenaLogoPubg', 'game-pubg', '/assets/images/game-pubg.svg');
    setSrc('arenaLogoFf', 'game-freefire', '/assets/images/game-freefire.svg');
    setSrc('tabLogoMlbb', 'game-mlbb', '/assets/images/game-mlbb.svg');
    setSrc('tabLogoPubg', 'game-pubg', '/assets/images/game-pubg.svg');
    setSrc('tabLogoFf', 'game-freefire', '/assets/images/game-freefire.svg');
  }
  applyOfficialGameLogos();
 renderHeroShowcase(showcaseGame); loadWagers(); });
  const usp = new URLSearchParams(location.search);
  const urlGame = usp.get('game');
  const urlMode = usp.get('mode');
  if (urlGame && ['all', 'mlbb', 'pubg', 'freefire'].includes(urlGame)) {
    document.getElementById('wfGame').value = urlGame;
    document.querySelectorAll('[data-wg-tab]').forEach((x) => x.classList.toggle('active', x.dataset.wgTab === urlGame));
    renderHeroShowcase(urlGame);
  }
  if (urlMode) document.getElementById('wfMode').value = urlMode;
  await loadWagers();
  if (usp.get('post') === '1') openPostWagerWithPreset(urlGame || 'mlbb', urlMode || '1vs1', null);
})();
