(async function () {
  await window.TCG.initShell();
  const socket = io(window.TCG_API_BASE || undefined);
  const container = document.getElementById('tournamentsContainer');
  const trnAlert = document.getElementById('trnAlert');

  let activeTournaments = [];
  let banks = [];
  let selectedTrn = null;
  let squadLogoBase64 = null;
  let slipBase64 = null;
  let selectedBankKey = '';
  let players = [
    { ign: '', gameId: '', role: 'Leader / Captain', photoBase64: '' },
  ];

  function showAlert(msg, type = 'info') {
    trnAlert.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function loadAll() {
    const d = await (await fetch(window.TCG.api('/api/tournaments'))).json();
    activeTournaments = d.tournaments || [];
    banks = d.banks || [];
    if (banks.length && !selectedBankKey) selectedBankKey = banks[0].key;

    if (!activeTournaments.length) {
      container.innerHTML = `
        <section class="section-block" style="text-align:center;padding:48px 20px;">
          <div style="font-size:12px;font-weight:800;letter-spacing:1.6px;color:var(--accent-light);margin-bottom:8px;">TCG OFFICIAL ESPORTS</div>
          <h1 style="font-size:20px;font-weight:900;margin-bottom:10px;">လက်ရှိ ပြိုင်ပွဲအသစ် ကြေညာထားခြင်း မရှိသေးပါ</h1>
          <p style="font-size:13.5px;color:var(--text-secondary);max-width:520px;margin:0 auto 18px;">
            Admin ဘက်မှ တရားဝင် ပြိုင်ပွဲပိုစတာနှင့် ဆုကြေးကြေညာချက် တင်လိုက်သည်နှင့် ဤစာမျက်နှာအောက်တွင် Squad စာရင်းပေးသွင်းရန် ဖောင် အလိုအလျောက် ပေါ်လာပါမည်။
          </p>
          <a href="/profile.html" class="btn btn-primary btn-sm">Profile တွင် Tournament Notification ဖွင့်ထားမည်</a>
        </section>`;
    } else {
      selectedTrn = activeTournaments.find((x) => x.id === selectedTrn?.id) || activeTournaments[0];
      renderActiveTournaments();
    }
    loadMyRegistrations();
  }

  function renderPlayersInputs() {
    const wrap = document.getElementById('playersRosterWrap');
    if (!wrap) return;
    wrap.innerHTML = players
      .map(
        (p, idx) => `
      <div class="player-roster-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:12.5px;color:var(--accent-light);">Player #${idx + 1} ${idx === 0 ? '(Team Leader)' : ''}</strong>
          ${idx > 0 ? `<button type="button" class="btn btn-ghost btn-sm rm-player" data-idx="${idx}">Remove</button>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;">
          <div>
            <label class="field-label">In-Game Name (IGN) *</label>
            <input class="field-input p-ign" data-idx="${idx}" value="${window.TCG.escapeHtml(p.ign)}" placeholder="Player IGN" />
          </div>
          <div>
            <label class="field-label">Game ID (Server)</label>
            <input class="field-input p-gid" data-idx="${idx}" value="${window.TCG.escapeHtml(p.gameId)}" placeholder="12345678 (1234)" />
          </div>
          <div>
            <label class="field-label">ကစားသမားဓာတ်ပုံ (Official Photo) *</label>
            <input type="file" accept="image/*" class="field-input p-photo" data-idx="${idx}" />
            ${p.photoBase64 ? `<img src="${p.photoBase64}" style="width:46px;height:46px;border-radius:8px;object-fit:cover;margin-top:6px;border:1px solid var(--border-strong);" />` : ''}
          </div>
        </div>
      </div>`
      )
      .join('');

    wrap.querySelectorAll('.p-ign').forEach((el) => (el.oninput = () => (players[el.dataset.idx].ign = el.value)));
    wrap.querySelectorAll('.p-gid').forEach((el) => (el.oninput = () => (players[el.dataset.idx].gameId = el.value)));
    wrap.querySelectorAll('.p-photo').forEach((el) => {
      el.onchange = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        players[el.dataset.idx].photoBase64 = await window.TCG.fileToBase64(f);
        renderPlayersInputs();
      };
    });
    wrap.querySelectorAll('.rm-player').forEach((btn) => {
      btn.onclick = () => { players.splice(Number(btn.dataset.idx), 1); renderPlayersInputs(); };
    });
  }

  function renderActiveTournaments() {
    const t = selectedTrn;
    const entryFee = Number(t.entryFeeMmk || 0);
    const activeBank = banks.find((b) => b.key === selectedBankKey) || banks[0];

    container.innerHTML = `
      ${
        activeTournaments.length > 1
          ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
              ${activeTournaments
                .map(
                  (x) => `<button type="button" class="btn ${x.id === t.id ? 'btn-primary' : 'btn-ghost'} btn-sm trn-pick" data-id="${x.id}">${window.TCG.escapeHtml(x.title)}</button>`
                )
                .join('')}
            </div>`
          : ''
      }

      <!-- Official Tournament Poster & Prize Announcement -->
      <article class="trn-hero-card">
        <img class="trn-poster" src="${t.posterUrl}" alt="${window.TCG.escapeHtml(t.title)}" />
        <div class="trn-info-bar">
          <div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
              <span class="status-badge status-APPROVED">REGISTRATION OPEN</span>
              <span style="font-size:12px;font-weight:800;color:var(--accent-light);">${window.TCG.escapeHtml(t.game)} &bull; ${window.TCG.escapeHtml(t.format)}</span>
            </div>
            <h1 style="font-size:21px;font-weight:900;">${window.TCG.escapeHtml(t.title)}</h1>
            <p style="font-size:13px;color:var(--text-secondary);margin-top:6px;">${window.TCG.escapeHtml(t.description || 'Official TCG Esports Championship')}</p>
            <div style="font-size:12.5px;color:#CBD5E1;margin-top:8px;">
              <strong>Schedule:</strong> ${window.TCG.escapeHtml(t.scheduleText)} &nbsp;|&nbsp;
              <strong>Entry Fee:</strong> ${entryFee > 0 ? window.TCG.formatMmk(entryFee) : 'FREE ENTRY'}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end;">
            <div class="trn-prize-pill">PRIZE POOL: ${window.TCG.escapeHtml(t.prizePool)}</div>
            <button type="button" class="btn btn-ghost btn-sm" id="shareTrnBtn">Share Tournament</button>
          </div>
        </div>
      </article>

      <!-- Step-by-Step Squad Registration Form (Only shown underneath active tournament!) -->
      <section class="section-block">
        <div class="section-head">
          <h2 class="section-label"><span class="step-num">STEP 1.</span> SQUAD &amp; LEADER INFORMATION</h2>
          <span style="font-size:11.5px;color:#6EE7B7;font-weight:700;">တရားဝင် Poster &amp; Live Broadcast တွင် ဖော်ပြပေးပါမည်</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-bottom:14px;">
          <div>
            <label class="field-label">Squad / Team Name (SQ နာမည်) *</label>
            <input id="regSquadName" class="field-input" placeholder="ဥပမာ - YANGON ALPHA" />
          </div>
          <div>
            <label class="field-label">Squad Logo Upload *</label>
            <input type="file" id="regSquadLogo" accept="image/*" class="field-input" />
            <img id="regSquadLogoPrev" style="width:52px;height:52px;border-radius:10px;object-fit:cover;margin-top:6px;display:none;border:1px solid var(--border-strong);" />
          </div>
          <div>
            <label class="field-label">Leader Name *</label>
            <input id="regLeaderName" class="field-input" placeholder="Team Leader အမည်" />
          </div>
          <div>
            <label class="field-label">Leader Telegram Username (@username) *</label>
            <input id="regLeaderTg" class="field-input" placeholder="@leader_username" />
          </div>
          <div>
            <label class="field-label">Leader Phone Number *</label>
            <input id="regLeaderPhone" class="field-input" placeholder="09-xxxxxxxxx" />
          </div>
        </div>

        <div class="section-head" style="margin-top:18px;">
          <h2 class="section-label"><span class="step-num">STEP 2.</span> PLAYER ROSTER &amp; OFFICIAL PHOTOS (ကစားသမားပုံများ)</h2>
          <button type="button" class="btn btn-ghost btn-sm" id="addPlayerBtn">+ ကစားသမား ထပ်ထည့်မည်</button>
        </div>
        <div id="playersRosterWrap"></div>

        ${
          entryFee > 0
            ? `
          <div class="section-head" style="margin-top:18px;">
            <h2 class="section-label"><span class="step-num">STEP 3.</span> ENTRY FEE PAYMENT (${window.TCG.formatMmk(entryFee)})</h2>
          </div>
          <div class="bank-grid">
            ${banks
              .map(
                (b) => `<button type="button" class="bank-tile ${b.key === selectedBankKey ? 'active' : ''} reg-bank-btn" data-bank="${b.key}">
                  <div class="logo-frame-bank"><img src="${b.logo}" alt="${b.name}" /></div>
                  <div><div class="bank-name">${b.name}</div><div class="bank-meta">${window.TCG.escapeHtml(b.accountNumber)}</div></div>
                </button>`
              )
              .join('')}
          </div>
          ${
            activeBank
              ? `<div class="bank-transfer-bar" style="margin-bottom:14px;">
                  <div>
                    <div style="font-size:11px;color:var(--text-secondary);">ဝင်ကြေးလွှဲရန် ${activeBank.name} အကောင့်</div>
                    <div style="font-size:17px;font-weight:900;">${window.TCG.escapeHtml(activeBank.accountNumber)} (${window.TCG.escapeHtml(activeBank.accountName)})</div>
                  </div>
                </div>`
              : ''
          }
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:14px;">
            <div>
              <label class="field-label">Transaction ID / Reference No. *</label>
              <input id="regTxnId" class="field-input" placeholder="ငွေလွှဲပြေစာ Transaction ID" />
            </div>
            <div>
              <label class="field-label">Entry Fee Payment Slip Screenshot *</label>
              <input type="file" id="regSlipFile" accept="image/*" class="field-input" />
            </div>
          </div>`
            : ''
        }

        <!-- Official Publication Notice & Game Rules -->
        <div class="section-head" style="margin-top:18px;">
          <h2 class="section-label"><span class="step-num">${entryFee > 0 ? 'STEP 4.' : 'STEP 3.'}</span> OFFICIAL RULES &amp; AGREEMENT (ပြိုင်ပွဲစည်းကမ်းချက်များ)</h2>
        </div>
        <div class="rules-box">
          <ul>
            <li><strong>တရားဝင် ထုတ်လွှင့်ဖော်ပြခြင်း:</strong> ယခုဖောင်တွင် တင်သွင်းသော Squad Logo၊ Squad နာမည်နှင့် ကစားသမားဓာတ်ပုံများကို TCG Official Tournament Poster၊ Bracket နှင့် Live Broadcast များတွင် တရားဝင် ဖော်ပြတင်ပေးသွားမည် ဖြစ်ပါသည်။</li>
            <li><strong>၁၀ မိနစ် နောက်ကျပါက အော်တို Lose စည်းကမ်း:</strong> ပြိုင်ပွဲသတ်မှတ်ချိန်ထက် <strong>၁၀ မိနစ်ကျော် နောက်ကျသောအသင်းသည် အလိုအလျောက် ရှုံးနိမ့် (Auto Lose)</strong> ဖြစ်မည်ဖြစ်ပြီး တစ်ဖက်အသင်းအား အလိုအလျောက် အနိုင်ပေးမည်ဖြစ်ပါသည်။</li>
            <li><strong>တရားမျှတစွာ ယှဉ်ပြိုင်ခြင်း:</strong> Cheat, Maphack, Script, Third-party Plugin နှင့် Bug Abuse လုံးဝအသုံးမပြုရ။ စစ်ဆေးတွေ့ရှိပါက ပြိုင်ပွဲမှ ချက်ချင်းထုတ်ပယ် (Disqualify) မည်ဖြစ်သည်။</li>
            <li><strong>စာရင်းသွင်းထားသော ID ဖြင့်သာ ကစားခြင်း:</strong> ဖောင်တင်ထားသော Game ID အတိုင်းသာ ဝင်ရောက်ယှဉ်ပြိုင်ရမည်ဖြစ်ပြီး ဆဲဆိုရိုင်းစိုင်းမှု (Toxic / All-Chat Abuse) ပြုလုပ်ခွင့်မရှိပါ။ Admin ဒိုင်အဖွဲ့၏ ဆုံးဖြတ်ချက်သည် အတည်ဖြစ်သည်။</li>
          </ul>
          <label style="display:flex;align-items:flex-start;gap:10px;margin-top:12px;cursor:pointer;font-size:13px;font-weight:700;color:#FEF08A;">
            <input type="checkbox" id="regAgreeRules" style="margin-top:3px;width:18px;height:18px;" />
            <span>အထက်ပါ စည်းကမ်းချက်များ (၁၀ မိနစ်နောက်ကျပါက Auto Lose နှင့် Squad Logo/ကစားသမားပုံများ တရားဝင်ဖော်ပြခြင်း) ကို အပြည့်အစုံ ဖတ်ရှုသဘောတူပါသည်။</span>
          </label>
        </div>

        <button type="button" class="btn btn-primary" id="submitRegBtn" style="width:100%;padding:14px;font-size:14.5px;">
          ပြိုင်ပွဲစာရင်း တရားဝင်တင်သွင်းမည် (SUBMIT REGISTRATION)
        </button>
      </section>
    `;

    container.querySelectorAll('.trn-pick').forEach((b) => {
      b.onclick = () => { selectedTrn = activeTournaments.find((x) => x.id === b.dataset.id); renderActiveTournaments(); };
    });
    container.querySelectorAll('.reg-bank-btn').forEach((b) => {
      b.onclick = () => { selectedBankKey = b.dataset.bank; renderActiveTournaments(); };
    });

    document.getElementById('shareTrnBtn').onclick = () => {
      window.TCG.openShareSheet({ title: `${t.title} — Prize: ${t.prizePool}`, text: `TCG Esports Tournament (${t.game}) စာရင်းပေးသွင်းရန်`, url: location.href });
    };

    document.getElementById('regSquadLogo').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      squadLogoBase64 = await window.TCG.fileToBase64(f);
      const prev = document.getElementById('regSquadLogoPrev');
      prev.src = squadLogoBase64;
      prev.style.display = 'block';
    };

    const slipIn = document.getElementById('regSlipFile');
    if (slipIn) {
      slipIn.onchange = async (e) => {
        if (e.target.files?.[0]) slipBase64 = await window.TCG.fileToBase64(e.target.files[0]);
      };
    }

    document.getElementById('addPlayerBtn').onclick = () => {
      if (players.length >= 7) return alert('အများဆုံး ကစားသမား ၇ ဦးအထိသာ ထည့်နိုင်ပါသည်။');
      players.push({ ign: '', gameId: '', role: 'Player', photoBase64: '' });
      renderPlayersInputs();
    };
    renderPlayersInputs();

    document.getElementById('submitRegBtn').onclick = async () => {
      const btn = document.getElementById('submitRegBtn');
      btn.disabled = true;
      btn.textContent = 'SUBMITTING TO ADMIN...';
      try {
        const u = window.TCG.getUser();
        const res = await (await fetch(window.TCG.api(`/api/tournaments/${t.id}/register`), {
          method: 'POST',
          headers: window.TCG.authHeaders(),
          body: JSON.stringify({
            userId: u.userId,
            squadName: document.getElementById('regSquadName').value,
            squadLogoBase64,
            leaderName: document.getElementById('regLeaderName').value,
            leaderTelegram: document.getElementById('regLeaderTg').value,
            leaderPhone: document.getElementById('regLeaderPhone').value,
            players,
            bankKey: selectedBankKey,
            txnId: document.getElementById('regTxnId')?.value || '',
            slipBase64,
            agreedRules: document.getElementById('regAgreeRules').checked,
          }),
        })).json();
        if (!res.ok) {
          showAlert(res.error, 'danger');
        } else {
          showAlert(`Squad "${res.registration.squadName}" (${res.registration.id}) ကို Admin ထံ အသေးစိတ် ပေးပို့စာရင်းသွင်းပြီးပါပြီ။`, 'success');
          squadLogoBase64 = null;
          slipBase64 = null;
          players = [{ ign: '', gameId: '', role: 'Leader', photoBase64: '' }];
          loadAll();
        }
      } catch (_) {
        showAlert('Server error', 'danger');
      } finally {
        btn.disabled = false;
        btn.textContent = 'ပြိုင်ပွဲစာရင်း တရားဝင်တင်သွင်းမည် (SUBMIT REGISTRATION)';
      }
    };
  }

  async function loadMyRegistrations() {
    const u = window.TCG.getUser();
    const d = await (await fetch(window.TCG.api(`/api/tournaments/my-registrations?userId=${encodeURIComponent(u.userId)}`), { headers: window.TCG.authHeaders() })).json();
    const sec = document.getElementById('myRegsSection');
    if (!d.registrations?.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    document.getElementById('myRegsWrap').innerHTML = `
      <div class="table-scroll"><table>
        <thead><tr><th>Reg ID</th><th>Tournament</th><th>Squad</th><th>Telegram</th><th>Status</th><th>Admin Note</th></tr></thead>
        <tbody>${d.registrations
          .map(
            (r) => `<tr>
            <td><strong>${r.id}</strong></td>
            <td>${window.TCG.escapeHtml(r.tournamentTitle)}</td>
            <td style="display:flex;align-items:center;gap:8px;"><img src="${r.squadLogoUrl}" style="width:28px;height:28px;border-radius:6px;object-fit:cover;" /><strong>${window.TCG.escapeHtml(r.squadName)}</strong></td>
            <td>${window.TCG.escapeHtml(r.leaderTelegram)}</td>
            <td><span class="status-badge status-${r.status}">${r.status.replace('_', ' ')}</span></td>
            <td style="font-size:12px;color:var(--text-secondary);">${window.TCG.escapeHtml(r.adminNote)}</td>
          </tr>`
          )
          .join('')}</tbody>
      </table></div>`;
  }

  socket.on('tournaments:updated', loadAll);
  loadAll();
})();
