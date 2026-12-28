(function () {
  'use strict';
  let memPin = '', data = null, activeTab = 'alerts';
  const origFetch = window.fetch.bind(window);

  // Volatile RAM-only PIN capture (ZERO localStorage/sessionStorage auto-login!)
  window.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : (input?.url || '');
    const res = await origFetch(input, init);
    if (urlStr.includes('/api/admin/login') && res.ok) {
      try {
        const j = await res.clone().json();
        if (j?.ok && init?.body) {
          const p = JSON.parse(String(init.body));
          if (p.pin) { memPin = String(p.pin); document.getElementById('v47AdmLauncher')?.classList.add('show'); loadAdminState(false); }
        }
      } catch (_) {}
    }
    return res;
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('#admLockTopBtn, #admLockSideBtn')) {
      memPin = '';
      document.getElementById('v47AdmLauncher')?.classList.remove('show');
      document.getElementById('v47AdmOv')?.classList.remove('open');
    }
  });

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const hdr = () => ({ 'Content-Type': 'application/json', 'x-admin-pin': memPin });
  const COUNTRIES = ['MM', 'TH', 'CN', 'US', 'SG', 'MY', 'VN', 'ID', 'JP', 'KR', 'IN', 'GB', 'RU'];
  const admToast = (msg, ok = true) => { document.querySelector('.v47-toast')?.remove(); const d = document.createElement('div'); d.className = 'v47-toast'; d.style.borderColor = ok ? '#10B981' : '#F43F5E'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); };

  async function loadAdminState(render = true) {
    if (!memPin) return;
    try {
      const d = await (await origFetch('/api/v47/admin/state', { headers: hdr(), cache: 'no-store' })).json();
      if (d.ok) {
        data = d;
        const unread = (d.state.adminAlerts || []).filter((a) => !a.read).length;
        const bEl = document.getElementById('v47AdmUnread');
        if (bEl) { bEl.textContent = String(unread); bEl.style.display = unread > 0 ? 'inline-block' : 'none'; }
        if (render) renderTab();
      }
    } catch (_) {}
  }

  function mountShell() {
    document.getElementById('v46AdmLauncher')?.remove();
    document.getElementById('v46AdmOv')?.remove();
    if (document.getElementById('v47AdmLauncher')) return;

    const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'v47AdmLauncher'; btn.className = 'v47-adm-launcher';
    btn.innerHTML = '<span>v47 Command Center</span><span id="v47AdmUnread" class="v47-adm-badge" style="display:none;">0</span>';
    btn.onclick = () => { document.getElementById('v47AdmOv').classList.add('open'); loadAdminState(true); };
    document.body.appendChild(btn);

    const ov = document.createElement('div'); ov.id = 'v47AdmOv'; ov.className = 'v47-adm-ov';
    ov.innerHTML = `<div class="v47-adm-shell">
      <div class="v47-adm-head">
        <div><strong style="font-size:16px;">TIVO v47 Master Command Center</strong><div style="font-size:11.5px;color:#94A3B8;">Alerts &amp; Suspicious Slips • Google Ads • Geo Block • Blue Mark • Gifts &amp; Cashout • Reports &amp; Appeals • 12-Season UI</div></div>
        <div style="display:flex;gap:8px;"><button type="button" id="v47ARef" class="v47-btn v47-btn-sm">Refresh</button><button type="button" id="v47ACls" class="v47-btn v47-btn-sm">ပိတ်မည်</button></div>
      </div>
      <div class="v47-adm-tabs">
        <button type="button" class="v47-btn v47-btn-sm v47-btn-primary" data-at="alerts">သတိပေးချက် &amp; မသင်္ကာစလစ်</button>
        <button type="button" class="v47-btn v47-btn-sm" data-at="reports">တိုင်ကြားမှု &amp; အယူခံ</button>
        <button type="button" class="v47-btn v47-btn-sm" data-at="bluemark">Blue Mark (Free/Paid/ဖြုတ်)</button>
        <button type="button" class="v47-btn v47-btn-sm" data-at="gifts">Gifts / AI Voice / ငွေထုတ်</button>
        <button type="button" class="v47-btn v47-btn-sm" data-at="ads">ကြော်ငြာ (Google Ads)</button>
        <button type="button" class="v47-btn v47-btn-sm" data-at="geo">နိုင်ငံ/ဒေသ ဘန်း</button>
        <button type="button" class="v47-btn v47-btn-sm" data-at="theme">၁၂ ရာသီ/ပွဲတော် UI</button>
      </div>
      <div id="v47ABody" class="v47-adm-body">Loading...</div>
    </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#v47ACls').onclick = () => ov.classList.remove('open');
    ov.querySelector('#v47ARef').onclick = () => loadAdminState(true);
    ov.querySelectorAll('[data-at]').forEach((b) => {
      b.onclick = () => { activeTab = b.dataset.at; ov.querySelectorAll('[data-at]').forEach((x) => x.classList.toggle('v47-btn-primary', x === b)); renderTab(); };
    });

    if (typeof io === 'function') {
      try {
        const s = io();
        s.on('admin:v47-alert', (al) => {
          if (!memPin) return;
          admToast(`ADMIN ALERT: ${al.title}`, al.severity !== 'danger');
          loadAdminState(document.getElementById('v47AdmOv')?.classList.contains('open'));
        });
      } catch (_) {}
    }
  }

  function renderTab() {
    const body = document.getElementById('v47ABody'); if (!body || !data) return;
    const st = data.state;

    if (activeTab === 'alerts') {
      const alerts = st.adminAlerts || [], sus = data.suspiciousSlips || [];
      body.innerHTML = `<div class="v47-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="color:#FDA4AF;">မသင်္ကာဖွယ် စလစ်စစ်ဆေးချက် (${sus.length})</strong></div>
        ${sus.length ? sus.map((x) => `<div style="padding:9px;margin-bottom:6px;border-radius:10px;background:#070C18;border:1px solid rgba(244,63,94,0.45);font-size:12px;">
          <strong>[${esc(x.source)}] ${esc(x.userName)} — ${Number(x.amountMmk).toLocaleString()} MMK</strong>
          <div style="color:#FDA4AF;margin-top:2px;">Flags: ${esc(x.reasons.join(' • '))}</div>
          <div style="color:#94A3B8;">${esc(x.bankName)} • TX: ${esc(x.txId)} • Status: ${esc(x.status)} ${x.slipUrl ? `<a href="${esc(x.slipUrl)}" target="_blank" style="color:#38BDF8;">[Slip]</a>` : ''}</div>
        </div>`).join('') : '<div style="color:#6EE7B7;font-size:12.5px;">မသင်္ကာဖွယ် စလစ် မတွေ့ပါ။</div>'}
      </div>
      <div class="v47-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong>Real-Time Admin သတိပေးချက်များ (${alerts.length})</strong><button type="button" id="v47ReadAll" class="v47-btn v47-btn-sm">အားလုံးဖတ်ပြီးမှတ်</button></div>
        ${alerts.slice(0, 40).map((a) => `<div style="padding:8px;margin-bottom:5px;border-radius:9px;background:#070C18;border-left:4px solid ${a.severity === 'danger' ? '#F43F5E' : a.severity === 'warn' ? '#FACC15' : '#38BDF8'};font-size:12px;"><strong>${esc(a.title)}</strong> ${!a.read ? '<span class="v47-pill v47-pill-red">NEW</span>' : ''}<div style="color:#94A3B8;margin-top:2px;">${esc(a.detail)}</div></div>`).join('') || '<div style="color:#94A3B8;">သတိပေးချက် မရှိသေးပါ။</div>'}
      </div>`;
      body.querySelector('#v47ReadAll').onclick = async () => { await origFetch('/api/v47/admin/alerts/read-all', { method: 'POST', headers: hdr() }); loadAdminState(true); };

    } else if (activeTab === 'reports') {
      const reps = st.reports || [], apls = st.appeals || [];
      body.innerHTML = `<div class="v47-card"><strong>တိုင်ကြားမှုများ — တိုင်သူနှင့် တိုင်ခံရသူ အသေးစိတ် (${reps.length})</strong>
        <div style="margin-top:8px;">${reps.length ? reps.map((r) => `<div style="padding:10px;margin-bottom:8px;border-radius:11px;background:#070C18;border:1px solid rgba(244,63,94,0.4);font-size:12px;">
          <div><strong>[${esc(r.category)}]</strong> • Status: <strong>${esc(r.status)}</strong> ${r.adminAction ? '(' + esc(r.adminAction) + ')' : ''}</div>
          <div style="color:#38BDF8;margin-top:3px;">တိုင်ကြားသူ: <strong>${esc(r.reporterName)}</strong> (${esc(r.reporterId)}) → တိုင်ခံရသူ: <strong style="color:#FDA4AF;">${esc(r.targetName)}</strong> (${esc(r.targetId || 'N/A')})</div>
          <div style="color:#FDE047;margin:4px 0;">"${esc(r.customText)}"</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
            <button type="button" class="v47-btn v47-btn-sm v47-btn-danger rep-act" data-id="${esc(r.id)}" data-a="ban_target">တိုင်ခံရသူ Ban &amp; ပိတ်</button>
            <button type="button" class="v47-btn v47-btn-sm rep-act" data-id="${esc(r.id)}" data-a="stop_live">Live ချက်ချင်းရပ်</button>
            <button type="button" class="v47-btn v47-btn-sm rep-act" data-id="${esc(r.id)}" data-a="dismiss">ပယ်ဖျက်</button>
          </div>
        </div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">တိုင်ကြားမှု မရှိသေးပါ။</div>'}</div>
      </div>
      <div class="v47-card"><strong>အကောင့်ပိတ်ခံရသူများ၏ အယူခံစာများ (${apls.length})</strong>
        <div style="margin-top:8px;">${apls.length ? apls.map((a) => `<div style="padding:10px;margin-bottom:8px;border-radius:11px;background:#070C18;border:1px solid rgba(250,204,21,0.35);font-size:12px;">
          <strong>${esc(a.accountId)} (${esc(a.name)})</strong> • ${esc(a.contact)} • <strong>${esc(a.status)}</strong>
          <div style="color:#E2E8F0;margin:4px 0;">${esc(a.message)}</div>
          ${a.status === 'PENDING' ? `<div style="display:flex;gap:6px;"><button type="button" class="v47-btn v47-btn-sm v47-btn-success apl-dec" data-id="${esc(a.id)}" data-ok="1">အယူခံလက်ခံ (Unban)</button><button type="button" class="v47-btn v47-btn-sm v47-btn-danger apl-dec" data-id="${esc(a.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}
        </div>`).join('') : '<div style="color:#94A3B8;font-size:12.5px;">အယူခံစာ မရှိသေးပါ။</div>'}</div>
      </div>`;
      body.querySelectorAll('.rep-act').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v47/admin/reports/${encodeURIComponent(b.dataset.id)}/action`, { method: 'POST', headers: hdr(), body: JSON.stringify({ action: b.dataset.a }) }); admToast('အရေးယူပြီးပါပြီ'); loadAdminState(true); }; });
      body.querySelectorAll('.apl-dec').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v47/admin/appeals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('အယူခံ ဆုံးဖြတ်ပြီးပါပြီ'); loadAdminState(true); }; });

    } else if (activeTab === 'bluemark') {
      const cfg = st.blueMarkConfig || {}, q = st.blueMarkQueue || [];
      body.innerHTML = `<div class="v47-card"><strong>Blue Mark ဈေးနှုန်း &amp; အခမဲ့ စည်းကမ်း</strong>
        <div class="v47-grid-2" style="margin-top:8px;">
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="bmFree" ${cfg.allowFreeApplication !== false ? 'checked' : ''}/> အခမဲ့ လျှောက်ထားခွင့် ဖွင့်မည်</label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="bmPaid" ${cfg.allowPaidApplication !== false ? 'checked' : ''}/> ဝယ်ယူမှုစနစ် ဖွင့်မည်</label>
          <div><label class="v47-lbl" style="margin-top:0;">Blue Mark ဈေးနှုန်း (MMK)</label><input id="bmPrice" type="number" class="v47-input" value="${Number(cfg.paidPriceMmk || 15000)}"/></div>
          <div style="display:flex;align-items:flex-end;"><button type="button" id="bmCfgSave" class="v47-btn v47-btn-primary v47-btn-sm">သိမ်းမည်</button></div>
        </div>
      </div>
      <div class="v47-card"><strong>Admin တိုက်ရိုက် Free Blue Mark ပေးမည် / ပြန်ဖြုတ်မည်</strong>
        <div class="v47-grid-2" style="margin-top:8px;">
          <input id="bmDirId" class="v47-input" placeholder="TV-XXXXXX သို့ ST-XXXXXX"/>
          <input id="bmDirReason" class="v47-input" placeholder="အကြောင်းအရင်း (Optional)"/>
        </div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button type="button" id="bmGrantBtn" class="v47-btn v47-btn-success v47-btn-sm">အခမဲ့ Blue Mark ပေးမည်</button>
          <button type="button" id="bmRevokeBtn" class="v47-btn v47-btn-danger v47-btn-sm">Blue Mark ပြန်ဖြုတ်မည်</button>
        </div>
      </div>
      <div class="v47-card"><strong>Blue Mark လျှောက်လွှာတန်း (${q.length})</strong>
        <div style="margin-top:8px;">${q.length ? q.map((a) => `<div style="padding:10px;margin-bottom:7px;border-radius:10px;background:#070C18;font-size:12px;">
          <strong>${esc(a.channelName)} (@${esc(a.handle)}) • ${esc(a.planType)} • RISK ${esc(a.riskLevel)}(${a.riskScore}) • ${esc(a.status)}</strong>
          <div style="color:#94A3B8;margin:3px 0;">${esc(a.socialProofUrl)} • PIN Lock: ${a.securityPinSet ? 'YES' : 'NO'}</div>
          <div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="v47-btn v47-btn-sm v47-btn-success bm-d" data-id="${esc(a.id)}" data-d="APPROVED_BLUE">Blue Mark ပေး</button><button type="button" class="v47-btn v47-btn-sm v47-btn-primary bm-d" data-id="${esc(a.id)}" data-d="APPROVED_CREATOR">Creator Tick</button><button type="button" class="v47-btn v47-btn-sm v47-btn-danger bm-d" data-id="${esc(a.id)}" data-d="REJECTED">ပယ်ချ</button></div>
        </div>`).join('') : '<div style="color:#94A3B8;">လျှောက်လွှာ မရှိသေးပါ။</div>'}</div>
      </div>`;
      body.querySelector('#bmCfgSave').onclick = async () => { await origFetch('/api/v47/admin/bluemark/config', { method: 'POST', headers: hdr(), body: JSON.stringify({ allowFreeApplication: body.querySelector('#bmFree').checked, allowPaidApplication: body.querySelector('#bmPaid').checked, paidPriceMmk: Number(body.querySelector('#bmPrice').value || 15000) }) }); admToast('Blue Mark Config သိမ်းပြီး'); loadAdminState(true); };
      const doDirect = async (grant) => { const d = await (await origFetch('/api/v47/admin/bluemark/direct', { method: 'POST', headers: hdr(), body: JSON.stringify({ targetId: body.querySelector('#bmDirId').value.trim(), grant, reason: body.querySelector('#bmDirReason').value.trim() }) })).json(); admToast(d.ok ? (grant ? 'Free Blue Mark ပေးပြီးပါပြီ' : 'Blue Mark ဖြုတ်ပြီးပါပြီ') : (d.error || 'Error'), d.ok); loadAdminState(true); };
      body.querySelector('#bmGrantBtn').onclick = () => doDirect(true);
      body.querySelector('#bmRevokeBtn').onclick = () => doDirect(false);
      body.querySelectorAll('.bm-d').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v47/admin/bluemark/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ decision: b.dataset.d }) }); admToast('Updated'); loadAdminState(true); }; });

    } else if (activeTab === 'gifts') {
      const wr = st.withdrawalRules || {}, av = st.aiVoiceConfig || {}, wds = st.withdrawals || [], gords = st.giftOrders || [], cat = st.giftCatalog || [];
      body.innerHTML = `<div class="v47-card"><strong>Creator ငွေထုတ်ယူမှု ကန့်သတ်ချက်များ (Limits &amp; Fee)</strong>
        <div class="v47-grid-2" style="margin-top:8px;">
          <div><label class="v47-lbl" style="margin-top:0;">အနည်းဆုံး ထုတ်ယူငွေ (MMK)</label><input id="wdMin" type="number" class="v47-input" value="${Number(wr.minMmk || 10000)}"/></div>
          <div><label class="v47-lbl" style="margin-top:0;">တစ်နေ့ အများဆုံး (MMK)</label><input id="wdMax" type="number" class="v47-input" value="${Number(wr.maxDailyMmk || 500000)}"/></div>
          <div><label class="v47-lbl" style="margin-top:0;">Platform ဝန်ဆောင်ခ (%)</label><input id="wdFee" type="number" class="v47-input" value="${Number(wr.feePercent ?? 5)}"/></div>
          <div style="display:flex;align-items:flex-end;"><button type="button" id="wdRuleSave" class="v47-btn v47-btn-primary v47-btn-sm">Limits သိမ်းမည်</button></div>
        </div>
      </div>
      <div class="v47-card"><strong>လက်ဆောင် စက္ကန့်ကြာချိန် (Duration Sec) &amp; AI Voice TTS</strong>
        <div style="display:flex;gap:12px;flex-wrap:wrap;margin:8px 0;font-size:12.5px;">
          <label><input type="checkbox" id="avEn" ${av.enabled !== false ? 'checked' : ''}/> AI Voice ဖတ်ပြစနစ် ဖွင့်မည်</label>
          <label>Speed: <input id="avRate" type="number" step="0.1" min="0.6" max="1.5" value="${av.rate || 1}" style="width:60px;" class="v47-input"/></label>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">${cat.map((g, i) => `<div style="display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:6px;align-items:center;font-size:12px;"><span>${esc(g.labelMy || g.name)}</span><input class="v47-input g-pr" data-i="${i}" type="number" value="${g.priceMmk}"/><input class="v47-input g-du" data-i="${i}" type="number" value="${g.durationSec || 6}"/></div>`).join('')}</div>
        <button type="button" id="gCfgSave" class="v47-btn v47-btn-success v47-btn-sm" style="margin-top:8px;">Gift Duration &amp; AI Voice သိမ်း</button>
      </div>
      <div class="v47-card"><strong>Creator ဘဏ်ငွေထုတ် တောင်းဆိုမှုများ (${wds.length})</strong>
        ${wds.slice(0, 20).map((w) => `<div style="padding:9px;margin-top:6px;border-radius:10px;background:#070C18;font-size:12px;"><strong>${esc(w.channelName)} (${esc(w.studioId)}) • ${Number(w.netMmk).toLocaleString()} MMK</strong> • ${esc(w.status)}<div style="color:#94A3B8;">${esc(w.bankName || w.mode)} ${esc(w.accountNumber || '')} (${esc(w.accountName || '')})</div>${w.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="v47-btn v47-btn-sm v47-btn-success wd-dec" data-id="${esc(w.id)}" data-ok="1">လွှဲပြီး (Approve)</button><button type="button" class="v47-btn v47-btn-sm v47-btn-danger wd-dec" data-id="${esc(w.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">ငွေထုတ်တောင်းဆိုမှု မရှိသေးပါ။</div>'}
      </div>
      <div class="v47-card"><strong>ဘဏ်လွှဲ Live Gift စလစ်များ (${gords.length})</strong>
        ${gords.slice(0, 15).map((o) => `<div style="padding:9px;margin-top:6px;border-radius:10px;background:#070C18;font-size:12px;"><strong>${esc(o.senderName)} → ${esc(o.giftName)} (${Number(o.amountMmk).toLocaleString()} K)</strong> • ${esc(o.status)}<div style="color:#94A3B8;">${esc(o.bankName)} • TX: ${esc(o.txId)}</div>${o.status === 'PENDING' ? `<div style="display:flex;gap:6px;margin-top:6px;"><button type="button" class="v47-btn v47-btn-sm v47-btn-success go-dec" data-id="${esc(o.id)}" data-ok="1">Approve &amp; Live ပေါ်ပြ</button><button type="button" class="v47-btn v47-btn-sm v47-btn-danger go-dec" data-id="${esc(o.id)}" data-ok="0">ပယ်ချ</button></div>` : ''}</div>`).join('') || '<div style="color:#94A3B8;font-size:12px;">စလစ် မရှိသေးပါ။</div>'}
      </div>`;
      body.querySelector('#wdRuleSave').onclick = async () => { await origFetch('/api/v47/admin/withdrawal-rules', { method: 'POST', headers: hdr(), body: JSON.stringify({ minMmk: Number(body.querySelector('#wdMin').value || 10000), maxDailyMmk: Number(body.querySelector('#wdMax').value || 500000), feePercent: Number(body.querySelector('#wdFee').value || 5) }) }); admToast('Withdrawal Limits သိမ်းပြီး'); loadAdminState(true); };
      body.querySelector('#gCfgSave').onclick = async () => {
        const nextCat = cat.map((g, i) => ({ ...g, priceMmk: Number(body.querySelector(`.g-pr[data-i="${i}"]`)?.value || g.priceMmk), durationSec: Number(body.querySelector(`.g-du[data-i="${i}"]`)?.value || g.durationSec) }));
        await origFetch('/api/v47/admin/gifts/config', { method: 'POST', headers: hdr(), body: JSON.stringify({ giftCatalog: nextCat, aiVoiceConfig: { enabled: body.querySelector('#avEn').checked, rate: Number(body.querySelector('#avRate').value || 1) } }) });
        admToast('Gift Duration & AI Voice သိမ်းပြီး'); loadAdminState(true);
      };
      body.querySelectorAll('.wd-dec').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v47/admin/withdrawals/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadAdminState(true); }; });
      body.querySelectorAll('.go-dec').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v47/admin/gifts/orders/${encodeURIComponent(b.dataset.id)}/decision`, { method: 'POST', headers: hdr(), body: JSON.stringify({ approve: b.dataset.ok === '1' }) }); admToast('Updated'); loadAdminState(true); }; });

    } else if (activeTab === 'ads') {
      const s = st.adSettings || {}, ads = st.ads || [];
      body.innerHTML = `<div class="v47-card"><div class="v47-grid-2"><label style="display:flex;align-items:center;gap:8px;font-size:12.5px;"><input type="checkbox" id="v47AdEn" ${s.enabled !== false ? 'checked' : ''}/> ကြော်ငြာစနစ် ဖွင့်မည်</label><div><label class="v47-lbl" style="margin-top:0;">Daily Cap</label><input id="v47AdCap" type="number" class="v47-input" value="${Number(s.dailyLimit || 2)}"/></div></div><div style="display:flex;gap:8px;margin-top:8px;"><button type="button" id="v47AdSv" class="v47-btn v47-btn-primary v47-btn-sm">Settings သိမ်း</button><a href="/?preview_ad=1" target="_blank" class="v47-btn v47-btn-success v47-btn-sm">Shop နမူနာ</a><a href="/studio.html?preview_ad=1" target="_blank" class="v47-btn v47-btn-sm">Studio နမူနာ</a></div></div>
      <div class="v47-card"><strong>Campaign အသစ် ထည့်မည်</strong><div class="v47-grid-2" style="margin-top:8px;"><select id="aPl" class="v47-select"><option value="shop">TIVO SHOP သီးသန့်</option><option value="studio">TIVO STUDIO သီးသန့်</option><option value="both">၂ ခုလုံး</option></select><select id="aSf" class="v47-select"><option value="web">Website သီးသန့်</option><option value="app">Native App သီးသန့်</option><option value="both">Web + App</option></select><input id="aTi" class="v47-input" placeholder="App / ကြော်ငြာ ခေါင်းစဉ် *"/><input id="aSb" class="v47-input" placeholder="အကျဉ်းချုပ်"/><input id="aSec" type="number" value="5" class="v47-input" placeholder="Countdown sec"/><input id="aMu" class="v47-input" placeholder="Media URL"/><input id="aFu" class="v47-input" placeholder="APK / File URL"/><input id="aCu" class="v47-input" placeholder="Website URL"/></div><div style="display:flex;gap:8px;margin-top:8px;"><label class="v47-btn v47-btn-sm">Media တင်<input id="aUpM" type="file" accept="image/*,video/*" style="display:none;"/></label><label class="v47-btn v47-btn-sm">APK/File တင်<input id="aUpF" type="file" style="display:none;"/></label><button type="button" id="aAdd" class="v47-btn v47-btn-primary v47-btn-sm">Campaign ထည့်မည်</button></div></div>
      <div class="v47-card">${ads.map((a) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(148,163,184,0.15);font-size:12px;"><div><strong>${esc(a.title)}</strong> [${esc(a.platform)}/${esc(a.surface)}] • ${a.skipSeconds}s • Views ${a.impressions || 0}</div><button type="button" class="v47-btn v47-btn-sm v47-btn-danger a-del" data-id="${esc(a.id)}">ဖျက်</button></div>`).join('')}</div>`;
      body.querySelector('#v47AdSv').onclick = async () => { await origFetch('/api/v47/admin/ads/settings', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: body.querySelector('#v47AdEn').checked, dailyLimit: Number(body.querySelector('#v47AdCap').value || 2) }) }); admToast('Saved'); loadAdminState(true); };
      const up = (f, sel, pf) => { if (!f) return; const r = new FileReader(); r.onload = async () => { const d = await (await origFetch('/api/v47/admin/upload', { method: 'POST', headers: hdr(), body: JSON.stringify({ dataUrl: r.result, prefix: pf }) })).json(); if (d.ok) { body.querySelector(sel).value = d.url; admToast('Uploaded'); } }; r.readAsDataURL(f); };
      body.querySelector('#aUpM').onchange = (e) => up(e.target.files?.[0], '#aMu', 'ad-m');
      body.querySelector('#aUpF').onchange = (e) => up(e.target.files?.[0], '#aFu', 'ad-f');
      body.querySelector('#aAdd').onclick = async () => { const d = await (await origFetch('/api/v47/admin/ads', { method: 'POST', headers: hdr(), body: JSON.stringify({ platform: body.querySelector('#aPl').value, surface: body.querySelector('#aSf').value, title: body.querySelector('#aTi').value.trim(), subtitle: body.querySelector('#aSb').value.trim(), skipSeconds: Number(body.querySelector('#aSec').value || 5), mediaUrl: body.querySelector('#aMu').value.trim(), fileUrl: body.querySelector('#aFu').value.trim(), ctaUrl: body.querySelector('#aCu').value.trim() }) })).json(); if (d.ok) { admToast('Added'); loadAdminState(true); } };
      body.querySelectorAll('.a-del').forEach((b) => { b.onclick = async () => { await origFetch(`/api/v47/admin/ads/${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE', headers: hdr() }); loadAdminState(true); }; });

    } else if (activeTab === 'geo') {
      const g = st.geoRules || {}, sel = new Set((g.countries || []).map((x) => x.toUpperCase()));
      body.innerHTML = `<div class="v47-card"><strong>Real Server-Side နိုင်ငံ/ဒေသ ဘန်းစနစ် (HTTP 451 + Socket.IO)</strong>
        <div class="v47-grid-2" style="margin-top:8px;"><label><input type="checkbox" id="gEn" ${g.enabled ? 'checked' : ''}/> Geo-Block ဖွင့်မည်</label><select id="gMd" class="v47-select"><option value="blacklist" ${g.mode !== 'whitelist' ? 'selected' : ''}>Blacklist (ရွေးထားသောနိုင်ငံ ပိတ်)</option><option value="whitelist" ${g.mode === 'whitelist' ? 'selected' : ''}>Whitelist (ရွေးထားသောနိုင်ငံသာ ဖွင့်)</option></select></div>
        <div id="gChips" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;">${COUNTRIES.map((c) => `<button type="button" class="v47-chip ${sel.has(c) ? 'active' : ''}" data-cc="${c}">${c}</button>`).join('')}</div>
        <input id="gC" class="v47-input" value="${esc((g.countries || []).join(', '))}" placeholder="Country ISO e.g. TH, CN, US"/>
        <input id="gR" class="v47-input" style="margin-top:8px;" value="${esc((g.regions || []).join(', '))}" placeholder="Region / City e.g. Bangkok, Mandalay"/>
        <div class="v47-grid-2" style="margin-top:8px;"><input id="gI" class="v47-input" value="${esc((g.blockedIps || []).join(', '))}" placeholder="Blocked IP / CIDR"/><input id="gA" class="v47-input" value="${esc((g.allowlistIps || []).join(', '))}" placeholder="Admin Allowlist IP"/></div>
        <div style="display:flex;gap:8px;margin-top:10px;"><button type="button" id="gSv" class="v47-btn v47-btn-danger v47-btn-sm">Geo Policy သိမ်း</button><input id="gTC" class="v47-input" style="max-width:140px;" placeholder="Test TH"/><button type="button" id="gTBtn" class="v47-btn v47-btn-primary v47-btn-sm">Dry-Run စစ်</button></div>
        <div id="gTOut" style="margin-top:8px;font-size:12px;"></div>
      </div>`;
      body.querySelectorAll('#gChips [data-cc]').forEach((b) => { b.onclick = () => { b.classList.toggle('active'); body.querySelector('#gC').value = [...body.querySelectorAll('#gChips .active')].map((x) => x.dataset.cc).join(', '); }; });
      body.querySelector('#gSv').onclick = async () => { await origFetch('/api/v47/admin/geo', { method: 'POST', headers: hdr(), body: JSON.stringify({ enabled: body.querySelector('#gEn').checked, mode: body.querySelector('#gMd').value, countries: body.querySelector('#gC').value, regions: body.querySelector('#gR').value, blockedIps: body.querySelector('#gI').value, allowlistIps: body.querySelector('#gA').value }) }); admToast('Geo Policy သိမ်းပြီး'); loadAdminState(true); };
      body.querySelector('#gTBtn').onclick = async () => { const d = await (await origFetch(`/api/v47/admin/geo/test?country=${encodeURIComponent(body.querySelector('#gTC').value.trim())}`, { headers: hdr() })).json(); if (d.ok) body.querySelector('#gTOut').innerHTML = `Your IP: <strong>${esc(d.liveGeo.ip)} (${esc(d.liveGeo.country || 'N/A')})</strong> • Result: <strong style="color:${d.verdict.blocked ? '#FB7185' : '#34D399'};">${d.verdict.blocked ? 'BLOCKED (451)' : 'ALLOWED'}</strong> (${esc(d.verdict.reason)})`; };

    } else if (activeTab === 'theme') {
      const tc = st.themeConfig || {}, cat = data.themeCatalog || [], act = data.activeTheme || {};
      body.innerHTML = `<div class="v47-card"><strong>၁၂ ရာသီနှင့် အထင်ကရ ပွဲတော်နေ့ရက် UI ခလုတ်ဒီဇိုင်း စနစ်</strong>
        <div style="font-size:12px;color:#38BDF8;margin:6px 0;">လက်ရှိ အသုံးပြုနေသော Theme: <strong>${esc(act.nameMy || act.id)}</strong> (${esc(act.mode)})</div>
        <select id="thSel" class="v47-select" style="margin:8px 0;">
          <option value="auto" ${tc.override === 'auto' ? 'selected' : ''}>Auto Calendar (၁၂ ရာသီနှင့် ပွဲတော်နေ့ရက် အလိုအလျောက်ပြောင်းမည်)</option>
          ${cat.map((c) => `<option value="${esc(c.id)}" ${tc.override === c.id ? 'selected' : ''}>${esc(c.badge)} — ${esc(c.nameMy)} (${esc(c.nameEn)})</option>`).join('')}
        </select>
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:10px;"><input type="checkbox" id="thBtnEn" ${tc.enableSeasonalButtons !== false ? 'checked' : ''}/> UI ခလုတ်နှင့် Glow အရောင်များ ရာသီအလိုက် ပြောင်းမည်</label>
        <button type="button" id="thSave" class="v47-btn v47-btn-primary v47-btn-sm">Seasonal UI သိမ်းဆည်းမည်</button>
      </div>`;
      body.querySelector('#thSave').onclick = async () => { await origFetch('/api/v47/admin/theme', { method: 'POST', headers: hdr(), body: JSON.stringify({ override: body.querySelector('#thSel').value, enableSeasonalButtons: body.querySelector('#thBtnEn').checked }) }); admToast('Seasonal UI ပြောင်းပြီးပါပြီ (User အားလုံးထံ ချက်ချင်းပြောင်းမည်)'); loadAdminState(true); };
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountShell);
  else mountShell();
})();
