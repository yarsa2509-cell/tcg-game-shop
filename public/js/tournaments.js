(async function () {
  const uInit = await window.TCG.initShell({ requireAuth: true }); if (!uInit) return;
  const socket = io(window.TCG_API_BASE || undefined);
  const container = document.getElementById('tournamentsContainer');
  const trnAlert = document.getElementById('trnAlert');
  const rulesSheet = document.getElementById('tgRulesSheet');

  let tournaments = [], banks = [], selectedTrn = null, step = 1;
  let form = { squadName: '', squadLogoBase64: '', leaderName: '', leaderTelegram: '', leaderPhone: '', players: [{ ign: '', gameId: '', photoBase64: '' }], bankKey: '', txnId: '', slipBase64: '', agreedRules: false };

  document.getElementById('closeRulesBtn').onclick = () => rulesSheet.classList.remove('open');
  document.getElementById('acceptRulesFromSheetBtn').onclick = () => { form.agreedRules = true; rulesSheet.classList.remove('open'); renderWizard(); };

  function showAlert(msg, type = 'info') {
    trnAlert.innerHTML = `<div class="alert alert-${type}">${window.TCG.escapeHtml(msg)}</div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function loadAll() {
    const d = await (await fetch(window.TCG.api('/api/tournaments'))).json();
    tournaments = d.tournaments || [];
    banks = d.banks || [];
    if (banks.length && !form.bankKey) form.bankKey = banks[0].key;
    if (!tournaments.length) {
      container.innerHTML = '<section class="section-block" style="text-align:center;padding:44px 18px;"><h1 style="font-size:18px;font-weight:900;margin-bottom:8px;">လက်ရှိ ပြိုင်ပွဲကြေညာချက် မရှိသေးပါ</h1><p style="font-size:13px;color:var(--text-secondary);">ပြိုင်ပွဲအသစ် တင်လိုက်သည်နှင့် ဤနေရာတွင် ဖောင်တင်စာရင်းသွင်းနိုင်ပါမည်။</p></section>';
    } else {
      selectedTrn = tournaments.find((x) => x.id === selectedTrn?.id) || tournaments[0];
      renderWizard();
    }
    loadMyRegs();
  }

  function renderWizard() {
    const t = selectedTrn;
    const fee = Number(t.entryFeeMmk || 0);
    const posters = (t.posters && t.posters.length) ? t.posters : ['/assets/images/live-stage-bg.jpg'];
    const activeBank = banks.find((b) => b.key === form.bankKey) || banks[0];

    let stepBody = '';
    if (step === 1) {
      stepBody = `
        <div style="display:grid;gap:12px;">
          <div><label class="field-label">Squad / အသင်းနာမည် *</label><input id="wSqName" class="field-input" value="${window.TCG.escapeHtml(form.squadName)}" placeholder="အသင်းနာမည် ထည့်ပါ" /></div>
          <div>
            <label class="field-label">Squad Logo ပုံတင်ပါ *</label>
            <input type="file" id="wSqLogo" accept="image/*" class="field-input" />
            ${form.squadLogoBase64 ? `<img src="${form.squadLogoBase64}" style="width:60px;height:60px;border-radius:10px;object-fit:cover;margin-top:8px;" />` : ''}
          </div>
          <button type="button" class="btn btn-primary" id="nextStep1">နောက်တစ်ဆင့် (Step 2) →</button>
        </div>`;
    } else if (step === 2) {
      stepBody = `
        <div style="display:grid;gap:12px;">
          <div><label class="field-label">Leader အမည် *</label><input id="wLName" class="field-input" value="${window.TCG.escapeHtml(form.leaderName)}" placeholder="အသင်းခေါင်းဆောင် အမည်" /></div>
          <div><label class="field-label">Leader Telegram Username *</label><input id="wLTg" class="field-input" value="${window.TCG.escapeHtml(form.leaderTelegram)}" placeholder="@username" /></div>
          <div><label class="field-label">Leader ဖုန်းနံပါတ် *</label><input id="wLPhone" class="field-input" value="${window.TCG.escapeHtml(form.leaderPhone)}" placeholder="09-xxxxxxxxx" /></div>
          <div style="display:flex;gap:8px;"><button type="button" class="btn btn-ghost" id="prevStep2">← နောက်သို့</button><button type="button" class="btn btn-primary" id="nextStep2" style="flex:1;">နောက်တစ်ဆင့် (Step 3) →</button></div>
        </div>`;
    } else if (step === 3) {
      stepBody = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:13px;">ကစားသမားများနှင့် ဓာတ်ပုံများ</strong>
          <button type="button" class="btn btn-ghost btn-sm" id="addPlBtn">+ ကစားသမားထပ်ထည့်</button>
        </div>
        ${form.players.map((p, i) => `
          <div class="player-roster-card">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;">
              <div><label class="field-label">Player #${i + 1} IGN *</label><input class="field-input wp-ign" data-i="${i}" value="${window.TCG.escapeHtml(p.ign)}" /></div>
              <div><label class="field-label">Game ID</label><input class="field-input wp-gid" data-i="${i}" value="${window.TCG.escapeHtml(p.gameId)}" /></div>
              <div><label class="field-label">ကစားသမားပုံ *</label><input type="file" accept="image/*" class="field-input wp-ph" data-i="${i}" />${p.photoBase64 ? `<img src="${p.photoBase64}" style="width:42px;height:42px;border-radius:7px;object-fit:cover;margin-top:4px;" />` : ''}</div>
            </div>
          </div>`).join('')}
        <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" class="btn btn-ghost" id="prevStep3">← နောက်သို့</button><button type="button" class="btn btn-primary" id="nextStep3" style="flex:1;">နောက်ဆုံးအဆင့် (ငွေချေ &amp; တင်မည်) →</button></div>`;
    } else {
      stepBody = `
        ${fee > 0 ? `
          <div class="bank-grid">${banks.map((b) => `<button type="button" class="bank-tile ${b.key === form.bankKey ? 'active' : ''} wb-btn" data-k="${b.key}"><div class="logo-frame-bank"><img src="${b.logo}" /></div><div><div class="bank-name">${b.name}</div><div class="bank-meta">${b.accountNumber}</div></div></button>`).join('')}</div>
          ${activeBank ? `<div class="bank-transfer-bar" style="margin-bottom:12px;"><div><strong>${activeBank.name}: ${activeBank.accountNumber}</strong> (${activeBank.accountName}) — ဝင်ကြေး: ${window.TCG.formatMmk(fee)}</div></div>` : ''}
          <div style="display:grid;gap:10px;margin-bottom:12px;">
            <div><label class="field-label">Transaction ID *</label><input id="wTxn" class="field-input" value="${window.TCG.escapeHtml(form.txnId)}" /></div>
            <div><label class="field-label">ငွေလွှဲပြေစာ ဓာတ်ပုံ *</label><input type="file" id="wSlip" accept="image/*" class="field-input" /></div>
          </div>` : '<div class="alert alert-success">ဤပြိုင်ပွဲသည် ဝင်ကြေးအခမဲ့ ဖြစ်ပါသည်။</div>'}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding:12px;background:var(--bg-card);border-radius:10px;border:1px solid var(--border);">
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;">
            <input type="checkbox" id="wAgree" ${form.agreedRules ? 'checked' : ''} style="width:17px;height:17px;" />
            ပြိုင်ပွဲစည်းကမ်းချက်များကို သဘောတူပါသည်
          </label>
          <button type="button" class="btn btn-ghost btn-sm" id="openRulesBtn">ပြိုင်ပွဲစည်းကမ်း ဖတ်ရန်</button>
        </div>
        <div style="display:flex;gap:8px;"><button type="button" class="btn btn-ghost" id="prevStep4">← နောက်သို့</button><button type="button" class="btn btn-primary" id="submitFinalBtn" style="flex:1;">စာရင်းတရားဝင် တင်သွင်းမည်</button></div>`;
    }

    container.innerHTML = `
      <article class="trn-hero-card">
        <div class="trn-gallery">${posters.map((u) => `<img src="${u}" alt="" />`).join('')}${(t.videos || []).map((v) => `<video src="${v}" controls playsinline style="flex:0 0 88%;max-width:560px;max-height:320px;border-radius:11px;"></video>`).join('')}</div>
        <div class="trn-info-bar">
          <div>
            <span class="status-badge status-APPROVED">စာရင်းလက်ခံနေသည်</span>
            <h1 style="font-size:19px;font-weight:900;margin-top:6px;">${window.TCG.escapeHtml(t.title)}</h1>
            <p style="font-size:13px;color:var(--text-secondary);margin-top:6px;white-space:pre-line;">${window.TCG.linkifyText(t.description)}</p>
            <div style="font-size:12px;margin-top:8px;color:#CBD5E1;">${window.TCG.escapeHtml(t.game)} &bull; ${window.TCG.escapeHtml(t.scheduleText)}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end;">
            <div class="trn-prize-pill">ဆုကြေး: ${window.TCG.escapeHtml(t.prizePool)}</div>
            <button type="button" class="btn btn-ghost btn-sm" id="topRulesBtn">ပြိုင်ပွဲစည်းကမ်း ဖတ်ရန်</button>
          </div>
        </div>
      </article>

      <section class="section-block">
        <div class="wizard-steps">
          <div class="wiz-pill ${step === 1 ? 'active' : step > 1 ? 'done' : ''}">၁။ အသင်း</div>
          <div class="wiz-pill ${step === 2 ? 'active' : step > 2 ? 'done' : ''}">၂။ ခေါင်းဆောင်</div>
          <div class="wiz-pill ${step === 3 ? 'active' : step > 3 ? 'done' : ''}">၃။ ကစားသမား</div>
          <div class="wiz-pill ${step === 4 ? 'active' : ''}">၄။ ငွေချေ</div>
        </div>
        ${stepBody}
      </section>`;

    document.getElementById('topRulesBtn').onclick = () => rulesSheet.classList.add('open');

    if (step === 1) {
      document.getElementById('wSqName').oninput = (e) => (form.squadName = e.target.value);
      document.getElementById('wSqLogo').onchange = async (e) => { if (e.target.files?.[0]) { form.squadLogoBase64 = await window.TCG.fileToBase64(e.target.files[0]); renderWizard(); } };
      document.getElementById('nextStep1').onclick = () => {
        if (!form.squadName.trim() || !form.squadLogoBase64) return showAlert('အသင်းနာမည်နှင့် Logo ပုံ အရင်ထည့်ပါ။', 'danger');
        trnAlert.innerHTML = ''; step = 2; renderWizard();
      };
    } else if (step === 2) {
      document.getElementById('wLName').oninput = (e) => (form.leaderName = e.target.value);
      document.getElementById('wLTg').oninput = (e) => (form.leaderTelegram = e.target.value);
      document.getElementById('wLPhone').oninput = (e) => (form.leaderPhone = e.target.value);
      document.getElementById('prevStep2').onclick = () => { step = 1; renderWizard(); };
      document.getElementById('nextStep2').onclick = () => {
        if (!form.leaderTelegram.trim() || form.leaderPhone.trim().length < 7) return showAlert('Leader Telegram နှင့် ဖုန်းနံပါတ် မှန်ကန်စွာ ထည့်ပါ။', 'danger');
        trnAlert.innerHTML = ''; step = 3; renderWizard();
      };
    } else if (step === 3) {
      document.querySelectorAll('.wp-ign').forEach((el) => (el.oninput = () => (form.players[el.dataset.i].ign = el.value)));
      document.querySelectorAll('.wp-gid').forEach((el) => (el.oninput = () => (form.players[el.dataset.i].gameId = el.value)));
      document.querySelectorAll('.wp-ph').forEach((el) => (el.onchange = async (e) => { if (e.target.files?.[0]) { form.players[el.dataset.i].photoBase64 = await window.TCG.fileToBase64(e.target.files[0]); renderWizard(); } }));
      document.getElementById('addPlBtn').onclick = () => { if (form.players.length < 7) { form.players.push({ ign: '', gameId: '', photoBase64: '' }); renderWizard(); } };
      document.getElementById('prevStep3').onclick = () => { step = 2; renderWizard(); };
      document.getElementById('nextStep3').onclick = () => {
        if (form.players.some((p) => !p.ign.trim() || !p.photoBase64)) return showAlert('ကစားသမားတိုင်း၏ IGN နှင့် ဓာတ်ပုံ ထည့်ပါ။', 'danger');
        trnAlert.innerHTML = ''; step = 4; renderWizard();
      };
    } else {
      document.querySelectorAll('.wb-btn').forEach((b) => (b.onclick = () => { form.bankKey = b.dataset.k; renderWizard(); }));
      const tx = document.getElementById('wTxn'); if (tx) tx.oninput = (e) => (form.txnId = e.target.value);
      const sl = document.getElementById('wSlip'); if (sl) sl.onchange = async (e) => { if (e.target.files?.[0]) form.slipBase64 = await window.TCG.fileToBase64(e.target.files[0]); };
      document.getElementById('wAgree').onchange = (e) => (form.agreedRules = e.target.checked);
      document.getElementById('openRulesBtn').onclick = () => rulesSheet.classList.add('open');
      document.getElementById('prevStep4').onclick = () => { step = 3; renderWizard(); };
      document.getElementById('submitFinalBtn').onclick = async () => {
        const u = window.TCG.getUser();
        const r = await (await fetch(window.TCG.api(`/api/tournaments/${t.id}/register`), { method: 'POST', headers: window.TCG.authHeaders(), body: JSON.stringify({ ...form, userId: u.userId }) })).json();
        if (!r.ok) return showAlert(r.error, 'danger');
        showAlert(`စာရင်းသွင်းမှု (${r.registration.id}) အောင်မြင်ပါပြီ! အတည်ပြုချက်နှင့် ပွဲစဉ်အချိန်ကို ဤနေရာတွင် ပြန်လည်ပြသပေးပါမည်။`, 'success');
        step = 1; form = { squadName: '', squadLogoBase64: '', leaderName: '', leaderTelegram: '', leaderPhone: '', players: [{ ign: '', gameId: '', photoBase64: '' }], bankKey: banks[0]?.key || '', txnId: '', slipBase64: '', agreedRules: false };
        loadAll();
      };
    }
  }

  async function loadMyRegs() {
    const u = window.TCG.getUser();
    const d = await (await fetch(window.TCG.api(`/api/tournaments/my-registrations?userId=${encodeURIComponent(u.userId)}`), { headers: window.TCG.authHeaders() })).json();
    const sec = document.getElementById('myRegsSection');
    if (!d.registrations?.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    document.getElementById('myRegsWrap').innerHTML = `<div class="table-scroll"><table><thead><tr><th>Squad</th><th>Status</th><th>ပွဲစဉ်အချိန် / မှတ်ချက်</th></tr></thead><tbody>${d.registrations.map((r) => `<tr><td><strong>${window.TCG.escapeHtml(r.squadName)}</strong></td><td><span class="status-badge status-${r.status}">${r.status}</span></td><td style="font-size:12.5px;">${window.TCG.escapeHtml(r.note)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  socket.on('tournaments:updated', loadAll);
  loadAll();
})();
