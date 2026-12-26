(async function () {
  const user = await window.TCG.initShell({ requireAuth: true });
  if (!user) return;
  const socket = io(window.TCG_API_BASE || undefined);
  const t = (k, fb = '') => (window.TCG_I18N ? window.TCG_I18N.t(k, fb) : fb);
  const esc = (s) => window.TCG.escapeHtml(s);
  const CAT = window.TIVO_CATALOG;
  if (CAT) await CAT.hydrateOfficialAssets();

  let allTrns = [], banks = [], activeGameTab = 'all';
  let regTrn = null, regLogoB64 = null, regSlipB64 = null, regPayMethod = 'wallet';

  async function loadTournaments() {
    const d = await (await fetch(window.TCG.api(`/api/tournaments?game=${encodeURIComponent(activeGameTab)}`))).json();
    allTrns = d.tournaments || [];
    banks = d.banks || [];

    const lb = document.getElementById('trnLiveBannerWrap');
    if (d.liveMatch) {
      lb.style.display = 'block';
      lb.innerHTML = `<div class="official-pass-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0;"><div><span class="status-pill pill-red"><span class="live-pulse-dot" style="background:#EF4444;"></span>LIVE NOW</span><strong style="margin-left:8px;">${esc(d.liveMatch.teamA?.name || 'Team A')} vs ${esc(d.liveMatch.teamB?.name || 'Team B')}</strong><div style="font-size:12px;color:var(--text-secondary);margin-top:3px;">${esc(d.liveMatch.game)} • ${esc(d.liveMatch.matchTitle || '')}</div></div><a href="/live.html#tournament" class="btn btn-primary btn-sm">${esc(t('trn_go_screen'))}</a></div>`;
    } else lb.style.display = 'none';

    const tabsEl = document.getElementById('trnGameTabs');
    const activeGames = d.games || [];
    if (tabsEl) {
      if (activeGames.length > 1) {
        tabsEl.style.display = 'flex';
        const gameList = [{ key: 'all', shortName: t('trn_all_games', 'ဂိမ်းအားလုံး'), logo: '' }, ...activeGames];
        tabsEl.innerHTML = gameList.map((g) => `<button type="button" class="mode-chip ${activeGameTab === g.key ? 'active' : ''}" data-gk="${esc(g.key)}">${g.logo ? `<img src="${esc(g.logo)}" class="chip-logo" alt="" />` : ''}<span>${esc(g.shortName)}</span></button>`).join('');
        tabsEl.querySelectorAll('.mode-chip').forEach((b) => { b.onclick = () => { activeGameTab = b.dataset.gk; loadTournaments(); }; });
      } else {
        tabsEl.style.display = 'none';
        tabsEl.innerHTML = '';
      }
    }

    const box = document.getElementById('tournamentsContainer');
    if (!allTrns.length) {
      box.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:34px 18px;color:var(--text-secondary);font-size:13.5px;">${esc(t('trn_empty', 'လက်ရှိ ဖွင့်ထားသော ပြိုင်ပွဲ မရှိသေးပါ။'))}</div>`;
    } else {
      box.innerHTML = allTrns.map((tr) => {
        const gt = CAT ? CAT.getGameTheme(tr.gameKey) : { name: tr.game, shortName: tr.game, logo: tr.gameLogo, accent: '#3B82F6', accentBg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.45)' };
        const gLogo = tr.gameLogo || gt.logo || '/assets/images/tivo-logo.svg';
        return `
        <article class="wager-card" style="border-top:3px solid ${gt.accent};">
          <div class="game-brand-head" style="background:${gt.accentBg};border-color:${gt.border};">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;">
              <img src="${esc(gLogo)}" alt="${esc(tr.game)}" class="game-brand-logo" />
              <div style="min-width:0;">
                <div style="font-size:12.5px;font-weight:900;color:${gt.accent};line-height:1.15;">${esc(tr.game)}</div>
                <div style="font-size:10.5px;color:var(--text-secondary);font-weight:700;">OFFICIAL TOURNAMENT</div>
              </div>
            </div>
            <span class="vs-badge-live">${esc(tr.format || '5vs5')}</span>
          </div>
          ${tr.bannerUrl ? `<div class="wager-media-box"><img src="${esc(tr.bannerUrl)}" alt="${esc(tr.title)}" /></div>` : ''}
          <h3 style="font-size:16px;font-weight:900;line-height:1.3;">${esc(tr.title)}</h3>
          <div style="font-size:13px;color:var(--text-secondary);">${esc(tr.description || '')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:10px;border-radius:10px;background:var(--bg-card);font-size:12px;">
            <div><span style="color:var(--text-muted);">Prize Pool</span><div style="font-weight:900;color:var(--warning);">${esc(tr.prizePool || 'TBD')}</div></div>
            <div><span style="color:var(--text-muted);">Entry Fee</span><div style="font-weight:900;color:var(--accent-light);">${Number(tr.entryFeeMmk || 0) > 0 ? Number(tr.entryFeeMmk).toLocaleString() + ' MMK' : 'FREE'}</div></div>
          </div>
          ${tr.eventDate ? `<div style="font-size:12px;color:var(--accent-light);font-weight:800;">ကျင်းပမည့်ရက်: ${esc(tr.eventDate)}</div>` : ''}
          ${tr.regDeadline ? `<div style="font-size:11.5px;color:var(--warning);font-weight:800;">စာရင်းပိတ်ရက်: ${esc(tr.regDeadline)}</div>` : ''}
          ${tr.scheduleText ? `<div style="font-size:12px;color:var(--text-secondary);">${esc(tr.scheduleText)}</div>` : ''}
          ${tr.officialGroupUrl ? `<a href="${esc(tr.officialGroupUrl)}" target="_blank" rel="noopener" class="clickable-link-chip">Official Channel / Rules ↗</a>` : ''}
          <button type="button" class="btn btn-primary reg-open-btn" data-tid="${tr.id}">${esc(t('trn_register_btn'))}</button>
        </article>`;
      }).join('');
      box.querySelectorAll('.reg-open-btn').forEach((b) => { b.onclick = () => openRegWizard(allTrns.find((x) => x.id === b.dataset.tid)); });
    }
    loadMyRegistrations();
  }

  async function loadMyRegistrations() {
    const d = await (await fetch(window.TCG.api('/api/tournaments/my-registrations'), { headers: window.TCG.authHeaders() })).json();
    const list = d.registrations || [];
    const sec = document.getElementById('myRegsSection'), wrap = document.getElementById('myRegsWrap');
    if (!list.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    wrap.innerHTML = list.map((r) => `
      <div style="padding:14px;border-radius:14px;background:var(--bg-card);border:1px solid ${r.status === 'APPROVED' ? 'rgba(16,185,129,0.55)' : 'var(--border)'};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div><strong style="font-size:15px;">${esc(r.squadName)}</strong> <span style="font-size:12px;color:var(--text-secondary);">• ${esc(r.tournamentTitle)}</span></div>
          <span class="status-pill ${r.status === 'APPROVED' ? 'pill-green' : r.status === 'REJECTED' ? 'pill-red' : 'pill-amber'}">${r.status}</span>
        </div>
        <div style="font-size:12.5px;color:var(--text-secondary);margin-top:5px;">${esc(r.note || '')}</div>
        ${r.status === 'APPROVED' ? `
          <div class="official-pass-card">
            <div style="font-size:13px;font-weight:900;color:var(--success);margin-bottom:8px;">${esc(t('trn_approved_pass'))}</div>
            ${r.matchup ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;font-size:12.5px;margin-bottom:10px;">
              ${r.matchup.opponent ? `<div><span style="color:var(--text-muted);">Opponent:</span> <strong>${esc(r.matchup.opponent)}</strong></div>` : ''}
              ${r.matchup.matchTime ? `<div><span style="color:var(--text-muted);">Schedule:</span> <strong>${esc(r.matchup.matchTime)}</strong></div>` : ''}
              ${r.matchup.roomId ? `<div><span style="color:var(--text-muted);">Room ID:</span> <strong>${esc(r.matchup.roomId)}</strong></div>` : ''}
              ${r.matchup.roomPass ? `<div><span style="color:var(--text-muted);">Password:</span> <strong>${esc(r.matchup.roomPass)}</strong></div>` : ''}
            </div>` : ''}
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${(r.officialLinks || []).map((lk) => `<a href="${esc(lk.url)}" ${lk.external ? 'target="_blank" rel="noopener"' : ''} class="btn ${lk.external ? 'btn-gold' : 'btn-primary'} btn-sm">${esc(lk.label)} ${lk.external ? '↗' : '→'}</a>`).join('')}
            </div>
          </div>` : ''}
      </div>`).join('');
  }

  function setRegStep(n) {
    [1, 2, 3].forEach((i) => {
      document.getElementById(`regStep${i}`).style.display = i === n ? 'block' : 'none';
      const pill = document.getElementById(`stepPill${i}`);
      pill.classList.toggle('active', i === n);
      pill.classList.toggle('done', i < n);
    });
  }
  function addPlayerRow(ign = '', gid = '') {
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr auto;gap:8px;';
    row.innerHTML = `<input class="field-input pl-ign" placeholder="Player IGN *" value="${esc(ign)}" /><input class="field-input pl-gid" placeholder="Game ID (Optional)" value="${esc(gid)}" /><button type="button" class="btn btn-ghost btn-sm"><svg class="ui-ico" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
    row.querySelector('button').onclick = () => row.remove();
    document.getElementById('rgPlayersList').appendChild(row);
  }
  function openRegWizard(tr) {
    if (!tr) return;
    regTrn = tr; regLogoB64 = null; regSlipB64 = null;
    document.getElementById('regModalTitle').textContent = tr.title;
    document.getElementById('regModalSub').textContent = `${tr.game} • ${tr.format || '5vs5'} • Fee: ${Number(tr.entryFeeMmk || 0) ? Number(tr.entryFeeMmk).toLocaleString() + ' MMK' : 'FREE'}`;
    document.getElementById('regModalAlert').innerHTML = '';
    document.getElementById('rgSquadName').value = '';
    document.getElementById('rgLeaderName').value = user.name || '';
    document.getElementById('rgTelegram').value = '';
    document.getElementById('rgPhone').value = user.phone || '';
    document.getElementById('rgPlayersList').innerHTML = '';
    addPlayerRow(user.name || '', user.mlbbId || user.pubgId || '');
    const fee = Number(tr.entryFeeMmk || 0);
    const feeBox = document.getElementById('rgFeeBox'), slipArea = document.getElementById('rgFeeSlipArea');
    if (fee > 0) {
      feeBox.innerHTML = `<div style="font-weight:900;margin-bottom:8px;">Entry Fee: ${fee.toLocaleString()} MMK</div><div style="display:flex;gap:8px;"><button type="button" class="btn btn-primary btn-sm" id="rgPayW">TIVO Wallet</button><button type="button" class="btn btn-ghost btn-sm" id="rgPayB">Bank Slip</button></div>`;
      regPayMethod = 'wallet'; slipArea.style.display = 'none';
      document.getElementById('rgBankKey').innerHTML = banks.filter((b) => b.key !== 'visa').map((b) => `<option value="${b.key}">${b.name} (${b.accountNumber})</option>`).join('');
      feeBox.querySelector('#rgPayW').onclick = () => { regPayMethod = 'wallet'; slipArea.style.display = 'none'; };
      feeBox.querySelector('#rgPayB').onclick = () => { regPayMethod = 'bank'; slipArea.style.display = 'block'; };
    } else {
      feeBox.innerHTML = `<strong style="color:var(--success);">Free Entry Tournament (No Fee Required)</strong>`;
      slipArea.style.display = 'none';
    }
    setRegStep(1);
    document.getElementById('trnRegModal').classList.add('open');
  }
  document.getElementById('closeRegModalBtn').onclick = () => document.getElementById('trnRegModal').classList.remove('open');
  document.getElementById('rgAddPlayerBtn').onclick = () => addPlayerRow();
  document.getElementById('rgLogoFile').onchange = async (e) => { if (e.target.files?.[0]) regLogoB64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('rgSlipFile').onchange = async (e) => { if (e.target.files?.[0]) regSlipB64 = await window.TCG.fileToBase64(e.target.files[0]); };
  document.getElementById('rgNext1Btn').onclick = () => {
    if (!rgSquadName.value.trim() || !rgTelegram.value.trim() || !rgPhone.value.trim()) {
      document.getElementById('regModalAlert').innerHTML = '<div class="alert alert-danger">Squad Name, Telegram &amp; Phone are required.</div>'; return;
    }
    document.getElementById('regModalAlert').innerHTML = ''; setRegStep(2);
  };
  document.getElementById('rgPrev2Btn').onclick = () => setRegStep(1);
  document.getElementById('rgNext2Btn').onclick = () => setRegStep(3);
  document.getElementById('rgPrev3Btn').onclick = () => setRegStep(2);
  document.getElementById('rgSubmitBtn').onclick = async () => {
    const players = [...document.querySelectorAll('#rgPlayersList > div')].map((row) => ({ ign: row.querySelector('.pl-ign').value.trim(), gameId: row.querySelector('.pl-gid').value.trim() })).filter((p) => p.ign);
    const d = await (await fetch(window.TCG.api(`/api/tournaments/${regTrn.id}/register`), {
      method: 'POST', headers: window.TCG.authHeaders(),
      body: JSON.stringify({ squadName: rgSquadName.value, leaderName: rgLeaderName.value, leaderTelegram: rgTelegram.value, leaderPhone: rgPhone.value, squadLogoBase64: regLogoB64, players, payMethod: regPayMethod, bankKey: rgBankKey.value, txnId: rgTxnId.value, slipBase64: regSlipB64, agreedRules: rgAgreeRules.checked }),
    })).json();
    if (!d.ok) { document.getElementById('regModalAlert').innerHTML = `<div class="alert alert-danger">${esc(d.error)}</div>`; return; }
    document.getElementById('trnRegModal').classList.remove('open');
    if (window.TIVO_MOTION) window.TIVO_MOTION.clashBurst();
    window.TCG.showToast('ပြိုင်ပွဲဖောင် အောင်မြင်စွာ တင်ပြီးပါပြီ!');
    loadMyRegistrations();
  };

  socket.on('tournaments:updated', loadTournaments);
  socket.on('assets:updated', async () => { if (CAT) await CAT.hydrateOfficialAssets(); loadTournaments(); });
  loadTournaments();
})();
